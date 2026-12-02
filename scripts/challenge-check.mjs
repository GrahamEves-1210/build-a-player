// Friend challenges, end to end on the live server's handler (live/src/challenge.js) against a stand-in Supabase:
// two friends build from the same seed (bot builds off the seed's own spins, competeCore botBuild), both builds go in,
// the higher server-scored overall wins, both ratings are booked once, a third build and a stranger are refused.
// Run from the repo root:  node scripts/challenge-check.mjs
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const { handleChallenge } = await server.ssrLoadModule('/live/src/challenge.js')
const core = await server.ssrLoadModule('/src/lib/competeCore.js')
const { TEAMS } = await server.ssrLoadModule('/src/data/nfl-teams.js')

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', X = '33333333-3333-4333-8333-333333333333'
const ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
let row = { id: ID, from_id: A, from_username: 'Ace', to_id: B, to_username: 'Bo', sport: 'nfl', pos: 'wr', seed: 'fc-check-1', status: 'accepted', created_at: new Date().toISOString() }
const bumps = []
const env = { SUPABASE_URL: 'https://db.test', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc' }
globalThis.fetch = async (url, o = {}) => {
  const u = new URL(url), h = o.headers ?? {}
  const res = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  if (u.pathname === '/auth/v1/user') return res({ id: h.Authorization.replace('Bearer ', '') })
  if (u.pathname === '/rest/v1/rpc/bump_rating') { const b = JSON.parse(o.body); bumps.push(b); return res([{ rating: 800 + b.p_delta }]) }
  if (u.pathname === '/rest/v1/friend_challenges') {
    if (!o.method || o.method === 'GET') return res([row])
    // a PATCH, with its filters (status=eq.x, col=is.null)
    for (const [k, v] of u.searchParams) {
      if (k === 'id' || k === 'select') continue
      if (v.startsWith('eq.') && String(row[k]) !== v.slice(3)) return res([])
      if (v === 'is.null' && row[k] != null) return res([])
    }
    row = { ...row, ...JSON.parse(o.body) }
    return res([row])
  }
  return res({}, 404)
}
const post = (uid, build) => handleChallenge(new Request('https://live.test/api/challenge', { method: 'POST', headers: { Origin: 'http://localhost:5199', Authorization: `Bearer ${uid}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: ID, build }) }), env)
const kit = core.competeKit('nfl', 'wr')
// a real build off the seed: each spin's player into the open slot he's best at, the chip saying which spin it was
const bot = (idx, skill) => {
  const order = core.seededTeams(row.seed, TEAMS, kit.pool), b = {}
  for (let i = 0; i < 11 && kit.types.some(t => !b[t]); i++) {
    const p = core.seededPlayer(row.seed, i, order[i % order.length], kit.pool)
    const open = kit.types.filter(t => !b[t]).sort((x, y) => (p.attrs?.[y] ?? 0) - (p.attrs?.[x] ?? 0) + (idx ? (skill - 1) * (x < y ? 1 : -1) : 0))
    if (open.length) b[open[0]] = { qbFull: p.name, team: p.team, spin: { i, d: 0, how: 'spin' } }
  }
  return b
}
let bad = 0
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m) } else console.log('ok  ', m) }
const r1 = await post(A, bot(0, 0.9)); const j1 = await r1.json()
ok(r1.status === 200 && j1.row.from_ovr > 0 && j1.row.status === 'accepted', `first build in: ${j1.row?.from_ovr} OVR, still open`)
ok((await post(A, bot(0, 0.9))).status === 409, 'the same player twice: refused')
ok((await post(X, bot(1, 0.9))).status === 403, 'a stranger: refused')
// a forged build: the league's best at every slot scores as free agents off the seed
const best = Object.fromEntries(kit.types.map(t => { const p = [...kit.pool].sort((a, b) => (b.attrs?.[t] ?? 0) - (a.attrs?.[t] ?? 0))[0]; return [t, { qbFull: p.name, team: p.team }] }))
const r2 = await post(B, best); const j2 = await r2.json()
ok(j2.row.status === 'done', `second build in: done, ${j2.row.from_ovr} vs ${j2.row.to_ovr} (a forged build scored ${j2.row.to_ovr})`)
ok(j2.row.winner_id === (j2.row.from_ovr >= j2.row.to_ovr ? A : B), 'the higher overall wins')
ok(bumps.length === 2 && bumps.some(b => b.p_delta === 15) && bumps.some(b => b.p_delta === 8), `ratings booked once each: ${JSON.stringify(bumps.map(b => b.p_delta))}`)
ok((await post(B, bot(1, 0.9))).status === 409, 'after it is done: refused')
console.log(bad ? `${bad} failed` : 'all good')
await server.close()
process.exit(bad ? 1 : 0)
