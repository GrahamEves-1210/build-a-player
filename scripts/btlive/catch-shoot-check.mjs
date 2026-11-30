// BLACKTOP LIVE: the catch-and-shoot (player report 11-29: "if you catch and shoot immediately you miss no matter
// what"). A 2v2 possession: his big has it on the wing, he's at the top of the key, the big passes it to him and he
// presses SHOOT 0, 1, 3 or 6 ticks after the catch (as his own screen shows the catch) and lets go at the meter's
// ideal: a perfect release. A green goes in (referee.judgeShot), so every perfect shot that isn't blocked has to.
//   practice  the step on this device, the meter as engine.js times it (meterWatch: from the press if it was inside
//             220 ms of the shot starting, else from the shot starting), the quality in the next tick's input
//   online    the referee's step and seat (proto.js seatMsg / seatInput, sim.js remoteQ, the lag compensation) on a
//             line with a round trip of 0, 60, 120 and 200 ms: the device sees the referee's snapshots a one-way trip
//             late, its input gets there a one-way trip late. The device's choice of when his shot goes up is the
//             engine's own (proto.js deviceShot); the press, the meter and the release are engine.js's rules
// --old: the device without deviceShot's 'adopt' (before 11-29: a press on the catch got to the referee before the
//        device's snapshots had him past the catch, the referee started the shot, the device never sent its release
//        and the referee let it go late: q 0)
// Bundle and run from scripts/btlive:
//   ../../node_modules/.bin/esbuild catch-shoot-check.mjs --bundle --platform=node --format=esm --outfile=/tmp/cs.mjs \
//     --define:import.meta.env='{"DEV":false,"PROD":true}' && node /tmp/cs.mjs [--n=60] [--old]
import { createGame, step, cpuInput, flatBuild, setLag, meterQuality, HZ, T } from '../../src/lib/btlive/index.js'
import { lagNew, lagRecord } from '../../src/lib/btlive/lagcomp.js'
import { seatNew, seatMsg, seatInput, relMsg, deviceShot } from '../../src/lib/btlive/proto.js'

const args = process.argv.slice(2)
const N = Number(args.find(a => a.startsWith('--n='))?.slice(4)) || 60
const OLD = args.includes('--old')
const STEP = 1000 / HZ
let fails = 0
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'}  ${what}`); if (!cond) fails++ }
const man = (id, pos, g = 7) => ({ id, name: id, pos, build: flatBuild(pos, g) })
const LV = 'pro'

// the possession: his big (1) on the wing with it, him (0) at the top of the key, their men on them
function setup(seed) {
  const s = createGame({ teams: [[man('a', 'guard'), man('c', 'big', 6)], [man('b', 'guard', 8), man('d', 'big')]], seed: `cs-${seed}`, mode: '2v2' })
  for (let i = 0; i < 600 && s.phase !== 'live'; i++) step(s, s.players.map((_, j) => cpuInput(s, j, LV)))
  const me = s.players[0], mate = s.players[1]
  s.poss = 0; s.ball.holder = 1; s.ball.st = 'held'; s.mustClear = null; s.clock = 600
  me.x = 20 + (seed % 5) * 0.4; me.y = 34; mate.x = 40; mate.y = 26; me.vx = me.vy = mate.vx = mate.vy = 0
  s.players[2].x = 21; s.players[2].y = 29.5 - (seed % 3) * 0.5; s.players[3].x = 38; s.players[3].y = 23
  for (let t = 0; t < 8; t++) step(s, [{}, {}, cpuInput(s, 2, LV), cpuInput(s, 3, LV)])
  return s
}
const PASS = { pass: true, mx: -1, my: 0.4 }
const verdictOf = (s, out) => {
  for (const e of s.events) {
    if (e.e === 'release' && e.pid === 0) out.rel = { q: e.q, made: s.ball.verdict?.made }
    if (e.e === 'block' && e.on === 0 && !out.rel) out.blocked = true
    if (e.e === 'noshot' && e.pid === 0) out.noshot = true
  }
}

// ── practice: this device's step ──────────────────────────────────────────────────────────────────
function practice(k, seed) {
  const s = setup(seed), me = s.players[0]
  let catchT = -1, aT0 = null, t0 = null, q = null, held = false
  const out = {}
  for (let t = 0; t < 4 * HZ && !out.rel && !out.blocked && !out.noshot; t++) {
    const mi = { mx: 0, my: 0, shoot: held }
    if (me.act === 'gather' && t0 != null) { if (q != null) { mi.shoot = false; mi.q = q; q = null; held = false } else mi.shoot = true }
    step(s, [mi, t === 0 ? PASS : {}, cpuInput(s, 2, LV), cpuInput(s, 3, LV)])
    verdictOf(s, out)
    if (catchT < 0 && s.events.some(e => e.e === 'catch' && e.pid === 0)) catchT = s.tick
    const now = s.tick * STEP
    // (the press: on the tick k after the catch, at that tick's moment)
    if (catchT >= 0 && aT0 == null && s.tick === catchT + k) { aT0 = now; held = true }
    if (me.act === 'gather' && t0 == null) t0 = now - aT0 < 220 ? aT0 : now - STEP
    if (t0 != null && q == null && held && me.act === 'gather' && now + STEP >= t0 + me.shot.spec.ideal) q = meterQuality(me.shot.spec, me.shot.spec.ideal)
  }
  return out
}

