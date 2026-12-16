// BLACKTOP LIVE online: the wire, checked headless against the live room (live/src/btlive.js) in-process. A new
// device (hello v 2) and an old one (no v, an app build from before wire 2) in one game:
//   - the new one gets a snapshot every tick, written against the one it said it has, and reads every one back to
//     exactly the whole state; asking for a whole one (sk -1) gets one; a snapshot against one it lost asks again
//   - the old one gets wire 1 as it always did: every SEND_EVERY ticks, whole, with the last 1.5 s of events
//   - every event reaches the new one exactly once, through dropped snapshots (none lost, none twice)
//   - a dropped input loses no press (counts) and the referee keeps what each device said it has (sk) and draws (vk)
// Bundle and run from the repo root:
//   node_modules/.bin/esbuild scripts/btlive/net-check.mjs --bundle --platform=node --format=esm --outfile=/tmp/nc.mjs \
//     --define:import.meta.env='{"DEV":false}' --loader:.json=json && node /tmp/nc.mjs
import { BtLiveRoom } from '../../live/src/btlive.js'
import { snapIn, snapOf, SEND_EVERY, WIRE, WIRE3, EVENT_KEEP, lerpAt } from '../../src/lib/btlive/proto.js'
import { lagTicks, LAG_CAP_MS } from '../../src/lib/btlive/lagcomp.js'
import { T, DT, gticks } from '../../src/lib/btlive/tune.js'

let fails = 0
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${what}`); if (!c) fails++ }
const fakeWs = () => { const w = { got: [], send(d) { w.got.push(d) }, close() {} }; return w }

const r = new BtLiveRoom(null, {})
const ws = [fakeWs(), fakeWs()]
const hello = (i, v) => r.onMessage(ws[i], JSON.stringify({ t: 'hello', ...(v ? { v } : {}), vid: `v${i}`, name: `P${i}`, pos: 'guard', build: {}, look: {}, mode: '1v1' }))
hello(0, WIRE); hello(1, null)
r.stop()
const g = r.g
ok(!!g, 'the game starts with a new device and an old one in it')
for (const w of ws) w.got.length = 0

const hist = new Map()
let lastK = -1, ackK = -1, wrong = 0, applied = 0, asked = 0, whole = 0, k = 0, seenSq = new Set(), v2Bytes = 0, v1Bytes = 0, v1Every = new Set(), v1Events = 0
for (let t = 0; t < 36 * 90 && g.phase !== 'over'; t++) {
  // the new device: a message every other tick (one in eight lost), with the newest snapshot it has
  if (t % 2 === 0 && Math.random() > 0.125) r.onMessage(ws[0], JSON.stringify({ t: 'in', k: ++k, mx: 0, my: 0, x: g.players[0].x, y: g.players[0].y, vx: 0, vy: 0, h: 0, n: [0, 0, 0, 0, 0], sk: ackK, vk: g.tick - 3 }))
  r.tickOnce(Date.now())
  const want = JSON.stringify({ ...snapOf(g, [], null), e: 0, a: 0, st: 0, gn: 0 })
  // what the new device got this tick (one in ten dropped on the way)
  for (const d of ws[0].got.splice(0)) {
    v2Bytes += d.length
    const m0 = JSON.parse(d)
    if (m0.v !== WIRE) continue
    if (Math.random() < 0.1 || m0.k <= lastK) continue
    if (m0.bk == null) whole++
    const m = snapIn(m0, hist)
    if (!m) { ackK = -1; asked++; continue }
    lastK = m.k; ackK = m.k; applied++
    for (const e of m.e) seenSq.add(e.sq)
    if (JSON.stringify({ ...m, e: 0, a: 0, st: 0, gn: 0 }) !== want) { if (!wrong++) console.log(JSON.stringify(m).slice(0, 400), '\n', want.slice(0, 400)) }
  }
  for (const d of ws[1].got.splice(0)) { v1Bytes += d.length; const m = JSON.parse(d); if (m.t === 's') { v1Every.add(m.k % SEND_EVERY); if (m.v == null && Array.isArray(m.e) && m.b && !Array.isArray(m.b)) v1Events++ } }
}
const ticks = g.tick
ok(applied > ticks * 0.8 && wrong === 0, `the new device read ${applied} of ${ticks} ticks' snapshots back to the whole state, field for field (${wrong} wrong)`)
ok(whole >= 1, `...it got a whole one to start, and when it asked (${whole} whole)`)
ok(v1Every.size === 1 && v1Every.has(0) && v1Events > ticks / SEND_EVERY * 0.95, `the old device got wire 1: every ${SEND_EVERY} ticks, whole, the ball as an object (${v1Events} snapshots)`)
// every event the game made reached the new one, once each (the first whole snapshot has the ones before it)
ok(r.evq > 20 && seenSq.size === r.evq, `every event reached the new device through the dropped snapshots, once each (${seenSq.size} of ${r.evq})`)
console.log(`      bytes a second: new device ${Math.round(v2Bytes / (ticks / 36))} (36 a second), old device ${Math.round(v1Bytes / (ticks / 36))} (18 a second)`)
ok(v2Bytes < v1Bytes, '...the new device\'s snapshots, twice as many, are fewer bytes in all')

