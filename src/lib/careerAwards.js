// CAREER (football): the season's award races and the vote. MVP, Offensive and Defensive Player of the Year, the way
// the AP votes them, on the same scale Franchise votes them (lib/franchise2/awards.js): every man's season is read as
// a case at his position (lib/teamSeason.js fbCase: 1.0 is an All-Pro year there), and each ballot leans the way the
// voters have always leaned:
//   MVP   a quarterback on a winner nearly every year (since 2000, all but three; a back each of those). A back with
//         2,000 yards has won it about half the times there was one (Simpson, Davis, Peterson; Sanders shared it). A
//         receiver never has, a defender twice in the award's history (Page '71, Taylor '86, 20.5 sacks). Here a
//         historic season (a 2,000-yard back, a receiver past the record, a 20-sack edge) carries the voters' extra
//         notice, and only a season like that gets a non-quarterback near the top.
//   OPOY  backs and receivers most years, a quarterback now and then (usually the MVP: a man who won the MVP isn't on
//         this ballot first), never a lineman. A tight end's year is read on the receivers' scale, and still trails.
//         A receiver with 2,100 yards is past the record by a long way: the voters' notice puts him on top unless
//         somebody else had a season as historic.
//   DPOY  an edge rusher or an interior lineman with the sacks, a linebacker, a defensive back about one year in six.
// The league around him: every team's starters (lib/career.js leagueField), each with a season drawn from how good he
// is and how good his team is (seeded, the same for the whole season); the same men week by week, on their pace.
// The ballot: 50 voters, 10-5-4-3-1 (the AP's since 2022), each with his own read of the cases.
import { seeded } from './rng.js'
import { fbCase } from './teamSeason.js'

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const gauss = r => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) }
const n0 = v => Math.round(v ?? 0).toLocaleString('en-US')
export const RACE_AWARDS = ['MVP', 'OPOY', 'DPOY']
export const RACE_NAME = { MVP: 'MVP', OPOY: 'OFFENSIVE PLAYER OF THE YEAR', DPOY: 'DEFENSIVE PLAYER OF THE YEAR', CPOY: 'COMEBACK PLAYER OF THE YEAR', SMOY: 'SIXTH MAN OF THE YEAR' }
export const RACE_SHORT = { MVP: 'MVP RACE', OPOY: 'OPOY RACE', DPOY: 'DPOY RACE' }
const OFFENSE = new Set(['qb', 'rb', 'wr', 'te']), DEFENSE = new Set(['edge', 'dt', 'lb', 'cb', 's'])
// the single-season records the voters notice (the NFL's, 2026)
export const RACE_RECORDS = { rushYds: 2105, recYds: 1964, sacks: 22.5, passTDs: 55, passYds: 5477, ints: 14 }

