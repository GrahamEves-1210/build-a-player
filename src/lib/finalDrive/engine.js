// Final Drive: the game engine. One real late-game spot, played to the final gun under NFL rules.
// Team 0 is always the player's team, team 1 the other. `yl` is the yards the team with the ball needs to score.
// Every snap is rolled from nflverse's real rates and yardage for that kind of call (calib.js), tilted by the
// defense's call and, for team 0, by the player's QB build (qbMods). Pure functions, no DOM: the grader runs it
// thousands of times a snap (grade.js).
import { CALIB } from './calib'

// ── random numbers: one small seedable generator, passed around ─────────────────────────────────────────────
export function rngOf(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const clip = (v, a, b) => (v < a ? a : v > b ? b : v)
const between = (r, a, b) => a + (b - a) * r()
// a yardage drawn from a quantile table (25 points), straight-line between them
function fromQ(q, u) {
  const x = u * (q.length - 1), i = Math.floor(x), f = x - i
  return i >= q.length - 1 ? q[q.length - 1] : q[i] + (q[i + 1] - q[i]) * f
}

// ── the calls: 27, as the reference game has them ───────────────────────────────────────────────────────────
// fam: run / rpo / pass / trick; cls + loc: which nflverse table rolls it (strong side = right, the tight end's side)
export const CALLS = [
  { id: 'rb_out_strong', fam: 'run', label: 'Toss, strong side', short: 'Toss', side: 'strong', cls: 'outside' },
  { id: 'rb_out_weak', fam: 'run', label: 'Toss, weak side', short: 'Toss', side: 'weak', cls: 'outside' },
  { id: 'rb_tackle_strong', fam: 'run', label: 'Off tackle, strong side', short: 'Off tackle', side: 'strong', cls: 'tackle' },
  { id: 'rb_tackle_weak', fam: 'run', label: 'Off tackle, weak side', short: 'Off tackle', side: 'weak', cls: 'tackle' },
  { id: 'rb_inside_strong', fam: 'run', label: 'Inside zone, strong side', short: 'Inside zone', side: 'strong', cls: 'inside' },
  { id: 'rb_inside_weak', fam: 'run', label: 'Inside zone, weak side', short: 'Inside zone', side: 'weak', cls: 'inside' },
  { id: 'rb_middle', fam: 'run', label: 'Dive up the middle', short: 'Dive', side: null, cls: 'middle' },
  { id: 'qb_sneak', fam: 'run', label: 'QB sneak', short: 'QB sneak', side: null, cls: 'sneak' },
  { id: 'qb_run', fam: 'run', label: 'QB keeper', short: 'QB keeper', side: null, cls: 'qb' },
  { id: 'rpo_strong', fam: 'rpo', label: 'RPO, strong side', short: 'RPO', side: 'strong' },
  { id: 'rpo_weak', fam: 'rpo', label: 'RPO, weak side', short: 'RPO', side: 'weak' },
  { id: 'quick_strong', fam: 'pass', label: 'Quick game, strong side', short: 'Quick game', side: 'strong', cls: 'quick', loc: 'right' },
  { id: 'quick_weak', fam: 'pass', label: 'Quick game, weak side', short: 'Quick game', side: 'weak', cls: 'quick', loc: 'left' },
  { id: 'quick_middle', fam: 'pass', label: 'Quick game, middle', short: 'Quick game', side: 'middle', cls: 'quick', loc: 'middle' },
  { id: 'screen', fam: 'pass', label: 'Screen', short: 'Screen', side: null, cls: 'screen', loc: 'side' },
  { id: 'deep_strong', fam: 'pass', label: 'Shot play, strong side', short: 'Shot play', side: 'strong', cls: 'deep', loc: 'right' },
  { id: 'deep_weak', fam: 'pass', label: 'Shot play, weak side', short: 'Shot play', side: 'weak', cls: 'deep', loc: 'left' },
  { id: 'deep_middle', fam: 'pass', label: 'Shot play, middle', short: 'Shot play', side: 'middle', cls: 'deep', loc: 'middle' },
  { id: 'pa_short', fam: 'pass', label: 'Play-action, short', short: 'Play-action', side: null, cls: 'mid', loc: 'middle', pa: true },
  { id: 'pa_deep', fam: 'pass', label: 'Play-action, deep', short: 'Play-action deep', side: null, cls: 'deep', loc: 'side', pa: true },
  { id: 'roll_strong', fam: 'pass', label: 'Bootleg, strong side', short: 'Bootleg', side: 'strong', cls: 'mid', loc: 'right', roll: true },
  { id: 'roll_weak', fam: 'pass', label: 'Bootleg, weak side', short: 'Bootleg', side: 'weak', cls: 'mid', loc: 'left', roll: true },
  { id: 'hail_mary', fam: 'pass', label: 'Hail Mary', short: 'Hail Mary', side: null, cls: 'hail' },
  { id: 'trick_flea', fam: 'trick', label: 'Flea flicker', short: 'Flea flicker', side: null },
  { id: 'trick_reverse', fam: 'trick', label: 'End-around', short: 'End-around', side: null },
  { id: 'trick_pass', fam: 'trick', label: 'Receiver pass', short: 'Receiver pass', side: null },
  { id: 'trick_direct', fam: 'trick', label: 'Direct snap', short: 'Direct snap', side: null },
]
export const CALL = Object.fromEntries(CALLS.map(c => [c.id, c]))
export const SPECIAL = { fg: 'Field goal', punt: 'Punt', kneel: 'Kneel', spike: 'Spike it', rundown: 'Run it down' }
export const TEMPO = { hurry: 'No-huddle', huddle: 'Huddle', milk: 'Milk it', timeout: 'Timeout', rundown: 'Run it down' }
export const DEFS = { blitz: 'Blitz', load: 'Load the box', soft: 'Play it soft' }
export const DEF_SUB = { blitz: 'Send extra rushers', load: 'Stop the run', soft: 'Drop seven into coverage' }
export const LOOKS = { load: ['Loaded box', '7 or more near the line'], light: ['Light box', '6 or fewer near the line'], blitz: ['Showing blitz', 'Linebackers walked up'], shell: ['Two-deep shell', 'Both safeties back'] }

// ── the QB build → how the snaps go for team 0 (ratings 0-11, an average build is about 5-6) ─────────────────
// centred: -1 (0) to +1 (11). The effects are big enough to feel and never certain: everything is clipped.
export function qbMods(build) {
  const v = k => { const x = build?.[k]; const n = typeof x === 'number' ? x : x?.val; return typeof n === 'number' ? n : 5.5 }
  const c = k => clip((v(k) - 5.5) / 5.5, -1, 1)
  const acc = c('accuracy'), arm = c('arm'), legs = c('legs'), pp = c('pocket-presence'), pr = c('processing'), vi = c('vision'), pm = c('playmaking'), sz = c('size'), ld = c('leadership')
  return {
    comp: 1 + 0.075 * acc + 0.035 * vi + 0.025 * pr,
    int: Math.exp(-0.38 * pr - 0.22 * acc - 0.16 * vi),
    sack: Math.exp(-0.36 * pp - 0.24 * legs - 0.12 * pr),
    scr: Math.exp(0.5 * legs + 0.22 * pm),
    scrY: 1 + 0.28 * legs + 0.1 * pm,
    deep: 1 + 0.11 * arm + 0.05 * acc,
    deepY: 1 + 0.06 * arm,
    reach: 52 + 9 * arm,                 // how far in the air a heave can travel
    qbRun: 1 + 0.32 * legs + 0.08 * pm,
    sneak: 0.07 * sz + 0.04 * legs,
    fum: Math.exp(-0.3 * sz),
    read: clip(0.8 + 0.12 * pr + 0.04 * vi, 0.6, 0.96),
    tempo: -1.5 * ld,                    // lines up faster on the no-huddle
    two: 0.02 * ld + 0.02 * acc,
    raw: { acc, arm, legs, pp, pr, vi, pm, sz, ld },
  }
}
export const AVG_QB = qbMods(null)

// ── the state ────────────────────────────────────────────────────────────────────────────────────────────────
// { per: 4 | 5+ (OT), t, score: [me, them], to: [me, them], pos, yl, down, ytg, run, warn, phase, ot, over, result,
//   kicker, safetyKick, playoff, mem: the player's calls the defense has seen, look: the defense's look for the next snap }
export function startState(d) {
  return {
    per: 4, t: d.clock, score: [d.myScore, d.oppScore], to: [d.toMine, d.toOpp], pos: 0, yl: d.yl, down: 1, ytg: Math.min(10, d.yl),
    run: false, warn: d.clock <= 120, phase: 'play', ot: null, over: false, result: null, kicker: null, safetyKick: false,
    playoff: d.round !== "R", coin: hashStr(String(d.id)) & 1, mem: { run: 0, pass: 0, n: 0 }, snaps: 0, try2: false, def: null, look: null,
  }
}
export function clone(s) {
  return { ...s, score: [s.score[0], s.score[1]], to: [s.to[0], s.to[1]], ot: s.ot ? { ...s.ot, had: [s.ot.had[0], s.ot.had[1]] } : null, mem: { ...s.mem } }
}
const lead = (s, team) => s.score[team] - s.score[1 - team]
export const halfLeft = s => s.t
export const fgDist = s => Math.round(s.yl + 17)
export function fgProb(dist) {
  if (dist > 68) return 0
  const t = CALIB.fg, keys = Object.keys(t).map(Number).sort((a, b) => a - b)
  const k = Math.floor(dist / 3) * 3
  const lo = keys.filter(x => x <= k).pop() ?? keys[0], hi = keys.find(x => x > k) ?? lo
  const a = t[lo][1], b = t[hi][1], f = hi === lo ? 0 : (dist - lo) / (hi - lo)
  return clip(a + (b - a) * f, 0.02, 0.995) * (dist > 63 ? 0.7 : 1)
}
const OOB_STOPS = s => (s.per === 4 ? s.t <= 300 : s.t <= 120)
const needTime = (s, team) => lead(s, team) <= 0 || s.per > 4

// can the team with the ball kneel the rest of the period away? (the reference game's rule: 40 s a kneel, the
// other side's timeouts each buy one back)
export function canKneel(s, team = s.pos) {
  if (s.phase !== 'play' || s.down > 3 || s.pos !== team) return false
  const ld = lead(s, team)
  const kneels = 5 - s.down - s.to[1 - team] - (s.run ? 0 : 1)
  if (s.per > 4) return ld > 0 && false
  return (ld > 0 && s.t <= 40 * Math.max(kneels, 0) + 30) || (ld === 0 && s.t <= 40 && s.yl > 60)
}

// ── what the player may call right now (offense) ─────────────────────────────────────────────────────────────
export function tempoOptions(s) {
  if (!s.run || s.phase !== 'play') return []
  const k = ['hurry', 'huddle', 'milk']
  if (s.to[s.pos] > 0) k.push('timeout')
  return k
}
// run it down: tied or a field goal down and in range, let the clock go to 0:03 and take the timeout. Nothing is snapped:
// the next call, the kick, is the last play of the game. (Only what the 40-second play clock allows from the whistle.)
export const RUNDOWN_TO = 3
export function canRunDown(s) {
  const ld = lead(s, s.pos)
  return s.phase === 'play' && s.run && s.to[s.pos] > 0 && s.per === 4 && s.t <= 40 && s.t > RUNDOWN_TO + 2 && ld <= 0 && ld >= -3 && fgProb(fgDist(s)) >= 0.3
}
// a field goal with the clock running: a timeout first when there's one and the seconds are short, or the unit runs on
const fgTimeout = (s, team) => s.run && s.to[team] > 0 && s.t < 15
export function callOptions(s) {
  const calls = CALLS.filter(c => !(c.id === 'qb_sneak' && s.ytg > 3) && !(c.id === 'hail_mary' && !(s.t <= 30 && s.yl >= 30))).map(c => c.id)
  if (s.phase === 'try2') return { calls: calls.filter(id => id !== 'hail_mary'), specials: [] }
  const specials = [], ld = lead(s, s.pos), p = fgProb(fgDist(s)), late = s.t <= 300 || s.per > 4
  // (the clock stopped, a timeout to stop it, or time for the unit to run on and get it off)
  const kickable = !s.run || s.to[s.pos] > 0 || s.t >= 10
  const lastKick = s.per === 4 && ld <= -4 && s.t <= 5
  if (kickable && !lastKick && ((s.down === 4 && p >= 0.05) || (s.t <= 20 && p >= 0.2) || (s.down === 3 && s.t <= 40 && p >= 0.4) || (late && p >= 0.3))) specials.push('fg')
  const behind = ld < 0
  if (s.down === 4 && s.yl >= 30 && !(behind && s.t <= 40)) specials.push('punt')
  if (canKneel(s)) specials.push('kneel')
  if (canRunDown(s)) specials.push('rundown')
  if (s.run && s.down <= 3 && needTime(s, s.pos) && s.t <= 180) specials.push('spike')
  return { calls, specials }
}

// ── the defense: its call and the look it shows ─────────────────────────────────────────────────────────────
export function defWeights(s) {
  const off = s.pos, ld = lead(s, off)
  let w = { blitz: 0.22, load: 0.33, soft: 0.45 }
  if (s.ytg <= 2) w = { blitz: 0.25, load: 0.6, soft: 0.15 }
  // the last snap with the offense far away: prevent, everybody deep
  else if (ld <= 0 && s.per === 4 && s.t <= 10 && s.yl > 35) w = { blitz: 0.05, load: 0.03, soft: 0.92 }
  // inside the 20 the field is short: the coverage plays tighter and the pressure comes (no room for a soft shell)
  else if (ld < 0 && s.t <= 150 && s.yl <= 20) w = { blitz: 0.32, load: 0.18, soft: 0.5 }
  else if (ld < 0 && s.t <= 150) w = { blitz: 0.2, load: 0.1, soft: 0.7 }
  else if (ld > 0 && s.t <= 300) w = { blitz: 0.25, load: 0.6, soft: 0.15 }
  else if (s.ytg >= 8) w = s.down >= 3 ? { blitz: 0.36, load: 0.08, soft: 0.56 } : { blitz: 0.3, load: 0.12, soft: 0.58 }
  // it has seen the player's calls (team 0 on offense): more boxes against runs, more coverage against passes
  if (off === 0 && s.mem.n >= 2) {
    const runShare = s.mem.run / s.mem.n
    if (runShare >= 0.6) w.load += 0.25
    else if (runShare <= 0.25) { w.soft += 0.12; w.blitz += 0.08 }
  }
  return w
}
const drawW = (w, r) => { const tot = w.blitz + w.load + w.soft; let u = r() * tot; return u < w.blitz ? "blitz" : (u -= w.blitz) < w.load ? "load" : "soft" }
export const defensePolicy = (s, r) => drawW(defWeights(s), r)
// what each call shows before the snap (a defense disguises some of the time)
const LOOK_P = { load: { load: 0.82, light: 0.18, blitz: 0, shell: 0 }, blitz: { blitz: 0.68, load: 0.16, light: 0.16, shell: 0 }, soft: { shell: 0.62, light: 0.24, blitz: 0.14, load: 0 } }
export function lookOf(def, r) { const P = LOOK_P[def]; let u = r(); for (const k in P) { u -= P[k]; if (u <= 0) return k } return "light" }
// what the look says about the call: the odds of each call given what the defense shows
export function defPosterior(s, look) {
  const w = defWeights(s), out = {}
  let t = 0
  for (const d of ["blitz", "load", "soft"]) { out[d] = w[d] * (LOOK_P[d][look] ?? 0); t += out[d] }
  for (const d in out) out[d] = t ? out[d] / t : 1 / 3
  return out
}
export const drawDef = (post, r) => drawW(post, r)
// the defense's read on the player's run/pass calls, said out loud when it shifts
export function memoLine(s) {
  if (s.mem.n < 3) return null
  const rs = s.mem.run / s.mem.n
  return rs >= 0.6 ? 'They have seen the run game: expect more bodies in the box.' : rs <= 0.25 ? 'They have seen the passing game: expect more coverage.' : null
}

// ── one snap ─────────────────────────────────────────────────────────────────────────────────────────────────
const DEF_TILT = {
  run: { blitz: [0.18, 1.5], load: [0.06, -1.6], soft: [0.03, 0.7] },          // [extra tackle-for-loss chance, yards shift]
  comp: {
    quick: { blitz: -0.04, load: 0.03, soft: 0.04 }, screen: { blitz: 0.05, load: 0.01, soft: -0.03 }, mid: { blitz: 0.02, load: 0.02, soft: -0.04 },
    deep: { blitz: 0.08, load: 0.05, soft: -0.09 }, hail: { blitz: 0.02, load: 0.02, soft: -0.02 },
  },
  yds: { quick: { blitz: 1.2, load: 0.5, soft: -0.6 }, screen: { blitz: 3, load: 0, soft: -1 }, mid: { blitz: 1, load: 1.2, soft: -1 }, deep: { blitz: 3, load: 1, soft: -3 }, hail: { blitz: 0, load: 0, soft: 0 } },
  sack: { blitz: 1.7, load: 1.0, soft: 0.68 },
  scr: { blitz: 0.85, load: 1.0, soft: 1.45 },
  int: { blitz: 1.0, load: 0.9, soft: 1.2 },
}
const CLS_SACK = { quick: 0.5, screen: 0.35, mid: 1.15, deep: 1.55, hail: 1.3 }
const CLS_SCR = { quick: 0.45, screen: 0.3, mid: 1.1, deep: 1.25, hail: 1.4 }

// a run of a class (outside, tackle, inside, middle, qb, sneak)
function rollRun(cls, s, def, q, r, oob, side) {
  const T = CALIB.run[cls] || CALIB.run.inside
  let y = fromQ(T.y, r())
  const [tfl, shift] = DEF_TILT.run[def]
  if (r() < tfl) y = -Math.round(between(r, 1, 4))
  else y += shift
  // at the goal line the box is stacked and there's no room to run into
  if (s.yl <= 5 && cls !== 'sneak') y -= 1.3
  if (side === 'strong' && def !== 'load' && cls !== 'outside') y += 0.25
  if (side === 'weak' && def === 'load') y += 0.6
  if (cls === 'qb') y = y * q.qbRun + (q === AVG_QB ? 0 : 0.6 * q.raw.legs)
  if (cls === 'sneak') {
    const conv = clip((T.conv ?? 0.8) + q.sneak - (def === 'load' ? 0.06 : 0) - 0.12 * (Math.min(s.ytg, s.yl) - 1), 0.35, 0.95)
    y = r() < conv ? Math.max(Math.ceil(Math.min(s.ytg, 2)), Math.round(fromQ(T.y, 0.55 + 0.45 * r()))) : Math.round(between(r, -1, 0.9))
  }
  y = Math.round(y)
  let isOob = cls !== 'sneak' && r() < (oob && (cls === 'outside' || cls === 'qb') ? 0.62 : oob ? 0.12 : T.oob)   // (a sneak goes into the pile, never to the sideline)
  if (oob && isOob && y > 4) y = Math.round(y * 0.85)
  const fum = r() < T.fum * (cls === 'qb' || cls === 'sneak' ? q.fum : 1)
  return { kind: 'run', y, oob: isOob, fum, dur: between(r, 4, 6.5) + (y > 15 ? 2 : 0), cls }
}

// a dropback: sack, scramble, throw (complete / incomplete / picked)
function rollPass(cls, loc, s, def, q, r, oob, opt = {}) {
  const D = CALIB.drop
  let sackP = D.sack * DEF_TILT.sack[def] * CLS_SACK[cls] * q.sack * (opt.roll ? 0.75 : 1) * (opt.pa ? 1.2 : 1) * (opt.sack ?? 1)
  let scrP = D.scr * DEF_TILT.scr[def] * CLS_SCR[cls] * q.scr * (opt.roll ? 1.6 : 1)
  const u = r()
  if (u < sackP) {
    let y = Math.max(-16, Math.round(fromQ(D.sackY, r())))
    const fum = r() < D.sackFum * q.fum
    return { kind: 'sack', y, fum, dur: between(r, 4.5, 7), oob: false }
  }
  if (u < sackP + scrP) {
    let y = fromQ(D.scrY, r()) * q.scrY
    y = Math.round(y)
    const isOob = r() < (oob ? 0.7 : D.scrOob)
    return { kind: 'scramble', y, oob: isOob, fum: r() < 0.008 * q.fum, dur: between(r, 5, 8) }
  }
  if (cls === 'hail') {
    const air = s.yl
    const inRange = air <= q.reach + between(r, -4, 4)
    const c = inRange ? clip(0.09 * q.deep, 0.02, 0.16) : 0.0
    const v = r()
    if (v < c) return { kind: 'pass', comp: true, y: s.yl, air, oob: false, fum: false, dur: between(r, 8, 11), cls }
    if (v < c + (inRange ? 0.2 : 0.1)) return { kind: 'int', y: 0, air: Math.min(air, q.reach), ret: Math.round(between(r, 0, 8)), dur: between(r, 8, 11), cls }
    return { kind: 'pass', comp: false, y: 0, oob: false, fum: false, dur: between(r, 7, 10), cls }
  }
  const L = loc === 'side' ? (r() < 0.5 ? 'left' : 'right') : loc
  const T = CALIB.pass[`${cls}:${L}`] || CALIB.pass[`${cls}:right`]
  const deepish = cls === 'deep'
  let comp = (T.comp + DEF_TILT.comp[cls][def] + (opt.pa ? (def === 'load' ? 0.05 : def === 'soft' ? -0.04 : 0.01) : 0) + (opt.roll ? (def === 'blitz' ? -0.06 : 0.01) : 0) + (opt.comp ?? 0)) * q.comp * (deepish ? q.deep : 1)
  // near the goal line the field shrinks: a throw as deep as the end zone (or past its back line) is a tight
  // window, and one that's caught there is a touchdown
  const AIR = { screen: -1, quick: 6, mid: 14, deep: 26 }
  const ez = cls !== 'screen' && AIR[cls] >= s.yl
  if (ez) comp *= AIR[cls] > s.yl + 10 ? 0.55 : s.yl <= 3 ? 0.72 : 0.8
  else if (s.yl <= 20) comp *= 0.93
  comp = clip(comp, 0.05, cls === 'screen' ? 0.93 : 0.9)
  const intP = clip(T.int * q.int * DEF_TILT.int[def] * (opt.int ?? 1), 0.002, 0.2)
  const v = r()
  if (v < comp) {
    let y = fromQ(T.y, r()) + DEF_TILT.yds[cls][def] + (opt.pa && def === 'load' ? 2 : 0)
    if (deepish) y *= q.deepY
    if (opt.roll) y *= 0.8   // (a half-field read on the move: shorter throws)
    y = ez ? s.yl : Math.round(y)
    const side = L !== 'middle'
    let isOob = r() < (oob && side ? 0.58 : oob ? 0.1 : T.oob)
    if (oob && side && isOob && y > 6) y = Math.round(y * 0.9)
    const air = cls === 'screen' ? -1 : cls === 'quick' ? 6 : cls === 'mid' ? 14 : 28
    return { kind: 'pass', comp: true, y, air, oob: isOob, fum: r() < T.fum, dur: between(r, 4.5, 7) + (y > 20 ? 2 : 0), cls, loc: L }
  }
  if (v < comp + intP) {
    const air = cls === 'screen' ? 0 : cls === 'quick' ? 6 : cls === 'mid' ? 14 : 30
    return { kind: 'int', y: 0, air, ret: Math.round(Math.max(0, fromQ([0, 0, 0, 1, 2, 3, 5, 6, 8, 10, 12, 15, 18, 22, 30, 45, 70], r()))), dur: between(r, 5, 8), cls, loc: L }
  }
  return { kind: 'pass', comp: false, y: 0, oob: false, fum: false, dur: between(r, 4, 6.5), cls, loc: L, away: r() < 0.18 }
}

// a defense that has already seen a trick play is waiting for the next one (counted at the snap, this one included)
export function trickDef(callId, s, def) {
  if (CALL[callId]?.fam !== 'trick' || !((s.mem?.trick ?? 0) > 1 && s.pos === 0)) return def
  return callId === 'trick_reverse' || callId === 'trick_direct' ? 'load' : 'soft'
}
// the play for a call: which roll it is, with the call's own shading
export function rollPlay(callId, s, def, q, r, oob = false, route = null) {
  const c = CALL[callId]
  if (!c) throw new Error('call ' + callId)
  if (c.fam === 'run') return { ...rollRun(c.cls, s, def, q, r, oob, c.side), call: callId }
  if (c.fam === 'rpo') {
    // the read: a loaded box means throw it, a light one means hand it off
    const right = r() < q.read
    const throwIt = (def === 'load') === right
    const res = throwIt
      ? rollPass('quick', c.side === 'strong' ? 'right' : 'left', s, def, q, r, oob, { sack: 0.35, comp: 0.03 })
      : rollRun('inside', s, def, q, r, oob, c.side)
    return { ...res, call: callId, rpo: throwIt ? 'pass' : 'run' }
  }
  if (c.fam === 'pass') {
    return { ...rollPass(route?.cls ?? c.cls, route?.loc ?? c.loc, s, def, q, r, oob, { pa: !!(route ? route.pa : c.pa), roll: !!(route ? route.roll : c.roll) }), call: callId }
  }
  // trick plays: big swings both ways, and a defense that has already seen one is waiting for the next
  def = trickDef(callId, s, def)
  if (callId === 'trick_flea') return { ...rollPass('deep', r() < 0.5 ? 'left' : 'right', s, def, q, r, false, { comp: def === 'soft' ? -0.08 : 0.06, sack: 1.8, int: 1.3 }), call: callId, dur: between(r, 7, 9) }
  if (callId === 'trick_pass') return { ...rollPass('deep', 'side', s, def, AVG_QB, r, false, { comp: -0.12, sack: 0.6, int: 1.8 }), call: callId, trick: true }
  if (callId === 'trick_reverse') {
    const u = r()
    const y = u < 0.3 ? -Math.round(between(r, 2, 9)) : u < 0.88 ? Math.round(between(r, 0, 8)) : Math.round(between(r, 10, 35))
    return { kind: 'run', y: def === 'soft' ? y + 2 : def === 'blitz' ? y - 1 : y, oob: r() < 0.3, fum: r() < 0.025, dur: between(r, 5, 8), cls: 'outside', call: callId, trick: true }
  }
  // direct snap: an inside run the box doesn't see coming
  const res = rollRun('inside', s, def === 'load' ? 'soft' : def, q, r, oob, null)
  if (r() < 0.12) res.y = -Math.round(between(r, 1, 4))   // (a direct snap that goes nowhere)
  return { ...res, fum: res.fum || r() < 0.015, call: callId, trick: true }
}

// ── clock and the time between snaps ─────────────────────────────────────────────────────────────────────────
// (between the whistle and the snap; with the play's own 5-6 s, nflverse's snap-to-snap medians: hurry-up 25, huddle 37,
// milking 44)
const TEMPO_SECS = { hurry: [16, 22], huddle: [29, 36], milk: [37, 40] }
export function tempoSecs(k, q = AVG_QB) { const [a, b] = TEMPO_SECS[k]; return Math.round((a + b) / 2 + (k === 'hurry' ? q.tempo : 0)) }
function runoff(s, k, r, q) {
  if (!s.run) return 0
  if (k === 'spike') return between(r, 7, 12)                 // the fire drill
  if (k === 'fgrush') { const x = between(r, 9, 14); return s.t >= 10 ? Math.min(x, s.t - 1) : x }   // the kicking unit sprinting on
  if (k === 'timeout') return Math.min(between(r, 0.5, 1.5), Math.max(0, s.t - 1))   // (called as the whistle goes: a second is left)
  if (k === 'rundown') return Math.max(0, s.t - RUNDOWN_TO)
  // a hurry-up with the seconds nearly gone gets lined up as fast as a spike would
  if (k === 'hurry' && s.t < 20) return between(r, 7, 12)
  const [a, b] = TEMPO_SECS[k] || TEMPO_SECS.huddle
  let secs = clip(between(r, a, b) + (k === 'hurry' ? q.tempo : 0), 6, 40)
  // milking it when the ball still has to get somewhere: the snap goes off with a couple of seconds left
  if (k === 'milk' && lead(s, s.pos) <= 0 && secs >= s.t - 1) secs = Math.max(0, s.t - between(r, 1.5, 3))
  return secs
}
// time off before the snap: the two-minute warning stops it at 2:00, the end of the period ends it
function preSnap(s, secs, ev) {
  if (secs <= 0) return true
  const before = s.t
  s.t = Math.max(0, s.t - secs)
  if (!s.warn && before > 120 && s.t <= 120) { s.t = 120; s.run = false; s.warn = true; ev && ev.push({ ev: 'warning' }); return true }
  if (s.t <= 0) { s.t = 0; return false }
  return true
}

// ── possession changes, scores, the end of the game ──────────────────────────────────────────────────────────
function flip(s, yl) {
  if (s.ot) endOtPossession(s, s.pos)
  s.pos = 1 - s.pos; s.yl = clip(Math.round(yl), 1, 99); s.down = 1; s.ytg = Math.min(10, s.yl); s.run = false; s.phase = 'play'
}
function endOtPossession(s, team) {
  if (!s.ot) return
  s.ot.had[team] = true
}
function score(s, team, pts, ev, how) {
  s.score[team] += pts
  ev && ev.push({ ev: 'score', team, pts, how })
}
function otCheck(s) {
  // after a score or a change of possession in overtime: is it over?
  if (!s.ot || s.over) return
  const o = s.ot
  if (o.sd && s.score[0] !== s.score[1]) return finish(s)
  if (o.had[0] && o.had[1]) { if (s.score[0] !== s.score[1]) return finish(s); o.sd = true }
}
function finish(s) {
  s.over = true; s.phase = 'over'
  s.result = s.score[0] > s.score[1] ? 'W' : s.score[0] < s.score[1] ? 'L' : 'T'
}
// the clock hit 0:00 with nothing pending
function periodOver(s, ev) {
  if (s.phase === 'try' || s.phase === 'try2') return   // the try is still played
  if (s.per === 4) {
    if (s.score[0] !== s.score[1]) return finish(s)
    // overtime: the toss, then a kickoff to its winner (both teams get the ball once, then sudden death)
    s.per = 5; s.t = s.playoff ? 900 : 600; s.warn = false; s.to = s.playoff ? [3, 3] : [2, 2]
    const won = s.coin ?? 0
    s.ot = { first: won, had: [false, false], sd: false }
    s.phase = 'kick'; s.kicker = 1 - won; s.safetyKick = false; s.run = false
    ev && ev.push({ ev: 'ot', receive: won })
    return
  }
  // overtime ran out
  if (!s.playoff) { finish(s); return }
  s.per += 1; s.t = 900; s.warn = false; s.run = false; s.to = [3, 3]
  ev && ev.push({ ev: 'period' })
}

// ── a whole snap from team `s.pos`: the offense's action and the defense's call → the next state and its events
// act: { tempo, call, oob }  (call is a call id or 'fg' | 'punt' | 'kneel' | 'spike')
// def: the defense's call; defTimeout: the defense stops the clock before the snap
// live: the snap played out by all 22 (live22.js) in place of the roll, (act, s, def, q) → the same result shape
export function snap(s, act, def, r, qOff, ev = null, live = null) {
  const off = s.pos
  s.snaps++
  if (s.phase === 'try2') return tryPlay(s, act, def, r, qOff, ev, live)
  // run it down: the clock to 0:03, the timeout, and the next call is the last one
  if (act.call === 'rundown') {
    if (!s.run || s.to[off] <= 0) return s
    preSnap(s, runoff(s, 'rundown', r, qOff), ev)
    s.to[off]--; s.run = false; ev && ev.push({ ev: 'timeout', team: off, auto: false, rundown: true })
    return s
  }
  // a kick with the seconds short and a timeout in the pocket: the timeout, then the kick
  if (act.call === 'fg' && act.tempo !== 'rundown' && fgTimeout(s, off)) act = { ...act, tempo: 'timeout' }
  // before the snap
  const pre = act.call === 'spike' ? 'spike' : act.call === 'fg' && act.tempo !== 'rundown' && act.tempo !== 'timeout' ? 'fgrush' : act.tempo || (s.run ? (needTime(s, off) ? 'hurry' : 'milk') : null)
  if (act.tempo === 'rundown' && s.run && s.to[off] > 0) {
    if (!preSnap(s, runoff(s, 'rundown', r, qOff), ev)) { periodOver(s, ev); ev && ev.push({ ev: 'expired' }); return s }
    s.to[off]--; s.run = false; ev && ev.push({ ev: 'timeout', team: off, auto: false, rundown: true })
  } else if (act.tempo === 'timeout' && s.run && s.to[off] > 0) { s.to[off]--; preSnap(s, runoff(s, 'timeout', r, qOff), ev); s.run = false; ev && ev.push({ ev: 'timeout', team: off, auto: false }) }
  else if (pre && s.run && !preSnap(s, runoff(s, act.call === 'kneel' ? 'milk' : pre, r, qOff), ev)) { periodOver(s, ev); ev && ev.push({ ev: 'expired' }); return s }
  if (s.t <= 0 && s.run) { periodOver(s, ev); ev && ev.push({ ev: 'expired' }); return s }
  const t0 = s.t
  // the play
  if (act.call === 'spike') {
    s.t = Math.max(0, s.t - 1); s.run = false; s.down++
    ev && ev.push({ ev: 'play', kind: 'spike', y: 0, team: off })
    return afterPlay(s, t0, ev, { stop: true })
  }
  if (act.call === 'kneel') {
    s.t = Math.max(0, s.t - 1.5)
    return advanceBall(s, -1, t0, ev, { kind: 'kneel', y: -1, team: off })
  }
  if (act.call === 'fg') return fieldGoal(s, t0, r, ev)
  if (act.call === 'punt') return punt(s, t0, r, ev)
  if (off === 0) { const c = CALL[act.call]; if (c?.fam === 'trick') s.mem.trick = (s.mem.trick || 0) + 1; if (c) { s.mem.n++; if (c.fam === 'run' || (c.fam === 'trick' && act.call !== 'trick_flea' && act.call !== 'trick_pass')) s.mem.run++; else s.mem.pass++ } }
  const p = live ? live(act, s, trickDef(act.call, s, def), qOff) : rollPlay(act.call, s, def, qOff, r, !!act.oob, act.route || null)
  s.t = Math.max(0, s.t - (p.dur ?? 5))
  const info = { ...p, team: off, def, to: p.to !== undefined ? p.to : act.to || null, rt: p.rt !== undefined ? p.rt : act.route?.name ?? null }
  if (p.kind === 'int') {
    // the pick: from where it was caught, the return the other way
    const caughtAt = s.yl - Math.max(0, p.air)
    if (caughtAt <= 0 && p.ret < 5) { ev && ev.push({ ev: 'play', ...info, tb: true }); s.run = false; flip(s, 80); return afterTurnover(s, t0, ev) }
    let ylNew = 100 - Math.max(1, caughtAt) - p.ret
    ev && ev.push({ ev: 'play', ...info })
    if (ylNew <= 0) { s.pos = 1 - s.pos; if (s.ot) endOtPossession(s, off); score(s, s.pos, 6, ev, 'pick-six'); return touchdownDone(s, t0, ev) }
    s.run = false; flip(s, ylNew); return afterTurnover(s, t0, ev)
  }
  if (p.fum && p.kind !== 'pass' || (p.kind === 'pass' && p.comp && p.fum)) {
    // a fumble the defense recovers at the spot
    const spot = s.yl - p.y
    ev && ev.push({ ev: 'play', ...info, fumble: true })
    if (spot <= 0) { s.run = false; flip(s, 80); return afterTurnover(s, t0, ev) }
    if (spot >= 100) { s.pos = 1 - s.pos; if (s.ot) endOtPossession(s, off); score(s, s.pos, 6, ev, 'fumble return'); return touchdownDone(s, t0, ev) }
    s.run = false; flip(s, 100 - spot); return afterTurnover(s, t0, ev)
  }
  if (p.kind === 'pass' && !p.comp) {
    s.run = false; s.down++
    ev && ev.push({ ev: 'play', ...info })
    return afterPlay(s, t0, ev, { stop: true })
  }
  return advanceBall(s, p.y, t0, ev, info)
}

function advanceBall(s, y, t0, ev, info) {
  const off = s.pos
  const yl = s.yl - y
  if (yl <= 0) { ev && ev.push({ ev: 'play', ...info, y: s.yl, td: true }); score(s, off, 6, ev, 'touchdown'); return touchdownDone(s, t0, ev) }
  if (yl >= 100) {   // tackled in his own end zone
    ev && ev.push({ ev: 'play', ...info, safety: true })
    score(s, 1 - off, 2, ev, 'safety')
    if (s.ot) { endOtPossession(s, off); finish(s); return s }
    s.phase = 'kick'; s.kicker = off; s.safetyKick = true; s.run = false
    return afterPlay(s, t0, ev, { stop: true, noMove: true })
  }
  const gained = s.yl - yl
  s.yl = yl
  s.run = info.oob ? !OOB_STOPS(s) : true
  const first = gained >= s.ytg
  ev && ev.push({ ev: 'play', ...info, y: gained, first })
  if (first) { s.down = 1; s.ytg = Math.min(10, s.yl) }
  else { s.down++; s.ytg -= gained }
  return afterPlay(s, t0, ev, {})
}

// after an ordinary play: the two-minute warning, out of bounds, the end of the period, a turnover on downs,
// and the defense's timeout
function afterPlay(s, t0, ev, { stop = false, noMove = false } = {}) {
  if (!noMove && s.phase === 'play' && s.down > 4) {
    // turnover on downs at the spot
    ev && ev.push({ ev: 'downs', team: s.pos })
    s.run = false
    flip(s, 100 - s.yl)
    otCheck(s)
    if (s.over) return s
  }
  if (stop) s.run = false
  // the play that crossed 2:00: the warning when it ends
  if (!s.warn && t0 > 120 && s.t <= 120) { s.warn = true; if (s.t > 0) { s.run = false; ev && ev.push({ ev: 'warning' }) } }
  if (s.t <= 0) { s.t = 0; periodOver(s, ev); return s }
  return s
}
function afterTurnover(s, t0, ev) {
  otCheck(s)
  if (s.over) return s
  if (!s.warn && t0 > 120 && s.t <= 120) s.warn = true
  if (s.t <= 0) { s.t = 0; periodOver(s, ev) }
  return s
}
function touchdownDone(s, t0, ev) {
  s.run = false
  if (!s.warn && t0 > 120 && s.t <= 120) s.warn = true
  // sudden death, or the second overtime possession going ahead: no try
  if (s.ot && (s.ot.sd || (s.ot.had[1 - lastScorer(s)] && s.score[lastScorer(s)] > s.score[1 - lastScorer(s)]))) { s.ot.had[lastScorer(s)] = true; finish(s); return s }
  s.phase = 'try'; s.scorer = lastScorer(s)
  return s
}
const lastScorer = s => s.pos
function fieldGoal(s, t0, r, ev) {
  const off = s.pos, dist = fgDist(s), good = r() < fgProb(dist)
  // how a miss misses (the booth and the field show the same one): a long one often comes up short
  const miss = good ? null : dist >= 50 && r() < 0.4 ? 'short' : r() < 0.5 ? 'wide right' : 'wide left'
  s.t = Math.max(0, s.t - between(r, 4, 5.5)); s.run = false
  ev && ev.push({ ev: 'fg', team: off, dist, good, miss })
  if (!s.warn && t0 > 120 && s.t <= 120) s.warn = true
  if (good) {
    score(s, off, 3, ev, 'field goal')
    if (s.ot) { s.ot.had[off] = true; otCheck(s); if (s.over) return s }
    s.phase = 'kick'; s.kicker = off; s.safetyKick = false
    if (s.t <= 0) { s.t = 0; periodOver(s, ev) }
    return s
  }
  flip(s, Math.min(80, 100 - (s.yl + 7)))
  otCheck(s)
  if (s.over) return s
  if (s.t <= 0) { s.t = 0; periodOver(s, ev) }
  return s
}
function punt(s, t0, r, ev) {
  const off = s.pos
  const net = Math.round(fromQ(CALIB.punt, r()))
  const spot = s.yl - net
  s.t = Math.max(0, s.t - between(r, 5, 8)); s.run = false
  if (!s.warn && t0 > 120 && s.t <= 120) s.warn = true
  ev && ev.push({ ev: 'punt', team: off, net, tb: spot <= 0 })
  flip(s, spot <= 0 ? 80 : 100 - spot)
  otCheck(s)
  if (s.over) return s
  if (s.t <= 0) { s.t = 0; periodOver(s, ev) }
  return s
}

// ── the try after a touchdown: kick it (from the 15) or go for two (a play from the 2) ──────────────────────
export function doTry(s, choice, r, ev) {
  const team = s.scorer ?? s.pos
  if (choice === 'xp') {
    const good = r() < CALIB.xp
    ev && ev.push({ ev: 'xp', team, good })
    if (good) score(s, team, 1, ev, 'extra point')
    return afterTry(s, team, ev)
  }
  s.phase = 'try2'; s.pos = team; s.yl = 2; s.down = 1; s.ytg = 2
  return s
}
function tryPlay(s, act, def, r, q, ev, live = null) {
  const team = s.pos
  let good = false
  if (act.call === 'kneel' || act.call === 'spike') good = false
  else {
    const p = live ? live({ ...act, call: act.call || 'quick_middle' }, s, def, q) : rollPlay(act.call || 'quick_middle', s, def, q, r, false)
    good = (p.kind === 'pass' && p.comp && p.y >= 2) || ((p.kind === 'run' || p.kind === 'scramble') && p.y >= 2 && !p.fum)
    if (!live && !good && q?.two > 0 && p.kind !== "int" && r() < q.two) good = true
    ev && ev.push({ ev: 'play', ...p, team, y: good ? 2 : Math.min(1, p.y || 0), two: true, good })
  }
  ev && ev.push({ ev: 'two', team, good })
  if (good) score(s, team, 2, ev, 'two-point try')
  return afterTry(s, team, ev)
}
function afterTry(s, team, ev) {
  s.yl = 65; s.down = 1; s.ytg = 10
  if (s.ot) {
    s.ot.had[team] = true
    otCheck(s)
    if (s.over) return s
  }
  s.phase = 'kick'; s.kicker = team; s.safetyKick = false; s.run = false
  if (s.t <= 0) { s.t = 0; s.phase = 'kick'; periodOver(s, ev) }
  return s
}

// ── kickoffs: 2025 rules, a touchback to the 35; an onside kick only for a team behind in the fourth quarter ───
export const canOnside = (s, team) => s.per === 4 && lead(s, team) < 0
export function kickoff(s, choice, r, ev) {
  const t0 = s.t
  const res = kick(s, choice, r, ev)
  if (!s.warn && s.per === 4 && t0 > 120 && s.t <= 120) s.warn = true
  if (s.per > 4 && !s.warn && t0 > 120 && s.t <= 120) s.warn = true
  return res
}
function kick(s, choice, r, ev) {
  const k = s.kicker
  const recv = 1 - k
  if (s.ot && !s.ot.started) s.ot.started = true
  if (choice === 'onside' && canOnside(s, k) && !s.safetyKick) {
    const got = r() < 0.08
    s.t = Math.max(0, s.t - (s.t > 0 ? between(r, 2, 4) : 0))
    s.phase = 'play'; s.run = false; s.down = 1
    if (got) { s.pos = k; s.yl = 54; s.ytg = 10 }
    else { s.pos = recv; s.yl = 45; s.ytg = 10 }
    ev && ev.push({ ev: 'onside', team: k, got, yl: s.yl })
    if (s.t <= 0) { s.t = 0; periodOver(s, ev) }
    return s
  }
  // deep kick
  let yl, secs = 0, tb = false
  if (s.safetyKick) { yl = Math.round(between(r, 52, 66)); secs = between(r, 5, 7) }
  else if (r() < 0.55) { yl = 65; tb = true }
  else {
    const u = r()
    if (u < 0.004) { s.t = Math.max(0, s.t - between(r, 9, 12)); s.pos = recv; ev && ev.push({ ev: 'kickoff', team: k, ret: 'td' }); score(s, recv, 6, ev, 'kickoff return'); s.phase = 'try'; s.scorer = recv; return s }
    yl = clip(Math.round(100 - between(r, 22, 38) - (u > 0.97 ? between(r, 15, 35) : 0)), 40, 92); secs = between(r, 4, 7)
  }
  s.t = Math.max(0, s.t - (s.t > 0 ? secs : 0))
  ev && ev.push({ ev: 'kickoff', team: k, yl, tb, safety: !!s.safetyKick })
  s.pos = recv; s.yl = yl; s.down = 1; s.ytg = 10; s.phase = 'play'; s.run = false; s.safetyKick = false
  if (s.t <= 0) { s.t = 0; periodOver(s, ev) }
  return s
}

// ── the defense's timeout after a play, and the offense's own (CPU) ─────────────────────────────────────────
// a CPU team uses its timeouts when the clock is its enemy: behind (or tied) late, with the other team running it
export function cpuDefTimeout(s, defTeam) {
  if (!s.run || s.phase !== 'play' || s.to[defTeam] <= 0 || s.pos === defTeam) return false
  const ld = lead(s, defTeam)
  if (ld > 0) return false
  if (s.per > 4) return s.t <= 120
  // behind: stop it inside 2:30 when they can't get it back otherwise; tied: only inside the last minute
  return ld < 0 ? s.t <= 160 : s.t <= 50
}
// the player's own team on the clock (owner 12-15: "not taking timeouts when necessary"): the staff calls it as the
// whistle goes, the way a sideline does, never on a clock that's already stopped (an incompletion, out of bounds late,
// a score, the warning; a first down doesn't stop it). On defense, the same call the CPU defense makes. With the ball:
// behind or tied in the last minute, or two scores down inside 2:30, the same spots the play-caller stops it in, but
// never when a makeable kick ties or wins it (there the clock is a friend: run it down and kick)
export function ownTimeout(s, team) {
  if (!s.run || s.phase !== 'play' || s.to[team] <= 0 || s.over || s.t <= 0) return false
  if (s.pos !== team) return cpuDefTimeout(s, team)
  const ld = lead(s, team)
  if (ld > 0 || (s.per < 4)) return false
  if (ld >= -3 && fgProb(fgDist(s)) >= 0.5) return false
  return s.t <= 60 || (ld <= -9 && s.t <= 150)
}
export function takeTimeout(s, team, ev) { if (s.to[team] <= 0 || !s.run) return false; s.to[team]--; s.run = false; ev && ev.push({ ev: 'timeout', team, auto: true }); return true }

// ── a sensible NFL play-caller: the CPU offense, and both teams' calls in the grader's simulated games ────────
const TEND_KEY = s => `${Math.min(4, s.down)}|${s.ytg <= 2 ? 0 : s.ytg <= 6 ? 1 : s.ytg <= 10 ? 2 : 3}|${lead(s, s.pos) < 0 ? 'T' : lead(s, s.pos) === 0 ? 'E' : 'L'}|${s.t <= 120 ? 0 : 1}`
export function tendOf(s) {
  const t = CALIB.tend[TEND_KEY(s)]
  if (t) return t
  const ld = lead(s, s.pos)
  return [10, ld < 0 ? 8 : 4, ld < 0 ? 2 : 6, 0, 0, 0, 0, 0.15, { quick: 4, mid: 2, deep: 2, screen: 1 }, { inside: 2, tackle: 1, outside: 1, middle: 1, qb: 0.3 }, { left: 1, right: 1, middle: 0.6 }]
}
function pick(obj, r) { let t = 0; for (const k in obj) t += obj[k]; let u = r() * t; for (const k in obj) { u -= obj[k]; if (u <= 0) return k } return Object.keys(obj)[0] }
export function sampleCall(s, r) {
  const T = tendOf(s), pass = T[1] / Math.max(1, T[1] + T[2])
  const loc = () => { const l = pick(T[10] && Object.keys(T[10]).length ? T[10] : { left: 1, right: 1, middle: 0.6 }, r); return l === 'right' ? 'strong' : l === 'left' ? 'weak' : 'middle' }
  if (r() < pass) {
    if (s.t <= 30 && s.yl >= 40 && s.t <= 8) return 'hail_mary'
    const cls = pick(T[8] && Object.keys(T[8]).length ? T[8] : { quick: 4, mid: 2, deep: 1, screen: 1 }, r)
    if (cls === 'screen') return 'screen'
    if (cls === 'quick') { const l = loc(); return l === 'middle' ? 'quick_middle' : 'quick_' + l }
    if (cls === 'deep') { if (r() < 0.15) return 'pa_deep'; const l = loc(); return 'deep_' + l }
    const u = r(); return u < 0.45 ? 'pa_short' : u < 0.7 ? (r() < 0.5 ? 'roll_strong' : 'roll_weak') : 'quick_middle'
  }
  if (r() < 0.07) return r() < 0.5 ? 'rpo_strong' : 'rpo_weak'
  const cls = pick(T[9] && Object.keys(T[9]).length ? T[9] : { inside: 2, tackle: 1, outside: 1, middle: 1 }, r)
  const side = r() < 0.55 ? 'strong' : 'weak'
  if (cls === 'sneak') return s.ytg <= 3 ? 'qb_sneak' : 'rb_middle'
  if (cls === 'qb') return 'qb_run'
  if (cls === 'middle') return 'rb_middle'
  return (cls === 'outside' ? 'rb_out_' : cls === 'tackle' ? 'rb_tackle_' : 'rb_inside_') + side
}
// the whole offensive decision for a team the game calls itself
export function offensePolicy(s, r) {
  const team = s.pos, ld = lead(s, team), p = fgProb(fgDist(s)), late = s.per > 4 || s.t <= 300
  if (s.phase === 'try2') return { call: r() < 0.6 ? (r() < 0.5 ? 'quick_strong' : 'quick_weak') : 'rb_inside_strong' }
  if (canKneel(s)) return { tempo: s.run ? 'milk' : null, call: 'kneel' }
  const hurry = needTime(s, team) && (s.t <= 300 || s.per > 4) && (ld < 0 || s.t <= 120)
  let tempo = s.run ? (hurry ? 'hurry' : ld > 0 ? 'milk' : 'huddle') : null
  // the last snaps of the game
  if (s.per === 4 && s.t <= 6 && ld <= 0) {
    if (p >= 0.25 && ld >= -3) return { call: 'fg' }
    return { call: s.yl > 30 ? (s.yl > 45 ? 'hail_mary' : 'deep_middle') : r() < 0.5 ? 'quick_strong' : 'deep_strong', oob: false }
  }
  // tied or one score down, in range late: run it down and kick it
  if (s.per === 4 && ld >= -3 && ld <= 0 && p >= 0.72 && s.down <= 3) {
    if (s.t <= 8) return { call: 'fg' }
    if (s.run && s.to[team] > 0 && s.t <= 40) return { tempo: 'rundown', call: 'fg' }
    if (s.run && s.to[team] === 0 && s.t <= 24) return { call: 'fg' }
    if (s.t <= 50) return { tempo: s.run ? 'milk' : null, call: 'rb_middle' }
    // in range with time to spare: take what's there and keep the ball, no rush
    if (p >= 0.85 && s.t <= 110) return { tempo: s.run ? 'milk' : null, call: r() < 0.6 ? 'rb_inside_strong' : 'quick_middle' }
  }
  if (s.down === 4) {
    const short = s.ytg <= 2, deep = s.yl > 60
    let go = false, kick = false
    if (ld < 0 && late && (ld < -3 || p < 0.4 || s.t > 120 && ld < -3)) go = !(deep && s.t > 240 && ld >= -8)
    if (ld < 0 && late && ld >= -3 && p >= 0.4) kick = true
    if (!go && !kick) {
      if (p >= 0.62 && (ld >= -3 || !late)) kick = true
      else if (short && s.yl <= 55) go = r() < 0.55
      else if (ld <= -9 && late) go = true
    }
    if (ld > 0 && late && s.yl > 40 && !(short && s.yl <= 50)) { go = false; kick = p >= 0.7 }
    if (kick) return { tempo, call: 'fg' }
    if (!go && s.yl >= 30) return { tempo, call: 'punt' }
    if (!go) return { tempo, call: 'fg' }
  }
  // the clock: timeouts and spikes when it's running and the time is short
  if (s.run && hurry) {
    if (s.to[team] > 0 && (s.t <= 60 || (ld <= -9 && s.t <= 150))) tempo = 'timeout'
    else if (s.to[team] === 0 && s.t <= 35 && s.down <= 3 && s.t > 3) return { call: 'spike' }
  }
  // the end of a game with a touchdown needed: throws to the end zone and the sideline, no runs that keep the clock going
  const needTD = s.per === 4 && (ld < -3 || (ld < 0 && fgProb(fgDist(s)) < 0.3))
  if (needTD && s.t <= 45) {
    const side = r() < 0.5 ? 'strong' : 'weak'
    if (s.yl > 45 && s.t <= 8) return { tempo, call: 'hail_mary' }
    if (s.yl <= 25) return { tempo, call: r() < 0.45 ? (r() < 0.5 ? 'deep_middle' : 'deep_' + side) : r() < 0.6 ? 'quick_' + side : 'pa_short', oob: true }
    return { tempo, call: r() < 0.5 ? 'deep_' + side : r() < 0.6 ? 'quick_' + side : (r() < 0.5 ? 'roll_strong' : 'roll_weak'), oob: true }
  }
  let call = sampleCall(s, r)
  // behind late with no timeouts: a run that stays in bounds is time it never gets back
  if (ld < 0 && s.per === 4 && s.t <= 75 && s.to[team] === 0 && CALL[call]?.fam === 'run') call = r() < 0.5 ? 'quick_strong' : 'quick_weak'
  const oob = hurry && s.t <= 150 && ld <= 0
  // (with the clock to stop, a run up the middle is one that stays in bounds: the run that's called is the one built to
  // get outside, a toss or an off-tackle to the field, and the back takes it out)
  if (oob && (call === 'rb_middle' || /^rb_inside_/.test(call)) && r() < 0.6) call = (r() < 0.55 ? 'rb_out_' : 'rb_tackle_') + (r() < 0.55 ? 'strong' : 'weak')
  return { tempo, call, oob }
}

// ── advancing through the parts nobody calls: CPU tries and kicks, and the CPU's possessions ────────────────────
// Returns when team 0 has a decision to make (its snap on offense or defense, its try, its kick) or the game is over.
//   needs(s) → 'offense' | 'defense' | 'try' | 'kick' | null
export function needs(s) {
  if (s.over) return null
  if (s.phase === 'try') return s.scorer === 0 ? 'try' : null
  if (s.phase === 'kick') return s.kicker === 0 && canOnside(s, 0) && !s.safetyKick ? 'kick' : null
  if (s.phase === 'play' || s.phase === 'try2') return s.pos === 0 ? 'offense' : 'defense'
  return null
}
export function cpuTry(s, team) {
  const ld = s.score[team] - s.score[1 - team]
  const R = CALIB.twoRate[String(clip(ld, -16, 16))]
  const rate = R ? R[1] / Math.max(1, R[0]) : 0.08
  return rate >= 0.5 ? 'two' : 'xp'
}
export function cpuKick(s, team) { return canOnside(s, team) && !s.safetyKick && s.t <= 150 && -lead(s, team) <= 16 && -lead(s, team) > 0 && (s.t <= 120 || -lead(s, team) > 8) ? 'onside' : 'deep' }
// play every part team 0 has no say in, until it does (or the game ends). `auto` also answers team 0's kick when
// there's nothing to choose. ev collects what happened.
export function autoAdvance(s, r, ev) {
  for (let guard = 0; guard < 400 && !s.over; guard++) {
    if (s.phase === 'try') { if (s.scorer === 0) return s; doTry(s, cpuTry(s, s.scorer), r, ev); continue }
    if (s.phase === 'kick') {
      if (s.kicker === 0 && canOnside(s, 0) && !s.safetyKick) return s
      kickoff(s, s.kicker === 0 ? 'deep' : cpuKick(s, 1), r, ev); continue
    }
    return s
  }
  return s
}
