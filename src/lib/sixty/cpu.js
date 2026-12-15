// SIXTY FEET: the CPU's brains. Used for an AWAY seat (the room plays his calls and his swing until he's back), for
// practice against the CPU, for the catcher's sign on a pitcher's timeout, and by the checks' bots. Mixed strategies,
// so a human can't read them. Pure: every choice comes from the generator passed in.
//   cpuPitch(s, r)            a PitCall (the pitcher's mixed strategy)
//   catcherSign(s, r)         the sign the catcher puts down: the call a pitcher who ran out of time throws
//   cpuBat(s, r)              a BatCall (the hitter's guess: SIT / LOOK / CONTACT or POWER / SEND)
//   cpuSwing(s, call, path, r, o)   the swing at the pitch he sees: { el } or null (a take). o.sd: his timing spread
import { clamp, lerp } from '../mg/kit.js'
import { inZone, offZone, flightMs, gauss } from '../mg/baseballModel.js'
import { CELLS, CPU_SWING_SD, g01 } from './tune.js'
import { batSeat, pitSeat, arsenalFor, sendFrom, handOf } from './rules.js'
import { idealEl } from './resolve.js'

const pick = (r, items) => {
  const tot = items.reduce((a, [, w]) => a + Math.max(0, w), 0)
  let x = r() * tot
  for (const [v, w] of items) { x -= Math.max(0, w); if (x <= 0) return v }
  return items[items.length - 1][0]
}
const CORNERS = ['c0', 'c2', 'c6', 'c8'], EDGES = ['c1', 'c3', 'c5', 'c7']
// the cells down (6-8), and away from a hitter of hand h (x of the same sign as his hand)
const awayCells = h => (h > 0 ? ['c2', 'c5', 'c8'] : ['c0', 'c3', 'c6'])
const downCells = ['c6', 'c7', 'c8']

// The pitcher's mixed strategy: the fastball about half the time (more behind in the count), the secondary pitches by
// how good they are, breaking stuff down and away and out of the zone when he's ahead
export function cpuPitch(s, r, o = {}) {
  const A = arsenalFor(s), { b, s: k } = s.count, hand = handOf(s), on = s.bases.some(Boolean)
  const behind = b > k, ahead = k > b, two = k === 2
  const items = A.keys.map(t => [t, t === 'FB' ? 0.95 + (behind ? 0.8 : 0) + (b === 3 ? 1.5 : 0) - (two ? 0.25 : 0) : (0.15 + 0.55 * A[t].q) * (two ? 1.5 : 1) * (behind ? 0.6 : 1)])
  let type = pick(r, items)
  if (s.last && s.last.type === type && r() < 0.35) type = pick(r, items.filter(([t]) => t !== type).length ? items.filter(([t]) => t !== type) : items)
  const pZone = b === 3 ? 0.9 : two ? 0.4 : ahead ? 0.5 : behind ? 0.72 : 0.64
  let target
  if (r() < pZone) {
    const breaking = type !== 'FB' && type !== 'CT'
    target = pick(r, CELLS.map(c => [c, (CORNERS.includes(c) ? 1.2 : EDGES.includes(c) ? 1 : 0.35) * (breaking && downCells.includes(c) ? 1.6 : 1) * (awayCells(hand).includes(c) ? 1.2 : 1)]))
  } else {
    target = type === 'FB' ? pick(r, [['up', 2], ['in', 1], ['away', 1]]) : type === 'CT' ? pick(r, [['in', 1.5], ['away', 1], ['down', 1]]) : pick(r, [['down', 2.2], ['away', 1.4], ['in', 0.4]])
  }
  return {
    type, target,
    effort: r() < (two ? 0.25 : 0.1) ? 'max' : 'normal',
    release: o.release ?? pick(r, [['perfect', 0.35], ['good', 0.5], ['poor', 0.15]]),
    slide: s.bases[0] && !s.bases[1] && r() < 0.3,
    pitchout: on && sendFrom(s) >= 0 && !behind && r() < 0.04,
    ibb: false,
  }
}

