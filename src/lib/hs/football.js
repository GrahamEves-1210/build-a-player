// HIGH SCHOOL football (owner 12-18): a football Career's junior and senior seasons, the adapter recruit.js and
// components/hs/CareerHighSchool.jsx read (the contract is at the top of lib/hs/recruit.js).
//
// THE ENGINE: College Football's game layer (utils/cfbSimulation.js HS_GAME), on made-up high school teams. A game's
// score comes from two sides' strengths in points (playGame: touchdowns and field goals, overtime, a rout eased off),
// and his line is cut from that score (teamBox: his touchdowns are touchdowns his team scored, his yards a share of
// the team's, the starters sit in a blowout; a defender's plays come out of the offense he faced, defBox). Chosen
// over Career's NFL sims scaled down: those draw his line apart from the score on NFL rates and NFL schedules, and a
// high school night (a 56-14 rout with the starters out at the half, a 300-yard first half) can't be scaled out of an
// NFL Sunday; the college engine's box score is already built from the result, so the score, his line and who won
// always agree.
// HIS EDGE: he plays at his college ratings (the build plus the college gap, the ones START IN COLLEGE uses), his
// teammates and every opponent are high school players (a C+ starter on the college scale, a good program a little
// better), the defenses across from him play a level under that (HS_DROP), and the offense runs through him more
// than a college one would (HS_USE). A 5-star quarterback's night: 250-350 yards and three or four touchdowns.
// THE SEASON: ten regular-season games against his league (lib/hsSchool.js hsLeague), then the state playoffs, four
// rounds at most (a record of 7-3 is in, 6-4 usually, 5-5 now and then), the last the state final at a neutral site.
// Everything is seeded by the career, the school and the year: the same season every time it's played back.
import { seeded } from '../rng'
import { hsLeague } from '../hsSchool'
import { loadCFB } from '../cfbLoad'
import { HS_GAME, cfbSeasonTotals, CFB_GAME_LINE } from '../../utils/cfbSimulation'
import { starsFor, rankFor, barAt, tierOf } from '../../components/cfb/cfbRecruit'
import { collegeGap, spotOf } from '../../components/cfb/cfbShared'
import { collegeOVR } from '../../utils/cfbOvr'
import { calcOVR, calcOVRRB, calcOVRWR, calcOVRTE, calcOVRDL, calcOVRDB, calcOVRLB } from '../../utils/simulation'
import { TYPES } from '../../data/qbs'
import { RB_TYPES } from '../../data/rbs'
import { WR_TYPES } from '../../data/wrs'
import { TE_TYPES } from '../../data/tes'
import { DL_TYPES } from '../../data/dls'
import { DB_TYPES } from '../../data/dbs'
import { LB_TYPES } from '../../data/lbs'
import { TW_TYPES, dbBuildOf } from '../twoWay'

