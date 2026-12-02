// FRIEND CHALLENGES (POST /api/challenge): a 1v1 Compete between two friends, played on their own time. Both build
// from the challenge's seeded spins; each build comes here, is scored from the real ratings (src/lib/competeCore.js
// scoreBuild: only WHICH player filled each slot is taken from the phone, and only the players the seed and his own
// respins could deal) and saved on the row with the service key. The second build decides it: the higher overall wins
// (a tie goes to the build that came in first, the pool's rule), and both ratings are booked by Compete's own amounts
// for a two-man pool (src/lib/rating.js competeDelta). Table: supabase/friend_challenges.sql.

import { scoreBuild, COMPETE_POS } from '../../src/lib/competeCore.js'
import { competeDelta } from '../../src/lib/rating.js'
import { bookRatings, canBook } from './rating.js'
import { corsFor, json, sessionUser } from './submit.js'

const svc = env => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' })
const DAYS = 7   // a challenge older than this can't be played

export async function handleChallenge(req, env) {
  const cors = corsFor(req)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405, cors)
  if (!canBook(env)) return json({ error: 'not set up' }, 503, cors)
  const u = await sessionUser(req, env)
  if (!u) return json({ error: 'sign in' }, 401, cors)
  const b = await req.json().catch(() => null)
  const id = typeof b?.id === 'string' && /^[0-9a-f-]{36}$/i.test(b.id) ? b.id : null
  if (!id || !b.build || typeof b.build !== 'object') return json({ error: 'bad' }, 400, cors)
  const base = `${env.SUPABASE_URL}/rest/v1/friend_challenges?id=eq.${id}`
  const got = await fetch(`${base}&select=*`, { headers: svc(env) })
  const row = got.ok ? (await got.json().catch(() => []))[0] : null
  if (!row) return json({ error: 'no challenge' }, 404, cors)
  const side = row.from_id === u.id ? 'from' : row.to_id === u.id ? 'to' : null
  if (!side) return json({ error: 'not yours' }, 403, cors)
  if (row.status !== 'accepted') return json({ error: `challenge is ${row.status}`, row }, 409, cors)
  if (row[`${side}_build`]) return json({ error: 'already in', row }, 409, cors)
  if (Date.now() - new Date(row.created_at).getTime() > DAYS * 86400000) return json({ error: 'expired', row }, 409, cors)
  if (!COMPETE_POS[row.sport]?.includes(row.pos)) return json({ error: 'bad position' }, 400, cors)
  // (each player's respins are his own draws: the seed's, then his account's)
  const { ovr, build } = scoreBuild(row.sport, row.pos, b.build, row.seed, u.id)
  const now = new Date().toISOString()
  const patch = { [`${side}_build`]: build, [`${side}_ovr`]: ovr, [`${side}_at`]: now, updated_at: now }
  // (only while it's still open on this side: two builds sent at once can't both write it)
  const put = await fetch(`${base}&status=eq.accepted&${side}_build=is.null`, { method: 'PATCH', headers: { ...svc(env), Prefer: 'return=representation' }, body: JSON.stringify(patch) })
  let saved = put.ok ? (await put.json().catch(() => []))[0] : null
  if (!saved) return json({ error: 'not saved' }, 409, cors)
  // both builds in: the result, once (whoever's call closes it books the ratings; the other finds it done)
  if (saved.from_build && saved.to_build) {
    const ta = new Date(saved.from_at).getTime(), tb = new Date(saved.to_at).getTime()
    const fromWins = saved.from_ovr > saved.to_ovr || (saved.from_ovr === saved.to_ovr && ta <= tb)
    const winSide = fromWins ? 'from' : 'to'
    const close = await fetch(`${base}&status=eq.accepted`, { method: 'PATCH', headers: { ...svc(env), Prefer: 'return=representation' }, body: JSON.stringify({ status: 'done', winner_id: saved[`${winSide}_id`], updated_at: new Date().toISOString() }) })
    const closed = close.ok ? (await close.json().catch(() => []))[0] : null
    if (closed) {
      saved = closed
      const rated = await bookRatings(env, ['from', 'to'].map(s => ({ vid: s, uid: saved[`${s}_id`], delta: competeDelta({ place: s === winSide ? 1 : 2, humans: 2 }) })))
      const rp = Object.fromEntries(['from', 'to'].filter(s => rated[s]).map(s => [`${s}_rating`, rated[s].delta]))
      if (Object.keys(rp).length) {
        const r2 = await fetch(base, { method: 'PATCH', headers: { ...svc(env), Prefer: 'return=representation' }, body: JSON.stringify(rp) })
        saved = (r2.ok ? (await r2.json().catch(() => []))[0] : null) ?? { ...saved, ...rp }
      }
    }
  }
  return json({ ok: true, row: saved }, 200, cors)
}