// ── A season's line, the way the broadcast reads it ──
export function raceLine(g, t) {
  // (whole numbers: an old era's line is converted from the engine's and comes out fractional, "25.0 TD"; sacks keep their halves below)
  const v = k => (k === 'sck' ? t?.[k] ?? 0 : Math.round(t?.[k] ?? 0))
  switch (g) {
    // (a quarterback's legs on their own: his passing touchdowns, then his rushing, 2026-12-11 "show rushing stats for QBs")
    case 'qb': return `${n0(v('py'))} YDS, ${v('ptd')} TD, ${v('int')} INT${v('ry') >= 100 || v('rtd') ? `, ${n0(v('ry'))} RUSH${v('rtd') ? `, ${v('rtd')} RUSH TD` : ''}` : ''}`
    case 'rb': return `${n0(v('ry'))} RUSH YDS, ${v('rtd') + v('rctd')} TD`
    case 'wr': case 'te': return `${v('rc')} REC, ${n0(v('ryd'))} YDS, ${v('rctd')} TD`
    case 'edge': case 'dt': return `${Math.round(v('sck') * 2) / 2} SACKS, ${v('tfl')} TFL${v('ff') ? `, ${v('ff')} FF` : ''}`
    case 'lb': return `${v('tk')} TKL, ${Math.round(v('sck') * 2) / 2} SACKS${v('dint') ? `, ${v('dint')} INT` : ''}`
    default: return `${v('dint')} INT, ${v('pbu')} PD, ${v('tk')} TKL`
  }
}
// his Career line on the case's keys (lib/career.js seasonStats names)
export function caseKeys(pos, s = {}) {
  const v = k => s[k] ?? 0
  switch (pos) {
    case 'qb': return { py: v('passYds'), ptd: v('tds'), int: v('ints'), ry: v('rushYds'), rtd: v('rushTDs') }
    case 'rb': return { ry: v('rushYds'), ryd: v('recYds'), rtd: v('rushTDs') || Math.max(0, v('tds') - v('recTDs')), rctd: v('recTDs'), rc: v('recs') }
    case 'wr': case 'te': return { rc: v('recs') || v('rec'), ryd: v('recYds'), rctd: v('tds') || v('recTDs') }
    case 'dl': return { sck: v('sacks'), tfl: v('tfl'), ff: v('ff'), qbh: v('qbHits'), tk: v('tackles') }
    case 'lb': return { tk: v('tackles'), sck: v('sacks'), dint: v('ints'), tfl: v('tfl'), pbu: v('pds'), ff: v('ff') }
    case 'db': return { dint: v('ints'), pbu: v('pbus'), tk: v('tackles'), p6: v('pickSixes'), ff: v('ff'), tfl: v('tfl') }
    default: return {}
  }
}
const casePos = g => (g === 'edge' || g === 'dt' ? 'dl' : g === 'cb' || g === 's' ? 'db' : g)
// a season's case: 1.0 an All-Pro year at his spot (a tight end's on the receivers' scale, a step behind)
// (the Career engine's backs against the league's: an All-Pro back's case on the engine's scale, scripts/moments/awards-check.mjs)
const RB_SCALE = 1.4
function caseOf(g, t, wins, ovr = 85) {
  if (g === 'rb') { const c = fbCase({ pos: 'rb' }, t, wins); return c.v / (c.ap * RB_SCALE) + (ovr - 85) * 0.006 }
  if (g === 'te') { const c = fbCase({ pos: 'wr' }, t, wins); return c.v / c.ap + (ovr - 85) * 0.006 - 0.3 }
  const c = fbCase({ pos: casePos(g), sub: g === 'dt' ? 'dt' : undefined }, t, wins)
  return c.v / c.ap + (ovr - 85) * 0.006
}
// the voters' extra notice for a historic season (a record, or a number only a few have reached)
function historic(g, t) {
  const v = k => t?.[k] ?? 0
  if (g === 'rb') { const td = v('rtd') + v('rctd'); return (v('ry') >= 2000 ? 0.32 : v('ry') >= 1850 ? 0.12 : 0) + (v('ry') > RACE_RECORDS.rushYds ? 0.18 : 0) + (td > 28 ? 0.15 : 0) }
  if (g === 'wr' || g === 'te') return (v('ryd') >= 1850 ? 0.18 : 0) + (v('ryd') > RACE_RECORDS.recYds ? 0.27 : 0) + (v('rctd') >= 20 ? 0.12 : 0)
  if (g === 'edge' || g === 'dt' || g === 'lb') return (v('sck') >= 20 ? 0.3 : v('sck') >= 18 ? 0.12 : 0) + (v('sck') > RACE_RECORDS.sacks ? 0.3 : 0)
  if (g === 'cb' || g === 's') return (v('dint') >= 11 ? 0.08 : 0) + (v('dint') > RACE_RECORDS.ints ? 0.3 : 0)
  if (g === 'qb') return (v('ptd') > RACE_RECORDS.passTDs ? 0.2 : 0) + (v('py') > RACE_RECORDS.passYds ? 0.1 : 0)
  return 0
}
// the OPOY voters' eye for a back's touchdowns (2026-12-03, a player: 1,808 yards and 25 touchdowns on a 16-1 team ran
// second to a 1,433-yard receiver). On the OPOY ballot only: the MVP's voters still want a historic year from a back
const opoyNotice = (g, t) => { if (g !== 'rb') return 0; const td = (t?.rtd ?? 0) + (t?.rctd ?? 0); return td >= 25 ? 0.2 : td >= 22 ? 0.06 : 0 }
// (each spot's ratings sit a little differently: a linebacker room grades higher than a secondary)
const CENTER = { qb: 84, rb: 84, wr: 86, te: 85, edge: 86.5, dt: 84.5, lb: 89.5, cb: 84, s: 84.5 }
const MVP_LEAN = { qb: 0.45, rb: 0.26, wr: -0.24, te: -0.5, edge: -0.75, dt: -0.75, lb: -0.85, cb: -0.95, s: -1 }
const OFF_LEAN = { rb: 0.02, wr: 0.08, te: 0, qb: -0.08 }
const DEF_LEAN = { edge: 0.08, dt: 0.08, lb: -0.06, cb: -0.1, s: -0.12 }
export const awardValue = {
  // (a back gets the voters' look only with a historic year: without one he's a step behind the quarterbacks)
  MVP: x => x.c + (x.w - 10) * 0.05 + (x.g === 'rb' && !x.h ? -0.05 : MVP_LEAN[x.g] ?? -1) + x.h * (x.g === 'qb' || x.g === 'rb' ? 1 : 0.7),
  // (the OPOY is the year's numbers: the team's record is the MVP's question, not this one's)
  OPOY: x => (OFFENSE.has(x.g) ? (x.cn ?? x.c) + (OFF_LEAN[x.g] ?? 0) + x.h + opoyNotice(x.g, x.tp ?? x.t) : null),
  DPOY: x => (DEFENSE.has(x.g) ? x.c + (DEF_LEAN[x.g] ?? 0) + x.h * 0.6 : null),
}

// A two-way man (WR/DB) on each ballot (2026-12-03, a player: a 1,500-yard, 10-interception season was 29th in the MVP
// race, read as a receiver alone). The OPOY reads the receiver's year, the DPOY the corner's (his share of the defense's
// snaps: the plays he really made), and the MVP both: the receiver's case and most of the corner's past a part-timer's
// (TW_DEF_FLOOR), the workload no one else in the league carries. 1,500 yards and 10 picks reads like a top
// quarterback's year (an MVP finalist); 900 yards and 3 picks stays well down the board.
export const TW_MVP_DEF = 0.8, TW_DEF_FLOOR = 0.3
function twoWayRow(A, mine, two, dg) {
  if (A === 'DPOY') return { ...mine, g: dg, t: two.t, c: two.c, h: two.h, line: two.line }
  if (A === 'MVP') return { ...mine, c: mine.c + TW_MVP_DEF * Math.max(0, two.c - TW_DEF_FLOOR), h: mine.h + two.h * 0.5, line: `${mine.line}, ${two.t?.dint ?? 0} INT` }
  return mine
}

