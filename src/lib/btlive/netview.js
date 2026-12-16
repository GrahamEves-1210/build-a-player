// BLACKTOP LIVE online: where a device draws everyone it doesn't move itself (the other men, the ball), from what the
// line brings (the referee's snapshots, and wire 3's relays of each other man's own device). Pure: the screen
// (src/components/btlive/engine.js) and the line's bench (scripts/btlive/net-bench.mjs) run this same code, so what
// the bench measures through a real line is what a phone draws.
//
// Two sources, as before (engine.js had this inline until 12-15):
//   - the snapshots: drawn a beat behind the referee, eased between the two around that moment (proto.js lerpAt). The
//     beat is the jitter buffer: as far behind as it takes for the next snapshot to have come nearly every time,
//     measured off the line as it goes (each snapshot's arrival against its tick: the earliest is the line at its
//     quickest, the clock offset; how much later than that each one came is the jitter), and no farther;
//   - a relay (wire 3): another man's own device's word on him, carried on from there the way he was going (his own
//     steps, moveLocal, with the stick he had) for as long as the word took to get here. Drawn nearly as he is now.
// A change of source, a late snapshot, a new word: the difference is eased in, never jumped on the screen; a big one
// (a reset between plays) is shown as it is.
import { HZ, DT, COURT, T, gticks } from './tune.js'
import { lerpAt } from './proto.js'
import { moveLocal } from './sim.js'

const STEP = 1000 / HZ
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const VK = DT / STEP                     // (ft a ms, for a speed in ft a game second)
const W = 72                             // (the last 2 s of arrivals the line is judged on)

// the knobs (the bench tries others: scripts/btlive/net-bench.mjs --views=...; VIEW_OLD is how it was before 12-15)
//   extrap   a relay is carried on at most this long (ms) past his device's word
//   firm     ...stepped with his own stick this long (ms), past that straight on at his speed x damp (a man changes his
//            mind: the farther ahead, the less a guess is worth)
//   stale    a word older than this (ms): the snapshots again
//   rjMs     the relays' 90th-percentile lateness past which they're too uneven to draw from (the snapshots then;
//            Infinity: never. The snapshots are always older than the relays, so on a bad line they were the worse
//            of the two: 12-15, measured, the other man 435 ms old against 220 ms off his relays at a 200 ms round trip)
//   tau      a correction is eased in over about this long (ms; 'auto': 100 on a quick line to 160 on a slow one);
//            capK: x the most a frame may move him
//   pct      the lateness percentile the snapshots' beat covers; pad: plus this part of the gap between snapshots
//   delayMax the most the beat ever is: this many ticks plus the late ones (wire 1's fixed beat)
//   age      how old a relay is taken to be: 'arrival' (since it landed, plus half the round trip and his own half) or
//            'clock' (against the referee's clock it carries, r: a word held up on the way down is that much older)
//   ballNow  the ball, out of anyone's hands, drawn where the referee has it now, not a beat behind (ballNow below)
export const VIEW = { extrap: 400, firm: 150, damp: 0.5, stale: 400, rjMs: Infinity, tau: 'auto', capK: 1, pct: 0.9, pad: 0.4, delayMax: Math.round(0.2 * HZ), age: 'arrival', ballNow: true }
export const VIEW_OLD = { extrap: 120, firm: Infinity, damp: 1, stale: 400, rjMs: 90, tau: 100, capK: 1, pct: 0.9, pad: 0.4, delayMax: Math.round(0.2 * HZ), age: 'arrival', ballNow: false }