// The catcher's sign (a pitcher who ran out of time throws it, with an average release; mg/pitch.js sign()): ahead, the
// best secondary pitch; behind, the fastball; with two strikes, the breaking ball down
export function catcherSign(s, r) {
  const A = arsenalFor(s), { b, s: k } = s.count, hand = handOf(s)
  const best = A.keys.filter(t => t !== 'FB').sort((x, y) => A[y].q - A[x].q)[0] ?? 'FB'
  const type = b > k ? 'FB' : k === 2 ? best : k > b ? (r() < 0.6 ? best : 'FB') : (r() < 0.55 ? 'FB' : best)
  const target = b > k ? 'c4' : k === 2 && type !== 'FB' ? 'down' : type === 'FB' ? (r() < 0.5 ? 'c1' : awayCells(hand)[1]) : awayCells(hand)[2]
  return { type, target, effort: 'normal', release: 'good', slide: false, pitchout: false, ibb: false }
}

// The hitter's guess: about half the time he sits on nothing; otherwise the fastball, or the pitch he thinks is coming
// (the pitcher's best secondary when he's behind in the count). He looks in a spot more when he's ahead
export function cpuBat(s, r) {
  const A = arsenalFor(s), { b, s: k } = s.count, bat = s.cards[batSeat(s)].bat, two = k === 2, ahead = b > k
  const sec = A.keys.filter(t => t !== 'FB').map(t => [t, 0.2 + A[t].q])
  const sit = r() < (two ? 0.6 : 0.42) ? 'ANY' : pick(r, [['FB', ahead ? 2.4 : 1.4], ...sec])
  const look = r() < (two ? 0.6 : ahead ? 0.25 : 0.4) ? 'ANY' : pick(r, CELLS.map(c => [c, c === 'c4' ? 1.6 : CORNERS.includes(c) ? 0.6 : 1]))
  const swing = two ? (r() < 0.9 ? 'contact' : 'power') : ahead || (b === 0 && k === 0) ? (r() < 0.55 + 0.3 * g01(bat.power) ? 'power' : 'contact') : (r() < 0.3 ? 'power' : 'contact')
  const send = sendFrom(s) >= 0 && r() < (0.01 + 0.07 * g01(bat.speed)) * (s.outs < 2 ? 1 : 0.6)
  return { sit, look, swing, send }
}

// The swing at the pitch he sees, the way a player does it: he reads the ball (where it's going, a little off: his
// Discipline, sharper on the pitch he sat on), swings at strikes and some chases, and his timing is set for the pitch
// he expected (sat on the fastball and got the changeup: out in front). o.sd: the timing spread (ms; the AWAY bot 60).
// Returns { el } (the press, ms from `go`) or null (a take).
export function cpuSwing(s, call, path, r, o = {}) {
  if (!path) return null
  const A = arsenalFor(s), bat = s.cards[batSeat(s)].bat, DIS = g01(bat.eye), { b, s: k } = s.count, two = k === 2
  const satRight = call.sit !== 'ANY' && call.sit === path.type
  const read = lerp(0.085, 0.035, DIS) * (satRight ? 0.7 : 1) * (1 + 0.5 * path.q)
  const seen = { x: path.to.x + gauss(r) * read, y: path.to.y + gauss(r) * read * 0.9 }
  let p
  if (inZone(seen.x, seen.y, 0.01)) {
    p = 0.68 + (two ? 0.24 : 0) - (b === 3 && k === 0 ? 0.6 : 0) - (b === 0 && k === 0 ? 0.1 : 0)
    if (call.look !== 'ANY') p += 0.06
  } else {
    p = (0.62 - 0.36 * DIS) * Math.exp(-offZone(seen.x, seen.y) / 0.1) * (two ? 1.5 : 1) * (b === 3 && k < 2 ? 0.3 : 1)
  }
  if (path.pitchout) p *= 0.1
  if (r() >= clamp(p, 0, 0.98)) return null
  // the timing he's set for: the speed of the pitch he expected (sat on one: that one; on nothing: a fastball, a touch
  // slower), partly made up once he reads it
  const exp = call.sit !== 'ANY' && A[call.sit] ? A[call.sit].mph : A.FB.mph - 2.5
  const Texp = flightMs({ ...path, mph: exp })
  const adjust = o.adjust ?? 0.55
  const bias = (Texp - path.T) * adjust      // expected it quicker: early (negative)
  const sd = o.sd ?? CPU_SWING_SD
  return { el: idealEl(path, call.swing) + bias + gauss(r) * sd }
}

// the pitcher seat and the batter seat for a CPU playing both (practice, the checks)
export const cpuSeats = s => ({ pit: pitSeat(s), bat: batSeat(s) })
