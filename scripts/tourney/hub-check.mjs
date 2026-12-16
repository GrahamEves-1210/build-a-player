// The daily tournament, no network: the bracket for every field from 1 to 200, the schedule (New York time, summer
// and winter), and the hub itself (live/src/tourney.js) run on a fake clock with fake rooms, storage and database:
// every field 1..200 played to one champion, a round moving on once however its results arrive, the prize paid once,
// a restart mid-round, a room a deploy wiped made again, a stalled room called at its limit, the kill switch.
//   bash scripts/tourney/run.sh
import { roomSizes, planRound, roundsFor, roomWinner, tnPlan, tnSport, tnMinute, tnHour, nyDay, addDay, prizeFor, TN_JOIN_MS, TN_ROOM_MS, TN_MAX_REMAKE } from '../../src/lib/tourneyCore.js'
import { TourneyHub } from '../../live/src/tourney.js'

let fails = 0, checks = 0
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log('FAIL', msg) } }

// ── the bracket ──
for (let n = 1; n <= 200; n++) {
  const sizes = roomSizes(n)
  if (n < 2) { ok(sizes.length === 0, `n=${n}: no room`); continue }
  ok(sizes.reduce((a, b) => a + b, 0) === n, `n=${n}: sizes add up`)
  ok(sizes.every(s => s === 2 || s === 3), `n=${n}: rooms of 2 or 3`)
  ok(sizes.length === Math.ceil(n / 3), `n=${n}: as few rooms as fit`)
  ok(sizes.filter(s => s === 2).length <= 2, `n=${n}: at most two rooms of two`)
  const ids = Array.from({ length: n }, (_, i) => `p${i}`)
  const rooms = planRound(ids, `2026-12-04:r1`)
  ok(rooms.flat().length === n && new Set(rooms.flat()).size === n, `n=${n}: everyone in exactly one room`)
  ok(JSON.stringify(planRound([...ids].reverse(), '2026-12-04:r1')) === JSON.stringify(rooms), `n=${n}: the draw doesn't depend on join order`)
  // played out with random winners: one champion, in roundsFor(n) rounds
  let left = ids, r = 0
  while (left.length > 1) { left = planRound(left, `x:r${++r}`).map(g => g[(r * 7 + g.length) % g.length]) }
  ok(left.length === 1 && r === roundsFor(n), `n=${n}: one champion in ${roundsFor(n)} rounds (got ${r})`)
}
ok(roomWinner([{ vid: 'a', place: 1, forfeit: true }, { vid: 'b', place: 2, forfeit: true }]) === null, 'all forfeits: no winner')
ok(roomWinner([{ vid: 'a', place: 2 }, { vid: 'b', place: 1 }]) === 'b', 'the room winner is place 1')

// ── the schedule ──
{
  const nyClock = t => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t))
  let day = '2026-01-01'
  const minutes = new Set()
  for (let k = 0; k < 800; k++, day = addDay(day, 1)) {
    const p = tnPlan(day)
    ok(nyDay(p.startAt) === day, `${day}: starts on its own day`)
    ok(nyClock(p.startAt) === `${String(tnHour(day)).padStart(2, '0')}:00`, `${day}: starts at ${tnHour(day)}:00 New York (got ${nyClock(p.startAt)})`)
    ok(p.openAt === p.startAt - 3600000 && p.announceAt === p.startAt - 600000, `${day}: opens an hour before, posted ten minutes before`)
    ok(tnSport(day) !== tnSport(addDay(day, 1)) && tnSport(day) === tnSport(addDay(day, 3)), `${day}: the sport turns over daily`)
    if (day >= '2026-12-17') minutes.add(tnHour(day)); else ok(tnHour(day) >= 12 && tnHour(day) <= 23, `${day}: keeps its old hour (12 PM to 11 PM)`)
  }
  // (from 2026-12-17: 10 AM to 5 PM New York, the peak hours; the days before keep the hours they were drawn with)
  ok(minutes.size === 8 && Math.min(...minutes) === 10 && Math.max(...minutes) === 17, `start hours spread over 10 AM to 5 PM (${minutes.size} different)`)
  // the clock changes: 2026-03-08 (summer time, UTC-4) and 2026-11-01 (winter time, UTC-5)
  for (const d of ['2026-03-07', '2026-03-08', '2026-10-31', '2026-11-01']) ok(nyClock(tnPlan(d).startAt) === `${String(tnHour(d)).padStart(2, '0')}:00`, `${d} (a clock change): still on its New York hour`)
}

