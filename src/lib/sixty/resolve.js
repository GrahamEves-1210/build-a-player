// SIXTY FEET: one turn (one pitch), from both sides' secret picks, both cards' ratings and the room's seeded rolls.
// RULES_V 2, the turn-based duel (owner 12-16): nobody's timing counts. What the swing's timing used to decide is a
// seeded roll here, its spread set by the read (the pitch he sat on, the spot he looked at) and his Contact, so the same
// state + picks + secret always give the same result (a booked game replays from its secret).
// The worker runs it (live/src/sixtyRoom.js); practice runs it on the device; scripts/sixty checks it.
//
//   rollsFor(secret, pn)              the two seeded streams for pitch pn (the room secret is never sent before booking)
//   legalPitCall / legalBatCall       a pick cleaned against what this pitch allows (the stocks, a runner to hold)
//   throwPitch(s, pitCall, r)         where the pitch really goes (his command), its speed, break and stuff
//   resolvePitch(s, pitCall, batCall, path, r)   → PitchResult (with the verdict word), which rules.js applyResult applies
import { seeded } from '../rng.js'
import { clamp, lerp } from '../mg/kit.js'
import { locate, flightMs, inZone, offZone, contactOf, inPlay, hitterOf, SWINGS, REL_Z, gauss } from '../mg/baseballModel.js'
import {
  T, CELLS, CELL_X, CELL_Y, CHASE_AT, BORDER, CORNER_AT, EDGE_BAND, FRAME_SWING, DIS_SWING, SD_LO, SD_HI, MAX_EFFORT, MAX_STUFF,
  SLIDE_STEP_MPH, BREAK_FOOL, STUFF_WIN, STUFF_EV, REACH, REACH_W, BARREL_SD, BARREL_R, REACH_SAT, REACH_LOOK_ANY, WIN_SAT, FOOL_SAT, FOOL_VIS,
  CONTACT_SPREAD, POWER_SPREAD, WIN_MPH, VEL_POW, CLUTCH_SWING, SEQ, VISION_SAVE, FOUL_K, EV_ADD, LOC_EV, HIT_BASE, DEF_HIT,
  DP_BASE, DP_FLD, DP_SPD, ARM_XB, ARM_SF_M, SPD_IFH, BSR_SEND, STEAL, SWING_LAG_CAP_MS, SWING_EARLY_SLACK, SWING_LATE_SLACK,
  PACE, REVEAL, TIME_SD, TIME_ADJUST, HITTER_COUNT_SD, NEAR, FREEZE, AWAY_ZONE_SWING, CHASE_P, FAMILIAR, POWER_SWING, g01,
} from './tune.js'
import { batSeat, pitSeat, handOf, arsenalFor, fatigueOf, composureOf, leverage, sendFrom } from './rules.js'

/**
 * The pitcher's pick (secret until `result`).
 * @typedef {Object} PitCall
 * @property {'FB'|'SL'|'CB'|'CH'|'CT'} pitch   one he throws (anything else is thrown as his fastball)
 * @property {string} cell          'c0'..'c8' (tune CELLS, the zone) or a border spot (tune BORDER: up, down, in, away,
 *                                  upin, upaway, downin, downaway; in / away by the hitter's hand)
 * @property {boolean} max          MAX EFFORT (one of his stock: more velocity and stuff, less command, tires him)
 * @property {boolean} [hold]       hold the runner (a slide step: -1 mph, steals much harder). Only with a runner who can go
 * @property {boolean} [ibb]        an intentional walk: no pitch is thrown
 */
/**
 * The batter's pick (secret until `result`).
 * @typedef {Object} BatCall
 * @property {'take'|'guess'|'away'} swing   TAKE (no swing), a GUESS (sitting on `sit` at `look`), or SWING AWAY
 * @property {'FB'|'SL'|'CB'|'CH'|'CT'} [sit] the pitch he's sitting on (guess only)
 * @property {string} [look]        the zone cell he's looking at (guess only)
 * @property {boolean} power        a POWER swing (one of his stock)
 * @property {boolean} [steal]      send the runner (only with a runner on first or second and the next base open)
 */
/**
 * The thrown pitch (`pathOf` is what the stage draws: where it went, its speed and break; the aim only in the reveal).
 * @typedef {{pn:number, type:string, mph:number, rel:{x:number,y:number,z:number}, to:{x:number,y:number}, aim:{x:number,y:number}, M:{x:number,y:number}, A:number, q:number, T:number, hold:boolean}} Path
 */

