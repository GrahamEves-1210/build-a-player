// CAREER CLOUD SAVE — signed-in players keep their career in Supabase
// (table `careers`, one row per user + sport; supabase/careers.sql) so it
// follows them across devices. localStorage stays the source of truth on the
// device: every save lands there first, and the cloud copy is pushed a few
// seconds later (debounced). Every failure here is silent: offline, signed
// out, or the table missing just means the local copy carries on alone.
// The local/cloud merge (newer `updatedAt` wins) lives in lib/career.js.

import { supabase } from './supabase'
import { getUsername } from './discord'

const DEBOUNCE_MS = 3000
const FETCH_TIMEOUT_MS = 2500
const pending = new Map()   // `${uid}:${sport}` → { timer, c }

// a slot is its own row: 'nfl', 'nfl#1', 'nfl#2'
const sportKey = (sport, slot = 0) => (slot ? `${sport}#${slot}` : sport)
// App binaries from before the DL crash on a DL career, and they read only the rows above.
// A DL career saves to its own row, which they never see. An LB or an OL career goes in the same row (they crash on it too).
const lineKey = (sport, slot = 0) => `dl:${sportKey(sport, slot)}`
// A career in another era, or on an imported roster (c.era: lib/era.js), the same way: its own row ('era:nfl#1'), so a
// build from before eras never opens one as today's league and writes over it.
const eraKey = (sport, slot = 0) => `era:${sportKey(sport, slot)}`
// A career still in high school (c.phase 'hs', owner 12-18) the same way ('hs:nfl#1'): a build from before high school
// would open it as a pro career. From college on it saves to its usual row, the newest copy winning as always.
const hsKey = (sport, slot = 0) => `hs:${sportKey(sport, slot)}`
const keysOf = (sport, slot = 0) => [sportKey(sport, slot), lineKey(sport, slot), eraKey(sport, slot), hsKey(sport, slot)]
const rowOf = c => ({
  user_id: c.uid,
  sport: c.phase === 'hs' ? hsKey(c.sport, c.slot) : c.era ? eraKey(c.sport, c.slot) : c.pos === 'dl' || c.pos === 'lb' || c.pos === 'ol' ? lineKey(c.sport, c.slot) : sportKey(c.sport, c.slot),
  data: c,
  updated_at: new Date(c.updatedAt || Date.now()).toISOString(),
})

// Is this account's session in hand? Career can know the account before the session is back (lib/supabase.js
// storedUid: a reload, an expired token, offline). Until it is, the cloud is out of reach: asked without it, the table
// answers "no rows", which would read as "the account has no career" and send the device's copy over a newer one.
async function signedIn(uid) {
  try { const { data } = await supabase.auth.getSession(); return !!uid && data?.session?.user?.id === uid } catch { return false }
}

async function push(c) {
  if (!supabase || !c?.uid) return
  if (!(await signedIn(c.uid))) return
  try {
    const { error } = await supabase.from('careers').upsert(rowOf(c), { onConflict: 'user_id,sport' })
    if (error) console.warn('[career cloud] save failed:', error.code, error.message)
  } catch {}
  pushBallons(c)
}

// The Ballon d'Or board (Ranks → Soccer → CAREER, lib/boards.js): a soccer career's wins, one public row per career
// (table career_ballons, supabase/career_ballons.sql; the careers row itself stays the owner's alone). Sent when the
// count moves; the table keeps the higher count, so an older copy from another device never takes one away. Silent
// like the rest: before the table is made, the save simply doesn't land.
const sentBallons = new Map()   // `${uid}:${seed}` → the count last sent
async function pushBallons(c) {
  if (c.sport !== 'soccer' || !c.seed || !Array.isArray(c.seasons) || c.sandbox) return
  const ballons = c.seasons.filter(s => s?.award).length
  const k = `${c.uid}:${c.seed}`
  if (!ballons || sentBallons.get(k) === ballons) return
  try {
    const { data } = await supabase.auth.getSession()
    const user = data?.session?.user
    if (!user || user.id !== c.uid) return
    const { error } = await supabase.from('career_ballons').upsert({
      user_id: c.uid, career: String(c.seed).slice(0, 40), username: (getUsername(user) || 'Player').slice(0, 60),
      ballons: Math.min(ballons, 25), seasons: Math.min(c.seasons.length, 30), updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,career' })
    if (!error) sentBallons.set(k, ballons)
  } catch {}
}

// Debounced: a burst of saves (every tap in a season) becomes one upsert
export function queueCloudSave(c) {
  if (!supabase || !c?.uid || !c.sport) return
  const k = `${c.uid}:${sportKey(c.sport, c.slot)}`
  const prev = pending.get(k)
  if (prev) clearTimeout(prev.timer)
  const timer = setTimeout(() => { pending.delete(k); push(c) }, DEBOUNCE_MS)
  pending.set(k, { timer, c })
}

// Send anything still waiting (the page is being hidden or closed)
export function flushCloudSaves() {
  for (const [k, { timer, c }] of pending) { clearTimeout(timer); pending.delete(k); push(c) }
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushCloudSaves)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushCloudSaves() })
}

