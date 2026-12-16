// SIXTY FEET: the game state and everything that moves it between pitches (counts, outs, runners, half-innings,
// extra innings, the wall-clock cap, the end, the box score). Pure and deterministic: no DOM, no Date.now, no
// randomness except a generator passed in. The worker saves the state to storage after every pitch, so it is small,
// plain JSON (no class instances, no functions, no undefined).
//
// Seats: every player is a seat, 0 or 1. Both seats build a BATTER card and a PITCHER card (Card below). In each half
// one seat bats (its batter card is every man at the plate and every runner) and the other pitches (its pitcher card
// throws, and its batter card is the defence behind him: Fielding and Arm). The roles swap each half.
import { seeded } from '../rng.js'
import { T, INNINGS, OUTS, BALLS, STRIKES, XTRA_TWO_FROM, RULES_V, LEVERAGE, FATIGUE, MAX_EFFORT, COMPOSURE, STOCK, QC, g01 } from './tune.js'
import { arsenalOf5 } from './arsenal.js'

/**
 * A player's two cards, plain 0-11 grades (core.js cardOf makes one from a clean build).
 * @typedef {Object} Card
 * @property {string} name            username, or 'Guest' (never "You")
 * @property {{contact:number, power:number, eye:number, avoidK:number, speed:number, baserunning:number, fielding:number, arm:number, clutch:number}} bat
 * @property {{velocity:number, fastball:number, slider:?number, curveball:?number, changeup:?number, cutter:?number, control:number, stamina:number, composure:number}} pit
 *                                    a pitch he doesn't throw is null
 * @property {'R'|'L'|'S'} bats       S: a switch hitter bats from the side opposite the pitcher's arm
 * @property {'R'|'L'} throws
 */
/**
 * Batting line, per seat (booked to sixty_stats: pa, ab, h, hr, bb, k, rbi).
 * @typedef {{pa:number, ab:number, h:number, b2:number, b3:number, hr:number, bb:number, k:number, rbi:number, r:number, sb:number, cs:number, g:number, gp:number, gs:number, gb:number}} BatLine
 *   (the reads, RULES_V 2: g his guesses, gp the pitch right, gs the spot right, gb both right. READ = gp / g)
 * Pitching line, per seat (booked as bf, outs, k_p, bb_p, r_p, hr_p).
 * @typedef {{bf:number, outs:number, h:number, r:number, er:number, bb:number, k:number, hr:number, pitches:number, g:number, gp:number, gs:number, gb:number}} PitLine
 *   (er: earned runs: every run but an extra inning's automatic runner's. The reads against him: g the hitters'
 *   guesses on his pitches, gp / gs / gb what they got right. FOOLED = (g − gp) / g. ERA = er × 27 / outs per 9 innings)
 */
