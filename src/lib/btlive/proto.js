// BLACKTOP LIVE online: the wire. What a device sends the referee (the live server: live/src/btlive.js) and what the
// referee sends back, and the two pure halves that turn them into the simulation's inputs and back into a state.
// Pure: runs in the browser, in Node (scripts/btlive/net-check.mjs) and on the Worker.
//
// Messages are JSON, { t: type, ... }.
//   device -> referee
//     hello  { v (3: wire 3, 2: wire 2, below; none: wire 1), vid, name, pos: 'guard'|'big', build, look: { photo, faceCenter }, mode: '1v1'|'2v2'|'koth', humans, cpus }
//                                                              take a seat (or take it back). The first one in sets the
//                                                              mode; humans (dev): start before every seat has a person
//     in     { k, mx, my, x, y, vx, vy, h, n: [a, b, m, st, jp], d: [[x, y, sp?], ...], rel: { sn, q, e?, w? } | null, sk, vk }
//            (wire 2: d only while the flicks are fresh, rel only while there is one; sk, vk: see wire 2 below)
//            (sp on a flick: the stick rolled round that way, the spin; q -1: SHOOT tapped, a pump fake)
//            k: his own count of messages (old ones are dropped). mx/my: the stick. x..vy: where his device has him.
//            h: the buttons held now (bits: 1 SHOOT, 2 PASS). n: how many times each button has been pressed, ever,
//            (m) how many dribble moves his right stick has flicked, ever, and how many times it has been flicked down
//            for a steal (st) and up for a jump (jp, old devices: a jump is SHOOT without the ball now) without the ball: a press or a flick is never lost to a
//            dropped or late message, the next one carries it. d: the way each of his latest flicks pointed (unit,
//            the newest last, MOVE_KEEP of them at most; the last one is flick number m). rel: the release of his
//            shot as his own device timed it (sn: his A-press count when that shot started, q: quality 0-1); sent
//            again with every message until the referee says it has it (ack)
//            cl: [pn, x, y] (12-15): his device had him behind the arc with the ball at x, y while his side owed the
//            clear in possession pn; sent with every message till the snapshots say it counted (sim.js clearClaim)
//     ping   { c }                                             (pong { c, k }: the round trip, and the referee's tick)
//     start  {}                                                practice: start now, CPUs in the empty seats
//     again  {}                                                a rematch: same seats, same people, same CPUs, a new
//                                                              seed. It starts when every person still in has asked
//   referee -> device
//     seat   { i, size, mode, seats: [{ name, pos, team, cpu, look, build }], seed }   your seat and the game's setup
//     wait   { need, have }                                    not enough players yet
//     s      snapshot (snapOf), about 15 a second; carries the last second and a half of what happened (events with
//            a running number e.sq), so a dropped snapshot loses nothing
//     again  { have, need }                                    rematch asks so far
//     gone   {}                                                no such game
import { HZ, T } from './tune.js'
import { meterSpec } from './meter.js'

export const SEND_EVERY = 2                       // the referee sends a snapshot every 2 ticks (15 a second)
export const EVENT_KEEP = Math.round(1.5 * HZ)    // ...with the events of the last 1.5 s
export const AWAY_MS = 1500                       // a player not heard from for this long is played by the CPU
const r2 = v => Math.round(v * 100) / 100
export const MOVE_KEEP = 3                        // a message carries his last 3 flicks (a move and the turn that made it a spin)
const PF = ['x', 'y', 'vx', 'vy', 'fx', 'fy', 'bdx', 'bdy', 'bs', 'bk', 'sta']
const PI = ['actT', 'actN', 'burst', 'moveCd', 'stealCd', 'noAct', 'catchT', 'catchFrom', 'mv', 'bn', 'hand', 'frzCd', 'chn', 'boost', 'man', 'out', 'post', 'pick', 'bit']
export const SNAP_ACT = PF.length + PI.length     // where a snapshot's row for a player keeps what he's doing (act)

// ── the referee's side ──────────────────────────────────────────────────────────────────────────────