// ── The league's seasons ──
// field: [{ name, team, g (qb rb wr te edge dt lb cb s), ovr, legs (a quarterback's legs, 0-11), off, def (his team's
// rating, 1-10), str (his team: off + def) }]. Each man's whole season, healthy or not, his team's wins.
export function leagueSeasons(field, seed) {
  const r = seeded(`race-${seed}`)
  const meanStr = field.reduce((s, x) => s + x.str, 0) / Math.max(1, field.length)
  const winsOf = {}
  for (const x of field) if (winsOf[x.team] == null) winsOf[x.team] = clamp(Math.round(8.5 + (x.str - meanStr) * 0.9 + gauss(r) * 2.1), 2, 15)
  return field.map(x => {
    // (a starter's ovr, 70-99: the league's best at a spot are about two steps up. The lines are set so the league's
    // leaders look like the NFL's: about 1,750 receiving yards, 1,650 rushing, 40 touchdown passes, 18 sacks, 8 picks)
    const z = clamp((x.ovr - (CENTER[x.g] ?? 84)) / 7, -2.5, 2.3), n = () => gauss(r), off = 1 + ((x.off ?? 5.5) - 5.5) * 0.04
    // (one season in six he misses a stretch: three to eight games)
    const gp = r() < 0.16 ? 17 - (3 + Math.floor(r() * 6)) : 17, f = gp / 17
    const t = {}
    switch (x.g) {
      case 'qb': {
        const legs = clamp(((x.legs ?? 5) - 5) / 5, 0, 1.2)
        t.py = Math.round(f * off * (3650 + 380 * z + 330 * n() - 450 * legs)); t.ptd = Math.max(4, Math.round(f * off * (23.5 + 4.2 * z + 3.6 * n())))
        t.int = Math.max(2, Math.round(f * (11 - 1.4 * z + 2.6 * n()))); t.ry = Math.max(0, Math.round(f * (120 + 600 * legs + 100 * n()))); t.rtd = Math.max(0, Math.round(f * (1 + 5 * legs + 1.3 * n())))
        break
      }
      // (a back: the Career engine's own backs run bigger than the league's, 1,450 yards and 17 touchdowns at a 91, so the
      // league's backs here are on the engine's scale, and the ballot reads a back's case on that scale: RB_SCALE)
      case 'rb': { const td = Math.max(1, f * off * (13.9 + 3.5 * z + 3 * n())); t.ry = Math.round(f * off * (1155 + 300 * z + 180 * n())); t.ryd = Math.max(60, Math.round(f * (430 + 105 * z + 115 * n()))); t.rtd = Math.round(td * 0.85); t.rctd = Math.round(td * 0.15); t.rc = Math.round(t.ryd / 8.5); break }
      case 'wr': t.rc = Math.max(20, Math.round(f * off * (80 + 9 * z + 9 * n()))); t.ryd = Math.round(f * off * (1050 + 170 * z + 160 * n())); t.rctd = Math.max(1, Math.round(f * off * (7 + 2 * z + 2.3 * n()))); break
      case 'te': t.rc = Math.max(15, Math.round(f * off * (62 + 8 * z + 8 * n()))); t.ryd = Math.round(f * off * (700 + 140 * z + 130 * n())); t.rctd = Math.max(0, Math.round(f * off * (5 + 1.8 * z + 2 * n()))); break
      case 'edge': t.sck = Math.max(1, Math.round(2 * f * (8.7 + 2.5 * z + 2.4 * n())) / 2); t.tfl = Math.max(2, Math.round(f * (11.5 + 2.5 * z + 2.8 * n()))); t.ff = Math.max(0, Math.round(f * (1.8 + 1.1 * n()))); t.qbh = Math.round(f * (18 + 4.5 * z + 4.5 * n())); t.tk = Math.round(f * (45 + 8 * n())); break
      case 'dt': t.sck = Math.max(0, Math.round(2 * f * (5 + 1.8 * z + 2 * n())) / 2); t.tfl = Math.max(1, Math.round(f * (9.5 + 2.2 * z + 2.4 * n()))); t.ff = Math.max(0, Math.round(f * (1.1 + n()))); t.qbh = Math.round(f * (14 + 3.5 * z + 4 * n())); t.tk = Math.round(f * (45 + 8 * n())); break
      case 'lb': t.tk = Math.round(f * (105 + 12 * z + 13 * n())); t.sck = Math.max(0, Math.round(2 * f * (2.5 + 1.2 * z + 1.8 * n())) / 2); t.dint = Math.max(0, Math.round(f * (0.9 + 0.4 * z + 1 * n()))); t.tfl = Math.max(1, Math.round(f * (8 + 1.8 * z + 2.4 * n()))); t.pbu = Math.max(0, Math.round(f * (4.5 + 1.3 * z + 1.8 * n()))); t.ff = Math.max(0, Math.round(f * (1.1 + n()))); break
      default: t.dint = Math.max(0, Math.round(f * (2.9 + 1.05 * z + 1.4 * n()))); t.pbu = Math.max(2, Math.round(f * (11.5 + 2.6 * z + 2.8 * n()))); t.tk = Math.round(f * (62 + 10 * n())); t.p6 = r() < 0.1 + 0.04 * z ? 1 : 0; t.ff = Math.max(0, Math.round(f * (0.8 + 0.8 * n()))); t.tfl = Math.max(0, Math.round(f * (2.5 + 1.2 * n()))); break
    }
    // (his weekly pace: a season isn't a straight line, the leaders trade places)
    const wob = Array.from({ length: 17 }, () => 0.75 + 0.5 * r())
    // (back: he missed most of last season hurt, nine games or more: about one starter in sixteen, the Comeback ballot's men)
    const back = r() < 0.06
    return { ...x, t, gp, w: winsOf[x.team], wob, back }
  })
}
// a man's line through k of 17 games (his own pace, the season's total at the end)
function lineAt(x, k) {
  if (k >= 17) return x.t
  const done = x.wob.slice(0, k).reduce((s, v) => s + v, 0), all = x.wob.reduce((s, v) => s + v, 0)
  const share = done / all, out = {}
  for (const [key, v] of Object.entries(x.t)) out[key] = key === 'sck' ? Math.round(v * share * 2) / 2 : Math.round(v * share)
  return out
}
const proj = (t, k) => { if (k >= 17 || k <= 0) return t; const m = 17 / k, out = {}; for (const [key, v] of Object.entries(t)) out[key] = v * m; return out }
const case17 = (g, t, k, w, ovr) => { const p = proj(t, k); return { c: caseOf(g, p, w, ovr), cn: caseOf(g, p, 9, ovr), h: historic(g, p), tp: p } }