/**
 * The whole game, as the room keeps it (and saves after every pitch).
 * @typedef {Object} SixtyState
 * @property {number} v                RULES_V the game was played under
 * @property {string} seed             the public match seed (the home coin flip); the pitch rolls use the room's secret
 * @property {[Card, Card]} cards      by seat
 * @property {0|1} home                the seat that bats in the bottom half
 * @property {'play'|'over'} phase
 * @property {number} inning           1, 2, then extras
 * @property {0|1} half                0 top (the away seat bats), 1 bottom (home bats)
 * @property {number} outs
 * @property {{b:number, s:number}} count
 * @property {[boolean, boolean, boolean]} bases   first, second, third
 * @property {[number, number]} score  runs by seat
 * @property {[number[], number[]]} line   runs by inning, by seat (the line score)
 * @property {[number, number]} hits   by seat (the line score's H)
 * @property {number} pn               call windows so far (the next is pn + 1): every pitch, and an intentional walk
 *                                     (no pitch thrown, but it takes a window and a number)
 * @property {number} halfPn           pn when this half began (a half that hasn't seen a pitch: halfPn === pn)
 * @property {number} pa               plate appearances so far (the one at the plate is pa + 1)
 * @property {[number, number]} pitches    pitches thrown by each seat's pitcher
 * @property {[number, number]} tired  extra pitches of fatigue (MAX effort), by seat
 * @property {[number, number]} shaken pitches left with the after-a-home-run composure hit, by seat
 * @property {?{type:string, mph:number, x:number, y:number}} last   the previous pitch of this plate appearance
 * @property {number} ms               the estimated game time so far (tune T beats), for the pace check; the room
 *                                     also passes its own wall clock to capIfDue
 * @property {{bat: [BatLine, BatLine], pit: [PitLine, PitLine]}} box   by seat
 * @property {Array<{pn:number, inning:number, half:number, seat:number, kind:string, runs:number, call:string}>} plays
 *                                     the scoring and big plays (the results screen's key play)
 * @property {?('final'|'walkoff'|'forfeit'|'walkout'|'cap')} ended
 * @property {?(0|1)} winner           null while playing, and for a tie (the cap's last resort)
 * @property {number[]} leavers        seats that left (forfeit)
 * @property {{max:[number,number], power:[number,number]}} stock   MAX EFFORT pitches and POWER swings left, by seat
 * @property {[Object, Object]} used   pitches thrown this game by each seat's pitcher, by type ({ FB: 12, SL: 4 })
 * @property {[Object, Object]} spots  where each seat's pitcher has aimed this game, by spot ({ c8: 3, down: 2 })
 * @property {[Object, Object]} sat    what each seat's hitters have picked this game ({ FB: 5, SL: 2, AWAY: 3, TAKE: 4 }):
 *                                     the pitcher learns it at every reveal
 * @property {?{b:number, s:number, n:number}} qc   this plate appearance's quick count (the count it opened at, and
 *                                     the n pitches it skipped); null before the first
 * @property {number} qcFor            the plate appearance (pa) the quick count was set for (openPA)
 * @property {number} ghosts           an extra inning's automatic runners still on base (their runs are unearned)
 */

const batLine = () => ({ pa: 0, ab: 0, h: 0, b2: 0, b3: 0, hr: 0, bb: 0, k: 0, rbi: 0, r: 0, sb: 0, cs: 0, g: 0, gp: 0, gs: 0, gb: 0 })
const pitLine = () => ({ bf: 0, outs: 0, h: 0, r: 0, er: 0, bb: 0, k: 0, hr: 0, pitches: 0, g: 0, gp: 0, gs: 0, gb: 0 })

/**
 * A new game. home: the seat that bats last (omit it for the seeded coin flip, shown on the intro).
 * @param {{seed:string, cards:[Card, Card], home?:0|1}} o
 * @returns {SixtyState}
 */
export function newMatch({ seed, cards, home }) {
  const h = home === 0 || home === 1 ? home : (seeded(`${seed}:home`)() < 0.5 ? 0 : 1)
  return {
    v: RULES_V, seed: String(seed), cards: [cards[0], cards[1]], home: h,
    phase: 'play', inning: 1, half: 0, outs: 0, count: { b: 0, s: 0 }, bases: [false, false, false],
    score: [0, 0], line: [[0], [0]], hits: [0, 0],
    pn: 0, halfPn: 0, pa: 0, pitches: [0, 0], tired: [0, 0], shaken: [0, 0], last: null, ms: 0,
    box: { bat: [batLine(), batLine()], pit: [pitLine(), pitLine()] },
    plays: [], ended: null, winner: null, leavers: [],
    stock: { max: [STOCK.max, STOCK.max], power: [STOCK.power, STOCK.power] },
    used: [{}, {}], spots: [{}, {}], sat: [{}, {}], qc: null, qcFor: -1, ghosts: 0,
  }
}
export const newGame = newMatch   // (the spec's name for it)