// A seat's input as it comes in, and the input the step gets from it each tick
// (sk: the newest snapshot his device has, wire 2, -1 none; vk: the tick his screen drew the others at, null: an old device)
export const seatNew = () => ({ cl: null, k: -1, mx: 0, my: 0, pos: null, h: 0, n: [0, 0, 0, 0, 0], used: [0, 0, 0, 0, 0], d: [], last: 0, rel: null, relDone: 0, gatherSn: null, heard: 0, sk: -1, vk: null })
const num = (v, lo, hi, d = 0) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d)
export function seatMsg(seat, m, now) {
  if (!Number.isInteger(m.k) || m.k <= seat.k) return false                 // old or repeated
  seat.k = m.k; seat.heard = now
  seat.sk = Number.isInteger(m.sk) ? m.sk : -1
  if (Number.isFinite(+m.vk) && m.vk != null) seat.vk = Math.floor(+m.vk)
  let mx = num(m.mx, -1, 1), my = num(m.my, -1, 1)
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l }
  seat.mx = mx; seat.my = my
  if (Number.isFinite(+m.x) && Number.isFinite(+m.y)) seat.pos = { x: +m.x, y: +m.y, vx: num(m.vx, -30, 30), vy: num(m.vy, -30, 30) }
  seat.h = (m.h | 0) & 3
  const was = seat.n[2]
  if (Array.isArray(m.n)) for (let b = 0; b < 5; b++) { const c = m.n[b] | 0; if (c > seat.n[b] && c < seat.n[b] + 50) seat.n[b] = c }
  // his flicks: the new ones, in order, each with the number it is (one the message no longer carries is lost: it
  // was made too long ago to be a move now anyway)
  if (seat.n[2] > was && Array.isArray(m.d)) {
    const list = m.d.slice(-MOVE_KEEP)
    for (let j = 0; j < list.length; j++) {
      const no = seat.n[2] - (list.length - 1 - j), v = list[j]
      if (no <= was || !Array.isArray(v)) continue
      const x = num(v[0], -1, 1), y = num(v[1], -1, 1), l = Math.hypot(x, y)
      // (a third number: the stick rolled round that way, the spin)
      if (l > 0.01) seat.d.push({ no, x: x / l, y: y / l, sp: Math.sign(+v[2] || 0) })
    }
    if (seat.d.length > MOVE_KEEP) seat.d.splice(0, seat.d.length - MOVE_KEEP)
  }
  // his device had him behind the arc with the ball while his side owed the clear (cl: [possession number, x, y]):
  // kept for the step (sim.js clearClaim), only for a spot near where this same message has him
  if (Array.isArray(m.cl) && Number.isInteger(m.cl[0]) && seat.pos && (!seat.cl || seat.cl.pn !== m.cl[0])) {
    const x = +m.cl[1], y = +m.cl[2]
    if (Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x - seat.pos.x, y - seat.pos.y) <= T.clearTol) seat.cl = { pn: m.cl[0], x, y }
  }
  // (q -1: SHOOT tapped, a pump fake)
  if (m.rel && Number.isInteger(m.rel.sn) && m.rel.sn > seat.relDone) seat.rel = { sn: m.rel.sn, q: +m.rel.q === -1 ? -1 : num(m.rel.q, 0, 1), e: Number.isFinite(+m.rel.e) && m.rel.e !== null ? num(m.rel.e, 0, 5000) : null, w: Number.isFinite(+m.rel.w) && m.rel.w !== null ? num(m.rel.w, 0, 1000) : null }
  return true
}
// The input for this tick. Every press makes its own edge (a press that came in while the button already showed as
// held is let go for one tick first), so a tap that fell between two ticks still happens.
export function seatInput(seat, s, i) {
  const out = { mx: seat.mx, my: seat.my, pos: seat.pos, q: null, t: s.tick, dx: 0, dy: 0, cl: seat.cl }
  let bits = 0
  for (let b = 0; b < 2; b++) {
    const bit = 1 << b, was = seat.last & bit
    if (seat.used[b] < seat.n[b]) {
      if (!was) { bits |= bit; seat.used[b]++ }                // the press, now
      // else: up for a tick, so the next one is a new press
    } else if (seat.h & bit && was) bits |= bit                 // still held
  }
  // (a shot pressed a beat before the ball got to him, or in the catch: the step starts it when he can, T.shootBuffer,
  // the same as in practice)
  const p = s.players[i]
  // a steal and a jump (the right stick down and up, without the ball): taps, each one its own edge
  for (const b of [3, 4]) {
    const bit = 1 << b, was = seat.last & bit
    if (seat.used[b] < seat.n[b] && !was) { bits |= bit; seat.used[b]++ }
  }
  seat.last = bits
  out.shoot = !!(bits & 1); out.pass = !!(bits & 2); out.steal = !!(bits & 8); out.jump = !!(bits & 16)
  // a dribble move: his next flick, one a tick (a move, then the turn that makes it a spin, go on two ticks)
  if (seat.d.length) { const f = seat.d.shift(); out.dx = f.x; out.dy = f.y; out.sp = f.sp || 0; seat.used[2] = f.no } else seat.used[2] = seat.n[2]
  // his shot: the one that started with his latest A press goes with the quality his device timed
  if (p.act === 'gather') {
    if (seat.gatherSn == null) seat.gatherSn = seat.used[0]
    if (seat.rel && seat.rel.sn === seat.gatherSn) { out.q = seat.rel.q; out.qe = seat.rel.e; out.qw = seat.rel.w; seat.relDone = seat.rel.sn; seat.rel = null }
    else if (seat.rel && seat.rel.sn < seat.gatherSn) seat.rel = null
  } else seat.gatherSn = null
  return out
}

