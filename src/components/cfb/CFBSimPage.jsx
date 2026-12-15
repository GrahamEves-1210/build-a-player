import { useEffect, useMemo, useState } from 'react'
import { noPhotoName } from '../../lib/noPhoto'
import { NameTag } from '../app/NameTag'
import { SeasonRewards } from '../app/AppSeason'
import { useDirectedReveal } from '../app/AppSeasonPlus'
import { SeasonShareSheet } from '../app/SeasonShare'
import { Pulse } from '../simFlow'
import { offDefGrade } from '../simParts'
import QBAvatar from '../QBAvatar'
import QBFigureOverlay from '../QBFigureOverlay'
import RBFigureOverlay from '../RBFigureOverlay'
import WRFigureOverlay from '../WRFigureOverlay'
import DLFigureOverlay from '../DLFigureOverlay'
import DBFigureOverlay from '../DBFigureOverlay'
import LBFigureOverlay from '../LBFigureOverlay'
import OLFigureOverlay from '../OLFigureOverlay'
import FootballLive from '../sim/FootballLive'
import { SimGrid, ActionBar, PrimaryButton, Working, OvrPlate, BuildRows, SectionHead, RecordHero, PulseFrame, Ticker, MilestoneList, WeekStrip, GameList, LeadersList, PlayoffPath, EndCard, StoryList } from '../sim/SimKit'
import { CollegeFrame, CollegePre, PollChart, SeasonLine, CollegeSchedule, KeyGames, LogTable, ConfTable, MatchCard, Bracket, runSteps, useRun, SelectionHero, FieldList, Top25, VoteCeremony, HonorList, DraftStock, CollegeFinal, reduced, ordinal } from '../sim/College'
import { valToGrade, olGradeOf } from '../../utils/simulation'
import { createDirector, registerDirector } from '../../lib/seasonDirector'
import { useTapGuard } from '../../lib/tapGuard'
import { useRailOn } from '../../lib/ads'
import { IS_APP } from '../../lib/platform'
import { sfx } from '../../lib/juice'
import { cfbLogo, cfbLogoDark, CFB_POS, SPOT_LABEL, pickOf, projText } from './cfbShared'

// ── College Football: the season ────────────────────────────────────────────
// A college season, a page a stage, on the sim kit (components/sim: SimKit.jsx, the college pieces in College.jsx) in
// the NCAA blue. What's on each page is college football's own: the schedule with logos and rankings, the AP poll
// week by week, the key games, his box-score game log, the conference standings, Selection Day, the bracket, the
// Heisman ceremony and the awards, a scouting report for the draft.
//   pre     PRE-SEASON: the nameplate, SIMULATE SEASON, the figure in school colours, the build
//   reg     REGULAR SEASON: live, week by week (record, pulse, wire, milestones, weeks, the schedule, the AP poll),
//           then his season line, the FBS leaders, the key games and his game log
//   ccg     CONFERENCE CHAMPIONSHIP: his title game live; the conference's game is only a result when he's not in
//           it (nobody watches someone else's title game). No page for the Independents: they play none
//   sel     SELECTION DAY: where he landed, the 12-team field, the committee's final top 25
//   post    THE PLAYOFF or THE BOWL: the round path, each of his games live (football's score bug, speed and skip),
//           the end of the road, the bracket
//   awards  THE HEISMAN: the ceremony (the finalists, the ballots counted, the winner), then the season's awards
//   draft   DRAFT STOCK: a scouting report (the projection in rounds and picks, the round track, his rank at the
//           position and on the big board, what scouts like and question, the position's board)
//   final   FINAL REPORT: the result first and the way on, then his season line, the postseason, the AP poll through
//           the final one, his full game log, the best game, the story; the honours, the rewards and the build beside
// The player is the username (or Guest), never "you". Reduce Motion: no live reveal, no live games, no count.
// (reads runCFBSimulation's result, utils/cfbSimulation.js: football's keys plus result.cfb. view() gathers it)

const n = v => (v == null || Number.isNaN(+v) ? '–' : Math.round(+v).toLocaleString())
const f1 = v => (v == null || Number.isNaN(+v) ? '–' : (+v).toFixed(1))
const POS_AWARD = { qb: ['daveyOBrien'], wr: ['biletnikoff'], rb: ['doakWalker'], te: ['mackey'], ol: ['outland'] }
// (a defender's: the best defender's two, then his spot's own; the Outland is a tackle's, the Hendricks an end's, the Thorpe a back's,
// the Butkus a linebacker's)
const DEF_AWARDS = { edge: ['bednarik', 'nagurski', 'hendricks'], dt: ['bednarik', 'nagurski', 'outland'], cb: ['bednarik', 'nagurski', 'thorpe'], s: ['bednarik', 'nagurski', 'thorpe'], lb: ['bednarik', 'nagurski', 'butkus'] }
const posAwards = (pos, sub) => (sub && isDef(pos) ? DEF_AWARDS[sub] : POS_AWARD[pos]) ?? []
// (two-way WR/DB: the receiver's award, then the corner's: the Thorpe first, then the best defender's two)
const awardsOf = (v, pos) => (v.twoWay ? [...POS_AWARD.wr, 'thorpe', 'bednarik', 'nagurski'] : posAwards(pos, v.c.user?.sub))
const POS_GROUP = { qb: 'Quarterbacks', rb: 'Running backs', wr: 'Wide receivers', te: 'Tight ends', ol: 'Offensive linemen', dl: 'Defensive linemen', lb: 'Linebackers', db: 'Defensive backs' }
const POS_LONG = { qb: 'Quarterback', rb: 'Running Back', wr: 'Wide Receiver', te: 'Tight End', ol: 'Offensive Line', dl: 'Defensive Line', lb: 'Linebacker', db: 'Defensive Back' }
const isDef = pos => pos === 'dl' || pos === 'db' || pos === 'lb'
// half sacks print as halves (1.5), everything else as a whole number
const h = v => (v == null || Number.isNaN(+v) ? '–' : Number.isInteger(+v) ? (+v).toLocaleString() : (+v).toFixed(1))

// The regular season plays out on football's season director (lib/seasonDirector.js), the season exactly as
// simulated (locked: the polls, the Playoff and the awards come from these games). College's own: no NFL record
// chase, no "clinched a playoff berth" (six wins is a bowl, the committee picks the twelve), the nickname in the headlines
const CFB_COUNTS = {
  qb: { seasonPassYds: 'passYds', seasonTDs: 'tds', seasonINTs: 'ints', seasonRushYds: 'rushYds', seasonRushTDs: 'rushTDs', seasonSacks: 'sacks' },
  rb: { seasonRushYds: 'rushYds', seasonRushTDs: 'rushTDs', seasonCarries: 'carries', seasonRecYds: 'recYds', seasonRecTDs: 'recTDs', seasonRecs: 'recs', seasonFumbles: 'fumbles' },
  wr: { seasonRecs: 'rec', seasonRecYds: 'recYds', seasonRecTDs: 'recTDs', seasonTargets: 'targets' },
  te: { seasonRecs: 'rec', seasonRecYds: 'recYds', seasonRecTDs: 'recTDs', seasonTargets: 'targets' },
  // (a defender's games reach the director with the NFL names beside the college box score's: dirGame below)
  dl: { seasonSacks: 'sacks', seasonTFL: 'tfl', seasonTackles: 'tackles', seasonQBHits: 'qbHits', seasonFF: 'ff', seasonFR: 'fr', seasonPBUs: 'pbus' },
  db: { seasonINTs: 'ints', seasonPBUs: 'pbus', seasonTackles: 'tackles', seasonTFL: 'tfl', seasonFF: 'ff', seasonPickSixes: 'pickSixes' },
  lb: { seasonTackles: 'tackles', seasonTFL: 'tfl', seasonSacks: 'sacks', seasonINTs: 'ints', seasonPBUs: 'pbus', seasonFF: 'ff', seasonFR: 'fr', seasonPickSixes: 'pickSixes' },
  ol: { seasonPressures: 'pressures', seasonSacksAllowed: 'sacks', seasonPenalties: 'penalties', seasonPancakes: 'pancakes' },
}
// the director's headlines and milestones read football's game keys (lib/seasonDirector.js BIG_GAME, GAME_LINE,
// seasonFacts MILESTONES): a defender's college line carries them too, for the director only (pbus there is his
// passes defended, the count a milestone names)
const dirGame = (pos, g) => (pos === 'ol' ? { ...g, pancakes: g.pnk ?? 0, sacks: g.sk ?? 0, pressures: g.prs ?? 0, penalties: g.pen ?? 0 } : isDef(pos) ? { ...g, sacks: g.sck ?? 0, tackles: g.tk ?? 0, qbHits: g.qbh ?? 0, pbus: g.pd ?? 0, ints: g.int ?? 0, pickSixes: g.int ? g.td ?? 0 : 0, safeties: 0 } : g)
registerDirector('cfb', { counts: CFB_COUNTS, lines: { clinch: 99, out: -99 }, nick: t => t?.mascot ?? t?.school ?? t?.name, totals: () => {} })
const weekNo = label => (/^pre/i.test(label) ? 0 : /^final/i.test(label) ? 99 : Number(String(label).replace(/\D+/g, '')) || 0)
const pollShort = label => (/^pre/i.test(label) ? 'PRE' : /^final/i.test(label) ? 'FINAL' : `W${weekNo(label)}`)
const isCfp = g => !!g.round && g.round !== 'Bowl' && g.round !== 'Conference Championship'
const yardsOf = (g, pos) => (pos === 'ol' ? (g.pnk ?? 0) * 1.5 - (g.sk ?? 0) * 4 - (g.prs ?? 0) * 1.2 - (g.pen ?? 0) * 2 : pos === 'qb' ? (g.passYds ?? 0) + (g.rushYds ?? 0) : pos === 'rb' ? (g.rushYds ?? 0) + (g.recYds ?? 0) : isDef(pos) ? defScore(g) : (g.recYds ?? 0))
// a defender's day, as a coordinator grades the tape: the sacks and the takeaways first
const defScore = g => (g.sck ?? 0) * 5 + (g.int ?? 0) * 5 + (g.td ?? 0) * 7 + (g.ff ?? 0) * 3.5 + (g.fr ?? 0) * 2 + (g.tfl ?? 0) * 1.2 + (g.qbh ?? 0) * 0.6 + Math.max(0, (g.pd ?? 0) - (g.int ?? 0)) * 1.2 + (g.tk ?? 0) * 0.3

// the result, in the shape these pages draw
function view(r, teams) {
  const c = r.cfb ?? {}
  const team = r.team ?? {}
  const T = short => teams[short] ?? { short, name: short, school: short }
  const school = short => T(short).school ?? T(short).name ?? short
  const conf = c.conf ?? null
  const reg = (r.games ?? []).map(g => ({ ...g, post: false }))
  const post = (c.postseason ?? []).map(g => ({ ...g, post: true }))
  const ccg = post.find(g => g.round === 'Conference Championship') ?? null
  const after = post.filter(g => g !== ccg)
  const ranks = (c.apPath ?? []).map(p => ({ label: p.label, ap: p.rank ?? null, rec: p.rec }))
  const finalRank = ranks.length ? ranks[ranks.length - 1].ap : null
  const cfpGames = after.filter(isCfp)
  const lastCfp = cfpGames[cfpGames.length - 1]
  const champs = !!r.champion
  const rec = gs => `${gs.filter(g => g.won).length}-${gs.filter(g => !g.won).length}`
  // the season's one line: the banner on the final report
  const headline = champs ? 'National Champions'
    : c.cfpSeed ? (lastCfp?.round === 'National Championship' ? 'Lost the National Championship' : `Out in the CFP ${lastCfp?.round ?? 'First Round'}`)
    : c.bowl ? `${c.bowl.won ? 'Won' : 'Lost'} the ${c.bowl.bowl ?? c.bowl.label}`
    : 'No Bowl'
  return { c, team, T, school, conf, reg, post, ccg, after, ranks, finalRank, champs, headline, rec, record: c.record?.final ?? `${r.wins}-${r.losses}`, logo: cfbLogoDark, logoLight: cfbLogo, twoWay: !!r.twoWay }
}

