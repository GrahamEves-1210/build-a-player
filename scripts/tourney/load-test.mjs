// The daily tournament against a real local server (wrangler dev), with real sockets: N bots join a test tournament,
// play every round's auctions (bidding and passing at random), a few never show for their room, a few quit mid-way,
// a few watchers poll the banner's numbers. Checks one champion, the bracket, the counter, the joins' guards.
//   cd live && npx wrangler dev --port 8791 --var TOURNEY_TEST:1
//   node scripts/tourney/load-test.mjs [bots=63] [server=http://127.0.0.1:8791] [--restart-at-round=1]
// (TOURNEY_TEST lets a local server run a tournament on a given clock with test accounts; the real one never has it.)

const N = +(process.argv[2] || 63)
const HTTP = process.argv[3] || 'http://127.0.0.1:8791'
const WS = HTTP.replace(/^http/, 'ws')
const id = `lt${Date.now().toString(36)}`
const START_IN = 20000
const t0 = Date.now()
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s]`, ...a)
let fails = 0
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${msg}`); if (!c) fails++ }
const sleep = ms => new Promise(r => setTimeout(r, ms))

const startAt = Date.now() + START_IN
const make = await (await fetch(`${HTTP}/tourney/info?test=${id}&startAt=${startAt}&openMs=3600000&sport=nfl`)).json()
ok(make.status === 'open' || make.status === 'scheduled', `test tournament made (${make.status}), starts in ${START_IN / 1000}s`)

const NO_SHOW = new Set([5, 17, 29])           // never take their first room
const QUITTER = new Set([8, 40])               // quit their first room after a couple of cards
const stats = { roomsEntered: 0, bids: 0, passes: 0, quits: 0, hubMsgs: 0, remaining: [] }
const seenRooms = new Map()                     // code → Set(vid)
const bots = []

function hubSocket(bot) {
  const ws = new WebSocket(`${WS}/tourney?test=${id}`)
  bot.hub = ws
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', testUid: bot.uid, testName: bot.name, dev: bot.dev }))
  ws.onmessage = e => {
    const m = JSON.parse(e.data); stats.hubMsgs++
    if (m.t === 'joined') bot.joinRes = m
    if (!m.me) return
    bot.state = m
    if (m.status === 'running' && m.me.room?.code && m.me.room.status === 'live' && !bot.rooms.has(m.me.room.code)) enterRoom(bot, m.me.room.code, m.me.seat)
    if (m.status === 'done' || m.status === 'cancelled') bot.final = m
  }
  ws.onclose = () => { if (!bot.stop) setTimeout(() => hubSocket(bot), 500) }
  ws.onerror = () => {}
}
function enterRoom(bot, code, seat) {
  bot.rooms.add(code)
  if (!seenRooms.has(code)) seenRooms.set(code, new Set())
  seenRooms.get(code).add(seat.vid)
  if (bot.rooms.size === 1 && NO_SHOW.has(bot.k)) { log(`${bot.name} no-shows room ${code}`); return }
  stats.roomsEntered++
  const ws = new WebSocket(`${WS}/auction/room/${code}`)
  bot.room = ws
  let lots = 0
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', vid: seat.vid, key: seat.key }))
  ws.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.t !== 'state' || !m.st) return
    const s = m.st
    if (s.stage === 'done') { try { ws.close() } catch {} return }
    if (s.stage !== 'lot' || bot.acted === `${code}:${s.n}`) return
    bot.acted = `${code}:${s.n}`
    lots++
    if (QUITTER.has(bot.k) && bot.rooms.size === 1 && lots >= 2) { if (bot.quit) return; bot.quit = true; stats.quits++; log(`${bot.name} quits room ${code}`); ws.send(JSON.stringify({ t: 'quit' })); return }
    // after the spin (the server turns away a bid before it), one move: a bid a step over the high, or a pass
    const wait = Math.max(0, 3500 - (s.el ?? 0)) + 100 + Math.random() * 600
    setTimeout(() => {
      if (ws.readyState !== 1) return
      const high = s.high?.amount ?? 0
      if (s.high?.vid !== seat.vid && Math.random() < 0.45) { stats.bids++; ws.send(JSON.stringify({ t: 'bid', n: s.n, amount: high + 1 })) }
      else { stats.passes++; ws.send(JSON.stringify({ t: 'pass', n: s.n })) }
    }, wait)
  }
  ws.onerror = () => {}
}