// What everyone gets: the state, small (ratings and the CPU's notes never change hands), and what just happened
export function snapOf(s, events, acks) {
  const p = s.players.map(o => {
    const a = PF.map(f => r2(o[f])).concat(PI.map(f => o[f]))
    a.push(o.act, o.shot ? [o.shot.kind, o.shot.three ? 1 : 0, o.shot.read, r2(o.shot.d), r2(o.shot.run ?? 0), r2(o.shot.mx ?? 0), r2(o.shot.my ?? 0)] : 0)
    // (on the end, so a device that doesn't know them reads the row as before: his pivot foot, picked up)
    a.push(r2(o.pvx ?? 0), r2(o.pvy ?? 0))
    return a
  })
  const b = s.ball
  return {
    t: 's', k: s.tick, ph: s.phase, pT: s.phaseT, po: s.poss, pn: s.possN, cl: s.clock, sc: s.score, gp: s.gamePoint ? 1 : 0, w: s.winner,
    nx: s.next, call: s.call, kg: s.king, si: s.sit, mc: s.mustClear, gn: s.gone ?? undefined, p,
    b: { st: b.st, holder: b.holder, x: r2(b.x), y: r2(b.y), z: r2(b.z), vx: r2(b.vx), vy: r2(b.vy), vz: r2(b.vz), from: b.from, to: b.to, t: b.t, n: b.n,
      sx: r2(b.sx), sy: r2(b.sy), sz: r2(b.sz), tx: r2(b.tx), ty: r2(b.ty), kind: b.kind, speed: b.speed, lastTeam: b.lastTeam, reb: b.reb, d: b.verdict ? r2(b.verdict.d) : 0 },
    e: events, a: acks, st: s.phase === 'over' ? s.stats : undefined,
  }
}

// ── the device's side ───────────────────────────────────────────────────────────────────────────────

