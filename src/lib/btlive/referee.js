// BLACKTOP LIVE: the referee. Every discrete thing in a game is decided here and nowhere else: what kind of shot
// it is, how contested, whether it's blocked, whether it goes in, a steal, a dribble move that freezes a defender,
// a picked pass, who comes down with a board, where a miss comes off to, the score and when the game is over.
// Each function takes plain facts (positions, ratings, what each player is doing) and the rolls it needs, and
// returns a verdict: no state of its own, no clock, no randomness of its own. The simulation calls it locally in
// practice; online the same file runs on the live server, so nobody's phone decides its own makes. Pure.
import { COURT, RULES, T, MOVES } from './tune.js'

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const RIM = COURT.rim
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const rimDist = p => Math.hypot(p.x - RIM.x, p.y - RIM.y)

// behind the three-point line: outside the side lines low, outside the curve up top
export function isThree(x, y) {
  if (y <= COURT.arcSideY) return Math.abs(x - RIM.x) > COURT.arcSideX
  return Math.hypot(x - COURT.arcC.x, y - COURT.arcC.y) > COURT.arcR
}
// behind the line by at least m feet (a man taking it back: his feet behind it, not only his middle)
export function behindArc(x, y, m = 0) {
  if (y <= COURT.arcSideY) return Math.abs(x - RIM.x) > COURT.arcSideX + m
  return Math.hypot(x - COURT.arcC.x, y - COURT.arcC.y) > COURT.arcR + m
}
// how far behind the three-point line he is (ft; less than 0 inside it)
export function arcPast(x, y) {
  if (y <= COURT.arcSideY) return Math.abs(x - RIM.x) - COURT.arcSideX
  return Math.hypot(x - COURT.arcC.x, y - COURT.arcC.y) - COURT.arcR
}
export const inPaint = (x, y) => x >= COURT.paint.x0 && x <= COURT.paint.x1 && y <= COURT.paint.y1
export const inBounds = (x, y, pad = 0) => x >= COURT.minX - pad && x <= COURT.maxX + pad && y >= COURT.minY - pad && y <= COURT.maxY + pad

// How far up the Bounce scale a man is for dunking: 0 at T.dunkBounce (the least that can get up there), 1 at the top
// (an S goes past the top: dunks from farther, over more)
export const dunkLift = R => clamp(((R.bncRaw ?? R.bnc) - T.dunkBounce) / (1 - T.dunkBounce), 0, 1.3)
// How far out a dunker takes off: a man who can only just get up there from right under it (T.dunkNear), a great
// leaper from the normal range, and with the lane open in front of him from farther out (a long gather step, a long
// takeoff: up to 8-10 ft, more with size)
export function dunkFrom(R, open = true) {
  const t = dunkLift(R)
  const near = T.dunkNear + (T.dunkRange - T.dunkNear) * t
  return open ? near + T.dunkFar * clamp((t - 0.35) / 0.65, 0, 1) + T.dunkFarSize * R.size * t : near
}
// A shot from here by him: a layup or a dunk near the rim, a jumper anywhere else. roll: one roll (the dunk).
// open: the lane to the rim is his (no one in it, going downhill). guarded: a man on him at the rim; under T.dunkHop
// of the way up the Bounce scale that's a layup (he can't go up over him), above it he can dunk on him
// run: 0-1 of his top speed going in (a layup from a run starts farther out: T.layRun)
export function shotKind(R, d, roll, open = false, guarded = false, run = 0) {
  const bnc = R.bncRaw ?? R.bnc, t = dunkLift(R)
  const able = bnc >= T.dunkBounce && !(guarded && t < T.dunkHop)
  if (able && d <= dunkFrom(R, open) && roll < (open ? 0.35 + 0.65 * t : (0.15 + 0.85 * t) * T.dunkChance * (0.7 + 0.6 * R.fin))) return 'dunk'
  if (d > T.layRange + T.layRun * clamp(run, 0, 1)) return 'jumper'
  return 'layup'
}
// is a man on him at the rim: a defender (not beaten) within T.dunkGuard of him, nearer the rim than him or right at it
export function dunkGuarded(p, defs) {
  const d = rimDist(p)
  for (const o of defs) { if (beaten(o)) continue; if (dist(o, p) <= T.dunkGuard && (rimDist(o) < d + 0.5 || rimDist(o) < 4)) return true }
  return false
}
// Is the lane open: nobody who can guard (defs: men, not beaten, not sitting out) between him and the rim, within
// T.laneW of the line, and he's going at it (or standing right under it)
export function laneOpen(p, defs) {
  const d = rimDist(p)
  if (d < 0.5) return true
  const ux = (RIM.x - p.x) / d, uy = (RIM.y - p.y) / d
  const sp = Math.hypot(p.vx || 0, p.vy || 0)
  if (d > 3 && sp > 2 && ((p.vx || 0) * ux + (p.vy || 0) * uy) / sp < 0.35) return false   // (going away or across: no takeoff)
  for (const o of defs) {
    if (beaten(o)) continue
    const t = (o.x - p.x) * ux + (o.y - p.y) * uy
    if (t < -0.5 || t > d + 2) continue
    if (Math.abs((o.x - p.x) * -uy + (o.y - p.y) * ux) < T.laneW) return false
  }
  return true
}