// ── Who's doing what ─────────────────────────────────────────────────────────
export const awayOf = s => 1 - s.home
export const batSeat = s => (s.half === 0 ? awayOf(s) : s.home)
export const pitSeat = s => 1 - batSeat(s)
// the hitter's side this pitch: a switch hitter goes opposite the pitcher's arm. 1 right-handed, -1 left
export function handOf(s) {
  const c = s.cards[batSeat(s)], p = s.cards[pitSeat(s)]
  const b = c.bats === 'S' ? (p.throws === 'L' ? 'R' : 'L') : c.bats
  return b === 'L' ? -1 : 1
}
// the pitcher's arsenal (cached per state, not saved: the state stays plain JSON)
const ARS = new WeakMap()
export function arsenalFor(s, seat = pitSeat(s)) {
  const c = s.cards[seat]
  let a = ARS.get(c)
  if (!a) { a = arsenalOf5(c.pit, c.throws); ARS.set(c, a) }
  return a
}
export const risp = s => s.bases[1] || s.bases[2]
// leverage (Clutch): a runner in scoring position, or the 2nd inning or later within 1 run
export const leverage = s => risp(s) || (s.inning >= LEVERAGE.inning && Math.abs(s.score[0] - s.score[1]) <= LEVERAGE.within)
// pressure (Composure): a runner in scoring position, a full count, or extras
export const pressure = s => risp(s) || (s.count.b === 3 && s.count.s === 2) || s.inning > INNINGS
// the pitcher's fatigue now: { mph off, sd ×, stuff × }
export function fatigueOf(s, seat = pitSeat(s)) {
  const a = arsenalFor(s, seat)
  const from = FATIGUE.from[0] + (FATIGUE.from[1] - FATIGUE.from[0]) * a.stamina
  const over = Math.max(0, s.pitches[seat] + s.tired[seat] - from)
  return {
    mph: Math.min(FATIGUE.mphCap, over * FATIGUE.mph),
    sd: 1 + Math.min(FATIGUE.sdCap, over * FATIGUE.sd),
    stuff: 1 - Math.min(FATIGUE.stuffCap, over * (FATIGUE.stuffCap / (FATIGUE.mphCap / FATIGUE.mph))),
    over,
  }
}
// the composure hit on his miss right now (× sd)
export function composureOf(s, seat = pitSeat(s)) {
  const c = g01(s.cards[seat].pit.composure)
  let k = 1
  if (pressure(s)) k *= 1 + COMPOSURE.press * (0.5 - c)
  if (s.shaken[seat] > 0) k *= 1 + COMPOSURE.hr * (0.5 - c)
  return k
}
// the lead runner who can be sent (a runner on first or second with the next base open): the base index, or -1
export function sendFrom(s) {
  if (s.bases[1] && !s.bases[2]) return 1
  if (s.bases[0] && !s.bases[1]) return 0
  return -1
}

/**
 * What the `open` message tells both sides about the coming pitch (each side's own controls come from it).
 * @param {SixtyState} s
 */
export function callWindow(s) {
  const a = arsenalFor(s)
  const on = s.bases.some(Boolean)
  return {
    pn: s.pn + 1, bat: batSeat(s), pit: pitSeat(s), inning: s.inning, half: s.half,
    count: { ...s.count }, outs: s.outs, bases: [...s.bases], hand: handOf(s),
    arsenal: a.keys.slice(),
    canPitchout: on, canSlideStep: s.bases[0] && !s.bases[1], canSend: sendFrom(s) >= 0, canIBB: true,
    // (RULES_V 2) the hold and the steal are cards only when a runner can go; the stocks left; the count it opened at
    canHold: sendFrom(s) >= 0, canSteal: sendFrom(s) >= 0,
    stock: { max: s.stock?.max?.[pitSeat(s)] ?? 0, power: s.stock?.power?.[batSeat(s)] ?? 0 },
    used: { ...(s.used?.[pitSeat(s)] ?? {}) }, qc: s.qc && s.qcFor === s.pa ? { ...s.qc } : null, pa: s.pa + 1,
  }
}

// ── Applying a result ───────────────────────────────────────────────────────
const clone = s => JSON.parse(JSON.stringify(s))

/**
 * Apply one pitch's result (resolve.js resolvePitch) to the state. Returns a new state; the old one is untouched.
 * @param {SixtyState} s0
 * @param {Object} res        resolve.js PitchResult
 */