const { playGame, teamBox, defBox, roleOf, defPress, RATES, nfrom, gauss, decorate, lineFor, toBuild, OVR_FN, CFB_TYPES_BY_POS, PTS_PER_Z, lineText } = HS_GAME
const clamp = (a, b, x) => Math.max(a, Math.min(b, x))
const shuffle = (r, arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

// the positions START IN COLLEGE has rosters for (AppCareer COLLEGE_POS), plus the two-way WR/DB (a receiver, c.twoWay)
const POS = {
  qb: { types: TYPES, ovr: b => collegeOVR(calcOVR(b, TYPES)), label: 'QB', side: 'o' },
  rb: { types: RB_TYPES, ovr: b => collegeOVR(calcOVRRB(b, RB_TYPES)), label: 'RB', side: 'o' },
  wr: { types: WR_TYPES, ovr: b => collegeOVR(calcOVRWR(b, WR_TYPES)), label: 'WR', side: 'o' },
  te: { types: TE_TYPES, ovr: b => collegeOVR(calcOVRTE(b, TE_TYPES)), label: 'TE', side: 'o' },
  dl: { types: DL_TYPES, ovr: b => collegeOVR(calcOVRDL(b, DL_TYPES)), label: 'DL', side: 'd' },
  lb: { types: LB_TYPES, ovr: b => collegeOVR(calcOVRLB(b, LB_TYPES)), label: 'LB', side: 'd' },
  db: { types: DB_TYPES, ovr: b => collegeOVR(calcOVRDB(b, DB_TYPES)), label: 'DB', side: 'd' },
}
export const HS_FB_POS = Object.keys(POS)

// his college build: the NFL build up by the college gap on every trait but his frame (CareerCollege collegeBuild)
const typesOf = c => (c.twoWay ? TW_TYPES : POS[c.pos]?.types ?? TYPES)
const cBuildOf = c => Object.fromEntries(typesOf(c).map(t => { const ch = c.build?.[t]; return [t, ch ? { ...ch, val: clamp(0, 11, (ch.val ?? 0) + collegeGap(c.pos, t)) } : ch] }))
const posOf = c => (c.twoWay ? 'wr' : POS[c.pos] ? c.pos : 'qb')
const subOf = c => (c.twoWay ? null : spotOf(c.pos, c.build))
const cOvrOf = c => POS[posOf(c)].ovr(cBuildOf(c))

// ── his recruiting grade before a high school snap: START IN COLLEGE's stars and ranking (cfbRecruit) ──
// (recruiting's own position words: an edge, a tackle (DL), a corner, a safety; a two-way player is an athlete)
function base(c) {
  const ovr = cOvrOf(c), sub = subOf(c)
  const posLabel = c.twoWay ? 'ATH' : c.pos === 'dl' ? (sub === 'dt' ? 'DL' : 'EDGE') : c.pos === 'db' ? (sub === 's' ? 'S' : 'CB') : POS[posOf(c)].label
  return { ovr, stars: starsFor(ovr), rank: rankFor(ovr, posOf(c), c.seed, c.ovr), posLabel }
}

// ── the teams ──
// a school's strength in points over an average team in his classification: offense (so) and defense (sd), + is better
const strength = (key, mean, spread) => { const r = seeded(key); return { so: mean + gauss(r) * spread, sd: mean + gauss(r) * spread } }
// how much he lifts his side of the ball: points per college OVR point past 76 (a 5-star quarterback is two touchdowns a
// game, a back or a pass rusher about one)
const LIFT = { qb: 0.62, rb: 0.36, wr: 0.3, te: 0.22, dl: 0.3, lb: 0.28, db: 0.26 }
function liftOf(c, ovr) {
  const x = Math.max(0, ovr - 76)
  if (c.twoWay) return { o: clamp(0.5, 12, x * LIFT.wr), d: clamp(0.5, 10, x * LIFT.db * 0.8) }
  const k = clamp(0.5, 16, x * LIFT[posOf(c)])
  return POS[posOf(c)].side === 'd' ? { o: 0, d: k } : { o: k, d: 0 }
}
// a high school starter on the college scale: about a C+ (4.4), a strong program's a little better, a weak one's worse
const HS_BASE = 4.4
// the defenses he sees play this far under what his college ratings were set against (points of defense): the better
// he is, the further (a 5-star runs past high school defenders a 3-star only beats)
const HS_DROP = 9
const dropOf = ovr => HS_DROP * clamp(0.35, 1.15, (ovr - 80) / 16)
const hsRates = (pos, pts, sub = null) => {
  const types = CFB_TYPES_BY_POS[pos]
  const a = Object.fromEntries(types.map(t => [t, clamp(1, 9, HS_BASE + (pts / PTS_PER_Z) * 1.3)]))
  return RATES[pos](nfrom(a), OVR_FN[pos](toBuild(a, types), types), sub)
}
function offUnit(pts, me = null) {
  const w = () => ({ who: null, rates: hsRates('wr', pts) })
  const u = { qb: { who: null, rates: hsRates('qb', pts) }, rb: { who: null, rates: hsRates('rb', pts) }, wrs: [w(), w(), w()], te: { who: null, rates: hsRates('te', pts) }, ol: [] }
  if (me) { const m = { who: { key: 'USER', isUser: true }, rates: me.rates }; if (me.pos === 'wr') u.wrs = [m, ...u.wrs.slice(1)]; else u[me.pos] = m }
  return u
}
// the defense a box score hands its plays to: two edges, a tackle, two linebackers, two corners, a safety
const SLOTS = [['dl', 'edge'], ['dl', 'edge'], ['dl', 'dt'], ['lb', 'lb'], ['lb', 'lb'], ['db', 'cb'], ['db', 'cb'], ['db', 's']]
function defUnit(pts, me = null) {
  const list = SLOTS.map(([p, sub]) => ({ who: null, rates: hsRates(p, pts, sub) }))
  const at = me ? Math.max(0, SLOTS.findIndex(([p, s]) => p === me.pos && s === me.sub)) : -1
  if (me) list[at] = { who: { key: 'USER', isUser: true }, rates: me.rates }
  return { list, at }
}

// ── his rates: the college build's, his year's form, and the offense run through him ──
// (form, the college engine's own: most years near his level, a hot one runs further up than a cold one runs down)
// (a high school quarterback, however good, throws to high school receivers: fewer completions, more picks than in college)
const HS_USE = { rb: 1.15, wr: 1.15, te: 1.3 }
const DEF_HS = { sck: 1.6, rtfl: 1.35, tk: 1.25, int: 1.3, pbu: 1.15, qbh: 1.6, ff: 1.5, fr: 1.2 }
const DEF_POS = { dl: {}, lb: { sck: 1.0, int: 0.7, pbu: 1.0, rtfl: 1.2, tk: 1.15 }, db: { pbu: 1.0 } }
function myRates(c, f) {
  const cb = cBuildOf(c), pos = posOf(c), types = POS[pos].types
  const avg = types.reduce((s, t) => s + (cb[t]?.val ?? 5), 0) / types.length
  const attrs = Object.fromEntries(types.map(t => [t, cb[t]?.val ?? avg]))
  const u = { ...RATES[pos](nfrom(attrs), OVR_FN[pos](cb, types), subOf(c)) }
  // (owner 12-19, the stat audit: the best quarterbacks completed 73% with four picks a season; a real 5-star's high
  // school year is about 65-69% and five or six picks, so the top of the accuracy scale comes in a little and every
  // passer throws a few more into a high school secondary's hands)
  if (pos === 'qb') { u.ypa *= 0.9 * f ** 0.55; u.comp -= 0.05 + Math.max(0, u.comp - 0.62) * 0.35; u.intRate = u.intRate * 1.9 + 0.003; u.passShare = clamp(0.2, 0.85, u.passShare + (f - 1) * 0.55); u.ypc *= f ** 0.5 }
  else if (pos === 'rb') { u.share = clamp(0.45, 0.78, u.share * HS_USE.rb * f ** 0.3); u.ypc *= f ** 0.45; u.tdShare = clamp(0.3, 0.95, u.tdShare * f ** 1.6 + 0.08) }
  else if (pos === 'wr' || pos === 'te') { u.share = clamp(0.2, pos === 'te' ? 0.3 : 0.38, u.share * HS_USE[pos] * f ** 0.45); u.ypr *= 1.08 * f ** 0.3; u.tdW *= 1.4 }
  else for (const k of Object.keys(DEF_HS)) u[k] = (u[k] ?? 0) * (DEF_POS[pos][k] ?? DEF_HS[k]) * f
  // (two-way: his corner's rates too, at the snaps a two-way starter plays on defense)
  let d = null
  if (c.twoWay) {
    const db = dbBuildOf(cb), da = Object.fromEntries(DB_TYPES.map(t => [t, db[t]?.val ?? avg]))
    d = { ...RATES.db(nfrom(da), OVR_FN.db(db, DB_TYPES), 'cb') }
    for (const k of Object.keys(DEF_HS)) d[k] = (d[k] ?? 0) * DEF_HS[k] * 0.6 * f
  }
  return { pos, sub: subOf(c), rates: u, def: d }
}

// ── a night's ceiling (owner 12-18: "no 5-star DB is getting 20 picks"): past a knee each number bends toward the most a
// real high school star has put up in a game, never through it. His touchdowns past it were scored by someone else (the
// score stands), his yards past it are the offense's; a pick he loses comes off his passes defended too ──
const soft = (v, knee, top) => (v <= knee ? v : knee + (top - knee) * (1 - Math.exp(-(v - knee) / (top - knee))))
const GAME_TOP = {
  qb: { passYds: [380, 530], tds: [5, 7], rushYds: [140, 250], rushTDs: [3, 4] },
  rb: { rushYds: [240, 380], rushTDs: [4, 6], carries: [30, 40], recYds: [90, 160] },
  wr: { rec: [10, 15], recYds: [190, 300], recTDs: [3, 5] },
  te: { rec: [8, 12], recYds: [140, 230], recTDs: [2, 4] },
  dl: { sck: [2.5, 5], tfl: [3.5, 6], tk: [10, 15] },
  lb: { tk: [15, 24], sck: [1.5, 3.5], tfl: [3, 5] },
  db: { int: [1.5, 3], pd: [3, 6], tk: [10, 15] },
}
const HALVES = new Set(['sck', 'tfl'])
function capGame(pos, line) {
  if (!line) return line
  const T = GAME_TOP[pos] ?? {}, out = { ...line }
  for (const [k, [knee, top]] of Object.entries(T)) {
    if (typeof out[k] !== 'number') continue
    const v = soft(out[k], knee, top)
    out[k] = Math.min(out[k], HALVES.has(k) ? Math.round(v * 2) / 2 : Math.round(v))
  }
  if (out.rec != null && out.targets != null) out.targets = Math.max(out.rec, out.targets)
  if (out.long != null) out.long = Math.min(out.long, Math.max(out.recYds ?? 0, out.rushYds ?? 0))
  if (line.int != null && out.int < line.int) { out.pd = Math.max(out.int, (out.pd ?? 0) - (line.int - out.int)); out.td = Math.min(out.td ?? 0, out.int + (out.fr ?? 0)) }
  if (out.pd != null && T.pd) out.pd = Math.max(out.int ?? 0, out.pd)
  if (out.tfl != null && out.sck != null) out.tfl = Math.max(out.tfl, out.sck)
  if (pos === 'rb' && out.carries) out.ypc = Math.round((out.rushYds / out.carries) * 10) / 10
  return out
}

// ── a season's ceiling, the same way: past a knee his season total bends toward the most a real high school star has
// had in a year, the cut shared over his games by what each one had (a 14-game run to the title can't make a corner a
// 16-interception season) ──
const SEASON_TOP = {
  qb: { passYds: [4300, 5250], tds: [44, 59], rushYds: [1300, 1900], rushTDs: [14, 22] },
  rb: { rushYds: [2250, 3050], rushTDs: [28, 41], carries: [285, 345] },
  wr: { rec: [88, 112], recYds: [1600, 2050], recTDs: [18, 27] },
  te: { rec: [68, 90], recYds: [1150, 1550], recTDs: [14, 21] },
  dl: { sck: [16, 24], tfl: [25, 35], tk: [85, 120] },
  lb: { tk: [140, 188], sck: [7, 12], tfl: [19, 30], int: [4, 7] },
  db: { int: [5.5, 11], pd: [17, 25], tk: [80, 115] },
}
function share(vals, want, half) {
  const tot = vals.reduce((a, b) => a + b, 0), unit = half ? 2 : 1
  if (!(tot > 0)) return vals
  const raw = vals.map(v => (v * want / tot) * unit), out = raw.map(Math.floor)
  let left = Math.round(want * unit) - out.reduce((a, b) => a + b, 0)
  raw.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0 && out[i] < Math.ceil(vals[i] * unit)) { out[i]++; left-- } })
  return out.map(v => v / unit)
}
function capSeason(pos, lines) {
  const T = SEASON_TOP[pos] ?? {}
  let cut = lines.map(l => ({ ...l }))
  for (const [k, [knee, top]] of Object.entries(T)) {
    const vals = cut.map(l => (typeof l?.[k] === 'number' ? Math.max(0, l[k]) : 0))
    const tot = vals.reduce((a, b) => a + b, 0), want = soft(tot, knee, top)
    if (want >= tot - 0.25) continue
    const nv = share(vals, HALVES.has(k) ? Math.round(want * 2) / 2 : Math.round(want), HALVES.has(k))
    cut = cut.map((l, i) => (typeof l?.[k] === 'number' ? { ...l, [k]: Math.min(l[k], nv[i]) } : l))
  }
  // (what goes with what: his passes defended hold his picks, a return score needs a pick or a recovery, a TFL holds a sack)
  return cut.map((l, i) => {
    const o = lines[i], out = { ...l }
    if (o.int != null && out.int < o.int) out.pd = Math.max(out.int, (out.pd ?? 0) - (o.int - out.int))
    if (out.pd != null && out.int != null) out.pd = Math.max(out.int, out.pd)
    if (out.td != null && out.int != null) out.td = Math.min(out.td, out.int + (out.fr ?? 0))
    if (out.tfl != null && out.sck != null) out.tfl = Math.max(out.tfl, out.sck)
    if (out.rec != null && out.targets != null) out.targets = Math.max(out.rec, out.targets)
    if (out.long != null) out.long = Math.min(out.long, Math.max(out.recYds ?? 0, out.rushYds ?? 0))
    if (pos === 'rb' && out.carries) out.ypc = Math.round((out.rushYds / out.carries) * 10) / 10
    return out
  })
}

