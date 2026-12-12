// TWO-WAY (WR/DB): one player who plays receiver and corner (Career and College Football; owner 12-02).
// He is built as a receiver first (the nine WR spins), then every WR rating that is truly the same thing on the
// other side of the ball carries over to its DB rating, and only the DB ratings that don't are spun. His card is
// the union: nine WR ratings + five DB-only ones = 14. The career runs on the receiver (c.pos 'wr': the room, the
// depth chart, the draft class he's listed in); the defense is played alongside it (lib/career.js twoWaySim).
//
// THE MAP (WR key -> DB key), and why:
//   speed       -> speed      the same legs: his 40 is his 40 on either side
//   size        -> size       the same frame (he lines up at corner: subpos 'cb')
//   hands       -> hands      the DB's "Ball Skills" is the same trait as hands: tracking it and finishing the catch
//   bodyControl -> fluidity   flipping the hips and changing direction without losing speed: the receiver's
//                             body control at the catch point is the corner's fluidity in his backpedal and break
// Not mapped (spun on the DB side): press, zoneIQ, manCoverage, playRecognition, runSupport.
//   (route running is not man coverage, release is not press: the other side of the same rep, a different skill.
//   Awareness/grit is a receiver's feel, not reading the run/pass keys (play recognition). Vertical and after the
//   catch have no defensive rating.)
import { WR_TYPES, WR_ATTR } from '../data/wrs'
import { DB_TYPES, DB_ATTR } from '../data/dbs'

export const TW_MAP = { speed: 'speed', size: 'size', hands: 'hands', bodyControl: 'fluidity' }
const MAPPED_DB = new Set(Object.values(TW_MAP))
export const TW_DB_ONLY = DB_TYPES.filter(t => !MAPPED_DB.has(t))       // press, zoneIQ, manCoverage, playRecognition, runSupport
export const TW_TYPES = [...WR_TYPES, ...TW_DB_ONLY]                     // the card: 14 ratings
// growth is scaled to the number of ratings (owner: "if it's 15 then 15/9 x"): 14/9 here
export const TW_RATIO = TW_TYPES.length / WR_TYPES.length
export const TW_LABEL = 'WR/DB', TW_NAME = 'Two-way (WR/DB)'
// the card's labels: the receiver's nine, then the defense's own (hands reads Hands / Ball Skills: it is both)
export const TW_ATTR = { ...WR_ATTR, hands: { ...WR_ATTR.hands, label: 'Hands / Ball Skills' }, ...Object.fromEntries(TW_DB_ONLY.map(t => [t, { ...DB_ATTR[t], category: 'defense' }])) }
export const TW_DEF_CAT = { id: 'defense', label: 'Defense', types: TW_DB_ONLY }

export const isTwoWay = c => !!c?.twoWay
// his receiver build (the nine WR ratings) and his corner build (the nine DB ratings, four of them read off the WR's)
export const wrBuildOf = b => Object.fromEntries(WR_TYPES.map(t => [t, b?.[t] ?? null]))
export function dbBuildOf(b) {
  const out = {}
  for (const [w, d] of Object.entries(TW_MAP)) out[d] = b?.[w] ? { ...b[w], type: d, ...(d === 'size' ? { subpos: 'cb' } : {}) } : null
  for (const t of TW_DB_ONLY) out[t] = b?.[t] ?? null
  return Object.fromEntries(DB_TYPES.map(t => [t, out[t]]))
}
// the DB build page after the WR one: the four carried ratings already in their slots (the WR chip's man, his DB type)
export const carriedDbBuild = wr => Object.fromEntries(DB_TYPES.map(t => {
  const w = Object.keys(TW_MAP).find(k => TW_MAP[k] === t)
  return [t, w && wr?.[w] ? { ...wr[w], type: t, carried: w, ...(t === 'size' ? { subpos: 'cb' } : {}) } : null]
}))
// the two builds made one card: the WR's nine, then the five DB-only ratings
export const unionBuild = (wr, db) => ({ ...wrBuildOf(wr), ...Object.fromEntries(TW_DB_ONLY.map(t => [t, db?.[t] ?? null])) })