export const rollsFor = (secret, pn) => ({ pitch: seeded(`${secret}:${pn}:p`), play: seeded(`${secret}:${pn}:r`) })
export const SPOTS = [...CELLS, ...BORDER]

// a spot at the plate (metres). hand: the hitter's (1 right, -1 left); in = toward him
export function targetAt(target, hand = 1) {
  const i = CELLS.indexOf(target)
  if (i >= 0) return { x: CELL_X[i % 3], y: CELL_Y[Math.floor(i / 3)] }
  if (target === 'up') return { ...CHASE_AT.up }
  if (target === 'down') return { ...CHASE_AT.down }
  if (target === 'in') return { x: -hand * CHASE_AT.side, y: CHASE_AT.sideY }
  if (target === 'away') return { x: hand * CHASE_AT.side, y: CHASE_AT.sideY }
  if (target === 'upin') return { x: -hand * CORNER_AT.side, y: CORNER_AT.up }
  if (target === 'upaway') return { x: hand * CORNER_AT.side, y: CORNER_AT.up }
  if (target === 'downin') return { x: -hand * CORNER_AT.side, y: CORNER_AT.down }
  if (target === 'downaway') return { x: hand * CORNER_AT.side, y: CORNER_AT.down }
  return { x: 0, y: CELL_Y[1] }
}
export const lookAt = look => (CELLS.includes(look) ? targetAt(look) : { x: 0, y: CELL_Y[1] })

/** A pitcher's pick, cleaned against what this pitch allows. @returns {PitCall} */
export function legalPitCall(s, c) {
  const a = arsenalFor(s), P = pitSeat(s)
  const pitch = a.keys.includes(c?.pitch) ? c.pitch : a.keys.includes(c?.type) ? c.type : 'FB'
  const cell = SPOTS.includes(c?.cell) ? c.cell : SPOTS.includes(c?.target) ? c.target : 'c4'
  return {
    pitch, cell, max: !!c?.max && (s.stock?.max?.[P] ?? 0) > 0,
    hold: !!c?.hold && sendFrom(s) >= 0, ibb: !!c?.ibb,
  }
}
/** A batter's pick, cleaned. A guess with no pitch he could see is SWING AWAY. @returns {BatCall} */
export function legalBatCall(s, c) {
  const a = arsenalFor(s), B = batSeat(s)
  let swing = ['take', 'guess', 'away'].includes(c?.swing) ? c.swing : 'take'
  const sit = a.keys.includes(c?.sit) ? c.sit : null
  if (swing === 'guess' && !sit) swing = 'away'
  return {
    swing, sit: swing === 'guess' ? sit : null, look: swing === 'guess' ? (CELLS.includes(c?.look) ? c.look : 'c4') : null,
    power: swing !== 'take' && !!c?.power && (s.stock?.power?.[B] ?? 0) > 0,
    steal: !!c?.steal && sendFrom(s) >= 0,
  }
}

// how familiar the hitters are with this pitch today: its stuff × this (FAMILIAR)
export function familiarity(s, type, seat = pitSeat(s)) {
  const n = s.used?.[seat]?.[type] ?? 0
  return 1 - Math.min(FAMILIAR.cap, FAMILIAR.per * Math.max(0, n - FAMILIAR.free))
}

/**
 * The command and the pitch's flight.
 * @returns {?Path}  null for an intentional walk
 */
