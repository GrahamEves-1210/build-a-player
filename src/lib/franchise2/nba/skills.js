// NBA FRANCHISE: a player's basketball skills, read from his ratings (part C: the court).
//
// The roster files rate guards and bigs on different lists (data/nba-guards.js, nba-bigs.js: 0-11 grades). A man can
// carry either list, or both (a man listed in both files); what one list lacks comes from what it has and his body
// (a guard's rebounding from his size, spring and height; a big's handle from his playmaking and speed).
//
//   prof(p)            { sh, fin, pas, hnd, perD, intD, reb, blk, stl, iq, clu, spd, bnc, size, ht, big, ft, off, use, def }
//   ovrOf(p)           his overall at his listed spot: the game's one formula (utils/bucketSimulation calcBucketOVR)
//                      on his list (baseOvrOf), moved by posAdj when the GM has listed him away from his own spot
//   posAdj(p, to)      what a man's overall gains or loses listed at spot `to` instead of his natural spot (p.ns, else
//                      p.p): each spot's own read of his skills (SPOT_W) and his height for it (SPOT_HT)
//   groupOfPos(pos)    'guard' (PG, SG, SF) or 'big' (PF, C)
//
// What the court reads from a man (nba/STATE.md's Man): p.i id · p.a the grades · p.g 'guard'|'big' (or p.p, his
// spot 'PG'..'C') · p.ht inches · p.o overall
import { calcBucketOVR } from '../../../utils/bucketSimulation'
import { GUARD_TYPES } from '../../../data/nba-guards'
import { BIG_TYPES } from '../../../data/nba-bigs'

export { GUARD_TYPES, BIG_TYPES }
export const BIGS = new Set(['PF', 'C'])
export const groupOfPos = pos => (BIGS.has(String(pos ?? '').toUpperCase()) ? 'big' : 'guard')
export const posOf = p => p.p ?? p.pos ?? (p.g === 'big' ? 'C' : 'SG')
export const groupOf = p => p.g ?? groupOfPos(posOf(p))
export const attrsOf = p => p.a ?? p.attrs ?? {}
export const heightOf = p => p.ht ?? p.height ?? (groupOf(p) === 'big' ? 82 : 78)
const cl = (lo, hi, v) => Math.min(hi, Math.max(lo, v))
const r1 = v => Math.round(v * 10) / 10

// his overall: the grades of his own list (a man on both lists: his group's), at his natural spot
export function baseOvrOf(p) {
  const a = attrsOf(p), g = groupOf(p), types = g === 'big' ? BIG_TYPES : GUARD_TYPES
  const build = {}
  for (const t of types) build[t] = { val: a[t] ?? fill(a, t, g, heightOf(p)) }
  return calcBucketOVR(build, types, g)
}

// his overall at the spot he's listed at (a man the GM moved: p.ns his natural spot, p.p the new one)
export const ovrOf = p => cl(40, 99, baseOvrOf(p) + posAdj(p))

// ── Position changes (the GM's man listed at another spot, as in 2K) ───────────
// Each spot reads a man's skills its own way: a point guard on his handle, passing and head, a shooting guard on his
// shot, a wing on his shot, defense and size, a four on his finishing, size and the glass, a center on size, the glass
// and the rim. A man listed away from his own spot keeps his overall there (baseOvrOf) and takes the difference
// between how the two spots read him, a point for each spot he moves (a new position takes learning), and a cost for
// the height he gives up at a bigger spot (or the feet a big body lacks at a guard spot). Most moves cost 1-6; a
// gain is a point or two at most (a combo guard whose shot plays better off the ball).
export const POS_SPOTS = ['PG', 'SG', 'SF', 'PF', 'C']
export const SPOT_HT = { PG: 75, SG: 77, SF: 79, PF: 81, C: 83 }   // the league's typical height at each spot (inches)
const SPOT_W = {
  PG: { hnd: 0.22, pas: 0.22, sh: 0.16, spd: 0.14, iq: 0.14, perD: 0.07, fin: 0.05 },
  SG: { sh: 0.27, fin: 0.17, hnd: 0.12, perD: 0.14, spd: 0.12, iq: 0.1, pas: 0.04, size: 0.04 },
  SF: { sh: 0.17, fin: 0.16, perD: 0.16, size: 0.14, iq: 0.1, spd: 0.08, bnc: 0.07, reb: 0.07, hnd: 0.05 },
  PF: { fin: 0.17, size: 0.17, reb: 0.17, intD: 0.14, sh: 0.1, bnc: 0.1, iq: 0.08, perD: 0.07 },
  C: { size: 0.2, reb: 0.2, intD: 0.2, fin: 0.16, blk: 0.1, iq: 0.08, bnc: 0.06 },
}
export const natSpot = p => p.ns ?? posOf(p)
export function spotFit(p, spot) {
  const s = prof(p), w = SPOT_W[spot]
  let v = 0
  for (const k in w) v += w[k] * s[k]
  const d = heightOf(p) - SPOT_HT[spot]
  if (d < -1) v -= (-1 - d) * 0.45   // (too small for it: the length the spot needs)
  if (d > 2) v -= (d - 2) * 0.25     // (too big for it: the feet)
  return v
}
const OVR_PER_GRADE = 44 / 9
export function posAdj(p, to = posOf(p)) {
  const from = natSpot(p)
  if (to === from || !SPOT_W[to] || !SPOT_W[from]) return 0
  const steps = Math.abs(POS_SPOTS.indexOf(to) - POS_SPOTS.indexOf(from))
  return Math.round(cl(-20, 2, (spotFit(p, to) - spotFit(p, from)) * OVR_PER_GRADE * 0.6 - steps))
}

