// CAREER: one player, a whole career. Build → the draft → seasons played game
// by game (the season director runs each one, so the moments and decisions of
// a normal season are all here) → the offseason (growth, a development point,
// contracts, free agency, surprises) → legacy. Plain data, saved on every
// change (localStorage, per account), so a career can be left and picked up
// mid-season. Football and basketball run on the same engine: everything that
// differs lives in SPORT below. Screens: components/app/AppCareer.jsx.

import { gameLog } from './careerGrade.js'
import { dashTarget, dashTypical, benchTypical, coneShift } from './mg/combineNorms.js'
import { seeded } from './rng'
import { nameFor } from './franchise2/names'
import { traitValue, pickMomentGame, pickPlayoffGame, GAMES, momentsOf, simRate } from './minigames'
import { momentSituation, finalScore, momentFacts } from './situations'
import { planMoment, playMoment } from './inGame.js'
import { SIMPLE_GAMES } from './minigamesSimple'
import { queueCloudSave, fetchCloudCareer, fetchCloudCareers, deleteCloudCareer, fetchCloudHistory, pushCloudHistory } from './careerCloud'
import { createDirector } from './seasonDirector'
import { nflSchedule, nbaSchedule } from './leagueSchedule'
import { leagueSeasons, racesAt, seasonVote, comebackVote, reserveSeasons, sixthVote, caseKeys, RACE_AWARDS, hoopSeasons, hoopVotes, hoopDefOf, hoopAllNba, raceLine, eraRookieBeats } from './careerAwards'
import {
  runSimulation, runRBSimulation, runWRSimulation, runTESimulation, runDBSimulation, runDLSimulation, runLBSimulation, runOLSimulation, runKSimulation,
  calcOVR, calcOVRRB, calcOVRWR, calcOVRTE, calcOVRDB, calcOVRDL, calcOVRLB, calcOVROL, calcOVRK, dlBuildSpot, olBuildSpot, olGradeOf, olProtectorCase, lbStyle,
  calcMVPResult, calcOPOYResult, calcWROPOYResult, calcTEOPOYResult, calcDBDpoyResult, calcDLDpoyResult, calcLBDpoyResult, valToGrade, nflHeadshot, HEADSHOT_BASE, snapNFL,
} from '../utils/simulation'
import { runBucketSimulation, calcBucketOVR, TEAM_RATINGS as NBA_RATINGS } from '../utils/bucketSimulation'
import { fitShare } from './scoreShare'
import { TYPES, ATTR, QBS, QB_PHYSICALS } from '../data/qbs'
import { RB_TYPES, RB_ATTR, RBS } from '../data/rbs'
import { WR_TYPES, WR_ATTR, WRS } from '../data/wrs'
import { TE_TYPES, TE_ATTR, TES } from '../data/tes'
import { DB_TYPES, DB_ATTR, DBS } from '../data/dbs'
import { DL_TYPES, DL_ATTR, DLS, dlSizeGrade } from '../data/dls'
import { OLS, OL_ATTR_WEIGHT, olOVR, OL_TYPES, OL_ATTR, OL_POS_BY_NAME } from '../data/ols'
import { OL_LEGENDS } from '../data/ol-legends'
import { OL_LIVE } from './olLive'
import { KS, K_TYPES, K_ATTR } from '../data/ks'
import { K_LEGENDS } from '../data/k-legends'
import { K_LIVE } from './kLive'
import { onsideP, afterOnsideP } from './kicks'
import { kValsOf, kSeasonStats, kSeasonScore, K_BARS, K_LEGACY, kHome, kFitNote, kAfterSeason, kMarket, kSigned, kPlayoffGame, kPlayoffLine, K_INTERVIEWS, K_EVENTS, K_DRILLS } from './careerKicker'
import { ladderWindow, closedLine, lateLine, mindTraits, lowLabel, andList, LADDER } from './ageLadder'
import { FADE, hasFade, fadeOf, fadeYear, keepCap, gradeUp } from './careerAging'
import { specialtyFor, specialtyOf, specTraits, isSpec, SPEC_TRAIN } from './careerSpecialty'
export { SPECIALTY, SPEC_TRAIN, SPEC_FADE, specialtyOf } from './careerSpecialty'
import HEADSHOTS from '../data/headshots.json'
import NBA_HEADSHOTS from '../data/nba-headshots.json'
import { NFL_TEAMS } from '../data/nfl-teams'
import { NBA_TEAMS } from '../data/nba-teams'
import { migrateSoccerKeys, hasOldSoccerKeys } from '../data/soccer-attrs'
import { migrateBaseballKeys, hasOldBaseballKeys } from '../data/mlb-attrs'
import { NBA_GUARD_PLAYERS, GUARD_TYPES } from '../data/nba-guards'
import { NBA_BIG_PLAYERS, BIG_TYPES } from '../data/nba-bigs'
import { BUCKET_ATTR } from '../data/nba-attrs'
import { BIRTH } from '../data/player-ages'
import { allStarBeat, allStarSkip, allStarSeason, allStarGame, ASW_LEGACY } from './allStarBreak.js'
import { asgBeat } from './allStarGame.js'   // (basketball's All-Star teams, named at the break, and the game that Sunday)   // (basketball's All-Star Saturday: the 3-Point and Slam Dunk Contests)
import { roomQuestion, pressQuestion, PRESS_TONES, lifeLore, recordChase, recordStat, registerLore, hasLore } from './careerPress.js'   // (the team's own questions: his position's greats, its titles, its rivals)
import { LEGENDS, QB_LEGEND_PHYSICALS } from '../data/qb-legends'
import { RB_LEGENDS, RB_LEGEND_PHYSICALS } from '../data/rb-legends'
import { WR_LEGENDS, WR_LEGEND_PHYSICALS } from '../data/wr-legends'
import { TE_LEGENDS } from '../data/te-legends'
import { DB_LEGENDS } from '../data/db-legends'
import { DL_LEGENDS } from '../data/dl-legends'
import { LB_TYPES, LB_ATTR, LBS, lbSizeGrade, LB_LIVE } from '../data/lbs'
import { LB_LEGENDS } from '../data/lb-legends'
import { NBA_ALLTIME_GUARD_PLAYERS } from '../data/nba-guard-legends'
import { NBA_ALLTIME_BIG_PLAYERS } from '../data/nba-big-legends'
import { RESUMES } from '../data/legacy-resumes'
import { RECORDS, recordsFor, recSpot } from './seasonFacts'
import { seasonRaw, seasonAnalytics, careerBests } from './careerStats'
import { HOOP_SPOTS, hoopSpotsOf, leanSpot } from './hoopSpot'
import { isTwoWay, TW_TYPES, TW_ATTR, TW_LABEL, dbBuildOf, wrBuildOf, twoWayShare, scaledPoints, defTotals, DEF_KEYS } from './twoWay'
// (a career in another time, or on an imported roster: lib/era.js lays that league over the tables below)
import { eraSetup, eraTableOf, eraTableFor, eraRosterKey, eraRoster, careerEraReady, ensureCareerEra, eraReady, ensureEra, eraMissing, eraNextClub, eraMoveLine, eraMoves, eraFirstSeason, eraSchedule, eraSimLay, eraGames, leagueOf, eraMade, eraPlayoffPlan, eraStandings, shownVote, eraHas, eraSkipped, eraMoney, toModern, eraRecords, eraTeamRecords, eraDollars, dollarText, eraPending, isEraClub, eraDealPool, sameLeague, eraSayAll, eraSay, eraCode, eraClubName, eraLens, eraAward, NOW, eraShape, SCORE_GAP, eraRealSeasons, eraRealLine, customHoopEnv, customHoopBars } from './era.js'
import { ERA_META } from './eraMeta.js'
export { eraReady, ensureEra, eraMissing, careerEraReady, ensureCareerEra }

export const CAREER_V = 1
const FIRST_SEASON = 2026
export const MAX_SEASONS = 20
// (a kicker's career runs longer than anyone's: Andersen kicked 25 seasons, Vinatieri 24. A kicker who came in by
// 1979: Groza's 21 and Stenerud's 19 the longest of the specialists, 20)
const kFrom = c => (c?.era && oldEra(c) ? c.seasons?.[0]?.season ?? oldEra(c).season : null)
export const maxSeasons = c => (c?.pos === 'k' ? (kFrom(c) != null && kFrom(c) <= 1979 ? 20 : 24) : MAX_SEASONS)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const r10 = v => Math.round(v * 10) / 10
const avgAttr = p => { const v = Object.values(p.attrs || {}); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
const buildOf = (types, p) => Object.fromEntries(types.map(t => [t, { val: p.attrs?.[t] ?? 5 }]))
const nick = name => (globalThis.__appSafe && isEraClub(name) ? name : (name || '').split(' ').slice(-1)[0])

// ── The sports ────────────────────────────────────────────────────────────────
const NBA_EAST = new Set(['ATL', 'BOS', 'BKN', 'CHA', 'CHI', 'CLE', 'DET', 'IND', 'MIA', 'MIL', 'NYK', 'ORL', 'PHI', 'TOR', 'WAS'])
// the NBA's six divisions (2024-25): only a label, the schedule doesn't use them
const NBA_DIV = Object.fromEntries(Object.entries({
  Atlantic: ['BOS', 'BKN', 'NYK', 'PHI', 'TOR'], Central: ['CHI', 'CLE', 'DET', 'IND', 'MIL'], Southeast: ['ATL', 'CHA', 'MIA', 'ORL', 'WAS'],
  Northwest: ['DEN', 'MIN', 'OKC', 'POR', 'UTA'], Pacific: ['GSW', 'LAC', 'LAL', 'PHX', 'SAC'], Southwest: ['DAL', 'HOU', 'MEM', 'NOP', 'SAS'],
}).flatMap(([d, list]) => list.map(t => [t, d])))
const NFL_POS_TYPES = { qb: TYPES, rb: RB_TYPES, wr: WR_TYPES, te: TE_TYPES, db: DB_TYPES, dl: DL_TYPES, lb: LB_TYPES, ol: OL_TYPES, k: K_TYPES }
const NFL_OVR = { qb: b => calcOVR(b, TYPES), rb: b => calcOVRRB(b, RB_TYPES), wr: b => calcOVRWR(b, WR_TYPES), te: b => calcOVRTE(b, TE_TYPES), db: b => calcOVRDB(b, DB_TYPES), dl: b => calcOVRDL(b, DL_TYPES), lb: b => calcOVRLB(b, LB_TYPES), ol: b => calcOVROL(b, OL_TYPES), k: b => calcOVRK(b, K_TYPES) }
const NFL_AWARD = { qb: calcMVPResult, rb: calcOPOYResult, wr: calcWROPOYResult, te: calcTEOPOYResult, db: calcDBDpoyResult, dl: calcDLDpoyResult, lb: calcLBDpoyResult }
// A career DB keeps DB_PICK_KEEP of the sim's interceptions (the rest are broken up: a pass
// defensed). Fifteen years at the sim's rate ran an elite DB to 90-119 picks, past the real
// record (81); now about 70-85. Career only: the other modes keep the sim as it is.
// Coverage: each game also gets the throws at him (tgtA), completions (cmpA), yards (ydsA)
// and touchdowns (tdA) allowed, from his coverage grades and that game's own PBUs and picks.
// No dice: every number here comes from a hash of the game and the build (`unit`), so the
// sim's own draws, and every seeded run, are exactly what they were.
export const DB_PICK_KEEP = 0.8
// A career quarterback's floor (player report 12-18: "I randomly just start throwing for only 100 yards"). The sim
// draws a game's passing yards on their own, apart from his touchdowns and the score, on a wide spread: about one
// starter's full game in 40 went under 130 (90-110 in a win with a touchdown pass), and about one in ten inside a
// COLD STRETCH, where the director keeps the worse of its draws. A starter who plays the whole game rarely finishes
// under 130: the yards under a floor count at QB_FLOOR_KEEP, and the floor rises with his touchdown passes (a two-TD
// day isn't 110 yards). A bad day still reads bad (110-140, a rare one under 100); a season's yards move by a few.
// Career only, no dice: every other number in the run is what the sim drew (scripts/moments/qb-line-check.mjs).
const QB_FLOOR = 145, QB_FLOOR_TD = 10, QB_FLOOR_KEEP = 0.55
const qbFloorYds = (yds, tds = 0) => { const f = QB_FLOOR + QB_FLOOR_TD * clamp(tds ?? 0, 0, 3); return yds >= f ? yds : Math.round(f - (f - yds) * QB_FLOOR_KEEP) }
function careerQB(r) {
  let more = 0
  const games = (r.games ?? []).map(g => {
    if (typeof g.passYds !== 'number') return g
    const y = qbFloorYds(g.passYds, g.tds), d = y - g.passYds
    if (!d) return g
    more += d
    // (the passer rating's yards term, at a starter's 32 throws)
    return { ...g, passYds: y, ...(typeof g.rating === 'number' ? { rating: Math.round(clamp(g.rating + d * 0.13, 0, 158.3)) } : {}) }
  })
  return { ...r, games, ...(typeof r.seasonPassYds === 'number' ? { seasonPassYds: r.seasonPassYds + more } : {}) }
}
const covGrade = b => { const v = t => b?.[t]?.val ?? 5; return clamp((v('manCoverage') * 0.3 + v('zoneIQ') * 0.2 + v('fluidity') * 0.2 + v('speed') * 0.15 + v('press') * 0.15 - 4) / 7, 0, 1) }
function careerPicks(r, b) {
  const q = covGrade(b), safety = b?.size?.subpos === 's'
  const bk = DB_TYPES.map(t => b?.[t]?.val ?? 0).join('')
  const games = r.games.map(g => {
    const key = `${bk}|${g.wk}|${g.opponent}|${g.mySc}|${g.oppSc}|${g.ints ?? 0}|${g.pbus ?? 0}|${g.tackles ?? 0}`
    let ints = 0
    for (let i = 0; i < (g.ints ?? 0); i++) if (unit(`${key}-pk${i}`) < DB_PICK_KEEP) ints++
    const pbus = (g.pbus ?? 0) + (g.ints ?? 0) - ints
    // the throws his way: fewer at a lockdown corner (a safety sees fewer still), more on a busy day
    const tgtA = Math.max(pbus + ints + 1, Math.round(((5.2 - 1.6 * q) * (safety ? 0.72 : 1)) + 0.35 * (pbus + ints) + (unit(`${key}-t`) - 0.5) * 2.4))
    const open = tgtA - pbus - ints
    const cmpA = clamp(Math.round(open * (0.8 - 0.04 * q + (unit(`${key}-c`) - 0.5) * 0.16)), 0, open)
    const ydsA = Math.round(cmpA * Math.max(5, 15.5 - 2.5 * q + (unit(`${key}-y`) - 0.5) * 4))
    const tdA = Math.floor(cmpA * (0.075 - 0.035 * q) + unit(`${key}-d`))
    return { ...g, ints, pickSixes: Math.min(g.pickSixes ?? 0, ints), pbus, tgtA, cmpA, ydsA, tdA }
  })
  const sum = k => games.reduce((t, g) => t + (g[k] ?? 0), 0)
  return { ...r, games, seasonINTs: sum('ints'), seasonPickSixes: sum('pickSixes'), seasonPBUs: sum('pbus'), seasonTgtA: sum('tgtA'), seasonCmpA: sum('cmpA'), seasonYdsA: sum('ydsA'), seasonTdA: sum('tdA') }
}
// A DB's season, judged on coverage: passes defended (PBUs + picks), the picks, the passer
// rating thrown at him and some tackling. A lockdown corner's year (2-3 picks, ~20 PD,
// a rating in the 50s) sits right at the All-Pro bar; a ball hawk's 8-pick year about the same. Picks still count, they
// just aren't the whole case. (No rating on record, from a season begun before these: neutral.)
export function dbCoverage(s, c = null) {
  const pd = (s.pbus ?? 0) + (s.ints ?? 0), safety = !!c && dbSpot(c) === 's'
  return 0.5 * Math.min(1.25, pd / 22) + 0.08 * Math.min(1.25, (s.ints ?? 0) / 7) + 0.42 * (s.rtgA == null ? 0.5 : clamp((105 - s.rtgA) / 50, 0, 1.2)) + 0.05 * Math.min(1, (s.tackles ?? 0) / (safety ? 110 : 85))
}
// the DPOY case: the coverage, plus a shutdown premium for a low rating and few yards (a
// Surtain year can win it on that)
export const dbDpoyCase = (s, c = null) => dbCoverage(s, c) + (s.rtgA == null ? 0 : 0.4 * clamp((60 - s.rtgA) / 20, 0, 1) + 0.15 * clamp((450 - (s.ydsA ?? 450)) / 100, 0, 1))
// a season past a real record (passes defended or picks) is an All-Pro, whatever else it did
const dbRecord = s => (s.pbus ?? 0) > 31 || (s.ints ?? 0) > 14
// A linebacker's season, judged on everything he does, not tackles alone: the tackles, the plays behind the line,
// the sacks, the coverage (picks and passes defended) and the ball he takes away. One number, about a tackle a
// point: a 150-tackle year in the middle is ~235, and so is a 105-tackle, 12-sack, 15-TFL year off the edge.
// His style tilts it (simulation.js lbStyle, from his build): a blitzer's sacks and TFL count a little more, a
// cover man's picks and PDs, a thumper's run stops; the way a safety's tackles count more than a corner's.
const LB_W = { sack: 6.5, tfl: 2.5, int: 9, pd: 2.5, ff: 5, fr: 3, p6: 6 }
const LB_TILT = 1.15
export function lbImpact(s, c = null) {
  const style = c?.build ? lbStyle(c.build) : 'complete'
  const sacks = s.sacks ?? 0, ints = s.ints ?? 0
  const run = (s.tackles ?? 0) + LB_W.tfl * Math.max(0, (s.tfl ?? 0) - sacks * 0.85)   // (a sack is a TFL too: counted once)
  const rush = LB_W.sack * sacks
  const cover = LB_W.int * ints + LB_W.pd * Math.max(0, (s.pds ?? 0) - ints) + LB_W.p6 * (s.pickSixes ?? 0)
  const ball = LB_W.ff * (s.ff ?? 0) + LB_W.fr * (s.fr ?? 0)
  // (a blitzer's work behind the line is his TFL as well as his sacks)
  const tfl = LB_W.tfl * Math.max(0, (s.tfl ?? 0) - sacks * 0.85)
  return run + rush + cover + ball + (LB_TILT - 1) * (style === 'blitz' ? rush + tfl : style === 'cover' ? cover : style === 'thumper' ? tfl + (s.tackles ?? 0) * 0.25 : 0)
}
// (set so the tacklers win about what they did on tackles alone: a 186 is a Pro Bowl year, 236 an All-Pro one,
// measured over 400 seasons a build, 2026-11-10; a pass-rushing backer's 98 tackles, 10 sacks and 12 TFL is now a Pro Bowl)
export const LB_BARS = { proBowl: 186, allPro: 236, near: 214, dpoy: 280 }
// (set so DBs win about as many honors as they did on picks alone)
export const DB_BARS = { proBowl: 0.8, allPro: 1.06, near: 0.98, dpoy: 1.76, spread: 0.1 }
// passer rating allowed, the NFL formula on the throws at him (null: no throws on record)
export const ratingAllowed = st => {
  const att = st.tgtA ?? 0
  if (!att) return null
  const k = x => clamp(x, 0, 2.375)
  const sum = k(((st.cmpA ?? 0) / att - 0.3) * 5) + k(((st.ydsA ?? 0) / att - 3) * 0.25) + k(((st.tdA ?? 0) / att) * 20) + k(2.375 - ((st.ints ?? 0) / att) * 25)
  return Math.round((sum / 6) * 1000) / 10
}
const olScore = p => Object.entries(OL_ATTR_WEIGHT).reduce((s, [k, w]) => s + (p.attrs?.[k] ?? 5) * w, 0) / Object.values(OL_ATTR_WEIGHT).reduce((a, b) => a + b, 0)

// ── An offensive lineman's career ────────────────────────────────────────────
// His spot (LT, LG, C, RG, RT) is his build's Size chip, like a DL's edge or tackle.
export const OL_SPOTS = ['LT', 'LG', 'C', 'RG', 'RT']
export const olSpot = c => { const s = olBuildSpot(c?.build); return OL_SPOTS.includes(s) ? s : 'LT' }
export const OL_SPOT_NAME = { LT: 'LEFT TACKLE', LG: 'LEFT GUARD', C: 'CENTER', RG: 'RIGHT GUARD', RT: 'RIGHT TACKLE' }
const olGroup = sp => (sp === 'C' ? 'center' : sp === 'LG' || sp === 'RG' ? 'guard' : 'tackle')
// (on the player, else from the OL data by name)
const olSlotOf = p => (OL_SPOTS.includes(p?.slot) ? p.slot : OL_POS_BY_NAME[p?.name] ?? null)
// The men around him move his line, with no dice (a hash of the game and the build, like a DB's
// coverage): sacks are partly the quarterback's (one who gets rid of it fast turns fewer pressures
// into sacks, one who holds it more), and a weak line beside him draws the stunts and games his way.
// t.olQB / t.olLine: the fit's grades (0-11), carried on the team the sim plays (simTeam).
const OL_SACK_QB = q => clamp(1 + (6 - q) * 0.07, 0.65, 1.45)
const OL_PRS_LINE = l => clamp(1 + (6 - l) * 0.03, 0.85, 1.18)
function careerLine(r, b, t) {
  if (t?.olQB == null) return r
  const qM = OL_SACK_QB(t.olQB), lM = OL_PRS_LINE(t.olLine ?? 6)
  const bk = OL_TYPES.map(x => b?.[x]?.val ?? 0).join('')
  const games = r.games.map(g => {
    const key = `ol|${bk}|${g.wk}|${g.opponent}|${g.mySc}|${g.oppSc}|${g.pressures ?? 0}|${g.sacks ?? 0}|${g.pancakes ?? 0}`
    const pressures = Math.max(0, Math.floor((g.pressures ?? 0) * lM + unit(`${key}-p`)))
    const sacks = clamp(Math.floor((g.sacks ?? 0) * qM + unit(`${key}-s`)), 0, pressures)
    return { ...g, pressures, sacks, qbHits: Math.min(g.qbHits ?? 0, pressures - sacks) }
  })
  const sum = k => games.reduce((s, g) => s + (g[k] ?? 0), 0)
  return { ...r, games, seasonPressures: sum('pressures'), seasonSacksAllowed: sum('sacks'), seasonQBHits: sum('qbHits'), seasonPenalties: sum('penalties'), seasonPancakes: sum('pancakes'), seasonHolding: sum('holding'), seasonFalseStarts: sum('falseStarts'), seasonSnaps: sum('snaps') }
}
// PFF-style 0-100 grades from what he allowed and finished: the sim's own formula (utils/simulation.js olGradeOf),
// without the one-off season's charting noise, so a booked season always grades the same
export function olGrades({ prs = 0, sacksA = 0, pen = 0, pancakes = 0, snaps = 0, rbwr = 70 }) {
  return olGradeOf({ pressures: prs, sacks: sacksA, penalties: pen, pancakes, sets: Math.max(1, (snaps || 1100) * 0.58), rbwr })
}
// A lineman's season, from the games he played (a backup's bench weeks count for nothing)
function olSeason(f) {
  const played = (f.games ?? []).filter(g => !g.sat)
  const sum = (k, all) => (f.games ? played.reduce((s, g) => s + (g[k] ?? 0), 0) : all ?? 0)
  const st = { sacksA: sum('sacks', f.seasonSacksAllowed), prs: sum('pressures', f.seasonPressures), pancakes: sum('pancakes', f.seasonPancakes), pen: sum('penalties', f.seasonPenalties), hitsA: sum('qbHits', f.seasonQBHits), holding: sum('holding', f.seasonHolding), falseStarts: sum('falseStarts', f.seasonFalseStarts), snaps: sum('snaps', f.seasonSnaps), starts: f.games ? played.length : 17 }
  return { ...st, ...(st.starts ? olGrades({ ...st, rbwr: f.seasonRBWR ?? 70 }) : {}) }
}
// The honors, judged on the grade with the sacks and the flags as a check. A good year (80.5 and up, five sacks
// at most) is a Pro Bowl. First-Team All-Pro is one man a spot, so it goes against the year's best rival there, a
// seeded field: most years about OL_BARS.allPro, now and then a down year or somebody's monster (the way a DB's DPOY
// is voted). An 89 with a clean sheet is a coin flip, a 92 gets him there most years, an 85 only in a down year.
// (set on the 2026-11-11 grade scale, where a 99 overall lineman's median year is about 91 and a 94's about 84: a
// 97-99 lineman makes All-Pro about seven years in ten, like a quarterback, a pass rusher or a linebacker of that
// overall; measured over 80 careers, scratch car/olprobe.mjs)
export const OL_BARS = { proBowl: 80.5, allPro: 89, allProSpread: 1.6, near: 86, protector: 90.9, spread: 1.1 }
const olProBowl = s => (s.grade ?? 0) >= OL_BARS.proBowl && (s.sacksA ?? 99) <= 5
const olField = (c, tag) => { const u = clamp(seeded(`${c?.seed ?? 'ol'}-${tag}-${c?.year ?? 0}`)(), 0.001, 0.999); return Math.log(u / (1 - u)) }
const olAllPro = (s, c) => (s.grade ?? 0) >= OL_BARS.allPro + OL_BARS.allProSpread * olField(c, 'olap') && (s.sacksA ?? 99) <= 3 && (s.pen ?? 99) <= 7
// Protector of the Year, the league's award for its best lineman (first given for 2025; utils/simulation.js has
// the real one's facts): his case is the grade with pass protection weighing most, the sacks, the flags and the
// team, and he has to have started nearly every game. It goes against the year's best rival, a seeded field
// (most years about OL_BARS.protector, now and then a down year or a monster), the way a DB's DPOY does.
const olProtector = (c, f, s) => (s.starts ?? 0) >= 15
  && olProtectorCase({ passGrade: s.passGrade ?? 0, runGrade: s.runGrade ?? 0, sacks: s.sacksA ?? 9, penalties: s.pen ?? 9, wins: f.wins ?? 8 }) > OL_BARS.protector + OL_BARS.spread * olField(c, 'prot')
// (a great of the past never had the award to win: his First-Team All-Pros carry OL_FIRST_BONUS in its place, and a
// career's All-Pro years that did win it count the award instead, never both: legacyScore)
export const OL_FIRST_BONUS = 10, OL_START_LEGACY = 0.2
// The position's award, counted once a season, is worth more each time he wins it again: one MVP or DPOY is a
// great year, a second says it was no accident, a third and a fourth are the short list. MVP and DPOY: 18, 26,
// 30, then 32 each. OPOY and Protector of the Year a little less: 18, 24, 27, then 28. The greats' real awards
// are counted the same way. (Until 2026-11-11 every award after the first was a flat 28: two were worth 46, now
// 44 or 42; five were 130, now 138 or 125; seven 186, now 202 or 181. A career with one award, or none, scores
// exactly what it did: set so the multi-time factor is real and legacy is not much easier to come by.)
export const AWARD_STEPS = { top: [18, 26, 30, 32], skill: [18, 24, 27, 28] }

export const SPORT = {
  nfl: {
    id: 'nfl', league: 'NFL', isBucket: false, screen: 'ag-screen--nfl',
    teams: NFL_TEAMS, logo: s => `/logos/${s}.png`,
    // a team as the career sees it: off / def on a 1–10 scale
    teamOf: short => { const t = NFL_TEAMS.find(x => x.short === short) ?? NFL_TEAMS[0]; return { short: t.short, name: t.name, color: t.color, color2: t.color2, off: t.off, def: t.def, conf: t.conf, div: t.div } },
    // (on the ratings from the roster and the staff, teamRating: about the top five or six teams are contenders,
    // the bottom twelve rebuilding, as with the hand-set ones at 7 and 5.5)
    standing: { contender: 6.3, mix: 5.1 },
    status: core => (core >= SPORT.nfl.standing.contender ? 'Contender' : core >= SPORT.nfl.standing.mix ? 'In the mix' : 'Rebuilding'),
    // the career positions, and which side of the ball each plays
    // (an OL career plays inside the 'ol' group every team already keeps: no new roster group, so nobody else's roster moves)
    positions: ['qb', 'rb', 'wr', 'te', ...(OL_LIVE ? ['ol'] : []), 'dl', ...(LB_LIVE ? ['lb'] : []), 'db', ...(K_LIVE ? ['k'] : [])],   // (the owner's order, 11-18: offense, the line, defense front to back, the kicker)   // LB_LIVE: data/lbs.js, OL_LIVE: lib/olLive.js, K_LIVE: lib/kLive.js
    side: { qb: 'off', rb: 'off', wr: 'off', te: 'off', db: 'def', dl: 'def', lb: 'def', ol: 'off', k: 'off' },
    label: { qb: 'QB', rb: 'RB', wr: 'WR', te: 'TE', db: 'DB', dl: 'DL', lb: 'LB', ol: 'OL', k: 'K' }, posName: { qb: 'Quarterback', rb: 'Running back', wr: 'Wide receiver', te: 'Tight end', db: 'Defensive back', dl: 'Defensive lineman', lb: 'Linebacker', ol: 'Offensive lineman', k: 'Kicker' },
    types: NFL_POS_TYPES, attr: { qb: ATTR, rb: RB_ATTR, wr: WR_ATTR, te: TE_ATTR, db: DB_ATTR, dl: DL_ATTR, lb: LB_ATTR, ol: OL_ATTR, k: K_ATTR },
    pool: { qb: QBS, rb: RBS, wr: WRS, te: TES, ol: OLS, db: DBS, dl: DLS, lb: LBS, k: KS },
    // every roster group a team keeps: the offense, then the defense
    // (dl, then lb, stay last: rosters are dealt in this order from one seeded stream, so everyone else's come out the same)
    // (lb only once LB is live: before then no roster, formation or fit shows a linebacker)
    groups: ['qb', 'rb', 'wr', 'te', 'ol', 'db', 'dl', ...(LB_LIVE ? ['lb'] : []), ...(K_LIVE ? ['k'] : [])], starters: { k: 1, qb: 1, rb: 1, wr: 3, te: 1, ol: 5, db: 4, dl: 4, lb: 3 }, keep: { k: 1, qb: 2, rb: 2, wr: 4, te: 2, ol: 5, db: 5, dl: 5, lb: 4 },
    slots: { ol: ['LT', 'LG', 'C', 'RG', 'RT'] },
    // years on, a starting job the league fills goes to a veteran as good as today's starters (spreadOf)
    vets: true,
    depthLabel: (pos, i) => `${({ qb: 'QB', rb: 'RB', wr: 'WR', te: 'TE', db: 'DB', dl: 'DL', lb: 'LB', ol: 'OL', k: 'K' })[pos]}${i}`,
    ovr: (pos, b) => NFL_OVR[pos]?.(b) ?? 0,
    realOvr: (pos, p) => Math.round(pos === 'ol' ? (olOVR(p.attrs) ?? 72) : (p.ovr ?? NFL_OVR[pos](buildOf(NFL_POS_TYPES[pos], p)))),
    photo: name => (HEADSHOTS[name] ? nflHeadshot(HEADSHOTS[name]) : null),
    sim: pos => ({ qb: (b, t) => careerQB(runSimulation(b, TYPES, t, false)), rb: (b, t) => runRBSimulation(b, RB_TYPES, t, false), wr: (b, t) => runWRSimulation(b, WR_TYPES, t, false), te: (b, t) => runTESimulation(b, TE_TYPES, t, false), db: (b, t) => careerPicks(runDBSimulation(b, t, false), b), dl: (b, t) => runDLSimulation(b, t, false), lb: (b, t) => runLBSimulation(b, t, false), ol: (b, t) => careerLine(runOLSimulation(b, t, false), b, t), k: (b, t) => runKSimulation(b, t, false) })[pos],
    // what the sim plays against: the team, its offense moved by the fit and the year's events
    // the pieces around you move your side of the ball: the offense for a skill player, the defense for a DB
    // a true star (93+) lifts his side of the ball too: the sims barely let a DB or a receiver
    // move a team (a 99 DB's teams went 8-9), so a career adds it (a quarterback already carries one)
    simTeam: (t, fit, m, c) => {
      const def = SPORT.nfl.side[c?.pos] === 'def'
      const star = clamp(((c?.ovr ?? 0) - 92) / 7, 0, 1) * ({ rb: 1, wr: 1.4, te: 1, db: 3, dl: 3, lb: 3, ol: 1 }[c?.pos] ?? 0)
      // (two-way: his corner side lifts the defense too, at the share of its snaps he plays)
      const tw = isTwoWay(c) ? clamp((dbOvrOf(c) - 92) / 7, 0, 1) * 3 * twoWayShare(c.durability).def : 0
      // (a lineman's sim also reads the quarterback and the line beside him: careerLine)
      // (career: the RB sim reads this offense, which already counts the quarterback, not its fixed RB_RATINGS)
      return { ...t, career: true, off: clamp(fit.off + (def ? 0 : fit.adj + star) + (m.off ?? 0), 1, 10), def: clamp(fit.def + (def ? fit.adj + star : 0) + tw + (m.def ?? 0), 1, 10), ...(c?.pos === 'ol' ? { olQB: fit.qb ?? 6, olLine: fit.line ?? 6 } : {}) }
    },
    // the pieces of the offense around you, graded 0–11
    fit: (ro, pos, notMe, spot = null) => {
      // a lineman's world: the men beside him on the line (a real rush means fewer double teams),
      // then the coverage behind it (a quarterback who holds the ball is a sack)
      // a kicker's world: the offense that gets him into range, and the building he kicks in (lib/careerKicker.js kHome)
      if (pos === 'k') {
        const qb = (ro.qb ?? [])[0] ?? null, weapons = [...(ro.wr ?? []), ...(ro.te ?? []), ...(ro.rb ?? [])].sort(byOvr).slice(0, 3)
        const men = [qb, ...weapons].filter(Boolean), offG = r10(ovrGradeVal(avgOvr(men)))
        const other = (ro.k ?? []).filter(notMe).sort(byOvr)[0] ?? null
        const home = kHome(ro.team)
        return { groups: [{ k: 'OFFENSE', v: offG, names: men.map(p => p.name) }, { k: 'HOME FIELD', v: home.v, names: [home.word] }], adj: 0, need: 11 - (other ? r10(ovrGradeVal(other.ovr)) : 3), offense: offG, home: home.tag }
      }
      if (pos === 'dl') {
        const room = (ro.dl ?? []).filter(notMe)
        const mates = dlFront(room, spot)
        const rushG = r10(ovrGradeVal(avgOvr(mates)))
        const back = (ro.db ?? []).slice(0, 4), secG = r10(ovrGradeVal(avgOvr(back)))
        // what a team needs: the starters at his spot, when it's known; else the whole line
        const atSpot = spot ? room.filter(p => dlSpotOf(p) === spot).sort(byOvr).slice(0, 2) : mates
        return { groups: [{ k: 'PASS RUSH', v: rushG, names: mates.map(p => p.name) }, { k: 'SECONDARY', v: secG, names: back.map(p => p.name) }], adj: (rushG - 6) * 0.25 + (secG - 6) * 0.15, need: 11 - r10(ovrGradeVal(avgOvr(atSpot))), rush: rushG, secondary: secG }
      }
      // a linebacker's world: the front that keeps blockers off him, the man beside him, the coverage behind
      if (pos === 'lb') {
        const front = dlFront(ro.dl ?? []), frontG = r10(ovrGradeVal(avgOvr(front)))
        const mates = (ro.lb ?? []).filter(notMe).sort(byOvr).slice(0, 2), lbG = r10(ovrGradeVal(avgOvr(mates)))
        const back = (ro.db ?? []).slice(0, 4), secG = r10(ovrGradeVal(avgOvr(back)))
        return { groups: [{ k: 'PASS RUSH', v: frontG, names: front.map(p => p.name) }, { k: 'LINEBACKERS', v: lbG, names: mates.map(p => p.name) }, { k: 'SECONDARY', v: secG, names: back.map(p => p.name) }], adj: (frontG - 6) * 0.2 + (lbG - 6) * 0.1 + (secG - 6) * 0.15, need: 11 - lbG, front: frontG, secondary: secG }
      }
      // an offensive lineman's world: the four men beside him, the quarterback he protects (a quick
      // release takes sacks off him) and the backs he blocks for. Need: the man at his spot.
      if (pos === 'ol') {
        const room = (ro.ol ?? []).filter(notMe)
        const atSpot = spot ? room.filter(p => olSlotOf(p) === spot).sort(byOvr) : []
        const line = spot ? OL_SPOTS.filter(s => s !== spot).map(s => room.find(p => olSlotOf(p) === s)).filter(Boolean) : [...room].sort(byOvr).slice(0, 4)
        for (const p of [...room].sort(byOvr)) if (line.length < 4 && !line.includes(p) && !atSpot.includes(p)) line.push(p)
        const qb = (ro.qb ?? [])[0] ?? null
        const backs = [(ro.rb ?? [])[0], (ro.te ?? [])[0]].filter(Boolean)
        const lineG = r10(ovrGradeVal(avgOvr(line))), qbG = qb ? r10(ovrGradeVal(qb.ovr)) : 5, backG = r10(ovrGradeVal(avgOvr(backs)))
        const groups = [{ k: 'O-LINE', v: lineG, names: line.map(p => p.name) }, { k: 'QB', v: qbG, names: qb ? [qb.name] : [] }, { k: 'BACKFIELD', v: backG, names: backs.map(p => p.name) }]
        return { groups, adj: (lineG - 6) * 0.15 + (qbG - 6) * 0.2 + (backG - 6) * 0.1, need: 11 - (atSpot.length ? r10(ovrGradeVal(atSpot[0].ovr)) : lineG), line: lineG, qb: qbG, backs: backG }
      }
      if (SPORT.nfl.side[pos] === 'def') {
        // a DB's world: the rest of the secondary, and the pass rush in front of it (linebackers join when they're in the game)
        const mates = (ro.db ?? []).filter(notMe).sort((a, b) => b.ovr - a.ovr).slice(0, 3)
        const secG = r10(ovrGradeVal(avgOvr(mates)))
        const front = ['dl', 'lb'].filter(g => ro[g]?.length).map(g => { const men = g === 'dl' ? dlFront(ro.dl) : ro[g].slice(0, 3); return { k: g === 'dl' ? 'PASS RUSH' : 'LINEBACKERS', v: r10(ovrGradeVal(avgOvr(men))), names: men.map(p => p.name) } })
        const frontAdj = front.reduce((s, g) => s + (g.v - 6) * 0.15, 0)
        return { groups: [{ k: 'SECONDARY', v: secG, names: mates.map(p => p.name) }, ...front], adj: (secG - 6) * 0.25 + frontAdj, need: 11 - secG, secondary: secG }
      }
      const ol = (ro.ol ?? []).slice(0, 5)
      const weapons = [...(ro.wr ?? []), ...(ro.te ?? []), ...(ro.rb ?? [])].filter(p => p.pos !== pos).filter(notMe).sort((a, b) => b.ovr - a.ovr).slice(0, 3)
      const qb = pos === 'qb' ? null : (ro.qb ?? []).filter(notMe)[0] ?? null
      const olG = r10(ovrGradeVal(avgOvr(ol))), wpG = r10(ovrGradeVal(avgOvr(weapons))), qbG = qb ? r10(ovrGradeVal(qb.ovr)) : 5
      const groups = [...(pos !== 'qb' ? [{ k: 'QB', v: qbG, names: qb ? [qb.name] : [] }] : []), { k: 'O-LINE', v: olG, names: ol.map(p => p.name) }, { k: 'WEAPONS', v: wpG, names: weapons.map(p => p.name) }]
      const adj = pos === 'qb' ? (olG - 6) * 0.25 + (wpG - 6) * 0.25 : (qbG - 6) * 0.3 + (olG - 6) * 0.15
      const need = pos === 'qb' ? 11 - qbG : 11 - wpG
      return { groups, adj, need, ol: olG, weapons: wpG, qb: qbG }
    },
    // The team on each side of the ball from the men on it, on the grade scale the cards show (0-11): the
    // quarterback, the line and the weapons; the front four and the secondary (and the backers once LB is live).
    // teamRating turns these into the 1-10 offense and defense. (a quarterback career's offense is the men
    // around him: he's the quarterback)
    talent: (ro, pos, notMe = () => true) => {
      const g = list => ovrGradeVal(avgOvr(list))
      const top = (k, n) => (ro[k] ?? []).filter(notMe).sort(byOvr).slice(0, n)
      const ol = (ro.ol ?? []).filter(notMe).slice(0, 5), weapons = [...top('wr', 3), ...top('te', 1), ...top('rb', 1)]
      const off = pos === 'qb' ? 0.45 * g(ol) + 0.55 * g(weapons) : 0.45 * g(top('qb', 1)) + 0.25 * g(ol) + 0.3 * g(weapons)
      const front = dlFront((ro.dl ?? []).filter(notMe)), back = top('db', 4), lbs = top('lb', 3)
      const def = lbs.length ? 0.42 * g(front) + 0.4 * g(back) + 0.18 * g(lbs) : 0.53 * g(front) + 0.47 * g(back)
      return { off, def }
    },
    fitNote: (f, pos) => (pos === 'k' ? kFitNote(f) : pos === 'ol' ? (f.qb >= 8 ? 'A quarterback who gets the ball out fast. Pressure rarely turns into a sack on him.' : f.qb < 5 ? 'A quarterback who holds the ball. Some of those sacks will land on the line.' : f.line < 5 ? 'A weak line beside him. The stunts and blitzes come at his gap.' : f.line >= 8 ? 'A real line beside him. Nobody can hide a rusher in the gaps.' : 'An honest line and an honest quarterback. He has to win his own block.') : pos === 'lb' ? (f.front >= 8 ? 'A real front keeps the guards off him. He runs free to the ball.' : f.front < 5 ? 'A soft front: the guards climb to him on every run.' : 'An honest front. He has to beat a block to make his tackles.') : pos === 'dl' ? (f.rush >= 8 ? 'Real rushers beside him mean one-on-ones and fewer double teams.' : f.rush < 5 ? 'Nobody else on the line scares a quarterback. Every slide comes his way.' : 'An honest line around him. He has to win his own matchups.') : pos === 'db' ? 'The secondary around him decides how often he is left on an island.' : pos === 'qb'
      ? (f.ol < 4.5 ? 'A bad line hurts a quarterback: sacks, hits, hurried throws.' : f.weapons >= 8 ? 'Elite weapons make a quarterback\'s numbers.' : 'A workable line and honest weapons. The quarterback decides it.')
      : (f.qb >= 8 ? 'A real quarterback feeds his weapons: targets, yards, touchdowns.' : f.qb < 5 ? 'A weak quarterback caps a skill player. Fewer good balls.' : 'A middling quarterback. The plays have to be made after the catch.')),
    physical: { qb: ['legs', 'arm'], rb: ['speed', 'burst', 'elusiveness'], wr: ['speed', 'vertical', 'afterCatch'], te: ['speed', 'vertical', 'strength'], db: ['speed', 'fluidity'], dl: ['getOff', 'speed', 'bend'], lb: ['range', 'power'], ol: ['mobility', 'anchor'], k: ['power'] },
    // the reads: age doesn't take these (a lineman's: picking up the blitz, and keeping the flags off)
    ageless: ['processing', 'leadership', 'vision', 'pocket-presence', 'awareness', 'zoneIQ', 'playRecognition', 'blitzPickup', 'discipline', 'clutch'],
    finalsAward: 'SUPER BOWL MVP',
    ageShift: pos => (pos === 'qb' ? 2 : 0),
    // the physical traits train until this age (then the window shuts); the body fades from declineAt
    trainUntil: pos => ({ qb: 28, rb: 24, wr: 26, te: 26, db: 25, dl: 26, lb: 26, ol: 27, k: 31 })[pos] ?? 26,
    // offseason work: 2 points a year through this age, then 1 until the body turns
    devYoung: () => 23, devPrime: pos => SPORT.nfl.declineAt(pos),
    // (linemen last: the body turns about 31-32)
    declineAt: pos => ({ qb: 33, rb: 27, wr: 30, te: 30, db: 28, dl: 30, lb: 29, ol: 32, k: 37 })[pos] ?? 31,
    bigInjury: 6,
    // a kicker is never hurt: no injury roll, and his own scenario bank has no injury card (lib/scenarios.js)
    noInjury: c => c?.pos === 'k',
    draft: {
      rounds: 7,
      // positional value: a quarterback is slotted as if ~4 better (any 90+ goes first),
      // receivers and DBs at face value, a tight end ~2 worse, a running back ~3 worse;
      // an edge rusher ~2 better (the premium spot after quarterback), an interior lineman ~1 worse
      // (a tackle ~1 better, a guard or a center ~2 worse)
      // (a safety ~2 worse, a corner at face value: safeties rarely go in the top ten, 2026-11-16)
      // (a kicker goes on the third day or not at all: the fifth round for the best leg in the class, most of them undrafted)
      stock: (ovr0, pos, c = null) => { if (pos === 'k') return ovr0 >= 95 ? [150, 190] : ovr0 >= 90 ? [170, 215] : ovr0 >= 84 ? [195, 224] : [218, 224]; if (pos === 'qb' && ovr0 >= 90) return [1, 1]; const ovr = ovr0 + (pos === 'dl' ? (c && dlSpot(c) === 'dt' ? -1 : 2) : pos === 'ol' ? (!c || olGroup(olSpot(c)) === 'tackle' ? 1 : -2) : pos === 'db' ? (c && dbSpot(c) === 's' ? -2 : 0) : { qb: 4, te: -2, rb: -3, lb: -1 }[pos] ?? 0); return (ovr >= 95 ? [1, 5] : ovr >= 90 ? [3, 12] : ovr >= 86 ? [8, 24] : ovr >= 82 ? [18, 45] : ovr >= 78 ? [36, 80] : ovr >= 74 ? [70, 130] : ovr >= 70 ? [110, 180] : [160, 224]) },
      rookie: o => ({ kind: 'rookie', years: 4, left: 4, perYear: o <= 5 ? 9.5 : o <= 10 ? 6.5 : o <= 16 ? 4.5 : o <= 32 ? 3.2 : o <= 64 ? 1.8 : o <= 100 ? 1.3 : 1.0, option: o <= 32 }),
      posList: ['EDGE', 'OT', 'CB', 'WR', 'QB', 'LB', 'DT', 'S', 'RB', 'TE', 'G', 'C'],
      // How much a team wants this position with this pick (1 = neutral), on top of its need:
      // a team with its quarterback doesn't spend a first on another one, and a young good
      // quarterback means the first-rounders go to his line and his receivers, not a back
      want: (ro, pos, round) => {
        const qb = ro.qb?.[0], ovr = qb?.ovr ?? 0, age = qb?.age ?? 30, starter = ro[pos]?.[0]
        const franchise = ovr >= 80 && age <= 31
        if (pos === 'qb') {
          if (franchise || (age <= 25 && ovr >= 72)) return round === 1 ? 0.01 : round <= 3 ? 0.08 : 0.4
          if (ovr < 74) return 4
          if (age >= 35) return 2.5
          return ovr >= 80 ? 0.3 : 2
        }
        if (pos === 'rb') {
          const young = ovr >= 80 && age <= 28
          let w = round === 1 && young ? 0.015 : round === 2 && young ? 0.5 : 1
          if ((starter?.ovr ?? 0) >= 84 && (starter?.age ?? 30) <= 26) w *= round === 1 ? 0.15 : 0.5
          return w
        }
        return 1
      },
    },
    combine: {
      qb: [['forty', '40-yard dash', 'legs'], ['velo', 'Throwing velocity', 'arm'], ['acc', 'Accuracy drill', 'accuracy']],
      rb: [['forty', '40-yard dash', 'speed'], ['cone', '3-cone drill', 'elusiveness'], ['bench', 'Bench press', 'strength']],
      wr: [['forty', '40-yard dash', 'speed'], ['cone', '3-cone drill', 'routeRunning'], ['gauntlet', 'Gauntlet drill', 'hands']],
      te: [['forty', '40-yard dash', 'speed'], ['bench', 'Bench press', 'strength'], ['gauntlet', 'Gauntlet drill', 'hands']],
      db: [['forty', '40-yard dash', 'speed'], ['cone', '3-cone drill', 'fluidity'], ['gauntlet', 'Ball skills drill', 'hands']],
      dl: [['forty', '40-yard dash', 'speed'], ['bench', 'Bench press', 'strength'], ['cone', '3-cone drill', 'bend']],
      lb: [['forty', '40-yard dash', 'range'], ['bench', 'Bench press', 'power'], ['gauntlet', 'Coverage drill', 'zoneInstincts']],
      ol: [['forty', '40-yard dash', 'mobility'], ['bench', 'Bench press', 'anchor'], ['cone', '3-cone drill', 'mobility']],
      // (a kicker's workout: nobody times his 40. Field goals from distance, then one with the scouts lined up to watch)
      k: [['deep-kick', 'Field goals from 50 and out', 'power'], ['game-winner', 'Pressure kick', 'clutch']],
    },
    goals: {
      qb: ovr => [['passYds', 'Throw for', ovr >= 90 ? 4000 : ovr >= 82 ? 3500 : 3000, 'yards'], ['tds', 'Throw', ovr >= 90 ? 30 : ovr >= 82 ? 24 : 18, 'TDs'], ['wins', 'Win', ovr >= 90 ? 11 : ovr >= 82 ? 9 : 7, 'games']],
      rb: ovr => [['rushYds', 'Rush for', ovr >= 90 ? 1300 : ovr >= 82 ? 1000 : 750, 'yards'], ['tds', 'Score', ovr >= 90 ? 13 : ovr >= 82 ? 9 : 6, 'TDs'], ['wins', 'Win', ovr >= 90 ? 10 : 8, 'games']],
      wr: ovr => [['recYds', 'Catch', ovr >= 90 ? 1300 : ovr >= 82 ? 1000 : 750, 'yards'], ['tds', 'Score', ovr >= 90 ? 11 : ovr >= 82 ? 8 : 5, 'TDs'], ['recs', 'Make', ovr >= 90 ? 95 : ovr >= 82 ? 75 : 55, 'catches']],
      db: ovr => [['ints', 'Pick off', ovr >= 90 ? 6 : ovr >= 82 ? 4 : 2, 'passes'], ['pbus', 'Defend', ovr >= 90 ? 18 : ovr >= 82 ? 13 : 9, 'passes'], ['tackles', 'Make', ovr >= 90 ? 75 : ovr >= 82 ? 62 : 50, 'tackles']],
      // (a tackle's sacks are not an edge's: 8 from inside is a big year)
      dl: (ovr, c) => { const dt = c && dlSpot(c) === 'dt'; return [['sacks', 'Get', dt ? (ovr >= 90 ? 8 : ovr >= 82 ? 5 : 3) : (ovr >= 90 ? 13 : ovr >= 82 ? 9 : 6), 'sacks'], ['tfl', 'Make', dt ? (ovr >= 90 ? 12 : ovr >= 82 ? 8 : 5) : (ovr >= 90 ? 16 : ovr >= 82 ? 11 : 8), 'TFL'], ['tackles', 'Make', ovr >= 90 ? 50 : ovr >= 82 ? 42 : 34, 'tackles']] },
      lb: ovr => [['tackles', 'Make', ovr >= 90 ? 140 : ovr >= 82 ? 115 : 90, 'tackles'], ['tfl', 'Make', ovr >= 90 ? 11 : ovr >= 82 ? 8 : 5, 'TFL'], ['ints', 'Pick off', ovr >= 90 ? 3 : ovr >= 82 ? 2 : 1, 'passes']],
      k: ovr => [['fgPct', 'Make', ovr >= 90 ? 90 : ovr >= 82 ? 85 : 80, 'percent of his field goals'], ['points', 'Score', ovr >= 90 ? 130 : ovr >= 82 ? 115 : 100, 'points'], ['m50', 'Make', ovr >= 90 ? 7 : ovr >= 82 ? 5 : 3, 'from 50 or longer']],
      // (a lineman's goal can be a ceiling: `low`, at most this many)
      ol: ovr => [['sacksA', 'Allow at most', ovr >= 90 ? 2 : ovr >= 82 ? 4 : 6, 'sacks', true], ['pancakes', 'Make', ovr >= 90 ? 45 : ovr >= 82 ? 35 : 25, 'pancakes'], ['grade', 'Grade out at', ovr >= 90 ? 85 : ovr >= 82 ? 76 : 66, 'or better']],
      te: ovr => [['recYds', 'Catch', ovr >= 90 ? 1000 : ovr >= 82 ? 750 : 550, 'yards'], ['tds', 'Score', ovr >= 90 ? 9 : ovr >= 82 ? 6 : 4, 'TDs'], ['recs', 'Make', ovr >= 90 ? 80 : ovr >= 82 ? 60 : 45, 'catches']],
    },
    seasonStats: (pos, f) => pos === 'k' ? kSeasonStats(f) : pos === 'qb'
      ? { passYds: f.seasonPassYds, tds: f.seasonTDs, ints: f.seasonINTs, rating: f.seasonRating, rushYds: f.seasonRushYds, rushTDs: f.seasonRushTDs ?? 0, compPct: f.seasonCompPct }
      : pos === 'db' ? { ints: f.seasonINTs, pbus: f.seasonPBUs, tackles: f.seasonTackles, tfl: f.seasonTFL, ff: f.seasonFF, pickSixes: f.seasonPickSixes, ...(f.seasonTgtA ? { tgtA: f.seasonTgtA, cmpA: f.seasonCmpA, ydsA: f.seasonYdsA, tdA: f.seasonTdA, rtgA: ratingAllowed({ tgtA: f.seasonTgtA, cmpA: f.seasonCmpA, ydsA: f.seasonYdsA, tdA: f.seasonTdA, ints: f.seasonINTs }) } : {}) }
      : pos === 'dl' ? { sacks: f.seasonSacks, tfl: f.seasonTFL, tackles: f.seasonTackles, qbHits: f.seasonQBHits, ff: f.seasonFF, fr: f.seasonFR, pbus: f.seasonPBUs, safeties: f.seasonSafeties }
      : pos === 'ol' ? olSeason(f)
      : pos === 'lb' ? { tackles: f.seasonTackles, tfl: f.seasonTFL, sacks: f.seasonSacks, qbHits: f.seasonQBHits, pds: f.seasonPDs, ints: f.seasonINTs, ff: f.seasonFF, fr: f.seasonFR, pickSixes: f.seasonPickSixes }
      : pos === 'rb' ? { rushYds: f.seasonRushYds, tds: (f.seasonRushTDs ?? 0) + (f.seasonRecTDs ?? 0), recYds: f.seasonRecYds, ypc: f.seasonYPC, fumbles: f.seasonFumbles }
      : { recs: f.seasonRecs, recYds: f.seasonRecYds, tds: f.seasonRecTDs, ypr: f.seasonYPR, ...(f.seasonDrops != null ? { drops: f.seasonDrops } : {}) },
    rateKeys: ['rating', 'compPct', 'ypc', 'ypr', 'rtgA', 'grade', 'passGrade', 'runGrade', 'fgPct', 'long'],     // per-game rates: never summed into career totals
    averages: null,
    headline: { qb: ['passYds', 'tds', 'ints'], rb: ['rushYds', 'tds', 'recYds'], wr: ['recs', 'recYds', 'tds'], te: ['recs', 'recYds', 'tds'], db: ['ints', 'pbus', 'tackles'], dl: ['sacks', 'tfl', 'tackles'], lb: ['tackles', 'sacks', 'ints'], ol: ['sacksA', 'pancakes', 'grade'], k: ['fgPct', 'points', 'long'] },
    // (a lineman's award is Protector of the Year; a kicker has none: his slot is the All-Pro team, shown as his trophy; s.award stays false)
    awardName: { qb: 'MVP', rb: 'OPOY', wr: 'OPOY', te: 'OPOY', db: 'DPOY', dl: 'DPOY', lb: 'DPOY', ol: 'PROTECTOR', k: 'ALL-PRO' },
    awardSteps: { qb: AWARD_STEPS.top, db: AWARD_STEPS.top, dl: AWARD_STEPS.top, lb: AWARD_STEPS.top, rb: AWARD_STEPS.skill, wr: AWARD_STEPS.skill, te: AWARD_STEPS.skill, ol: AWARD_STEPS.skill },
    honor: 'Pro Bowl', honors: 'PRO BOWLS', first: 'All-Pro',
    // games played to be considered (of 17): the award and All-Pro 12, the Pro Bowl 9
    minGames: { award: 12 / 17, first: 12 / 17, honor: 9 / 17 },
    // the numbers that get a player there (a lineman by his spot: c is the career)
    // (RB and TE raised: their careers piled up 12-16 Pro Bowls, 9-13 All-Pros and 3-4 OPOYs, about twice the real greats)
    proBowl: { qb: s => s.tds >= 30 || s.passYds >= 4300, rb: s => s.rushYds >= 1300 || (s.rushYds >= 1100 && s.tds >= 12), wr: s => s.recYds >= 1200 || s.tds >= 10, te: s => s.recYds >= 1050 || (s.recYds >= 900 && s.tds >= 11), db: (s, c) => dbCoverage(s, c) >= DB_BARS.proBowl || dbRecord(s), dl: (s, c) => (dlSpot(c) === 'dt' ? s.sacks >= 7 || (s.sacks >= 5 && s.tfl >= 11) : s.sacks >= 11 || (s.sacks >= 9 && s.tfl >= 15)), lb: (s, c) => lbImpact(s, c) >= LB_BARS.proBowl, ol: olProBowl, k: (s, c) => K_BARS.proBowl(s, c) },
    allPro: { db: (s, c) => dbCoverage(s, c) >= DB_BARS.allPro || dbRecord(s), qb: s => s.tds >= 38 || (s.tds >= 34 && s.passYds >= 4600), rb: s => s.rushYds >= 1650 || (s.rushYds >= 1500 && s.tds >= 16), wr: s => s.recYds >= 1500 || (s.recYds >= 1350 && s.tds >= 12), te: s => s.recYds >= 1400 || (s.recYds >= 1250 && s.tds >= 16), dl: (s, c) => (dlSpot(c) === 'dt' ? s.sacks >= 12 || (s.sacks >= 10 && s.tfl >= 15) : s.sacks >= 16 || (s.sacks >= 14 && s.tfl >= 20)), lb: (s, c) => lbImpact(s, c) >= LB_BARS.allPro, ol: olAllPro, k: (s, c) => K_BARS.allPro(s, c) },
    allProNear: { qb: s => s.tds >= 32, rb: s => s.rushYds >= 1450, wr: s => s.recYds >= 1300, te: s => s.recYds >= 1200, db: (s, c) => dbCoverage(s, c) >= DB_BARS.near, dl: (s, c) => s.sacks >= (dlSpot(c) === 'dt' ? 9 : 14), lb: (s, c) => lbImpact(s, c) >= LB_BARS.near, ol: s => (s.grade ?? 0) >= OL_BARS.near, k: s => K_BARS.near(s) },
    // (and about one year in four somebody else has the season of his life: a star won ~45% of his prime)
    award: (c, f, s) => {
      // (QB, 2026-11-12, the owner: MVP is hard to get. 40-plus touchdowns and a big yardage year on a top seed, or a true dual-threat season)
      const bar = { qb: () => { const td = (s.tds ?? 0) + (f.seasonRushTDs ?? 0), ry = f.seasonRushYds ?? 0; return f.wins >= 12 && (s.ints ?? 0) <= 12 && ((td >= 40 && s.passYds >= 4600) || (td >= 40 && s.passYds >= 4300 && ry >= 500) || (td >= 38 && ry >= 900 && s.passYds >= 3800)) },  rb: () => s.rushYds >= 1900 || (s.rushYds >= 1750 && s.tds >= 18), wr: () => s.recYds >= 1600 && s.tds >= 11, te: () => s.recYds >= 1500 && s.tds >= 14, dl: () => (dlSpot(c) === 'dt' ? s.sacks >= 13 || (s.sacks >= 11 && s.tfl >= 18) : s.sacks >= 17 || (s.sacks >= 15 && s.ff >= 4)), lb: () => lbImpact(s, c) >= LB_BARS.dpoy }
      // a tight end past both the yards and TD records on a winner: nobody out-votes that
      if (c.pos === 'k') return false   // (no award for a kicker: the All-Pro team is the top of it)
      if (c.pos === 'te' && s.recYds > 1416 && s.tds > 18 && f.wins >= 10) return true
      // 50 total touchdowns on a winner: the MVP every time it has happened (Brady, Manning, Mahomes); 95% (the owner, 2026-11-13)
      if (c.pos === 'qb' && (s.tds ?? 0) + (f.seasonRushTDs ?? 0) >= 50 && f.wins >= 11 && (s.ints ?? 0) < 14) return seeded(`${c.seed}-mvp50-${c.year}`)() < 0.95
      if (seeded(`${c.seed}-poy-${c.year}`)() < 0.28) return false
      // a DB's DPOY: his case (coverage, plus the shutdown premium) against the year's best rival,
      // a seeded field (most years about DB_BARS.dpoy, now and then a down year or a monster)
      if (c.pos === 'db') { const u = clamp(seeded(`${c.seed}-dpoy-${c.year}`)(), 0.001, 0.999); return dbDpoyCase(s, c) > DB_BARS.dpoy + DB_BARS.spread * Math.log(u / (1 - u)) }
      if (c.pos === 'ol') return olProtector(c, f, s)
      return !!NFL_AWARD[c.pos](f, false, c.team).userWins && bar[c.pos]()
    },
    // (a lineman: the grade, then the pancakes and a clean sheet; an 88 grade on a winner is about 0.9, a 67 on an 8-win team 0.43)
    seasonScore: (pos, s) => { const st = s.stats; return pos === 'k' ? kSeasonScore(s) : pos === 'ol' ? clamp(((st.grade ?? 55) - 55) / 35, 0, 1.1) * .5 + Math.min(1.2, (st.pancakes ?? 0) / 50) * .1 + clamp(1 - (st.sacksA ?? 8) / 8, 0, 1) * .1 + s.wins / 15 * .3 : pos === 'lb' ? Math.min(1.25, lbImpact(st) / LB_BARS.allPro) * .52 + s.wins / 15 * .3 : pos === 'dl' ? (s.spot === 'dt' ? (st.sacks ?? 0) / 10 * .45 + (st.tfl ?? 0) / 14 * .25 : (st.sacks ?? 0) / 16 * .45 + (st.tfl ?? 0) / 20 * .25) + s.wins / 15 * .3 : pos === 'db' ? (st.ints ?? 0) / 7 * .45 + (st.pbus ?? 0) / 20 * .25 + s.wins / 15 * .3 : pos === 'qb' ? st.tds / 40 * .4 + st.passYds / 5000 * .3 + s.wins / 15 * .3 : pos === 'rb' ? st.rushYds / 1700 * .5 + st.tds / 18 * .3 + s.wins / 15 * .2 : st.recYds / 1600 * .5 + st.tds / 14 * .3 + s.wins / 15 * .2 },
    // a DB's production: picks and the ones taken back; a lineman's: sacks (the greats are scored the same way)
    // (a lineman's: the games he started; his All-Pros carry OL_FIRST_BONUS more in legacyScore, the greats' the same way)
    legacyProd: (pos, st) => (pos === 'k' ? (st.points ?? 0) / K_LEGACY.perPoints + (st.gw ?? 0) * K_LEGACY.gw : pos === 'ol' ? (st.starts ?? 0) * OL_START_LEGACY : pos === 'lb' ? (st.tackles ?? 0) / 40 + (st.ints ?? 0) * 0.8 + (st.sacks ?? 0) * 0.5 : pos === 'dl' ? (st.sacks ?? 0) * 0.5 : pos === 'db' ? (st.ints ?? 0) * 1.3 + (st.pickSixes ?? 0) * 2 : pos === 'qb' ? (st.tds ?? 0) / 10 + (st.passYds ?? 0) / 1000 : pos === 'rb' ? (st.tds ?? 0) / 4 + (st.rushYds ?? 0) / 500 : (st.tds ?? 0) / 4 + (st.recYds ?? 0) / 500),
    // the sim lets every 10-win team in; here 11 is safe, 10 needs the tiebreakers (the sim's own
    // first playoff game, a coin the booked season keeps) and 9 needs them twice
    made: f => { const po = f.playoffRounds ?? []; return !!f.playoffs && (f.wins >= 11 || (f.wins === 10 && !!po[0]?.won) || (f.wins === 9 && !!po[0]?.won && !!po[1]?.won)) },
    rounds: ['Wild Card', 'Divisional', 'Conference Championship', 'Super Bowl'], final: 'Super Bowl', series: false,
    lineKeys: ['passYds', 'tds', 'ints', 'rushYds', 'rushTDs', 'recYds', 'rec', 'recTDs', 'retTDs', 'tackles', 'pbus', 'sacks', 'tfl', 'qbHits', 'ff', 'pds', 'sacksA', 'prs', 'pancakes', 'pen', 'fgm', 'fga', 'xpm', 'xpa', 'points', 'gw'],
    step: 1, gameWord: 'WEEK', snaps: 'snaps', injScale: 1, moneyWord: 'yards',
    // [what, weeks out (low, high), how often]. Only the season-enders list ends a season
    injuries: [['hamstring strain', 1, 3, 5], ['high ankle sprain', 2, 6, 4], ['rib cartilage', 1, 3, 2], ['concussion', 1, 2, 4], ['MCL sprain', 2, 6, 3], ['shoulder (AC joint)', 1, 4, 3], ['turf toe', 1, 4, 2], ['knee bone bruise', 1, 3, 2], ['fractured hand', 2, 4, 1.5], ['broken collarbone', 6, 8, 0.8], ['fractured fibula', 6, 9, 0.6]],
    seasonEnders: ['torn ACL', 'torn Achilles', 'Lisfranc fracture', 'torn pectoral'],
    money: { qb: [8, 58], rb: [2, 18], wr: [4, 34], te: [2, 19], db: [2, 22], dl: [3, 44], lb: [2, 21], ol: [2, 28], k: [0.9, 6.8] },
    // (the top of each range is about today's record deal at the spot, not a cap: a dominant player can break it, marketTop)
    recordDeals: true,
    // (a career's range: S.moneyOf. An elite edge is paid past a top receiver, a tackle tops out about $32M)
    // (a lineman by his spot: a top left tackle about $28M a year in 2026, a guard $20M, a center $15M)
    // (two-way: paid as the better side and then some: a starter at receiver and a corner on top)
    moneyOf: c => (isTwoWay(c) ? [4, 40] : c.pos === 'dl' && dlSpot(c) === 'dt' ? [2, 32] : c.pos === 'ol' ? ({ tackle: [2, 28], guard: [2, 20], center: [2, 15] })[olGroup(olSpot(c))] : SPORT.nfl.money[c.pos]),
    primeNote: pos => { const S = SPORT.nfl; return `Physical traits can be trained until ${S.trainUntil(pos) + 1} (the last year at double the cost), technique until ${LADDER.nfl[pos]?.techAt[1] ?? 32}, the reads for good. ${fadeNote('nfl', pos)} Big injuries and a fragile body can cost him a grade.` },
  },
  bucket: {
    id: 'bucket', league: 'NBA', isBucket: true, screen: 'ag-screen--bucket',
    teams: NBA_TEAMS, logo: s => `/logos/nba/${s}.png`,
    // NBA ratings (about 60–85) mapped onto football's 1–10 scale, so the league's moves have the same weight
    teamOf: short => { const t = NBA_TEAMS.find(x => x.short === short) ?? NBA_TEAMS[0]; const R = NBA_RATINGS[t.short] ?? { off: 68, def: 65 }; return { short: t.short, name: t.name, color: t.color, color2: t.color2, off: clamp(r10((R.off - 55) / 3.3), 1, 10), def: clamp(r10((R.def - 55) / 3.3), 1, 10), conf: NBA_EAST.has(t.short) ? 'East' : 'West', div: NBA_DIV[t.short] ?? null } },
    status: core => (core >= 7 ? 'Contender' : core >= 5.5 ? 'In the mix' : 'Rebuilding'),
    positions: ['guard', 'big'],
    label: { guard: 'GUARD', big: 'BIG' }, posName: { guard: 'Guard', big: 'Big' },
    types: { guard: GUARD_TYPES, big: BIG_TYPES }, attr: { guard: BUCKET_ATTR, big: BUCKET_ATTR },
    pool: { guard: NBA_GUARD_PLAYERS, big: NBA_BIG_PLAYERS },
    groups: ['guard', 'big'], starters: { guard: 3, big: 2 }, keep: { guard: 5, big: 4 },
    slots: {},
    depthLabel: (pos, i) => `${pos === 'guard' ? 'GUARD' : 'BIG'} ${i}`,
    ovr: (pos, b) => calcBucketOVR(b, pos === 'big' ? BIG_TYPES : GUARD_TYPES, pos),
    realOvr: (pos, p) => Math.round(p.ovr ?? calcBucketOVR(buildOf(pos === 'big' ? BIG_TYPES : GUARD_TYPES, p), pos === 'big' ? BIG_TYPES : GUARD_TYPES, pos)),
    photo: name => (NBA_HEADSHOTS[name] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[name]}.webp` : null),
    sim: pos => (b, t) => runBucketSimulation(b, pos === 'big' ? BIG_TYPES : GUARD_TYPES, t, pos, null, 'classic'),
    // 1–10 like football; `career` tells the sim (and the bench games) to use these, not its own table
    // usage: your share of the offense, from how good you are and who's beside you
    simTeam: (t, fit, m, c) => {
      const mates = [...(c.roster?.guard ?? []), ...(c.roster?.big ?? [])].filter(p => p.name !== c.name)
      const best = Math.max(0, ...mates.map(p => p.ovr))
      // off the bench: fewer minutes, a smaller role (a backup still plays in basketball)
      // (capped at 0.75: even a 99 shares the ball, about 30 a night, not 40)
      const usage = clamp((0.42 + (c.ovr - 70) * 0.012 - (best > c.ovr ? 0.06 : 0)) * (c.benchRole ? 0.62 : 1), 0.3, 0.75)
      // the sim's star lift is a straight line, 82 → 99 (+0.20 a game); a career bends it so
      // the true stars carry a team, a good player doesn't win 55 a year by himself and a
      // weak one doesn't ride a good roster into the playoffs most years (a 99 keeps it all)
      // (the cost a game, turned into off and def: 0.039 a game is one point of off + def)
      const x = clamp((c.ovr - 82) / 17, 0, 1), cost = 0.2 * x * (1 - x) + 0.02 * (1 - x) + clamp((86 - c.ovr) * 0.006, 0, 0.1), bend = cost / 0.078
      return { ...t, off: clamp(fit.off + fit.adj + (m.off ?? 0) - bend, 1, 10), def: clamp(fit.def + (m.def ?? 0) - bend, 1, 10), career: true, usage, bench: !!c.benchRole }
    },
    fit: (ro, pos, notMe, spot = null) => {
      const guards = ro.guard.filter(notMe).sort((a, b) => b.ovr - a.ovr).slice(0, 3), bigs = ro.big.filter(notMe).sort((a, b) => b.ovr - a.ovr).slice(0, 2)
      // graded against the league (a median group is a C+, the best an A), not on the raw
      // overall scale: NBA groups all sit in the 78–90 range and would all read as a B
      const vs = (list, med, per) => list.length ? r10(clamp(6 + (avgOvr(list) - med) * per, 1, 11)) : 1
      const gG = vs(guards, 83, 0.75), bG = vs(bigs, 80.5, 0.65)
      const five = new Set([...guards, ...bigs].map(p => p.name))
      const bench = [...ro.guard, ...ro.big].filter(notMe).filter(p => !five.has(p.name)).sort((a, b) => b.ovr - a.ovr).slice(0, 4)
      const benchG = vs(bench, 75.5, 1.6)
      const groups = [{ k: 'BACKCOURT', v: gG, names: guards.map(p => p.name) }, { k: 'FRONTCOURT', v: bG, names: bigs.map(p => p.name) }, { k: 'BENCH', v: benchG, names: bench.map(p => p.name) }]
      const adj = pos === 'guard' ? (bG - 6) * 0.2 + (gG - 6) * 0.15 + (benchG - 6) * 0.1 : (gG - 6) * 0.25 + (bG - 6) * 0.1 + (benchG - 6) * 0.1
      // (with his spot: what a team needs is a man there, its best one graded like the group he's in)
      const atSpot = spot ? [...ro.guard, ...ro.big].filter(notMe).filter(p => hoopSpotOf(p) === spot).sort((a, b) => b.ovr - a.ovr).slice(0, 1) : null
      const need = atSpot ? 11 - (pos === 'guard' ? vs(atSpot, 83, 0.75) : vs(atSpot, 80.5, 0.65)) : pos === 'guard' ? 11 - gG : 11 - bG
      return { groups, adj, need, backcourt: gG, frontcourt: bG, bench: benchG }
    },
    fitNote: (f, pos) => (pos === 'guard'
      ? (f.frontcourt >= 8 ? 'Elite bigs set screens, clean the glass and finish the lobs. A guard eats here.' : f.frontcourt < 5 ? 'A thin frontcourt: no rim protection, no second chances. The guard has to carry it.' : 'An honest frontcourt. The backcourt decides it.')
      : (f.backcourt >= 8 ? 'Real guards feed a big: lobs, pocket passes, space to work.' : f.backcourt < 5 ? 'Weak guards starve a big. Fewer good touches.' : 'A middling backcourt. The big has to create for himself.')),
    physical: { guard: ['speed', 'bounce'], big: ['bounce', 'speed'] },
    // the skills and the head: age doesn't take these
    ageless: ['jumpShot', 'passing', 'playmaking', 'basketballIQ', 'clutch'],
    finalsAward: 'FINALS MVP',
    ageShift: () => 0,
    trainUntil: () => 25,                     // speed and bounce train only while young (drafted at 19–20)
    declineAt: () => 31,
    // drafted at 19–20: 2 points a year through 20, 1 through 24, then the prime holds (a 99 at 25 was every average build)
    devYoung: () => 20, devPrime: () => 25,
    // (owner 11-17, a player's report: a college player reached the NBA at 21-22 and got half the points of a one-and-done.
    // Basketball's points now follow his NBA seasons, not his age: 2 a season for his first two, 1 for the next four,
    // then none; the same six-year window whether he was drafted at 19 or 22, and nothing once he's past his decline age)
    devBySeason: n => (n < 2 ? 2 : n < 6 ? 1 : 0),
    bigInjury: 20,
    draft: {
      rounds: 2,
      stock: ovr => (ovr >= 95 ? [1, 3] : ovr >= 90 ? [1, 5] : ovr >= 86 ? [5, 15] : ovr >= 82 ? [10, 25] : ovr >= 78 ? [18, 35] : ovr >= 74 ? [28, 48] : ovr >= 70 ? [40, 58] : [48, 60]),
      rookie: o => ({ kind: 'rookie', years: o <= 30 ? 4 : 2, left: o <= 30 ? 4 : 2, perYear: o <= 1 ? 12.5 : o <= 5 ? 9.5 : o <= 10 ? 6.5 : o <= 14 ? 5 : o <= 30 ? 2.8 : 1.9, option: o <= 30 }),
      posList: ['G', 'F', 'C', 'G/F', 'F/C', 'PG', 'SG', 'SF', 'PF', 'C'],
    },
    combine: {
      guard: [['sprint', '3/4-court sprint', 'speed'], ['lane', 'Lane agility', 'perimeterDefense'], ['spot', 'Spot-up shooting', 'jumpShot']],
      big: [['vert', 'Max vertical', 'bounce'], ['nbench', 'Bench press', 'size'], ['spot', 'Spot-up shooting', 'jumpShot']],
    },
    goals: {
      guard: ovr => [['ppg', 'Average', ovr >= 90 ? 26 : ovr >= 82 ? 21 : 16, 'points'], ['apg', 'Average', ovr >= 90 ? 8 : ovr >= 82 ? 6 : 4, 'assists'], ['wins', 'Win', ovr >= 90 ? 55 : ovr >= 82 ? 48 : 40, 'games']],
      big: ovr => [['ppg', 'Average', ovr >= 90 ? 25 : ovr >= 82 ? 20 : 15, 'points'], ['rpg', 'Average', ovr >= 90 ? 12 : ovr >= 82 ? 10 : 9, 'rebounds'], ['wins', 'Win', ovr >= 90 ? 55 : ovr >= 82 ? 48 : 40, 'games']],
    },
    // the season's numbers come from the games you played (a bench stint counts for nothing)
    seasonStats: (pos, f) => {
      const played = (f.games ?? []).filter(g => !g.sat)
      const gp = played.length || 1
      const sum = k => played.reduce((s, g) => s + (g[k] ?? 0), 0)
      const pts = sum('pts'), reb = sum('reb'), ast = sum('ast')
      return { ppg: r10(pts / gp), rpg: r10(reb / gp), apg: r10(ast / gp), spg: f.spg, bpg: f.bpg, pts, reb, ast, gp: played.length }
    },
    rateKeys: ['ppg', 'rpg', 'apg', 'spg', 'bpg'],
    averages: { ppg: 'pts', rpg: 'reb', apg: 'ast' },      // career averages, from the totals
    headline: { guard: ['ppg', 'apg', 'rpg'], big: ['ppg', 'rpg', 'apg'] },
    awardName: { guard: 'MVP', big: 'MVP' },
    honor: 'All-Star', honors: 'ALL-STARS', first: 'All-NBA',
    // games played to be considered (of 82): the 65-game rule for MVP and All-NBA, 40 for an All-Star
    minGames: { award: 65 / 82, first: 65 / 82, honor: 40 / 82 },
    // All-Star and All-NBA read the whole line and the team, like the real votes (owner 11-14: a 22/3/3 guard was an
    // All-Star; no real one is). hoopVote: points, plus assists and boards (a guard's assists count full, a big's boards
    // most), plus a little for every win over .500. All-Star at 29, checked on real ones (Middleton 18/6/4 on 60 wins, JJJ
    // 22/6/2 on 48, Siakam 20/7/3 on 50 just in; a 22/3/3 guard only on a 55-win team; Korver's 12 ppg, Conley's 16 left out);
    // All-NBA at 35 (27/6/5 on a winner, 25/12/4 big)
    proBowl: { guard: (s, c) => hoopVote('guard', s, c) >= 29, big: (s, c) => hoopVote('big', s, c) >= 29 },
    allPro: { guard: (s, c) => hoopVote('guard', s, c) >= 35, big: (s, c) => hoopVote('big', s, c) >= 35 },
    allProNear: { guard: s => s.ppg >= 22, big: s => s.ppg >= 20 },
    // the MVP vote: points, plus playmaking or the glass, on a winner, against the year's
    // best rival (a seeded field: most years a ~54 season, now and then a down year or a monster)
    award: (c, f, s) => {
      const r = seeded(`${c.seed}-mvp-${c.year}`)
      const score = s.ppg + s.apg * 1.5 + s.rpg * 0.75 + (f.wins - 55) * 0.25
      // (an old era: the rival is the man who really won it that season, his real line and his club's real record on
      // today's scale, with the voters' notice of the day (HOOP_REAL_EDGE): he has to out-play Jordan's 1988, not a draw)
      const R = c.era ? eraRealLine(sportOf(c), 'mvp') : null
      // (never below HOOP_REAL_FLOOR: Unseld's 1969 and Russell's were won on the boards, the defense and the wins, more
      // than a line on today's scale shows)
      if (R) return f.wins >= 48 && s.ppg >= 20 && score - (eraTire(c)?.MVP ?? 0) > Math.max(HOOP_REAL_FLOOR, R.ppg + R.apg * 1.5 + R.rpg * 0.75 + (R.w - 55) * 0.25 + HOOP_REAL_EDGE)
      // (an imported league: its own best season's bar, customHoopBars)
      const bar = barsFor(c), u = clamp(r(), 0.001, 0.999), rival = 54 + (bar?.mvp ?? 0) + 6 * Math.log(u / (1 - u))
      return f.wins >= 48 && s.ppg >= 20 + (bar?.ppg ?? 0) && score > rival
    },
    seasonScore: (pos, s) => { const st = s.stats; return pos === 'guard' ? st.ppg / 30 * .45 + st.apg / 10 * .25 + s.wins / 60 * .3 : st.ppg / 28 * .45 + st.rpg / 13 * .25 + s.wins / 60 * .3 },
    // Basketball's legacy weighs the peak (owner, 2026-11-30: "MVPs, averages, etc. should have a larger factor"; a 7-MVP
    // career wasn't first). The greats' real resumes come out Jordan, Kareem, LeBron, Russell at the top, the way the
    // game's historians rank them: an MVP is 32 (12 more for each after the first), a Finals MVP 18, a scoring title 8,
    // All-NBA teams past the tenth count half, and the counting stats a little less than before (they were LeBron's
    // edge: 600 points a legacy point, now 800). (Until 2026-11-30: MVP 18 + 4, no Finals MVP or scoring title, All-NBA
    // flat, 600 / 700: LeBron 674, Kareem 670, Russell 622, Jordan 542.) Checked: scripts/moments/legacy-check.mjs
    legacyProd: (pos, st) => (st.pts ?? 0) / 800 + ((st.reb ?? 0) + (st.ast ?? 0)) / 900,
    awardBase: 32, awardRepeat: 12, firstsKnee: 10,
    // (and a Defensive Player of the Year 8, a scoring title's worth: Mutombo's four and Hakeem's two are on their resumes,
    // 2026-11-30)
    dpoyLegacy: 8,
    legacyPeak: (pos, r) => (r.fmvps ?? 0) * 18 + (r.scoring ?? 0) * 8 + (r.dpoys ?? 0) * SPORT.bucket.dpoyLegacy,
    // The scoring title: his average against the league's leader, a seeded field (the engine's stars top out near 30 a
    // night, so a 30-point season wins it about four years in five, a 27 now and then), 58 games at least (the NBA's
    // minimum for a stat title)
    scoringTitle: (c, s) => {
      const gp = s?.stats?.gp ?? 0, ppg = s?.stats?.ppg ?? 0
      // (an old era: the man who really led the league that season, his average on today's scale: past it, the title)
      const R = c.era ? eraRealLine(eraTableFor({ ...c, season: s?.season ?? c.season, phase: 'season' }) ?? sportOf(c), 'scoring') : null
      // (to 1968-69 the title was the most points, not the best average: Bing's 2,142 over Robertson's 29.2 in 65 games)
      if (R && (R.y ?? 9999) <= 1969) return ppg * gp > R.ppg * R.gp
      if (R) return gp >= 58 && ppg > R.ppg
      // (an imported league: its own scoring leader's bar, customHoopBars)
      const lift = barsFor(c)?.ppg ?? 0
      if (gp < 58 || ppg < 24 + lift) return false
      const u = clamp(seeded(`${c.seed}-scoring-${s.year}`)(), 0.001, 0.999)
      return ppg > 28.5 + lift + Math.log(u / (1 - u))
    },
    // in the bracket (a top-10 seed) on a near-.500 record (40-42 and up): no 30-win team gets in
    made: f => (f.playoffRounds?.length ?? 0) > 0 && (f.wins ?? 0) >= 40,
    rounds: ['First Round', 'Conference Semifinals', 'Conference Finals', 'NBA Finals'], final: 'NBA Finals', series: true,
    lineKeys: ['pts', 'reb', 'ast'],
    // (injScale 2026-11-08: 26/82, was 17/82: an NBA season costs a rotation player about six games, not four;
    // injSerious: one injury in twenty ends the season, not one in twelve as in football)
    step: 10, gameWord: 'GAME', snaps: 'minutes', injScale: 26 / 82, injSerious: 0.05, moneyWord: 'points',
    // [what, games out (low, high), how often]. Only the season-enders list ends a season
    injuries: [['ankle sprain', 2, 10, 6], ['knee soreness', 2, 6, 4], ['hamstring strain', 5, 15, 3], ['concussion', 1, 5, 2], ['back spasms', 2, 6, 3], ['wrist sprain', 3, 10, 2], ['calf strain', 6, 16, 2], ['plantar fasciitis', 4, 14, 1.5], ['MCL sprain', 8, 20, 1], ['fractured hand', 12, 25, 0.8]],
    seasonEnders: ['torn ACL', 'ruptured Achilles', 'torn meniscus'],
    money: { guard: [2, 55], big: [2, 52] },
    moneyOf: c => SPORT.bucket.money[c.pos],
    primeNote: pos => { const S = SPORT.bucket; return `Speed, bounce and size can be trained until ${S.trainUntil() + 1} (the last year at double the cost); finishing, handles, rebounding and defense until ${LADDER.bucket.guard.techAt[1]}, the shot and the head for good. ${fadeNote('bucket', pos ?? 'guard')} Big injuries and a fragile body can cost him a grade.` },
  },
}
// (an old era's MVP vote: the real winner's case is this far ahead of his line, the voters' notice of the day)
// (the floor: a season this good on a winner beats a year that was won on the boards and the defense, Unseld's 1969,
// Reed's 1970, Cowens's 1973, Walton's 1978. 2026-12-16: was 48, which a 98 guard's 25-9-8 on 58 wins (about 44) never
// reached: a great build went 15 seasons in the 60s and 70s without an MVP. The great years stay out of reach: Wilt's
// 1966-68, Kareem's 1971-72, Jordan's 1996)
const HOOP_REAL_EDGE = 2, HOOP_REAL_FLOOR = 42
// (basketball's All-Star / All-NBA vote: see SPORT.bucket.proBowl)
// (an imported league: read against its own bar, lib/era.js customHoopBars; today's and an old era's: as it always was)
const barsFor = c => (c?.era ? customHoopBars(sportOf(c)) : null)
function hoopVote(pos, s, c) {
  const wins = c?.active?.final?.wins ?? 41
  return (s.ppg ?? 0) + (pos === 'guard' ? (s.apg ?? 0) + 0.7 * (s.rpg ?? 0) : 0.8 * (s.rpg ?? 0) + 0.8 * (s.apg ?? 0)) + 0.15 * (wins - 41) - (barsFor(c)?.vote ?? 0)
}
export const sportOf = c => (c?.era ? eraTableFor(c) ?? eraPending(c.sport) : null) ?? SPORT[c?.sport] ?? SPORT.nfl
// a table by its key: a sport id, or an era season's ('nfl@60s@1971': lib/era.js)
const tableOf = k => (typeof k === 'string' && k.includes('@') ? eraTableOf(k) ?? SPORT[k.split('@')[0]] : SPORT[k])
// the key of a career's table this season (today: its sport id), and of the one its rosters are read from (an era: the
// season coming up, once this one is over). Whatever takes a `sport` and reads a table takes one of these.
export const sportKey = c => sportOf(c).key ?? c?.sport
const rosterKey = c => (c?.era ? eraRosterKey(c) : c?.sport)
// a career in the real league of another time (not an imported roster, which runs on today's rules): its era, else null
const oldEra = c => { const E = c?.era ? sportOf(c).era : null; return E && !E.custom ? E : null }
export const eraHasFor = (c, what) => eraHas(sportOf(c), what)
// the regular season over, in an old era: in or out by that season's own format (two conference winners in 1966, not a
// bubble and tiebreakers), and who took his group if he didn't. { made, text } or null (today, an import)
export function eraSeasonOver(c, wins) {
  const S = sportOf(c)
  if (!oldEra(c)) return null
  let st = null
  try { st = eraStandings(S, c, wins) } catch { return null }
  if (!st) return null
  // (by its full name of that season, which the clean build turns into its town of the day: Baltimore's, never Indianapolis)
  const nick = t => nickOf(S, t)
  const lg = leagueOf(S, c.team), conf = S.teamOf(c.team)?.conf
  const group = lg ? `the ${lg === 'AFL' ? 'younger league' : 'older league'}` : conf && !/^(NFL|NBA|AFL|League)$/i.test(conf) ? `the ${conf}` : 'the league'
  // (only the division or conference winners went on, as in 1966: the one that took his)
  const me = S.teamOf(c.team), divOf = x => `${x.conf}|${x.div}`, divs = new Set(st.rows.map(divOf))
  const winnersOnly = divs.size > 1 && st.seeds.length === divs.size
  if (st.made) return { made: true, text: winnersOnly && me?.div ? `The ${nick(c.team)} win the ${me.div}. Into the playoffs.` : st.seed === 1 ? `The best record in ${group}. Into the playoffs.` : `Into the playoffs: the No. ${st.seed} seed in ${group}.` }
  const won = winnersOnly ? st.rows.find(x => divOf(x) === `${me?.conf}|${me?.div}`) : null
  if (won && me?.div) return { made: false, text: `The ${nick(won.short)} took the ${me.div}, and only the ${/conference/i.test(me.div) ? 'conference' : 'division'} winners play on. No postseason this year.` }
  const cut = st.seeds[st.seeds.length - 1]
  return { made: false, text: cut ? `${group[0].toUpperCase()}${group.slice(1)}'s last spot went to the ${nick(cut.short)}. No postseason this year.` : 'No postseason this year.' }
}
// THE CLUB'S RECORD IN A BOOKED SEASON. A season keeps his own record (s.wins, s.losses: what the voters and his legacy
// read). Traded at the deadline, that is two clubs' games; the row beside the new club's mark shows that club's record
// (its games before he got there, then his: s.from.teamWins), the way a standings line would.
export const seasonRecord = s => (s?.from?.teamWins != null ? { wins: s.from.teamWins, losses: s.from.teamLosses ?? 0 } : { wins: s?.wins ?? 0, losses: s?.losses ?? 0 })
// an award by the name it had that season (an old era's two-league years), or null: the screens' own word
export const awardLabel = (c, A, s = null) => (s ? (A === 'MVP' ? s.mvpAs ?? null : null) : oldEra(c) ? eraAward(sportOf(c), c.team, A) : null)
// the analytics page (lib/careerStats.js), an old era's season graded against its own league
// (an imported basketball league: today's bars, the 3-point ones at the league's own 3P%, lib/era.js customHoopEnv)
const customLens = c => { const env = c?.era ? customHoopEnv(sportOf(c)) : null; return env && env.tp !== 1 ? { of: key => (key === 'three' ? env.tp : 1), say: t => t } : null }
const lensAt = (c, s) => { if (!oldEra(c)) return customLens(c); const T = eraTableFor({ ...c, season: s?.season ?? c.season, phase: 'season' }); return T?.era && !T.era.custom ? eraLens(T) : null }
export const analyticsFor = (c, s) => seasonAnalytics(c.pos, s, lensAt(c, s))
export const bestsFor = c => careerBests(c.pos, c.seasons, oldEra(c) || customLens(c) ? s => lensAt(c, s) : null)
// a club's code as it is printed (an old era: the code of the day, lib/era.js eraCode; today: the code itself)
export const clubCode = (c, short) => (c?.era ? eraCode(sportOf(c), short) : short)
export const isEraClubName = isEraClub
export const eraWx = c => (c?.era ? eraSimLay(sportOf(c))?.wx ?? null : null)
export const eraLabel = c => (c?.era ? sportOf(c).era ?? null : null)   // (the screens: { id, season, year, custom, name })
export const isOldEraCareer = c => !!oldEra(c)
// merged lookups (position keys never collide between the sports)
export const CAREER_POS = SPORT.nfl.positions
export const OFFENSE_POS = CAREER_POS     // (older name)
export const POS_LABEL = { ...SPORT.nfl.label, ...SPORT.bucket.label }
export const POS_NAME = { ...SPORT.nfl.posName, ...SPORT.bucket.posName }
export const POS_TYPES = { ...SPORT.nfl.types, ...SPORT.bucket.types }
export const POS_ATTR = { ...SPORT.nfl.attr, ...SPORT.bucket.attr }
export const AWARD_NAME = { ...SPORT.nfl.awardName, ...SPORT.bucket.awardName }
// the award by its full name, and as a counted line ("3 MVPS", "2 PROTECTOR OF THE YEAR": that one takes no plural)
export const AWARD_FULL = { MVP: 'Most Valuable Player', OPOY: 'Offensive Player of the Year', DPOY: 'Defensive Player of the Year', PROTECTOR: 'Protector of the Year' }
export const awardWord = (pos, n = 1) => (AWARD_NAME[pos] === 'PROTECTOR' ? 'PROTECTOR OF THE YEAR' : n === 1 ? AWARD_NAME[pos] : `${AWARD_NAME[pos]}S`)
// a season's award as its badge reads: CO- on one he shared (s.shared, bookSeason), "MVP + CO-DPOY"
// (mvpAs: an old era's season, 1966-69: the award by its name in his league, lib/era.js eraAward)
export const awardTitle = s => { const as = n => (n === 'MVP' && s?.mvpAs ? s.mvpAs : n); return s?.shared?.length ? String(s.awardName ?? '').split(' + ').map(n => (s.shared.includes(n) ? `CO-${as(n)}` : as(n))).join(' + ') : s?.mvpAs ? String(s.awardName ?? '').split(' + ').map(as).join(' + ') : s?.awardName ?? '' }
export const STARTERS = { ...SPORT.nfl.starters, ...SPORT.bucket.starters }
export const PO_ROUNDS = SPORT.nfl.rounds
// a build dressed in its team's colours (the model on Career and on home's Career card), and in his own number
// (num: jerseyOf; every chip carries it, since each figure reads the number off a different trait)
// (cap: captainOf, from Career only. Every chip then carries captain: { years } when he wears the C this season and
// false when he doesn't, so the figure draws the career's patch and never a spun real player's captain flag)
// (a Career in another era or on an imported roster: the figure in that club's own colours, the file's, and never a
// kit, a helmet mark or a chest word looked up by its code, which is another club's today: the 1966 Colts are not the
// Ravens. No code on the chips: the art falls back to the colours it is handed)
export const figureBuild = (c, num = null, cap) => {
  if (!c?.era) return inTeamColors(c.build, c.fit, num, cap)
  const b = c.fit ? inTeamColors(c.build, c.fit, num, cap) : c.build
  return b ? Object.fromEntries(Object.entries(b).map(([t, ch]) => [t, ch && typeof ch === 'object' ? { ...ch, team: undefined } : ch])) : b
}
export const inTeamColors = (build, fit, num = null, cap) => (fit ? Object.fromEntries(Object.entries(build).map(([t, ch]) => [t, ch ? { ...ch, teamColor: fit.color, teamColor2: fit.color2, team: fit.short, ...(num != null ? { number: num } : null), ...(cap !== undefined ? { captain: cap?.on ? { years: cap.years } : false } : null) } : ch])) : build)
// The captain's C on his jersey (football). Named in an offseason ('captain' event, dated the season it is for), he
// wears it that season and every season after it on the same team; a move to another team takes it off. years: the
// seasons he has worn it, any team (the patch's stars: one a year, four at most, a gold C past four).
// The season it shows for: the one under way, or in the offseason the one coming (the vote is in, his team is c.team).
export function captainOf(c) {
  const none = { on: false, years: 0 }
  if (!c || (c.sport ?? 'nfl') !== 'nfl') return none
  const named = new Set((c.events ?? []).filter(e => e.id === 'captain').map(e => e.year))
  if (!named.size) return none
  const now = c.phase === 'offseason' ? c.year + 1 : c.year
  // (a played season's record is dated a year on: the season played while c.year was Y says year Y + 1)
  const runs = (c.seasons ?? []).map((s, i) => ({ y: (s.year ?? i + 1) - 1, team: s.team })).filter(s => s.y < now)
  runs.push({ y: now, team: c.team })
  let on = false, years = 0, prev = null
  for (const s of runs) {
    if (named.has(s.y)) on = true
    else if (on && s.team !== prev) on = false
    if (on) years++
    prev = s.team
  }
  return { on, years }
}
export const STAT_LABEL = { retTDs: 'KR TD', passYds: 'PASS YDS', tds: 'TD', ints: 'INT', rating: 'RTG', rushYds: 'RUSH YDS', rushTDs: 'RUSH TD', compPct: 'CMP%', recYds: 'REC YDS', ypc: 'YPC', fumbles: 'FUM', recs: 'REC', drops: 'DROPS', ypr: 'YPR', pbus: 'PD', tackles: 'TKL', pickSixes: 'PICK-6', sacks: 'SCK', tfl: 'TFL', qbHits: 'QB HITS', ff: 'FF', fr: 'FR', safeties: 'SFTY', pds: 'PD', rtgA: 'RTG ALLOWED', ydsA: 'YDS ALLOWED', sacksA: 'SACKS ALLOWED', prs: 'PRESSURES', pancakes: 'PANCAKES', pen: 'PENALTIES', grade: 'GRADE', hitsA: 'QB HITS ALLOWED', starts: 'STARTS', fgm: 'FG', fga: 'FGA', fgPct: 'FG%', long: 'LONG', m50: '50+', a50: '50+ ATT', xpm: 'XP', xpa: 'XPA', points: 'PTS', gw: 'GAME-WINNERS', cost: 'COSTLY MISSES', passGrade: 'PASS GRADE', runGrade: 'RUN GRADE', ppg: 'PPG', rpg: 'RPG', apg: 'APG', spg: 'SPG', bpg: 'BPG', pts: 'PTS', reb: 'REB', ast: 'AST',
  // soccer
  apps: 'APPS', goals: 'G', assists: 'A', xg: 'xG', avgRating: 'RATING', lgGoals: 'LEAGUE G', mins: 'MINS', shots: 'SHOTS', sot: 'ON TARGET', hatTricks: 'HAT-TRICKS', motm: 'MOTM', cupGoals: 'CUP G', euroGoals: 'EUROPE G' }
export const HEADLINE_STATS = { ...SPORT.nfl.headline, ...SPORT.bucket.headline }
// more numbers where there's room (the season wrap, the career totals): a QB's legs
export const EXTRA_STATS = { qb: ['rushYds', 'rushTDs'], db: ['rtgA', 'ydsA'], dl: ['qbHits', 'ff'], lb: ['tfl', 'pds'], ol: ['prs', 'pen'], k: ['m50', 'gw'] }
export const ovrOf = (pos, build, sport = null) => (sport ? tableOf(sport) : sportForPos(pos)).ovr(pos, build) ?? 0
const sportForPos = pos => (SPORT.bucket.positions.includes(pos) ? SPORT.bucket : SPORT.soccer?.positions.includes(pos) ? SPORT.soccer : SPORT.baseball?.positions.includes(pos) ? SPORT.baseball : SPORT.nfl)
const fmtStat = v => (typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(1) : (v ?? 0).toLocaleString())

// ── Save ──────────────────────────────────────────────────────────────────────
// Five career slots per sport (three until 2026-11-11). Slot 0 keeps the original key (careers saved
// before slots land there); the others add a suffix. In the cloud a slot is its own row: sport 'nfl',
// 'nfl#1', 'nfl#2', … (same table, no schema change). A client from before this shows the first three
// only; it never touches the other two.
// A sum of money as the screens print it. The engine keeps every deal in today's dollars, in millions ("$9.5M");
// an old era's career reads it in that season's dollars ("$45,000"): lib/era.js eraMoney. season: the career's year
// the money is for (a past season's pay: that season's dollars).
export const moneyText = (c, m, season = c?.season) => { const S = sportOf(c); return S.era && !S.era.custom ? eraMoney(S, m, season) : `$${m}M` }
// (a deal's whole value: its years at that season's yearly figure, so the total is always the year times the years)
export const dealTotalText = (c, perYear, years, season = c?.season) => { const S = sportOf(c); return S.era && !S.era.custom ? dollarText(eraDollars(S, perYear, season) * years) : `$${Math.round(perYear * years * 10) / 10}M` }
// (the same for a list of seasons' pay added up, each in its own year's dollars)
export const earningsText = c => { const S = sportOf(c); if (!S.era || S.era.custom) return `$${c.earnings ?? 0}M`; const paid = (c.seasons ?? []).reduce((s, x) => s + (x.pay != null ? eraDollars(S, x.pay, x.season) : 0), 0); return dollarText(paid) }
export const CAREER_SLOTS = 5
const key = (sport, uid, slot = 0) => `bap_career_${sport}_${uid || 'guest'}${slot ? `_s${slot}` : ''}`
export const cloudSport = (sport, slot = 0) => (slot ? `${sport}#${slot}` : sport)
const histKey = sport => `bap_career_hist_${sport}`
const validCareer = c => !!(c && c.v === CAREER_V && c.pos)
export function loadCareer(sport, uid, slot = 0) {
  try { const c = JSON.parse(localStorage.getItem(key(sport, uid, slot))); return validCareer(c) ? opened({ ...c, slot }) : null } catch { return null }
}
// ── A save from another version of the game (2026-11-10) ─────────────────────
// Football's league is kept as { coach, off, def } a team. Since 9 Nov the ratings come from the roster and
// the staff (coach); a client from before that (a tab left open, an app build) reads off and def, and a save
// that carried only coach gave it NaN for both sides of the ball: every game of the season it started had
// no score and was a loss (the stat lines and the schedule were fine). Three things put it right:
//   driftLeague writes off and def again beside coach, so an older client finds its numbers;
//   healLeague gives them to a save that lacks them (0: the team's own rating);
//   healSeason replays a season that was started on those ratings.
const isNum = Number.isFinite
function healLeague(c) {
  const lg = c?.league
  if (c?.sport !== 'nfl' || !lg || typeof lg !== 'object') return c
  let fixed = null
  for (const [k, v] of Object.entries(lg)) {
    const e = v && typeof v === 'object' ? v : {}
    if (isNum(e.off) && isNum(e.def)) continue
    (fixed ??= { ...lg })[k] = { ...e, off: isNum(e.off) ? e.off : 0, def: isNum(e.def) ? e.def : 0 }
  }
  return fixed ? { ...c, league: fixed } : c
}
// a football season under way whose team has no ratings, or whose games have no scores (never the playoffs:
// a season like that can't reach them)
function brokenSeason(c) {
  const a = c?.active
  if (c?.sport !== 'nfl' || c.phase !== 'season' || !a || a.po || a.final) return false
  const games = a.snap?.games ?? a.base?.games
  if (!Array.isArray(games) || !games.length) return false
  return (!!c.simTeam && (!isNum(c.simTeam.off) || !isNum(c.simTeam.def))) || games.some(g => !isNum(g?.mySc) || !isNum(g?.oppSc))
}
// The season starts over from its first game on the team as it really rates, with a line in the feed that
// says so. Everything before it stays: the seasons played, the contract, the roster, the build (a bye-week
// gain included). The injuries of the lost games go with them.
function healSeason(c) {
  if (!brokenSeason(c)) return c
  try {
    const yr = c.year + 1
    const [n] = startSeason({ ...c, phase: 'preseason', active: null, simTeam: null, goals: [], injuries: (c.injuries ?? []).filter(i => i.year !== yr) })
    if (brokenSeason(n)) return c
    return { ...n, active: { ...n.active, feed: [...n.active.feed, { k: 0, note: 'This season’s games were saved without scores. It starts over from Week 1.', noteKind: 'SEASON RESTARTED' }] } }
  } catch { return c }
}
// What a save is when it's opened: real ages (realAges), then put right. A replayed season is kept at once
// (here and in the cloud), so every screen that opens the career sees the same one.
// (an offensive lineman is never the Super Bowl MVP: a season booked before 2026-11-11 that named him one loses it)
const noLineFmvp = c => (c?.pos === 'ol' && Array.isArray(c.seasons) && c.seasons.some(s => s.fmvp) ? { ...c, seasons: c.seasons.map(s => (s.fmvp ? { ...s, fmvp: false } : s)) } : c)
// (a soccer career saved before the nine ratings, 2026-11-16: its build, types and history read with the new keys,
// data/soccer-attrs.js migrateSoccerKeys; the next save writes them)
const ninesOf = c => (c?.sport === 'soccer' && hasOldSoccerKeys(c) ? migrateSoccerKeys(c) : c?.sport === 'baseball' && hasOldBaseballKeys(c) ? migrateBaseballKeys(c) : c)
// (baseball's the same, saved before its nine, 2026-11-28: data/mlb-attrs.js migrateBaseballKeys)
// (a save from before specialties, 2026-11-20: the role its build fits now, written down so it never moves; no grade changes)
const withSpecialty = c => { if (!c || c.specialty || !c.build) return c; const sp = specialtyFor(c.sport ?? 'nfl', c.pos, c.build); return sp ? { ...c, specialty: sp } : c }
// a rating saved blank (owner 12-02: a two-way build's corner page kept the receiver last spun, and his chips went in
// with no DB ratings): it read F, upgrades never moved it, and the defense it fed played no snaps. It becomes a B- (5,
// the game's rating for a man not rated at a trait), and the OVR is worked out again
function healBlanks(c) {
  const b = c?.build
  if (!b || typeof b !== 'object' || c.sport === 'baseball') return c
  const build = fillBlanks(b)
  if (build === b) return c
  const base = c.base && typeof c.base === 'object' ? fillBlanks(c.base) : c.base
  let ovr = c.ovr
  try { const o = ovrOf(c.pos, build, c.sport); if (isNum(o)) ovr = o } catch {}
  return { ...c, build, base, ovr }
}
function fillBlanks(b) {
  const bad = Object.entries(b).filter(([, v]) => v && typeof v === 'object' && !isNum(v.val))
  if (!bad.length) return b
  const out = { ...b }
  for (const [t, v] of bad) out[t] = { ...v, val: 5 }
  return out
}
function opened(c00) {
  // (an era whose file isn't in yet, or an imported roster this device doesn't have: as saved; the screens wait, or say so)
  if (c00?.era && (!careerEraReady(c00) || eraMissing(c00))) { if (!careerEraReady(c00)) ensureCareerEra(c00); return c00 }
  const c0 = healBlanks(ninesOf(c00))
  const c1 = withSpecialty(noLineFmvp(healLeague(realAges(c0))))
  // a basketball career from before spots: the one its build leans to, written down so it never moves (hoopSpot)
  const c = c1.sport === 'bucket' && !HOOP_SPOTS.includes(c1.spot) ? { ...c1, spot: hoopSpot(c1) } : c1
  const n = healSeason(c)
  if (n === c1) return c1
  const s = { ...n, updatedAt: stampAfter(n.updatedAt) }
  try { localStorage.setItem(key(s.sport, s.uid, s.slot ?? 0), JSON.stringify(s)) } catch {}
  queueCloudSave(s)
  return s
}
// Every save stamps `updatedAt` (local and cloud copies are merged by it) and,
// for a signed-in player, queues the cloud copy (lib/careerCloud.js). A save
// that changes nothing (a screen re-saving what it loaded) keeps the old stamp,
// so an untouched copy never looks newer than real progress on another device.
const sameCareer = (a, b) => { try { return JSON.stringify({ ...a, updatedAt: 0 }) === JSON.stringify({ ...b, updatedAt: 0 }) } catch { return false } }
// The stamp only moves forward: past the copy he's playing on (c.updatedAt: the cloud's, when another device played
// last) and the copy on the device. A device whose clock runs behind another's still writes a newer stamp than the save
// it carried on from, so the merge (newer wins) never hands his progress back to the older copy.
const stampAfter = (...at) => Math.max(Date.now(), ...at.map(x => (Number(x) || 0) + 1))
// The browser's storage is full: drop what the game rebuilds or no longer reads, so a save can go in. Only that: the
// remote config (fetched again), the daily Salary Cap's shuffles, scouting and plays for days older than its ten-day
// archive. Never a save, a build, a setting or a lock.
const DAY_KEY = /^(?:qbsal|sal|soc_sal|bb_sal)_(?:play|shuffled|scouted)_.*?(\d{4}-\d{2}-\d{2})$/
export function freeCareerSpace() {
  let freed = 0
  try {
    const old = Date.now() - 14 * 864e5
    const drop = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i), m = k && DAY_KEY.exec(k)
      if (k === 'bap_app_config' || (m && Date.parse(m[1]) < old)) drop.push(k)
    }
    for (const k of drop) { freed += (localStorage.getItem(k) ?? '').length; localStorage.removeItem(k) }
  } catch {}
  return freed
}
// Which slot he played last (Home's career card and a reload open that one, not slot 0)
const lastKey = (sport, uid) => `bap_career_last_${sport}_${uid || 'guest'}`
export function lastCareerSlot(sport, uid) {
  try { const n = Number(localStorage.getItem(lastKey(sport, uid))); return Number.isInteger(n) && n > 0 && n < CAREER_SLOTS && localStorage.getItem(key(sport, uid, n)) ? n : 0 } catch { return 0 }
}
// true: saved (or nothing to save). false: this device couldn't keep it (its storage is full even after freeing what
// can go); the screen says so and tries again. Signed in, the account's copy is sent either way, so nothing is lost there.
export function saveCareer(c) {
  if (!c) return true
  const slot = c.slot ?? 0
  let prev = null
  try { prev = loadCareer(c.sport, c.uid, slot) } catch {}
  if (prev && prev.updatedAt && sameCareer(prev, { ...c, slot })) return true
  const s = { ...c, slot, updatedAt: stampAfter(c.updatedAt, prev?.updatedAt) }
  let ok = false, text = null
  try { text = JSON.stringify(s) } catch {}
  if (text) {
    try { localStorage.setItem(key(c.sport, c.uid, slot), text); ok = true } catch {}
    if (!ok && freeCareerSpace() > 0) { try { localStorage.setItem(key(c.sport, c.uid, slot), text); ok = true } catch {} }
  }
  try { localStorage.setItem(lastKey(c.sport, c.uid), String(slot)) } catch {}
  queueCloudSave(s)
  return ok
}
export function clearCareer(sport, uid, slot = 0) { try { localStorage.removeItem(key(sport, uid, slot)) } catch {}; deleteCloudCareer(sport, uid, slot) }
// Signed in: pull the account's cloud copy and keep whichever is newer (by
// `updatedAt`). A guest career moves onto the account on first sign-in when
// the account has none in that slot. Offline / any failure: the local copy stands.
export async function syncCareerFromCloud(sport, uid, slot = 0, had = null) {
  if (!uid) return loadCareer(sport, uid, slot)
  const cloud = had ? had.cloud : await fetchCloudCareer(sport, uid, slot)   // had: the cloud copy already in hand (loadSlots asks for every slot at once)
  const local = loadCareer(sport, uid, slot)   // read after the fetch: it may have moved on meanwhile
  if (cloud === undefined) return local
  const good = validCareer(cloud) && cloud.sport === sport ? { ...cloud, uid, slot } : null
  if (good && (!local || (good.updatedAt || 0) > (local.updatedAt || 0))) {
    try { localStorage.setItem(key(sport, uid, slot), JSON.stringify(good)) } catch {}
    return opened(good)
  }
  if (local) {
    if (!good || (local.updatedAt || 0) > (good.updatedAt || 0)) queueCloudSave(local.updatedAt ? local : { ...local, updatedAt: Date.now() })
    return local
  }
  if (cloud === null) {   // the account has no career in this slot: bring the guest one over
    const guest = loadCareer(sport, null, slot)
    if (guest) {
      const moved = { ...guest, uid, slot, updatedAt: stampAfter(guest.updatedAt) }
      try { localStorage.setItem(key(sport, uid, slot), JSON.stringify(moved)); localStorage.removeItem(key(sport, null, slot)) } catch {}
      queueCloudSave(moved)
      return moved
    }
  }
  return null
}
// Every slot for the career screen: [career | null, …]. One request for the account's cloud copies, not one a slot.
export async function loadSlots(sport, uid) {
  const cloud = uid ? await fetchCloudCareers(sport, uid, CAREER_SLOTS) : undefined
  return Promise.all(Array.from({ length: CAREER_SLOTS }, (_, i) => syncCareerFromCloud(sport, uid, i, uid ? { cloud: cloud?.[i] } : null)))
}
export function pastCareers(sport) { try { const l = JSON.parse(localStorage.getItem(histKey(sport)) || '[]'); return Array.isArray(l) ? l : [] } catch { return [] } }
// PAST CAREERS (owner 12-02): a finished career is kept whole enough to read again after its save is deleted: every
// season (its line, its team, its honors), the career's totals, the legacy and the Hall. The list lives on the device
// (histKey: the newest PAST_KEEP) and, signed in, on the account (careerCloud.js history row), merged by when each ended.
export const PAST_KEEP = 20
const SEASON_HEAVY = ['race', 'adv', 'bestGame', 'goals', 'milestones']
export function archiveOf(c) {
  const L = legacyOf(c), t = careerTotals(c)
  return {
    sport: c.sport, pos: c.pos, name: c.name, ...(c.era ? { era: c.era } : {}), ...(c.twoWay ? { twoWay: true, def: defCareer(c) } : {}), ...(c.sport === 'bucket' ? { spot: hoopSpot(c) } : {}),
    age: c.age, team: c.team, earnings: c.earnings ?? 0, hof: c.hof ?? null, college: c.college?.line ?? null,
    legacy: { score: L.score, tier: L.tier, rank: L.rank, ranked: L.ranked, of: L.of },
    totals: { ...t, stats: t.stats },
    seasons: (c.seasons ?? []).map(s => Object.fromEntries(Object.entries(s).filter(([k]) => !SEASON_HEAVY.includes(k)))),
  }
}
const keepPast = list => {
  const byAt = new Map()
  for (const x of list) if (x?.at && (!byAt.has(x.at) || (x.archive && !byAt.get(x.at).archive))) byAt.set(x.at, x)
  return [...byAt.values()].sort((a, b) => b.at - a.at).slice(0, PAST_KEEP)
}
const writePast = (sport, list) => { try { localStorage.setItem(histKey(sport), JSON.stringify(list)) } catch {} }
export function logCareer(c) {
  if (!c || c.logged) return c
  const L = legacyOf(c), t = careerTotals(c)
  const at = Date.now()
  const entry = { at, pos: c.pos, name: c.name, seasons: c.seasons.length, score: L.score, tier: L.tier, rank: L.rank, ranked: L.ranked, hof: c.hof?.in ?? false, rings: t.rings, awards: t.awards, team: c.team, sandbox: !!c.sandbox, comeback: !!c.unretired, ...(c.twoWay ? { twoWay: true } : {}), ...(c.era ? { era: c.era, from: c.seasons[0]?.season ?? null } : {}), archive: archiveOf(c) }
  // a comeback retiring for good: the line from the first retirement is replaced, not doubled
  const was = c.unretired?.logAt
  const rest = pastCareers(c.sport).filter(x => !(was && x.at === was))
  const list = keepPast([entry, ...rest])
  writePast(c.sport, list)
  if (c.uid) pushCloudHistory(c.sport, c.uid, list, was ? [was] : [])
  return { ...c, logged: true, logAt: at }
}
// The account's past careers and the device's, one list (signed in); careers retired before the archive was kept get
// theirs from a retired save still in a slot (slots: loadSlots'). Returns the list.
export async function syncPastCareers(sport, uid, slots = []) {
  let list = pastCareers(sport), changed = false
  for (const c of slots ?? []) {
    if (!c || c.phase !== 'retired' || !c.seasons?.length) continue
    const line = loggedLine(c)
    if (line && !line.archive) { list = list.map(x => (x.at === line.at ? { ...x, archive: archiveOf(c) } : x)); changed = true }
  }
  const cloud = uid ? await fetchCloudHistory(sport, uid) : undefined
  if (Array.isArray(cloud)) { const merged = keepPast([...list, ...cloud]); changed = changed || merged.length !== cloud.length || merged.some((x, i) => x.at !== cloud[i]?.at || (!!x.archive !== !!cloud[i]?.archive)); list = merged }
  writePast(sport, list)
  if (uid && changed && cloud !== undefined) pushCloudHistory(sport, uid, list)
  return list
}

// the past-careers line a retired career wrote (careers retired before logAt was kept: by name and numbers)
const loggedLine = c => (c.logAt ? pastCareers(c.sport).find(x => x.at === c.logAt) : null)
  ?? pastCareers(c.sport).find(x => x.name === c.name && x.pos === c.pos && x.seasons === c.seasons.length && x.score === legacyOf(c).score) ?? null

// ── Teams: the real roster around you, and how it moves year to year ─────────
// OVR → the 0–11 grade scale (F … S) the rest of the game uses
export const ovrGradeVal = ovr => clamp((ovr - 60) / 3.5, 0, 11)
export const gradeOfOvr = ovr => valToGrade(ovrGradeVal(ovr))
export const gradeOf = v => valToGrade(clamp(v, 0, 11))
const hashN = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) }
// ── Basketball's spots ────────────────────────────────────────────────────────
// A basketball career plays one of the five spots (PG, SG, SF, PF, C), picked when the career began (c.spot: a PG,
// SG or SF built as a guard, a PF or C as a big) and changed only when he takes the coach up on a move (spotMove).
// His depth chart is the men at his spot on that roster, one starts, the way a lineman's is. A save from before
// spots takes the one its first build leans to (lib/hoopSpot.js), and opened() writes it down so it never moves.
// (2026-11-14: the rooms were only guards and bigs, three and two starting, and nothing said which spot he played;
// College Basketball read it off his boosted ratings, and most guards came out SF.)
export const hoopSpot = c => (HOOP_SPOTS.includes(c?.spot) ? c.spot : leanSpot(c?.base ?? c?.build, c?.pos))
// a teammate's spot: on the player (a pick's), else his real position in the NBA data, else one of his group's by his name
const HOOP_SPOT_OF = Object.fromEntries([...NBA_GUARD_PLAYERS, ...NBA_BIG_PLAYERS].filter(p => HOOP_SPOTS.includes(p.position)).map(p => [p.name, p.position]))
export function hoopSpotOf(p) {
  const s = String(p?.slot ?? '').toUpperCase()
  if (HOOP_SPOTS.includes(s)) return s
  if (HOOP_SPOT_OF[p?.name]) return HOOP_SPOT_OF[p.name]
  const list = hoopSpotsOf(p?.pos)
  return list[hashN(`${p?.name}-spot`) % list.length]
}
// a basketball pick goes where his room is short: the group's spot with the fewest men
const shortHoop = (list, g) => { const n = sp => list.filter(p => hoopSpotOf(p) === sp).length; return hoopSpotsOf(g).reduce((a, b) => (n(b) < n(a) ? b : a)) }
const hoopRoom = ro => [...(ro?.guard ?? []), ...(ro?.big ?? [])]
// A saved roster missing a whole group: that team's real group for the year this career is in
function withGroups(c, ro, short) {
  const S = sportOf(c)
  const missing = S.groups.filter(g => !Array.isArray(ro[g]))
  if (!missing.length) return { ...ro }
  const made = makeRoster(short, rosterKey(c), rosterYrs(c), outOf(c, short))
  return { ...ro, ...Object.fromEntries(missing.map(g => [g, made[g]])) }
}
// Real ages: the birth year against the season (yrs = seasons past the first)
const born = (sport, name) => { const S = tableOf(sport); return S?.born ? S.born(name) : S?.x?.born ? S.x.born(name) : BIRTH[sport === 'bucket' ? 'bucket' : 'nfl'][name] }   // (S.born: an era season's or an imported roster's own ages)
const ageOf = (sport, name, yrs = 0) => (born(sport, name) ? FIRST_SEASON - born(sport, name) : 23 + (hashN(name) % 6)) + yrs
// how long a position lasts: gone at the cap, maybe gone in the two years before it
const RETIRE_AT = { qb: 41, rb: 33, wr: 35, te: 35, ol: 36, k: 44, db: 35, dl: 35, lb: 35, guard: 38, big: 38, st: 36 }
// a real player too old to be on a team this many seasons on (room: years short of the cap that already count). Year one is today's league as it is.
const pastCap = (sport, g, name, yrs, room = 0) => yrs > 0 && ageOf(sport, name, yrs) >= RETIRE_AT[g] - room
// how many seasons past the first a roster is for (in the offseason, the one coming up)
// (an old era: 0, always. Each season's roster is that season's real one, read off its own table: rosterKey)
const rosterYrs = c => (oldEra(c) ? 0 : Math.max(0, (c.season ?? FIRST_SEASON) + (c.phase === 'offseason' ? 1 : 0) - FIRST_SEASON))
const man = (S, pos, p, yrs = 0) => ({ name: p.name, pos, ovr: S.realOvr(pos, p), age: ageOf(S.key ?? S.id, p.name, yrs), photo: p.headshot ? nflHeadshot(p.headshot) : S.photo(p.name), slot: p.pos ?? p.subpos ?? (S.era ? p.position : null) ?? null, from: p.team, ...(pos === 'dl' || pos === 'lb' ? { height: p.height, weight: p.weight, size: p.attrs?.size } : {}), ...(p.gp != null ? { gp: p.gp } : {}) })
const byOvr = (a, b) => b.ovr - a.ovr
// (an empty room, or one whose men have no overall on record, grades as an average one: never NaN)
const avgOvr = list => { const v = list.map(p => p?.ovr).filter(Number.isFinite); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 72 }
// A team's real roster (the depth the lineup needs, the five starting linemen in football)
// A career saved before real ages: the real players on the roster get theirs
function realAges(c0) {
  // (a sport still loading, soccer: as saved; its module asks for it, and the screens wait for it)
  if (c0?.sport && !sportReady(c0.sport)) { ensureSport(c0.sport); return c0 }
  // (an era still loading: the same. An old era's rosters are the real ones each season: nothing here to put right)
  if (c0?.era && !careerEraReady(c0)) { ensureCareerEra(c0); return c0 }
  if (c0?.era && (eraMissing(c0) || oldEra(c0))) return c0
  if (!c0?.roster) return c0
  // a deal run past its end in an older save (it showed -1 years): never below 0, and a season under way is on a one-year deal
  const left = c0.contract?.left
  const c = left == null || left > 0 ? c0 : { ...c0, contract: { ...c0.contract, left: c0.phase === 'preseason' || c0.phase === 'season' ? 1 : 0 } }
  const yrs = rosterYrs(c)
  const S = sportOf(c)
  // a group this save has never heard of (a career from before the line was in the game): the team's real one, years on
  const ro = c.team ? withGroups(c, c.roster, c.team) : { ...c.roster }
  for (const g of S.groups) if (Array.isArray(ro[g])) ro[g] = ro[g].map(p => (born(sportKey(c), p.name) && !p.rookie ? { ...p, age: ageOf(sportKey(c), p.name, yrs) } : p))
  // a real man an older save has in two rooms (Banchero a guard and a big): only in his own (homeGroup); a starting spot
  // that leaves empty is filled below
  for (const g of S.groups) if (Array.isArray(ro[g]) && S.groups.length > 1) {
    const other = new Set(S.groups.filter(x => x !== g).flatMap(x => (Array.isArray(ro[x]) ? ro[x] : []).map(p => p.name)))
    if (ro[g].some(p => !p.rookie && other.has(p.name) && homeGroup(S, p.name, g) !== g)) ro[g] = ro[g].filter(p => p.rookie || !other.has(p.name) || homeGroup(S, p.name, g) === g)
  }
  // a real player an older save still has past his position's cap (a deadline deal for a 50-year-old): a draft pick has his spot
  const r = seeded(`${c.seed}-fill-${c.year}`)
  let replaced = false
  for (const g of S.groups) {
    if (!Array.isArray(ro[g]) || !ro[g].some(p => born(sportKey(c), p.name) && !p.rookie && pastCap(sportKey(c), g, p.name, yrs))) continue
    replaced = true
    const taken = new Set([...rosterNames(ro), c.name].filter(Boolean))
    ro[g] = ro[g].map(p => (born(sportKey(c), p.name) && !p.rookie && pastCap(sportKey(c), g, p.name, yrs) ? genPick(r, g, g === 'db' ? spotOf(p) : g === 'dl' ? dlSpotOf(p) : p.slot, taken) : p))
  }
  // a starting spot left empty by an older save (a veteran dropped too early): a rookie fills it
  for (const g of S.groups) {
    const slots = S.slots[g]; if (!slots || !Array.isArray(ro[g])) continue
    const missing = slots.filter(sl => !ro[g].some(p => p.slot === sl))
    if (!missing.length) continue
    const names = new Set([...rosterNames(ro), c.name].filter(Boolean))
    const add = missing.map(sl => ({ name: freshName(r, names, g), pos: g, ovr: clamp(Math.round(74 + (r() - 0.5) * 10), 64, 84), age: 22 + Math.floor(r() * 4), photo: null, slot: sl, rookie: true }))
    const all = [...ro[g], ...add]
    ro[g] = slots.map(sl => all.find(p => p.slot === sl)).filter(Boolean).concat(all.filter(p => !slots.includes(p.slot))).slice(0, S.keep[g])
  }
  const next = { ...c, roster: ro }
  return replaced && c.team && c.fit ? { ...next, fit: fitFor(next) } : next
}
// Years into a career the league has lived those years: every season each
// player is a year older and better or worse for it (the young ones grow, the
// old ones fade), the ones at the end retire, and their spots go to draft picks
// who develop the same way. Seeded by team, so a roster for year N always
// comes out the same, and year N+1 follows from it.
// A year's change by age, one roll 0-1: the young climb, the prime holds, the thirties slide
const ageStep = (age, x) => (age <= 24 ? 1 + Math.floor(x * 4) : age <= 27 ? Math.floor(x * 3) : age <= 30 ? Math.floor(x * 3) - 1 : age <= 32 ? Math.floor(x * 3) - 2 : -1 - Math.floor(x * 4))
// a made-up pick climbs normally to about 82, slowly after that, and tops out at 90 (they were all turning into 95s)
const grownOvr = (p, step) => (p.rookie && step > 0 && p.ovr >= 82 ? Math.max(p.ovr, Math.min(90, p.ovr + Math.ceil(step / 3))) : p.ovr + step)
// a pick who'll grow into the job: about 73 at 21-22, a starter by 25, now and then a star
const genPick = (r, g, slot, taken) => withBody({ name: freshName(r, taken, g), pos: g, ovr: clamp(Math.round(73 + (r() + r() + r() - 1.5) * 12), 58, 88), age: 21 + Math.floor(r() * 2), photo: null, slot, rookie: true })
// a made-up lineman's body, fixed by his name (no dice, so nobody else's rolls move): a real edge's or a
// real tackle's height and weight, and the size grade those give (the same one the real players carry)
const withBody = p => {
  if (p.pos === 'lb') {   // a made-up linebacker: 6'0" to 6'4", 225 to 254, the same size grade the real ones carry
    const h = hashN(`${p.name}-body`), height = 72 + h % 5, weight = 225 + (h >> 3) % 30
    return { ...p, height, weight, size: lbSizeGrade(height, weight) }
  }
  if (p.pos !== 'dl') return p
  const h = hashN(`${p.name}-body`), dt = dlSpotOf(p) === 'dt'
  const height = (dt ? 73 : 74) + h % 6, weight = dt ? 290 + (h >> 3) % 46 : 245 + (h >> 3) % 36
  return { ...p, height, weight, size: dlSizeGrade(height, weight, dt ? 'dt' : 'edge') }
}
// a made-up name no one on the roster already has (two picks could share one)
// every name on a roster, all its rooms
const rosterNames = ro => Object.values(ro ?? {}).filter(Array.isArray).flat().map(p => p?.name).filter(Boolean)
function freshName(r, taken = null, g = null) {
  const nameOf = NAMERS[g] ?? (rr => rookieName(rr, g))   // (a made-up footballer sounds like one: soccer's registers its own)
  let n = nameOf(r)
  for (let i = 0; taken && taken.has(n) && i < 25; i++) n = nameOf(r)
  taken?.add(n)
  return n
}
// a DB pick goes where the room is short: a corner or a safety (one with no spot counted as a
// corner, so over the years the safeties retired and the safety spots went empty)
const shortSpot = list => { const s = list.filter(p => spotOf(p) === 's').length; return s < list.length - s ? 's' : 'cb' }
// the same for a line: an edge or a tackle, whichever the room is short of
const shortLine = list => { const dt = list.filter(p => dlSpotOf(p) === 'dt').length; return dt < list.length - dt ? 'dt' : 'edge' }
// who a line keeps: the two best at each spot first (two ends and two tackles always start), then the best of the rest
function keepLine(list, n) {
  const sorted = [...list].sort(byOvr)
  const sure = new Set(['edge', 'dt'].flatMap(sp => sorted.filter(p => dlSpotOf(p) === sp).slice(0, 2)))
  return sorted.filter(p => sure.has(p)).concat(sorted.filter(p => !sure.has(p))).slice(0, n).sort(byOvr)
}
// Today's starters at a group, worst to best (the real league, year one), and the floor of it (the
// 10th percentile). Years on, a starting job a made-up man fills is a veteran signed or traded for,
// as good as one of these, so the league keeps today's spread. (2026-11-09: every gap went to a
// 21-year-old about 73: in years 8-20 about 12 of 32 starting quarterbacks were under 78, against 7
// today, and one in two seasons had a 90+, against 7. The lines and the secondaries slid the same way,
// a little slower. Now years 3-7 run about 6 / 8 / 11 / 7 elite / good / average / bad, years 8-20 about 5 / 12 / 11 / 4.)
const SPREAD = {}
function spreadOf(S, g) {
  const k = `${S.key ?? S.id}|${g}`
  if (SPREAD[k]) return SPREAD[k]
  const n = S.starters[g] ?? 1
  const v = S.teams.flatMap(t => (S.pool[g] ?? []).filter(p => p.team === t.short).map(p => S.realOvr(g, p)).sort((a, b) => b - a).slice(0, n)).sort((a, b) => a - b)
  return (SPREAD[k] = { v, floor: v[Math.floor(v.length * 0.1)] ?? 72 })
}
// the veteran, drawn by his name (no dice: everyone else's rolls stay as they were): one of today's starters
// give or take 5, a little toward the top (the best of them fade before they're replaced), 24 to 27, no longer a rookie
const vetOf = (S, g, p) => { const { v } = spreadOf(S, g), h = hashN(`${p.name}-vet-${p.slot ?? ''}`); return { ...p, ovr: clamp(v[Math.floor(v.length * ((h % 1000) / 1000) ** 0.9)] + ((h >> 5) % 11) - 5, 60, 97), age: 24 + ((h >> 9) % 4), rookie: false } }
// how many starters a room already has: men at today's floor or better
const startersIn = (S, g, list) => list.filter(p => p.ovr >= spreadOf(S, g).floor).length
// a group's spots filled and in order: an empty starting spot always gets a draft pick, so a lineup never has a hole
// (later: a season on, football: an empty starting job goes to a veteran instead, vetOf)
function placeGroup(S, g, list, r, later = false) {
  const slots = S.slots[g]
  const taken = new Set(list.map(p => p.name))
  const vet = later && S.vets
  for (const sl of slots ?? []) if (!list.some(p => p.slot === sl)) { const p = genPick(r, g, sl, taken); list.push(vet ? vetOf(S, g, p) : p) }
  if (g === 'dl') {
    for (const sp of ['edge', 'dt']) while (list.filter(p => dlSpotOf(p) === sp).length < 2) { const p = genPick(r, g, sp, taken); list.push(vet && startersIn(S, g, list) < S.starters[g] ? vetOf(S, g, p) : p) }
    // (the rest of the room are backups: a made-up pick never comes in ahead of the men already there;
    // years on, a line short of four starters signs a veteran instead)
    while (list.length < S.keep[g]) { const low = Math.min(...list.map(p => p.ovr)), p = genPick(r, g, shortLine(list), taken); list.push(vet && startersIn(S, g, list) < S.starters[g] ? vetOf(S, g, p) : { ...p, ovr: Math.max(55, Math.min(p.ovr, low - 1)) }) }
    return keepLine(list, S.keep[g])
  }
  // (soccer: the academy kids fill the forwards' room behind the real ones, never ahead of them)
  if (g === 'st') { while (list.length < S.keep[g]) { const low = list.length ? Math.min(...list.map(p => p.ovr)) : 80, p = genPick(r, g, null, taken); list.push({ ...p, age: 18 + (p.age - 21) * 2, ovr: Math.max(60, Math.min(p.ovr, low - 2)) }) } }
  // (a registered sport fills its own rooms: baseball's bench and bullpen, lib/careerBaseball.js)
  if (S.fill?.[g]) return S.fill[g](list, slot => genPick(r, g, slot, taken), S.keep[g])
  while (list.length < S.keep[g]) { const p = genPick(r, g, g === 'db' ? shortSpot(list) : S.isBucket ? shortHoop(list, g) : null, taken); list.push(vet && startersIn(S, g, list) < S.starters[g] ? vetOf(S, g, p) : p) }
  return slots ? slots.map(s => list.find(p => p.slot === s)).filter(Boolean).concat(list.filter(p => !slots.includes(p.slot)).sort(byOvr)).slice(0, S.keep[g]) : list.sort(byOvr).slice(0, S.keep[g])
}
// a group one season on: older, better or worse for it, the ones at the end retired, the gaps drafted
// (football: a man past 30 who's fallen well under today's starters is let go, the way a team moves on from him)
const ageGroup = (S, g, list, r) => placeGroup(S, g, list
  .map(p => ({ ...p, age: p.age + 1, ovr: clamp(grownOvr(p, ageStep(p.age + 1, r())), 55, 99) }))
  .filter(p => p.age < RETIRE_AT[g] && !(p.age >= RETIRE_AT[g] - 2 && r() < 0.35))
  .filter(p => !S.vets || !(p.age >= 31 && p.ovr < spreadOf(S, g).floor - 5)), r, true)
export function makeRoster(short, sport = 'nfl', yrs = 0, gone = []) {
  const S = tableOf(sport) ?? SPORT.nfl
  // (an old era: that club's real roster that season, nobody made up and nobody aged: lib/era.js)
  if (S.era && !S.era.custom) return eraRoster(S, short, gone, man, S.id)
  const ro = { team: short, sport }
  const r = seeded(`${short}-${sport}-fill`)
  for (const g of S.groups) {
    // year one is today's league as it is (a 36-year-old guard still starts)
    // (a man in two pools, Giannis and Banchero in the guards' and the bigs': on his team once, in his own room: homeGroup)
    let list = placeGroup(S, g, S.pool[g].filter(p => p.team === short && !gone.includes(p.name) && homeGroup(S, p.name, g) === g).map(p => man(S, g, p, 0)), r)
    for (let y = 1; y <= yrs; y++) list = ageGroup(S, g, list, r)
    ro[g] = list
  }
  return ro
}
// The room a real man is in when the data lists him in more than one (the guards' and the bigs' pools both have a few
// forwards for the build spins): a PF or a C in any of them is a big, anyone else stays in the first (owner rule:
// PG/SG/SF guards, PF/C bigs). A man in one pool: that one. (owner 11-29: Banchero was on Orlando twice)
const HOME = new Map()
function homeGroup(S, name, g) {
  const k = `${S.key ?? S.id}|${name}`
  if (!HOME.has(k)) {
    const ins = S.groups.filter(x => S.pool[x]?.some(p => p.name === name))
    HOME.set(k, ins.length < 2 ? (ins[0] ?? g) : ins.includes('big') && ins.some(x => S.pool[x].some(p => p.name === name && /^(PF|C)$/.test(p.position ?? ''))) ? 'big' : ins[0])
  }
  return HOME.get(k)
}
// A team you played for, as you left it (c.kept[short] = { roster, yrs }), carried forward to now:
// coming back years later finds the same people, older, not a roster made fresh
function keptRoster(c, short) {
  const k = c.kept?.[short]
  if (!k?.roster || k.roster.team !== short) return null
  const S = sportOf(c), years = rosterYrs(c) - k.yrs
  if (years <= 0) return withGroups(c, k.roster, short)
  const r = seeded(`${c.seed}-back-${short}-${k.yrs}`)
  const ro = { team: short, sport: k.roster.sport ?? c.sport }
  for (const g of S.groups) { let list = [...(k.roster[g] ?? [])]; for (let y = 0; y < years; y++) list = ageGroup(S, g, list, r); ro[g] = list }
  return ro
}
// leaving c.team: its roster is kept for the day you come back
const keepRoster = c => (c.team && c.roster?.team === c.team ? { ...(c.kept ?? {}), [c.team]: { roster: c.roster, yrs: rosterYrs(c) } } : c.kept)
// a team's roster as this career sees it: years older, and without anyone who's retired
// who's gone from a team's real roster: the retired, and anyone the front office dealt for (he's on the career's team now)
// (and anyone on a roster this career holds for another team: his own team's, or one he played for and left. A real man
// his team signed in free agency was still on his old club's roster too, 2026-12-11, a player: "Wemby is both on my team
// and still on the Spurs", and twice on the Defensive Player ballot)
const heldElsewhere = (c, short) => [c.roster, ...(oldEra(c) ? [] : Object.values(c.kept ?? {}).map(k => k?.roster))].filter(ro => ro?.team && ro.team !== short).flatMap(rosterNames)
const outOf = (c, short = null) => [...(c.gone ?? []), ...Object.entries(c.dealt ?? {}).filter(([, t]) => t !== short).map(([n]) => n), ...heldElsewhere(c, short)]
const rosterOf = (c, short) => (oldEra(c) ? null : keptRoster(c, short)) ?? makeRoster(short, rosterKey(c), rosterYrs(c), outOf(c, short))
const rosterFor = (c, short = c.team) => (c.roster?.team === short ? c.roster : rosterOf(c, short))
// The real men in a Key Moment: both teams' starters by group, each with his number, skin, last name and
// speed (-1 to 1 around a B). Whoever isn't in the data (a drafted name years on) gets a steady made-up look.
const CAST_NUM = { qb: [3, 19], rb: [20, 39], wr: [10, 19], te: [80, 89], ol: [60, 79], k: [1, 19], db: [20, 39], dl: [50, 99], lb: [40, 59], guard: [0, 30], big: [10, 55], st: [7, 29] }
const CAST_SKIN = ['#8d5a3b', '#5e3c22', '#7a5030', '#c09060', '#f0c4a0', '#9a6840']
const castData = {}
// (every room in the data, the hidden modes' too: a linebacker stands in the games before LB is a build)
const castIndex = S => (castData[S.key ?? S.id] ??= new Map(Object.keys(S.pool).flatMap(g => (S.pool[g] ?? []).map(p => [p.name, p]))))
// the data's men first, then the career's own draftees: a game never shows a made-up name while a real one is left
const realFirst = (S, list) => { const ix = S.x?.castIndex ?? castIndex(S); return [...list].sort((a, b) => (ix.has(b.name) - ix.has(a.name)) || byOvr(a, b)) }
const hashOf = t => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return Math.abs(h) }
const CATCHERS = new Set(['wr', 'te', 'rb'])
function castMan(S, g, p) {
  const raw = (S.x?.castIndex ?? castIndex(S)).get(p.name), h = hashOf(p.name), [lo, hi] = CAST_NUM[g] ?? [10, 99]
  // his last name: the data's short name if it is one (St. Brown), never a nickname (LUKA)
  const short = (raw?.short ?? '').replace(/^[A-Z]\.\s*/, '')
  const words = p.name.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, '').split(' ')
  const last = short && p.name.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, '').endsWith(short) ? short : words[words.length - 1]
  return {
    name: last.toUpperCase(), number: raw?.number ?? lo + h % (hi - lo + 1), skin: raw?.skin ?? CAST_SKIN[h % CAST_SKIN.length],
    speed: Math.max(-1, Math.min(1, ((raw?.attrs?.speed ?? raw?.attrs?.pace ?? 6) - 6) / 5)),
    // (a man who catches it: how he does with a defender on him, -1 to 1 around a B. His hands first, then his body
    // control (a tight end's strength) and his size. The throwing games' contested balls read it: lib/mg/throw.js)
    ...(CATCHERS.has(g) && raw?.attrs?.hands != null ? { ball: Math.max(-1, Math.min(1, (raw.attrs.hands * 0.5 + (raw.attrs.bodyControl ?? raw.attrs.strength ?? raw.attrs.hands) * 0.3 + (raw.attrs.size ?? raw.attrs.hands) * 0.2 - 6) / 5)) } : null),
    // (and what he does with it after: a receiver's after-catch grade, a back's elusiveness, 0-11. Whether he makes the
    // first man miss in the throwing games: lib/mg/throw.js)
    ...(CATCHERS.has(g) && (raw?.attrs?.afterCatch ?? raw?.attrs?.elusiveness) != null ? { yac: raw.attrs.afterCatch ?? raw.attrs.elusiveness } : null),
    // (a ballplayer: his side of the plate, his arm, his grades and his spot, so the at-bat faces his real arsenal and
    // the pitcher works a real hitter's zones: lib/mg/atbat.js, pitch.js)
    ...(raw?.throws ? { bats: raw.bats, throws: raw.throws, attrs: raw.attrs, role: raw.role } : null),
  }
}
function castTeam(c, S, short) {
  const ro = rosterFor(c, short), out = {}
  for (const g of S.groups) out[g] = realFirst(S, (ro?.[g] ?? []).filter(p => p.name !== c.name)).slice(0, (S.starters[g] ?? 1) + 2).map(p => castMan(S, g, p))
  // (soccer: the men around the No. 9 too, the club's wingers and midfielders: real ones, from the data)
  if (S.x?.castMates) out.mates = S.x.castMates(short).map(p => ({ ...castMan(S, 'st', p), role: p.role ?? null }))
  // the line stands in its real order, left tackle to right tackle: the games read it by spot
  if (S.slots?.ol && ro?.ol) {
    const left = realFirst(S, ro.ol.filter(p => p.name !== c.name))
    const raw = n => castIndex(S).get(n)
    const line = S.slots.ol.map(slot => {
      const i = left.findIndex(p => (p.slot ?? raw(p.name)?.pos ?? raw(p.name)?.subpos) === slot)
      return i >= 0 ? left.splice(i, 1)[0] : null
    })
    out.ol = line.map(p => p ?? left.shift()).filter(Boolean).map(p => castMan(S, 'ol', p))
  }
  // (football, any league with a line: the eleven a side)
  if (S.slots?.ol) out.xi = castXI(c, S, short, ro, out)
  return out
}
// The football games' full eleven a side (xi), every man real: the QB, the back, the receivers, the tight ends and
// the line left to right; the ends, the tackles, the backers, the corners and the safeties, a man or two deep at each
// so a game can show its nickel or a third safety. LB and OL are hidden modes, but their men stand on the field.
// A room run short takes the next man up from the room beside it (a safety plays the corner), only once every
// room's own starters are placed; a spot with nobody left stays empty, never a made-up name.
// Each man: { name (his last name, the tag), last, short (J. ALLEN), number, skin, look: { number, skin } }.
const XI_START = { qb: 1, rb: 1, wr: 3, te: 1, edge: 2, dt: 2, lb: 3, cb: 2, s: 2 }
const XI_DEEP = { qb: 2, rb: 2, wr: 5, te: 2, edge: 3, dt: 3, lb: 4, cb: 3, s: 3 }
const XI_NEXT = { qb: [], rb: ['wr'], wr: ['te', 'rb'], te: ['wr'], edge: ['dt', 'lb'], dt: ['edge'], lb: ['edge', 's'], cb: ['s'], s: ['cb', 'lb'] }
const XI_GROUP = { edge: 'dl', dt: 'dl', cb: 'db', s: 'db' }
const xiMan = (S, g, p) => {
  const m = castMan(S, g, p), first = String(p.name ?? '').trim()[0]
  return { name: m.name, last: m.name, short: first ? `${first.toUpperCase()}. ${m.name}` : m.name, number: m.number, skin: m.skin, look: { number: m.number, skin: m.skin }, ...(m.ball != null ? { ball: m.ball } : null), ...(m.yac != null ? { yac: m.yac } : null) }
}
function castXI(c, S, short, ro, out) {
  const room = list => realFirst(S, (list ?? []).filter(p => p.name !== c.name))
  const dbs = room(ro?.db), dls = room(ro?.dl)
  const gone = ro?.lb ? [] : outOf(c, short)
  const all = {
    qb: room(ro?.qb), rb: room(ro?.rb), wr: room(ro?.wr), te: room(ro?.te),
    edge: dls.filter(p => dlSpotOf(p) === 'edge'), dt: dls.filter(p => dlSpotOf(p) === 'dt'),
    // (LB still hidden: the team's room straight from the data, in the owner's order)
    lb: ro?.lb ? room(ro.lb) : (S.pool.lb ?? []).filter(p => p.team === short && p.name !== c.name && !gone.includes(p.name)),
    cb: dbs.filter(p => spotOf(p) === 'cb'), s: dbs.filter(p => spotOf(p) === 's'),
  }
  // the real men (the data's) first, everywhere; a man the career drafted only for a starting spot no real man can fill
  const ix = castIndex(S), real = Object.fromEntries(Object.entries(all).map(([k, l]) => [k, l.filter(p => ix.has(p.name))]))
  // (once on each side of the ball: a two-way man, Travis Hunter, can line up at receiver and at corner)
  const seen = { o: new Set(), d: new Set() }, unit = k => (['qb', 'rb', 'wr', 'te'].includes(k) ? 'o' : 'd')
  const xi = Object.fromEntries(Object.keys(all).map(k => [k, []]))
  const fill = (rooms, k, n, from) => { const sn = seen[unit(k)]; for (const p of rooms[from]) { if (xi[k].length >= n) return; if (!sn.has(p.name)) { sn.add(p.name); xi[k].push({ p, g: XI_GROUP[from] ?? from }) } } }
  for (const k in all) fill(real, k, XI_START[k], k)
  for (const k in all) for (const n of XI_NEXT[k]) fill(real, k, XI_START[k], n)
  for (const k in all) fill(real, k, XI_DEEP[k], k)
  for (const k in all) for (const n of XI_NEXT[k]) fill(real, k, XI_DEEP[k], n)
  for (const k in all) fill(all, k, XI_START[k], k)
  for (const k in xi) xi[k] = xi[k].map(({ p, g }) => xiMan(S, g, p))
  xi.ol = (out.ol ?? []).map(m => ({ ...m, last: m.name, short: m.name, look: { number: m.number, skin: m.skin } }))
  return xi
}
// the shapes the games read: the front four left end to right end; the corners, the safeties, then a nickel and a
// third safety; and the eleven on the field, offense or defense
function xiShape(xi) {
  const at = (k, i) => xi[k]?.[i] ?? null
  xi.dl = [at('edge', 0), at('dt', 0), at('dt', 1), at('edge', 1)]
  // (few teams carry a third safety: the bomb's comes off the bench, a backer or a spare lineman)
  xi.db = [at('cb', 0), at('cb', 1), at('s', 0), at('s', 1), ...[at('cb', 2), at('s', 2), at('lb', 3), at('edge', 2), at('dt', 2)].filter(Boolean).concat(null, null).slice(0, 2)]
  xi.off = [at('qb', 0), at('rb', 0), at('wr', 0), at('wr', 1), at('wr', 2), at('te', 0), ...[0, 1, 2, 3, 4].map(i => at('ol', i))]
  xi.def = [...xi.dl, at('lb', 0), at('lb', 1), at('lb', 2), ...xi.db.slice(0, 4)]
  return xi
}
// the build at his own spot in the eleven: a corner or a safety, an end or a tackle, the line at his slot.
// (two men in one uniform can't wear one number: his is already clear of the real men's (jerseyOf), so a
// made-up teammate on it takes the next free one)
function xiWithMe(c, xi, me) {
  const spot = c.pos === 'db' ? dbSpot(c) : c.pos === 'dl' ? dlSpot(c) : c.pos
  if (!xi[spot]) return xi
  const n = me.number, used = new Set([...Object.values(xi).flat().filter(Boolean).map(m => String(m.number)), String(n)])
  for (const k in xi) xi[k] = yieldNumber(xi[k], n, used)
  const m = { ...me, number: n, last: me.name, short: me.name, look: { number: n, skin: me.skin } }
  if (spot === 'ol') { const at = Math.max(0, OL_SPOTS.indexOf(olSpot(c))), line = [...xi.ol]; line[at] = m; xi.ol = line }
  else xi[spot] = [m, ...xi[spot]]
  return xi
}
// (opp: the other team's short name; a camp plays against its own)
// which rating gives a position its face (the same as its figure)
export const FACE_RATING = { qb: 'processing', rb: 'vision', wr: 'awareness', te: 'awareness', db: 'zoneIQ', dl: 'playRecognition', lb: 'playRecognition', ol: 'blitzPickup', k: 'clutch', guard: 'basketballIQ', big: 'basketballIQ', st: 'heading' }
export function gameCast(c, opp = null, intl = false) {
  const S = sportOf(c)
  // (soccer, for his country: the nations' own men, S.x.castNation)
  const nat = intl && S.x?.castNation ? short => { const n = S.x.castNation(short, c); return { st: n.st.map(p => castMan(S, 'st', p)), mates: n.mates.map(p => ({ ...castMan(S, 'st', p), role: p.role ?? null })) } } : null
  const us = nat ? nat(c.nation) : castTeam(c, S, c.team), them = nat ? nat(opp) : castTeam(c, S, opp ?? c.team)
  const last = String(c.name ?? 'Guest').trim().split(/\s+/).slice(-1)[0].toUpperCase()
  const me = { name: last, number: jerseyOf(c), skin: c.face?.skin ?? c.skin ?? c.build?.[FACE_RATING[c.pos]]?.skinColor ?? c.build?.skin ?? CAST_SKIN[0], ...(c.face ? { face: c.face } : null), speed: Math.max(-1, Math.min(1, ((c.build?.speed?.val ?? c.build?.legs?.val ?? c.build?.pace?.val ?? 6) - 6) / 5)), me: true }
  const used = new Set([...Object.values(us).filter(Array.isArray).flat().filter(Boolean).map(m => String(m.number)), String(me.number)])
  for (const g in us) if (Array.isArray(us[g])) us[g] = yieldNumber(us[g], me.number, used)
  us[c.pos] = [me, ...(us[c.pos] ?? [])]
  if (us.xi) { us.xi = xiShape(xiWithMe(c, us.xi, me)); them.xi = xiShape(them.xi) }
  return { us, them, me }
}
// a teammate wearing his number (a made-up one: the real men's are taken in the picker) moves to the next free one
const yieldNumber = (men, n, used) => men.map(o => {
  if (!o || o.me || String(o.number) !== String(n)) return o
  let x = (Number(o.number) || 0) + 1
  while (used.has(String(x % 100))) x++
  x %= 100; used.add(String(x))
  return { ...o, number: x, ...(o.look ? { look: { ...o.look, number: x } } : null) }
})

// ── The jersey number (c.number): picked after the draft or the signing, and changed in any offseason (the PLAYER
// tab). The league's rules by spot; a number a real teammate wears is his. A career saved before the pick (no
// c.number) wears the one the cast always gave him, moved onto a legal one. After a move his pick goes with him
// while it's free there; if a man on the new team has it he wears the next free one until he picks again
const NFL_NUMS = { qb: [[0, 49], [80, 89]], rb: [[0, 49], [80, 89]], wr: [[0, 49], [80, 89]], te: [[0, 49], [80, 89]], db: [[0, 49]], lb: [[0, 59], [90, 99]], ol: [[50, 79]], k: [[0, 49], [90, 99]], dl: [[50, 79], [90, 99]], edge: [[0, 79], [90, 99]] }
const numSpan = ([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
export function numberRule(c) {
  const S = sportOf(c)
  if (S.isBucket) return { nums: [0, '00', ...numSpan([1, 99])], text: '0 to 99, and 00' }
  if (S.isSoccer) return { nums: numSpan([1, 99]), text: '1 to 99' }
  if (S.isBaseball || !NFL_NUMS[c.pos]) return { nums: numSpan([0, 99]), text: '0 to 99' }
  // (another era: before 1973 a club numbered its men as it liked; 1973 to 2020 the classic ranges)
  const E = oldEra(c)
  if (E && E.season < 1973) return { nums: numSpan([0, 99]), text: '0 to 99' }
  const r = E && E.season <= 2020 ? ({ qb: [[1, 19]], k: [[1, 19]], rb: [[20, 49]], db: [[20, 49]], lb: E.season >= 1984 ? [[50, 59], [90, 99]] : [[50, 59]], ol: [[50, 79]], wr: E.season >= 2004 ? [[10, 19], [80, 89]] : [[80, 89]], te: [[80, 89]], dl: E.season >= 1979 ? [[60, 79], [90, 99]] : [[60, 79]] })[c.pos] : NFL_NUMS[c.pos === 'dl' && dlSpot(c) === 'edge' ? 'edge' : c.pos]
  return { nums: r.flatMap(numSpan), text: r.map(([a, b]) => `${a} to ${b}`).join(' or ') }
}
// His number is his on the team he's settled on (c.numTeam: he picked it there, or wore it there through a season):
// a man who joins later in a signing, a trade or the draft takes another, as real rosters do (2026-12-14, a player:
// "you shouldn't be forced to pick a new number because another player joining the roster has the same number").
// Only a move of his own sends him to the picker. (A career saved before c.numTeam: settled once he's played a season there.)
export const numberHeld = c => c?.number != null && !!c.team && (c.numTeam !== undefined ? c.numTeam === c.team : c.seasons?.at(-1)?.team === c.team)
// at the season's end: the number he wore there is settled on that team (a pick still owed stays owed)
function settleNumber(c) {
  if (!c.team) return {}
  if (c.number == null) return { number: jerseyOf(c), numTeam: c.team }
  return numberHeld(c) || !numberClash(c) ? { numTeam: c.team } : {}
}
// the numbers the real men on a team wear (the data's own): number → his name
// (his own team, his number settled there: a newcomer wearing it isn't counted, he's the one who changes)
export function takenNumbers(c, short = c.team) {
  const out = new Map()
  if (!short) return out
  const S = sportOf(c), ix = S.x?.castIndex ?? castIndex(S), ro = rosterFor(c, short) ?? {}
  const add = p => { const n = ix.get(p?.name)?.number; if (p?.name && p.name !== c.name && n != null && !out.has(String(n))) out.set(String(n), p.name) }
  for (const g of S.groups) (ro[g] ?? []).forEach(add)
  // (LB still hidden: the team's backers straight from the data; soccer: the wingers and midfielders around the No. 9)
  if (S.slots?.ol && !ro.lb) { const gone = outOf(c, short); (S.pool.lb ?? []).filter(p => p.team === short && !gone.includes(p.name)).forEach(add) }
  if (S.x?.castMates) S.x.castMates(short).forEach(add)
  if (short === c.team && numberHeld(c)) out.delete(String(c.number))
  return out
}
// the number he wears: his pick while it's legal and free, else the next free legal one
export function jerseyOf(c, taken = takenNumbers(c)) {
  const { nums } = numberRule(c)
  const want = c.number ?? castMan(sportOf(c), c.pos, { name: c.name ?? 'Guest' }).number
  let i = nums.findIndex(n => String(n) === String(want))
  if (i < 0) i = Math.max(0, nums.findIndex(n => Number(n) >= Number(want)))
  for (let k = 0; k < nums.length; k++) { const n = nums[(i + k) % nums.length]; if (!taken.has(String(n))) return n }
  return nums[i]
}
// his pick, taken on the team he's joined: the teammate who wears it (a quiet line asks him to pick again)
export const numberClash = c => (c.number != null && c.team ? takenNumbers(c).get(String(c.number)) ?? null : null)
// after the draft or the signing, and in the offseason: never mid-season
export const canChangeNumber = c => !!c?.team && (c.phase === 'preseason' || c.phase === 'offseason')
export const setNumber = (c, n) => ({ ...c, number: n, numTeam: c.team ?? null })
// Where you stand at your spot: the group best-first with you in it. Last
// year's starter keeps the job in a tie (+2), a starter guarantee keeps it.
// A DB's spot: a corner or a safety (his build says which); the depth chart is that spot's
export const dbSpot = c => (c.build?.size?.subpos === 's' ? 's' : 'cb')
// (a corner or a safety: on the player, else from the DB data by name, for rosters saved before it was kept)
const DB_SPOT = Object.fromEntries(DBS.map(p => [p.name, p.subpos === 's' ? 's' : 'cb']))
const spotOf = p => (p.slot === 's' || p.slot === 'cb' ? p.slot : DB_SPOT[p.name] ?? 'cb')
// A lineman's spot: an edge or a tackle (his build's Size chip says which, like a DB's); two of each start
export const dlSpot = c => dlBuildSpot(c.build)
export const dlSpotLabel = sp => (sp === 'dt' ? 'DT' : 'EDGE')
// (on the player, from the data's EDGE / DT or a pick's edge / dt; else from the DL data by name)
const DL_SPOT = Object.fromEntries(DLS.map(p => [p.name, p.subpos === 'dt' ? 'dt' : 'edge']))
function dlSpotOf(p) { const s = String(p.slot ?? '').toLowerCase(); return s === 'edge' || s === 'dt' ? s : DL_SPOT[p.name] ?? 'edge' }
// the starting line from a room: two ends and two tackles. With his spot, the three beside him
// (a spot with nobody left borrows the next best man, so a line is never short)
function dlFront(room, spot = null) {
  const sorted = [...room].sort(byOvr)
  const take = (sp, n) => sorted.filter(p => dlSpotOf(p) === sp).slice(0, n)
  const men = [...take('edge', spot === 'edge' ? 1 : 2), ...take('dt', spot === 'dt' ? 1 : 2)]
  const want = spot ? 3 : 4
  for (const p of sorted) if (men.length < want && !men.includes(p)) men.push(p)
  return men
}
// Football's base offense of the day: before 1990 two receivers started (a split end and a flanker, with a tight end and
// two backs: the pro set, then the I); the third receiver was a reserve who came on for passing downs. From the 1990s the
// three-receiver set was an every-down look. (Today's careers: three, as always.)
// A first-round pick's deal before the rookie wage scale (football, 2011): the top of the draft was paid about twice
// what it is now against the league's money (1995: Ki-Jana Carter's $19.2M over seven years, 7% of a $37.1M cap;
// today's first pick about 4%), and in the bidding war of 1965-66 more. Old eras only.
const rookieDeal = (c, S, o) => { const d = S.draft.rookie(o), E = oldEra(c); return E && c.sport === 'nfl' && E.season < 2011 && o <= 32 ? { ...d, perYear: Math.round(d.perYear * 1.8 * 10) / 10 } : d }
export const oldEraSeason = c => oldEra(c)?.season ?? null
export const twoWide = c => c?.sport === 'nfl' && (oldEra(c)?.season ?? 9999) < 1990
const startersAt = (c, S, g) => (g === 'wr' && twoWide(c) ? 2 : S.starters[g])
export function depthChart(c, roster = c.roster ?? (c.team ? rosterOf(c, c.team) : null)) {
  const S = sportOf(c)
  // DBs: only the players at his spot (corners with corners, safeties with safeties), two start; a line the same (edges, tackles)
  const db = c.pos === 'db', dl = c.pos === 'dl', ol = c.pos === 'ol'
  // (a registered sport's own room: baseball's pitchers, a starter with the rotation and a reliever with the bullpen)
  const own = S.x?.depth?.(c) ?? null
  // (basketball: the men at his spot, from both rooms: a guard listed at power forward is a PF's competition)
  const hoop = S.isBucket && !own, mySpot = hoop ? hoopSpot(c) : null
  const group = (hoop ? hoopRoom(roster).filter(p => hoopSpotOf(p) === mySpot) : roster?.[c.pos] ?? []).filter(p => p.name !== c.name && (own ? own.same(p) : db ? spotOf(p) === dbSpot(c) : ol ? olSlotOf(p) === olSpot(c) : !dl || dlSpotOf(p) === dlSpot(c)))
  const me = { name: c.name, pos: c.pos, ovr: c.ovr, age: c.age, you: true, ...(hoop ? { slot: mySpot } : {}) }
  // last year's starter keeps it in a tie; the coaches trust a good name (+1) and doubt a bad one (−1)
  const trust = (c.rep ?? 5) >= 8 ? 1 : (c.rep ?? 5) <= 3 ? -1 : 0
  // (an old era, basketball: a real man who played under half the season that year, hurt or signed late, isn't the one
  // starting at his spot; he's listed behind the healthy men. Football's version is the bench's: eraHurtAhead)
  const gone = p => (hoop && !p.you && p.gp != null && oldEra(c) && p.gp < 0.5 * eraGames(S) ? 30 : 0)
  const edge = p => p.ovr - gone(p) + (p.you ? (c.contract?.starter ? 99 : (c.lastRole === 'Starter' ? 2 : 0) + trust) : 0)
  let all = [...group, me].sort((a, b) => edge(b) - edge(a))
  const b = c.phase === 'season' && c.active?.benched
  if (b && !b.bench && b.weeks < 99 && (c.active.k ?? 0) > b.weeks) {
    const w = b.why
    const back = w?.kind === 'hurt' && w.wks && c.active.k > b.weeks + w.wks   // healthy again: your backup now
    const note = !w || back ? null : w.kind === 'hurt' ? (w.wks ? `INJURED, OUT ${w.wks} WKS` : 'INJURED, OUT FOR THE SEASON') : w.kind === 'traded' ? 'TRADED' : 'BENCHED'
    const him = all.find(p => p.name === b.behind)
    all = all.filter(p => !p.you && !(w?.kind === 'traded' && p === him))
    const at = Math.max(0, him ? all.indexOf(him) : 0)
    if (him && note) all[all.indexOf(him)] = { ...him, out: note }
    all.splice(him && w?.kind !== 'traded' ? at : Math.min(at, all.length), 0, me)
  }
  const idx = all.findIndex(p => p.you)
  const starters = own ? own.starters : db || dl ? 2 : ol || hoop ? 1 : startersAt(c, S, c.pos)
  return { all, idx, starters, starter: idx < starters, ahead: all.slice(0, idx), label: own ? own.label(idx + 1) : hoop ? `${mySpot}${idx + 1}` : ol ? `${olSpot(c)}${idx + 1}` : dl ? `${dlSpotLabel(dlSpot(c))}${idx + 1}` : db ? `${dbSpot(c) === 's' ? 'S' : 'CB'}${idx + 1}` : S.depthLabel(c.pos, idx + 1) }
}
// The starters, you in your spot if you've won it
export function lineup(c, roster = c.roster ?? (c.team ? rosterOf(c, c.team) : null)) {
  const S = sportOf(c)
  const dc = depthChart(c, roster)
  if (S.isBucket && !S.x?.depth) return hoopLineup(c, roster, dc)
  const out = {}
  for (const g of S.groups) out[g] = g === c.pos ? dc.all.slice(0, dc.starters) : (roster?.[g] ?? []).slice(0, startersAt(c, S, g))
  // (the second back: the fullback beside the starter, in the years of the two-back sets)
  if (twoWide(c)) out.fb = (c.pos === 'rb' ? dc.all : roster?.rb ?? []).filter(p => !p.you && !out.rb?.includes(p)).slice(0, 1)   // (never him: a backup back is a backup)
  // DBs: his spot's two starters (him among them if he's won it) and the other spot's two
  // (four different players always: a spot with nobody left at it borrows the next best DB,
  // and a name already shown isn't shown again; older saves can have both)
  if (c.pos === 'db') {
    const mine = dbSpot(c), other = mine === 's' ? 'cb' : 's'
    const seen = new Set()
    const shown = dc.all.filter(p => !seen.has(p.name) && (seen.add(p.name), true)).slice(0, 2).map(p => ({ ...p, slot: p.you ? mine : spotOf(p) }))
    seen.clear(); shown.forEach(p => seen.add(p.name))
    const rest = (roster?.db ?? []).filter(p => p.name !== c.name && !seen.has(p.name) && (seen.add(p.name), true))
    const them = rest.filter(p => spotOf(p) === other).slice(0, 2)
    for (const p of rest) if (them.length < 2 && !them.includes(p)) them.push(p)
    out.db = [...shown, ...them.slice(0, 2).map(p => ({ ...p, slot: other }))]
  }
  // a line: his spot's two starters (him among them if he's won it) and the other spot's two
  if (c.pos === 'dl') {
    const mine = dlSpot(c), other = mine === 'dt' ? 'edge' : 'dt'
    const seen = new Set()
    const shown = dc.all.filter(p => !seen.has(p.name) && (seen.add(p.name), true)).slice(0, 2).map(p => ({ ...p, slot: p.you ? mine : dlSpotOf(p) }))
    seen.clear(); shown.forEach(p => seen.add(p.name))
    const rest = (roster?.dl ?? []).filter(p => p.name !== c.name && !seen.has(p.name) && (seen.add(p.name), true))
    const them = rest.filter(p => dlSpotOf(p) === other).sort(byOvr).slice(0, 2)
    for (const p of rest) if (them.length < 2 && !them.includes(p)) them.push(p)
    out.dl = [...shown, ...them.slice(0, 2).map(p => ({ ...p, slot: other }))]
  }
  // the other unit of a defense, for the full formation: its best two at each spot
  const twoEach = (list, spot, a, b) => {
    const best = (list ?? []).filter(p => p.name !== c.name).sort(byOvr)
    const A = best.filter(p => spot(p) === a).slice(0, 2), B = best.filter(p => spot(p) === b).slice(0, 2)
    for (const p of best) { if (A.includes(p) || B.includes(p)) continue; if (A.length < 2) A.push(p); else if (B.length < 2) B.push(p) }
    return [...A.map(p => ({ ...p, slot: a })), ...B.map(p => ({ ...p, slot: b }))]
  }
  if (c.pos === 'db') out.dl = twoEach(roster?.dl, dlSpotOf, 'edge', 'dt')
  if (c.pos === 'dl') out.db = twoEach(roster?.db, spotOf, 'cb', 's')
  if (c.pos === 'lb') { out.dl = twoEach(roster?.dl, dlSpotOf, 'edge', 'dt'); out.db = twoEach(roster?.db, spotOf, 'cb', 's') }
  if (c.pos === 'ol') {
    const mine = olSpot(c), rest = (roster?.ol ?? []).filter(p => p.name !== c.name && olSlotOf(p) !== mine)
    const left = [...rest].sort(byOvr)
    const line = OL_SPOTS.map(sl => (sl === mine ? (dc.all[0] ? { ...dc.all[0], slot: mine } : null) : (() => { const i = left.findIndex(p => olSlotOf(p) === sl); return i >= 0 ? { ...left.splice(i, 1)[0], slot: sl } : null })()))
    out.ol = line.map((p, i) => p ?? (left.length ? { ...left.shift(), slot: OL_SPOTS[i] } : null)).filter(Boolean)
  }
  // everyone not starting, all positions, best first (basketball's bench)
  const reserves = S.groups.flatMap(g => (g === c.pos ? dc.all : roster?.[g] ?? []).slice(startersAt(c, S, g))).sort((a, b) => b.ovr - a.ovr)
  return { ...out, bench: dc.all.slice(dc.starters), reserves, depth: dc }
}
// Basketball's five, PG to C: the starter at his spot (him, once he's won it), then the other four from the rest of
// the roster, the best men where each one plays, a man a spot over from his own only when he's worth it there (each
// spot away counts as six points of overall: an 84 center plays the four ahead of a 62 power forward, not ahead of a
// 79), so the five is always five. guard is PG, SG, SF and big PF, C, each man with his spot in slot; reserves, the rest.
const OFF_SPOT = 6
function hoopLineup(c, roster, dc) {
  const mine = HOOP_SPOTS.indexOf(hoopSpot(c))
  const five = HOOP_SPOTS.map(() => null)
  five[mine] = dc.all[0] ?? null
  const rest = hoopRoom(roster).filter(p => p.name !== c.name).sort(byOvr)
  // (the best way to fill the other four, tried every way: nine men at most, a few thousand tries)
  const pool = rest.filter(p => p.name !== five[mine]?.name).slice(0, 9).map(p => ({ p, at: HOOP_SPOTS.indexOf(hoopSpotOf(p)) }))
  const open = HOOP_SPOTS.map((_, i) => i).filter(i => i !== mine)
  let best = { v: -Infinity, men: [] }
  const fill = (k, used, v, men) => {
    if (k === open.length) { if (v > best.v) best = { v, men: [...men] }; return }
    let any = false
    pool.forEach((x, j) => { if (used & (1 << j)) return; any = true; men.push(x.p); fill(k + 1, used | (1 << j), v + x.p.ovr - OFF_SPOT * Math.abs(x.at - open[k]), men); men.pop() })
    if (!any) { men.push(null); fill(k + 1, used, v, men); men.pop() }
  }
  fill(0, 0, 0, [])
  open.forEach((i, k) => { five[i] = best.men[k] ?? null })
  const shown = five.map((p, i) => (p ? { ...p, slot: HOOP_SPOTS[i] } : null))
  const on = new Set(five.filter(Boolean).map(p => p.name))
  const me = dc.all.find(p => p.you)
  const reserves = [...rest, ...(me ? [me] : [])].filter(p => !on.has(p.name)).sort(byOvr)
  return { guard: shown.slice(0, 3).filter(Boolean), big: shown.slice(3).filter(Boolean), five: shown, bench: dc.all.slice(dc.starters), reserves, depth: dc }
}
// ── The coach asks him to change spots (basketball, in camp) ──────────────────
// Off the bench at his spot, but good enough to start at the spot next to it (PG and SG, SG and SF, SF and PF, PF
// and C): before the season the coach asks him to move over. Asked once a camp; a yes changes c.spot for good (the
// builder and the traits stay what they are), a no keeps him where he is. With both spots beside him open, the one
// where he's furthest ahead of the man he'd start over. Returns null when there's nothing to ask.
export function spotMove(c) {
  if (!sportOf(c).isBucket || sportOf(c).x?.depth || c.phase !== 'preseason' || !c.team || c.spotAsked === c.year) return null
  const here = depthChart(c)
  if (here.starter) return null
  // (not every camp he could: about one in two, the roll the career's own for the year, so a reload doesn't change it)
  if (seeded(`${c.seed}-spotmove-${c.year}`)() >= 0.5) return null
  // (only ever one spot from where he started, owner 11-14: a PG can go to SG and back, never on to SF; the start is
  // homeSpot, set at the first move)
  const from = hoopSpot(c), home = HOOP_SPOTS.indexOf(c.homeSpot ?? from), at = HOOP_SPOTS.indexOf(from)
  // (before the five positions, 1980: a move inside one of the three, a guard's or a forward's, is no move at all)
  const word = x => eraWords(c, x)
  const asks = [home - 1, home, home + 1].filter(i => i >= 0 && i < HOOP_SPOTS.length && i !== at && word(HOOP_SPOTS[i]) !== word(from)).map(i => {
    const to = HOOP_SPOTS[i], dc = depthChart({ ...c, spot: to, lastRole: null })
    // (the man he'd start over there: the best of the rest at that spot)
    const over = dc.all.find(p => !p.you) ?? null
    return dc.starter ? { to, over, by: c.ovr - (over?.ovr ?? 0) } : null
  }).filter(Boolean).sort((a, b) => b.by - a.by)
  if (!asks.length) return null
  return { from, to: asks[0].to, over: asks[0].over, starter: here.all[0] ?? null, behind: here.ahead[here.ahead.length - 1] ?? null }
}
// his answer: yes, the new spot (and the team graded for it); no, where he was. Either way the camp's question is answered
export function answerSpotMove(c, yes) {
  const m = spotMove(c)
  if (!m) return c
  const n = { ...c, spotAsked: c.year, ...(yes ? { spot: m.to, homeSpot: c.homeSpot ?? m.from } : {}) }
  const text = yes ? `Moved from ${m.from} to ${m.to} in camp at the coach's request` : `Turned down a move to ${m.to} in camp: stayed at ${m.from}`
  return { ...n, fit: yes ? fitFor(n) : c.fit, decisions: [...(c.decisions ?? []), { year: c.year + 1, text }] }
}
// Grades (0–11) for the pieces of the team around you, from the roster you'd play with
// ── Basketball: what the roster is worth ─────────────────────────────────────
// The fit's three grades (backcourt, frontcourt, bench) weighted into one, against the league's own middle that
// season (every team's roster as makeRoster has it), HOOP_K rating points a grade: the roster's spread about
// matches the hand-set ratings' (a grade's sd is about 1.7, a side's rating about 2.1)
const HOOP_K = 1.6, hoopMid = {}
const hoopGrade = f => 0.45 * f.backcourt + 0.35 * f.frontcourt + 0.2 * f.bench
function hoopPull(S, f, yrs) {
  const hk = S.key ? `${S.key}|${yrs}` : yrs
  hoopMid[hk] ??= S.teams.reduce((s, x) => s + hoopGrade(S.fit(makeRoster(x.short, S.key ?? S.id, yrs), 'guard', () => true)), 0) / S.teams.length
  return HOOP_K * (hoopGrade(f) - hoopMid[hk])
}
export function teamFit(short, pos, { roster = null, league = null, name = null, sport = 'nfl', yrs = 0, gone = [], spot = null } = {}) {
  const S = tableOf(sport) ?? SPORT.nfl
  const t = S.teamOf(short)
  const ro = roster?.team === short ? roster : makeRoster(short, sport, yrs, gone)
  const f0 = S.fit(ro, pos, p => p.name !== name, spot, short, yrs)
  // (a kicker in another era: the building of that season, lib/era.js eraSimLay's own domes and cold cities)
  const kh = S.era && pos === 'k' && f0.home ? kHome(short, eraSimLay(S)?.wx ?? null) : null
  const f = kh ? { ...f0, home: kh.tag, groups: f0.groups.map(x => (x.k === 'HOME FIELD' ? { ...x, v: kh.v, names: [kh.word] } : x)) } : f0
  // (football: from the men on the roster and the coaching staff, teamRating; the others: the team's rating and the league's moves)
  const drift = league?.[short] ?? { off: 0, def: 0 }, moved = k => (Number.isFinite(drift[k]) ? drift[k] : 0)
  const rt = S.talent ? teamRating(S, short, ro, pos, p => p.name !== name, league, yrs) : null
  // basketball: half the team's rating and the league's moves, half the roster graded against the league that season
  // (2026-11-23: the roster only moved the team through the fit's adj, and by year four the ratings had nothing to do
  // with the rosters; three 91-94 stars beside an 82 went 40-42 on an average rating)
  const pull = S.isBucket ? hoopPull(S, f, yrs) : 0
  const side = k => clamp(r10(S.isBucket ? (t[k] + moved(k)) * 0.5 + (shapeOf(S)[k].m + pull) * 0.5 : t[k] + moved(k)), 1, 10)
  const off = rt ? rt.off : side('off'), def = rt ? rt.def : side('def')
  return {
    short, name: t.name, color: t.color, color2: t.color2, off, def, conf: t.conf, div: t.div, status: S.status((off + def) / 2),
    ...(rt ? { coach: rt.coachG, offG: rt.offG, defG: rt.defG } : {}),
    ...f, adj: clamp(Math.round(f.adj * 2) / 2, -1.5, 1.5),
  }
}
// ── A football team's rating: the roster, then the coaching staff ─────────────
// The offense and the defense (1-10, the scale the sims read) follow the unit grades the cards show:
// the league's middle that season (talentMid) sits where today's ratings put the middle, and each grade
// step of a side's units moves it RATE_K (in rating points), so a team's DEFENSE reads about what its
// pass rush and its secondary read. The coaching staff (c.league[short].coach, -2 to +2 rating points,
// both sides) is the rest: today's is half of how far today's hand-set ratings sit from the roster (at
// most 1.5 either way), and every offseason some staffs change (driftLeague). The team card shows it.
// (2026-11-09: the ratings were the hand-set 2024-25 ones plus the league's drift, and never looked at
// the roster: Cincinnati's defense read D next to an A- pass rush and a B secondary, and a team
// with a C+ quarterback could be a contender while one with the same quarterback and a better
// defense was rebuilding.)
// (the units' spread is small, a B- to an A- line covers most of the league, so RATE_K stretches it for
// the sims and the staffs carry the rest; the card takes the stretch back out, offG / defG. Over 20-season
// careers the league spreads about three quarters as wide as with the hand-set ratings and their drift,
// 1.2 against 1.6 in core, and a bottom-five team reaches the top five within five years about 18% of the
// time, against 27%)
const RATE_K = { off: 1.7, def: 2.2 }
const RATE = {}
function rateBase(S) {
  const rk = S.key ?? S.id
  if (RATE[rk]) return RATE[rk]
  const rows = S.teams.map(x => { const ro = makeRoster(x.short, rk, 0); return { short: x.short, t: S.teamOf(x.short), any: S.talent(ro, null), qb: S.talent(ro, 'qb') } })
  const mean = f => rows.reduce((s, x) => s + f(x), 0) / rows.length
  const base = { m: { off: mean(x => x.t.off), def: mean(x => x.t.def) }, mid: { 0: { off: mean(x => x.any.off), qbOff: mean(x => x.qb.off), def: mean(x => x.any.def) } }, coach0: {}, year0: {} }
  for (const x of rows) {
    const off = base.m.off + RATE_K.off * (x.any.off - base.mid[0].off), def = base.m.def + RATE_K.def * (x.any.def - base.mid[0].def)
    const coach = S.era?.custom ? 0 : clamp(r10(((x.t.off - off) + (x.t.def - def)) / 2 / 2), -1.5, 1.5)   // (an imported roster has no hand-set ratings to sit beside)
    base.coach0[x.short] = coach
    base.year0[x.short] = { off: clamp(off + coach, 1, 10), def: clamp(def + coach, 1, 10) }
  }
  return (RATE[rk] = base)
}
// the league's middle talent a season (yrs past the first): a league that got better as a whole doesn't make everyone a contender
function talentMid(S, yrs = 0) {
  const B = rateBase(S)
  if (B.mid[yrs]) return B.mid[yrs]
  const rows = S.teams.map(x => { const ro = makeRoster(x.short, S.key ?? S.id, yrs); return { any: S.talent(ro, null), qb: S.talent(ro, 'qb') } })
  const mean = f => rows.reduce((s, x) => s + f(x), 0) / rows.length
  return (B.mid[yrs] = { off: mean(x => x.any.off), qbOff: mean(x => x.qb.off), def: mean(x => x.any.def) })
}
// the staff's grade on the 0-11 scale (an average staff is a B)
const coachGrade = v => r10(clamp(6 + v * 2.5, 0, 11))
const coachOf = (S, short, league) => (Number.isFinite(league?.[short]?.coach) ? league[short].coach : rateBase(S).coach0[short] ?? 0)
function teamRating(S, short, ro, pos, notMe, league, yrs = 0) {
  const B = rateBase(S), mid = talentMid(S, yrs), T = S.talent(ro, pos, notMe), coach = coachOf(S, short, league)
  const offMid = pos === 'qb' ? mid.qbOff : mid.off
  const off = clamp(r10(B.m.off + RATE_K.off * (T.off - offMid) + coach), 1, 10), def = clamp(r10(B.m.def + RATE_K.def * (T.def - mid.def) + coach), 1, 10)
  // what the card shows: the same rating on the units' own scale (the units' grade, give or take the staff's
  // part of it), so a B- and a B+ pass rush and secondary read about a B defense, not a C or a D
  const offG = r10(clamp(offMid + (off - B.m.off) / RATE_K.off, 0, 11)), defG = r10(clamp(mid.def + (def - B.m.def) / RATE_K.def, 0, 11))
  return { off, def, offG, defG, coach, coachG: coachGrade(coach) }
}
// any team's rating this season as a career sees it (the bracket, the trade market, the league's news)
const ratingOf = (c, short) => { const S = sportOf(c); return S.talent ? teamRating(S, short, rosterFor(c, short), null, () => true, c.league, rosterYrs(c)) : null }
const lineSpot = c => (c.pos === 'dl' ? dlSpot(c) : c.pos === 'ol' ? olSpot(c) : sportOf(c).isBucket ? hoopSpot(c) : null)
const fitFor = (c, short = c.team) => teamFit(short, c.pos, { roster: c.roster, league: c.league, name: c.name, sport: rosterKey(c), yrs: rosterYrs(c), gone: outOf(c, short), spot: lineSpot(c) })
// (never handed to a sim with a rating that isn't a number: soundTeam)
// (with the season's schedule on it, football and basketball: scheduleFor)
// (an era season: that season's clubs by name and its own weather for the football sims, its length and how much a
// jump shot is worth for basketball's: lib/era.js eraSimLay)
// (twoPt, an old era's football: a two-point try was there that season, from 1994 and in the AFL of 1966-69; the
// kicker's sim reads it, utils/simulation.js kGame)
function simTeam(c, fit) { const S = sportOf(c), t = S.teamOf(c.team), sc = scheduleFor(c); const out0 = soundTeam(S.simTeam(t, fit, c.nextMods ?? {}, c), t), lay = S.era ? eraSimLay(S) : null, out = lay ? { ...out0, ...lay, ...(lay.eraOld && !S.isBucket ? { twoPt: S.era.season >= 1994 || leagueOf(S, c.team) === 'AFL' } : {}) } : out0; return sc ? { ...out, schedule: sc } : out }
// The season's schedule, drawn the way the league draws it (lib/leagueSchedule.js): football's division games home and
// away, its rotations and same-place games, a bye; basketball's 82. Last season's finish (the same-place games) is read
// off each team's rating and the league's moves. (2026-11-16: the sims drew 21 opponents and kept 17, and every re-run
// of the season drew them again, so a rival came three times and a non-division team twice.)
function scheduleFor(c) {
  const S = sportOf(c)
  if (S.x || S.isSoccer || !c.team) return null
  if (S.era) return eraSchedule(S, c.team)   // (another era's league, or an imported one: its own clubs and its own length)
  if (S.isBucket) return nbaSchedule(c.team, c.season ?? FIRST_SEASON, S.teams.map(t => S.teamOf(t.short)))
  const place = sh => { const t = S.teamOf(sh), d = c.league?.[sh]; return t.off + t.def + (Number.isFinite(d?.off) ? d.off : 0) + (Number.isFinite(d?.def) ? d.def : 0) + (Number.isFinite(d?.coach) ? 2 * d.coach : 0) }
  return nflSchedule(c.team, c.season ?? FIRST_SEASON, place)
}
// the director re-runs the season on the schedule its first run was played on (a season saved before the schedule
// was fixed keeps its own opponents too)
// (the save keeps the team without it: the schedule is the base season's games)
// (nor an era season's table of clubs and weather: opps and wx are read off the era's table again, onSchedule)
const unscheduled = t => { if (!t?.schedule && !t?.opps) return t; const { schedule, opps, wx, towns, ...rest } = t; void schedule; void opps; void wx; void towns; return rest }
const onSchedule = (c, team, base) => { const S = sportOf(c); return S.x || S.isSoccer || !team || !base?.games?.length ? team : { ...team, ...(S.era && !S.isBucket ? eraSimLay(S) : null), schedule: base.games.map(g => ({ opponent: g.opponent, home: g.home })) } }
// A side of the ball that isn't a number (see healLeague) falls back to the team's own rating; a sound team
// comes back as it is, the same object
function soundTeam(team, base) {
  if (!team || (Number.isFinite(team.off) && Number.isFinite(team.def))) return team
  const or = k => (Number.isFinite(team[k]) ? team[k] : Number.isFinite(base?.[k]) ? base[k] : 5.5)
  return { ...team, off: or('off'), def: or('def') }
}
// ── The front office deals for a player (the trade deadline) ─────────────────
// He joins the roster for real: in his own spot (a lineman) or by his overall,
// and whoever falls off the end goes the other way. The team is graded again
// from the new roster with the same teamFit every season uses; the change the
// sim feels is the change in the team that grading produces.
// (pkg: a superstar's deal, the teammate who goes the other way with the pick. The room keeps its size: an old era's
// room is bigger than the roster a career keeps, and before 12-17 the first deal cut it down to that, so several bench
// men went off at once; now one man goes, the deepest on the bench, or the one in the package)
function rosterWith(c, p, g, pkg = null) {
  const S = sportOf(c)
  const ro = { ...(c.roster ?? rosterOf(c, c.team)) }
  const add = man(S, g, p, rosterYrs(c))
  const slots = S.slots[g]
  const n = Math.max(S.keep[g] ?? 0, (ro[g] ?? []).length)
  let list = (ro[g] ?? []).filter(x => x.name !== p.name && (!pkg || x.name !== pkg))
  if (slots && slots.includes(add.slot)) list = list.map(x => (x.slot === add.slot ? { ...x, slot: null } : x))
  else if (slots) add.slot = null
  list = [...list, add]
  ro[g] = g === 'dl' ? keepLine(list, n) : slots ? slots.map(sl => list.find(x => x.slot === sl)).filter(Boolean).concat(list.filter(x => !slots.includes(x.slot)).sort(byOvr)).slice(0, n) : list.sort(byOvr).slice(0, n)
  return ro
}
// The league's superstars this season: basketball's ten best, football's three best at each group (his own league's,
// before the merger). Clubs almost never move one at the deadline (lib/scenarios.js dealTarget), and when one does it
// takes a real player back with the pick (superPkg).
const SUPERS = new Map()
function superstarsOf(S, team) {
  const lg = S.era ? leagueOf(S, team) : null
  const key = `${S.key ?? S.id}|${S.era?.season ?? 'now'}|${lg ?? ''}`
  if (SUPERS.has(key)) return SUPERS.get(key)
  const inLg = p => !S.era || sameLeague(S, team, p.team)
  const out = new Set()
  if (S.isBucket) {
    const best = new Map()
    for (const g of S.groups) for (const p of S.pool[g] ?? []) if (inLg(p)) { const o = S.realOvr(g, p); if (!(best.get(p.name) >= o)) best.set(p.name, o) }
    ;[...best].sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([nm]) => out.add(nm))
  } else for (const g of S.groups) (S.pool[g] ?? []).filter(inLg).map(p => [p.name, S.realOvr(g, p)]).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([nm]) => out.add(nm))
  if (SUPERS.size > 40) SUPERS.clear()
  SUPERS.set(key, out)
  return out
}
// who goes the other way for a superstar: the man he replaces (a lineman's spot), else the club's best at that group
// (never the career's own man)
function superPkg(c, ro, p, g) {
  const S = sportOf(c), list = (ro[g] ?? []).filter(x => x.name !== c.name && x.name !== p.name)
  const slots = S.slots[g]
  const sp = slots?.includes(p.pos ?? p.subpos) ? list.find(x => x.slot === (p.pos ?? p.subpos)) : null
  const pick = sp ?? (g === 'dl' ? list.filter(x => dlSpotOf(x) === dlSpotOf(p)) : list).sort(byOvr)[0]
  return pick?.name ?? null
}
// the team the sim plays, and its grades, with a given roster
const teamWith = (c, roster) => { const cc = { ...c, roster }; const fit = fitFor(cc); return { fit, t: simTeam({ ...cc, benchRole: !depthChart(cc).starter }, fit) } }
// What Career hands the deadline cards (scenarios.js): who can come, and what he does to the team
function dealsFor(c) {
  const S = sportOf(c)
  const ro = c.roster ?? rosterOf(c, c.team)
  const mine = new Set(S.groups.flatMap(g => (ro[g] ?? []).map(p => p.name)))
  const out = new Set(outOf(c))
  const startsNow = depthChart({ ...c, roster: ro }).starter
  const before = teamWith(c, ro)
  const was = Object.fromEntries((before.fit.groups ?? []).map(x => [x.k, x.v]))
  // the team graded again with him on it: the change to its offense / defense, and every grade that moved
  const supers = superstarsOf(S, c.team)
  const pkg = (p, g) => (supers.has(p.name) ? superPkg(c, ro, p, g) : null)
  const fx = (p, g) => {
    const after = teamWith(c, rosterWith({ ...c, roster: ro }, p, g, pkg(p, g)))
    const grades = (after.fit.groups ?? []).filter(x => was[x.k] != null && gradeOf(x.v) !== gradeOf(was[x.k])).map(x => ({ k: x.k, from: gradeOf(was[x.k]), to: gradeOf(x.v) }))
    return { off: r10(after.t.off - before.t.off), def: r10(after.t.def - before.t.def), grades }
  }
  return {
    // (pool: an era's own candidates for the cards, lib/era.js eraDealPool; today: none, the cards read today's pools)
    ...(S.era ? { pool: eraDealPool(S, c.team) } : {}),
    ovr: (g, p) => S.realOvr(g, p),
    // a superstar this season (the cards put him on the table only very rarely), and the teammate his club wants back
    top: p => supers.has(p.name),
    pkg,
    // not already here, not retired, an upgrade where he'd play that moves a grade or the team,
    // and never one who takes the career's own starting job
    ok: (p, g) => {
      if (!S.groups.includes(g) || mine.has(p.name) || out.has(p.name) || p.name === c.name) return false
      // (another era, or an imported league: the cards' candidates are today's men, lib/scenarios.js. Only a man who is in
      // this league this season, on that club, can come)
      if (S.era && (!(S.pool[g] ?? []).some(x => x.name === p.name && x.team === p.team) || !sameLeague(S, c.team, p.team))) return false
      // (the same line a free-agent signing has: years on, the real players age out of the deadline too)
      if (pastCap(S.key ?? S.id, g, p.name, rosterYrs(c), 1)) return false
      const o = S.realOvr(g, p), list = ro[g] ?? []
      const vs = g === 'dl' ? list.filter(x => dlSpotOf(x) === dlSpotOf(p)).sort(byOvr)[1] : S.slots[g] ? list.find(x => x.slot === (p.pos ?? p.subpos)) : list[Math.min(list.length, S.starters[g]) - 1]
      if (vs && o <= vs.ovr) return false
      if (g === c.pos && startsNow && !depthChart({ ...c, roster: rosterWith({ ...c, roster: ro }, p, g, pkg(p, g)) }).starter) return false
      const f = fx(p, g)
      return f.off >= 0 && f.def >= 0 && (f.off > 0 || f.def > 0 || f.grades.length > 0)
    },
    fx,
  }
}
// The deal is done: he's on the roster (and off his old team's), the team regraded
function signDeal(c, tr) {
  const S = sportOf(c)
  const p = (S.pool[tr.group] ?? []).find(x => x.name === tr.name)
  // (a card an older save still has open can name someone past his cap: no deal)
  if (!p || pastCap(S.key ?? S.id, tr.group, p.name, rosterYrs(c))) return c
  const ro = c.roster ?? rosterOf(c, c.team)
  // (a superstar's deal: the teammate in the package goes too, if he is still here; an older save's card has none)
  const pkg = tr.pkg && (ro[tr.group] ?? []).some(x => x.name === tr.pkg) ? tr.pkg : null
  const roster = rosterWith({ ...c, roster: ro }, p, tr.group, pkg)
  const left = (ro[tr.group] ?? []).filter(x => !roster[tr.group].some(y => y.name === x.name)).map(x => x.name).sort((a, b) => (b === pkg) - (a === pkg))
  const next = { ...c, roster, dealt: { ...(c.dealt ?? {}), [p.name]: c.team } }
  // (the men who go the other way, as a wire story lists them: "A, B and C". The room keeps its size (rosterWith), so
  // that is one man, the deepest on the bench, or a superstar's package; a list longer than three names its first three)
  const named = left.slice(0, 3), list = named.length > 1 ? `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}` : named[0]
  const text = pkg ? `The ${nickOf(S, c.team)} trade for ${p.name} from the ${nickOf(S, p.team)}. ${list} and a first-round pick go the other way.`
    : `The ${nickOf(S, c.team)} trade for ${p.name} from the ${nickOf(S, p.team)}${named.length ? `. ${list} ${named.length > 1 ? 'go' : 'goes'} the other way` : ''}.`
  return { ...next, fit: fitFor(next), events: [...c.events, { year: c.year + 1, text }] }
}
// Every offseason the league moves. Each side of the ball keeps PARITY_KEEP of where it stands against the
// league's middle and takes a fresh swing sized so the league stays as spread out as it is today: a bottom
// team can be a contender in a few years, and a top one doesn't stay there for good. Year one is the real league.
// (2026-11-08: before, the drift was tied to today's grades and a team's own level never moved: in 200 runs of
// 30 seasons a bottom-five team never once reached the top five, and strength carried over 0.9 year to year)
// Soccer keeps the old drift (oldDrift below): the big clubs' money keeps them on top, and with parity a
// career at a top club went from about 4.4 trophies to 0.9
const PARITY_KEEP = { nfl: 0.55, bucket: 0.7, baseball: 0.65 }
const leagueShape = {}
function shapeOf(S) {
  if (leagueShape[S.key ?? S.id ?? 'nfl']) return leagueShape[S.key ?? S.id ?? 'nfl']
  const ts = S.teams.map(x => S.teamOf(x.short))
  const side = k => { const v = ts.map(t => t[k]), m = v.reduce((a, b) => a + b, 0) / v.length; return { m, sd: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1 } }
  return (leagueShape[S.key ?? S.id ?? 'nfl'] = { off: side('off'), def: side('def') })
}
// good teams slip, bad ones climb a little, some lurch, around today's grades (soccer)
function oldDrift(c, r) {
  const S = sportOf(c)
  const league = {}
  for (const x of S.teams) {
    const t = S.teamOf(x.short)
    const d = c.league?.[t.short] ?? { off: 0, def: 0 }
    const step = () => (r() - 0.5) * 2.2 + (r() < 0.12 ? (r() < 0.5 ? -1.5 : 1.5) : 0)
    league[t.short] = { off: clamp(r10(d.off * 0.55 + step() - (t.off - 6) * 0.12), -3, 3), def: clamp(r10(d.def * 0.55 + step() - (t.def - 6) * 0.12), -3, 3) }
  }
  return league
}
function driftLeague(c, r) {
  const S = sportOf(c)
  if (PARITY_KEEP[S.id ?? 'nfl'] == null) return oldDrift(c, r)
  const shape = shapeOf(S)
  const keep = PARITY_KEEP[S.id ?? 'nfl'], swing = Math.sqrt(1 - keep * keep)
  const gauss = () => (r() + r() + r() + r() - 2) * Math.sqrt(3)   // (about a bell curve, spread 1)
  const league = {}
  for (const x of S.teams) {
    const t = S.teamOf(x.short)
    const d = c.league?.[t.short] ?? { off: 0, def: 0 }
    // (most of a team's swing is the whole team, a new coach or a new quarterback: both sides together)
    const g0 = gauss()
    const move = k => { const { m, sd } = shape[k], now = t[k] + (Number.isFinite(d[k]) ? d[k] : 0), g = 0.75 * g0 + 0.66 * gauss(); return r10(clamp(m + (now - m) * keep + g * sd * swing, 1.5, 9.8) - t[k]) }
    const off = move('off'), def = move('def')
    // football: the roster moves the team itself (teamRating), so the league's swing is the coaching staff's,
    // a new head coach or new coordinators: it keeps 45% of where it stood and takes the year's swing
    // (never past 3 either way; set so teams rise and fall as much as they did on the old ratings: a
    // bottom-five team reaches the top five within five years about 27% of the time). The same dice
    // as before, so the roster moves that follow come out as they did.
    // (off and def stay on the entry: nothing here reads them for football, a client from before the roster
    // ratings reads nothing else, and without them it played a season of games with no scores: healLeague)
    league[t.short] = S.talent ? { coach: clamp(r10(coachOf(S, t.short, c.league) * 0.45 + g0 * 1.3), -3, 3), off, def } : { off, def }
  }
  return league
}
// a made-up man: Franchise's names (franchise2/names.js: thousands of them, fitted to the position's room, never a famous
// one). It was 20 first names x 20 last names, and the same few kept coming back (a player report, 11-29: "every
// rookie was the same name").
const rookieName = (r, g = null) => nameFor({ u: r, pick: a => a[Math.floor(r() * a.length)] }, g === 'guard' || g === 'big' ? 'nba' : g ?? 'any')
// (the clean build, lib/appTerms.js installed: the full name, which the filter always turns into the place: a nickname two
// schools share, "the Bulldogs", can't say which, owner 12-01)
const fullNames = () => !!globalThis.__appSafe
// (an old era: always the full name of that season, which the clean build turns into its town of the day; a bare
// nickname reads as today's town there, the 1966 Patriots as New England)
const nickOf = (S, short) => (fullNames() || (S.era && !S.era.custom) ? S.teamOf(short).name : S.teamOf(short).nick ?? nick(S.teamOf(short).name))   // (a team's own nickname when it has one: the Red Sox, the Blue Jays)
// The offseason on your team: everyone a year older, some better, some done;
// players leave, retire, get signed and drafted. Returns the new roster and
// the moves, in the order they'd hit the news.
function rosterMoves(c, r) {
  const S = sportOf(c)
  const old = rosterFor(c)
  const ro = { team: old.team, sport: c.sport }
  const moves = []
  // (the line rolls its own dice and keeps its own names, so everyone else's moves come out as they did before it)
  // (...but the names it stays clear of are the whole team's: a made-up end never shares a name with a made-up corner,
  // or with him. A player report, 11-29: the same rookie name in two rooms. A clash only redraws, so the dice are kept)
  const taken0 = new Set([...rosterNames(old), c.name].filter(Boolean))
  const takenDL = taken0
  const rDL = seeded(`${c.seed}-off-dl-${c.year}`)
  const takenLB = taken0
  const rLB = seeded(`${c.seed}-off-lb-${c.year}`)
  const r0 = r
  const gl = (g, p = null) => (S.groupLabel ? S.groupLabel(g, p) : S.isBucket ? (p ? hoopSpotOf(p) : g === 'guard' ? 'G' : 'F/C') : g === 'dl' && p ? dlSpotLabel(dlSpotOf(p)) : g.toUpperCase())
  for (const g of S.groups) {
    const r = g === 'dl' ? rDL : g === 'lb' ? rLB : r0, taken = g === 'dl' ? takenDL : g === 'lb' ? takenLB : taken0
    const grow = age => ageStep(age, r())   // the same curve as the rest of the league (makeRoster)
    const kept = []
    for (const p0 of old[g] ?? []) {
      const p = { ...p0, age: p0.age + 1, ovr: clamp(grownOvr(p0, grow(p0.age + 1)), 55, 99) }
      if (p.age >= RETIRE_AT[g] || (p.age >= RETIRE_AT[g] - 2 && r() < 0.35)) { moves.push({ kind: 'retire', pos: g, label: gl(g, p), text: S.isSoccer ? `${p.name} hangs up his boots at ${p.age}.` : `${p.name} retires after ${p.age - 22} seasons.`, p }); continue }
      if (p.age > 25 && r() < 0.11) {   // the young ones are still on rookie deals
        const to = S.teams[Math.floor(r() * S.teams.length)].short
        if (to !== ro.team) { moves.push({ kind: 'leave', pos: g, label: gl(g, p), text: S.isSoccer ? `${p.name} is sold to ${S.teamOf(to).name}.` : `${p.name} leaves in free agency for the ${nickOf(S, to)}.`, p }); continue }
      }
      // (football: a veteran who's fallen well under the league's starters is let go, as everywhere else: ageGroup)
      if (S.vets && g !== c.pos && p.age >= 31 && p.ovr < spreadOf(S, g).floor - 5) { moves.push({ kind: 'leave', pos: g, label: gl(g, p), text: `The ${nickOf(S, ro.team)} release ${p.name}.`, p }); continue }
      kept.push(p)
    }
    // refill: a free agent from around the league, or a rookie
    const slots = S.slots[g]
    const allSpots = c.pos === 'ol' && g === 'ol' && slots
    while (kept.length < S.keep[g] || (allSpots && slots.some(sl => !kept.some(p => p.slot === sl)))) {
      const need = slots ? (slots.find(s => !kept.some(p => p.slot === s)) ?? null) : null
      // (a line signs and drafts at the spot it's short of)
      const lineNeed = g === 'dl' ? shortLine(kept) : null
      if (r() < 0.55) {
        const pool = S.pool[g].filter(p => p.team !== ro.team && !taken.has(p.name) && !outOf(c).includes(p.name) && (!need || p.pos === need) && (!lineNeed || p.subpos === lineNeed))
        const pick = pool[Math.floor(r() * pool.length)]
        if (pick) {
          const p = { ...man(S, g, pick, rosterYrs(c)), slot: need ?? pick.pos ?? null }
          if (p.age >= RETIRE_AT[g] - 1) continue
          taken.add(p.name); kept.push(p)
          moves.push({ kind: 'sign', pos: g, label: gl(g, p), text: S.isSoccer ? `Signed ${p.name} from ${S.teamOf(pick.team).name}.` : `Signed ${gl(g, p)} ${p.name} from the ${nickOf(S, pick.team)}.`, p })
          continue
        }
      }
      const rd = 1 + Math.floor(r() * S.draft.rounds)
      // (at a one-starter position, your pick comes in behind you: a backup, not a new star)
      const pickOvr = clamp(Math.round(79 - rd * (S.isBucket ? 3 : 1.5) + (r() + r() - 1) * 8), 60, 88)
      const p0 = { name: freshName(r, new Set([...taken, ...kept.map(x => x.name)]), g), pos: g, ovr: g === c.pos && S.starters[g] === 1 ? Math.max(60, Math.min(pickOvr, c.ovr - 8)) : pickOvr, age: S.isSoccer ? 19 : 22, photo: null, slot: need ?? lineNeed ?? (g === 'db' ? shortSpot(kept) : S.isBucket ? shortHoop(kept, g) : null), rookie: true }
      const p = withBody(p0)
      // (football: a room short of starters signs a veteran starter instead, the way the rest of the league does: vetOf.
      // Never at his own spot: they don't sign a starter to take his job)
      if (S.vets && g !== c.pos && startersIn(S, g, kept) < S.starters[g]) {
        const v = vetOf(S, g, p)
        kept.push(v)
        moves.push({ kind: 'sign', pos: g, label: gl(g, v), text: `Signed veteran ${gl(g, v)} ${v.name} in free agency.`, p: v })
        continue
      }
      kept.push(p)
      moves.push({ kind: 'draft', pos: g, label: gl(g, p), text: S.isSoccer ? `${p.name} comes up from the academy.` : `Drafted ${gl(g, p)} ${p.name} in round ${rd}.`, p })
    }
    ro[g] = g === 'dl' ? keepLine(kept, Math.max(S.keep[g], kept.length)) : slots ? slots.map(s => kept.find(p => p.slot === s)).filter(Boolean).concat(kept.filter(p => !slots.includes(p.slot))).slice(0, S.keep[g]) : kept.sort(byOvr)
  }
  // sometimes they bring in competition at your spot. Where only one starts (QB, RB, TE): never
  // at a star's (88+), rarely at a good starter's (80+), and not while the last young one's around.
  // Where several start, he's a teammate as much as a rival.
  const oneJob = S.starters[c.pos] === 1 || c.pos === 'ol'   // (a lineman's spot is one job)
  const rivalOdds = c.ovr >= 88 ? (oneJob ? 0 : 0.1) : c.ovr >= 80 && oneJob ? 0.1 : 0.22
  if (r() < rivalOdds && !(oneJob && (ro[c.pos] ?? []).some(p => p.rookie && p.age <= 24 && (c.pos !== 'ol' || olSlotOf(p) === olSpot(c))))) {
    const rd = 1 + Math.floor(r() * 2)
    // (at your own spot: a safety's rival is a safety)
    const p = withBody({ name: freshName(r, new Set([...rosterNames(ro), ...rosterNames(old), c.name].filter(Boolean)), c.pos), pos: c.pos, ovr: clamp(Math.round(c.ovr - 6 + r() * 8), 64, 84), age: S.isSoccer ? 20 : 22, photo: null, rookie: true, ...(c.pos === 'db' ? { slot: dbSpot(c) } : c.pos === 'dl' ? { slot: dlSpot(c) } : c.pos === 'ol' ? { slot: olSpot(c) } : S.isBucket ? { slot: hoopSpot(c) } : {}) })
    ro[c.pos] = c.pos === 'dl' ? keepLine([...ro.dl, p], S.keep.dl) : c.pos === 'ol' ? [...ro.ol, p] : [...(ro[c.pos] ?? []), p].sort(byOvr).slice(0, S.keep[c.pos])
    moves.push({ kind: 'rival', pos: c.pos, label: c.pos === 'ol' ? p.slot : gl(c.pos, p), text: S.isSoccer ? `${S.teamOf(ro.team).name} sign a young striker, ${p.name}. Competition for the shirt.` : `The ${nickOf(S, ro.team)} draft ${c.pos === 'dl' ? gl('dl', p) : c.pos === 'ol' || S.isBucket ? p.slot : S.groupLabel ? gl(c.pos, p) : S.label[c.pos]} ${p.name} in round ${rd}. Competition for ${c.name}'s ${S.snaps}.`, p })
  }
  return { roster: ro, moves }
}

// ── A new career: the draft ───────────────────────────────────────────────────
// Interviews: teams picking around your projected slot sit you down. Who asks
// is the team's GM, head coach, coordinator or owner; the answer moves your
// stock with everyone, and that team's interest most of all.
export const INTERVIEWS = {
  nfl: [
    { who: 'General manager', q: 'We have a veteran at the position. A year of sitting and learning: is that a problem?', a: [
      { t: 'Whatever helps the team. I\'ll be ready when you need me.', stock: 1, persona: 'grinder' },
      { t: 'I\'ll compete for the job from the first practice.', stock: 2, persona: 'confident' },
      { t: 'I didn\'t come here to hold a clipboard.', stock: -1, persona: 'cocky' } ] },
    { who: 'Head coach', q: 'We won four games last year. Why come here?', a: [
      { t: 'Somebody has to turn it around. I want to be the reason.', stock: 2, persona: 'grinder' },
      { t: 'You\'re a couple of players away. I\'m one of them.', stock: 1, persona: 'confident' },
      { t: 'Honestly, I\'d rather go to a winner.', stock: -2, persona: 'cocky' } ] },
    { who: 'Offensive coordinator', q: 'On this clip the safety rotates down at the snap. Where does the ball go?', a: [
      { t: 'He vacated the deep middle. Post, over the top.', stock: 2, persona: 'confident' },
      { t: 'Check it to the run. Seven in the box isn\'t eight.', stock: 1, persona: 'grinder' },
      { t: 'Wherever I see it. I just make plays.', stock: -1, persona: 'cocky' } ] },
    { who: 'Owner', q: 'The first real contract. Where does that money go?', a: [
      { t: 'Take care of my family. Then get back to work.', stock: 1, persona: 'grinder' },
      { t: 'Nothing changes. The next one\'s bigger.', stock: 1, persona: 'confident' },
      { t: 'Cars. I\'m not going to lie to you.', stock: -1, persona: 'cocky' } ] },
    { who: 'General manager', q: 'Our doctors flagged an old ankle sprain. Be straight with us.', a: [
      { t: 'Fully healed. Here are my rehab notes, read them.', stock: 2, persona: 'grinder' },
      { t: 'Never missed a game because of it.', stock: 1, persona: 'confident' },
      { t: 'Doctors worry too much.', stock: -2, persona: 'cocky' } ] },
    { who: 'Head coach', q: 'The last benching. Tell me about it.', a: [
      { t: 'Junior year, I fumbled twice. I fixed it, and I earned it back.', stock: 2, persona: 'grinder' },
      { t: 'I haven\'t been benched since high school.', stock: 0, persona: 'confident' },
      { t: 'It was the coach\'s fault, honestly.', stock: -2, persona: 'cocky' } ] },
    { who: 'Offensive coordinator', q: 'We run a lot of wide-zone and play-action. Ever played in it?', a: [
      { t: 'Not much, but I\'ve been studying your tape all spring.', stock: 2, persona: 'grinder' },
      { t: 'I\'ll learn any system in a week.', stock: 1, persona: 'confident' },
      { t: 'Systems don\'t matter. Talent does.', stock: -1, persona: 'cocky' } ] },
    { who: 'General manager', q: 'A teammate trashes the new guy in the press. What happens next?', a: [
      { t: 'Talk to him face to face. Keep it in the building.', stock: 2, persona: 'grinder' },
      { t: 'Let my play answer it on Sunday.', stock: 1, persona: 'confident' },
      { t: 'Fire back online. People should know.', stock: -2, persona: 'cocky' } ] },
    { who: 'Head coach', q: 'Who\'s the best player in this draft?', a: [
      { t: 'There are a lot of good ones. I\'ll let you decide.', stock: 1, persona: 'grinder' },
      { t: 'You\'re looking at him.', stock: 1, persona: 'confident' },
      { t: 'Not even close. Me, then everyone else.', stock: -1, persona: 'cocky' } ] },
  ],
  bucket: [
    { who: 'General manager', q: 'We have an All-Star at the position. A year off the bench: is that a problem?', a: [
      { t: 'Whatever the team needs. I\'ll earn the minutes.', stock: 1, persona: 'grinder' },
      { t: 'I\'ll compete for the job from the first practice.', stock: 2, persona: 'confident' },
      { t: 'I didn\'t come here to sit.', stock: -1, persona: 'cocky' } ] },
    { who: 'Head coach', q: 'We won twenty games last year. Why come here?', a: [
      { t: 'Somebody has to turn it around. I want to be the reason.', stock: 2, persona: 'grinder' },
      { t: 'You\'re a piece or two away. I\'m one of them.', stock: 1, persona: 'confident' },
      { t: 'Honestly, I\'d rather go to a winner.', stock: -2, persona: 'cocky' } ] },
    { who: 'Assistant coach', q: 'On this clip the help defender steps up on the drive. What\'s the read?', a: [
      { t: 'The corner is open. Kick it out before the rotation gets there.', stock: 2, persona: 'confident' },
      { t: 'Hit the roll man. He\'s got the lane.', stock: 1, persona: 'grinder' },
      { t: 'Finish through it. I don\'t pass out of that.', stock: -1, persona: 'cocky' } ] },
    { who: 'Owner', q: 'The first real contract. Where does that money go?', a: [
      { t: 'Take care of my family. Then get back in the gym.', stock: 1, persona: 'grinder' },
      { t: 'Nothing changes. The next one\'s bigger.', stock: 1, persona: 'confident' },
      { t: 'Cars. I\'m not going to lie to you.', stock: -1, persona: 'cocky' } ] },
    { who: 'General manager', q: 'Our doctors flagged an old knee issue. Be straight with us.', a: [
      { t: 'Fully healed. Here are my rehab notes, read them.', stock: 2, persona: 'grinder' },
      { t: 'Never missed a game because of it.', stock: 1, persona: 'confident' },
      { t: 'Doctors worry too much.', stock: -2, persona: 'cocky' } ] },
    { who: 'Head coach', q: 'The last time a coach pulled the plug mid-game. Tell me about it.', a: [
      { t: 'Sophomore year, four turnovers in a half. I fixed it, and I earned it back.', stock: 2, persona: 'grinder' },
      { t: 'I haven\'t been pulled since high school.', stock: 0, persona: 'confident' },
      { t: 'It was the coach\'s fault, honestly.', stock: -2, persona: 'cocky' } ] },
    { who: 'Player development coach', q: 'We switch everything on defense. One through five, every night. Ready for that?', a: [
      { t: 'I\'ll guard whoever you put in front of me. Show me the film.', stock: 2, persona: 'grinder' },
      { t: 'I\'ll lock up anyone.', stock: 1, persona: 'confident' },
      { t: 'Defense is for the guys who can\'t score.', stock: -2, persona: 'cocky' } ] },
    { who: 'General manager', q: 'A teammate calls out the new guy on a podcast. What happens next?', a: [
      { t: 'Talk to him face to face. Keep it in the building.', stock: 2, persona: 'grinder' },
      { t: 'Let my game answer it on the floor.', stock: 1, persona: 'confident' },
      { t: 'Fire back online. People should know.', stock: -2, persona: 'cocky' } ] },
    { who: 'Head coach', q: 'Who\'s the best player in this draft?', a: [
      { t: 'There are a lot of good ones. I\'ll let you decide.', stock: 1, persona: 'grinder' },
      { t: 'You\'re looking at him.', stock: 1, persona: 'confident' },
      { t: 'Not even close. Me, then everyone else.', stock: -1, persona: 'cocky' } ] },
  ],
}
// A lineman's room: nobody asks him where the ball goes. The offensive questions swap for these
const DL_INTERVIEWS = [
  { who: 'Defensive line coach', q: 'The tackle sets vertical and jumps out fast. What\'s the counter?', a: [
    { t: 'Long arm right into his chest. If he\'s jumping out, he\'s already off balance.', stock: 2, persona: 'confident' },
    { t: 'Inside move off the first step. Make him pay for overplaying the edge.', stock: 1, persona: 'grinder' },
    { t: 'Doesn\'t matter. I just run past him.', stock: -1, persona: 'cocky' } ] },
  { who: 'Defensive coordinator', q: 'Third and two, they\'re in shotgun, and the guard\'s weight is back. What\'s the read?', a: [
    { t: 'Pass. Get off on the ball and win the gap, but finish the rush lane.', stock: 2, persona: 'grinder' },
    { t: 'He\'s tipping it. I\'ll be in the backfield before he sets.', stock: 1, persona: 'confident' },
    { t: 'I don\'t read guards. I rush the passer.', stock: -1, persona: 'cocky' } ] },
  { who: 'Defensive coordinator', q: 'We two-gap on early downs. Fewer sacks, more dirty work. Problem?', a: [
    { t: 'No. If the run stops, I get the third downs I want.', stock: 2, persona: 'grinder' },
    { t: 'I\'ll do it, and I\'ll still get mine on third down.', stock: 1, persona: 'confident' },
    { t: 'You\'re not paying me to take on doubles.', stock: -2, persona: 'cocky' } ] },
  { who: 'Head coach', q: 'The last benching. Tell me about it.', a: [
    { t: 'Junior year, three offsides in a half. I fixed it, and I earned it back.', stock: 2, persona: 'grinder' },
    { t: 'I haven\'t been benched since high school.', stock: 0, persona: 'confident' },
    { t: 'It was the coach\'s fault, honestly.', stock: -2, persona: 'cocky' } ] },
]
// A linebacker's room: the same swap, and his own questions
const LB_INTERVIEWS = [
  { who: 'Linebackers coach', q: 'They motion the tight end across and the back flips to the strong side. Who has the run fit?', a: [
    { t: 'I do. I check the front, I fit the new strength side, and I trust the safety over the top.', stock: 2, persona: 'grinder' },
    { t: 'I see it before the ball\'s snapped. I\'m there before the back is.', stock: 1, persona: 'confident' },
    { t: 'I just find the ball. Somebody else can sort out the gaps.', stock: -1, persona: 'cocky' } ] },
  { who: 'Defensive coordinator', q: 'Third and seven, the hook zone in a cover 3, and the slot runs the shallow cross. What\'s the play?', a: [
    { t: 'Wall him off, carry him to the next man, and keep my eyes on the quarterback.', stock: 2, persona: 'grinder' },
    { t: 'Sit on it. If he throws it, it\'s mine.', stock: 1, persona: 'confident' },
    { t: 'I\'d rather be blitzing, honestly.', stock: -1, persona: 'cocky' } ] },
  { who: 'Head coach', q: 'The green dot: every call goes through the middle linebacker\'s helmet. Ready for that?', a: [
    { t: 'Yes. I\'ll know the call sheet better than anyone in the room by August.', stock: 2, persona: 'grinder' },
    { t: 'I\'ve run defenses since high school. Give it to me.', stock: 1, persona: 'confident' },
    { t: 'Sure, as long as the calls are my calls.', stock: -2, persona: 'cocky' } ] },
]
// An offensive lineman's room: the same swap (nobody asks him where the ball goes), and the line's own questions
const OL_INTERVIEWS = [
  { who: 'Offensive line coach', q: 'The end widens out and the linebacker creeps up into the gap. What\'s the set?', a: [
    { t: 'Short set, eyes inside. If the linebacker comes, he is mine first, and the end has a long way to go.', stock: 2, persona: 'grinder' },
    { t: 'Jump the end at the line. I win before the linebacker gets there.', stock: 1, persona: 'confident' },
    { t: 'I just block whoever is in front of me.', stock: -1, persona: 'cocky' } ] },
  { who: 'Offensive coordinator', q: 'We run wide zone. The man across slants inside at the snap. What now?', a: [
    { t: 'Stay on my track, get my head across, and let the back cut it back.', stock: 2, persona: 'grinder' },
    { t: 'Ride him down inside. The back will find the crease behind me.', stock: 1, persona: 'confident' },
    { t: 'I would rather run power. I like moving people.', stock: -1, persona: 'cocky' } ] },
  { who: 'Head coach', q: 'The last benching. Tell me about it.', a: [
    { t: 'Junior year, three false starts in one half. I fixed my get-off, and I earned it back.', stock: 2, persona: 'grinder' },
    { t: 'I haven\'t been benched since high school.', stock: 0, persona: 'confident' },
    { t: 'It was the coach\'s fault, honestly.', stock: -2, persona: 'cocky' } ] },
  { who: 'General manager', q: 'The quarterback gets sacked and the fans blame the line. How does that get handled?', a: [
    { t: 'I watch the tape. If it was mine, I say so in the room and I fix it.', stock: 2, persona: 'grinder' },
    { t: 'Then I make sure it is never mine.', stock: 1, persona: 'confident' },
    { t: 'Half of those are the quarterback holding the ball.', stock: -2, persona: 'cocky' } ] },
]
const DL_SWAPS = q => q.who !== 'Offensive coordinator' && !/benched/.test(q.q)
// The combine: three quick drills (components/app/MiniGame.jsx). A counted drill
// (reps, catches, nets, shots) shows exactly what was done in it: the trait already
// sets how hard the drill plays. A measured one (40, cone, velocity, vertical)
// starts from the trait's real-world range, and the run moves it inside that.
// pct (about -1 to 1) is where it lands against a typical prospect, for the scouts.
export const COMBINE_DRILLS = { ...SPORT.nfl.combine, ...SPORT.bucket.combine }
const drillValue = (id, v, score, raw, pos) => {
  const t = clamp(v, 0, 11) / 11, run = score - 0.6               // run: a decent go is about 0
  const cnt = (of, lo = 0) => (raw?.made != null ? raw.made : Math.round(lo + score * (of - lo)))
  const pc = x => clamp(x, -1, 1)
  switch (id) {
    case 'forty': { const s = raw?.secs ?? dashTarget(id, pos, v) + 0.1 - run * 0.2; return { text: `${s.toFixed(2)}s`, pct: pc((dashTypical(id, pos) - s) / 0.22) } }
    case 'sprint': { const s = raw?.secs ?? dashTarget(id, pos, v) + 0.08 - run * 0.14; return { text: `${s.toFixed(2)}s`, pct: pc((dashTypical(id, pos) - s) / 0.15) } }
    // real combine throws run about 50-62 mph (Josh Allen's 62 among the best)
    case 'velo': { const m = raw?.mph ?? Math.round(48 + t * 12 + run * 6); return { text: `${m} mph`, pct: pc((m - 55) / 5) } }
    case 'vert': { const i = raw?.inches ?? r10(26 + t * 16 + run * 7); return { text: `${i}" vertical`, pct: pc((i - 33) / 6) } }
    case 'cone': {
      // (raw.secs is the drill's clock, which already runs on the player's own scale)
      const shift = coneShift(pos)
      const of = raw?.of ?? 6, slips = of - cnt(of, 2); const s = raw?.secs ?? 7.45 + shift - t * 0.75 + slips * 0.07 - run * 0.08
      return { text: `${s.toFixed(2)}s`, pct: pc((7.05 + shift - s) / 0.3) }
    }
    case 'lane': { const of = raw?.of ?? 6, slips = of - cnt(of, 2); const s = raw?.secs ?? 11.9 - t * 1.4 + slips * 0.12 - run * 0.15; return { text: `${s.toFixed(2)}s`, pct: pc((11.2 - s) / 0.6) } }
    case 'acc': { const of = raw?.of ?? 4, m = cnt(of); return { text: `${m} of ${of} completed`, pct: pc((m / of - 0.55) * 2.2) } }
    case 'spot': { const of = raw?.of ?? 4, m = cnt(of); return { text: `${m} of ${of} made`, pct: pc((m / of - 0.5) * 2.2) } }
    case 'gauntlet': { const of = raw?.of ?? 7, m = cnt(of, 2); return { text: `${m} of ${of} caught`, pct: pc((m / of - 0.7) * 3.3) } }
    case 'bench': { const typ = benchTypical(id, pos), n = raw?.reps ?? Math.round(typ * (0.45 + score * 1.1)); return { text: `${n} reps`, pct: pc((n - typ) / 8) } }
    case 'nbench': { const typ = benchTypical(id, pos), n = raw?.reps ?? Math.round(typ * (0.45 + score * 1.1)); return { text: `${n} reps`, pct: pc((n - typ) / 6) } }
    // soccer's academy trial: 30 metres from a standing start, the slalom's clean touches, five shots at the corners
    case 'sprint30': { const s = raw?.secs ?? dashTarget(id, pos, v) + 0.06 - run * 0.12; return { text: `${s.toFixed(2)}s`, pct: pc((dashTypical(id, pos) - s) / 0.14) } }
    // (a clean run at a B is about 5.8 seconds; every heavy touch or clipped pole costs time)
    case 'slalom': { const of = raw?.of ?? 6, m = cnt(of, 2), s = raw?.secs ?? 7.2 - t * 2.4 + (of - m) * 0.35 - run * 0.25; return { text: `${s.toFixed(2)}s, ${m}/${of} clean`, pct: pc((6.1 - s) / 0.6) } }
    case 'finishing': { const of = raw?.of ?? 5, m = cnt(of); return { text: `${m} of ${of} on target`, pct: pc((m / of - 0.55) * 2.4) } }
    // (keep-ups, then the coach's driven balls killed dead: a point a keep-up, three a ball, 15 a pass, 21 the most)
    case 'first-touch': { const of = raw?.of ?? 3, m = cnt(of), u = raw?.ups ?? Math.round(clamp(2 + t * 8 + run * 8, 0, 12)); return { text: `${u} keep-ups, ${m}/${of} controlled`, pct: pc((u + m * 3 - 14) / 6) } }
    // (a registered sport's own drills: baseball's showcase, lib/careerBaseball.js)
    default: return DRILLS_X[id] ? DRILLS_X[id](v, score, raw, pos) : { text: '—', pct: 0 }
  }
}
const DRILLS_X = { ...K_DRILLS }   // (the kicker's workout: lib/careerKicker.js)
export const registerDrills = fns => { Object.assign(DRILLS_X, fns) }
// who the combine's norms read: a lineman runs by his spot (a tackle isn't timed like an edge)
export const combinePos = c => (c.pos === 'dl' ? dlSpot(c) : c.pos)
// Skipping the rest of the workout. Football and basketball (2026-11-16): he sits it out, the way top prospects do
// (Fernando Mendoza in 2026), and the teams go off his tape and his pro day: no numbers, a small cost that grows
// the further down the board he is, and a wider window (stockOf). A drill skipped is { dnp: true }. Soccer and
// baseball: scouts write down a poor one, whatever the trait
export function skipCombine(c) {
  if (sportOf(c).x) {
    const combine = c.draft.combine.map(d => (d.score != null ? d : { ...d, score: 0.3, ...drillValue(d.id, Math.min(c.build[d.trait]?.val ?? 5, 3), 0.3, null, combinePos(c)) }))
    return { ...c, draft: { ...c.draft, combine } }
  }
  const all = c.draft.combine.every(d => d.score == null)
  const combine = c.draft.combine.map(d => (d.score != null ? d : { ...d, score: 0, dnp: true, text: sportOf(c).isBucket ? 'Sat out' : 'Pro day', pct: null }))
  return { ...c, draft: { ...c.draft, combine, ...(all ? { sat: true } : {}) } }
}
// The rooms (football and basketball): an answer is the answer's own stock; a skipped interview (answer SKIP_TALK)
// tells that team he isn't interested
export const SKIP_TALK = -1
export const talkSkipped = x => x?.answer === SKIP_TALK
const answerOf = x => (x?.answer == null || talkSkipped(x) ? null : x.a?.[x.answer] ?? null)
// what an interview does to his stock with everyone (a skip: a little, some teams notice it)
const talkStock = x => (talkSkipped(x) ? -0.3 : answerOf(x)?.stock ?? 0)
// each room's read of him: { int: the answers' stock, skip: he skipped it }
function draftRooms(c) {
  const out = {}
  for (const x of c.draft?.interviews ?? []) {
    if (!x.team || x.answer == null) continue
    const o = (out[x.team] ??= { int: 0, skip: false })
    if (talkSkipped(x)) o.skip = true
    else o.int += answerOf(x)?.stock ?? 0
  }
  return out
}
export function recordCombine(c, id, score, raw = null) {
  const combine = c.draft.combine.map(d => (d.id === id ? { ...d, score, ...drillValue(id, c.build[d.trait]?.val ?? 5, score, raw, combinePos(c)) } : d))
  return { ...c, draft: { ...c.draft, combine } }
}
// (an era's draft is the real one of its year: its own rounds, each as long as it was, lib/era.js eraDraftInfo)
const maxPick = S => S.draft.maxPick ?? S.teams.length * S.draft.rounds
export const pickLabel = (overall, sport = 'nfl') => { const S = tableOf(sport) ?? SPORT.nfl, L = S.draft.label?.(overall); if (L) return L; const n = S.teams.length; const round = Math.ceil(overall / n); return { round, slot: overall - (round - 1) * n } }
export function stockOf(c) {
  const S = sportOf(c), d = c.draft
  // (out of College Football, ENTER THE NFL DRAFT: the college season's projection is the window he starts from,
  // c.college.proj = [lo, hi] overall picks, components/cfb/cfbShared.js draftProj, in place of the OVR's: a
  // projected top-10 pick goes about there, a Day 3 grade on Day 3. The combine and the rooms move it as below)
  const proj = c.college?.proj
  const [lo0, hi0] = Array.isArray(proj) && proj.length === 2 ? [clamp(proj[0], 1, maxPick(S)), clamp(proj[1], 1, maxPick(S))] : S.draft.stock(isTwoWay(c) ? Math.round(twoWayValue(c)) : c.ovr, c.pos, c)
  // the combine moves the window, the interviews too (less, in a two-round draft).
  // A combine barely moves a top pick (the tape already decided it) and can be
  // worth a round or more to a mid-rounder
  const mid = (lo0 + hi0) / 2
  const span = S.isBucket ? 0.5 + mid * 0.08 : 4 + mid * 0.4   // (the NBA combine barely matters)
  const played = d.combine.filter(x => x.pct != null)
  // (a college projection already has his tools in it: the tape showed how fast he is and how hard he throws. So
  // his workout is read against a decent one for his own traits, and only how he tested on the day moves him)
  const par = Array.isArray(proj) && played.length ? played.reduce((s, x) => s + drillValue(x.id, c.build[x.trait]?.val ?? 5, 0.6, null, combinePos(c)).pct, 0) / played.length : 0
  const comb = played.length ? played.reduce((s, x) => s + x.pct, 0) / played.length - par : 0
  const inter = (d.interviews ?? []).reduce((s, x) => s + talkStock(x), 0)
  // (sat out the combine, football and basketball: the pro day. A top-ten talent loses about a pick, a late first
  // about three, a Day 2 grade five to nine, and the window widens: nobody timed him)
  const dnp = d.combine.length ? d.combine.filter(x => x.dnp).length / d.combine.length : 0
  const sat = dnp * Math.min(16, S.isBucket ? 0.2 + mid * 0.03 : 0.3 + mid * 0.12)
  const wide = dnp * (S.isBucket ? 1 : 2 + (hi0 - lo0) * 0.25)
  // (a college résumé, START IN COLLEGE: c.college.stock picks earlier, or later, a nudge of at most seven)
  const shift = Math.round(-comb * span - inter * (S.isBucket ? 0.6 : 2) - (c.college?.stock ?? 0) + sat)     // a good answer: about two picks earlier
  // football: the first pick is a quarterback's, or a generational talent's (97+: Ja'Marr Chase-level or better);
  // a 94+ can go 2nd, anyone else 3rd at best
  const top = S.isBucket || c.pos === 'qb' || c.ovr >= 97 ? 1 : c.ovr >= 94 ? 2 : 3
  const lo = clamp(Math.round(lo0 + shift - wide / 2), top, maxPick(S)), hi = clamp(Math.round(hi0 + shift + wide / 2), lo, maxPick(S))
  return { lo, hi, loP: pickLabel(lo, sportKey(c)), hiP: pickLabel(hi, sportKey(c)), shift }
}
// The range in draft-room terms: "Late 1st – mid 2nd round"
const ordinal = n => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`)
const band = (o, sport) => { const { round, slot, n = (tableOf(sport) ?? SPORT.nfl).teams.length } = pickLabel(o, sport); return { round, part: slot <= Math.ceil(n / 3) ? 'Early' : slot <= Math.ceil(n * 2 / 3) ? 'Mid' : 'Late' } }
export function stockText(c) {
  if (sportOf(c).x?.academyText) return sportOf(c).x.academyText(c)
  const { lo, hi } = stockOf(c)
  const a = band(lo, sportKey(c)), b = band(hi, sportKey(c))
  if (a.round === b.round) return a.part === b.part ? `${a.part} ${ordinal(a.round)} round` : `${a.part}–${b.part.toLowerCase()} ${ordinal(a.round)} round`
  return `${a.part} ${ordinal(a.round)} – ${b.part.toLowerCase()} ${ordinal(b.round)} round`
}
export const pickText = (o, sport) => { const { round, slot } = pickLabel(o, sport); return `Round ${round}, Pick ${slot}` }
// The pick a team holds nearest your projected range (every round runs in the same order)
export function teamPick(c, team) {
  const order = draftOrder(c), N = order.length, S = sportOf(c)
  const { lo, hi } = stockOf(c), mid = (lo + hi) / 2
  const I = oldEra(c) ? S.draft.info?.() : null
  if (I) { const mine = I.main.filter(x => x.team === team); return mine.length ? mine.reduce((a, b) => (Math.abs(b.o - mid) < Math.abs(a.o - mid) ? b : a)).o : Math.round(mid) }
  const slot = order.indexOf(team) + 1
  let best = slot
  for (let o = slot; o <= maxPick(S); o += N) if (Math.abs(o - mid) < Math.abs(best - mid)) best = o
  return best
}
// How a room took an answer
export const REACTION = st => (st >= 2 ? 'Loved it' : st >= 1 ? 'Liked it' : st === 0 ? 'No change' : st >= -1 ? 'Not a fan' : 'Turned off')
// How much this team wants this position at this round, from its roster (basketball: need alone)
function wantFor(c, short, round) {
  const want = sportOf(c).draft.want
  return want ? want(makeRoster(short, sportKey(c)), c.pos, round) : 1
}
// A back, a receiver or a tight end on draft day: a room with a quarterback and a line is a better landing
// spot, and it comes up more (supportW: the slot still decides who's on the clock, so a top-five pick still
// mostly goes to a bad team, as it does). Others: 1
const draftLean = (c, short) => (SKILL[c.pos] && !sportOf(c).isBucket ? supportSoft(c.pos, teamFit(short, c.pos, { sport: sportKey(c), spot: lineSpot(c) })) : 1)
// The order: worst teams first, with some noise
function draftOrder(c) {
  const S = sportOf(c)
  const r = seeded(`draft-${c.seed}`)
  // (football: by today's rosters and staffs, the same ratings the team cards show)
  const now = S.talent ? rateBase(S).year0 : null
  const order = S.teams.map(t => ({ ...S.teamOf(t.short), ...(now?.[t.short] ?? {}) })).sort((a, b) => (a.off + a.def + r() * 3) - (b.off + b.def + r() * 3)).map(t => t.short)
  return S.isBucket && !S.isSoccer ? nbaLottery(order, r) : order
}
// (basketball, 12-17, a player: "always drafted to the Nets": the order was worst-first, so the same two or three teams
// held the top picks every time.) The NBA's lottery since 2019: the 14 teams out of the playoffs draw for the first four
// picks at the real odds (14, 14, 14, 12.5, 10.5, 9, 7.5, 6, 4.5, 3, 2, 1.5, 1, 0.5 per cent); the rest follow in order
const LOTTO = [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5]
function nbaLottery(order, r) {
  const pool = order.slice(0, LOTTO.length).map((t, i) => ({ t, w: LOTTO[i] })), won = []
  for (let k = 0; k < 4; k++) {
    let roll = r() * pool.reduce((s, x) => s + x.w, 0), i = 0
    while (i < pool.length - 1 && (roll -= pool[i].w) > 0) i++
    won.push(pool.splice(i, 1)[0].t)
  }
  return [...won, ...pool.map(x => x.t), ...order.slice(LOTTO.length)]
}

// ── The football draft (2026-11-16, from a player's report the owner passed on: a quarterback whose stock had
// dropped still went in the first round to the Bears, who have theirs, and a receiver always went to the Browns
// or the Jets, who needed a quarterback). It runs the way the real one does:
//  · THE ORDER (nflPicks): the 2025 records (lib/franchise2/lastSeason.js), the teams out of the playoffs worst
//    first, then the playoff teams by the round they went out; where the game's rosters know who really picked at a
//    spot (data/draft-2026.js), that team picks there (the real trades: the Giants at 5 and 10, the Jets at 2, 16, 30).
//  · THE NEEDS (nflNeeds): each roster before the draft (its 2026 draftees taken off): the weakest starter at each
//    spot, a starter 31 or older, a hole. A team with its quarterback (80+ and 34 or younger, or 74+ at 25 or
//    younger) doesn't take one in the first two rounds; one with an old starter wants his successor.
//  · THE BOARD (nflBoard): the real class at its real picks, and a made-up class around it (Franchise's,
//    lib/franchise2/draft.js makeClass: real schools, the big programs at the top), ranked with each spot's real
//    value: a quarterback, an edge and a tackle up, a back, a tight end and a safety down, a kicker last. The player
//    sits at a rank drawn inside his projected window (stockOf).
//  · THE PICKS (nflDraft): each team takes the best man for it, his rank, its need at his spot and its own read of
//    him (about a point); a team that took a man at a spot needs it less. For the player, how his interview went:
//    a team he turned off passes on him unless he has slid well past his slot; one he skipped is a little cooler.
import { DRAFT_2026 } from '../data/draft-2026.js'
import { lastSeason } from './franchise2/lastSeason.js'
// the made-up class is Franchise's, loaded when the draft is near (the Draft screen calls this; the checks too).
// Without it the board still fills: the same mix of spots, made-up names, no schools
let DRAFT_X = null, draftXp = null
export const loadDraftClass = () => (draftXp ??= Promise.all([import('./franchise2/draft.js'), import('../data/cfb-teams.js')])
  .then(([d, t]) => (DRAFT_X = { makeClass: d.makeClass, school: Object.fromEntries(t.CFB_TEAMS.map(x => [x.short, x.school])) }))
  .catch(() => null))
const ND_N = 32, ND_LAST = 224
// a real pick's number (compensatory picks from the 3rd round on) onto the game's 32-a-round slots
const ND_START = [1, 33, 65, 103, 141, 177, 221], ND_LEN = [32, 32, 38, 38, 36, 44, 37]
const ndSlot = n => { let r = 0; while (r < 6 && n >= ND_START[r + 1]) r++; return r * ND_N + 1 + clamp(Math.floor((n - ND_START[r]) * ND_N / ND_LEN[r]), 0, ND_N - 1) }
const ND_END = { 'LOST WILD CARD': 1, 'LOST DIVISIONAL': 2, 'LOST AFC CHAMPIONSHIP': 3, 'LOST NFC CHAMPIONSHIP': 3, 'LOST SUPER BOWL LX': 4, 'WON SUPER BOWL LX': 5 }
// equal records: the real 2026 order (the strength-of-schedule tiebreak), then by name
const ND_TIE = ['LV', 'NYJ', 'ARI', 'TEN', 'NYG', 'CLE', 'WAS', 'NO', 'KC', 'CIN', 'MIA', 'DAL', 'ATL', 'BAL', 'TB', 'IND', 'DET', 'MIN']
const REAL_GROUP = { QB: 'qb', RB: 'rb', WR: 'wr', TE: 'te', LT: 'ot', RT: 'ot', LG: 'og', RG: 'og', C: 'c', EDGE: 'edge', DT: 'dt', LB: 'lb', CB: 'cb', S: 's', K: 'k' }
const GROUP_LABEL = { qb: 'QB', rb: 'RB', wr: 'WR', te: 'TE', ot: 'OT', og: 'G', c: 'C', edge: 'EDGE', dt: 'DT', lb: 'LB', cb: 'CB', s: 'S', k: 'K' }
const GROUP_WORD = { qb: 'quarterback', rb: 'running back', wr: 'wide receiver', te: 'tight end', ot: 'offensive tackle', og: 'guard', c: 'center', edge: 'edge rusher', dt: 'defensive tackle', lb: 'linebacker', cb: 'cornerback', s: 'safety', k: 'kicker' }
// (Franchise's position values, lib/franchise2/draft.js GROUP_V)
const GROUP_VALUE = { qb: 3, edge: 1.8, ot: 1.4, cb: 1, wr: 0.7, dt: 0.3, s: -0.8, lb: -1.2, og: -1.7, c: -2, te: -1.6, rb: -1.8, k: -14 }
const GROUP_STARTERS = { qb: 1, rb: 1, wr: 3, te: 1, ot: 2, og: 2, c: 1, edge: 2, dt: 2, lb: 2, cb: 2, s: 2, k: 1 }
const DRAFTEES = DRAFT_2026.map(x => x[3])
// the player's spot on a draft board
export const draftGroup = c => (c.pos === 'ol' ? REAL_GROUP[olSpot(c)] ?? 'ot' : c.pos === 'dl' ? (dlSpot(c) === 'dt' ? 'dt' : 'edge') : c.pos === 'db' ? dbSpot(c) : c.pos)
// THE ORDER, a career's own (2026-12-11, players: "you pretty much end up on the same teams every time"): last season
// played again for each career, the way any season could have gone. Each team's real 2025 record regressed halfway to
// .500 is its strength (about half of a season's record is the bounces), seventeen games rolled on it, worst record
// first and the ties by the coin. The bad teams are still mostly the bad teams; which of them picks first changes career to career. The real
// draftees stay with the teams that took them: each real pick is that team's pick in its round, wherever the order put it
// (a team that really picked twice in a round takes the nearest free slot, the way the trade moved it).
const ND_PICKS = new Map()
function nflPicks(seed = null) {
  const k = seed ?? ''
  if (ND_PICKS.has(k)) return ND_PICKS.get(k)
  const key = s => { const x = lastSeason(s) ?? { w: 8, l: 9, t: 0, end: 'MISSED PLAYOFFS' }; return [ND_END[x.end] ?? 0, (x.w + x.t / 2) / Math.max(1, x.w + x.l + x.t)] }
  const tie = s => { const i = ND_TIE.indexOf(s); return i < 0 ? 99 : i }
  let order = NFL_TEAMS.map(t => t.short).sort((a, b) => { const A = key(a), B = key(b); return A[0] - B[0] || A[1] - B[1] || tie(a) - tie(b) || (a < b ? -1 : 1) })
  if (seed != null) {
    const r = seeded(`${seed}-nd-order`)
    const won = Object.fromEntries(order.map(s => { const p = 0.5 + (key(s)[1] - 0.5) * 0.5; let w = 0; for (let i = 0; i < 17; i++) if (r() < p) w++; return [s, w + r() * 0.5] }))
    order = [...order].sort((a, b) => won[a] - won[b])
  }
  const picks = Array.from({ length: ND_LAST }, (_, i) => ({ o: i + 1, team: order[i % ND_N], real: null }))
  for (const [n, team, pos, name, school] of DRAFT_2026) {
    const at = ndSlot(n), base = Math.floor((at - 1) / ND_N) * ND_N
    // (his team's own pick in that round; taken already, or the real order: the free slot nearest the real one)
    let o = seed != null ? base + 1 + order.indexOf(team) : at
    if (picks[o - 1].real) { const free = Array.from({ length: ND_N }, (_, j) => base + 1 + j).filter(x => !picks[x - 1].real).sort((a, b) => Math.abs(a - at) - Math.abs(b - at)); if (!free.length) continue; o = free[0] }
    picks[o - 1] = { o, team, real: { name, g: REAL_GROUP[pos] ?? 'lb', school, rank: at } }
  }
  if (ND_PICKS.size > 8) ND_PICKS.delete(ND_PICKS.keys().next().value)
  ND_PICKS.set(k, picks)
  return picks
}
// a team's needs before the draft, 0 (none) to 4 (a hole), by board spot, and whether it has its quarterback
const ND_NEED = {}
export function draftNeeds(short) {
  if (ND_NEED[short]) return ND_NEED[short]
  const ro = makeRoster(short, 'nfl', 0, DRAFTEES)
  const g = { qb: ro.qb ?? [], rb: ro.rb ?? [], wr: ro.wr ?? [], te: ro.te ?? [], k: ro.k ?? [], lb: ro.lb ?? [], ot: [], og: [], c: [], edge: [], dt: [], cb: [], s: [] }
  for (const p of ro.ol ?? []) { const k = REAL_GROUP[olSlotOf(p)]; if (k) g[k].push(p) }
  for (const p of ro.dl ?? []) g[dlSpotOf(p) === 'dt' ? 'dt' : 'edge'].push(p)
  for (const p of ro.db ?? []) g[spotOf(p) === 's' ? 's' : 'cb'].push(p)
  const need = {}
  for (const [k, list] of Object.entries(g)) {
    // (a made-up man filling a spot, rookie: true, is no answer there)
    const men = list.map(p => ({ ovr: p.rookie ? Math.min(p.ovr, 70) : p.ovr, age: p.age ?? 27 })).sort(byOvr)
    const n = GROUP_STARTERS[k], worst = men[n - 1]?.ovr ?? 62
    const old = men.slice(0, n).some(p => p.age >= (k === 'k' ? 38 : k === 'qb' ? 36 : 31))
    need[k] = clamp((84 - worst) / 3 + (old ? 0.7 : 0), 0, 4)
  }
  const qb = (ro.qb ?? []).filter(p => !p.rookie).sort(byOvr)[0]
  const franchise = !!qb && ((qb.ovr >= 80 && qb.age <= 34) || (qb.age <= 25 && qb.ovr >= 74))
  if (franchise) need.qb = 0
  else if (qb && qb.ovr >= 80) need.qb = Math.max(need.qb, 1.8)   // (a good starter near the end: his successor)
  return (ND_NEED[short] = { need, franchise })
}
const nflNeeds = draftNeeds
// a board rank's worth, in grade points: No. 1 about 99, No. 10 about 88, No. 32 about 82, No. 100 about 74, No. 180
// about 68 (the straight part keeps a Day 3 grade on Day 3: without it, need alone moved a late-round man a round up)
const ndValue = rank => 99 - 4.5 * Math.log(Math.max(1, rank)) - 0.04 * rank
// a stable bell (sd about 1) from two integers: a team's own read of a man, the same every time it's read
const ndMix = (a, b) => { let h = Math.imul(a ^ 0x9E3779B1, 0x85EBCA77) ^ Math.imul((b + 0x7F4A7C15) | 0, 0xC2B2AE3D); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15; return (h >>> 0) / 4294967296 }
const ndBell = (a, b) => (ndMix(a, b) + ndMix(a, b + 1) + ndMix(a, b + 2) - 1.5) * 2
const GEN_MIX = [['qb', 15], ['rb', 22], ['wr', 40], ['te', 18], ['ol', 52], ['dl', 50], ['lb', 30], ['db', 49], ['k', 2]]
const GEN_SEEN = new Map()
function genClass(seed) {
  const key = `${seed}|${!!DRAFT_X}`
  if (!GEN_SEEN.has(key)) { if (GEN_SEEN.size > 6) GEN_SEEN.clear(); GEN_SEEN.set(key, makeGen(seed)) }
  return GEN_SEEN.get(key)
}
function makeGen(seed) {
  if (DRAFT_X) {
    const F = { seed: `${seed}-crclass`, year: FIRST_SEASON }
    DRAFT_X.makeClass(F)
    return F.dc.map(x => ({ name: x.n, g: x.p === 'ol' ? REAL_GROUP[x.s] ?? 'og' : x.p === 'dl' || x.p === 'db' ? x.s : x.p, school: DRAFT_X.school[x.col] ?? null, v: x.pk - (x.hb ?? 0) }))
  }
  const r = seeded(`${seed}-crclass`), out = []
  for (const [p, n] of GEN_MIX) for (let i = 0; i < n; i++) out.push({ name: rookieName(r, p), g: p === 'ol' ? ['ot', 'og', 'c', 'og', 'ot'][i % 5] : p === 'dl' ? (i % 2 ? 'dt' : 'edge') : p === 'db' ? (i % 5 < 3 ? 'cb' : 's') : p, school: null, v: 98 - 30 * Math.pow(r(), 0.6) })
  return out
}
// the made-up class ranked around the real one: the real men hold their real picks' ranks, the rest fill the gaps
function nflBoard(c) {
  const real = new Set(nflPicks(c.seed).filter(p => p.real).map(p => p.real.rank)), h = hashN(c.seed)
  const gen = genClass(c.seed).map((x, i) => ({ ...x, id: i + 1, s: x.v + (GROUP_VALUE[x.g] ?? 0) + ndBell(h, i * 3) })).sort((a, b) => b.s - a.s)
  let rank = 0
  for (const x of gen) { do rank++; while (real.has(rank)); x.rank = rank }
  return gen
}
// The night: the picks in order until a team takes him. Returns { mine: the pick (null: undrafted), ticker: the
// picks before his, rank: his place on the board }
function nflNight(c) {
  const g = draftGroup(c), picks = nflPicks(c.seed), board = nflBoard(c)
  const r = seeded(`nfldraft-${c.seed}`)
  const { lo, hi } = stockOf(c)
  const rank = clamp(Math.round(lo + (hi - lo) * (r() + r()) / 2), 1, 260)
  const rooms = draftRooms(c)
  const needs = Object.fromEntries(NFL_TEAMS.map(t => { const n = nflNeeds(t.short); return [t.short, { need: { ...n.need }, franchise: n.franchise }] }))
  const h = hashN(c.seed)
  const score = (s, rk, grp, id, rd) => {
    const T = needs[s]
    const block = grp === 'qb' && T.franchise ? (rd <= 2 ? -30 : rd === 3 ? -5 : -1) : 0
    // (a need of 4 is worth about half again a man's rank: a team with a hole reaches, it doesn't reach a round; a
    // quarterback-needy team reaches furthest in the first round)
    return ndValue(rk) + 0.55 * (grp === 'qb' ? (rd === 1 ? 1.5 : 1.2) : 1) * (T.need[grp] ?? 0) + ndBell(h ^ hashN(s), id * 5) + block
  }
  const taken = new Set(), ticker = []
  for (const p of picks) {
    const rd = Math.ceil(p.o / ND_N), s = p.team
    // the man the team takes if not him: the real pick (the one it really made: read as at least a real need there,
    // and half a point for having made it), or its best on the board
    // (a man ranked at or behind the player sits one place further down: the player is on the board too)
    const at = x => x.rank + (x.rank >= rank ? 1 : 0)
    let alt = p.real, altS = alt ? score(s, at(alt), alt.g, 5000 + alt.rank, rd) + 0.55 * Math.max(0, 2 - (needs[s].need[alt.g] ?? 0)) + 0.5 : -1e9
    if (!alt) { let seen = 0; for (const x of board) { if (taken.has(x.id)) continue; const v = score(s, at(x), x.g, x.id, rd); if (v > altS) { altS = v; alt = x } if (++seen >= 45) break } }
    const R = rooms[s]
    const me = score(s, rank, g, 0, rd) + (R ? (R.int > 0 ? R.int * 1.6 : R.int * 1.5) - (R.skip ? 0.8 : 0) : 0)
    // (a room he turned off: only once he has slid well past where the board had him)
    const sour = R && R.int < 0 && p.o - rank < Math.max(6, 0.35 * rank)
    if (!sour && me > altS) return { mine: p, ticker, rank }
    if (!alt) continue
    if (!p.real) taken.add(alt.id)
    ticker.push({ o: p.o, ...pickLabel(p.o), team: s, player: alt.name, pos: GROUP_LABEL[alt.g] ?? '', col: alt.school ?? null, ...(p.real ? { real: true } : {}) })
    const T = needs[s]
    if (alt.g === 'qb') { T.need.qb = 0; if (rd <= 2) T.franchise = true } else T.need[alt.g] = (T.need[alt.g] ?? 0) * 0.35
  }
  return { mine: null, ticker, rank }
}
export const draftNight = nflNight   // (scripts/moments/draft-check.mjs)
function nflDraft(c) {
  const S = sportOf(c)
  const { mine: p, ticker, rank } = nflNight(c)
  // a kicker nobody took before the draft's last picks wasn't drafted at all: he signs, three years at the
  // minimum, with the team that needs a leg most (and didn't mind him in the room)
  const udfa = !p || (c.pos === 'k' && p.o >= 216)
  let team = p?.team
  if (udfa) {
    const rooms = draftRooms(c), r = seeded(`nfludfa-${c.seed}`)
    const g = draftGroup(c)
    team = NFL_TEAMS.map(t => ({ t: t.short, v: (nflNeeds(t.short).need[g] ?? 0) + r() * 1.5 - ((rooms[t.short]?.int ?? 0) < 0 ? 5 : 0) })).sort((a, b) => b.v - a.v)[0].t
  }
  const before = udfa ? ticker.slice(-5) : ticker.slice(-8)
  const me = udfa ? { o: ND_LAST + 1, round: S.draft.rounds, slot: 0, team, you: true, udfa: true } : { o: p.o, ...pickLabel(p.o, c.sport), team, you: true }
  const picks = [...before, me]
  const roster = makeRoster(team, sportKey(c))
  const fit = teamFit(team, c.pos, { roster, name: c.name, sport: sportKey(c), spot: lineSpot(c) })
  const contract = udfa ? { kind: 'rookie', years: 3, left: 3, perYear: 0.9, option: false, udfa: true } : rookieDeal(c, S, p.o)
  const met = (c.draft.interviews ?? []).some(x => x.team === team && !talkSkipped(x))
  const lbl = udfa ? null : pickLabel(p.o, c.sport)
  const text = udfa ? `Went undrafted. Signed with the ${fit.name} as a free agent the night the draft ended` : `Drafted in round ${lbl.round}, pick ${lbl.slot} (No. ${p.o} overall) by the ${fit.name}${met ? ' (they interviewed him)' : ''}`
  return { ...c, phase: 'draft', step: 'day', draft: { ...c.draft, picks, pick: me, rank }, team, roster, fit, contract, decisions: [...c.decisions, ...(c.draft.sat ? [{ year: 1, text: 'Sat out the combine and worked out at his pro day' }] : []), { year: 1, text }] }
}
// The call from the podium: "With the 14th pick in the 2026 NFL Draft, the Cincinnati Bengals select Cole Norwood,
// wide receiver, Ohio State." (a later round: "With the 14th pick in the second round, No. 46 overall, …")
const ROUND_WORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh']
const nth = n => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
const HOOP_WORD = { PG: 'point guard', SG: 'shooting guard', SF: 'small forward', PF: 'power forward', C: 'center' }
export function draftCall(c) {
  const p = c.draft?.pick, S = sportOf(c)
  if (!p || p.udfa || !c.fit?.name || S.isSoccer) return null
  // (basketball before the eighties: a guard, a forward or a center; football before 2005: a defensive end, not an edge)
  const what = c.sport === 'nfl' ? (oldEra(c) ? eraSay(S, GROUP_WORD[draftGroup(c)]) : GROUP_WORD[draftGroup(c)]) : S.isBucket ? (oldEra(c) && !eraHas(S, 'fivePos') ? { PG: 'guard', SG: 'guard', SF: 'forward', PF: 'forward', C: 'center' }[hoopSpot(c)] : HOOP_WORD[hoopSpot(c)]) : null
  const school = c.college?.schoolName ?? c.college?.school ?? null
  const at = p.round === 1 ? `the ${nth(p.o)} pick in the ${c.seasons?.[0]?.season ?? c.season ?? FIRST_SEASON} ${p.league ?? S.league} Draft` : `the ${nth(p.slot)} pick in the ${ROUND_WORD[p.round - 1] ?? nth(p.round)} round, No. ${p.o} overall`
  return `With ${at}, the ${c.fit.name} select ${c.name}${what ? `, ${what}` : ''}${school ? `, ${school}` : ''}.`
}
// After the combine: four teams from around your projected slot sit you down
// One real team from your division (the same one all offseason)
function divRival(c) {
  if (c.sport === 'bucket' || !c.team) return null
  const S = sportOf(c), me = S.teamOf(c.team)
  if (!me.div) return null
  const mates = S.teams.map(t => S.teamOf(t.short)).filter(t => t.div === me.div && t.short !== me.short)
  if (!mates.length) return null
  const t = mates[Math.floor(seeded(`${c.seed}-div-${c.year}`)() * mates.length)]
  return { ...t, nick: fullNames() ? t.name : nick(t.name), div: me.div }
}
// ── The press: what a team's own people and its writers ask him (lib/careerPress.js) ──
// The career as one team sees it: who is on its roster, who plays his spot, how he got there, what he has done
// there. team: his own, or one he is meeting before the draft. null: a sport with no team lore (baseball).
const DEF_POS = new Set(['db', 'dl', 'lb'])
// everyone on a roster somewhere in the league this year: a great who left and still plays is not asked about as if
// his career were over. Kept for the career and the year (a league's rosters are not built on every render)
const ACTIVE = new Map()
function activeNames(c) {
  const key = `${c.sport}-${c.seed}-${c.season}-${c.team ?? ''}-${c.phase}`
  if (!ACTIVE.has(key)) {
    if (ACTIVE.size > 12) ACTIVE.clear()
    ACTIVE.set(key, sportOf(c).teams.flatMap(t => Object.values(rosterFor(c, t.short) ?? {}).filter(Array.isArray).flat().map(p => p?.name)).filter(Boolean))
  }
  return ACTIVE.get(key)
}
function pressView(c, team = c.team) {
  const S = sportOf(c), t = team ? S.teamOf(team) : null
  // (another era, or an imported league: the team lore is today's clubs', their greats and their titles through 2025.
  // None of it is asked there: the rooms keep the bank's questions)
  if (!t || !hasLore(c.sport) || c.era) return null
  const ro = rosterFor(c, team)
  const names = Object.values(ro ?? {}).filter(Array.isArray).flat().map(p => p?.name).filter(n => n && n !== c.name)
  const mine = team === c.team
  const dc = depthChart(mine ? c : { ...c, team, roster: ro, contract: {}, lastRole: null }, ro)
  const best = dc.all.find(p => !p.you && !p.out) ?? null
  const here = (c.seasons ?? []).filter(s => s.team === team)
  const yr = y => (y ?? FIRST_SEASON) + (c.sport === 'nfl' ? 0 : 1)   // (basketball and soccer: the year the season ends)
  const R = recordStat(c.pos)
  const totals = R ? { [R.key]: here.reduce((a, s) => a + (s.stats?.[R.key] ?? 0), 0) } : {}
  const last = c.seasons[c.seasons.length - 1] ?? null, lastHere = last?.team === team ? last : null
  const rookie = !c.seasons.length && !c.unretired
  // how he got here: drafted (a soccer player signs), or the summer's move as the decisions have it
  const how = rookie ? (S.isSoccer ? 'sign' : 'draft') : S.isSoccer ? 'sign' : (c.decisions ?? []).some(d => d.year === c.year && /traded|dealt/i.test(d.text ?? '')) ? 'trade' : 'sign'
  // a name the room treats as one: a first-round projection before the draft, a high pick after it, a starter of standing later
  const pk = c.draft?.pick
  const top = c.phase === 'draft' && !c.team ? S.isSoccer || stockOf(c).hi <= (S.isBucket ? 30 : 64)
    : rookie && !S.isSoccer ? !!pk && !pk.udfa && pk.round <= (S.isBucket ? 1 : 2)
    : (dc.starter && c.ovr >= 80) || c.ovr >= 85
  // soccer: the seasons the career saw this club top his league's table (the tables it kept), his own titles aside
  const alsoWon = S.isSoccer ? (c.seasons ?? []).filter(s => s.table?.[0]?.[0] === team).map(s => yr(s.season)) : []
  const real = c.sport === 'nfl' && rookie ? lastSeason(team) : null
  return {
    sport: c.sport, team, name: t.name, nick: nickOf(S, team), pos: c.pos, spot: S.isBucket ? hoopSpot(c) : null, player: c.name, league: t.league ?? null,
    // (the best man at his own spot: where one man starts there, a point guard, a left tackle, he is the job, not a partner)
    year: yr(c.season), roster: names, active: activeNames(c), star: best && best.ovr >= 84 ? { name: best.name, ovr: best.ovr, rival: dc.starters === 1 } : null, ahead: !dc.starter, starter: dc.starter,
    spotWord: S.isBucket ? { PG: 'point guard', SG: 'shooting guard', SF: 'small forward', PF: 'power forward', C: 'center' }[hoopSpot(c)] : c.pos === 'ol' ? { LT: 'left tackle', LG: 'left guard', C: 'center', RG: 'right guard', RT: 'right tackle' }[olSpot(c)] ?? null : null,
    ovr: c.ovr, rep: c.rep ?? 5, here: here.length, proYears: (c.seasons ?? []).length, first: !here.length, how, top,
    titlesHere: here.filter(s => s.champion).map(s => yr(s.season)), alsoWon,
    lastHere: lastHere ? { wins: lastHere.wins, losses: lastHere.losses, champion: !!lastHere.champion } : null,
    real: real ? { w: real.w, l: real.l, rec: real.rec } : null,
    chase: recordChase({ sport: c.sport, team, pos: c.pos, totals, last: lastHere?.stats ?? null, roster: names }),
  }
}
// The team's own question in most of the rooms: the man at his position there, its last season, the standard at his
// position, the wait for a title, a rival. The other rooms keep the bank's question, and so does any team with
// nothing to ask (the answers still move his stock the same way: an INTERVIEWS-shaped question)
function teamRooms(c) {
  const list = c.draft?.interviews ?? []
  if (!list.length || !hasLore(c.sport)) return c
  const r = seeded(`rooms-${c.seed}`), used = []
  const interviews = list.map(x => {
    if (x.answer != null || !x.team || r() >= 0.75) return x
    const v = pressView(c, x.team), q = v ? roomQuestion(v, r, used) : null
    if (!q) return x
    used.push(q.kind)
    return { ...x, who: q.who, q: q.q, a: [...q.a].sort(() => r() - 0.5), lore: q.id }
  })
  return { ...c, draft: { ...c.draft, interviews } }
}
// The press conference on the hub before a season: his first one with a team (after the draft, a trade, a signing),
// or media day when there is something to ask (he won it all there, a franchise record is in reach, a great's number
// is on the wall, the team has waited a long time). One question; null when there is none this year, or it is done.
// c.press = { at: the season it was dealt for, seen: the questions he has had, said: his answer, vow: the season a
// bold answer rides on }
export function pressFor(c) {
  if (!c || c.phase !== 'preseason' || !c.team || c.press?.at === c.seasons.length) return null
  const v = pressView(c)
  return v ? pressQuestion(v, seeded(`${c.seed}-press-${c.seasons.length}-${c.team}`), c.press?.seen ?? []) : null
}
// his answer (k: which one; -1 or null: no comment, nothing changes)
export function answerPress(c, k = -1) {
  const q = pressFor(c)
  if (!q) return c
  const at = c.seasons.length, a = k != null && k >= 0 ? q.a[k] : null, T = a ? PRESS_TONES[a.tone] ?? {} : {}
  const press = { at, seen: [...(c.press?.seen ?? []), q.id].slice(-24), vow: T.vow ? at : c.press?.vow ?? null, said: a ? { who: q.who, q: q.q, t: a.t, tone: a.tone } : null }
  const side = DEF_POS.has(c.pos) ? 'def' : 'off'
  return {
    ...c, press,
    ...(T.rep ? { rep: clamp((c.rep ?? 5) + T.rep, 1, 10) } : {}),
    ...(T.side ? { nextMods: { ...(c.nextMods ?? {}), [side]: r10(((c.nextMods ?? {})[side] ?? 0) + T.side) } } : {}),
  }
}
// what the hub says under the answer he gave: { tag, line } (null: no comment, or nothing said this year)
export function pressSaid(c) {
  const s = c?.press?.at === c?.seasons?.length ? c.press.said : null
  if (!s) return null
  const T = PRESS_TONES[s.tone] ?? {}
  const side = DEF_POS.has(c.pos) ? 'defense' : sportOf(c).isSoccer ? 'attack' : 'offense'
  return { ...s, tag: T.tag ?? '', line: T.side ? `${T.line} Team ${side} +${T.side} this season.` : T.line ?? '' }
}
// a bold answer, a season on: backed up (+1), not (−1), or neither
const pressVow = (c, perf) => (c.press?.vow === c.seasons.length ? (perf >= 0.55 ? 1 : perf < 0.3 ? -1 : 0) : 0)
export function setupInterviews(c) {
  if (sportOf(c).x?.interviews) return teamRooms(sportOf(c).x.interviews(c))
  const S = sportOf(c)
  const r = seeded(`int-${c.seed}`)
  const { lo, hi } = stockOf(c)
  let teams
  if (c.sport === 'nfl' && !c.era) {
    // football: the teams picking around his range that need his spot (a quarterback isn't brought in by a team
    // with its own, unless he's a Day 3 arm); the window widens until there are four
    const g = draftGroup(c), picks = nflPicks(c.seed)
    const w = t => { const n = nflNeeds(t); return g === 'qb' && n.franchise && lo <= 96 ? 0.02 : Math.pow(0.3 + (n.need[g] ?? 0), 1.5) }
    teams = []
    for (let pad = 4; teams.length < 4 && pad < 240; pad += 8) {
      const near = [...new Set(picks.filter(p => p.o >= lo - pad && p.o <= hi + pad).map(p => p.team))]
      teams = near.map(t => ({ t, k: Math.pow(r(), 1 / Math.max(0.001, w(t))) })).sort((a, b) => b.k - a.k).slice(0, 4).map(x => x.t)
    }
  } else {
    const order = draftOrder(c), N = order.length
    const near = []
    // (another era: the clubs that really held the picks around his range)
    const I = oldEra(c) ? S.draft.info?.() : null
    if (I) { for (let pad = 6; near.length < 4 && pad < 600; pad += 10) for (const x of I.main) if (x.team && x.o >= lo - pad && x.o <= hi + pad && !near.includes(x.team)) near.push(x.team) }
    else for (let o = Math.max(1, lo - 6); o <= Math.min(maxPick(S), hi + 6) && near.length < N; o++) { const t = order[(o - 1) % N]; if (!near.includes(t)) near.push(t) }
    // (the rooms that actually want the position; a random order among them)
    // (a back, a receiver or a tight end: the rooms with a quarterback and a line come in more often, draftLean)
    const wantOf = t => wantFor(c, t, Math.ceil(order.indexOf(t) < 0 ? 1 : pickLabel(clamp(teamPick(c, t), 1, maxPick(S)), sportKey(c)).round)) * draftLean(c, t)
    teams = near.map(t => ({ t, k: Math.pow(r(), 1 / Math.max(0.001, wantOf(t))) })).sort((a, b) => b.k - a.k).slice(0, 4).map(x => x.t)
  }
  // (another era: a question in words nobody used yet is not asked: [the first year it is right, what it says])
  const DATED = [[9999, /podcast|online|social media|brand/i], [1995, /wide.zone|run fit|sets vertical|shallow cross|cover (?:2|two|3|three)|hook zone/i], [1975, /shotgun/i], [2008, /green dot/i]]
  const dated = q => { const t = `${q.q} ${(q.a ?? []).map(a => a.t).join(' ')}`, y = oldEra(c)?.season ?? 9999; return DATED.some(([from, re]) => y < from && re.test(t)) }
  const qs = [...(c.pos === 'k' ? K_INTERVIEWS : c.pos === 'dl' ? [...INTERVIEWS.nfl.filter(DL_SWAPS), ...DL_INTERVIEWS] : c.pos === 'lb' ? [...INTERVIEWS.nfl.filter(DL_SWAPS), ...LB_INTERVIEWS] : c.pos === 'ol' ? [...INTERVIEWS.nfl.filter(DL_SWAPS), ...OL_INTERVIEWS] : INTERVIEWS[c.sport] ?? INTERVIEWS.nfl)].filter(q => !oldEra(c) || !dated(q)).sort(() => r() - 0.5).slice(0, teams.length)
  return teamRooms({ ...c, draft: { ...c.draft, interviews: said(c, qs.map((q, i) => ({ ...q, a: [...q.a].sort(() => r() - 0.5), team: teams[i], answer: null }))) } })   // (the answers in a random order: the best one isn't always first)
}
// The career's mini games, picked on the New Career screen: 'simple' (the original quick games,
// MiniGameSimple), 'advanced' (the canvas games, MiniGame) or 'off' (simulated from the grades).
// A save from before the choice had the on/off switch (simGames): on was the canvas games.
export const GAMES_MODES = [['advanced', 'ADVANCED'], ['simple', 'SIMPLE'], ['off', 'NONE']]
export const gamesMode = c => (['simple', 'advanced', 'off'].includes(c?.games) ? c.games : c?.simGames ? 'off' : 'advanced')
export const setGamesMode = (c, mode) => ({ ...c, games: mode, simGames: mode === 'off' })
// ── The body: the real man behind the build's Size chip, his height and weight ──
// (the chip carries them when the builder put them there: DL, LB, OL, basketball, College Football;
// otherwise from his position's pools by name, today's and all-time. Quarterbacks, and the all-time
// backs and receivers, keep theirs in a list of their own.) Soccer and baseball: the durability trait's chip.
const BIO_LISTS = { qb: [QB_PHYSICALS, QB_LEGEND_PHYSICALS], rb: [RB_LEGEND_PHYSICALS], wr: [WR_LEGEND_PHYSICALS] }
const okBio = p => p?.height > 0 && p?.weight > 0
const bodyTrait = (S, pos) => S.durTraitOf?.[pos] ?? S.durTrait ?? 'size'
const dlSub = p => (p.subpos === 'dt' ? 'dt' : 'edge')
export function bodyOf(build, pos, sport = 'nfl') {
  const S = tableOf(sport) ?? SPORT.nfl
  const ch = build?.[bodyTrait(S, pos)]
  if (!ch) return null
  const sub = p => (pos === 'dl' ? dlSub(p) : pos === 'db' ? p.subpos ?? null : null)
  const name = ch.qbFull
  let hit = null
  if (name) for (const list of [S.pool?.[pos] ?? [], ALL_TIME_POOL[pos] ?? []]) {
    for (const p of list) if (p.name === name && (okBio(p) || okBio(ch))) { if (!ch.team || p.team === ch.team) { hit = p; break } hit ??= p }
    if (hit) break
  }
  const spot = ch.subpos ? sub(ch) : hit ? sub(hit) : null
  if (okBio(ch)) return { height: ch.height, weight: ch.weight, sub: spot }
  if (okBio(hit)) return { height: hit.height, weight: hit.weight, sub: spot }
  for (const m of name ? BIO_LISTS[pos] ?? [] : []) if (okBio(m[name])) return { height: m[name].height, weight: m[name].weight, sub: null }
  return null
}
// the build's body, as a broadcast reads it: 6'2" · 215 (null: no bio)
export const careerBody = c => c?.body ?? bodyOf(c?.build, c?.pos, c?.sport)
export const bodyText = (b, sep = ' · ') => (b ? `${Math.floor(b.height / 12)}'${b.height % 12}"${sep}${b.weight}` : null)
// Weight on height at his position: a straight line through the position's real players (today's and
// all-time, an edge against edges and a tackle against tackles, a corner against corners and a safety
// against safeties), and how far off it a man usually sits (sd)
const FRAME_FIT = {}
function frameFit(sport, pos, sub) {
  const k = `${sport}|${pos}|${sub ?? ''}`
  if (FRAME_FIT[k]) return FRAME_FIT[k]
  const S = tableOf(sport) ?? SPORT.nfl
  const seen = new Set(), xs = []
  const add = (name, p, psub) => { if (!okBio(p) || seen.has(name) || (sub && psub !== sub)) return; seen.add(name); xs.push([p.height, p.weight]) }
  for (const p of [...(S.pool?.[pos] ?? []), ...(ALL_TIME_POOL[pos] ?? [])]) add(p.name, p, pos === 'dl' ? dlSub(p) : p.subpos)
  for (const m of BIO_LISTS[pos] ?? []) for (const [name, p] of Object.entries(m)) add(name, p, null)
  if (xs.length < 20) return sub ? frameFit(sport, pos, null) : null
  const n = xs.length, mx = xs.reduce((a, x) => a + x[0], 0) / n, my = xs.reduce((a, x) => a + x[1], 0) / n
  const b = xs.reduce((a, x) => a + (x[0] - mx) * (x[1] - my), 0) / Math.max(1, xs.reduce((a, x) => a + (x[0] - mx) ** 2, 0))
  const sd = Math.max(8, Math.sqrt(xs.reduce((a, x) => a + (x[1] - (my + b * (x[0] - mx))) ** 2, 0) / (n - 2)))
  return (FRAME_FIT[k] = { at: h => my + b * (h - mx), sd })
}
// The frame, football and basketball: his weight against what his position carries at his height, in sds (z).
// Heavy for his height holds up better, light for it ("a thin frame") breaks down more. Far past the
// position's norm stops helping and costs a little (heavy backs and linemen wear their knees and ankles out).
// grade: what it adds to the starting grade, about one either way for a clearly thick or thin frame:
//   z −1.6 and under −1.3 · z 0 → 0 · z +1.25 → +1 (the best of it) · z +2.5 → about 0 · z +3 and up −0.4
// (2026-11-08) WR 6'0" 210: z +1.4, +0.9 · WR 6'4" 210: z −0.5, −0.4 · big 6'10" 240: z +0.1, +0.1 · RB 5'9" 215: z +0.75, +0.6
export function frameOf(c) {
  const S = sportOf(c)
  if (S.isSoccer || S.isBaseball || S.durTrait || S.durTraitOf) return null
  const b = bodyOf(c.build, c.pos, c.sport)
  const fit = b && frameFit(c.sport, c.pos, c.pos === 'dl' || c.pos === 'db' ? b.sub : null)
  if (!fit) return null
  const exp = fit.at(b.height), z = clamp((b.weight - exp) / fit.sd, -4, 5)
  // (2026-11-13, the owner: big builds all started with a poor body) a heavy frame never costs: past +1.25 it eases from
  // +1 to +0.6 and stays there
  const grade = z <= 1.25 ? Math.max(-1.3, 0.8 * z) : Math.max(0.6, 1 - 0.2 * (z - 1.25))
  return { z: r10(z), exp: Math.round(exp), grade: r10(grade), height: b.height, weight: b.weight }
}
// college: where a College Football build came from ({ school, schoolName, line, proj: [lo, hi] his college draft projection in
// picks, which stockOf starts from }), when he entered the draft from there
// start 'college' (football QB, WR, RB): the career opens in college (phase 'college', components/cfb/CareerCollege.jsx),
// a year younger, and goes to the combine from there
export function newCareer({ sport = 'nfl', uid = null, pos, build, name = 'Guest', slot = 0, owner = null, games = 'advanced', nation = null, college = null, start = 'draft', spot = null, twoWay = false, era = null, hs = null }) {
  // WHEN it starts (lib/eraMeta.js): '60s' or '90s' (the real league of the day, lib/era.js: its file loaded first,
  // ensureEra), 'custom:<id>' (an imported roster), or today. Only football and basketball; no college before the pros.
  const eraId = (sport === 'nfl' || sport === 'bucket') && (era === '60s' || era === '90s' || (typeof era === 'string' && era.startsWith('custom:'))) ? era : null
  if (eraId) { start = 'draft'; college = null }
  // (HIGH SCHOOL, owner 12-18: football and basketball only, two seasons at 16 and 17 before college, lib/hs/recruit.js;
  // `hs` his school from the new-career form, lib/hsSchool.js, or none and the screen makes one from the seed)
  if (start === 'hs' && !(sport === 'nfl' || sport === 'bucket')) start = 'college'
  const season0 = eraId && !eraId.startsWith('custom:') ? eraFirstSeason(sport, eraId) ?? ERA_META[sport]?.[eraId]?.year ?? FIRST_SEASON : FIRST_SEASON
  const S = (eraId ? eraTableFor({ sport, era: eraId, season: season0 }) : null) ?? SPORT[sport] ?? SPORT.nfl
  if (sport !== 'baseball' && build && typeof build === 'object') build = fillBlanks(build)   // (never a blank rating: healBlanks)
  const seed = Math.random().toString(36).slice(2, 10)
  const r = seeded(`career-${seed}`)
  // (two-way WR/DB, lib/twoWay.js: a receiver whose card carries the five DB-only ratings too, 14 in all)
  const tw = !!twoWay && sport === 'nfl' && pos === 'wr'
  const types = tw ? TW_TYPES : S.types[pos]
  const ovr = S.ovr(pos, build)
  const drills = S.combine[pos].map(([id, label, trait]) => ({ id, label, trait, score: null, text: null, pct: null }))
  // Starting durability. Football and basketball (2026-11-08): from the real body behind the Size chip, his
  // frame (frameOf: heavy or light for his height at his position). A normal frame starts around B (C+/B- until 2026-11-13), a
  // clearly thick one about a grade higher, a thin one about a grade lower, then give or take a grade of luck:
  // correlated, not decided, and never above A- (no rookie starts at S). A Size chip with no bio, soccer
  // (a striker's strength) and baseball (a hitter's speed, a pitcher's stamina) keep the size formula from
  // before: F size starts around C-, A+ around B+, give or take a grade. Body work and how the career goes
  // move it from there
  const body = bodyOf(build, pos, sport)
  const frame = frameOf({ sport, pos, build })
  // (2026-11-13: starts were nearly all C+/B-. Up a grade and a half everywhere, a wider spread of luck, A- at most)
  const luck = (seeded(`dur-${seed}`)() * 2 - 1) * 1.5
  const sizeV = build[bodyTrait(S, pos)]?.val ?? 5
  const dur = (frame ? clamp(6 + frame.grade + luck, 3, 8.4) : clamp(3.5 + 0.5 * clamp(sizeV, 0, 11) + luck, 2, 8.4)) / 1.1
  return {
    v: CAREER_V, sport, uid, slot, owner, seed, pos, types, name, build, base: build, ovr, ...(tw ? { twoWay: true } : {}),
    // (what he's known for: those traits train longer and age later, lib/careerSpecialty.js)
    ...(specialtyFor(sport, pos, build) ? { specialty: specialtyFor(sport, pos, build) } : {}),
    // (basketball: his spot, PG to C; one that doesn't go with the builder he used, or none, is the one his build leans to)
    ...(S.isBucket ? { spot: HOOP_SPOTS.includes(spot) && hoopSpotsOf(pos).includes(spot) ? spot : leanSpot(build, pos) } : {}),
    ...(body ? { body: { height: body.height, weight: body.weight } } : {}),
    // (basketball before the hardship rule of 1971: a man came out after four years of college, at 21 or 22, never 19)
    age: (S.isSoccer ? 17 : S.isBucket ? (eraId && !eraId.startsWith('custom:') && season0 < 1971 ? 21 : 19) : 21) + Math.floor(r() * 2), year: 0, season: season0, ...(eraId ? { era: eraId } : {}),
    ...(S.x?.newCareer?.(nation) ?? {}),
    phase: start === 'hs' ? 'hs' : start === 'college' ? 'college' : 'draft', step: 'combine',
    draft: { combine: drills, interviews: [], picks: null, pick: null, persona: null },
    team: null, fit: null, contract: null, role: 'Starter', lastRole: null, roster: null, league: null, off: null,
    dev: { points: 0, spent: 0 }, durability: r10(clamp(dur, 1, 10)), durBase: r10(clamp(dur, 1, 10)), rep: 5,
    injuries: [], seasons: [], events: [], decisions: [], nextMods: null, goals: [],
    active: null, offers: null, tradeAsked: false, hof: null, retired: false, logged: false,
    earnings: 0,
    games: ['simple', 'advanced', 'off'].includes(games) ? games : 'advanced', simGames: games === 'off',
    ...(college ? { college } : start === 'college' ? { college: { stage: 'recruit', seasons: [] } } : {}),
    ...(start === 'college' ? { age: (S.isSoccer ? 17 : S.isBucket ? 19 : 21) + Math.floor(r() * 2) - 1 } : {}),
    ...(start === 'hs' ? { age: 16, hs: { school: hs && typeof hs === 'object' ? hs : null, stage: 'jr', seasons: [] } } : {}),
  }
}
export function answerInterview(c, i, choice) {
  // (choice SKIP_TALK: he passes on the sit-down, football and basketball)
  const inter = c.draft.interviews.map((x, k) => (k === i ? { ...x, answer: choice } : x))
  const done = inter.every(x => x.answer != null)
  const persona = done ? ['grinder', 'confident', 'cocky'].sort((a, b) => inter.filter(x => answerOf(x)?.persona === b).length - inter.filter(x => answerOf(x)?.persona === a).length)[0] : c.draft.persona
  return { ...c, draft: { ...c.draft, interviews: inter, persona } }
}
// Draft day: your pick inside the window, at the team that needs you most and
// liked you most in the room
// Sandbox only (2026-11-19): c.draftTeam, the team picked before the draft, takes him. He goes where the draft had him
// going, and the team he picked trades up into that slot (an undrafted kicker signs with it instead). Without a pick
// the draft is as it always is
export function runDraft({ draftTeam = null, ...c }) {
  const n = runDraftAsIs(c)
  return c.sandbox && draftTeam && !sportOf(c).x?.offers ? draftedBy(n, draftTeam) : n
}
function draftedBy(n, team) {
  const S = sportOf(n), mine = n.draft?.pick
  if (!mine || n.team === team || !S.teams.some(t => t.short === team)) return n
  const roster = makeRoster(team, sportKey(n))
  const fit = teamFit(team, n.pos, { roster, name: n.name, sport: sportKey(n), spot: lineSpot(n) })
  const met = (n.draft.interviews ?? []).some(x => x.team === team && !talkSkipped(x))
  const lbl = mine.udfa ? null : mine.round && n.era ? mine : pickLabel(mine.o, sportKey(n))
  const text = mine.udfa ? `Went undrafted. Signed with the ${fit.name} as a free agent the night the draft ended`
    : `Traded up and drafted in round ${lbl.round}, pick ${lbl.slot} (No. ${mine.o} overall) by the ${fit.name}${met ? ' (they interviewed him)' : ''}`
  const pick = { ...mine, team, ...(mine.udfa ? null : { trade: true }) }
  return { ...n, team, roster, fit, draft: { ...n.draft, picks: [...n.draft.picks.slice(0, -1), pick], pick }, decisions: [...n.decisions.slice(0, -1), { year: 1, text }] }
}
function runDraftAsIs(c) {
  if (sportOf(c).x?.offers) return sportOf(c).x.offers(c)
  if (oldEra(c) && sportOf(c).draft.info?.()) return eraDraft(c)
  if (c.sport === 'nfl' && !c.era) return nflDraft(c)   // (an imported league drafts the plain way below: its own clubs)
  const S = sportOf(c)
  const r = seeded(`draft2-${c.seed}`)
  const order = draftOrder(c), N = order.length
  const { lo, hi } = stockOf(c)
  const picks = []
  const rooms = draftRooms(c)
  const need = short => teamFit(short, c.pos, { sport: sportKey(c), spot: lineSpot(c) }).need
  // (basketball, 2026-11-16: a room he turned off rarely takes him, and one he skipped is cooler on him)
  const weigh = (team, round) => {
    const want = wantFor(c, team, round), R = rooms[team]
    return { want, w: (need(team) ** 2 + 1 + Math.max(0, R?.int ?? 0) * 8) * want * draftLean(c, team) * ((R?.int ?? 0) < 0 ? 0.12 : 1) * (R?.skip ? 0.6 : 1) }
  }
  let cands = []
  for (let o = lo; o <= hi; o++) { const team = order[(o - 1) % N]; cands.push({ o, team, ...weigh(team, pickLabel(o, sportKey(c)).round) }) }
  // nobody on the clock has a use for him: a team that does trades up to his slot
  if (Math.max(...cands.map(x => x.want)) < 0.3) {
    const round = pickLabel(lo, sportKey(c)).round
    cands = order.map(team => ({ o: lo, team, trade: true, ...weigh(team, round) })).filter(x => x.want >= 1)
    if (!cands.length) cands = [{ o: lo, team: order[(lo - 1) % N], w: 1 }]
  }
  const total = cands.reduce((s, x) => s + x.w, 0)
  let roll = r() * total, mine = cands[0]
  for (const x of cands) { roll -= x.w; if (roll <= 0) { mine = x; break } }
  // the picks before yours, shown as a ticker
  const names = ['Caleb Rowe', 'D.J. Harrow', 'Malik Sterling', 'Tyrese Oduya', 'Brock Wendell', 'Jalen Pike', 'Mason Trask', 'Kyren Bello', 'Luther Vance', 'Nico Amari', 'Trey Holcomb', 'Zion Marsh', 'Cole Brandt', 'Elijah Rook', 'Dante Ferris', 'Ty Castellano']
  const posList = S.draft.posList
  // a kicker past the sixth round's last picks wasn't drafted at all: the draft ends (pick 224), then he signs, three years at the minimum
  const udfa = c.pos === 'k' && mine.o >= 216
  const last = maxPick(S)
  const from = udfa ? last - 5 : Math.max(1, mine.o - 6)
  // (the picks before yours make sense too: no quarterback for a team that has one)
  const tickerPos = (o, team) => {
    const p = posList[(o * 5) % posList.length], g = { QB: 'qb', RB: 'rb' }[p]
    return g && S.draft.want?.(makeRoster(team, sportKey(c)), g, pickLabel(o, sportKey(c)).round) < 0.3 ? ['OT', 'EDGE', 'CB', 'WR'][o % 4] : p
  }
  for (let o = from; o < (udfa ? last + 1 : mine.o); o++) { const team = order[(o - 1) % N]; picks.push({ o, ...pickLabel(o, sportKey(c)), team, player: names[(o * 7) % names.length], pos: tickerPos(o, team) }) }
  picks.push(udfa ? { o: last + 1, round: S.draft.rounds, slot: 0, team: mine.team, you: true, udfa: true } : { o: mine.o, ...pickLabel(mine.o, sportKey(c)), team: mine.team, you: true, trade: !!mine.trade })
  const roster = makeRoster(mine.team, sportKey(c))
  const fit = teamFit(mine.team, c.pos, { roster, name: c.name, sport: sportKey(c), spot: lineSpot(c) })
  const contract = udfa ? { kind: 'rookie', years: 3, left: 3, perYear: 0.9, option: false, udfa: true } : rookieDeal(c, S, mine.o)
  const met = (c.draft.interviews ?? []).some(x => x.team === mine.team)
  const lbl = pickLabel(mine.o, sportKey(c))
  return { ...c, phase: 'draft', step: 'day', draft: { ...c.draft, picks, pick: picks[picks.length - 1] }, team: mine.team, roster, fit, contract, decisions: [...c.decisions, udfa ? { year: 1, text: `Went undrafted. Signed with the ${fit.name} as a free agent the night the draft ended` } : { year: 1, text: `${mine.trade ? 'Traded up and drafted' : 'Drafted'} in round ${lbl.round}, pick ${lbl.slot} (No. ${mine.o} overall) by the ${fit.name}${met ? ' (they interviewed him)' : ''}` }] }
}
// ANOTHER ERA'S DRAFT (lib/era.js eraDraftInfo): the real draft of that year. Every pick is the real one, in its real
// order, by the club that really held it. He goes inside his window (stockOf, on that draft's size) to one of the clubs
// really on the clock there: the one that needs his spot and liked him in the room, as today. The club that takes
// him is the one that held that pick; the real picks before his are the ticker. No made-up class, no made-up name.
function eraDraft(c) {
  const S = sportOf(c), I = S.draft.info()
  const r = seeded(`eradraft-${c.seed}`)
  const { lo, hi } = stockOf(c)
  const rooms = draftRooms(c)
  const need = short => teamFit(short, c.pos, { sport: sportKey(c), spot: lineSpot(c) }).need
  const weigh = (team, round) => { const want = wantFor(c, team, round), R = rooms[team]; return { want, w: (need(team) ** 2 + 1 + Math.max(0, R?.int ?? 0) * 8) * want * draftLean(c, team) * ((R?.int ?? 0) < 0 ? 0.12 : 1) * (R?.skip ? 0.6 : 1) } }
  const rows = Object.values(I.boards).flat().filter(x => x.team)
  let cands = rows.filter(x => x.o >= lo && x.o <= hi)
  // (nobody held a pick inside his window: the nearest one to it)
  if (!cands.length) cands = [[...rows].sort((a, b) => Math.abs(a.o - lo) - Math.abs(b.o - lo))[0]]
  cands = cands.map(x => ({ x, ...weigh(x.team, x.round) }))
  const total = cands.reduce((s, k) => s + k.w, 0)
  let roll = r() * total, mine = cands[0].x
  for (const k of cands) { roll -= k.w; if (roll <= 0) { mine = k.x; break } }
  // a kicker past the last picks a leg went at wasn't drafted: he signs with the club that needs one most
  const udfa = c.pos === 'k' && mine.o >= I.scale(216)
  const board = I.boards[mine.lg] ?? I.main, at = board.indexOf(mine)
  const tick = x => ({ o: x.o, round: x.round, slot: x.slot, team: x.team ?? null, player: x.player, pos: x.pos ?? '', col: x.col ?? null, real: true, ...(x.terr ? { terr: true, label: x.label ?? 'Territorial pick' } : {}) })
  const before = (udfa ? board.slice(-5) : board.slice(Math.max(0, at - 8), at)).filter(x => x.team).map(tick)
  let team = mine.team
  if (udfa) { const ru = seeded(`eraudfa-${c.seed}`); team = S.teams.map(t => ({ t: t.short, v: need(t.short) + ru() * 1.5 - ((rooms[t.short]?.int ?? 0) < 0 ? 5 : 0) })).sort((a, b) => b.v - a.v)[0].t }
  const lg = leagueOf(S, team)
  const me = udfa ? { o: board[board.length - 1].o + 1, round: I.rounds, slot: 0, team, you: true, udfa: true } : { o: mine.o, round: mine.round, slot: mine.slot, team, you: true, ...(lg ? { league: lg } : {}) }
  const roster = makeRoster(team, sportKey(c))
  const fit = teamFit(team, c.pos, { roster, name: c.name, sport: sportKey(c), spot: lineSpot(c) })
  const contract = udfa ? { kind: 'rookie', years: 3, left: 3, perYear: 0.9, option: false, udfa: true } : rookieDeal(c, S, mine.o)
  const met = (c.draft.interviews ?? []).some(x => x.team === team && !talkSkipped(x))
  const text = udfa ? `Went undrafted. Signed with the ${fit.name} as a free agent the night the draft ended` : `Drafted in round ${mine.round}, pick ${mine.slot} (No. ${mine.o} overall) by the ${fit.name}${met ? ' (they interviewed him)' : ''}`
  return { ...c, phase: 'draft', step: 'day', draft: { ...c.draft, picks: [...before, me], pick: me }, team, roster, fit, contract, decisions: [...c.decisions, ...(c.draft.sat ? [{ year: 1, text: 'Sat out the combine and worked out at his pro day' }] : []), { year: 1, text }] }
}

// ── Goals for a season ───────────────────────────────────────────────────────
// The year's goals, from the role. A starter gets the full-season numbers.
// Off the bench (basketball): the same goals, sized for fewer minutes.
// A backup (football): judged on the games he does start, per start, and
// winning those starts.
const r1 = x => Math.round(x * 10) / 10
export const goalsFor = c => {
  const S = sportOf(c)
  const raw = S.goals[c.pos](c.ovr, c)
  // (a ceiling goal, `low`: a lineman's sacks allowed)
  const full = raw.map(([k, verb, n, unit, low]) => ({ k, label: `${verb} ${n.toLocaleString()} ${unit}`, n, ...(low ? { low: true } : {}) }))
  const dc = c.team ? depthChart(c) : null
  if (!dc || dc.starter) return full
  if (S.x?.goals) return S.x.goals(c, raw, full, dc)   // (a registered sport sizes its own: baseball's bench bat or long man)
  // (soccer, out of the starting eleven: the same goals, sized for the minutes a rotation player or a sub gets)
  if (S.isSoccer) { const m = S.x.role(c) === 'Rotation' ? 0.6 : 0.3; return raw.map(([k, verb, n, unit]) => (k === 'avgRating' ? full.find(g => g.k === k) : { k, label: `${verb} ${Math.max(1, Math.round(n * m))} ${unit}`, n: Math.max(1, Math.round(n * m)) })) }
  // football backup in the rotation (not a QB): the season's goals at his share of the work
  const u = !S.isBucket ? backupShare(c.pos, dc.idx - dc.starters) : 0
  if (u > 0) return raw.map(([k, verb, n, unit, low]) => { if (k === 'wins' || low) return full.find(g => g.k === k); const m = Math.max(1, Math.round(n * u / (n >= 100 ? 25 : 1)) * (n >= 100 ? 25 : 1)); return { k, label: `${verb} ${m.toLocaleString()} ${m === 1 ? unit.replace(/(e)?s$/, '') : unit}`, n: m } })
  if (S.isBucket) return raw.map(([k, verb, n, unit]) => k === 'wins' ? full.find(g => g.k === k) : { k, label: `${verb} ${r1(n * 0.6)} ${unit} off the bench`, n: r1(n * 0.6) })
  const G17 = S.era ? eraGames(S) : 17   // (a season as long as it was)
  const per = raw.filter(([k, , n, , low]) => k !== 'wins' && !low && k !== 'grade' && n / G17 >= 1).slice(0, 2).map(([k, verb, n, unit]) => { const m = n / G17 >= 10 ? Math.round(n / G17) : r1(n / G17); return { k, per: 'start', label: `${verb} ${m.toLocaleString()} ${unit} a start`, n: m } })
  return [...per, { k: 'startWins', label: 'Win half the games he starts', n: 0.5 }]
}
// s: { stats, wins, starts, startWins }
const goalMet = (g, s) => g.k === 'startWins' ? s.starts > 0 && s.startWins / s.starts >= g.n
  : g.per === 'start' ? s.starts > 0 && (s.stats[g.k] ?? 0) / s.starts >= g.n
  : g.low ? s.stats[g.k] != null && s.stats[g.k] <= g.n
  : (s.stats[g.k] ?? (g.k === 'wins' ? s.wins : 0)) >= g.n

// ── The season: the director plays it, we steer and keep score ───────────────
export const seasonStats = (pos, f) => sportForPos(pos).seasonStats(pos, f)
// A backup still plays (except a backup quarterback): RB2 splits the carries,
// a fourth receiver or second tight end gets packages, the fifth DB plays
// nickel. Share of a starter's workload, by how far down the depth chart.
// (a line rotates more than any room on the team: the third end plays half the snaps)
const SHARE = { rb: [0.45, 0.18], wr: [0.35, 0.15], te: [0.35, 0.12], db: [0.5, 0.25], dl: [0.55, 0.25], lb: [0.5, 0.2] }
export const backupShare = (pos, beyond) => (SHARE[pos] ? SHARE[pos][beyond] ?? 0.1 : 0)
const NOT_COUNTS = new Set(['wk', 'g', 'mySc', 'oppSc', 'won', 'long', 'rating', 'compPct', 'ypc', 'ypr', 'catchRate', 'q'])
const unit = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296 }
// my stat line in a game at a share of the snaps (counts scale; a fraction of a
// touchdown rounds up or down by a fixed coin, so they don't all vanish)
function shareGame(g, u, key) {
  const out = { ...g }
  for (const [k, v] of Object.entries(g)) if (typeof v === 'number' && !NOT_COUNTS.has(k)) out[k] = Math.floor(v * u + unit(`${key}-${k}`))
  if (g.def) out.def = shareGame(g.def, u, `${key}-def`)
  if (typeof g.long === 'number') out.long = Math.min(g.long, Math.max(out.rushYds ?? 0, out.recYds ?? 0, out.passYds ?? 0, out.long > 0 ? 1 : 0))
  return out
}
// the sim, with my games at a share until I'm the starter (week `weeks` on)
const shareSim = (sim, u, weeks) => (b, t, seed) => { const r = sim(b, t, seed); return { ...r, games: r.games.map((g, i) => (i < weeks ? shareGame(g, u, `${seed}-${i}`) : g)) } }
const simFor = c => (c.active?.share ? shareSim(posSim(c), c.active.share.u, c.active.share.weeks) : posSim(c))
// ── Two-way (WR/DB, lib/twoWay.js) ──
// his corner rating, from the DB build his card carries (four ratings read off the receiver's, five his own)
export const dbOvrOf = c => (isTwoWay(c) ? Math.round(NFL_OVR.db(dbBuildOf(c.build)) ?? 0) : null)
// what a team pays and drafts him as: the better side, and more for being real on both (two 85s go like a 89)
export const twoWayValue = c => { const o = c.ovr ?? 0, d = dbOvrOf(c) ?? 0; return Math.max(o, d) + clamp((Math.min(o, d) - 70) / 4, 0, 4) }
// the season sim for him: the receiver's (his share of the offense's snaps), and the corner's on the same games
// (runDBSimulation follows the receiver's scores: one game, both sides of it), at his share of the defense's snaps.
// The game's defense rides on it as g.def. Everyone else: his position's sim.
const posSim = c => (isTwoWay(c) ? twoWaySim(c) : sportOf(c).sim(c.pos))
function twoWaySim(c) {
  const sh = twoWayShare(c.durability, false, c.ovr), off = SPORT.nfl.sim('wr')
  return (b, t, seed) => {
    const r = off(wrBuildOf(b), t, seed)
    const db = dbBuildOf(b)
    const d = careerPicks(runDBSimulation(db, t, false, { schedule: r.games.map(g => ({ opponent: g.opponent, home: g.home })), games: r.games, playoffs: r.playoffs, hasBye: r.hasBye, rounds: r.playoffRounds ?? [] }), db)
    const games = r.games.map((g, i) => {
      const dg = d.games[i] ?? {}, dl = shareGame(Object.fromEntries(DEF_KEYS.map(k => [k, dg[k] ?? 0])), sh.def, `${seed}-${c.seed}-d${i}`)
      return { ...shareGame(g, sh.off, `${seed}-${c.seed}-o${i}`), def: { ...dl, pickSixes: Math.min(dl.pickSixes, dl.ints) } }
    })
    return { ...r, games }
  }
}
// a career injury's odds a game (×S.injScale), and how much durability moves them: advanceWeek
const INJ_RATE = 0.019
// the body's pull on the odds (2026-11-24: durability counts much more, most of all at the top: x1 at durability 5,
// about half at an A-, a quarter at an A, under a fifth at an A+, an eighth at S; a fragile body up to 1.8x)
const bodyRisk = d => clamp(Math.exp(-0.42 * ((d ?? 5) - 5)), 0.12, 1.8)
// the injury cards a season can deal (sit or play hurt): one at most, more likely on a fragile body.
// ~38% a season at durability 2, ~25% at 5, ~13% at an A-, ~8% at an A, ~3% at S; the playoffs, half that
const injuryOdds = c => { const season = clamp(0.25 * bodyRisk(c.durability ?? 5) ** 0.85, 0.03, 0.4) * (c.age >= 31 ? 1.2 : 1); return { season, playoffs: season / 2 } }
// What the season's event cards (scenarios.js, the LIFE bank) know about the career, so a card only comes up
// where it is true: where he is in it (rookie, contract year, his age), his place on the depth chart, the
// men on his roster and on the next opponent's, the summer's news. k: games played (the next game is game k).
// Football and basketball. Read fresh at every stop (advanceWeek), so a deadline deal is already on the roster.
function lifeView(c, k, game = null) {
  const S = sportOf(c), a = c.active ?? {}, b = a.benched ?? null
  const ro = c.roster ?? rosterOf(c, c.team)
  // (kid: one of the career's own draftees in his first year; the data's men are never rookies)
  const lite = p => ({ name: p.name, ovr: p.ovr, age: p.age, slot: p.slot ? String(p.slot) : null, kid: !!p.rookie && p.age <= 22, ...(p.out ? { out: true } : {}) })
  const dc = depthChart({ ...c, active: { ...a, k } }, ro)
  // the job is his once the feed has said so (the week after the man ahead of him went down)
  const took = !!b && !b.bench && b.weeks < 99 && k > b.weeks
  const role = !b || took ? 'starter' : b.bench ? 'bench' : b.rotation ? 'rotation' : 'waiting'
  const starter = role !== 'starter' ? dc.all[Math.min(dc.starters, dc.idx) - 1] ?? null : null
  const push = role === 'starter' ? dc.all.slice(dc.starters).find(p => !p.you && !p.out) ?? null : null
  const last = c.seasons[c.seasons.length - 1] ?? null
  const news = (c.events ?? []).filter(e => e.year === c.year && e.id).map(e => e.id)
  const short = game ? S.teams.find(t => t.short === game.opponent || t.name === game.opponent)?.short ?? null : null
  let theirs = null
  const men = (roster, g) => (roster[g] ?? []).filter(p => p.name !== c.name).map(lite)
  return {
    year: c.year + 1, rookie: c.seasons.length === 0 && !c.unretired, age: c.age, vet: c.age >= S.declineAt(c.pos), ovr: c.ovr, rep: c.rep ?? 5,
    contractYear: c.contract?.left === 1, news, captain: news.includes('captain'),
    newTeam: !!last && last.team !== c.team && !(c.relocated?.from === last.team && c.relocated?.to === c.team), last: last ? { wins: last.wins, losses: last.losses, playoffs: !!last.playoffs, champion: !!last.champion } : null,
    role, depth: Math.max(0, dc.idx - dc.starters), share: a.share?.u ?? null,
    took: took ? { from: b.behind, why: b.why?.kind ?? 'benched', wks: b.why?.wks ?? 0, since: k - b.weeks } : null,
    ahead: starter ? lite(starter) : null, push: push ? lite(push) : null,
    room: dc.all.filter(p => !p.you && !p.out).map(lite),
    spot: c.pos === 'db' ? dbSpot(c) : c.pos === 'dl' ? dlSpot(c) : c.pos === 'ol' ? olSpot(c) : S.isBucket ? hoopSpot(c) : null,
    men: g => men(ro, g),
    raw: (g, name) => (S.pool[g] ?? []).find(p => p.name === name)?.attrs ?? null,
    wk: S.isBucket ? k + 1 : weekOfGame(c, k + 1), afterBye: !!a.bye && weekOfGame(c, k + 1) === a.bye.wk + 1,
    opp: short && short !== c.team ? { short, name: S.teamOf(short).name, nick: nickOf(S, short), home: !!game.home, div: !S.isBucket && !!S.teamOf(short).div && S.teamOf(short).div === S.teamOf(c.team).div, men: g => men((theirs ??= rosterFor(c, short)), g) } : null,
    // what the team's writers know (lib/careerPress.js lifeLore): a rival's line, the title wait, a franchise record in reach
    lore: (() => { const v = pressView(c); return v ? lifeLore(v) : null })(),
  }
}
// (build: the one the season was simulated on; a bye-week gain is a nudge on top of it, active.dirBuild keeps the old one)
// The career records at his position and where he stands against each: his total, the mark and who set it (the
// Career's totals card lists them under the all-time list)
export function careerRecordsFor(c) {
  const recs = bookOf(c).filter(x => x.career)
  if (!recs.length) return []
  const t = careerTotals(c)
  return recs.map(x => { const mine = careerOf(c, x, t, c.seasons ?? []); return { id: x.id, label: x.label, value: x.value, holder: x.holder, mine, broke: mine > x.value } })
}
// The marks his position chases (seasonFacts.js RECORDS), and a two-way man's corner's too (lib/twoWay.js: the league's
// interceptions and pick-sixes, the corners' career mark), read off his defense (s.def, defCareer)
const TW_REC = new Set(['ints', 'pick6', 'pd', 'c-ints', 'c-cbints', 'c-pick6'])
// the marks at his position as the career's season has them: today's, or (an old era) the ones that stood that year
const recsFor = (c, pos = c.pos, spot = recSpot(pos, c.build)) => { const S = sportOf(c), list = recordsFor(c.sport, pos, spot); return S.era && !S.era.custom ? eraRecords(S, list, pos) : list }
function bookOf(c) {
  const own = recsFor(c)
  if (!isTwoWay(c)) return own
  return [...own, ...recordsFor('nfl', 'db', 'cb').filter(x => TW_REC.has(x.id)).map(x => ({ ...x, id: `tw-${x.id}`, def: true, stat: null, live: null }))]
}
// a career mark's reading: the totals (and the booked seasons); a two-way man's corner marks off his defense's totals
const careerOf = (c, x, t, Ss) => (x.def ? x.career({ stats: defCareer({ seasons: Ss }) }, Ss) : x.career(t, Ss)) ?? 0
const seasonOf2 = (x, s, i) => (x.def ? x.season(s.def ?? {}, i, s) : x.season(s.stats ?? {}, i, s)) ?? 0
// The season records at his position and spot (the ones a booked season can be read against: a defender's, the
// `season` readers in seasonFacts.js RECORDS), each with his best year: a DT sees the league's sack mark and the
// tackles' own, a safety the league's interceptions and the safeties'. One he has passed is his.
export function seasonRecordsFor(c) {
  const recs = bookOf(c).filter(x => x.season)
  if (!recs.length) return []
  return recs.map(x => {
    const best = (c.seasons ?? []).reduce((b, s, i) => { const v = seasonOf2(x, s, i); return v > b.v ? { v, season: s.season } : b }, { v: 0, season: null })
    return { id: x.id, label: x.label, value: x.value, holder: x.holder, mine: best.v, season: best.season, broke: best.v > x.value }
  })
}
// The career records he hasn't passed yet (seasonFacts.js RECORDS, the `career` ones with a `live` reading), each
// with his total coming into this season: the season director calls one the week he goes by it.
function careerMarksFor(c) {
  const recs = recsFor(c).filter(x => x.career && x.live)
  if (!recs.length) return null
  const t = careerTotals(c), held = new Set((c.seasons ?? []).flatMap(s => s.records ?? []))
  return recs.filter(x => !held.has(x.label)).map(x => ({ id: x.id, label: x.label, value: x.value, holder: x.holder, live: x.live, before: x.career(t) ?? 0 }))
}
// who's in the playoffs: today the table's own rule; an era's season by its real format and that season's standings (lib/era.js)
const madeFn = c => { const S = sportOf(c); return S.era ? f => eraMade(S, c, f?.wins ?? 0) : S.made }
const director = (c, team, base, seed, simFn = simFor(c), build = c.active?.dirBuild ?? c.build) => createDirector({ sport: c.sport, pos: c.pos, build, team: onSchedule(c, team, base), simFn, base, seed, name: c.name, attrMap: attrOf(c), types: c.types, always: true, injuryOdds: injuryOdds(c), recordBook: c.recordBook ?? null, careerMarks: careerMarksFor(c), deals: () => dealsFor(c), career: (k, g) => lifeView(c, k, g), made: madeFn(c), pre: dealtPre(c), ...(oldEra(c) ? { records: recsFor(c), teamRecords: eraTeamRecords(sportOf(c)), clubName: short => eraClubName(sportOf(c), short), say: t => eraSay(sportOf(c), t), shape: eraShape(sportOf(c), c.pos, careerTotals(c).stats), judge: g => toModern(sportOf(c), g, { games: false, pos: c.pos }), ...(sportOf(c).isBucket ? { oppName: g => nick(eraClubName(sportOf(c), g.opponent) ?? g.opponent) } : {}) } : {}), ...(sportOf(c).x?.onFinal ? { onFinal: (f, t, games) => sportOf(c).x.onFinal(f, t, games, base) } : {}) })
// (a deadline trade: the new team's record over the games before he got there, so its record decides the playoffs)
const dealtPre = c => { const d = c.active?.deadline; return d?.granted && d.pre ? { k: d.k, wins: d.pre.wins, losses: d.pre.losses } : null }
export function startSeason(c) {
  const S = sportOf(c)
  const roster = c.roster ?? rosterOf(c, c.team)
  const cc = { ...c, roster }
  const fit = fitFor(cc)
  const dc = depthChart(cc)
  const team = simTeam({ ...cc, benchRole: !dc.starter }, fit)
  const seed = `${c.seed}-y${c.year + 1}`
  // Football, not the starter: how many weeks until the job comes your way
  const plain = posSim(c)
  let weeks = 0, share = null, realHurt = null
  if (!dc.starter && !S.isBucket && !S.isSoccer && !S.x?.start) {
    const rr = seeded(`${c.seed}-bench-${c.year}`)
    const ahead = dc.ahead[dc.ahead.length - 1]
    const gap = ahead.ovr - c.ovr
    const T = plain(c.build, team).games.length
    const frac = gap <= 2 ? 0.18 + rr() * 0.22 : gap <= 6 ? (rr() < 0.5 ? 0.4 + rr() * 0.35 : 1) : (rr() < 0.45 ? 0.35 + rr() * 0.45 : 1)
    // (the job goes to the next man up: with a backup still ahead of you, it isn't coming)
    weeks = dc.idx > dc.starters ? T : Math.max(1, Math.min(T, Math.round(frac * T)))
    // (an old era: the man whose job it is really missed most of that season, the file's gp. The job comes when he went
    // down, a seeded week inside the games he did play, for as long as he was really out: Montana's 1986, Unitas's 1968)
    // (under 60% of the season: a man who played 10 of 14 may have lost his job, not his knee; that one stays the coach's call)
    if (oldEra(c) && c.pos !== 'k' && dc.idx === dc.starters && ahead?.gp != null && ahead.gp < 0.6 * eraGames(S)) {
      const played = Math.round(ahead.gp * T / eraGames(S)), missed = T - played
      if (missed >= 2) { const at = Math.max(1, Math.min(played, Math.floor(seeded(`${c.seed}-realhurt-${c.year}`)() * (played + 1)))); weeks = at; realHurt = { wks: at + missed >= T ? 0 : missed } }
    }
    // everyone but a quarterback still plays until then, at a share of the snaps
    const u = backupShare(c.pos, dc.idx - dc.starters)
    if (u > 0) share = { u, weeks }
  }
  const simFn = share ? shareSim(plain, share.u, share.weeks) : plain
  // the bye week (football): the games keep their order and their numbers 1-17, the weeks after the bye move one on
  // (another era: no bye week before 1990, one from then on, as it was; an imported league: one)
  const bye = !S.x && !S.isBucket && !S.isSoccer ? (S.era ? (S.era.custom || S.era.season >= 1990 ? 4 + hashN(`${S.key}-${c.team}-bye`) % 7 : null) : byeWeekOf(c.season, c.team)) : null
  const base0 = simFn(c.build, team)
  const base = bye ? { ...base0, games: base0.games.map((g, i) => ({ ...g, wk: i + 1 >= bye ? i + 2 : i + 1 })) } : base0
  const D = director(cc, team, base, seed, simFn, c.build)
  seasonSwing(cc, D)
  D.calm()
  // (a registered sport opens its own season: baseball's minors stint and the call-up, the lineup or the rotation)
  const own = S.x?.start ? S.x.start(cc, D, dc, team) : null
  // not the starter. Basketball: off the bench all year, a smaller role.
  // Football: the season opens on the bench, until the job comes your way.
  let benched = own ? own.benched ?? null : null
  if (own) { /* (its own) */ } else if (!dc.starter && (S.isBucket || S.isSoccer)) {
    // (basketball: the man who starts at his spot, not just the next man up, now that one starts there)
    benched = { weeks: D.total, behind: dc.ahead[S.isBucket ? Math.min(dc.starters, dc.ahead.length) - 1 : dc.ahead.length - 1].name, label: dc.label, bench: true, ...(S.isSoccer ? { role: S.x.role(cc) } : {}) }
  } else if (!dc.starter) {
    // a backup quarterback sits; everyone else is in the rotation
    if (!share) D.sidelined(0, weeks)
    // (the man whose job it is: the last starter ahead of you, not just the next man up)
    benched = { weeks, behind: dc.ahead[Math.min(dc.starters, dc.ahead.length) - 1].name, label: dc.label, rotation: !!share }
    // why the job comes your way (when it does): he gets hurt, he plays his way out, or he's dealt
    // (an old era: the man ahead of him is a real one, and nothing is made up about him. The coach makes a change: "X
    // is named the starter. Y goes to the bench.")
    if (realHurt && weeks < D.total) benched.why = { kind: 'hurt', what: 'goes down with an injury', wks: realHurt.wks, real: true }
    else if (weeks < D.total && !oldEra(c)) {
      const rw = seeded(`${c.seed}-why-${c.year}`)
      const x = rw(), left = D.total - weeks
      const HURT = [['tears his ACL', 0], ['breaks his leg', 0], ['ruptures his Achilles', 0], ['breaks his collarbone', 8], ['sprains his knee (MCL)', 5], ['has a high ankle sprain', 4], ['tears his hamstring', 6], ['breaks his hand', 4]]
      if (x < 0.6) {
        const [what, wks0] = HURT[Math.floor(rw() * HURT.length)]
        const wks = wks0 && wks0 < left ? wks0 : 0
        benched.why = { kind: 'hurt', what, wks }
      } else if (x < 0.88) benched.why = { kind: 'benched' }
      else benched.why = { kind: 'traded', to: S.teams.filter(t => t.short !== c.team)[Math.floor(rw() * (S.teams.length - 1))].short }
      // (a kicker's job only opens one way: the man ahead of him misses his way out of it)
      if (c.pos === 'k') benched.why = { kind: 'benched' }
    }
  }
  const feed = own ? own.feed ?? [] : benched ? [{ k: 0, note: S.isSoccer ? `${benched.behind} leads the line. ${c.name} starts the season ${benched.role === 'Rotation' ? 'in the rotation: some starts, minutes off the bench' : 'on the bench: a sub’s minutes, the odd start in the cup'}.` : benched.bench ? `${benched.behind} starts. ${c.name} comes off the bench this season: fewer minutes, a smaller role.` : `${benched.behind} is the starter. ${c.name} opens the season as ${benched.label}${benched.rotation ? ', in the rotation' : ''}.`, noteKind: S.isSoccer ? 'SQUAD ROLE' : benched.bench ? 'ROTATION' : 'DEPTH CHART' }] : []
  const next = { ...cc, phase: 'season', fit, role: own ? own.role : S.isSoccer ? S.x.role(cc) : dc.starter ? 'Starter' : 'Backup', simTeam: unscheduled(team), goals: goalsFor(cc), active: { k: 0, base, snap: D.snapshot(), seed, moment: null, feed, injury: null, benched, share, ...(bye ? { bye: { wk: bye } } : {}), ...(own?.active ?? {}) } }
  return [next, D]
}
// The unpredictable part of a year. Never shown, only felt:
// - form: about one season in eight the player is quietly better than the
//   ratings (a breakout), one in eight quietly worse (a bust). A contract year
//   leans toward a breakout; the thirties lean toward a bust.
// - a streak: some seasons have one short stretch running hot or cold, and the
//   games show it (the director picks them to: lean, lib/seasonDirector.js).
function seasonSwing(c, D) {
  const r = seeded(`${c.seed}-swing-${c.year}`)
  const all = d => ({ attr: Object.fromEntries(c.types.map(t => [t, d])) })
  const contractYear = c.contract?.left === 1
  const up = 0.12 + (contractYear ? 0.06 : 0) + (c.age <= 24 ? 0.03 : 0)
  const down = 0.12 + (c.age >= 32 ? 0.06 : 0) - (contractYear ? 0.03 : 0)
  const roll = r()
  if (roll < up) D.nudge(all(1), 0, D.total, null, true)
  else if (roll < up + down) D.nudge(all(-1), 0, D.total, null, true)
  // a streak: 45% of seasons, four games (football) or eight (basketball), one grade either way, and
  // the games picked to run clearly above (hot) or below (cold) his normal ones. (2026-11-09: was 35%,
  // three or six games and the grade alone, which a game's luck swamped: a cold stretch often beat his season)
  if (r() < 0.45) {
    const len = sportOf(c).isBucket ? 8 : 4
    const from = 2 + Math.floor(r() * Math.max(1, D.total - len - 3))
    const hot = r() < 0.55
    D.nudge({ ...all(hot ? 1 : -1), lean: hot ? 1 : -1 }, from, from + len, hot ? 'HOT STREAK' : 'COLD STRETCH')
  }
}
// Picks a saved season back up: the director rebuilt from its own data
export function resumeSeason(c) {
  const D = director(c, soundTeam(c.simTeam, sportOf(c).teamOf(c.team)), c.active.base, c.active.seed)
  D.restore(c.active.snap)
  return D
}
// (an old era: the card and the feed said the way of the day, lib/era.js eraSay)
const said = (c, x) => (c?.era ? eraSayAll(sportOf(c), x) : x)
const withSnap = (c, D, more = {}) => { const a = { ...c.active, ...more, snap: D.snapshot() }; return c.era ? { ...c, active: { ...a, moment: said(c, a.moment), feed: said(c, a.feed) } } : { ...c, active: a } }
// Advance: one week of football, or a run of games in basketball. Stops at a
// moment to decide, an injury to deal with, or the end of the regular season.
// Returns what happened for the screen (sounds, haptics).
export function advanceWeek(c, D) {
  const S = sportOf(c)
  if (S.isBucket) c = allStarSkip(c)   // (All-Star Saturday left open: he passed. The screen settles it before it lets the season go on)
  const a = c.active
  if (a.moment || a.injury) return [c, null]
  if (a.k >= D.total) return [c, null]
  if (a.bye && !a.bye.done && a.k >= a.bye.wk - 1) return [c, null]   // (the bye week first: byeRest / byeTrain)
  const feed = [...a.feed]
  const chunk = { k0: a.k + 1, games: [], hits: [], headline: [] }
  let k = a.k, injury = null, moment = null, last = null
  // (a registered sport's own story beats: baseball's call-up, the All-Star break, a milestone; `stop` ends the run there)
  const beats = {}, told = []
  let halt = false
  const inj = S.x?.injuries?.(c) ?? null, INJ = inj?.list ?? S.injuries, ENDERS = inj?.enders ?? S.seasonEnders
  for (let n = 0; n < S.step && k < D.total && !injury && !moment && !halt; n++) {
    k++
    const hits = D.observe(k)
    const g = D.games[k - 1]
    const headline = D.headlines.filter(h => h.at === k).map(h => h.text)
    if (a.benched && a.benched.weeks < D.total && k === a.benched.weeks + 1) {
      const b = a.benched, w = b.why
      const note = !w ? `${c.name} is named the starter. ${b.behind} goes to the bench.`
        : w.kind === 'hurt' ? `${b.behind} ${w.what}: ${w.wks ? `out ${w.wks} weeks` : 'out for the season'}. ${c.name} is the starter${w.wks ? `, and if he plays well the job stays his when ${b.behind.split(' ').filter(w => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w)).pop()} is back` : ''}.`
        : w.kind === 'traded' ? `The ${nickOf(S, c.team)} trade ${b.behind} to the ${nickOf(S, w.to)}. ${c.name} is the starter.`
        : c.pos === 'k' ? `The ${nickOf(S, c.team)} release ${b.behind} after two missed kicks in a loss. ${c.name} is the kicker.`
        : `${b.behind} is benched after a rough stretch. ${c.name} is the starter.`
      feed.push({ k, note, noteKind: w?.kind === 'hurt' ? 'INJURY, DEPTH CHART' : 'DEPTH CHART' })
    }
    const bt = S.x?.beat ? S.x.beat({ ...c, active: { ...a, ...beats } }, D, k) : null
    if (bt) { for (const x of bt.notes ?? []) told.push({ k, ...x }); Object.assign(beats, bt.set ?? {}); if (bt.stop) halt = true }
    // (basketball: All-Star Saturday at the break, an invitation stops the run there: lib/allStar.js)
    const ab = S.isBucket ? allStarBeat({ ...c, active: { ...a, ...beats } }, D, k) : null
    if (ab) { for (const x of ab.notes ?? []) told.push({ k, ...x }); Object.assign(beats, ab.set ?? {}); if (ab.stop) halt = true }
    // (basketball: the All-Star teams named at the break off the season so far, and the game that Sunday: lib/allStarGame.js)
    if (S.isBucket && !S.x?.season && !eraSkipped(S, 'asg')) {
      const hurt = a.out || a.injury || D.sat?.includes(k) ? ([...(c.injuries ?? [])].reverse().find(i => i.year === c.year + 1)?.kind ?? 'injury') : null
      const prior = (c.seasons ?? []).filter(x => x.proBowl).length
      const ag = asgBeat({ ...c, active: { ...a, ...beats } }, D, k, { at: allStarGame(c), hurt, first: prior === 0, count: prior })
      if (ag) { for (const x of ag.notes) told.push({ k, ...x }); Object.assign(beats, ag.set) }
    }
    if (S.step === 1) feed.push({ k, g, hits, headline })
    // (a run's headline the next game ended goes too: D.observe drops it, and 'without a win in 3' sat over a W)
    else { chunk.games.push(g); chunk.hits.push(...hits); chunk.headline = [...chunk.headline.filter(t => D.headlines.some(h => h.text === t)), ...headline] }
    last = { g, hits }
    // an injury: the body, the age and a little luck
    const r = seeded(`${c.seed}-inj-${c.year}-${k}`)
    // mostly luck, and the body (durability: from his frame, raised with body work) moves it.
    // (2026-11-08: 0.019 a game, the body's pull 0.15 a step, was 0.013 and 0.1: a thin frame gets hurt
    // a little more often than a thick one now, and a football season loses about a game and a half,
    // not under one.) Football: about one season in three has an injury at a C+, one in four at a B+,
    // one in eight at 10; one in about twelve of them ends the season (S.injSerious)
    // (soccer and baseball keep the odds from before: S.oldInjuries)
    const perGame = (S.oldInjuries ? 0.013 : INJ_RATE) * bodyRisk(c.durability)
    const risk = perGame * (isTwoWay(c) ? 1.15 : 1) * (c.age >= 31 ? 1.25 : 1) * (g?.sat ? 0 : 1) * S.injScale * (S.noInjury?.(c) ? 0 : 1)
    if (k < D.total && r() < risk && !c.injuries.some(i => i.year === c.year + 1 && i.at > k - 4 / S.injScale)) {
      // what it is (the common ones more often), and how long; one in about twenty is a season-ender (an ACL, an Achilles)
      const tot = INJ.reduce((a, x) => a + (x[3] ?? 1), 0)
      let roll = r() * tot, pick = INJ[0]
      for (const x of INJ) { roll -= x[3] ?? 1; if (roll <= 0) { pick = x; break } }
      const [kind0, lo, hi] = pick
      let games = lo + Math.floor(r() * (hi - lo + 1))
      // (a durable body is less likely to blow out a knee: the season-ender's share falls with durability too)
      const serious = r() < (S.injSerious ?? (S.oldInjuries ? 0.05 : 0.08)) * clamp(1.6 - 0.12 * c.durability, 0.4, 1.5)
      const kind = serious ? ENDERS[Math.floor(r() * ENDERS.length)] : kind0
      if (!serious) games = Math.min(games, D.total - k)   // (a long one late in the year: out the rest of it, but not a season-ender)
      injury = { kind, games: serious ? D.total - k : games, serious, at: k }
      break
    }
    // no decisions while you're sitting out (hurt, or not yet the starter): the
    // next game goes on without you, and a season-ending injury ends them all
    const stop = D.stops.find(s => s.at === k || (s.kind === 'playoffs' && k === D.total && s.at === D.total))
    const sitting = a.out || (k < D.total ? D.sat.includes(k) : D.sat.includes(D.total - 1))
    // (the cards about the career and the team, stop.life: a backup who doesn't rotate in, a quarterback or a
    // lineman waiting on the man ahead of him, still gets his; anyone out hurt gets none)
    const waiting = !a.out && !!a.benched && !a.benched.bench && !a.benched.rotation && k < a.benched.weeks
    if (stop && (!sitting || (stop.life && waiting))) { D.career = (kk, g) => lifeView(c, kk, g); moment = D.open(stop) }
  }
  if (S.step > 1 && chunk.games.length) feed.push({ k, chunk: true, ...chunk, k1: k })
  feed.push(...told)   // (after the run of games they happened in: the newest is on top)
  let next = withSnap(c, D, { k, feed, ...beats })
  if (injury) { next = withSnap(next, D, { injury }); return [next, { injury, game: last?.g, hits: last?.hits }] }
  if (moment) next = withSnap(next, D, { moment })
  return [next, { game: last?.g, hits: last?.hits, moment, done: k >= D.total && !moment }]
}
export function chooseMoment(c, D, option) {
  const m = c.active.moment
  const outcome = D.choose(m, option)
  const feed = [...c.active.feed, { k: c.active.k, moment: m, option, outcome }]
  // a lasting change to the body (durability), beyond this season
  const e = option.effect ?? {}
  const dur = (e.gamble ? (outcome?.hit ? e.gamble.hit : e.gamble.miss) : e)?.dur ?? 0
  let cc = dur ? { ...c, durability: r10(clamp(c.durability + dur, 1, 10)) } : c
  // a deadline deal: the player joins the roster (the team's grades follow from it)
  if (e.trade) { cc = signDeal(cc, e.trade); D.deals = () => dealsFor(cc) }
  return [withSnap(cc, D, { moment: null, feed }), outcome]
}
// ── Career boosts (lib/progress.js BOOSTS; the hub spends them) ──
// Hot Hand: two grades up in every trait for the next 3 games (6 in basketball), twice
// a hot streak's lift, and the games picked to run hot like one (lean 2: it outweighs a cold
// stretch it lands on). Not while hurt, out, sitting the next game (a backup),
// at a decision, or once it's running.
export const hotGames = c => (sportOf(c).isBucket ? 6 : 3)
export const hotHandOn = c => !!c.active?.hot && c.active.k < c.active.hot.to
export const canHotHand = (c, D) => {
  const a = c.active
  return !!a && !!D && !a.moment && !a.injury && !a.po && !a.out && a.k < D.total && !(D.sat ?? []).includes(a.k) && !hotHandOn(c)
}
export function hotHand(c, D) {
  const a = c.active
  if (!canHotHand(c, D)) return c
  const from = a.k, to = Math.min(D.total, a.k + hotGames(c)), n = to - from
  D.nudge({ attr: Object.fromEntries(c.types.map(t => [t, 2])), lean: 2 }, from, to, 'HOT HAND')
  const S = sportOf(c)
  const feed = [...a.feed, { k: a.k, note: `${c.name} is feeling it: two grades up in every trait for the next ${n} ${n === 1 ? S.gameWord.toLowerCase() : `${S.gameWord.toLowerCase()}s`}.`, noteKind: 'HOT HAND' }]
  return withSnap(c, D, { hot: { from, to }, feed })
}

// ── The bye week (2026-11-10, football) ──
// An 18-week season, 17 games: one week off for every team, weeks 5 to 14 the way the league places them
// (most from 6 to 12, an even two to six teams off a week so the rest still pair up). One table for the whole
// league each season, seeded by the season, so every career sees the same byes that year. His week off is a
// beat of its own: train (a drill off his position for a shot at one grade) or rest (durability, guaranteed,
// and a week of healing). Seasons started before this have no bye (active.bye unset): nothing changes for them.
export const BYE_FIRST = 5, BYE_LAST = 14, BYE_REST = 0.4
const BYE_TABLES = {}
export function byeTable(season) {
  if (BYE_TABLES[season]) return BYE_TABLES[season]
  const r = seeded(`nfl-byes-${season}`)
  const weeks = Array.from({ length: BYE_LAST - BYE_FIRST + 1 }, (_, i) => BYE_FIRST + i)
  const teams = SPORT.nfl.teams.map(t => t.short)
  // two a week to start, then pairs to the middle weeks (6-12 five times as likely), six at most (four at the ends)
  const n = Object.fromEntries(weeks.map(w => [w, 2]))
  for (let left = teams.length - 2 * weeks.length; left > 0; left -= 2) {
    const mid = w => w >= 6 && w <= 12, open = weeks.filter(w => n[w] < (mid(w) ? 6 : 4)), wt = w => (mid(w) ? 5 : 1)
    let roll = r() * open.reduce((s, w) => s + wt(w), 0), w = open[open.length - 1]
    for (const x of open) { roll -= wt(x); if (roll <= 0) { w = x; break } }
    n[w] += 2
  }
  for (let i = teams.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [teams[i], teams[j]] = [teams[j], teams[i]] }
  const out = {}
  let i = 0
  for (const w of weeks) for (let k = 0; k < n[w]; k++) out[teams[i++]] = w
  return (BYE_TABLES[season] = out)
}
export const byeWeekOf = (season, team) => byeTable(season)[team] ?? 9
// the week a game (1-17) is played in, and how many weeks the season runs (a season from before the bye: its games)
export const weekOfGame = (c, n) => { const b = c?.active?.bye; return b && n >= b.wk ? n + 1 : n }
export const seasonWeeks = c => (c?.active?.base?.games?.length ?? 17) + (c?.active?.bye ? 1 : 0)
// the bye is up: the last game before it played, nothing else open
export const byeNow = c => { const a = c?.active; return !!a?.bye && !a.bye.done && a.k === a.bye.wk - 1 && !a.moment && !a.injury && !a.po }
// out hurt this week: the minor injury he is sitting (null when healthy, or a backup sitting on the depth chart)
function hurtRun(c, D) {
  const a = c.active, yr = c.year + 1
  const inj = [...(c.injuries ?? [])].reverse().find(i => i.year === yr && !i.played && !i.serious)
  if (!inj || !D.sat.includes(a.k)) return null
  const end = inj.at + inj.games - 1
  if (a.k > end) return null
  let j = a.k
  while (j + 1 <= end && D.sat.includes(j + 1)) j++
  return { inj, last: j }
}
export const byeHurt = (c, D) => !!c?.active?.out || !!(D && hurtRun(c, D))
// the traits a drill works that he can still move (the same rules as offseason work: the frame, the caps, the age ladder)
export const byeTraits = (c, game) => (GAMES[game]?.traits ?? []).filter(t => c.types.includes(t) && trainable(c, t))
// the drill: one of his position's own, with something in it left to train (allow: the Simple games, in Simple)
export const byeDrill = (c, allow = null) => pickPlayoffGame(c.pos, `${c.seed}-bye-${c.year}`, [], g => byeTraits(c, g).length > 0 && (!allow || allow(g))) ?? null
// the shot at a grade from the rep: a miss almost never (a near miss one in ten), a bare pass about a third,
// a clean one two in three, a great rep nearly always
export const byeChance = (score, hit) => (hit ? clamp(0.35 + (score - 0.5) * 1.2, 0.35, 0.95) : score >= 0.4 ? 0.1 : 0)
const byeDone = (c, D, done, more = {}) => {
  const a = c.active
  const feed = [...a.feed, { k: a.k, bye: { wk: a.bye.wk, ...done } }]
  return withSnap(c, D, { bye: { ...a.bye, done }, feed, ...more })
}
// Rest: durability up a fixed amount (to the body-work cap), and a week of healing: a minor injury he is
// sitting comes off a game sooner (the bye is one of the weeks out)
export function byeRest(c, D) {
  if (!byeNow(c)) return c
  const from = c.durability ?? 5, to = r10(Math.min(BODY_MAX, from + BYE_REST))
  const run = c.active.out ? null : hurtRun(c, D)
  let healed = null
  if (run) {
    D.sat = D.sat.filter(i => i !== run.last)
    D.nudge({}, run.last, run.last + 1)   // (that game re-simulated, with him in it)
    healed = { kind: run.inj.kind, back: weekOfGame(c, run.last + 1) }
  }
  return byeDone({ ...c, durability: to }, D, { pick: 'rest', from, to, healed })
}
// Train: the drill's result (score 0-1, hit: the drill's own verdict), a seeded roll at byeChance. A gain is
// one grade in the drill's trait with the most room, the way offseason work does it (one grade, counted against
// UPGRADE_CAP), free of points; the rest of the season is played at it (a nudge on the build the season was simulated on)
// (the trait a grade would go to: the one with the most room. A grade from A up comes one rep in its cost,
// TOP_COST: a week's work rarely moves a grade that high. 2026-11-16)
export const byeTarget = (c, game) => [...byeTraits(c, game)].sort((x, y) => (c.build[x].val ?? 0) - (c.build[y].val ?? 0))[0] ?? null
export function byeTrain(c, D, game, score, hit = score >= 0.75, sim = false) {
  if (!byeNow(c) || byeHurt(c, D)) return c
  const t = byeTarget(c, game)
  const top = t && !((c.build[t].faded ?? 0) > 0) ? stepCost(c.build[t].val, c) : 1   // (a slipped grade won back: as before)
  const chance = t ? byeChance(score, hit) / top : 0
  const won = !!t && seeded(`${c.seed}-byegain-${c.year}`)() < chance
  const base = { pick: 'train', game, score, hit: !!hit, chance, sim: !!sim, ...(top > 1 ? { top } : {}) }
  if (!won) return byeDone(c, D, { ...base, gain: null })
  const from = c.build[t].val, to = Math.min(11, Math.round(from) + 1)
  const build = { ...c.build, [t]: gradeUp(c.build[t], to) }   // (a slipped grade won back is not a new upgrade: lib/careerAging.js)
  D.nudge({ attr: { [t]: to - from } }, c.active.k, D.total, null, true)
  const gain = { type: t, label: traitName(c, t), from: valToGrade(from), to: valToGrade(to) }
  const next = { ...c, build, ovr: ovrOf(c.pos, build, c.sport), decisions: [...c.decisions, { year: c.year + 1, text: `Bye week work: ${gain.label} ${gain.from} → ${gain.to}` }] }
  return byeDone(next, D, { ...base, gain }, { dirBuild: c.active.dirBuild ?? c.build })
}

// ── Soccer: the international break and the January window (2026-11-24) ──────────────────────────────────────────
// Soccer's season stops twice on its own (lib/careerSoccer.js soccerBeat): at the November international break
// (active.brk) and in the January window (active.jan). Neither blocks the season: played on, the choice lapses.
// The break is the bye week's choice with football's words left to the screen: train (one drill, a shot at a grade,
// byeChance) or rest (durability, a match of healing). The result goes in the feed as a note, and on active.brk.done.
export const breakNow = c => { const a = c?.active; return !!a?.brk && !a.brk.done && a.k === a.brk.k && !a.moment && !a.injury && !a.po && !a.final }
export const breakDrill = (c, allow = null) => pickPlayoffGame(c.pos, `${c.seed}-brk-${c.year}`, [], g => byeTraits(c, g).length > 0 && (!allow || allow(g))) ?? null
const breakDone = (c, D, done, note) => withSnap(c, D, { brk: { ...c.active.brk, done }, feed: [...c.active.feed, { k: c.active.k, note, noteKind: 'INTERNATIONAL BREAK' }] })
export function breakRest(c, D) {
  if (!breakNow(c) || !D) return c
  const from = c.durability ?? 5, to = r10(Math.min(BODY_MAX, from + BYE_REST))
  const run = c.active.out ? null : hurtRun(c, D)
  let healed = null
  if (run) { D.sat = D.sat.filter(i => i !== run.last); D.nudge({}, run.last, run.last + 1); healed = { kind: run.inj.kind, back: run.last + 1 } }
  return breakDone({ ...c, durability: to }, D, { pick: 'rest', from, to, healed }, healed ? `${c.name} rests through the break. The ${healed.kind} clears up a match sooner.` : `${c.name} rests through the break: a week off his feet.`)
}
export function breakTrain(c, D, game, score, hit = score >= 0.75, sim = false) {
  if (!breakNow(c) || !D || byeHurt(c, D)) return c
  const t = byeTarget(c, game)
  const top = t && !((c.build[t].faded ?? 0) > 0) ? stepCost(c.build[t].val, c) : 1
  const chance = t ? byeChance(score, hit) / top : 0
  const won = !!t && seeded(`${c.seed}-brkgain-${c.year}`)() < chance
  const base = { pick: 'train', game, score, hit: !!hit, chance, sim: !!sim, ...(top > 1 ? { top } : {}) }
  if (!won) return breakDone(c, D, { ...base, gain: null }, `Extra work on the training ground through the break. No new grade this time.`)
  const from = c.build[t].val, to = Math.min(11, Math.round(from) + 1)
  const build = { ...c.build, [t]: gradeUp(c.build[t], to) }
  D.nudge({ attr: { [t]: to - from } }, c.active.k, D.total, null, true)
  const gain = { type: t, label: traitName(c, t), from: valToGrade(from), to: valToGrade(to) }
  const next = { ...c, build, ovr: ovrOf(c.pos, build, c.sport), active: { ...c.active, dirBuild: c.active.dirBuild ?? c.build }, decisions: [...c.decisions, { year: c.year + 1, text: `International break work: ${gain.label} ${gain.from} → ${gain.to}` }] }
  return breakDone(next, D, { ...base, gain }, `Extra work on the training ground through the break: ${gain.label} ${gain.from} → ${gain.to}.`)
}
// The January window: the bids and the loan on the table (active.jan.offers, the summer's offer shape). Open at its
// stop, until the next match is played.
export const januaryNow = c => { const a = c?.active; return !!a?.jan && !a.jan.done && a.k === a.jan.k && !a.moment && !a.injury && !a.po && !a.final }
export const januaryOffers = c => (januaryNow(c) ? c.active.jan.offers ?? [] : [])
// he turns them down and stays
export function januaryStay(c, D) {
  if (!januaryNow(c) || !D) return c
  const offers = c.active.jan.offers ?? []
  const text = offers.length ? `Turned down ${offers.map(o => (o.kind === 'loan' ? `a loan to ${o.fit.name}` : o.fit.name)).join(' and ')} in January. Staying at ${c.fit.name}.` : null
  return withSnap(text ? { ...c, decisions: [...c.decisions, { year: c.year + 1, text }] } : c, D, { jan: { ...c.active.jan, done: { stayed: true } } })
}
// He takes one: the contract is signed the way the summer's is (the sport's own sign), and he finishes the season at the
// new club: its matches from here (its league's calendar: a move to a league with a shorter season has fewer left),
// the matches he's played kept. [career, director]: the director is a new one (the screen keeps it), as deadlineTrade's.
// (o: one of active.jan.offers, or the talks' version of it with the terms he negotiated)
// Where a January offer would take him: signed, his place at the new club, and the season he'd finish there (the new
// club's own run of it, on a seed of the career's, the season's and the club's: the same season whenever it's asked
// for, so the table an offer shows for its club is the table he finds when he gets there). k: the matches played.
export function januaryLanding(c, o, k = c?.active?.k ?? 0) {
  const S = sportOf(c), a = c?.active
  if (!S.x?.sign || !a || !o || o.team === c.team) return null
  let n = S.x.sign({ ...c, offers: null, talks: null }, o)
  n = { ...n, nextMods: null, off: c.off ?? null }
  const roster = n.roster, fit = n.fit
  const dc = depthChart({ ...n, active: { ...a, benched: null } }, roster)
  const team = simTeam({ ...n, benchRole: !dc.starter }, fit)
  const benched = dc.starter ? null : { weeks: 999, behind: dc.ahead[dc.ahead.length - 1]?.name ?? dc.ahead[0]?.name, label: dc.label, bench: true, from: k, ...(S.x.role ? { role: S.x.role({ ...n, active: null }) } : {}) }
  const simFn = S.sim(c.pos), build = a.dirBuild ?? c.build
  const run = simFn(build, team, `${c.seed}-jan-${c.year}-${o.team}`)
  return { n, roster, fit, dc, team, benched, simFn, build, run }
}
export function januaryMove(c, D, o) {
  const S = sportOf(c), a = c?.active
  if (!S.x?.january || !S.x?.sign || !januaryNow(c) || !D || !o || o.team === c.team) return [c, D]
  const k = a.k, from = c.team, fromName = S.teamOf(from).name, fromLeague = S.teamOf(from).league ?? null
  const L = januaryLanding(c, o, k)
  if (!L) return [c, D]
  let { n } = L
  const { fit, dc, team, benched, simFn, build, run } = L
  if (!run?.games?.length || run.games.length <= k) return [c, D]
  const cross = (S.teamOf(o.team).league ?? null) !== fromLeague
  const base = { ...run, moved: { k, cross }, games: run.games.map((g, i) => (i < k ? D.games[i] : g)) }
  // (what he did for the old club in the cup and in Europe before the move stays his: the sport's own count, S.x.movedLine)
  const moved = { k, from, fromName, to: o.team, toName: fit.name, loan: o.kind === 'loan', fee: o.fee ?? null, cross, ...(S.x.movedLine ? S.x.movedLine(c, k, D) : {}) }
  const role = dc.starter ? 'He goes straight into the side' : `He joins the squad behind ${benched.behind}`
  const note = o.kind === 'loan' ? `January loan: ${c.name} joins ${fit.name} from ${fromName} until the end of the season. ${role}.` : `January transfer: ${fit.name} sign ${c.name} from ${fromName}. ${role}.`
  // (the matches he played for the old club keep its badge)
  const feed = [...a.feed.map(e => (e.g ? { ...e, g: { ...e.g, tm: e.g.tm ?? from } } : e.chunk ? { ...e, tm: e.tm ?? from } : e)), { k, note, noteKind: 'JANUARY WINDOW' }]
  n = { ...n, role: S.x.role ? S.x.role({ ...n, active: null }) : dc.starter ? 'Starter' : 'Backup', simTeam: unscheduled(team),
    events: [...n.events, { year: c.year + 1, season: true, text: o.kind === 'loan' ? `Loaned to ${fit.name} in the January window.` : `Signed for ${fit.name} in the January window.` }],
    active: { ...a, base, benched: benched ? { ...benched, weeks: base.games.length } : null, feed, moved, jan: { ...a.jan, done: { to: o.team, from } } } }
  // the season so far on a director for the new club: the matches played stay (locked), his form goes with him (the
  // traits), the old club's moves stay behind (the team mods); the rest is played again from here
  const D2 = director(n, team, base, a.seed, simFn, build)
  const snap = D.snapshot()
  const own = m => ({ attr: { ...(m?.attr ?? {}) }, team: { off: 0, def: 0 } })
  const carry = (snap.sat ?? []).filter(i => i >= k && i < base.games.length && !(D.games[i]?.tags ?? []).includes('BENCHED'))
  D2.restore({ ...snap, games: base.games.map(g => ({ ...g })), locked: [...new Set([...(snap.locked ?? []).filter(i => i < k), ...Array.from({ length: k }, (_, i) => i)])], cum: own(snap.cum), windows: snap.windows.map(w => ({ ...w, mods: own(w.mods) })), playoffMods: own(snap.playoffMods), sat: (snap.sat ?? []).filter(i => i < k), last: base, po: null, poRun: null, finalized: false, final: null })
  for (const i of carry) D2.sitOut(i, (D.games[i]?.tags ?? [])[0] ?? null)
  D2.redo(k)
  return [withSnap(n, D2), D2]
}

// Injury: sit it out, or play through (traits down for longer, and it can get worse).
// heal (Quick Heal): sit out half as long
export function resolveInjury(c, D, play, heal = false) {
  const S = sportOf(c)
  const inj = c.active.injury, at = c.active.k
  const r = seeded(`${c.seed}-injres-${c.year}-${at}`)
  // wear: off his durability now (the knocks heal over the offseason: healDurability); lasting: off the body's
  // own level too (durBase), for good. A season-ender lasts, so does playing on one until it gives out
  let text, wear = inj.serious ? 0.6 : 0.2, lasting = inj.serious ? 0.4 : inj.games >= S.bigInjury ? 0.15 : 0
  if (play && !inj.serious) {
    const worse = r() < 0.35
    wear += worse ? 0.5 : 0.3   // (playing on it costs the body more, and more again when it gives out)
    lasting += worse ? 0.15 : 0.05
    const attr = Object.fromEntries(S.physical[c.pos].slice(0, 2).map(t => [t, -1]))
    D.choose({ id: 'injury', stop: { at, kind: 'season' }, title: inj.kind }, { label: 'play through it', effect: { window: inj.games + 2, attr } })
    if (worse) { D.sidelined(at + 1, inj.games); text = `Played through the ${inj.kind}, then it got worse. Out ${inj.games} games.` }
    else text = `Playing through the ${inj.kind}. Not himself for ${inj.games + 2} games.`
  } else if (heal && !inj.serious) {
    const games = Math.max(1, Math.ceil(inj.games / 2))
    D.sidelined(at, games)
    text = `Quick Heal: out ${games} ${games === 1 ? 'game' : 'games'} with the ${inj.kind}, not ${inj.games}.`
  } else {
    D.sidelined(at, inj.games)
    text = inj.serious ? `${inj.kind}: season over.` : `Out ${inj.games} games with the ${inj.kind}.`
  }
  const injuries = [...c.injuries, { year: c.year + 1, at, kind: inj.kind, games: inj.games, played: !!play, serious: !!inj.serious }]
  const feed = [...c.active.feed, { k: at, injuryText: text }]
  // each injury wears the body a little (0.2: at 0.4 a few early ones spiralled into a fragile career); playing through it, more
  return [withSnap({ ...c, injuries, durability: r10(Math.max(1, c.durability - wear)), ...(lasting ? { durBase: r10(Math.max(1, durBaseOf(c) - lasting)) } : {}) }, D, { injury: null, feed, ...(inj.serious ? { out: true } : {}) }), text]
}
// The regular season's over: book it, or go into the playoffs (a bracket of
// our own, one skill moment a round, played on the hub)
export function finishRegular(c, D) {
  const f0 = D.finalize()
  // (an era's season: in or out, his seed and a bye by that season's format, not the sim's modern one)
  const ep = sportOf(c).era ? eraPlayoffPlan(sportOf(c), c, f0.wins ?? 0) : null
  const f = sportOf(c).era ? { ...f0, playoffs: !!ep, hasBye: !!ep?.hasBye, seed: ep?.seed ?? null } : f0
  if (sportOf(c).x?.finishLeague) return sportOf(c).x.finishLeague(c, f)
  if (!madeFn(c)(f)) return bookSeason({ ...c, active: { ...c.active, final: f, po: null } })
  // out for the season: the team plays the playoffs without you, no moments
  if (c.active.out) return bookSeason({ ...c, active: { ...c.active, final: f, po: watchBracket(c, buildBracket(c, f)) } })
  return { ...c, active: { ...c.active, final: f, po: buildBracket(c, f) } }
}
const strength = t => ((t.off ?? 5) + (t.def ?? 5)) / 2
// How often a playoff game comes down to the end: about half of them, fewer the more lopsided it is
export const closeChance = p => clamp(0.62 - Math.abs(p - 0.5) * 0.8, 0.35, 0.62)
// best of seven: the chance to take four games first, at g a game
export const bestOf7 = g => [0, 1, 2, 3].reduce((s, k) => s + [1, 4, 10, 20][k] * g ** 4 * (1 - g) ** k, 0)
// Basketball's round: the matchup (the same scale as football's game) as one game of it, about half
// as far from even (one NBA game swings less than one NFL playoff game), 22-78%; a series, best of seven (4-95%)
const bucketRoundOdds = (base, series) => { const g = clamp(0.5 + (base - 0.5) * 0.5, 0.22, 0.78); return Math.round((series ? bestOf7(g) : g) * 100) / 100 }
// Any length of series (baseball plays best of 3, 5 and 7): n games, the first to need = (n + 1) / 2 wins it.
// A round's length is rd.bestOf (seven when it has none: basketball's, which runs on the best-of-seven lines as they were)
export const seriesLen = rd => rd?.bestOf ?? 7
const choose = (n, k) => { let x = 1; for (let i = 1; i <= k; i++) x = x * (n - k + i) / i; return x }
// best of n: the chance to take need games first, at g a game
export const bestOf = (n, g) => { if (n === 7) return bestOf7(g); const need = (n + 1) / 2; let s = 0; for (let k = 0; k < need; k++) s += choose(need - 1 + k, k) * g ** need * (1 - g) ** k; return s }
// the game rate a series' odds come from (bestOf turned around)
export const gameOf = (p, n = 7) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (bestOf(n, m) > p) hi = m; else lo = m } return (lo + hi) / 2 }
// a series from a-b on, at g a game: the chance to get to need (four in a best of seven) first
export const seriesFrom = (g, a, b, need = 4) => (a >= need ? 1 : b >= need ? 0 : g * seriesFrom(g, a + 1, b, need) + (1 - g) * seriesFrom(g, a, b + 1, need))
// The series his moment is in: it comes up in one of the games every series plays (the first to need: games 1 to 4 of
// seven), a later one more often, seeded; the ones before it played at the series' own game rate (rd.g when the round
// has one). { a, b (the series score going into his game), g, need, k (his game) }
export function seriesState(c, idx, rd) {
  const n = seriesLen(rd), need = (n + 1) / 2
  const g = rd.g ?? gameOf(rd.p, n), r = seeded(`${c.seed}-${c.year}-${idx}-series`)
  const tot = need * (need + 1) / 2
  let u = r() * tot, k = need
  for (let j = 1; j <= need; j++) { u -= j; if (u < 0) { k = j; break } }
  let a = 0
  for (let i = 0; i < k - 1; i++) if (r() < g) a++
  return { a, b: k - 1 - a, g, need, k }
}
// that game by his moment, then the rest of the series at g: { won, my, opp } (the series score)
export function seriesPlay(c, idx, rd, LAST, hit, h) {
  const { a, b, g, need } = seriesState(c, idx, rd), r = seeded(`${c.seed}-${c.year}-${idx}-series-rest`)
  let x = a, y = b
  if (hit || (LAST === 'hit' && r() < clamp((g - h) / (1 - h), 0.03, 0.97))) x++; else y++
  while (x < need && y < need) { if (r() < g) x++; else y++ }
  return { won: x === need, my: x, opp: y }
}
function buildBracket(c, f) {
  const S = sportOf(c)
  const r = seeded(`${c.seed}-po-${c.year}`)
  const mine = S.teamOf(c.team)
  // (football: each team as its roster and its staff rate it this season, ratingOf)
  const lg = t => { const rt = ratingOf(c, t.short); return rt ? { ...t, off: rt.off, def: rt.def } : { ...t, off: t.off + (c.league?.[t.short]?.off ?? 0), def: t.def + (c.league?.[t.short]?.def ?? 0) } }
  const pool = conf => S.teams.map(t => S.teamOf(t.short)).filter(t => t.conf === conf && t.short !== c.team).map(lg).sort((a, b) => (strength(b) + r() * 1.5) - (strength(a) + r() * 1.5))
  const confs = [...new Set(S.teams.map(t => S.teamOf(t.short).conf))]
  const same = pool(mine.conf), other = pool(confs.find(x => x !== mine.conf) ?? mine.conf)
  // (football: his team as it really played. The roster's rating alone read a 14-3 team built around a 99 quarterback as
  // a 1.5 and sent it into the playoffs at 21% a game; the record is half the read, the way the lines are set: a win
  // over .500 about half a point of strength, around the league's middle)
  const str0 = strength(c.simTeam ?? mine), others = [...same, ...other]
  const mid = others.reduce((t, x) => t + strength(x), 0) / Math.max(1, others.length)
  // (basketball the same, 2026-12-18, a player: "above 68-14 for 12 seasons and won 1 chip": the roster alone sent 60-win
  // teams in at about one title in six. A win over 41 about 0.15 of strength: 68-14 reads past the league's best roster)
  const myStr = S.era || f.wins == null ? str0
    : S.id === 'nfl' && !S.isBucket ? 0.5 * str0 + 0.5 * (mid + ((f.wins ?? 8.5) - 8.5) * 0.45)
    : S.id === 'bucket' ? 0.5 * str0 + 0.5 * (mid + (f.wins - 41) * 0.15)
    : str0
  const seed = f.seed ?? 4
  // (an era's season: his road by that year's format, lib/era.js eraPlayoffPlan: the rounds by their names then, the
  // clubs that finished ahead of and behind him, series as long as each round was)
  const eplan = S.era ? eraPlayoffPlan(S, c, f.wins ?? 0)?.plan ?? [] : null
  const names = eplan ? eplan.map(x => x.name) : S.isBucket ? (seed >= 7 ? ['Play-In', ...S.rounds] : S.rounds) : (f.hasBye ? S.rounds.slice(1) : S.rounds)
  // nobody twice in one bracket (a player beat Boston in the play-in, then drew Boston in the first round, 11-14): a
  // pick already played moves to the nearest team in the order that hasn't been (the same draws, so the seed's bracket holds)
  const met = new Set()
  const fresh = (list, i) => {
    for (let d = 0; d < list.length; d++) for (const j of [i + d, i - d]) if (j >= 0 && j < list.length && !met.has(list[j].short)) return list[j]
    return list[Math.min(list.length - 1, i)]
  }
  // Basketball: the NBA's own bracket (owner 11-14: a real simulation). The conference seeded 1 to 15 with him at his
  // seed and the rest in the order above. Seeds 7 to 10 play in: 7 hosts 8, 9 hosts 10, one game here. Win it from 7 or 8
  // and he's the 7 seed, from 9 or 10 the 8 seed. Then 1 v 8, 2 v 7, 3 v 6, 4 v 5; the second round inside each quarter
  // of the bracket (1-8 with 4-5, 2-7 with 3-6); the conference finals across the halves; the Finals against the other
  // conference. The other series go to the higher seed about two times in three.
  const hoops = (() => {
    if (!S.isBucket || eplan) return null
    const order = [...same]
    order.splice(Math.min(seed - 1, order.length), 0, null)
    const conf = k => order[Math.min(order.length, k) - 1] ?? same[same.length - 1]
    const fav = (a, b) => (r() < 0.66 ? Math.min(a, b) : Math.max(a, b))
    const plan = []
    if (seed >= 7) { const o = seed === 7 ? 8 : seed === 8 ? 7 : seed === 9 ? 10 : 9; plan.push({ opp: conf(o), home: seed === 7 || seed === 9 }) }
    const eff = seed <= 6 ? seed : seed <= 8 ? 7 : 8
    // the bracket's 7 and 8 after the play-in: from 7 or 8 he's the 7, and the 8 is the 9 seed (the one he beat had to
    // win again to get in, and didn't); from 9 or 10 he's the 8, and the 7 is the winner of 7 v 8
    const slot = seed === 7 || seed === 8 ? { 8: 9 } : seed >= 9 ? { 7: fav(7, 8) } : {}
    const at = k => conf(slot[k] ?? k)
    plan.push({ opp: at(9 - eff), home: eff <= 4 })
    // the other first-round series in his quarter, then the other quarter of his half
    const QUARTER = { 1: [4, 5], 8: [4, 5], 4: [1, 8], 5: [1, 8], 2: [3, 6], 7: [3, 6], 3: [2, 7], 6: [2, 7] }
    const s2 = fav(...QUARTER[eff])
    plan.push({ opp: at(s2), home: eff < s2 })
    const otherHalf = [1, 8, 4, 5].includes(eff) ? [[2, 7], [3, 6]] : [[1, 8], [4, 5]]
    const s3 = fav(fav(...otherHalf[0]), fav(...otherHalf[1]))
    plan.push({ opp: at(s3), home: eff < s3 })
    plan.push({ opp: other[Math.floor(r() * 3)], home: null })
    return plan
  })()
  // Football: the NFL's own bracket (2026-12-11, players: "over 80% to win, then lost the Super Bowl three years in a
  // row"; the No. 1 seed drew the conference's best team in the Divisional Round and won it all one year in six). The
  // conference seeded 1 to 7 with him at his seed (the bye is the 1; the rest by his record) and the rest in the order
  // above. Wild Card: 2 v 7, 3 v 6, 4 v 5. Divisional: the 1 hosts the lowest seed left, the other two meet. Then the
  // conference final, the higher seed at home, and the Super Bowl against one of the other conference's best. The other
  // games go to the higher seed about three times in five (the Wild Card's home teams since 2020).
  const fb = (() => {
    if (S.isBucket || eplan || S.id !== 'nfl') return null
    const w = f.wins ?? 0, s = f.hasBye ? 1 : w >= 13 ? 2 : w >= 12 ? 3 : w >= 11 ? 4 : w >= 10 ? 5 : w >= 9 ? 6 : 7
    const order = [...same]
    order.splice(s - 1, 0, null)
    const conf = k => order[k - 1] ?? same[same.length - 1]
    const fav = (a, b) => (r() < 0.6 ? Math.min(a, b) : Math.max(a, b))
    const plan = [], left = [1]
    for (const [a, b] of [[2, 7], [3, 6], [4, 5]]) {
      if (a === s || b === s) { plan.push({ opp: conf(a + b - s), home: s === a }); left.push(s) } else left.push(fav(a, b))
    }
    left.sort((a, b) => a - b)
    const top = [1, left[3]], mid = [left[1], left[2]], mine = top.includes(s) ? top : mid, them = top.includes(s) ? mid : top
    const o2 = mine[0] === s ? mine[1] : mine[0], o3 = fav(...them)
    plan.push({ opp: conf(o2), home: s < o2 }, { opp: conf(o3), home: s < o3 }, { opp: other[Math.floor(r() * 3)], home: null })
    return plan
  })()
  const rounds = names.map((name, i) => {
    const fin = eplan ? !!eplan[i].fin : name === S.final, playIn = !eplan && name === 'Play-In'
    const ri = S.isBucket ? (playIn ? -1 : i - (seed >= 7 ? 1 : 0)) : i   // the round inside the main bracket
    const eLen = eplan && S.isBucket ? eplan[i].bestOf ?? 7 : 7
    const opp = eplan ? lg(S.teamOf(eplan[i].opp)) : hoops ? hoops[i].opp : fb?.[i] ? fb[i].opp : fin ? other[Math.floor(r() * 3)] : fresh(same, Math.min(same.length - 1, (f.hasBye ? ri : ri + 1) * 2 + Math.floor(r() * 2)))
    met.add(opp.short)
    const home = eplan ? eplan[i].home : hoops ? hoops[i].home : fb?.[i] ? fb[i].home : fin ? null : f.hasBye ? true : i === 0 && f.wins >= 11   // (the No. 1 seed, the one with the bye, is at home until the Super Bowl: its conference championship read as a road game, a player's report 12-06)
    // (a true star tilts a series or a playoff game more: up to +0.07 more at 99)
    const base = 0.5 + (myStr - strength(opp)) * 0.08 + (home ? 0.06 : home === false ? -0.03 : 0) + ((c.ovr - 76) / 100) * 0.35 + Math.max(0, c.ovr - 95) * 0.018
    // p is the chance to win the round, the one the card shows and playoffRound uses. Football: the game.
    // Basketball: the series, from the chance to win one game of it (a best of seven turns a 65% team
    // into an 80% one; the best teams there are, the '96 Bulls or the '17 Warriors, about 95%)
    const eOdds = b => Math.round(bestOf(eLen, clamp(0.5 + (b - 0.5) * 0.5, 0.22, 0.78)) * 100) / 100   // (a best of three or five: the same game, a shorter series)
    // (football's final: two of the best teams there are. The biggest Super Bowl favourites were about three in four)
    const p = S.isBucket ? (eLen !== 7 ? eOdds(base) : bucketRoundOdds(base, !playIn)) : clamp(Math.round(base * 100) / 100, fin ? 0.25 : 0.18, fin ? 0.75 : 0.84)
    // close: the game comes down to the end. Every round has its moment; in football only a close one can
    // deal a last-play moment (playoffGame). Basketball rolls it too (the draw stays the same) and ignores it
    const close = r() < closeChance(p)
    // (pw: the same round with the team playing it without him, for a season he finishes hurt)
    return { name, opp: opp.short, oppName: opp.name, home, p, played: false, series: S.series && !playIn, close: S.isBucket || close, ...(S.isBucket ? { pw: eLen !== 7 ? eOdds(base - 0.12) : bucketRoundOdds(base - 0.12, !playIn) } : {}), ...(eLen !== 7 ? { bestOf: eLen } : {}), ...(eplan && fin ? { fin: true } : {}) }
  })
  return { idx: 0, rounds, line: [], used: [], stage: 'round', won: false, out: false }
}
// The bracket played out from the sideline: each round on the team's odds, no stat line
function watchBracket(c, po) {
  const S = sportOf(c)
  const r = seeded(`${c.seed}-pow-${c.year}`)
  const line = []
  for (const rd of po.rounds) {
    const won = r() < (rd.pw ?? clamp(rd.p - 0.12, 0.08, 0.9))
    let mySc, oppSc
    if (rd.series) { const o = [0, 1, 1, 2, 2, 3][Math.floor(r() * 6)]; mySc = won ? 4 : o; oppSc = won ? o : 4 }
    else if (S.isBucket) { mySc = 98 + Math.floor(r() * 18); oppSc = won ? mySc - 1 - Math.floor(r() * 12) : mySc + 1 + Math.floor(r() * 12) }
    else { mySc = 14 + Math.floor(r() * 18); oppSc = won ? Math.max(3, mySc - 1 - Math.floor(r() * 12)) : mySc + 1 + Math.floor(r() * 12); if (oldEra(c)) { mySc = snapNFL(mySc); oppSc = snapNFL(oppSc); if (won && mySc <= oppSc) mySc = snapNFL(oppSc + 3); if (!won && oppSc <= mySc) oppSc = snapNFL(mySc + 3) } }
    line.push({ ...rd, played: true, won, mySc, oppSc, sat: true })
    if (!won) break
  }
  const last = line[line.length - 1]
  const won = !!last?.won && last.name === S.final
  return { ...po, rounds: po.rounds.map((x, i) => line[i] ?? x), line, idx: line.length - 1, stage: 'done', won, out: !won }
}
// The round's moment. lib/inGame.js plays the game: up to his moment on the two teams' strength, the play he's dealt
// there (one that fits the state), what he did in it, and the rest of the game from there. Nothing here moves the odds
// after the fact: the play is on the scoreboard as it happened, and the game goes on from it.
// (LAST_PLAY, momentOdds and lastPlayOf are the old model's, kept for anything still reading them: the rounds no longer do)
const LAST_PLAY = { 'game-winner': 'both', onside: 'onside', 'clutch-shot': 'both', 'two-minute': 'both', 'goal-line': 'both', 'free-throws': 'hit', lockdown: 'hit', 'rim-protect': 'hit', penalty: 'hit', 'one-on-one': 'hit', header: 'hit', volley: 'hit', 'free-kick': 'hit', 'two-on-one': 'hit' }
const logit = x => Math.log(x / (1 - x)), sigmoid = x => 1 / (1 + Math.exp(-x))
const MOMENT_SWING = 1.3
// how often the moment's game goes in: the rate the Career sim lands it at for his grade (MiniGame's sim, 45% at a 1, 92% at
// an 11; a striker's chances at their real conversion rates: lib/minigames.js simRate)
export const momentHitRate = (c, game) => game === 'onside' ? onsideP(kValsOf(c?.build)) * 1.1 : simRate(game, traitValue(game, c?.build))
export const momentOdds = (p, hit, score = 0.75, round = 0, h = 0.7) => {
  const q = clamp(p, 0.02, 0.98), L = logit(q)
  let lo = -8, hi = 8
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (h * sigmoid(L + m + MOMENT_SWING) + (1 - h) * sigmoid(L + m - MOMENT_SWING) > q) hi = m; else lo = m }
  return sigmoid(L + (lo + hi) / 2 + (hit ? MOMENT_SWING : -MOMENT_SWING))
}
export const lastPlayOf = (c, rd, game) => (LAST_PLAY[game] && (sportOf(c).isBucket || rd?.close !== false) ? LAST_PLAY[game] : null)
// Simple mode deals only the plays with a quick version
const allowOf = c => (gamesMode(c) === 'simple' ? g => !!SIMPLE_GAMES[g] : null)
// the hosts of each game of a series (2-3-2 in seven, 2-2-1 in five, all three of a Wild Card Series)
const SERIES_HOSTS = { 3: [1, 2, 3], 5: [1, 2, 5], 7: [1, 2, 6, 7] }
function momentCtx(c, po, allow, only = null) {
  const S = sportOf(c), rd = po.rounds[po.idx]
  const sport = S.isBucket ? 'hoops' : S.isSoccer ? 'soccer' : S.isBaseball ? 'baseball' : 'nfl'
  let pool = only ? [only] : momentsOf(c.pos).filter(g => !allow || allow(g))
  if (!pool.length) pool = momentsOf(c.pos)
  const st = rd.series ? seriesState(c, po.idx, rd) : null
  const ctx = { sport, seed: `${c.seed}-${c.year}-${po.idx}`, pGame: Math.round((st ? st.g : rd.p) * 1000) / 1000, pool, used: po.line.map(x => x.game).filter(Boolean), hOf: g => momentHitRate(c, g), us: clubCode(c, c.team), them: clubCode(c, rd.opp) }
  if (sport === 'soccer') { ctx.legs = rd.legs ?? 1; ctx.home = rd.home ?? null; ctx.usName = rd.intl ? S.x?.nationName?.(c.nation) ?? c.nation : S.teamOf?.(c.team)?.name ?? null; ctx.themName = rd.intl ? rd.oppName : S.teamOf?.(rd.opp)?.name ?? null; if (rd.intl) { ctx.us = c.nation } }   // (the tie's line names the clubs: 'Brighton scored late', not 'BHA')
  if (st) { const n = st.a + st.b + 1, hosts = SERIES_HOSTS[seriesLen(rd)] ?? SERIES_HOSTS[7]; ctx.gameNo = n; if (sport === 'baseball') ctx.home = rd.home === false ? !hosts.includes(n) : hosts.includes(n) }
  // (an imported league's own shooting: the threes its possessions bring, lib/era.js customHoopEnv. Today: left off)
  const k3 = sport === 'hoops' && S.era?.custom ? customHoopEnv(S)?.k3 : null
  if (k3 != null && k3 !== 1) ctx.three = k3
  return { ctx, st }
}
// the round's moment as planned: { plan (lib/inGame.js), st (a series: the score going into his game) }. game: the play
// the screen dealt (a mode switch since: that play, set where it fits)
export function playoffPlan(c, po = c.active.po, allow = allowOf(c), game = null) {
  const { ctx, st } = momentCtx(c, po, allow)
  let plan = planMoment(ctx)
  if (game && plan.game !== game) plan = planMoment(momentCtx(c, po, allow, game).ctx)
  // (a series game says which one it is)
  const sit = st && !plan.sit.baseball ? { ...plan.sit, line: `Game ${st.a + st.b + 1}. ${plan.sit.line}` } : plan.sit
  return { plan, st, sit }
}
// a series from the moment's game on: the chance to take it from a-b, at g a game the rest of the way
const seriesAt = (st, w) => w * seriesFrom(st.g, st.a + 1, st.b, st.need) + (1 - w) * seriesFrom(st.g, st.a, st.b + 1, st.need)
// before a ball is played: the games before his at g (k - 1 of them), his game at w, the rest at g
const seriesBefore = (st, w) => { const k = st.a + st.b; let s = 0; for (let a = 0; a <= k; a++) s += choose(k, a) * st.g ** a * (1 - st.g) ** (k - a) * seriesAt({ ...st, a, b: k - a }, w); return s }
// The round as it will be played: all (the chance to win it before a ball is played: the card's), hit and miss (from
// the state his moment comes up in, landing it or not). A series: state, the score going into his game and the series
// after a win or a loss there. off (Career's mini games set to None): no moment, the round on its own odds
export function roundOdds(c, rd, game = null, off = false, idx = null) {
  const p = rd.p, po = c.active?.po
  if (off || !po) return { all: p, hit: p, miss: p }
  const { plan, st } = playoffPlan(c, po, allowOf(c), game)
  if (!st) return { all: plan.all, hit: plan.hit, miss: plan.miss, last: plan.hit >= 0.995 || plan.miss <= 0.005 }
  const win = seriesFrom(st.g, st.a + 1, st.b, st.need), lose = seriesFrom(st.g, st.a, st.b + 1, st.need)
  return { all: seriesBefore(st, plan.all), hit: seriesAt(st, plan.hit), miss: seriesAt(st, plan.miss), game: plan.miss, gameHit: plan.hit, state: { a: st.a, b: st.b, need: st.need, n: st.a + st.b + 1, win, lose, miss: seriesAt(st, plan.miss), hit: seriesAt(st, plan.hit) } }
}
// The round's moment game (the hub deals it, the result is played on it). allow: Simple mode's own filter
export const playoffGame = (c, po, allow = allowOf(c)) => (po?.rounds?.[po.idx] ? playoffPlan(c, po, allow).plan.game : null)
// The chance the round card shows: the chance the round is won, as it will be played
export function cardOdds(c, po, allow = allowOf(c), off = false) {
  const rd = po.rounds[po.idx]
  if (off) return rd.p
  return roundOdds({ ...c, active: { ...c.active, po } }, rd, playoffGame(c, po, allow)).all
}
// how deep a round is, counted back from the final (3): the same with a bye or a play-in
export const momentRound = po => Math.max(0, 3 - (po.rounds.length - 1 - po.idx))
// A round with no moment: the matchup's own odds (round is no longer used)
export const blowoutOdds = (p, round = 0) => p
// A series with his game in it: the games before (seriesState's), his game (won: the moment's), then the rest at g
function seriesWith(c, idx, st, won) {
  const r = seeded(`${c.seed}-${c.year}-${idx}-series-rest`)
  let x = st.a + (won ? 1 : 0), y = st.b + (won ? 0 : 1)
  while (x < st.need && y < st.need) { if (r() < st.g) x++; else y++ }
  return { won: x === st.need, my: x, opp: y }
}
// This round's moment is in: the result, with a stat line sized to the season
// hit: the drill's own verdict (MiniGame), the same one it showed the player
// pts: the game's own report of what it showed (MiniGame's raw: lib/situations.js momentFacts reads the points, the
// takeaways, the sacks out of it), or the old number (the points a landed moment was worth). null: a simulated moment
export function playoffRound(c, score, game = null, hit = score >= 0.5, pts = null) {
  const S = sportOf(c)
  if (S.x?.round) return S.x.round(c, score, game, hit, pts)
  const a = c.active, po = a.po, f = a.final
  const rd = po.rounds[po.idx]
  const r = seeded(`${c.seed}-por-${c.year}-${po.idx}`)
  // auto (score null): no moment, Career's mini games are set to None; the round on its own odds
  const auto = score == null
  let won, res = null, ser = null, st = null, F = {}, mySc, oppSc, swing = null, moment = null
  if (auto) { won = r() < rd.p; score = won ? 0.8 : 0.25 }
  else {
    // the game his moment was in: the play on the board, and the rest of it played from there
    const pl = playoffPlan(c, po, allowOf(c), game)
    st = pl.st
    F = momentFacts(game, pts, hit)
    res = playMoment(pl.plan, hit, F, pts)
    if (st) {
      ser = seriesWith(c, po.idx, st, res.won)
      won = ser.won
      moment = { n: st.a + st.b + 1, my: res.mine, opp: res.opp, won: res.won, note: res.note }
      swing = `Game ${moment.n}: ${clubCode(c, c.team)} ${res.mine}, ${clubCode(c, rd.opp)} ${res.opp}.${res.note ? ` ${res.note}` : ''}`
    } else { won = res.won; mySc = res.mine; oppSc = res.opp; swing = res.note }
  }
  const k = 0.82 + score * 0.5 + (r() - 0.5) * 0.2             // the moment sets the day: 0.6–1.4× a normal game
  let line
  if (S.isBucket) {
    // a series the winner was expected to take goes four or five; an even one, six or seven
    if (rd.series) { const need = (seriesLen(rd) + 1) / 2, fav = won ? rd.p : 1 - rd.p, len = need !== 4 ? [...Array(need).keys()] : fav >= 0.8 ? [0, 0, 1, 1] : fav >= 0.55 ? [1, 2, 2, 3] : [2, 3, 3], other = len[Math.floor(r() * len.length)]; mySc = ser ? ser.my : won ? need : other; oppSc = ser ? ser.opp : won ? other : need }   // (a best of three or five ends at two or three: 1977's first round, 1995's)
    else if (auto) { const gap = 15 + Math.floor(r() * 16); if (won) { mySc = Math.round(100 + score * 12 + r() * 10); oppSc = Math.max(80, mySc - gap) } else { oppSc = Math.round(104 + r() * 16); mySc = Math.max(80, oppSc - gap) } }
    const st0 = seasonStats(c.pos, f)
    // a series is four to seven games: the average barely moves off the season's (0.85–1.15×), never past a real ceiling
    const kb = clamp(0.9 + score * 0.18 + (r() - 0.5) * 0.08 + (won ? 0.02 : -0.03), 0.84, 1.15)
    line = { pts: r10(Math.min(st0.ppg * kb, 42)), reb: r10(Math.min(st0.rpg * kb, 17)), ast: r10(Math.min(st0.apg * kb, 13)), perGame: true }
    // (the Play-In is one game: a box score, whole numbers. 2026-11-20: it read "17.5 pts, 6.5 reb a game" for one game)
    if (!rd.series) line = { pts: Math.round(line.pts), reb: Math.round(line.reb), ast: Math.round(line.ast) }
    // (the Play-In is one game: he scored at least what the moment showed, and took the boards it showed)
    if (res && !rd.series) { if (res.got > 0) line.pts = Math.max(line.pts, res.got); if (F.reb > 0) line.reb = Math.max(line.reb, F.reb) }
    // (and it fits the final: his share of his team's points, lib/scoreShare.js; the result stands)
    if (!rd.series) {
      const fit = fitShare({ pts: line.pts, ast: line.ast, usual: Math.max(st0.ppg, res?.got ?? 0), my: mySc, opp: oppSc, canWin: false, lift: !res })
      line.pts = Math.max(fit.pts, res?.got ?? 0); line.ast = fit.ast; mySc = fit.team
    }
  } else {
    const g = f.wins + f.losses || 17
    const n = (sum, mult = 1) => Math.max(0, Math.round(((sum ?? 0) / g) * k * mult))
    // (no moment: two scores or more, the winner's a real score and the loser's off it)
    if (auto) {
      const gap = 14 + Math.floor(r() * 15)
      if (won) { mySc = Math.round(17 + (c.simTeam?.off ?? 5) * 1.2 + score * 8 + r() * 6); oppSc = Math.max(3, mySc - gap) }
      else { oppSc = Math.round(24 + r() * 14); mySc = Math.max(3, oppSc - gap) }
    }
    line = c.pos === 'qb' ? { passYds: n(f.seasonPassYds), tds: n(f.seasonTDs, won ? 1.1 : 0.8), ints: Math.round((1 - score) * 2 * r()), rushYds: n(f.seasonRushYds) }
      : c.pos === 'db' ? { tackles: n(f.seasonTackles), ints: n(f.seasonINTs, won ? 1.4 : 0.6), pbus: n(f.seasonPBUs) }
      // (sacks come in ones: a rate rounds to the same number every game, so it's a roll around his rate)
      : c.pos === 'dl' ? (() => { const roll = (sum, mult = 1) => Math.floor(((sum ?? 0) / g) * k * mult + r()); const sacks = roll(f.seasonSacks, won ? 1.25 : 0.75); return { sacks, tfl: sacks + roll(Math.max(0, (f.seasonTFL ?? 0) - (f.seasonSacks ?? 0))), tackles: Math.max(sacks, n(f.seasonTackles)), qbHits: sacks + roll(Math.max(0, (f.seasonQBHits ?? 0) - (f.seasonSacks ?? 0))), ff: roll(f.seasonFF), fr: 0, pbus: roll(f.seasonPBUs), safeties: 0 } })()
      : c.pos === 'lb' ? (() => { const roll = (sum, mult = 1) => Math.floor(((sum ?? 0) / g) * k * mult + r()); const sacks = roll(f.seasonSacks, won ? 1.2 : 0.8), ints = roll(f.seasonINTs, won ? 1.4 : 0.6); return { tackles: Math.max(sacks, n(f.seasonTackles)), tfl: sacks + roll(Math.max(0, (f.seasonTFL ?? 0) - (f.seasonSacks ?? 0))), sacks, qbHits: sacks + roll(Math.max(0, (f.seasonQBHits ?? 0) - (f.seasonSacks ?? 0))), pds: ints + roll(Math.max(0, (f.seasonPDs ?? 0) - (f.seasonINTs ?? 0))), ints, pickSixes: 0, ff: roll(f.seasonFF), fr: 0, missed: 0 } })()
      : c.pos === 'ol' ? (() => { const st0 = seasonStats('ol', f), roll = (sum, mult = 1) => Math.max(0, Math.floor(((sum ?? 0) / g) * mult + r())); return { pancakes: roll(st0.pancakes, k), prs: roll(st0.prs, (won ? 0.85 : 1.25) / k), sacksA: roll(st0.sacksA, (won ? 0.6 : 1.5) / k), pen: roll(st0.pen) } })()
      : c.pos === 'rb' ? { rushYds: n(f.seasonRushYds), rushTDs: n(f.seasonRushTDs, won ? 1.2 : 0.7), recTDs: 0, recYds: n(f.seasonRecYds), carries: n(f.seasonCarries) }
      : { rec: n(f.seasonRecs), recYds: n(f.seasonRecYds), recTDs: n(f.seasonRecTDs, won ? 1.3 : 0.6) }
    if (res) {
      // what he did in the moment is in his line (a pick, a sack or a forced fumble on the screen is in the box score). up: at least that many
      const up = (key, x) => { if (x > 0 && line[key] != null) line[key] = Math.max(line[key], x) }
      // (the touchdown the play scored is his: a catch in the end zone in a drill he lost is still his)
      const tds = F.tds ?? res.tds ?? 0
      const key = c.pos === 'qb' ? 'tds' : c.pos === 'rb' ? 'rushTDs' : 'recTDs'
      if (game === 'kick-return') { if (tds) { line.retTDs = tds; swing = swing ? `Kick return TD. ${swing}` : 'Kick return TD.' } }
      else if (c.pos !== 'k' && c.pos !== 'ol' && !['db', 'dl', 'lb'].includes(c.pos)) up(key, tds)
      if (c.pos === 'qb') up('ints', F.ints)
      else if (c.pos === 'ol') { up('sacksA', F.sacks); up('prs', F.pressures); up('pancakes', F.pancakes) }
      else if (['db', 'dl', 'lb'].includes(c.pos)) {
        up('ints', F.picks); up('pbus', F.pbus); up('sacks', F.sacks); up('ff', F.fumbles)
        if (line.pds != null) line.pds = Math.max(line.pds, (line.ints ?? 0) + (F.pbus ?? 0))
        if (line.tfl != null) line.tfl = Math.max(line.tfl, line.sacks ?? 0, (F.sacks ?? 0) + (F.tfl ?? 0))
        if (line.qbHits != null) line.qbHits = Math.max(line.qbHits, line.sacks ?? 0)
        up('tackles', Math.max(F.tackles ?? 0, (F.sacks ?? 0) + (F.tfl ?? 0), line.sacks ?? 0))
      }
      // (his touchdowns fit on the board: the rest of his day comes down to what the final has room for, never below
      // the ones the moment showed. The board is the game as it was played, and it stands)
      let extra = (line.tds ?? 0) + (line.rushTDs ?? 0) + (line.recTDs ?? 0) + (line.retTDs ?? 0) - Math.floor(mySc / 6)
      for (const kk of ['recTDs', 'rushTDs', 'tds']) while (extra > 0 && (line[kk] ?? 0) > (kk === key && game !== 'kick-return' ? tds : 0)) { line[kk]--; extra-- }
    }
  }
  // (a football final with no moment behind it is a real football score: field goals and touchdowns, the result kept)
  if (auto && !S.isBucket && !rd.series) {
    // (an old era: at the scoring of that season's league, lib/era.js: 17 a game in 1977, not today's 23)
    const eT = oldEra(c)?.env?.ppg ? oldEra(c).env.ppg / NOW.nfl.ppg : 1
    if (Math.abs(eT - 1) >= SCORE_GAP) { mySc = Math.round(mySc * eT); oppSc = Math.round(oppSc * eT) }
    mySc = snapNFL(mySc); oppSc = snapNFL(oppSc)
    // (his touchdowns are on the board, the way a season's are: seven for each, the result kept)
    const tds = (line.tds ?? 0) + (line.rushTDs ?? 0) + (line.recTDs ?? 0) + (line.retTDs ?? 0) + (line.pickSixes ?? 0)
    if (6 * tds > mySc) mySc = snapNFL(7 * tds)
    if (won && mySc <= oppSc) mySc = snapNFL(oppSc + 3)
    if (!won && oppSc <= mySc) oppSc = snapNFL(mySc + 3)
  }
  // (a kicker's line is read off the final: the field goals and extra points that add up to what his team scored;
  // the kicks the moment showed are in it, every make and every miss)
  if (c.pos === 'k') line = kPlayoffLine(mySc, { hit: !auto && !!hit && won, game: auto ? null : game, acc: c.build.accuracy?.val ?? 5, u: r(), made: F.fgm ?? (!auto && hit && game === 'game-winner' ? 1 : null), tries: F.fga ?? null })
  const entry = { ...rd, played: true, won, mySc, oppSc, score, hit, auto, swing, game: auto ? null : game, ...(moment ? { moment } : {}), ...line }
  const rounds = po.rounds.map((x, i) => (i === po.idx ? entry : x))
  const fin = rd.name === S.final
  const done = !won || fin
  return { ...c, active: { ...a, po: { ...po, rounds, line: [...po.line, entry], idx: done ? po.idx : po.idx + 1, stage: done ? 'done' : 'round', won: won && fin, out: !won } } }
}
// Playoffs over (or none): the season is booked, then the offseason
// ── The award races (football): MVP, OPOY, DPOY, week by week and the vote (lib/careerAwards.js) ──────────────
// The league around him is every team's starters this season (their rosters as the career has them, their teams'
// ratings), each man's season drawn once from how good he is and how good his team is; his own line is the one he's
// putting up. The race ranks every man on the pace he's on; the vote after the regular season decides the awards.
// (2026-11-16, player feedback: a receiver with 2,100 yards got no OPOY or MVP talk; a back or a defender could never
// win the MVP; the awards were bars on his own line and a coin, with no field to finish behind.)
const RACE_POS = new Set(['qb', 'rb', 'wr', 'te', 'db', 'dl', 'lb'])
export const racePos = c => sportOf(c).id === 'nfl' && RACE_POS.has(c?.pos)
const raceGroup = c => (c.pos === 'dl' ? dlSpot(c) : c.pos === 'db' ? dbSpot(c) : c.pos)
// his own award's race: the quarterback's MVP, a skill player's OPOY, a defender's DPOY (the MVP race is everyone's)
export const raceAward = c => (c.pos === 'qb' ? 'MVP' : SPORT.nfl.side[c.pos] === 'def' ? 'DPOY' : 'OPOY')
const RACE_MEMO = new Map()
const raceKeep = (id, v) => { if (RACE_MEMO.size > 12) RACE_MEMO.delete(RACE_MEMO.keys().next().value); RACE_MEMO.set(id, v); return v }
// the league's men in the races this season, and their seasons (a whole season, seeded: the same every week)
function raceSeasons(c) {
  const id = `${c.seed}|${c.year}|${c.team}|${c.pos}|${rosterYrs(c)}`
  if (RACE_MEMO.has(id)) return RACE_MEMO.get(id)
  return raceKeep(id, eraRealSeasons(sportOf(c), leagueSeasons(raceField(c), `${c.seed}-${c.year}`), { mine: c.team }))
}
function raceField(c) {
  const S = sportOf(c), ix = castIndex(S), mine = raceGroup(c), field = []
  const dbOf = p => DB_SPOT[p.name] ?? (String(p.slot ?? '').toLowerCase() === 's' ? 's' : 'cb')
  for (const t of S.teams) {
    if (S.era && !sameLeague(S, c.team, t.short)) continue   // (1966-69: the NFL's ballot was the NFL's, the AFL's its own)
    const ro = rosterFor(c, t.short), rt = ratingOf(c, t.short) ?? S.teamOf(t.short)
    const team = { team: t.short, off: rt.off, def: rt.def, str: rt.off + rt.def }
    const top = (list, n) => [...(list ?? [])].filter(p => p && p.name !== c.name).sort(byOvr).slice(0, n)
    // (his own spot on his own team is his: the man he plays ahead of, or behind, isn't on the ballot)
    const add = (g, list) => { if (t.short === c.team && g === mine) return; for (const p of list) field.push({ name: p.name, g, ovr: p.ovr ?? 75, ...(g === 'qb' ? { legs: ix.get(p.name)?.attrs?.legs ?? 5 } : {}), ...team }) }
    add('qb', top(ro.qb, 1)); add('rb', top(ro.rb, 1)); add('wr', top(ro.wr, 2)); add('te', top(ro.te, 1))
    const dl = top(ro.dl, 6); add('edge', dl.filter(p => dlSpotOf(p) === 'edge').slice(0, 2)); add('dt', dl.filter(p => dlSpotOf(p) === 'dt').slice(0, 1))
    if (ro.lb?.length) add('lb', top(ro.lb, 1))
    const db = top(ro.db, 6); add('cb', db.filter(p => dbOf(p) === 'cb').slice(0, 2)); add('s', db.filter(p => dbOf(p) === 's').slice(0, 1))
  }
  return oneEach(c, field)
}
// one line a man on a ballot: a man on two rosters (an older save's free-agent signing, still on his old club's) is
// counted once, on his team now (his career's team first)
function oneEach(c, field) {
  const at = new Map()
  for (const x of field) { const y = at.get(x.name); if (!y || (x.team === c.team && y.team !== c.team)) at.set(x.name, x) }
  return at.size === field.length ? field : field.filter(x => at.get(x.name) === x)
}
// his line on the ballot's keys, from games (the season so far: the feed's games he played)
const RACE_GAME = {
  qb: g => ({ passYds: g.passYds, tds: g.tds, ints: g.ints, rushYds: g.rushYds, rushTDs: g.rushTDs }),
  rb: g => ({ rushYds: g.rushYds, recYds: g.recYds, rushTDs: g.rushTDs, recTDs: g.recTDs, recs: g.recs }),
  wr: g => ({ recs: g.rec, recYds: g.recYds, recTDs: g.recTDs }), te: g => ({ recs: g.rec, recYds: g.recYds, recTDs: g.recTDs }),
  dl: g => ({ sacks: g.sacks, tfl: g.tfl, ff: g.ff, qbHits: g.qbHits, tackles: g.tackles }),
  lb: g => ({ tackles: g.tackles, sacks: g.sacks, ints: g.ints, tfl: g.tfl, pds: g.pds, ff: g.ff }),
  db: g => ({ ints: g.ints, pbus: g.pbus, tackles: g.tackles, pickSixes: g.pickSixes, ff: g.ff, tfl: g.tfl }),
}
const sumGames = (pos, games) => { const out = {}; for (const g of games) for (const [k, v] of Object.entries(RACE_GAME[pos](g))) out[k] = (out[k] ?? 0) + (v ?? 0); return out }
// him on the ballot: his line (case keys), the games, the wins on pace, and the owner's rules. A quarterback's MVP:
// 40-plus touchdowns and a big yardage year on a top seed, or a true dual-threat season (2026-11-12), and 50 total
// touchdowns on a winner is the MVP 95 times in 100 (2026-11-13); a tight end past the yards and touchdown records
// on a winner: nobody out-votes that. In the race (k < 17) the rules read the pace he's on.
// THE VOTERS OF THE DAY (an old era only). A great build kept at the top won every honor every year: 16 All-Defensive
// First Teams, 16 All-NBA First Teams, eight MVPs, ten Defensive Player awards, where the most any man ever had is 9,
// 13, 6 and 3 (the files' own honors and the real lists). The voters of every era looked elsewhere once a man had a
// shelf of them (Jordan's 1993, Chamberlain's and Russell's years after their MVPs, the All-Pro teams that went to
// the next man), so past a great career's count his case is read a little lower each time: he still wins it with a
// season far past the field's. Today's careers: as they were. [soft: the count where it starts, step: per one past it]
const ERA_TIRE = {
  nfl: { MVP: [2, 0.14], OPOY: [2, 0.1], DPOY: [2, 0.2] },
  bucket: { MVP: [4, 2.5], DPOY: [2, 0.9], allNba: [7, 1.6], allDef: [5, 1.0] },
}
// how many he has (from the seasons booked): his ballots' first places, basketball's honors by their own marks
const eraHonorCount = (c, A) => (c.seasons ?? []).filter(s => (c.sport === 'bucket'
  ? (A === 'MVP' ? s.award : A === 'DPOY' ? s.dpoy : A === 'allNba' ? s.allPro && s.allNbaTier === 1 : A === 'allDef' ? s.allDef === 1 : false)
  : A === 'MVP' ? s.mvp || (c.pos === 'qb' && s.award) : s.race?.[A]?.place === 1)).length
// THE MOST OF THE DAY. Past the soft count the case is read lower; at the most any man of his time had, the voters
// look elsewhere: the next one goes to someone else. (1966 on: three AP MVPs (Unitas), six NBA MVPs and ten All-NBA
// First Teams (Abdul-Jabbar, West); 1995 on: Manning's five, Jordan's five, James's thirteen First Teams.) By the era
// he started in.
const ERA_BEST = {
  nfl: { '60s': { MVP: 3 }, '90s': { MVP: 5 } },
  bucket: { '60s': { MVP: 6, allNba: 10 }, '90s': { MVP: 5, allNba: 13 } },
}
const ERA_WALL = 100
export const eraWalled = (c, A) => { const b = oldEra(c) ? ERA_BEST[c.sport]?.[c.era]?.[A] : null; return b != null && eraHonorCount(c, A) >= b }
export const eraTire = c => {
  if (!oldEra(c)) return null
  const T = ERA_TIRE[c.sport]
  // (the All-NBA wall is the First Team's only: he can still make the Second, hoopAwards. An MVP is always on the
  // First Team, so at that wall the MVP is past him too)
  return T ? Object.fromEntries(Object.entries(T).map(([A, [soft, step]]) => [A, Math.max(0, eraHonorCount(c, A) - soft + 1) * step + (A !== 'allNba' && (eraWalled(c, A) || (A === 'MVP' && c.sport === 'bucket' && eraWalled(c, 'allNba'))) ? ERA_WALL : 0)])) : null
}
// the bar honors (football's All-Pro and Pro Bowl, no ballot to finish on): past a great career's count, each one
// harder to keep, seeded by the season. [soft, keep] by position (the most a man at his spot had: Otto's and Rice's
// ten All-Pro teams, Munoz's nine, Brown's eight; the Pro Bowl's 14 and 15)
const ERA_FIRSTS = { qb: 5, rb: 6, wr: 7, te: 5, ol: 7, dl: 6, lb: 6, db: 5, k: 3 }
const eraKeeps = (c, key, soft) => { const n = (c.seasons ?? []).filter(s => s[key]).length; return n < soft || seeded(`${c.seed}-tire-${key}-${c.year}`)() < 0.5 ** (n - soft + 1) }
function raceMe(c, st, k, wins, share, final = false, defSt = null) {
  const t = caseKeys(c.pos, st), m = final || k >= 17 ? 1 : 17 / Math.max(1, k)
  const w = Math.round(wins * m), td = ((st.tds ?? 0) + (st.rushTDs ?? 0)) * m, py = (st.passYds ?? 0) * m, ry = (st.rushYds ?? 0) * m, ints = (st.ints ?? 0) * m
  const gate = {}, lock = {}
  if (c.pos === 'qb') {
    gate.MVP = w >= 12 && ints <= 12 && ((td >= 40 && py >= 4600) || (td >= 40 && py >= 4300 && ry >= 500) || (td >= 38 && ry >= 900 && py >= 3800))
    lock.MVP = td >= 50 && w >= 11 && ints < 14 && (!final || seeded(`${c.seed}-mvp50-${c.year}`)() < 0.95)
  }
  if (c.pos === 'te') lock.OPOY = (st.recYds ?? 0) * m > 1416 && (st.recTDs ?? st.tds ?? 0) * m > 18 && w >= 10
  // (two-way, lib/twoWay.js: his corner's line beside the receiver's, on a corner's keys: careerAwards.js twoWayRow)
  const two = isTwoWay(c) ? { g: 'cb', t: caseKeys('db', defSt ?? {}), ovr: dbOvrOf(c) } : null
  const dock = eraTire(c)
  // (an old era: at the most MVPs any man of his time had, no season locks another)
  if (dock?.MVP >= ERA_WALL) lock.MVP = false
  return { name: c.name, team: c.team, g: raceGroup(c), ovr: c.ovr, t, k, w, share, gate, lock, ...(two ? { two } : {}), ...(dock ? { dock } : {}) }
}
// a two-way man's defense from the games he played (g.def), on the ballot's keys
const defSum = games => sumGames('db', games.map(g => g.def ?? {}))
// the share of his case the voters count: all of it while he can still play twelve of the seventeen games, and 60% of
// his share once he can't. The race and the vote read it the same way, so the board in week 18 is the ballot's order
const ballotShare = (played, k) => (played + Math.max(0, 17 - k) >= 12 ? 1 : (played / Math.max(1, k)) * 0.6)
// The races now (the season screen): { award (his), k, races: { MVP: [rows], ... } }; null for a lineman or a kicker
export function raceNow(c, games) {
  if (!racePos(c) || !c?.active) return null
  const k = games.length
  if (!k) return null
  const mineG = games.filter(g => !g.sat)
  // (an old era: the ballot runs on today's scale, his line and his weeks read onto it, and is shown in that season's
  // numbers; a race for an award not yet given isn't run)
  const S = sportOf(c), old = S.modern ? 17 / eraGames(S) : 0
  if (old) {
    const kk = Math.max(1, Math.min(17, Math.round(k * old)))
    const meE = raceMe(c, toModern(S, sumGames(c.pos, mineG), { pos: c.pos }), kk, games.filter(g => g.won).length * old, ballotShare(mineG.length * old, k * old), false, null)
    const races0 = shownVote(S, Object.fromEntries(Object.entries(racesAt(raceSeasons(c), meE, kk)).filter(([A]) => eraHas(S, A))))
    // (his own row: his own line, as the games have it)
    const mineL = raceLine(raceGroup(c), caseKeys(c.pos, sumGames(c.pos, mineG)))
    const races = Object.fromEntries(Object.entries(races0).map(([A, rows]) => [A, Array.isArray(rows) ? rows.map(x => (x.me && x.g === raceGroup(c) ? { ...x, line: mineL } : x)) : rows]))
    return { award: eraHas(S, raceAward(c)) ? raceAward(c) : 'MVP', k, races }
  }
  const me = raceMe(c, sumGames(c.pos, mineG), Math.max(1, k), games.filter(g => g.won).length, ballotShare(mineG.length, k), false, isTwoWay(c) ? defSum(mineG) : null)
  return { award: raceAward(c), ...(isTwoWay(c) ? { awards: ['OPOY', 'DPOY'] } : {}), k, races: racesAt(raceSeasons(c), me, k) }
}
// Comeback Player of the Year: he missed most of last season through injury (nine games or more, on his injury
// list), and played that season (not a year away, not a comeback from retirement)
export function comebackFrom(c) {
  const prev = c.seasons?.[c.seasons.length - 1]
  if (!prev || prev.year !== c.year) return false
  if (c.unretired?.year === c.seasons.length + 1) return false   // (the first season back from retirement)
  // (the games he sat out hurt: an injury he played through cost him no games; c.year is the season just played's number, the injury list's)
  const hurt = (c.injuries ?? []).filter(i => i.year === c.year && !i.played).reduce((n, i) => n + (i.games ?? 0), 0)
  return hurt >= 9
}
// The vote (bookSeason): { MVP: { rows (the top ten), place, pts }, OPOY, DPOY, CPOY (null: nobody on that ballot) }
function raceVote(c, stats, wins, share, games = []) {
  const me = { ...raceMe(c, stats, 17, wins, ballotShare(Math.round(share * 17), 17), true, isTwoWay(c) ? defSum(games.filter(g => !g.sat)) : null), back: comebackFrom(c) }
  const seasons = raceSeasons(c)
  return { ...seasonVote(seasons, me, `${c.seed}-${c.year}`), CPOY: comebackVote(seasons, me, `${c.seed}-${c.year}-cpoy`) }
}
// Sixth Man of the Year (basketball): the league's reserves, every team's best man off the bench, and him if he came
// off it in most of his games. null: he didn't (he isn't on the ballot)
function sixthField(c) {
  const S = sportOf(c), out = []
  for (const t of S.teams) {
    if (t.short === c.team) continue
    const ro = rosterFor(c, t.short), tm = S.teamOf(t.short)
    const gs = [...(ro.guard ?? [])].sort(byOvr), bs = [...(ro.big ?? [])].sort(byOvr)
    const bench = [...gs.slice(S.starters.guard).map(p => ({ p, g: 'guard' })), ...bs.slice(S.starters.big).map(p => ({ p, g: 'big' }))].sort((a, b) => byOvr(a.p, b.p))[0]
    if (bench) out.push({ name: bench.p.name, team: t.short, g: bench.g, ovr: bench.p.ovr ?? 75, str: (tm.off ?? 5.5) + (tm.def ?? 5.5) + (c.league?.[t.short]?.off ?? 0) + (c.league?.[t.short]?.def ?? 0) })
  }
  return oneEach(c, out)
}
function sixthMan(c, stats, wins, starts) {
  const me = { name: c.name, team: c.team, g: c.pos, ppg: stats.ppg ?? 0, rpg: stats.rpg ?? 0, apg: stats.apg ?? 0, spg: stats.spg ?? 0, bpg: stats.bpg ?? 0, w: wins, gp: stats.gp ?? 0, starts }
  if (!(me.gp >= 65 && starts * 2 < me.gp)) return null
  return sixthVote(reserveSeasons(sixthField(c), `${c.seed}-${c.year}`), me, `${c.seed}-${c.year}-smoy`)
}
// Basketball's other ballots and teams (lib/careerAwards.js hoopVotes): the league's starters, every team's three best
// guards and two best bigs as the career has the rosters, his own teammates on his team's real record
function hoopField(c, wins) {
  const S = sportOf(c), ix = castIndex(S), out = []
  for (const t of S.teams) {
    const ro = rosterFor(c, t.short), tm = S.teamOf(t.short)
    const str = (tm.off ?? 5.5) + (tm.def ?? 5.5) + (c.league?.[t.short]?.off ?? 0) + (c.league?.[t.short]?.def ?? 0)
    const five = [...[...(ro.guard ?? [])].filter(p => p.name !== c.name).sort(byOvr).slice(0, 3).map(p => ({ p, g: 'guard' })), ...[...(ro.big ?? [])].filter(p => p.name !== c.name).sort(byOvr).slice(0, 2).map(p => ({ p, g: 'big' }))]
    const mine = t.short === c.team
    // (his rank on his team: the best man takes the most shots; on his own team he's counted in it)
    const ranks = [...five.map(x => x.p.ovr ?? 75), ...(mine ? [c.ovr] : [])].sort((a, b) => b - a)
    for (const { p, g } of five) out.push({ name: p.name, team: t.short, g, ovr: p.ovr ?? 75, attrs: ix.get(p.name)?.attrs ?? null, lead: ranks.indexOf(p.ovr ?? 75), str, ...(mine ? { w: wins } : {}) })
  }
  return oneEach(c, out)
}
const valsOf = b => Object.fromEntries(Object.entries(b ?? {}).map(([k, v]) => [k, v?.val ?? 5]))
// his close games: the ones decided by five or fewer, wins less losses (the games he played)
const closeNet = games => games.filter(g => g.mySc != null && Math.abs(g.mySc - g.oppSc) <= 5).reduce((n, g) => n + (g.won ? 1 : -1), 0)
// THE VOTERS' MEMORY, basketball's Defensive Player and Clutch (today's careers; an old era's DPOY is ERA_TIRE's). Each
// season stood alone, so a build at the top of the league won them year on year: 2026-12-14, a player: "It's too easy
// to earn DPOYs and CPOYs" (a strong guard 4 DPOYs a career and up to 14 straight, an elite one up to 8 Clutch awards,
// where the most DPOYs any man has is 4 (Mutombo, Wallace, Gobert) and nobody has won the Clutch award twice). The
// voters look for a new name once a man has one: his case is read lower for each he's won (HOOP_TIRE, per award), so
// a repeat takes a season well past the field's, and a fourth or fifth DPOY is a career of them. [per one won]
// (past the record's four: the step again for each, so a fifth DPOY is a once-in-a-generation career)
const HOOP_TIRE = { DPOY: 0.75, CLUTCH: 2.8 }
const hoopDock = c => {
  const era = eraTire(c), won = k => (c.seasons ?? []).filter(s => s[k]).length, d = won('dpoy')
  const out = { ...(era ?? {}), ...(era?.DPOY != null ? {} : { DPOY: (d + Math.max(0, d - 3)) * HOOP_TIRE.DPOY }), CLUTCH: (era?.CLUTCH ?? 0) + won('clutch') * HOOP_TIRE.CLUTCH }
  return Object.values(out).some(Boolean) ? out : null
}
function hoopAwards(c, stats, f, started, ok) {
  const prev = c.seasons[c.seasons.length - 1]
  const ps = prev?.eq?.stats ?? prev?.stats
  const last = prev && prev.year === c.year && (ps?.gp ?? 0) >= 25 ? { ppg: ps.ppg ?? 0, rpg: ps.rpg ?? 0, apg: ps.apg ?? 0, allNba: !!prev.allPro } : null
  const a = valsOf(c.build), big = c.pos === 'big'
  const me = { name: c.name, team: c.team, g: c.pos, ppg: stats.ppg ?? 0, rpg: stats.rpg ?? 0, apg: stats.apg ?? 0, spg: stats.spg ?? 0, bpg: stats.bpg ?? 0, w: f.wins, gp: stats.gp ?? 0, d: hoopDefOf(big, a), clutch: a.clutch ?? 5, close: Math.round(closeNet(started) * 0.5 * 10) / 10, prev: last, ok, ...(hoopDock(c) ? { dock: hoopDock(c) } : {}) }
  const out = hoopVotes(eraRealSeasons(sportOf(c), hoopSeasons(hoopField(c, f.wins), `${c.seed}-${c.year}`), { mine: c.team, hoop: true }), me, `${c.seed}-${c.year}-hoops`)
  // (an old era: at the most All-NBA First Teams any man of his time had, the Second Team's first place)
  if (out.allNba?.tier === 1 && eraWalled(c, 'allNba')) {
    const rows = [...out.allNba.rows], i = rows.findIndex(x => x.me), m = rows.splice(i, 1)[0]
    rows.splice(Math.min(5, rows.length), 0, m)
    out.allNba = { tier: 2, rows }
  }
  return out
}
// the league's best record: his team's wins against his conference's table (the sim's) and the other conference's best,
// drawn the way the sim draws a conference (utils/bucketSimulation.js simConferenceStandings), seeded. A tie is shared.
function bestRecord(c, f) {
  const S = sportOf(c), mine = f.wins ?? 0
  // (an era's season: that season's own table, lib/era.js)
  if (S.era) { const st = eraStandings(S, c, mine), all = [...st.rows, ...st.other]; return all.every(x => x.me || x.w <= mine) }
  const confBest = Math.max(0, ...(f.standings ?? []).filter(t => !t.isUs && t.short !== c.team).map(t => t.wins ?? 0))
  const conf = S.teamOf(c.team).conf, r = seeded(`${c.seed}-best-${c.year}`)
  let other = 0
  for (const t of S.teams) {
    if (S.teamOf(t.short).conf === conf) continue
    const R = NBA_RATINGS[t.short] ?? { off: 68, def: 65 }, adj = ((c.league?.[t.short]?.off ?? 0) + (c.league?.[t.short]?.def ?? 0)) * 3.3
    const p = clamp(0.2 + ((R.off + R.def + adj) / 200 - 0.59) / 0.24 * 0.57 + (r() - 0.5) * 0.12, 0.13, 0.77)
    let w = 0
    for (let i = 0; i < 82; i++) if (r() < p) w++
    other = Math.max(other, w)
  }
  return mine >= confBest && mine >= other && (f.standings?.length ?? 0) > 0
}
// the vote as a season keeps it: his own award's top ten and the MVP's, and his place in each
// (all three races, 2026-12-03: the player can read every ballot in the offseason, not just his own award's and the MVP's)
const keptVote = (v, c, back = false) => Object.fromEntries([...RACE_AWARDS, ...(back && v.CPOY ? ['CPOY'] : [])].filter(A => v[A]).map(A => [A, { place: v[A].place, pts: v[A].pts, rows: v[A].rows, ...(v[A].co ? { co: true } : {}) }]))
// (the checks: scripts/moments/awards-check.mjs)
export const __race = { field: raceField, vote: raceVote, sixth: sixthMan, sixthField, hoopField, hoopAwards, bestRecord }
// (an older season keeps the winner and his place: the rows are for the recap)
const shortVote = race => (race ? Object.fromEntries(Object.entries(race).map(([A, x]) => [A, { place: x.place, pts: x.pts, ...(x.co ? { co: true } : {}), rows: (x.rows ?? []).filter((y, i) => i === 0 || y.co) }])) : race)
export function bookSeason(c) {
  const S = sportOf(c)
  const f = c.active.final, po = c.active.po
  // the award needs a season that would really win it: the voters' pick and the numbers
  const started = (f.games ?? []).filter(g => !g.sat)     // the games he played (a backup's starts)
  // and he has to have played enough of the season to be in the conversation
  const share = started.length / Math.max(1, (f.games ?? []).length)
  const can = k => share >= S.minGames[k] - 1e-9
  // (traded at the deadline: the games off the chart on the old team, then on the new one)
  const dl = c.active.deadline?.granted ? c.active.deadline : null
  const benched = dl ? (dl.benchedBefore ?? 0) + (c.active.benched ? Math.max(0, c.active.benched.weeks - dl.k) : 0) : c.active.benched?.weeks ?? 0
  // his own record (a traded player's: the old team's games, then the new team's); f.wins is the team's
  const myW = f.mine?.wins ?? f.wins, myL = f.mine?.losses ?? f.losses
  // (soccer books its own season: the league, the cup, Europe, the World Cup and the Ballon d'Or)
  const s = S.x?.season ? S.x.season(c, f, po) : (() => {
  const stats = seasonStats(c.pos, f)
  // (an old era, lib/era.js: the line is in that season's numbers. The voters and every bar below read it on today's
  // scale, jS / jf / jc; an award that didn't exist yet isn't given, has)
  const M = S.modern ? S.modern(stats, f, c.pos) : null, jS = M ? M.stats : stats, jf = M ? M.f : f, jc = M ? { ...c, active: { ...c.active, final: jf } } : c
  const has = A => eraHas(S, A)
  // (football's skill players and defenders: the vote, lib/careerAwards.js. A back, a receiver or a defender who wins
  // the MVP has it as his award, with his own one if he won both)
  const vote0 = racePos(c) ? raceVote(jc, jS, jf.wins, share, f.games ?? []) : null
  // (his own row reads his own line as it was booked, not his line taken to today's scale and back: 6 picks, not 5)
  const ownLine = row => (row?.me && !isTwoWay(c) && row.g === raceGroup(c) ? { ...row, line: raceLine(row.g, caseKeys(c.pos, stats)) } : row)
  const vote = vote0 && M ? Object.fromEntries(Object.entries(shownVote(S, Object.fromEntries(Object.entries(vote0).filter(([A]) => has(A))))).map(([A, v]) => [A, v && Array.isArray(v.rows) ? { ...v, rows: v.rows.map(ownLine) } : v])) : vote0
  const own = vote?.[raceAward(c)] ? can('award') && vote[raceAward(c)].place === 1 : false
  const mvpToo = vote && c.pos !== 'qb' ? can('award') && vote.MVP.place === 1 : false
  // (two-way: the Defensive Player of the Year too, on the corner's year)
  const twDpoy = !!(vote?.DPOY && isTwoWay(c) && can('award') && vote.DPOY.place === 1)
  const award = vote ? own || mvpToo || twDpoy : can('award') && !(c.pos === 'ol' && !has('PROTECTOR')) && S.award(jc, jf, jS)
  const awardName = twDpoy ? [mvpToo && 'MVP', own && S.awardName[c.pos], 'DPOY'].filter(Boolean).join(' + ') : mvpToo ? (own ? `MVP + ${S.awardName[c.pos]}` : 'MVP') : S.awardName[c.pos]
  // (the season's other awards: the Comeback Player of the Year, football; the Sixth Man, basketball)
  const back = vote ? comebackFrom(c) : false
  const cpoy = !!(back && can('award') && vote?.CPOY?.place === 1)
  const gk = M ? (jf.wins || 1) / (f.wins || 1) || 1 : 1
  const sixth0 = S.isBucket && has('SMOY') ? sixthMan(jc, jS, M ? Math.round(myW * (jS.gp ?? 0) / Math.max(1, stats.gp ?? 1)) : myW, Math.max(0, (jS.gp ?? 0) - Math.min(jS.gp ?? 0, M ? benched * (jS.gp ?? 0) / Math.max(1, stats.gp ?? 1) : benched))) : null
  const sixth = sixth0 && M ? shownVote(S, { SMOY: sixth0 }).SMOY : sixth0
  const smoy = !!(sixth && sixth.place === 1)
  // (basketball's other ballots: Defensive Player, Most Improved, Clutch; and the All-NBA and All-Defensive teams)
  const hoops0 = S.isBucket ? hoopAwards(jc, jS, jf, started, can('award')) : null
  // (an old era: no ballot for an award that wasn't given yet, no Third Team before there was one, no All-Defensive team)
  const hoops = hoops0 && M ? { ...shownVote(S, Object.fromEntries(Object.entries(hoops0).filter(([A]) => !['DPOY', 'MIP', 'CLUTCH'].includes(A) || has(A)))), allNba: { ...hoops0.allNba, tier: hoops0.allNba.tier === 3 && !has('allNba3') ? 0 : hoops0.allNba.tier }, allDef: has('allDef') ? hoops0.allDef : { ...hoops0.allDef, tier: 0 } } : hoops0
  void gk
  const won = A => !!(hoops?.[A] && hoops[A].place === 1)
  const dpoy = won('DPOY'), mip = won('MIP'), clutch = won('CLUTCH')
  const hoopRace = hoops ? Object.fromEntries([...(sixth ? [['SMOY', sixth]] : []), ...['DPOY', 'MIP', 'CLUTCH'].filter(A => hoops[A]?.place != null).map(A => [A, hoops[A]])]) : null
  // (an award he shared: the voters had him level with another man, and both have it. The trophy case, the totals and
  // the legacy count it the same as one won alone; the recap and the history say co-)
  const shared = [...(own && vote[raceAward(c)].co ? [S.awardName[c.pos]] : []), ...(mvpToo && vote.MVP.co ? ['MVP'] : []), ...(twDpoy && vote.DPOY.co ? ['DPOY'] : []), ...(cpoy && vote.CPOY?.co ? ['CPOY'] : []), ...(smoy && sixth.co ? ['SMOY'] : []), ...[['DPOY', dpoy], ['MIP', mip], ['CLUTCH', clutch]].filter(([A, w]) => w && hoops[A].co).map(([A]) => A)]
  // All-Pro / All-NBA. Basketball: the fifteen-man vote (lib/careerAwards.js hoopVotes, 65 games), and the MVP always on
  // its First Team. Football: the season's bar at his spot, and an award winner close to it
  // (an old era, football: past a great career's count of All-Pro teams and Pro Bowls, each harder to keep: eraKeeps)
  // (football: the year's award winner at his spot, the MVP or the Player of the Year, is a First-Team All-Pro, an old
  // era's count or not. 2026-12-18, a player: "how does one win DPOY but not All-Pro")
  const allPro = hoops ? !!(can('first') && (award || hoops.allNba.tier > 0)) : !!(can('first') && award) || (!!(can('first') && S.allPro[c.pos](jS, jc)) && (!M || eraKeeps(c, 'allPro', ERA_FIRSTS[c.pos] ?? 6)))
  const missed = (f.story?.sat ?? 0)
  const rounds = (po?.line ?? []).map(x => ({ round: x.name, opponent: x.oppName, won: x.won, mySc: x.mySc, oppSc: x.oppSc, series: !!x.series }))
  const fin = rounds.find(x => x.round === S.final)
  return {
    year: c.year + 1, season: c.season, age: c.age, team: c.team, teamName: c.fit.name, ovr: c.ovr, role: c.role, ...(c.pos === 'dl' ? { spot: dlSpot(c) } : c.pos === 'ol' ? { spot: olSpot(c) } : c.sport === 'bucket' ? { spot: hoopSpot(c) } : {}),
    wins: myW, losses: myL, playoffs: (S.era ? !!f.playoffs : S.made(f)) && !(po?.line?.[0]?.name === 'Play-In' && !po.line[0].won), champion: !!po?.won, rounds, sb: fin ? { won: fin.won, mySc: fin.mySc, oppSc: fin.oppSc, series: fin.series } : null,
    ...(dl ? { from: { team: dl.from, teamName: dl.fromName, games: dl.k, wins: dl.there?.wins ?? 0, losses: dl.there?.losses ?? 0, teamWins: f.wins, teamLosses: f.losses } } : {}),
    stats, adv: seasonRaw(c.pos, f, started), award, awardName, ...(vote ? { race: keptVote(vote, c, back), ...(mvpToo ? { mvp: true } : {}), ...(twDpoy ? { twDpoy: true } : {}), ...(cpoy ? { cpoy: true } : {}) } : {}), ...(shared.length ? { shared } : {}), ...(hoopRace && Object.keys(hoopRace).length ? { race: hoopRace } : {}), ...(smoy ? { smoy: true } : {}), // (basketball: the All-Star teams named at the break: lib/allStarGame.js)
    proBowl: eraSkipped(S, 'asg') ? false : c.active.asg ? (!!c.active.asg.sel || award) : ((can('honor') && S.proBowl[c.pos](jS, jc) && (!M || eraKeeps(c, 'proBowl', 11))) || award || allPro),
    // (an old era: the same season on today's scale, kept beside it: what seasonScore, the legacy and next year's ballots read)
    ...(M ? { eq: { stats: Object.fromEntries(Object.entries(jS).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 10) / 10 : v])), wins: Math.round(myW * (jf.wins || 1) / (f.wins || 1)) || 0 } } : {}),
    // (2026-12-03, a player: MVP and great seasons, never All-NBA. Since 11-24 this key sat inside the comment above, so no
    // season was booked All-Pro or All-NBA at all)
    allPro,
    // (basketball: the All-NBA team he made, First to Third: an MVP is always on the First; the All-Defensive team; the
    // Defensive Player of the Year is always on its First Team)
    ...(hoops ? { dpoy, mip, clutch, ...(allPro ? { allNbaTier: award ? 1 : hoops.allNba.tier || 3 } : {}), ...((dpoy || hoops.allDef.tier) ? { allDef: dpoy ? 1 : hoops.allDef.tier } : {}) } : {}),
    ...(M ? { pay: r10(c.contract.perYear + (c.shoe?.perYear ?? 0)) } : {}),
    ...(M && eraAward(S, c.team, 'MVP') ? { mvpAs: eraAward(S, c.team, 'MVP') } : {}),
    missed, benched, records: (f.story?.records ?? []).map(x => x.label ?? x.id), milestones: (f.story?.milestones ?? []).filter(m => m.big).map(m => m.label),
    goals: started.length || c.role !== 'Backup' ? c.goals.map(g => ({ ...g, met: goalMet(g, { stats, wins: myW, starts: started.length, startWins: started.filter(x => x.won).length }) })) : [], xp: f.story?.xp ?? 0, bestGame: f.bestGame ?? null,
    poStats: po && po.line.some(x => !x.sat) ? po.line.filter(x => !x.sat).reduce((acc, x) => { for (const k of S.lineKeys) if (x[k] != null) acc[k] = (acc[k] ?? 0) + x[k]; return acc }, { games: po.line.filter(x => !x.sat).length }) : null,
  }
  })()
  // the path (lib/careerPath.js): every game of the regular season as it went, the result and his stars, two characters a
  // game (lib/careerGrade.js gameLog). New on 2026-12-15: a season booked before it has none, and its stop shows no stars
  if (!s.path && f.games?.length) { try { s.path = gameLog(f.games, c.pos, c.active.base?.games) } catch { /* (a line the grade can't read: no log) */ } }
  // (the two together: a real receiver's year and a real corner's work in his share of the snaps, picks or the balls
  // broken up: 850 yards and five picks, or 700 and a ball hawk's year)
  const twoWayPB = (yds, d) => { const take = d.ints + d.pbus / 4; return (yds >= 850 && take >= 4.5) || (yds >= 700 && take >= 6) }
  // two-way (lib/twoWay.js): the corner's season, from the games he played (g.def), his rating there and his share of
  // each side's snaps. The Pro Bowl takes him on either side, or on the two together (a 900-yard receiver with five
  // picks is one); All-Pro only on one side's own bar
  if (isTwoWay(c)) {
    const d = defTotals(f.games), dbC = { ...c, pos: 'db', build: dbBuildOf(c.build) }
    s.def = { ...d, ...(d.tgtA ? { rtgA: ratingAllowed(d) } : {}) }
    s.dbOvr = dbOvrOf(c); s.snaps = twoWayShare(c.durability, false, c.ovr)
    s.proBowl = s.proBowl || (can('honor') && (S.proBowl.db(s.def, dbC) || twoWayPB(s.stats.recYds ?? 0, d)))
    s.allPro = s.allPro || (can('first') && S.allPro.db(s.def, dbC))
  }
  // the bye week, as he spent it (seasons from before the bye have none)
  const bw = c.active.bye
  // All-Star Saturday, as it went (basketball: the 3-Point and Slam Dunk Contests he was in; lib/allStar.js)
  const asw = allStarSeason(c)
  if (asw) s.asw = asw
  // the scoring title (basketball: SPORT.bucket.scoringTitle)
  if (S.scoringTitle) s.scoring = !!S.scoringTitle(c, s.eq ? { ...s, stats: s.eq.stats } : s)
  // basketball's nights and the team's year: the All-Star Game's MVP (an All-Star who played in it), the Conference Finals
  // MVP (his team won the series and he played it), the league's best record
  if (S.isBucket && !S.x?.season) {
    const allStars = c.active.asw?.at ?? Math.round((f.games?.length ?? 82) * 0.64)
    const atBreak = !(f.games ?? []).slice(Math.max(0, allStars - 3), allStars).every(g => g.sat)
    s.asgMvp = c.active.asg ? c.active.asg.box?.mvp === c.name && !c.active.asg.hurt : !!s.proBowl && atBreak && seeded(`${c.seed}-asgmvp-${c.year}`)() < clamp(0.02 + (hoopAllNba({ ...(s.eq?.stats ?? s.stats), g: c.pos, w: s.eq ? s.eq.wins : f.wins }) - 29) * 0.008, 0.02, 0.15)
    const cf = po?.line?.find(x => x.name === 'Conference Finals')
    const pf = seasonScore(c.pos, s)
    s.cfmvp = eraHas(S, 'cfmvp') && !!cf?.won && !cf.sat && seeded(`${c.seed}-cfmvp-${c.year}`)() < (c.role === 'Backup' || s.benched > (s.stats.gp ?? 0) / 2 ? 0.05 : pf >= 0.7 ? 0.8 : pf >= 0.45 ? 0.45 : 0.1)
    s.bestRecord = bestRecord(c, f)
  }
  if (bw) s.bye = { wk: bw.wk, pick: bw.done?.pick ?? null, ...(bw.done?.gain ? { gain: bw.done.gain } : {}), ...(bw.done?.pick === 'rest' ? { dur: r10((bw.done.to ?? 0) - (bw.done.from ?? 0)) } : {}) }
  // the career records (a lineman's: Pro Bowls, All-Pros, starts): set the season he passes the mark
  const book = bookOf(c), careerRecs = book.filter(x => x.career)
  const held = x => s.records.includes(x.label) || c.seasons.some(p => (p.records ?? []).includes(x.label))
  if (careerRecs.length) {
    const Ss = [...c.seasons, s], tt = careerTotals({ ...c, seasons: Ss })
    for (const x of careerRecs) if (careerOf(c, x, tt, Ss) > x.value && !held(x)) s.records = [...s.records, x.label]
  }
  // the season marks the season director doesn't call (a rookie's, read once his first season is booked; a two-way man's
  // corner's, off his defense)
  for (const x of book) if (x.season && (x.book || x.def) && seasonOf2(x, s, c.seasons.length) > x.value && !s.records.includes(x.label)) s.records = [...s.records, x.label]
  // records this career set: next season's bar is its own number, not the league's
  const recordBook = { ...(c.recordBook ?? {}) }
  for (const x of f.story?.records ?? []) if (x.id && !x.career && typeof x.raw === 'number' && x.raw > (recordBook[x.id]?.value ?? -Infinity)) recordBook[x.id] = { value: x.raw, holder: `${c.name}, ${c.season}` }
  const contract = { ...c.contract, left: Math.max(0, c.contract.left - 1) }
  const perf = seasonScore(c.pos, s)
  // the smaller honors: best rookie, and the MVP of the final (the quarterback's unless he sat; never a kicker's or an offensive lineman's)
  if (!S.isSoccer && !S.isBaseball) s.roy = c.pos !== 'k' && c.seasons.length === 0 && can('honor') && perf >= 0.55   // (baseball votes its own: lib/careerBaseball.js)
  // (an old era: the real Rookie of the Year's season stands in his way, lib/careerAwards.js eraRookieBeats / era.js eraRealLine)
  if (s.roy && s.eq && racePos(c) && !isTwoWay(c)) s.roy = eraRookieBeats(raceSeasons(c), { ...raceMe(c, s.eq.stats, 17, s.eq.wins ?? 9, 1, true), share: 1 })
  else if (s.roy && s.eq && S.isBucket) { const R = eraRealLine(S, 'roy'), mine = s.eq?.stats ?? {}; s.roy = !R || hoopAllNba({ ...mine, g: c.pos, w: s.eq?.wins ?? 41 }) > hoopAllNba({ ...R, g: R.big ? 'big' : 'guard' }) + 1 }
  const finLine = po?.line?.find(x => x.name === S.final)
  if (!S.isSoccer && !S.isBaseball) s.fmvp = eraHas(S, 'fmvp') && !!po?.won && !!finLine && !finLine.sat && seeded(`${c.seed}-fmvp-${c.year}`)() < (c.role === 'Backup' ? 0.05 : c.pos === 'k' || c.pos === 'ol' ? 0 : c.pos === 'qb' ? 0.85 : perf >= 0.7 ? 0.8 : perf >= 0.45 ? 0.45 : 0.1)
  // a development point a year; one more for an award (MVP, OPOY, DPOY, Rookie of the Year), one more for All-Pro / All-NBA
  // offseason work: 2 points while young, 1 through the prime, none once the body
  // turns (honors still earn theirs, and so does camp)
  const S0 = sportOf(c)
  const base = S0.devBySeason ? (c.age < S0.declineAt(c.pos) ? S0.devBySeason(c.seasons.length) : 0) : (c.age <= S0.devYoung(c.pos) ? 2 : c.age < S0.devPrime(c.pos) ? 1 : 0)
  // (soccer: a Golden Boot is the striker's yearly honor, not a rare one, so it earns no point of its own)
  // (2026-11-20, a player: "the max you can get after a season and offseason camp is 5 points". Football and basketball:
  // a season that meets two of its three goals earns one more, playing well being the work the coaches see)
  s.goodYear = goodYearPoint(S, s)
  const dev = devPlus(c, base + (s.award || s.roy || s.dpoy ? 1 : 0) + (s.allPro && !S.isSoccer ? 1 : 0) + s.goodYear)
  // (a bold answer at his press conference rides on the season: lib/careerPress.js)
  const vow = pressVow(c, perf)
  const rep = clamp(c.rep + (s.goals.filter(g => g.met).length >= 2 ? 1 : 0) + (s.champion ? 1 : 0) - (perf < 0.25 ? 1 : 0) + vow, 1, 10)
  const lastRole = S.isSoccer ? ((s.stats.starts ?? 0) >= (f.games?.length ?? 38) / 2 ? 'Starter' : 'Backup') : benched < (myW + myL || 17) / 2 ? 'Starter' : 'Backup'
  let next = { ...c, recordBook, phase: 'offseason', seasons: [...c.seasons.map(x => (x.race && Object.values(x.race).some(v => v?.rows?.length > 1) ? { ...x, race: shortVote(x.race) } : x)), s], contract, dev, rep, lastRole, active: null, simTeam: null, goals: [], earnings: r10(c.earnings + c.contract.perYear + (c.shoe?.perYear ?? 0)), nextMods: null, talks: null, tradeAsked: false, ...healDurability(c), ...settleNumber(c) }
  if (vow) next = { ...next, events: [...next.events, { year: c.year + 1, text: vow > 0 ? `${c.name} put himself on the record before the season and backed it up. His word carries more now.` : `${c.name} put himself on the record before the season and didn't back it up. The quote followed him all year.` }] }
  if (S.x?.afterSeason) next = S.x.afterSeason(next, s)
  // a kicker's year: his streak of makes, the franchise's records and the league's career marks, and whether he keeps the job
  if (c.pos === 'k') next = kAfterSeason(next, s, f, { nick: nickOf(S, c.team), totals: careerTotals(next) })
  // the offseason: the league moves, your team's roster turns over, the news
  const b = c.active.benched
  if (b?.why?.kind === 'traded') {
    const ro = next.roster ?? rosterOf(next, next.team)
    next = { ...next, roster: Object.fromEntries(Object.entries(ro).map(([k, v]) => [k, Array.isArray(v) ? v.filter(p => p.name !== b.behind) : v])), dealt: { ...(next.dealt ?? {}), [b.behind]: b.why.to } }
  }
  const r = seeded(`${c.seed}-off-${c.year}`)
  // (an old era: nothing drifts and nobody is made up. Next season's league is the real one, his club's roster the
  // real one, and the cards say who really came and went: eraOffseason)
  const real = oldEra(next) ? eraOffseason(next) : null
  const league = real ? {} : driftLeague(next, r)
  const { roster, moves } = real ?? rosterMoves(next, r)
  // the retired stay retired: never signed again, never on another team's roster
  const gone = real ? [] : [...new Set([...(next.gone ?? []), ...moves.filter(m => m.kind === 'retire').map(m => m.p.name)])]
  next = { ...next, league, roster, gone, ...(real ? { dealt: {}, kept: {} } : {}) }
  if (real?.line) next = { ...next, events: [...next.events, { year: c.year + 1, text: real.line }] }
  const news = leagueNews(c, league)
  next = offseasonEvents(next)
  next = maybeShoeDeal(next)
  { const from = next.team; next = maybeTraded(next, r); if (next.team !== from) next = redealEvent(next, from) }
  const offers = contractSituation(next)
  if (Array.isArray(offers) && offers.length && !eraHas(S, 'freeAgency')) next = { ...next, events: [...next.events, { year: c.year + 1, text: `${c.name}'s contract is up. There is no free agency in ${c.season + 1}: he signs again with the ${nickOf(S, c.team)} or asks to be traded.` }] }
  next = { ...next, fit: fitFor(next), offers, off: { step: 'recap', moves: next.traded ? [] : moves, news, camp: null, contract: Array.isArray(offers) } }
  if (S.x?.windowNews) next = S.x.windowNews(next)
  if (oldEra(next)) next = { ...next, events: said(next, next.events), decisions: said(next, next.decisions), off: { ...next.off, news: said(next, next.off.news) } }
  return next
}
// An old era's offseason on his club (lib/era.js): next season's real roster (the club's new id when it moved), the
// real arrivals and departures as the MOVES cards, and the line when the franchise moved or changed its name.
function eraOffseason(c) {
  const S = sportOf(c), nx = eraNextClub(S, c.team)
  const roster = makeRoster(nx.short, rosterKey(c), 0, [])
  const label = (g, p) => (S.isBucket ? hoopSpotOf(p) : g === 'dl' ? dlSpotLabel(dlSpotOf(p)) : g === 'ol' ? p.slot ?? 'OL' : g === 'db' ? (spotOf(p) === 's' ? 'S' : 'CB') : g.toUpperCase())
  const old = c.roster ?? rosterOf({ ...c, phase: 'season' }, c.team)
  return { roster, moves: eraMoves(S, c.team, nx.short, roster, old, label, c.name), line: eraMoveLine(nx.moved) }
}
// A shoe deal: a big name with a big season gets one; a superstar gets his own
// signature line. Money every year, and a mark on the legacy.
// (the legacy is kept small: the greats' resumes have nothing like it, and at 4 / 8 it lifted plain careers up the list)
export const SHOE = { deal: { legacy: 2, perYear: 2 }, signature: { legacy: 4, perYear: 6 } }
function maybeShoeDeal(c) {
  const S = sportOf(c)
  if (c.pos === 'k') return c   // (nobody sells a kicker's shoe)
  // (another era: no shoe money before players had shoe deals, basketball from the early seventies, football the mid-eighties)
  { const E = oldEra(c); if (E && !eraHas(S, 'shoe')) return c }
  const r = seeded(`${c.seed}-shoe-${c.year}`)
  const recent = c.seasons.slice(-2)
  const last = recent[recent.length - 1]
  const star = recent.some(s => s.award || s.allPro)
  const tier = c.shoe?.tier
  let next = null
  if (!tier && (c.rep ?? 5) >= 7 && last && (seasonScore(c.pos, last) >= 0.6 || star) && r() < 0.35) next = 'deal'
  else if (tier === 'deal' && (c.rep ?? 5) >= 9 && star && r() < 0.3) next = 'signature'
  if (!next) return c
  const what = oldEra(c) && oldEra(c).year < 1985 ? (next === 'signature' ? 'a national endorsement and his name on a shoe' : 'a shoe endorsement') : S.isSoccer ? (next === 'signature' ? 'his own signature boot' : 'a boot deal with a global brand') : next === 'signature' ? (oldEra(c) ? (S.isBucket ? 'a signature shoe deal' : 'a signature cleat deal') : S.isBucket ? 'his own signature shoe' : 'his own signature cleat') : (S.isBucket ? 'a national shoe deal' : 'a national shoe and apparel deal')
  const bump = SHOE[next].legacy
  return {
    ...c, shoe: { tier: next, year: c.year + 1, perYear: SHOE[next].perYear },
    legacyBonus: (c.legacyBonus ?? 0) + bump,
    events: [...c.events, { year: c.year + 1, text: `${c.name} signs ${what}. ${next === 'signature' ? (S.isSoccer ? 'A face of the game now.' : 'A face of the league now.') : 'The name travels now.'} +${bump} legacy.` }],
    decisions: [...c.decisions, { year: c.year + 1, text: `Signed ${what} (${S.isSoccer ? `€${SHOE[next].perYear}M` : moneyText(c, SHOE[next].perYear, c.season + 1)} a year)` }],
  }
}
// the biggest movers around the league this offseason
function leagueNews(c, league) {
  const S = sportOf(c)
  const was = s => { const d = c.league?.[s] ?? { off: 0, def: 0 }; return d.off + d.def }
  const now = s => league[s].off + league[s].def
  if (S.x?.news) return S.x.news(league, was, now)
  // an old era: what really happened. The clubs that moved or changed their names, the clubs the league added, and the
  // clubs whose next season was their biggest step up or back (their real records)
  if (oldEra(c)) {
    const N = tableOf(rosterKey({ ...c, phase: 'offseason' }))
    if (!N || N === S) return []
    const out = [], heirs = new Set()
    for (const t of S.teams) { const nx = eraNextClub(S, t.short); heirs.add(nx.short); if (nx.moved && t.short !== c.team) out.push(eraMoveLine(nx.moved)) }
    // (in the two-league years, which of the two: Cincinnati went into the younger one in 1968)
    for (const t of N.teams) if (!heirs.has(t.short)) { const lg = leagueOf(N, t.short); out.push(lg ? `The ${lg === 'AFL' ? 'younger' : 'older'} league adds a team: the ${t.name}.` : `The ${S.league === 'NBA' ? 'NBA' : 'league'} adds a team: the ${t.name}.`) }
    const steps = S.teams.filter(t => t.short !== c.team).map(t => { const b = N.teamOf(eraNextClub(S, t.short).short); return { t, d: b.off + b.def - t.off - t.def } }).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, Math.max(1, 3 - out.length))
    return [...out, ...steps.map(({ t, d }) => `The ${nickOf(S, t.short)} ${d > 0 ? (d > 2 ? 'reload: one of the big winners of the offseason' : 'get better on paper') : (d < -2 ? 'lose a lot of talent. A long year ahead' : 'take a step back')}.`)].slice(0, 5)
  }
  // football: the teams' ratings a year apart (their rosters and their staffs), the career's own team aside
  // (its moves have their own card); a mover whose change is mostly a big swing in the staff's (a grade
  // or more) is a coaching story, one an offseason at most
  if (S.talent) {
    const cn = { ...c, phase: 'offseason', league }
    let staff = false
    return S.teams.filter(t => t.short !== c.team).map(t => { const a = ratingOf(c, t.short), b = ratingOf(cn, t.short); return { t, d: b.off + b.def - a.off - a.def, dc: b.coach - a.coach } })
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3)
      .map(({ t, d, dc }) => (!staff && Math.abs(dc) >= 0.8 && Math.abs(2 * dc) >= Math.abs(d - 2 * dc) && Math.sign(dc) === Math.sign(d) && (staff = true)
        ? (d > 0 ? `The ${nick(t.name)} bring in a new head coach. A real upgrade on the sideline.` : `The ${nick(t.name)} lose their coordinators to head-coaching jobs. A step back on the sideline.`)
        : `The ${nick(t.name)} ${d > 0 ? (d > 2 ? 'reload: one of the big winners of the offseason' : 'get better on paper') : (d < -2 ? 'lose a lot of talent. A long year ahead' : 'take a step back')}.`))
  }
  return S.teams.map(t => ({ t, d: now(t.short) - was(t.short) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3)
    .map(({ t, d }) => `The ${nick(t.name)} ${d > 0 ? (d > 2 ? 'reload: one of the big winners of the offseason' : 'get better on paper') : (d < -2 ? 'lose a lot of talent. A long year ahead' : 'take a step back')}.`)
}
// Behind someone, or the team wants a reset: you can get moved. A quarterback
// only moves if he asks to, and nobody's dealt off a good year or a ring.
function maybeTraded(c, r) {
  const S = sportOf(c)
  if (S.isSoccer) return c   // (a footballer moves in the transfer window: the contract step)
  if (c.contract.left <= 0 || c.contract.noTrade || c.pos === 'qb') return c
  const latest = c.seasons[c.seasons.length - 1]
  if (c.lastRole !== 'Backup' && (latest?.champion || seasonScore(c.pos, latest) >= 0.5)) return c
  const before = c.seasons[c.seasons.length - 2]
  // (a backup is moved now and then, not most years: 0.45 / 0.8 had careers on five teams)
  const p = c.lastRole !== 'Backup' ? 0.04 : before && before.benched >= (before.wins + before.losses) / 2 ? 0.3 : 0.18
  if (r() >= p) return c
  // a team where you'd start
  // (by the depth chart at his own spot: a DB is weighed against that team's corners, or its safeties)
  const contract = { ...c.contract, starter: false }
  const fits = S.teams.filter(t => t.short !== c.team).map(t => ({ t, ro: rosterOf(c, t.short) }))
    .filter(x => depthChart({ ...c, team: x.t.short, roster: x.ro, contract, lastRole: null }, x.ro).starter)
  // (a skill player is dealt to a team with a quarterback and a line more often than not, supportW: still one roll)
  const lean = x => (SKILL[c.pos] ? supportW(c.pos, teamFit(x.t.short, c.pos, { roster: x.ro, name: c.name, sport: rosterKey(c), yrs: rosterYrs(c), spot: lineSpot(c) })) : 1)
  const pick = fits.length ? pickBy(fits, lean, r()) : null
  if (!pick) return c
  return {
    ...c, team: pick.t.short, roster: pick.ro, kept: keepRoster(c), traded: true, tradeAsked: false,
    contract,   // a starter guarantee was the old team's promise
    events: [...c.events, { year: c.year + 1, text: `Traded to the ${pick.t.name}. A fresh start, and a starting job.` }],
    decisions: [...c.decisions, { year: c.year + 1, text: `Traded to the ${nick(pick.t.name)}` }],
  }
}
// 0–1: how good a season was for the position
// (two-way: his corner's year counts on top of the receiver's, s.def: what he took away in his share of the snaps)
export function seasonScore(pos, s0) {
  const S = sportForPos(pos)
  const s = s0?.eq ? { ...s0, stats: s0.eq.stats, wins: s0.eq.wins } : s0   // (an old era's season: on today's scale, as the bars are)
  const d = s.def ? (s.def.ints ?? 0) / 6 * .25 + (s.def.pbus ?? 0) / 16 * .12 : 0
  return clamp(S.seasonScore(pos, s) + d + (s.award ? .15 : 0) + (s.champion ? .1 : 0), 0, 1.2)
}
// development points gained: a two-way player's scaled by his ratings (14 of them: 14/9 as many, lib/twoWay.js)
export const devPlus = (c, n) => (isTwoWay(c) && n > 0 ? { ...c.dev, ...scaledPoints(c.dev, n) } : { ...c.dev, points: (c.dev?.points ?? 0) + n })

// ── Offseason: the recap, the roster moves, camp, the contract ───────────────
export const OFF_STEPS = [['recap', 'RECAP'], ['contract', 'CONTRACT'], ['moves', 'MOVES'], ['camp', 'CAMP']]
export const offStep = (c, step) => ({ ...c, off: { ...(c.off ?? {}), step } })
// Training camp: one hard drill. Win it for legacy points (the coaches remember)
// and a chance at a development point: better the more cleanly it's won.
// (1 a win: at 3, fifteen camps were worth more than a DPOY, and the greats get no camp points)
export const CAMP_LEGACY = 1
// a season's development point for playing well: two of its three goals met (football and basketball)
export const GOAL_POINT_AT = 2
export const goodYearPoint = (S, s) => (!S.isBaseball && (s.goals ?? []).filter(g => g.met).length >= GOAL_POINT_AT ? 1 : 0)
// hit: the drill's own verdict (MiniGame), the same one it showed the player
export function campDrill(c, score, game, hit = score >= 0.75) {
  const won = !!hit
  // (2026-11-20: a won drill always earns its point in football and basketball; it was a 25-75% chance by how clean
  // the win was. Soccer and baseball keep the chance)
  const sure = !sportOf(c).isSoccer && !sportOf(c).isBaseball
  const chance = won ? (sure ? 1 : clamp(0.25 + (score - 0.5), 0.25, 0.75)) : 0
  const bonus = won && (sure || seeded(`${c.seed}-campdev-${c.year}`)() < chance) ? 1 : 0
  const legacy = won ? CAMP_LEGACY : 0
  return { ...c, legacyBonus: (c.legacyBonus ?? 0) + legacy, legacyCamp: (c.legacyCamp ?? 0) + legacy, dev: devPlus(c, bonus), off: { ...c.off, camp: { score, won, bonus, legacy, chance, game } } }
}
export const attrOf = c => (isTwoWay(c) ? TW_ATTR : POS_ATTR[c.pos])
const traitName = (c, t) => attrOf(c)[t]?.label ?? t
// A trait is maxed once it shows S (grades are rounded: 10.5 and up is S)
// How far offseason work can take a trait: you can't train much height. Size
// moves twice in a career, the explosive traits (speed, bounce, a get-off, bend) three times.
export const UPGRADE_CAP = { size: 2, heightLength: 2, speed: 3, bounce: 3, getOff: 3, bend: 3 }
// A kicker has three ratings, and unlimited work on three ratings made every kicker a 95 within a few seasons: an 80 and
// an all-S build had the same career, and season records fell in most of them. Each of his ratings can be raised twice
// (the owner, 2026-11-12), so the build he starts with is the kicker he is: all B tops out at all A-.
export const K_UPGRADE_CAP = 2
const kCapped = (c, ch) => c?.pos === 'k' && (ch?.upgraded ?? 0) >= K_UPGRADE_CAP
// at the top of the scale, or out of upgrades for that trait
export const maxedTrait = (v, ch = null, type = null) => Math.round(v ?? 0) >= 11 || (type != null && UPGRADE_CAP[type] != null && (ch?.upgraded ?? 0) >= UPGRADE_CAP[type])
// The top of the scale is earned (2026-11-16, the owner: "people in career modes are reaching maxed out all S too
// fast"). Up to A- a grade is a point, as it always was. A to A+ takes 2, and A+ to S 3, plus a point for every S
// on his card past his first two (sFree): a player can be the best there is at a few things, not at everything. (It was 1, and 2 for A+
// to S: an engaged career had half its traits at S by its fifth season and all of them, a third of the time, by its
// eighth.) Past a trait's full years (the age ladder, lib/ageLadder.js) it takes double that.
// The free grades follow the same curve: a year of growth or experience, or the bye week's drill, lands on a trait
// at A or better one time in its cost (topGrade). Nothing already earned moves: an old save keeps every grade it
// has, and only the next one costs more.
// College (Start in College, the one-off College Football and College Basketball modes: a stand-in with no seasons)
// keeps the old 1, and 2 for A+ to S: those grades are read on his college-boosted build, a few seasons only.
export const TOP_COST = { 9: 2, 10: 3 }
const proCareer = c => Array.isArray(c?.seasons)
// the S grades on his card now, and how many come at the plain price: two (nine or ten traits), none on a kicker's
// three ratings
export const sCount = c => (c?.types ?? []).filter(t => Math.round(c.build?.[t]?.val ?? 0) >= 11).length
export const sFree = c => Math.floor((c?.types?.length ?? 8) / 4)
export const sExtra = c => Math.max(0, sCount(c) - sFree(c))
// the points one grade up costs from v, before the age ladder's double
export function stepCost(v, c = null) {
  const g = clamp(Math.round(v ?? 0), 0, 11)
  if (c && !proCareer(c)) return g >= 10 ? 2 : 1
  return TOP_COST[g] ?? 1
}
// (2026-11-20, the owner: "it should be 3 max") no grade ever costs more than 3 points, the late-window double included;
// the extra point for each S past his first two is gone
export const COST_MAX = 3
export const upgradeCost = (v, c = null, type = null) => (c && type && vetWork(c, type)?.cost) || Math.min(COST_MAX, stepCost(v, c) * (c && type && trainWindow(c, type)?.late ? 2 : 1))
// a free grade at the top of the scale comes one time in its cost (u: a seeded 0-1 roll of its own)
export const topGrade = (v, u, c = null) => u < 1 / stepCost(v, c)
// The age ladder (lib/ageLadder.js): the physical traits train while young, the technique
// into the early thirties, the mental side for good. { tier, open, late (double cost),
// left (offseasons incl. this one), until (the last age), full } or null (no window)
export function trainWindow(c, type) {
  const S = sportOf(c), sp = S.id ?? 'nfl', phys = S.physical[c.pos] ?? []
  const w = ladderWindow(sp, c.pos, c.age, type, phys, S.trainUntil(c.pos), isSpec(c, type) ? SPEC_TRAIN : 0)
  // nothing left upstairs (the mental side all maxed): the technique stays open at double the
  // work, so a veteran's points always have somewhere to go
  if (w?.tier === 'tech' && !w.open && mindTraits(sp, c.pos, c.types ?? [], phys).every(t => maxedTrait(c.build[t]?.val, c.build[t], t))) return { ...w, open: true, late: true, left: 2, valve: true }
  return w
}
// When a position's traits start to go and what he can do about it, in a line or two (the player page)
function fadeNote(sp, pos) {
  const F = Object.entries(FADE[sp]?.[pos] ?? {})
  if (!F.length) return ''
  const of = cls => F.filter(([, f]) => f[0] === cls), first = l => Math.min(...l.map(([, f]) => f[1]))
  const names = l => andList(l.map(([t]) => lowLabel(POS_ATTR[pos]?.[t]?.label ?? t)))
  const up = s => s.charAt(0).toUpperCase() + s.slice(1), q = of('quick'), pw = of('power'), sk = of('skill')
  const parts = [q.length ? `${names(q)} from ${first(q)}` : null, pw.length ? `${names(pw)} from ${first(pw)}` : null, sk.length ? `${sk.length > 2 ? 'technique' : names(sk)} from ${first(sk)}` : null].filter(Boolean)
  return `${up(andList(parts))} can drop a grade in an offseason; ${pos === 'k' ? 'clutch never fades' : 'the reads never fade'}. Offseason work (2 points) holds a trait that is due to drop or wins a grade back, as far as his age allows${pos === 'k' ? '' : ', and a durable body ages slower'}.`
}
// His specialty on the player page: { label, text } or null (lib/careerSpecialty.js)
export function specialtyNote(c) {
  const sp = specialtyOf(c)
  if (!sp?.traits?.length) return null
  const id = sportOf(c).id ?? 'nfl', one = sp.traits.length === 1
  const names = andList(sp.traits.map(t => lowLabel(traitName(c, t))))
  const trains = sp.traits.some(t => trainWindow({ ...c, age: 0 }, t)), fades = sp.traits.some(t => fadeOf(id, c.pos, t))
  // (one trait whose name is a plural noun reads as one: "his handles are", "his hands are", not "his handles is")
  const pluralNoun = one && /^(handles|hands|legs|routes|reads|feet|moves|instincts)$/.test(names)
  const v = (s, p) => (one && !pluralNoun ? s : p)
  const how = trains && fades ? `${v('It trains', 'They train')} two years longer than the rest of his game and ${v('starts', 'start')} to slip about two years later, and more slowly.`
    : trains ? `${v('It', 'They')} can be trained two years longer than the rest of his game.`
      : `${v('It starts', 'They start')} to slip about two years later than the rest of his game, and more slowly.`
  return { label: sp.label, traits: sp.traits, text: `${c.name}’s ${names} ${v('is', 'are')} what he’s known for. ${how}` }
}
// ── A veteran's offseason work (lib/careerAging.js) ──
// the season number an offseason leads into: a point spent before camp or after it is the same offseason's work
const workKey = c => (c.phase === 'offseason' ? c.year + 1 : c.year)
// the coming offseason's aging, as nextSeason will run it (it is seeded: the same every time it's read)
const fadeNext = c => { const S = sportOf(c); return fadeYear({ sport: S.id ?? 'nfl', pos: c.pos, types: c.types, build: c.build, seed: c.seed, year: c.year + 1, age: c.age + 1, durability: c.pos === 'k' ? null : c.durability ?? 5, declineAt: S.declineAt(c.pos), spec: specTraits(c) }) }
// the traits about to slip this offseason if nothing is done
export const fadePreview = c => (c?.phase === 'offseason' && c.build ? fadeNext(c).slipped : [])
// What offseason work does for a trait that ages: { kind: 'back' (a slipped grade won back) | 'hold' (it doesn't
// slip this offseason), cost }, or null. One piece of work a trait an offseason; how far back is capped by his age.
// Two points either way: at his age the work costs double, like a trait in the last year of its window (at one
// point a star's honors paid for holding everything, and his legacy ran a quarter past the old game's)
export function vetWork(c, type) {
  const ch = c?.build?.[type], f = ch && fadeOf(sportOf(c).id ?? 'nfl', c.pos, type, isSpec(c, type))
  if (!f || c.phase === 'retired' || ch.workY === workKey(c)) return null
  const v = Math.round(ch.val ?? 0)
  if ((ch.faded ?? 0) > 0 && v < keepCap(f, ch, c.age)) return { kind: 'back', cost: 2 }
  if (c.phase === 'offseason' && v <= keepCap(f, ch, c.age + 1) && fadePreview(c).includes(type)) return { kind: 'hold', cost: 2 }
  return null
}
// The line over the traits while there's a point to spend: what's about to slip or can be won back, then what's still open, and until when
export function ladderNote(c) {
  const n = trainNote(c), ws = c.types.map(t => [t, vetWork(c, t)]).filter(([, w]) => w)
  if (!ws.length) return n
  const list = k => { const xs = ws.filter(([, w]) => w.kind === k).map(([t]) => lowLabel(traitName(c, t))); return xs.length ? andList(xs) : null }
  const up = s => s.charAt(0).toUpperCase() + s.slice(1), hold = list('hold'), back = list('back'), many = ws.filter(([, w]) => w.kind === 'hold').length > 1
  const text = [hold ? `${up(hold)} ${many ? 'drop' : 'drops'} a grade this year. 2 points hold ${many ? 'each' : 'it'}.` : null, back ? `2 points win back a grade of ${back}.` : null].filter(Boolean).join(' ')
  return { last: true, text: n?.last ? `${text} ${n.text}` : text }
}
// (his specialty's traits keep a window of their own, two years longer: their own sentence after the rest)
function trainNote(c) {
  const n = trainNoteRest(c), spec = specTraits(c)
  const ws = spec.filter(t => !maxedTrait(c.build[t]?.val, c.build[t], t)).map(t => [t, trainWindow(c, t)]).filter(([, w]) => w?.open)
  if (!ws.length) return n
  const w = ws[0][1], up = s => s.charAt(0).toUpperCase() + s.slice(1)
  const line = `${up(andList(ws.map(([t]) => lowLabel(traitName(c, t)))))}, his specialty, can be trained ${w.late ? 'at double cost through' : 'through'} age ${w.until}.`
  return { last: !!n?.last || w.left <= 1, text: n ? `${n.text} ${line}` : line }
}
function trainNoteRest(c) {
  const S = sportOf(c), sp = S.id ?? 'nfl'
  const label = t => lowLabel(traitName(c, t))
  const spec = specTraits(c)
  const open = t => !maxedTrait(c.build[t]?.val, c.build[t], t), live = t => open(t) && !spec.includes(t)
  const ws = c.types.filter(live).map(t => [t, trainWindow(c, t)]).filter(([, w]) => w)
  const of = tier => ws.filter(([, w]) => w.tier === tier)
  const list = xs => andList(xs.map(([t]) => label(t)))
  const phys = of('phys'), tech = of('tech'), mind = andList(mindTraits(sp, c.pos, c.types, S.physical[c.pos] ?? []).filter(open).map(label))
  const p = phys[0]?.[1], t = tech[0]?.[1]
  const up = s => s.charAt(0).toUpperCase() + s.slice(1)
  if (!LADDER[sp]?.[c.pos]) return p ? { last: p.open && p.left <= 1, text: !p.open ? `${up(list(phys))} can't be trained any more (past ${p.until}). Skills and reads still can.` : p.left <= 1 ? `Last offseason to train ${list(phys)}: the window shuts after ${p.until}.` : `${up(list(phys))} can be trained until ${p.until}: ${p.left} offseasons left. Skills and reads, any time.` } : null
  const anyAge = mind ? ` ${up(mind)} at any age.` : ''
  const techTo = t ? ` ${up(list(tech))} through ${t.until}.` : ''
  if (p?.open) return p.late ? { last: true, text: `Last offseason to train ${list(phys)}, at double cost.${techTo}${anyAge}` }
    : { last: false, text: `${up(list(phys))} can be trained through age ${p.until}, the last year at double cost.${techTo}${anyAge}` }
  if (t?.valve) return { last: false, text: `With ${andList(mindTraits(sp, c.pos, c.types, S.physical[c.pos] ?? []).map(label))} maxed, ${list(tech)} stay open at double cost.` }
  if (t?.open) return t.late ? { last: t.left <= 1, text: `${up(list(tech))}: double cost now, closed after age ${t.until}.${anyAge}` }
    : { last: false, text: `${up(list(tech))} can be trained through age ${t.until}, the last two years at double cost.${anyAge}` }
  return mind ? { last: false, text: `At ${c.age}, only ${mind} can still be trained.` } : null
}
// a trait that can still be trained at all, points aside: not his frame, not capped, its window open
export function trainable(c, type) {
  const ch = c.build[type]
  if ((c.pos === 'dl' || c.pos === 'lb') && type === 'size') return false   // a lineman's (or a linebacker's) size is his body, not something to train
  if (c.pos === 'ol' && (type === 'size' || type === 'length')) return false   // (an offensive lineman's arms too: length is arm length)
  // (soccer: Size is his frame, from his height and weight. Before 2026-11-24 the board sold it for points while its own
  // note said it never changes)
  if (c.pos === 'st' && type === 'size') return false
  if (!ch) return false
  if (vetWork(c, type)) return true   // (a slipped grade to win back, or one to hold: at any age, lib/careerAging.js)
  if (maxedTrait(ch.val, ch, type) || kCapped(c, ch)) return false
  const w = trainWindow(c, type)
  return !(w && !w.open)
}
export const canUpgrade = (c, type) => trainable(c, type) && c.dev.points >= upgradeCost(c.build[type].val, c, type)
// Why a trait can't go up right now, in a line (null: it can). type '__body' is body work (durability)
const noPoints = c => (sportOf(c).isSoccer || sportOf(c).isBaseball ? 'No development points. Young players earn them every season, and awards and camp wins add more.' : `No development points. Young players earn them every season, and awards, ${sportOf(c).first} teams, meeting the season’s goals and camp wins add more.`)
export function upgradeBlock(c, type) {
  const pts = c.dev?.points ?? 0
  const lack = cost => `That costs ${cost} points. ${pts} left.`
  if (type === '__body') {
    if (bodyMaxed(c)) return 'Durability is maxed out.'
    if (c.phase === 'season') return 'Body work happens in the offseason.'
    if (!pts) return noPoints(c)
    return pts < bodyCost(c) ? lack(bodyCost(c)) : null
  }
  const ch = c.build[type]
  if (!ch) return null
  const name = traitName(c, type)
  if ((c.pos === 'dl' || c.pos === 'lb') && type === 'size') return 'Size is his frame. It can\u2019t be trained.'
  if (c.pos === 'ol' && type === 'size') return 'Size is his frame. It can\u2019t be trained.'
  if (c.pos === 'ol' && type === 'length') return 'Arm length can\u2019t be trained.'
  if (Math.round(ch.val ?? 0) >= 11) return `${name} is already an S. That\u2019s as high as it goes.`
  if (kCapped(c, ch)) return `${name} has been raised ${K_UPGRADE_CAP} times, the most a kicker’s rating can be.`
  if (maxedTrait(ch.val, ch, type)) return `${name} has been raised ${UPGRADE_CAP[type]} times, the most it can be.`
  const w = trainWindow(c, type)
  const S = sportOf(c)
  // (a trait that ages, its window shut: worked already this offseason, or as far back as his age lets it come)
  const f = w && !w.open && !vetWork(c, type) && c.phase !== 'season' ? fadeOf(S.id ?? 'nfl', c.pos, type, isSpec(c, type)) : null
  if (f && ch.workY === workKey(c)) return `${name} has had its work for this offseason.`
  if (f && (ch.faded ?? 0) > 0) return `At ${c.age}, ${valToGrade(ch.val)} is as far back as his ${lowLabel(name)} comes.`
  if (f && c.age + 1 >= f.from) return `${name} can\u2019t be trained after age ${w.until}. 2 points can hold it in a year it would drop.`
  if (w && !w.open && !vetWork(c, type)) return LADDER[S.id ?? 'nfl']?.[c.pos] ? closedLine(S.id ?? 'nfl', c.age, w.tier, name, andList(mindTraits(S.id ?? 'nfl', c.pos, c.types, S.physical[c.pos] ?? []).filter(t => !maxedTrait(c.build[t]?.val, c.build[t], t)).map(t => lowLabel(traitName(c, t)))), w.until) : `${name} can only be trained until age ${w.until}. He\u2019s ${c.age} now.`
  if (c.phase === 'season') return 'Development points are spent in the offseason.'
  if (!pts) return noPoints(c)
  const cost = upgradeCost(ch.val, c, type), vw = vetWork(c, type)
  if (pts >= cost) return null
  if (vw) return `${vw.kind === 'hold' ? `Holding ${lowLabel(name)} this year` : `Winning back a grade of ${lowLabel(name)}`} costs ${cost} points. ${pts} left.`
  if (w?.late) return lateLine(c.age, name, cost, pts)
  // (from A up each grade costs more: stepCost)
  return `${valToGrade(ch.val)} to ${valToGrade(Math.round(ch.val) + 1)} costs ${cost} points${stepCost(ch.val, c) > 1 ? ': the top grades take the most work' : ''}. ${pts} left.`
}
export function spendDev(c, type) {
  if (!canUpgrade(c, type)) return c
  const cost = upgradeCost(c.build[type].val, c, type)
  const from = c.build[type].val
  // one grade up, exactly: a 9.6 (A) becomes an A+, not a 10.6 that also reads S
  // (a veteran's work: a held grade stays where it is and takes no wear this offseason; a grade won back is not a new upgrade)
  const work = vetWork(c, type), held = work?.kind === 'hold'
  const up = held ? c.build[type] : gradeUp(c.build[type], Math.min(11, Math.round(from) + 1))
  const build = { ...c.build, [type]: work ? { ...up, workY: workKey(c) } : up }
  return { ...c, build, ovr: ovrOf(c.pos, build, c.sport), dev: { points: c.dev.points - cost, spent: c.dev.spent + cost }, decisions: [...c.decisions, { year: c.year + 1, text: held ? `Offseason work: ${traitName(c, type)} held at ${valToGrade(from)}` : `Offseason work: ${traitName(c, type)} ${valToGrade(from)} → ${valToGrade(from + 1)}` }] }
}
// Body work: a development point into durability (fewer injuries, and a longer career).
// One step a point, two points from 8 up, to 10
export const BODY_MAX = 10
// The body's own level (durBase): where durability settles once the knocks heal. It starts where durability
// starts, and moves only for good: body work and a new strength staff raise it, a season-ender, a long
// stretch out, playing on an injury and the years past the position's prime take it down. Everything else
// (a sat-out injury, a camp tweak, a meaningless game played hurt) comes off durability alone, and heals.
// (A save from before: its durability then)
export const durBaseOf = c => c.durBase ?? c.durability ?? 5
// The season's booked: the knocks heal, most of the way back to the body's own level (less of it once the
// body is past its prime). Never above it: only body work and a strength staff take him past his frame
// (2026-11-08: before this every knock lasted, so a career that never did body work lost a grade or two by
// its prime and body work became a chore every offseason)
export const fadeAt = c => Math.max(29, sportOf(c).declineAt(c.pos))
function healDurability(c) {
  const base = durBaseOf(c), d = c.durability ?? base
  return d >= base ? { durBase: base } : { durBase: base, durability: r10(d + (base - d) * (c.age >= fadeAt(c) ? 0.4 : 0.65)) }
}
export const bodyCost = c => ((c.durability ?? 5) >= 8 ? 2 : 1)
// (maxed: it already reads S. Durability carries a decimal (a bye week's rest, knocks healing), and the letter is the
// rounded value: a 9.6 showed S while body work still took 2 points to make it a 10, also an S. A player paid for an
// upgrade that changed nothing: 2026-11-13)
const durShown = d => Math.round(clamp(d * 1.1, 0, 11))
export const bodyMaxed = c => durShown(c.durability ?? 5) >= 11
export const canBodyWork = c => !bodyMaxed(c) && (c.dev?.points ?? 0) >= bodyCost(c)
export function bodyWork(c) {
  if (!canBodyWork(c)) return c
  // (always a letter up: the next whole step, or as far as it takes for the grade on screen to change. A 6.9 used to
  // go to 7.0, an A- to an A-)
  const cost = bodyCost(c), from = c.durability ?? 5
  const next = Math.ceil(((durShown(from) + 0.5) / 1.1) * 10) / 10
  const to = r10(Math.min(BODY_MAX, Math.max(Math.floor(from) + 1, next)))
  return { ...c, durability: to, durBase: Math.max(durBaseOf(c), to), dev: { points: c.dev.points - cost, spent: c.dev.spent + cost }, bodyWork: (c.bodyWork ?? 0) + 1, decisions: [...c.decisions, { year: c.year + 1, text: `Offseason work: durability ${gradeOf(from * 1.1)} → ${gradeOf(to * 1.1)}` }] }
}
const EVENTS = {
  nfl: [
    { id: 'new-oc', w: 3, text: t => `The ${t} hire a new offensive coordinator. New scheme, new reps to learn.`, apply: () => ({ nextMods: { off: -0.5 } }) },
    { id: 'coach-fired', w: 2, when: c => c.seasons[c.seasons.length - 1]?.wins <= 6, text: t => `The ${t} fire the head coach after a lost season. A reset is coming.`, apply: () => ({ nextMods: { off: -0.5, def: -0.5 } }) },
    { id: 'defense-up', w: 2, text: t => `The ${t} spend big on defense. Fewer shootouts, more wins.`, apply: () => ({ nextMods: { def: 1 } }) },
    { id: 'trainer', w: 2, text: () => `A new strength staff and a full offseason in the building. The body feels bulletproof.`, apply: c => ({ durability: r10(Math.min(10, c.durability + 0.6)), durBase: r10(Math.min(10, durBaseOf(c) + 0.3)) }) },
    { id: 'holdout', w: 1, when: c => c.contract.kind === 'rookie' && c.contract.left === 1 && c.rep >= 6, text: () => `The agent wants an extension now. Talks stall into camp.`, apply: c => ({ nextMods: { off: -0.5 }, rep: Math.max(1, c.rep - 1) }) },
    { id: 'captain', w: 2, when: c => c.rep >= 7, text: t => `The ${t} vote him a team captain. The locker room is his.`, apply: c => ({ rep: Math.min(10, c.rep + 1) }) },
    { id: 'scheme-fit', w: 2, text: (t, c) => (c?.pos === 'dl' ? `The ${t} redesign the front around their best players. More one-on-ones are coming.` : c?.pos === 'ol' ? `The ${t} rebuild the run game around their line. More runs are coming his way.` : `The ${t} redesign the playbook around their best players. More touches are coming.`), apply: c => ({ nextMods: c?.pos === 'dl' ? { def: 0.5 } : { off: 0.5 } }) },
    { id: 'mentor', w: 2, good: true, when: c => c.age <= 25, text: (t, c) => `A ten-year veteran on the ${t} takes ${c.name} under his wing. Film every morning, extra reps every night.`, apply: c => ({ dev: devPlus(c, 1) }) },
    { id: 'built-around', w: 2, good: true, when: c => c.rep >= 6, text: (t, c) => (c.pos === 'dl' ? `The ${t} coaching staff builds the front around ${c.name}. More stunts, more one-on-ones.` : c.pos === 'ol' ? `The ${t} coaching staff builds the run game around ${c.name}. The big runs go behind him.` : `The ${t} coaching staff builds the game plan around ${c.name}. More touches are coming.`), apply: c => ({ nextMods: c?.pos === 'dl' ? { def: 0.75 } : { off: 0.75 } }) },
    { id: 'rift', w: 2, bad: true, when: c => c.rep <= 4, text: t => `Teammates haven't forgotten last year. The ${t} locker room is split, and the coaches notice.`, apply: c => ({ nextMods: { off: -0.5, def: -0.5 }, rep: Math.max(1, c.rep - 1) }) },
    { id: 'camp-tweak', w: 2, bad: true, text: () => `A hamstring tweak in OTAs. Nothing serious, but it lingers into the season.`, apply: c => ({ durability: r10(Math.max(1, c.durability - 0.4)) }) },
    { id: 'line-rebuilt', w: 2, text: t => `The ${t} lose two starting linemen in free agency. The rebuild up front starts now.`, apply: () => ({ nextMods: { off: -0.75 } }) },
    { id: 'division-loads', w: 2, when: c => !!divRival(c), text: (t, c) => { const d = divRival(c); return `The ${oldEra(c) ? d.name : d.nick} go all in: two stars signed in a week. The ${d.div} got harder, and so did the road to January for the ${t}.` }, apply: () => ({ nextMods: { def: -0.5 } }) },
    { id: 'quiet', w: 3, text: () => `A quiet offseason at the facility. Camp opens, and the grind begins.`, apply: () => ({}) },
  ],
  bucket: [
    { id: 'new-coach', w: 3, text: t => `The ${t} hire a new head coach. New sets, new rotations to learn.`, apply: () => ({ nextMods: { off: -0.5 } }) },
    { id: 'star-trade', w: 2, text: t => `The ${t} trade for an All-Star. The floor just opened up.`, apply: () => ({ nextMods: { off: 1 } }) },
    { id: 'coach-fired', w: 2, when: c => c.seasons[c.seasons.length - 1]?.wins <= 30, text: t => `The ${t} fire the head coach after a lost season. A reset is coming.`, apply: () => ({ nextMods: { off: -0.5, def: -0.5 } }) },
    { id: 'defense-up', w: 2, text: t => `The ${t} bring in two defenders and a rim protector. Grind-it-out wins are coming.`, apply: () => ({ nextMods: { def: 1 } }) },
    { id: 'trainer', w: 2, text: () => `A new performance staff and a full summer in the gym. The body feels bulletproof.`, apply: c => ({ durability: r10(Math.min(10, c.durability + 0.6)), durBase: r10(Math.min(10, durBaseOf(c) + 0.3)) }) },
    { id: 'extension', w: 1, when: c => c.contract.kind === 'rookie' && c.contract.left === 1 && c.rep >= 6, text: () => `The agent wants the extension done now. Talks stall into training camp.`, apply: c => ({ nextMods: { off: -0.5 }, rep: Math.max(1, c.rep - 1) }) },
    { id: 'captain', w: 2, when: c => c.rep >= 7, text: t => `The ${t} name him a captain. The locker room is his.`, apply: c => ({ rep: Math.min(10, c.rep + 1) }) },
    { id: 'system', w: 2, text: t => `The ${t} rebuild the offense around their best players. More touches are coming.`, apply: () => ({ nextMods: { off: 0.5 } }) },
    { id: 'mentor', w: 2, good: true, when: c => c.age <= 25, text: (t, c) => `A fifteen-year veteran on the ${t} takes ${c.name} under his wing. Film every morning, extra shots every night.`, apply: c => ({ dev: devPlus(c, 1) }) },
    { id: 'built-around', w: 2, good: true, when: c => c.rep >= 6, text: (t, c) => `The ${t} put the ball in ${c.name}'s hands. More sets, more touches.`, apply: () => ({ nextMods: { off: 0.75 } }) },
    { id: 'rift', w: 2, bad: true, when: c => c.rep <= 4, text: t => `The ${t} locker room hasn't gotten over last year. Nobody's passing to anybody.`, apply: c => ({ nextMods: { off: -0.5, def: -0.5 }, rep: Math.max(1, c.rep - 1) }) },
    { id: 'camp-tweak', w: 2, bad: true, text: () => `A sprained ankle in a summer run. Nothing serious, but it lingers into the season.`, apply: c => ({ durability: r10(Math.max(1, c.durability - 0.4)) }) },
    { id: 'shooters-gone', w: 2, text: t => `The ${t} lose two shooters in free agency. The floor gets smaller.`, apply: () => ({ nextMods: { off: -0.75 } }) },
    { id: 'quiet', w: 3, text: () => `A quiet summer at the facility. Camp opens, and the grind begins.`, apply: () => ({}) },
  ],
}
// (STAY_EVENTS: an event about the team he was already on: a captain's vote, last year's locker room, the coach
// fired after his lost season, the camp competition his misses brought. Never dealt to a player who has just
// arrived: redealEvent.)
const STAY_EVENTS = new Set(['coach-fired', 'captain', 'rift', 'k-camp-leg'])
function offseasonEvents(c, moved = false) {
  const S = sportOf(c)
  const r = seeded(`${c.seed}-ev-${c.year}${moved ? '-moved' : ''}`)
  // reputation tilts the summer: a good name draws the good breaks, a bad one the bad
  const rep = c.rep ?? 5
  const wOf = e => e.w * (e.good ? (rep >= 7 ? 1.6 : rep <= 3 ? 0.5 : 1) : e.bad ? (rep <= 3 ? 1.8 : rep >= 7 ? 0.6 : 1) : 1)
  const fits = (c.pos === 'k' ? K_EVENTS : EVENTS[c.sport] ?? EVENTS.nfl).filter(e => (!e.when || e.when(c)) && !(moved && STAY_EVENTS.has(e.id)))   // (a kicker's summers are his own: lib/careerKicker.js)
  const total = fits.reduce((s, e) => s + wOf(e), 0)
  let roll = r() * total, ev = fits[0]
  for (const e of fits) { roll -= wOf(e); if (roll <= 0) { ev = e; break } }
  const text = ev.text(S.isSoccer ? S.teamOf(c.team).name : nickOf(S, c.team), c)
  const fx = ev.apply(c)
  // what the event changed, so a move to another team can take it back (redealEvent)
  const undo = { rep: (fx.rep ?? c.rep) - c.rep, durability: fx.durability != null ? r10(fx.durability - c.durability) : 0, durBase: fx.durBase != null ? r10(fx.durBase - durBaseOf(c)) : 0, dev: fx.dev ? fx.dev.points - c.dev.points : 0, mods: fx.nextMods ?? null }
  return { ...c, ...fx, nextMods: fx.nextMods ? { ...(c.nextMods ?? {}), ...fx.nextMods } : c.nextMods, events: [...c.events, { year: c.year + 1, text, id: ev.id }], offEvent: { year: c.year + 1, id: ev.id, team: c.team, undo } }
}
// He changed teams this offseason (free agency, a trade he asked for, a trade the team made). The summer's event was
// dealt at the end of the season, for the team he was on: its new coordinator, its captain's vote, its locker room.
// It is taken back, what it changed with it, and the summer is dealt again for the team he joined.
// (2026-11-11, a player's report: "After I joined a new team it told me about the last team I played with". The
// event named the old team on the offseason screens and in the season's story, and its team changes, a new
// scheme's -0.5 or a rebuilt defense's +1, went with him to the new team's season.)
function redealEvent(c, from) {
  if (sportOf(c).isBaseball) return c   // (soccer too since 2026-11-24: 'Arsenal sell their best winger' under the Bayern header)
  const e = c.offEvent, yr = c.year + 1
  const bank = c.pos === 'k' ? K_EVENTS : EVENTS[c.sport] ?? EVENTS.nfl
  // (a save from before this: no record of the event. Its line is found by the bank's id and taken out; what it
  // changed can't be told apart from the rest, so it stays)
  const stale = e && e.year === yr ? x => x.year === yr && x.id === e.id : x => x.year === yr && !!x.id && bank.some(b => b.id === x.id)
  if (!c.events.some(stale)) return c
  let n = { ...c, events: c.events.filter(x => !stale(x)), offEvent: null }
  if (e && e.year === yr && e.team === from) {
    const u = e.undo ?? {}
    const mods = { ...(n.nextMods ?? {}) }
    for (const [k, v] of Object.entries(u.mods ?? {})) { if (mods[k] === v) delete mods[k]; else if (typeof mods[k] === 'number') mods[k] = r10(mods[k] - v) }
    n = { ...n, nextMods: Object.keys(mods).length ? mods : null, rep: clamp(n.rep - (u.rep ?? 0), 1, 10), dev: { ...n.dev, points: Math.max(0, n.dev.points - (u.dev ?? 0)) },
      ...(u.durability ? { durability: r10(clamp(n.durability - u.durability, 1, 10)) } : {}), ...(u.durBase ? { durBase: r10(clamp(durBaseOf(n) - u.durBase, 1, 10)) } : {}) }
  }
  return offseasonEvents(n, true)
}
function marketValue(c) {
  const S = sportOf(c)
  const last = c.seasons.slice(-2)
  const perf = last.length ? last.reduce((s, x) => s + seasonScore(c.pos, x), 0) / last.length : 0.3
  const ageCut = c.age >= 33 ? 0.6 : c.age >= 30 ? 0.8 : 1
  const [lo, hi] = S.moneyOf(c)
  // reputation moves the number a little: a good name is worth up to +10%, a bad one −8%
  const repCut = 0.9 + (c.rep ?? 5) * 0.02
  return r10((lo + (hi - lo) * clamp(perf, 0, 1) * ageCut) * repCut)
}
// The top of the market for him. Football: the top of a position's range is today's record deal, not a cap:
// a truly dominant player (award-level work the last two years: a season score past 1, the honors in it)
// can go past it, up to 15%, and up to 10% more at the table with leverage (2.5% a point). The years past
// 30 take most of that away. Anyone short of that tops out at the record, as before.
// (2026-11-09: every top player's deal stopped dead at the record.) Basketball keeps its max (the NBA's
// is a rule, a share of the cap), soccer its range.
function marketTop(c, lev = 0) {
  const S = sportOf(c), hi = S.moneyOf(c)[1]
  if (!S.recordDeals) return hi
  const last = c.seasons.slice(-2)
  const perf = last.length ? last.reduce((s, x) => s + seasonScore(c.pos, x), 0) / last.length : 0
  const dom = clamp((perf - 1) / 0.2, 0, 1) * (c.age >= 33 ? 0.3 : c.age >= 30 ? 0.7 : 1)
  return r10(hi * (1 + dom * (0.15 + 0.025 * lev)))
}
// ── A skill player's world: his numbers ride on the quarterback and the line ──
// (a back on the line most, a receiver on the quarterback most): what a team's QB and O-line grades are
// worth to him, 0-11. Free agency, a trade and the draft lean toward a team that has them; a team with a
// bad quarterback still calls, just less often. (2026-11-09: none of them looked, and a receiver's
// options were often all bad-quarterback teams)
const SKILL = { rb: { qb: 0.45, ol: 0.55 }, wr: { qb: 0.75, ol: 0.25 }, te: { qb: 0.65, ol: 0.35 } }
const supportOf = (pos, f) => (SKILL[pos] && f ? SKILL[pos].qb * (f.qb ?? 6) + SKILL[pos].ol * (f.ol ?? 6) : null)
// the lean: a B quarterback and line about 0.7, an A- pair about 1.5, a C+ pair about 0.2, a C 0.08
const supportW = (pos, f) => { const s = supportOf(pos, f); return s == null ? 1 : clamp(((s - 2.5) / 4) ** 2, 0.08, 2) }
// a lighter lean for the draft rooms and free agency: bad-quarterback teams still come calling (a team with
// cap space chases a receiver all the same), a good quarterback's team just a bit more often
const supportSoft = (pos, f) => Math.sqrt(supportW(pos, f))
// one from a list by weight, on one roll (0-1)
const pickBy = (list, w, x) => { const ws = list.map(w), total = ws.reduce((a, b) => a + b, 0); let roll = x * total; for (let i = 0; i < list.length; i++) { roll -= ws[i]; if (roll <= 0) return list[i] } return list[list.length - 1] }
const qbNameOf = f => f?.groups?.find(g => g.k === 'QB')?.names?.[0] ?? null
// a skill player's pitch, with the quarterback and the line in it (null: the plain one)
function skillPitch(c, f, kind) {
  if (!SKILL[c.pos] || !f) return null
  const qb = qbNameOf(f), back = c.pos === 'rb'
  if (kind === 'contender') return back ? (f.ol >= 7 ? 'Less money. A real shot at a ring, running behind a real line.' : null) : f.qb >= 7.5 && qb ? `Less money. A real shot at a ring, with ${qb} throwing him the ball.` : null
  if (kind === 'payer') {
    if (back) return f.ol < 5 ? 'Top of the market. A rebuild wants a face, but the line in front of him is a work in progress.' : null
    return f.qb >= 7.5 && qb ? `Top of the market. A rebuild with ${qb} at quarterback wants a target for him.` : f.qb < 5 ? 'Top of the market. A rebuild wants a face. The quarterback is still a question.' : null
  }
  return null
}
// Basketball: the chance he wins the title next season on that team, from the season sim itself. The team is rated the
// way startSeason rates it with him on it (his roster spot, the men beside him, his own lift: simTeam), its regular
// season is the sim's (seeded, TITLE_RUNS of them), the playoffs are made the way finishRegular reads them (S.made),
// and the bracket is the one buildBracket draws, every round at its odds (a round's moment is calibrated to leave them
// as they are: scripts/moments/calibrate.mjs). The free agency board shows it, and picks the contender by it.
// (2026-11-16: the board's 'Contender' was the team's own rating with nobody on it, so a weaker team could read as the
// contender next to his own, better one, and the pitch said 'a real shot at a ring' either way.)
export const TITLE_RUNS = 120
const TITLE_MEMO = new Map()
export function titleOdds(c, short, runs = TITLE_RUNS) {
  const S = sportOf(c)
  if (!S.isBucket || !short) return null
  const id = `${c.seed}|${c.year}|${c.phase}|${short}|${c.ovr}|${runs}`
  if (TITLE_MEMO.has(id)) return TITLE_MEMO.get(id)
  const roster = short === c.team ? (c.roster ?? rosterOf(c, short)) : rosterOf(c, short)
  const cc = { ...c, team: short, roster, contract: { ...(c.contract ?? {}), starter: false }, lastRole: short === c.team ? c.lastRole : null }
  const fit = fitFor(cc)
  const team = simTeam({ ...cc, benchRole: !depthChart(cc).starter }, fit)
  const sim = posSim(c), real = Math.random
  let sum = 0
  try {
    for (let k = 0; k < runs; k++) {
      Math.random = seeded(`${c.seed}-title-${c.year}-${short}-${k}`)
      const f = sim(c.build, team)
      if (!(S.era ? eraMade(S, cc, f.wins ?? 0) : S.made(f))) continue
      const po = buildBracket({ ...cc, fit, simTeam: team, seed: `${c.seed}-title-${short}-${k}` }, f)
      sum += po.rounds.reduce((p, rd) => p * rd.p, 1)
    }
  } finally { Math.random = real }
  if (TITLE_MEMO.size > 200) TITLE_MEMO.delete(TITLE_MEMO.keys().next().value)
  TITLE_MEMO.set(id, sum / runs)
  return sum / runs
}
// the board's word for a team with him on it, from those odds
export const titleStatus = p => (p >= 0.12 ? 'Contender' : p >= 0.03 ? 'In the mix' : 'Rebuilding')
// Contract's up: the team's offer and two from the market; none at all when
// nobody's calling (that's the end of the road)
// fresh: the day a comeback is announced (every phone rings, and every deal is for one year)
function contractSituation(c, fresh = false) {
  const S = sportOf(c)
  if (S.x?.window && c.contract.left > 0) return fresh ? null : S.x.window(c)
  if (c.contract.left > 0) return null
  // the career's over anyway (age, the most seasons, or a comeback that's run its course): no free agency to sign into
  const left = comebackLeft(c)
  if (left != null ? left <= 0 : c.age >= retireAge(c) || c.seasons.length >= maxSeasons(c)) return null
  if (S.x?.market) return S.x.market(c, fresh, left)   // (a registered sport's own free agency: baseball's years and AAV)
  const r = seeded(`${c.seed}-fa-${c.year}${fresh ? '-back' : ''}`)
  const value = marketValue(c)
  const last = c.seasons[c.seasons.length - 1]
  const perf = seasonScore(c.pos, last)
  // past his prime and a bad year: nobody calls (an RB sooner than a QB)
  if (!fresh && c.age >= sportOf(c).declineAt(c.pos) + 3 && perf < 0.35) return []
  // teams commit longer to a good name (+1 year at 8+), shorter to a bad one (−1 at 3 or less)
  const repYrs = (c.rep ?? 5) >= 8 ? 1 : (c.rep ?? 5) <= 3 ? -1 : 0
  // a comeback's deals never run past its last season
  const cap = y => (fresh ? 1 : left != null ? Math.min(y, left) : y)
  const years = clamp((c.age >= 32 ? 1 + Math.floor(r() * 2) : c.age >= 29 ? 2 + Math.floor(r() * 2) : 3 + Math.floor(r() * 3)) + repYrs, 1, 6)
  const fitAt = short => teamFit(short, c.pos, { roster: c.roster, league: c.league, name: c.name, sport: rosterKey(c), yrs: rosterYrs(c), gone: outOf(c, short), spot: lineSpot(c) })
  const others = S.teams.filter(t => t.short !== c.team && (!S.era || sameLeague(S, c.team, t.short))).sort(() => r() - .5).map(t => fitAt(t.short))
  // (a contender and a rebuild on the team cards' own lines: standing)
  const good = S.standing?.contender ?? 7, bad = S.standing ? S.standing.mix + 0.5 : 6
  // a skill player's market leans to the teams with a quarterback and a line (supportW); everyone else's
  // is the first that fits, in the shuffled order (its own roll, so the money below comes out the same)
  const rp = seeded(`${c.seed}-fa-pick-${c.year}${fresh ? '-back' : ''}`)
  const choose = list => (!list.length ? null : SKILL[c.pos] ? pickBy(list, f => supportSoft(c.pos, f), rp()) : list[0])
  // (basketball: the contender is the team his title odds are best on, of the six best rated: titleOdds)
  const hoopOdds = S.isBucket ? Object.fromEntries([c.team, ...[...others].sort((a, b) => (b.off + b.def + 2 * b.adj) - (a.off + a.def + 2 * a.adj)).slice(0, 6).map(f => f.short)].map(t => [t, titleOdds(c, t)])) : null
  const contender = hoopOdds ? others.filter(f => hoopOdds[f.short] != null).sort((a, b) => hoopOdds[b.short] - hoopOdds[a.short])[0] : choose(others.filter(f => (f.off + f.def) / 2 >= good)) ?? others[0]
  const payer = choose(others.filter(f => f.short !== contender.short && (f.off + f.def) / 2 < bad)) ?? others.find(f => f.short !== contender.short)
  // where you'd stand on each team's depth chart
  const standAt = short => { const dc = depthChart({ ...c, contract: {}, lastRole: short === c.team ? c.lastRole : null }, short === c.team ? c.roster : rosterOf(c, short)); return { starter: dc.starter, behind: dc.ahead[dc.ahead.length - 1]?.name ?? null, label: dc.label } }
  // (a payer's premium tops out at the top of his market: the position's range, or past its record for a dominant player, marketTop)
  const top = marketTop(c)
  // (soccer: and never past what the club pays anyone, S.x.wageCap: a small club doesn't pay €265k a week)
  const mk = (fit, perYear, yrs, pitch, kind) => ({ team: fit.short, fit, perYear: r10(clamp(perYear, S.moneyOf(c)[0], Math.max(S.moneyOf(c)[0], Math.min(top, S.x?.wageCap?.(fit.short) ?? Infinity)))), years: yrs, pitch, kind, stand: standAt(fit.short) })
  const list = [
    mk(fitAt(c.team), value * (0.92 + r() * .1), cap(years), fresh ? 'Back where he left off. One more run here.' : 'Stay, and finish what he started here.', 'stay'),
    mk(contender, value * (0.68 + r() * .12), cap(Math.max(1, years - 1)), fresh ? (S.isSoccer ? 'A year at a big club. One more shot at a trophy.' : 'A year on a contender. One more shot at a ring.') : S.isSoccer ? 'Lower wages. A real shot at the title.' : skillPitch(c, contender, 'contender') ?? 'Less money. A real shot at a ring.', 'contender'),
    mk(payer, value * (1.12 + r() * .2), cap(years + (c.age < 29 ? 1 : 0)), fresh ? 'Top dollar for the comeback. They want the name.' : S.isSoccer ? 'The top wages on offer. A club that wants a big name up front.' : skillPitch(c, payer, 'payer') ?? 'Top of the market. A rebuild wants a face.', 'payer'),
  ].filter(o => !(S.isSoccer && c.relegated && o.kind === 'stay'))   // (soccer: a relegated club can't keep him in the top flight)
  // (basketball: every offer carries his title odds there, and the board's word for the team is read off them)
  if (S.isBucket) for (const o of list) {
    o.title = hoopOdds[o.team] ?? titleOdds(c, o.team)
    o.fit = { ...o.fit, status: titleStatus(o.title) }
    if (o.kind === 'contender' && !fresh && o.title < 0.1) o.pitch = 'Less money. A playoff team that wants one more piece.'
  }
  // (before free agency, football to 1992 and basketball to 1988: his club holds his rights. He re-signs, or asks out)
  if (!eraHas(S, 'freeAgency')) { const stay = list.filter(o => o.kind === 'stay').map(o => ({ ...o, pitch: 'His team holds his rights. A new contract here, or a trade request.' })); if (stay.length) return stay }
  // (a kicker's market: released, the franchise tag: lib/careerKicker.js)
  return c.pos === 'k' ? kMarket(c, list, { mk, fitAt, value, top, r }) : list
}
export function signOffer(c, o) {
  // (a sport with its own signing, soccer: a move to another club takes the summer's news with it too, redealEvent)
  if (sportOf(c).x?.sign) { const n = sportOf(c).x.sign(c, o); return n.team !== c.team ? redealEvent(n, c.team) : n }
  c = kSigned(c, o)
  const change = o.team !== c.team
  const extras = [o.noTrade ? 'no-trade clause' : null, o.starter ? 'starter guarantee' : null].filter(Boolean)
  const roster = change ? rosterOf(c, o.team) : c.roster
  // (a new team: the summer's event was the old team's. It's dealt again for this one: redealEvent)
  if (change) c = redealEvent({ ...c, team: o.team }, c.team)
  return {
    ...c, team: o.team, roster, ...(change ? { kept: keepRoster(c) } : {}), fit: teamFit(o.team, c.pos, { roster, league: c.league, name: c.name, sport: rosterKey(c), yrs: rosterYrs(c), spot: lineSpot(c) }), offers: null, talks: null, tradeAsked: false, lastRole: change ? null : c.lastRole, ...(change && c.off ? { off: { ...c.off, moves: [] } } : {}),
    contract: { kind: change ? 'fa' : 'ext', years: o.years, left: o.years, perYear: o.perYear, noTrade: !!o.noTrade, starter: !!o.starter },
    decisions: [...c.decisions, { year: c.year + 1, text: `${change ? 'Signed with' : 'Re-signed with'} the ${o.fit.name}: ${o.years} ${o.years === 1 ? 'yr' : 'yrs'}, ${moneyText(c, o.perYear, c.season + 1)} a year${extras.length ? ` (${extras.join(', ')})` : ''}` }],
  }
}
// ── Talks: sit down with one team and push. Leverage (the last two seasons,
// reputation, age) is how far they'll bend before they walk. ──
// Each ask costs a little patience or a lot: `cost` is the range, `hi` the
// base chance it's the high end (leverage lowers it; pushing money again raises it).
export const ASKS = {
  money:   { label: 'MORE MONEY', sub: '+8% a year', cost: [1, 2], hi: 0.3 },
  years:   { label: 'ANOTHER YEAR', sub: '+1 year, same money', cost: [1, 2], hi: 0.35 },
  notrade: { label: 'NO-TRADE CLAUSE', sub: 'They can\'t move him', cost: [2, 3], hi: 0.4 },
  starter: { label: 'STARTER GUARANTEE', sub: 'The job is yours in writing', cost: [1, 2], hi: 0.3 },
}
// { lo, hi, p }: the cost range and the chance it's the high end, for this ask now
export function askOdds(c, kind) {
  const a = ASKS[kind], t = c.talks
  const again = kind === 'money' ? (t?.asked ?? []).filter(k => k === 'money').length : 0
  const p = clamp(a.hi + again * 0.2 - leverageOf(c) * 0.05, 0.1, 0.9)
  return { lo: a.cost[0], hi: a.cost[1], p: Math.round(p * 100) / 100 }
}
export function leverageOf(c) {
  const last = c.seasons.slice(-2)
  const perf = last.length ? last.reduce((s, x) => s + seasonScore(c.pos, x), 0) / last.length : 0.3
  return clamp(Math.round(perf * 3 + (c.rep >= 7 ? 1 : 0) - (c.age >= 32 ? 1 : 0) - (c.rep <= 3 ? 1 : 0)), 0, 4)
}
export function openTalks(c, offer) {
  const lev = leverageOf(c)
  return { ...c, talks: { ...offer, base: offer.perYear, patience: 1 + lev, max: 1 + lev, asked: [], noTrade: false, starter: false, walked: false, lines: [] } }
}
export function ask(c, kind) {
  const t = c.talks; if (!t || t.walked) return c
  const a = ASKS[kind]; if (!a || (kind !== 'money' && t.asked.includes(kind)) || (kind === 'money' && t.asked.filter(k => k === 'money').length >= 3)) return c
  const r = seeded(`${c.seed}-ask-${c.year}-${t.asked.length}-${kind}`)
  const odds = askOdds(c, kind)
  const big = r() < odds.p
  const patience = t.patience - (big ? odds.hi : odds.lo)
  if (patience < 0) {
    // they're done: the offer's gone
    const offers = (c.offers ?? []).filter(o => o.team !== t.team)
    // (soccer: a player still under contract just stays where he is; the club that walked away doesn't come back as a
    // late offer. Out of contract, a smaller offer turns up late in the window)
    const fc = sportOf(c).isSoccer, bound = fc && (c.contract?.left ?? 0) > 0
    const fallback = offers.length ? offers : bound ? null : [{ ...t, perYear: r10(t.base * 0.85), years: Math.max(1, t.years - 1), kind: 'late', pitch: fc ? 'Late in the window. The market moved on; this is what\'s left.' : 'Late in free agency. The market moved on; this is what\'s left.', noTrade: false, starter: false }]
    const stay = bound && !offers.length ? { decisions: [...c.decisions, { year: c.year + 1, text: `Talks with ${t.fit.name} broke down. Staying at ${c.fit?.name ?? 'the club'}.` }] } : {}
    return { ...c, ...stay, offers: fallback, talks: { ...t, walked: true, patience: 0, lines: [...t.lines, fc ? 'The sporting director closes the folder. "We\'re done here."' : 'The GM closes the folder. "We\'re done here."'] }, events: [...c.events, { year: c.year + 1, text: fc ? `Talks with ${t.fit.name} collapsed over ${({ money: 'his wages', years: 'an extra year', notrade: 'a release clause', starter: 'a first-team promise' })[kind] ?? 'the terms'}.` : `Talks with the ${t.fit.name} collapsed over a ${a.label.toLowerCase()}.` }] }
  }
  // (never past the top of his market, marketTop: leverage lifts it a little for a dominant player)
  const pushed = kind === 'money' ? r10(Math.max(t.perYear, Math.min(t.perYear * 1.08, marketTop(c, leverageOf(c)), sportOf(c).x?.wageCap?.(t.team) ?? Infinity))) : t.perYear
  const years = kind === 'years' ? t.years + 1 : t.years
  const tone = (big ? 'That one stung. ' : '') + (patience >= 2 ? 'A nod. "We can do that."' : patience === 1 ? '"…Fine. But that\'s about it."' : 'A long pause. "Last one."')
  return { ...c, talks: { ...t, patience, perYear: pushed, years, noTrade: t.noTrade || kind === 'notrade', starter: t.starter || kind === 'starter', asked: [...t.asked, kind], lines: [...t.lines, tone] } }
}
// more money is still on the table: under the top of his market (at it, the ask would cost patience for nothing)
export const canPushMoney = c => !!c.talks && Math.min(marketTop(c, leverageOf(c)), sportOf(c).x?.wageCap?.(c.talks.team) ?? Infinity) > c.talks.perYear + 0.05
export const closeTalks = c => ({ ...c, talks: null })
export const acceptTalks = c => (c.talks && !c.talks.walked ? signOffer(c, c.talks) : c)
// Mid-contract: ask out. Costs reputation either way. Two asks (owner 11-15): ANY TEAM, always granted, anywhere in
// the league; A CONTENDER, granted 7 times in 10 (the team won't always do his shopping for him), to one of the
// league's best (the top quarter as the teams rate this year), and a no keeps him where he is.
export const TRADE_ODDS = { contender: 0.7, any: 1 }
export function demandTrade(c, aim = 'contender') {
  const S = sportOf(c)
  if (c.tradeAsked) return c
  if (S.x?.transferRequest) { const n = S.x.transferRequest(c); return n.team !== c.team ? redealEvent(n, c.team) : n }
  const r = seeded(`${c.seed}-trade-${c.year}`)
  const any = aim === 'any'
  const granted = any || r() < TRADE_ODDS.contender
  const rep = Math.max(1, c.rep - 2)
  if (!granted) return { ...c, rep, tradeAsked: true, nextMods: { ...(c.nextMods ?? {}), off: ((c.nextMods?.off) ?? 0) - 0.5 }, events: [...c.events, { year: c.year + 1, text: `${c.name} asked to be traded to a contender. The team said no, and the locker room heard about it.` }], decisions: [...c.decisions, { year: c.year + 1, text: 'Demanded a trade to a contender, turned down' }] }
  // (2026-11-19: this read `dest` without ever setting it, since the deadline's ask came in on 11-15, so every summer
  // trade that was granted threw and the screen never moved: only a contender's 3-in-10 no ever came back)
  const dest = tradeDest(c, any, r), { roster, fit } = dest
  // a starter guarantee was the old team's promise: it stays with them
  // (the summer's event was the old team's: dealt again for the new one, after the trade is on the record)
  const moved = { ...c, rep, tradeAsked: true, team: dest.short, roster, kept: keepRoster(c), fit, lastRole: null, contract: { ...c.contract, starter: false }, off: { ...(c.off ?? {}), moves: [] }, events: [...c.events, { year: c.year + 1, text: `Trade request granted: ${c.name} is dealt to the ${fit.name}.` }], decisions: [...c.decisions, { year: c.year + 1, text: `Demanded a trade${any ? '' : ' to a contender'}, dealt to the ${fit.name}` }] }
  return redealEvent(moved, c.team)
}
// Where a granted demand sends him. ANY TEAM: anywhere in the league. A CONTENDER: the top quarter (it was the top
// six: the same two or three every time), as the teams rate this year (their rosters, the league's moves); a skill
// player leans to the ones with a quarterback and a line (supportW). { short, roster, fit }
function tradeDest(c, any, r) {
  const S = sportOf(c)
  const pool = S.teams.filter(t => t.short !== c.team && (!S.era || sameLeague(S, c.team, t.short))).map(t => { const roster = rosterOf(c, t.short); return { short: t.short, roster, fit: teamFit(t.short, c.pos, { roster, league: c.league, name: c.name, sport: rosterKey(c), yrs: rosterYrs(c), spot: lineSpot(c) }) } })
    .sort((a, b) => (b.fit.off + b.fit.def) - (a.fit.off + a.fit.def))
  const top = any ? pool : pool.slice(0, Math.max(4, Math.round(pool.length / 4)))
  return !any && SKILL[c.pos] ? pickBy(top, x => supportW(c.pos, x.fit), r()) : top[Math.floor(r() * top.length)]
}

// -- A trade demand at the deadline (football, basketball; owner 11-15) --
// The deadline is the NFL's and the NBA's own: football, the Tuesday after Week 9 (eight games in when his bye came
// by then, nine when it hasn't); basketball, early February, about game 51 of 82. The ask is open the last stop or
// two before it (the deadline weeks). The same asks and odds as the summer's (TRADE_ODDS), the same rules (under
// contract, no no-trade clause, not on loan), and the same price: reputation -2 either way.
// One ask a contract year: the summer before a season and its deadline are the same year of the deal (the
// contract counts down when the season is booked), so an ask in the summer uses up the deadline's and the other way
// round; the summer after the season is the next year of the deal, and he can ask again (bookSeason resets it).
// Granted: he finishes the season on the new team. Its depth chart sets his role, its grades the games, its
// schedule the games left (the rest of the season is played again from the trade, on the new team); the games he
// played stay as they were, and the season line is one line for both teams, the way the record books keep a traded
// player's. His W-L is his own games (the old team's, then the new one's); the playoffs, the seed and the bracket
// go by the new team's record (its games before he got there, then his: active.deadline.pre). The contract goes
// with him; a starter guarantee was the old team's promise and stays with them, so does the summer's team news.
// Turned down (a contender, 3 in 10): he stays, and the locker room heard about it, the rest of the season
// (the summer's ask costs the next season the same: nextMods, off -0.5).
export function deadlineGame(c) {
  const S = sportOf(c), a = c?.active
  if (!a?.base?.games?.length || S.x || S.isSoccer) return null
  if (S.isBucket) return Math.round(a.base.games.length * 0.62)
  return a.bye && a.bye.wk <= 9 ? 8 : 9
}
// the deadline weeks: the stops before it, the last one the deadline itself (a run of games in basketball). A bye
// right after the deadline is the week after it: once he has taken it, the deadline has passed
export const deadlineOpen = c => {
  const k0 = deadlineGame(c), a = c?.active, k = a?.k ?? -1
  if (k0 == null || k > k0 || k <= k0 - Math.max(2, sportOf(c).step)) return false
  return !(a.bye?.done && k === k0 && a.bye.wk > 9 && a.bye.wk === weekOfGame(c, k) + 1)
}
// he can ask now (tradeAsked aside: the screen says why when the year's ask is gone)
export function canDeadlineTrade(c) {
  const S = sportOf(c), a = c?.active
  if (!a || c.phase !== 'season' || S.x || S.isSoccer) return false
  if (a.po || a.final || a.moment || a.injury || a.out || a.deadline) return false
  if (!c.contract || c.contract.left <= 0 || c.contract.noTrade || c.loan) return false
  return deadlineOpen(c)
}
// [career, director]: the director is a new one when he's traded (the screen keeps it)
export function deadlineTrade(c, D, aim = 'contender') {
  if (!canDeadlineTrade(c) || c.tradeAsked || !D) return [c, D]
  const S = sportOf(c), a = c.active, k = a.k, yr = c.year + 1
  const r = seeded(`${c.seed}-dltrade-${c.year}`)
  const any = aim === 'any'
  const granted = any || r() < TRADE_ODDS.contender
  const rep = Math.max(1, c.rep - 2)
  const from = c.team, fromNick = nickOf(S, from), fromName = S.teamOf(from).name
  if (!granted) {
    D.nudge({ team: { off: -0.5 } }, k, D.total, null, true)
    const n = { ...c, rep, tradeAsked: true,
      events: [...c.events, { year: yr, season: true, text: `${c.name} asked the ${fromNick} to trade him to a contender before the deadline. They kept him, and the locker room heard about it.` }],
      decisions: [...c.decisions, { year: yr, text: 'Demanded a trade to a contender at the deadline, turned down' }] }
    const feed = [...a.feed, { k, note: `${c.name} asks out before the deadline. The ${fromNick} say no, and the locker room heard about it.`, noteKind: 'TRADE DEADLINE' }]
    return [withSnap(n, D, { feed, deadline: { k, aim, granted: false } }), D]
  }
  const dest = tradeDest(c, any, r)
  const { roster, fit } = dest, to = dest.short, toNick = nickOf(S, to)
  // the new team as it rates with him on it (the old team's summer news stays behind: nextMods)
  let n = { ...c, rep, tradeAsked: true, team: to, roster, kept: keepRoster(c), fit, lastRole: null, nextMods: null, contract: { ...c.contract, starter: false } }
  const dc = depthChart({ ...n, active: { ...a, benched: null } }, roster)
  const team = simTeam({ ...n, benchRole: !dc.starter }, fit)
  // not the starter there: basketball, off the bench the rest of the way; football, a backup's share of the snaps
  // (a quarterback, or a man too far down the chart for one, sits)
  let share = null, benched = null
  if (!dc.starter) {
    const behind = dc.ahead[Math.min(dc.starters, dc.ahead.length) - 1]?.name ?? dc.ahead[0]?.name
    if (S.isBucket) benched = { weeks: D.total, behind, label: dc.label, bench: true, from: k }
    else {
      const u = backupShare(c.pos, dc.idx - dc.starters)
      if (u > 0) share = { u, weeks: D.total }
      benched = { weeks: D.total, behind, label: dc.label, rotation: !!share, from: k }
    }
  }
  const plain = posSim(c), simFn = share ? shareSim(plain, share.u, share.weeks) : plain
  const build = a.dirBuild ?? c.build
  // the new team's season: its schedule from here; its record before he got there the way the engine plays a game
  // without him (a coin weighted by the team's strength, the director's sitGame), from its own rating
  const run = simFn(build, team)
  const old = a.base.games
  const base = { ...run, games: run.games.map((g, i) => (i < k ? D.games[i] : { ...g, wk: old[i]?.wk ?? g.wk, g: old[i]?.g })) }
  const rp = seeded(`${c.seed}-dlpre-${c.year}`), str = ((fit.off ?? 5) + (fit.def ?? 5)) / 20
  let preW = 0
  for (let i = 0; i < k; i++) if (rp() < clamp(str - 0.05, 0.2, 0.7)) preW++
  const mine = D.games.slice(0, k), myW = mine.filter(g => g.won).length
  const deadline = { k, aim, granted: true, from, fromName, to, toName: fit.name, pre: { wins: preW, losses: k - preW }, there: { wins: myW, losses: k - myW }, benchedBefore: a.benched ? Math.min(a.benched.weeks, k) : 0 }
  const wkWord = S.isBucket ? `${k} games in` : `after Week ${weekOfGame(c, k)}`
  const role = dc.starter ? 'He steps in as the starter' : S.isBucket ? `He comes off the bench behind ${benched.behind}` : `He joins as ${dc.label}, behind ${benched.behind}`
  const note = `Deadline deal: the ${fromNick} trade ${c.name} to the ${toNick}. ${role}, and the ${toNick} are ${preW}-${k - preW}.`
  // (the games he played for the old team keep its logo)
  const feed = [...a.feed.map(e => (e.g ? { ...e, g: { ...e.g, tm: e.g.tm ?? from } } : e.chunk ? { ...e, tm: e.tm ?? from } : e)), { k, note, noteKind: 'TRADE DEADLINE' }]
  n = { ...n, role: dc.starter ? 'Starter' : 'Backup', simTeam: unscheduled(team),
    events: [...c.events, { year: yr, season: true, text: `Traded to the ${fit.name} at the deadline (${wkWord}), after demanding a trade${any ? '' : ' to a contender'}.` }],
    decisions: [...c.decisions, { year: yr, text: `Demanded a trade${any ? '' : ' to a contender'} at the deadline, dealt to the ${toNick}` }],
    active: { ...a, base, share, benched, feed, deadline } }
  // the season so far, on a director for the new team: the games played stay (locked), his form and his streaks go
  // with him (the traits), the old team's moves stay behind (the team mods); the rest is played again from here
  const D2 = director(n, team, base, a.seed, simFn, build)
  const snap = D.snapshot()
  const own = m => ({ attr: { ...(m?.attr ?? {}) }, team: { off: 0, def: 0 } })
  const benchSit = i => !!a.benched && !a.benched.bench && !a.benched.rotation && i < a.benched.weeks
  const carry = (snap.sat ?? []).filter(i => i >= k && !benchSit(i) && !(D.games[i]?.tags ?? []).includes('BENCHED'))
  D2.restore({ ...snap, games: base.games.map(g => ({ ...g })), locked: [...new Set([...(snap.locked ?? []).filter(i => i < k), ...Array.from({ length: k }, (_, i) => i)])], cum: own(snap.cum), windows: snap.windows.map(w => ({ ...w, mods: own(w.mods) })), playoffMods: own(snap.playoffMods), sat: (snap.sat ?? []).filter(i => i < k), last: base, po: null, poRun: null, finalized: false, final: null })
  // (still out with an injury: he misses those games on the new team too; a quarterback behind a starter sits)
  for (const i of carry) D2.sitOut(i, (D.games[i]?.tags ?? [])[0] ?? null)
  if (benched && !share && !S.isBucket) for (let i = k; i < D2.total; i++) D2.sitOut(i)
  D2.redo(k)
  return [withSnap(n, D2), D2]
}
// the team's record in a season under way: the new team's once he's been traded at the deadline (its games
// before he got there, then his), null otherwise (his own record is the team's)
export function teamRecord(c, games) {
  const d = c?.active?.deadline
  if (!d?.granted || games.length < d.k) return null
  const w = d.pre.wins + games.slice(d.k).filter(g => g.won).length
  return { wins: w, losses: games.length - w }
}
// (the chance a veteran, 29 to 34, picks up a grade in a trait that never fades: football and basketball)
const EXPERIENCE = 0.1
// Into the next season: a year older, the body moves with it
export function nextSeason(c) {
  const S = sportOf(c)
  if (c.contract.left <= 0) return c      // sign first (no deal, no season)
  const r = seeded(`${c.seed}-age-${c.year}`), rTop = seeded(`${c.seed}-agetop-${c.year}`)
  const age = c.age + 1
  let build = { ...c.build }
  const notes = []
  const move = (t, d, why) => {
    // one visible grade at a time (grades are rounded), never past S or under D
    const ch = build[t]; if (!ch) return
    const to = Math.round(ch.val) + d
    if (to > 11 || to < 1) return
    // (a free grade from A up comes one year in its cost: stepCost. Its own roll, so the year's other rolls stay)
    if (d > 0 && !topGrade(ch.val, rTop(), { ...c, build })) return
    build[t] = { ...ch, val: to, ...(d > 0 ? { grew: (ch.grew ?? 0) + 1 } : { faded: (ch.faded ?? 0) + 1, ...(fade ? { slipY: c.year + 1 } : {}) }) }
    notes.push(`${why}: ${traitName(c, t)} ${valToGrade(ch.val)} → ${valToGrade(to)}`)
    if (d < 0) fell.push(t)
  }
  // (football and basketball age by lib/careerAging.js; soccer and baseball by the rule from before)
  const fade = hasFade(S.id ?? 'nfl', c.pos), fell = []
  const grows = c.pos === 'dl' || c.pos === 'lb' || c.pos === 'st' ? c.types.filter(t => t !== 'size') : c.pos === 'ol' ? c.types.filter(t => t !== 'size' && t !== 'length') : c.types
  // (a footballer comes in at 17: he grows until 22, not 24)
  if (age <= (S.isSoccer ? 22 : 24) && r() < 0.45) move(grows[Math.floor(r() * grows.length)], 1, 'Still growing')
  else if (age <= 28 && r() < 0.2) move(grows[Math.floor(r() * grows.length)], 1, 'A step forward')
  // the head keeps getting better: into his mid-thirties a veteran can still pick up a grade in what never fades
  else if (fade && age >= 29 && age <= 34 && r() < EXPERIENCE) { const mind = grows.filter(t => !fadeOf(S.id ?? 'nfl', c.pos, t) && t !== 'size' && t !== 'heightLength' && Math.round(build[t]?.val ?? 11) < 11); if (mind.length) move(mind[Math.floor(r() * mind.length)], 1, 'Experience') }
  const phys = S.physical[c.pos]
  // (an injury takes its grade from a trait that hasn't already fallen this offseason, when there is one)
  const pickPhys = () => { const left = phys.filter(t => !fell.includes(t)), l = left.length ? left : phys; return l[Math.floor(r() * l.length)] }
  // the body fades from the position's age (an RB first, a QB last)
  const from = S.declineAt(c.pos)
  if (fade) {
    // the traits that age wear a little each year and slip a grade at a time: spread over them, rarely the same
    // one two years running, and nothing at all some years. Work done this offseason holds its trait
    const was = build, F = fadeYear({ sport: S.id ?? 'nfl', pos: c.pos, types: c.types, build, seed: c.seed, year: c.year + 1, age, durability: c.pos === 'k' ? null : c.durability ?? 5, declineAt: from, spec: specTraits(c) })
    build = F.build
    for (const t of F.slipped) { fell.push(t); notes.push(`Father Time: ${traitName(c, t)} ${valToGrade(was[t].val)} → ${valToGrade(build[t].val)}`) }
    for (const t of F.worked) notes.push(`Offseason work: ${traitName(c, t)} held at ${valToGrade(build[t].val)}`)
    const spared = (c.bodyWork ?? 0) > 0 ? F.spared : []
    for (const t of spared) notes.push(`Body work: ${traitName(c, t)} held at ${valToGrade(build[t].val)}`)
    if (F.due && !F.slipped.length && !F.worked.length && !spared.length) notes.push(c.pos === 'k' ? 'The leg is still there: every grade held' : 'Hasn\u2019t lost a step: every grade held')
  } else if (age >= from) {
    // the physical traits: a grade a year at first (sometimes two), then two a year,
    // then two or three
    const yrs = age - from
    // (a kicker's leg goes slowly: most years a grade, some years none, and only in his forties two)
    const hits = c.pos === 'k' ? (yrs >= 5 ? 1 + (r() < 0.5 ? 1 : 0) : r() < 0.7 ? 1 : 0) : yrs >= 4 ? 2 + (r() < 0.5 ? 1 : 0) : yrs >= 2 ? 2 : 1 + (r() < 0.3 ? 1 : 0)
    for (let h = 0; h < hits; h++) move(pickPhys(), -1, 'Father Time')
    // the rest slips too, less: hands, ball security (size never moves, and neither do
    // the shot, the passing or the reads: age doesn't take those)
    const rest = c.types.filter(t => !phys.includes(t) && t !== 'size' && t !== 'heightLength' && !(c.pos === 'ol' && t === 'length') && !S.ageless.includes(t))
    const q = yrs >= 4 ? 0.9 : yrs >= 2 ? 0.65 : 0.4
    if (rest.length && r() < q) move(rest[Math.floor(r() * rest.length)], -1, 'Father Time')
    if (rest.length && yrs >= 4 && r() < 0.4) move(rest[Math.floor(r() * rest.length)], -1, 'Father Time')
  }
  // a big injury last season (season-ending, or a long stretch out) can take something with it
  for (const inj of c.injuries.filter(x => x.year === c.year + 1 && (x.serious || x.games >= S.bigInjury))) {
    if (r() < 0.6) move(pickPhys(), -1, `The ${inj.kind}`)
  }
  // a body that keeps breaking down wears down
  // (2026-11-08: from C down, not B-: a normal frame now starts around C+, and that's not a body breaking down)
  if (age >= 26 && c.durability <= 3 && r() < (c.durability <= 2.2 ? 0.4 : 0.25)) move(pickPhys(), -1, 'Wear and tear')
  // the years past his prime (from 29, or the position's own fade if later): the body's own level slips,
  // a little a year, more from three years past it
  const past = age - fadeAt(c)
  const aged = past >= 0 ? (past >= 3 ? 0.2 : 0.1) : 0
  const dura = aged ? { durability: r10(Math.max(1, c.durability - aged)), durBase: r10(Math.max(1, durBaseOf(c) - aged)) } : {}
  // (a registered sport's own aging: baseball's bat speed and a pitcher's stuff in his mid-thirties)
  if (S.x?.age) S.x.age(c, age, move, r)
  // (an old era: the club under next season's id, the Colts in Indianapolis, and that season's real roster around him)
  const E = oldEra(c), at = { ...c, phase: 'preseason', season: c.season + 1 }
  const club = E ? eraNextClub(S, c.team).short : c.team
  const ovr = ovrOf(c.pos, build, sportKey(at))
  // (a club that moved or took a new name is still his club: San Francisco's Warriors as Golden State in 1971, no "new team" card)
  const n = { ...c, ...dura, age, year: c.year + 1, season: c.season + 1, build, ovr, phase: 'preseason', offers: null, aging: notes, off: null, traded: false, ...(E ? { team: club, ...(club !== c.team ? { relocated: { from: c.team, to: club }, relocations: [...(c.relocations ?? []), [c.team, club]] } : {}), roster: c.roster?.team === club ? c.roster : makeRoster(club, rosterKey(at), 0, []), dealt: {}, gone: [] } : {}) }
  const out = { ...n, fit: fitFor(n) }
  // (football: a starter who comes back to camp behind the men at his spot has lost his job, and the history says so.
  // A player: "after I hit my 30s I suddenly stopped getting targeted"; the aging had put him at WR4, a third of the snaps)
  if (!S.isSoccer && !S.isBucket && !S.x && c.lastRole === 'Starter' && out.team === c.team) {
    const dc = depthChart(out)
    if (!dc.starter && dc.ahead.length) out.events = [...(out.events ?? []), { year: out.year, text: `Lost the starting job: ${c.name} opens the season as the ${dc.label}, behind ${dc.ahead[dc.ahead.length - 1].name}.` }]
  }
  return out
}
export const canRetire = c => c.age >= 29 || c.seasons.length >= 8
// The end of the road: the body (40, quarterbacks 42), the most seasons a career
// can run, or a free agency where nobody calls
// The age a career ends, by position; elite (90+) and durable (7+) buys two more years
export const retireAge = c => {
  const S = sportOf(c)
  if (S.isSoccer) return 34 + ((c.durability ?? 5) >= 6 ? 1 : 0) + ((c.ovr ?? 0) >= 88 ? 1 : 0) + ((c.durability ?? 5) >= 8.5 ? 1 : 0)   // (34-37: the body and the level)
  if (S.x?.retireAge) return S.x.retireAge(c)
  const base0 = S.isBucket ? 38 : ({ qb: 42, rb: 33, wr: 36, te: 36, db: 35, dl: 37, lb: 36, ol: 37, k: 43 })[c.pos] ?? 36
  // (an old era: careers ran shorter. In the files a long career (the 90th percentile) ended about two years sooner in
  // 1966-79 than from 1995: basketball's guards at 34, not 36; receivers at 33, not 35. Two years off to 1979, one to
  // 1989; quarterbacks lasted as long then as now: Blanda threw at 48)
  // (a kicker who came in by 1979 was gone sooner: Stenerud at 42 the longest, most of the good ones by 38-40. One who
  // came in later: Vinatieri's 24 seasons and Andersen's 25 the outliers, Stover's 20, Hanson's 21, Elam's 17 the rule)
  const E0 = oldEra(c), base = base0 - (E0 && c.pos !== 'qb' ? (c.pos === 'k' ? (kFrom(c) <= 1979 ? 3 : 2) : E0.year <= 1979 ? 2 : E0.year <= 1989 ? 1 : 0) : 0)
  // (a kicker: two more years while he is still good; his body isn't what ends it)
  return base + (c.pos === 'k' ? ((c.ovr ?? 0) >= 86 ? 2 : 0) : (c.ovr ?? 0) >= 90 && (c.durability ?? 5) >= 7 ? 2 : 0)
}
export function retireReason(c) {
  // a comeback: the age and the season cap don't apply until its seasons are played
  const left = comebackLeft(c)
  if (left != null && left <= 0) return 'comeback'
  if (left == null && c.age >= retireAge(c)) return 'age'
  if (left == null && c.seasons.length >= maxSeasons(c)) return 'seasons'
  if (Array.isArray(c.offers) && c.offers.length === 0) return 'nocalls'
  // told to hang it up with the deal done, then a camp point lifted the overall past the age limit:
  // there are no offers to sign, so it still stands (he played on with no contract, and showed -1 years)
  if (c.phase === 'offseason' && !c.talks && c.contract?.left <= 0 && !c.offers) return c.seasons.length >= maxSeasons(c) ? 'seasons' : 'age'
  return null
}
export const mustRetire = c => !!retireReason(c)
export function retire(c) {
  const L = legacyOf(c)
  const hof = hofVote(c, L)
  const text = `Retired${c.unretired ? ' for good' : ''} at ${c.age} after ${c.seasons.length} seasons`
  return logCareer({ ...c, phase: 'retired', retired: true, hof, offers: null, talks: null, active: null, decisions: [...c.decisions, { year: c.year + 1, text }] })
}

// ── The comeback (BAP Pro): a retired career comes back once ─────────────────
// Back into the offseason he retired in: his deal if it still runs, else free
// agency (one-year offers, and the phone always rings the day he announces it).
// He plays the next season a year older and Father Time keeps working; the age
// and the season cap are off for up to COMEBACK_SEASONS more seasons, then he
// retires for good. The legacy and the Hall of Fame vote are redone then, and
// the past-careers line from the first retirement is replaced, not doubled.
// c.unretired = { year (the first comeback season), until (the last), age, season, logAt }
export const COMEBACK_SEASONS = 3
// seasons left in a comeback (null: never came back)
const comebackLeft = c => (c?.unretired ? c.unretired.until - c.seasons.length : null)
export const canUnretire = c => c?.phase === 'retired' && !c.unretired && (c.seasons?.length ?? 0) > 0
export function unretire(c) {
  if (!canUnretire(c)) return c
  const n = c.seasons.length
  const back = {
    ...c, phase: 'offseason', retired: false, hof: null, logged: false, talks: null, active: null,
    unretired: { year: n + 1, until: n + COMEBACK_SEASONS, age: c.age, season: c.season + 1, logAt: loggedLine(c)?.at ?? null },
    contract: c.contract?.left > 0 ? { ...c.contract, left: Math.min(c.contract.left, COMEBACK_SEASONS) } : c.contract,
    events: [...c.events, { year: c.year + 1, text: `${c.name} comes out of retirement at ${c.age}. Up to ${COMEBACK_SEASONS} more seasons.` }],
    decisions: [...c.decisions, { year: c.year + 1, text: `Came out of retirement (up to ${COMEBACK_SEASONS} more seasons)` }],
  }
  const offers = contractSituation(back, true)
  // his deal still runs: back to his team on it. Else the contract step, with the offers
  return { ...back, offers, fit: fitFor(back), off: { ...(c.off ?? {}), step: offers ? 'contract' : (c.off?.step ?? 'camp'), contract: !!offers || !!c.off?.contract, moves: c.off?.moves ?? [], news: c.off?.news ?? [] } }
}
// where a comeback stands, for the screens: { n, of, done } (n: the season being
// played or coming up; done: its seasons are all played), or null
export function comebackYear(c) {
  if (!c?.unretired) return null
  const played = c.seasons.length - c.unretired.year + 1
  const done = played >= COMEBACK_SEASONS
  return { n: Math.min(COMEBACK_SEASONS, played + (c.phase === 'retired' ? 0 : 1)), played, of: COMEBACK_SEASONS, done }
}

// ── Legacy ───────────────────────────────────────────────────────────────────
export function careerTotals(c) {
  const S = sportOf(c)
  const Ss = c.seasons
  const stats = {}
  for (const s of Ss) for (const [k, v] of Object.entries(s.stats)) { if (S.rateKeys.includes(k) || k === 'gp') continue; stats[k] = (stats[k] ?? 0) + (v ?? 0) }
  const games = Ss.reduce((a, s) => a + (s.stats.gp ?? (s.wins + s.losses - (s.missed ?? 0))), 0)
  if (S.averages) for (const [avg, tot] of Object.entries(S.averages)) stats[avg] = games ? r10((stats[tot] ?? 0) / games) : 0
  // a DB's rating allowed over the career, from the throws at him (the seasons that kept them)
  if (Ss.some(s => s.stats.grade != null)) { const g = Ss.filter(s => s.stats.grade != null), w = g.reduce((a, s) => a + (s.stats.snaps || 1), 0); for (const k of ['grade', 'passGrade', 'runGrade']) stats[k] = r10(g.reduce((a, s) => a + (s.stats[k] ?? 0) * (s.stats.snaps || 1), 0) / w) }
  // (soccer: the match rating over the career, by appearances; the caps and the goals for his country)
  if (S.isSoccer) { const apps = Ss.reduce((a, s) => a + (s.stats.apps ?? 0), 0); stats.avgRating = apps ? Math.round(Ss.reduce((a, s) => a + (s.stats.avgRating ?? 0) * (s.stats.apps ?? 0), 0) / apps * 100) / 100 : 0; stats.xg = r10(stats.xg ?? 0) }
  if (stats.tgtA) stats.rtgA = ratingAllowed(Ss.filter(s => s.stats.tgtA).reduce((a, s) => ({ tgtA: a.tgtA + s.stats.tgtA, cmpA: a.cmpA + (s.stats.cmpA ?? 0), ydsA: a.ydsA + (s.stats.ydsA ?? 0), tdA: a.tdA + (s.stats.tdA ?? 0), ints: a.ints + (s.stats.ints ?? 0) }), { tgtA: 0, cmpA: 0, ydsA: 0, tdA: 0, ints: 0 }))
  // (a kicker's percentage and his longest, over the career)
  if (c.pos === 'k' && stats.fga) { stats.fgPct = r10((stats.fgm ?? 0) / stats.fga * 100); stats.long = Math.max(0, ...Ss.map(s => s.stats.long ?? 0)) }
  return {
    seasons: Ss.length, games, wins: Ss.reduce((a, s) => a + s.wins, 0), losses: Ss.reduce((a, s) => a + s.losses, 0),
    playoffs: Ss.filter(s => s.playoffs).length, rings: Ss.filter(s => s.champion).length, awards: Ss.filter(s => s.award).length, fmvps: c.pos === 'ol' ? 0 : Ss.filter(s => s.fmvp).length, roy: Ss.some(s => s.roy), cpoys: Ss.filter(s => s.cpoy).length, smoys: Ss.filter(s => s.smoy).length,
    // records: the all-time records he holds (one each, however many times he raised his own)
    proBowls: Ss.filter(s => s.proBowl).length, allPros: Ss.filter(s => s.allPro).length, records: new Set(Ss.flatMap(s => s.records ?? [])).size,
    // (basketball: the scoring titles, booked on the season, or read off it for a save from before they were: SPORT.bucket.scoringTitle)
    ...(S.scoringTitle ? { scoring: Ss.filter(s => s.scoring ?? S.scoringTitle(c, s)).length } : {}),
    // (All-Star Saturday's titles: on the resume, and a legacy point each, ASW_LEGACY: the owner, 2026-11-24)
    threeTitles: Ss.filter(s => s.asw?.three?.won).length, dunkTitles: Ss.filter(s => s.asw?.dunk?.won).length,
    // (basketball's full set: the ballots, the teams by tier (an All-NBA season from before the tiers counts in allPros,
    // not in a tier), the nights, and the team's years: the league's best record and the 60- and 70-win seasons, read off
    // the team's record so a save from before them counts its own)
    ...(S.isBucket ? (() => {
      const tw = s => s.from?.teamWins ?? s.wins ?? 0
      return {
        dpoys: Ss.filter(s => s.dpoy).length, mips: Ss.filter(s => s.mip).length, clutches: Ss.filter(s => s.clutch).length,
        allNba1: Ss.filter(s => s.allPro && s.allNbaTier === 1).length, allNba2: Ss.filter(s => s.allPro && s.allNbaTier === 2).length, allNba3: Ss.filter(s => s.allPro && s.allNbaTier === 3).length,
        allDef1: Ss.filter(s => s.allDef === 1).length, allDef2: Ss.filter(s => s.allDef === 2).length,
        asgMvps: Ss.filter(s => s.asgMvp).length, cfmvps: Ss.filter(s => s.cfmvp).length,
        bestRecords: Ss.filter(s => s.bestRecord).length, wins60: Ss.filter(s => tw(s) >= 60).length, wins70: Ss.filter(s => tw(s) >= 70).length,
      }
    })() : {}),
    teams: [...new Set(Ss.map(s => s.team))], stats, earnings: c.earnings,
    // (an old era: the same totals on today's scale, what the legacy's production reads against the greats' resumes)
    ...(Ss.some(s => s.eq) ? { eqStats: Ss.reduce((a, s) => { for (const [k, v] of Object.entries(s.eq?.stats ?? s.stats)) if (typeof v === 'number' && !S.rateKeys.includes(k) && k !== 'gp') a[k] = Math.round(((a[k] ?? 0) + v) * 10) / 10; return a }, {}) } : {}),
    ...(S.x?.totals ? S.x.totals(c) : {}),
  }
}
// One formula for every career, played or real. A resume: seasons, honors (Pro
// Bowls / All-Stars), firsts (All-Pro / All-NBA), awards (the position's award,
// one a season), rings, playoff years, the all-time records held, and the
// career's totals (production, by position: S.legacyProd). The greats' resumes
// are their real ones (data/legacy-resumes.js); a career's is booked season by
// season. Same weights for both.
export const LEGACY_W = { seasons: 2, honors: 6, firsts: 10, awards: 18, rings: 20, playoffs: 3, records: 8 }
// The big awards outweigh piling up: Pro Bowls / All-Stars past the 8th count
// half (twenty Pro Bowls is not Aaron Donald's ten with eight All-Pros and three
// DPOYs), and an award is worth more each time it's won again (three DPOYs say
// more than three times one): football by AWARD_STEPS, the others AWARD_REPEAT
// (or their own awardRepeat) more for every award after the first
export const HONOR_KNEE = 8, AWARD_REPEAT = 10
export const countedHonors = n => Math.min(n, HONOR_KNEE) + Math.max(0, n - HONOR_KNEE) / 2
export function awardPoints(S, pos, n = 0) {
  const steps = S.awardSteps?.[pos]
  if (!steps) return n * (S.awardBase ?? LEGACY_W.awards) + Math.max(0, n - 1) * (S.awardRepeat ?? AWARD_REPEAT)
  let t = 0
  for (let i = 0; i < n; i++) t += steps[Math.min(i, steps.length - 1)]
  return t
}
export function legacyScore(S, pos, r) {
  if (S.x?.legacy) return S.x.legacy(r)
  // (a kicker's seasons, playoff years, rings and records are weighed for a kicker: careerKicker.js K_LEGACY)
  const k = { ...r, honors: countedHonors(r.honors ?? 0), ...(S.firstsKnee ? { firsts: Math.min(r.firsts ?? 0, S.firstsKnee) + Math.max(0, (r.firsts ?? 0) - S.firstsKnee) / 2 } : {}), ...(pos === 'k' ? { records: Math.min(r.records ?? 0, K_LEGACY.recordsMax) } : {}) }
  const wOf = (key, w) => (pos === 'k' ? K_LEGACY[key] ?? w : w)
  return Math.round(Object.entries(LEGACY_W).reduce((sum, [key, w]) => sum + (key === 'awards' ? 0 : (k[key] ?? 0) * wOf(key, w)), 0) + awardPoints(S, pos, r.awards ?? 0) + S.legacyProd(pos, r.stats ?? {}) + (S.legacyPeak?.(pos, r) ?? 0) + (pos === 'ol' ? Math.max(0, (r.firsts ?? 0) - (r.awards ?? 0)) * OL_FIRST_BONUS : 0) + (r.bonus ?? 0))
}
// Money earned is worth a little legacy too: a point every $25M of career
// earnings (contracts and shoe money), never more than 5
export const EARN_LEGACY = { per: 25, max: 5 }
export const earnLegacy = c => Math.min(EARN_LEGACY.max, Math.floor((c.earnings ?? 0) / EARN_LEGACY.per))
// A title at All-Star Saturday (basketball: the 3-Point Contest, the Slam Dunk Contest) is a legacy point, each one
// (ASW_LEGACY, lib/allStarBreak.js: the owner, 2026-11-24). Read off the booked seasons, so a save from before it
// counts its titles too. The night's titles count from the night itself (c.active.asw, until bookSeason moves them
// onto the season and clears it), so the meter moves when he wins, not at the end of the year.
export { ASW_LEGACY }
const aswTonight = c => { const r = c?.active?.asw?.done ? c.active.asw.res ?? {} : {}; return (r.three?.won ? 1 : 0) + (r.dunk?.won ? 1 : 0) }
export const aswLegacy = (c, t = careerTotals(c)) => ((t.threeTitles ?? 0) + (t.dunkTitles ?? 0) + aswTonight(c)) * ASW_LEGACY
// Basketball's smaller awards, a little legacy each, kept minor like All-Star Saturday's (the greats' resumes don't list
// them): Most Improved and Clutch 2, a Conference Finals MVP 2, an All-Defensive team 1, the All-Star Game's MVP 1, the
// league's best record 1. (The Defensive Player of the Year is on the resume: SPORT.bucket.legacyPeak)
export const HOOP_LEGACY = { mips: 2, clutches: 2, cfmvps: 2, allDef1: 1, allDef2: 1, asgMvps: 1, bestRecords: 1 }
export const hoopLegacy = (c, t = careerTotals(c)) => (sportOf(c).isBucket ? Object.entries(HOOP_LEGACY).reduce((n, [k, w]) => n + (t[k] ?? 0) * w, 0) : 0)
// the small extras on top of the resume: camp wins, shoe deals, All-Star Saturday titles and earnings
export const legacyExtras = c => ({ camp: c.legacyCamp ?? 0, shoe: (c.legacyBonus ?? 0) - (c.legacyCamp ?? 0), allStar: aswLegacy(c), awards: hoopLegacy(c), earnings: earnLegacy(c) })
// a career's resume, from its booked seasons (bonus: camp wins, shoe deals, All-Star Saturday titles and
// earnings, the legacy points with no real-career counterpart; all kept minor)
export function resumeOf(c) {
  const t = careerTotals(c)
  if (sportOf(c).x?.resume) return sportOf(c).x.resume(c, t)
  return { seasons: t.seasons, honors: t.proBowls, firsts: t.allPros, awards: t.awards, rings: t.rings, playoffs: t.playoffs, records: t.records, stats: t.eqStats ?? t.stats, fmvps: t.fmvps, scoring: t.scoring ?? 0, dpoys: t.dpoys ?? 0, bonus: (c.legacyBonus ?? 0) + earnLegacy(c) + aswLegacy(c, t) + hoopLegacy(c, t) + twoWayLegacy(c) }
}
// (two-way: the picks and the ones taken back count the way a DB's do, SPORT.nfl.legacyProd)
// (and a season that won a Defensive Player of the Year beside an offensive award: the second trophy is on his resume too,
// worth what a DB's first DPOY is past the one the season already counts)
const TW_SECOND_AWARD = 14
const twoWayLegacy = c => { if (!isTwoWay(c)) return 0; const d = defCareer(c), two = (c.seasons ?? []).filter(s => s.twDpoy && /OPOY|MVP/.test(s.awardName ?? '')).length; return Math.round((d.ints * 1.3 + d.pickSixes * 2 + two * TW_SECOND_AWARD) * 10) / 10 }
export const defCareer = c => { const t = Object.fromEntries(DEF_KEYS.map(k => [k, 0])); for (const s of c.seasons ?? []) for (const k of DEF_KEYS) t[k] += s.def?.[k] ?? 0; return t }
export const LEGACY_TIERS = [[0, 'Starter'], [80, 'Star'], [170, 'Superstar'], [280, 'All-Time Great']]
export function legacyOf(c) {
  const S = sportOf(c)
  const score = legacyScore(S, c.pos, resumeOf(c))
  const tiers = legacyTiers(c)
  const tier = [...tiers].reverse().find(([min]) => score >= min)[1]
  const next = tiers.find(([min]) => score < min)
  const list = allTimeFor(c)
  const rank = list.filter(x => x.score > score).length + 1
  return { score, tier, ranked: rank <= list.length, next: next ? { at: next[0], name: next[1] } : null, rank, of: list.length, above: list.filter(x => x.score > score).slice(-1)[0] ?? null, below: list.find(x => x.score <= score) ?? null }
}
// The legacy that gets a career voted in (hofVote: 80% of the vote, give or take a few points)
export const HOF_LEGACY = 209
// How far along the road to the Hall a career is: Home's HOF banner
export const hofProgress = c => (c?.sport && !sportReady(c.sport) ? (ensureSport(c.sport), 0) : c?.hof?.in ? 100 : Math.max(0, Math.min(99, Math.floor((legacyOf(c).score / HOF_LEGACY) * 100))))
function hofVote(c, L) {
  if (sportOf(c).x?.icon) return sportOf(c).x.icon(c, L)
  const r = seeded(`${c.seed}-hof`)
  // (the Hall has taken four kickers in a hundred years: the voters hold the position against him, and it costs him twelve points)
  const pct = clamp(Math.round(20 + (L.score - 100) * 0.55 + (r() - .5) * 8) - (c.pos === 'k' ? 12 : 0), 2, 99)
  const inn = pct >= 80
  return { in: inn, pct, ballot: inn ? (pct >= 93 ? 'First ballot' : pct >= 86 ? 'Second ballot' : 'Inducted in year 4') : L.score >= 140 ? 'Finalist, not inducted' : 'Not on the ballot' }
}
// The Hall of Fame the way it is really announced: no percentage (Canton's selection committee and Springfield's honors
// committee never publish one), the class it goes in with and the try it took. Football: eligible five full seasons
// after the last one (the last season played in 1983: the class of 1989); basketball the same until the four-year rule
// (2018: the class of 2020 took men whose last season ended in 2016). { head, sub } or null (soccer, or not in)
const HOF_TRY = { 'First ballot': 1, 'Second ballot': 2, 'Inducted in year 4': 4 }
export function hofLine(sport, hof, lastSeason) {
  if (!hof?.in || (sport !== 'nfl' && sport !== 'bucket')) return null
  const n = HOF_TRY[hof.ballot] ?? 1, bucket = sport === 'bucket'
  const end = lastSeason == null ? null : bucket ? lastSeason + 1 : lastSeason
  const first = end == null ? null : bucket ? end + (end >= 2014 ? 4 : 5) : end + 6
  const cls = first == null ? null : first + n - 1
  const tries = bucket ? ['First year eligible', 'Second year eligible', null, 'Fourth year eligible'] : ['First ballot', 'Second year eligible', null, 'Fourth year eligible']
  return { head: cls ? `HALL OF FAME · CLASS OF ${cls}` : 'HALL OF FAME', sub: `${tries[n - 1]} · elected by the ${bucket ? 'Hall\'s honors committee' : 'selection committee'}` }
}
// The greats, scored from their real resumes (data/legacy-resumes.js) with the
// same legacyScore a career gets: where a career lands among them. Records: the
// ones in the game's own record book (seasonFacts.js) that name him as holder.
const words = s => s.toLowerCase().split(/[^a-z0-9']+/).filter(Boolean)
const heldBy = (sport, pos, name) => (RECORDS[sport]?.[pos] ?? []).filter(x => { const h = new Set(words(x.holder)); return words(name).every(w => h.has(w)) }).length
// (Career keeps its own all-time lists, the resumes in data/legacy-resumes.js: the owner, 2026-11-12. The season sim's
// GOAT list is a separate thing and is not read here)
const scored = (sport, pos) => RESUMES[pos].map(r => ({ name: r.name, score: legacyScore(SPORT[sport], pos, { ...r, records: heldBy(sport, pos, r.name) }) }))
const greats = list => list.sort((a, b) => b.score - a.score).map((x, i) => ({ ...x, rank: i + 1 }))
// basketball: one list, the 25 greatest careers at any position
const NBA_GREATS = greats([...scored('bucket', 'guard'), ...scored('bucket', 'big')]).slice(0, 25)
export const ALL_TIME = {
  qb: greats(scored('nfl', 'qb')), rb: greats(scored('nfl', 'rb')), wr: greats(scored('nfl', 'wr')), te: greats(scored('nfl', 'te')), db: greats(scored('nfl', 'db')), dl: greats(scored('nfl', 'dl')), lb: greats(scored('nfl', 'lb')), ol: greats(scored('nfl', 'ol')), k: greats(scored('nfl', 'k')),
  guard: NBA_GREATS,
  big: NBA_GREATS,
}

// The player comp: the real players (today's and all-time) whose grades sit
// closest to this build's, trait by trait. A player listed for several teams counts once.
// (soccer: both pools, every attacker and midfielder in them: Top Divisions is today's, the World Cup's the same men)
const ALL_TIME_POOL = { qb: LEGENDS, rb: RB_LEGENDS, wr: WR_LEGENDS, te: TE_LEGENDS, db: DB_LEGENDS, dl: DL_LEGENDS, lb: LB_LEGENDS, ol: OL_LEGENDS, k: K_LEGENDS, guard: NBA_ALLTIME_GUARD_PLAYERS, big: NBA_ALLTIME_BIG_PLAYERS }
// prime: as he was before age and injuries took their grades (the career summary: no one's "built like" his 38-year-old legs)
// The year a great's career began: the earliest year on his lines in the legends files ("1956–72"), else unknown.
const DEBUT = {}
function debutOf(sport, name) {
  const k = sport === 'bucket' ? 'bucket' : 'nfl'
  if (!DEBUT[k]) { DEBUT[k] = new Map(); for (const g of k === 'bucket' ? ['guard', 'big'] : ['qb', 'rb', 'wr', 'te', 'db', 'dl', 'lb', 'ol', 'k']) for (const p of ALL_TIME_POOL[g] ?? []) { const y = Number(/(1[89]\d\d|20\d\d)/.exec(String(p.years ?? ''))?.[1]); if (y && (!DEBUT[k].has(p.name) || y < DEBUT[k].get(p.name))) DEBUT[k].set(p.name, y) } }
  return DEBUT[k].get(name) ?? null
}
const LASTY = {}
function lastYearOf(sport, name) {
  const k = sport === 'bucket' ? 'bucket' : 'nfl'
  if (!LASTY[k]) { LASTY[k] = new Map(); for (const g of k === 'bucket' ? ['guard', 'big'] : ['qb', 'rb', 'wr', 'te', 'db', 'dl', 'lb', 'ol', 'k']) for (const p of ALL_TIME_POOL[g] ?? []) { let last = 0; for (const m of String(p.years ?? '').matchAll(/\b(1[89]\d\d|20\d\d)(?:\s*[-–]\s*(\d{2,4}|present|now))?/gi)) { const a = Number(m[1]), b = m[2] ? (/^\d{2}$/.test(m[2]) ? Number(m[1].slice(0, 2) + m[2]) + (Number(m[2]) < a % 100 ? 100 : 0) : /^\d{4}$/.test(m[2]) ? Number(m[2]) : 9999) : a; last = Math.max(last, a, b) } if (last && last > (LASTY[k].get(p.name) ?? 0)) LASTY[k].set(p.name, last) } }
  return LASTY[k].get(name) ?? null
}
// The all-time list a career is ranked on. Today: all of it. An old era: only the men whose careers had begun before
// the career's current year (a résumé as of then can't be known, so a man is on it whole or not at all; more appear
// as the seasons pass), ranked again among themselves.
const BOARD = new Map()
export function allTimeFor(c) {
  const list = ALL_TIME[c?.pos] ?? [], E = oldEra(c)
  if (!E) return list
  const id = `${c.sport}|${c.pos}|${E.year}`
  // (a great in mid-career that season counts what he had done BY then: his final score by the share of his career
  // behind him, the files' `years`; a man whose career was over ranks in full. Jerry Rice in 1998 is fourteen
  // seasons of twenty, not the whole of it; Marvin Harrison two of thirteen)
  if (!BOARD.has(id)) BOARD.set(id, list.map(x => {
    const from = debutOf(c.sport, x.name), to = lastYearOf(c.sport, x.name)
    if (from == null || from >= E.year) return null
    const share = to == null || to < E.year ? 1 : clamp((E.year - from) / Math.max(1, to - from + 1), 0, 1)
    return share >= 1 ? x : { ...x, score: Math.round(x.score * share), partial: true }
  }).filter(Boolean).sort((a, b) => b.score - a.score).map((x, i) => ({ ...x, rank: i + 1 })))
  return BOARD.get(id)
}
export function compsFor(c, n = 5, prime = false) {
  const S = sportOf(c)
  const best = new Map()
  const valOf = t => { const ch = c.build[t]; return Math.min(11, (ch?.val ?? 5) + (prime ? ch?.faded ?? 0 : 0)) }
  const consider = (p, era) => {
    if (!p?.attrs || !p.name) return
    // (an edge plays like edges, a tackle like tackles)
    if (c.pos === 'dl' && p.subpos !== dlSpot(c)) return
    if (c.pos === 'ol' && olGroup(p.pos ?? p.subpos) !== olGroup(olSpot(c))) return   // (a tackle like tackles, a guard like guards)
    // (null: a pitch a baseball pitcher doesn't throw, not a gap in the data: it doesn't count against him)
    let d = 0, k = 0, none = 0
    for (const t of c.types) { const v = p.attrs[t]; if (v === null) { none++; continue } if (v == null) continue; d += Math.abs(valOf(t) - v); k++ }
    if (!k || k + none < c.types.length - 1) return
    const dist = d / k
    const prev = best.get(p.name)
    if (!prev || dist < prev.dist || (dist === prev.dist && era === 'current' && prev.era !== 'current')) best.set(p.name, { name: p.name, team: p.team, number: p.number ?? null, years: p.years ?? null, era, dist, attrs: p.attrs, photo: p.headshot ? nflHeadshot(p.headshot) : S.photo(p.name) })
  }
  // (soccer: a man in both pools is shown at his club, not his country: Saibari 'TODAY · MAR' read as Marseille)
  for (const p of (S.x?.compPool ?? S.pool[c.pos]) ?? []) consider(p, 'current')
  // (an old era: only a great whose career had begun by now. Nobody is "built like" a man who hasn't played yet)
  const by = oldEra(c)?.year ?? null
  for (const p of ALL_TIME_POOL[c.pos] ?? []) if (by == null || (debutOf(c.sport, p.name) ?? 9999) < by) consider(p, S.x?.compPool ? 'current' : 'all-time')
  return [...best.values()].sort((a, b) => a.dist - b.dist).slice(0, n).map(x => ({ ...x, match: Math.max(0, Math.round(100 - x.dist * 9)) }))
}

// The card: everything a share needs
export function careerCard(c) {
  const S = sportOf(c)
  const t = careerTotals(c), L = legacyOf(c)
  const head = HEADLINE_STATS[c.pos].map(k => [STAT_LABEL[k], fmtStat(t.stats[k])])
  return { name: c.name, pos: S.isSoccer ? 'STRIKER' : S.isBucket ? (c.pos === 'guard' ? 'GUARD' : 'BIG') : POS_LABEL[c.pos], years: c.seasons.length ? `${c.seasons[0].season}–${c.seasons[c.seasons.length - 1].season}` : '', teams: t.teams, head, rings: t.rings, awards: t.awards, awardName: AWARD_NAME[c.pos], proBowls: t.proBowls, honorName: S.honors, allPros: t.allPros, legacy: L, hof: c.hof, draft: c.draft.pick, earnings: t.earnings, site: S.site ?? (S.isSoccer ? 'build-a-player.com/soccer' : S.isBucket ? 'build-a-player.com/bucket' : 'build-a-player.com') }
}

// ── Sports that load on their own (soccer: lib/careerSoccer.js) ──────────────
// A football or basketball career never downloads them: soccer's rules, data and engine arrive with
// ensureSport('soccer') (the soccer app, the Career screens and Home's career card ask for it), and the
// module registers itself here: SPORT.soccer, its lookups, its greats, its offseason and interview banks.
const NAMERS = {}
const LOADERS = { soccer: () => import('./careerSoccer.js'), baseball: () => import('./careerBaseball.js') }
// A sport's team lore (lib/careerPress.js: what each team's writers ask him) is its own download, one a sport, so a
// football career never fetches the NBA's or soccer's. The Career screens ask for it and wait (AppCareer useSport);
// soccer's also starts whenever its engine registers. Until it is in, and if it never arrives, the questions are
// the generic ones and there is no press conference: nothing else depends on it.
const LORE_LOADERS = {
  nfl: () => import('../data/team-lore-nfl.js').then(m => registerLore('nfl', m.NFL_LORE, { titles: m.NFL_TITLES })),
  bucket: () => import('../data/team-lore-nba.js').then(m => registerLore('bucket', m.NBA_LORE)),
  soccer: () => import('../data/team-lore-soccer.js').then(m => registerLore('soccer', m.SOCCER_LORE, { leagues: m.LEAGUE_LORE })),
}
const loreLoading = {}, loreTried = {}
export const ensureLore = id => (!LORE_LOADERS[id] || hasLore(id) ? Promise.resolve() : (loreLoading[id] ??= LORE_LOADERS[id]().catch(() => {}).then(() => { loreTried[id] = true })))
// in, or tried and not coming (offline): the screens stop waiting either way
export const loreReady = id => !LORE_LOADERS[id] || hasLore(id) || !!loreTried[id]
const loading = {}
export const sportReady = id => !!SPORT[id] || !LOADERS[id]
export const ensureSport = id => (sportReady(id) ? ensureLore(id).then(() => SPORT[id] ?? null) : (loading[id] ??= Promise.all([LOADERS[id](), ensureLore(id)]).then(() => SPORT[id])))
export const legacyTiers = c => sportOf(c).tiers ?? LEGACY_TIERS
export function registerSport(id, S, { resumes = {}, events = null, interviews = null, comps = {}, namers = {} } = {}) {
  SPORT[id] = S
  ensureLore(id)
  for (const [obj, k] of [[POS_LABEL, 'label'], [POS_NAME, 'posName'], [POS_TYPES, 'types'], [POS_ATTR, 'attr'], [AWARD_NAME, 'awardName'], [STARTERS, 'starters'], [HEADLINE_STATS, 'headline'], [EXTRA_STATS, 'extra']]) Object.assign(obj, S[k] ?? {})
  Object.assign(RESUMES, resumes)
  for (const pos of Object.keys(resumes)) ALL_TIME[pos] = greats(scored(id, pos))
  Object.assign(ALL_TIME_POOL, comps)
  Object.assign(NAMERS, namers)
  if (events) EVENTS[id] = events
  if (interviews) INTERVIEWS[id] = interviews
  // (a registered sport's own ages at the end, shirt numbers and face rating: baseball's, lib/careerBaseball.js)
  Object.assign(RETIRE_AT, S.retireAt ?? {}); Object.assign(CAST_NUM, S.castNum ?? {}); Object.assign(FACE_RATING, S.face ?? {}); Object.assign(STAT_LABEL, S.statLabel ?? {})
}
// the engine's pieces a registered sport builds on
eraSetup({ SPORT, BIRTH, FIRST_SEASON, legends: { nfl: ['qb', 'rb', 'wr', 'te', 'db', 'dl', 'lb', 'ol', 'k'].flatMap(g => ALL_TIME_POOL[g] ?? []), bucket: [...NBA_ALLTIME_GUARD_PLAYERS, ...NBA_ALLTIME_BIG_PLAYERS] }, headshot: nflHeadshot, fullNames: () => fullNames() })
// ── AN OLD ERA'S VOICE ────────────────────────────────────────────────────────
// The cards, the feed, the questions and the labels are written in today's football and basketball. An old era's
// career reads every one of them through lib/era.js eraSay (the words of that season), here, in one place: each
// function below that hands a career back (or [career, …]) hands it back voiced, and the few that hand a screen its
// text do the same. Today's careers and imported leagues pass straight through (no era: the same object).
const VOICE_C = ['events', 'decisions', 'aging', 'off', 'offers', 'talks', 'specialty', 'hof', 'fit']
const VOICE_A = ['moment', 'feed', 'injury', 'benched', 'deadline', 'jan', 'hot']
const VOICE_SNAP = ['headlines', 'milestones', 'moments', 'records', 'beats', 'notes', 'story']
const VOICE_SEASON = ['milestones', 'records', 'story', 'notes', 'awardName']
function voice(c) {
  if (!c || typeof c !== 'object' || !c.era || !oldEra(c)) return c
  const S = sportOf(c), say = x => eraSayAll(S, x)
  let out = c
  const set = (k, v) => { if (v !== out[k]) out = { ...out, [k]: v } }
  for (const k of VOICE_C) if (c[k] != null) set(k, say(c[k]))
  if (c.draft) { const d = c.draft; let nd = d; for (const k of ['combine', 'interviews', 'rooms', 'picks']) if (d[k] != null) { const v = say(d[k]); if (v !== d[k]) nd = { ...nd, [k]: v } } set('draft', nd) }
  if (c.active) {
    const a = c.active; let na = a
    for (const k of VOICE_A) if (a[k] != null) { const v = say(a[k]); if (v !== a[k]) na = { ...na, [k]: v } }
    if (a.po?.rounds) { const rounds = a.po.rounds.map(x => (x.swing ? { ...x, swing: say(x.swing), ...(x.moment ? { moment: say(x.moment) } : {}) } : x)), line = (a.po.line ?? []).map(x => (x.swing ? { ...x, swing: say(x.swing), ...(x.moment ? { moment: say(x.moment) } : {}) } : x)); if (rounds.some((x, i) => x.swing !== a.po.rounds[i].swing) || line.some((x, i) => x.swing !== a.po.line[i].swing)) na = { ...na, po: { ...a.po, rounds, line } } }
    if (a.final?.story) { const st = say(a.final.story); if (st !== a.final.story) na = { ...na, final: { ...a.final, story: st } } }
    if (a.snap) { let ns = a.snap; for (const k of VOICE_SNAP) if (a.snap[k] != null) { const v = say(a.snap[k]); if (v !== a.snap[k]) ns = { ...ns, [k]: v } } if (ns !== a.snap) na = { ...na, snap: ns } }
    set('active', na)
  }
  const n = c.seasons?.length ?? 0
  if (n) { const s0 = c.seasons[n - 1]; let s1 = s0; for (const k of VOICE_SEASON) if (s0[k] != null) { const v = say(s0[k]); if (v !== s0[k]) s1 = { ...s1, [k]: v } } if (s1 !== s0) set('seasons', [...c.seasons.slice(0, -1), s1]) }
  return out
}
const voiced = fn => function (...args) { const out = fn.apply(this, args); return Array.isArray(out) ? (out[0]?.era ? [voice(out[0]), ...out.slice(1)] : out) : voice(out) }
// a screen's own text for a career (a label, a line): the words of the day
export const eraWords = (c, x) => (c?.era && oldEra(c) ? eraSayAll(sportOf(c), x) : x)
const worded = fn => function (c, ...rest) { const out = fn.call(this, c, ...rest); return c?.era ? eraWords(c, out) : out }
/* eslint-disable no-func-assign */
newCareer = voiced(newCareer); skipCombine = voiced(skipCombine); recordCombine = voiced(recordCombine); setupInterviews = voiced(setupInterviews); answerInterview = voiced(answerInterview); runDraft = voiced(runDraft)
answerPress = voiced(answerPress); answerSpotMove = voiced(answerSpotMove); startSeason = voiced(startSeason); advanceWeek = voiced(advanceWeek); chooseMoment = voiced(chooseMoment); hotHand = voiced(hotHand)
byeRest = voiced(byeRest); byeTrain = voiced(byeTrain); breakRest = voiced(breakRest); breakTrain = voiced(breakTrain); januaryStay = voiced(januaryStay); januaryMove = voiced(januaryMove); resolveInjury = voiced(resolveInjury)
finishRegular = voiced(finishRegular); playoffRound = voiced(playoffRound); bookSeason = voiced(bookSeason); campDrill = voiced(campDrill); spendDev = voiced(spendDev); bodyWork = voiced(bodyWork); vetWork = voiced(vetWork)
signOffer = voiced(signOffer); openTalks = voiced(openTalks); ask = voiced(ask); demandTrade = voiced(demandTrade); deadlineTrade = voiced(deadlineTrade); nextSeason = voiced(nextSeason); retire = voiced(retire); unretire = voiced(unretire)
pressFor = worded(pressFor); pressSaid = worded(pressSaid); specialtyNote = worded(specialtyNote); ladderNote = worded(ladderNote); draftCall = worded(draftCall); stockText = worded(stockText)
depthChart = (dc => function (c, ...rest) { const out = dc.call(this, c, ...rest); return c?.era && out?.label ? { ...out, label: eraWords(c, out.label) } : out })(depthChart)
/* eslint-enable no-func-assign */
export const CAREER_X = { rosterOf, keepRoster, rosterYrs, outOf, marketValue, LAST_PLAY, strength, goalMet, buildOf, avgOvr, byOvr, clamp, r10, FIRST_SEASON, fitFor, nickOf, hashN, rosterFor, ageOf }