const beaten = p => p.act === 'frozen' || p.act === 'down'
// a defender as he'd be with a hand up (a beaten one stays beaten)
export const handUp = d => (beaten(d) ? d : { ...d, act: 'jump' })
// A late closeout: the contest at the release, but a man who wasn't in the shot as it went up (cUp: the contest at the
// gather, every hand up) only gets part of it
// (a layup or a dunk goes up slower and closer: a man flying in at it gets more of his hand on it)
// ...and a man square in it as he went up still bothers a layup he slides by in the air (he has to finish around him)
export const lateContest = (c, cUp, kind = 'jumper') => {
  if (cUp == null) return c
  const k = jumpLike(kind) ? T.lateShare : T.lateShareL
  const late = c * (1 - k) + Math.min(c, cUp) * k
  return jumpLike(kind) ? late : Math.max(late, cUp * T.gatherHoldL)
}

// How much the defense is in the shot, 0..1, and whose hand it is. Players: { id, x, y, vx, vy, act, R }
// A hand counts for how close he is, where he is (between the shooter and the rim, beside him, or trailing a man
// who beat him), how he's standing (in the air, set, on his heels, frozen), and who he is: his defense (Perimeter D
// on jumpers, Interior D in the paint and at the rim), his IQ (a smart man is in the right spot with the right hand),
// his Bounce in the air and his Size against the shooter's
// (a jumper and a fadeaway are shot from out on the floor; a hook is a shot at the rim, in the paint, over his man)
export const jumpLike = kind => kind === 'jumper' || kind === 'fade'
export function contestOf(shooter, defenders, kind) {
  const sd = rimDist(shooter)
  const jumper = jumpLike(kind)
  const paint = !jumper || inPaint(shooter.x, shooter.y)
  const near = jumper ? T.contestNear : T.contestNearL, range = jumper ? T.contestRange : T.contestRangeL
  let best = 0, second = 0, by = null
  for (const d of defenders) {
    const dd = dist(d, shooter)
    if (dd > range) continue
    const prox = Math.pow(clamp(1 - (dd - near) / (range - near), 0, 1), T.contestCurve)
    // where he is: in front (between him and the rim), beside, or behind (beaten: trailing the play)
    let front = 1
    if (sd > 2 && dd > 0.01) {
      const dot = ((d.x - shooter.x) * (RIM.x - shooter.x) + (d.y - shooter.y) * (RIM.y - shooter.y)) / (dd * sd)
      front = dot >= T.frontDot ? 1
        : dot >= 0 ? T.contestSide + (1 - T.contestSide) * dot / T.frontDot
        : T.contestSide + (T.contestSide - T.contestBehind) * Math.max(dot, -1)
    }
    // a hand up, or feet on the floor; a man set in front of a layup (straight up, not moving) is nearly a hand up
    const set = !jumper && front === 1 && Math.hypot(d.vx || 0, d.vy || 0) < 3
    const stance = beaten(d) ? T.contestBeat : d.act === 'jump' ? T.contestJump + T.contestJumpBnc * d.R.bnc : set ? T.contestSet : T.contestStand
    const rate = T.contestRate + T.contestRateDef * (paint ? d.R.int : d.R.per) + T.contestRateIq * d.R.iq
    const size = kind === 'hook' ? Math.max(0.4, 1 + T.contestSizeH * ((d.R.sizeRaw ?? d.R.size) - (shooter.R.sizeRaw ?? shooter.R.size))) : 1 + T.contestSize * (d.R.size - shooter.R.size)
    const c = clamp(prox * stance * front * rate * size, 0, 1)
    if (c > best) { second = best; best = c; by = d.id } else if (c > second) second = c
  }
  return { c: clamp(best + second * T.contestSecond, 0, 1), by }
}