// a game's production, his position's way (the season's best nights, and the offers that follow them)
const PROD = {
  qb: g => (g.passYds ?? 0) / 25 + (g.tds ?? 0) * 6 + Math.max(0, g.rushYds ?? 0) / 10 + (g.rushTDs ?? 0) * 6 - (g.ints ?? 0) * 4,
  rb: g => ((g.rushYds ?? 0) + (g.recYds ?? 0)) / 10 + ((g.rushTDs ?? 0) + (g.recTDs ?? 0)) * 6,
  wr: g => (g.recYds ?? 0) / 10 + (g.recTDs ?? 0) * 6 + (g.rec ?? 0) * 0.5,
  te: g => (g.recYds ?? 0) / 10 + (g.recTDs ?? 0) * 6 + (g.rec ?? 0) * 0.5,
  dl: g => (g.sck ?? 0) * 4 + (g.tfl ?? 0) * 2 + (g.tk ?? 0) * 0.5 + (g.ff ?? 0) * 3 + (g.td ?? 0) * 6,
  lb: g => (g.tk ?? 0) * 0.8 + (g.tfl ?? 0) * 2 + (g.sck ?? 0) * 4 + (g.int ?? 0) * 5 + (g.ff ?? 0) * 3 + (g.td ?? 0) * 6,
  db: g => (g.int ?? 0) * 6 + (g.pd ?? 0) * 2 + (g.tk ?? 0) * 0.6 + (g.td ?? 0) * 6,
}
// a defender's game in words (the college engine's), a two-way player's corner side short
const defShort = d => [d.int ? `${d.int} INT` : null, d.pd - d.int > 0 ? `${d.pd - d.int} PBU` : null, d.tk ? `${d.tk} tkl` : null].filter(Boolean).join(', ')

