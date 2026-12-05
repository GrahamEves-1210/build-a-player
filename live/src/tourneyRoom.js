// A Trait Auction room made by the daily tournament (tourney.js): the same room, the same rules, with a few
// differences kept here so the auction itself (auction.js) only calls in at five points.
//   - its seats are the hub's (a seat id and key for each entrant), so only the entrant can take his seat
//   - it waits for its players (TN_JOIN_MS, or less: it starts as soon as they're all in). Anyone who never came
//     is out when the first card is pulled: a no-show is a forfeit, the same as a man who leaves. One left: he wins it
//   - everyone gone a while: it's called on the builds as they stand (an ordinary room is just dropped)
//   - when it's over it reports to the hub (retried a few times), and keeps its result in storage so the hub can
//     still read it after the room's been evicted. The hub can also ask (/t-status) or call it (/t-end)
//   - ratings and win streaks are booked as in any auction: these are real auctions against real players

const WAIT_MS = 2400        // (auction.js's own: the room's open, then the first card)
const slim = ranked => (ranked ?? []).map(p => ({ vid: p.vid, place: p.place, ovr: p.ovr, forfeit: !!p.forfeit }))

// at /init with a tournament tag: true when it's taken over the start. (A second /init for the same room, a retry
// from the hub, changes nothing)
export function tourneyInit(room, b) {
  if (!b.tourney || typeof b.tourney !== 'object') return false
  const t = b.tourney
  room.tn = { hub: String(t.hub), day: String(t.day), r: t.r | 0, i: t.i | 0, joinMs: Math.max(5000, Math.min(180000, t.joinMs | 0 || 60000)), started: false, reported: false }
  room.at(room.tn.joinMs, () => tourneyGo(room))
  // the backup for the start: an alarm, in case the room's evicted with nobody in it (tourneyAlarm)
  room.state?.storage?.put('tn-init', { code: b.code, tn: room.tn, players: room.m.players }).catch?.(() => {})
  room.state?.storage?.setAlarm?.(Date.now() + room.tn.joinMs + 5000)?.catch?.(() => {})
  return true
}
export const tourneyRetry = (room, b) => !!(b?.tourney && room.m && room.tn && room.m.code === b.code)

// a seat said hello: everyone's in, the first card in a moment
export function tourneyHello(room) {
  const tn = room.tn
  if (!tn || tn.started || room.st?.stage !== 'wait') return
  const here = new Set(room.here())
  if (room.m.players.every(p => here.has(p.vid))) room.at(WAIT_MS, () => tourneyGo(room))
}
// the start: whoever isn't here is out
export function tourneyGo(room) {
  const tn = room.tn
  if (!tn || tn.started || !room.st || room.st.stage !== 'wait') return
  tn.started = true
  const here = new Set(room.here())
  const absent = room.m.players.filter(p => !here.has(p.vid)).map(p => p.vid)
  if (absent.length) room.st.L = { ...room.st.L, out: [...new Set([...room.st.L.out, ...absent])] }
  tn.noShow = absent
  if (room.m.players.filter(p => !room.st.L.out.includes(p.vid)).length <= 1) return room.finish()
  room.nextLot()
}
// everyone's been gone a while: an ordinary room is dropped; a tournament room is called as it stands
export function tourneyEmpty(room) {
  if (!room.tn) return false
  if (room.st?.stage !== 'done') { if (room.st?.stage === 'wait') tourneyGo(room); if (room.st?.stage !== 'done') room.finish() }
  return true
}
// it's over: the result to the hub, kept in storage too
export function tourneyFinished(room) {
  const tn = room.tn
  if (!tn || tn.reported) return
  tn.reported = true
  const result = { code: room.m.code, r: tn.r, i: tn.i, ranked: slim(room.ranked) }
  room.state?.storage?.put('tn-result', result).catch?.(() => {})
  report(room.env, tn.hub, result, 0)
}
function report(env, hub, result, n) {
  if (!env.TOURNEY) return
  env.TOURNEY.get(env.TOURNEY.idFromName(hub)).fetch('https://tourney/room-result', { method: 'POST', body: JSON.stringify(result) })
    .then(r => { if (!r.ok && n < 3) setTimeout(() => report(env, hub, result, n + 1), 2000 * (n + 1)) })
    .catch(() => { if (n < 3) setTimeout(() => report(env, hub, result, n + 1), 2000 * (n + 1)) })
}
// a seat left mid-room (LEAVE): the hub puts him out at once (the field's count drops), not when the room ends
export function tourneyQuit(room, vid) {
  const tn = room.tn
  if (!tn || !room.env?.TOURNEY) return
  const hub = room.env.TOURNEY.get(room.env.TOURNEY.idFromName(tn.hub))
  hub.fetch('https://tourney/room-quit', { method: 'POST', body: JSON.stringify({ code: room.m.code, r: tn.r, i: tn.i, vid }) }).catch(() => {})
}
// the hub's calls: /t-status (how it stands), /t-end (its time's up: called now). A room the server lost (a deploy
// wiped it before it finished) says so, and the hub makes it again
export async function tourneyFetch(room, url) {
  const stored = async () => (await room.state?.storage?.get('tn-result')) ?? null
  if (url.pathname === '/t-status') {
    if (room.m && room.tn) return Response.json(room.st?.stage === 'done' ? { stage: 'done', ranked: slim(room.ranked) } : { stage: room.st?.stage ?? 'wait' })
    const r = await stored()
    return Response.json(r ? { stage: 'done', ranked: r.ranked } : { lost: true })
  }
  if (url.pathname === '/t-end') {
    if (room.m && room.tn) {
      if (room.st.stage !== 'done') tourneyEmpty(room)
      return Response.json({ stage: 'done', ranked: slim(room.ranked) })
    }
    const r = await stored()
    return Response.json(r ? { stage: 'done', ranked: r.ranked } : { lost: true })
  }
  return new Response('not found', { status: 404 })
}
// the backup alarm: still waiting (the timer never ran), start it; evicted with nobody in it, every seat a no-show
export async function tourneyAlarm(room) {
  if (room.m && room.tn) { if (room.st?.stage === 'wait') tourneyGo(room); return }
  const s = room.state?.storage
  if (!s) return
  const done = await s.get('tn-result')
  if (done) return
  const init = await s.get('tn-init')
  if (!init) return
  const result = { code: init.code, r: init.tn.r, i: init.tn.i, ranked: init.players.map((p, k) => ({ vid: p.vid, place: k + 1, ovr: -1, forfeit: true })) }
  await s.put('tn-result', result)
  report(room.env, init.tn.hub, result, 0)
}