// Snaps. Nobody plays every snap both ways: a two-way starter gets a share of each side, more of both in college
// (Travis Hunter's 2024 at Colorado: about 85% of each side; an NFL team splits him, most of his work on offense).
// A durable body carries more of the load.
// (the pros: a star receiver is the offense's first job. 2026-12-11, a player: "a 99 overall WR/DB in the league but I
// can't get more than 5 targets a game". His share of the offense climbs with his receiver's rating: every snap at 97
// or better, a WR1's 8 to 11 targets; about halfway to every snap at 91. ovr: his receiver's rating; null, as before)
export function twoWayShare(dur = 5, college = false, ovr = null) {
  const d = Math.max(1, Math.min(10, dur ?? 5))
  if (college) return { off: 0.8 + 0.01 * d, def: 0.68 + 0.012 * d }
  const off0 = 0.62 + 0.014 * d, star = ovr == null ? 0 : Math.max(0, Math.min(1, (ovr - 85) / 12))
  return { off: Math.round((off0 + star * (1 - off0)) * 1000) / 1000, def: 0.36 + 0.022 * d }
}
// development points: the same growth a rating as a one-way player's, with the fraction carried to next time
export function scaledPoints(dev, n) {
  const got = n * TW_RATIO + (dev?.carry ?? 0), whole = Math.floor(got + 1e-9)
  return { points: (dev?.points ?? 0) + whole, carry: Math.round((got - whole) * 1000) / 1000 }
}
// a season's defense, summed from the games he played (g.def: lib/career.js twoWaySim)
export const DEF_KEYS = ['tackles', 'ints', 'pbus', 'tfl', 'ff', 'pickSixes', 'tgtA', 'cmpA', 'ydsA', 'tdA']
export function defTotals(games) {
  const t = Object.fromEntries(DEF_KEYS.map(k => [k, 0]))
  for (const g of games ?? []) if (g?.def && !g.sat) for (const k of DEF_KEYS) t[k] += g.def[k] ?? 0
  return t
}
export const defLine = d => (d ? `${d.tackles ?? 0} TKL · ${d.ints ?? 0} INT · ${d.pbus ?? 0} PD` : '')

// College Football (components/cfb): his corner's season, played on College Football's engine as the corner the same
// season at the same school, then cut to his share of the defense's snaps (counts only: the rates stay his)
const RATE = /YP|Pct|Rating|Long|Avg|Rate/
export function scaleTotals(t, u) {
  if (!t) return t
  const out = {}
  for (const [k, v] of Object.entries(t)) out[k] = typeof v === 'number' && /^season/.test(k) && !RATE.test(k) ? Math.round(v * u) : v
  return out
}
export function collegeDefense(r2, ovr = null) {
  const sh = twoWayShare(5, true), t = r2?.cfb?.totals ?? {}
  return { regular: scaleTotals(t.regular ?? r2, sh.def), ccg: scaleTotals(t.throughCCG ?? t.regular ?? r2, sh.def), full: scaleTotals(t.full ?? t.regular ?? r2, sh.def), snaps: sh, ...(ovr != null ? { ovr } : {}), ...(r2?.cfb?.leaders?.boards ? { leaders: defBoards(r2.cfb.leaders.boards, scaleTotals(t.regular ?? r2, sh.def), r2.team?.short ?? '') } : {}) }
}
// the FBS leaders on defense with his line at his share of the snaps (the others' are their full seasons): the picks
// and the passes defended, his place among the top ten (null: outside it)
function defBoards(boards, reg, team) {
  return boards.filter(B => B.key === 'seasonINTs' || B.key === 'seasonPD').map(B => {
    const others = (B.rows ?? []).filter(x => !x.isUser), me = (B.rows ?? []).find(x => x.isUser) ?? { isUser: true, name: '', team }
    // (on the board only when a man listed is behind him: past the last one listed, his place isn't known)
    const mine = reg?.[B.key] ?? 0, at = others.filter(x => x.value > mine).length, on = at < others.length
    const rows = on ? [...others.slice(0, at), { ...me, value: mine }, ...others.slice(at)].slice(0, 10) : others.slice(0, 10)
    return { key: B.key, label: B.label, rows, rank: on ? at + 1 : null, of: B.of }
  })
}
// his corner's season for the receiver's award vote (utils/cfbSimulation.js opts.twoWayDef): through the title game
export const twoWayDefOpt = d => (d?.ccg ? { twoWayDef: { t: d.ccg, ovr: d.ovr ?? null } } : {})
// college upgrade points the same way (1-3 a season: 14/9 of them, rounded)
export const collegePoints = n => Math.round(n * TW_RATIO)
