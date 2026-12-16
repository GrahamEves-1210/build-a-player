// SIXTY FEET: one pitch, from both sides' secret calls, the batter's swing timing, both cards' ratings and the room's
// seeded rolls (spec §2 steps 1-7). Pure and deterministic: same state + calls + swing + rolls, same result.
// The worker runs it (live/src/sixtyRoom.js); practice runs it on the device; scripts/sixty checks it.
//
//   rollsFor(secret, pn)              the two seeded streams for pitch pn (the room secret is never sent before booking)
//   throwPitch(s, pitCall, r)         the pitch that's thrown: type, mph, the miss (where it really goes), the break, the
//                                     flight time. It is what `pitch {pn, go, path}` carries (pathOf: the public part)
//   swingEl(...)                      the lag check: the device's press time, trusted or replaced by the server's view
//   resolvePitch(s, pitCall, batCall, path, swing, r)   → PitchResult, which rules.js applyResult applies
import { seeded } from '../rng.js'
import { clamp, lerp } from '../mg/kit.js'
import { locate, flightMs, inZone, contactOf, inPlay, hitterOf, SWINGS, REL_Z, gauss } from '../mg/baseballModel.js'
import {
  T, CELLS, CELL_X, CELL_Y, CHASE_AT, PITCHOUT_AT, EDGE_BAND, FRAME_SWING, DIS_SWING, SD_LO, SD_HI, MAX_EFFORT, RELEASE,
  SLIDE_STEP_MPH, BREAK_FOOL, STUFF_WIN, STUFF_EV, REACH, REACH_W, BARREL_SD, BARREL_R, REACH_SAT, REACH_LOOK_ANY, WIN_SAT, FOOL_SAT, FOOL_VIS, CONTACT_SPREAD, POWER_SPREAD, WIN_MPH, VEL_POW, CLUTCH_SWING, SEQ,
  VISION_SAVE, FOUL_K, EV_ADD, LOC_EV, HIT_BASE, DEF_HIT, DP_BASE, DP_FLD, DP_SPD, ARM_XB, ARM_SF_M, SPD_IFH, BSR_SEND, STEAL, SWING_LAG_CAP_MS,
  SWING_EARLY_SLACK, SWING_LATE_SLACK, PACE, g01,
} from './tune.js'
import { batSeat, pitSeat, handOf, arsenalFor, fatigueOf, composureOf, leverage, sendFrom } from './rules.js'

/**
 * The pitcher's call (secret until `result`).
 * @typedef {Object} PitCall
 * @property {'FB'|'SL'|'CB'|'CH'|'CT'} type   one he throws (anything else is thrown as his fastball)
 * @property {string} target        'c0'..'c8' (tune CELLS) or a chase spot 'up' | 'down' | 'in' | 'away'
 * @property {'normal'|'max'} effort
 * @property {'perfect'|'good'|'poor'} release   the meter's result (the CPU's catcher's sign: 'good')
 * @property {boolean} [slide]      a slide step (only with a runner on first and second open)
 * @property {boolean} [pitchout]   a pitchout (only with a runner on)
 * @property {boolean} [ibb]        an intentional walk: no pitch is thrown
 */
/**
 * The batter's call (secret until `result`).
 * @typedef {Object} BatCall
 * @property {'ANY'|'FB'|'SL'|'CB'|'CH'|'CT'} sit
 * @property {string} look          'ANY' or 'c0'..'c8'
 * @property {'contact'|'power'} swing
 * @property {boolean} [send]       send the runner (only with a runner on first or second and the next base open)
 */
/**
 * The thrown pitch (the room keeps all of it; `pathOf` is the public part sent in `pitch`).
 * @typedef {{pn:number, type:string, mph:number, rel:{x:number,y:number,z:number}, to:{x:number,y:number}, aim:{x:number,y:number}, M:{x:number,y:number}, A:number, q:number, T:number, pitchout:boolean}} Path
 */