export function viewNew(N, opt = {}) {
  const f = n => new Float32Array(n)
  return {
    N, o: { ...VIEW, ...opt },
    // the snapshots: os, when each came against its tick; late, how much later than the quickest; gap, ticks between
    os: new Float64Array(W), late: f(W), on: 0, gap: 2, off: null, lag: null, lagT: 0, rk: null, starve: 0, over: 0, buf: [], pt: null,
    E: f(N * 2 + 3), raw: f(N * 2 + 3), vel: f(N * 2 + 3), LP: f(N * 2),
    // the relays: RP, the latest per man; ros/rlate/ron as the snapshots'; rj: too uneven to draw from
    RP: Array(N).fill(null), ros: new Float64Array(W), rlate: f(W), ron: 0, rj: false, roff: 0, rtts: [], rttAt: -1,
    // how each man is drawn: from his device's word (mode 1) or the snapshots (0); T, TV: the spot read off them and
    // its speed; ER: what's left of a correction being eased in; DP: last frame's drawn spot
    mode: new Int8Array(N), T: f(N * 2), TV: f(N * 2), ER: f(N * 2), DP: f(N * 2), wasT: false,
    // out: the drawn spots (DX, DY) and the ball (DB); vkx: the referee's tick the man with the ball is drawn at
    DX: f(N), DY: f(N), DB: [0, 0, 0], vkx: null, GH: { p: null, ev: [], out: [0, 0, 0, 0] },
    // the ball now (ballNow): the newest snapshot's tick, the ball on the one before (its speed on the floor), what's
    // left of a correction (BE), last frame's spot and whether it was drawn this way (bOn)
    lastK: -1, pb: null, BE: [0, 0, 0], BP: [0, 0, 0], bOn: false,
    // (sh: the shot in the air as drawn: whose, from where, and how far into its flight, ticks)
    sh: null,
  }
}

const qAt = (a, pct) => { const b = Array.from(a).sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * pct))] }

// a snapshot came (now: ms, this device's clock; k: its tick; gap: ticks since the one before, 0 the first;
// pos: x, y per man; ball: [x, y, z])
export function viewSnap(V, k, gap, pos, ball, now) {
  const o = now - k * STEP, n = V.on++ % W, full = Math.min(V.on, W)
  V.os[n] = o
  let lo = Infinity
  for (let i = 0; i < full; i++) if (V.os[i] < lo) lo = V.os[i]
  V.off = lo
  V.late[n] = o - lo
  if (gap > 0 && gap < 8) V.gap += (gap - V.gap) * 0.1
  if (V.on % 6 === 1 || V.lag == null) {
    const late = full < 8 ? 120 : qAt(V.late.subarray(0, full), V.o.pct)
    V.lagT = clamp((V.gap + V.o.pad) * STEP + late, 1.2 * STEP, V.o.delayMax * STEP + late)
    if (V.lag == null) V.lag = V.lagT
  }
  V.buf.push({ k, p: pos, b: ball })
  if (V.buf.length > 90) V.buf.shift()
  if (k > V.lastK) { V.pb = V.buf.length > 1 ? V.buf[V.buf.length - 2] : null; V.lastK = k }
}

// a relay (wire 3: proto.js relayOf) of man i's own device. false: an old one, come late (or not one to draw)
export function viewRelay(V, m, now, me) {
  const i = m.i
  if (!(i >= 0 && i < V.N) || i === me) return false
  const q = V.RP[i]
  if (q && m.k <= q.k) return false
  const n = V.ron++ % W, full = Math.min(V.ron, W), o = now - m.r * STEP
  V.ros[n] = o
  let lo = Infinity
  for (let j = 0; j < full; j++) if (V.ros[j] < lo) lo = V.ros[j]
  V.rlate[n] = o - lo
  V.roff = lo
  if (V.ron % 6 === 0 && full >= 12) V.rj = qAt(V.rlate.subarray(0, full), 0.9) > V.o.rjMs
  V.RP[i] = { k: m.k, r: m.r, u: m.u || 0, x: m.x, y: m.y, vx: m.vx, vy: m.vy, mx: m.mx || 0, my: m.my || 0, c: m.c ?? null, at: now, late: o - lo, fresh: true }
  return true
}

// where man i is e ms after his device's word q: his own steps run on with the stick he had (the step's own rules:
// speed, how fast he can turn, a dribble move's burst, up for a shot), the last part of a tick straight on. On a
// stand-in for him (the state is the referee's; nothing here changes it)
function ahead2(V, s, i, q, e) {
  const P = s.players, real = P[i], G = V.GH, g = G.p = Object.assign(G.p ?? {}, real)
  g.x = q.x; g.y = q.y; g.vx = q.vx; g.vy = q.vy
  const ev = s.events; s.events = G.ev; P[i] = g
  const f = Math.min(e, V.o.firm)
  let n = Math.floor(f / STEP)
  try { while (n-- > 0) moveLocal(s, i, { mx: q.mx, my: q.my }) } finally { P[i] = real; s.events = ev; G.ev.length = 0 }
  const rest = ((f % STEP) + (e - f) * V.o.damp) * VK
  G.out[0] = g.x + g.vx * rest; G.out[1] = g.y + g.vy * rest; G.out[2] = g.vx; G.out[3] = g.vy
  return G.out
}