export function applyResult(s0, res) {
  if (s0.phase !== 'play') return s0
  const s = clone(s0)
  const B = batSeat(s), P = pitSeat(s), bl = s.box.bat[B], pl = s.box.pit[P]
  const pc = res.reveal?.pit, bc = res.reveal?.bat
  if (!res.ibb) {
    s.pn++; s.pitches[P]++; pl.pitches++
    if (pc?.max || res.effort === 'max') s.tired[P] += MAX_EFFORT.fatigue
    if (s.stock) {
      if (pc?.max) s.stock.max[P] = Math.max(0, s.stock.max[P] - 1)
      if (bc?.power && res.swung) s.stock.power[B] = Math.max(0, s.stock.power[B] - 1)
    }
    if (s.used && res.pitch) {
      s.used[P][res.pitch.type] = (s.used[P][res.pitch.type] ?? 0) + 1
      if (pc?.cell) s.spots[P][pc.cell] = (s.spots[P][pc.cell] ?? 0) + 1
      const k = bc?.swing === 'guess' ? bc.sit : bc?.swing === 'away' ? 'AWAY' : 'TAKE'
      s.sat[B][k] = (s.sat[B][k] ?? 0) + 1
    }
    // the reads: his guess, and what it got right (his batting line, and the pitcher's line against)
    if (bc?.swing === 'guess') {
      const rd = res.read ?? {}
      for (const L of [bl, pl]) {
        L.g = (L.g ?? 0) + 1
        if (rd.type) L.gp = (L.gp ?? 0) + 1
        if (rd.spot) L.gs = (L.gs ?? 0) + 1
        if (rd.type && rd.spot) L.gb = (L.gb ?? 0) + 1
      }
    }
    if (s.shaken[P] > 0) s.shaken[P]--
    s.last = res.pitch ? { type: res.pitch.type, mph: res.pitch.mph, x: res.pitch.to.x, y: res.pitch.to.y } : s.last
  } else s.pn++
  s.ms += res.ms ?? 0
  const play = (kind, runs, call) => s.plays.push({ pn: s.pn, inning: s.inning, half: s.half, seat: B, kind, runs, call: call ?? '' })
  const score = (n, rbi = true) => {
    if (!n) return
    s.score[B] += n; s.line[B][s.inning - 1] = (s.line[B][s.inning - 1] ?? 0) + n
    pl.r += n; bl.r += n; if (rbi) bl.rbi += n
    // (an automatic runner's run is unearned: the lead runners score first)
    const ghost = Math.min(n, s.ghosts ?? 0)
    s.ghosts = (s.ghosts ?? 0) - ghost
    pl.er = (pl.er ?? 0) + n - ghost
  }
  const out = n => { s.outs += n; pl.outs += n }
  const paDone = () => { s.pa++; s.count = { b: 0, s: 0 }; s.last = null; bl.pa++; pl.bf++; s.ms += T.WALK_UP }
  switch (res.kind) {
    case 'ibb':
    case 'ball': {
      if (res.kind === 'ball') s.count.b++
      if (res.kind === 'ibb' || s.count.b >= BALLS) {
        const forced = walk(s)
        bl.bb++; pl.bb++; paDone(); s.ms += T.RES_STAMP
        score(forced)
        if (forced) play('BB', forced, 'Ball four, and a run is forced in')
      }
      break
    }
    case 'strike': case 'whiff': {
      s.count.s++
      if (s.count.s >= STRIKES) {
        bl.k++; bl.ab++; pl.k++; out(1); paDone(); s.ms += T.RES_STAMP
        if (s.outs >= OUTS) play(res.kind === 'strike' ? 'KL' : 'K', 0, res.kind === 'strike' ? 'Caught looking to end the inning' : 'Struck him out to end the inning')
      }
      break
    }
    case 'foul': if (s.count.s < STRIKES - 1) s.count.s++; break
    case 'play': {
      const p = res.play, k = p.kind
      bl.ab += k === 'SF' ? 0 : 1   // (a sac fly is no at-bat)
      const hit = !p.out
      if (hit) {
        bl.h++; pl.h++; s.hits[B]++
        if (k === '2B') bl.b2++; else if (k === '3B') bl.b3++; else if (k === 'HR') { bl.hr++; pl.hr++; s.shaken[P] = COMPOSURE.hrPitches }
      }
      s.bases = basesAfter(s0.bases, p, s0.outs)
      out(p.outs)
      // (a third out on a force or the hitter: no run counts; inPlay already zeroed it)
      score(p.runs, k !== 'DP')
      paDone()
      if (p.runs || k === 'HR' || k === 'DP' || k === '3B') play(k, p.runs, p.call)
      break
    }
    default: break
  }
  // the steal (the runner went at the release; a hit-and-run was settled by the play, and a walk made it moot): after
  // the plate, so a strikeout and the throw behind it are a strike-'em-out, throw-'em-out
  const st = res.steal
  if (st && !st.hitAndRun && s.outs < OUTS && s.bases[st.from]) {
    const from = st.from, trail = from === 1 && st.double && s.bases[0]
    s.bases[from] = false
    if (st.safe) { s.bases[from + 1] = true; bl.sb++ } else { bl.cs++; out(1); play('CS', 0, st.call) }
    if (trail) { s.bases[1] = true; s.bases[0] = false }
  }
  // a walk-off: the home side ahead in the bottom of the last inning or later ends it at once
  // (an automatic runner put out, or picked off, is no longer one to score: never more of them than men on base)
  if (s.ghosts) s.ghosts = Math.min(s.ghosts, s.bases.filter(Boolean).length)
  if (s.half === 1 && s.inning >= INNINGS && s.score[s.home] > s.score[awayOf(s)]) return endGame(s, 'walkoff', s.home)
  if (s.outs >= OUTS) return endHalf(s)
  return s
}