// The chance a shot goes in: what the rating gives at that spot x how good the release was x how well it was contested
// for an average kid's release (the green window is made from it: meter.js windowFor; the release itself is the
// meter's: green goes in, nothing else does)
//   s: { R, kind, d (ft from the rim), past (ft behind the three-point line), c (contest 0-1), run (0-1 of top speed at
//        the gather), cs (the passer's Passing 0-1 on a shot off the catch, else null), rushed, gp (game point: Clutch),
//        sta (his legs 0-1), fresh (0-1: how much of the shot-off-the-check rush is on it) }
export function makeChance(s) {
  const R = s.R
  let base, pen
  if (s.kind === 'hook') {
    // the hook: his touch at the rim (Finishing), his size over the top, the read; farther out than 6 ft it's harder
    base = T.hookBase + T.hookFin * R.fin + T.hookSize * R.size + T.hookIq * R.iq - T.hookFar * Math.max(0, s.d - 6)
    pen = T.contestMaxH * s.c * (1 - T.hookThrough * (R.sizeRaw ?? R.size))
  } else if (s.kind === 'fade') {
    // the fadeaway: the jumper from there, off balance (a big's over everyone), and the hand counts less
    const close = T.closeBase + T.closeJs * R.js, arc = T.arcBase + T.arcJs * R.js
    const t = clamp((s.d - 8) / (T.arcRef - 8), 0, 1)
    base = (close + (arc - close) * Math.pow(t, T.curve)) * (T.fadeK + T.fadeSize * (R.sizeRaw ?? R.size))
    pen = T.contestMaxJ * s.c * T.fadeSpace * (1 - T.jsThrough * (R.jsRaw ?? R.js))
  } else if (s.kind === 'dunk') { base = T.dunkBase + T.dunkFin * R.fin - T.dunkLow * (1 - dunkLift(R)); pen = T.contestMaxD * s.c * (1 - T.dunkThrough * R.bnc) }
  else if (s.kind === 'layup') {
    base = T.layBase + T.layFin * R.fin - T.layFar * Math.max(0, s.d - 3)
    // open, at the rim: the easiest shot there is (T.openLay)
    const open = clamp(1 - (s.c ?? 0) / T.openLayC, 0, 1) * clamp((8 - s.d) / 2, 0, 1)
    base += Math.max(0, T.openLay - base) * open
    pen = T.contestMaxL * s.c * (1 - T.finThrough * R.fin)
  } else {
    const close = T.closeBase + T.closeJs * R.js, arc = T.arcBase + T.arcJs * R.js
    const t = clamp((s.d - 8) / (T.arcRef - 8), 0, 1)
    base = close + (arc - close) * Math.pow(t, T.curve)
    // behind the line: every foot farther back is harder, less so for a shooter with range
    if ((s.past ?? 0) > 0) base *= Math.exp(-s.past * (T.pastK - T.pastJs * (R.jsRaw ?? R.js)))
    base *= 1 - (T.setFeet + ((s.past ?? -1) >= 0 ? T.setFeet3 : 0)) * clamp(((s.run ?? 0) - T.runFrom) / (1 - T.runFrom), 0, 1)
    if (s.cs != null) base *= 1 + T.csBoost * s.cs
    // a great shooter shoots over a hand (on the plain grade), but not over a man up in his face: the nearer the contest
    // is to all of it (a jump, square in front, on him), the less of it his Jump Shot gets through (owner 12-16)
    pen = T.contestMaxJ * s.c * (1 - T.jsThrough * (R.jsRaw ?? R.js) * (1 - T.smother * clamp((s.c - T.smotherFrom) / (1 - T.smotherFrom), 0, 1)))
  }
  // a pass that hits him in stride at the rim: the defense is a beat late to it (the passer's Passing)
  if (s.cs != null && !jumpLike(s.kind) && s.kind !== 'hook') pen *= 1 - T.csLay * s.cs
  let p = base * (1 - pen)
  if (s.rushed) p *= 1 - T.rushPen * (1 - R.iq)
  if (s.sta != null) p *= 1 - T.staShot * (1 - s.sta)
  if (s.fresh) p *= 1 - T.checkRush * s.fresh
  if (s.gp) p *= 1 + T.clutchMake * ((R.clutchRaw ?? 0.5) - 0.5)
  return clamp(p, 0.02, 0.98)
}