// Write a snapshot into this device's copy of the state (made with createGame from the same setup). The player this
// device moves (me) keeps his own position; everything else is the referee's word.
export function applySnap(s, m, me) {
  s.tick = m.k; s.phase = m.ph; s.phaseT = m.pT; s.poss = m.po; s.possN = m.pn; s.clock = m.cl; s.score = m.sc; s.gamePoint = !!m.gp; s.winner = m.w
  s.next = m.nx; s.call = m.call; s.king = m.kg ?? null; s.sit = m.si ?? -1; s.mustClear = m.mc ?? null; s.gone = m.gn ?? null
  m.p.forEach((a, i) => {
    const o = s.players[i]
    if (i !== me) PF.forEach((f, j) => { o[f] = a[j] })
    PI.forEach((f, j) => { o[f] = a[PF.length + j] })
    o.act = a[PF.length + PI.length]
    const sh = a[PF.length + PI.length + 1]
    o.shot = sh ? { kind: sh[0], three: !!sh[1], read: sh[2], d: sh[3], run: sh[4] ?? 0, mx: sh[5] ?? 0, my: sh[6] ?? 0, spec: meterSpec(sh[0], o.R, s.gamePoint) } : null
    // his pivot foot (the referee's, picked up). Without it a device's own man pivoted round 0,0: the top left corner
    // (the owner, 11-27: "my player jumped to top left corner ... after a pump fake")
    const pv = PF.length + PI.length + 2
    if (Number.isFinite(a[pv]) && Number.isFinite(a[pv + 1])) { o.pvx = a[pv]; o.pvy = a[pv + 1] }
  })
  const b = s.ball
  Object.assign(b, m.b)
  b.verdict = { d: m.b.d }
  if (m.st) s.stats = m.st
}

// Where everyone else is drawn: a beat behind the latest word, eased between the two snapshots around that moment.
// buf: [{ k, p: Float32Array(x, y per player), b: [x, y, z] }] oldest first. Past the newest one (it's late) he's
// carried on the way he was going for up to ahead ticks (by default a quarter of the gap between the last two).
// Returns how far past the newest snapshot k is (ticks; 0 or less: between two), false with none
export function lerpAt(buf, k, out, ball, ahead = null) {
  if (!buf.length) return false
  let i = buf.length - 1
  while (i > 0 && buf[i - 1].k > k) i--
  const B = buf[i], A = i > 0 ? buf[i - 1] : B
  const top = ahead == null ? 1.25 : 1 + ahead / Math.max(1, B.k - A.k)
  const f = B.k === A.k ? 1 : Math.min(top, Math.max(0, (k - A.k) / (B.k - A.k)))   // a little past the last: carry on
  for (let j = 0; j < out.length; j++) out[j] = A.p[j] + (B.p[j] - A.p[j]) * f
  for (let j = 0; j < 3; j++) ball[j] = A.b[j] + (B.b[j] - A.b[j]) * f
  return k - buf[buf.length - 1].k
}