// This frame's drawn spots for everyone but me (V.DX, V.DY) and the ball (V.DB). s: the state as applied (the referee's
// word); live: the ball is live here and on the last snapshot; rtt: the line's round trip (ms). Returns false with no
// snapshot yet
export function viewFrame(V, s, me, now, live, rtt) {
  if (!V.buf.length) return false
  const N = V.N, dt = clamp(now - (V.pt ?? now), 0, 100); V.pt = now
  // (the line's quickest round trip of late: the trip down with nothing holding it up)
  if (rtt > 0 && rtt !== V.rttAt) { V.rttAt = rtt; V.rtts.push(rtt); if (V.rtts.length > 8) V.rtts.shift() }
  // the drawing's delay eases to where it should be: never more than a few percent faster or slower than real time
  // (quicker to give itself room when it has run out of snapshots)
  const want = V.lagT, up = V.starve > 0 ? 0.25 : 0.06
  V.lag += clamp(want - V.lag, -0.04 * dt, up * dt)
  V.rk = (now - V.off - V.lag) / STEP
  const LP = V.LP, DB = V.DB
  const over = lerpAt(V.buf, V.rk, LP, DB, 3)
  V.starve = over > 0 ? over : 0
  const n2 = N * 2, R = V.raw, E = V.E, Vl = V.vel
  for (let j = 0; j < n2 + 3; j++) {
    const v = j < n2 ? LP[j] : DB[j - n2]
    // a late snapshot came while he was being carried on past the last one: the difference is eased in, not
    // jumped (a big one is a real move, a reset between plays: it's shown as it is)
    if (V.over > 0 && over < V.over && dt > 0) { const e = R[j] + Vl[j] * dt - v; E[j] = Math.abs(E[j] + e) < 2.5 ? E[j] + e : 0 }
    Vl[j] = dt > 0 ? (v - R[j]) / dt : Vl[j]; R[j] = v
    E[j] *= Math.exp(-dt / 90)
    if (j < n2) LP[j] = v + E[j]; else DB[j - n2] = v + E[j]
  }
  V.over = over > 0 ? over : 0
  for (let i = 0; i < N; i++) { V.DX[i] = LP[i * 2]; V.DY[i] = LP[i * 2 + 1] }
  nearNow(V, s, me, now, dt, live, rtt)
  if (V.o.ballNow) ballNow(V, s, now, dt)
  return true
}

