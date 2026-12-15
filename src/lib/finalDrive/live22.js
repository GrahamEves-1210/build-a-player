// 2min Drill's live snap: twenty-two men, each with a job from the play call and the defense's call, each seeing
// the play a human's beat late and moving like a man moves (a top speed and a burst from his card, a brake, a
// turning circle, hips he has to open before he can run). Nothing is rolled first: the result is whatever happens.
//
//   who decides what, when
//   - before the snap: the call gives every man on offense his job (route, pass set, run block, the mesh); the
//     defense's call (blitz / load / soft, from the engine) becomes a real front and coverage for the spot
//     (Cover 2, Cover 3, quarters, 2-man, man-free, a fire zone, Cover 0, prevent) and gives every defender his
//     (a rush lane, a man with leverage, a zone landmark, a run fit).
//   - the snap: the line gets off on the count, the defense a beat after it; box defenders key run or pass after a
//     read step and bite on a fake by their play recognition.
//   - the rush: every block is a fight that goes on (the rusher's moves against the blocker's set, cards against
//     cards); the pocket is where those fights are, and it closes the longer the ball is held.
//   - the quarterback: drops to his depth, works first read to checkdown on a clock his processing sets, weighs
//     each throw (how open, how deep, what it does for the down) against what he still expects from the play, which
//     comes down the longer he holds it; waits a beat on a window that is opening; throws a break route on time, to a
//     spot ahead of the man; slides or steps up from the rusher he feels, and when it's gone leaves through the lane
//     that gets him furthest (straight up, through a gap, or out wide of the tackle), throws it away or goes down.
//   - coverage: man defenders play a lagged picture of their man (the break buys the separation, and a crosser or
//     a good route runner gains more the longer the down goes), zone defenders drop to landmarks, wall what comes
//     into them only to their depth, read his eyes (and get moved by them), can't play both ends of a high-low or
//     both of two verticals in a deep third; everyone breaks when the ball is out.
//   - the ball carrier: reads the blocks and the pursuit a tenth of a second at a time, presses the hole and cuts,
//     takes the sideline when the clock says so, never gives ground past the line.
//   - pursuit takes angles to where he will be; a tackle is a try (wrap and drag down, a stop, or a miss).
//
// Same seed, same snap: every random number comes from one rngOf(seed). Field yards as in sim22.js: x across
// (0 to 53.33), y along (team 0 goes up the screen). livePlay(F, o) → { res, anim }: res is the engine's play
// result (rollPlay's shape, plus who caught it and who made the play); anim is what the field draws.
import { CALL, rngOf, AVG_QB } from './engine'
import { CALIB } from './calib'
import { FIELD_W, DT, routePts, inwardOf } from './sim22'
import { ratingsFor } from './ratings'

const W = FIELD_W, MID = W / 2
const G = 10.7                // gravity, yards a second a second (the ball's arc)
export const SNAP = 0.5       // the cadence: everyone set for half a second, then the ball
const POST = 1.5              // what the field shows after the whistle
const clip = (v, a, b) => (v < a ? a : v > b ? b : v)
const hyp = Math.hypot
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
// bodies: a man is wider across his shoulders than he is deep, and the field draws him bigger than life; two
// men are touching when this is about BODY
const EX = 0.55, BODY = 1.12
const bodyD = (dx, dy) => hyp(dx * EX, dy)
// top speed, burst, brake and cut by position (yards a second; Next Gen's game speeds top out around 9-10)
// (the kick units: the coverage and the return men are special teamers, the front of the return team its tight ends
// and backers)
const TOP = { cov: 9.0, blk: 8.5, ret: 9.2, wr: 9.3, cb: 9.3, nb: 9.15, s: 9.05, rb: 9.1, te: 8.4, lb: 8.5, qb: 7.5, dl: 7.1, ol: 6.0, k: 6.5 }
const ACC = { cov: 7.4, blk: 7.0, ret: 8.0, wr: 7.6, cb: 7.6, nb: 7.6, s: 7.3, rb: 8.0, te: 6.6, lb: 7.0, qb: 6.6, dl: 6.6, ol: 5.2, k: 6 }
const LAT = { cov: 11.5, blk: 10.5, ret: 13, wr: 12.5, cb: 12.5, nb: 12.5, s: 12, rb: 13, te: 10.5, lb: 10.5, qb: 10.5, dl: 9.5, ol: 8, k: 9 }
// how far along a route (yards) before it's ready to be thrown: the top of the stem, the break made
const READY = { go: 14, post: 15, corner: 13.5, seam: 12.5, wheel: 13, dig: 14.3, cross: 10, comeback: 16, out: 6.2, slant: 3.0, hitch: 6.0, stick: 5.2, drag: 5, flat: 2.6, angle: 4.5, screen: 5.6, hail: 30 }
const SETTLE = new Set(['hitch', 'stick', 'comeback', 'screen'])
const FACING = new Set(['dig', 'cross', 'drag'])
const ANTIC = new Set(['dig', 'out', 'comeback', 'corner', 'post'])
const QUICKR = new Set(['hitch', 'slant', 'out', 'stick']), LOWR = new Set(['drag', 'flat', 'angle'])
// the read's depth, high to low (the progression), and the window he wants before he lets it go
const DEPTH = { go: 30, post: 22, corner: 18, seam: 22, wheel: 20, dig: 14, cross: 9, comeback: 13, out: 6, slant: 6, hitch: 6, stick: 5, drag: 3, flat: 2, angle: 5, screen: -1, hail: 40 }
const WANT = d => (d >= 17 ? 0.42 : d >= 9 ? 0.14 : 0.16)
// a pass rusher's chance a second of winning a rep against an average set, by how long the ball has been snapped:
// almost nothing through the set and the hand fight (a lost block in the first two seconds is rare), building from
// two seconds as the counters come, and fast once the quarterback holds it past the two and a half his drop is timed
// for (the per-second rate, times his card against the blocker's: pass 14)
const RUSH_H = globalThis.__RUSHH ?? [[0, 0], [0.9, 0.008], [1.6, 0.05], [2.0, 0.2], [2.4, 0.5], [2.8, 0.9], [3.2, 1.4], [3.7, 2.1], [4.5, 3.1]]
const rushH = tp => { if (tp <= 0) return 0; for (let k = 1; k < RUSH_H.length; k++) { const [a, ha] = RUSH_H[k - 1], [b, hb] = RUSH_H[k]; if (tp <= b) return ha + (hb - ha) * (tp - a) / (b - a) } return RUSH_H[RUSH_H.length - 1][1] }