export const rollsFor = (secret, pn) => ({ pitch: seeded(`${secret}:${pn}:p`), play: seeded(`${secret}:${pn}:r`) })

// a call's target at the plate (metres). hand: the hitter's (1 right, -1 left); in = toward him
export function targetAt(target, hand = 1) {
  const i = CELLS.indexOf(target)
  if (i >= 0) return { x: CELL_X[i % 3], y: CELL_Y[Math.floor(i / 3)] }
  if (target === 'up') return { ...CHASE_AT.up }
  if (target === 'down') return { ...CHASE_AT.down }
  if (target === 'in') return { x: -hand * CHASE_AT.side, y: CHASE_AT.sideY }
  if (target === 'away') return { x: hand * CHASE_AT.side, y: CHASE_AT.sideY }
  return { x: 0, y: CELL_Y[1] }
}
export const lookAt = look => (CELLS.includes(look) ? targetAt(look) : { x: 0, y: CELL_Y[1] })

/**
 * Clean a pitcher's call against what this pitch allows (proto.js validates the shape; this applies the game's rules).
 * @returns {PitCall}
 */
export function legalPitCall(s, c) {
  const a = arsenalFor(s), on = s.bases.some(Boolean)
  const type = a.keys.includes(c?.type) ? c.type : 'FB'
  const target = CELLS.includes(c?.target) || ['up', 'down', 'in', 'away'].includes(c?.target) ? c.target : 'c4'
  return {
    type, target, effort: c?.effort === 'max' ? 'max' : 'normal',
    release: ['perfect', 'good', 'poor'].includes(c?.release) ? c.release : 'good',
    slide: !!c?.slide && s.bases[0] && !s.bases[1], pitchout: !!c?.pitchout && on, ibb: !!c?.ibb,
  }
}
/** @returns {BatCall} */
export function legalBatCall(s, c) {
  const a = arsenalFor(s)
  return {
    sit: a.keys.includes(c?.sit) ? c.sit : 'ANY', look: CELLS.includes(c?.look) ? c.look : 'ANY',
    swing: c?.swing === 'power' ? 'power' : 'contact', send: !!c?.send && sendFrom(s) >= 0,
  }
}

/**
 * Step 1 and 2: the command and the pitch's flight.
 * @param {import('./rules.js').SixtyState} s
 * @param {PitCall} pc   (legalPitCall first)
 * @param {() => number} r   rollsFor(...).pitch
 * @returns {?Path}  null for an intentional walk
 */
export function throwPitch(s, pc, r) {
  if (pc.ibb) return null
  const A = arsenalFor(s), hand = handOf(s), P0 = A[pc.type] ?? A.FB, type = A[pc.type] ? pc.type : 'FB'
  const fat = fatigueOf(s), rel = RELEASE[pc.release] ?? RELEASE.good, max = pc.effort === 'max'
  const aim = pc.pitchout ? { x: hand * PITCHOUT_AT.x, y: PITCHOUT_AT.y } : targetAt(pc.target, hand)
  const sd = lerp(SD_LO, SD_HI, A.control) * fat.sd * (max ? MAX_EFFORT.sd : 1) * rel.sd * composureOf(s) * (pc.pitchout ? 0.5 : 1)
  const to = locate(aim, sd, r)
  const mph = (pc.pitchout ? A.FB.mph - 4 : P0.mph) - fat.mph + (max ? (type === 'FB' ? MAX_EFFORT.fb : MAX_EFFORT.other) : 0) - (pc.slide ? SLIDE_STEP_MPH : 0) + gauss(r) * 0.5
  const brk = rel.brk
  const path = {
    pn: s.pn + 1, type: pc.pitchout ? 'FB' : type, mph, rel: { x: -0.42 * A.hand, y: 1.8, z: REL_Z }, to, aim,
    M: { x: P0.M.x * brk, y: P0.M.y * brk }, A: P0.A, q: clamp(P0.q * fat.stuff * (0.5 + 0.5 * brk), 0, 1), pitchout: !!pc.pitchout,
  }
  path.T = flightMs(path)
  return path
}
// what `pitch` sends everyone: the flight, not the aim (the intended target is revealed only in `result`)
// (q: the pitch's stuff, which its grade on the pitcher's public card already says; pitchout: plain to see from the
// box. Both added for the client's own read of the pitch: cpu.js cpuSwing reads them)
export const pathOf = p => (p ? { pn: p.pn, type: p.type, mph: Math.round(p.mph * 10) / 10, rel: p.rel, to: p.to, M: p.M, A: p.A, T: Math.round(p.T), q: Math.round(p.q * 1000) / 1000, pitchout: !!p.pitchout } : null)
// the press, ms from `go`, that's perfectly on time for this swing
export const idealEl = (path, sw) => T.WINDUP + path.T - (SWINGS[sw] ?? SWINGS.contact).ms