// The ball out of anyone's hands, where the referee has it now: the newest snapshot carried on by the time since the
// referee sent it (the trip down at its quickest, and how long ago it landed). Everything it does on its own is the
// step's own physics and needs no guess: a shot's flight to the rim is a set path (sim.js ballStep), a loose or dead
// ball falls, bounces and rolls; a pass goes on at its speed at the man it's thrown to (as he's drawn). Only what the
// referee decides (a catch, a board, a make) can't be known before its snapshot, and the ball waits for it where the
// path ends (a shot at the rim). So a shot is in the air on this screen when it's in the air at the referee, not a
// beat later, and the make lands with it. A change (a new snapshot's word) is eased in over a few frames, never jumped.
const G = 32, RIM = COURT.rim
function ballNow(V, s, now, dt) {
  const b = s.ball, DB = V.DB
  const on = b.st !== 'held' && V.lastK >= 0 && V.off != null
  if (!on) { V.bOn = false; V.sh = null; V.BE[0] = V.BE[1] = V.BE[2] = 0; return }
  if (b.st !== 'shot') V.sh = null
  const down = V.rtts.length ? Math.min(...V.rtts) / 2 : 0
  let a = clamp((now - V.off + down) / STEP - V.lastK, 0, 0.5 * HZ)          // (ticks since the referee sent it)
  let x = b.x, y = b.y, z = b.z
  if (b.st === 'shot') {
    // how far into its flight: the referee's now, or for his own shot before the referee has it, since this device let
    // it go (loc). The flight as drawn runs on its own clock and closes on that, a little slower or quicker than real
    // time (0.6x to 1.6x), never backwards: his own shot leaves his hand the moment he lets go here, and is in step with
    // the referee's by the time it gets to the rim
    const want = b.loc != null ? (now - b.loc) / STEP : b.t + a
    const S = V.sh
    if (S && S.from === b.from && Math.abs(S.sx - b.sx) < 3 && Math.abs(S.sy - b.sy) < 3) S.t += dt / STEP * clamp(1 + (want - S.t) / 6, 0.6, 1.6)
    else V.sh = { from: b.from, sx: b.sx, sy: b.sy, t: want }
    const t = V.sh.t, f = Math.min(1, t / Math.max(1, b.n))
    const arc = b.kind === 'jumper' || b.kind === 'fade' ? 5 + (b.d || 0) * 0.22 : b.kind === 'hook' ? 4 : b.kind === 'layup' ? 2 : 0.4
    x = b.sx + (RIM.x - b.sx) * f; y = b.sy + (RIM.y - b.sy) * f; z = b.sz + (10 - b.sz) * f + arc * 4 * f * (1 - f)
  } else if (b.st === 'pass') {
    const to = b.to >= 0 && b.to < V.N ? b.to : -1
    if (to >= 0) {
      const dx = V.DX[to] - x, dy = V.DY[to] - y, d = Math.hypot(dx, dy), go = Math.min(Math.max(0, d - T.catchReach), (b.speed || 0) * DT * a)
      if (d > 0.01) { x += dx / d * go; y += dy / d * go }
    }
  } else {
    // loose or dead: in the air it falls and bounces; on the floor it goes on as it was going between the last two.
    // (a dead ball tossed back to the man who checks it, vz 0 off the floor, is carried, not falling: straight on)
    let vx = b.vx || 0, vy = b.vy || 0, vz = b.vz || 0
    const pk = V.pb ? Math.max(1, V.lastK - V.pb.k) : 1
    if (b.st === 'dead' && vz === 0 && z > 0) {
      const vzz = V.pb ? clamp((z - V.pb.b[2]) / pk / DT, -30, 30) : 0, h = Math.min(a, 6) * DT
      x += vx * h; y += vy * h; z = Math.max(0, z + vzz * h); a = 0
    }
    if (z <= 0 && vz === 0 && V.pb) { vx = (b.x - V.pb.b[0]) / pk / DT; vy = (b.y - V.pb.b[1]) / pk / DT; if (Math.hypot(vx, vy) > 40) vx = vy = 0 }
    for (; a > 0; a -= 1) {
      const h = Math.min(1, a) * DT
      if (z > 0 || vz !== 0) { vz -= G * h; z += vz * h; if (z <= 0) { z = 0; if (vz < -4) { vz = -vz * 0.45; vx *= 0.65; vy *= 0.65 } else vz = 0 } }
      x += vx * h; y += vy * h
      if (z === 0 && vz === 0) { vx *= T.looseFriction; vy *= T.looseFriction }
    }
  }
  // (a correction: what this frame's word moves it by past where it was going, eased in; a big one is shown as it is)
  const BE = V.BE, BP = V.BP
  if (V.bOn && dt > 0) {
    const jx = x - BP[0], jy = y - BP[1], jz = z - BP[2], lim = 0.06 * dt + 0.3
    const j = Math.hypot(jx, jy, jz)
    if (j > lim && j < 8) { const k = (j - lim) / j; BE[0] -= jx * k; BE[1] -= jy * k; BE[2] -= jz * k }
  }
  const fade = Math.exp(-dt / 60)
  BE[0] *= fade; BE[1] *= fade; BE[2] *= fade
  BP[0] = x; BP[1] = y; BP[2] = z
  DB[0] = x + BE[0]; DB[1] = y + BE[1]; DB[2] = Math.max(0, z + BE[2])
  V.bOn = true
}