// ── the hub, on fakes ──
let NOW = 0
const realNow = Date.now
Date.now = () => NOW
globalThis.setTimeout = ((st) => (fn, ms, ...a) => st(fn, 0, ...a))(globalThis.setTimeout)   // (the push: at once)

function fakeStorage(shared = { data: new Map(), alarm: null }) {
  const clone = v => (v === undefined ? undefined : structuredClone(v))
  return {
    shared,
    async get(k) { return clone(shared.data.get(k)) },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) shared.data.set(a, clone(b)); else shared.data.set(k, clone(v)) },
    async delete(k) { shared.data.delete(k) },
    async list({ prefix }) { return new Map([...shared.data].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, clone(v)])) },
    async setAlarm(t) { shared.alarm = t }, async getAlarm() { return shared.alarm }, async deleteAlarm() { shared.alarm = null },
  }
}
// fake rooms: made by the hub's /init, report when told to
function fakeRooms() {
  const rooms = new Map()   // code → { body, status, lost }
  return {
    rooms,
    idFromName: n => n,
    get: code => ({
      async fetch(u, init = {}) {
        const path = new URL(u).pathname
        if (path === '/init') { const b = JSON.parse(init.body); if (!rooms.has(code)) rooms.set(code, { body: b, done: null, lost: false, inits: 1 }); else rooms.get(code).inits++; return new Response('ok') }
        const x = rooms.get(code)
        if (!x || x.lost) return Response.json({ lost: true })
        if (path === '/t-status') return Response.json(x.done ? { stage: 'done', ranked: x.done } : { stage: 'lot' })
        if (path === '/t-end') { if (!x.done) x.done = rankFor(x, 'timeout'); x.ended = true; return Response.json({ stage: 'done', ranked: x.done }) }
        return new Response('no', { status: 404 })
      },
    }),
  }
}
// a room's ranking: a random seat wins (or nobody: every seat a forfeit)
function rankFor(x, how = 'win', rnd = Math.random) {
  const ps = x.body.players.map(p => p.vid)
  const order = [...ps].sort(() => rnd() - 0.5)
  return order.map((vid, k) => ({ vid, place: k + 1, ovr: 80 - k, forfeit: how === 'none' }))
}
function fakeDb() {
  const rows = []
  const fetch = async (u, init = {}) => {
    const url = String(u)
    if (url.includes('/rest/v1/coin_purchases')) {
      const b = JSON.parse(init.body)
      if (rows.some(r => r.ref === b.ref)) return Response.json({ code: '23505', message: 'duplicate' }, { status: 409 })
      rows.push(b); return new Response(null, { status: 201 })
    }
    if (url.includes('/rest/v1/tourney_results')) return new Response(null, { status: 201 })
    if (url.includes('discord')) { if (fetch.discordDown) return new Response(null, { status: 500 }); fetch.posts.push(JSON.parse(init.body)); return new Response(null, { status: 204 }) }
    return new Response('no', { status: 404 })
  }
  fetch.posts = []; fetch.rows = rows
  return fetch
}
async function makeHub({ storage, rooms, env = {} }) {
  const state = { storage, getWebSockets: () => [], acceptWebSocket() {}, blockConcurrencyWhile: fn => (state.ready = fn()) }
  const hub = new TourneyHub(state, { AUCTION_ROOM: rooms, SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'svc', LEADERBOARD_DISCORD_WEBHOOK: 'https://discord.test/hook', ...env })
  await state.ready
  return hub
}
const DAY = '2026-12-04'
const plan = tnPlan(DAY)
const att = uid => ({ uid, name: `N-${uid}` })
async function runAlarm(hub) { await hub.alarm() }