/**
 * The lag check for a swing (spec §2 "Lag compensation for the swing"). el: the device's ms from `go` to the press;
 * recvAt, goAt: the server's clock; rtt: the seat's smoothed RTT. Returns the el the referee uses, or null (a take:
 * it came after the resolve deadline).
 */
export function swingEl({ el, recvAt, goAt, rtt, plateMs }) {
  const lag = Math.min(Math.max(0, rtt || 0), SWING_LAG_CAP_MS)
  if (plateMs != null && recvAt > goAt + plateMs + lag + T.RESOLVE_PAD) return null
  const A = recvAt - goAt
  if (Number.isFinite(el) && el - SWING_EARLY_SLACK <= A && A <= el + lag + SWING_LATE_SLACK) return el
  return A - (rtt || 0) / 2
}

/**
 * Steps 3-7: the take or the swing, the contact, the ball in play, the steal.
 * @param {import('./rules.js').SixtyState} s
 * @param {PitCall} pc
 * @param {BatCall} bc
 * @param {?Path} path         throwPitch's (null for an intentional walk)
 * @param {?{el:number}} swing the press (ms from `go`, after swingEl), or null for a take
 * @param {() => number} r     rollsFor(...).play
 * @returns {PitchResult}
 *
 * @typedef {Object} PitchResult
 * @property {number} pn
 * @property {'ball'|'strike'|'whiff'|'foul'|'play'|'ibb'} kind
 * @property {boolean} [ibb]
 * @property {?Path} pitch
 * @property {'normal'|'max'} effort
 * @property {boolean} swung
 * @property {?number} el       the press the referee used (ms from `go`), null for a take
 * @property {?number} e        ms late (+) or early (−) against square
 * @property {?Object} contact  contactOf's { kind, d, tq, ev, la, phi, q }
 * @property {?Object} play     inPlay's { kind, runs, outs, out, word, call, dist, at, hang }
 * @property {?{from:number, safe:boolean, double:boolean, hitAndRun:boolean, p:number, call:string}} steal
 * @property {?boolean} edge    a take on the edge: the umpire's call
 * @property {{pit:PitCall, bat:BatCall}} reveal   THE CALL (sent in `result`)
 * @property {number} ms        the estimated beat this pitch takes (pace)
 */
