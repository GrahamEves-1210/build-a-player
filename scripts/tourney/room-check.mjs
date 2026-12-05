// A tournament's auction room (live/src/auction.js with live/src/tourneyRoom.js), in-process: the wait for its
// players, a no-show out at the first card, a walkover, everyone in at once, nobody at all, the hub's /t-status and
// /t-end, a retried /init, the seat keys, and a room evicted before it finished.
//   bash scripts/tourney/run.sh scripts/tourney/room-check.mjs
import { AuctionRoom } from '../../live/src/auction.js'
import { roomWinner } from '../../src/lib/tourneyCore.js'

let fails = 0, checks = 0
const ok = (c, msg) => { checks++; console.log(`${c ? 'ok  ' : 'FAIL'}  ${msg}`); if (!c) fails++ }
const sleep = ms => new Promise(r => setTimeout(r, ms))

globalThis.fetch = async () => new Response('no', { status: 404 })   // (no database: nothing booked)
function storage(data = new Map()) {
  return { data, async get(k) { return structuredClone(data.get(k)) }, async put(k, v) { data.set(k, structuredClone(v)) }, async setAlarm(t) { this.alarm = t }, async getAlarm() { return this.alarm ?? null } }
}
function env() {
  const reports = [], quits = []
  return { reports, quits, TOURNEY: { idFromName: n => n, get: hub => ({ fetch: async (u, init) => { (String(u).endsWith('/room-quit') ? quits : reports).push({ hub, ...JSON.parse(init.body) }); return new Response('ok') } }) } }
}
const ws = () => { const w = { got: [], closed: false, send(d) { w.got.push(JSON.parse(d)) }, close() { w.closed = true } }; return w }
const players = ['ta', 'tb', 'tc'].map(v => ({ vid: v, name: v.toUpperCase(), uid: `u-${v}`, cos: null, streak: 0 }))
const keys = { ta: 'ka', tb: 'kb', tc: 'kc' }
async function make(code, n = 3, joinMs = 5000, E = env(), S = storage()) {
  const room = new AuctionRoom({ storage: S }, E)
  const r = await room.fetch(new Request('https://live/init', { method: 'POST', body: JSON.stringify({ code, sport: 'nfl', pos: 'any', players: players.slice(0, n), keys, tourney: { hub: 'tourney-2026-12-04', day: '2026-12-04', r: 1, i: 4, joinMs } }) }))
  return { room, E, S, ok: r.ok }
}
const hello = (room, vid, key) => { const w = ws(); room.onMessage(w, JSON.stringify({ t: 'hello', vid, key })); return w }
const stop = room => clearTimeout(room.timer)

// two of three come: the third is out when the first card's pulled; then one quits: the last one in wins
{
  const { room, E, S } = await make('TNA001')
  ok(room.st.stage === 'wait' && !!room.tn, 'a tournament room waits for its players')
  const bad = hello(room, 'ta', 'WRONG')
  ok(bad.got.some(m => m.t === 'taken') && bad.closed, 'a wrong seat key: turned away')
  hello(room, 'ta', 'ka'); hello(room, 'tb', 'kb')
  await sleep(2600)
  ok(room.st.stage === 'wait', 'two of three in: still waiting (not the 2.4s start)')
  await sleep(2600)
  ok(room.st.stage === 'lot' && room.st.L.out.includes('tc') && room.tn.noShow?.[0] === 'tc', 'the join window up: the no-show is out, the first card is up')
  const st = await (await room.fetch(new Request('https://live/t-status'))).json()
  ok(st.stage === 'lot' && !st.ranked, '/t-status: still going')
  const w = [...room.conns.keys()].find(k => room.conns.get(k) === 'tb')
  room.onMessage(w, JSON.stringify({ t: 'quit' }))
  ok(room.st.stage === 'done', 'one quits: the last bidder in wins it')
  await sleep(20)
  const rep = E.reports.at(-1)
  ok(E.reports.length === 1 && rep.code === 'TNA001' && rep.r === 1 && rep.i === 4 && rep.hub === 'tourney-2026-12-04', 'reported to the hub once, with its round and seat in the bracket')
  ok(roomWinner(rep.ranked) === 'ta', `the winner: ta (got ${roomWinner(rep.ranked)})`)
  ok(E.quits.length === 1 && E.quits[0].vid === 'tb' && E.quits[0].code === 'TNA001' && E.quits[0].r === 1 && E.quits[0].i === 4, 'the one who quit: the hub told at once, his seat and room')
  ok(rep.ranked.filter(p => p.forfeit).map(p => p.vid).sort().join() === 'tb,tc', 'the quitter and the no-show: forfeits')
  ok((await S.get('tn-result'))?.ranked?.length === 3, 'the result kept in storage')
  // evicted after it finished: a fresh object on the same storage still answers with the result
  const again = new AuctionRoom({ storage: S }, E)
  const st2 = await (await again.fetch(new Request('https://live/t-status'))).json()
  ok(st2.stage === 'done' && roomWinner(st2.ranked) === 'ta', 'evicted after: /t-status still gives the result')
  stop(room)
}