export const ROUNDS = ['State First Round', 'State Quarterfinal', 'State Semifinal', 'State Final']
const FINISH = ['Lost in the first round', 'Lost in the state quarterfinal', 'Lost in the state semifinal', 'Lost in the state final']

// ── a season: k 0 his junior year, 1 his senior year ──
function playSeason(c, k) {
  const school = c.hs?.school ?? { name: 'High School', mascot: '' }
  const key = `${c.seed}-hs-fb-${k}-${school.name}`
  const r = seeded(key)
  const league = hsLeague(`${c.seed}-hs`, school, 16)
  const ovr = cOvrOf(c), lift = liftOf(c, ovr)
  // his program: a decent one most years (good players end up at good programs), then him
  const mine0 = strength(`${key}-mine`, 1.5, 4.5)
  const mine = { so: mine0.so + lift.o, sd: mine0.sd + lift.d }
  const z = gauss(seeded(`${key}-form`)), f = clamp(0.86, 1.28, 1 + (z > 0 ? 0.13 : 0.08) * z)
  // (his senior year a step up on his junior one: a year stronger and faster, owner 12-19)
  const me = myRates(c, f * (k ? 1.04 : 1))
  // (a playoff team: a stronger side, drawn on its own)
  const strOf = (s, boost = 0) => strength(`${c.seed}-hs-${boost ? 'po' : 'str'}-${s.name}-${k}`, boost, boost ? 4.5 : 6.2)
  // the schedule: ten of his league's schools, home and away in turn; the playoffs from the rest of the state (a team
  // he played in the fall when the state runs short)
  const all = league.length ? league : [{ name: 'Central', mascot: 'Eagles', logo: 0, colors: ['#333', '#ccc'], abbr: 'C' }]
  const order = shuffle(seeded(`${key}-sched`), all.slice(0, 12))
  const reg = Array.from({ length: 10 }, (_, i) => order[i % order.length])
  const field = [...shuffle(seeded(`${key}-field`), all.filter(s => !reg.includes(s))), ...shuffle(seeded(`${key}-field2`), order)]
  const myUnit = offUnit(mine0.so, POS[me.pos].side === 'o' ? me : null)
  const myD = defUnit(mine0.sd, POS[me.pos].side === 'd' ? { pos: me.pos, sub: me.sub, rates: me.rates } : me.def ? { pos: 'db', sub: 'cb', rates: me.def } : null)
  const roles = myD.list.map((d, i) => roleOf(seeded(`${key}-role-${i}`), d.rates))
  // (his pass rush gets home and his coverage takes the ball away more than the man he replaced would: the offense's box)
  const press = myD.at >= 0 ? defPress({ pos: SLOTS[myD.at][0], rates: myD.list[myD.at].rates }, hsRates(SLOTS[myD.at][0], mine0.sd, SLOTS[myD.at][1])) : null
  const game = (opp, st, n, site, round = null) => {
    const res = playGame(r, mine, st, site)
    const us = res.a.pts, them = res.b.pts
    let stats, def = null
    if (POS[me.pos].side === 'o') {
      const box = teamBox(r, myUnit, { pts: us, oppPts: them, offTD: Math.max(0, res.a.offTD) }, st.sd - dropOf(ovr), null)
      stats = decorate(me.pos, capGame(me.pos, lineFor(me.pos, box, 0)))
    }
    if (myD.at >= 0) {
      const oUnit = offUnit(st.so)
      const ob = teamBox(r, oUnit, { pts: them, oppPts: us, offTD: Math.max(0, res.b.offTD) }, mine.sd, press)
      def = capGame(POS[me.pos].side === 'd' ? me.pos : 'db', defBox(r, myD.list, ob, res.a, res.b, roles)[myD.at])
      if (POS[me.pos].side === 'd') stats = def
    }
    const line = c.twoWay ? [CFB_GAME_LINE.wr(stats), defShort(def)].filter(Boolean).join('; ') : CFB_GAME_LINE[me.pos](stats)
    return { n, opp, home: site === 'a', site: site === 'n' ? 'neutral' : site === 'a' ? 'home' : 'away', us, them, won: us > them, ot: res.ot || 0, round, line, stats: { ...stats, ...(c.twoWay && def ? { def } : {}) }, prod: PROD[me.pos](stats) + (c.twoWay && def ? PROD.db(def) * 0.6 : 0) }
  }
  const games = reg.map((opp, i) => game(opp, strOf(opp), i + 1, i % 2 === 0 ? 'a' : 'b'))
  const w = games.filter(g => g.won).length, l = games.length - w
  // the state playoffs: a 7-3 team is in, 6-4 usually, 5-5 now and then
  const rIn = seeded(`${key}-in`)()
  const inPO = w >= 7 || (w === 6 && rIn < 0.7) || (w === 5 && rIn < 0.3) || (w === 4 && rIn < 0.08)
  let champion = false, out = null
  if (inPO) {
    for (let i = 0; i < ROUNDS.length; i++) {
      const opp = field[i % field.length]
      // (home in the early rounds for a top seed, the final at a neutral site)
      const site = i === 3 ? 'n' : w >= 9 || (w >= 8 && i === 0) ? 'a' : seeded(`${key}-site-${i}`)() < 0.5 ? 'a' : 'b'
      const g = game(opp, strOf(opp, 2.5 + i * 1.4), games.length + 1, site, ROUNDS[i])
      games.push(g)
      if (!g.won) { out = i; break }
      if (i === 3) champion = true
    }
  }
  const finish = champion ? 'State champions' : !inPO ? 'Missed the playoffs' : FINISH[out]
  // (the season's ceilings, then each night's words and weight again from what's left)
  {
    const dPos = POS[me.pos].side === 'd' ? me.pos : 'db'
    const off = POS[me.pos].side === 'o' ? capSeason(me.pos, games.map(g => g.stats)) : null
    const dl = c.twoWay || POS[me.pos].side === 'd' ? capSeason(dPos, games.map(g => (c.twoWay ? g.stats.def : g.stats) ?? {})) : null
    games.forEach((g, i) => {
      const def = dl ? dl[i] : null
      const stats = off ? { ...decorate(me.pos, off[i]), ...(c.twoWay && g.stats.def ? { def } : {}) } : def
      g.stats = stats
      g.line = c.twoWay ? [CFB_GAME_LINE.wr(stats), g.stats.def ? defShort(def) : null].filter(Boolean).join('; ') : CFB_GAME_LINE[me.pos](stats)
      g.prod = PROD[me.pos](stats) + (c.twoWay && g.stats.def ? PROD.db(def) * 0.6 : 0)
    })
  }
  // the season's three best nights (his offers follow them: recruit.js)
  const best = [...games].sort((a, b) => b.prod - a.prod).slice(0, 3).filter(g => g.prod > 0)
  for (const g of best) g.big = true
  const lines = games.map(g => g.stats)
  const t0 = cfbSeasonTotals(me.pos, lines, me.sub)
  const totals = c.twoWay ? { ...t0, def: cfbSeasonTotals('db', lines.map(x => x.def ?? {}), 'cb') } : t0
  const line = c.twoWay ? `${lineText('wr', t0)}; ${totals.def.seasonINTs} INT, ${totals.def.seasonPD} PD` : lineText(me.pos, t0)
  // how his year went against what his stars predict: his form, and how far the team went
  const team = champion ? 0.25 : out === 3 ? 0.15 : out === 2 ? 0.05 : !inPO ? -0.2 : 0
  const perf = clamp(-1, 1, z * 0.55 + team)
  const stars = starsFor(ovr)
  return {
    k, cls: k ? 'SR' : 'JR', games: games.map(({ prod, ...g }) => g), w: games.filter(g => g.won).length, l: games.filter(g => !g.won).length,
    regW: w, regL: l, champion, finish, totals, line, perf, honors: honorsOf(c, k, stars, perf, champion, me.pos),
  }
}
// what the papers and the coaches' associations name him: the best two
function honorsOf(c, k, stars, perf, champion, pos) {
  const s = stars + perf * 1.6 + (champion ? 0.3 : 0)
  const side = POS[pos].side === 'd' ? 'Defensive' : 'Offensive'
  const out = []
  if (s >= 5.9) out.push('State Player of the Year')
  if (k === 1 && s >= 5.2) out.push('All-American')
  if (s >= 3.9) out.push('All-State')
  if (s >= 4.6 && !out.includes('State Player of the Year')) out.push(`District ${side} Player of the Year`)
  if (s >= 2.2 && !out.includes('All-State')) out.push('All-District')
  return out.slice(0, 2)
}