async function field(n, { noneEvery = 0, seed = 1 } = {}) {
  let s = seed
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  NOW = plan.openAt + 1000
  const storage = fakeStorage(), rooms = fakeRooms(), db = fakeDb()
  globalThis.fetch = db
  let hub = await makeHub({ storage, rooms })
  await hub.ensure(DAY)
  for (let k = 0; k < n; k++) { const r = await hub.join(att(`u${k}`), { dev: `d${k}` }); ok(r.ok, `n=${n}: join ${k} (${r.why})`) }
  NOW = plan.startAt
  await runAlarm(hub)
  if (n < 2) { ok(hub.meta.status === 'cancelled' && hub.meta.reason === 'few', `n=${n}: called off`); return { hub, db } }
  let guard = 0, roomsMade = 0
  while (hub.meta.status === 'running' && guard++ < 200) {
    NOW += 1000
    await runAlarm(hub)   // makes the pending rooms (a batch a run)
    const live = [...hub.rooms.values()].filter(r => r.r === hub.meta.round && r.status === 'live')
    for (const r of live) {
      const x = rooms.rooms.get(r.code)
      if (!x.done) { x.done = rankFor(x, noneEvery && (r.i % noneEvery === noneEvery - 1) ? 'none' : 'win', rnd); roomsMade++ }
      // each result arrives twice (a retry), and once more for a room of the round before (late)
      await hub.fetch(new Request('https://tourney/room-result', { method: 'POST', body: JSON.stringify({ code: r.code, r: r.r, i: r.i, ranked: x.done }) }))
      await hub.fetch(new Request('https://tourney/room-result', { method: 'POST', body: JSON.stringify({ code: r.code, r: r.r, i: r.i, ranked: x.done }) }))
    }
  }
  return { hub, db, roomsMade }
}

for (let n = 1; n <= 200; n++) {
  const { hub, db } = await field(n, { seed: n })
  if (n < 2) continue
  const m = hub.meta
  ok(m.status === 'done' && !!m.champion, `n=${n}: a champion (${m.status} ${m.reason})`)
  ok(m.round === roundsFor(n), `n=${n}: ${roundsFor(n)} rounds (played ${m.round})`)
  const alive = [...hub.entrants.values()].filter(e => e.alive)
  ok(alive.length === 1 && alive[0].uid === m.champion, `n=${n}: one left standing, the champion`)
  ok(hub.remaining() === 1, `n=${n}: remaining 1`)
  // every round's rooms: each player in at most one room of a round; every winner in the next round
  for (let r = 1; r <= m.round; r++) {
    const rr = [...hub.rooms.values()].filter(x => x.r === r)
    const vids = rr.flatMap(x => x.vids)
    ok(new Set(vids).size === vids.length, `n=${n} r${r}: nobody in two rooms`)
    if (r < m.round) { const next = new Set([...hub.rooms.values()].filter(x => x.r === r + 1).flatMap(x => x.vids)); ok(rr.every(x => next.has(x.winner)) && next.size === rr.length, `n=${n} r${r}: exactly the winners go on`) }
  }
  // the prize: once, whatever the retries
  NOW += 60000; await runAlarm(hub); NOW += 60000; await runAlarm(hub)
  await hub.pay(); await hub.pay()
  ok(db.rows.length === 1 && db.rows[0].coins === prizeFor(n) && db.rows[0].user_id === m.champion && db.rows[0].ref === `tourney:${DAY}`, `n=${n}: paid once, ${prizeFor(n)} coins (rows ${db.rows.length})`)
  ok(m.paid && m.winPosted, `n=${n}: paid and posted`)
  ok(db.posts.filter(p => /CHAMPION/.test(p.embeds[0].title)).length === 1, `n=${n}: one winner post`)
}