// a defender's box score line: "2 sacks, 6 tackles, 2.5 TFL, FF" (a quiet day: his tackles)
const defLine = g => {
  const bits = [g.sck ? `${h(g.sck)} sack${g.sck === 1 ? '' : 's'}` : null, g.int ? `${g.int} INT${g.td ? `, ${g.td} TD` : ''}` : null, `${g.tk} tackle${g.tk === 1 ? '' : 's'}`,
    g.tfl && g.tfl > (g.sck ?? 0) ? `${h(g.tfl)} TFL` : null, (g.pd ?? 0) - (g.int ?? 0) > 0 ? `${g.pd - g.int} PBU` : null, g.ff ? `${g.ff > 1 ? `${g.ff} ` : ''}FF` : null, g.fr ? 'FR' : null, !g.int && g.td ? 'TD' : null]
  return bits.filter(Boolean).join(', ')
}
export const gameLine = (g, pos) => {
  if (pos === 'qb' && g.att === 0 && !g.rushAtt) return 'Did not play'
  if ((pos === 'wr' || pos === 'te') && g.targets === 0) return 'No targets'
  if (isDef(pos)) return g.tk != null ? defLine(g) : ''
  // (a lineman's day: what he gave up, then what he finished)
  if (pos === 'ol') return g.prs != null ? [g.sk ? `${g.sk} sack${g.sk === 1 ? '' : 's'} allowed` : 'No sacks allowed', `${g.prs} pressure${g.prs === 1 ? '' : 's'}`, g.pnk ? `${g.pnk} pancake${g.pnk === 1 ? '' : 's'}` : null, g.pen ? `${g.pen} flag${g.pen === 1 ? '' : 's'}` : null].filter(Boolean).join(', ') : ''
  if (pos === 'qb') return g.att != null ? `${g.comp}/${g.att}, ${n(g.passYds)} yds, ${g.tds ?? 0} TD${g.ints ? `, ${g.ints} INT` : ''}${g.rushTDs ? ` · ${g.rushTDs} rush TD` : ''}` : ''
  if (pos === 'rb') return g.carries != null ? `${g.carries} car, ${n(g.rushYds)} yds, ${(g.rushTDs ?? 0) + (g.recTDs ?? 0)} TD${g.recYds ? ` · ${n(g.recYds)} rec yds` : ''}` : ''
  return g.rec != null ? `${g.rec} rec, ${n(g.recYds)} yds${g.recTDs ? `, ${g.recTDs} TD` : ''}` : ''
}
// a postseason game's name: the title game, the CFP round (and its bowl), the bowl
const roundName = (g, v) => (g.round === 'Conference Championship' ? (g.title ?? `${v.conf?.short ?? 'Conference'} Championship`)
  : g.round === 'National Championship' ? 'CFP National Championship'
  : isCfp(g) ? `CFP ${g.round}${g.bowl ? ` · ${g.bowl}` : ''}`
  : (g.bowl ?? g.label ?? 'Bowl'))
// a postseason game's tag in a schedule row (the row's first column is narrow: the round in a word)
const postWhen = g => (g.round === 'Conference Championship' ? 'CCG' : g.round === 'National Championship' ? 'TITLE' : isCfp(g) ? ({ 'First Round': 'CFP R1', Quarterfinal: 'CFP QF', Semifinal: 'CFP SF' })[g.round] ?? 'CFP' : 'BOWL')
const otTag = g => (g.ot ? ` ${g.ot > 1 ? `${g.ot}OT` : 'OT'}` : '')
const vsOf = g => (g.neutral ? 'vs' : g.home ? 'vs' : '@')

// a game as the kit's schedule row: the week and date, the opponent's logo, his ranking, the score, his line
const gameRow = (g, v, pos, i) => ({
  key: `${g.post ? 'p' : 'r'}${i}`,
  when: g.post ? postWhen(g) : <>WK {weekNo(g.meta?.label ?? g.wk)}{g.meta?.date ? <small>{g.meta.date}</small> : null}</>,
  logo: v.logo(g.oppShort), vs: vsOf(g),
  opp: <>{(g.meta?.oppRank ?? (g.post ? g.oppSeed : null)) ? <em>{g.meta?.oppRank ?? g.oppSeed}</em> : null}{v.school(g.oppShort) !== g.oppShort ? v.school(g.oppShort) : g.opponent}</>,
  tag: !g.post && g.confGame ? 'CONF' : g.neutral ? 'N' : null,
  result: g.won ? 'W' : 'L', score: `${g.mySc}–${g.oppSc}${otTag(g)}`, line: gameLine(g, pos),
})
const upRow = (g, v, i) => ({
  key: `u${i}`, when: <>WK {weekNo(g.meta?.label ?? g.wk)}{g.meta?.date ? <small>{g.meta.date}</small> : null}</>,
  logo: v.logo(g.oppShort), vs: vsOf(g), opp: v.school(g.oppShort) !== g.oppShort ? v.school(g.oppShort) : g.opponent,
  result: null, upcoming: '', line: g.confGame ? `${v.conf?.short ?? 'Conference'} game` : g.fcs ? 'FCS opponent' : 'Non-conference',
})

// ── his season, as the graphic puts it up: five numbers ──
// the season line in the stat block's caps headers (GP first, then the position's numbers, the headline stat first)
function statLine(t, pos) {
  if (!t) return []
  const gp = ['GP', n(t.games?.length ?? t.gp)]
  if (pos === 'qb') return [gp, ['YDS', n(t.seasonPassYds)], ['TD', n(t.seasonTDs)], ['INT', n(t.seasonINTs)], ['CMP%', f1(t.seasonCompPct)], ['RUSH', n(t.seasonRushYds)]]
  if (pos === 'rb') return [gp, ['YDS', n(t.seasonRushYds)], ['TD', n((t.seasonRushTDs ?? 0) + (t.seasonRecTDs ?? 0))], ['YPC', f1(t.seasonYPC)], ['REC', n(t.seasonRecs)], ['REC YDS', n(t.seasonRecYds)]]
  if (pos === 'dl') return [gp, ['SCK', h(t.seasonSacks)], ['TFL', h(t.seasonTFL)], ['TKL', n(t.seasonTackles)], ['HURR', n(t.seasonQBHits)], ['FF', n(t.seasonFF)]]
  if (pos === 'db') return [gp, ['INT', n(t.seasonINTs)], ['PD', n(t.seasonPD)], ['TKL', n(t.seasonTackles)], ['TFL', h(t.seasonTFL)], ['FF', n(t.seasonFF)]]
  if (pos === 'lb') return [gp, ['TKL', n(t.seasonTackles)], ['TFL', h(t.seasonTFL)], ['SCK', h(t.seasonSacks)], ['INT', n(t.seasonINTs)], ['PD', n(t.seasonPD)]]
  if (pos === 'ol') return [gp, ['GRADE', n(t.seasonGrade)], ['SACKS', n(t.seasonSacksAllowed)], ['PRESS', n(t.seasonPressures)], ['PNK', n(t.seasonPancakes)], ['FLAGS', n(t.seasonPenalties)]]
  return [gp, ['REC', n(t.seasonRecs)], ['YDS', n(t.seasonRecYds)], ['TD', n(t.seasonRecTDs)], ['YPR', f1(t.seasonYPR)], ['LNG', n(t.seasonLong)]]
}

// ── the games that made the regular season: the biggest win, the one that got away, his best day ──
function keyCards(games, v, pos) {
  const wins = games.filter(g => g.won), losses = games.filter(g => !g.won)
  const big = wins.filter(g => g.meta?.oppRank).sort((a, b) => a.meta.oppRank - b.meta.oppRank)[0] ?? wins.slice().sort((a, b) => (b.mySc - b.oppSc) - (a.mySc - a.oppSc))[0]
  const tough = losses.slice().sort((a, b) => (a.oppSc - a.mySc) - (b.oppSc - b.mySc))[0]
  const best = games.slice().sort((a, b) => yardsOf(b, pos) - yardsOf(a, pos)).find(g => g !== big && g !== tough)
  return [
    big && { k: 'Biggest win', g: big },
    tough && { k: tough.oppSc - tough.mySc <= 7 ? 'One that got away' : 'Toughest loss', g: tough },
    best && { k: 'Best game', g: best },
  ].filter(Boolean).map(x => ({ ...x, when: `Wk ${weekNo(x.g.meta?.label ?? x.g.wk)}`, opp: <>{x.g.meta?.oppRank ? <em>{x.g.meta.oppRank}</em> : null}{v.school(x.g.oppShort)}</>, line: gameLine(x.g, pos) }))
}

// his line through the games played so far, in the season* keys statLine and BoxLog read (the regular season as it
// plays out, and a Career's season waiting on a moment: player feedback 2026-12-10, "see my stats during the season")
const DEF_POS = new Set(['dl', 'db', 'lb'])
function soFar(games, pos) {
  const sum = k => games.reduce((a, g) => a + (+g?.[k] || 0), 0)
  const long = () => Math.max(0, ...games.map(g => g?.long ?? 0))
  if (pos === 'ol') { const gp = games.length, prs = sum('prs'), sk = sum('sk'), pnk = sum('pnk'), pen = sum('pen'), snaps = sum('snaps'); const g = olGradeOf({ pressures: prs, sacks: sk, penalties: pen, pancakes: pnk * 13 / Math.max(1, gp), sets: Math.max(1, snaps * 0.5), rbwr: gp ? sum('rbw') / gp : 70 }); return { seasonGrade: gp ? Math.round(g.grade) : null, seasonSacksAllowed: sk, seasonPressures: prs, seasonPancakes: pnk, seasonPenalties: pen, seasonSnaps: snaps, gp } }
  if (DEF_POS.has(pos)) return { seasonTackles: sum('tk'), seasonSolo: sum('solo'), seasonSacks: sum('sck'), seasonTFL: sum('tfl'), seasonPD: sum('pd'), seasonQBHits: sum('qbh'), seasonINTs: sum('int'), seasonFF: sum('ff'), gp: games.length }
  if (pos === 'qb') { const c = sum('comp'), a = sum('att'); return { seasonPassYds: sum('passYds'), seasonTDs: sum('tds'), seasonINTs: sum('ints'), seasonRushYds: sum('rushYds'), seasonRushTDs: sum('rushTDs'), seasonAttempts: a, seasonCompletions: c, seasonCompPct: a ? Math.round((c / a) * 1000) / 10 : 0, gp: games.length } }
  if (pos === 'rb') { const car = sum('carries'), ry = sum('rushYds'); return { seasonRushYds: ry, seasonRushTDs: sum('rushTDs'), seasonCarries: car, seasonYPC: car ? Math.round((ry / car) * 100) / 100 : 0, seasonRecYds: sum('recYds'), seasonRecTDs: sum('recTDs'), seasonRecs: sum('recs'), seasonLong: long(), gp: games.length } }
  const rec = sum('rec'), yds = sum('recYds')
  return { seasonRecs: rec, seasonRecYds: yds, seasonRecTDs: sum('recTDs'), seasonTargets: sum('targets'), seasonYPR: rec ? Math.round((yds / rec) * 10) / 10 : 0, seasonLong: long(), gp: games.length }
}