// AN OLD ERA'S VOTERS (lib/era.js eraRealSeasons: x.real, the honors a man really won that season). The voters of the
// day saw things a line can't carry (the team he lifted, the games he decided, a lineman's or a defender's year before
// the league kept the numbers), so the man who really won it has their notice: his case at least REAL_EDGE past the
// best of the men who didn't win it. He is still beaten by a season past his on the numbers, the player's above all;
// nobody is handed an award the voters didn't give, and a today's career has no x.real (nothing here changes for it).
export const REAL_EDGE = 0.07
export const DOCK_DROP = 2
function realEdge(list, A, edge = REAL_EDGE, real = x => x.real?.[A]) {
  const won = list.filter(x => !x.me && real(x))
  if (!won.length) return list
  const best = Math.max(-Infinity, ...list.filter(x => !x.me && !real(x)).map(x => x.v))
  if (!Number.isFinite(best)) return list
  // (two men who shared it really, kept level: a dead heat on the ballot, both winners)
  const bar = Math.max(best + edge, ...(won.length > 1 ? won.map(x => x.v) : []))
  return list.map(x => (!x.me && real(x) ? { ...x, v: won.length > 1 ? bar : Math.max(x.v, bar) } : x))
}
// The races through k games: { MVP: [rows], OPOY, DPOY } each ranked by the pace each man is on, his place in each.
// me: { name, team, g, ovr, t (his line so far, case keys), k (his games so far), w (team wins on pace), share (the
// share of the games he played: the voters want twelve of seventeen), gate / lock ({ MVP, OPOY }: the owner's rules,
// lib/career.js raceMe: false, a season that can't win it; true, one nobody out-votes) }
export function racesAt(seasons, me, k, opts = {}) {
  const total = opts.total ?? 17
  const kk = Math.max(1, Math.min(total, k))
  const rows = seasons.map(x => {
    // (on the pace of his team's games: the ones he missed count against it; at the end, what he put up, and the voters
    // want twelve games of it)
    const t = lineAt(x, kk)
    const { c, cn, h, tp } = case17(x.g, t, kk, x.w, x.ovr), gpf = kk >= total ? Math.min(1, x.gp / 12) : 1
    return { name: x.name, team: x.team, g: x.g, t, c: c * gpf, cn: cn * gpf, h, tp, w: x.w, line: raceLine(x.g, t), ...(x.real ? { real: x.real } : {}) }
  })
  const mine = me ? (() => { const { c, cn, h, tp } = case17(me.g, me.t, Math.max(1, me.k), me.w, me.ovr); return { name: me.name, team: me.team, g: me.g, t: me.t, tp, c: c * (me.share ?? 1), cn: cn * (me.share ?? 1), h, w: me.w, line: raceLine(me.g, me.t), me: true } })() : null
  // (two-way, lib/twoWay.js: his corner's year beside the receiver's. me.two: { g, t, ovr } on the defense's keys)
  const two = mine && me.two ? (() => { const { c, h } = case17(me.two.g, me.two.t, Math.max(1, me.k), me.w, me.two.ovr ?? me.ovr); return { c: c * (me.share ?? 1), h, line: raceLine(me.two.g, me.two.t), t: me.two.t } })() : null
  const out = {}
  for (const A of RACE_AWARDS) {
    const meRow = mine && two ? twoWayRow(A, mine, two, me.two.g) : mine
    // (an old era: his case read lower once he has a shelf of this award, me.dock: lib/career.js eraTire)
    const list = realEdge([...rows, ...(meRow ? [meRow] : [])].map(x => ({ ...x, v: x.me && me?.dock?.[A] && awardValue[A](x) != null ? awardValue[A](x) - me.dock[A] : awardValue[A](x) })).filter(x => x.v != null), A)
    list.sort((a, b) => b.v - a.v)
    // (the voters' fatigue, me.dock, costs him first place, not his standing: a man with a shelf of them and a great year
    // still finishes near the top, never more than DOCK_DROP places below where the year itself puts him. 2026-12-18, a
    // player: 17 sacks, 23 TFL and 8 forced fumbles was 20th in the DPOY race after his earlier wins)
    if (mine && me?.dock?.[A]) {
      const i1 = list.findIndex(x => x.me), raw = awardValue[A](meRow), i0 = list.filter(x => !x.me && x.v > raw).length
      if (i1 > i0 + DOCK_DROP) { const m = list.splice(i1, 1)[0], at = i0 + DOCK_DROP; list.splice(at, 0, { ...m, v: (list[at - 1]?.v ?? m.v) - 0.001 }) }
    }
    // (the owner's rules on top: a season short of the bar can't be first, the best rival's case is ahead of his
    // (gate[A] false: a quarterback's MVP bar, lib/career.js); one that clears a lock can't be out-voted)
    if (mine && me.gate?.[A] === false && list[0]?.me && list.length > 1) { const m = list.shift(); list.splice(1, 0, { ...m, v: list[0].v - 0.001 }) }
    if (mine && me.lock?.[A] && !list[0]?.me) { const i = list.findIndex(x => x.me); if (i > 0) { const m = list.splice(i, 1)[0]; list.unshift({ ...m, v: (list[0]?.v ?? 0) + 0.001 }) } }
    out[A] = list
  }
  // (the OPOY's first: the MVP's winner is on that ballot too, the voters just rarely give a man both)
  return out
}
// AN OLD ERA'S ROOKIE OF THE YEAR (football): the man who really won it that season (x.real.ROY) is on the ballot with
// his real line; the player's rookie year has to read REAL_EDGE past his on the same ballot's scale (the offense's
// OPOY case, the defense's DPOY case). true: the player's year is the better one, or the real winner isn't in the
// field (no line to read); false: the real winner's was.
export function eraRookieBeats(seasons, me) {
  const A = DEFENSE.has(me.g) ? 'DPOY' : 'OPOY'
  const list = racesAt(seasons.map(x => (x.real ? { ...x, real: { ROY: x.real.ROY } } : x)), me, 17)[A] ?? []
  const roy = list.find(x => !x.me && x.real?.ROY), mine = list.find(x => x.me)
  return !roy || !mine || mine.v > roy.v + REAL_EDGE
}
// The vote, at the end of the regular season: 50 ballots, each man's case through each voter's own eyes, 10-5-4-3-1.
// Returns { [award]: { rows: [{ name, team, g, line, pts, first, me, co }] (the top ten), place (his), pts, co } }
// A tie on points is shared, the way the AP's has been (co-MVPs Manning and McNair, 2003; Sanders and Favre shared
// it in 1997): every man level with the top has place 1 and co: true, and each has won it.
export function seasonVote(seasons, me, seed) {
  const R = racesAt(seasons, me, 17)
  const r = seeded(`vote-${seed}`)
  const out = {}
  for (const A of RACE_AWARDS) {
    const rows = tally(R[A], r, A === 'MVP' ? 0.07 : 0.09)
    // (the owner's rules hold on the ballot too: a season short of the bar isn't first, not even level; a locked one
    // is first alone)
    if (me) {
      const i = rows.findIndex(x => x.me)
      if (i >= 0 && me.gate?.[A] === false && rows.length > 1 && rows[i].pts >= rows[i === 0 ? 1 : 0].pts) {
        const m = rows.splice(i, 1)[0], top = rows[0]
        rows[0] = { ...top, pts: Math.max(m.pts, top.pts), first: Math.max(m.first, top.first) }
        rows.splice(1, 0, { ...m, pts: Math.min(m.pts, top.pts) - (m.pts === top.pts ? 1 : 0), first: Math.min(m.first, top.first) })
      }
      const top = rows.find(x => !x.me)
      if (i >= 0 && me.lock?.[A] && top && rows[i].pts <= top.pts) { const m = rows.splice(i, 1)[0]; rows.unshift({ ...m, pts: Math.max(m.pts, top.pts + 3), first: Math.max(m.first, top.first + 1) }) }
    }
    out[A] = finish(rows)
  }
  // (one man, two awards: the MVP winner is rarely the OPOY too. Only a season far past the field's keeps both;
  // an OPOY he shares stays shared)
  const m = out.MVP.rows[0], o = out.OPOY.rows[0]
  // (a back or receiver who wins the MVP has always won the OPOY too: Faulk, Alexander, Tomlinson, Peterson. Only a
  // quarterback's MVP sends the OPOY elsewhere)
  if (m && o && m.g === 'qb' && m.name === o.name && m.team === o.team && out.OPOY.rows[1] && out.OPOY.rows[1].pts < o.pts) {
    const gap = (R.OPOY[0]?.v ?? 0) - (R.OPOY[1]?.v ?? 0)
    // (an old era's MVP who really won both keeps both: Stabler '74, Marino '84, Manning '04, Mahomes '18)
    const both = !!R.OPOY.find(x => !x.me && x.name === o.name && x.team === o.team)?.real?.OPOY
    if (gap < 0.35 && !(o.me && me?.lock?.OPOY) && !both) {
      const [a, b] = out.OPOY.rows
      out.OPOY = finish([{ ...b, pts: a.pts, first: a.first }, { ...a, pts: b.pts, first: b.first }, ...out.OPOY.rows.slice(2)], out.OPOY)
    }
  }
  return out
}
// The ballots: 50 voters, 10-5-4-3-1, each reading every case with his own spread. The totals are what the voters
// give on average (VOTE_SAMPLE ballots, scaled to 50), so the vote finishes in the order the race ends in (racesAt
// at k = 17, the board the season screen shows) and only a dead heat comes out level. (Until 2026-11-30 it was 50 single
// draws: about one race leader in seventy lost the vote, now and then by 100 points or more, on a case 0.01 ahead.)
// Returns the rows by points (ties by case), each with v kept for the rules above.
export const VOTERS = 50, VOTE_SAMPLE = 2000, DEAD_HEAT = 0.001
function tally(list0, r, spread) {
  const list = list0.slice(0, 14), n = list.length, k = VOTERS / VOTE_SAMPLE
  const pts = new Array(n).fill(0), first = new Array(n).fill(0)
  for (let v = 0; v < VOTE_SAMPLE; v++) list.map((x, i) => [i, x.v + spread * gauss(r)]).sort((a, b) => b[1] - a[1]).slice(0, 5).forEach(([i], j) => { pts[i] += [10, 5, 4, 3, 1][j]; if (j === 0) first[i]++ })
  // (two cases the voters can't tell apart, within DEAD_HEAT of each other, get the same votes: a dead heat is a tie)
  for (let i = 0; i < n; i++) {
    const same = list.map((x, j) => j).filter(j => Math.abs(list[j].v - list[i].v) < DEAD_HEAT)
    if (same.length > 1 && same[0] === i) { const p = same.reduce((a, j) => a + pts[j], 0) / same.length, f = same.reduce((a, j) => a + first[j], 0) / same.length; for (const j of same) { pts[j] = p; first[j] = f } }
  }
  // (first-place votes: 50 in all, by largest remainder)
  const raw = first.map(f => f * k), fl = raw.map(Math.floor)
  let left = VOTERS - fl.reduce((a, b) => a + b, 0)
  for (const i of raw.map((x, i) => [i, x - fl[i]]).sort((a, b) => b[1] - a[1]).map(([i]) => i)) { if (left <= 0) break; fl[i]++; left-- }
  return list.map((x, i) => ({ name: x.name, team: x.team, g: x.g, line: x.line, pts: Math.round(pts[i] * k), first: fl[i], me: !!x.me, v: x.v })).sort((a, b) => b.pts - a.pts || b.v - a.v)
}
// the ballot as kept: the top ten, the co-winners marked, his place (level on points, level in place) and points
// (prev: the ballot before a reorder, for his row when he's outside its top ten)
function finish(rows, prev = null, keep = 10) {
  const top = rows[0]?.pts ?? 0, co = rows.filter(x => x.pts === top).length > 1
  const mine = rows.find(x => x.me)
  const place = mine ? 1 + rows.filter(y => y.pts > mine.pts).length : prev?.place ?? null
  return { rows: rows.slice(0, keep).map(({ v, ...x }) => { void v; return co && x.pts === top ? { ...x, co: true } : x }), place, pts: mine ? mine.pts : prev?.pts ?? 0, co: !!(co && mine && mine.pts === top) }
}
// a ballot's winners: one, or the men who shared it
export const voteWinners = v => (v?.rows ?? []).filter((x, i) => i === 0 || (x.co && x.pts === v.rows[0].pts))