// ── wire 2 (2026-11-26): every tick, and small ─────────────────────────────────────────────────────
// A device that says hello with v: 2 gets a snapshot every tick (SEND_EVERY2), each one written against the latest
// one his device has said it has (sk, in every input): only what changed in each player's row and in the ball, the
// events since then, and the plain facts only when they aren't the usual. An old device (no v) gets wire 1 as before.
//   s (v 2) { v: 2, k, bk?, ph, pT, po, pn, cl, sc, gp?, w?, nx?, call?, kg?, si?, mc?, gn?, p, b, e, a, st? }
//           bk: the snapshot it's written against (none: p and b are whole). p: per player his row (snapOf's), or with
//           bk the fields that changed as [field, value, ...]; b: the ball as one row (BALL_F), or what changed in it
//           st: the box score, the referee's (s.stats, every man's line): with every whole snapshot, and with any
//           written against one whose box score was different (2026-11-29, the box score during the game: before
//           that only at the final. A device that doesn't read it mid-game just keeps it, as it did the final's)
//   in (v 2) also { sk: the newest snapshot he has (-1: send a whole one), vk: the tick his screen draws the others at }
export const WIRE = 2
export const SEND_EVERY2 = 1
export const BALL_F = ['st', 'holder', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'from', 'to', 't', 'n', 'sx', 'sy', 'sz', 'tx', 'ty', 'kind', 'speed', 'lastTeam', 'reb', 'd']
export const SNAP_KEEP = 3 * HZ                   // the snapshots the referee keeps to write against (the device keeps more)
const same = (a, b) => a === b || (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b))
const ballRow = b => BALL_F.map(f => b[f])
const diff = (base, row) => { const d = []; for (let j = 0; j < row.length; j++) if (!same(base[j], row[j])) d.push(j, row[j]); return d }
const patch = (base, d) => { const r = base.slice(); for (let j = 0; j + 1 < d.length; j += 2) r[d[j]] = d[j + 1]; return r }
// the referee: one tick's rows, kept to write the next ones against (q: the number of the last event by then)
export function snapRows(s, q = 0) {
  const m = snapOf(s, [], null)
  return { k: m.k, q, m, p: m.p, b: ballRow(m.b), sj: JSON.stringify(s.stats) }
}
// the referee: this tick for one device. cur: snapRows(s) this tick; base: the rows of the snapshot he has (or null);
// log: the events kept (each with its tick k); acks: as snapOf
export function snapOf2(s, cur, base, log, acks) {
  const m = cur.m, o = { t: 's', v: 2, k: m.k, ph: m.ph, pT: m.pT, po: m.po, pn: m.pn, cl: m.cl, sc: m.sc }
  if (m.gp) o.gp = 1
  if (m.w != null) o.w = m.w
  if (m.nx != null) o.nx = m.nx
  if (m.call != null) o.call = m.call
  if (m.kg != null) o.kg = m.kg
  if (m.si != null && m.si !== -1) o.si = m.si
  if (m.mc != null) o.mc = m.mc
  if (m.gn != null) o.gn = m.gn
  if (base && base.p.length === cur.p.length) {
    o.bk = base.k
    o.p = cur.p.map((r, i) => diff(base.p[i], r))
    o.b = diff(base.b, cur.b)
    o.e = log.filter(e => e.sq > base.q)
  } else { o.p = cur.p; o.b = cur.b; o.e = log }
  o.a = acks
  if (s.phase === 'over' || !base || (cur.sj != null && base.sj !== cur.sj)) o.st = s.stats
  return o
}
// the device: a snapshot as it comes (wire 1 or 2) into wire 1's shape (applySnap's), keeping its rows to read the
// next ones against (hist: a Map by tick). null: it was written against one this device doesn't have (ask for a
// whole one)
export function snapIn(m, hist) {
  let rows, ball
  if (m.v !== 2) { rows = m.p; ball = ballRow(m.b) }
  else if (m.bk != null) {
    const B = hist.get(m.bk)
    if (!B || B.p.length !== m.p.length) return null
    rows = B.p.map((r, i) => patch(r, m.p[i])); ball = patch(B.b, m.b)
  } else { rows = m.p; ball = m.b }
  hist.set(m.k, { p: rows, b: ball })
  for (const k of hist.keys()) if (k < m.k - 4 * HZ || k > m.k + 4 * HZ) hist.delete(k)
  if (m.v !== 2) return m
  const b = {}
  BALL_F.forEach((f, j) => { b[f] = ball[j] })
  return { t: 's', k: m.k, ph: m.ph, pT: m.pT, po: m.po, pn: m.pn, cl: m.cl, sc: m.sc, gp: m.gp ? 1 : 0, w: m.w ?? null, nx: m.nx ?? null, call: m.call ?? null,
    kg: m.kg ?? null, si: m.si ?? -1, mc: m.mc ?? null, gn: m.gn, p: rows, b, e: m.e || [], a: m.a, st: m.st }
}

// ── wire 3 (2026-11-26): the other men nearly as they are now ──────────────────────────────────────────
// A device that says hello with v: 3 gets wire 2's snapshots, and, the moment the referee hears another man's device,
// that man's spot, his way and what his device has him doing, passed straight on (p): drawn only, never the game.
// The referee still decides everything from its own ticks. His device sends every tick while he's moving (not every
// other one), and the tick it draws the man with the ball at (vk) is what the referee rewinds to for a steal or a block.
//   in (v 3) also { c: [act, actT, mv, bn, burst, hand, bdx, bdy, bs, sw, kind, three, read] }: how his device has him
//                (sw: the swipes his device has shown; kind: his shot's, SHOT_KINDS, 0 none)
//   p      { i, k, r, u, x, y, vx, vy, mx, my, c? }   man i's device said so (its message k); r: the referee's clock then (ticks,
//          to the hundredth); u: about how long his message took to get to the referee (ms, half his round trip)
export const WIRE3 = 3
export const ACTS = ['free', 'gather', 'follow', 'jump', 'land', 'fake', 'frozen', 'down']
export const SHOT_KINDS = [null, 'jumper', 'layup', 'dunk', 'hook', 'fade']
const int = (v, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : lo)
// the device: how it has its own man, for the others' screens
export const cosOf = (p, sw) => [ACTS.indexOf(p.act), p.actT | 0, p.mv | 0, p.bn | 0, Math.round((p.burst || 0) * 100) / 100, p.hand || 1, r2(p.bdx || 0), r2(p.bdy || 0), r2(p.bs || 0), sw,
  p.shot ? SHOT_KINDS.indexOf(p.shot.kind) : 0, p.shot?.three ? 1 : 0, p.shot?.read ?? 0]