// a snapshot written against one the device doesn't have: it asks for a whole one
ws[0].got.length = 0
r.onMessage(ws[0], JSON.stringify({ t: 'in', k: ++k, mx: 0, my: 0, x: g.players[0].x, y: g.players[0].y, vx: 0, vy: 0, h: 0, n: [0, 0, 0, 0, 0], sk: lastK }))
r.tickOnce(Date.now())
const m0 = JSON.parse(ws[0].got.at(-1))
ok(m0.bk === lastK, 'the referee writes against the one the device said it has')
ok(snapIn(m0, new Map()) === null, '...and a device without that one asks again (snapIn null)')
ws[0].got.length = 0
r.onMessage(ws[0], JSON.stringify({ t: 'in', k: ++k, mx: 0, my: 0, x: g.players[0].x, y: g.players[0].y, vx: 0, vy: 0, h: 0, n: [0, 0, 0, 0, 0], sk: -1, vk: 123.7 }))
r.tickOnce(Date.now())
ok(JSON.parse(ws[0].got.at(-1)).bk == null, 'sk -1: a whole snapshot')
const st = r.seats.find(x => x.vid === 'v0').seat
ok(st.sk === -1 && st.vk === 123, 'the seat keeps what the device has (sk) and the tick it draws the others at (vk)')

// a press in a dropped message is carried by the next (the counts)
const before = st.n[3]
r.onMessage(ws[0], JSON.stringify({ t: 'in', k: ++k + 1, mx: 0, my: 0, x: g.players[0].x, y: g.players[0].y, h: 0, n: [0, 0, 0, before + 1, 0], sk: -1 }))
ok(st.n[3] === before + 1, 'a press whose own message was lost comes with the next one (no d, no rel, no vx: still taken)')

// the drawing: past the newest snapshot it's carried on a little, then waits
const buf = [{ k: 10, p: new Float32Array([0, 0]), b: [0, 0, 0] }, { k: 11, p: new Float32Array([1, 0]), b: [0, 0, 0] }]
const out = new Float32Array(2), ball = [0, 0, 0]
let o = lerpAt(buf, 12.5, out, ball, 3)
ok(Math.abs(out[0] - 2.5) < 1e-6 && Math.abs(o - 1.5) < 1e-9, 'a late snapshot: the others carry on the way they were going (1.5 ticks past: 2.5)')
o = lerpAt(buf, 20, out, ball, 3)
ok(Math.abs(out[0] - 4) < 1e-6, '...for 3 ticks at most')
o = lerpAt(buf, 10.5, out, ball, 3)
ok(Math.abs(out[0] - 0.5) < 1e-6 && o < 0, 'between two: eased')