export function throwPitch(s, pc, r) {
  if (pc.ibb) return null
  const A = arsenalFor(s), hand = handOf(s), type = A[pc.pitch] ? pc.pitch : 'FB', P0 = A[type]
  const fat = fatigueOf(s), max = !!pc.max
  const aim = targetAt(pc.cell, hand)
  const sd = lerp(SD_LO, SD_HI, A.control) * fat.sd * (max ? MAX_EFFORT.sd : 1) * composureOf(s)
  // (rounded: a booked game replays the same on any engine, whatever its last floating-point digit)
  const r4 = v => Math.round(v * 1e4) / 1e4, l = locate(aim, sd, r), to = { x: r4(l.x), y: r4(l.y) }
  const mph0 = P0.mph - fat.mph + (max ? (type === 'FB' ? MAX_EFFORT.fb : MAX_EFFORT.other) : 0) - (pc.hold ? SLIDE_STEP_MPH : 0) + gauss(r) * 0.5
  const mph = Math.round(mph0 * 100) / 100
  const q = clamp((P0.q + (max ? MAX_STUFF : 0)) * fat.stuff * familiarity(s, type), 0, 1)
  const path = { pn: s.pn + 1, type, mph, rel: { x: -0.42 * A.hand, y: 1.8, z: REL_Z }, to, aim, M: { ...P0.M }, A: P0.A, q, hold: !!pc.hold }
  path.T = flightMs(path)
  return path
}
// what the stage draws: the flight (the aim is in the reveal's calls)
export const pathOf = p => (p ? { pn: p.pn, type: p.type, mph: Math.round(p.mph * 10) / 10, rel: p.rel, to: { x: +p.to.x.toFixed(3), y: +p.to.y.toFixed(3) }, M: p.M, A: p.A, T: Math.round(p.T), q: Math.round(p.q * 1000) / 1000 } : null)
// (RULES_V 1's swing timing: kept for an old caller, unused by the turn-based room)
export const idealEl = (path, sw) => T.WINDUP + path.T - (SWINGS[sw] ?? SWINGS.contact).ms
export function swingEl({ el, recvAt, goAt, rtt, plateMs }) {
  const lag = Math.min(Math.max(0, rtt || 0), SWING_LAG_CAP_MS)
  if (plateMs != null && recvAt > goAt + plateMs + lag + T.RESOLVE_PAD) return null
  const A = recvAt - goAt
  if (Number.isFinite(el) && el - SWING_EARLY_SLACK <= A && A <= el + lag + SWING_LATE_SLACK) return el
  return A - (rtt || 0) / 2
}

const BREAKING = new Set(['SL', 'CB', 'CH'])

/**
 * The turn: the take or the swing, the contact, the ball in play, the steal, the verdict.
 * @param {import('./rules.js').SixtyState} s
 * @param {PitCall} pc   (legalPitCall first)
 * @param {BatCall} bc   (legalBatCall first)
 * @param {?Path} path   throwPitch's (null for an intentional walk)
 * @param {() => number} r   rollsFor(...).play
 * @returns {PitchResult}
 *
 * @typedef {Object} PitchResult
 * @property {number} pn
 * @property {'ball'|'strike'|'whiff'|'foul'|'play'|'ibb'} kind
 * @property {boolean} [ibb]
 * @property {?Path} pitch
 * @property {boolean} swung
 * @property {?number} e        the timing roll (ms late + / early −), for the stage's swing
 * @property {?Object} contact  contactOf's { kind, d, tq, ev, la, phi, q }
 * @property {?Object} play     inPlay's { kind, runs, outs, out, word, call, dist, at, hang }
 * @property {?{from:number, safe:boolean, double:boolean, hitAndRun:boolean, p:number, call:string}} steal
 * @property {?boolean} edge    a take on the edge: the umpire's call
 * @property {{type:boolean, spot:boolean}} read   the batter's read: the pitch right, the spot right (a guess only)
 * @property {string} verdict   the reveal's word (VERDICTS)
 * @property {?{side:'bat'|'pit', trait:string, grade:number}} note   the rating that showed (the reveal's line)
 * @property {{pit:PitCall, bat:BatCall}} reveal   both picks
 * @property {number} ms        the turn's beat on the clock (pace)
 */
export const VERDICTS = ['SAT ON IT', 'BARRELED', 'FOOLED', 'CHASED', 'GOOD EYE', 'PAINTED', 'FROZE HIM', 'CAUGHT LOOKING', 'MISSED HIS SPOT',
  'BLEW IT BY HIM', 'STAYED ALIVE', 'GOT A PIECE', 'LOCATED', 'JAMMED', 'PUT ON', 'TOOK ONE', 'NOT CLOSE', 'SWUNG THROUGH']