// ── his game log: the box score line, game by game, with the totals ──
const LOG = {
  qb: [['C/ATT', g => (g.att != null ? `${g.comp}/${g.att}` : '–')], ['YDS', g => n(g.passYds)], ['TD', g => n(g.tds)], ['INT', g => n(g.ints)], ['RUSH', g => n(g.rushYds)], ['RTD', g => n(g.rushTDs)]],
  rb: [['CAR', g => n(g.carries)], ['YDS', g => n(g.rushYds)], ['TD', g => n(g.rushTDs)], ['REC', g => n(g.recs)], ['RYDS', g => n(g.recYds)], ['LONG', g => n(g.long)]],
  wr: [['TGT', g => n(g.targets)], ['REC', g => n(g.rec)], ['YDS', g => n(g.recYds)], ['TD', g => n(g.recTDs)], ['LONG', g => n(g.long)]],
  te: [['TGT', g => n(g.targets)], ['REC', g => n(g.rec)], ['YDS', g => n(g.recYds)], ['TD', g => n(g.recTDs)], ['LONG', g => n(g.long)]],
  dl: [['TK', g => n(g.tk)], ['SOLO', g => n(g.solo)], ['SCK', g => h(g.sck)], ['TFL', g => h(g.tfl)], ['QBH', g => n(g.qbh)], ['FF', g => n(g.ff)]],
  db: [['TK', g => n(g.tk)], ['SOLO', g => n(g.solo)], ['INT', g => n(g.int)], ['PD', g => n(g.pd)], ['TFL', g => h(g.tfl)], ['FF', g => n(g.ff)]],
  lb: [['TK', g => n(g.tk)], ['SOLO', g => n(g.solo)], ['TFL', g => h(g.tfl)], ['SCK', g => h(g.sck)], ['INT', g => n(g.int)], ['PD', g => n(g.pd)]],
  ol: [['SNAPS', g => n(g.snaps)], ['SCK', g => n(g.sk)], ['PRESS', g => n(g.prs)], ['PNK', g => n(g.pnk)], ['FLAGS', g => n(g.pen)]],
}
function BoxLog({ games, v, pos, totals, sub = null }) {
  const cols = LOG[pos]
  const tot = pos === 'qb' ? [`${n(totals?.seasonCompletions)}/${n(totals?.seasonAttempts)}`, n(totals?.seasonPassYds), n(totals?.seasonTDs), n(totals?.seasonINTs), n(totals?.seasonRushYds), n(totals?.seasonRushTDs)]
    : pos === 'rb' ? [n(totals?.seasonCarries), n(totals?.seasonRushYds), n(totals?.seasonRushTDs), n(totals?.seasonRecs), n(totals?.seasonRecYds), n(totals?.seasonLong)]
    : pos === 'dl' ? [n(totals?.seasonTackles), n(totals?.seasonSolo), h(totals?.seasonSacks), h(totals?.seasonTFL), n(totals?.seasonQBHits), n(totals?.seasonFF)]
    : pos === 'db' ? [n(totals?.seasonTackles), n(totals?.seasonSolo), n(totals?.seasonINTs), n(totals?.seasonPD), h(totals?.seasonTFL), n(totals?.seasonFF)]
    : pos === 'lb' ? [n(totals?.seasonTackles), n(totals?.seasonSolo), h(totals?.seasonTFL), h(totals?.seasonSacks), n(totals?.seasonINTs), n(totals?.seasonPD)]
    : pos === 'ol' ? [n(totals?.seasonSnaps), n(totals?.seasonSacksAllowed), n(totals?.seasonPressures), n(totals?.seasonPancakes), n(totals?.seasonPenalties)]
    : [n(totals?.seasonTargets), n(totals?.seasonRecs), n(totals?.seasonRecYds), n(totals?.seasonRecTDs), n(totals?.seasonLong)]
  return (
    <LogTable sub={sub} lead={['WK', 'OPP']} cols={['RES', ...cols.map(([k]) => k)]}
      rows={games.map((g, i) => ({
        key: i, l: !g.won,
        lead: [g.post ? (g.round === 'Conference Championship' ? 'CCG' : g.round === 'Bowl' ? 'BWL' : 'CFP') : weekNo(g.meta?.label ?? g.wk), `${g.home && !g.neutral ? '' : g.neutral ? 'n ' : '@'}${v.T(g.oppShort).short ?? g.oppShort}`],
        cells: [`${g.won ? 'W' : 'L'} ${g.mySc}-${g.oppSc}`, ...cols.map(([, f]) => f(g))],
      }))}
      foot={totals ? ['Total', '', ...tot] : null} />
  )
}

// the conference table's rows: conference record (never the title game), the overall record, the ranking, the champion
function confRows(v, champ = false) {
  const s = v.c.myStanding
  if (!s) return []
  // before his title game is played: the ranking going into championship weekend, not Selection Day's (that one knows the result)
  const rk = x => (champ ? x.cfp : x.cfpPre ?? x.cfp)
  return s.teams.map(x => ({ short: x.short, rank: rk(x) && rk(x) <= 25 ? rk(x) : null, conf: `${x.confW}-${x.confL}`, all: champ ? (x.selection ?? `${x.w}-${x.l}`) : `${x.w}-${x.l}`, champ: champ && x.short === s.champion }))
}

// The 12-team Playoff, every game: first round on campus, the quarterfinal and semifinal bowls, the title game
const ROUND_SHORT = { 'First Round': 'First round', Quarterfinal: 'Quarterfinals', Semifinal: 'Semifinals', 'National Championship': 'Title game' }
// While he's still playing, the bracket only shows what's happened: through (a round index in CFP_ROUNDS) is the
// last round with its matchups set, scoresThrough the last with its results in. Later rounds are TBD.
const CFP_ROUNDS = ['First Round', 'Quarterfinal', 'Semifinal', 'National Championship']
function CfpBracket({ v, through = 9, scoresThrough = 9 }) {
  const p = v.c.playoff
  if (!p?.games?.length) return null
  const rounds = CFP_ROUNDS.map(round => ({ round, games: p.games.filter(g => g.round === round) })).filter(r => r.games.length)
    .map(r => ({ name: ROUND_SHORT[r.round] ?? r.round, games: r.games.map(g => ({ a: g.hi, b: g.lo, aSeed: g.hiSeed, bSeed: g.loSeed, aSc: g.hiSc, bSc: g.loSc, winner: g.winner, label: r.round !== 'National Championship' ? g.bowl : null })) }))
  return <Bracket v={v} rounds={rounds} through={through} scoresThrough={scoresThrough} />
}
// the CFP's rounds as the kit's path: a top-four seed opens with a bye
const CFP_STAGES = [
  { id: 'r1', label: 'First round', test: r => /first/i.test(r) },
  { id: 'qf', label: 'Quarterfinal', test: r => /quarter/i.test(r) },
  { id: 'sf', label: 'Semifinal', test: r => /semi/i.test(r) },
  { id: 'nc', label: 'Title game', test: r => /national/i.test(r) },
]

// One of his postseason games, live on football's score bug (sim/FootballLive.jsx): the round, the schools, the
// clock, each score as it lands, the speed and the skip
const lum = hex => { const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? ''); if (!m) return 0.5; const x = parseInt(m[1], 16); return (0.2126 * (x >> 16) + 0.7152 * ((x >> 8) & 255) + 0.0722 * (x & 255)) / 255 }
// a school colour that shows on the dark scoreboard (Notre Dame's navy doesn't: its gold does)
const onDark = t => { const a = t.color ?? '#0a3d91', b = t.color2; return lum(a) < 0.22 && b && lum(b) > lum(a) && lum(b) < 0.95 ? b : lum(a) < 0.22 ? '#4f8fe8' : a }
function LiveGame({ v, g, onDone, speed, paused, onSpeed, onPause, next = null }) {
  const ccg = g.round === 'Conference Championship'
  const round = roundName(g, v)
  const bowl = g.bowl ?? g.label ?? 'Bowl'
  const fin = ccg || !isCfp(g) || g.round === 'National Championship'
  const opp = v.T(g.oppShort)
  return (
    <FootballLive
      round={round} opponent={v.school(g.oppShort)} home={!!g.home && !g.neutral} neutral={!!g.neutral || ccg || g.round === 'National Championship'} weather={null}
      mySc={g.mySc} oppSc={g.oppSc} won={!!g.won} overtime={!!g.ot}
      team={{ short: v.team.short, logo: v.logo(v.team.short), color: onDark(v.team) }}
      opp={{ name: v.school(g.oppShort), short: g.oppShort, logo: v.logo(g.oppShort), color: onDark(opp) }}
      isFinal={fin} onDone={onDone} nextLabel={next ? roundName(next, v).replace(/^CFP /, '') : null} speed={speed} paused={paused} onSpeed={onSpeed} onPause={onPause}
      words={{ champ: ccg ? `${v.conf?.short ?? 'Conference'} champions` : g.round === 'National Championship' ? 'National champions' : `Won the ${bowl}`, win: 'Advancing', loss: ccg ? 'Lost the title game' : isCfp(g) ? 'Eliminated' : `Lost the ${bowl}` }}
      titleGame={g.round === 'National Championship' ? { name: round, venue: [g.site ?? 'Allegiant Stadium, Las Vegas', g.date ?? 'Jan 25, 2027'].join(' · ') } : null}
    />
  )
}
// the page's speed (it carries from game to game)
function useSpeed() {
  const [speed, setSpeed] = useState(1)
  const [paused, setPaused] = useState(false)
  return { speed, paused, onSpeed: x => { setSpeed(x); setPaused(false) }, onPause: () => setPaused(p => !p) }
}

// ── the figure in school colours, the build as rows (the pre-season page and the final report) ──
function Figure({ pos, build, team }) {
  if (!build || !team) return null
  const mono = Object.fromEntries(Object.entries(build).map(([k, x]) => [k, x ? { ...x, teamColor: team.color, teamColor2: team.color2, team: `cfb/${team.short}`, jerseyWord: String(team.school ?? team.short).toUpperCase() } : x]))
  // (the defenders: the NFL season page's own figures, DL's, LB's and DB's, in school colours)
  if (pos === 'dl') return <div className="simp-team-model" style={{ aspectRatio: '912 / 1496', width: 230 }}><img src="/dl-silhouette.webp" alt="" className="simp-sil-ghost" draggable={false} /><DLFigureOverlay build={mono} /></div>
  if (pos === 'ol') return <div className="simp-team-model" style={{ aspectRatio: '888 / 1289', width: 256 }}><img src="/ol-silhouette.webp" alt="" className="simp-sil-ghost" draggable={false} /><OLFigureOverlay build={mono} /></div>
  if (pos === 'lb') return <div className="simp-team-model" style={{ aspectRatio: '1005 / 1267', width: 290 }}><img src="/lb-silhouette.webp" alt="" className="simp-sil-ghost" draggable={false} /><LBFigureOverlay build={mono} /></div>
  if (pos === 'db') return <div className="simp-team-model simp-team-model--db"><img src="/db-silhouette.png" alt="" className="simp-sil-ghost" draggable={false} style={{ filter: 'brightness(0.35)' }} /><DBFigureOverlay build={mono} /></div>
  if (pos === 'wr' || pos === 'te') return <div className="simp-team-model simp-team-model--rb"><img src="/wr-silhouette.png" alt="" className="simp-sil-ghost" draggable={false} style={{ filter: 'brightness(0.55)' }} /><WRFigureOverlay build={mono} /></div>
  if (pos === 'rb') return <div className="simp-team-model simp-team-model--rb"><img src="/rb-silhouette.webp" alt="" className="simp-sil-ghost" draggable={false} /><RBFigureOverlay build={mono} /></div>
  return <div className="simp-team-model"><img src="/qb-silhouette.webp" alt="" className="simp-sil-ghost" draggable={false} /><QBFigureOverlay build={mono} className="player-qbfig" /></div>
}
// the build as the kit's report-card rows
const rowsOf = (build, types, attrMap) => (build && types ? types.filter(t => build[t]).map(t => {
  const d = build[t]
  return { key: t, label: attrMap?.[t]?.label ?? t, name: d.qbFull, val: d.val, avatar: <QBAvatar who={d} photo={d.photo} team={d.team} color={d.teamColor} size={44} /> }
}) : [])