const idx0 = (list, f) => list.findIndex(f)
// what a man carries through a cut of this many radians, as a share of his top speed: a speed cut he rolls through;
// a hard one he sinks his hips for, and how much he keeps coming out of it is his route running (a square-in from a
// top route runner at about 60%, an average one about half, a poor one a third)
const cutK = (m, tn) => clip(1 - (0.86 - 0.2 * (m.R.skill ?? 0)) * (tn / Math.PI) * 1.2, 0.16, 1)
export function livePlay(F, o) {
  const TU = globalThis.__TUNE ?? {}
  const r = rngOf((o.seed >>> 0) || 1)
  const PLAG = 0.45                // (a pursuer's look at the carrier's line is this far behind it, less his eyes)
  const gs = () => (r() + r() + r() + r() - 2) * 1.732
  const { list, dir, losY, ballX } = F
  const n = list.length
  const q = o.q ?? AVG_QB
  const Q = q.raw ?? AVG_QB.raw
  const callId = o.call
  const C = CALL[callId] ?? CALL.quick_middle
  const def = o.def ?? 'soft'
  const yl = o.yl ?? 50
  const ytg = Math.min(o.ytg ?? 10, yl)
  const fwd = p => (p.y - losY) * dir
  const fy = d => losY + dir * d
  const goalY = losY + dir * yl
  const ownGoalY = goalY - dir * 100
  const wantOut = o.clock ? o.clock === 'stop' : !!o.oob      // the clock has to stop: the sideline is a friend
  const wantIn = o.clock === 'run'                            // the clock has to run: stay in bounds, get down
  // (third and long, fourth down: a ball thrown away is a punt, so he'd rather give his man a chance at it)
  const moneyDown = (o.down ?? 1) >= 3 && ytg >= 3 ? ((o.down ?? 1) >= 4 ? 0.25 : 0.55) : 1

  // ── the men ──
  const M = list.map((m, i) => {
    const isQB = m.side === 'o' && m.role === 'qb'
    const R = ratingsFor(isQB ? null : m.name, m.role, `${m.side}${m.num}`)
    if (isQB) { R.elus = 0.55 * Q.legs + 0.25 * Q.pm; R.str = Q.sz; R.yac = 0.5 * Q.sz; R.spd = Q.legs; R.agi = Q.legs * 0.6 }
    const top = isQB ? 7.3 + 0.95 * Q.legs : (TOP[m.role] ?? 7) * (1 + 0.055 * R.spd)
    return {
      i, f: m, side: m.side, role: m.role, name: m.name ?? null, R, x: m.x0, y: m.y0, vx: 0, vy: 0,
      a: Math.atan2(m.side === 'o' ? dir : -dir, 0), top, acc: (ACC[m.role] ?? 6.5) * (1 + 0.12 * R.acc), lat: (LAT[m.role] ?? 10) * (1 + 0.1 * R.agi),
      brake: m.role === 'ol' || m.role === 'dl' ? 9 : 12, stun: -1, dn: -1, tried: -9, job: 'idle', pose: 0,
      tx: m.x0, ty: m.y0, spd: 0, arrive: true, mode: 'run', look: null,
      rname: null, wps: null, wp: 0, ran: 0, rel: SNAP, eng: null, react: 0.3, off: SNAP, broke: false, brokeT: 99,
    }
  })
  const idx = f => M.filter(f).map(m => m.i)
  const OL = idx(m => m.side === 'o' && m.role === 'ol')
  const QB = M.findIndex(m => m.side === 'o' && (m.role === 'qb' || (o.kick && m.role === 'k')))
  const RB = M.findIndex(m => m.side === 'o' && m.role === 'rb')
  const ELIG = idx(m => m.side === 'o' && (m.role === 'wr' || m.role === 'te' || m.role === 'rb'))
  const OFF = idx(m => m.side === 'o'), DEF = idx(m => m.side === 'd')
  const DL = idx(m => m.side === 'd' && m.role === 'dl'), LB = idx(m => m.side === 'd' && m.role === 'lb')
  const CB = idx(m => m.side === 'd' && m.role === 'cb'), NB = idx(m => m.side === 'd' && m.role === 'nb'), SS = idx(m => m.side === 'd' && m.role === 's')
  const qbm = M[QB]
  let pinY = null, pinX = 0, retI = -1, whoGets = -1, tLand = 99, goT = 99, forcedMiss = 0, forcedLate = 0

  // ── the call ──
  let plan = 'pass'
  if (callId === 'qb_sneak') plan = 'sneak'
  else if (C.fam === 'run') plan = 'run'
  else if (C.fam === 'rpo') plan = 'rpo'
  else if (callId === 'screen') plan = 'screen'
  else if (callId === 'hail_mary') plan = 'hail'
  else if (callId === 'trick_flea') plan = 'flea'
  else if (callId === 'trick_reverse') plan = 'reverse'
  else if (callId === 'trick_pass') plan = 'wrpass'
  else if (callId === 'trick_direct') plan = 'direct'
  // the snaps nobody runs a play on: the spike, the kneel, the field goal (the kick itself is the engine's: o.fg)
  if (callId === 'spike' || callId === 'kneel' || callId === 'fg') plan = callId
  // a kickoff or a punt (o.kick): the same men and the same physics, the kick's result the engine's (see liveKick)
  const KP = o.kick ?? null, kickPlan = !!KP
  if (KP) plan = KP.kind === 'punt' ? 'punt' : 'ko'
  const still = plan === 'spike' || plan === 'kneel' || plan === 'fg'
  const KICK = idx0(list, m => m.side === 'o' && m.role === 'k')
  // the play side, across the screen (+1: toward x = 53): strong is the offense's right
  const sideOf = sd => (sd === 'strong' ? dir : sd === 'weak' ? -dir : 0)
  let S = sideOf(C.side) || (r() < 0.5 ? -1 : 1)
  const pa = o.action ? o.action === 'pa' : !!C.pa
  const boot = (plan === 'pass') && (o.action ? o.action === 'boot' : !!C.roll)
  const bootSide = !boot ? 0 : o.actionLoc ? (o.actionLoc === 'left' ? -dir : dir) : (sideOf(C.side) || S)
  if (boot) S = -bootSide          // (the run fake goes the other way)
  const cls = C.cls ?? 'quick'
  const isRun = plan === 'run' || plan === 'direct' || plan === 'reverse'
  const runCls = plan === 'direct' ? 'inside' : plan === 'reverse' ? 'outside' : plan === 'rpo' ? 'inside' : cls

  let scrSpot = null
  // routes: the player's men run what the call sheet says; the other team's (and any man without one) by the call
  for (const i of ELIG) M[i].rname = o.routeOf?.[M[i].f.id] ?? (M[i].side === 'o' && o.mine ? M[i].f.route : null)
  if (!o.mine || ELIG.some(i => !M[i].rname)) {
    const T = { quick: [['hitch', 'slant', 'out'], ['stick', 'slant', 'drag']], mid: [['comeback', 'dig'], ['cross', 'dig', 'seam']], deep: [['go', 'post', 'corner'], ['seam', 'dig']], screen: [['go'], ['go']] }[cls] ?? [['hitch', 'slant'], ['stick', 'drag']]
    for (const i of ELIG) {
      if (M[i].rname && o.mine) continue
      const m = M[i]
      if (m.role === 'rb') { m.rname = cls === 'mid' ? 'angle' : 'flat'; continue }
      const opts = T[Math.abs(m.x - ballX) > 12 ? 0 : 1]
      m.rname = opts[Math.floor(r() * opts.length)]
      // (the comeback on the call sheet is the two-minute one: a twelve-yard stem and back to ten, on time off the drop,
      // not the fifteen-yard one a man runs off a seven-step drop)
      if (m.rname === 'comeback' && !(TU.cb15)) m.cb12 = true
    }
  }
  if (boot) for (const i of ELIG) {
    const m = M[i], onBoot = Math.sign(m.x - ballX) === Math.sign(bootSide)
    m.rname = m.role === 'rb' ? 'flat' : onBoot ? (m.role === 'te' ? 'flat' : 'corner') : 'cross'
    if (m.role === 'rb') m.bootFlat = true
  }
  if (plan === 'hail') for (const i of ELIG) M[i].rname = M[i].role === 'rb' ? null : 'hail'
  if (plan === 'screen') for (const i of ELIG) M[i].rname = M[i].role === 'rb' ? 'screen' : M[i].role === 'te' ? null : 'go'
  if (plan === 'flea' || plan === 'wrpass') for (const i of ELIG) M[i].rname = M[i].role === 'rb' ? null : M[i].role === 'te' ? 'seam' : Math.abs(M[i].x - ballX) > 12 ? (r() < 0.6 ? 'go' : 'post') : 'post'
  // an RPO: the slot (or tight end) to the call's side runs the slant behind the conflict defender
  let rpoMan = -1
  if (plan === 'rpo') {
    const cand = ELIG.filter(i => M[i].role !== 'rb' && Math.sign(M[i].x - ballX) === S).sort((a, b) => Math.abs(M[a].x - ballX) - Math.abs(M[b].x - ballX))
    rpoMan = cand[0] ?? ELIG.find(i => M[i].role !== 'rb')
    for (const i of ELIG) M[i].rname = i === rpoMan ? 'slant' : null
  }
  if (isRun || plan === 'sneak' || still || kickPlan) for (const i of ELIG) M[i].rname = null
  // the target the player picked (a man to throw to), or none: the quarterback reads it out
  let forced = -1
  if (o.tid != null) forced = M.findIndex(m => m.side === 'o' && m.f.id === o.tid)
  if (forced < 0 && o.target) forced = M.findIndex(m => m.side === 'o' && m.name && m.name === o.target)
  if (forced >= 0 && !M[forced].rname) forced = -1
  if (plan !== 'pass') forced = -1

  // lay the routes on the field
  for (const i of ELIG) {
    const m = M[i]
    if (!m.rname) continue
    if (m.rname === 'hail') {
      const k = ELIG.indexOf(i)
      m.wps = [{ x: m.x, y: m.y }, { x: clip(m.x + (MID - m.x) * 0.55, 6, W - 6), y: fy(12) }, { x: clip(MID + (k - 1.5) * 3.6, 8, W - 8), y: goalY + dir * 3.5 }]
    } else {
      let inward = inwardOf(m.f, ballX)
      if (boot && m.rname === 'cross') inward = Math.sign(bootSide)
      if (boot && m.bootFlat) inward = -Math.sign(bootSide)
      m.wps = routePts(m.rname, m.x, m.y, dir, inward, m.cb12 ? 12 * (m.f.jit?.d ?? 1) : null, m.f.jit)
      if (m.cb12) m.rdy = Math.min(READY.comeback * 0.8 * (m.f.jit?.d ?? 1), Math.max(4.5, yl + 2.5))
      // (a dig is run behind the hook defenders, not into them: the stem goes to thirteen or so, past where a backer
      // dropping to his hook can wall it, and the break comes flat across in front of the safeties, on time for a
      // ball out of a five-step drop before the pocket goes)
      if (m.rname === 'dig') for (let k = 1; k < m.wps.length; k++) m.wps[k].y += dir * 0.8
      if (m.role === 'rb') m.rel = SNAP + (pa || boot ? 0.85 : 0.4)
      if (m.rname === 'screen') { const L = m.wps[m.wps.length - 1], P2 = m.wps[m.wps.length - 2], sx = Math.sign(L.x - ballX) || 1; L.y += dir * 1.3; L.x = clip(L.x + sx * 3.5, 4, W - 4); if (P2 && m.wps.length > 2) P2.x = clip(P2.x + sx * 3.5 * 0.5, 3, W - 3); scrSpot = { x: L.x, y: L.y } }
    }
    // (the end line is the end of the field: a route near the goal line tops out at the back of the end zone and works
    // along it, it doesn't run out the back)
    if (m.rname !== 'hail' && m.wps.some(q => (q.y - goalY) * dir > 6.5)) {
      const cl = []; for (const q of m.wps) { const y = (q.y - goalY) * dir > 6.5 ? goalY + dir * 6.5 : q.y, pr = cl[cl.length - 1]; if (!pr || hyp(q.x - pr.x, y - pr.y) > 0.8) cl.push({ x: q.x, y }) }
      if (cl.length < 2) cl.push({ x: cl[0].x + (cl[0].x < MID ? 1 : -1) * 3, y: cl[0].y })
      m.wps = cl
    }
    // the break: the sharpest corner of it
    let bk = 1, bt = 0
    for (let k = 1; k < m.wps.length - 1; k++) { const a1 = Math.atan2(m.wps[k].y - m.wps[k - 1].y, m.wps[k].x - m.wps[k - 1].x), a2 = Math.atan2(m.wps[k + 1].y - m.wps[k].y, m.wps[k + 1].x - m.wps[k].x), tn = Math.abs(wrapA(a2 - a1)); if (tn > bt) { bt = tn; bk = k } }
    m.brk = bt > 0.35 ? bk : 99
    const a = m.wps[m.wps.length - 2], b = m.wps[m.wps.length - 1]
    const L = hyp(b.x - a.x, b.y - a.y) || 1
    m.ext = SETTLE.has(m.rname) ? null : { ux: (b.x - a.x) / L, uy: (b.y - a.y) / L }
  }
  const routeRunners = ELIG.filter(i => M[i].rname)
  // (the screen's convoy: the three linemen nearest the side it goes to)
  const scrOL = plan === 'screen' && scrSpot ? OL.slice().sort((a, b) => Math.abs(M[a].x - scrSpot.x) - Math.abs(M[b].x - scrSpot.x)) : []

  // ── the defense's call: the front, the coverage behind it and who comes ──
  let cov
  if (kickPlan) cov = 'kick'
  else if (plan === 'hail') cov = 'prevent'
  else if (yl <= 6) cov = def === 'blitz' ? 'c0' : 'c1'
  else if (def === 'blitz') { const u = r(); cov = u < 0.22 ? 'c0' : u < 0.78 ? 'c1' : 'fz' }
  else if (def === 'load') cov = r() < 0.55 ? 'c3' : 'c1'
  else { const u = r(); cov = u < 0.36 ? 'c2' : u < 0.68 ? 'c3' : u < 0.9 ? 'c4' : 'c2m' }
  const rush = new Set(DL)
  if (plan === 'fg') for (const d of [...LB, ...SS]) if (fwd(M[d]) < 4) rush.add(d)
  const safeties = SS.slice().sort((a, b) => fwd(M[b]) - fwd(M[a]))
  const man = new Map(), zone = new Map()
  const lbsIn = LB.slice().sort((a, b) => Math.abs(M[a].x - ballX) - Math.abs(M[b].x - ballX))
  if (cov === 'c0') lbsIn.slice(0, 2).forEach(i => rush.add(i))
  else if (cov === 'c1' && def === 'blitz') { if (NB.length && r() < 0.3) rush.add(NB[0]); else if (lbsIn.length) rush.add(lbsIn[0]) }
  else if (cov === 'fz') { if (NB.length && r() < 0.5) rush.add(NB[0]); else if (lbsIn.length) rush.add(lbsIn[lbsIn.length - 1]) }
  if (cov === 'c0' || cov === 'c1' || cov === 'c2m') {
    const deepS = cov === 'c1' ? [safeties[0]] : cov === 'c2m' ? SS.slice() : []
    const pool = DEF.filter(i => !rush.has(i) && !deepS.includes(i))
    const recs = ELIG.slice().sort((a, b) => Math.abs(M[b].x - ballX) - Math.abs(M[a].x - ballX))
    const pen = (d, rc) => { const rd = M[d].role, rr = M[rc].role; return rr === 'wr' ? (rd === 'cb' ? 0 : rd === 'nb' ? 1 : rd === 's' ? 5 : 10) : rr === 'te' ? (rd === 's' ? 0 : rd === 'lb' ? 2 : 3) : (rd === 'lb' ? 0 : rd === 's' ? 3 : 6) }
    const used = new Set()
    for (const rc of recs) {
      let best = -1, bc = Infinity
      for (const d of pool) { if (used.has(d)) continue; const c = hyp(M[d].x - M[rc].x, (M[d].y - M[rc].y) * 0.5) + pen(d, rc) * 2.2; if (c < bc) { bc = c; best = d } }
      if (best >= 0) { man.set(best, rc); used.add(best) }
    }
    // anyone left: the rat in the hole (or more pressure on a zero)
    for (const d of pool) if (!man.has(d)) { if (cov === 'c0') rush.add(d); else zone.set(d, { lx: ballX, ld: 8, rad: 9, under: true }) }
    if (cov === 'c1') zone.set(deepS[0], { deep: true, x0: 0, x1: W, lx: MID, ld: 15 })
    if (cov === 'c2m') { const sf = SS.slice().sort((a, b) => M[a].x - M[b].x); if (sf[0] != null) zone.set(sf[0], { deep: true, x0: 0, x1: MID + 2, lx: W * 0.27, ld: 15 }); if (sf[1] != null) zone.set(sf[1], { deep: true, x0: MID - 2, x1: W, lx: W * 0.73, ld: 15 }) }
  } else if (cov === 'prevent') {
    const back = DEF.filter(i => !rush.has(i)).sort((a, b) => M[a].x - M[b].x)
    back.forEach((d, k) => zone.set(d, { deep: true, x0: (k / back.length) * W - 4, x1: ((k + 1) / back.length) * W + 4, lx: ((k + 0.5) / back.length) * W, ld: Math.max(10, yl - 6 + (k % 2) * 4) }))
  } else {
    const cbs = CB.slice().sort((a, b) => M[a].x - M[b].x), sf = SS.slice().sort((a, b) => M[a].x - M[b].x)
    const deep = []
    if (cov === 'c3' || cov === 'fz') {
      zone.set(cbs[0], { deep: true, x0: 0, x1: W / 3 + 2, lx: W / 6 + 2, ld: 12 }); zone.set(cbs[cbs.length - 1], { deep: true, x0: (2 * W) / 3 - 2, x1: W, lx: (5 * W) / 6 - 2, ld: 12 })
      const mid = safeties[0]; zone.set(mid, { deep: true, x0: W / 3 - 3, x1: (2 * W) / 3 + 3, lx: MID, ld: 15 })
      deep.push(...cbs, mid)
    } else if (cov === 'c2') {
      zone.set(sf[0], { deep: true, x0: 0, x1: MID + 2, lx: W * 0.27, ld: 15 }); zone.set(sf[1], { deep: true, x0: MID - 2, x1: W, lx: W * 0.73, ld: 15 })
      zone.set(cbs[0], { lx: 7, ld: 6, rad: 8, under: true, flat: true }); zone.set(cbs[cbs.length - 1], { lx: W - 7, ld: 6, rad: 8, under: true, flat: true })
      deep.push(...sf, ...cbs)
    } else {
      const four = [...cbs, ...sf].sort((a, b) => M[a].x - M[b].x)
      four.forEach((d, k) => zone.set(d, { deep: true, x0: (k * W) / 4 - 2, x1: ((k + 1) * W) / 4 + 2, lx: ((k + 0.5) * W) / 4, ld: M[d].role === 'cb' ? 11 : 13 }))
      deep.push(...four)
    }
    const under = DEF.filter(i => !rush.has(i) && !deep.includes(i)).sort((a, b) => M[a].x - M[b].x)
    const Z = {
      flatL: { lx: 8, ld: 5, rad: 8 }, flatR: { lx: W - 8, ld: 5, rad: 8 }, curlL: { lx: 15, ld: 10, rad: 7 }, curlR: { lx: W - 15, ld: 10, rad: 7 },
      cfL: { lx: 12, ld: 8, rad: 9 }, cfR: { lx: W - 12, ld: 8, rad: 9 }, hookL: { lx: ballX - 5, ld: 9, rad: 7 }, hookR: { lx: ballX + 5, ld: 9, rad: 7 }, hookM: { lx: ballX, ld: 10, rad: 8 },
    }
    const sets = cov === 'c2' ? { 1: ['hookM'], 2: ['hookL', 'hookR'], 3: ['curlL', 'hookM', 'curlR'], 4: ['curlL', 'hookL', 'hookR', 'curlR'] }
      : { 1: ['hookM'], 2: ['cfL', 'cfR'], 3: ['cfL', 'hookM', 'cfR'], 4: ['cfL', 'hookL', 'hookR', 'cfR'], 5: ['flatL', 'curlL', 'hookM', 'curlR', 'flatR'], 6: ['flatL', 'curlL', 'hookL', 'hookR', 'curlR', 'flatR'] }
    const keys = sets[Math.min(6, under.length)] ?? []
    under.forEach((d, k) => { const z = Z[keys[k]] ?? Z.hookM; zone.set(d, { ...z, under: true, flat: /flat|cf/.test(keys[k] ?? '') }) })
  }
  for (const d of DEF) if (!zone.has(d) && !man.has(d) && !rush.has(d)) zone.set(d, { lx: M[d].x, ld: 8, rad: 8, under: true })
  // the rush lanes: the ends keep the edge (contain), the tackles and any blitzer a gap
  { const rs = [...rush].sort((a, b) => M[a].x - M[b].x)
    rs.forEach((d, k) => { const m = M[d]; m.edge = k === 0 ? -1 : k === rs.length - 1 ? 1 : 0; m.laneX = m.x - ballX }) }
  // how each defender sees it: his reaction, when he keys run or pass, how long a fake holds him
  let runAction = isRun || plan === 'rpo' || plan === 'flea' || pa || boot   // what the backfield shows first
  const fakeEnd = pa || boot ? SNAP + 0.8 : plan === 'flea' ? SNAP + 1.05 : plan === 'reverse' ? SNAP + 0.75 : 0
  for (const d of DEF) {
    const m = M[d]
    const box = m.role === 'lb' || m.role === 'nb' || (m.role === 's' && fwd(m) < 9)
    m.react = clip(0.27 - 0.07 * m.R.read + gs() * 0.03, 0.17, 0.42)
    m.keyT = SNAP + (m.role === 'dl' ? 0.2 : box ? (def === 'load' ? 0.5 : 0.65) : m.role === 's' ? 0.8 : 0.8) - 0.08 * m.R.read + r() * 0.1
    m.biteEnd = fakeEnd ? Math.max(m.keyT, fakeEnd + clip(0.12 - 0.3 * m.R.read + gs() * 0.14, -0.35, 0.5)) : 0
    m.off = SNAP + (m.role === 'dl' ? clip(0.12 - 0.05 * m.R.acc + r() * 0.06, 0.06, 0.24) : 0.1 + r() * 0.08)
    m.job = rush.has(d) ? 'rush' : man.has(d) ? 'man' : 'zone'
    m.cush0 = fwd(m)
    m.gap = (m.x - ballX) * 0.75
  }
  for (const i of OFF) M[i].off = SNAP + (M[i].role === 'ol' ? 0.03 + r() * 0.05 : i === QB ? 0 : 0.04 + r() * 0.07)

  // ── the ball ──
  const ball = { st: 'held', h: -1, x: ballX, y: losY, z: 0, t0: 0, t1: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, tgt: -1 }
  const snapTo = plan === 'direct' ? RB : QB
  const toss = (from, to, dur, zArc = 0.6) => { const a = from >= 0 ? M[from] : { x: ballX, y: losY }, b = M[to]; Object.assign(ball, { st: 'air', kind: 'toss', x0: a.x, y0: a.y, z0: from >= 0 ? 1.2 : 0.3, t0: tNow, t1: tNow + dur, to, x1: b.x + b.vx * dur, y1: b.y + b.vy * dur, z1: 1.2, arc: zArc, x: a.x, y: a.y, z: 1.2 }) }

  // ── the run's design ──
  const laneW = { outside: 10.5, tackle: 6.4, inside: 2.9, middle: 0.9, qb: 4.4, sneak: 0 }
  // (the jet goes the way the motion goes: from the man's side across the formation; with every receiver on one
  // side, it goes to the other)
  if (plan === 'reverse') { const wrs = ELIG.filter(i => M[i].role === 'wr'); if (wrs.length && !wrs.some(i => (M[i].x - ballX) * S < -1)) S = -S }
  // (with the clock to stop, the toss is aimed at the sideline: he gets the edge and takes it out, not up inside)
  const laneX = plan === 'reverse' ? clip(ballX + S * 13, 3, W - 3) : clip(ballX + S * ((wantOut && runCls === 'outside' ? (TU.olw ?? 14) : laneW[runCls]) ?? 2.9), 2.5, W - 2.5)
  let carrierPlan = -1
  if (plan === 'run') carrierPlan = runCls === 'qb' ? QB : RB >= 0 ? RB : QB
  if (plan === 'direct') carrierPlan = RB >= 0 ? RB : QB
  // (the end-around: the line blocks it as a run to the play side, the back fakes the other way, and the receiver from
  // the back side comes behind the quarterback at full speed for the ball)
  if (plan === 'reverse') carrierPlan = ELIG.filter(i => M[i].role === 'wr' && (M[i].x - ballX) * S < -1).sort((a, b) => Math.abs(M[a].x - ballX) - Math.abs(M[b].x - ballX))[0] ?? ELIG.filter(i => M[i].role === 'wr').sort((a, b) => (M[a].x - M[b].x) * S)[0] ?? RB
  if (plan === 'rpo') carrierPlan = RB
  // (jet motion starts before the cadence does: he's already moving across when the picture starts)
  if (plan === 'reverse' && carrierPlan >= 0) { const jm = M[carrierPlan]; jm.vx = S * jm.top * 0.7; jm.a = Math.atan2(0, S) }

  // ── state through the snap ──
  let tNow = 0
  let carrier = -1, tackler = -1, whistle = -1, outcome = null
  const res = { kind: 'pass', y: 0, comp: false, oob: false, fum: false }
  let tag = null
  let qbState = 'drop', readOrder = [], readK = 0, readT0 = 0, readNoise = 0, readBlind = false, windup = null, thrownAt = -1, throwPress = false
  let everEscaped = false, rpoPull = null, handedOff = false, pressT = 9, pressFrom = null, moves = 0, moveUntil = 0, flushed = false
  let passer = QB, everCrossed = false, broke = 0, caughtAt = -1, drag = null, pbuBy = -1
  const designedRun = () => isRun || plan === 'sneak' || (plan === 'rpo' && rpoPull === false)
  let catchSpot = null, kicked = false, booted = false
  // the quarterback's drop: how deep, when he's set
  // (in the red zone the end line is the top of every route: a go from the six is a fade, thrown when he's into the
  // end zone, not when he's fourteen yards down a field that isn't there)
  const dOf = rn => Math.min(DEPTH[rn] ?? 6, yl + 6), rdyOf = rn => Math.min(READY[rn] ?? 6, Math.max(4.5, yl + 2.5))
  // (a quick call is the quick game only when there's a quick route on it to throw: a quick call with a drive or a dagger
  // drawn up is a dropback, read and protected like one)
  const quickCall = cls === 'quick' && forced < 0 && routeRunners.some(i => M[i].role !== 'rb' && (QUICKR.has(M[i].rname) || LOWR.has(M[i].rname)))
  // (the drop is timed to the route the play is built on, not to the clear-out going deep on the other side)
  const tD0 = cls === 'deep' ? 24 : cls === 'mid' ? 12 : 9
  const keyR = routeRunners.filter(i => M[i].role !== 'rb').sort((a, b) => Math.abs(dOf(M[a].rname) - tD0) - Math.abs(dOf(M[b].rname) - tD0))[0]
  const fDepth = forced >= 0 ? dOf(M[forced].rname) : keyR != null ? dOf(M[keyR].rname) : Math.max(...routeRunners.map(i => dOf(M[i].rname)), 0)
  const dropTo = plan === 'screen' ? -8.6 : plan === 'hail' ? -9 : quickCall || fDepth < 9 ? -6.4 : fDepth >= 15 ? -8.4 : -7.5
  const qbSet = { x: qbm.x, y: fy(dropTo) }
  const setAt = SNAP + 0.22 + Math.abs(dropTo - fwd(qbm)) / 4.2 + (pa ? 0.75 : 0) + 0.15
  const progression = () => {
    let o2 = routeRunners.filter(i => M[i].rname && M[i].job !== 'pp')
    // a bootleg: the corner route on his side, the crosser coming with him, the flat as the outlet
    if (boot) o2 = o2.sort((a, b) => (M[a].rname === 'flat') - (M[b].rname === 'flat') || (Math.sign(M[b].x - ballX) === Math.sign(bootSide)) - (Math.sign(M[a].x - ballX) === Math.sign(bootSide)))
    // a quick call reads short to shorter; anything else high to low, the back last
    else if (quickCall && o2.some(i => M[i].role !== 'rb' && QUICKR.has(M[i].rname))) o2 = o2.sort((a, b) => (M[a].role === 'rb') - (M[b].role === 'rb') || Math.abs(dOf(M[a].rname) - 6) - Math.abs(dOf(M[b].rname) - 6) || (Math.sign(M[b].x - ballX) === (sideOf(C.side) || S)) - (Math.sign(M[a].x - ballX) === (sideOf(C.side) || S)))
    // (anything else: the route the call is built on first, the man at that depth, then the rest by how near they are
    // to it; a clear-out deeper than the call is there if it's wide open, not the read he waits on; the back last)
    // (the drag, the flat and the back underneath are the low read of a high-low: he comes down to them last)
    // (a quick call with no quick route on it, a dagger or a drive concept, is read high to low like any dropback)
    else { const tD = cls === 'deep' ? 24 : cls === 'mid' ? 12 : 9, low = i => (LOWR.has(M[i].rname) ? 7 : 0); o2 = o2.sort((a, b) => (M[a].role === 'rb') - (M[b].role === 'rb') || Math.abs(dOf(M[a].rname) - tD) + low(a) - Math.abs(dOf(M[b].rname) - tD) - low(b) || dOf(M[b].rname) - dOf(M[a].rname)) }
    // (third and long, fourth down: the men who get past the sticks are the reads; the ones short of them are what's
    // left when those aren't there)
    // (a progression is built on levels: the same route run on both sides is one look, the side he's working, and the
    // other one comes after the next level down, not before it)
    if (!boot && !quickCall) { const seen = new Set(), first = [], dup = []; for (const i of o2) { const rn = M[i].rname; if (M[i].role !== 'rb' && seen.has(rn)) dup.push(i); else { seen.add(rn); first.push(i) } } if (dup.length) { const rb = first.filter(i => M[i].role === 'rb'); o2 = [...first.filter(i => M[i].role !== 'rb'), ...dup, ...rb] } }
    if ((o.down ?? 1) >= 3 && ytg >= 3 && ytg < yl && !boot) o2 = o2.map((i, k) => [i, k + (M[i].role === 'rb' ? 50 : 0) + (dOf(M[i].rname) + 1 < ytg ? 8 : 0)]).sort((a, b) => a[1] - b[1]).map(a => a[0])
    // (inside the twelve his eyes go to the end zone first: the man who can score it, then what's underneath)
    if (yl <= 12 && !boot) o2 = o2.map((i, k) => [i, k + (M[i].role === 'rb' ? 50 : 0) + (dOf(M[i].rname) < yl - 0.5 ? ((o.down ?? 1) >= 3 ? 8 : 3) : 0)]).sort((a, b) => a[1] - b[1]).map(a => a[0])
    // (with the clock to stop he still reads the concept the way it's drawn: what the sideline is worth to him is in how
    // he weighs each throw (evOf), not a second reshuffle of the progression that had him staring at a man not yet out of
    // his break while the rush came; TU.woOrder brings the old reshuffle back for comparison)
    if (wantOut && !boot && TU.woOrder) { const sl = i => { const L = M[i].wps?.[M[i].wps.length - 1]; const x = L ? L.x + (M[i].ext?.ux ?? 0) * 4 : M[i].x; return Math.min(x, W - x) < 13 ? 0 : 1 }; o2 = o2.map((i, k) => [i, k + (M[i].role === 'rb' ? 50 : 0) + sl(i) * 1.5]).sort((a, b) => a[1] - b[1]).map(a => a[0]) }
    return o2
  }

  // ── helpers ──
  const tooFar = q.reach ?? 52
  // (a ball driven into the second level comes out at fifty-odd miles an hour and gets there on a line; a deep ball is
  // put up with air under it)
  // (a ball thrown to a man coming back to it or breaking across, the comeback, the out, the dig, is driven on a line
  // however far it goes; only the ball over the top is put up with air under it)
  const LOFT = new Set(['go', 'post', 'corner', 'seam', 'wheel', 'hail'])
  const vBall = (d, rn = null) => (plan === 'hail' ? 15.5 + 2 * Q.arm : (24 + 3.2 * Q.arm) * (d < 14 ? 1 : d < 26 || (rn && !LOFT.has(rn) && !TU.loft) ? 0.99 : 0.86))
  const ballIs = i => ball.st === 'held' && ball.h === i
  const ballMan = () => (kickPlan && carrier < 0 && retI >= 0 ? M[retI] : carrier >= 0 ? M[carrier] : ball.st === 'held' && ball.h >= 0 ? M[ball.h] : ball.st === 'air' && ball.kind === 'toss' ? M[ball.to] : M[carrierPlan >= 0 && isRun ? carrierPlan : passer])
  const free = m => !m.eng && m.dn <= tNow
  // where a route runner will be in tau seconds if he keeps on his route
  const predict = (j, tau) => {
    const m = M[j]
    if (!m.wps || carrier === j || m.job !== 'route' || m.sat) return { x: m.x + m.vx * tau * (m.sat ? 0.5 : 1), y: m.y + m.vy * tau * (m.sat ? 0.5 : 1) }
    // (run it the way he runs it: up to speed, down to what a cut lets him carry through the break, back up out of it)
    if (tNow < m.rel) return { x: m.x, y: m.y }
    // (the same feet he runs it on: his speed into and out of each cut, and a turning circle, so a man coming out of a
    // break at speed drifts on through it the way he really does)
    const vm = m.top * (m.role === 'rb' ? 0.93 : 0.97), wps = m.wps, nW = wps.length
    let vx = m.vx, vy = m.vy, px = m.x, py = m.y, k = m.wp
    const h = 1 / 15
    for (let t = 0; t < tau - 1e-6; t += h) {
      const dt = Math.min(h, tau - t)
      while (k < nW && hyp(wps[k].x - px, wps[k].y - py) < 0.7) k++
      let tx, ty, want
      if (k < nW) {
        const p = wps[k], d = hyp(p.x - px, p.y - py), nx = wps[k + 1] ?? (m.ext ? { x: p.x + m.ext.ux * 5, y: p.y + m.ext.uy * 5 } : null)
        tx = p.x; ty = p.y; want = vm
        if (nx) { const tn = Math.abs(wrapA(Math.atan2(nx.y - p.y, nx.x - p.x) - Math.atan2(p.y - py, p.x - px))); const vc = m.top * cutK(m, tn); want = Math.min(vm, Math.sqrt(vc * vc + 2 * m.brake * 0.8 * d)) }
        else want = Math.min(vm, Math.sqrt(2 * m.brake * 0.75 * d) + 0.4)
      } else if (m.ext) { tx = px + m.ext.ux * 8; ty = py + m.ext.uy * 8; want = vm }
      else { tx = px; ty = py; want = 0 }
      if (m.jam > tNow + t) want = Math.min(want, 2.4)
      const dx = tx - px, dy = ty - py, d = hyp(dx, dy), sp = hyp(vx, vy)
      if (d > 0.05 && sp > 2.4) { const th = Math.abs(wrapA(Math.atan2(dy, dx) - Math.atan2(vy, vx))); if (th > 0.3) want = Math.min(want, Math.max(2.4, Math.sqrt(m.lat * d / (2 * Math.sin(Math.min(th, Math.PI / 2)))))) }
      const wx = d > 1e-6 ? (dx / d) * want : 0, wy = d > 1e-6 ? (dy / d) * want : 0
      let ax = (wx - vx) / dt, ay = (wy - vy) / dt
      if (sp > 0.6) {
        const ux = vx / sp, uy = vy / sp
        const al = clip(ax * ux + ay * uy, -m.brake, m.acc * (1 - 0.72 * Math.min(1, sp / m.top))), lt = clip(-ax * uy + ay * ux, -m.lat, m.lat)
        ax = al * ux - lt * uy; ay = al * uy + lt * ux
      } else { const al = hyp(ax, ay); if (al > m.acc) { ax *= m.acc / al; ay *= m.acc / al } }
      vx += ax * dt; vy += ay * dt
      px = clip(px + vx * dt, 1.2, W - 1.2); py += vy * dt
    }
    return { x: px, y: py }
  }
  // what a zone defender makes of a route: where the man was a beat ago, run on at the speed he had (he's reading the
  // quarterback too, so his picture of the man is late, and a break fools him for that beat)
  const seen = (dm, j, tau) => {
    const lagF = Math.max(1, Math.round((dm.react * 0.9) / DT)), h = HIST[j], hp = h[Math.max(0, h.length - lagF)]
    if (!hp) return predict(j, tau)
    const lg = lagF * DT
    return { x: hp.x + hp.vx * (tau + lg * 0.6), y: hp.y + hp.vy * (tau + lg * 0.6) }
  }
  // the window on a man right now: seconds to spare before the nearest defender can get to the ball (the throwing
  // lane checked for underneath men unless he's blind to it), and where he'd put it
  // (lead: the beat before it's out of his hand; at the release itself there's none)
  const windowOf = (j, blind = false, from = M[passer], lead = 0.16) => {
    let aim = predict(j, 0.8), Tf = 0.8, d = 0
    for (let k = 0; k < 3; k++) { d = hyp(aim.x - from.x, aim.y - from.y); Tf = d / vBall(d, M[j].rname) + lead; aim = predict(j, Tf) }
    aim = { x: clip(aim.x, 0.8, W - 0.8), y: aim.y }
    d = hyp(aim.x - from.x, aim.y - from.y)
    let m = 9, nc = 0, by = -1, byL = 0
    for (const k of DEF) {
      const dm = M[k]
      if (dm.eng || (rush.has(k) && fwd(dm) < 2)) continue
      // (how soon he can be there: his reaction, the ground to cover, and the speed he has to build toward it;
      // a man already running at the spot is there sooner than one flat-footed or going the other way)
      const gx = aim.x - dm.x, gy = aim.y - dm.y, gl = hyp(gx, gy) || 1
      const dd = Math.max(0, gl - 1.1)
      const vp = (dm.vx * gx + dm.vy * gy) / gl
      const tk = dm.react + dd / (dm.top * 0.95) + Math.min(dd / 4, 1) * 0.32 * (dm.top - clip(vp, -2, dm.top)) / dm.acc + (dm.stun > tNow ? dm.stun - tNow : 0) + (dm.mode !== 'run' ? 0.1 : 0)
      if (tk - Tf < m) { m = tk - Tf; by = k; byL = 0 }
      if (tk - Tf < 0.3) nc++
      if (!blind && fwd(dm) > 0.5) {
        const ux = aim.x - from.x, uy = aim.y - from.y, L2 = ux * ux + uy * uy || 1
        const s = clip(((dm.x - from.x) * ux + (dm.y - from.y) * uy) / L2, 0.05, 0.92)
        const px = from.x + ux * s, py = from.y + uy * s
        const tS = Tf * s, z = 2 + (1.5 - 2) * s + (G / 2) * tS * (Tf - tS)
        // (a man in the lane has to get his hands to it as it goes by: from his feet, with the burst he has, not at
        // top speed from a standing start; a ball with air under it at his spot goes over him)
        if (z < 2.75) { const ld = Math.max(0, hyp(dm.x - px, dm.y - py) - 0.7), lm = dm.react * 0.7 + (ld < 3 ? Math.sqrt(2 * ld / dm.acc) : Math.sqrt(6 / dm.acc) + (ld - 3) / dm.top) + (z > 2.4 ? 0.12 : 0) - tS + 0.12; if (lm < m) { m = lm; by = k; byL = 1 } }
      }
    }
    if (d > tooFar) m = -9
    return { m, aim, Tf, d, nc, by, byL }
  }
  const nearest = (p, pool, exclude = -1) => { let b = -1, bd = Infinity; for (const k of pool) { if (k === exclude) continue; const m = M[k]; if (!free(m)) continue; const d = hyp(m.x - p.x, m.y - p.y); if (d < bd) { bd = d; b = k } } return { i: b, d: bd } }
  const ready = j => M[j].ran >= (M[j].rdy ?? rdyOf(M[j].rname)) + 0.2
  const blowDead = (why, t = tNow) => { if (whistle < 0) { whistle = t; outcome = why } }

  // the throw: release, the spot it comes down (ahead of the man, plus his error), the arc
  const throwBall = (j, kind = 'pass') => {
    const p = M[passer]
    const w = windowOf(j, true, p, 0)
    const moving = hyp(p.vx, p.vy) > 2.4
    const pressure = pressT < 0.6
    // (how much the rush gets to the throw: a man still a few steps off he steps up and throws past; one arriving as
    // he lets it go takes his feet and his follow-through away)
    const hurry = clip((0.8 - pressT) / 0.6, 0, 1)
    const acc = passer === QB ? Q.acc : -0.5
    let sig = (0.335 + 0.036 * w.d) * (1 - 0.3 * acc) * (1 + 1.1 * hurry * (1 - 0.15 * (passer === QB ? Q.pp : 0)) + (moving ? 0.3 : 0)) * (kind === 'duck' ? 2.4 : 1)
    if (plan === 'hail') sig = 2.2
    // a covered deep ball goes away from the man on him (the back shoulder, the sideline)
    // (into the end zone it has to come down in it: inside the end line, where he can get his feet down)
    let ax = w.aim.x, ay = (w.aim.y - goalY) * dir > 8 ? goalY + dir * 8 : w.aim.y
    // (he puts a sideline throw where his man can catch it with his feet in, a yard and a half inside the line)
    if (forced < 0) ax = clip(ax, 1.5, W - 1.5)
    const cv = nearest(w.aim, DEF)
    if (cv.i >= 0 && cv.d < 3.2 && w.d > 15) { const dm = M[cv.i]; ax += ((ax - dm.x) / (cv.d || 1)) * 0.8; ay += ((ay - dm.y) / (cv.d || 1)) * 0.4 }
    const ux = (ax - p.x) / (w.d || 1), uy = (ay - p.y) / (w.d || 1)
    // (by how far down the field it's going, not how far it travels: a hitch is a rhythm throw he makes in his sleep,
    // a ball into the second level has to fit over the backers and under the safety)
    const airD = fwd({ y: ay })
    const ea = gs() * sig * clip(0.8 + 0.08 * (airD - 6), 0.8, 1.9), ec = gs() * sig * clip(0.6 + 0.045 * (airD - 6), 0.6, 1.0)
    let lx = ax + ux * ea - uy * ec, ly = ay + uy * ea + ux * ec
    // (the ball that gets away from him from a clean pocket: even an open man gets one high, behind him or in the dirt
    // every so often, more of them into the second level, fewer from an accurate passer; what the rush and his feet do
    // to a throw is already in the spread above. The player's own throws are his meter's, not this)
    let bad = null
    if (forced < 0 && kind !== 'duck' && plan !== 'hail' && !TU.nopb) {
      const scr = plan === 'screen' || (M[j].role === 'rb' && fwd(M[j]) < 1.5)
      const pb = (scr ? (TU.pbs ?? 0.085) : ((TU.pb0 ?? 0.04) + (TU.pb1 ?? 0.005) * clip(airD, 0, 15)) * (airD > 18 ? 0.5 : 1)) * (1 - 0.35 * acc)
      if (r() < pb) {
        const u2 = r()
        bad = scr ? (u2 < 0.5 ? 'low' : 'high') : u2 < 0.4 ? 'high' : u2 < 0.75 ? 'behind' : 'low'
        if (bad === 'behind') { const vm = hyp(M[j].vx, M[j].vy) || 1; lx -= (M[j].vx / vm) * (0.9 + r() * 0.6); ly -= (M[j].vy / vm) * (0.9 + r() * 0.6) }
        else if (bad === 'low') { lx -= ux * (0.6 + r() * 0.5); ly -= uy * (0.6 + r() * 0.5) }
        else { lx += ux * (0.4 + r() * 0.5); ly += uy * (0.4 + r() * 0.5) }
      }
    }
    const dd = hyp(lx - p.x, ly - p.y)
    if (dd > tooFar) { lx = p.x + (lx - p.x) * tooFar / dd; ly = p.y + (ly - p.y) * tooFar / dd }
    const D = hyp(lx - p.x, ly - p.y)
    const Tf = Math.max(0.18, D / vBall(D, M[j].rname))
    Object.assign(ball, { st: 'air', kind: 'pass', x0: p.x + ux * 0.5, y0: p.y + uy * 0.5, z0: 2.1, x1: lx, y1: ly, z1: bad === 'high' ? 2.75 : bad === 'low' ? 0.15 : 1.4, t0: tNow, t1: tNow + Tf, tgt: j, tried: new Set(), arc: 1, x: p.x + ux * 0.5, y: p.y + uy * 0.5, z: 2.1, bad })
    if (bad) res.bad = bad
    res.csl = +Math.min(lx, W - lx).toFixed(1)
    thrownAt = tNow; throwPress = pressure; if (pressure) res.tp = true; res.rk = readOrder.indexOf(j) < 0 ? 9 : readK >= readOrder.length ? 8 : readOrder.indexOf(j)
    catchSpot = { x: lx, y: ly }
    qbState = 'thrown'; p.pose = 2; p.poseT = tNow + 0.4
    res.sep = +(cv.d === Infinity ? 9 : cv.d).toFixed(1)
    if (globalThis.__WIN) { res.__aim = { x: ax, y: ay }; res.lae = +hyp(lx - ax, ly - ay).toFixed(2); res.pt = +pressT.toFixed(2); res.tgt = j; res.kd = kind; res.mv = moving ? 1 : 0; res.sig = +sig.toFixed(2) }
    if (globalThis.__PRED) { res.__pred = [0.2, 0.4, 0.6, 0.8, 1.0].map(tau => { const q2 = predict(j, tau); return { t: tNow + tau, x: q2.x, y: q2.y, j } }); res.__pv = { x: M[j].x, y: M[j].y, v: hyp(M[j].vx, M[j].vy), wp: M[j].wp, n: M[j].wps?.length, sat: M[j].sat } }
    if (globalThis.__WIN) { const w2 = windowOf(j, false, p); res.wm = +w2.m.toFixed(2); res.wd = +fwd(w2.aim).toFixed(1); res.tf = +Tf.toFixed(2); res.brk = M[j].broke ? +(tNow - M[j].brokeT).toFixed(2) : -1; res.wby = w2.by >= 0 ? M[w2.by].role + (zone.get(w2.by)?.deep ? 'D' : zone.has(w2.by) ? 'Z' : 'M') + (w2.byL ? 'L' : '') : '-' }
    if (globalThis.__LVDBG) console.log('throw', tNow.toFixed(2), 'to', j, M[j].rname, 'win', w.m.toFixed(2), 'Tf', Tf.toFixed(2), 'sig', sig.toFixed(2))
  }
  // the ball thrown away: out of the tackle box it goes out of bounds past the line; in the pocket it has to land near
  // somebody, so it goes at the feet of the nearest man in front of him (the back, a tight end, a receiver sitting
  // down), or over the head of a man working the sideline
  const throwAway = (why = '?') => {
    const p = M[passer]
    const inBox = Math.abs(p.x - ballX) < 4 && fwd(p) < 0.5
    let fj = -1
    if (inBox) { let bd = 14; for (const k of ELIG) { const e = M[k]; if (k === passer || e.dn > tNow || e.job === 'carry') continue; const d = hyp(e.x - p.x, e.y - p.y); if (d < bd && fwd(e) > fwd(p) + 1 && Math.min(e.x, W - e.x) > 4) { bd = d; fj = k } } }
    let lx, ly, z1 = 0.8, Tf
    if (fj >= 0) {
      const e = M[fj], d = hyp(e.x - p.x, e.y - p.y), ux = (e.x - p.x) / d, uy = (e.y - p.y) / d, sh = 1.4 + r() * 0.8
      lx = e.x - ux * sh; ly = e.y - uy * sh; z1 = 0; Tf = Math.max(0.28, hyp(lx - p.x, ly - p.y) / 17)
    } else {
      const side = p.x < MID ? -1 : 1
      lx = side < 0 ? -3 : W + 3; ly = p.y + dir * Math.max(7 + r() * 8, -fwd(p) + 3 + r() * 5)      // (past the line: it has to get back to it)
      Tf = hyp(lx - p.x, ly - p.y) / 19
    }
    Object.assign(ball, { st: 'air', kind: 'away', x0: p.x, y0: p.y, z0: 2.1, x1: lx, y1: ly, z1, t0: tNow, t1: tNow + Tf, tgt: -1, tried: new Set(), arc: fj >= 0 ? 0.4 : 1, x: p.x, y: p.y, z: 2.1 })
    thrownAt = tNow; qbState = 'thrown'; p.pose = 2; p.poseT = tNow + 0.4
    res.away = true; res.awayK = why + (fj >= 0 ? '-feet' : inBox ? '-box' : '-out')
  }

  // ── blocks: each one a fight between two men that goes on until one of them wins it ──
  const eng = []
  const blockOf = new Map()
  const engage = (oi, di, kind, bonus = 0, drv = null) => {
    const o2 = M[oi], d = M[di]
    if (o2.eng || d.eng || o2.dn > tNow || d.dn > tNow) return null
    const nx0 = d.x - o2.x, ny0 = d.y - o2.y, L = hyp(nx0, ny0) || 1
    const e = { o: oi, d: di, kind, t0: tNow, bonus, n: gs() * 0.4, clock: -Math.log(1 - r() * 0.999), mv: kind === 'pass' ? tNow + 0.3 + r() * 0.25 : 0, bull: -1, beat: null, nx: nx0 / L, ny: ny0 / L, cx: (o2.x + d.x) / 2, cy: (o2.y + d.y) / 2, vx: (o2.vx + d.vx) / 2, vy: (o2.vy + d.vy) / 2, drv, dbl: -1 }
    o2.eng = e; d.eng = e; eng.push(e)
    // (a run block lost on the first step: the man across from him shoots the gap or knifes inside him and is in the
    // backfield as the ball gets there; the better his get-off and hands against the blocker's, the more often)
    if (kind === 'run' && d.role === 'dl' && tNow - SNAP < 0.7 && designedRun()) {
      const pen = clip(0.07 + 0.06 * (d.R.shed + d.R.rush) / 2 - 0.06 * (o2.R.runBlock ?? o2.R.block) + (def === 'load' ? 0.03 : def === 'blitz' ? 0.045 : 0) + (o2.role !== 'ol' ? 0.05 : 0), 0.03, 0.22)
      if (r() < pen * 1.5) { e.pen = true; e.clock = 0.14 + r() * 0.16 }
    }
    return e
  }
  const release = (e, beat = 0) => { if (globalThis.__LVDBG) console.log("release", tNow.toFixed(2), e.o, e.d, e.kind, beat, e.clock.toFixed(3), new Error().stack.split("\n")[2].trim().slice(0, 60))
    const o2 = M[e.o], d = M[e.d]
    o2.eng = null; d.eng = null
    o2.lastShed = d.lastShed = tNow
    if (beat) {
      // the rusher's move wins: he's by a shoulder, the blocker a step behind him
      o2.stun = tNow + beat
      d.won = tNow
      // (a pass rusher who wins is by the blocker's shoulder already moving: he comes out of the move at speed, and
      // the man he beat is turned and chasing, not squared up to take him on again)
      if (e.kind === 'pass') { d.burst = tNow + 0.5; o2.beatBy = d.i; o2.beatT = tNow }
    }
    const k = eng.indexOf(e); if (k >= 0) eng.splice(k, 1)
  }
  const canEngage = (b, d) => !kicked && !(drag && (drag.k === d.i || drag.c === d.i || drag.k === b.i || drag.c === b.i)) && !b.eng && !d.eng && free(b) && free(d) && !(d.lastShed > tNow - 0.9) && !(b.beatBy === d.i && tNow - b.beatT < 1.4) && bodyD(d.x - b.x, d.y - b.y) < BODY * 1.32
  // pass protection: every lineman the rusher across from him, the spare man the next threat or a double team, the back the free blitzer
  const passPro = () => {
    // (the pickup that's missed: a blitz is built to put one more man on the quarterback than the protection can see, and
    // now and then the slide goes the wrong way or the back reads the wrong backer; a fire zone, a man from the slot or a
    // zero pressure does it more often, a line that picks up blitzes well less. Somebody sees him late, a step too late
    // to square him up: he's in the quarterback's face a beat sooner than the rush in front of him)
    if (TU.miss !== 0 && (def === 'blitz' || cov === 'fz' || cov === 'c0') && (plan === 'pass' || plan === 'flea')) {
      // (a man who starts on top of the line is in the quarterback's lap before anyone could know: the one missed is the
      // disguised one, from depth or the slot, who gets there as the drop finishes)
      const r2 = rngOf(((o.seed >>> 0) ^ 0x5bd1e995) >>> 0 || 7)
      const extra = [...rush].filter(d => M[d].role !== 'dl' && hyp(M[d].x - qbm.x, M[d].y - fy(-7)) > 12)
      const pk = OL.reduce((a, b) => a + (M[b].R.pickup ?? 0), 0) / Math.max(1, OL.length)
      const pm = (TU.miss ?? 0.2) * (cov === 'c0' ? 1.3 : cov === 'fz' ? 1.2 : 1) * clip(1 - 0.5 * pk, 0.5, 1.5)
      if (extra.length && r2() < pm) { const d = extra[Math.floor(r2() * extra.length)]; M[d].unblk = true; res.miss = M[d].role }
    }
    const rushers = [...rush].filter(d => !M[d].unblk).sort((a, b) => M[a].x - M[b].x)
    const ol = OL.slice().sort((a, b) => M[a].x - M[b].x)
    const taken = new Set()
    // (man protection across the front: every down lineman to the blocker across from him, the five matched so no
    // two take the same man and nobody reaches past the man next to him; the one left over is the spare)
    { const dls = rushers.filter(d => M[d].role === 'dl'), cost = (b, d) => Math.abs(M[d].x - M[b].x)
      let bestC = Infinity, bestA = null
      const dfs = (k, used, acc, A) => {
        if (acc >= bestC) return
        if (k === dls.length) { bestC = acc; bestA = A.slice(); return }
        for (const b of ol) { if (used.has(b)) continue; const c = cost(b, dls[k]); if (c > 3.6) continue; used.add(b); A.push([b, dls[k]]); dfs(k + 1, used, acc + c, A); A.pop(); used.delete(b) }
        A.push(null); dfs(k + 1, used, acc + 4, A); A.pop()
      }
      if (dls.length <= 6) dfs(0, new Set(), 0, [])
      if (bestA) for (const a of bestA) if (a) { blockOf.set(a[0], a[1]); taken.add(a[1]) }
    }
    for (const pass of [0, 1]) for (const b of ol) {
      if (blockOf.has(b)) continue
      let best = -1, bd = pass ? 9 : 3.6
      for (const d of rushers) { if (taken.has(d) || (!pass && M[d].role !== 'dl')) continue; const dd = pass ? hyp(M[d].x - M[b].x, M[d].y - M[b].y) : Math.abs(M[d].x - M[b].x); if (dd < bd) { bd = dd; best = d } }
      if (best >= 0) { blockOf.set(b, best); taken.add(best) }
    }
    for (const b of ol) {
      if (blockOf.has(b)) continue
      let h = -1, hd = 6; for (const d of rushers) { const dd = Math.abs(M[d].x - M[b].x); if (dd < hd) { hd = dd; h = d } }
      if (h >= 0) blockOf.set(b, { help: h })
    }
    const loose = rushers.filter(d => !taken.has(d))
    if (RB >= 0 && plan !== 'screen' && forced !== RB) {
      if (loose.length) { const d = loose.sort((a, b) => hyp(M[a].x - qbm.x, M[a].y - qbm.y) - hyp(M[b].x - qbm.x, M[b].y - qbm.y))[0]; blockOf.set(RB, d); taken.add(d); M[RB].job = 'pp'; M[RB].keep = true }
      else if (def === 'blitz' || r() < 0.2) { M[RB].job = 'pp'; M[RB].scanUntil = SNAP + 0.75 }      // (the check before he releases)
    }
    res.free = rushers.filter(d => !taken.has(d)).length
    // the twist: two men next to each other up front trade gaps; one crashes into the gap beside him, the other
    // waits a beat and loops around behind him. The two blockers pass them off (the man in front of the crasher lets
    // him go to his neighbour and takes the looper coming around); a line that sees it late follows the crasher with
    // both and the looper comes clean until somebody finds him
    if ((plan === 'pass' || plan === 'flea') && !pa && !boot) {
      const dl = rushers.filter(d => M[d].role === 'dl' && !M[d].unblk).sort((a, b) => M[a].x - M[b].x)
      const pS = (TU.st ?? 1) * (def === 'soft' ? (TU.ssoft ?? 0.17) : def === 'load' ? 0.12 : 0.07)
      if (dl.length >= 4 && r() < pS) {
        const bOf = d => [...blockOf.entries()].find(([, v]) => v === d)?.[0]
        const pairs = []
        // (two men side by side, over two blockers side by side)
        for (let k = 0; k + 1 < dl.length; k++) { const a = dl[k], b = dl[k + 1], ba = bOf(a), bb = bOf(b); if (ba != null && bb != null && M[ba].role === 'ol' && M[bb].role === 'ol' && Math.abs(M[ba].x - M[bb].x) < 6.0 && Math.abs(M[a].x - M[b].x) < 5.2) pairs.push([a, b]) }
        if (pairs.length) {
          const ends = pairs.filter(([a, b]) => M[a].edge || M[b].edge)
          const [a, b] = ends.length && r() < 0.6 ? ends[Math.floor(r() * ends.length)] : pairs[Math.floor(r() * pairs.length)]
          // (with an end in it the end crashes inside and the tackle loops out to the edge; two tackles, either way)
          const C = M[a].edge ? a : M[b].edge ? b : r() < 0.5 ? a : b, Lp = C === a ? b : a
          const oC = bOf(C), oL = bOf(Lp), mc = M[C], ml = M[Lp]
          const lane0 = mc.laneX, edge0 = mc.edge
          mc.edge = 0; mc.laneX = ml.laneX; mc.crash = oL
          ml.loop = { t: SNAP + 0.5 + r() * 0.15, laneX: lane0, edge: edge0, x: mc.x }
          const pk = ((M[oC].R.pickup ?? 0) + (M[oL].R.pickup ?? 0)) / 2
          const ok = r() < clip((TU.sok ?? 0.68) + 0.22 * pk, 0.4, 0.92)
          if (ok) { blockOf.set(oC, Lp); blockOf.set(oL, C); M[Lp].blk = oC; M[C].blk = oL }
          else { blockOf.set(oL, { help: C }); ml.unblk = true; ml.unblkT = SNAP + 1.6 + r() * 0.4; ml.blk = null }
          res.stunt = ok ? 'picked' : 'beat'
          if (globalThis.__PROT) res.__st = { C, L: Lp, oC, oL, Q: passer }
        }
      }
    }
    for (const [b, d] of blockOf) if (typeof d === 'number') M[d].blk = b
  }
  const runBlock = () => {
    const ol = OL.slice().sort((a, b) => (M[b].x - M[a].x) * S)      // play side first
    const box = [...DL, ...LB, ...NB, ...SS.filter(i => fwd(M[i]) < 8)]
    const taken = new Set()
    const pullG = runCls === 'tackle' || runCls === 'outside' ? ol[3] : -1      // power and the toss: the backside guard pulls
    for (const b of ol) {
      if (b === pullG) continue
      let best = -1, bc = Infinity
      for (const d of DL) {
        if (taken.has(d)) continue
        const off = (M[d].x - M[b].x) * S
        const ok = runCls === 'tackle' ? off > -3.8 && off < 1.6 : runCls === 'middle' ? Math.abs(off) < 2.6 : off > -2.3 && off < 3.8
        if (!ok) continue
        const c = Math.abs(off - (runCls === 'tackle' ? -1 : 0.8))
        if (c < bc) { bc = c; best = d }
      }
      if (best >= 0) { blockOf.set(b, best); taken.add(best); continue }
      // uncovered: help the man next to him a beat, then climb to the second level
      let lb = -1, ld = 10
      for (const d of box) { if (taken.has(d) || M[d].role === 'dl') continue; const dd = Math.abs(M[d].x - (M[b].x + S * 1.5)); if (dd < ld) { ld = dd; lb = d } }
      if (lb >= 0) { blockOf.set(b, { climb: lb, at: SNAP + 0.45 }); taken.add(lb) }
    }
    if (pullG >= 0) {
      const edge = DL.filter(d => !taken.has(d)).sort((a, b) => (M[b].x - M[a].x) * S)[0] ?? box.filter(d => !taken.has(d)).sort((a, b) => Math.abs(M[a].x - laneX) - Math.abs(M[b].x - laneX))[0]
      if (edge != null) { blockOf.set(pullG, { pull: edge }); taken.add(edge) }
    }
    // tight ends and receivers: the edge and the men over them (stalk blocks)
    for (const i of ELIG) {
      const m = M[i]
      if (i === RB || i === carrierPlan) continue
      let best = -1, bd = 13
      for (const d of DEF) { if (taken.has(d) || (M[d].role === 'dl' && m.role !== 'te')) continue; const dd = hyp(M[d].x - m.x, M[d].y - m.y); if (dd < bd) { bd = dd; best = d } }
      if (best >= 0) { blockOf.set(i, { stalk: best }); taken.add(best) }
      m.job = 'stalk'
    }
  }
  // the way a run block drives its man: away from the hole, and off the ball
  const drvOf = (d, b) => { const sx = d.x >= laneX ? 1 : -1, gy = b && b.side === 'd' ? -dir : dir; const L = hyp(sx * 0.85, 0.5); return { x: (sx * 0.85) / L, y: (gy * 0.5) / L } }
  const blocks = () => {
    const t = tNow
    for (const e of eng.slice()) {
      const o2 = M[e.o], d = M[e.d]
      if (o2.dn > t || d.dn > t) { release(e); continue }
      let ax, ay, v, lam, wantNx, wantNy
      e.n += (-e.n * 1.4 + gs() * 1.5) * DT
      if (e.kind === 'pass') {
        const tg = M[passer]
        // the lane: an end bends the corner at the quarterback's depth, a tackle pushes the pocket straight back
        let gx = tg.x, gy = tg.y
        if (d.edge && (fwd(d) - fwd(tg)) > 1.4 && qbState !== 'scramble') { gx = tg.x + d.edge * 3.4; gy = tg.y + dir * 0.6 }
        const L = hyp(gx - d.x, gy - d.y) || 1; ax = (gx - d.x) / L; ay = (gy - d.y) / L
        const dbl = e.dbl > t
        const diff = d.R.rush - o2.R.block + (o2.role === 'rb' ? 0.8 : o2.role === 'te' ? 0.45 : o2.role === 'wr' ? 1.2 : 0) + (d.role === 'dl' ? 0 : -0.2) + e.bonus
        const held = Math.max(0, t - SNAP - 2.1), tp = t - SNAP
        // (the pocket's shape: the blocker gives ground to his set point and then anchors; the push that's left is the
        // rusher's power against his anchor, a bull rush when he's chosen one, and the pocket shrinking as the down goes)
        const anc = o2.role === 'ol' ? (o2.R.anchor ?? o2.R.str ?? 0) : o2.role === 'te' ? (o2.R.str ?? 0) - 0.3 : (o2.R.str ?? 0) - 0.6
        const bull = e.bull > t ? clip(0.9 + 0.6 * ((d.R.str ?? 0) - anc), 0.2, 1.8) : 0
        const setOK = o2.role === 'ol' && fwd(o2) <= -1.5
        v = clip((d.edge ? 1.7 : setOK ? 0.25 : 1.0) + 1.3 * Math.max(0, 1 - (t - e.t0) / 0.9) + (setOK && !d.edge ? 0.3 : 0.55) * diff + e.n * 0.55 + 0.3 * held + bull - (setOK ? 0.35 * anc : 0), -0.3, 2.8) * (dbl ? 0.4 : 1)
        // (a lineman sets: off the ball and back to his depth in the first second whoever is winning, so there's a pocket)
        if (o2.role === 'ol' && t - SNAP < 1.6 && fwd(o2) > -1.3 && !(pa && t < SNAP + 0.45)) v = Math.max(v, 1.1)
        // the forced ends of a block (the screen lets them go, the kick is up, the ball is out or the man is past the line)
        lam = 0
        if (plan === 'screen' && t > SNAP + 1.2 - 0.05) lam = 6
        if (plan === 'fg') v *= 0.4      // (a field-goal line is shoulder to shoulder and gives a yard, not a pocket)
        if (kicked || booted) { lam = 8; v = 0 }
        if (ball.st === 'air' && ball.kind !== 'toss' || (carrier >= 0 && (carrier !== passer || fwd(M[carrier]) > 0))) lam = Math.max(lam, 1.6)
        // the rush itself: a move every half second or so, after the first punch and hand fight. Each one is his card
        // (pass rush, the bend for a speed rush, the strength for power) against the blocker's set; early in the down a
        // set blocker wins nearly all of them, and the longer it goes the more a move gets home (the counter off the
        // first move, the blocker's feet going dead, the quarterback's depth), so most pressure comes at and after the
        // two and a half seconds a drop is timed for. A bull rush doesn't beat the man: it walks him back into the pocket.
        if (!lam && plan !== 'fg' && t >= e.mv) {
          const gap = 0.42 + r() * 0.36
          const mvK = d.edge ? (d.R.bend ?? d.R.agi ?? 0) * 0.25 : 0
          const k = Math.exp((TU.pk ?? 1.15) * diff + mvK) * (dbl ? 0.2 : 1) * (d.edge ? (TU.pe ?? 1.25) : (TU.pi ?? 0.8)) * (def === 'blitz' ? 1.1 : def === 'soft' ? (TU.psoft ?? 0.92) : 1) * (pa || plan === 'flea' ? 1.12 : 1)
            * (o2.role === 'ol' && !setOK && tp > 0.9 ? 1.4 : 1)
          let h = rushH(tp) * k * (TU.ph ?? 1.85)
          // (the scramble drill: the quarterback has left the spot the rusher was working to, and the blocker stays on him,
          // between him and where the quarterback has gone)
          if (qbState === 'scramble' && whistle < 0 && fwd(tg) <= 0) h *= 0.55 / (1 + 1.1 * held)
          const pw = 1 - Math.exp(-h * gap)
          // (a power rusher, or an interior man who has been stoned, goes to the bull rush now and then)
          const pBull = d.edge ? 0.12 + 0.1 * clip((d.R.str ?? 0) - (d.R.bend ?? 0), -1, 1) : 0.3 + 0.12 * clip(d.R.str ?? 0, -1, 1)
          if (tp > 0.7 && r() < pBull) { e.bull = t + 0.55; if (r() < pw * 0.45) e.beat = 'bull' }
          else if (r() < pw) e.beat = d.edge ? (r() < 0.55 ? 'speed' : r() < 0.6 ? 'rip' : 'spin') : (r() < 0.5 ? 'swim' : r() < 0.6 ? 'rip' : 'spin')
          e.mv = t + gap
        }
        wantNx = -ax; wantNy = -ay
      } else {
        const c = ballMan()
        if (!e.drv) e.drv = drvOf(d, o2)
        ax = e.drv.x; ay = e.drv.y
        const diff = (o2.R.runBlock ?? o2.R.block) - 0.5 * (d.R.shed + d.R.str) + e.bonus + (o2.role === 'wr' ? -0.5 : o2.role === 'ol' ? 0.15 : 0) + (def === 'load' ? -0.18 : def === 'soft' ? 0.02 : 0)
        v = clip(0.35 + (Math.abs(d.x - laneX) < 5 && designedRun() ? 0.55 : 0) + 0.75 * diff + e.n * 1.45, -1.7, 2.5)
        const near = hyp(c.x - d.x, c.y - d.y)
        lam = (e.kind === 'open' ? 1.1 : d.role === 'dl' ? 0.6 : 0.3 * (o2.role === 'ol' ? 0.7 : 1)) * Math.exp(-0.9 * diff) * (near < 3.2 ? (d.role === 'dl' ? 1.5 : 1.3) : 1)
        if (t - e.t0 > 3.8) lam = 5
        // (a block is won in the first couple of steps; nobody is driven ten yards, and once the ball is by them it's over)
        v *= clip(1.35 - (t - e.t0) / 1.8, 0.12, 1)
        if (carrier >= 0 && (c.y - d.y) * (c.side === 'o' ? dir : -dir) > 2.5) { lam = 5; v = 0 }
        // (a kick return's wall: the blocks in front of him hold while he's getting to them, and give way as he gets
        // to where he goes down)
        else if (kickPlan && KP.stop != null && !KP.probe) { const rem = carrier === retI ? (c.y - KP.stop) * dir : 99; lam *= rem > 7 ? 0.3 : rem > 3.5 ? 0.7 : 1.6 }
        wantNx = ax; wantNy = ay
      }
      // (nobody is beaten on the first step: the fight has to be had first)
      if (e.pen) { lam = Math.max(lam, 1); v = -3.4 }
      if (t - e.t0 > (e.kind === 'pass' ? 0.6 : e.kind === 'open' ? 0.22 : e.pen ? 0.14 : 0.55) || lam > 1.5) e.clock -= lam * DT
      if (e.beat) { e.clock = 0; if (globalThis.__MOVES) globalThis.__MOVES.push([+(t - SNAP).toFixed(2), e.beat, d.role + (d.edge ? 'E' : ''), e.d, e.o, passer]) }
      if (e.clock <= 0) { if (globalThis.__BEAT && e.kind === 'pass' && plan === 'pass' && !(ball.st === 'air' || carrier >= 0)) globalThis.__BEAT.push([+(t - SNAP).toFixed(2), +(t - e.t0).toFixed(2), d.role + (d.edge ? 'E' : ''), o2.role, +(d.R.rush - o2.R.block).toFixed(2)]); release(e, e.kind === 'pass' ? 0.55 : e.pen ? 0.5 : 0.3); continue }
      // the pair moves as one, a man's push at a time
      const dvx = ax * v - e.vx, dvy = ay * v - e.vy, dl = hyp(dvx, dvy), cap = 5 * DT
      e.vx += dl > cap ? dvx * cap / dl : dvx; e.vy += dl > cap ? dvy * cap / dl : dvy
      e.cx += e.vx * DT; e.cy += e.vy * DT
      const an = Math.atan2(e.ny, e.nx), da = clip(wrapA(Math.atan2(wantNy, wantNx) - an), -1.4 * DT, 1.4 * DT)
      e.nx = Math.cos(an + da); e.ny = Math.sin(an + da)
      const half = (BODY * 1.04) / hyp(e.nx * EX, e.ny) / 2
      const step = (m, x, y, a) => { let wx = (x - m.x) / 0.14, wy = (y - m.y) / 0.14; const wl = hyp(wx, wy); if (wl > 4.6) { wx *= 4.6 / wl; wy *= 4.6 / wl } const ex = wx - m.vx, ey = wy - m.vy, el = hyp(ex, ey), c2 = 13 * DT, k = el > c2 ? c2 / el : 1; m.vx += ex * k; m.vy += ey * k; m.x += m.vx * DT; m.y += m.vy * DT; m.a = wrapA(m.a + clip(wrapA(a - m.a), -8 * DT, 8 * DT)); m.pose = 1 }
      step(o2, e.cx - e.nx * half, e.cy - e.ny * half, Math.atan2(e.ny, e.nx)); step(d, e.cx + e.nx * half, e.cy + e.ny * half, Math.atan2(-e.ny, -e.nx))
      // (two men locked up are chest to chest, not inside each other)
      { const sx = d.x - o2.x, sy = d.y - o2.y, sl = hyp(sx, sy), mn = 1.1; if (sl < mn) { const ux = sl > 1e-6 ? sx / sl : e.nx, uy = sl > 1e-6 ? sy / sl : e.ny, pu = (mn - sl) / 2; o2.x -= ux * pu; o2.y -= uy * pu; d.x += ux * pu; d.y += uy * pu } }
      // (the fight is where the two men are: it can't run ahead of them)
      { const mx = (o2.x + d.x) / 2 - e.cx, my = (o2.y + d.y) / 2 - e.cy, ml = hyp(mx, my); if (ml > 0.45) { e.cx += mx * (1 - 0.45 / ml); e.cy += my * (1 - 0.45 / ml) } }
    }
    // (two fights side by side are shoulder to shoulder, not inside each other: the pocket squeezes, it doesn't stack)
    for (let a = 0; a < eng.length; a++) for (let b = a + 1; b < eng.length; b++) {
      const A = eng[a], B = eng[b]
      if (A.kind !== 'pass' || B.kind !== 'pass') continue
      for (const i of [A.o, A.d]) for (const k of [B.o, B.d]) {
        const p = M[i], q = M[k], dx = q.x - p.x, dy = q.y - p.y, dl = hyp(dx, dy)
        if (dl < 1.05) { const ux = dl > 1e-6 ? dx / dl : 1, uy = dl > 1e-6 ? dy / dl : 0, pu = (1.05 - dl) / 2; p.x -= ux * pu; p.y -= uy * pu; q.x += ux * pu; q.y += uy * pu; A.cx -= ux * pu * 0.5; A.cy -= uy * pu * 0.5; B.cx += ux * pu * 0.5; B.cy += uy * pu * 0.5 }
      }
    }
  }

  // the pile on a sneak: how far the push goes, from the fronts' fight and his size
  let pile = null, pileFront = 0
  if (plan === 'sneak') {
    const inside = OL.slice().sort((a, b) => Math.abs(M[a].x - ballX) - Math.abs(M[b].x - ballX)).slice(0, 3)
    let lev = 0
    for (const b of inside) { const d = nearest(M[b], DL).i; lev += 0.3 * ((M[b].R.runBlock ?? 0) - (d >= 0 ? M[d].R.str : 0)) + gs() * 0.45 }
    const surge = lev / 3 + 0.3 * Q.sz + 0.08 * Q.legs + (def === 'load' ? -0.18 : def === 'soft' ? 0.1 : 0) + 0.42 - 0.22 * Math.max(0, ytg - 1)
    pile = { gain: clip(0.6 + 1.5 * surge + gs() * 0.35, -1.2, 4.2) }
    if (r() < 0.04) pile.gain += 3 + r() * 6
  }

  // ── a man's move: toward where he wants to be, with a man's burst, brake and turning circle ──
  const go = (m, x, y, spd = m.top, arrive = true, mode = 'run') => { m.tx = x; m.ty = y; m.spd = spd; m.arrive = arrive; m.mode = mode }
  const move = m => {
    const t = tNow
    if (m.dn > t) { m.vx *= 0.82; m.vy *= 0.82; m.x += m.vx * DT; m.y += m.vy * DT; return }
    const dx = m.tx - m.x, dy = m.ty - m.y, d = hyp(dx, dy)
    const sp = hyp(m.vx, m.vy)
    let cap = m.top
    if (m.mode !== 'run') cap = m.mode === 'bp' ? Math.min(m.top * 0.55, 5) : m.top * 0.5      // (nobody backpedals faster than about five yards a second)
    else if (sp > 2.5 && Math.abs(wrapA(Math.atan2(m.vy, m.vx) - m.a)) > 1.25) cap = m.top * 0.58      // (still opening his hips)
    if (m.stun > t) cap = Math.min(cap, m.top * 0.45)
    if (m.slow > t) cap = Math.min(cap, m.top * 0.72)      // (a tackle broken: his stride is gone for a step, not his legs)
    let want = Math.min(m.spd, cap)
    if (m.arrive) want = Math.min(want, Math.sqrt(2 * m.brake * 0.6 * Math.max(0, d - 0.05)))
    if (d < 0.05) want = 0
    // the turning circle: a man at speed can't turn on a spot, so he gathers himself for a sharp one
    if (d > 0.05 && sp > 2.4) { const th = Math.abs(wrapA(Math.atan2(dy, dx) - Math.atan2(m.vy, m.vx))); if (th > 0.3) want = Math.min(want, Math.max(2.4, Math.sqrt(m.lat * d / (2 * Math.sin(Math.min(th, Math.PI / 2)))))) }
    const wx = d ? (dx / d) * want : 0, wy = d ? (dy / d) * want : 0
    let ax = (wx - m.vx) / DT, ay = (wy - m.vy) / DT
    if (sp > 0.6) {
      const ux = m.vx / sp, uy = m.vy / sp
      // (a rusher coming out of the move that beat his man is already driving: he gets to speed in a couple of steps)
      const bu = m.burst > t
      const al = clip(ax * ux + ay * uy, -m.brake, m.acc * (bu ? 1.8 : 1) * (1 - (bu ? 0.45 : 0.72) * Math.min(1, sp / m.top)))
      const lt = clip(-ax * uy + ay * ux, -m.lat, m.lat)
      ax = al * ux - lt * uy; ay = al * uy + lt * ux
    } else { const ac = m.acc * (m.burst > t ? 1.8 : 1), al = hyp(ax, ay); if (al > ac) { ax *= ac / al; ay *= ac / al } }
    m.vx += ax * DT; m.vy += ay * DT
    m.x = clip(m.x + m.vx * DT, -2.5, W + 2.5); m.y += m.vy * DT
  }
  const face = m => {
    if (m.dn > tNow || m.eng) return
    const sp = hyp(m.vx, m.vy)
    const la = m.look ? Math.atan2(m.look.y - m.y, m.look.x - m.x) : null
    let want = null
    if (m.mode !== 'run' && la != null) want = la
    else if (sp > 1.3) want = Math.atan2(m.vy, m.vx)
    else if (la != null) want = la
    if (want == null) return
    const rate = (sp < 2.5 ? 9 : 6.5) * DT
    m.a = wrapA(m.a + clip(wrapA(want - m.a), -rate, rate))
  }

  // ── the ball carrier: daylight, his blockers, the sticks, the sideline when the clock says so ──
  let laneT = -1
  const runner = (c, gdir) => {
    const m = M[c]
    if (drag) return
    if (tNow - laneT < 0.099 && m.hd) { go(m, m.x + m.hd.x * 7, m.y + m.hd.y * 7, m.top, false); return }
    laneT = tNow
    const opp = m.side === 'o' ? DEF : OFF
    const f = m.side === 'o' ? fwd(m) : -99
    const behind = m.side === 'o' && f < -0.4
    // (a quarterback who got out to the side and sees it open up in front of him turns it up: he doesn't keep running
    // sideways into the men chasing him)
    if (m.escLat && tNow > scrT + 0.3 && laneUp(m)) m.escLat = false
    // (a scrambling quarterback still behind the line: the lane he picked, at full speed; he changes it only for a better one)
    if (m.role === 'qb' && c === QB && qbState === 'scramble' && everEscaped && f < 0.6 && !designedRun()) {
      // (a slide to the gap first: he's there once he's level with it)
      if (m.lane?.wx != null && Math.abs(m.x - m.lane.wx) < 0.7) m.lane = { ...m.lane, wx: null }
      const L = laneScan(m), lw = m.lane ? m.lane.wx ?? m.x : 0
      const cur = m.lane ? L.list.reduce((a, e) => (Math.abs(e.h - m.lane.h) + Math.abs((e.wx ?? m.x) - lw) * 0.3 < Math.abs(a.h - m.lane.h) + Math.abs((a.wx ?? m.x) - lw) * 0.3 ? e : a)) : null
      m.lane = !cur || L.best.sc > cur.sc + 0.8 ? L.best : cur
      if (m.lane.wx != null) { const dx = m.lane.wx - m.x, dl = Math.hypot(dx, 0.6) ; m.hd = { x: dx / dl, y: 0.6 * dir / dl }; go(m, m.lane.wx, m.y + dir * 0.6, m.top * 0.8, false); return }
      m.hd = { x: m.lane.ux, y: m.lane.uy }
      go(m, m.x + m.lane.ux * 7, m.y + m.lane.uy * 7, m.top, false)
      return
    }
    const designed = designedRun() && behind && c === carrierPlan && tNow < SNAP + (plan === 'reverse' ? 4 : 2.6)
    const tau = 0.6
    const sl = m.x < MID ? m.x : W - m.x, slDir = m.x < MID ? -1 : 1
    const toStick = m.side === 'o' ? Math.min(ytg, yl) - f : 99
    const va = hyp(m.vx, m.vy) > 1 ? Math.atan2(m.vx * (gdir > 0 ? 1 : -1), m.vy * gdir) : 0      // his heading, 0 = straight upfield
    // how soon the nearest man with a shot gets to him: he feels that
    let heat = 9
    for (const k of opp) { const dm = M[k]; if (!free(dm)) continue; heat = Math.min(heat, Math.max(0, hyp(dm.x - m.x, dm.y - m.y) - 1) / dm.top) }
    // (a kick return the engine spotted short of where he is: close to it with nobody on him, he cuts back into the
    // nearest man chasing him, the way a returner trying to make one more man miss does)
    let seek = null
    if (kickPlan && !KP.probe && KP.stop != null && c === retI) {
      const rem = (m.y - KP.stop) * dir
      if (rem < 9) { let bd = 9e9; for (const k of OFF) { const dm = M[k]; if (!free(dm)) continue; const d = hyp(dm.x - m.x, dm.y - m.y); if (d < bd) { bd = d; seek = dm } } if (bd < 2.2 + rem * 0.3) seek = null }
    }
    // (a designed run still behind the line this late has nothing outside: he puts his head down and gets what's there,
    // he doesn't dance in the backfield)
    const north = designedRun() && behind && c === carrierPlan && plan !== 'reverse' && tNow > SNAP + 1.9 + (runCls === 'outside' ? 0.5 : 0)
    let best = -Infinity, bh = null
    for (let hi = -8; hi <= 8; hi++) {
      const h = hi * 0.21
      if (!behind && Math.abs(h) > 1.5) continue
      if (north && Math.abs(h) > 0.85) continue
      const ux = Math.sin(h) * (gdir > 0 ? 1 : -1), uy = Math.cos(h) * gdir
      const v = m.top * 0.95
      const px = m.x + ux * v * tau, py = m.y + uy * v * tau
      // (a quarterback breaking the pocket gets outside it before he turns up: straight ahead is the pile he just left)
      // (and he stays on that line until he's outside the tackle box: a scramble that turns up into the middle of the
      // pocket is a sack)
      const qbOut = m.role === 'qb' && everEscaped && behind && Math.abs(m.x - ballX) < 5.5 && (m.escLat || tNow < scrT + 0.3)
      // (a toss or a sweep: he gets width first, flat to the edge behind his blocks, and turns it up outside them)
      const toEdge = designed && runCls === 'outside' && plan === 'run' && (laneX - m.x) * S > 1.2
      let sc = (py - m.y) * gdir * (qbOut ? 0.55 : toEdge ? (wantOut ? 0.8 : 0.35) : behind ? 1.6 : 1)
      let danger = 0
      for (const k of opp) {
        const dm0 = M[k]
        if (dm0.dn > tNow) continue
        // (he reads a picture a beat old: a man closing fast is closer than he looks, and the better his vision the
        // fresher it is)
        const hs = HIST[k], lagF = Math.max(1, Math.round((0.2 - 0.07 * (m.R.vision ?? 0)) / DT)), hp = !dm0.eng && hs.length > lagF ? hs[hs.length - lagF] : null
        const dm = hp ? { x: hp.x, y: hp.y, eng: dm0.eng, react: dm0.react, top: dm0.top, stun: dm0.stun } : dm0
        const dd = hyp(dm.x - px, dm.y - py)
        if (dm.eng) { const wall = m.role === 'qb' && behind ? 2.9 : 1.5; if (dd < wall) danger += (wall - dd) * (wall > 2 ? 1.5 : 1); continue }
        const mg = dm.react * 0.4 + Math.max(0, dd - 1.2) / dm.top + (dm.stun > tNow ? dm.stun - tNow : 0) - tau
        if (mg < 0.45) danger += (0.45 - mg) * (mg < 0 ? 6.5 : 3.5)
        const d0 = hyp(dm.x - m.x, dm.y - m.y)
        if (d0 < 3.4) { const al = ((dm.x - m.x) * ux + (dm.y - m.y) * uy) / (d0 || 1); if (al > 0.55) danger += (3.4 - d0) * al * 1.3 }
      }
      // his own men: a wall to run off, not through
      for (const k of (m.side === 'o' ? OFF : DEF)) { if (k === c) continue; const om = M[k]; const dd = hyp(om.x - px, om.y - py); if (dd < 0.9) danger += (0.9 - dd) * 1.2 }
      sc -= danger * (behind ? 0.85 : 1.1)
      // a cut costs him: he keeps his line unless the new one is worth it
      sc -= Math.abs(wrapA(h - va)) * (hyp(m.vx, m.vy) > 5 ? 0.55 : 0.2)
      // the sideline: out of bounds stops the clock when he needs it; with a lead (or no need) he stays in
      if (px < 0.7 || px > W - 0.7) sc += wantOut && !behind ? 1.6 : -6
      // (a run built to get outside, or a quarterback on the move: he's already working that way, and takes it all the way)
      const bend = designedRun() && (runCls === 'outside' || runCls === 'tackle' || runCls === 'qb') ? 1 + 0.6 * clip(f / 3, 0, 1) : 1
      // (getting out is how he gets there, not instead of the yards: in open grass he takes them up the field, bending
      // for the sideline, and the closer the man coming to tackle him, the harder he goes for the line)
      const slPull = TU.slOld ? (heat < 0.9 || toStick <= 0 ? 7.5 : 4.5) : heat < (TU.slh ?? 0.55) ? 7.5 : heat < (TU.slm ?? 1.1) ? (TU.sl1 ?? 4.5) : (TU.sl0 ?? 2.2)
      // (a back on an inside run (or a quarterback on a designed run) with the clock to stop still runs the play: he gets
      // what's there, falls forward, and only near the sideline takes it out; a toss or a sweep is built to get out)
      const pullRun = !(designedRun() && c === carrierPlan && runCls !== 'outside') || TU.slRunAll
      if (wantOut && !behind && !designed && (pullRun || sl < 9)) sc += slDir * ux * (pullRun ? slPull : 0) * (sl < 20 || bend > 1 ? 1 : 0.6) * bend + (sl < 9 ? slDir * ux * (sl < 5 ? 10 : 6) : 0)
      if (wantIn && sl < 5) sc -= slDir * ux * 1.5
      // past the line a back gets north: the yards are in front of him, and when he's about to be hit he lowers his
      // shoulder and falls forward rather than running across the field into it
      if (!behind && !(wantOut && sl < 20 && pullRun)) sc -= Math.abs(ux) * (heat < 0.6 ? 1.6 : 0.48 * (1 - 0.25 * (m.R.vision ?? 0))) * (m.role === 'qb' ? 0.6 : 1)
      if (!behind && heat < 0.28) sc += uy * gdir * 2.2
      // the sticks and the goal line: a yard away he goes and gets it
      if (toStick > 0 && toStick < 2.5 && heat < 0.5) sc += uy * gdir * 1.2
      if (designed && !north) sc -= Math.abs(px - laneX) * (f < -2.2 ? 1.1 : 0.5)
      if (north) sc += uy * gdir * 2.5
      // a quarterback getting out: around the pile, not into it, away from the man who flushed him
      // a quarterback getting out: away from the man who flushed him for his first steps, then the first daylight
      if (m.role === 'qb' && everEscaped && f < 0 && Math.abs(m.x - ballX) < 5.5 && (m.escLat || tNow < scrT + 0.3)) { m.esc ??= pressFrom ? (Math.sign(m.x - pressFrom.x) || 1) : (m.x < MID ? 1 : -1); sc += ux * m.esc * (tNow < scrT + 0.3 ? 1.6 : 1.1) }
      if (seek) { const dx = seek.x - m.x, dy = seek.y - m.y, dl = hyp(dx, dy) || 1; sc += (ux * dx + uy * dy) / dl * 4 }
      if (sc > best) { best = sc; bh = { x: ux, y: uy } }
    }
    m.hd = bh
    // (and he doesn't outrun his own spot: with the coverage still well off it he's patient, setting up his blocks)
    let pace = m.top
    if (kickPlan && !KP.probe && KP.stop != null && c === retI) {
      const rem = (m.y - KP.stop) * dir
      let tc = 9e9; for (const k of OFF) { const dm = M[k]; if (dm.dn > tNow) continue; tc = Math.min(tc, hyp(dm.x - m.x, dm.y - KP.stop) / dm.top) }
      if (rem > 0 && rem / m.top < tc - 0.25) pace = clip(rem / Math.max(0.3, tc - 0.25), rem < 1.5 ? 0.8 : 2.4, m.top)
      else if (rem <= 0 && tc > 0.4) pace = 0.8
    }
    go(m, m.x + bh.x * 7, m.y + bh.y * 7, pace, false)
  }

  // ── pursuit: the angle to where he will be, from the side he came from ──
  const pursue = (m, c, eff = 1) => {
    const rx = c.x - m.x, ry = c.y - m.y, sp = m.top * (m.stun > tNow ? 0.5 : 1)
    const dist = hyp(rx, ry)
    // (he takes his angle off the way the ball carrier was going a beat ago: a cut is on him before he sees it, and
    // the better his eyes the sooner he's back on it)
    let vx = c.vx, vy = c.vy
    if (c.side === 'o' && c.i === carrier && dist > 2.4 && dist < 12 && designedRun()) { const hs = HIST[c.i], lagF = Math.max(1, Math.round(clip(PLAG - 0.09 * (m.R.read ?? 0), 0.1, 0.4) / DT)); if (hs.length > lagF) { const h = hs[hs.length - lagF]; vx = h.vx; vy = h.vy } }
    // (the open field: a deep man coming down on a ball carrier with a head of steam misjudges him now and then: he
    // takes too flat a line and gets outrun to the edge, or overruns it and the cutback goes behind him; the better his
    // eyes and the plainer the back, the rarer)
    if (c.side !== m.side && c.i === carrier && !kickPlan && (m.role === 's' || ((m.role === 'cb' || m.role === 'nb') && dist > 5)) && dist > 3.5 && dist < 15 && fwd(c) > 2.5) {
      if (m.badAng === undefined) m.badAng = r() < clip(0.45 - 0.08 * (m.R.read ?? 0) - 0.04 * m.R.tackle + 0.06 * (c.R.elus ?? 0) + 0.05 * (c.R.spd ?? 0), 0.08, 0.6) ? (r() < 0.55 ? 0.5 : 1.7) : 1
      if (m.badAng !== 1) { vx *= m.badAng; vy *= m.badAng }
    }
    let estK = 1
    // (past the line, a man coming from depth or from across the field reads the back's speed off what an ordinary back
    // would have: a fast one with the vision to set it up is further along than the angle he took, and he ends up
    // chasing; the better his eyes, the truer the angle)
    if (c.side !== m.side && c.i === carrier && !kickPlan && designedRun() && (m.role === 's' || m.role === 'cb' || m.role === 'nb') && dist > 3.2 && fwd(c) > 0.5) {
      m.est ??= clip(0.92 + 0.04 * (m.R.read ?? 0) - 0.07 * (c.R.spd ?? 0) - 0.04 * (c.R.vision ?? 0) + 0.05 * gs(), 0.8, 1.04)
      vx *= m.est; vy *= m.est; estK = m.est
    }
    const A = vx * vx + vy * vy - sp * sp, B = 2 * (rx * vx + ry * vy), Cc = rx * rx + ry * ry
    let tau = null
    if (Math.abs(A) < 1e-6) tau = B < 0 ? -Cc / B : null
    else { const disc = B * B - 4 * A * Cc; if (disc >= 0) { const s = Math.sqrt(disc), r1 = (-B - s) / (2 * A), r2 = (-B + s) / (2 * A); tau = [r1, r2].filter(x => x > 0).sort((a, b) => a - b)[0] ?? null } }
    if (tau == null || tau > 3.2) tau = Math.min(3.2, (dist / Math.max(1, sp)) * 1.5)
    let px = clip(c.x + vx * tau, 0, W), py = c.y + vy * tau
    // (his angle is off; whether he's behind the play, and what he does about it, is what he sees)
    if (estK !== 1) { vx /= estK; vy /= estK }
    const gd = c.side === 'o' ? dir : -dir
    // the last man keeps him in front: a deeper angle, under control
    if (m.last && dist > 5) py += gd * Math.min(3, dist * 0.25)
    // inside-out: the cutback is his to take away
    if (dist > 3 && Math.abs(vx) > 2 && (m.x - c.x) * vx < 0) px -= Math.sign(vx) * 0.7
    // beaten and behind the play: he chases, but in his own lane, and a big man doesn't sprint forty yards
    // (behind him along the way he's going, upfield or across it)
    const cvv = hyp(vx, vy) || 1, hx = vx / cvv, hy = vy / cvv, along = (c.x - m.x) * hx + (c.y - m.y) * hy
    // (a lineman a few steps behind a man in the open field isn't catching him: he runs it down in his own lane, not on his heels)
    const behindIt = along > (m.role === 'dl' && fwd(c) > 0.5 ? 3.5 : 5) && cvv > 4 && !m.last && (c.side !== 'o' || hy * gd > 0.5 || fwd(c) > 3 || (c.i === QB && qbState === 'scramble'))
    // (well behind a play that's gone: he pulls up, he doesn't join a line of men running after it)
    // (and the further behind, the less of it: a jog in his own lane, then a walk; nobody forms a line up the field)
    // (a defensive back with the legs to run him down keeps going: that's how a long run ends at the twenty, not in the end zone)
    const chaser = (m.role === 's' || m.role === 'cb' || m.role === 'nb') && m.top > hyp(c.vx, c.vy) + (along > 8 ? 0.1 : -0.4) && along < 15 && !kickPlan      // (eight yards back, only the man who's faster than him is still in it)
    if (behindIt && along > 9 && !chaser) { const gap = along; go(m, m.x + hx * 3 + Math.sign(rx) * 0.3, m.y + hy * 3, gap > 15 ? 1.1 : gap > 12 ? 1.8 : 2.6, false); m.look = c; return }
    if (behindIt) { const slow = (m.top < Math.max(cvv, hyp(c.vx, c.vy)) + 0.3 || (m.role === 'dl' && fwd(c) > 0.5)) && !chaser; if (slow) go(m, m.x + hx * 3 + Math.sign(rx) * 0.5, m.y + hy * 3, sp * (m.role === 'dl' || m.role === 'lb' ? 0.35 : 0.55), false); else go(m, clip(px, m.x - 6, m.x + 6), py, sp, false); m.look = c; return }
    // two men already have him: the rest come to balance around it, they don't jump on the pile
    // (a man who missed him on a return gets up and trails it; he doesn't come back into the pile)
    if (m.beat && kickPlan && dist < 7) { go(m, c.x - (rx / dist) * 6, c.y - (ry / dist) * 6, Math.min(sp * 0.6, hyp(vx, vy) + 0.5), true); m.look = c; return }
    if (dist < 9 && c.side !== m.side) {
      let ahead = 0
      for (const k of (m.side === 'd' ? DEF : OFF)) { if (k === m.i) continue; const om = M[k]; if (om.dn <= tNow && !om.eng && hyp(om.x - c.x, om.y - c.y) < Math.min(dist, 4.6)) ahead++ }
      // (the more men already on him, the further off the next one stays: a ring, not a heap; with him wrapped up the
      // men coming pull up)
      const ring = 3.4 + 1.5 * Math.max(0, ahead - 2) + (drag && drag.c === c.i ? 1.2 : 0)
      // (only once he's been stopped or wrapped up: a man still running gets chased down, not ringed)
      const held = (drag && drag.c === c.i) || hyp(c.vx, c.vy) < 3.5
      if (held && (ahead >= 2 || (drag && drag.c === c.i && m.i !== drag.k)) && dist < ring + 2.5) { go(m, c.x - (rx / dist) * ring, c.y - (ry / dist) * ring, Math.min(sp, hyp(vx, vy) + 1.2), true); m.look = c; return }
    }
    const near = dist < 3.2
    // breaking down: the last three yards he gathers himself to hit what he's aiming at
    const spd = near ? Math.min(sp, hyp(vx, vy) + 2.6) : sp * eff
    go(m, near ? c.x + vx * 0.1 : px, near ? c.y + vy * 0.1 : py, spd, false)
    m.look = c
  }
  // a man on the carrier's side: the nearest threat in front of the ball, from in front of him (no blocks in the back)
  const escort = (m, c) => {
    if (m.role === 'qb' && c.i !== QB) { go(m, m.x + (c.x - m.x) * 0.15, m.y + (c.y - m.y) * 0.08, 2.5); m.look = c; return }
    const gdir = c.side === 'o' ? dir : -dir
    const far = hyp(m.x - c.x, m.y - c.y)
    // (he's wrapped up: the play's over, nobody runs into it)
    if (drag && drag.c === c.i) { if (far < 5) go(m, c.x + (m.x - c.x) / (far || 1) * 5, c.y + (m.y - c.y) / (far || 1) * 5, 2.2); else go(m, m.x, m.y, 0); m.look = c; return }
    { const cv = hyp(c.vx, c.vy) || 1, ex = c.vx / cv, ey = c.vy / cv, gap = (c.x - m.x) * ex + (c.y - m.y) * ey
      if (gap > (m.role === 'ol' || cv > 7.5 ? 4.5 : 6.5) && cv > 3 && (ey * gdir > 0.6 || (c.side === 'o' ? fwd(c) : 0) > 3)) { const far = gap > 9; go(m, m.x + (far ? ex * 3 : (c.x - m.x) * 0.3), m.y + (far ? ey * 3 : (c.y - m.y) * 0.3), far ? (gap > 15 ? 1.1 : 1.8) : m.top * (m.role === 'ol' ? 0.4 : cv > 7.5 ? 0.38 : 0.45), false); m.look = c; return } }      // (a lineman trails the play; he isn't going to catch it)
    let best = -1, bd = 9
    for (const k of (c.side === 'o' ? DEF : OFF)) {
      const dm = M[k]
      if (!free(dm) || hyp(dm.x - c.x, dm.y - c.y) > 12 || hyp(dm.x - c.x, dm.y - c.y) < 2.4) continue
      const d = hyp(dm.x - m.x, dm.y - m.y)
      if (d < bd && ((dm.y - m.y) * gdir) > -0.8) { bd = d; best = k }
    }
    // (nobody left to block: he gets out of the way, a few yards off the ball to his side, and doesn't crowd it)
    if (best < 0 || far > 22) { const sx = m.x < c.x ? -1 : 1; go(m, c.x + sx * Math.max(5, Math.min(far, 8)), c.y + gdir * 2, far < 6 ? m.top * 0.5 : m.top * 0.7); m.look = c; return }
    const dm = M[best]
    go(m, dm.x + (c.x - dm.x) * 0.22, dm.y + (c.y - dm.y) * 0.22, m.top * 0.92, false)
    m.look = dm
    if (canEngage(m, dm)) engage(m.i, best, 'open', -0.1 + gs() * 0.3, null)
  }

  // ── offense ──
  const offense = m => {
    const t = tNow
    if (m.i === QB) return qbMove(m)
    // the kick is up: the protection lets go and watches it
    if (kicked && m.i !== KICK) { go(m, m.x + m.vx * 0.2, m.y + m.vy * 0.2, Math.max(0, hyp(m.vx, m.vy) - 9 * DT)); m.look = { x: ball.x, y: ball.y }; return }
    if (m.role === 'ol') {
      const b = blockOf.get(m.i)
      const passSet = m.job === 'pp' && !(plan === 'screen' && t > SNAP + 1.2) && !((pa || plan === 'flea') && t < SNAP + 0.45)
      if (plan === 'screen' && t > SNAP + 1.2) {
        // the screen: let them go, then out in front of where the back catches it, spread across the field a couple of
        // yards apart (the convoy), each to pick up the first man who shows
        const rb = M[RB >= 0 ? RB : QB], cs = scrSpot ?? { x: rb.x, y: rb.y }, sx = Math.sign(cs.x - ballX) || S
        const k = scrOL.indexOf(m.i)
        if (k >= 0 && k < 3) { go(m, clip(cs.x - sx * 2.2 + sx * 2.6 * k, 1.5, W - 1.5), fy(1.2 + (k % 2) * 1.3), m.top * 0.9, true); m.look = { x: cs.x + sx * 4, y: fy(6) }; return }
        go(m, m.x + (cs.x - m.x) * 0.15, fy(0.2), 2.5, true); m.look = rb; return
      }
      // (the ball is out and on its way down the field: he lets his man go and jogs after it)
      if (passSet && ball.st === 'air' && ball.kind === 'pass' && tNow > ball.t0 + 0.45 && ball.t1 - ball.t0 > 1.2) { const tx = ball.x1 + (m.f.x0 - ballX) * 0.6, ty = m.y + (ball.y1 - m.y) * 0.3; go(m, tx, ty, 3.6, false); m.look = { x: ball.x, y: ball.y }; return }
      if (passSet) {
        let d = typeof b === 'number' ? M[b] : null
        // nobody to block (his man dropped out, or he was the spare): the nearest man coming free, or help next door
        if (!d || !rush.has(d.i) || d.dn > t) {
          let fr = -1, fd = 7; for (const k of rush) { const dm = M[k]; if (!free(dm) || (dm.unblk && t < (dm.unblkT ?? SNAP + 0.85)) || [...blockOf.values()].some(v => v === k && M[k].eng)) continue; const dd = hyp(dm.x - m.x, dm.y - m.y); if (dd < fd && fwd(dm) < 3) { fd = dd; fr = k } }
          if (fr >= 0 && (M[fr].won || ![...blockOf.entries()].some(([bb, v]) => v === fr && bb !== m.i && free(M[bb])))) { blockOf.set(m.i, fr); d = M[fr] }
        }
        const depth = Math.abs(m.x - ballX) > 4.5 ? 3.4 : Math.abs(m.x - ballX) > 1.5 ? 2.2 : 1.9
        const setY = fy(-Math.min(depth, 0.9 + (t - SNAP) * 2.4))
        if (d) {
          // between his man and the launch point, giving ground only as fast as he has to
          const gx = qbSet.x - d.x, gy = qbSet.y - d.y, L = hyp(gx, gy) || 1
          const near = hyp(d.x - m.x, d.y - m.y)
          // (a man who just shed him can't be locked up again yet: he stays a body's width off him, not on top of him)
          const off = d.lastShed > t - 0.9 && near < 1.0 ? 1.3 : 1.05, ix = d.x + (gx / L) * off, iy = d.y + (gy / L) * off
          // (after the run fake he gets back to his set and lets the man come to him: he doesn't stay out at the line meeting him)
          if (near < 4.2) go(m, ix, fy(Math.max(pa ? Math.min(fwd({ y: iy }), -0.8 * Math.min(depth, 0.9 + (t - SNAP) * 2.4)) : fwd({ y: iy }), -(depth + 1.8))), 4.6, true, 'shuf')
          else go(m, m.f.x0 + (d.x - m.f.x0) * 0.45, setY, 4.2, true, 'shuf')
          m.look = d
          // (a looper picked up on the move: the blocker is catching him, not set for him)
          if (canEngage(m, d)) engage(m.i, d.i, 'pass', gs() * 0.15 + (d.loop && t > d.loop.t ? 0.25 : 0))
        } else {
          let h = b?.help != null ? M[b.help] : null
          // (his help gone or never there: he finds the nearest fight next to him and gets a hand on that one)
          if (!(h && h.eng && h.eng.kind === 'pass')) { let hd = 5.5; for (const k of rush) { const dm = M[k]; if (!dm.eng || dm.eng.kind !== 'pass') continue; const dd = hyp(dm.x - m.x, dm.y - m.y); if (dd < hd) { hd = dd; h = dm } } }
          if (h && h.eng && h.eng.kind === 'pass') { const pb = M[h.eng.o]; go(m, pb.x + (m.f.x0 > pb.f.x0 ? 1.9 : -1.9), pb.y, 4, true, 'shuf'); m.look = h; if (hyp(h.x - m.x, h.y - m.y) < 2.6) { h.eng.dbl = t + 0.25; m.pose = 1 } }
          else { go(m, m.f.x0, setY, 4, true, 'shuf'); m.look = h ?? { x: m.x, y: m.y + dir * 5 } }
        }
        return
      }
      // run blocking (and a play-action's first steps): off the ball at his man; a defender who shows up in his
      // way unblocked is his man now
      if (t > SNAP + 0.25) for (const k of DEF) { const dm = M[k]; if (dm.eng || !free(dm) || (dm.y - m.y) * dir < -0.3 || !canEngage(m, dm)) continue; if (typeof b === 'number' && b === k) break; engage(m.i, k, pa && !isRun ? 'pass' : 'run', gs() * 0.3 - 0.1, null); return }
      const tg = b == null ? null : typeof b === 'number' ? b : b.climb ?? b.pull ?? b.help ?? null
      if (tg == null) { go(m, m.x + S * 2, fy(1.8), m.top * 0.7); m.look = { x: m.x + S * 3, y: fy(3) }; return }
      const d = M[tg]
      if (b?.climb != null && t < b.at) { go(m, m.x + S * 1.4, fy(0.2), 3.5); m.look = d; return }
      if (b?.pull != null && hyp(laneX - S * 1.5 - m.x, 0) > 1.2 && !m.pulled) { go(m, laneX - S * 1.5, fy(-1.9), m.top, false); m.look = d; return }
      if (b?.pull != null) m.pulled = true
      go(m, d.x + S * 0.3 + d.vx * 0.2, d.y - dir * 0.6 + d.vy * 0.2, m.top, false); m.look = d
      if (canEngage(m, d)) engage(m.i, tg, pa && !isRun ? 'pass' : 'run', gs() * 0.3 + (b?.pull != null ? 0.15 : 0), b?.pull != null ? { x: S * 0.94, y: dir * 0.34 } : null)
      return
    }
    // the back: the mesh, the fake, his protection, his route
    // the keeper: the back is his lead blocker, through the hole first, the first man to show up in it is his
    if (m.i === RB && plan === 'run' && carrierPlan === QB) {
      const c = qbm
      if (fwd(m) < 0.5 && !m.leadT) { go(m, laneX + (c.x - laneX) * 0.15, fy(1.2), m.top * 0.92, false); m.look = { x: laneX, y: fy(4) } }
      m.leadT = m.leadT || (fwd(m) >= 0.5 ? t : 0)
      let best = -1, bd = 7.5
      for (const k of DEF) { const dm = M[k]; if (!free(dm)) continue; const d = hyp(dm.x - laneX, (dm.y - fy(2.5)) * 0.8); if (d < bd && fwd(dm) > -0.5) { bd = d; best = k } }
      if (best >= 0 && (m.leadT || hyp(M[best].x - m.x, M[best].y - m.y) < 3)) { const dm = M[best]; go(m, dm.x + (c.x - dm.x) * 0.2, dm.y + (c.y - dm.y) * 0.2, m.top, false); m.look = dm; if (canEngage(m, dm)) engage(m.i, best, 'run', 0.1 + gs() * 0.3, null); return }
      if (m.leadT) { go(m, laneX, fy(Math.max(3, fwd(m) + 2)), m.top * 0.8, false); m.look = c }
      return
    }
    if (m.i === RB && (isRun || plan === 'rpo' || plan === 'flea' || pa || boot) && !ballIs(RB) && t < SNAP + 1.1 && carrier !== RB) {
      if (plan === 'run' && runCls === 'outside') { go(m, ballX + S * 8, fy(-5.6), m.top, false); m.look = qbm; return }
      const mesh = { x: qbm.f.x0 + S * 0.3, y: fy(-3.5) }
      if (plan === 'reverse') { go(m, ballX - S * 4, fy(0.4), m.top * 0.85, false); m.look = { x: ballX - S * 4, y: fy(3) }; return }
      if (!m.meshed && hyp(mesh.x - m.x, mesh.y - m.y) > 0.9) { go(m, mesh.x, mesh.y, m.top * 0.85, false); m.look = { x: laneX, y: fy(1) }; return }
      m.meshed = true
      go(m, laneX, fy(isRun || plan === 'rpo' ? 0 : 0.2), isRun || plan === 'rpo' ? m.top : m.top * 0.7, false); return
    }
    if (m.job === 'pp' || ((m.role === 'te' || m.role === 'rb') && !m.rname && !isRun && plan !== 'sneak')) {
      const d = blockOf.get(m.i)
      let tg = typeof d === 'number' ? M[d] : null
      if (!tg) { const nf = nearest(m, [...rush].filter(k => !M[k].eng && !(M[k].unblk && t < (M[k].unblkT ?? SNAP + 0.85)) && (M[k].won || M[k].role !== 'dl'))); if (nf.i >= 0 && nf.d < 9) tg = M[nf.i] }
      if (tg && free(tg) && hyp(tg.x - qbm.x, tg.y - qbm.y) < 13) {
        const p = M[passer]
        // (between his man and the quarterback, a body's width off him: not standing on him while he can't get his hands on him)
        const pl = hyp(p.x - tg.x, p.y - tg.y) || 1, pk = Math.min(1, Math.max(0.35 * pl, 1.15) / pl)
        go(m, tg.x + (p.x - tg.x) * pk, tg.y + (p.y - tg.y) * pk, m.top * 0.85, true, hyp(tg.x - m.x, tg.y - m.y) < 3 ? 'shuf' : 'run'); m.look = tg
        if (canEngage(m, tg)) engage(m.i, tg.i, 'pass', gs() * 0.2)
        return
      }
      // nobody came: out into his route late (the check-release)
      if (m.i === RB && !m.keep && t > (m.scanUntil ?? SNAP + 0.7) && m.wps && qbState !== 'thrown') { m.job = 'route'; m.rel = t; readOrder = progression() }
      else { go(m, qbm.x + (m.x < qbm.x ? -1.8 : 1.8), fy(fwd(qbm) + 1.8), 3, true, 'shuf'); m.look = { x: m.x, y: m.y + dir * 5 } }
      return
    }
    if (m.job === 'stalk') {
      const b = blockOf.get(m.i)
      const d = b?.stalk != null ? M[b.stalk] : null
      if (plan === 'reverse' && m.i === carrierPlan) return reverseMan(m)
      if (!d) { go(m, m.x, fy(Math.min(6, fwd(m) + 3)), 4); return }
      // off the ball like a route, then break down in front of his man, between him and the ball
      const near = hyp(d.x - m.x, d.y - m.y)
      const c = ballMan()
      go(m, d.x + (c.x - d.x) * 0.12, d.y - dir * 1.3, near > 4.5 ? m.top * 0.85 : 3.6, near < 4.5, near < 3 ? 'shuf' : 'run'); m.look = d
      if (t > SNAP + 0.45 && canEngage(m, d)) engage(m.i, d.i, 'run', gs() * 0.3, null)
      return
    }
    if (plan === 'fg' && m.i === KICK) { const spot = { x: qbm.x + (m.x < qbm.x ? -0.9 : 0.9), y: qbm.y - dir * 0.2 }; if (tNow > SNAP + 0.55) go(m, kicked ? spot.x + (qbm.x - m.x) * 0.5 : spot.x, kicked ? spot.y + dir * 1.5 : spot.y, 5.5, true); else go(m, m.x, m.y, 0); m.look = { x: MID, y: goalY }; return }
    if (still && m.role === 'wr') { const nf = nearest(m, [...rush]); if (nf.i >= 0 && nf.d < 7 && plan === 'fg') { const tg = M[nf.i]; go(m, tg.x + (qbm.x - tg.x) * 0.3, tg.y + (qbm.y - tg.y) * 0.3, m.top * 0.8, true, 'shuf'); m.look = tg; if (canEngage(m, tg)) engage(m.i, tg.i, 'pass', 0.4) } else { go(m, m.x, m.y, 0); m.look = qbm } return }
    if (m.job === 'route' && m.wps) return routeRun(m)
    if (m.job === 'passer') { go(m, m.x - S * 0.5, fy(-4), 4, true, 'shuf'); const j = readOrder[readK % Math.max(1, readOrder.length)]; m.look = j != null ? M[j] : null; return }
    if (plan === 'reverse' && m.i === carrierPlan) return reverseMan(m)
    go(m, m.x, m.y, 0)
  }
  const reverseMan = m => {
    if (handedOff) { go(m, laneX, fy(-2.5), m.top, false); return }
    // (the jet: flat across at full speed, a yard in front of the quarterback, the ball handed to him as he goes by,
    // and on to the edge without breaking stride)
    const far = (qbm.x - m.x) * S > 0.2
    go(m, far ? qbm.x + S * 2.5 : laneX, far ? fy(fwd(qbm) + 1.1) : fy(-2.5), m.top, false); m.look = qbm
  }

  const routeRun = m => {
    const t = tNow
    if (t < m.rel) { go(m, m.x, m.y, 0); m.look = { x: m.x, y: m.y + dir * 5 }; return }
    // the ball's in the air to him: he goes and gets it, eyes on it
    // (a man working across the field facing the quarterback sees it out of his hand; a deep ball he has to find first)
    if (ball.st === 'air' && ball.kind === 'pass' && ball.tgt === m.i && t > ball.t0 + (FACING.has(m.rname) && !TU.nofc ? 0.1 : Math.max(0.1, 0.42 * (ball.t1 - ball.t0) - 0.15))) {
      const ta = Math.max(0.05, ball.t1 - t)
      const d = hyp(ball.x1 - m.x, ball.y1 - m.y)
      go(m, ball.x1, ball.y1, Math.min(m.top, (d / ta) * 1.2 + 1), d / ta < m.top * 0.55)
      m.look = { x: ball.x, y: ball.y }
      if (ta < 0.35) { m.pose = 3 }
      return
    }
    // the scramble drill: deep men stay deep and work to his side, short men turn it up, everyone finds grass
    if (qbState === 'scramble' && fwd(qbm) < 0) {
      const sd = Math.sign(qbm.vx) || (qbm.x < MID ? 1 : -1)
      const deep = fwd(m) > 12
      const nd = nearest(m, DEF)
      const away = nd.i >= 0 && nd.d < 4 ? (m.x - M[nd.i].x > 0 ? 1 : -1) * 1.5 : 0
      go(m, clip(m.x + sd * 5 + away, 2, W - 2), fy(deep ? fwd(m) + 3 : Math.max(4, fwd(m) + 2)), m.top * 0.85, false); m.look = qbm; return
    }
    while (m.wp < m.wps.length && hyp(m.wps[m.wp].x - m.x, m.wps[m.wp].y - m.y) < 0.7) { if (m.wp >= m.brk && !m.broke) { m.broke = true; m.brokeT = t } m.wp++ }
    // (against a zone, a crosser or a dig that has found a hole between the men under and the men over sits down
    // in it, eyes on the quarterback, rather than run on into the next man)
    // (a dig settles once he's across the first man and into the hole, a crosser when he finds grass; the dig runs
    // flat across for a second first, since that's where the ball thrown on his break is going, then sits if it hasn't come)
    // (with the ball already on its way to him he doesn't sit down: he runs through the catch where it was thrown to)
    // (nor with the quarterback already into his motion to him: the ball is coming to where he's going, and he runs to it)
    const thrownTo = (ball.st === 'air' && ball.kind === 'pass' && ball.tgt === m.i) || (!TU.digOld && windup && !windup.away && windup.kind === 'pass' && windup.j === m.i)
    if (thrownTo && m.sat) m.sat = false
    if ((m.rname === 'dig' || m.rname === 'cross' || m.rname === 'drag') && !m.manned && qbState !== 'scramble' && m.sat !== false && !thrownTo) {
      const nd = nearest(m, DEF)
      const due = m.rname === 'dig' ? t - m.brokeT > (TU.digSit ?? 1.0) : m.wp >= 2 && t - SNAP > 2.3 && nd.d > 3.4
      if (m.sat || due) {
        m.sat = m.sat || t
        // (the man under him comes to him: he slides away from him, not into the next one; covered for good, he runs on)
        if (nd.d < 1.8 && t - m.sat > 0.5) m.sat = false
        else { const dm = nd.i >= 0 ? M[nd.i] : null, sx = dm && nd.d < 4.5 ? Math.sign(m.x - dm.x) * 1.2 : 0; const ux = m.vx / (hyp(m.vx, m.vy) || 1), uy = 0; go(m, clip(m.x + ux * 1.2 + sx, 2, W - 2), m.y + uy * 1.2, 2.4, true, 'shuf'); m.look = M[passer]; return }
      }
    }
    if (m.wp >= m.wps.length) {
      if (!m.broke) { m.broke = true; m.brokeT = t }
      if (!m.ext) {
        // sat down: against a zone he slides into the window between the men under him; against a man he keeps working back to the ball
        const nd = nearest(m, DEF)
        const p = M[passer]
        let sx = m.x, sy = m.y
        if (nd.i >= 0 && nd.d < 4.5) { const dm = M[nd.i]; if (man.get(nd.i) === m.i) { const L = hyp(p.x - m.x, p.y - m.y) || 1; sx += ((p.x - m.x) / L) * 1.5 + (m.x - dm.x > 0 ? 0.8 : -0.8); sy += ((p.y - m.y) / L) * 1.5 } else sx += (m.x - dm.x > 0 ? 1 : -1) * 2 }
        go(m, clip(sx, 1.5, W - 1.5), sy, 2.6, true, 'shuf'); m.look = p; return
      }
      let ux = m.ext.ux, uy = m.ext.uy
      // the sideline: an out (or a crosser that runs out of field) turns up it
      if ((m.x < 3 && ux < 0) || (m.x > W - 3 && ux > 0) || ((m.x < 6 || m.x > W - 6) && Math.abs(ux) > 0.6 && (m.rname === 'cross' || m.rname === 'drag' || m.rname === 'dig'))) { m.ext = { ux: 0, uy: dir }; ux = 0; uy = dir }
      // (a slant nobody threw to flattens out across the second level under the backers: it doesn't keep climbing into
      // the safeties)
      if (m.rname === 'slant' && fwd(m) > 8.5 && Math.abs(uy) > 0.2) { m.ext = { ux: Math.sign(ux) || 1, uy: 0 }; ux = m.ext.ux; uy = 0 }
      // the back line: he can't run out of the end zone
      if ((m.y - goalY) * dir > 6.3 && uy * dir > 0) { m.ext = { ux: Math.abs(ux) > 0.3 ? Math.sign(ux) : m.x < MID ? 1 : -1, uy: 0 }; ux = m.ext.ux; uy = 0 }
      // (the back corner of the end zone: nowhere left to run, he settles and works back to the ball)
      if ((m.y - goalY) * dir > 5.5 && (m.x + ux * 3 < 1.5 || m.x + ux * 3 > W - 1.5)) { go(m, clip(m.x, 1.5, W - 1.5), Math.min((m.y - goalY) * dir, 8) * dir + goalY, 2.6, true, 'shuf'); m.look = M[passer]; return }
      go(m, m.x + ux * 8, m.y + uy * 8, m.top * 0.97, false)
      if (fwd(m) > 0 && m.ran > (m.rdy ?? rdyOf(m.rname)) + 1) m.look = M[passer]
      return
    }
    const p = m.wps[m.wp]
    const nx = m.wps[m.wp + 1] ?? (m.ext ? { x: p.x + m.ext.ux * 5, y: p.y + m.ext.uy * 5 } : null)
    let spd = m.top * (m.role === 'rb' ? 0.93 : 0.97)
    const d = hyp(p.x - m.x, p.y - m.y)
    if (nx) {
      // a speed cut he rolls through; a hard one he sinks his hips for, and a better route runner carries more speed out of it
      const a1 = Math.atan2(p.y - m.y, p.x - m.x), a2 = Math.atan2(nx.y - p.y, nx.x - p.x)
      const turn = Math.abs(wrapA(a2 - a1))
      const vc = m.top * cutK(m, turn)
      spd = Math.min(spd, Math.sqrt(vc * vc + 2 * m.brake * 0.8 * d))
    } else if (!m.ext) spd = Math.min(spd, Math.sqrt(2 * m.brake * 0.75 * d) + 0.4)
    if (m.jam > t) spd = Math.min(spd, 2.4)
    go(m, p.x, p.y, spd, false)
    if (SETTLE.has(m.rname) && m.wp >= m.wps.length - 1) m.look = M[passer]
  }

  const qbMove = m => {
    const t = tNow
    m.look = { x: m.x, y: m.y + dir * 12 }
    if (still) { go(m, m.x, m.y, 0); m.look = plan === 'fg' ? { x: ballX, y: losY } : { x: m.x, y: m.y + dir * 8 }; return }
    if (passer !== QB && qbState !== 'scramble') { if (plan === 'wrpass') { go(m, m.x - S * 1.5, fy(-6.5), 3); m.look = M[passer]; return } }
    if (isRun) {
      if (plan === 'direct') { go(m, m.x - S * 3.5, fy(-4.5), 4); m.look = M[RB]; return }
      if (carrierPlan === QB) return
      const c = M[carrierPlan]
      if (!handedOff && c) { go(m, m.f.x0, fy(-5.3), 3, true, 'shuf'); m.look = c; return }
      // the fake after it: a couple of steps out the back side, then he watches
      go(m, m.f.x0 - S * 3, fy(-6.4), t < SNAP + 2 ? 4 : 1.5); m.look = ballMan(); return
    }
    if (plan === 'rpo' && rpoPull !== true) {
      if (rpoPull == null) { go(m, m.f.x0, fy(-5.3), 3, true, 'shuf'); m.look = M[RB]; return }
      go(m, m.f.x0 - S * 2.5, fy(-6.2), 3.5); m.look = ballMan(); return
    }
    if (qbState === 'scramble') return
    if (qbState === 'thrown') { go(m, m.x, m.y, 1.2, true, 'shuf'); if (ball.st === 'air') m.look = { x: ball.x1, y: ball.y1 }; return }
    const eye = readOrder.length ? M[readOrder[readK % readOrder.length]] : null
    // play-action: the ball in the back's belly, his back half turned, then the drop
    if ((pa || boot || plan === 'flea') && t < SNAP + 0.75) { go(m, m.f.x0, fy(-5.3), 4, true, 'shuf'); m.look = M[RB >= 0 ? RB : QB]; return }
    if (plan === 'flea' && !ballIs(QB) && ball.st !== 'air') { go(m, m.f.x0, fy(-7.2), 4, true, 'shuf'); m.look = M[RB]; return }
    if (boot) {
      // the bootleg: out the back door, deep enough to clear the end, then downhill toward the sideline
      const el = Math.max(0, t - SNAP - 2.1)
      go(m, clip(ballX + bootSide * (10.5 + el * 2.2), 3, W - 3), fy(-7 + el * 1.4), m.top * 0.82, false)
      if (eye) m.look = eye
      return
    }
    if (t < setAt - 0.15) { go(m, qbSet.x, qbSet.y, 5.2, true, 'bp'); if (eye && t > SNAP + 0.5) m.look = eye; return }
    // in the pocket: a hitch up as the read goes on; a move off the spot when he feels one coming
    if (t < moveUntil && m.mv) { go(m, m.mv.x, m.mv.y, m.top * 0.62, true, 'shuf') }
    else {
      // the pocket closing on him: he gives ground from the nearest body a step at a time, inside the tackles
      let bx = m.mv ? m.mv.x : qbSet.x, by = (m.mv ? m.mv.y : qbSet.y) + dir * Math.min(1.3, Math.max(0, t - setAt) * 0.6)
      let nb = null, nd = 3
      for (const k of DEF) { const dm = M[k], dd = hyp(dm.x - m.x, dm.y - m.y); if (dd < nd && dm.dn <= t) { nd = dd; nb = dm } }
      if (nb) { bx = clip(m.x + ((m.x - nb.x) / nd) * 1.6, ballX - 6, ballX + 6); by = fy(clip(fwd({ y: m.y + ((m.y - nb.y) / nd) * 1.6 }), -11.5, -3)) }
      go(m, bx, by, nb ? 3.4 : 2.6, true, 'shuf')
    }
    if (eye) m.look = eye
  }

  // ── defense ──
  const defense = m => {
    const t = tNow
    if (t < m.off && !(plan === 'reverse' && man.get(m.i) === carrierPlan)) { go(m, m.x, m.y, 0); m.look = ballMan(); return }
    if (rush.has(m.i)) return rushMove(m)
    // (the man who has the jet man in man coverage runs with the motion, across the formation, a step behind him)
    if (plan === 'reverse' && man.get(m.i) === carrierPlan) { const j = M[carrierPlan]; if (carrier < 0 || fwd(j) < 1) { go(m, j.x - S * 1.6 + j.vx * 0.2, fy(Math.max(fwd(j) + 2.2, 1.2)), m.top, false); m.look = j; return } return pursue(m, j, 1) }
    const bit = runAction && t > m.keyT && (designedRun() || plan === 'rpo' && rpoPull == null || t < m.biteEnd)
    // (a wide run at a corner who's playing deep: he reads it off the reach blocks and comes up to force it)
    const edgeCB = m.role === 'cb' && runCls === 'outside' && designedRun() && (m.x - ballX) * (Math.sign(laneX - ballX) || S) > 4
    if (bit && !(man.has(m.i) && !designedRun()) && !(zone.get(m.i)?.deep && (!designedRun() || t < m.keyT + (edgeCB ? 0.15 : 0.5))) && !(m.role === 'cb' && !designedRun())) return runFit(m)
    if (t < m.keyT && !man.has(m.i) && m.role !== 'cb' && !zone.get(m.i)?.deep) { go(m, m.x, m.y + dir * 0.4, 1.2, true, 'shuf'); m.look = ballMan(); return }      // (the read step)
    if (man.has(m.i)) return manCover(m, M[man.get(m.i)])
    return zoneCover(m, zone.get(m.i))
  }
  const rushMove = m => {
    const t = tNow
    // (the end-around: the back's fake is the flow he reads, and the edge who bites on it squeezes down after it)
    const tg = plan === 'reverse' && carrier < 0 && !ballIs(carrierPlan) && t < m.biteEnd && RB >= 0 ? M[RB] : ballMan()
    // the kick is away (or the ball is spiked, the knee is down): nobody runs through the holder
    if (kicked || (plan === 'spike' && thrownAt >= 0)) { go(m, m.x + m.vx * 0.2, m.y + m.vy * 0.2, Math.max(0, hyp(m.vx, m.vy) - 9 * DT)); m.look = { x: ball.x, y: ball.y }; return }
    // (the jet coming his way: the end on that side sets the edge, outside in, and doesn't chase the back's fake)
    if (runCls === 'outside' && designedRun() && m.edge === (Math.sign(laneX - ballX) || S) && (carrier < 0 || fwd(M[carrier]) < -0.5) && t > m.keyT - 0.15 && carrierPlan >= 0 && (M[carrierPlan].x - m.x) * m.edge > -2.2) { const j = M[carrierPlan]; go(m, clip(Math.max(m.x * S, (j.x + S * 2.2) * S) * S, 1, W - 1), fy(Math.max(0.4, fwd(m) - 0.5)), m.top * 0.9, true); m.look = j; return }
    if (designedRun() && t > m.keyT) { pursue(m, tg, 1); return }
    if (qbState === 'thrown' || (carrier >= 0 && carrier !== passer)) { pursue(m, tg, 0.82); return }
    // his lane: an end runs the arc to the quarterback's depth and keeps the edge; inside men come straight; a
    // free man closes under control so he doesn't run by him
    // (the twist: the crasher goes hard across his neighbour's face; the looper sits a beat, comes around behind him and
    // takes the crasher's old lane)
    if (m.loop && !m.eng && whistle < 0 && qbState !== 'thrown') {
      // (a jab step to hold his man, then off the ball a step while the crasher goes by in front of him)
      if (t < m.loop.t) { if (m.loop.y0 == null) m.loop.y0 = fwd(m); go(m, m.x, fy(m.loop.y0 + (t > SNAP + 0.25 ? 0.9 : 0)), 2.8, true, 'shuf'); m.look = tg; return }
      if (m.loop.edge != null) { m.edge = m.loop.edge; m.laneX = m.loop.laneX; m.loop.edge = null }
      // (around behind him to the gap he left, then home)
      if (!m.loop.done) { const lx = ballX + m.laneX; if (Math.abs(m.x - lx) > 0.8 && t < m.loop.t + 0.8) { go(m, lx, fy(Math.max(-0.5, Math.min(fwd(m), 0.8))), m.top, false); m.look = tg; return } m.loop.done = true }
    }
    if (m.crash != null && !m.eng && t < SNAP + 0.9) { const ob = M[m.crash]; go(m, ob.x + (m.x < ob.x ? -0.5 : 0.5), ob.y + dir * 0.3, m.top, false); m.look = ob; return }
    let ax = tg.x + tg.vx * 0.2, ay = tg.y + tg.vy * 0.2
    const above = fwd(m) - fwd(tg)
    // (a man who has just beaten his block flattens to the quarterback: the arc and the lane were how he got there)
    const beatHim = m.won > 0 && t - m.won < 1.6
    if (beatHim) { ax = tg.x + tg.vx * 0.3; ay = tg.y + tg.vy * 0.3 }
    else if (m.edge && above > 2.2 && qbState !== 'scramble') { ax = tg.x + m.edge * 3.6; ay = tg.y + dir * 0.4 }
    else if (!m.edge && above > 3.5) ax = ballX + m.laneX * 0.7 + (tg.x - ballX) * 0.5
    if (boot && t < SNAP + 0.8 && Math.sign(m.x - ballX) === Math.sign(bootSide)) { ax = ballX - bootSide; ay = fy(-2) }
    const d = hyp(tg.x - m.x, tg.y - m.y)
    go(m, ax, ay, d < 3 ? Math.min(m.top, hyp(tg.vx, tg.vy) + 4) : m.top, false); m.look = tg
  }
  const misfit = (m, c) => {
    if (!designedRun() || m.side !== 'd' || m.role === 'dl' || rush.has(m.i) || zone.get(m.i)?.deep || fwd(m) > 9) return false
    const t = tNow, cf = fwd(c)
    if (m.misfit === undefined) { if (cf < -1.5) return false; m.misfit = r() < clip(0.42 - 0.1 * m.R.read, 0.14, 0.6) ? t : false }
    if (m.misfit === false || t > m.misfit + 0.45 || cf > 2.5) return false
    const sx = Math.sign(c.vx) || S
    go(m, c.x + c.vx * 0.9 + sx * 2.6, fy(Math.max(cf + 1.5, fwd(m) - 1)), m.top, false); m.look = c
    return true
  }
  const runFit = m => {
    const t = tNow
    const c = plan === 'reverse' && carrier < 0 && !ballIs(carrierPlan) && t < m.biteEnd && RB >= 0 ? M[RB] : ballMan()
    const cf = fwd(c)
    // (a backer scrapes at his depth until the back commits to a hole: he doesn't meet him in the backfield)
    const declared = cf > -0.5 || hyp(c.x - m.x, c.y - m.y) < 3.6 || !designedRun()
    const z = zone.get(m.i)
    if (designedRun() && declared) {
      // (not every fit is right: a backer who reads the flow a hair late, or trusts it too much, fills over the top
      // of the block and the back cuts behind him; the better his eyes, the rarer)
      if (misfit(m, c)) return
      pursue(m, c); return
    }
    // the fit: downhill to his gap as the ball flows, the force man outside it, the deep man waiting his turn
    const flow = c.x + c.vx * 0.5
    const out = Math.sign(laneX - ballX) || S
    const force = (m.role === 'cb' || m.role === 'nb' || m.role === 's') && (m.x - ballX) * out > 4 && (!z?.deep || (m.role === 'cb' && runCls === 'outside'))
    if (force) { go(m, flow + out * 3, fy(Math.max(1.2, cf + 2)), m.top * 0.9, true); m.look = c; return }
    // (the deep man: once he has run he comes downhill to fill the alley at seven or eight, he doesn't wait at twelve;
    // a safety in the box fits like a backer)
    if (z?.deep) { go(m, flow + clip(m.x - flow, -6, 6) * 0.5, fy(Math.max(9, fwd(m) - 1.5)), m.top * 0.75, true); m.look = c; return }
    if (m.role === 's') { go(m, clip(flow + m.gap * 0.5, flow - 6, flow + 6), fy(Math.max(4.5, Math.min(fwd(m), cf + 4))), m.top * 0.85, true); m.look = c; return }
    go(m, clip(flow + m.gap * 0.6, flow - 5, flow + 5), fy(designedRun() ? (m.fitD ??= clip(3.8 + gs() * 1.5, 1.5, 7)) : 2.8), m.top * (designedRun() ? 0.7 : 0.7), true); m.look = c
    void t
  }
  // the ball's up: the men who can get there go to the ball; the next ones go to the man catching it
  const playBall = (m, mine) => {
    const t = tNow
    if (!(ball.st === 'air' && ball.kind === 'pass')) return false
    const back = Math.cos(wrapA(m.a - Math.atan2(ball.y0 - m.y, ball.x0 - m.x))) < 0
    if (t < ball.t0 + m.react + (back ? (mine ? 0.12 : 0.3) : 0)) return false
    const ta = Math.max(0.05, ball.t1 - t), d = hyp(ball.x1 - m.x, ball.y1 - m.y)
    const tgt = M[ball.tgt]
    if (d / ta < m.top * 1.02 || d < 2.5) {
      // in front of the receiver, or through his hands from behind
      if (plan === 'hail') { const ua = Math.atan2(m.y - ball.y1, m.x - ball.x1) + ((m.i % 5) - 2) * 0.45; go(m, ball.x1 + Math.cos(ua) * 1.1, ball.y1 + Math.sin(ua) * 1.1, m.top, false) }      // (a jump ball: each man to his own side of it, shoulder to shoulder)
      else go(m, ball.x1 + (m.x - ball.x1) * (0.9 / Math.max(0.9, d)), ball.y1 + (m.y - ball.y1) * (0.9 / Math.max(0.9, d)), m.top, false)
      m.look = { x: ball.x, y: ball.y }; if (ta < 0.3 && d < 3) m.pose = 3
      return true
    }
    // (the rest rally to it once it's caught: they don't all break on a throw in front of somebody else)
    if (d > 12 && !mine) return false
    // he can't get there: the tackle, a step past the catch
    const k = ta + 0.35
    go(m, tgt.x + tgt.vx * k * 0.5 + (ball.x1 - tgt.x) * 0.5, tgt.y + tgt.vy * k * 0.5 + (ball.y1 - tgt.y) * 0.5 + dir * 1.2, m.top * (d > 12 ? 0.85 : 1), false); m.look = tgt
    return true
  }
  const manCover = (m, w) => {
    const t = tNow
    if (playBall(m, ball.tgt === w.i)) return
    // a blocker or a man who stayed in: eyes in the backfield, a step off him
    // (his man stayed in and the ball is up well away from him: he rallies toward where it's coming down)
    if ((w.job === 'pp' || w.job === 'stalk' || !w.wps) && ball.st === 'air' && ball.kind === 'pass' && tNow > ball.t0 + m.react && hyp(ball.x1 - m.x, ball.y1 - m.y) > 10) { go(m, ball.x1 + (m.x - ball.x1) * 0.5, ball.y1 + (m.y - ball.y1) * 0.5, m.top * 0.75, false); m.look = { x: ball.x, y: ball.y }; return }
    if (w.job === 'pp' || w.job === 'stalk' || !w.wps) { if (runAction && t < Math.max(m.biteEnd, m.keyT + 0.4)) go(m, w.x + (m.x - w.x) * 0.3, w.y + dir * 2.2, m.top * 0.6, true, 'shuf'); else go(m, w.x * 0.6 + qbm.x * 0.4, fy(Math.max(3.5, fwd(w) + 4)), 4, true, 'shuf'); m.look = M[passer]; return }
    // he sees his man a beat late: where he was, going the way he was
    // (the longer the down goes, the harder it is to stay on a man: a good route runner keeps working him, and a
    // crosser running away from him across the field gains a step at a time; the better cover man hangs on longer)
    const late = clip((t - SNAP - 2.0) / 1.2, 0, 1) * clip(0.6 + 0.35 * ((w.R.skill ?? 0) - (m.R.cover ?? 0)), 0.2, 1)
    const across = w.broke && Math.abs(w.vx) > Math.abs(w.vy) * 1.4 && hyp(w.vx, w.vy) > 5
    const lagF = Math.max(1, Math.round((m.react * 0.45 + late * (across ? 0.3 : 0.18)) / DT))
    const hist = HIST[w.i], hp = hist[Math.max(0, hist.length - lagF)] ?? { x: w.x, y: w.y, vx: 0, vy: 0 }
    const tau = m.react * 0.6 + 0.3 - late * (across ? 0.32 : 0.2)
    let px = hp.x + hp.vx * tau, py = hp.y + hp.vy * tau
    // the break: he's a beat behind it by the route against his feet (that's the separation), then he drives
    if (w.broke && m.brkAt == null) m.brkAt = w.brokeT + clip(0.03 + 0.2 * (w.R.skill - m.R.cover) + gs() * 0.09, 0.02, 0.6)
    if (w.broke && t < m.brkAt) { px = m.x + (m.hx ?? 0) * 3; py = m.y + (m.hy ?? dir) * 3; go(m, px, py, m.top * 0.8, false, m.mode); m.look = w; return }
    const inside = (ballX - w.x) > 0 ? 1 : -1
    const gapY = fwd(m) - fwd(w)
    const stem = !w.broke
    if (stem && m.cush0 > 3.2 && !m.turned) {
      // off: the backpedal, the cushion closing; when he's on his toes the hips open and he runs with him
      const cush = clip(m.cush0 - 2.0 * (t - SNAP), 1.8, 8)
      if (gapY < 2.4 + 0.25 * (hp.vy * dir) * 0.3 && (hp.vy * dir) > 4) m.turned = true
      else { go(m, px + inside * 1.1, fy(fwd({ y: py }) + cush), m.top, false, 'bp'); m.look = M[passer]; m.hx = 0; m.hy = dir; return }
    }
    // in phase: on his inside hip, a step over the top while he's still on the stem, underneath it after the break
    const over = stem ? (m.cush0 > 3.2 ? 1.5 : -0.9) : (hp.vy * dir > 3 ? -0.8 : 0.4)
    const tx = px + inside * (stem ? 1.3 : 1.1), ty = py + dir * over
    const sp = hyp(m.vx, m.vy) || 1; m.hx = m.vx / sp; m.hy = m.vy / sp
    go(m, tx, ty, m.top, hyp(tx - m.x, ty - m.y) < 1.5)
    m.look = w
  }
  const zoneCover = (m, z) => {
    const t = tNow
    const qb = M[passer]
    if (playBall(m, false)) return
    m.look = qb
    const tIn = t - SNAP
    if (z.deep) {
      // deeper than the deepest man in his area, splitting two of them, never letting one run by
      // (he reads the routes a beat late, and with two men going deep in his area, wide apart, he can't be over both:
      // he splits them, leaning to where the quarterback is looking, and the one he leans away from is the throw)
      let deepest = null, dd = -9, vt = []
      // (what he carries is what threatens him vertically: a man going across in front of him at fifteen isn't his, he
      // keeps his depth and lets the backers have him, and breaks on it when it's thrown)
      for (const k of routeRunners) { const w = M[k]; if (w.job !== 'route') continue; const p = seen(m, k, 0.45); if (p.x < z.x0 - 1 || p.x > z.x1 + 1) continue; const f2 = fwd(p); { const hs = HIST[k], h = hs[Math.max(0, hs.length - 1 - Math.round(m.react / DT))]; if (f2 < 18 && w.broke && h && h.vy * dir < 2.5) continue } if (f2 > 9) vt.push({ k, p }); if (f2 > dd) { dd = f2; deepest = p } }
      let lx = deepest && dd > 7 ? clip(deepest.x + (z.lx - deepest.x) * 0.25, z.x0 + 1, z.x1 - 1) : z.lx + (qb.x - z.lx) * 0.1
      if (vt.length >= 2) {
        vt.sort((a, b) => a.p.x - b.p.x)
        const A = vt[0], B = vt[vt.length - 1]
        if (Math.abs(B.p.x - A.p.x) > 7) {
          const eyeI = readOrder[readK % Math.max(1, readOrder.length)]
          const lean = eyeI === A.k ? 0.3 : eyeI === B.k ? 0.7 : 0.5
          const k2 = clip(lean + (z.lx - (A.p.x + B.p.x) / 2) * 0.02, 0.2, 0.8)
          lx = clip(A.p.x + (B.p.x - A.p.x) * k2, z.x0 + 1, z.x1 - 1)
          dd = Math.min(dd, Math.max(fwd(A.p), fwd(B.p)) - 1.5)
        }
      }
      const want = clip(Math.max(z.ld + Math.min(4, tIn * 1.5), deepest ? dd + 3 : 0), 0, Math.max(z.ld, yl + 5))
      const far = Math.abs(fwd(m) - want) + Math.abs(m.x - lx)
      // (a backpedal while the routes are in front of him; a man running by makes him turn and go)
      const threat = deepest && dd > fwd(m) - 3.5
      // (settled at his depth he stays alive on his feet, drifting with the quarterback's shoulders)
      const sway = far < 2 ? Math.sin(t * 1.7 + m.i) * 0.7 : 0
      go(m, lx + sway, fy(want), m.top, true, threat || far > 7 ? 'run' : 'bp')
      return
    }
    // underneath: open to his landmark (a hook or curl at ten or so, a flat at five to seven), eyes on the
    // quarterback. A man who comes into him he walls off from the ball side, but only to his depth: he doesn't run up
    // the field with him (the deep man has that), so a route that gets behind him and in front of the safeties is in a
    // window. With two in his area, one over the other (the high-low), he can't play both: he sinks under the high one
    // and drives on the low one, and where the quarterback's eyes are decides which he leans to. He takes a beat to
    // pick up a man who crosses into him from someone else's area.
    const lm = { x: z.lx, y: fy(Math.min(z.ld, Math.max(2, yl - 1))) }
    const capD = Math.max(2, Math.min(z.flat ? z.ld + 2 : z.ld + 1.8, yl - 0.5))
    let hi = null, lo = null, hd = -9, ld0 = 99, thr = null, td = z.rad, ti = -1
    for (const k of routeRunners) {
      const w = M[k]; if (w.job !== 'route') continue
      const p = seen(m, k, 0.4)
      const d = hyp(p.x - lm.x, (p.y - lm.y) * 0.8), f2 = fwd(p)
      if (d >= z.rad + 1.5 || f2 <= (z.flat ? 1.5 : 2.2) || f2 >= capD + 9) continue
      if (d < td) { td = d; thr = p; ti = k }
      if (f2 > hd) { hd = f2; hi = p }
      if (f2 < ld0) { ld0 = f2; lo = p }
    }
    // (the pick-up: he stays with the man he has for a beat before he's onto the next one)
    if (ti >= 0 && m.zt !== ti) { if (m.zt == null || m.zt < 0 || tNow - (m.ztT ?? 0) > m.react + 0.2) { m.zt = ti; m.ztT = tNow } else { const p = M[m.zt]; if (p.job === 'route') { thr = seen(m, m.zt, 0.4) } } }
    else if (ti < 0) m.zt = -1
    if (thr && tIn > 0.7) {
      const ux = thr.x - qb.x, uy = thr.y - qb.y, L = hyp(ux, uy) || 1
      let gx = clip(thr.x - (ux / L) * 2.2, lm.x - z.rad, lm.x + z.rad)
      let gy = thr.y - (uy / L) * 2.8
      // (his eyes are on the quarterback: where those go, he drifts, and a quarterback who holds a look on one side
      // moves him off the other)
      { const eyeI = readOrder[readK % Math.max(1, readOrder.length)], eye = eyeI != null ? M[eyeI] : null
        if (eye && eyeI !== ti && tIn > 1.4) { const pull = clip(0.2 + 0.1 * (Q.vi ?? 0) - 0.08 * (m.R.zone ?? 0), 0.05, 0.35) * clip((tIn - 1.4) / 0.8, 0, 1); gx = clip(gx + (eye.x - gx) * pull, lm.x - z.rad - 2, lm.x + z.rad + 2) } }
      // the high-low: two in his area a level apart, he plays the window between them, leaning to the eyes
      if (hi && lo && fwd(hi) - fwd(lo) > 4 && !z.flat) {
        const eyeI = readOrder[readK], eye = eyeI != null ? M[eyeI] : null
        const lean = eye ? (hyp(eye.x - hi.x, eye.y - hi.y) < 3 ? 0.75 : hyp(eye.x - lo.x, eye.y - lo.y) < 3 ? 0.25 : 0.55) : 0.55
        const k2 = clip(lean + (m.R.zone ?? 0) * 0.05, 0.15, 0.85)
        gx = clip(lo.x + (hi.x - lo.x) * k2, lm.x - z.rad, lm.x + z.rad); gy = fy(fwd(lo) + (fwd(hi) - fwd(lo)) * k2 - 1.2)
      }
      // (only to his depth: he walls, he doesn't carry)
      gy = fy(clip(fwd({ y: gy }), z.flat ? 2.5 : 3, capD))
      const far = hyp(gx - m.x, gy - m.y)
      go(m, gx, gy, m.top * 0.95, true, far > 4 ? 'run' : 'shuf')
    } else {
      const eye = readOrder[readK] != null ? M[readOrder[readK]] : null
      const sh = eye ? clip((eye.x - lm.x) * (0.14 + 0.1 * m.R.zone) * (1 - 0.5 * Math.max(0, Q.vi)), -3, 3) : 0
      const far = hyp(lm.x + sh - m.x, lm.y - m.y)
      // (nobody in his zone: he stays alive on his feet, sliding with the quarterback's shoulders)
      const sway = Math.sin(t * 2.3 + m.i) * 0.9 + clip((qb.x - lm.x) * 0.08, -1, 1)
      go(m, lm.x + sh + sway, lm.y + dir * (z.flat ? Math.min(3, tIn) : 0), m.top * 0.85, true, far > 5 ? 'run' : 'bp')
    }
  }

  // ── the quarterback's clock and his decisions ──
  const predictReady = (j, tau) => { const m = M[j]; return m.ran + hyp(m.vx, m.vy) * tau >= (m.rdy ?? rdyOf(m.rname)) - 0.5 }
  // a lane up through the line: nobody, blocked or not, in the way between him and a couple of yards past it
  const laneUp = p => [0, -1.5, 1.5, -3, 3].some(ox => laneAt(p, ox))
  const laneAt = (p, ox) => { for (const f of [fwd(p) + 2.5, -1, 1.5]) { if (f < fwd(p)) continue; const q = { x: p.x + ox * clip((f - fwd(p)) / 3, 0, 1), y: fy(f) }; for (const k of DEF) { const dm = M[k]; if (dm.dn > tNow) continue; if (hyp(dm.x - q.x, (dm.y - q.y) * 1.2) < (dm.eng ? 1.8 : 2.8)) return false } for (const k of OL) { const om = M[k]; if (bodyD(om.x - q.x, om.y - q.y) < 1.25) return false } } return true }      // (his own linemen are bodies in the way too)
  // where a quarterback on the move can get to: each line out of where he is (straight up through the pocket, up through
  // a gap, out to either side), run the way he runs (up to speed from what he has), against how soon each man can be
  // there (his reaction, the ground, the speed he has to build toward it; a man on a block has to get off it first, and
  // a coverage man with his back turned has to see it). On each line, how far up the field he gets before somebody has
  // him (a man locked on a block or one of his own linemen in the way is a wall: that's as far as that line goes), and
  // how much room he has getting there. He takes the line that gets him furthest.
  const laneScan = p => {
    if (p.lsT === tNow) return p.ls
    const top = p.fled ? p.top : p.top * 1.1, acc = p.fled ? p.acc : p.acc * 2.3, f0 = fwd(p)
    // how soon the nearest man who can get there is at a spot t seconds from now (wall: he can't get through it)
    const threat = (px, py, t) => {
      let mk = 9, mke = 9
      for (const d of DEF) {
        const dm = M[d]
        if (dm.dn > tNow + t) continue
        const gx = px - dm.x, gy = py - dm.y, gl = hyp(gx, gy) || 1
        // (a man locked on a block is a wall; going by him within an arm's length is a chance he gets off it and
        // gets a hand on him)
        if (dm.eng) { if (gl < 1.3) return null; if (gl < 2) mke = Math.min(mke, 0.08 + (gl - 1.3) * 0.5); continue }
        const dd = Math.max(0, gl - 1.1), vp = (dm.vx * gx + dm.vy * gy) / gl
        let tk = dm.react * 0.6 + dd / (dm.top * 0.95) + Math.min(dd / 4, 1) * 0.32 * (dm.top - clip(vp, -2, dm.top)) / dm.acc + (dm.stun > tNow ? dm.stun - tNow : 0)
        // (the coverage: backs turned, eyes on the receivers, until he takes off and they see it)
        if (!rush.has(d) && fwd(dm) > 2) tk += qbState === 'scramble' ? Math.max(0, scrT + 0.6 + dm.react - tNow) : 0.45
        mk = Math.min(mk, tk - t)
      }
      if (t < 0.8) for (const o of OL) { const om = M[o]; if (!om.eng && bodyD(om.x - px, om.y - py) < 1.05) return null }
      return { mk, mke }
    }
    const list = []
    // (straight from where he is, or a slide of a step or two to a gap first and up through it)
    // (or out wide of the tackle and up: the way most of them get out)
    for (const ox of [0, -2.4, 2.4, -4.6, 4.6, -7, 7]) {
      let x0 = p.x, t0 = 0, v0 = null, mg0 = 9
      if (ox) {
        x0 = p.x + ox; t0 = Math.abs(ox) / (Math.abs(ox) > 5 ? 5.6 : 4.6)
        if (x0 < 3 || x0 > W - 3) continue
        const th1 = threat(p.x + ox / 2, p.y, t0 / 2), th = th1 && threat(x0, p.y, t0); if (!th || th.mk < 0.05 || th1.mk < 0.05) continue
        mg0 = Math.min(th.mk, th.mke, th1.mk, th1.mke); v0 = Math.abs(ox) > 5 ? 3.5 : 2.2
      }
      for (let hi = ox ? -4 : -7; hi <= (ox ? 4 : 7); hi++) {
        const h = hi * 0.2, ux = Math.sin(h) * dir, uy = Math.cos(h) * dir
        let v = v0 ?? Math.max(0, p.vx * ux + p.vy * uy), px = x0, py = p.y, t = t0, reach = f0, mg = mg0, at = f0
        for (let k = 0; k < 10; k++) {
          const dt = 0.18; t += dt
          v = Math.min(top, v + acc * (1 - 0.72 * Math.min(1, v / top)) * dt)
          px += ux * v * dt; py += uy * v * dt
          if (px < 1.2 || px > W - 1.2) break
          const th = threat(px, py, t)
          if (!th) break
          // (the room he has: up to the line and a step past it, where it counts)
          if (at < 1) mg = Math.min(mg, th.mk, th.mke)
          if (th.mk < -0.12) break
          at = fwd({ y: py }); reach = Math.max(reach, at)
        }
        list.push({ h, ux, uy, wx: ox ? x0 : null, reach, mg, sc: Math.min(reach, f0 + 16) + 0.9 * clip(mg, -1, 1) - 0.15 * Math.abs(h) - 0.1 * Math.abs(ox) })
      }
    }
    let best = list[0]; for (const e of list) if (e.sc > best.sc) best = e
    p.lsT = tNow; p.ls = { best, list }
    return p.ls
  }
  let scrT = -9
  const startScramble = (p, why) => { res.scrWhy ??= why; if ((why === 'flee' || why === 'hot' || why === 'feel' || why === 'missed' || why === 'cover')) p.escLat = true; qbState = 'scramble'; carrier = passer; everEscaped = true; windup = null; res.scrAt = +(tNow - SNAP).toFixed(1); if (!p.fled) { p.fled = true; scrT = tNow; p.top *= 1.1; p.acc *= 2.3 } if (globalThis.__SCR && !res.scrD) res.scrD = { f0: +fwd(p).toFixed(1), t0: tNow, lat: 0, up: false } }
  const wind = (j, t, how = '?') => { res.how = how; windup = { j, at: t + (dOf(M[j].rname) >= 15 ? 0.24 : 0.17) * (passer === QB ? 1 - 0.15 * Q.arm : 1.3), kind: 'pass' } }
  const decide = () => {
    const t = tNow
    if (whistle >= 0) return
    if (kickPlan) return kickDecide()
    if (ball.st === 'held' && ball.h === -1 && t >= SNAP) { toss(-1, snapTo, plan === 'direct' ? 0.34 : plan === 'sneak' ? 0.1 : 0.2, 0.08) }
    if (plan === 'sneak' || ball.st !== 'held') return
    const h = ball.h
    if (plan === 'spike') { if (h === QB && t > SNAP + 0.42) { Object.assign(ball, { st: 'air', kind: 'away', x0: qbm.x, y0: qbm.y, z0: 1.6, x1: qbm.x + 0.4, y1: qbm.y + dir * 1.3, z1: 0, t0: t, t1: t + 0.16, tgt: -1, tried: new Set(), arc: 0, x: qbm.x, y: qbm.y, z: 1.6 }); qbm.pose = 2; qbm.poseT = t + 0.35; thrownAt = t } return }
    if (plan === 'kneel') { if (h === QB && t > SNAP + 0.5) { carrier = QB; qbm.dn = 99; blowDead('kneel') } return }
    if (plan === 'fg') {
      // the hold, the kick: up between the uprights or not, as the engine's kick went
      const k = M[KICK]
      if (h === QB && k && t > SNAP + 0.95 && hyp(k.x - qbm.x, k.y - qbm.y) < 1.6) {
        const fg = o.fg ?? { good: true }
        const tx = fg.good ? MID + (r() - 0.5) * 2.4 : fg.miss === 'short' ? MID + (r() - 0.5) * 6 : MID + (/left/.test(fg.miss ?? '') === (dir > 0) ? -1 : 1) * (4.4 + r() * 2.5)
        const ty = fg.miss === 'short' ? goalY + dir * (4 + r() * 3) : goalY + dir * 13
        const D = hyp(tx - qbm.x, ty - qbm.y), Tf = clip(D / 24, 1.3, 2.6)
        Object.assign(ball, { st: 'air', kind: 'kick', x0: qbm.x, y0: qbm.y, z0: 0.2, x1: tx, y1: ty, z1: fg.miss === 'short' ? 0 : 3.6, t0: t, t1: t + Tf, tgt: -1, tried: new Set(), arc: 1.15, x: qbm.x, y: qbm.y, z: 0.2 })
        kicked = true; thrownAt = t; k.pose = 2; k.poseT = t + 0.4
      }
      return
    }
    // handoffs and pitches
    if (h === QB && isRun && carrierPlan !== QB && plan !== 'direct') {
      const c = M[carrierPlan]
      // (the toss: pitched out in front of him once he's coming across, so he catches it on the run toward the edge)
      if (runCls === 'outside' && plan === 'run' && !handedOff && t >= SNAP + 0.42 && ((c.x - qbm.x) * S > -0.6 || t >= SNAP + 0.72)) { handedOff = true; toss(QB, carrierPlan, 0.4, 0.35); qbm.pose = 2; qbm.poseT = t + 0.3; return }
      if (runCls !== 'outside' && plan !== 'reverse' && t > SNAP + 0.4 && !handedOff && ((hyp(c.x - qbm.x, c.y - qbm.y) < 2.5 && hyp(c.vx, c.vy) > 2.5) || t > SNAP + 0.95)) { handedOff = true; ball.h = carrierPlan; return }
      // the end-around: the receiver comes behind him for it (a short pitch if he's late getting there)
      if (plan === 'reverse' && t > SNAP + 0.2 && !handedOff) { const dd = hyp(c.x - qbm.x, c.y - qbm.y); if (dd < 2.2) { handedOff = true; ball.h = carrierPlan; carrier = carrierPlan } else if (t > SNAP + 1.5 && dd < 9) { handedOff = true; toss(QB, carrierPlan, Math.max(0.28, dd / 20), 0.3) } return }
      return
    }
    if (plan === 'reverse' && h === RB && handedOff) { const c = M[carrierPlan]; if (hyp(c.x - M[RB].x, c.y - M[RB].y) < 2.4) { ball.h = carrierPlan; carrier = carrierPlan; runAction = true } else if (t > SNAP + 2.3) carrier = RB; return }
    if (isRun && h === carrierPlan && carrier < 0) { if (h !== QB || t > SNAP + 0.3) carrier = h; return }
    // the RPO: his read at the mesh is the conflict defender
    if (plan === 'rpo' && rpoPull == null && h === QB && t > SNAP + 0.62) {
      const cands = [...LB, ...NB]
      const cf = cands.sort((a, b) => hyp(M[a].x - M[rpoMan].x, M[a].y - M[rpoMan].y) - hyp(M[b].x - M[rpoMan].x, M[b].y - M[rpoMan].y))[0]
      const crash = cf != null ? -(M[cf].vy * dir) > 0.6 || rush.has(cf) : def === 'load'
      rpoPull = r() < (q.read ?? 0.8) ? crash : !crash
      if (!rpoPull) { ball.h = RB; carrier = RB; handedOff = true; return }
      runAction = false; readOrder = [rpoMan]
      return
    }
    if (plan === 'rpo' && rpoPull === true && h === QB) { if (!windup && (ready(rpoMan) || t > SNAP + 1.3 || windowOf(rpoMan).m > 0.1)) wind(rpoMan, t - 0.05); else if (windup && t >= windup.at) { throwBall(windup.j); windup = null } return }
    if (plan === 'flea') {
      if (h === QB && !handedOff && t > SNAP + 0.6) { handedOff = true; ball.h = RB; return }
      if (h === RB && t > SNAP + 1.15) { toss(RB, QB, 0.34, 0.5); return }
      if (h === RB) return
    }
    if (plan === 'wrpass' && passer === QB) {
      const wr = ELIG.filter(i => M[i].role === 'wr').sort((a, b) => Math.abs(M[a].x - qbm.x) - Math.abs(M[b].x - qbm.x))[0]
      if (h === QB && t > SNAP + 0.5) { passer = wr; M[wr].rname = null; M[wr].job = 'passer'; M[wr].wps = null; toss(QB, wr, Math.max(0.42, hyp(M[wr].x - qbm.x, M[wr].y - qbm.y) / 20), 0.3); readOrder = ELIG.filter(i => i !== wr && M[i].rname) }
      return
    }
    if (plan === 'wrpass' && h !== passer) return
    // ── a dropback ──
    const p = M[passer]
    if (h !== passer || carrier >= 0) return
    // the rush he feels: how soon the nearest man who's free (or driving his blocker into his lap) gets to him
    pressT = 9; pressFrom = null
    // (the pressure a charting service would credit: a rusher within a couple of yards of him, or driving his blocker
    // into his lap, while he still has it; a stat only, the quarterback acts on what he feels below)
    if (!res.pr2 && fwd(p) < 0) for (const d of rush) { const dm = M[d]; if (dm.dn > t) continue; const dd = hyp(dm.x - p.x, dm.y - p.y); if (dd < (dm.eng ? 1.6 : 2.2)) { res.pr2 = +(t - SNAP).toFixed(2); break } }
    for (const d of DEF) {
      const dm = M[d]
      if (dm.dn > t || (!rush.has(d) && fwd(dm) > 3)) continue
      const dd = hyp(dm.x - p.x, dm.y - p.y)
      if (dd > 9) continue
      // (he doesn't feel every one of them: the man he never saw is the one who gets him)
      if (!dm.eng && dm.seen == null) dm.seen = r() < 0.42 + 0.3 * Q.pp
      if (!dm.eng && dm.seen === false && dd > 2.2) continue
      // (a rusher with a blocker still in front of him isn't one he feels yet)
      if (!dm.eng && !dm.won && dm.blk != null && free(M[dm.blk]) && t < SNAP + 1.2 && dd > 3.5) continue
      const eta = dm.eng ? (dd < 2.4 ? 0.45 + (dd - 1.2) * 0.3 : 9) : Math.max(0, dd - 1.2) / Math.max(4, dm.top * 0.9) + (dm.stun > t ? dm.stun - t : 0)
      if (eta < pressT) { pressT = eta; pressFrom = dm }
    }
    if (pressT < 0.55 && !res.press && globalThis.__PROT && pressFrom) { const dm = pressFrom, bl = dm.blk != null ? M[dm.blk] : null; res.__prot = { t: +(t - SNAP).toFixed(2), k: dm.eng ? 'lap' : dm.won ? 'beat' : bl ? 'loose' : 'free', rr: dm.role + (dm.edge ? 'E' : ''), br: bl ? bl.role : '-', nr: rush.size, cov, setT: +(setAt - SNAP).toFixed(2), drop: dropTo, inDrop: t < setAt ? 1 : 0, rb: M[RB]?.job ?? '-' } }
    if (pressT < 0.55) res.press = true
    if (windup) { if (t >= windup.at) { if (windup.away) throwAway(windup.why ?? 'pocket'); else throwBall(windup.j, windup.kind); windup = null } return }
    const startT = plan === 'flea' ? SNAP + 1.6 : plan === 'wrpass' ? SNAP + 1.05 : plan === 'screen' ? SNAP + 1.45 : boot ? SNAP + 1.5 : quickCall ? setAt - 0.05 : Math.max(setAt, SNAP + 1.25)
    const el = t - SNAP
    if (globalThis.__WIN && plan === 'pass' && forced < 0 && !boot && Math.round(t / DT) % 3 === 0) for (const k of routeRunners) { if (M[k].job !== 'route') continue; const w = windowOf(k, false); (res.__win ??= []).push([+el.toFixed(2), M[k].rname, +w.m.toFixed(2), ready(k) ? 1 : 0, +fwd(w.aim).toFixed(1), readOrder.indexOf(k), readK, +pressT.toFixed(2), w.by >= 0 ? (M[w.by].job === 'man' ? 'man' : M[w.by].job === 'zone' ? (zone.get(w.by)?.deep ? 'deepZ' : 'underZ') : M[w.by].job) + (w.byL ? 'L' : '') + (man.get(w.by) === k ? '*' : '') : '-', cov, w.by >= 0 ? +hyp(M[w.by].x - M[k].x, M[w.by].y - M[k].y).toFixed(1) : -1, +hyp(w.aim.x - M[k].x, w.aim.y - M[k].y).toFixed(1), M[k].sat ? 1 : 0, +w.Tf.toFixed(2)]) }
    // (pressure takes a beat to register: the rusher he sees late is on him before he can do anything about it)
    if (pressT < 0.55) { if (pressSince < 0) pressSince = t } else pressSince = -1
    // the pocket has broken (a rusher is loose, still a few steps off) and there's a way out: a quarterback with
    // legs leaves now, with room to get going, not when the man is on him
    // (but a man coming free is what the hot throw is for: with someone open right now the ball comes out first)
    if (pressFrom && !pressFrom.eng && pressT > 0.42 && pressT < 1.05 && !pressFrom.flee && t > SNAP + 1.3 && plan === 'pass' && !boot) {
      pressFrom.flee = true
      // (the hot throw: the first man in his progression who's open now, the sight route before the back; not just
      // whoever is most open, which is always the back in the flat)
      if (forced < 0 && pressT < 0.7 && (pressFrom.won || pressFrom.blk == null || !free(M[pressFrom.blk])) && r() < 0.3 + 0.3 * Q.pr) { let best = -1, bm = 0.15; for (const k of readOrder) { if (!(ready(k) || predictReady(k, 0.15)) || M[k].job !== 'route') continue; const w = windowOf(k, readBlind); if (w.m > bm && w.d <= tooFar) { bm = w.m; best = k; break } } if (best >= 0) { wind(best, t, 'flee-hot'); windup.at += 0.04; return } }
      { const L = laneScan(p).best; if (L.reach > 0 && L.mg > -0.05 && r() < (forced >= 0 ? 0.3 : (TU.fl ?? 0.5)) + 0.3 * Q.legs + 0.1 * Q.pm) { p.lane = L; startScramble(p, 'flee'); return } }
      feelIt(p)
    }
    const pressured = pressT < 0.55 && t - pressSince > 0.2 - 0.1 * Q.pp
    // (a quick call is a rhythm throw: the ball comes out as the back foot hits on the three-step drop)
    if (t < startT + (quickCall || plan === 'screen' ? 0.02 : 0.45) && pressT > 0.4) return
    if (plan === 'hail') { if (el > 3.0 || pressured) { const j = ELIG.filter(i => M[i].rname === 'hail').sort((a, b) => fwd(M[b]) - fwd(M[a]))[0]; if (j != null) wind(j, t); else throwAway() } return }
    if (plan === 'screen') { const j = RB >= 0 ? RB : ELIG[0]; if (ready(j) || pressured) wind(j, t); return }
    // the man the player picked: when his route is there (or the rush makes it now)
    if (forced >= 0) {
      // in rhythm when the route is there; with a rusher coming he can let it go early (a worse ball), or he has to
      // deal with the man: there's no throw with one a step away
      // his man isn't there yet and the middle of the field has emptied out: a quarterback with legs goes
      if (!ready(forced) && el > 2.3 && t - feelT > 0.22 && pressT > 0.7 && nearest(p, DEF).d > 4) { feelT = t; const L = laneScan(p).best; if (L.reach > 2 && L.mg > 0.05 && r() < 0.45 + 0.25 * Q.legs) { p.lane = L; startScramble(p, 'forced'); return } }
      if (ready(forced) || el > 4.2) wind(forced, t)
      else if (pressured && pressT > 0.3 && el > 1.5 && t - feelT > 0.2 && r() < 0.25) { feelT = t; wind(forced, t); windup.at += 0.08 }
      else if (pressured) feelIt(p)
      return
    }
    // the progression: first read to the checkdown, each read on the concept's clock
    // He reads it the way it's drawn up: the first read as his back foot hits at the top of the drop, the second as
    // that one's gone, then the third, then the back. On each one he weighs the throw (how open, how deep, what it does
    // for the down) against what he still expects the play to give him; early in the down that's a lot, so a man who
    // is barely open on a short route isn't enough, and a window that is opening (a man coming out of his break, a
    // backer sinking under the high route) is one he waits a beat for. The longer it goes, and the closer the rush,
    // the less he asks for, until the back is a good throw. Pressure: hot, the checkdown, or his legs.
    if (!readOrder.length) readOrder = progression()
    if (readT0 === 0) { readT0 = t; readNoise = gs() * 0.16 * (1 - 0.45 * Q.pr); readBlind = r() < 0.2 - 0.14 * Q.vi }
    const readDur = quickCall ? clip(0.42 - 0.12 * Q.pr, 0.3, 0.6) : clip(0.62 - 0.16 * Q.pr, 0.42, 0.85)
    const nR = readOrder.length
    if (!nR) { if (pressured) feelIt(p); return }
    const j = readOrder[readK % nR]
    const second = readK >= nR
    if (globalThis.__QBT && Math.round(el / DT) % 6 === 0) (res.__qbt ??= []).push([+el.toFixed(2), readK, M[j]?.rname, +pressT.toFixed(2), ready(j) ? 1 : 0, +windowOf(j, false).m.toFixed(2), pressured ? 'P' : '', ...readOrder.map(k => M[k].rname + ':' + (ready(k) ? windowOf(k, false).m.toFixed(1) : '-'))])
    const sticks = (o.down ?? 1) >= 3 && ytg >= 3 && ytg < yl
    // (his drop and the hitch at the top of it: the ball doesn't come out before his feet are set, rhythm throw or not)
    // (the quick game: the three-step drop and the hitch, the ball out a bit under two seconds in)
    const QG = 1.7
    const gateEl = quickCall ? QG : dOf(M[readOrder[0]].rname) >= 17 ? 0 : 2.3
    // (off play-action the fake has done its work and the first read comes as he turns his head around: it's a
    // one-look throw, and what he asks for comes down faster)
    const top = Math.max(gateEl, setAt - SNAP - (pa ? 0.45 : 0))
    // what he still expects from the play: high at the top of the drop, coming down a read at a time, all the way down
    // with a man in his face
    const into = Math.max(0, el - top)
    const asp0 = (quickCall ? 8.5 : pa ? 9.5 : cls === 'deep' ? 11 : 11.5) * (sticks ? 1 + (TU.sa ?? 0) * Math.min(ytg, 15) : 1) - into * (pa ? 2 : 0.85) - (pressured ? 1.6 : pressT < 0.9 ? 0.6 : 0)
    // (he doesn't throw into a covered man just because the clock in his head says so: with nobody open he keeps
    // looking, and what happens then is the rush's)
    // (with the rush on him what he weighs a throw against is the sack or the ball in the seats: the open checkdown is a
    // good play then)
    const asp = pressured ? Math.max(Math.min(asp0, 4.6), 2.8) : Math.max(asp0, 4.2)
    // (a quick call is the quick game: what he takes in rhythm is the short man open; a route down the field on it is
    // there if it's open, not a ball he forces in on the clock of a three-step drop)
    const aspOf = k => (quickCall && dOf(M[k].rname) <= 9 && M[k].role !== 'rb' ? Math.min(asp, 5.6) : asp) + (quickCall && dOf(M[k].rname) > 9 ? 3.5 : 0)
    // (a break route is thrown on time: the ball comes out as he gets to the top of his stem, before the break, so it's
    // there as he comes out of it; the man in the hook never gets the beat it would take to wall it)
    if ((ready(j) || predictReady(j, ANTIC.has(M[j].rname) ? 0.45 : 0.2)) && M[j].job === 'route' && (pressured || el > (quickCall ? QG : dOf(M[j].rname) >= 17 ? 0 : 2.3))) {
      const w = windowOf(j, readBlind)
      const v = evOf(j, w) + readNoise * 5
      // (a window opening: give it the beat it needs, unless the rush says now)
      const prev = M[j].evP ?? v; M[j].evP = v
      const rising = v - prev > 0.08 && w.m < 0.3 && !pressured && pressT > 1.0
      // a shot play is a shot: one-on-one down the field he lets it go and lets his man make a play
      const shot = (cls === 'deep' || plan === 'flea') && dOf(M[j].rname) >= 17 && !second && w.nc <= 1 && w.m > (TU.shot ?? 0)
      // (into the end zone, one on one: he puts it where only his man can get it and lets him make the play)
      const fade = yl <= 12 && dOf(M[j].rname) >= yl && M[j].role !== 'rb' && w.nc <= 1 && w.m > -0.35
      // (under pressure he needs the man open: the short one he can put on him in a crowd, the one down the field he can't)
      const okP = !pressured || w.m + readNoise * 0.5 > (fwd(w.aim) < 7 ? -0.1 : 0.15)
      // (and the clear-out on a quick call has to be clear of everybody: he isn't holding a three-step drop to throw a
      // fifty-fifty ball down the sideline)
      const clearOut = !quickCall || dOf(M[j].rname) <= 9 || fade || w.m > (TU.qd ?? 0.3)
      if (w.d <= tooFar && okP && clearOut && (shot || fade || v >= aspOf(j)) && !(rising && !shot && into < readDur * 2)) { wind(j, t, shot ? 'shot' : fade ? 'fade' : 'read' + readK); return }
    }
    if (pressured) {
      // hot: the best man open right now (with the man a step away there's no throw to make: he ducks it, runs, or
      // goes down)
      // (the most he can get from the men open right now, not just whoever is most open: a back still behind the line
      // is a loss, and he'd rather put it away)
      let best = -1, bv = asp
      if (pressT > (TU.hp ?? 0.15)) for (const k of readOrder) { if (!(ready(k) || predictReady(k, 0.2)) || M[k].job !== 'route') continue; const w = windowOf(k, readBlind); if (w.m + readNoise * 0.5 <= (fwd(w.aim) < 7 ? -0.1 : 0.15)) continue; const v = evOf(k, w, !TU.hotc) - aspOf(k) + asp; if (v > bv) { bv = v; best = k } }
      // (his eyes were somewhere else: getting them and his feet to the hot man takes a beat, less for a quick processor;
      // the man he was already looking at comes out at once)
      // (but finding him with a man coming at him is not a given: the one he was looking at he can let go now; anyone else
      // he has to get his eyes to with the rush in his face, and an ordinary quarterback doesn't always; the better
      // processor and the calmer one in the pocket do more often, and the longer he lives in it the likelier he sees him)
      let missed = false
      if (best >= 0 && best !== j && el > (TU.hot ?? 3.0)) { if (hotSeen == null || t - hotSeenT > 0.4) { hotSeenT = t; hotSeen = r() < 0.5 + 0.2 * Q.pr + 0.12 * Q.pp } if (!hotSeen) { best = -1; missed = true } }
      if (best >= 0) { wind(best, t, 'hot'); windup.at += 0.08; return }
      // (fourth down and the rush is there: going down with it ends the drive as surely as the ball in the seats, so he
      // puts it up for the man past the sticks with the best chance, the way a quarterback does with the game on it)
      if (o.down === 4 && ytg < yl && pressT < (TU.h4p ?? 0.35) && el > 1.4 && !TU.noh4) {
        let b4 = -1, m4 = TU.h4m ?? -0.45
        for (const k of readOrder) { if (!(ready(k) || predictReady(k, 0.2)) || M[k].job !== 'route') continue; const w = windowOf(k, false); if (fwd(w.aim) + 1 >= ytg && w.m > m4 && w.d <= tooFar) { m4 = w.m; b4 = k } }
        if (b4 >= 0) { wind(b4, t, 'heave4'); return }
      }
      // (a man open he hasn't found isn't a reason to put it in the seats: he's dealing with the rush, eyes still downfield)
      if (missed) { feelIt(p, true); return }
      // nobody, the play long dead and they're on him: it goes into the seats, or he goes down with it
      if (el > (TU.awt ?? 2.6) && t - feelT > 0.2) { feelT = t; if (r() < ((TU.aw ?? 0.24) + 0.1 * Q.pr + (wantOut ? 0.12 : 0)) * moneyDown) { windup = { away: true, at: t + 0.14 }; return } }
      // (kept for the progression) a lane and the legs to use it: some quarterbacks are gone before they look for the hot man
      if (t - feelT > 0.22 && pressT < 0.5 && t - lookT > 0.15) { lookT = t; const L = laneScan(p).best; if (L.reach > 0 && L.mg > -0.05) { if (r() < 0.5 + 0.35 * Q.legs) { feelT = t; p.lane = L; startScramble(p, 'hot'); return } } }
      feelIt(p)
      return
    }
    // (his eyes stay on the first read until his feet are set at the top of the drop: the read's clock starts when he
    // can throw it, not while he's still getting back)
    if (readK === 0 && el < top) readT0 = t
    // (a read whose man is still coming out of his break gets the rest of its beat)
    const jm = M[readOrder[readK % nR]]
    const hold = jm && jm.job === 'route' && !ready(jm.i) && predictReady(jm.i, 0.3) ? 0.2 : 0
    // (off play-action the first look is a timing throw: there at the top of the drop or he's gone from it, he doesn't
    // stand and wait on a man still running his stem)
    const look0 = pa && readK === 0
    if (look0 ? t - readT0 > (TU.pa0 ?? 0.6) : t - readT0 > readDur + hold && (ready(j) || t - readT0 > readDur + 0.4)) { readK++; readT0 = t; readNoise = gs() * 0.16 * (1 - 0.45 * Q.pr); readBlind = r() < 0.2 - 0.14 * Q.vi }
    // through his reads: the best of what's there, as he gets back to it
    if (second) {
      let best = -1, bv = -9
      for (const k of readOrder) { if (!ready(k) || M[k].job !== 'route') continue; const w = windowOf(k, readBlind); const v = evOf(k, w) - aspOf(k) + asp; if (v > bv && w.d <= tooFar) { bv = v; best = k } }
      if (best >= 0 && bv >= asp + 0.6) { wind(best, t, 'second'); return }
    }
    // nothing there and grass in front of him, the middle emptied out by the coverage: a quarterback with legs takes it
    if (el > 2.7 && (readK >= 2 || el > 3.1) && pressT > 0.5 && t - feelT > 0.22 && t - lookT > 0.2 && nearest(p, DEF).d > 2.2) { lookT = t; const L = laneScan(p).best; if (globalThis.__LS) globalThis.__LS.push([L.reach, L.mg]); if (L.reach > 3 && L.mg > 0 && r() < (TU.sr0 ?? 0.4) + (TU.sr1 ?? 0.3) * Q.legs) { p.lane = L; startScramble(p, 'reads'); return } }
    // (the coverage has held: nobody he likes, the pocket starting to go and a way out of it to the side; a
    // quarterback with legs doesn't wait for the sack)
    if (el > 3.2 && pressT > 0.45 && t - feelT > 0.22 && t - lookT > 0.2) { lookT = t; const L = laneScan(p).best; if (L.reach > 0.5 && L.mg > 0 && r() < 0.45 + 0.3 * Q.legs) { p.lane = L; startScramble(p, 'cover'); return } }
    // through his reads and the clock in his head has gone off: the best of what's there, his legs, or put it away
    // (the quick game and the play-action are over sooner: he takes what's there and gets on to the next snap)
    const clockT = (sticks && TU.skc ? (TU.ck ?? 3.6) : quickCall ? (TU.ckq ?? 2.9) : pa ? (TU.ckp ?? 3.0) : (TU.ck ?? 3.6)) + 0.3 * Q.pp
    if (el > clockT && t - feelT > 0.2) {
      feelT = t
      // (the most open man, but on a money down the man past the sticks first: a completion short of them on third or
      // fourth down is a punt or the ball over on downs)
      // (on fourth down there's no throwing it away: the drive is over either way, so the best chance he has goes up)
      let best = -1, bm = sticks && o.down === 4 ? -9 : -0.04
      for (const k of readOrder) { if (!ready(k) || M[k].job !== 'route') continue; const w = windowOf(k, false), short = sticks && fwd(w.aim) + 1 < ytg ? (o.down === 4 ? (TU.sk4 ?? 0.35) : (TU.sk3 ?? 0.15)) : 0; if (w.m - short > bm && w.d <= tooFar) { bm = w.m - short; best = k } }
      if (best >= 0) { wind(best, t, 'clock'); return }
      // (nothing there and the clock in his head long gone: his legs if there's a lane, or it goes away)
      if (el > Math.min(4.0, clockT + (TU.cka ?? 0.5))) {
        const L = laneScan(p).best
        if (L.reach > 0 && L.mg > 0 && r() < 0.8 + 0.2 * Q.legs) { p.lane = L; startScramble(p, 'clock') }
        else if (r() < (0.45 + 0.2 * Q.pr) * (o.down === 4 && ytg < yl ? 0.25 : 1.6)) windup = { away: true, at: t + 0.14, why: 'clock' }
      }
    }
  }
  // what a throw is worth to him: how likely it's caught (how open he is, how far it goes), the yards it gets with
  // what he can do after it, the risk of a pick in a tight window, and what it does for the down (short of the sticks
  // on third down, or in the middle with the clock to stop, it's worth less; with the rush on him (hot) he takes what's
  // there: a catch with the clock running beats the sack)
  const evOf = (k, w, hot = false) => {
    const dep = fwd(w.aim), mm = clip(w.m + 0.04 * Q.acc, -0.6, 0.7), rk = M[k]
    // (how often a throw like it is caught, from the live game's own throws: the further down the field the less often,
    // and the more it hangs on how open he is; the yards it gets with what he can do after it; the pick; and what an
    // incompletion costs him, a down: a quarterback takes the sure thing over the long shot unless the long shot is there)
    // (with a man on him he can't step into a ball down the field: what he can still put on a man is the short one)
    const hz = clip((0.8 - pressT) / 0.6, 0, 1) * clip((dep - 5) / 13, 0, 1) * 0.4
    const P = clip((dep < 3 ? 0.84 : dep < 7 ? 0.76 : dep < 12 ? 0.66 : dep < 18 ? 0.56 : 0.28) + (dep < 3 ? 0.15 : dep < 7 ? 0.25 : dep < 12 ? 0.4 : dep < 18 ? 0.5 : 0.4) * mm, 0.08, 0.95) * (1 - hz)
    const ypc = Math.min(yl, Math.max(-3, dep) + (dep < 3 ? 4.5 : dep < 12 ? 4.2 : 3.5) + (rk.role === 'rb' ? 0.5 : 0))
    const pInt = dep >= 7 ? clip(0.035 - 0.06 * mm, 0.005, 0.1) : clip(0.012 - 0.02 * mm, 0.002, 0.05)
    let v = P * ypc - pInt * 22 - (1 - P) * 3.5
    v = Math.min(v, yl + 1)
    // (with the rush on him on third down the checkdown short of the sticks still beats the sack: it's fourth and
    // shorter, or the kick from closer)
    if ((o.down ?? 1) >= 3 && ytg >= 3 && ytg < yl && dep + 1 < ytg) v *= o.down === 4 ? 0.25 : hot ? (TU.sh3 ?? 0.8) : 0.55
    if (wantOut && rk.role !== 'rb' && !hot) { const sl = Math.min(w.aim.x, W - w.aim.x); if (sl > 17 && dep < Math.max(8, ytg)) v *= 0.6 }
    return v
  }
  // the rusher he feels: slide or step up off the spot (a quarterback with pocket presence does it sooner and better),
  // and when that's used up: out of there, the ball away, or he goes down with it
  let feelT = -9, pressSince = -1, lookT = -9, hotSeen = null, hotSeenT = -9
  const feelIt = (p, noAway = false) => {
    const t = tNow
    if (t < moveUntil || t - feelT < 0.22) return
    feelT = t
    const dm = pressFrom
    const out = Math.abs(p.x - ballX) > 5.5
    if (dm && moves < (Q.pp > 0.3 ? 2 : 1) && r() < 0.5 + 0.3 * Q.pp) {
      // an edge rusher: step up inside him; pressure up the middle: slide away from it
      const fromSide = Math.abs(dm.x - p.x) > 1.6
      let mx = fromSide ? p.x - Math.sign(dm.x - p.x) * 0.8 : p.x + (dm.x > p.x ? -1 : 1) * 2.6
      let my = fromSide ? p.y + dir * 2.2 : p.y + dir * 0.4
      // (not into another man)
      const nd = nearest({ x: mx, y: my }, DEF); if (nd.d < 1.8) { mx = p.x + (p.x - M[nd.i].x > 0 ? 2.2 : -2.2); my = p.y }
      p.mv = { x: clip(mx, 2, W - 2), y: my }; moves++; moveUntil = t + 0.42
      return
    }
    if (out && !noAway && r() < (0.5 + 0.2 * Q.pr) * moneyDown) { windup = { away: true, at: t + 0.12, why: 'feel-out' }; return }
    if (pressT < 0.55) { const L = laneScan(p).best; if (L.reach > 0 && L.mg > -0.05 && r() < 0.58 + 0.3 * Q.legs + 0.1 * Q.pm) { p.lane = L; startScramble(p, 'feel'); return } }
    if (pressT > 0.3 && t - SNAP > 2.3 && !noAway && r() < (0.15 + 0.1 * Q.pr) * moneyDown) windup = { away: true, at: t + 0.16, why: 'feel' }
  }

  // ── contact: tackles tried, the ball caught or not ──
  const tackles = () => {
    const holder = carrier >= 0 ? carrier : ball.st === 'held' && ball.h >= 0 ? ball.h : -1
    if (holder < 0 || whistle >= 0 || drag) return
    const c = M[holder]
    const inPocket = carrier < 0 && holder === passer
    const t = tNow
    const opp = c.side === 'o' ? DEF : OFF
    let near = 0
    for (const k of opp) if (hyp(M[k].x - c.x, M[k].y - c.y) < 2.6 && M[k].dn < t && !M[k].eng) near++
    for (const k of opp) {
      const m = M[k]
      if (m.dn > t || t - m.tried < 0.75) continue
      const d = bodyD(m.x - c.x, m.y - c.y)
      // (a man a step behind or beside a carrier he can't catch: he leaves his feet for the ankles)
      let dive = false
      if (d > (m.eng ? BODY * 0.95 : BODY * 1.12) || hyp(m.x - c.x, m.y - c.y) > 1.75) {
        const hd = hyp(m.x - c.x, m.y - c.y), csp = hyp(c.vx, c.vy)
        if (m.eng || c.side !== 'o' || inPocket || kickPlan || hd > 2.3 || csp < 4.5 || m.dn > t) continue
        const close = ((c.x - m.x) * (m.vx - c.vx) + (c.y - m.y) * (m.vy - c.vy)) / hd       // how fast he's gaining on him
        const behindHim = ((m.x - c.x) * c.vx + (m.y - c.y) * c.vy) / (hd * csp) < 0.3
        if (!behindHim || close > 1.2) continue
        dive = true
      }
      // a passer getting rid of it as he's hit
      if (inPocket && windup && windup.at - t < 0.12 && !windup.away) { throwBall(windup.j, 'duck'); windup = null; return }
      m.tried = t
      const cs = hyp(c.vx, c.vy), ms = hyp(m.vx, m.vy)
      const gdir = c.side === 'o' ? dir : -dir
      const head = cs > 0.5 ? ((m.x - c.x) * c.vx + (m.y - c.y) * c.vy) / ((hyp(m.x - c.x, m.y - c.y) || 1) * cs) : 0.5      // 1: square in front of him
      // the angle he hits him at: square is a form tackle; from the side at a sprint is a dive at his legs
      const closing = hyp(m.vx - c.vx, m.vy - c.vy)
      // (in space it's harder: a man closing fast, coming from the side at a man at speed, alone, a defensive back with
      // nobody to help; together these are worth a missed tackle in four at worst, not one in two)
      const space = Math.min(0.12, Math.min(0.08, 0.02 * Math.max(0, closing - 7)) + (cs > 6 && Math.abs(head) < 0.35 ? 0.04 : 0) + (near <= 1 && cs > 4.5 && c.side === 'o' ? (designedRun() ? 0.05 : 0.04) : 0) + (near <= 1 && cs > 5.5 && (m.role === 's' || m.role === 'cb' || m.role === 'nb') && fwd(c) > 4 ? (m.last ? 0.17 : 0.1) : 0))
      // (a receiver after the catch is met by men who saw it coming: the open-field miss is a back's, in the run game)
      const spaceK = designedRun() || c.side !== 'o' ? 1 : 0.5
      let p = 0.93 + 0.03 * head + 0.13 * (m.R.tackle - 0.55 * c.R.elus - 0.45 * (c.R.yac ?? 0)) + 0.07 * Math.max(0, near - 1) - space * spaceK + (m.role === 'dl' || m.role === 'lb' ? 0.03 : 0) - (m.stun > t ? 0.2 : 0)
      // (in the hole and past it a back makes men miss: the better his feet and the more room he has, the more of them;
      // a backer filling downhill at a back already at speed, a safety alone in space)
      if (designedRun() && c.side === 'o' && c.role !== 'qb' && !m.eng && fwd(c) > 0.8 && cs > 3.5) {
        const sp = fwd(c) > 6 && near <= 1 ? 0.12 : 0.1
        p -= Math.min(sp * (1 + 0.6 * (c.R.elus ?? 0) - 0.4 * m.R.tackle), Math.max(0, 0.12 + 0.05 - space))
        // (through the second level at full speed with one man left to beat: the jump cut, the stiff arm; the last man
        // alone in the open field is the one long runs are made of, and the better back beats him more often)
        if (fwd(c) > 6 && near <= 2 && cs > 5 && (m.role === 's' || m.role === 'cb' || m.role === 'nb')) p -= clip(0.3 + 0.08 * (c.R.elus ?? 0) + 0.05 * (c.R.spd ?? 0) - 0.06 * m.R.tackle, 0.1, 0.41)
      }
      // (a man in a block reaches off it for a back going by him at the line: the shed and the grab)
      if (m.eng) p = (designedRun() && c.side === 'o' && fwd(c) < 1.5 ? 0.2 : 0.16) + 0.05 * m.R.tackle + 0.06 * (m.R.shed ?? 0)
      if (c.i === QB && qbState === 'scramble' && t < scrT + 1.0) p -= 0.45      // (he slips the first hand on him)
      if (dive) p = 0.18 + 0.08 * m.R.tackle - 0.08 * (c.R.elus ?? 0) - 0.04 * (c.R.spd ?? 0)
      if (inPocket) p = (TU.ptk ?? 0.8) - 0.12 * Q.legs - 0.07 * Q.pp - 0.06 * Q.sz + 0.05 * m.R.tackle - (m.eng ? (t - SNAP > 3.2 ? 0.3 : 0.55) : 0)
      if (c.side === 'd') p += 0.05
      // (a kick return ends where the engine spotted it: well short of there he slips the hand on him, at it he's down;
      // a return all the way breaks every one)
      let force = 0
      if (kickPlan && !KP.probe && c.side === 'd' && holder === retI) {
        if (KP.td) force = -1
        else if (KP.stop != null) { const rem = (c.y - KP.stop) * dir; force = rem > 2.4 ? -1 : 1; if (force > 0) p = rem < 1.2 ? 1 : Math.max(p, 0.9) }
        if (force < 0) forcedMiss++
      }
      const made = force >= 0 && (p >= 1 || r() < clip(p, 0.08, 0.97))
      if (made) {
        tackler = k; carrier = holder
        const reach = !!m.eng
        if (res.scrD && holder === QB) res.scrD.tk = m.role + (reach ? '*' : '') + (dive ? 'd' : '') + (rush.has(k) ? 'r' : '')
        if (m.eng) release(m.eng)
        // the wrap and the drag-down: he's carried on by what he brought into it (his speed going forward, less
        // what the tackler brings the other way) and then by his legs, until the man on him (and whoever comes to
        // help) gets him on the ground. A back running downhill falls forward for a yard or two; one met square by a
        // man coming downhill is stopped where he is; one hauled down from behind drags him a step or two.
        const vf = Math.max(0, c.vy * gdir), mAgainst = Math.max(0, -m.vy * gdir)
        const sq = head > 0.55 ? 1 : head > 0.1 ? 0.5 : 0, fromBehind = head < -0.3
        const cStr = (c.R.str + (c.R.yac ?? 0)) / 2
        const rb = designedRun() && c.role !== 'qb'
        const big = m.role === 'dl' ? 1 : m.role === 'lb' ? 0.45 : 0
        const legs = c.role === 'qb' ? 0.6 : rb ? 2.3 : c.role === 'te' ? 1.1 : 0.6
        // (and no two are alike: some are wrapped and planted, some carry a man for three yards)
        const luck = gs()
        const drive = clip((legs + 0.75 * cStr - 0.55 * m.R.tackle + (rb ? 0.75 : 0.75) * luck) * (1 - 0.4 * sq) * (1 - 0.35 * big) * (c.side === 'o' && fwd(c) < 0.3 ? 0.25 : 1) * (fromBehind ? 1.25 : 1) * (inPocket ? 0.3 : 1), 0.15, 3.2)
        // (a back's legs: some hits stop him cold, some he carries for a few yards; the luck of where he's hit)
        const legsK = rb ? gs() : 0
        const decel = (Math.max(rb ? 1.5 : 2.5, 4.2 - (rb ? 2.2 : 1.2) * luck) + (rb ? 12 : 4) * sq + 0.8 * mAgainst - 1.6 * cStr + 3.5 * big + (inPocket ? 6 : 0)) * Math.exp(-1.1 * legsK)
        const hold = clip(0.62 + 0.16 * cStr - 0.1 * m.R.tackle + 0.16 * luck + 0.08 * gs() - 0.1 * sq + (rb ? 0.08 : 0), 0.2, rb ? 0.85 : 0.85) * (inPocket ? 0.6 : 1)
        // (the clock has to stop and he's a step from the sideline: he goes down falling out of bounds)
        const slx = Math.min(c.x, W - c.x)
        if (wantOut && c.side === "o" && fwd(c) > 0 && slx < (TU.oz1 ?? 4) && r() < 0.9) c.vx = (c.x < MID ? -1 : 1) * Math.max(Math.abs(c.vx), 3.5 + 2 * slx)
        // (hit at the sideline going toward it, or from the inside by a man driving him there: they both go out, and
        // he's down out of bounds)
        { const sgn = c.x < MID ? -1 : 1, toward = c.vx * sgn > 1.5, inside = (c.x - m.x) * sgn > 0.2 && m.vx * sgn > 1
          if (c.side === 'o' && fwd(c) > 0 && !inPocket && slx < (wantOut ? (TU.oz2 ?? 4.5) : 2.6) && (toward || inside) && r() < (wantOut ? 0.92 : 0.7)) { c.vx = sgn * Math.min(9, Math.max(Math.abs(c.vx), (slx + 0.6) / (wantOut ? 0.48 : 0.24))); c.outT = true } }
        drag = { legsK, c: holder, k, t0: t, until: t + hold, u: Math.max(0, vf - (rb ? 0.8 : 0) * mAgainst * sq) * (c.side === 'o' && fwd(c) < 0 ? 0.35 : 1) + (rb && fwd(c) >= 0 ? 0.3 * Math.abs(c.vx) : 0), lat: c.vx, drive, decel, gdir }
        // (an arm off a block: it trips him up or nothing, it doesn't carry a man five yards)
        if (reach && !inPocket) { drag.until = Math.min(drag.until, t + 0.32); drag.decel += 7; drag.drive = Math.min(drag.drive, 1.2) }
        // (a sack from the front: the rusher's momentum drives him back a step or two as he takes him down)
        if (inPocket && mAgainst > 1.5 && head > 0.2) { drag.u = -Math.min(4, 0.62 * mAgainst); drag.drive = drag.u; drag.decel = 3.5; drag.until = Math.max(drag.until, t + 0.4) }
        // (a quarterback taken down in the pocket goes down backward, away from the line, whoever got him)
        else if (inPocket) { drag.u = Math.min(drag.u, -1.6); drag.drive = Math.min(drag.drive, -1.6); drag.decel = Math.min(drag.decel, 4); drag.until = Math.max(drag.until, t + 0.35) }
        c.pose = 7; m.pose = 6
        return
      }
      // a blocked man's arm at him as he goes by: nothing comes of it
      if (m.eng) continue
      // a dive that comes up empty: he's on the turf and the play goes on without him
      if (dive) { m.dn = t + 0.9; m.stun = t + 1.4; continue }
      // missed: he's on the ground behind the play, and the carrier's stride is broken for a step
      broke++
      m.dn = t + 0.75; m.stun = t + 1.3
      if (kickPlan) { m.dn = t + 1.05; m.beat = true }
      if (c.side === 'o' && !inPocket && carrier === holder) c.slow = t + 0.25; else c.stun = t + 0.22
      if (inPocket) { flushed = true; const L = laneScan(c).best; if (L.reach > fwd(c) + 2 && L.mg > -0.1 && r() < 0.85) { c.lane = L; startScramble(c, 'missed') } }
    }
  }
  // the tackle itself: the two of them go to the ground together over a few tenths
  const dragDown = () => {
    if (!drag) return
    const t = tNow, c = M[drag.c], m = M[drag.k], gd = drag.gdir
    // (more men on him: the pile stops sooner)
    let help = 0
    for (const k of (c.side === 'o' ? DEF : OFF)) { if (k === drag.k) continue; const o2 = M[k]; if (o2.dn <= t && hyp(o2.x - c.x, o2.y - c.y) < 1.7) help += o2.eng ? 0.5 : 1 }
    const dv = (drag.decel + (5 - 4 * Math.max(0, drag.legsK ?? 0)) * help) * DT
    const want = drag.drive * (help ? 0.45 : 1) * (t > drag.until - 0.12 ? 0.4 : 1)
    drag.u = drag.u > want ? Math.max(want, drag.u - dv) : Math.min(want, drag.u + 2 * DT)
    drag.lat *= c.outT && wantOut ? 0.93 : 0.86      // (going out with the clock to stop, he carries the tackler over the line)
    // (a man who hits him from the outside, between him and the sideline, stops him going that way)
    if (!c.outT && (m.x - c.x) * drag.lat > 0.3 * Math.abs(drag.lat)) drag.lat *= 0.7
    const stopAt = kickPlan && !KP.probe && KP.stop != null && drag.c === retI
    // (once he's stopped, he goes down: nobody stands holding a man up)
    if (!stopAt && Math.abs(drag.u) < 1.3 && t - drag.t0 > 0.3) drag.until = Math.min(drag.until, t + 0.12)
    if (help && !stopAt) drag.until = Math.min(drag.until, t + 0.3 + 4 * 0.12 * Math.max(0, drag.legsK ?? 0))
    // (on the engine's spot: still short of it, he's falling forward onto it; a step past it, he's driven back onto it)
    if (stopAt) { const rem = (c.y - KP.stop) * dir; if (rem > 0.03) drag.u = Math.max(drag.u, Math.min(3.4, 1.2 + rem * 1.2)); else if (rem < -0.03) drag.u = -Math.min(2.4, 0.5 + -rem * 3); drag.u = rem > 0 ? Math.min(drag.u, rem / DT) : Math.max(drag.u, rem / DT); drag.until = Math.max(drag.until, t + DT) }
    c.vx = drag.lat; c.vy = drag.u * gd; c.x = clip(c.x + c.vx * DT, -1, W + 1); c.y += c.vy * DT
    const ox = m.x - c.x, oy = m.y - c.y, L = hyp(ox, oy) || 1, pull = Math.min(3.5 * DT, Math.max(0, L - 0.8))
    m.vx += (c.vx - (ox / L) * pull / DT - m.vx) * 0.35; m.vy += (c.vy - (oy / L) * pull / DT - m.vy) * 0.35; m.x += m.vx * DT; m.y += m.vy * DT
    // (wrapped up and carried along, he rolls with the man rather than being towed backward)
    { const ms = hyp(m.vx, m.vy), toC = Math.atan2(-oy, -ox), mv = Math.atan2(m.vy, m.vx), want = ms > 4 && Math.abs(wrapA(toC - mv)) > 1.5 ? wrapA(mv + clip(wrapA(toC - mv), -1.2, 1.2)) : toC
      m.a = wrapA(m.a + clip(wrapA(want - m.a), -8 * DT, 8 * DT)) }
    if (c.x < 0.35 || c.x > W - 0.35) { drag = null; blowDead('oob'); return }
    if (c.side === 'o' && (c.y - goalY) * dir >= 0) { drag = null; blowDead('td'); return }
    if (c.side === 'd' && (c.y - ownGoalY) * -dir >= 0) { drag = null; blowDead('td'); return }
    if (stopAt && ((Math.abs((c.y - KP.stop) * dir) <= 0.04 && (hyp(m.x - c.x, m.y - c.y) < 1.8 || t - drag.t0 > 2.5)) || t - drag.t0 > 4)) { c.y = KP.stop; c.vx = 0; c.vy = 0; pinY = KP.stop; pinX = c.x; c.dn = 99; m.dn = 99; drag = null; blowDead('tackle'); return }
    if (t >= drag.until && !stopAt) { c.dn = 99; m.dn = 99; drag = null; blowDead('tackle') }
  }
  // the ball in the air: a hand on it on the way, then the catch point
  const flight = () => {
    if (ball.st !== 'air') return
    const t = tNow
    const f = clip((t - ball.t0) / (ball.t1 - ball.t0), 0, 1)
    const Tf = ball.t1 - ball.t0, tt = t - ball.t0
    ball.x = ball.x0 + (ball.x1 - ball.x0) * f
    ball.y = ball.y0 + (ball.y1 - ball.y0) * f
    ball.z = ball.z0 + (ball.z1 - ball.z0) * f + (G / 2) * tt * Math.max(0, Tf - tt) * (ball.arc ?? 1)
    if (ball.kind === 'toss') { if (f >= 1) { ball.st = 'held'; ball.h = ball.to; if (isRun && ball.to === carrierPlan) carrier = ball.to } return }
    if (ball.kind === 'away') { if (f >= 1) { ball.st = 'loose'; res.why = 'away'; blowDead('inc') } return }
    if (ball.kind === 'boot') { if (f >= 1) kickDown(); return }
    if (ball.kind === 'kick') { if (f >= 1) { ball.st = 'loose'; ball.x1 = ball.x; ball.y1 = ball.y; blowDead('fg') } return }
    if (f < 0.93) {
      for (const k of DEF) {
        if (ball.tried.has(k)) continue
        const m = M[k]
        if (m.dn > t) continue
        const d = hyp(m.x - ball.x, m.y - ball.y)
        const atLine = tt < 0.22
        if (d > (atLine ? 0.7 : 0.85) || ball.z > (atLine ? 2.6 : 2.75) || (!atLine && tt < m.react * 0.9)) continue
        const sees = Math.cos(wrapA(m.a - Math.atan2(ball.y0 - m.y, ball.x0 - m.x))) > 0.2
        ball.tried.add(k)
        if (!sees && !atLine) continue
        const u = r()
        // (a screen is lofted over the rush and caught behind it: a hand gets on one now and then, a pick is rare)
        const pInt = (atLine ? 0.012 : (m.role === 'lb' || m.role === 'dl' ? 0.07 : 0.14) * (1 + 0.3 * (m.R.hands ?? 0))) * (plan === 'screen' ? 0.25 : 1), pTip = atLine ? 0.08 : 0.13
        if (u < pInt) { intercept(k); return }
        if (u < pInt + pTip) { ball.st = 'loose'; ball.x1 = ball.x + (r() - 0.5) * 4; ball.y1 = ball.y + (r() - 0.5) * 4; res.why = atLine ? 'batted' : 'tipped'; res.by = m.name; pbuBy = k; blowDead('inc', t + 0.35); return }
      }
      return
    }
    if (f < 1) return
    // the catch point: who's there, in what position
    const CR = 2.1
    const L = { x: ball.x1, y: ball.y1 }
    const tg = ball.tgt
    const cands = []
    for (const k of [...ELIG, ...DEF]) {
      if (k === passer) continue
      const m = M[k]
      if (m.dn > t || m.eng) continue
      const d = hyp((m.x - L.x) * 0.72, m.y - L.y)      // (a man reaches further across his body than he is deep)
      if (d < (m.side === 'o' ? 1.8 : CR)) cands.push({ k, d, o: m.side === 'o' })
    }
    const R = cands.filter(c => c.o).sort((a, b) => (a.k === tg ? -0.4 : 0) + a.d - ((b.k === tg ? -0.4 : 0) + b.d))[0]
    let D = cands.filter(c => !c.o).sort((a, b) => a.d - b.d)[0]
    const out = L.x < 0.15 || L.x > W - 0.15 || (L.y - goalY) * dir > 10
    // (the longer it hangs, the more of a play a defender near it can make, and the harder it is to bring in)
    // (a ball that hangs is a lob down the field; a line drive to the wide side that's a beat longer in the air isn't)
    const hang = clip((Tf - 0.9) / 1.2, 0, 1) * (fwd(L) > 15 ? 1 : 0.25)
    const D2 = [...DEF].map(k => ({ k, d: hyp((M[k].x - L.x) * 0.72, M[k].y - L.y) })).filter(c => M[c.k].dn <= t && !M[c.k].eng && c.d < (Tf > 0.55 ? 2.7 : 1.8) + 1.5 * hang).sort((a, b) => a.d - b.d)[0]
    const rq = R ? clip(1 - R.d / 1.8, 0, 1) : 0, dq = D ? clip(1 - D.d / CR, 0, 1) : D2 ? clip(1 - D2.d / ((Tf > 0.55 ? 2.7 : 1.8) + 1.5 * hang), 0, 1) * (Tf > 0.55 && hang < 0.3 ? 1.1 : 0.8) : 0
    if (globalThis.__WIN) { let cd = 9, rd = 9; for (const k of DEF) { const m = M[k]; if (m.dn > t || m.eng) continue; cd = Math.min(cd, hyp(m.x - L.x, m.y - L.y)) } if (tg >= 0) rd = hyp(M[tg].x - L.x, M[tg].y - L.y); res.csep = +cd.toFixed(2); res.crd = +rd.toFixed(2); if (tg >= 0 && res.__aim) res.cra = +hyp(M[tg].x - res.__aim.x, M[tg].y - res.__aim.y).toFixed(2) }
    if (!D && D2) D = D2
    if (out && !R) { ball.st = 'loose'; res.why = 'over'; blowDead('inc'); return }
    if (plan === 'hail') {
      const nO = cands.filter(c => c.o).length, nD = cands.filter(c => !c.o).length
      const u = r()
      if (nO && u < 0.13 * nO / (nO + nD * 1.4) + 0.04) return catchBy(cands.filter(c => c.o).sort((a, b) => a.d - b.d)[0].k)
      if (nD && u > 0.88) return intercept(D.k)
      ball.st = 'loose'; ball.x1 += (r() - 0.5) * 3; ball.y1 += (r() - 0.5) * 3; res.why = 'batted'; res.by = D ? M[D.k].name : null; pbuBy = D ? D.k : -1; blowDead('inc', t + 0.3); return
    }
    if (!R && !D) { ball.st = 'loose'; res.why = 'over'; blowDead('inc'); return }
    const rm = R ? M[R.k] : null
    // (a ball he has to track over his shoulder is a harder catch, but an open man catches the ball: what a hanging
    // ball costs is the time it gives the man chasing him, and that's the contest below)
    // (the off-target ball: high, he has to go up for it with nothing to protect him; behind him, he reaches back across
    // his body; in the dirt, he scoops it if he can. He's the intended man, so it's on him, nobody else)
    const offK = !ball.bad || !R || R.k !== tg ? 1 : ball.bad === 'high' ? clip(0.38 + 0.12 * (rm.R.jump ?? 0), 0.2, 0.55) : ball.bad === 'behind' ? clip(0.42 + 0.1 * (rm.R.agi ?? 0), 0.25, 0.6) : 0.3
    // (the catchable ball he lets go: by his hands; a back catching it on the move out of the backfield a touch more often,
    // a man about to be hit more often still)
    const pDrop = rm ? clip(0.033 - 0.02 * (rm.R.hands ?? 0) + (rm.role === 'rb' ? 0.012 : 0) + 0.25 * hang * 0.1, 0.012, 0.09) : 0
    const hands = 1 - 0.36 * hang
    if (!D || dq < 0.06) {
      if (R && r() < hands * offK * (rq > 0.4 ? 0.955 + 0.045 * rq : 0.25 + 1.7 * rq)) { if (rq > 0.4 && offK === 1 && r() < pDrop) { ball.st = 'loose'; res.why = 'drop'; res.by = rm.name; blowDead('inc'); return } return footIn(R.k) }
      ball.st = 'loose'; res.why = 'over'; blowDead('inc'); return
    }
    // contested: position wins it more often than not, and so do the better hands; a man who undercuts the throw can take it
    const dm = M[D.k]
    const qbp = M[passer]
    const front = R ? hyp(dm.x - qbp.x, dm.y - qbp.y) < hyp(rm.x - qbp.x, rm.y - qbp.y) - 0.3 : true
    // (a ball that hangs gives the man in coverage time to turn and find it)
    const sees = Math.cos(wrapA(dm.a - Math.atan2(ball.y0 - dm.y, ball.x0 - dm.x))) > -0.2 || r() < 0.6 * hang
    const edge = 0.25 * ((dm.R.cover ?? 0) - (rm ? (rm.R.jump ?? 0) * 0.6 + rm.R.hands * 0.4 : 0))
    // (down the field, a ball in the air that long is anybody's: the man in coverage gets his hands in it as often as the receiver does)
    const sd = clip(dq ** 1.4 / (dq ** 1.4 + rq ** 1.4 * (1 - 0.4 * hang) + 0.04) + edge * 0.5, 0, 1) * (sees ? 1 : 0.45)
    const u = r()
    const pInt = (sd * (front ? 0.34 : 0.1) + 0.12 * hang * sd) * (dm.role === 'lb' ? 0.7 : 1) * (fwd(L) < 1 ? 0.3 : 1) * (1 + 0.35 * (dm.R.hands ?? 0)) * (sees ? 1 : 0)
    const pBreak = sd * (front ? 0.5 : 0.68) + 0.4 * hang * sd
    if (u < pInt) return intercept(D.k)
    if (u < pInt + pBreak || !R) { ball.st = 'loose'; ball.x1 += (r() - 0.5) * 3; res.why = 'pbu'; res.by = dm.name; pbuBy = D.k; blowDead('inc'); return }
    if (r() < hands * offK * (rq > 0.4 ? 0.915 + 0.06 * rq : 0.2 + 1.7 * rq) * (1 - (Tf < 0.55 ? 0.42 : hang > 0.3 ? 0.72 : 0.95) * sd)) { if (rq > 0.4 && offK === 1 && r() < pDrop * (1 + 2 * sd)) { ball.st = 'loose'; res.why = 'drop'; res.by = rm.name; blowDead('inc'); return } return footIn(R.k) }
    ball.st = 'loose'; res.why = rq > 0.55 && sd < 0.12 && hang < 0.3 && offK === 1 ? 'drop' : sd >= 0.25 ? 'pbu' : 'over'; res.by = res.why === 'pbu' ? dm.name : res.why === 'drop' ? rm.name : null; if (res.why === 'pbu') pbuBy = D.k; blowDead('inc')
  }
  // (a ball caught on the sideline or at the back of the end zone has to have two feet down in bounds: the closer to the
  // line it's caught, the less room he has to get them in, and the better his body control the more often he does)
  const footIn = k => {
    const m = M[k], L = { x: ball.x1, y: ball.y1 }
    const sl = Math.min(L.x, W - L.x), back = (goalY + dir * 10 - L.y) * dir
    const room = Math.min(sl, back), toward = sl < back ? (L.x < MID ? -m.vx : m.vx) : m.vy * dir
    if (room < 1.2 && !TU.nofoot) {
      const pOut = clip((1.2 - room) / 1.2, 0, 1) * clip(0.42 + 0.05 * Math.max(0, toward) - 0.12 * (m.R.agi ?? 0), 0.15, 0.75)
      if (r() < pOut) { ball.st = 'loose'; res.why = 'out'; res.by = m.name; m.vx *= 0.9; blowDead('inc', tNow + 0.1); return }
    }
    return catchBy(k)
  }
  const catchBy = k => {
    const m = M[k]
    ball.st = 'held'; ball.h = k; carrier = k; caughtAt = tNow
    res.kind = 'pass'; res.comp = true; res.air = Math.round(fwd(m)); res.to = m.name; res.rt = m.rname ?? null
    // the catch costs him a step (more when he had to stop or reach for it)
    const k2 = SETTLE.has(m.rname) ? 0.7 : 0.92
    m.vx *= k2; m.vy *= k2
    m.job = 'carry'; m.pose = 0
  }
  const intercept = k => {
    const m = M[k]
    ball.st = 'held'; ball.h = k; carrier = k; caughtAt = tNow
    res.kind = 'int'; res.air = Math.round(fwd(m)); res.by = m.name; res.to = ball.tgt >= 0 ? M[ball.tgt].name : null; res.pickAt = { x: m.x, y: m.y }
    tag = 'INTERCEPTED'
    if ((m.y - goalY) * dir > 1.5 && r() < 0.8) { m.dn = 99; blowDead('tb') }
  }
  // the edges of the field: out of bounds, over the goal line, a quarterback giving himself up
  const lines = () => {
    if (carrier < 0 || whistle >= 0 || drag) return
    const c = M[carrier]
    if (c.side === 'o') { if ((c.y - goalY) * dir >= 0) { blowDead('td'); return } }
    else if ((c.y - ownGoalY) * -dir >= 0) { blowDead('td'); return }
    if (c.x < 0.35 || c.x > W - 0.35) { blowDead('oob'); return }      // (a foot on the line is out)
    if (c.i === QB && fwd(c) > 0) everCrossed = true
    const nd = nearest(c, c.side === 'o' ? DEF : OFF)
    if (c.role === 'qb' && c.side === 'o' && fwd(c) > 1 && (qbState === 'scramble' || plan === 'run')) {
      // (with the clock to stop and the sideline a few steps away, he gets out rather than slide)
      if (nd.d < 2.0 && fwd(c) > 3 && (fwd(c) >= ytg || fwd(c) > 9 || r() < 0.03) && !(wantOut && Math.min(c.x, W - c.x) < 9)) { c.slide = true; c.dn = 99; blowDead('slide') }
    }
    // the clock has to run and he's about to be pushed out: he gets down in bounds
    if (wantIn && c.side === 'o' && fwd(c) > 0 && (c.x < 1.6 || c.x > W - 1.6) && nd.d < 3) { c.slide = true; c.dn = 99; blowDead('slide') }
  }

  // ── kickoffs and punts: the kick, the catch, and every man's job until there's a ball carrier ──
  const kickIt = k => {
    const L = KP.land, x0 = plan === 'ko' ? ballX : k.x, y0 = plan === 'ko' ? losY : k.y + dir * 0.6
    Object.assign(ball, { st: 'air', kind: 'boot', x0, y0, z0: plan === 'ko' ? 0.2 : 1.6, x1: L.x, y1: L.y, z1: KP.kind === 'onside' ? 0 : 1.6, t0: tNow, t1: tNow + KP.hang, tgt: -1, tried: new Set(), arc: KP.kind === 'onside' ? 0.35 : 1, x: x0, y: y0, z: 0.2 })
    booted = true; thrownAt = tNow; k.pose = 2; k.poseT = tNow + 0.4
    tLand = tNow + KP.hang
    // (the 2025 kickoff: nobody on either side moves until it comes down; an onside kick, the free kick after a safety
    // and a punt, everyone goes with the kick)
    goT = plan === 'ko' && KP.kind !== 'onside' && !KP.free ? tLand - 0.05 : tNow
  }
  const kickDown = () => {
    const t = tNow
    if (KP.kind === 'onside') { ball.st = 'loose'; ball.x1 = ball.x; ball.y1 = ball.y; return }
    if (KP.kind === 'punt' && KP.tb) { ball.st = 'loose'; ball.x1 = ball.x; ball.y1 = ball.y + dir * 2; blowDead('tb'); return }
    const rm = M[retI]
    ball.st = 'held'; ball.h = retI; carrier = retI; caughtAt = t
    // (a touchback is caught and taken to a knee; a fair catch is caught and that's where it's spotted)
    if (KP.kind === 'tb' || KP.fair) { rm.dn = 99; blowDead(KP.kind === 'tb' ? 'tb' : 'fair') }
  }
  const kickDecide = () => {
    const t = tNow, k = M[QB]
    if (plan === 'ko') { if (!booted && hyp(k.x - ballX, k.y - losY) < 0.75) kickIt(k) }
    else {
      if (ball.st === 'held' && ball.h === -1 && t >= SNAP) toss(-1, QB, 0.72, 0.12)
      // (snap to kick, about two seconds: the catch, two steps, the drop)
      if (!booted && ball.st === 'held' && ball.h === QB && t >= SNAP + 2.0) kickIt(k)
    }
    // an onside kick: the man the engine gave it to gets there and falls on it
    if (KP.kind === 'onside' && booted && ball.st === 'loose' && whoGets >= 0) {
      const g = M[whoGets]
      if (hyp(g.x - KP.land.x, g.y - KP.land.y) < 0.35) { g.x = KP.land.x; g.y = KP.land.y; g.vx = 0; g.vy = 0; g.dn = 99; ball.st = 'held'; ball.h = whoGets; carrier = whoGets; blowDead('rec') }
    }
    // a return at its spot: the nearest man on him brings him down there
    if (carrier === retI && retI >= 0 && KP.stop != null && !KP.probe && !drag && whistle < 0) {
      const c = M[carrier], rem = (c.y - KP.stop) * dir
      if (rem <= 1.5 && rem > -0.8) {
        let b = -1, bd = rem <= 0.25 ? 3.4 : 2.2
        for (const i of OFF) { const m = M[i]; if (m.dn > t || m.eng) continue; const d = hyp(m.x - c.x, m.y - c.y); if (d < bd) { bd = d; b = i } }
        if (b >= 0) { tackler = b; drag = { c: carrier, k: b, t0: t, until: t + 0.3, u: Math.max(0, -c.vy * dir), lat: c.vx, drive: 1.2, decel: 6, gdir: -dir }; c.pose = 7; M[b].pose = 6 }
        else if (rem <= 0.25) forcedLate++
      }
    }
  }
  const kickMan = (m, c) => {
    const t = tNow, L = KP.land, rm = M[retI]
    m.look = ball.st === 'air' ? { x: ball.x, y: ball.y } : c ?? rm ?? M[QB]
    // with the ball caught: the coverage runs him down and the return team blocks for him, as on any play
    if (c) {
      if (m.side !== c.side) { pursue(m, c, 1); return }
      // (the return team keeps its blocks: each man on the cover man he was given, while that man is still coming)
      const tg = m.kt != null ? M[m.kt] : null
      if (tg && free(tg) && !tg.beat && (tg.y - c.y) * -dir > 1.5 && hyp(tg.x - c.x, tg.y - c.y) > 2.6) {
        const ux = c.x - tg.x, uy = c.y - tg.y, ul = hyp(ux, uy) || 1
        go(m, tg.x + ux / ul * 1.3, tg.y + uy / ul * 1.3, m.top * 0.92, false); m.look = tg
        if (canEngage(m, tg)) engage(m.i, tg.i, 'open', 0.1 + gs() * 0.3, { x: 0, y: -dir })
        return
      }
      escort(m, c); return
    }
    const ta = Math.max(0.05, tLand - t)
    // the returner: under it, there as it comes down
    if (m.i === retI && KP.kind !== 'onside') {
      if (!booted) { go(m, m.x, m.y, 0); return }
      const tx = KP.kind === 'punt' && KP.tb ? clip(L.x, 3, W - 3) : L.x, ty = KP.kind === 'punt' && KP.tb ? goalY - dir * 2 : L.y
      const d = hyp(tx - m.x, ty - m.y); go(m, tx, ty, Math.min(m.top, d / ta * 1.15 + 0.4), true); return
    }
    if (m.i === QB) {
      // the kicker's run-up and the punter's catch and drop; after it, the last man back
      if (plan === 'ko' && !booted) { go(m, ballX - 0.15, losY - dir * 0.2, m.top * 0.95, false); m.look = { x: ballX, y: losY }; return }
      if (!booted) { go(m, m.x, m.y, 0); m.look = { x: ballX, y: losY }; return }
      if (t > goT + 0.4) go(m, m.x + (L.x - m.x) * 0.3, m.y + dir * 6, m.top * 0.55, false); else go(m, m.x, m.y + dir * 0.5, 2)
      return
    }
    if (KP.kind === 'onside') {
      if (!booted || t < goT) { go(m, m.x, m.y, 0); return }
      if (m.i === whoGets) { go(m, L.x, L.y, m.top, true); return }
      const d = hyp(L.x - m.x, L.y - m.y), win = (m.side === 'o') === !!KP.got
      go(m, L.x + (m.x - L.x) / (d || 1) * (win ? 1.4 : 2), L.y + (m.y - L.y) / (d || 1) * (win ? 1.4 : 2), m.top * (win ? 0.95 : 0.85), true); return
    }
    if (plan === 'ko') {
      if (!booted || t < goT) { go(m, m.x, m.y, 0); return }
      if (m.side === 'o') { go(m, clip(m.f.x0 + (L.x - m.f.x0) * 0.35, 2, W - 2), L.y, m.top, false); m.look = rm; return }
      if (m.role === 'ret') { go(m, clip(L.x + (m.x < L.x ? -2.5 : 2.5), 2, W - 2), L.y - dir * 5, m.top * 0.8, true); return }
      const tg = m.kt != null ? M[m.kt] : null
      if (!tg) { go(m, m.x, m.y - dir * 3, m.top * 0.6, true); return }
      const ux = rm.x - tg.x, uy = rm.y - tg.y, ul = hyp(ux, uy) || 1
      go(m, tg.x + ux / ul * 1.5, tg.y + uy / ul * 1.5, m.top * 0.9, false); m.look = tg
      if (canEngage(m, tg)) engage(m.i, tg.i, 'open', gs() * 0.3, { x: 0, y: -dir })
      return
    }
    // ── the punt ──
    if (t < SNAP) { go(m, m.x, m.y, 0); return }
    if (m.side === 'o') {
      if (m.role === 'wr') { go(m, clip(m.x + (L.x - m.x) * 0.06, 2, W - 2), L.y + dir * 2, m.top, false); m.look = rm; return }      // (the gunners: down the field at the snap)
      if (!booted) {
        let d = null, dd = 6
        for (const k of DEF) { const dm = M[k]; if (!dm.prush || !free(dm)) continue; const x = hyp(dm.x - m.x, dm.y - m.y); if (x < dd) { dd = x; d = dm } }
        if (d) { const gx = M[QB].x - d.x, gy = M[QB].y - d.y, gl = hyp(gx, gy) || 1; go(m, d.x + gx / gl * 1.1, d.y + gy / gl * 1.1, 4.4, true, 'shuf'); m.look = d; if (canEngage(m, d)) engage(m.i, d.i, 'pass', 0.25 + gs() * 0.15) }
        else { go(m, m.f.x0, fy(fwd({ y: m.f.y0 }) - 0.8), 3, true, 'shuf') }
        return
      }
      if (t < goT + 0.25) { go(m, m.x, m.y + dir, 2); return }
      go(m, clip(m.f.x0 + (L.x - m.f.x0) * 0.4, 2, W - 2), L.y, m.top, false); m.look = rm; return
    }
    // the return team: the rush, the vise on the gunners, the wall
    if (m.prush) {
      if (!booted) { go(m, M[QB].x, M[QB].y, m.top, false); m.look = M[QB]; return }
      go(m, m.x + (L.x - m.x) * 0.15, m.y + dir * 10, m.top * 0.65, false); return
    }
    if (m.role === 'cb') {
      let g = null, gd = 99
      for (const i of OFF) { const w = M[i]; if (w.role !== 'wr') continue; const d = hyp(w.x - m.x, w.y - m.y); if (d < gd) { gd = d; g = w } }
      if (g) { go(m, g.x + (g.x < MID ? 0.7 : -0.7), g.y + dir * 1.3, m.top, false); m.look = g; if (canEngage(m, g)) engage(m.i, g.i, 'open', 0.15 + gs() * 0.3, { x: 0, y: -dir }) }
      return
    }
    if (!booted) { go(m, m.x, m.y, 0); return }
    go(m, clip(L.x + (m.x < L.x ? -6 : 6), 2, W - 2), L.y - dir * 11, m.top * 0.8, true)
  }
  if (kickPlan) {
    const L = KP.land
    if (plan === 'ko') {
      retI = idx(m => m.side === 'd' && m.role === 'ret').sort((a, b) => hyp(M[a].x - L.x, M[a].y - L.y) - hyp(M[b].x - L.x, M[b].y - L.y))[0] ?? -1
      const covs = idx(m => m.side === 'o' && m.role === 'cov').sort((a, b) => M[a].x - M[b].x)
      const blks = idx(m => m.side === 'd' && m.role === 'blk').sort((a, b) => M[a].x - M[b].x)
      blks.forEach((b, j) => { M[b].kt = covs[Math.min(covs.length - 1, Math.round(j * (covs.length - 1) / Math.max(1, blks.length - 1)))] })
    } else {
      retI = SS.slice().sort((a, b) => fwd(M[b]) - fwd(M[a]))[0] ?? DEF[DEF.length - 1]
      const lbs = LB.slice().sort((a, b) => Math.abs(M[a].x - ballX) - Math.abs(M[b].x - ballX))
      for (const d of [...DL, ...lbs.slice(0, 2)]) M[d].prush = true
    }
    if (KP.kind === 'onside') { const pool = KP.got ? OFF.filter(i => i !== QB) : DEF; whoGets = pool.slice().sort((a, b) => hyp(M[a].x - L.x, M[a].y - L.y) - hyp(M[b].x - L.x, M[b].y - L.y))[0] }
  }

  // ── set it up ──
  if (kickPlan) { /* (the kick units' jobs are in kickMan) */ }
  else if (isRun || plan === 'rpo') runBlock()
  else if (plan !== 'sneak') passPro()
  for (const b of OL) M[b].job = isRun || plan === 'rpo' ? 'rb' : 'pp'
  for (const i of ELIG) if (M[i].rname && M[i].job !== 'pp' && M[i].job !== 'stalk') M[i].job = 'route'
  qbm.job = 'qb'
  readOrder = progression()
  // the last line: the deepest defender keeps the play in front of him
  { const dp = DEF.filter(d => !rush.has(d)).sort((a, b) => fwd(M[b]) - fwd(M[a]))[0]; if (dp != null) M[dp].last = true }
  // presses at the line: his release against the corner's jam
  for (const [, w] of man) M[w].manned = true
  for (const [d, w] of man) { const dm = M[d], wm = M[w]; if (fwd(dm) < 3.2 && wm.role !== 'rb' && wm.rname) wm.jam = SNAP + 0.12 + clip(0.22 + 0.16 * (dm.R.press - wm.R.release) + gs() * 0.08, 0, 0.5) }
  if (cov === 'c2') for (const d of CB) { const w = routeRunners.map(i => M[i]).sort((a, b) => hyp(a.x - M[d].x, a.y - M[d].y) - hyp(b.x - M[d].x, b.y - M[d].y))[0]; if (w && hyp(w.x - M[d].x, w.y - M[d].y) < 4 && fwd(M[d]) < 4) w.jam = SNAP + 0.3 }

  // ── each man, each frame ──
  const think = () => {
    const t = tNow
    const live = whistle < 0
    const c = carrier >= 0 ? M[carrier] : null
    for (const m of M) {
      m.look = null
      if (m.poseT != null && t > m.poseT) { m.pose = 0; m.poseT = null }
      else if (m.poseT == null && m.pose !== 6 && m.pose !== 7 && m.pose !== 4 && m.pose !== 5) m.pose = 0
      if (!live) { after(m, c); continue }
      if (kickPlan) { if (drag && (m.i === drag.c || m.i === drag.k)) continue; if (m.i === carrier) { runner(m.i, m.side === 'o' ? dir : -dir); continue } if (m.eng) continue; kickMan(m, c); continue }
      // (the end-around's man is in jet motion as the ball is snapped)
      if (t < SNAP && plan === 'reverse' && m.i === carrierPlan) { go(m, m.x + S * 5, fy(Math.max(-1.6, fwd(m) - 0.3)), m.top, false); m.look = qbm; continue }
      if (t < SNAP && plan === 'reverse' && man.get(m.i) === carrierPlan) { const j = M[carrierPlan]; go(m, j.x - S * 1.2, m.y, m.top * 0.8, false); m.look = j; continue }
      if (t < SNAP) { go(m, m.x, m.y, 0); m.look = { x: m.x, y: m.y + (m.side === 'o' ? dir : -dir) * 10 }; continue }
      if (drag && (m.i === drag.c || m.i === drag.k)) continue
      if (m.i === carrier) { runner(m.i, m.side === 'o' ? dir : -dir); continue }
      if (m.eng) continue
      if (t < m.off) { go(m, m.x, m.y, 0); continue }
      // once there's a carrier past the mesh, the other side chases him and his own side blocks for him
      if (c && !(designedRun() && c.side === 'o' && fwd(c) < -1.2 && t < SNAP + 2.4)) {
        // (a quarterback breaking the pocket: the coverage has its back to him for a beat)
        if (m.side !== c.side && c.i === QB && qbState === 'scramble' && !rush.has(m.i) && t < scrT + 0.95 + m.react) { defense(m); continue }
        if (m.side !== c.side) { if (m.side === 'o' || rush.has(m.i) || t > m.keyT) { if (misfit(m, c)) continue; const far = hyp(m.x - c.x, m.y - c.y); pursue(m, c, far > 22 && !m.last ? 0.8 : 1); continue } }
        else if (c.i !== passer || qbState === 'scramble' && fwd(c) > 0) { escort(m, c); continue }
      }
      if (m.side === 'o') offense(m); else defense(m)
    }
  }
  // after the whistle: nobody freezes and nobody keeps sprinting. Men pull up over a few steps and turn to the ball;
  // a touchdown brings the nearest teammates to the scorer; the man who broke it up tells everyone it's incomplete
  const after = (m, c) => {
    const t = tNow, el = t - whistle
    if (m.dn > t) return
    const spot = c ?? { x: ball.x, y: ball.y }
    const sp = hyp(m.vx, m.vy)
    const coast = Math.max(0, sp - 7 * el)
    if (outcome === 'td' && c && m.side === c.side) {
      if (m.i === c.i) { go(m, m.x + m.vx, m.y + m.vy, Math.max(1.5, coast * 0.6)); if (el > 0.25) m.pose = 4; return }
      const d = hyp(m.x - c.x, m.y - c.y)
      if (d < 16 && d > 2.4) { go(m, c.x + (m.x - c.x) * (2.2 / d), c.y + (m.y - c.y) * (2.2 / d), Math.min(m.top * 0.6, el > 0.6 ? 3 : 4.5)); m.look = c; return }
    }
    if (m.i === pbuBy && el > 0.2) m.pose = 5
    // nobody stands on the pile: the men around it give the two on the ground some room
    { const d = hyp(spot.x - m.x, spot.y - m.y); if (c && m.i !== c.i && m.i !== tackler && d < 2.9 && outcome !== 'td') { go(m, m.x + ((m.x - spot.x) / (d || 1)) * 1.5, m.y + ((m.y - spot.y) / (d || 1)) * 1.5, 2.6); m.look = spot; return } }
    go(m, m.x + m.vx * 0.3, m.y + m.vy * 0.3, Math.min(coast, sp)); m.look = spot
    if (coast < 0.5) { const d = hyp(spot.x - m.x, spot.y - m.y); if (d > 4 && d < 14 && m.i !== pbuBy && outcome !== 'td') go(m, m.x + (spot.x - m.x) / d, m.y + (spot.y - m.y) / d, 1.3) }
  }

  // ── the clock: thirty frames a second until the whistle and a moment after it ──
  const frames = [], balls = []
  const HIST = M.map(() => [])
  let lastHeld = null, handT = null
  const tMax = kickPlan ? 21 : 15
  for (let step = 0; step < tMax / DT; step++) {
    tNow = step * DT
    const t = tNow
    if (whistle >= 0 && t > whistle + POST) break
    if (whistle < 0) {
      decide()
      if (plan === 'sneak' && t > SNAP) {
        pileFront = pile.gain * clip((t - SNAP) / 0.9, 0, 1)
        if (t > SNAP + 1.15) { carrier = QB; blowDead('pile') }
      }
    }
    think()
    if (plan === 'sneak' && whistle < 0 && t > SNAP) {
      for (const b of OL) { const m = M[b]; if (Math.abs(m.x - ballX) < 6.5) { go(m, m.x, fy(pileFront - 0.5), 2.5, true, 'shuf'); m.pose = 1 } }
      for (const d of DL) { const m = M[d]; if (Math.abs(m.x - ballX) < 6.5) { go(m, m.x, fy(pileFront + 0.75), 2.5, true, 'shuf'); m.look = qbm; m.pose = 1 } }
      go(qbm, ballX, fy(pileFront - 1.6 + (t > SNAP + 0.9 ? 0.4 : 0)), 4)
    }
    for (const m of M) { if (!m.eng && !(drag && (m.i === drag.c || m.i === drag.k))) move(m) }
    blocks()
    dragDown()
    for (const i of ELIG) { const m = M[i]; if (t > m.rel && m.job === 'route') m.ran += hyp(m.vx, m.vy) * DT }
    // bodies don't pass through bodies
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const A = M[a], B = M[b]
      if ((pinY != null || (kickPlan && drag && drag.c === retI)) && (a === carrier || b === carrier || a === tackler || b === tackler)) continue
      if ((A.eng && A.eng === B.eng) || (drag && ((a === drag.c && b === drag.k) || (b === drag.c && a === drag.k))) || (whistle >= 0 && ((a === carrier && b === tackler) || (b === carrier && a === tackler)))) continue
      const dx = B.x - A.x, dy = B.y - A.y
      if (Math.abs(dy) > BODY || Math.abs(dx) > BODY / EX) continue
      const d = bodyD(dx, dy)
      if (d >= BODY || d < 1e-6) continue
      // (a ball carrier is the one man who slips between bodies: he gives way, they don't)
      // (a ball carrier is the one man who slips between bodies, though not through two men locked up in a block)
      const cr = whistle < 0 && (a === carrier || b === carrier) && !(a === carrier ? B : A).eng
      if (cr && d >= BODY * 0.62) continue
      const push = Math.min(0.09, ((cr ? BODY * 0.62 : BODY) - d) / 2), L = hyp(dx, dy) || 1, ux = dx / L, uy = dy / L
      const wa = A.eng || A.dn > t ? 0.6 : 1, wb = B.eng || B.dn > t ? 0.6 : 1
      A.x -= ux * push * wa; A.y -= uy * push * wa; B.x += ux * push * wb; B.y += uy * push * wb
    }
    if (whistle < 0) {
      flight()
      tackles()
      lines()
      if (ball.st === 'held' && ball.h >= 0 && carrier < 0 && qbState === 'scramble') carrier = ball.h
      // a scrambling quarterback still behind the line with a man open on the move: he takes the throw
      if (qbState === 'scramble' && carrier === QB && fwd(qbm) < -0.5 && !windup && !drag && step % 4 === 0 && !flushed) {
        let best = -1, bm = 0.3
        for (const k of readOrder) { if (M[k].job !== 'route' || fwd(M[k]) < 2) continue; const w = windowOf(k, false); if (w.m > bm && w.d < 30) { bm = w.m; best = k } }
        if (best >= 0 && bm > 0.4 && r() < 0.14 + 0.12 * Q.pm) { carrier = -1; qbState = 'drop'; throwBall(best, 'pass') }
      }
      // (he went to run and there's nowhere to go, bodies all round him: he doesn't stand there holding it as a runner,
      // he's back to being a passer, looking to throw it or throw it away)
      if (qbState === 'scramble' && carrier === QB && fwd(qbm) < -1 && !drag && !windup && t > scrT + 0.45 && (!qbm.lane || (qbm.lane.mg < -0.05 && qbm.lane.reach < fwd(qbm) + 1.5))) { qbm.stuck = (qbm.stuck ?? 0) + DT; if (qbm.stuck > 0.35) { qbm.stuck = 0; if (res.scrD) res.scrD.stall = (res.scrD.stall ?? 0) + 1; // (no way out: outside the tackles it goes into the seats; inside them he's a passer again, looking for somebody)
          if (Math.abs(qbm.x - ballX) > 3.5 && !qbm.awayTried && r() < 0.75 * moneyDown) { qbm.awayTried = true; carrier = -1; qbState = 'drop'; throwAway('stuck') } else { carrier = -1; qbState = 'drop'; qbm.escLat = false; feelT = -9; moveUntil = 0 } } } else if (qbState === 'scramble') qbm.stuck = 0
      // out of the pocket, still behind the line, and the rush closing on him: he throws it out of bounds rather than
      // take the sack (outside the tackle box, past the line, so it's legal); still inside the box he gets it to the
      // feet of the nearest man in front of him. On fourth down a throwaway is the ball over, so he holds on and
      // tries to make something happen
      // (with grass in front of him and the line a couple of steps off, he runs it: that's a scramble, not a throwaway)
      if (qbState === 'scramble' && carrier === QB && fwd(qbm) < -0.8 && !windup && !drag && t - (qbm.awayT ?? -9) > 0.45) {
        const nd = nearest(qbm, DEF)
        const lane = qbm.lane && qbm.lane.reach > fwd(qbm) + 1 && qbm.lane.mg > -0.05
        if (nd.i >= 0 && ((nd.d < 2.6 && !lane) || (nd.d < 1.8 && fwd(qbm) < -2.5))) {
          qbm.awayT = t
          const outBox = Math.abs(qbm.x - ballX) > 4
          const pA = (o.down ?? 1) >= 4 && ytg < yl ? 0.25 : (outBox ? 0.82 : 0.4) + 0.15 * Q.pr + (wantOut ? 0.1 : 0)
          if (r() < pA) { carrier = -1; qbState = 'drop'; throwAway(outBox ? 'scramble' : 'scramble-in') }
        }
      }
      if (res.scrD && whistle < 0) { const D2 = res.scrD; if (qbState === 'scramble' && carrier === QB) { if (!D2.up) { D2.lat += Math.abs(qbm.vx) * DT; if (qbm.vy * dir > 3) D2.up = true } if (D2.crossT == null && fwd(qbm) > 0) D2.crossT = +(tNow - D2.t0).toFixed(2) } }
    } else if (ball.st === 'air') flight()
    for (const m of M) face(m)
    // (whatever shoved him this frame, a man covers a man's ground in it and no more)
    for (const m of M) { if (m.px != null) { const mx = m.x - m.px, my = m.y - m.py, ml = hyp(mx, my), cap = 11.6 * DT; if (ml > cap) { m.x = m.px + mx * cap / ml; m.y = m.py + my * cap / ml } } m.px = m.x; m.py = m.y }
    for (let i = 0; i < n; i++) { const m = M[i]; HIST[i].push({ x: m.x, y: m.y, vx: m.vx, vy: m.vy }); if (HIST[i].length > 30) HIST[i].shift() }
    if (pinY != null && carrier >= 0) { const pc = M[carrier]; pc.x = pinX; pc.y = pinY; pc.vx = 0; pc.vy = 0 }
    if (res.__pred) for (const pp of res.__pred) if (pp.ax == null && tNow >= pp.t - 1e-6) { pp.ax = M[pp.j].x; pp.ay = M[pp.j].y; pp.av = hyp(M[pp.j].vx, M[pp.j].vy) }
    frames.push(M.map(m => ({ x: m.x, y: m.y, vx: m.vx, vy: m.vy, i: m.i, a: m.a, dn: m.dn > t ? 1 : 0, e: m.eng ? 1 : 0, p: m.pose | 0 })))
    let bx = ball.x, by = ball.y, bz = ball.z, held = null, air = false, loose = false
    if (ball.st !== 'held') lastHeld = null
    if (ball.st === 'held') {
      if (ball.h >= 0) {
        held = ball.h; bx = M[ball.h].x; by = M[ball.h].y; bz = 1
        // a handoff: the ball goes from one man's hands to the other's over a few frames, never jumps
        if (lastHeld != null && lastHeld !== ball.h && lastHeld >= 0) handT = { p: { x: M[lastHeld].x, y: M[lastHeld].y }, t0: t }
        else if (lastHeld == null && balls.length && balls[balls.length - 1].air) handT = { p: { x: balls[balls.length - 1].x, y: balls[balls.length - 1].y }, t0: t }
        if (handT && t - handT.t0 < 0.15) { const k = (t - handT.t0) / 0.15, a = handT.p; bx = a.x + (bx - a.x) * k; by = a.y + (by - a.y) * k }
        lastHeld = ball.h
      } else { bx = ballX; by = losY; bz = 0 }
    } else if (ball.st === 'air') air = true
    else if (ball.st === 'loose') {
      ball.lx ??= ball.x; ball.ly ??= ball.y; ball.lt ??= t
      const k = clip((t - ball.lt) / 0.5, 0, 1)
      bx = ball.lx + (ball.x1 - ball.lx) * k * 0.3; by = ball.ly + (ball.y1 - ball.ly) * k * 0.3; bz = Math.max(0, (ball.z ?? 1) * (1 - k)); loose = true
    }
    balls.push({ x: bx, y: by, h: bz, held, air, loose })
    if (whistle < 0 && step === Math.round((tMax - 0.8) / DT) - 1) blowDead('time')
  }

  if (kickPlan) {
    const T = whistle >= 0 ? whistle : frames.length * DT
    const fi = Math.min(frames.length - 1, Math.round(T / DT)), cc = carrier >= 0 ? frames[fi][carrier] : null
    const tagK = outcome === 'td' ? 'TOUCHDOWN' : KP.kind === 'onside' ? (KP.got ? 'RECOVERED' : 'NOT THIS TIME') : outcome === 'tb' ? 'TOUCHBACK' : outcome === 'fair' ? 'FAIR CATCH' : 'TACKLED'
    return { res: { kick: true, natY: cc ? cc.y : null, misses: forcedMiss, late: forcedLate, outcome, T },
      anim: { frames, ball: balls, T, tag: tagK, endX: cc ? clip(cc.x, 0, W) : MID, carrier, tackler, dir, list, td: outcome === 'td', tBall: Math.min(tLand, T), snapT: SNAP, caughtAt, live: true, kick: true, why: outcome, misses: forcedMiss, late: forcedLate } }
  }
  // ── the result, in the engine's terms ──
  const T = whistle >= 0 ? whistle : frames.length * DT
  const c = carrier >= 0 ? M[carrier] : null
  const locOf = x => (Math.abs(x - ballX) < 6.5 ? 'middle' : (x - ballX) * dir > 0 ? 'right' : 'left')
  const clsOf = a => (a < 0 ? 'screen' : a <= 9 ? 'quick' : a <= 19 ? 'mid' : 'deep')
  const fiW = Math.min(frames.length - 1, Math.round(T / DT))
  const yardsOf = m => {
    if (!m) return 0
    if (outcome === 'td' && m.side === 'o') return yl
    const f = (frames[fiW][m.i].y - losY) * dir
    if (m.side === 'o' && f >= yl) return yl - 1
    if (m.side === 'o' && f <= -(100 - yl)) return -(100 - yl)
    return Math.round(f)
  }
  // the play on the game clock: snap to whistle, and the beat it takes to get the ball spotted
  // (an incompletion or a man out of bounds: the clock stops with the ball, there's no spot to wait on)
  res.dur = outcome === 'inc' || outcome === 'oob' ? Math.max(2.5, T - SNAP + 0.3) : Math.max(4, T - SNAP + 1.6)
  res.call = callId
  if (res.scrD) res.scrD.endF = +fwd(M[QB]).toFixed(1)
  res.cls = res.cls ?? cls
  res.cov = cov
  if (broke) res.broke = broke
  if (plan === 'sneak') res.sneakY = Math.round(pile.gain)
  if (plan === 'rpo') res.rpo = rpoPull ? 'pass' : 'run'
  if (C.fam === 'trick') res.trick = true
  if (outcome === 'inc' || (outcome === 'time' && !c)) {
    res.kind = 'pass'; res.comp = false; res.y = 0
    const tg = ball.tgt >= 0 ? M[ball.tgt] : null
    res.to = res.to ?? tg?.name ?? null; res.rt = tg?.rname ?? null
    if (catchSpot) { res.loc = locOf(catchSpot.x); res.cls = clsOf(fwd(catchSpot)) }
    tag = res.why === 'away' ? 'THROWN AWAY' : res.why === 'pbu' ? 'BROKEN UP' : res.why === 'batted' ? 'BATTED DOWN' : res.why === 'drop' ? 'DROPPED' : 'INCOMPLETE'
  } else if (res.kind === 'int') {
    const air = Math.max(-2, res.air ?? 0)
    const endF = outcome === 'td' ? -(100 - yl) - 1 : fwd(c)
    res.air = air
    res.ret = outcome === 'tb' ? 0 : Math.max(0, Math.round(air - endF))
    if (outcome === 'td') res.ret = Math.max(res.ret, air + (100 - yl))
    res.y = 0
    res.loc = locOf(res.pickAt.x); res.cls = clsOf(air)
  } else if (c && c.side === 'o') {
    const y = yardsOf(c)
    if (c.role === 'qb' && passer === QB && !designedRun() && !res.comp) {
      if (!everCrossed && fwd(c) < 0 && outcome !== 'oob') { res.kind = 'sack'; res.y = Math.min(0, y); res.fum = r() < (CALIB.drop.sackFum ?? 0.06) * (q.fum ?? 1); res.by = tackler >= 0 ? M[tackler].name : null; if (everEscaped) res.esc = true; tag = res.fum ? 'FUMBLE' : 'SACKED' }
      else { res.kind = 'scramble'; res.y = y; res.oob = outcome === 'oob'; res.fum = outcome === 'tackle' && r() < 0.008 * (q.fum ?? 1) }
    } else if (res.comp) {
      res.y = y; res.oob = outcome === 'oob'
      res.loc = locOf(catchSpot?.x ?? c.x); res.cls = clsOf(res.air)
      const T2 = CALIB.pass[`${res.cls}:${res.loc}`] ?? CALIB.pass['quick:middle']
      res.fum = outcome === 'tackle' && r() < T2.fum * 1.1 * (1 - 0.3 * (c.R.carry ?? 0))
    } else {
      res.kind = 'run'; res.y = plan === 'sneak' ? Math.min(res.sneakY, yl) : y; res.oob = outcome === 'oob'
      res.cls = plan === 'sneak' ? 'sneak' : plan === 'run' ? runCls : 'inside'
      const RT = CALIB.run[res.cls] ?? CALIB.run.inside
      res.fum = outcome === 'tackle' && r() < RT.fum * (c.role === 'qb' ? (q.fum ?? 1) * 1.3 : 1 - 0.3 * (c.R.carry ?? 0)) * 0.9
    }
    res.by = res.by ?? (tackler >= 0 ? M[tackler].name : null)
  }
  if (res.y >= yl && res.kind !== 'int') res.td = true
  if (plan === 'spike') tag = 'SPIKED'
  if (plan === 'kneel') tag = 'KNEEL'
  if (plan === 'fg') tag = (o.fg ?? { good: true }).good ? "IT'S GOOD" : 'NO GOOD'
  if (!tag) tag = outcome === 'td' ? 'TOUCHDOWN' : outcome === 'oob' ? 'OUT OF BOUNDS' : outcome === 'slide' ? 'DOWN' : (res.kind === 'run' || res.comp || res.kind === 'scramble') ? 'TACKLED' : null
  if (res.fum) tag = 'FUMBLE'
  if (res.kind === 'int' && outcome === 'td') tag = 'PICK SIX'
  if (res.kind !== 'int' && res.y <= -(100 - yl) && c) tag = 'SAFETY'
  const endX = c ? frames[fiW][carrier].x : ballX
  const anim = { frames, ball: balls, T, tag, endX: clip(endX, 0, W), carrier, tackler, dir, list, td: outcome === 'td', tBall: thrownAt >= 0 ? thrownAt : SNAP, snapT: SNAP, caughtAt, live: true }
  return { res, anim }
}