// wire 3: each other man drawn nearly as he is now: his own device's latest word on him carried on the way he was
// going for as long as it took to get here (its trip to the referee, u, and on to here, half the round trip), at most
// extrap ms. A correction (his next word, or a change between that and the snapshots) is eased in over about 100 ms,
// never jumped; a big one (a reset between plays) is shown as it is. His word too old, or the line too uneven to
// trust it, and he's drawn off the snapshots, a beat behind
function nearNow(V, s, me, now, dt, live, rtt) {
  const o = V.o
  const tau = o.tau === 'auto' ? 100 + 60 * clamp(((rtt || 0) - 60) / 140, 0, 1) : o.tau
  const oneWay = clamp((o.age === 'clock' && V.rtts.length ? Math.min(...V.rtts) : rtt || 0) / 2, 0, 400)
  const b = s.ball, hold = b.st === 'held' ? b.holder : -1
  const DX = V.DX, DY = V.DY
  V.vkx = null
  for (let i = 0; i < V.N; i++) {
    if (i === me) continue
    const q = V.RP[i]
    const use = live && !V.rj && q && now - q.at < o.stale ? 1 : 0
    let tx = DX[i], ty = DY[i], vx = 0, vy = 0
    if (use) {
      const e = Math.min(o.extrap, now - q.at + oneWay + q.u + (o.age === 'clock' ? q.late : 0))
      const f = ahead2(V, s, i, q, e)
      vx = f[2] * VK; vy = f[3] * VK
      tx = clamp(f[0], COURT.minX - 3, COURT.maxX + 3); ty = clamp(f[1], COURT.minY - 3, COURT.maxY + 3)
      // (the referee's tick he's drawn at: his word was said u before the referee had it (q.r), and is carried on e
      // from then. Until 12-15 this was q.r + e, a whole trip up past what the screen showed, so the rewind came up short
      // by the handler's own trip: a defender on a slow line robbed)
      if (i === hold) V.vkx = q.r + (e - q.u) / STEP
    } else if (dt > 0) { vx = (tx - V.T[i * 2]) / dt; vy = (ty - V.T[i * 2 + 1]) / dt }
    // a jump in what he's read off (his next word, the other source, a late snapshot): eased in, not shown as a jump
    const jx = tx - (V.T[i * 2] + V.TV[i * 2] * dt), jy = ty - (V.T[i * 2 + 1] + V.TV[i * 2 + 1] * dt)
    const fresh = use ? q.fresh : 0
    if (use) q.fresh = false
    // (off the snapshots too: a stalled line's backlog landing at once moves him farther in a frame than a man can go:
    // eased in like any correction, never a jump on the screen)
    const fcap = (0.03 * dt + 0.12) * o.capK
    const absorb = use !== V.mode[i] || fresh || (!use && live && V.wasT && dt > 0 && Math.hypot(jx, jy) > fcap)
    let ex = V.ER[i * 2] * Math.exp(-dt / tau), ey = V.ER[i * 2 + 1] * Math.exp(-dt / tau)
    if (absorb) { ex -= jx; ey -= jy; if (!use) { vx = V.TV[i * 2]; vy = V.TV[i * 2 + 1] } }
    if (Math.hypot(ex, ey) > (live ? 12 : 6)) ex = ey = 0         // (a reset: shown as it is)
    if (Math.abs(ex) < 0.02 && Math.abs(ey) < 0.02) ex = ey = 0      // (too small to see)
    // (and never farther in a frame than a man can go: the rest is eased in after, while the ball's live)
    const px = V.DP[i * 2], py = V.DP[i * 2 + 1], sx = tx + ex - px, sy = ty + ey - py, sl = Math.hypot(sx, sy), cap = fcap
    if (live && ex !== 0 && sl > cap && sl < 12) { ex = px + sx * cap / sl - tx; ey = py + sy * cap / sl - ty }
    V.ER[i * 2] = ex; V.ER[i * 2 + 1] = ey
    V.T[i * 2] = tx; V.T[i * 2 + 1] = ty; V.TV[i * 2] = vx; V.TV[i * 2 + 1] = vy; V.mode[i] = use
    DX[i] = tx + ex; DY[i] = ty + ey; V.DP[i * 2] = DX[i]; V.DP[i * 2 + 1] = DY[i]
  }
  V.wasT = live
}

// His own shot, the moment his device lets it go (engine.js letGo): the ball on the step's own path from his hand
// (sim.js release: where it leaves from, how long it takes), so the screen has it in the air at once, not a round trip
// later. loc: when (this device's clock). The engine puts it on the state's ball till the referee's snapshots have the
// shot (or something else: a block, a turnover). A dunk stays in his hands: none
export function ownShotBall(p, sh, now) {
  if (!sh || sh.kind === 'dunk' || !Number.isFinite(sh.d)) return null
  const sz = sh.kind === 'hook' ? 8.8 : 8
  const n = gticks(sh.kind === 'layup' ? 0.36 : sh.kind === 'hook' ? 0.4 + sh.d * 0.01 : 0.5 + sh.d * 0.014)
  return { st: 'shot', from: p.i, x: p.x, y: p.y, z: sz, sx: p.x, sy: p.y, sz, t: 0, n, kind: sh.kind, d: sh.d, loc: now }
}