// the bracket the game shows (GET /tourney/bracket): the hub's own rooms, usernames only, paged for a big field
const brOf = (hub, q = '') => hub.fetch(new Request(`https://tourney/bracket?day=${DAY}${q}`)).then(r => r.json())
function brMatches(hub, b, n, tag) {
  const m = hub.meta
  const rounds = [...new Set([...hub.rooms.values()].map(x => x.r))].sort((a, c) => a - c)
  ok(b.t === 'tnb' && b.status === m.status && b.round === m.round && b.entrants === n && b.remaining === hub.remaining(), `${tag}: the header is the hub's (${b.status} r${b.round} ${b.remaining}/${b.entrants})`)
  ok(b.cols.filter(c => c.drawn).map(c => c.r).join() === rounds.join(), `${tag}: every drawn round is there`)
  for (const r of rounds) {
    const rr = [...hub.rooms.values()].filter(x => x.r === r).sort((a, c) => a.i - c.i)
    const col = b.cols.find(c => c.r === r), d = b.rooms[r]
    ok(col.rooms === rr.length && col.done === rr.filter(x => x.status === 'done').length && col.live === rr.filter(x => x.status === 'live').length, `${tag} r${r}: room counts`)
    if (!d.list.length) continue
    for (const room of d.list) {
      const x = rr.find(y => y.i === room.i)
      const names = x.vids.map(v => hub.entrants.get(hub.byVid.get(v)).name)
      ok(room.p.map(p => p.n).join() === names.join(), `${tag} r${r} room ${room.i}: its players, by name`)
      ok(room.s === (x.status === 'done' ? 'done' : x.status === 'live' ? 'live' : 'pending'), `${tag} r${r} room ${room.i}: its status`)
      const w = room.p.findIndex(p => p.w)
      ok(x.status === 'done' ? (x.winner ? x.vids[w] === x.winner : w === -1) : w === -1, `${tag} r${r} room ${room.i}: its winner`)
      ok(x.status !== 'done' || room.p.every(p => p.w || p.out), `${tag} r${r} room ${room.i}: the rest are out`)
      // the line out of the room: the next round's room its winner was actually drawn into, matched by player
      const nxt = x.status === 'done' && x.winner ? [...hub.rooms.values()].find(y => y.r === r + 1 && y.vids.includes(x.winner)) : null
      ok(room.nx === (nxt ? nxt.i : null) && room.nk === (nxt ? nxt.vids.indexOf(x.winner) : null), `${tag} r${r} room ${room.i}: its winner's next room and seat (${room.nx}/${room.nk})`)
    }
  }
  // nothing but names: no account ids, seat ids, keys or room codes
  const raw = JSON.stringify(b)
  const secret = [...hub.entrants.values()].some(e => raw.includes(`"${e.uid}"`) || raw.includes(e.vid) || raw.includes(e.key)) || [...hub.rooms.values()].some(x => raw.includes(`"${x.code}"`))
  ok(!secret, `${tag}: no ids, seat keys or room codes in it`)
}
{
  // mid-tournament: round 1 half in, then round 2 drawn
  NOW = plan.openAt + 1000
  const rooms = fakeRooms(); globalThis.fetch = fakeDb()
  const hub = await makeHub({ storage: fakeStorage(), rooms })
  await hub.ensure(DAY)
  for (let k = 0; k < 16; k++) await hub.join(att(`u${k}`), { dev: `d${k}` })
  let b = await brOf(hub)
  ok(b.status === 'open' || b.status === 'scheduled', 'bracket before the start: no rounds yet')
  ok(b.cols.length === 0, 'bracket before the start: empty')
  NOW = plan.startAt; await runAlarm(hub); NOW += 1000; await runAlarm(hub)
  const r1 = [...hub.rooms.values()].filter(x => x.r === 1)
  for (const r of r1.slice(0, 3)) { const x = rooms.rooms.get(r.code); x.done = rankFor(x); await hub.fetch(new Request('https://tourney/room-result', { method: 'POST', body: JSON.stringify({ code: r.code, r: 1, i: r.i, ranked: x.done }) })) }
  const me = hub.entrants.get('u4')
  b = await brOf(hub, `&me=${me.vid}`)
  brMatches(hub, b, 16, 'bracket mid round 1')
  ok(b.cols.length === roundsFor(16) && b.cols.filter(c => !c.drawn).length === roundsFor(16) - 1, `bracket mid round 1: the rounds to come are there, not drawn (${b.cols.length})`)
  { const mr = [...hub.rooms.values()].find(x => x.r === 1 && x.vids.includes(me.vid)); ok(b.mine && b.mine[1][0] === mr.i && b.rooms[1].list.find(x => x.i === mr.i).p[b.mine[1][1]].n === me.name, 'bracket: the asker\'s own room and seat are marked') }
  ok((await brOf(hub, '&me=tffffffffffffff')).mine === null && (await brOf(hub, '&me=nonsense')).mine === null, 'bracket: a seat id that isn\'t his marks nothing')
  for (const r of r1.slice(3)) { const x = rooms.rooms.get(r.code); x.done = rankFor(x); await hub.fetch(new Request('https://tourney/room-result', { method: 'POST', body: JSON.stringify({ code: r.code, r: 1, i: r.i, ranked: x.done }) })) }
  b = await brOf(hub)
  brMatches(hub, b, 16, 'bracket round 2 drawn')
  ok(b.round === 2 && b.cols.find(c => c.r === 2).drawn && b.rooms[2].list.every(x => x.p.every(p => !p.out)), 'bracket round 2: drawn, nobody out yet')
  const winners1 = new Set(b.rooms[1].list.flatMap(x => x.p.filter(p => p.w).map(p => p.n)))
  ok(b.rooms[1].list.every(x => x.nx != null && b.rooms[2].list[x.nx].p[x.nk].n === x.p.find(q => q.w).n), 'bracket round 2: every round 1 room\'s line goes to the room its winner is in')
  ok(b.rooms[2].list.every(x => x.nx === null), 'bracket round 2: no lines out of rooms still playing')
  // LEAVE mid-room: the room tells the hub, he's out at once (the count drops), the room's result later agrees
  {
    const r2 = [...hub.rooms.values()].filter(x => x.r === 2)
    const room = r2[0], v = room.vids[0], e = hub.entrants.get(hub.byVid.get(v)), before = hub.remaining()
    const q = body => hub.fetch(new Request('https://tourney/room-quit', { method: 'POST', body: JSON.stringify(body) })).then(r => r.text())
    ok((await q({ code: 'XXXXXX', r: 2, i: room.i, vid: v })) === 'stale' && e.alive, 'room-quit: a wrong room code changes nothing')
    ok((await q({ code: room.code, r: 2, i: room.i, vid: r2[1].vids[0] })) === 'stale', 'room-quit: a seat from another room changes nothing')
    ok((await q({ code: room.code, r: 2, i: room.i, vid: v })) === 'ok' && !e.alive && e.outRound === 2 && hub.remaining() === before - 1, `room-quit: he's out at once (${before} → ${hub.remaining()})`)
    ok((await q({ code: room.code, r: 2, i: room.i, vid: v })) === 'stale' && hub.remaining() === before - 1, 'room-quit: a repeat changes nothing')
    const bq = await brOf(hub)
    const pq = bq.rooms[2].list.find(x => x.i === room.i).p[0]
    ok(pq.out && pq.f && !pq.w, 'room-quit: the bracket shows him out of his live room')
  }
  ok(b.rooms[2].list.flatMap(x => x.p.map(p => p.n)).every(n => winners1.has(n)), 'bracket round 2: only round 1\'s winners')
}
for (const n of [2, 5, 16, 40, 200]) {
  const { hub } = await field(n, { seed: n + 11 })
  const b = await brOf(hub)
  brMatches(hub, b, n, `bracket final n=${n}`)
  ok(b.status === 'done' && b.champion === hub.meta.championName, `bracket final n=${n}: the champion (${b.champion})`)
  const last = b.rooms[b.round].list
  ok(last.length === 1 && last[0].p.find(p => p.w)?.n === b.champion, `bracket final n=${n}: the last room's winner is the champion`)
}
{
  // a big field: paged, small enough to send, his page on request
  const { hub } = await field(900, { seed: 5 })
  const b = await brOf(hub)
  brMatches(hub, b, 900, 'bracket n=900')
  ok(b.rooms[1].pages === 5 && b.rooms[1].page === null && b.rooms[1].list.length === 0, `bracket n=900: round 1 (300 rooms) waits to be asked for (${b.rooms[1].pages} pages)`)
  ok(b.rooms[3].list.length === b.cols.find(c => c.r === 3).rooms, 'bracket n=900: a small round comes whole')
  const p2 = await brOf(hub, '&r=1&page=2')
  ok(p2.rooms[1].page === 2 && p2.rooms[1].list.length === 60 && p2.rooms[1].list[0].i === 120, 'bracket n=900: page 3 of round 1')
  brMatches(hub, p2, 900, 'bracket n=900 page 3')
  const big = JSON.stringify(p2).length
  ok(big < 60000, `bracket n=900: a page is small (${big} bytes)`)
  ok((await brOf(hub, '&pp=2')).page === 60, 'bracket: the test page size is ignored off a test server')
  const pz = await brOf(hub, '&r=1&page=99')
  ok(pz.rooms[1].page === 4, 'bracket n=900: a page past the end is the last one')
}