// The release: blocked, made or missed. shooter/defenders: { id, x, y, vx, vy, act, actT (s into the jump), R }
// rolls: { block: [one per defender, in order], make }
export function judgeShot(shooter, defenders, shot, rolls) {
  const sd = rimDist(shooter)
  // a block first: a defender in the air, close, on time
  let i = 0
  for (const d of defenders) {
    const roll = rolls.block[i++] ?? 1
    if (d.act !== 'jump') continue
    const dd = dist(d, shooter)
    // (a running jump carries him farther: a chase-down from a full run reaches T.blockRun more)
    const reach = T.blockReach + T.blockReachBnc * d.R.bnc + T.blockReachSize * d.R.size + T.blockRun * clamp(Math.hypot(d.vx || 0, d.vy || 0) / 10, 0, 1)
    if (dd > reach) continue
    // right on him (inside T.blockClose, all the way at T.blockTight: bodies touching), up with him: a real chance,
    // and his timing needn't be perfect to get a hand on it (the owner, 11-26: blocking close was too hard)
    const close = clamp((T.blockClose - dd) / (T.blockClose - T.blockTight), 0, 1)
    const phase = d.after ? 0.5 : d.actT / T.jumpTime
    const onTime = phase >= T.blockIn && phase <= T.blockOut ? 1 : T.blockLate + (1 - T.blockLate) * T.blockCloseTime * close
    // a short jumper is nearer a layup to get to than a three is
    const kind = jumpLike(shot.kind) ? T.blockJumper + (1 - T.blockJumper) * T.blockShort * clamp((14 - (shot.d ?? 20)) / 8, 0, 1) : shot.kind === 'dunk' ? T.blockDunk : shot.kind === 'hook' ? T.blockHook : 1
    // (on the plain grades: a real rim protector, long and up there, against a smaller man gets plenty; a small guard
    // almost never gets a big)
    const ri = d.R.intRaw ?? d.R.int, rs = (d.R.sizeRaw ?? d.R.size) - (shooter.R.sizeRaw ?? shooter.R.size), rb = d.R.bncRaw ?? d.R.bnc
    const p = clamp(T.blockBase * onTime * (T.blockInt0 + T.blockInt * ri) * Math.max(T.blockSizeMin, 1 + T.blockSize * rs)
      * (T.blockBnc0 + T.blockBnc * rb) * kind * (1 - T.blockFar * dd / reach) * (1 + T.blockCloseK * close), 0, T.blockMax)
    if (roll < p) {
      const dot = sd > 2 && dd > 0.01 ? ((d.x - shooter.x) * (RIM.x - shooter.x) + (d.y - shooter.y) * (RIM.y - shooter.y)) / (dd * sd) : 1
      return { blocked: d.id, chase: dot < -T.chaseAngle && Math.hypot(shooter.vx, shooter.vy) > 3, made: false, pts: 0, c: 1, p: 0 }
    }
  }
  const cr = contestOf(shooter, defenders, shot.kind), by = cr.by
  const c = lateContest(cr.c, shot.cUp, shot.kind)
  const p = makeChance({ R: shooter.R, kind: shot.kind, d: shot.d, past: shot.past, c, run: shot.run, cs: shot.cs, rushed: shot.rushed, gp: shot.gp, sta: shot.sta, fresh: shot.fresh })
  // the meter is the shot: a release in the green goes in (the window was made from how hard the shot was), nothing
  // else does. (rolls.make is no longer read)
  const made = shot.q >= 1
  return {
    blocked: null, made, pts: made ? (shot.three ? 2 : 1) : 0, c, by, p,
    // a poster: a dunk made on a man who went up to stop it, square in it
    // (and only by a man who gets up over him: more Bounce and Size than the man who went up)
    poster: made && shot.kind === 'dunk' && c >= T.posterContest && defenders.some(d => d.id === by && d.act === 'jump' && shooter.R.bnc + shooter.R.size > d.R.bnc + d.R.size + 0.04),
    deep: made && shot.three && shot.d >= T.deepWord,
  }
}