// ── Comeback Player of the Year (football) ──
// The owner (2026-11-16): a great year after a year that injuries took most of, never a bad one and never a comeback from
// retirement. On the ballot only a man who missed nine games or more last season through injury (me.back, lib/career.js;
// the league's men: back), with a season at least CPOY_BAR on the case scale (a Pro Bowl year is about 0.76, an All-Pro
// one 1.0). The best case wins it; with nobody there, nobody does, the way some years go. Returns null (nobody on the
// ballot) or { rows (the top five), place, pts }.
export const CPOY_BAR = 0.75
export function comebackVote(seasons, me, seed) {
  const R = racesAt(seasons, me, 17)
  const pool = R.MVP.concat(R.OPOY ?? [], R.DPOY ?? [])
  const seen = new Set(), list = []
  for (const x of pool) { const k = `${x.name}|${x.team}`; if (seen.has(k)) continue; seen.add(k); const back = x.me ? !!me?.back : !!seasons.find(y => y.name === x.name && y.team === x.team)?.back; if (back && x.c >= CPOY_BAR) list.push({ ...x, v: x.c + (x.w - 9) * 0.02 }) }
  if (!list.length) return null
  list.sort((a, b) => b.v - a.v)
  return ballot(list, seed, 0.06, 5)
}
// 50 ballots, 10-5-4-3-1, each voter with his own read of the cases (spread): tally, a tie shared (finish)
function ballot(list0, seed, spread, keep = 10) {
  return finish(tally(list0, seeded(`vote-${seed}`), spread), null, keep)
}