// rooms with nobody coming through (every seat a forfeit)
{
  const { hub } = await field(30, { noneEvery: 3, seed: 7 })
  ok(hub.meta.status === 'done', `rooms without a winner: it still finishes (${hub.meta.reason})`)
  const { hub: h2 } = await field(6, { noneEvery: 1, seed: 3 })
  ok(h2.meta.status === 'done' && h2.meta.reason === 'nobody' && !h2.meta.champion, 'every room empty: done, no champion, nothing paid')
}

// joins: sign-in, a second tap, a second account on the same device, before it opens, after the start, leaving
{
  NOW = plan.openAt - 5000
  const rooms = fakeRooms(); globalThis.fetch = fakeDb()
  const hub = await makeHub({ storage: fakeStorage(), rooms })
  await hub.ensure(DAY)
  ok((await hub.join(att('a'), { dev: 'x' })).why === 'early', 'before registration: not yet')
  NOW = plan.openAt + 10
  ok((await hub.join({ uid: null }, { dev: 'x' })).why === 'signin', 'a guest: sign in first')
  ok((await hub.join(att('a'), { dev: 'x' })).ok, 'joins')
  ok((await hub.join(att('a'), { dev: 'y' })).ok && hub.entrants.size === 1, 'a second tab: the same one entry')
  NOW += 2000
  ok((await hub.join(att('b'), { dev: 'x' })).why === 'device', 'a second account on the same device: no')
  NOW += 2000
  ok((await hub.join(att('c'), { dev: 'z' })).ok, 'another player')
  ok((await hub.leave(att('c'))).ok && hub.entrants.size === 1, 'leaves before the start')
  NOW = plan.startAt + 1
  ok((await hub.join(att('d'), { dev: 'w' })).why === 'closed', 'after the start: closed')
  await runAlarm(hub)
  ok(hub.meta.status === 'cancelled' && hub.meta.reason === 'few', 'one entrant: called off')
}