// A swipe at the ball. def/handler: { x, y, fx, fy (the handler's facing), act, burst, mv (his move, if one is on), R }
export function judgeSteal(def, handler, roll) {
  const dd = dist(def, handler)
  if (dd > T.stealReach) return { ok: false, reach: true }
  const behind = dd > 0.01 && ((def.x - handler.x) * handler.fx + (def.y - handler.y) * handler.fy) / dd < -0.25
  const p = clamp(T.stealBase * (0.55 + T.stealPer * def.R.per) * (1.3 - T.stealHnd * handler.R.hnd) * (1 + T.stealIq * (0.75 - handler.R.iq))
    * (handler.burst > 0 ? T.stealBurst * (handler.mv === MOVES.btb.n ? MOVES.btb.steal : 1) * (1 + T.staLoose * (1 - (handler.sta ?? 1))) : 1) * (handler.act === 'gather' ? T.stealGather : 1) * (behind ? T.stealBehind : 1), 0, T.stealMax)
  const ok = roll < p
  return { ok, reach: !ok && behind }
}

// Which dribble move a flick is: by the angle between it and the way to the basket from where he stands (the basket is
// "forward" wherever he is on the floor, so the same flick is the same move every time), the hand the ball is in
// (p.hand: 1 his right, -1 his left; "toward the off hand" is the side it isn't on) and how he's going (p.vx, p.vy):
//   at the basket                         the hesitation
//   straight back                         the step-back
//   to the ball hand's side               the in-and-out
//   to the other side, standing or across the crossover; going forward at an easy pace between the legs; at speed
//                                         behind the back
// A spin is never a flick (the stick rolled round: moveSpinStart). dir: the flick (unit).
// Returns { kind, x, y (the way the burst takes him, unit), swap (the ball changes hands) }
export function moveOf(p, dir) {
  const d = rimDist(p)
  const fx = d > 0.5 ? (RIM.x - p.x) / d : 0, fy = d > 0.5 ? (RIM.y - p.y) / d : -1
  const rx = -fy, ry = fx                                  // his right, facing the basket
  const fwd = dir.x * fx + dir.y * fy, lat = dir.x * rx + dir.y * ry
  const a = Math.acos(clamp(fwd, -1, 1)) * 180 / Math.PI
  const s = lat >= 0 ? 1 : -1, hand = p.hand || 1, off = s !== hand
  const go = (kind, f, l, side = s) => { const x = fx * f + rx * side * l, y = fy * f + ry * side * l, n = Math.hypot(x, y) || 1; return { kind, x: x / n, y: y / n, swap: !!MOVES[kind].swap } }
  // (the hesitation goes at the basket by his man's hip on the ball's side, not into his chest)
  if (a <= T.hesiTo) return go('hesi', 0.88, 0.47, hand)
  if (a >= T.backFrom) return go('back', -1, 0)
  if (!off) return go('inout', 0.6, 0.8)
  // how he's going: of his top speed with the ball, and how much of it is forward
  const top = p.R?.topBall || 9, sp = Math.hypot(p.vx || 0, p.vy || 0), v = sp / top
  const vf = sp > 0.3 ? ((p.vx || 0) * fx + (p.vy || 0) * fy) / sp : 0
  if (v >= T.btbSpeed) return go('btb', 0.4, 1)
  if (v >= T.btlSpeed && vf >= T.btlFwd) return go('btl', 0.3, 1)
  return go('cross', 0.55, 1)
}
export const moveKind = (p, dir) => moveOf(p, dir).kind
// The flick that takes him most nearly the way he wants to go (the CPU's thumb: it thinks in where, a person's stick in
// which move). want: a unit direction
const FLICKS = Array.from({ length: 16 }, (_, i) => ({ x: Math.cos(i * Math.PI / 8), y: Math.sin(i * Math.PI / 8) }))
export function flickFor(p, want) {
  let best = FLICKS[0], bd = -2
  for (const f of FLICKS) { const m = moveOf(p, f), d = m.x * want.x + m.y * want.y; if (d > bd + 1e-9) { bd = d; best = f } }
  return best
}
// a second flick early in a move: far enough round from the first (and not straight back at it) to be a spin
export const spinTurn = (p, dir) => { const a = Math.acos(clamp(dir.x * (p.fkx ?? p.bdx) + dir.y * (p.fky ?? p.bdy), -1, 1)) * 180 / Math.PI; return a >= T.spinTurn && a <= T.spinMax }

// The post: a drop step or a spin off his man (dir: the way the burst goes). Got by him (his man sealed off a beat:
// freeze) or read (cut off). handler/def: { R, ... }
export function judgePost(handler, def, roll) {
  if (!def || beaten(def)) return { by: true, p: 1 }
  const h = handler.R, d = def.R
  const p = clamp(T.dropBase + T.dropSize * ((h.sizeRaw ?? h.size) - (d.sizeRaw ?? d.size)) + T.dropIq * (h.iq - 0.5) - T.dropInt * ((d.intRaw ?? d.int) - 0.5)
    + T.dropSpd * ((h.spdRaw ?? h.spd) - (d.spdRaw ?? d.spd)), 0.08, 0.8) * (T.staFloor + (1 - T.staFloor) * (handler.sta ?? 1))
  return { by: roll < p, p }
}