// ── online: the referee, and his device a one-way trip away ───────────────────────────────────────
function online(k, seed, rtt) {
  const g = setup(seed), me = g.players[0]
  const L = lagNew(4); L.rtt[0] = rtt; L.on[0] = 1; setLag(g, L)
  const seat = seatNew()
  const ow = Math.round(rtt / 2 / STEP)
  const view = []                                   // the referee's word on him, by tick, as a snapshot carries it
  const wire = []                                   // his device's messages on their way: [arrives at tick, msg]
  const dev = { n0: 0, aUsed: 0, aT0: -1e9, hold: false, local: null, t0: null, rel: null, lc: -1, k: 0, spec: null }
  const out = {}
  for (let t = 0; t < 5 * HZ && !out.rel && !out.blocked && !out.noshot; t++) {
    const now = g.tick * STEP
    // the device, this tick: the newest snapshot it has is the referee's of a one-way trip ago
    const v = view[g.tick - ow]
    if (v) {
      if (dev.lc < 0 && v.has) dev.lc = g.tick
      if (dev.lc >= 0 && g.tick === dev.lc + k && !dev.hold) { dev.n0++; dev.aT0 = now; dev.hold = true }
      if (dev.local?.act === 'follow' && g.tick >= dev.local.until) dev.local = null
      const act = dev.local ? dev.local.act : v.act
      let go = deviceShot({ has: v.has, act, noAct: v.noAct, local: dev.local, unused: dev.aUsed !== dev.n0, fresh: now - dev.aT0 <= T.shootBuffer * 1000 })
      if (OLD && go === 'adopt') go = null
      if (go) { dev.aUsed = dev.n0; dev.local = { act: 'gather', sn: dev.n0 } }
      // his meter (meterWatch): on as he goes up, by the device's word or the snapshot's
      if (dev.t0 == null && (dev.local?.act === 'gather' || act === 'gather')) { dev.t0 = now - dev.aT0 < 220 ? dev.aT0 : now - STEP; dev.spec = v.spec }
      if (dev.t0 != null && dev.hold && now + STEP >= dev.t0 + T.jIdealMs) {
        dev.hold = false
        // (letGo: the release goes to the referee only for a shot this device has as its own)
        if (dev.local?.act === 'gather') { dev.rel = relMsg(dev.local.sn, 1, 0, dev.spec?.win ?? 40); dev.local = { act: 'follow', until: g.tick + Math.round(T.follow * HZ) } }
      }
    }
    wire.push([g.tick + ow, { t: 'in', k: ++dev.k, mx: 0, my: 0, x: me.x, y: me.y, vx: me.vx, vy: me.vy, h: dev.hold ? 1 : 0, n: [dev.n0, 0, 0, 0, 0], d: [], rel: dev.rel }])
    while (wire.length && wire[0][0] <= g.tick) seatMsg(seat, wire.shift()[1], now)
    if (seat.relDone >= (dev.rel?.sn ?? 1e9)) dev.rel = null
    step(g, [seatInput(seat, g, 0), t === 0 ? PASS : {}, cpuInput(g, 2, LV), cpuInput(g, 3, LV)])
    lagRecord(L, g)
    verdictOf(g, out)
    view[g.tick] = { act: me.act, noAct: me.noAct, has: g.phase === 'live' && g.ball.st === 'held' && g.ball.holder === 0, spec: me.shot ? { ...me.shot.spec } : null }
  }
  return out
}

function row(name, fn) {
  let shots = 0, made = 0, blk = 0, none = 0
  for (let i = 0; i < N; i++) { const r = fn(i); if (r.blocked) blk++; else if (r.rel) { shots++; if (r.made ?? r.rel.made) made++ } else none++ }
  const rate = shots ? made / shots : 0
  console.log(`  ${name.padEnd(34)} perfect releases ${String(shots).padStart(3)}  in ${String(made).padStart(3)} (${Math.round(rate * 100)}%)  blocked ${blk}  no shot ${none}`)
  return { rate, shots, none }
}
console.log(`catch-and-shoot, a perfect release, ${N} tries each${OLD ? ' (--old: the device without adopt)' : ''}`)
console.log('practice')
for (const k of [0, 1, 3, 6]) { const r = row(`SHOOT ${k} ticks after the catch`, i => practice(k, i)); ok(r.shots >= N * 0.7 && r.rate === 1, `practice, ${k} ticks: every perfect release that isn't blocked goes in`) }
for (const rtt of [0, 60, 120, 200]) {
  console.log(`online, round trip ${rtt} ms`)
  for (const k of [0, 1, 3, 6]) { const r = row(`SHOOT ${k} ticks after the catch`, i => online(k, i, rtt)); ok(r.shots >= N * 0.7 && r.rate >= 0.95, `online ${rtt} ms, ${k} ticks: a perfect release goes in (${Math.round(r.rate * 100)}%)`) }
}
console.log(fails ? `\n${fails} FAILED` : '\nall ok')
process.exit(fails ? 1 : 0)