export function resolvePitch(s, pc, bc, path, r) {
  const B = batSeat(s), P = pitSeat(s)
  const bat = s.cards[B].bat, def = s.cards[P].bat, pit = s.cards[P].pit
  const reveal = { pit: pc, bat: bc }
  const base = { pn: s.pn + 1, reveal, pitch: path, swung: false, e: null, contact: null, play: null, steal: null, edge: null, read: { type: false, spot: false }, note: null }
  if (pc.ibb || !path) return { ...base, kind: 'ibb', ibb: true, verdict: 'PUT ON', ms: PACE.callAvg + REVEAL.ibb }
  const hand = handOf(s), two = s.count.s === 2, ball = path.to, A = arsenalFor(s)
  const CON = g01(bat.contact), DIS = g01(bat.eye), VIS = g01(bat.avoidK), CLU = g01(bat.clutch)
  const SPD = g01(bat.speed), BSR = g01(bat.baserunning), FLD = g01(def.fielding), ARM = g01(def.arm)
  const from = bc.steal ? sendFrom(s) : -1
  const inZ = inZone(ball.x, ball.y), off = offZone(ball.x, ball.y)
  const guess = bc.swing === 'guess'
  const sat = guess ? (bc.sit === path.type ? 'right' : 'wrong') : 'any'
  const look = guess ? lookAt(bc.look) : lookAt('c4')
  const near = guess && Math.hypot(look.x - ball.x, look.y - ball.y) <= NEAR
  const read = { type: sat === 'right', spot: near }
  // the swing decision, from his pick: TAKE never swings; a guess and SWING AWAY swing at strikes (a guess may freeze on
  // a strike he wasn't looking for), and chase a ball by his Discipline, how far off it is and the pitch's stuff
  let swung = false
  if (bc.swing !== 'take') {
    let p
    if (inZ) p = guess ? (sat === 'wrong' && !near ? 1 - FREEZE * (1 - VIS / 2) * (two ? 0.5 : 1) : 1) : AWAY_ZONE_SWING
    else {
      const k = guess ? (sat === 'right' ? (Math.hypot(look.x - ball.x, look.y - ball.y) < NEAR * 2 ? CHASE_P.satRight : 1) : CHASE_P.satWrong) : CHASE_P.away
      p = CHASE_P.base * (1 - CHASE_P.dis * DIS) * Math.exp(-off / CHASE_P.off) * (two ? CHASE_P.two : 1) * k * (1 + CHASE_P.stuff * (path.q - 0.5))
    }
    swung = r() < clamp(p, 0, 1)
  }
  let kind, contact = null, play = null, edge = null, e = null
  if (!swung) {
    // the take: the umpire. The edge band is his call, tilted by the catcher's framing (the pitching side's Fielding)
    // and against the hitter's Discipline
    edge = inZone(ball.x, ball.y, EDGE_BAND) && !inZone(ball.x, ball.y, -EDGE_BAND)
    const strike = edge ? r() < clamp(0.5 + FRAME_SWING * (FLD - 0.5) - DIS_SWING * (DIS - 0.5), 0.05, 0.95) : inZ
    kind = strike ? 'strike' : 'ball'
  } else {
    const sw = bc.power ? 'power' : 'contact'
    // the timing, rolled: square for the pitch he sat on (his Contact's spread); set for another speed when he sat on
    // another pitch, or for a fastball a touch slower on SWING AWAY (he's partly made it up by the time he swings)
    const expMph = sat === 'right' ? path.mph : sat === 'wrong' ? A[bc.sit].mph : A.FB.mph - 2.5
    const bias = (flightMs({ ...path, mph: expMph }) - path.T) * TIME_ADJUST
    const ahead = s.count.b > s.count.s && s.count.b >= 2
    const sd = lerp(TIME_SD[sat][0], TIME_SD[sat][1], CON) * (ahead ? HITTER_COUNT_SD : 1)
    e = bias + gauss(r) * sd
    // the barrel: from his look toward the ball by his reach; the late break pulls the ball off the line he read
    const CONs = g01(6 + CONTACT_SPREAD * ((Number(bat.contact) || 0) - 6))
    const reach = lerp(REACH[0], REACH[1], REACH_W * CONs + (1 - REACH_W) * VIS) * REACH_SAT[sat] * (guess ? 1 : REACH_LOOK_ANY)
    const fool = lerp(BREAK_FOOL[0], BREAK_FOOL[1], path.q) * (sat === 'right' ? FOOL_SAT : 1) * (1 + FOOL_VIS * (0.5 - VIS))
    const want = { x: ball.x - path.M.x * fool, y: ball.y - path.M.y * fool }
    const dx = want.x - look.x, dy = want.y - look.y, dl = Math.hypot(dx, dy), k = dl > reach ? reach / dl : 1
    const bsd = lerp(BARREL_SD[0], BARREL_SD[1], CON) * (sat === 'right' ? 0.8 : 1)
    const pci = { x: look.x + dx * k + gauss(r) * bsd * 0.6, y: look.y + dy * k + gauss(r) * bsd }
    // the window: his Contact, the velocity, the guess, Clutch in leverage, the sequence, the pitch's stuff
    const hc = hitterOf(6 + CONTACT_SPREAD * ((Number(bat.contact) || 0) - 6)), hp = hitterOf(6 + POWER_SPREAD * ((Number(bat.power) || 0) - 6))
    let win = hc.win * Math.pow(WIN_MPH / A.FB.mph, VEL_POW) * WIN_SAT[sat] * (1 - STUFF_WIN * (path.q - 0.5))
    if (leverage(s)) win *= 1 + CLUTCH_SWING * 2 * (CLU - 0.5)
    const last = s.last
    if (last) {
      if (Math.abs(last.mph - path.mph) >= SEQ.speed) win *= SEQ.speedWin
      if (Math.abs(last.y - ball.y) > SEQ.level) win *= SEQ.levelWin
      if (last.type === path.type && Math.hypot(last.x - ball.x, last.y - ball.y) < SEQ.same) win *= SEQ.sameWin
    }
    const H = { R: hc.R * BARREL_R * (bc.power ? POWER_SWING.R : 1), win: win * (bc.power ? POWER_SWING.win : 1), evMax: hp.evMax, t: hc.t }
    contact = contactOf(sw, H, ball, pci, e, hand, path.mph, r, two)
    if (contact.kind === 'whiff' && two && contact.d <= 1.18 && contact.tq <= 2.5 && r() < VISION_SAVE * VIS) contact = { ...contact, kind: 'foul', saved: true }
    if (contact.kind === 'tip') contact = { ...contact, kind: two && r() < 0.55 ? 'whiff' : 'foul', tip: true }
    if (contact.kind === 'play' && r() < FOUL_K * Math.pow(1 - contact.q, 1.2)) contact = { ...contact, kind: 'foul', weak: true }
    kind = contact.kind
    if (kind === 'play') {
      const runnerOn = s.bases.some(Boolean), hitAndRun = from >= 0
      const dp = hitAndRun ? 0.1 : clamp(DP_BASE + DP_FLD * FLD - DP_SPD * (SPD - 0.5), 0.05, 0.95)
      const mod = { hit: HIT_BASE * (1 - DEF_HIT * (FLD - 0.5)), ifh: SPD_IFH * SPD, xb: 1 - ARM_XB * ARM, send: BSR_SEND * BSR, sfM: ARM_SF_M * ARM }
      const centre = clamp(1 - Math.hypot(ball.x / 0.25, (ball.y - 0.78) / 0.3), 0, 1)
      play = inPlay({ ev: contact.ev + EV_ADD - STUFF_EV * (path.q - 0.5) - LOC_EV * (1 - centre), la: contact.la, phi: contact.phi, q: contact.q }, r, { on: [...s.bases], outs: s.outs, dp, send: hitAndRun && runnerOn, mod })
    }
  }
  // the steal: the runner goes with the pitch. Put in play it was a hit-and-run (settled in the play); on ball four
  // it's moot (the walk moves whoever is forced); otherwise the throw
  let steal = null
  if (from >= 0) {
    const double = from === 1 && s.bases[0]
    if (kind === 'play') steal = { from, safe: true, double, hitAndRun: true, p: 1, call: '' }
    else if (!(kind === 'ball' && s.count.b === 3)) {
      const p = clamp(STEAL.base + STEAL.spd * SPD + STEAL.bsr * BSR - STEAL.arm * ARM - (pc.hold ? STEAL.slide : 0), STEAL.lo, STEAL.hi)
      const safe = r() < p, b = from === 0 ? 'second' : 'third'
      steal = { from, safe, double, hitAndRun: false, p, call: safe ? `${double ? 'A double steal' : `Stole ${b}`}, in ahead of the throw` : `The throw is there, caught stealing ${b}` }
    }
  }
  const res = { ...base, kind, swung, e, contact, play, steal, edge, read }
  Object.assign(res, verdictOf(s, pc, bc, path, res, { inZ, off, near, sat, pit, bat }))
  const beat = (kind === 'play' ? (play.kind === 'HR' ? REVEAL.hr : play.out ? REVEAL.out : REVEAL.hit) : swung ? REVEAL.swing : REVEAL.take)
    + (play && play.kind !== 'HR' && play.runs ? REVEAL.run * Math.min(2, play.runs) : 0)
  res.ms = PACE.callAvg + beat
  return res
}