// ── Sixth Man of the Year (basketball) ──
// The best season off the bench: more games coming off it than starting, 65 games at least. Points first, then the rest of
// the line and the team (real winners since 2010: about 17 a game, 13 to 23; a 13-15 scorer on a playoff team takes it in a
// thin year, a 20-a-night bench scorer nearly always). The league's reserves: every team's best man off the bench
// (lib/career.js), each with a season drawn from how good he is, so the player is never handed it.
export const smoyScore = x => x.ppg + 0.3 * x.rpg + 0.45 * x.apg + 0.5 * ((x.spg ?? 0.8) + (x.bpg ?? 0.4)) + (x.w - 41) * 0.05
export function reserveSeasons(field, seed) {
  const r = seeded(`bench-${seed}`)
  const mid = field.reduce((s, x) => s + x.ovr, 0) / Math.max(1, field.length)
  return field.map(x => {
    const n = () => gauss(r), big = x.g === 'big', d = (x.ovr - mid) / 4
    const ppg = Math.max(4, 10.2 + 1.7 * d + 3.2 * n()), rpg = Math.max(1, (big ? 6 : 3.2) + 0.6 * d + 1.2 * n()), apg = Math.max(0.4, (big ? 1.6 : 3) + 0.4 * d + 1 * n())
    const gp = r() < 0.22 ? 82 - (8 + Math.floor(r() * 30)) : 78 + Math.floor(r() * 5)
    const w = Math.max(15, Math.min(66, Math.round(41 + (x.str - 11) * 4.5 + 7 * n())))
    const t = { ppg: Math.round(ppg * 10) / 10, rpg: Math.round(rpg * 10) / 10, apg: Math.round(apg * 10) / 10, spg: Math.round(Math.max(0.2, 0.8 + 0.3 * n()) * 10) / 10, bpg: Math.round(Math.max(0, (big ? 0.8 : 0.3) + 0.3 * n()) * 10) / 10 }
    return { ...x, ...t, gp, w }
  })
}
export const benchLine = x => `${x.ppg} PPG, ${x.rpg} RPG, ${x.apg} APG`
// me: { name, team, g, ppg, rpg, apg, spg, bpg, w, gp, starts } (on the ballot only off the bench, 65 games or more)
export function sixthVote(seasons, me, seed) {
  const ok = x => (x.gp ?? 0) >= 65 && (x.starts ?? 0) * 2 < (x.gp ?? 0)
  const list = [...seasons.filter(ok).map(x => ({ ...x, starts: 0 })), ...(me && ok(me) ? [{ ...me, me: true }] : [])].map(x => ({ ...x, line: benchLine(x), v: smoyScore(x) })).sort((a, b) => b.v - a.v)
  return list.length ? ballot(list, seed, 0.9, 10) : null
}