// the referee: what goes on to the others from man i's input m (only numbers that make sense; null: nothing to pass on)
export function relayOf(i, m, r, u) {
  if (!Number.isFinite(+m.x) || !Number.isFinite(+m.y)) return null
  const o = { t: 'p', i, k: m.k, r: Math.round(r * 100) / 100, u: int(u, 0, 2000), x: r2(num(m.x, -5, 61)), y: r2(num(m.y, -5, 52)), vx: r2(num(m.vx, -30, 30)), vy: r2(num(m.vy, -30, 30)), mx: r2(num(m.mx, -1, 1)), my: r2(num(m.my, -1, 1)) }
  const c = m.c
  if (Array.isArray(c) && c.length >= 13) {
    o.c = [int(c[0], 0, ACTS.length - 1), int(c[1], 0, 600), int(c[2], 0, 50), int(c[3], 0, 1e7), r2(num(c[4], 0, 200)), +c[5] < 0 ? -1 : 1, r2(num(c[6], -1, 1)), r2(num(c[7], -1, 1)), r2(num(c[8], -50, 50)),
      int(c[9], 0, 1e7), int(c[10], 0, SHOT_KINDS.length - 1), c[11] ? 1 : 0, int(c[12], 0, 2)]
  }
  return o
}
// the device: man i as his own device has him (a relay's c), onto the state as it's drawn
export function cosApply(p, c, ticks = 0) {
  const act = ACTS[c[0]] ?? 'free'
  p.act = act; p.actT = c[1] + ticks; p.mv = c[2]; p.bn = c[3]; p.burst = c[4]; p.hand = c[5]; p.bdx = c[6]; p.bdy = c[7]; p.bs = c[8]
  return act
}

// what a release looks like on the wire: just the quality (the meter ran on the device)
// (e, w: how far off the ideal he let go and the green window his meter had then, ms: the referee judges a green
// against the hand that was in his face as it had it, too: sim.js remoteQ. Old devices send neither)
export const relMsg = (sn, q, e = null, w = null) => ({ sn, q: Math.round(q * 1000) / 1000, ...(e != null && w != null ? { e: Math.round(e), w: Math.round(w) } : {}) })

// The device (engine.js onlineTick): does his shot go up on this tick? 'start': his device starts it now (the ball in
// his hands, free, past the catch, a SHOOT press with his side on the ball not used yet, inside T.shootBuffer: fresh);
// 'adopt': the referee has already started it (a press made on the catch, or a beat before the ball got there,
// reached the referee before this device's snapshots had him past the catch: the referee's step started it from
// T.shootBuffer the tick the catch was done) and this device takes that shot as its own, so its meter's release goes
// out. Without 'adopt' that meter's release was never sent and the referee let it go late, a miss every time (the
// player report 11-29: "if you catch and shoot immediately you miss no matter what"). null: nothing.
//   d: { has, act (his act as the device has it), noAct, local (the device's own shot or follow-through), unused (a
//        press with his side on the ball that hasn't started a shot), fresh (...and inside the buffer) }
export function deviceShot(d) {
  if (d.local) return null
  if (d.act === 'gather') return d.unused ? 'adopt' : null
  if (d.has && d.fresh && d.unused && d.act === 'free' && d.noAct <= 0) return 'start'
  return null
}
void T