export function resolvePitch(s, pc, bc, path, swing, r) {
  const B = batSeat(s), P = pitSeat(s)
  const bat = s.cards[B].bat, def = s.cards[P].bat
  const reveal = { pit: pc, bat: bc }
  const base = { pn: s.pn + 1, effort: pc.effort, reveal, pitch: path, swung: false, el: null, e: null, contact: null, play: null, steal: null, edge: null }
  if (pc.ibb || !path) return { ...base, kind: 'ibb', ibb: true, effort: 'normal', ms: PACE.callAvg + T.RES_STAMP }
  const hand = handOf(s), two = s.count.s === 2, ball = path.to
  const CON = g01(bat.contact), POW = g01(bat.power), DIS = g01(bat.eye), VIS = g01(bat.avoidK), CLU = g01(bat.clutch)
  const SPD = g01(bat.speed), BSR = g01(bat.baserunning), FLD = g01(def.fielding), ARM = g01(def.arm)
  const from = bc.send ? sendFrom(s) : -1
  let kind, contact = null, play = null, edge = null, e = null
  // a press long after the plate is frozen: a take
  const swung = !!swing && Number.isFinite(swing.el) && swing.el - (T.WINDUP + path.T) <= T.FROZEN_AFTER
  if (!swung) {
    // Step 3, the take: the umpire. The edge band is his call, tilted by the catcher's framing (the pitching side's
    // Fielding) and against the hitter's Discipline
    edge = inZone(ball.x, ball.y, EDGE_BAND) && !inZone(ball.x, ball.y, -EDGE_BAND)
    const strike = edge ? r() < clamp(0.5 + FRAME_SWING * (FLD - 0.5) - DIS_SWING * (DIS - 0.5), 0.05, 0.95) : inZone(ball.x, ball.y)
    kind = strike ? 'strike' : 'ball'
  } else {
    // Step 4, the swing. The barrel starts on his LOOK and moves toward the ball by his reach; the late break pulls
    // the ball off the line he read (the pitch's stuff: how much of the break he misses)
    const sw = bc.swing === 'power' ? 'power' : 'contact'
    const satRight = bc.sit !== 'ANY' && bc.sit === path.type, satWrong = bc.sit !== 'ANY' && !satRight
    const sat = satRight ? 'right' : satWrong ? 'wrong' : 'any'
    const look = lookAt(bc.look)
    const CONs = g01(6 + CONTACT_SPREAD * ((Number(bat.contact) || 0) - 6))
    const reach = lerp(REACH[0], REACH[1], REACH_W * CONs + (1 - REACH_W) * VIS) * REACH_SAT[sat] * (bc.look === 'ANY' ? REACH_LOOK_ANY : 1)
    const fool = lerp(BREAK_FOOL[0], BREAK_FOOL[1], path.q) * (satRight ? FOOL_SAT : 1) * (1 + FOOL_VIS * (0.5 - VIS))
    const want = { x: ball.x - path.M.x * fool, y: ball.y - path.M.y * fool }
    const dx = want.x - look.x, dy = want.y - look.y, dl = Math.hypot(dx, dy), k = dl > reach ? reach / dl : 1
    const bsd = lerp(BARREL_SD[0], BARREL_SD[1], CON) * (satRight ? 0.8 : 1)
    const pci = { x: look.x + dx * k + gauss(r) * bsd * 0.6, y: look.y + dy * k + gauss(r) * bsd }
    // the timing window: his Contact, the velocity, the guess, Clutch in leverage, the sequence, the pitch's stuff
    const hc = hitterOf(6 + CONTACT_SPREAD * ((Number(bat.contact) || 0) - 6)), hp = hitterOf(6 + POWER_SPREAD * ((Number(bat.power) || 0) - 6))
    // (velocity: his heater's, which every pitch plays off: a 99 arm's changeup is as hard to square up as a 94 arm's)
    const heat = path.type === 'FB' ? path.mph : arsenalFor(s).FB.mph
    let win = hc.win * Math.pow(WIN_MPH / heat, VEL_POW) * WIN_SAT[sat] * (1 - STUFF_WIN * (path.q - 0.5))
    if (leverage(s)) win *= 1 + CLUTCH_SWING * 2 * (CLU - 0.5)
    const last = s.last
    if (last) {
      if (Math.abs(last.mph - path.mph) >= SEQ.speed) win *= SEQ.speedWin
      if (Math.abs(last.y - ball.y) > SEQ.level) win *= SEQ.levelWin
      if (last.type === path.type && Math.hypot(last.x - ball.x, last.y - ball.y) < SEQ.same) win *= SEQ.sameWin
    }
    const H = { R: hc.R * BARREL_R, win, evMax: hp.evMax, t: hc.t }
    e = swing.el - idealEl(path, sw)
    contact = contactOf(sw, H, ball, pci, e, hand, path.mph, r, two)
    // Vision: with two strikes, a near miss he gets a piece of
    if (contact.kind === 'whiff' && two && contact.d <= 1.18 && contact.tq <= 2.5 && r() < VISION_SAVE * VIS) contact = { ...contact, kind: 'foul', saved: true }
    // a tip: a foul, except with two strikes the catcher can hold it (strike three) about four times in ten
    if (contact.kind === 'tip') contact = { ...contact, kind: two && r() < 0.4 ? 'whiff' : 'foul', tip: true }
    // contact that isn't squared up is mostly fouled off (a real swing's contact is about half fouls)
    if (contact.kind === 'play' && r() < FOUL_K * Math.pow(1 - contact.q, 1.2)) contact = { ...contact, kind: 'foul', weak: true }
    kind = contact.kind
    if (kind === 'play') {
      // Step 5: in play, with the defence (the pitching side's batter card) and the runners (the batting side's)
      const runnerOn = s.bases.some(Boolean), hitAndRun = from >= 0
      const dp = hitAndRun ? 0.1 : clamp(DP_BASE + DP_FLD * FLD - DP_SPD * (SPD - 0.5), 0.05, 0.95)
      const mod = { hit: HIT_BASE * (1 - DEF_HIT * (FLD - 0.5)), ifh: SPD_IFH * SPD, xb: 1 - ARM_XB * ARM, send: BSR_SEND * BSR, sfM: ARM_SF_M * ARM }
      const centre = clamp(1 - Math.hypot(ball.x / 0.25, (ball.y - 0.78) / 0.3), 0, 1)
      play = inPlay({ ev: contact.ev + EV_ADD - STUFF_EV * (path.q - 0.5) - LOC_EV * (1 - centre), la: contact.la, phi: contact.phi, q: contact.q }, r, { on: [...s.bases], outs: s.outs, dp, send: hitAndRun && runnerOn, mod })
    }
  }
  // Step 6, the steal: the runner goes at the release. Put in play it was a hit-and-run (settled in the play); on ball
  // four it's moot (the walk moves whoever is forced); otherwise the throw
  let steal = null
  if (from >= 0) {
    const double = from === 1 && s.bases[0]
    if (kind === 'play') steal = { from, safe: true, double, hitAndRun: true, p: 1, call: '' }
    else if (!(kind === 'ball' && s.count.b === 3)) {
      const p = clamp(STEAL.base + STEAL.spd * SPD + STEAL.bsr * BSR - STEAL.arm * ARM - (pc.slide ? STEAL.slide : 0) - (path.pitchout ? STEAL.pitchout : 0), STEAL.lo, STEAL.hi)
      const safe = r() < p, base = from === 0 ? 'second' : 'third'
      steal = { from, safe, double, hitAndRun: false, p, call: safe ? `${double ? 'A double steal' : `Stole ${base}`}, in ahead of the throw` : `${path.pitchout ? 'The pitchout, and' : 'The throw is there,'} caught stealing ${base}` }
    }
  }
  // the beat this pitch takes on the clock (pace: the call window, the lock, the lead, the windup, the flight, the result)
  const resMs = kind === 'play' ? (play.kind === 'HR' ? T.RES_HR : play.out ? T.RES_OUT : T.RES_HIT) : kind === 'ball' || kind === 'strike' ? T.RES_BALL : T.RES_WHIFF
  const ms = PACE.callAvg + T.LOCK_BEAT + T.GO_LEAD + T.WINDUP + path.T + Math.max(0, resMs - T.OVERLAP)
  return { ...base, kind, swung, el: swung ? swing.el : null, e, contact, play, steal, edge, ms }
}