// A dribble move against his man: frozen, or sat down. dir: the way the burst goes (unit)
export function judgeMove(handler, def, dir, roll1, roll2) {
  if (!def || beaten(def) || dist(def, handler) > T.moveRange) return { freeze: false, ankles: false }
  const lean = clamp(-(def.vx * dir.x + def.vy * dir.y) / def.R.topDef, 0, 1)
  const p = clamp((T.moveBase + T.moveLean * lean + T.moveHnd * (handler.R.hnd - def.R.per) - T.moveIq * (def.R.iq - 0.5)) * (T.staFloor + (1 - T.staFloor) * (handler.sta ?? 1)), 0.04, 0.85)
  const freeze = roll1 < p
  return { freeze, ankles: freeze && roll2 < T.ankleBase * (0.5 + handler.R.hnd) * (1 + lean) }
}

// A pass going by a defender at its nearest (near: ft from him)
export function judgePick(def, passerR, near, roll) {
  if (beaten(def) || near > T.pickReach) return false
  const p = clamp(T.pickBase * (0.55 + T.pickPer * def.R.per) * (1.35 - T.pickPas * passerR.pas) * (1.15 - T.pickIq * passerR.iq) * (1 - near / T.pickReach) * (def.act === 'jump' ? 1.2 : 1), 0, T.pickMax)
  return roll < p
}

// Two or more under the same ball: who comes down with it. cands: [{ id, R, d (ft from the ball), jump }]
export function judgeBoard(cands, roll) {
  if (cands.length === 1) return cands[0].id
  const w = cands.map(c => Math.max(0.2, 1 + T.boardReb * (c.R.reb - 0.75) + T.boardSize * (c.R.size - 0.75) + T.boardBnc * (c.R.bnc - 0.75)) * (1.3 - 0.3 * clamp(c.d / T.grabDist, 0, 1)) * (c.jump ? 1.25 : 1) * (c.own ? T.selfRebW : 1))
  let t = roll * w.reduce((s, x) => s + x, 0)
  for (let i = 0; i < cands.length; i++) { t -= w[i]; if (t <= 0) return cands[i].id }
  return cands[cands.length - 1].id
}

// Where a miss comes off to: mostly the far side of the rim from the shooter, longer off a long shot
export function reboundSpot(from, d, r1, r2) {
  const lay = d <= T.layRange
  const out = lay ? T.rebMinL + (T.rebMax - T.rebMinL) * r1 : T.rebMin + (T.rebMax - T.rebMin) * r1 * r1 + T.rebLong * d
  // (a layup off the rim goes anywhere: up and off the glass, as often back the way he came as long)
  const a = Math.atan2(RIM.y - from.y, RIM.x - from.x) + (r2 - 0.5) * (lay ? T.rebSpreadL : 3.8)
  let x = RIM.x + Math.cos(a) * out, y = RIM.y + Math.sin(a) * out
  const board = RIM.y + 0.6
  if (y < board) y = board + (board - y) * 0.6            // off the backboard, back into play
  return { x: clamp(x, COURT.minX + 1.5, COURT.maxX - 1.5), y: clamp(y, COURT.minY + 1.2, COURT.maxY - 2) }
}

// The score: is it over, who won, is it game point. score: one number a side (two sides, or three men in King of
// the Hill). Win by 2 means 2 clear of the next best: in King of the Hill, 11-9-10 isn't over.
export function scoreState(score, rules = RULES) {
  const lead = t => score[t] - Math.max(...score.filter((_, j) => j !== t))
  let top = 0
  for (let t = 1; t < score.length; t++) if (score[t] > score[top]) top = t
  const hi = score[top]
  const over = hi >= rules.cap || (hi >= rules.goal && lead(top) >= rules.winBy)
  // game point: the next basket (a two counts) can end it
  const can = t => { const s = score[t] + 2, o = Math.max(...score.filter((_, j) => j !== t)); return s >= rules.cap || (s >= rules.goal && s - o >= rules.winBy) }
  return { over, winner: over ? top : null, gamePoint: !over && score.some((_, t) => can(t)) }
}