// a walk (or a hit by pitch): the batter to first, the forced runners up; the runs forced in
function walk(s) {
  const [a, b, c] = s.bases
  let runs = 0
  if (a && b && c) runs = 1
  s.bases = [true, a || s.bases[1], (a && b) || c]
  return runs
}

// Where the runners stand after a ball in play, from inPlay's kind, runs and outs (baseballModel settle): mirrors
// its calls (who scored, who moved up, who was forced). The inning's third out leaves nothing to track.
export function basesAfter(on, p, outs0) {
  const [a, b, c] = on, k = p.kind
  if (outs0 + p.outs >= OUTS) return [false, false, false]
  switch (k) {
    case 'HR': return [false, false, false]
    case '3B': return [false, false, true]
    case '2B': { const aScored = p.runs - c - b > 0; return [false, true, a && !aScored] }
    case '1B': { const bScored = p.runs - c > 0; return [true, a, b && !bScored] }
    case 'DP':
      if (a && b && c) return [false, true, true]            // home to first: the others moved up
      return [false, false, b || (c && !p.runs)]             // 6-4-3: the man on second to third; the man on third scored (none out) or holds
    case 'FC':
      if (a && b && c) return [true, true, true]             // the force at home: everybody up, the runner from third out
      if (c && a) return [true, false, !p.runs]              // the out at second, the man on third scored or held
      return [true, false, b]                                // the force at second; the man on second to third
    case 'GO':
      if (c) return p.runs ? [false, false, b] : [false, b, true]   // the man on third scored (the man on second to third) or held
      return [false, false, b]                               // out at first, the man on second to third
    case 'SF': return [a, b, false]
    default: return [a, b, c]                                // LO, FO, PO: they hold
  }
}

// the side's out: the next half, the next inning, extras, or the end
function endHalf(s) {
  const away = awayOf(s)
  if (s.half === 0) {
    // the bottom of the last inning (or later) isn't played when the home side already leads
    if (s.inning >= INNINGS && s.score[s.home] > s.score[away]) return endGame(s, 'final', s.home)
    s.half = 1
  } else {
    if (s.inning >= INNINGS && s.score[s.home] !== s.score[away]) return endGame(s, 'final', s.score[s.home] > s.score[away] ? s.home : away)
    s.half = 0; s.inning++
  }
  s.ms += T.HALF_BREAK
  const B = batSeat(s)
  if (s.line[B].length < s.inning) while (s.line[B].length < s.inning) s.line[B].push(0)
  s.outs = 0; s.count = { b: 0, s: 0 }; s.last = null; s.halfPn = s.pn
  // extras: the automatic runner on second (from the 5th, on first and second)
  s.bases = s.inning > INNINGS ? (s.inning >= XTRA_TWO_FROM ? [true, true, false] : [false, true, false]) : [false, false, false]
  s.ghosts = s.bases.filter(Boolean).length
  return s
}