// a restart mid-round (a deploy): the hub comes back from storage, the round goes on, nothing doubles
{
  NOW = plan.openAt + 1000
  const storage = fakeStorage(), rooms = fakeRooms(), db = fakeDb(); globalThis.fetch = db
  let hub = await makeHub({ storage, rooms })
  await hub.ensure(DAY)
  for (let k = 0; k < 61; k++) await hub.join(att(`u${k}`), { dev: `d${k}` })
  NOW = plan.startAt; await runAlarm(hub); NOW += 1000; await runAlarm(hub)
  const r1 = [...hub.rooms.values()].filter(r => r.r === 1)
  ok(r1.length === 21 && r1.every(r => r.status === 'live'), `61 players: 21 rooms made (${r1.filter(r => r.status === 'live').length} live)`)
  // half the rooms report, then the hub restarts
  for (const r of r1.slice(0, 10)) { const x = rooms.rooms.get(r.code); x.done = rankFor(x); await hub.fetch(new Request('https://t/room-result', { method: 'POST', body: JSON.stringify({ code: r.code, r: 1, i: r.i, ranked: x.done }) })) }
  hub = await makeHub({ storage: fakeStorage(storage.shared), rooms })
  ok(hub.meta.round === 1 && [...hub.rooms.values()].filter(r => r.status === 'done').length === 10, 'after the restart: the same round, the same ten rooms in')
  ok(hub.remaining() === 61 - 10 * 2, `remaining after ten rooms of three: ${hub.remaining()}`)
  // the rest finish while it was down: the restart asks every live room at once (no wait for the poll)
  for (const r of r1.slice(10)) { const x = rooms.rooms.get(r.code); x.done = rankFor(x) }
  NOW += 1000; await runAlarm(hub)
  ok(hub.meta.round === 2, `asked straight after the restart: on to round 2 (round ${hub.meta.round})`)
  const inits = [...rooms.rooms.values()].reduce((n, x) => n + x.inits, 0)
  ok(inits === rooms.rooms.size, 'no room made twice')
  // two of round 2's rooms are lost (wiped by a deploy): made again with the same players and new codes
  NOW += 1000; await runAlarm(hub)
  const r2 = [...hub.rooms.values()].filter(r => r.r === 2)
  const lostOnes = r2.slice(0, 2).map(r => ({ i: r.i, code: r.code, vids: [...r.vids] }))
  for (const l of lostOnes) rooms.rooms.get(l.code).lost = true
  NOW += 31000; await runAlarm(hub); NOW += 1000; await runAlarm(hub)
  for (const l of lostOnes) { const r = hub.rooms.get(`room:02:${String(l.i).padStart(5, '0')}`); ok(r.code !== l.code && r.remakes === 1 && r.status === 'live' && JSON.stringify(r.vids) === JSON.stringify(l.vids), `lost room ${l.code}: made again as ${r.code}`) }
  // a late result from the lost room's old code is dropped
  const stale = await hub.roomResult({ code: lostOnes[0].code, r: 2, i: lostOnes[0].i, ranked: [{ vid: lostOnes[0].vids[0], place: 1, ovr: 90 }] })
  ok(stale === false, 'a result from the old code: dropped')
  // a spoofed result: a seat that isn't in the room
  const r2b = hub.rooms.get(`room:02:${String(lostOnes[1].i).padStart(5, '0')}`)
  ok((await hub.roomResult({ code: r2b.code, r: 2, i: r2b.i, ranked: [{ vid: 'tFAKE', place: 1, ovr: 99 }] })) === false, 'a result naming a stranger: dropped')
  // one room stalls: called at its limit on the builds as they stand
  const stall = r2[3]
  for (const r of r2) if (r !== stall) { const x = rooms.rooms.get(hub.rooms.get(`room:02:${String(r.i).padStart(5, '0')}`).code); x.done = rankFor(x) }
  NOW += 31000; await runAlarm(hub)
  ok(hub.meta.round === 2 && hub.rooms.get(`room:02:${String(stall.i).padStart(5, '0')}`).status === 'live', 'a stalled room holds the round until its limit')
  NOW += TN_JOIN_MS + TN_ROOM_MS; await runAlarm(hub)
  ok(rooms.rooms.get(stall.code).ended === true && hub.meta.round === 3, `at its limit: called, and the round moves on (round ${hub.meta.round})`)
  // a room lost more than TN_MAX_REMAKE times: nobody comes through it, the tournament still ends
  let g = 0
  while (hub.meta.status === 'running' && g++ < 100) {
    NOW += 31000; await runAlarm(hub)
    for (const r of [...hub.rooms.values()].filter(r => r.r === hub.meta.round && r.status === 'live')) {
      const x = rooms.rooms.get(r.code)
      if (r.i === 0 && hub.meta.round === 3) x.lost = true; else if (!x.done) x.done = rankFor(x)
    }
  }
  const r30 = hub.rooms.get('room:03:00000')
  ok(r30.remakes === TN_MAX_REMAKE && r30.status === 'done' && r30.winner === null, `a room lost ${TN_MAX_REMAKE + 1} times: nobody through it`)
  ok(hub.meta.status === 'done' && !!hub.meta.champion, 'and the tournament still crowns one')
  // the prize with the database down, then back: paid once
  db.rows.length = 0; hub.meta.paid = false; hub.meta.payTries = 0
  const realDb = globalThis.fetch
  globalThis.fetch = async (u, i) => (String(u).includes('coin_purchases') ? new Response('down', { status: 503 }) : realDb(u, i))
  NOW += 60000; await runAlarm(hub)
  ok(!hub.meta.paid && hub.meta.payTries >= 1 && (await storage.getAlarm()) != null, 'the database down: not paid, the alarm tries again')
  globalThis.fetch = realDb
  NOW += 60000; await runAlarm(hub); NOW += 60000; await runAlarm(hub)
  // two hubs (a restart while it pays) both try: one row
  const again = await makeHub({ storage: fakeStorage(storage.shared), rooms }); again.meta.paid = false
  await again.pay(); await hub.pay()
  ok(db.rows.length === 1 && hub.meta.paid, `the prize paid once (rows ${db.rows.length})`)
}