// ── the offers: a batch of new schools for him, his stars' level most of all ──
// (a real list: nearly every offer from his level and the one below, a few from two levels down, a reach or two from
// the level above for anyone but a 5-star). The order is a weighted draw, seeded: the same career gets the same list
function offerPool(data, { c, stars, ovr, seed, skip = [], n = 5 }) {
  if (!data || n <= 0) return []
  const r = seeded(`hs-fb-offers-${seed}`)
  const tierOfConf = Object.fromEntries(data.conferences.map(x => [x.id, x.tier]))
  const W = gap => (gap === 0 ? 1 : gap === 1 ? 0.55 : gap === 2 ? 0.1 : gap === -1 ? 0.12 : 0.03)
  const pos = posOf(c), sub = subOf(c)
  const pool = data.teams.filter(t => !skip.includes(t.short)).map(t => ({ t, tier: tierOf(t, tierOfConf[t.conf]) }))
    .filter(x => stars < 5 || x.tier >= 3).map(x => ({ ...x, key: Math.pow(r(), 1 / W(stars - x.tier)) }))
    .sort((a, b) => b.key - a.key).slice(0, n)
  const o = ovr ?? cOvrOf(c)
  return pool.map(({ t, tier }) => {
    const bar = barAt(data, t.short, pos, sub)
    return { short: t.short, tier, starts: !bar || o > (bar.ovr ?? 0), bar: bar ? { name: bar.name, ovr: bar.ovr, year: bar.year } : null }
  })
}