// the field joins over a few seconds
for (let k = 0; k < N; k++) {
  const bot = { k, uid: `bot${k}`, name: `BOT${k}`, dev: `dev-${id}-${k}`, rooms: new Set() }
  bots.push(bot); hubSocket(bot)
  if (k % 10 === 9) await sleep(150)
}
await sleep(1500)
for (const b of bots) b.hub.send(JSON.stringify({ t: 'join', dev: b.dev }))
await sleep(2500)
ok(bots.every(b => b.joinRes?.ok), `all ${N} joined (${bots.filter(b => b.joinRes?.ok).length})`)

// the guards: a second tab of the same account, a second account on the same device, a guest
{
  const probe = (hello, join) => new Promise(res => {
    const ws = new WebSocket(`${WS}/tourney?test=${id}`)
    ws.onopen = () => { ws.send(JSON.stringify(hello)); setTimeout(() => ws.send(JSON.stringify(join)), 200) }
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'joined') { res(m); ws.close() } }
    setTimeout(() => res(null), 5000)
  })
  const dup = await probe({ t: 'hello', testUid: 'bot0', testName: 'BOT0', dev: bots[0].dev }, { t: 'join', dev: bots[0].dev })
  ok(dup?.ok === true && dup.entrants === N, `a second tab of the same account: still one entry (${dup?.entrants})`)
  const alt = await probe({ t: 'hello', testUid: 'alt1', testName: 'ALT', dev: bots[1].dev }, { t: 'join', dev: bots[1].dev })
  ok(alt?.ok === false && alt.why === 'device', `a second account on the same device: turned away (${alt?.why})`)
  const guest = await probe({ t: 'hello', dev: 'guestdev' }, { t: 'join', dev: 'guestdev' })
  ok(guest?.ok === false && guest.why === 'signin', `a guest: sign in first (${guest?.why})`)
  // a flood from one socket is cut off
  const flood = await new Promise(res => {
    const ws = new WebSocket(`${WS}/tourney?test=${id}`)
    ws.onopen = () => { for (let i = 0; i < 60; i++) ws.send(JSON.stringify({ t: 'ping' })) }
    ws.onclose = e => res(e.code)
    setTimeout(() => res(null), 4000)
  })
  ok(flood === 1008, `a socket flooding the hub: closed (${flood})`)
}

// watchers: the banner's numbers, polled while it runs
const watch = []
let watching = true
for (let w = 0; w < 20; w++) (async () => { while (watching) { try { const j = await (await fetch(`${HTTP}/tourney/info?test=${id}`)).json(); watch.push(j) } catch {} await sleep(1000 + Math.random() * 500) } })()

// let it run
const LIMIT = 30 * 60 * 1000
let lastRound = 0, lastRemaining = Infinity, monotone = true
while (Date.now() - t0 < LIMIT) {
  await sleep(2000)
  const s = bots.find(b => b.state)?.state
  if (!s) continue
  if (s.status === 'running') {
    if (s.round !== lastRound) { log(`round ${s.round}${s.rounds ? ` of ${s.rounds}` : ''}: ${s.rooms} rooms, ${s.remaining} remaining`); lastRound = s.round }
    if (s.remaining > lastRemaining) monotone = false
    lastRemaining = Math.min(lastRemaining, s.remaining)
  }
  if (bots.every(b => b.final)) break
}
watching = false
const fin = bots[0].final
log(`finished: ${fin?.status} · champion ${fin?.champion} · ${fin?.round} rounds · ${stats.roomsEntered} room entries, ${stats.bids} bids, ${stats.passes} passes, ${stats.quits} quits, ${stats.hubMsgs} hub messages, ${watch.length} banner polls`)
ok(fin?.status === 'done' && !!fin.champion, 'the tournament finished with a champion')
ok(bots.every(b => b.final?.champion === fin?.champion), 'every player sees the same champion')
ok(bots.filter(b => b.final?.me?.champion).length === 1, 'exactly one player is told he is champion')
ok(bots.filter(b => b.final?.me?.alive).length === 1, 'exactly one left standing')
ok(monotone, 'the players-remaining counter only ever went down')
ok([...NO_SHOW].filter(k => k < N).every(k => bots[k].final?.me?.outRound === 1 && !bots[k].final?.me?.alive), 'the no-shows went out in round 1')
ok([...QUITTER].filter(k => k < N).every(k => bots[k].final?.me?.outRound === 1), 'the quitters went out in round 1')
ok([...seenRooms.values()].every(v => v.size >= 2 && v.size <= 3), 'every room had 2 or 3 seats')
ok(watch.length > 0 && watch.every(j => j.t === 'tn'), 'the banner numbers answered all through')
for (const b of bots) { b.stop = true; try { b.hub.close() } catch {} try { b.room?.close() } catch {} }
console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