// Discord: the heads-up ten minutes out (once), a dead webhook never holds the start
{
  NOW = plan.openAt + 1000
  const rooms = fakeRooms(), db = fakeDb(); globalThis.fetch = db
  db.discordDown = true
  const hub = await makeHub({ storage: fakeStorage(), rooms })
  await hub.ensure(DAY)
  for (let k = 0; k < 5; k++) await hub.join(att(`u${k}`), { dev: `d${k}` })
  NOW = plan.announceAt + 1; await runAlarm(hub)
  ok(!hub.meta.announced && hub.meta.annTries === 1, 'Discord down: not posted, tried')
  db.discordDown = false
  NOW += 60000; await runAlarm(hub)
  ok(hub.meta.announced && db.posts.filter(p => /STARTS IN 10/.test(p.embeds[0].title)).length === 1, 'posted on the next try')
  NOW += 60000; await runAlarm(hub)
  ok(db.posts.filter(p => /STARTS IN 10/.test(p.embeds[0].title)).length === 1, 'and only once')
  db.discordDown = true
  NOW = plan.startAt; await runAlarm(hub)
  ok(hub.meta.status === 'running', 'the start goes ahead whatever Discord does')
  // the kill switch: off mid-run, it's called off
  const off = await makeHub({ storage: fakeStorage(hub.state.storage.shared), rooms, env: { TOURNEY_LIVE: '0' } })
  NOW += 1000; await off.alarm()
  ok(off.meta.status === 'cancelled' && off.meta.reason === 'off', 'kill switch: called off')
  ok((await off.join(att('zz'), { dev: 'q' })).why === 'off', 'kill switch: no joins')
}

Date.now = realNow
console.log(`${checks - fails}/${checks} checks passed`)
if (fails) process.exit(1)