// ── his season stat sheet (SimKit StatSheet: cols with their values, the big three) ──
const COLS = {
  qb: [['seasonPassYds', 'YDS', 'Passing yards'], ['seasonTDs', 'TD', 'Touchdown passes'], ['seasonCompPct', 'CMP%', null, v => `${v}%`], ['seasonINTs', 'INT'], ['seasonCompletions', 'CMP', 'Completions'], ['seasonAttempts', 'ATT', 'Attempts'], ['seasonRushYds', 'RSH YDS'], ['seasonRushTDs', 'RSH TD']],
  rb: [['seasonRushYds', 'YDS', 'Rushing yards'], ['seasonRushTDs', 'TD', 'Rushing touchdowns'], ['seasonYPC', 'YPC', null, v => v.toFixed(1)], ['seasonCarries', 'CAR'], ['seasonRecs', 'REC'], ['seasonRecYds', 'REC YDS'], ['seasonRecTDs', 'REC TD']],
  wr: [['seasonRecYds', 'YDS', 'Receiving yards'], ['seasonRecTDs', 'TD', 'Touchdown catches'], ['seasonRecs', 'REC'], ['seasonYPR', 'YPR', null, v => v.toFixed(1)], ['seasonTargets', 'TGT'], ['seasonLong', 'LNG']],
  dl: [['seasonSacks', 'SCK'], ['seasonTFL', 'TFL'], ['seasonTackles', 'TKL'], ['seasonQBHits', 'QB HITS'], ['seasonFF', 'FF'], ['seasonFR', 'FR']],
  lb: [['seasonTackles', 'TKL'], ['seasonTFL', 'TFL'], ['seasonSacks', 'SCK'], ['seasonINTs', 'INT'], ['seasonPD', 'PD'], ['seasonFF', 'FF']],
  db: [['seasonINTs', 'INT'], ['seasonPD', 'PD'], ['seasonTackles', 'TKL'], ['seasonTFL', 'TFL'], ['seasonFF', 'FF'], ['seasonDefTDs', 'TD', 'Defensive touchdowns']],
}
COLS.te = COLS.wr
function statCols(c, season) {
  const t = season?.totals ?? {}
  const row = ([key, label, name, fmt]) => ({ key, label, ...(name ? { name } : {}), val: t[key] ?? 0, ...(fmt ? { fmt } : {}) })
  const cols = [{ key: 'gp', label: 'GP', val: t.gp ?? season?.games?.length ?? 0 }, ...COLS[posOf(c)].map(row)]
  if (c.twoWay && t.def) cols.push({ key: 'defINT', label: 'INT', name: 'Interceptions (defense)', val: t.def.seasonINTs ?? 0 }, { key: 'defPD', label: 'PD', val: t.def.seasonPD ?? 0 }, { key: 'defTKL', label: 'TKL', val: t.def.seasonTackles ?? 0 })
  return cols
}
const statTop = c => COLS[posOf(c)].slice(0, 3).map(x => x[0])