function endGame(s, ended, winner) {
  s.phase = 'over'; s.ended = ended; s.winner = winner
  s.count = { b: 0, s: 0 }
  return s
}

/**
 * QUICK COUNTS (RULES_V 2): a plate appearance opens at a count the at-bat has already reached. Call it before every
 * turn's window: at a new plate appearance it simulates n skipped pitches (seeded from the room's secret and the plate
 * appearance's number, so a booked game replays) from the two cards: the hitter's Discipline and Vision push toward
 * balls, the pitcher's Control and stuff toward strikes. It never ends the at-bat (ball four becomes a strike, strike
 * three a foul). The skipped pitches count on his pitch count (fatigue). Returns the same state when it's not due.
 */
export function openPA(s0, secret) {
  if (s0.phase !== 'play' || s0.qcFor === s0.pa || s0.count.b || s0.count.s) return s0
  const s = clone(s0), r = seeded(`${secret}:qc:${s.pa}`)
  const P = pitSeat(s), bat = s.cards[batSeat(s)].bat, a = arsenalFor(s, P)
  const stuff = a.keys.reduce((m, k) => Math.max(m, a[k].q), 0) * 0.5 + a.FB.q * 0.5
  let x = r(), n = 0
  while (n < QC.n.length - 1 && x >= QC.n[n]) { x -= QC.n[n]; n++ }
  const pBall = Math.min(0.75, Math.max(0.12, QC.ball + QC.dis * (g01(bat.eye) - 0.5) + QC.vis * (g01(bat.avoidK) - 0.5) - QC.ctl * (a.control - 0.5) - QC.stuff * (stuff - 0.5)))
  let b = 0, k = 0
  for (let i = 0; i < n; i++) {
    if (r() < pBall) { if (b < BALLS - 1) b++; else if (k < STRIKES - 1) k++ }
    else if (k < STRIKES - 1) k++
  }
  s.count = { b, s: k }
  s.qc = { b, s: k, n }; s.qcFor = s.pa
  s.pitches[P] += n; s.box.pit[P].pitches += n
  return s
}

/**
 * The wall clock (elapsedMs: the room's own game clock, ms since the first `open`; the checks pass s.ms). Call it between
 * pitches. From T.CAP the game ends at the next fresh inning (a full inning played and still level), and at T.CAP_HARD
 * it ends at once: ahead wins; level is decided by hits, then by fewer strikeouts; level on those too is a tie (no
 * rating change). Ending at an inning's start keeps it fair: both sides have had the same turns at bat. Returns the
 * same state when it's not due.
 */
export function capIfDue(s0, elapsedMs, capMs = T.CAP, hardMs = T.CAP_HARD) {
  if (s0.phase !== 'play' || !(elapsedMs >= capMs)) return s0
  const fresh = s0.half === 0 && s0.halfPn === s0.pn
  if (!fresh && !(elapsedMs >= hardMs)) return s0
  const s = clone(s0)
  const k = seat => s.box.bat[seat].k
  let w = null
  if (s.score[0] !== s.score[1]) w = s.score[0] > s.score[1] ? 0 : 1
  else if (s.hits[0] !== s.hits[1]) w = s.hits[0] > s.hits[1] ? 0 : 1
  else if (k(0) !== k(1)) w = k(0) < k(1) ? 0 : 1
  return endGame(s, 'cap', w)
}

/**
 * A player left (gone past the AWAY window, quit, or never showed): the other seat wins by forfeit. Both gone is a
 * walkout (no winner). Returns a new state.
 */
export function forfeit(s0, seat, kind = 'forfeit') {
  if (s0.phase === 'over') return s0
  const s = clone(s0)
  if (kind === 'walkout') { s.leavers = [0, 1]; return endGame(s, 'walkout', null) }
  s.leavers = [...new Set([...s.leavers, seat])]
  return endGame(s, 'forfeit', 1 - seat)
}