// the engine's live hook for a game: each scrimmage snap lined up (formOf) and played by all 22; the last snap's
// picture is kept for the field (last.anim). act: the engine's act (call, oob, route, to, tid); s: the state at the
// snap; def: the defense's call; q: the offense's quarterback.
export function liveRoller({ formOf, seedOf, last = {} }) {
  const fn = (act, s, def, q) => {
    const F = formOf(act, s)
    const mine = F.offTeam === 0
    const routeOf = mine ? Object.fromEntries(F.list.filter(m => m.side === 'o' && m.id && m.route).map(m => [m.id, m.route])) : null
    const action = act.route ? (act.route.roll ? 'boot' : act.route.pa ? 'pa' : null) : null
    // the clock: told to get out of bounds, or ahead late with the clock a friend (stay in, get down)
    const ld = s.score[s.pos] - s.score[1 - s.pos]
    const clock = act.oob ? 'stop' : ld > 0 && s.per === 4 && s.t <= 300 ? 'run' : null
    const { res, anim } = livePlay(F, {
      call: act.call, def, q, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!act.oob, clock, mine, routeOf,
      tid: mine ? act.tid ?? null : null, target: mine && act.tid == null ? act.to ?? null : null,
      action, actionLoc: act.route?.loc ?? null, seed: seedOf(act, s, def),
    })
    last.anim = anim; last.res = res; last.F = F
    return res
  }
  fn.last = last
  return fn
}