// a grade his list doesn't carry, from the ones it does
function fill(a, t, g, ht) {
  const v = k => a[k] ?? 5
  switch (t) {
    case 'passing': return a.playmaking ?? 4
    case 'playmaking': return a.passing ?? 4
    case 'handles': return cl(1, 11, (a.playmaking ?? 4) * 0.6 + v('speed') * 0.35)
    case 'perimeterDefense': return cl(1, 11, (a.interiorDefense ?? 5) * 0.35 + v('speed') * 0.4 + v('basketballIQ') * 0.2)
    case 'interiorDefense': return cl(1, 11, v('size') * 0.45 + (a.perimeterDefense ?? 5) * 0.3 + (ht - 78) * 0.35)
    case 'rebounding': return cl(1, 11, 1.2 + v('size') * 0.45 + v('bounce') * 0.2 + (ht - 78) * 0.3)
    default: return 5
  }
}

// The court's skills (0-11, about 6 for a league-average rotation man)
export function prof(p) {
  const a = attrsOf(p), g = groupOf(p), big = g === 'big', ht = heightOf(p)
  const v = k => a[k] ?? fill(a, k, g, ht)
  const sh = v('jumpShot'), fin = v('finishing'), iq = v('basketballIQ'), clu = v('clutch'), spd = v('speed'), bnc = v('bounce'), size = v('size')
  const pas = a.passing ?? a.playmaking ?? 4, hnd = v('handles')
  const perD = v('perimeterDefense'), intD = v('interiorDefense')
  // rebounding: a big's own grade; a guard's from his body. Height counts for both (a 7-footer's reach)
  const reb = cl(0.5, 12, v('rebounding') + (big ? (ht - 82) * 0.2 : 0))
  const blk = cl(0, 12, big ? intD * 0.5 + size * 0.2 + bnc * 0.3 + (ht - 82) * 0.35 : 0.25 * size + 0.3 * bnc + (ht - 78) * 0.45 - 0.5)
  const stl = cl(0, 12, big ? intD * 0.2 + spd * 0.3 + iq * 0.25 - 0.4 : perD * 0.55 + spd * 0.2 + iq * 0.25)
  // free throws: the shot and the touch (bigs with no jumper live at 60-70%)
  const ft = cl(0.5, 0.93, 0.78 + 0.022 * (sh - 5) + 0.008 * (iq - 6) + (big ? -0.03 : 0))
  // the offense he runs through him: creating, scoring, the head (the usage weight's base)
  const off = big ? fin * 0.34 + sh * 0.22 + pas * 0.16 + iq * 0.16 + size * 0.12 : sh * 0.28 + fin * 0.24 + hnd * 0.2 + pas * 0.1 + iq * 0.18
  // his share of the shots (game.js actor's weight): what he scores with, his shot, his finishing and the handle to get
  // either off; not his passing (a playmaker who can't shoot, Draymond, Giddey, Simmons, sets up the shots and takes few
  // of his own: his passing is his assists, game.js role)
  const use = big ? fin * 0.5 + sh * 0.35 + size * 0.1 + iq * 0.05 : sh * 0.45 + fin * 0.25 + hnd * 0.18 + iq * 0.12
  const def = big ? intD * 0.45 + reb * 0.2 + size * 0.15 + iq * 0.2 : perD * 0.55 + size * 0.15 + iq * 0.15 + spd * 0.15
  return { sh, fin, pas, hnd, perD, intD, reb, blk, stl, iq, clu, spd, bnc, size, ht, big, ft, off, use, def }
}

export const r1s = r1