// ── his line in one game, for the game sheet (SimKit GameDetail: [value, label] pairs, the NFL season's labels) ──
const opt = (v, label) => (v ? [[v, label]] : [])
const DEF_STATS = d => [[d.tk ?? 0, 'Tkl'], [d.tfl ?? 0, 'TFL'], [d.sck ?? 0, 'Sacks'], [d.int ?? 0, 'INT'], [Math.max(0, (d.pd ?? 0) - (d.int ?? 0)), 'PBU'], ...opt(d.ff, 'FF'), ...opt(d.td, 'TD')]
function gameStats(c, g) {
  const s = g?.stats ?? {}, pos = posOf(c)
  let out
  if (pos === 'qb') out = [[s.comp ?? 0, 'Cmp'], [s.att ?? 0, 'Att'], [s.passYds ?? 0, 'Pass yds'], [s.tds ?? 0, 'TD'], [s.ints ?? 0, 'INT'], [s.rushYds ?? 0, 'Rush yds'], ...opt(s.rushTDs, 'Rush TD')]
  else if (pos === 'rb') out = [[s.carries ?? 0, 'Car'], [s.rushYds ?? 0, 'Yds'], [s.rushTDs ?? 0, 'TD'], [s.recs ?? 0, 'Rec'], [s.recYds ?? 0, 'Rec yds'], ...opt(s.recTDs, 'Rec TD')]
  else if (pos === 'wr' || pos === 'te') out = [[s.rec ?? 0, 'Rec'], [s.targets ?? 0, 'Tgt'], [s.recYds ?? 0, 'Yds'], [s.recTDs ?? 0, 'TD']]
  else out = DEF_STATS(s)
  // (a two-way player's corner side after his catches)
  if (c.twoWay && s.def) out = [...out, [s.def.tk ?? 0, 'Tkl'], [s.def.int ?? 0, 'INT'], [Math.max(0, (s.def.pd ?? 0) - (s.def.int ?? 0)), 'PBU']]
  return out
}

export const hsFootball = { sport: 'nfl', loadColleges: loadCFB, base, playSeason, offerPool, statCols, statTop, gameStats, rounds: ROUNDS, games: 10 }
export default hsFootball