// King of the Hill: two men QUIT between ticks and it's over. The last man's device sees the final (phase over, the
// final event), whether it's a new one or an old app: the end goes out as a tick of its own, newer than the last
for (const lastWire of [WIRE, null]) {
  const r = new BtLiveRoom(null, { SUPABASE_URL: 'http://sb', SUPABASE_SERVICE_ROLE_KEY: 'k' })
  globalThis.fetch = async () => ({ ok: true, json: async () => [] })
  r.setUp({ code: 'QUIT01', mode: 'koth', at: Date.now(), keys: { v0: 'k0', v1: 'k1', v2: 'k2' },
    players: [0, 1, 2].map(i => ({ vid: `v${i}`, name: `P${i}`, uid: null, pick: { name: 'Stephen Curry', pos: 'guard' } })) })
  clearTimeout(r.showTimer)
  const ws = [fakeWs(), fakeWs(), fakeWs()]
  const wires = [WIRE, WIRE, lastWire]
  ws.forEach((w, i) => r.onMessage(w, JSON.stringify({ t: 'hello', ...(wires[i] ? { v: wires[i] } : {}), vid: `v${i}`, key: `k${i}` })))
  r.stop()
  // each device as the screen takes snapshots: only a newer tick than its last
  const dev = ws.map(() => ({ lastK: -1, hist: new Map(), m: null, final: false }))
  const take = () => ws.forEach((w, i) => {
    for (const d of w.got.splice(0)) {
      const m0 = JSON.parse(d); if (m0.t !== 's' || m0.k <= dev[i].lastK) continue
      const m = snapIn(m0, dev[i].hist); if (!m) continue
      dev[i].lastK = m.k; dev[i].m = m
      if (m.e.some(e => e.e === 'final')) dev[i].final = true
    }
  })
  for (let t = 0; t < 36 * 5; t++) { r.tickOnce(Date.now()); take() }
  r.onMessage(ws[0], JSON.stringify({ t: 'quit' })); r.stop(); take()
  ok(r.g.phase !== 'over' && dev[2].m.gn?.[r.seats.findIndex(x => x.vid === 'v0')], `${lastWire ? 'new' : 'old'} app: one QUIT, the game goes on and the others see him gone at once`)
  r.onMessage(ws[1], JSON.stringify({ t: 'quit' })); r.stop(); take()
  ok(r.g.phase === 'over' && dev[2].m.ph === 'over' && dev[2].final, `${lastWire ? 'new' : 'old'} app: the second QUIT ends it between ticks, and the last man's screen gets the final`)
}

// wire 3: a man's device speaks, and the referee passes his spot and what his device has him doing straight on to the
// other wire 3 screens (never to his own, never to an older app), cleaned; and the tick his screen drew the man with
// the ball at is what the referee rewinds to (capped), an older app keeping the round-trip rule
{
  const r = new BtLiveRoom(null, {})
  const ws = [fakeWs(), fakeWs(), fakeWs(), fakeWs()], wires = [WIRE3, WIRE3, WIRE, null]
  ws.forEach((w, i) => r.onMessage(w, JSON.stringify({ t: 'hello', ...(wires[i] ? { v: wires[i] } : {}), vid: `w${i}`, name: `P${i}`, pos: i % 2 ? 'big' : 'guard', build: {}, look: {}, mode: '2v2' })))
  r.stop()
  const g = r.g
  while (g.phase !== 'live') r.tickOnce(Date.now())
  const seatOf = vid => r.seats.findIndex(x => x.vid === vid)
  ws.forEach(w => { w.got.length = 0 })
  const a = seatOf('w0')
  r.onMessage(ws[0], JSON.stringify({ t: 'in', k: 5, mx: 0.5, my: 0, x: 20.123, y: 900, vx: 99, vy: -3, h: 0, n: [0, 0, 0, 0, 0], sk: -1, vk: g.tick - 2,
    c: [3, 4, 0, 0, 0, 1, 0, 0, 0, 2, 1, 0, 1] }))
  const ps = ws.map(w => w.got.map(d => JSON.parse(d)).filter(m => m.t === 'p'))
  const p = ps[1][0]
  ok(ps[1].length === 1 && p.i === a && p.k === 5 && Number.isFinite(p.r), 'wire 3: his device speaks, the other wire 3 screen hears it at once (no tick waited for), with the referee\'s clock')
  ok(!ps[0].length && !ps[2].length && !ps[3].length, '...never his own screen, a wire 2 screen or an old app')
  ok(p.x === 20.12 && p.y === 52 && p.vx === 30 && p.vy === -3 && p.c?.[0] === 3 && p.c[9] === 2, `...cleaned: on the floor, a real speed, what his device has him doing (${JSON.stringify(p)})`)
  r.onMessage(ws[0], JSON.stringify({ t: 'in', k: 4, x: 1, y: 1, n: [0, 0, 0, 0, 0] }))
  ok(ws[1].got.map(d => JSON.parse(d)).filter(m => m.t === 'p').length === 1, '...an older message come late is not passed on')
  r.tickOnce(Date.now())
  const L = r.lag
  const b = seatOf('w2')
  if (L) {
    ok(L.view[a] === 2 && lagTicks(L, a) === 2, `wire 3: the rewind is how far behind his screen had the man with the ball (${L.view[a]} ticks)`)
    L.view[a] = 40
    ok(lagTicks(L, a) === Math.round(LAG_CAP_MS / (1000 / 36)), `...never more than the cap (${LAG_CAP_MS} ms)`)
    ok(L.view[b] === -1, '...a wire 2 screen keeps the round-trip rule')
  } else ok(false, 'the room keeps a lag history')
}