// The reveal's word, in a broadcaster's language, and the rating that showed
function verdictOf(s, pc, bc, path, res, { inZ, off, near, sat, pit, bat }) {
  const two = s.count.s === 2, aim = targetAt(pc.cell, handOf(s)), missed = Math.hypot(aim.x - path.to.x, aim.y - path.to.y)
  const aimedIn = /^c\d$/.test(pc.cell), A = arsenalFor(s)
  const gradeOf = t => (t === 'FB' ? pit.fastball : pit[{ SL: 'slider', CB: 'curveball', CH: 'changeup', CT: 'cutter' }[t]]) ?? A[t]?.grade ?? 3
  const N = (side, trait, grade) => ({ side, trait, grade: Math.round(Number(grade) || 0) })
  const pitchNote = N('pit', path.type, gradeOf(path.type))
  switch (res.kind) {
    case 'ball':
      if (aimedIn && missed > 0.12) return { verdict: 'MISSED HIS SPOT', note: N('pit', 'control', pit.control) }
      return off < 0.12 || bc.swing !== 'take' ? { verdict: 'GOOD EYE', note: N('bat', 'eye', bat.eye) } : { verdict: 'NOT CLOSE', note: null }
    case 'strike': {
      if (two) return { verdict: 'CAUGHT LOOKING', note: res.edge ? N('pit', 'control', pit.control) : pitchNote }
      const margin = Math.min(0.25 - Math.abs(path.to.x), path.to.y - 0.48, 1.08 - path.to.y)
      if (res.edge || margin < 0.06) return { verdict: 'PAINTED', note: N('pit', 'control', pit.control) }
      return bc.swing !== 'take' ? { verdict: 'FROZE HIM', note: pitchNote } : { verdict: 'TOOK ONE', note: null }
    }
    case 'whiff':
      if (!inZ) return { verdict: 'CHASED', note: pitchNote }
      if (sat === 'wrong') return { verdict: 'FOOLED', note: pitchNote }
      if (path.type === 'FB' || path.type === 'CT') return { verdict: 'BLEW IT BY HIM', note: N('pit', 'velocity', pit.velocity) }
      return { verdict: 'SWUNG THROUGH', note: pitchNote }
    case 'foul':
      if (two) return { verdict: 'STAYED ALIVE', note: N('bat', 'avoidK', bat.avoidK) }
      if (!inZ) return { verdict: 'CHASED', note: pitchNote }
      return { verdict: 'GOT A PIECE', note: null }
    case 'play': {
      const p = res.play, hit = !p.out
      if (sat === 'right' && near && (hit || res.contact.q > 0.6)) return { verdict: 'SAT ON IT', note: p.kind === 'HR' ? N('bat', 'power', bat.power) : N('bat', 'contact', bat.contact) }
      if (hit && res.contact.q > 0.7) return { verdict: 'BARRELED', note: p.kind === 'HR' ? N('bat', 'power', bat.power) : N('bat', 'contact', bat.contact) }
      if (!hit && !inZ) return { verdict: 'CHASED', note: pitchNote }
      if (!hit && sat === 'wrong') return { verdict: 'FOOLED', note: pitchNote }
      if (!hit && res.contact.q < 0.35) return { verdict: 'JAMMED', note: pitchNote }
      if (!hit && missed < 0.08) return { verdict: 'LOCATED', note: N('pit', 'control', pit.control) }
      return { verdict: hit ? 'BARRELED' : 'LOCATED', note: hit ? N('bat', 'contact', bat.contact) : N('pit', 'control', pit.control) }
    }
    default: return { verdict: 'PUT ON', note: null }
  }
}
// (BREAKING: the pitches whose late break the fool factor reads; kept for the CPU's sense of a chase pitch)
export const isBreaking = t => BREAKING.has(t)
