// SIXTY FEET: the CPU's picks (RULES_V 2, the turn-based duel). Used for an AWAY seat (the room picks for him until
// he's back), practice against the CPU, the pitcher's auto pick when his clock runs out (the catcher's sign), and the
// checks' bots. Mixed strategies, so a person can't read them; skill (0-1) is how much it plays the situation and the
// other side's habits instead of picking at random. Pure: every choice comes from the generator passed in.
//   cpuPitch(s, r, { skill })   a PitCall { pitch, cell, max, hold, ibb }
//   catcherSign(s, r)           the sign the catcher puts down: what a pitcher who let the clock run out throws
//   cpuBat(s, r, { skill })     a BatCall { swing: 'take'|'guess'|'away', sit, look, power, steal }
import { CELLS } from './tune.js'
import { batSeat, pitSeat, arsenalFor, sendFrom, handOf, risp, leverage } from './rules.js'
import { familiarity, SPOTS } from './resolve.js'

const pick = (r, items) => {
  const tot = items.reduce((a, [, w]) => a + Math.max(0, w), 0)
  if (!(tot > 0)) return items[Math.floor(r() * items.length)][0]
  let x = r() * tot
  for (const [v, w] of items) { x -= Math.max(0, w); if (x <= 0) return v }
  return items[items.length - 1][0]
}
const CORNERS = ['c0', 'c2', 'c6', 'c8'], EDGES = ['c1', 'c3', 'c5', 'c7']
const awayCells = h => (h > 0 ? ['c2', 'c5', 'c8'] : ['c0', 'c3', 'c6'])
const downCells = ['c6', 'c7', 'c8'], upCells = ['c0', 'c1', 'c2']
const awayChase = h => ['away', 'downaway']
const share = (o, k) => { const n = Object.values(o ?? {}).reduce((a, b) => a + b, 0); return n ? (o[k] ?? 0) / n : 0 }

// The pitcher: the fastball about half the time (more behind in the count), the rest by how good each pitch is and how
// worn it is today; breaking stuff down and away and off the plate when he's ahead. A skilled one throws less of
// what this hitter has been sitting on, and saves MAX EFFORT for two strikes with runners in scoring position.
export function cpuPitch(s, r, o = {}) {
  const skill = o.skill ?? 0.7
  const A = arsenalFor(s), { b, s: k } = s.count, hand = handOf(s), P = pitSeat(s), B = batSeat(s)
  const behind = b > k, ahead = k > b, two = k === 2
  const items = A.keys.map(t => {
    let w = t === 'FB' ? 0.95 + (behind ? 0.8 : 0) + (b === 3 ? 1.5 : 0) - (two ? 0.25 : 0) : (0.15 + 0.55 * A[t].q) * (two ? 1.5 : 1) * (behind ? 0.6 : 1)
    // (skill: the pitch he's been sitting on, less; a pitch they've seen a lot, less)
    w *= 1 - skill * 0.6 * share(s.sat?.[B], t)
    w *= 1 - skill * (1 - familiarity(s, t))
    return [t, w]
  })
  // (a careless one: any pitch, anywhere on the board)
  if (r() > skill + 0.15) return { pitch: A.keys[Math.floor(r() * A.keys.length)], cell: SPOTS[Math.floor(r() * SPOTS.length)], max: false, hold: false, ibb: false }
  let pitch = pick(r, items)
  if (s.last && s.last.type === pitch && r() < 0.25 + 0.25 * skill) { const rest = items.filter(([t]) => t !== pitch); if (rest.length) pitch = pick(r, rest) }
  const pZone = b === 3 ? 0.92 : two ? 0.5 : ahead ? 0.58 : behind ? 0.78 : 0.68
  let cell
  if (r() > skill) cell = r() < pZone ? CELLS[Math.floor(r() * 9)] : pick(r, [['up', 1], ['down', 1], ['in', 1], ['away', 1]])
  else if (r() < pZone) {
    const breaking = pitch !== 'FB' && pitch !== 'CT'
    cell = pick(r, CELLS.map(c => [c, (CORNERS.includes(c) ? 1.2 : EDGES.includes(c) ? 1 : 0.3) * (breaking && downCells.includes(c) ? 1.6 : 1) * (!breaking && upCells.includes(c) ? 1.2 : 1) * (awayCells(hand).includes(c) ? 1.2 : 1)]))
  } else {
    cell = pitch === 'FB' ? pick(r, [['up', 2], ['upin', 1], ['in', 1], ['away', 1]]) : pitch === 'CT' ? pick(r, [['in', 1.5], ['downin', 1], ['away', 1]]) : pick(r, [['down', 2.2], ['downaway', 1.6], ...awayChase(hand).map(c => [c, 0.6]), ['in', 0.3]])
  }
  const stock = s.stock?.max?.[P] ?? 0
  const big = (two && risp(s)) || (two && leverage(s))
  const max = stock > 0 && r() < (big ? 0.25 + 0.6 * skill : two ? 0.08 : 0.03)
  const hold = sendFrom(s) >= 0 && r() < 0.25 + 0.35 * skill * ((s.cards[B].bat.speed ?? 5) / 11)
  return { pitch, cell, max, hold, ibb: false }
}