// ── Basketball: the rest of the league's awards ──
// The league's starters, every team's three best guards and two best bigs (lib/career.js hoopField), each with a season
// drawn from how good he is, his own ratings (a defender's steals and blocks come off his perimeter or interior defense,
// his size and his bounce, the way the season sim reads a build) and his team (seeded, the same all season). Then the
// ballots the NBA really holds, each on the same 50-voter tally as the Sixth Man's (a dead heat is shared):
//   DPOY    the anchor of a good defense: about three winners in four are bigs (Gobert, Jackson Jr., Wembanyama,
//           Mobley), the rest wings and stoppers (Smart, Leonard). 65 games.
//   MIP     the biggest jump from last season (points first, then the rest of the line), never a man who was already
//           All-NBA. 65 games.
//   CLUTCH  Clutch Player of the Year (since 2023: Fox, Curry, Gilgeous-Alexander): a star who closes, on a winner.
//           65 games.
// And the teams, ranked straight off the cases (positionless since 2024, five a team): All-NBA First, Second and Third
// (the All-Star / All-NBA vote's own read, lib/career.js hoopVote: fifteen men), All-Defensive First and Second (ten),
// 65 games for both.
export const HOOP_RACES = ['DPOY', 'MIP', 'CLUTCH']
export const HOOP_NAME = { DPOY: 'DEFENSIVE PLAYER OF THE YEAR', MIP: 'MOST IMPROVED PLAYER', CLUTCH: 'CLUTCH PLAYER OF THE YEAR' }
// the season sim's own reads of a build (utils/bucketSimulation.js): steals and blocks; and the defender he is, on the
// 1-11 scale of his ratings (a big's interior defense and length, a guard's perimeter defense)
const hoopRaw = (big, a) => {
  const v = k => a?.[k] ?? 5
  return {
    stl: big ? v('perimeterDefense') * 0.35 + v('basketballIQ') * 0.35 + v('speed') * 0.3 : v('perimeterDefense') * 0.55 + v('basketballIQ') * 0.35 + v('speed') * 0.1,
    blk: big ? v('size') * 0.55 + v('interiorDefense') * 0.28 + v('bounce') * 0.1 + v('basketballIQ') * 0.07 : v('size') * 0.45 + v('perimeterDefense') * 0.35 + v('bounce') * 0.12 + v('basketballIQ') * 0.08,
    d: big ? v('interiorDefense') * 0.55 + v('size') * 0.25 + v('bounce') * 0.1 + v('basketballIQ') * 0.1 : v('perimeterDefense') * 0.65 + v('basketballIQ') * 0.2 + v('size') * 0.15,
  }
}
export const hoopDefOf = (big, attrs) => hoopRaw(big, attrs).d
// each ballot's case (higher is better)
const GUARD_DEF = 2.1
export const hoopCase = {
  // (a stopper on the perimeter is read on his own scale: his steals and the man he guards, not the blocks a big gets)
  // (and a guard's blocks count for less: a stopper's are help-side extras, the rim is a big's job (2026-12-14: a long
  // guard build's 1.4 a night out-voted every big, up to 14 straight))
  DPOY: x => x.d + 1.15 * (x.spg ?? 0) + (x.g === 'big' ? 1.5 * (x.bpg ?? 0) + 0.08 * (x.rpg ?? 0) : 1.1 * (x.bpg ?? 0) + GUARD_DEF + 0.9 * (x.spg ?? 0)) + ((x.w ?? 41) - 41) * 0.035,
  // (the voters want a jump into a real role: a man now scoring 20 beats one now scoring 10 on the same jump)
  MIP: x => (x.prev ? (x.ppg - x.prev.ppg) + 0.45 * ((x.rpg ?? 0) - (x.prev.rpg ?? 0)) + 0.6 * ((x.apg ?? 0) - (x.prev.apg ?? 0)) + 0.1 * (x.ppg - 15) + ((x.w ?? 41) - 41) * 0.02 : null),
  // (the ball's in a guard's hands at the end: every winner so far has been one)
  CLUTCH: x => 0.42 * (x.ppg ?? 0) + 0.55 * (x.clutch ?? 5) + 0.12 * (x.apg ?? 0) + 0.45 * (x.close ?? 0) + ((x.w ?? 41) - 41) * 0.09 + (x.g === 'guard' ? 1.4 : 0),
}
// the All-NBA case: the All-Star / All-NBA vote's own read (lib/career.js hoopVote: points, assists and boards, the wins)
export const hoopAllNba = x => (x.ppg ?? 0) + (x.g === 'guard' ? (x.apg ?? 0) + 0.7 * (x.rpg ?? 0) : 0.8 * (x.rpg ?? 0) + 0.8 * (x.apg ?? 0)) + 0.15 * ((x.w ?? 41) - 41)
export const hoopLine = x => `${x.ppg} PPG, ${x.rpg} RPG, ${x.apg} APG`
const hoopDefLine = x => `${x.spg} SPG, ${x.bpg} BPG, ${x.rpg} RPG`
const r1 = v => Math.round(v * 10) / 10
// field: [{ name, team, g ('guard' | 'big'), ovr, attrs, lead (his rank on his team: 0 its best man), str (team off + def),
// w (his own team only: its real wins) }]
export function hoopSeasons(field, seed) {
  const r = seeded(`hoops-${seed}`)
  const n = () => gauss(r)
  const winsOf = {}
  for (const x of field) if (winsOf[x.team] == null) winsOf[x.team] = x.w ?? clamp(Math.round(41 + (x.str - 11) * 4.5 + 7 * n()), 15, 67)
  return field.map(x => {
    const big = x.g === 'big', z = (x.ovr - (big ? 82 : 84)) / 4, lead = x.lead === 0 ? 1 : x.lead === 1 ? 0.35 : 0
    const raw = hoopRaw(big, x.attrs)
    const ppg = clamp(13.5 + 3.4 * z + 5.2 * lead + 2.6 * n(), 4, 36), apg = clamp((big ? 2.4 : 4.4) + (big ? 0.6 : 1.3) * z + 1.4 * lead + 1.3 * n(), 0.6, 12)
    const rpg = clamp((big ? 8.6 : 4.4) + (big ? 1.2 : 0.5) * z + 0.8 * lead + 1.3 * n(), 1.5, 15)
    const spg = Math.max(0.3, raw.stl * 0.19 + 0.18 * n()), bpg = Math.max(big ? 0.3 : 0, (big ? 0.2 : 0) + raw.blk * (big ? 0.24 : 0.09) + 0.22 * n())
    const gp = r() < 0.24 ? 82 - (6 + Math.floor(r() * 34)) : 76 + Math.floor(r() * 7)
    // last season: most men about where they are now, give or take; one in eight a step behind (a breakout year now)
    const jump = r() < 0.12 ? 3.5 + 5 * r() : 1.6 * n()
    const w = winsOf[x.team]
    const prev = { ppg: r1(Math.max(2, ppg - jump)), rpg: r1(Math.max(1, rpg - jump * 0.15 + 0.6 * n())), apg: r1(Math.max(0.3, apg - jump * 0.15 + 0.5 * n())) }
    // close games: his team's record in the ones decided late (wins less losses)
    const close = r1((w - 41) * 0.12 + 2 * n())
    return { name: x.name, team: x.team, g: x.g, ovr: x.ovr, ppg: r1(ppg), rpg: r1(rpg), apg: r1(apg), spg: r1(spg), bpg: r1(bpg), gp, w, d: raw.d, clutch: x.attrs?.clutch ?? 5, close, prev: { ...prev, allNba: hoopAllNba({ ...prev, g: x.g, w }) >= 37 } }
  })
}
// The season's basketball awards. me: { name, team, g, ppg, rpg, apg, spg, bpg, w, gp, d, clutch, close, prev (his last
// season: ppg, rpg, apg, allNba; or null), ok (the voters' 65 games) }. Returns { DPOY, MIP, CLUTCH: ballots as the Sixth
// Man's (null: nobody on it), allNba: { tier (1-3, 0 not on it), rows (the fifteen) }, allDef: { tier (1-2 or 0), rows } }
export function hoopVotes(seasons, me, seed) {
  const pool = [...seasons.filter(x => (x.gp ?? 0) >= 65), ...(me && me.ok ? [{ ...me, me: true }] : [])]
  const out = {}
  for (const A of HOOP_RACES) {
    // (most improved: a real jump, three points a night or more, and never a man who was already a star (All-NBA, or 23 a night, the year before))
    const list = realEdge(pool.filter(x => A !== 'MIP' || (x.prev && !x.prev.allNba && x.prev.ppg < 23 && x.ppg - x.prev.ppg >= 3))
      .map(x => ({ ...x, line: A === 'DPOY' ? hoopDefLine(x) : A === 'MIP' ? `+${r1(x.ppg - x.prev.ppg)} PPG, ${hoopLine(x)}` : hoopLine(x), v: x.me && x.dock?.[A] && hoopCase[A](x) != null ? hoopCase[A](x) - x.dock[A] : hoopCase[A](x) }))
      .filter(x => x.v != null), A, A === 'DPOY' ? 0.9 : 1.5).sort((a, b) => b.v - a.v)
    out[A] = list.length ? ballot(list, `${seed}-${A}`, A === 'DPOY' ? 0.45 : A === 'MIP' ? 0.9 : 0.7, 10) : null
  }
  // the teams: each man's case through the voters' eyes (one seeded read a man), five to a team
  const r = seeded(`hoop-teams-${seed}`)
  // (an old era: the men really named to a team are ranked by their real tier ahead of the men who weren't, each tier
  // realEdge past the next; the player still goes where his own case puts him)
  // The player is placed by his own case against each man's own (a real member's with a little of the voters' notice,
  // edge / 2): a season past a real Third-Teamer's is on the team, the real men in their real order around him.
  const team = (val, spread, size, key, edge) => {
    const rows = pool.map(x => ({ ...x, v: val(x) + spread * gauss(r) - (x.me ? x.dock?.[key] ?? 0 : 0) }))
    if (rows.some(x => !x.me && x.real?.[key])) {
      const mine = rows.find(x => x.me), others = rows.filter(x => !x.me)
      const tiers = [...new Set(others.filter(x => x.real?.[key]).map(x => x.real[key]))].sort((a, b) => b - a)
      let lifted = others
      for (const t of tiers) lifted = realEdge(lifted, key, edge, x => (x.real?.[key] ?? 0) === t || ((x.real?.[key] ?? 0) > 0 && x.real[key] < t))
      lifted.sort((a, b) => b.v - a.v)
      if (mine) {
        const nat = new Map(others.map(x => [x, x.v])), ahead = lifted.filter(x => (nat.get(others.find(o => o.name === x.name && o.team === x.team)) ?? x.v) + (x.real?.[key] ? edge / 2 : 0) > mine.v).length
        lifted.splice(ahead, 0, mine)
      }
      return lifted.slice(0, size)
    }
    return rows.sort((a, b) => b.v - a.v).slice(0, size)
  }
  const nba = team(hoopAllNba, 1.2, 15, 'allNba', 2.5), def = team(hoopCase.DPOY, 0.35, 10, 'allDef', 0.8)
  const tierOf = rows => { const i = rows.findIndex(x => x.me); return i < 0 ? 0 : 1 + Math.floor(i / 5) }
  const keep = (rows, line) => rows.map(x => ({ name: x.name, team: x.team, g: x.g, line: line(x), ...(x.me ? { me: true } : {}) }))
  out.allNba = { tier: tierOf(nba), rows: keep(nba, hoopLine) }
  out.allDef = { tier: tierOf(def), rows: keep(def, hoopDefLine) }
  return out
}