// A kick on the live bodies: the engine has already said how it comes out (a touchback, the spot of a return, a return
// all the way, an onside kick and who has it, a punt's net), so the field plays it with the same men, physics and
// tackling as a snap, and a return ends where the engine spotted it. A few versions of the return are played and the
// one that gets there most naturally (on the spot, with the man on him, the fewest tackles slipped) is the one shown.
//   KP: { kind: 'ko' | 'onside' | 'tb' | 'punt', land: {x, y}, hang, stop: spotY | null, td, got, fair, tb }
export function liveKick(F, KP, { seed = 1, tries = 10, most = 30 } = {}) {
  const yl = F.dir > 0 ? 100 - F.losY : F.losY
  const one = sd => livePlay(F, { call: 'kick', def: 'soft', yl, ytg: 10, down: 1, mine: false, seed: sd, kick: KP })
  if (KP.stop == null && !KP.td) return one(seed >>> 0)
  let best = null, bs = Infinity
  for (let j = 0; j < most && (j < tries || bs >= 1000); j++) {
    const out = one((seed + j * 7919) >>> 0), { res, anim } = out
    let ok
    if (KP.td) ok = res.outcome === 'td'
    else { const f = anim.frames[Math.min(anim.frames.length - 1, Math.round(anim.T / DT))], c = f[anim.carrier], tk = anim.tackler >= 0 ? f[anim.tackler] : null; ok = res.outcome === 'tackle' && Math.abs(c.y - KP.stop) < 0.05 && tk && hyp(tk.x - c.x, tk.y - c.y) < 3.2 }
    const sc = (ok ? 0 : 1000) + res.misses * 2 + res.late
    if (sc < bs) { bs = sc; best = out }
    if (sc === 0) break
  }
  return best
}