// The catcher's sign (a pitcher whose clock ran out throws it): ahead, the best secondary pitch; behind, the
// fastball; with two strikes, the breaking ball down
export function catcherSign(s, r) {
  const A = arsenalFor(s), { b, s: k } = s.count, hand = handOf(s)
  const best = A.keys.filter(t => t !== 'FB').sort((x, y) => A[y].q - A[x].q)[0] ?? 'FB'
  const pitch = b > k ? 'FB' : k === 2 ? best : k > b ? (r() < 0.6 ? best : 'FB') : (r() < 0.55 ? 'FB' : best)
  const cell = b > k ? 'c4' : k === 2 && pitch !== 'FB' ? 'down' : pitch === 'FB' ? (r() < 0.5 ? 'c1' : awayCells(hand)[1]) : awayCells(hand)[2]
  return { pitch, cell, max: false, hold: false, ibb: false }
}

// The hitter: takes on 3-0 and often on 3-1 / 2-0 when he isn't sure; otherwise a guess or SWING AWAY. The guess
// comes from the count (behind, a fastball; ahead of him, the breaking ball) and, with skill, from what this pitcher
// has actually thrown today and where; a skilled one swings away more with two strikes (protect) and spends POWER on a
// hitter's count with a runner on
export function cpuBat(s, r, o = {}) {
  const skill = o.skill ?? 0.7
  const A = arsenalFor(s), { b, s: k } = s.count, P = pitSeat(s), B = batSeat(s), bat = s.cards[B].bat
  const two = k === 2, ahead = b > k
  const steal = sendFrom(s) >= 0 && r() < (0.02 + 0.12 * ((bat.speed ?? 5) / 11)) * (s.outs < 2 ? 1 : 0.6)
  // (a careless one: takes and swings without minding the count, guesses anything anywhere)
  if (r() > skill + 0.15) {
    const x = r()
    if (x < 0.25) return { swing: 'take', sit: null, look: null, power: false, steal }
    if (x < 0.55) return { swing: 'away', sit: null, look: null, power: false, steal }
    return { swing: 'guess', sit: A.keys[Math.floor(r() * A.keys.length)], look: CELLS[Math.floor(r() * 9)], power: false, steal }
  }
  const takeP = b === 3 && k === 0 ? 0.85 : b === 3 && k === 1 ? 0.3 : b === 2 && k === 0 ? 0.25 : b === 0 && k === 0 ? 0.32 : two ? 0.03 : 0.16
  if (r() < takeP) return { swing: 'take', sit: null, look: null, power: false, steal }
  const guessP = two ? 0.35 + 0.15 * skill : 0.45 + 0.35 * skill
  const stock = s.stock?.power?.[B] ?? 0
  const power = stock > 0 && r() < (ahead && s.bases.some(Boolean) ? 0.25 + 0.4 * skill : ahead ? 0.12 : 0.03)
  if (r() >= guessP) return { swing: 'away', sit: null, look: null, power, steal }
  // the pitch: the count's prior, blended with what he's thrown today (skill)
  const used = s.used?.[P] ?? {}, n = Object.values(used).reduce((a, x) => a + x, 0)
  const prior = t => (t === 'FB' ? (ahead ? 2.2 : two ? 0.9 : 1.4) : 0.3 + A[t].q * (two ? 1.4 : 1))
  const sit = pick(r, A.keys.map(t => [t, (1 - skill) * prior(t) / 2 + skill * (n >= 4 ? (used[t] ?? 0) / n * 3 : prior(t) / 2)]))
  // the spot: where he's been going (skill), else the middle and the edges
  const spots = s.spots?.[P] ?? {}, m = CELLS.reduce((a, c) => a + (spots[c] ?? 0), 0)
  const look = pick(r, CELLS.map(c => [c, (1 - skill) * (c === 'c4' ? 1.6 : CORNERS.includes(c) ? 0.6 : 1) + skill * (m >= 4 ? 9 * (spots[c] ?? 0) / m : c === 'c4' ? 1.4 : 1) * (sit !== 'FB' && downCells.includes(c) ? 1.4 : 1)]))
  return { swing: 'guess', sit, look, power, steal }
}

// (RULES_V 1's swing at a pitch in flight: there is none in the turn-based duel; kept so an old import still loads)
export const cpuSwing = () => null
export const cpuSeats = s => ({ pit: pitSeat(s), bat: batSeat(s) })