// a device's word on its own man (12-15): over time no farther than he can run. One device keeps saying its man is
// three times as far on as his top speed takes him (a lie, every tick), the other one runs him at his top speed
// honestly, then stands still through a 400 ms stall and lands the whole run at once (a bad line): the liar is held
// to his speed, the honest one is never held back, the stall's catch-up lands at once
{
  const r = new BtLiveRoom(null, {})
  const ws = [fakeWs(), fakeWs()]
  ws.forEach((w, i) => r.onMessage(w, JSON.stringify({ t: 'hello', v: WIRE3, vid: `s${i}`, name: `P${i}`, pos: 'guard', build: {}, look: {}, mode: '1v1' })))
  r.stop()
  const g = r.g
  while (g.phase !== 'live') r.tickOnce(Date.now())
  const P = g.players, si = i => r.seats.findIndex(x => x.vid === `s${i}`)
  const L = P[si(0)], H = P[si(1)]
  const top = p => p.R.top * DT          // (ft a tick)
  const hx0 = H.x, ly = L.y, hy = H.y
  let k = 0, hx = hx0, held = 0, worst = 0, ran = 0, dir = 1
  for (let t = 0; t < 36 * 3; t++) {
    k++
    // (the liar: always three times on from where the referee has him, across the floor and back, so no line stops him)
    if (L.x > 48) dir = -1; else if (L.x < 8) dir = 1
    const lx = L.x + 3 * top(L) * dir, lx1 = L.x
    r.onMessage(ws[0], JSON.stringify({ t: 'in', k, mx: 1, my: 0, x: lx, y: ly, vx: 0, vy: 0, h: 0, n: [0, 0, 0, 0, 0] }))
    // (the honest one: his top speed with the ball or without, a stall from 1.5 s to 1.9 s with nothing heard)
    hx = Math.max(2, Math.min(54, hx + top(H) * 0.95 * Math.sign(28 - hx0 || 1)))
    const stalled = t >= 54 && t < 68
    if (!stalled) r.onMessage(ws[1], JSON.stringify({ t: 'in', k, mx: 1, my: 0, x: hx, y: hy, vx: 0, vy: 0, h: 0, n: [0, 0, 0, 0, 0] }))
    else held++
    r.seats.forEach(x => { x.seat.heard = Date.now() })
    r.tickOnce(Date.now())
    if (g.phase !== 'live') break
    if (!stalled && t > 70) worst = Math.max(worst, Math.abs(H.x - hx))
    ran += Math.abs(L.x - lx1)
  }
  const could = top(L) * 36 * 3
  ok(ran <= could * T.remoteRate + top(L) * T.moveSpeed * gticks(T.remoteBank) + 0.5, `a device that says its man is three times as fast is held to his speed (${ran.toFixed(1)} ft in 3 s; he can run ${could.toFixed(1)})`)
  ok(worst < 0.3, `...an honest one at his top speed is never held back, and a 400 ms stall's catch-up lands at once (worst ${worst.toFixed(2)} ft off after it)`)
}

console.log(fails ? `\n${fails} FAILED` : '\nall ok')
process.exit(fails ? 1 : 0)