// ── PRE-SEASON ──────────────────────────────────────────────────────────────
function PrePage({ r, pos, build, types, attrMap, archetype, team, onNext }) {
  const ovr = r.ovr   // (the OVR shows at its value from the first frame: no count-up, owner 11-30)
  return <CollegePre ovr={ovr || r.ovr} pos={POS_LONG[pos] ?? CFB_POS[pos]?.label} title={archetype ?? r.archetype} onNext={onNext} figure={<Figure pos={pos} build={build} team={team} />} rows={rowsOf(build, types, attrMap)} />
}

// ── REGULAR SEASON ──────────────────────────────────────────────────────────
// (moments, a Career's college season: { hold, done, onHold }. hold: the number of the game his next moment is in (0 the
// opener, the postseason counted on); the season waits there and says so (onHold) and the Career's own moment screen
// plays it (components/cfb/CollegeMoment.jsx); done: the games a moment already decided, which aren't played live again)
function RegPage({ r, v, pos, userName, live, nextLabel, onNext, onWeeks, onStory, plate, moments = null }) {
  const held = moments?.hold != null && moments.hold < v.reg.length ? moments.hold : null
  // the season plays out a week at a time when it's new (Reduce Motion, or coming back to it: all at once)
  const [director] = useState(() => (live && !reduced()
    ? createDirector({ sport: 'cfb', pos, build: {}, team: v.team, simFn: () => r, base: { ...r, games: v.reg.map(g => dirGame(pos, g)) }, locked: true, seed: String(r.seed ?? 'cfb'), name: userName })
    : null))
  const dr = useDirectedReveal({ director, pace: 300, onFinal: f => onStory?.(f?.story ?? null), hold: held })
  // (a moment rewrote a game: the director reads the season as it now stands from there on)
  useEffect(() => { if (director && moments) v.reg.forEach((g, i) => { if (i >= dr.k) director.games[i] = { ...dirGame(pos, g) } }) }, [r]) // eslint-disable-line react-hooks/exhaustive-deps
  const [loading, setLoading] = useState(false)   // (no Simulating season beat, owner 11-30)
  useEffect(() => { if (!director) return undefined; const t = setTimeout(() => setLoading(false), 600); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const weeks = director ? dr.k : held ?? v.reg.length
  useEffect(() => { if (director && dr.k > 0) sfx('tick') }, [dr.k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onWeeks?.(weeks) }, [weeks]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (held != null && weeks === held && !loading) moments.onHold?.(held) }, [held, weeks]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = (!director || dr.done) && held == null
  const shown = v.reg.slice(0, weeks)
  const w = shown.filter(g => g.won).length, l = shown.length - w
  // the polls so far: through the week just played
  const lastWk = weekNo(shown[shown.length - 1]?.meta?.label ?? 'Preseason')
  const polls = v.ranks.filter(p => !/^final/i.test(p.label) && (done ? weekNo(p.label) <= 15 : weekNo(p.label) <= (weeks ? lastWk + 1 : 0)))
  const L = v.c.leaders
  if (loading) return <Working label="Simulating season" ms={600} />
  const total = v.reg.length
  const bowlEligible = w >= 6
  const sub = done ? (bowlEligible ? 'Bowl eligible' : 'Six wins makes a team bowl eligible') : null
  // (two-way WR/DB: his corner's season under the receiver's, lib/twoWay.js collegeDefense)
  const line = <>
    <SeasonLine color={onDark(v.team)} lead={1} sub={`${userName} · Regular season`} line={statLine(v.c.totals?.regular ?? r, pos)} />
    {r.twoWay && <SeasonLine color={onDark(v.team)} lead={1} sub={`${userName} · Defense (CB) · ${Math.round(r.twoWay.snaps.def * 100)}% of the snaps`} line={statLine(r.twoWay.regular, 'db')} />}
  </>
  // (two-way: the defense's boards beside the receivers', his picks and breakups at his share of the snaps)
  const leaders = [...(L?.boards ?? (L ? [L] : [])), ...(r.twoWay?.leaders ?? [])].filter(B => B.rows?.length > 0).map(B => (
    <LeadersList key={B.key ?? B.label} title="FBS Leaders" name={userName}
      board={{ label: B.label, rank: B.rank, rows: B.rows.slice(0, 6).map((x, i) => ({ rank: i + 1, me: x.isUser, name: x.isUser ? userName : x.name, team: x.team, value: h(x.value) })) }} />
  ))
  const rows = v.reg.map((g, i) => (i < weeks ? gameRow(g, v, pos, i) : upRow(g, v, i)))
  // (while the season plays: his line and his game log so far)
  const run = !done && weeks > 0 ? soFar(shown, pos) : null
  const runLine = run ? <SeasonLine color={onDark(v.team)} lead={1} title="Season so far" sub={`${userName} · Through week ${lastWk || weeks}`} line={statLine(run, pos)} /> : null
  return (
    <SimGrid rail={<>
      {done && <ActionBar><PrimaryButton onClick={onNext}>{nextLabel}</PrimaryButton></ActionBar>}
      {!done && plate && <div className="bap-panel bap-panel--raised sk-desk">{plate}</div>}
      {runLine && <div className="sk-desk">{runLine}</div>}
      {done && <div className="sk-desk">{line}</div>}
      {done && <div className="sk-desk sk-sec">{leaders}</div>}
    </>}>
      <SectionHead>Regular season</SectionHead>
      <RecordHero w={w} l={l} label={weeks < total ? `Week ${lastWk || 0} · ${weeks} of ${total} games` : `Final · ${total} games`} sub={sub} tone={done ? (bowlEligible ? 'w' : 'l') : null} />
      <PulseFrame><Pulse games={shown} all={v.reg} pace={director ? 300 : null} total={total} playoffWins={10} /></PulseFrame>
      {director && <Ticker items={dr.headlines} />}
      <WeekStrip games={v.reg.map((g, i) => ({ won: g.won, wk: weekNo(g.meta?.label ?? g.wk) || i }))} revealed={weeks} total={total} />
      {director && <MilestoneList items={dr.fresh} />}
      {runLine && <div className="sk-phone sk-sec">{runLine}</div>}
      <CollegeSchedule rows={rows} shown={weeks} total={total} live={!done} />
      {run && <BoxLog games={shown} v={v} pos={pos} totals={run} sub={`${userName} · So far`} />}
      <PollChart ranks={polls} moves short={pollShort} />
      {done && <div className="sk-phone sk-sec">{line}{leaders}</div>}
      {done && <KeyGames v={v} cards={keyCards(v.reg, v, pos)} />}
      {done && <BoxLog games={v.reg} v={v} pos={pos} totals={v.c.totals?.regular} sub={userName} />}
    </SimGrid>
  )
}

// ── CONFERENCE CHAMPIONSHIP ─────────────────────────────────────────────────
function CcgPage({ v, pos, live, onNext, moments = null }) {
  const s = v.c.myStanding
  const t0 = s?.title ?? null
  const me = v.team.short
  const g = v.ccg
  const sp = useSpeed()
  // (his title game's number in his season, and whether his moment is in it: components/cfb/CollegeMoment.jsx)
  const nG = v.reg.length, held = !!g && moments?.hold === nG
  // only his own title game plays; the conference's, when he's not in it, is a result (no game to sit through)
  const [status, setStatus] = useState(g && (held || (live && !reduced())) ? 'pre' : 'done')
  useEffect(() => { if (status !== 'pre') return undefined; const t = setTimeout(() => setStatus('playing'), 500); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // (the moment's game: the season waits for it, and once it's played the final is the one it came to, not a live game)
  useEffect(() => {
    if (status !== 'playing' || !moments) return
    if (held) moments.onHold?.(nG)
    else if (moments.done?.[nG]) setStatus('done')
  }, [status, held]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!g && !t0) return null
  const title = g?.title ?? t0?.title ?? `${v.conf?.short ?? 'Conference'} Championship`
  const confShort = v.conf?.short ?? 'conference'
  const place = (s?.teams?.findIndex(x => x.short === me) ?? -1) + 1
  const site = [g?.site, g?.date].filter(Boolean).join(' · ') || null
  const done = status === 'done'
  const table = <ConfTable v={v} title={`${confShort} standings`} sub={done ? 'Final' : 'Regular season'} rows={confRows(v, done)} />
  let inner
  if (!done) inner = status === 'pre' || held || moments?.done?.[nG] ? <Working label="Championship week" ms={500} /> : <LiveGame v={v} g={g} onDone={() => setStatus('done')} {...sp} />
  else if (!g) inner = <EndCard tone="miss" eyebrow={title} title={`${v.school(t0.winner)} wins the ${confShort}`} line={`${v.school(me)} finished ${ordinal(place || 1)} in the ${confShort}`} />
  else if (g.won) inner = <EndCard tone="champ" eyebrow={title} title={`${confShort} champions`} line={`${g.mySc}–${g.oppSc}${otTag(g)} vs ${v.school(g.oppShort)}`} />
  else inner = <EndCard tone="out" eyebrow={title} title="Lost the title game" line={`${g.mySc}–${g.oppSc}${otTag(g)} vs ${v.school(g.oppShort)}`} />
  return (
    <SimGrid rail={<>
      {done && <ActionBar><PrimaryButton onClick={onNext}>Selection Day</PrimaryButton></ActionBar>}
      {table}
    </>}>
      <SectionHead>{title}</SectionHead>
      {inner}
      {done && t0 && (
        <section className="sk-sec">
          <SectionHead small end={v.conf?.name ? <span className="col-sub">{v.conf.name}</span> : null}>The title game</SectionHead>
          <MatchCard v={v} title={title} site={site} a={t0.a} b={t0.b} aSc={t0.aSc} bSc={t0.bSc} winner={t0.winner}
            foot={`${v.school(t0.winner)} · ${confShort} champions`} />
          {g && <p className="col-note"><b>{v.userName}:</b> {gameLine(g, pos)}</p>}
        </section>
      )}
    </SimGrid>
  )
}

// ── SELECTION DAY ───────────────────────────────────────────────────────────
function SelPage({ v, onNext }) {
  const c = v.c
  const me = v.team.short
  const last = c.cfpRankings?.[c.cfpRankings.length - 1]
  const field = c.playoff?.field ?? []
  const myRank = last?.top25?.find(t => t.short === me)?.rank ?? null
  const bowlName = c.bowl ? (c.bowl.bowl ?? c.bowl.label) : null
  const big = c.cfpSeed ? `No. ${c.cfpSeed} seed` : bowlName ?? 'No bowl'
  const note = c.cfpSeed
    ? <><b>{v.school(me)} is in: the No. {c.cfpSeed} seed</b>{c.cfpSeed <= 4 ? ', with a first-round bye' : c.cfpSeed <= 8 ? ', at home in the first round' : ', on the road in the first round'}.</>
    : <><b>{v.school(me)} is out of the Playoff</b>{myRank ? `, No. ${myRank} in the committee's final rankings` : ', unranked in the committee\'s final rankings'}.{bowlName ? ` The ${bowlName} is next, against ${v.school(c.bowl.oppShort)}.` : ' No bowl took them.'}</>
  return (
    <SimGrid rail={<>
      <ActionBar><PrimaryButton onClick={onNext}>{c.cfpSeed ? 'Enter the Playoff' : bowlName ? `Play the ${bowlName}` : 'Bowl season'}</PrimaryButton></ActionBar>
      {last && (
        <section className="sk-sec">
          <SectionHead small end={<span className="col-sub">{last.label}</span>}>CFP rankings</SectionHead>
          <Top25 v={v} list={last.top25} />
        </section>
      )}
    </>}>
      <SectionHead>Selection Day</SectionHead>
      <SelectionHero eyebrow={c.cfpSeed ? 'College Football Playoff' : 'Bowl season'} big={big} note={note} tone={c.cfpSeed ? 'in' : 'out'} />
      <section className="sk-sec">
        <SectionHead small count="12">The Playoff field</SectionHead>
        <FieldList v={v} label="The 12-team field" field={field.map(f => ({ ...f, sub: `${f.rec} · ${f.conf}` }))} />
      </section>
    </SimGrid>
  )
}

// ── THE PLAYOFF or THE BOWL ─────────────────────────────────────────────────
function PostPage({ v, pos, live, onNext, moments = null }) {
  const games = v.after
  const cfp = !!v.c.cfpSeed
  // (a game's number in his season; a Career's moment waiting in one of these games picks the run up there)
  const n0 = v.reg.length + (v.ccg ? 1 : 0)
  const [from] = useState(() => { const k = moments?.hold != null ? moments.hold - n0 : -1; return k >= 0 && k < games.length ? k : null })
  const run = useRun(games, live, from)
  const sp = useSpeed()
  const nG = n0 + run.gameIdx, held = run.status === 'playing' && moments?.hold === nG, decided = run.status === 'playing' && !held && !!moments?.done?.[nG]
  // (the moment's game: the run waits for it; once it's played its final stands and the run moves on, no live game)
  useEffect(() => {
    if (!run.started || !moments) return
    if (held) moments.onHold?.(nG)
    else if (decided) run.done()
  }, [run.started, held, decided, nG]) // eslint-disable-line react-hooks/exhaustive-deps
  const fin = v.c.playoff?.games?.find(g => g.round === 'National Championship')
  const bowlName = g => g.bowl ?? g.label ?? 'Bowl'
  const titleCard = fin ? (
    <MatchCard v={v} gold title="CFP National Championship" site={[fin.site, fin.date].filter(Boolean).join(' · ')} a={fin.hi} b={fin.lo} aSeed={fin.hiSeed} bSeed={fin.loSeed} aSc={fin.hiSc} bSc={fin.loSc} winner={fin.winner}
      foot={`${v.school(fin.winner)} · National champions`} />
  ) : null
  const playoff = (
    <section className="sk-sec">
      <SectionHead small count="12">The Playoff</SectionHead>
      <CfpBracket v={v} />
      {titleCard}
    </section>
  )
  if (!games.length) {
    const wins = v.reg.filter(g => g.won).length + (v.ccg?.won ? 1 : 0)
    return (
      <SimGrid rail={<ActionBar><PrimaryButton onClick={onNext}>The Heisman</PrimaryButton></ActionBar>}>
        <SectionHead>Bowl season</SectionHead>
        <EndCard tone="miss" eyebrow="Bowl season" title="No bowl" line={wins >= 6 ? `${v.record}: bowl eligible, but no bowl took them` : `${v.record}: six wins makes a team bowl eligible`} />
        <p className="col-note"><b>{v.school(v.team.short)}</b> stayed home for the bowls.</p>
        {playoff}
      </SimGrid>
    )
  }
  const cur = run.cur
  let inner
  if (run.status === 'won') {
    inner = <EndCard tone="champ" eyebrow={cfp ? 'CFP National Championship' : bowlName(cur)} title={cfp ? 'National champions' : `${bowlName(cur)} champions`} line={`${cur.mySc}–${cur.oppSc}${otTag(cur)} vs ${v.school(cur.oppShort)}`} />
  } else if (run.status === 'out') {
    const title = !cfp ? `Lost the ${bowlName(cur)}` : cur.round === 'National Championship' ? 'Lost the title game' : 'Eliminated'
    inner = <EndCard tone="out" eyebrow={cfp && cur.round !== 'National Championship' ? roundName(cur, v) : 'Season over'} title={title} line={`${cur.mySc}–${cur.oppSc}${otTag(cur)} vs ${v.school(cur.oppShort)}`} />
  } else {
    inner = !run.started || held || decided ? <Working label={cfp ? 'Entering the Playoff' : 'Bowl season'} ms={500} /> : <LiveGame key={run.gameIdx} v={v} g={cur} onDone={run.done} next={games[run.gameIdx + 1] ?? null} {...sp} />
  }
  const bowl = v.c.bowl
  const ri = Math.max(0, CFP_ROUNDS.indexOf(cur?.round))
  return (
    <SimGrid rail={<>
      {run.ended && <ActionBar><PrimaryButton onClick={onNext}>The Heisman</PrimaryButton></ActionBar>}
      {run.started && run.shown.length > 0 && <GameList title={cfp ? 'Playoff run' : 'Bowl game'} rows={run.shown.map((g, i) => gameRow(g, v, pos, i))} />}
      {/* the bracket as it stands: his round's matchups, its results once his game is over, nothing past it */}
      {cfp && !run.ended && run.started && (
        <section className="sk-sec">
          <SectionHead small count="12">The Playoff</SectionHead>
          <CfpBracket v={v} through={ri} scoresThrough={ri - 1} />
        </section>
      )}
    </>}>
      <SectionHead>{cfp ? 'College Football Playoff' : bowlName(cur)}</SectionHead>
      {cfp && <PlayoffPath steps={runSteps(CFP_STAGES, games, run.gameIdx, run.status, !!v.c.cfpSeed && v.c.cfpSeed <= 4, 'nc')} />}
      {inner}
      {run.ended && !cfp && bowl && (
        <MatchCard v={v} title={bowlName(bowl)} site={[bowl.site, bowl.date].filter(Boolean).join(' · ')} a={v.team.short} b={bowl.oppShort} aSc={bowl.mySc} bSc={bowl.oppSc} winner={bowl.won ? v.team.short : bowl.oppShort} />
      )}
      {run.ended && playoff}
    </SimGrid>
  )
}

// ── THE HEISMAN: the ceremony (College.jsx VoteCeremony), then the season's awards ──
// a season saved before 2026-11-12 carries a draft year in its note ("Eligible for the 2029 NFL Draft"): shown without it
const noYear = t => (t ? String(t).replace(/Eligible for the \d{4} NFL Draft\. ?/, '').replace(/ the \d{4} NFL Draft/, ' the NFL Draft') : t)
const HEISMAN = { title: 'The Heisman Trophy', city: 'New York City', sub: '3-2-1 points', call: 'The finalists, in New York for the presentation.', goesTo: 'The Heisman Trophy goes to', none: 'No Heisman vote this season.', missed: 'did not receive a Heisman vote.' }
// the season's other awards: the position's, the player of the year awards, the All-America and all-conference teams
function awardRows(v, pos, userName, heisman = false) {
  const a = v.c.awards ?? {}
  if (a.lite) return []
  const who = x => (x?.isUser ? userName : x ? `${x.name}, ${v.school(x.team)}` : '–')
  const rows = []
  const h = a.heisman
  if (heisman && h?.winner) rows.push({ name: 'Heisman Trophy', state: h.userWon ? 'WINNER' : h.userFinalist ? 'FINALIST' : h.userPlace ? `${ordinal(h.userPlace).toUpperCase()} IN THE VOTE` : null, won: !!h.userWon, sub: h.userWon ? null : `Won by ${who(h.winner)}` })
  for (const k of [...awardsOf(v, pos), 'maxwell', 'walterCamp']) {
    const x = a[k]
    if (x?.winner) rows.push({ name: x.award, state: x.userWon ? 'WINNER' : x.userFinalist ? 'FINALIST' : null, won: !!x.userWon, sub: x.userWon ? null : `Won by ${who(x.winner)}` })
  }
  const ac = a.allConference
  rows.push({ name: 'All-American', state: a.allAmerica?.user ? `${a.allAmerica.user.toUpperCase()} TEAM` : null, won: a.allAmerica?.user === 'first' })
  // (the American's all-conference team is the All-AAC: "All-American" is the national one)
  if (ac) rows.push({ name: `All-${(c => (c === 'American' ? 'AAC' : c))(ac.conf ?? v.conf?.short ?? 'Conference')}`, state: ac.user ? `${ac.user.toUpperCase()} TEAM` : null, won: ac.user === 'first' })
  if (a.confPOY?.winner) rows.push({ name: a.confPOY.award, state: a.confPOY.userWon ? 'WINNER' : null, won: !!a.confPOY.userWon, sub: a.confPOY.userWon ? null : `Won by ${who(a.confPOY.winner)}` })
  return rows
}
function AwardsPage({ v, pos, userName, userYear, photoOf, live, onNext }) {
  const [done, setDone] = useState(false)
  const rows = awardRows(v, pos, userName)
  return (
    <SimGrid rail={<>
      {done && <ActionBar><PrimaryButton onClick={onNext}>Draft stock</PrimaryButton></ActionBar>}
      {done && <HonorList title="Awards" sub={userName} rows={rows} />}
    </>}>
      <SectionHead>The Heisman</SectionHead>
      <VoteCeremony h={v.c.awards?.heisman} v={v} head={HEISMAN} userName={userName} userYear={userYear} live={live} onDone={() => setDone(true)}
        photoOf={f => photoOf?.(f.name, f.team) ?? noPhotoName(f.name, 'cfb', f.team)} />
    </SimGrid>
  )
}

// ── DRAFT STOCK: the scouting report ────────────────────────────────────────
// What scouts write about each trait, when it's a strength and when it's a question (the build's own grades)
const SCOUT = {
  qb: {
    arm: ['Drives the ball to the far hash and outside the numbers', 'The deep out and the far hash throw arrive late'],
    legs: ['Extends plays and is a real threat on designed runs', 'Wins from the pocket or not at all'],
    size: ['Prototype frame for the position', 'Undersized: batted balls and durability come up'],
    processing: ['Sets the protection and gets the offense into the right play', 'Slow to identify pressure before the snap'],
    leadership: ['The locker room follows him; coaches rave about him', 'Scouts want to see him take command of a huddle'],
    vision: ['Works through his progressions to the second and third read', 'Locks onto his first read'],
    playmaking: ['Makes off-schedule throws when the play breaks down', 'Struggles once the first look is taken away'],
    accuracy: ['Ball placement to all three levels', 'Sprays the ball, especially downfield'],
    'pocket-presence': ['Feels the rush and climbs the pocket with his eyes up', 'Drops his eyes when the rush gets home'],
  },
  rb: {
    speed: ['Home-run speed: a crease is a touchdown', 'Gets caught from behind in the open field'],
    burst: ['Hits the hole before it closes', 'Needs a runway to get going'],
    strength: ['Runs through arm tackles and finishes falling forward', 'Goes down on first contact too often'],
    size: ['Built to carry a full workload', 'Can his frame hold up to 250 carries?'],
    balance: ['Stays on his feet through contact', 'Knocked off his path too easily'],
    elusiveness: ['Makes the first defender miss in the hole', 'Not a make-you-miss runner in space'],
    vision: ['Patient: presses the hole and finds the cutback', 'Misses the cutback lane'],
    hands: ['A real option out of the backfield on third down', 'Not yet a factor in the passing game'],
    carrying: ['Puts the ball away in traffic', 'The ball has been on the ground'],
  },
  wr: {
    speed: ['Takes the top off a defense', 'Does not run away from corners'],
    bodyControl: ['Adjusts to the ball in the air and works the sideline', 'Struggles to adjust to off-target throws'],
    vertical: ['High-points the football in contested situations', 'Will not win many jump balls'],
    routeRunning: ['Sharp in and out of his breaks; creates separation', 'Rounds off his breaks'],
    release: ['Beats press coverage at the line', 'Can be jammed and rerouted by press corners'],
    hands: ['Plucks the ball away from his body', 'Too many drops and body catches'],
    awareness: ['Finds the soft spot against zone coverage', 'Still learning to read coverage on the move'],
    size: ['A big target with a wide catch radius', 'A smaller target who can be outmuscled at the catch point'],
    afterCatch: ['Turns a slant into a big play', 'Goes down where he catches it'],
  },
  te: {
    speed: ['Runs away from linebackers up the seam', 'A linebacker can carry him down the field'],
    blocking: ['Seals the edge in the run game and holds up in pass protection', 'Gets pushed back at the point of attack'],
    vertical: ['Climbs the ladder for the ball in the red zone', 'Will not win many jump balls'],
    routeRunning: ['Gets open against man coverage from the slot and in line', 'Telegraphs his routes; safeties sit on them'],
    strength: ['Moves defensive ends off the ball', 'Gets jolted by bigger edge defenders'],
    hands: ['Catches it in traffic and holds on through the hit', 'Too many drops over the middle'],
    awareness: ['Finds the hole in the zone and sits down in it', 'Drifts into coverage instead of settling in the window'],
    size: ['An in-line frame with a wide catch radius', 'Undersized for an in-line tight end'],
    afterCatch: ['Breaks the first tackle and turns short catches into first downs', 'Goes down where he catches it'],
  },
  dl: {
    getOff: ['Explosive first step: he is in the backfield before the tackle is out of his stance', 'Late off the ball; the snap count beats him'],
    speed: ['Closes on the quarterback and runs plays down from the back side', 'Does not have the closing speed to finish plays'],
    size: ['A frame built for the spot, with length to keep blockers off his pads', 'Undersized for the spot; double teams wash him out'],
    powerMoves: ['A real bull rush and long arm: walks blockers back into the quarterback', 'No power counter when his first move is stopped'],
    finesseMoves: ['Quick, violent hands: the swipe and the rip win clean', 'His hands are slow; blockers get their hands on him first'],
    strength: ['Anchors at the point of attack and holds up against the double team', 'Gets moved off the ball in the run game'],
    playRecognition: ['Reads the run quickly and finds the ball', 'Bites on play action and misdirection'],
    bend: ['Bends the corner at the top of the rush and flattens to the quarterback', 'Rushes upright; tackles push him past the pocket'],
    blockShed: ['Gets off blocks and makes the tackle at the line', 'Stays blocked too long against the run'],
  },
  lb: {
    range: ['Sideline-to-sideline range: runs down the outside zone and the screen', 'Lacks the range to make plays outside the tackles'],
    size: ['A thick frame that holds up between the tackles', 'Undersized: guards get on him and wash him out of the hole'],
    power: ['Takes on the lead blocker and fills the hole with force', 'Gets knocked back when he meets a fullback or a pulling guard'],
    tackling: ['A sure, wrap-up tackler: the ball carrier goes down where he meets him', 'Misses tackles in space; ball carriers slip off him'],
    blockShed: ['Stacks and sheds climbing linemen and makes the play', 'Stays blocked once a guard gets his hands on him'],
    zoneInstincts: ['Drops to his landmark and reads the quarterback\'s eyes in zone', 'Loses the tight end and the back in coverage'],
    passRush: ['A timing blitzer who gets home through the A-gap', 'Little impact as a blitzer; backs pick him up'],
    playRecognition: ['Diagnoses run and pass fast and is first to the ball', 'False steps against play action and misdirection'],
    leadership: ['Runs the defense: makes the calls and the checks before the snap', 'Not yet the voice of the defense before the snap'],
  },
  ol: {
    size: ['A big, thick frame that holds the point of attack', 'Light for the position: power rushers walk him back'],
    length: ['Long arms: lands his punch first and keeps rushers off his chest', 'Short arms: longer rushers get into his body'],
    anchor: ['Sinks his hips and stops the bull rush cold', 'Gets pushed into the quarterback\'s lap by power'],
    passPro: ['Patient, quiet hands in pass protection: rarely beaten clean', 'Opens the gate early; edge rushers win around him'],
    runBlock: ['Gets movement at the point of attack and drives men off the ball', 'Struggles to move defenders in the run game'],
    mobility: ['Light feet: reaches the outside zone and climbs to the second level', 'Heavy-footed on the move; misses at the second level'],
    blitzPickup: ['Sees the stunt and the blitz and passes them off cleanly', 'Loses track of games up front and late blitzers'],
    discipline: ['Clean: rarely flagged for holding or a false start', 'Too many flags: holds when he gets beaten'],
    pancake: ['A finisher: plays through the whistle and puts men on the ground', 'Gets to his man but doesn\'t finish blocks'],
  },
  db: {
    speed: ['Recovery speed to stay on top of vertical routes', 'Gets beaten over the top by speed receivers'],
    size: ['Length to contest at the catch point and to tackle bigger backs', 'Smaller frame: bigger receivers box him out'],
    fluidity: ['Fluid hips: mirrors receivers out of their breaks', 'Stiff in transition; double moves get him'],
    press: ['Jams receivers at the line and disrupts the timing', 'Receivers get a clean release off the line against him'],
    hands: ['Ball skills: he finishes the play with the interception', 'Gets his hands on balls he does not catch'],
    zoneIQ: ['Reads the quarterback in zone and breaks on the throw', 'Loses his landmarks in zone coverage'],
    manCoverage: ['Stays in the pocket of receivers in man coverage', 'Gives up separation in man coverage'],
    playRecognition: ['Diagnoses quickly and triggers downhill', 'Slow to read run and pass'],
    runSupport: ['A physical tackler in run support; fills the alley', 'Avoids contact in the run game; misses tackles in space'],
  },
}
function scouting(r, v, pos, attrMap) {
  const u = v.c.user ?? {}
  const attrs = u.attrs ?? {}
  const rows = (u.types ?? Object.keys(attrs)).filter(t => attrs[t] != null && SCOUT[pos]?.[t]).map(t => ({ t, val: attrs[t] })).sort((a, b) => b.val - a.val)
  const lab = x => `${String(attrMap?.[x.t]?.label ?? x.t).toUpperCase()} · ${valToGrade(x.val)}`
  const like = [], ask = []
  const strong = rows.filter(x => x.val >= 8).slice(0, 3)
  for (const x of strong.length ? strong : rows.slice(0, 1)) like.push({ k: lab(x), text: SCOUT[pos][x.t][0] })
  for (const x of rows.filter(x => x.val <= 6).reverse().slice(0, 2)) ask.push({ k: lab(x), text: SCOUT[pos][x.t][1] })
  // the season on tape: his numbers, the ranked opponents, the hardware
  const t = v.c.totals?.full ?? r
  if (r.role === 'backup') ask.push({ k: 'TAPE', text: 'A backup year: there is little tape to grade' })
  else if (pos === 'qb') {
    if ((t.seasonTDs ?? 0) >= 25 && (t.seasonINTs ?? 0) * 4 <= t.seasonTDs) like.push({ k: 'PRODUCTION', text: `${n(t.seasonTDs)} touchdown passes against ${n(t.seasonINTs)} ${t.seasonINTs === 1 ? 'interception' : 'interceptions'}` })
    else if ((t.seasonPassYds ?? 0) >= 3500) like.push({ k: 'PRODUCTION', text: `${n(t.seasonPassYds)} passing yards` })
    if ((t.seasonINTs ?? 0) >= 10) ask.push({ k: 'TURNOVERS', text: `${n(t.seasonINTs)} interceptions` })
    if ((t.seasonCompPct ?? 100) < 60 && (t.seasonAttempts ?? 0) >= 150) ask.push({ k: 'EFFICIENCY', text: `Completed ${f1(t.seasonCompPct)}% of his passes` })
  } else if (pos === 'rb') {
    if ((t.seasonRushYds ?? 0) >= 1300) like.push({ k: 'PRODUCTION', text: `${n(t.seasonRushYds)} rushing yards at ${f1(t.seasonYPC)} a carry` })
    if ((t.seasonFumbles ?? 0) >= 4) ask.push({ k: 'BALL SECURITY', text: `${n(t.seasonFumbles)} fumbles` })
    if ((t.seasonYPC ?? 9) < 4.3 && (t.seasonCarries ?? 0) >= 100) ask.push({ k: 'EFFICIENCY', text: `${f1(t.seasonYPC)} yards a carry` })
  } else if (pos === 'te') {
    if ((t.seasonRecYds ?? 0) >= 700) like.push({ k: 'PRODUCTION', text: `${n(t.seasonRecs)} catches for ${n(t.seasonRecYds)} yards and ${n(t.seasonRecTDs)} touchdowns` })
    else if ((t.seasonRecs ?? 99) < 20 && (t.gp ?? 0) >= 10) ask.push({ k: 'PRODUCTION', text: `${n(t.seasonRecs)} catches: a blocker first in that offense` })
    if ((t.catchRate ?? 100) < 60 && (t.seasonTargets ?? 0) >= 40) ask.push({ k: 'EFFICIENCY', text: `Caught ${f1(t.catchRate)}% of his targets` })
  } else if (pos === 'dl') {
    const dt = v.c.user?.sub === 'dt'
    if ((t.seasonSacks ?? 0) >= (dt ? 6 : 9)) like.push({ k: 'PRODUCTION', text: `${h(t.seasonSacks)} sacks and ${h(t.seasonTFL)} tackles for loss` })
    else if ((t.seasonTFL ?? 0) >= (dt ? 10 : 13)) like.push({ k: 'PRODUCTION', text: `${h(t.seasonTFL)} tackles for loss: he lives in the backfield` })
    else if ((t.seasonSacks ?? 0) < (dt ? 2 : 4) && (t.gp ?? 0) >= 10) ask.push({ k: 'PRODUCTION', text: `${h(t.seasonSacks)} sacks: ${dt ? 'he collapses the pocket more than he finishes' : 'the pressure has to turn into sacks'}` })
    if ((t.seasonFF ?? 0) >= 3) like.push({ k: 'TAKEAWAYS', text: `${n(t.seasonFF)} forced fumbles` })
  } else if (pos === 'lb') {
    if ((t.seasonTackles ?? 0) >= 110) like.push({ k: 'PRODUCTION', text: `${n(t.seasonTackles)} tackles and ${h(t.seasonTFL)} tackles for loss` })
    else if ((t.seasonTFL ?? 0) >= 13) like.push({ k: 'PRODUCTION', text: `${h(t.seasonTFL)} tackles for loss: he plays in the backfield` })
    else if ((t.seasonTackles ?? 99) < 60 && (t.gp ?? 0) >= 10) ask.push({ k: 'PRODUCTION', text: `${n(t.seasonTackles)} tackles: the ball has to find him more` })
    if ((t.seasonSacks ?? 0) >= 5) like.push({ k: 'PASS RUSH', text: `${h(t.seasonSacks)} sacks off the blitz` })
    if ((t.seasonINTs ?? 0) >= 2) like.push({ k: 'COVERAGE', text: `${n(t.seasonINTs)} interceptions and ${n(t.seasonPD)} passes defended` })
    if ((t.seasonFF ?? 0) >= 3) like.push({ k: 'TAKEAWAYS', text: `${n(t.seasonFF)} forced fumbles` })
  } else if (pos === 'ol') {
    if ((t.seasonGrade ?? 0) >= 84) like.push({ k: 'GRADE', text: `${n(t.seasonGrade)} grade on tape: ${n(t.seasonSacksAllowed)} sack${t.seasonSacksAllowed === 1 ? '' : 's'} allowed all season` })
    else if ((t.seasonSacksAllowed ?? 9) === 0 && (t.gp ?? 0) >= 10) like.push({ k: 'PASS PRO', text: 'Did not allow a sack' })
    if ((t.seasonPancakes ?? 0) >= 45) like.push({ k: 'RUN GAME', text: `${n(t.seasonPancakes)} knockdowns` })
    if ((t.seasonSacksAllowed ?? 0) >= 5) ask.push({ k: 'PASS PRO', text: `${n(t.seasonSacksAllowed)} sacks allowed` })
    if ((t.seasonPenalties ?? 0) >= 8) ask.push({ k: 'PENALTIES', text: `${n(t.seasonPenalties)} flags` })
  } else if (pos === 'db') {
    const sf = v.c.user?.sub === 's'
    if ((t.seasonINTs ?? 0) >= 5) like.push({ k: 'PRODUCTION', text: `${n(t.seasonINTs)} interceptions and ${n(t.seasonPD)} passes defended` })
    else if ((t.seasonPD ?? 0) >= 13) like.push({ k: 'PRODUCTION', text: `${n(t.seasonPD)} passes defended` })
    if (sf && (t.seasonTackles ?? 0) >= 90) like.push({ k: 'RUN SUPPORT', text: `${n(t.seasonTackles)} tackles` })
    if ((t.seasonINTs ?? 0) === 0 && (t.gp ?? 0) >= 10) ask.push({ k: 'BALL SKILLS', text: 'No interceptions: he has to finish plays on the ball' })
    if ((t.seasonDefTDs ?? 0) >= 1) like.push({ k: 'TAKEAWAYS', text: `${n(t.seasonDefTDs)} defensive ${t.seasonDefTDs === 1 ? 'touchdown' : 'touchdowns'}` })
  } else {
    if ((t.seasonRecYds ?? 0) >= 1100) like.push({ k: 'PRODUCTION', text: `${n(t.seasonRecs)} catches for ${n(t.seasonRecYds)} yards and ${n(t.seasonRecTDs)} touchdowns` })
    if ((t.catchRate ?? 100) < 56 && (t.seasonTargets ?? 0) >= 60) ask.push({ k: 'EFFICIENCY', text: `Caught ${f1(t.catchRate)}% of his targets` })
  }
  const ranked = [...v.reg, ...v.post].filter(g => g.meta?.oppRank || g.oppSeed)
  const rw = ranked.filter(g => g.won).length, rl = ranked.length - rw
  if (ranked.length >= 2 && rw > rl) like.push({ k: 'BIG GAMES', text: `${rw}-${rl} against ranked opponents` })
  if (ranked.length >= 3 && rw < rl) ask.push({ k: 'BIG GAMES', text: `${rw}-${rl} against ranked opponents` })
  const a = v.c.awards ?? {}
  if (a.heisman?.userWon) like.push({ k: 'HARDWARE', text: 'Heisman Trophy winner' })
  else if (a.heisman?.userFinalist) like.push({ k: 'HARDWARE', text: 'Heisman finalist' })
  else if ((isDef(pos) || pos === 'te' || pos === 'ol' || v.twoWay) && awardsOf(v, pos).some(k => a[k]?.userWon)) like.push({ k: 'HARDWARE', text: `${awardsOf(v, pos).filter(k => a[k]?.userWon).map(k => a[k].award).join(', ')} winner` })
  else if (a.allAmerica?.user === 'first') like.push({ k: 'HARDWARE', text: 'First-team All-American' })
  if (v.team.tier === 'G5') ask.push({ k: 'COMPETITION', text: `Did it against ${v.conf?.short ?? 'Group of Six'} ${isDef(pos) ? 'offenses' : 'defenses'}, not the Power Four` })
  if (!ask.length) ask.push({ k: 'CLEAN REPORT', text: 'Scouts had to look hard for a hole in his game' })
  return { like: like.slice(0, 5), ask: ask.slice(0, 4) }
}
const TIER_SHORT = { top10: 'TOP 10', r1: 'RD 1', day2: 'RD 2-3', day3: 'RD 4-7', pfa: 'PFA', udfa: 'UDFA' }
function DraftPage({ r, v, pos, userName, userYear, attrMap, onNext }) {
  const d = v.c.draft
  const cta = <ActionBar><PrimaryButton onClick={onNext}>Final report</PrimaryButton></ActionBar>
  if (!d) return <SimGrid rail={cta}><SectionHead>NFL Draft stock</SectionHead><p className="col-note">No draft projection this season.</p></SimGrid>
  const board = d.board ?? []
  const pick = pickOf(d)
  const [lo, hi] = pick ? [Math.ceil(pick[0] / 32), Math.ceil(pick[1] / 32)] : [null, null]
  const on = k => (k === 8 ? !pick : pick != null && k >= lo && k <= hi)
  const rank = d.boardRank ?? null
  const label = CFB_POS[pos].label
  const overall = d.overall ?? (pick ? Math.round((pick[0] + pick[1]) / 2) : null)
  const notes = scouting(r, v, pos, attrMap)
  const headline = d.eligible === false ? 'Not draft-eligible yet' : d.label
  const t = v.c.totals?.throughCCG ?? {}
  const mine = pos === 'qb' ? { yds: t.seasonPassYds, td: (t.seasonTDs ?? 0) + (t.seasonRushTDs ?? 0) } : pos === 'rb' ? { yds: t.seasonRushYds, td: (t.seasonRushTDs ?? 0) + (t.seasonRecTDs ?? 0) }
    : pos === 'dl' ? { yds: t.seasonSacks, td: t.seasonTFL } : pos === 'db' ? { yds: t.seasonINTs, td: t.seasonPD } : pos === 'lb' ? { yds: t.seasonTackles, td: t.seasonTFL } : pos === 'ol' ? { yds: t.seasonGrade, td: t.seasonSacksAllowed } : { yds: t.seasonRecYds, td: t.seasonRecTDs }
  // (the board's two numbers: a lineman's sacks and TFL, a back's interceptions and passes defended, a linebacker's tackles and TFL)
  const [c1, c2] = pos === 'dl' ? ['SCK', 'TFL'] : pos === 'db' ? ['INT', 'PD'] : pos === 'lb' ? ['TKL', 'TFL'] : pos === 'ol' ? ['GRADE', 'SCK'] : ['YDS', 'TD']
  const row = (x, k, gap = false) => {
    const y = x.isUser ? { ...x, ...mine, name: userName, year: userYear ?? null, tier: d.tier } : x
    return { key: `${k}${gap ? 'g' : ''}`, gap, rank: k, me: !!x.isUser, short: y.team, name: x.isUser ? <NameTag name={userName} self /> : y.name, sub: `${v.school(y.team)}${y.year ? ` · ${y.year}` : ''}`, c1: y.yds != null ? h(y.yds) : '–', c2: y.td != null ? h(y.td) : '–', proj: TIER_SHORT[y.tier] ?? '–' }
  }
  const rows = board.map((x, i) => row(x, i + 1))
  if (rank != null && rank > board.length) rows.push(row({ team: v.team.short, isUser: true }, rank, true))
  return (
    <SimGrid rail={cta}>
      <DraftStock v={v} title="NFL Draft stock"
        who={`${userName} · ${SPOT_LABEL[v.c.user?.sub] ?? label} · ${v.school(v.team.short)}${userYear ? ` · ${userYear}` : ''}`}
        headline={headline}
        proj={`${d.eligible === false ? noYear(d.note) : pick ? projText(d) : 'Not projected to be drafted'}${d.eligible !== false && d.note ? ` · ${noYear(d.note)}` : ''}`}
        track={[1, 2, 3, 4, 5, 6, 7, 8].map(k => ({ label: k === 8 ? 'UDFA' : `RD ${k}`, on: on(k) }))}
        nums={[[rank ? `No. ${rank}` : '–', `${label} board${d.boardOf ? ` · of ${d.boardOf}` : ''}`], [overall ? `No. ${overall}` : 'NR', 'Big board'], [r.ovr, 'College OVR']]}
        notes={notes}
        board={{ group: POS_GROUP[pos], cols: [c1, c2], rows }} />
    </SimGrid>
  )
}

// ── FINAL REPORT ────────────────────────────────────────────────────────────
function FinalPage({ r, v, pos, build, types, attrMap, archetype, userName, story, rewards, endActions, seasonNote, onDraft, onAgain, onReturn, onTransfer, returnNote = null, nextNote = null }) {
  const c = v.c
  const full = c.totals?.full ?? r
  const rows = rowsOf(build, types, attrMap)
  const [sharing, setSharing] = useState(false)
  const best = r.bestGame
  const honors = awardRows(v, pos, userName, true).filter(x => x.state)
  const shareCard = useMemo(() => {
    const t = c.totals?.full ?? {}
    const stats = pos === 'qb' ? [[n(t.seasonPassYds), 'YDS'], [n(t.seasonTDs), 'TD'], [n(t.seasonINTs), 'INT']]
      : pos === 'rb' ? [[n(t.seasonRushYds), 'RUSH YDS'], [n((t.seasonRushTDs ?? 0) + (t.seasonRecTDs ?? 0)), 'TD'], [f1(t.seasonYPC), 'YPC']]
      : pos === 'dl' ? [[h(t.seasonSacks), 'SACKS'], [h(t.seasonTFL), 'TFL'], [n(t.seasonTackles), 'TKL']]
      : pos === 'db' ? [[n(t.seasonINTs), 'INT'], [n(t.seasonPD), 'PD'], [n(t.seasonTackles), 'TKL']]
      : pos === 'lb' ? [[n(t.seasonTackles), 'TKL'], [h(t.seasonTFL), 'TFL'], [h(t.seasonSacks), 'SACKS']]
      : pos === 'ol' ? [[n(t.seasonGrade), 'GRADE'], [n(t.seasonSacksAllowed), 'SACKS ALLOWED'], [n(t.seasonPancakes), 'PANCAKES']]
      : [[n(t.seasonRecs), 'REC'], [n(t.seasonRecYds), 'YDS'], [n(t.seasonRecTDs), 'TD']]
    return {
      sport: 'nfl', name: userName || 'Guest',
      tag: [SPOT_LABEL[c.user?.sub] ?? CFB_POS[pos].label, 'COLLEGE FOOTBALL'].join('  ·  '),
      hero: { value: r.ovr ?? '–', label: 'OVR' },
      sub: archetype && !/remaining$/.test(archetype) ? archetype : null,
      record: v.record, headline: v.headline.toUpperCase().replace(/ — /, ' · '),
      tier: v.champs ? 'champ' : c.cfpSeed ? 'playoffs' : 'miss',
      ribbons: [v.champs && 'NATIONAL CHAMPS', c.awards?.heisman?.userWon && 'HEISMAN'].filter(Boolean),
      team: { name: v.team.school ?? v.team.name, short: v.team.short, color: v.team.color, color2: v.team.color2, logo: cfbLogo(v.team.short) },
      stats: stats.map(([x, k]) => ({ v: x, k })),
      chips: build && types ? types.filter(t => build[t]).map(t => ({ label: attrMap?.[t]?.label ?? t, name: build[t]?.qbFull || build[t]?.qb, photo: build[t]?.photo, val: build[t].val })) : [],
    }
  }, [r, v, c, pos, userName, archetype, rows.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const d = c.draft
  const school = v.school(v.team.short)
  const lastPost = v.post[v.post.length - 1]
  const lost = (c.cfpSeed && !v.champs) || (c.bowl && !c.bowl.won)
  const tone = v.champs ? 'champ' : lost ? 'out' : 'miss'
  const ways = endActions ? [] : [
    onDraft && { key: 'draft', label: 'Enter the NFL Draft', onClick: () => { sfx('tap'); onDraft() }, main: true },
    onReturn && { key: 'return', label: 'Return', sub: school, onClick: () => { sfx('tap'); onReturn() }, main: !onDraft },
    onTransfer && { key: 'transfer', label: 'Transfer', onClick: () => { sfx('tap'); onTransfer() } },
    { key: 'again', label: 'New build', onClick: () => { sfx('tap'); onAgain?.() }, main: !onDraft && !onReturn },
  ].filter(Boolean)
  const note = [nextNote, !onReturn ? returnNote : null, d && d.eligible !== false ? `Draft stock: ${projText(d)}.` : null].filter(Boolean).join(' ')
  return (
    <>
      <CollegeFinal tone={tone} eyebrow={[school, `${v.record} season`, seasonNote].filter(Boolean).join(' · ')} title={v.headline.replace(/ — /, ' · ')}
        line={[c.confChamp ? `${v.conf?.short ?? 'Conference'} champions` : null, lastPost ? `${lastPost.won ? 'W' : 'L'} ${lastPost.mySc}–${lastPost.oppSc}${otTag(lastPost)} vs ${v.school(lastPost.oppShort)}` : null].filter(Boolean).join(' · ') || null}
        record={v.record} ovr={r.ovr} note={endActions ? null : note || null} ways={ways} endActions={endActions} onShare={() => { sfx('tap'); setSharing(true) }} promo={!IS_APP}
        rail={<>
          <HonorList title="Honors" sub={userName} rows={honors} />
          {rows.length > 0 && (
            <section className="sk-sec">
              <SectionHead small>The build</SectionHead>
              <OvrPlate size="md" ovr={r.ovr} pos={POS_LONG[pos] ?? CFB_POS[pos]?.label} title={archetype} />
              <BuildRows rows={rows} />
            </section>
          )}
        </>}>
        {/* the result first, then what the season earned */}
        {rewards && <SeasonRewards result={r} />}
        <SeasonLine color={onDark(v.team)} lead={1} sub={`${userName} · ${v.post.length ? 'With the postseason' : 'Full season'}`} line={statLine(full, pos)} />
        {r.twoWay && <SeasonLine color={onDark(v.team)} lead={1} sub={`${userName} · Defense (CB) · ${Math.round(r.twoWay.snaps.def * 100)}% of the snaps`} line={statLine(r.twoWay.full, 'db')} />}
        {v.post.length > 0 && <GameList title="Postseason" rows={v.post.map((g, i) => gameRow(g, v, pos, i))} />}
        <PollChart ranks={v.ranks} final moves short={pollShort} />
        <BoxLog games={[...v.reg, ...v.post]} v={v} pos={pos} totals={full} sub={`${userName} · Every game`} />
        {best && <GameList title="Best game" rows={[{ ...gameRow(best, v, pos, 0), key: 'best', when: `WK ${weekNo(best.meta?.label ?? best.wk)}` }]} />}
        {story && <StoryList story={story} sport="nfl" />}
      </CollegeFinal>
      {sharing && <SeasonShareSheet card={shareCard} onClose={() => setSharing(false)} />}
    </>
  )
}

// ── the page ────────────────────────────────────────────────────────────────
// A saved stage: a page id ('pre' … 'final'), or an older save's number (0 the regular season, 1 the title game,
// 2 selection day, 3 the postseason, 4 the awards, 5 draft stock)
const OLD_STAGE = ['reg', 'ccg', 'sel', 'post', 'awards', 'draft']
function pageFrom(stage, pages) {
  let id = typeof stage === 'string' ? stage : typeof stage === 'number' ? (OLD_STAGE[Math.max(0, Math.min(5, Math.floor(stage)))] ?? 'reg') : pages[0]
  if (!pages.includes(id)) id = id === 'ccg' ? 'sel' : id === 'pre' ? 'reg' : pages[0]
  return id
}
const STAGE_WORD = { pre: 'Start', reg: 'Season', ccg: 'Title game', sel: 'Selection', post: 'Playoff', awards: 'Heisman', draft: 'Draft', final: 'Report' }

// (photoOf(name, school): a real player's headshot, for the Heisman ceremony. onReturn / onTransfer: College Football
// mode's other ways on from a season (another year at the school, or at a new one; returnNote in the Return button's
// place once he's out of returns; nextNote: a line over the buttons, what his class leaves open; no onDraft: he
// isn't draft-eligible yet and Return is the main button); seasonNote: which season of his
// this is, when it isn't the first. A Career's college seasons: endActions in place of the mode's own buttons,
// roleNote beside his name, userYear his class (the mode's build has none), season the year on the graphic,
// rewards false when the season isn't booked here, no build: no pre-season page)
export default function CFBSimPage({ result: r, pos, userName, teams, archetype, build = null, types = null, attrMap = null, nav = null, story: storyIn = null, onStory, photoOf = null,
  stage: stageIn = 0, onStage, onAgain, onDraft, onReturn = null, onTransfer = null, returnNote = null, nextNote = null, onHome, endActions = null, roleNote = null, seasonNote = null, userYear = null, season = null, rewards = true, moments = null }) {
  const v = useMemo(() => ({ ...view(r, teams), userName }), [r, teams, userName])
  const titleWeek = !!(v.ccg || v.c.myStanding?.title)
  const pages = useMemo(() => [build ? 'pre' : null, 'reg', titleWeek ? 'ccg' : null, 'sel', 'post', 'awards', 'draft', 'final'].filter(Boolean), [build, titleWeek])
  const [page, setPage] = useState(() => pageFrom(stageIn, pages))
  // the page came up from its button (play it live) or from a save (show it played out). The regular season from
  // an older save's 0 (or a Career's first look, which starts there) plays live, as it always did
  const [fresh, setFresh] = useState(() => (typeof stageIn !== 'string' && pageFrom(stageIn, pages) === 'reg' ? 'reg' : null))
  const [story, setStory] = useState(storyIn)
  const [weeks, setWeeks] = useState(page === 'reg' ? 0 : v.reg.length)
  const tapGuard = useTapGuard()
  const idx = pages.indexOf(page)
  useRailOn(page)   // each page of the season brings the bottom rail back (football's)
  const season_ = season ?? r.year ?? 2026
  const go = id => {
    tapGuard.mark()
    document.querySelector('.simp-page')?.scrollTo({ top: 0, behavior: 'instant' })
    window.scrollTo({ top: 0, behavior: 'instant' })
    sfx('tap')
    // (the regular season is saved as seen only once it has played out, below: a page left or reloaded part of the way
    // through plays it again from its button instead of opening on every game at once. Player report 2026-12-10)
    setFresh(id); setPage(id); if (id !== 'reg') onStage?.(id)
  }
  const after = id => pages[pages.indexOf(id) + 1]
  // a season opened from an older save's number (or a Career's first look) is saved by its page once the
  // regular season has played out, so coming back doesn't play it again
  useEffect(() => { if (page === 'reg' && weeks >= v.reg.length) onStage?.('reg') }, [page, weeks]) // eslint-disable-line react-hooks/exhaustive-deps

  // the team bar's line: the conference and where the poll has them
  const late = page === 'awards' || page === 'draft' || page === 'final'
  const polls = v.ranks.filter(p => !/^final/i.test(p.label))
  const apAt = page === 'pre' ? v.ranks[0]?.ap
    : page === 'reg' ? (() => { const sh = v.reg.slice(0, weeks); const lw = weekNo(sh[sh.length - 1]?.meta?.label ?? 'Preseason'); const ps = polls.filter(p => weekNo(p.label) <= (weeks ? lw + 1 : 0)); return ps[ps.length - 1]?.ap })()
    : late ? v.finalRank
    : polls[polls.length - 1]?.ap
  const apLine = apAt ? `${late ? 'Final AP' : 'AP'} No. ${apAt}` : null
  const confShort = v.conf?.short ?? ''
  const team = v.team
  const regNext = pages.includes('ccg') ? (v.ccg ? `${confShort} Championship` : 'Championship week') : 'Selection Day'
  const who = page === 'pre' ? seasonNote : [userName, SPOT_LABEL[v.c.user?.sub] ?? CFB_POS[pos].label, roleNote ?? archetype ?? r.archetype].filter(Boolean).join(' · ')
  const plate = <OvrPlate ovr={r.ovr} pos={POS_LONG[pos] ?? CFB_POS[pos]?.label} title={archetype ?? r.archetype} />

  let el
  if (page === 'pre') el = <PrePage r={r} pos={pos} build={build} types={types} attrMap={attrMap} archetype={archetype} team={team} onNext={() => go('reg')} />
  else if (page === 'reg') el = <RegPage key="reg" r={r} v={v} pos={pos} userName={userName} live={fresh === 'reg'} nextLabel={regNext} onNext={() => go(after('reg'))} onWeeks={setWeeks} onStory={s => { setStory(s); onStory?.(s) }} plate={plate} moments={moments} />
  else if (page === 'ccg') el = <CcgPage key="ccg" v={v} pos={pos} live={fresh === 'ccg'} onNext={() => go('sel')} moments={moments} />
  else if (page === 'sel') el = <SelPage v={v} onNext={() => go('post')} />
  else if (page === 'post') el = <PostPage key="post" v={v} pos={pos} live={fresh === 'post'} onNext={() => go('awards')} moments={moments} />
  else if (page === 'awards') el = <AwardsPage key="awards" v={v} pos={pos} userName={userName} userYear={userYear} photoOf={photoOf} live={fresh === 'awards'} onNext={() => go('draft')} />
  else if (page === 'draft') el = <DraftPage r={r} v={v} pos={pos} userName={userName} userYear={userYear} attrMap={attrMap} onNext={() => go('final')} />
  else el = <FinalPage r={r} v={v} pos={pos} build={build} types={types} attrMap={attrMap} archetype={archetype ?? r.archetype} userName={userName} story={story} rewards={rewards} endActions={endActions} seasonNote={seasonNote} onDraft={onDraft} onAgain={onAgain} onReturn={onReturn} onTransfer={onTransfer} returnNote={returnNote} nextNote={nextNote} />

  const words = pages.map(p => (p === 'post' ? (v.c.cfpSeed ? 'Playoff' : 'Bowl') : STAGE_WORD[p]))
  return (
    <CollegeFrame v={v} stage={page} brand={`College Football · ${season_} season`} sandbox={!!r.sandbox} nav={nav} onHome={onHome}
      stages={words} at={idx} champ={v.champs && late}
      onBack={page === 'awards' || page === 'draft' ? () => { const to = pages[idx - 1]; setFresh(null); setPage(to); onStage?.(to) } : null}
      eyebrow={[confShort, apLine].filter(Boolean).join(' · ')} role={who}
      grades={[...(team.off != null ? [['OFF', offDefGrade(team.off)]] : []), ...(team.def != null ? [['DEF', offDefGrade(team.def)]] : [])]}
      onClickCapture={tapGuard.onClickCapture}>
      {el}
    </CollegeFrame>
  )
}