/**
 * The booking summary (live/src/sixtyRoom.js book(), book_sixty_game, sixty_stats).
 * @returns {{ended, winner, home, score, line, hits, innings, shutout, lines: Array<{seat, bat:BatLine, pit:PitLine, won:boolean, lost:boolean}>}}  (batRates / pitRates: the numbers shown)
 */
export function boxScore(s) {
  const innings = Math.max(s.line[0].length, s.line[1].length)
  // (every field there, 0 where an older saved state hasn't one)
  const lines = [0, 1].map(seat => ({ seat, bat: { ...batLine(), ...s.box.bat[seat] }, pit: { ...pitLine(), ...s.box.pit[seat] }, won: s.winner === seat, lost: s.winner === 1 - seat }))
  return {
    ended: s.ended, winner: s.winner, home: s.home, score: [...s.score], hits: [...s.hits], innings,
    line: [0, 1].map(seat => Array.from({ length: innings }, (_, i) => s.line[seat][i] ?? (i < s.line[seat].length ? 0 : null))),
    shutout: s.winner != null && s.score[1 - s.winner] === 0 && s.ended !== 'forfeit' && s.ended !== 'walkout',
    lines,
  }
}

/**
 * A line's numbers as the results screen and the stat table show them (one game's box line, or career totals in the
 * same shape). AVG and READ to three places (.312), IP as baseball writes it (2.1 = two and a third), ERA over 9
 * innings (null with no outs), FOOLED the share of hitters' guesses that missed the pitch.
 */
export function batRates(b) {
  const x = { ...batLine(), ...b }
  return { ab: x.ab, h: x.h, hr: x.hr, bb: x.bb, k: x.k, rbi: x.rbi, avg: x.ab ? x.h / x.ab : null, read: x.g ? x.gp / x.g : null, spot: x.g ? x.gs / x.g : null, both: x.g ? x.gb / x.g : null, guesses: x.g }
}
export function pitRates(p) {
  const x = { ...pitLine(), ...p }
  return { ip: `${Math.floor(x.outs / 3)}.${x.outs % 3}`, outs: x.outs, h: x.h, r: x.r, er: x.er, bb: x.bb, k: x.k, hr: x.hr, era: x.outs ? (x.er * 27) / x.outs : null, fooled: x.g ? (x.g - x.gp) / x.g : null, guesses: x.g }
}
export const fmt3 = v => (v == null ? '---' : v >= 1 ? v.toFixed(3) : v.toFixed(3).replace(/^0/, ''))

/**
 * Checks the state is legal (the checks run it after every pitch). Returns a list of problems, empty when fine.
 */
export function illegal(s) {
  const bad = []
  if (s.outs < 0 || s.outs >= OUTS) if (s.phase === 'play') bad.push(`outs ${s.outs}`)
  if (s.count.b < 0 || s.count.b >= BALLS) bad.push(`balls ${s.count.b}`)
  if (s.count.s < 0 || s.count.s >= STRIKES) bad.push(`strikes ${s.count.s}`)
  if (s.score.some(x => x < 0 || !Number.isInteger(x))) bad.push('score')
  for (const seat of [0, 1]) if (s.line[seat].reduce((a, b) => a + b, 0) !== s.score[seat]) bad.push(`line ${seat}`)
  if (s.box.bat[0].r + s.box.bat[1].r !== s.score[0] + s.score[1]) bad.push('runs box')
  if (s.box.pit[0].outs + s.box.pit[1].outs < 0) bad.push('outs box')
  if (s.phase === 'over' && !s.ended) bad.push('over without an end')
  if (s.phase === 'play' && s.inning > INNINGS && s.half === 1 && s.score[s.home] > s.score[awayOf(s)]) bad.push('walk-off not ended')
  if (s.phase === 'over' && s.ended === 'final' && s.score[0] === s.score[1]) bad.push('final tie')
  if (s.phase === 'over' && ['final', 'walkoff'].includes(s.ended) && s.inning < INNINGS) bad.push('ended early')
  return bad
}
