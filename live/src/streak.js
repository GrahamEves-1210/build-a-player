// Win streaks online (owner 12-02): each player's current run of wins in a row, one for the Trait Auction and one
// for Blacktop (every size: 1v1, 2v2, 3v3, King of the Hill). The live server keeps them where it books the results
// (auction.js, index.js Room, btlive.js), so nobody's phone can make one up, and every seat's streak goes out with his
// public info (queue.js pub: lobbies, rooms, the scoreboard), so the others see a man on a run (3 or more: the flame).
//   a win            +1
//   a loss           back to 0
//   a forfeit / quit back to 0 (he left it: on his record it's a loss, as the rating takes it)
//   anything else    as it was (a game called off with nobody booked, a practice run against CPUs: never booked)
// Accounts: supabase/win_streaks.sql (online_streaks + bump_streak, the service key only). Until that's run, every
// call here finds nothing and every streak reads 0: nothing else changes. Guests have no account to keep one on: a
// guest's phone keeps its own (lib/winStreak.js) and says it in its hello; it's only ever shown, never booked.

export const STREAK_MODES = ['auction', 'blacktop', 'sixty']   // (sixty: Sixty Feet, sixtyRoom.js)
export const STREAK_MIN = 3          // the flame on a name from here up (the menu shows his own from 1)
const MAX = 999

// the pure rule: a streak after one result
export function nextStreak(cur, result) {
  const n = Number.isInteger(cur) && cur > 0 ? cur : 0
  if (result === 'win') return Math.min(MAX, n + 1)
  if (result === 'loss' || result === 'forfeit') return 0
  return n
}
// (the checks: a fresh start, scripts/win-streak-check.mjs)
export function resetStreakCache() { cache.clear(); missing = 0 }
// a streak a phone said (a guest's): a whole number, 0 to MAX, else 0
export const cleanStreak = v => (Number.isInteger(v) && v > 0 ? Math.min(MAX, v) : 0)

const svc = env => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' })
const canBook = env => !!(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY)

// read: an account's streaks, kept a minute so a lobby's reconnects don't ask again (a booking puts the new one in)
const cache = new Map()     // uid → { s: { auction, blacktop }, until }
const TTL = 60 * 1000
let missing = 0             // the table isn't there yet (the .sql not run): don't ask again for ten minutes

export async function streaksOf(env, uid) {
  const none = { auction: 0, blacktop: 0, sixty: 0 }
  if (!uid || !canBook(env) || Date.now() < missing) return none
  const hit = cache.get(uid)
  if (hit && hit.until > Date.now()) return hit.s
  const s = { ...none }
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/online_streaks?user_id=eq.${encodeURIComponent(uid)}&select=mode,streak`, { headers: svc(env) })
    if (r.status === 404 || r.status === 400) { missing = Date.now() + 10 * 60 * 1000; return none }
    const rows = r.ok ? await r.json().catch(() => []) : []
    for (const row of Array.isArray(rows) ? rows : []) if (STREAK_MODES.includes(row?.mode)) s[row.mode] = cleanStreak(row.streak)
  } catch { return none }
  if (cache.size > 5000) cache.clear()
  cache.set(uid, { s, until: Date.now() + TTL })
  return s
}
// a seat's streak for the mode it's in: an account's from the server, a guest's as his phone said it
export async function seatStreak(env, mode, uid, said) {
  if (!STREAK_MODES.includes(mode)) return 0
  if (uid) return (await streaksOf(env, uid))[mode] ?? 0
  return cleanStreak(said)
}

// book: [{ vid, uid, result }] → { vid: streak } for every account booked. (A guest's comes back as the rule makes
// it from what he came in with, `had`, so the results show it too; nothing is saved for him)
export async function bookStreaks(env, mode, rows) {
  const out = {}
  if (!STREAK_MODES.includes(mode)) return out
  for (const x of rows) if (!x.uid && x.vid && Number.isInteger(x.had)) out[x.vid] = nextStreak(x.had, x.result)
  if (!canBook(env) || Date.now() < missing) return out
  await Promise.all(rows.filter(x => x.uid && (x.result === 'win' || x.result === 'loss' || x.result === 'forfeit')).map(async x => {
    try {
      const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/bump_streak`, { method: 'POST', headers: svc(env), body: JSON.stringify({ p_user: x.uid, p_mode: mode, p_won: x.result === 'win' }) })
      if (r.status === 404) { missing = Date.now() + 10 * 60 * 1000; return }
      const j = r.ok ? await r.json().catch(() => null) : null
      const row = Array.isArray(j) ? j[0] : j
      const n = Number.isFinite(row?.streak) ? row.streak : Number.isFinite(j) ? j : null
      if (n == null) return
      out[x.vid] = cleanStreak(n)
      const hit = cache.get(x.uid)
      if (hit) hit.s = { ...hit.s, [mode]: out[x.vid] }
    } catch {}
  }))
  return out
}

// a Blacktop game's results for the streaks: [{ vid, uid, had, team, out }] and the winning side (King of the Hill:
// each man is his own side) → [{ vid, uid, had, result }]. A man who was out (left, quit, never finished his build) a
// forfeit. A side that won with every man against it out (it beat CPUs in their spots, or nobody) a walkover: the
// streak stands as it was, it doesn't grow on a game nobody played against him
export function blacktopResults(list, winner) {
  const beatSomeone = list.some(p => p.team !== winner && !p.out)
  return list.map(p => ({ vid: p.vid, uid: p.uid ?? null, had: p.had ?? 0, result: p.out ? 'forfeit' : p.team === winner ? (beatSomeone ? 'win' : 'walkover') : 'loss' }))
}