// The account's cloud copy: the career object, null when the account has
// none, or undefined when the cloud couldn't be reached (then local wins).
export async function fetchCloudCareer(sport, uid, slot = 0) {
  if (!supabase || !uid) return undefined
  try {
    const q = signedIn(uid).then(ok => (!ok ? undefined : supabase.from('careers').select('data').eq('user_id', uid).in('sport', keysOf(sport, slot))
      .then(({ data, error }) => (error ? undefined : (data ?? []).reduce((keep, r) => (!keep || (r.data?.updatedAt ?? 0) > (keep.updatedAt ?? 0) ? r.data : keep), null)))))
    const timeout = new Promise(res => setTimeout(() => res(undefined), FETCH_TIMEOUT_MS))
    return await Promise.race([q, timeout])
  } catch { return undefined }
}

// Every slot in one request (the career screen): [career | null, …] by slot, or undefined when the
// cloud couldn't be reached (then the local copies stand).
const slotOfKey = k => Number(String(k).replace(/^(dl|era|hs):/, '').split('#')[1] ?? 0)
export async function fetchCloudCareers(sport, uid, n) {
  if (!supabase || !uid) return undefined
  try {
    const keys = Array.from({ length: n }, (_, i) => keysOf(sport, i)).flat()
    const q = signedIn(uid).then(ok => (!ok ? undefined : supabase.from('careers').select('sport,data').eq('user_id', uid).in('sport', keys)
      .then(({ data, error }) => {
        if (error) return undefined
        const out = Array(n).fill(null)
        for (const r of data ?? []) {
          const i = slotOfKey(r.sport)
          if (i >= 0 && i < n && (!out[i] || (r.data?.updatedAt ?? 0) > (out[i].updatedAt ?? 0))) out[i] = r.data
        }
        return out
      })))
    const timeout = new Promise(res => setTimeout(() => res(undefined), FETCH_TIMEOUT_MS))
    return await Promise.race([q, timeout])
  } catch { return undefined }
}

// A finished career cleared for a new one: drop the cloud copy too, so it
// can't be pulled back down on the next open
export function deleteCloudCareer(sport, uid, slot = 0) {
  if (!supabase || !uid) return
  const k = `${uid}:${sportKey(sport, slot)}`
  const prev = pending.get(k)
  if (prev) { clearTimeout(prev.timer); pending.delete(k) }
  try {
    supabase.from('careers').delete().eq('user_id', uid).in('sport', keysOf(sport, slot))
      .then(({ error }) => { if (error) console.warn('[career cloud] delete failed:', error.code, error.message) }, () => {})
  } catch {}
}

// PAST CAREERS (lib/career.js logCareer / syncPastCareers): the account's finished careers, one row per sport in the
// same table (key 'hist:nfl', the way btHistory.js keeps its row): { list: [...] }, the newest first. Silent like the rest.
const histRow = sport => `hist:${sport}`
export async function fetchCloudHistory(sport, uid) {
  if (!supabase || !uid) return undefined
  try {
    const q = signedIn(uid).then(ok => (!ok ? undefined : supabase.from('careers').select('data').eq('user_id', uid).eq('sport', histRow(sport)).maybeSingle()
      .then(({ data, error }) => (error ? undefined : Array.isArray(data?.data?.list) ? data.data.list : []))))
    const timeout = new Promise(res => setTimeout(() => res(undefined), FETCH_TIMEOUT_MS))
    return await Promise.race([q, timeout])
  } catch { return undefined }
}
// (another device's careers are kept: the cloud's list and this one merged by when each ended; drop: lines replaced here)
export async function pushCloudHistory(sport, uid, list, drop = []) {
  if (!supabase || !uid || !(await signedIn(uid))) return
  try {
    const cloud = (await fetchCloudHistory(sport, uid)) ?? []
    const byAt = new Map()
    for (const x of [...list, ...cloud]) if (x?.at && !drop.includes(x.at) && (!byAt.has(x.at) || (x.archive && !byAt.get(x.at).archive))) byAt.set(x.at, x)
    const all = [...byAt.values()].sort((a, b) => b.at - a.at).slice(0, 20)
    const { error } = await supabase.from('careers').upsert({ user_id: uid, sport: histRow(sport), data: { list: all }, updated_at: new Date().toISOString() }, { onConflict: 'user_id,sport' })
    if (error) console.warn('[career cloud] history save failed:', error.code, error.message)
  } catch {}
}