// everyone in: it starts at once (2.4s), not at the end of the window; /t-end calls it as it stands
{
  const { room, E } = await make('TNB001', 3, 30000)
  hello(room, 'ta', 'ka'); hello(room, 'tb', 'kb'); hello(room, 'tc', 'kc')
  await sleep(2700)
  ok(room.st.stage === 'lot' && room.st.L.out.length === 0, 'all three in: the first card at once')
  // a retried /init from the hub changes nothing
  const before = room.st.n
  await room.fetch(new Request('https://live/init', { method: 'POST', body: JSON.stringify({ code: 'TNB001', sport: 'nfl', pos: 'any', players, keys, tourney: { hub: 'h', r: 1, i: 0, joinMs: 5000 } }) }))
  ok(room.st.stage === 'lot' && room.st.n === before && room.tn.hub === 'tourney-2026-12-04', 'a retried /init: ignored')
  const end = await (await room.fetch(new Request('https://live/t-end', { method: 'POST' }))).json()
  ok(end.stage === 'done' && end.ranked.length === 3 && end.ranked.filter(p => p.place === 1).length === 1, '/t-end: called now, one first place')
  ok(room.st.stage === 'done', 'the room is done')
  await sleep(20)
  ok(E.reports.length === 1, 'reported once')
  const end2 = await (await room.fetch(new Request('https://live/t-end', { method: 'POST' }))).json()
  ok(JSON.stringify(end2.ranked) === JSON.stringify(end.ranked), '/t-end again: the same result')
  await sleep(20)
  ok(E.reports.length === 1, 'still reported once')
}

// nobody comes: every seat a forfeit, no winner
{
  const { room, E } = await make('TNC001', 2)
  await sleep(5200)
  ok(room.st.stage === 'done', 'nobody came: done at the end of the window')
  await sleep(20)
  ok(E.reports.length === 1 && roomWinner(E.reports[0].ranked) === null, 'reported with no winner')
}

// evicted while waiting (nobody connected): the backup alarm reports every seat a no-show
{
  const S = storage(), E = env()
  const { room } = await make('TND001', 3, 5000, E, S)
  stop(room)   // (the object's gone: its timer with it)
  ok(S.alarm > Date.now(), 'the backup alarm is set')
  const lost = new AuctionRoom({ storage: S }, E)
  await lost.alarm()
  await sleep(20)
  ok(E.reports.length === 1 && E.reports[0].code === 'TND001' && E.reports[0].ranked.every(p => p.forfeit), 'evicted while waiting: reported, all no-shows')
  const st = await (await lost.fetch(new Request('https://live/t-status'))).json()
  ok(st.stage === 'done', '/t-status: done')
  const gone = new AuctionRoom({ storage: storage() }, E)
  const st3 = await (await gone.fetch(new Request('https://live/t-status'))).json()
  ok(st3.lost === true, 'a room with nothing at all (a deploy wiped it mid-auction): lost')
}

// an ordinary room is untouched: no tag, the 2.4s start
{
  const room = new AuctionRoom({ storage: storage() }, env())
  await room.fetch(new Request('https://live/init', { method: 'POST', body: JSON.stringify({ code: 'ORD001', sport: 'bucket', pos: 'any', players: players.slice(0, 2), keys }) }))
  await sleep(2600)
  ok(!room.tn && room.st.stage === 'lot', 'an ordinary auction: no tournament, the first card at 2.4s')
  stop(room)
}

console.log(`${checks - fails}/${checks} checks passed`)
process.exit(fails ? 1 : 0)
