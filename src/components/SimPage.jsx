import { Fragment, useState, useEffect, useRef, useMemo, createContext, useContext } from 'react'
import { NameTag } from './app/NameTag'
import { useTapGuard } from '../lib/tapGuard'
import { ATTR, TYPES, QBS } from '../data/qbs'
import { QB_SAL_COLS } from '../data/qb-salary'
import { TEAMS } from '../data/nfl-teams'
import { WR_ATTR, WRS } from '../data/wrs'
import { WR_LEGENDS } from '../data/wr-legends'
import { RBS, RB_TYPES, RB_ATTR } from '../data/rbs'
import { RB_LEGENDS } from '../data/rb-legends'
import { valToGrade, getArchetype, getArchetypeRB, getArchetypeWR, getArchetypeTE, getArchetypeDB, getArchetypeDL, getArchetypeLB, getArchetypeK, calcOVRK, calcKAllProResult, readableTextColor, calcMVPResult, calcOPOYResult, calcWROPOYResult, calcTEOPOYResult, calcDBDpoyResult, calcDLDpoyResult, calcLBDpoyResult, calcOLAllProResult, calcOVRWR, calcOVRTE, calcOVRRB, calcOVRDB, calcOVRDL, calcOVRLB, calcOVROL, getArchetypeOL, olBuildSpot, dlBuildSpot, nflHeadshot } from '../utils/simulation'
import { TE_ATTR, TES } from '../data/tes'
import { TE_LEGENDS } from '../data/te-legends'
import { DB_ATTR, DBS, DB_TYPES } from '../data/dbs'
import { DB_LEGENDS } from '../data/db-legends'
import { DL_ATTR, DLS, DL_TYPES } from '../data/dls'
import { DL_LEGENDS } from '../data/dl-legends'
import { LB_ATTR, LBS, LB_TYPES, LB_SILHOUETTE } from '../data/lbs'
import { LB_LEGENDS } from '../data/lb-legends'
import { OL_ATTR, OLS, OL_SILHOUETTE, olOVR } from '../data/ols'
import { OL_LEGENDS } from '../data/ol-legends'
import { K_ATTR, KS, K_TYPES, K_SILHOUETTE } from '../data/ks'
import { K_LEGENDS } from '../data/k-legends'
import HEADSHOTS from '../data/headshots.json'
import { NFL_GOAT } from '../data/nfl-goat'
import { GoatMoment, useGoatWin } from './app/GoatTrophy'
import { seasonGoatKey } from '../lib/progress'
import { nflGoatRank, isSandboxBuild, NFL_GOAT_N } from '../lib/goatRank'
import { seasonSnap, nflSeasonStats } from '../lib/goatSnap'
import RBFigureOverlay from './RBFigureOverlay'
import WRFigureOverlay from './WRFigureOverlay'
import DBFigureOverlay from './DBFigureOverlay'
import DLFigureOverlay from './DLFigureOverlay'
import LBFigureOverlay from './LBFigureOverlay'
import OLFigureOverlay from './OLFigureOverlay'
import KFigureOverlay from './KFigureOverlay'
import QBAvatar from './QBAvatar'
import QBFigureOverlay from './QBFigureOverlay'
import SiteFooter from './SiteFooter'
import FootballLive from './sim/FootballLive'
// the 2026 season's Super Bowl, on its title-game card (Feb. 14, 2027, SoFi Stadium)
const SUPER_BOWL = { name: 'Super Bowl LXI', venue: 'SoFi Stadium, Inglewood, Calif.' }
import MVPModal from './MVPModal'
import { IS_APP, APP_LOOK, APP_ART } from '../lib/platform'
// The app's season screen (moments, week strip, bracket, rewards, story) runs
// on the website too; the site keeps its in-page ads and the 32-0 promo
const APP_SIM = IS_APP || APP_LOOK
import { RingCeremony, SeasonRewards } from './app/AppSeason'
import { createDirector } from '../lib/seasonDirector'
import { Pulse, RecordOverlay, useDirectedReveal, MomentsToggle } from './app/AppSeasonPlus'
import { leaderBoard, nflAwardLeaderLines, trueWire } from '../lib/seasonFacts'
import { footballDetail } from '../lib/gameDetail'
import { useRailOn } from '../lib/ads'
import { savePos } from '../lib/seasonLive'
import { SeasonShareSheet } from './app/SeasonShare'
import { sfx } from '../lib/juice'
import { buildBody } from './ReportCard'
import { Promo32, SimFrame, SimHeader, SimAd, SimGrid, ActionBar, PrimaryButton, ShareSquare, Working, OvrPlate, FigureStage, BuildRows, DepthList, RecordHero, Ticker, PlayByPlay, MomentCard, GameList, SeasonLog, GameDetail, StatSheet, sheetRows, rankTag, LeadersList, PlayoffPath, Between, EndCard, ResultHero, RankList, StoryList, AwardRows, SectionHead, StatStrip, GoatScreen, GoatHead, GoatChecking, GoatTicker, GoatMiss, GoatBanner } from './sim/SimKit'
import GoatBadge from './app/GoatBadge'
import { nflSeasonCard } from '../utils/seasonCard'
import { useOnLeave } from './simFlow'
import { offDefGrade, statCols, poLine, qbRun } from './simParts'

const cx = (...a) => a.filter(Boolean).join(' ')

// ── Helpers ──────────────────────────────────────────────────────────────────



// a depth chart in the kit's list: the spot, the face, the name, the OVR, his row lit
// (the app's art: the build's own row wears his team's jersey and the figure's number. It was handed one of the build's
// chips' pictures, which the app draws as that player's jersey: a Cleveland depth chart with Guest in New England's 13)
const UserNumber = createContext(null)
function DepthView({ title, rows }) {
  const num = useContext(UserNumber)
  return <DepthList title={title} rows={rows.map((row, i) => ({ key: i, spot: row.label, me: row.isUser, ovr: row.ovr, name: row.isUser ? <NameTag name={row.name} self /> : row.name,
    avatar: row.isUser && APP_ART
      ? <QBAvatar photo={null} team={row.teamShort} color={row.teamColor} size={32} who={{ team: row.teamShort, number: num ?? '' }} />
      : <QBAvatar photo={row.photo} team={row.teamShort} color={row.teamColor} size={32} who={row.isUser ? null : row} /> }))} />
}

// ── WR Depth Chart Card ───────────────────────────────────────────────────────

function WRDepthChart({ team, build, types, isAllTime = false, userName = 'Guest' }) {
  const userOVR = calcOVRWR(build, types)

  const pool = isAllTime ? WR_LEGENDS : WRS
  const teamWRs = pool
    .filter(w => w.team === team.short)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 3)

  const merged = [
    ...teamWRs.map(w => ({
      name: w.name, ovr: w.ovr, isUser: false,
      photo: nflHeadshot(HEADSHOTS[w.name]),
      teamColor: TEAMS.find(t => t.short === w.team)?.color,
      teamShort: w.team, number: w.number,
    })),
    { name: userName, ovr: userOVR, isUser: true, photo: build['awareness']?.photo ?? null, teamColor: team.color, teamShort: team.short },
  ].sort((a, b) => b.ovr - a.ovr || (a.isUser ? 1 : -1))

  const labels = ['WR1', 'WR2', 'WR3', 'WR4']
  const rows = merged.slice(0, 4)

  return <DepthView title={`${isAllTime ? 'All-Time ' : ''}Depth Chart, ${team.short}`} rows={rows.map((row, i) => ({ ...row, label: labels[i] }))} />
}

function TEDepthChart({ team, build, types, isAllTime = false, userName = 'Guest' }) {
  const userOVR = calcOVRTE(build, types)

  const pool = isAllTime ? TE_LEGENDS : TES
  const teamTEs = pool
    .filter(te => te.team === team.short)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 2)

  const merged = [
    ...teamTEs.map(te => ({
      name: te.name, ovr: te.ovr, isUser: false,
      photo: nflHeadshot(HEADSHOTS[te.name]),
      teamColor: TEAMS.find(t => t.short === te.team)?.color,
      teamShort: te.team, number: te.number,
    })),
    { name: userName, ovr: userOVR, isUser: true, photo: build['awareness']?.photo ?? null, teamColor: team.color, teamShort: team.short },
  ].sort((a, b) => b.ovr - a.ovr || (a.isUser ? 1 : -1))

  const labels = ['TE1', 'TE2', 'TE3']
  const rows = merged.slice(0, 3)

  return <DepthView title={`${isAllTime ? 'All-Time ' : ''}Depth Chart, ${team.short}`} rows={rows.map((row, i) => ({ ...row, label: labels[i] }))} />
}

function RBDepthChart({ team, build, types, isAllTime = false, userName = 'Guest' }) {
  const userOVR = calcOVRRB(build, types)

  const pool = isAllTime ? RB_LEGENDS : RBS
  const teamRBs = pool
    .filter(rb => rb.team === team.short)
    .map(rb => ({ ...rb, ovr: calcOVRRB({ ...Object.fromEntries(RB_TYPES.map(t => [t, { val: rb.attrs?.[t] ?? 5 }])) }, RB_TYPES) }))
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 2)

  const merged = [
    ...teamRBs.map(rb => ({
      name: rb.name, ovr: rb.ovr, isUser: false,
      photo: nflHeadshot(HEADSHOTS[rb.name]),
      teamColor: TEAMS.find(t => t.short === rb.team)?.color ?? team.color,
      teamShort: rb.team, number: rb.number,
    })),
    { name: userName, ovr: userOVR, isUser: true, photo: null, teamColor: team.color, teamShort: team.short },
  ].sort((a, b) => b.ovr - a.ovr || (a.isUser ? 1 : -1))

  const labels = ['RB1', 'RB2', 'RB3']
  const rows = merged.slice(0, 3)

  return <DepthView title={`${isAllTime ? 'All-Time ' : ''}Depth Chart, ${team.short}`} rows={rows.map((row, i) => ({ ...row, label: labels[i] }))} />
}

function DBDepthChart({ team, build, types, isAllTime = false, userName = 'Guest' }) {
  const userOVR = calcOVRDB(build, types)

  const g = k => build[k]?.val ?? 0
  // Anchor on the "size" chip's real position (same chip used for the jersey/
  // height-weight identity elsewhere) — falls back to the old stat-guess only
  // for builds saved before subpos was tracked on the chip.
  const anchorSubpos = build?.['size']?.subpos
  const isUserSafety = anchorSubpos ? anchorSubpos === 's' : (g('size') >= 8 && g('runSupport') >= 8)
  const userPhoto = types.map(t => build[t]?.photo).find(p => p) ?? null

  const withOVR = d => ({
    ...d,
    ovr: calcOVRDB(Object.fromEntries(DB_TYPES.map(t => [t, { val: d.attrs?.[t] ?? 5 }])), DB_TYPES),
  })
  const toRow = d => ({
    name: d.name, ovr: d.ovr, isUser: false,
    photo: nflHeadshot(HEADSHOTS[d.name]),
    teamColor: TEAMS.find(t => t.short === d.team)?.color ?? team.color,
    teamShort: d.team, number: d.number,
  })
  const userRow = { name: userName, ovr: userOVR, isUser: true, photo: userPhoto, teamColor: team.color, teamShort: team.short }

  // Always two starters per position: your build takes one of the two spots in
  // its own group (the team's best player keeps the other), so the chart is
  // always S, S, CB1, CB2 — never a CB3.
  const pool = isAllTime ? DB_LEGENDS : DBS
  const teamSafeties = pool.filter(d => d.team === team.short && d.subpos === 's').map(withOVR).sort((a, b) => b.ovr - a.ovr).slice(0, isUserSafety ? 1 : 2)
  const teamCorners  = pool.filter(d => d.team === team.short && d.subpos === 'cb').map(withOVR).sort((a, b) => b.ovr - a.ovr).slice(0, isUserSafety ? 2 : 1)

  const safetyRows = (isUserSafety ? [...teamSafeties.map(toRow), userRow] : teamSafeties.map(toRow))
    .sort((a, b) => b.ovr - a.ovr || (a.isUser ? 1 : -1))
  const cornerRows = (!isUserSafety ? [...teamCorners.map(toRow), userRow] : teamCorners.map(toRow))
    .sort((a, b) => b.ovr - a.ovr || (a.isUser ? 1 : -1))

  const rows = [
    ...safetyRows.map((row) => ({ ...row, label: 'S' })),
    ...cornerRows.map((row, i) => ({ ...row, label: `CB${i + 1}` })),
  ]

  return <DepthView title={`${isAllTime ? 'All-Time ' : ''}Depth Chart, ${team.short}`} rows={rows.map((row, i) => ({ ...row, label: row.label }))} />
}

// The whole line: the team's real EDGEs and DTs, best first. The build's spot comes from
// its Size chip, where it takes the better of that group's two spots it can win by OVR.
function DLDepthChart({ team, build, types, isAllTime = false, userName = 'Guest' }) {
  const spot = dlBuildSpot(build)
  const userPhoto = types.map(t => build[t]?.photo).find(p => p) ?? null
  const userRow = { name: userName, ovr: calcOVRDL(build, types), isUser: true, photo: userPhoto, teamColor: team.color, teamShort: team.short }
  const withOVR = d => ({
    ...d,
    ovr: calcOVRDL(Object.fromEntries(DL_TYPES.map(t => [t, { val: d.attrs?.[t] ?? 5 }])), DL_TYPES),
  })
  const toRow = d => ({
    name: d.name, ovr: d.ovr, isUser: false,
    photo: nflHeadshot(d.headshot ?? HEADSHOTS[d.name]),
    teamColor: TEAMS.find(t => t.short === d.team)?.color ?? team.color,
    teamShort: d.team, number: d.number,
  })
  const pool = isAllTime ? DL_LEGENDS : DLS
  const group = (subpos, labels) => {
    const mine = spot === subpos
    const real = pool.filter(d => d.team === team.short && d.subpos === subpos).map(withOVR).sort((x, y) => y.ovr - x.ovr).slice(0, mine ? 1 : 2).map(toRow)
    return (mine ? [...real, userRow] : real)
      .sort((x, y) => y.ovr - x.ovr || (x.isUser ? 1 : -1))
      .map((row, i) => ({ ...row, label: labels[i] }))
  }
  const rows = [...group('edge', ['LEDGE', 'REDGE']), ...group('dt', ['DT1', 'DT2'])]

  return <DepthView title={`${isAllTime ? 'All-Time ' : ''}Depth Chart, ${team.short}`} rows={rows.map((row, i) => ({ ...row, label: row.label }))} />
}

// The team's real linebackers, best first: the build takes one of the three spots by OVR
function LBDepthChart({ team, build, types, isAllTime = false, userName = 'Guest' }) {
  const userPhoto = types.map(t => build[t]?.photo).find(p => p) ?? null
  const userRow = { name: userName, ovr: calcOVRLB(build, types), isUser: true, photo: userPhoto, teamColor: team.color, teamShort: team.short }
  const real = (isAllTime ? LB_LEGENDS : LBS).filter(d => d.team === team.short)
    .map(d => ({ ...d, ovr: calcOVRLB(Object.fromEntries(LB_TYPES.map(t => [t, { val: d.attrs?.[t] ?? 5 }])), LB_TYPES) }))
    .sort((x, y) => y.ovr - x.ovr).slice(0, 2)
    .map(d => ({
      name: d.name, ovr: d.ovr, isUser: false,
      photo: nflHeadshot(d.headshot ?? HEADSHOTS[d.name]),
      teamColor: TEAMS.find(t => t.short === d.team)?.color ?? team.color,
      teamShort: d.team, number: d.number,
    }))
  const labels = ['MIKE', 'WILL', 'SAM']
  const rows = [...real, userRow].sort((x, y) => y.ovr - x.ovr || (x.isUser ? 1 : -1)).map((row, i) => ({ ...row, label: labels[i] }))
  return <DepthView title={`${isAllTime ? 'All-Time ' : ''}Depth Chart, ${team.short}`} rows={rows.map((row, i) => ({ ...row, label: row.label }))} />
}

// The kicker room: the build has the job, the team's real kicker behind him
function KDepthChart({ team, build, types, isAllTime = false, userName = 'Guest' }) {
  const userPhoto = types.map(t => build[t]?.photo).find(p => p) ?? null
  const real = (isAllTime ? K_LEGENDS : KS).filter(d => d.team === team.short).sort((x, y) => y.ovr - x.ovr).slice(0, 1)
    .map(d => ({ name: d.name, ovr: d.ovr, isUser: false, photo: nflHeadshot(d.headshot ?? HEADSHOTS[d.name]), teamColor: team.color, teamShort: d.team, number: d.number }))
  const rows = [{ name: userName, ovr: calcOVRK(build, types), isUser: true, photo: userPhoto, teamColor: team.color, teamShort: team.short }, ...real].map((row, i) => ({ ...row, label: `K${i + 1}` }))
  return <DepthView title={`${isAllTime ? 'All-Time ' : ''}Depth Chart, ${team.short}`} rows={rows.map((row, i) => ({ ...row, label: row.label }))} />
}

// Your build takes over the real starter's spot on the picked team's line — the
// spot comes from the Size chip (the same chip that sets the jersey and
// HT/WT), and the team's other four real starters fill out the rest.
const OL_SPOTS = ['LT', 'LG', 'C', 'RG', 'RT']

// All-Time: the franchise's legends line up around the build. Each takes his own spot, best first; a spot
// nobody played goes to the best legend left over from the same side of the line (a tackle at either
// tackle, a guard or center anywhere inside), and stays empty when there is none
const OL_FAMILY = { LT: 'T', RT: 'T', LG: 'I', C: 'I', RG: 'I' }
function olLegendLine(teamShort, userSpot) {
  const men = OL_LEGENDS.filter(p => p.team === teamShort).map(p => ({ ...p, ovr: Math.round(olOVR(p.attrs) ?? 0) })).sort((a, b) => b.ovr - a.ovr)
  const line = {}, used = new Set()
  for (const spot of OL_SPOTS) {
    if (spot === userSpot) continue
    const m = men.find(p => p.pos === spot && !used.has(p.name))
    if (m) { line[spot] = m; used.add(m.name) }
  }
  for (const spot of OL_SPOTS) {
    if (spot === userSpot || line[spot]) continue
    const m = men.find(p => !used.has(p.name) && OL_FAMILY[p.pos] === OL_FAMILY[spot])
    if (m) { line[spot] = m; used.add(m.name) }
  }
  return line
}

function OLDepthChart({ team, build, types, isAllTime = false, userName = 'Guest' }) {
  const userOVR  = calcOVROL(build, types)
  const buildSpot = olBuildSpot(build)
  const userSpot = OL_SPOTS.includes(buildSpot) ? buildSpot : 'LT'
  const userPhoto = types.map(t => build[t]?.photo).find(p => p) ?? null
  const legends = isAllTime ? olLegendLine(team.short, userSpot) : null

  const rows = OL_SPOTS.map(spot => {
    if (spot === userSpot) {
      return { label: spot, name: userName, ovr: userOVR, isUser: true, photo: userPhoto, teamColor: team.color, teamShort: team.short }
    }
    const o = isAllTime ? legends[spot] : OLS.find(p => p.team === team.short && p.pos === spot)
    return o ? {
      label: spot, name: o.name, ovr: o.ovr, isUser: false,
      photo: nflHeadshot(o.headshot ?? HEADSHOTS[o.name]),
      teamColor: o.color ?? team.color,
      teamShort: o.team, number: o.number,
    } : null
  }).filter(Boolean)

  return <DepthView title={`${isAllTime ? 'All-Time ' : ''}Offensive Line, ${team.short}`} rows={rows.map((row, i) => ({ ...row, label: row.label }))} />
}



// The DL figure is a wider shape than the DB's (912x1496 against 479x1028)
const DL_MODEL_STYLE = { aspectRatio: '912 / 1496', width: 230 }
// (the linebacker's figure is wider and shorter: the same height as DL's)
const LB_MODEL_STYLE = { aspectRatio: '1005 / 1267', width: 290 }
// (the lineman's figure, 888x1289: the same height again)
const OL_MODEL_STYLE = { aspectRatio: '888 / 1289', width: 256 }
// (the kicker's figure, 1199x1312, his arms out wide: the same height again, never wider than the screen)
const K_MODEL_STYLE = { aspectRatio: '1199 / 1312', width: 340, maxWidth: '100%' }

// ── Screen 1: Build Overview ──────────────────────────────────────────────────

// The build as rows: one per trait, or for QB Salary Cap one per column you
// picked (like basketball's), graded on the average of the traits it covers
function buildRows(build, types, meta, salaryQB) {
  if (salaryQB) {
    return QB_SAL_COLS.filter(c => build[c.types[0]]).map(c => {
      const vals = c.types.map(t => build[t]?.val).filter(v => v != null)
      return { key: c.key, label: c.label, data: build[c.types[0]], val: vals.reduce((a, b) => a + b, 0) / (vals.length || 1) }
    })
  }
  return types.filter(t => build[t]).map(t => ({ key: t, label: meta[t]?.label ?? t, data: build[t], val: build[t].val }))
}
// the rows as the kit draws them (BuildRows): the trait's team logo or face, the trait, the player, the grade
const kitRows = rows => rows.map(({ key, label, data, val }) => ({
  key, label, val, name: data.qbFull,
  avatar: <QBAvatar who={data} photo={data.photo} team={data.team} color={data.teamColor} size={44} />,
}))

const POS_LONG = { qb: 'Quarterback', rb: 'Running Back', wr: 'Wide Receiver', te: 'Tight End', ol: 'Offensive Line', dl: 'Defensive Line', lb: 'Linebacker', db: 'Defensive Back', k: 'Kicker' }
const ARCH = { k: getArchetypeK, ol: getArchetypeOL, db: getArchetypeDB, dl: getArchetypeDL, lb: getArchetypeLB, te: getArchetypeTE, wr: getArchetypeWR, rb: getArchetypeRB, qb: getArchetype }
const META = { k: K_ATTR, ol: OL_ATTR, dl: DL_ATTR, lb: LB_ATTR, db: DB_ATTR, te: TE_ATTR, wr: WR_ATTR, rb: RB_ATTR, qb: ATTR }
const archOf = (kind, ovr, build, types) => { try { return ARCH[kind](ovr, build, types) } catch { return null } }

// The figure in the team's uniform (the season start and nowhere else: he's been seen on the build screen)
// (--tall: the kicker, the linemen, the linebacker and the back are drawn about 370 tall against the quarterback's
// 240, so the app's start screen steps them down further to stand in the same room: components/app/ovh-sim.css)
function TeamFigure({ kind, team, build }) {
  const mono = Object.fromEntries(Object.entries(build || {}).map(([k, v]) => [k, v ? { ...v, teamColor: team.color, teamColor2: team.color2, team: team.short } : v]))
  if (kind === 'wr' || kind === 'te') return <div className="simp-team-model simp-team-model--rb"><img src="/wr-silhouette.png" alt="" className="simp-sil-ghost" draggable={false} style={{ filter: 'brightness(0.55)' }} /><WRFigureOverlay build={mono} /></div>
  if (kind === 'k') return <div className="simp-team-model simp-team-model--tall" style={K_MODEL_STYLE}><img src={K_SILHOUETTE} alt="" className="simp-sil-ghost" draggable={false} /><KFigureOverlay build={mono} /></div>
  if (kind === 'ol') return <div className="simp-team-model simp-team-model--tall" style={OL_MODEL_STYLE}><img src={OL_SILHOUETTE} alt="" className="simp-sil-ghost" draggable={false} /><OLFigureOverlay build={mono} /></div>
  if (kind === 'lb') return <div className="simp-team-model simp-team-model--tall" style={LB_MODEL_STYLE}><img src={LB_SILHOUETTE} alt="" className="simp-sil-ghost" draggable={false} /><LBFigureOverlay build={mono} /></div>
  if (kind === 'dl') return <div className="simp-team-model simp-team-model--tall" style={DL_MODEL_STYLE}><img src="/dl-silhouette.webp" alt="" className="simp-sil-ghost" draggable={false} /><DLFigureOverlay build={mono} /></div>
  if (kind === 'db') return <div className="simp-team-model simp-team-model--db simp-team-model--tall"><img src="/db-silhouette.png" alt="" className="simp-sil-ghost" draggable={false} style={{ filter: 'brightness(0.35) drop-shadow(0 0 3px rgba(255,255,255,0.35))' }} /><DBFigureOverlay build={mono} /></div>
  if (kind === 'rb') return <div className="simp-team-model simp-team-model--rb"><img src="/rb-silhouette.webp" alt="" className="simp-sil-ghost" draggable={false} /><RBFigureOverlay build={mono} /></div>
  return <div className="simp-team-model"><img src="/qb-silhouette.webp" alt="" className="simp-sil-ghost" draggable={false} /><QBFigureOverlay build={mono} className="player-qbfig" /></div>
}

function ScreenBuild({ result, build, types, kind, onNext, isSalaryMode = false, depth = null, body = {}, momentsPill = null }) {
  const { ovr } = result
  const archetype = archOf(kind, ovr, build, types)
  const [rowsVisible, setRowsVisible] = useState(0)
  const filled = buildRows(build, types, META[kind], isSalaryMode && kind === 'qb')
  const team = result.team

  useEffect(() => {
    let i = 0, t
    const tick = () => {
      if (i >= filled.length) return
      i++
      setRowsVisible(i)
      t = setTimeout(tick, 80)
    }
    t = setTimeout(tick, 600)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const plate = <OvrPlate ovr={ovr} pos={POS_LONG[kind]} title={archetype} stats={[[body.heightStr, 'HT'], [body.weightLbs, 'WT']]} />
  return (
    <SimGrid rail={<>
      <div className="bap-panel bap-panel--raised sk-desk">{plate}</div>
      <ActionBar><PrimaryButton onClick={onNext} data-whistle>Kick off the season</PrimaryButton></ActionBar>
      {momentsPill && <div className="sk-optrow sk-desk"><span><b>Key moments</b></span>{momentsPill}</div>}
      {depth && <div className="sk-desk">{depth}</div>}
    </>} mainLabel="Kickoff" tabs={IS_APP && [
      { key: 'build', label: 'The build', desk: 'main', node: <section className="sk-sec"><SectionHead small className="is-bare">The build</SectionHead><BuildRows rows={kitRows(filled)} reveal={rowsVisible} /></section> },
      depth && { key: 'depth', label: 'Depth chart', node: <div className="sk-phone">{depth}</div> },
    ]}>
      <div className="sk-phone">{plate}</div>
      {momentsPill && <div className="sk-optrow sk-phone"><span><b>Key moments</b></span>{momentsPill}</div>}
      {team && <FigureStage><TeamFigure kind={kind} team={team} build={build} /></FigureStage>}
      {/* (the website: the page as it was before the app overhaul) */}
      {!IS_APP && depth && <div className="sk-phone">{depth}</div>}
      {!IS_APP && (
        <section className="sk-sec">
          <SectionHead small className="is-bare">The build</SectionHead>
          <BuildRows rows={kitRows(filled)} reveal={rowsVisible} />
        </section>
      )}
    </SimGrid>
  )
}

// ── Screen 2: the regular season ─────────────────────────────────────────────
// his line in a schedule row
const lineFor = (g, kind) => g.sat ? 'Did not play' : (kind === 'k' ? `${g.fgm}/${g.fga} FG, ${g.xpm}/${g.xpa} XP` : kind === 'ol' ? `${g.pancakes} pnk, ${g.sacks} sck allowed` : kind === 'lb' ? `${g.tackles} tkl, ${g.sacks} sck` : kind === 'dl' ? `${g.sacks} sck, ${g.tackles} tkl` : kind === 'db' ? `${g.tackles} tkl, ${g.ints} int` : (kind === 'wr' || kind === 'te') ? `${g.rec} rec, ${g.recYds} yds` : kind === 'rb' ? `${g.rushYds} rush, ${g.rushTDs + g.recTDs} td` : `${g.passYds} yds, ${g.tds} td${qbRun(g)}`)
const TEAM_OF = Object.fromEntries(TEAMS.map(t => [t.name, t]))
// an opponent the way the broadcast says it in a schedule: the nickname (New York Giants: Giants)
const nickOf = name => (name ?? '').split(' ').slice(-1)[0]
const scheduleRows = (games, total, kind) => Array.from({ length: total }, (_, i) => {
  const g = games[i]
  if (!g) return { key: `up-${i}`, when: `WK ${i + 1}`, opp: 'Upcoming', vs: '', result: null, upcoming: '' }
  return { key: g.wk, when: `WK ${g.wk}`, logo: TEAM_OF[g.opponent]?.logo, vs: g.home ? 'vs' : '@', opp: nickOf(g.opponent), result: g.won ? 'W' : 'L', score: `${g.mySc}–${g.oppSc}`, line: lineFor(g, kind), tag: g.tags?.[0] ?? null }
})

// what a game opens to (the game log): his line for the position, a count stat shown only when he had one
const GAME_BOX = {
  qb: [['passYds', 'Pass yds'], ['tds', 'TD'], ['ints', 'INT'], ['rating', 'Rating'], ['rushYds', 'Rush yds'], ['rushTDs', 'Rush TD', 1], ['sacks', 'Sacked']],
  rb: [['carries', 'Car'], ['rushYds', 'Yds'], ['ypc', 'Avg'], ['rushTDs', 'TD'], ['recs', 'Rec'], ['recYds', 'Rec yds'], ['recTDs', 'Rec TD', 1], ['long', 'Long'], ['fumbles', 'Fum', 1]],
  wr: [['rec', 'Rec'], ['targets', 'Tgt'], ['recYds', 'Yds'], ['ypr', 'Avg'], ['recTDs', 'TD'], ['long', 'Long'], ['drops', 'Drops', 1]],
  db: [['tackles', 'Tkl'], ['ints', 'INT'], ['pbus', 'PD'], ['tfl', 'TFL'], ['ff', 'FF', 1], ['pickSixes', 'Pick-6', 1]],
  dl: [['sacks', 'Sacks'], ['tackles', 'Tkl'], ['tfl', 'TFL'], ['qbHits', 'QB hits'], ['ff', 'FF', 1], ['fr', 'FR', 1], ['pbus', 'PD', 1], ['safeties', 'Safety', 1]],
  lb: [['tackles', 'Tkl'], ['tfl', 'TFL'], ['sacks', 'Sacks'], ['qbHits', 'QB hits'], ['pds', 'PD'], ['ints', 'INT', 1], ['ff', 'FF', 1], ['fr', 'FR', 1], ['pickSixes', 'Pick-6', 1]],
  ol: [['snaps', 'Snaps'], ['pancakes', 'Pancakes'], ['sacks', 'Sacks allowed'], ['pressures', 'Pressures allowed'], ['penalties', 'Penalties']],
}
GAME_BOX.te = GAME_BOX.wr
const gameBox = (g, kind) => {
  if (g.sat) return []
  if (kind === 'k') return [[`${g.fgm ?? 0}/${g.fga ?? 0}`, 'FG'], [g.long || '–', 'Long'], [`${g.xpm ?? 0}/${g.xpa ?? 0}`, 'XP'], [g.pts ?? 0, 'Pts']]
  return (GAME_BOX[kind] ?? []).filter(([k, , opt]) => g[k] != null && !(opt && !g[k])).map(([k, label]) => [g[k], label])
}
// the game log's rows: played games open to the score by quarter, his line, the scoring plays and the headlines
// they made (director: the season's headlines, by the game they came in after)
const logRows = (games, total, kind, { team, name, seedKey, headlines = [], fate = null }) => scheduleRows(games, total, kind).map((r, i) => {
  const g = games[i]
  if (!g) return r
  return { ...r, detail: () => {
    const d = footballDetail(g, kind, name, seedKey)
    const opp = TEAM_OF[g.opponent]
    const me = { key: 'me', short: team?.short ?? '', logo: team?.logo, name: nickOf(team?.name), q: d.q[0], t: g.mySc, win: g.won }
    const them = { key: 'op', short: opp?.short ?? nickOf(g.opponent), logo: opp?.logo, name: nickOf(g.opponent), q: d.q[1], t: g.oppSc, win: !g.won }
    const notes = trueWire(headlines.filter(h => h.at === i + 1), fate).map(h => h.text)
    return <GameDetail teams={g.home ? [them, me] : [me, them]} name={name} stats={gameBox(g, kind)} plays={d.plays}
      notes={g.sat ? ['Did not play', ...notes] : notes} myLogo={team?.logo} opLogo={opp?.logo} />
  } }
})

// The season board: the record and its line, then the game log (owner 12-18: the season is the list, a game a tap
// to open; the week strip and the season's chart came off, the list says the same)
function SeasonBoard({ games, total, sub, tone, children, momentsPill, log }) {
  const w = games.filter(g => g.won).length
  return (
    <>
      <SectionHead end={momentsPill}>Regular season</SectionHead>
      <RecordHero w={w} l={games.length - w} label={games.length < total ? `Week ${games.length} of ${total}` : `Final, ${total} games`} sub={sub} tone={tone} />
      {children}
      <SeasonLog title="Schedule" count={games.length < total ? `${games.length}/${total}` : null} rows={log} />
    </>
  )
}

function ScreenSeason({ result, onNext, kind, adsDisabled = false, build = null, director = null, onFinal = null, pool = null, userName = 'Guest', live = null, depth = null, momentsPill = null, plate = null }) {
  const { games, playoffs, hasBye } = result
  // App: the director reveals the season and pauses on its moments
  const dr = useDirectedReveal({ director, pace: 240, onFinal, live: live && !live.booked ? live : null })
  const [phase, setPhase] = useState('playing')   // (no Simulating season beat, owner 11-30: the season starts at once)
  const [revealed, setRevealed] = useState(0)
  const allDone = director ? dr.done : revealed === games.length
  const final = director ? (dr.done ? result : null) : (allDone ? result : null)

  useEffect(() => {
    if (director) return undefined
    let t
    const loadTimer = setTimeout(() => {
      setPhase('playing')
      let i = 0
      const revealNext = () => {
        if (i >= games.length) { setPhase('done'); return }
        setRevealed(i + 1)
        i++
        t = setTimeout(revealNext, 200)
      }
      revealNext()
    }, 0)
    return () => { clearTimeout(loadTimer); clearTimeout(t) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'loading') return <Working label="Simulating season" />
  const shown = director ? dr.games : games.slice(0, revealed)
  const total = director ? dr.total : games.length
  const sub = final ? (final.playoffs ? (final.hasBye ?? hasBye ? 'Playoff bound, first-round bye' : 'Playoff bound') : 'Missed the playoffs') : null
  const tone = final ? (final.playoffs ? 'w' : 'l') : null
  const leaderPos = kind
  return (
    <SimGrid rail={<>
      {final && <ActionBar><PrimaryButton onClick={onNext}>{(final.playoffs ?? playoffs) ? 'Enter the playoffs' : 'Season summary'}</PrimaryButton></ActionBar>}
      {plate && !final && <div className="bap-panel bap-panel--raised sk-desk">{plate}</div>}
      {!IS_APP && final && <NflSheet kind={kind} r={final} build={build} userName={userName} director={director} pool={pool} />}
      {!IS_APP && final && director && pool && <NflLeaders pos={leaderPos} pool={pool} seed={director.seed} name={userName} team={result.team} value={leaderValue(final, leaderPos)} award={seasonAward(final, kind)} />}
      {depth && <div className="sk-desk">{depth}</div>}
    </>} mainLabel="Season" tabs={IS_APP && [
      final && { key: 'stats', label: 'Stats', node: <NflSheet kind={kind} r={final} build={build} userName={userName} director={director} pool={pool} /> },
      final && director && pool && { key: 'leaders', label: 'Leaders', node: <NflLeaders pos={leaderPos} pool={pool} seed={director.seed} name={userName} team={result.team} value={leaderValue(final, leaderPos)} award={seasonAward(final, kind)} /> },
    ]}>
      {/* (the milestones under the W/L strip came off, owner 12-18) */}
      <SeasonBoard games={shown} total={total} sub={sub} tone={tone} momentsPill={shown.length < total ? momentsPill : null}
        log={logRows(shown, total, kind, { team: result.team, name: userName, seedKey: director?.seed ?? result.team?.short ?? '', headlines: director ? dr.headlines : [], fate: { clinched: !!playoffs, eliminated: !playoffs } })}>
        {director && <Ticker items={trueWire(dr.headlines, { clinched: !!playoffs, eliminated: !playoffs })} />}
        {/* only the moments get a card: a card per game flashed by too fast to read */}
        {director && dr.moment && <MomentCard moment={dr.moment} onPick={dr.choose} onTurnOff={dr.turnOff} />}
      </SeasonBoard>
      {director && dr.record && <RecordOverlay record={dr.record} name={userName} onClose={dr.clearRecord} />}
    </SimGrid>
  )
}
// the season's stat block (the kit's StatSheet): the season line and per game, the headline stat in the team's
// colour, the league rank as a tag when the season has a league to rank in
const SHEET_LEAD = { qb: 'yds', rb: 'rushYds', wr: 'recYds', te: 'recYds', db: 'int', dl: 'sck', lb: 'tkl', ol: 'pnk', k: 'pts' }
// the three numbers that lead the block (the rest go in the list under them)
const SHEET_TOP = { qb: ['yds', 'td', 'rtg'], rb: ['rushYds', 'rushTD', 'ypc'], wr: ['recYds', 'recTD', 'rec'], te: ['recYds', 'recTD', 'rec'], db: ['int', 'pd', 'tkl'], dl: ['sck', 'tfl', 'tkl'], lb: ['tkl', 'sck', 'int'], ol: ['sck', 'pnk', 'pbwr'], k: ['fg', 'pct', 'pts'] }
function NflSheet({ kind, r, build, userName, director = null, pool = null }) {
  const cols = statCols(kind, r)
  const board = useMemo(() => (director && pool ? leaderBoard({ sport: 'nfl', pos: kind, pool, seed: director.seed, you: { name: userName, team: r.team?.short, value: leaderValue(r, kind) }, league: r.team?.isAllTime ? LEAGUE[kind] : null, lines: nflAwardLeaderLines(seasonAward(r, kind)) }) : null), [r]) // eslint-disable-line react-hooks/exhaustive-deps
  return <StatSheet name={userName} meta={`${r.team?.short ?? '—'}, ${statPos(kind, r, build)}`} cols={cols} rows={sheetRows(cols, r.games?.length ?? 0)} lead={SHEET_LEAD[kind]} top={SHEET_TOP[kind]} color={r.team?.color} />
}
// the league's leaders at his position, with his place (worked out once)
function NflLeaders({ pos, pool, seed, name, team, value, award = null }) {
  const board = useMemo(() => leaderBoard({ sport: 'nfl', pos, pool, seed, you: { name, team: team?.short, value }, league: team?.isAllTime ? LEAGUE[pos] : null, lines: nflAwardLeaderLines(award) }), [pos, pool, seed, value, award]) // eslint-disable-line react-hooks/exhaustive-deps
  return <LeadersList name={name} board={board} />
}
// The season's award (MVP / OPOY / DPOY / All-Pro), decided once and kept on the season: App books it when the season
// ends (commitSeason), and whatever reads it first here (the leaders list or the reveal) decides it otherwise. The
// leaders list and the award card then show the same season for the same man.
const AWARD_CALC = { qb: calcMVPResult, rb: calcOPOYResult, wr: calcWROPOYResult, te: calcTEOPOYResult, db: calcDBDpoyResult, dl: calcDLDpoyResult, lb: calcLBDpoyResult, ol: calcOLAllProResult, k: calcKAllProResult }
function seasonAward(r, pos) {
  if (!r) return null
  if (!r.award) r.award = AWARD_CALC[pos](r, !!r.team?.isAllTime, r.team?.short)
  return r.award
}
// an All-Time season's leaders take the current league's lines (lib/seasonFacts.js legendsField)
const LEAGUE = { qb: QBS, rb: RBS, wr: WRS, te: TES, db: DBS, dl: DLS, lb: LBS, ol: OLS, k: KS }
const leaderValue = (r, pos) => pos === 'qb' ? r.seasonPassYds : pos === 'rb' ? r.seasonRushYds : pos === 'dl' ? r.seasonSacks : pos === 'lb' ? r.seasonTackles : pos === 'db' ? r.seasonINTs : pos === 'ol' ? r.seasonPancakes : pos === 'k' ? r.seasonPoints : r.seasonRecYds
// the position on his line in the table
const statPos = (kind, r, build) => kind === 'db' ? (build?.['size']?.subpos === 's' ? 'S' : 'CB') : kind === 'dl' ? (r.spot ?? (dlBuildSpot(build) === 'dt' ? 'DT' : 'EDGE')) : kind === 'ol' ? (r.spot ?? 'OL') : kind.toUpperCase()

// ── Screen 3: Playoffs ────────────────────────────────────────────────────────
// The road to the Super Bowl as a path: a step a round, lit as it's played (the rounds are simulated up front, so a
// round that isn't on his road looks the same as one still to come until the run is over)
const STAGES_PO = [
  { id: 'wc', label: 'Wild Card', test: /wild/i },
  { id: 'div', label: 'Divisional', test: /divis/i },
  { id: 'cf', label: 'Conference', test: /conf|champ/i },
  { id: 'sb', label: 'Super Bowl', test: /super/i },
]
// (final: the game on screen has gone final and is holding for its key: its step reads the score, not LIVE)
function pathSteps(rounds, gameIdx, status, hasBye, final = false) {
  const ended = status === 'eliminated' || status === 'champion'
  return STAGES_PO.map(st => {
    const ri = rounds.findIndex(r => st.test.test(r.round) && !(st.id === 'cf' && /super/i.test(r.round)))
    const r = ri >= 0 ? rounds[ri] : null
    let state = 'pending'
    if (!r) state = hasBye && st.id === 'wc' ? 'bye' : ended ? 'out' : 'pending'
    else if (ri < gameIdx || (ri === gameIdx && (status === 'between' || status === 'champion'))) state = r.won ? (st.id === 'sb' ? 'title' : 'won') : 'lost'
    else if (ri === gameIdx && (status === 'eliminated' || (final && status === 'playing'))) state = final && status === 'playing' && r.won ? (st.id === 'sb' ? 'title' : 'won') : 'lost'
    else if (ri === gameIdx) state = 'live'
    const nextUp = state === 'pending' && r && ri === gameIdx + 1 && status === 'between'
    const val = state === 'bye' ? 'BYE' : (state === 'won' || state === 'lost' || state === 'title') ? `${r.mySc}-${r.oppSc}` : state === 'live' ? 'LIVE' : nextUp ? (TEAM_OF[r.opponent]?.short ?? 'NEXT') : '—'
    return { key: st.id, label: st.label, state, val }
  })
}
// the run, round by round, as schedule rows
const playoffRows = rounds => rounds.map((r, i) => ({
  key: i, when: r.round === 'Super Bowl' ? 'SB' : r.round.split(' ').map(w => w[0]).join('').slice(0, 3).toUpperCase(),
  logo: TEAM_OF[r.opponent]?.logo, vs: r.home || /^super bowl/i.test(r.round) ? 'vs' : '@', opp: nickOf(r.opponent),
  result: r.won ? 'W' : 'L', score: `${r.mySc}–${r.oppSc}${r.overtime ? ' OT' : ''}`, line: poLine(r),
}))

function ScreenPlayoffs({ result, onNext, onPreSuperBowl, adsDisabled = false, nextLabel = 'Final Report' }) {
  const { playoffs, playoffRounds, team } = result
  const [gameIdx, setGameIdx] = useState(0)
  const [status, setStatus] = useState('playing')
  const [started, setStarted] = useState(false)
  const [ringOpen, setRingOpen] = useState(APP_SIM)   // app: the title moment, once the Super Bowl is won
  const [speed, setSpeed] = useState(1)
  const [paused, setPaused] = useState(false)
  const [plays, setPlays] = useState(null)   // the live game's scoring plays, shown in the rail

  useEffect(() => {
    if (!playoffs) return
    const t = setTimeout(() => setStarted(true), 500)
    return () => clearTimeout(t)
  }, [playoffs])

  const advanceToSB = () => {
    setGameIdx(i => i + 1)
    setStatus('playing')
    setPlays(null)   // (the next game starts with no plays and no final: the path reads the last game's phase)
  }

  const handleGameDone = () => {
    const r = playoffRounds[gameIdx]
    if (!r.won) { setStatus('eliminated'); return }
    if (gameIdx === playoffRounds.length - 1) { setStatus('champion'); return }
    // a win: the player tapped "Next up" on the final, so straight on (owner 11-30: nothing moves on by itself); before
    // the Super Bowl the award comes first
    const nextIsSB = playoffRounds[gameIdx + 1]?.round === 'Super Bowl'
    if (nextIsSB && onPreSuperBowl) { setStatus('between'); onPreSuperBowl(advanceToSB) }
    else advanceToSB()
  }

  if (!playoffs) {
    return (
      <SimGrid>
        <SectionHead>Postseason</SectionHead>
        <EndCard tone="miss" eyebrow={`${result.wins}–${result.losses} season`} title="Missed the playoffs" line="No postseason this year" />
        <ActionBar><PrimaryButton onClick={onNext}>See the summary</PrimaryButton></ActionBar>
      </SimGrid>
    )
  }

  const current = playoffRounds[gameIdx]
  const sbRound = playoffRounds[playoffRounds.length - 1]
  const logRounds = playoffRounds.slice(0, status === 'playing' ? gameIdx : gameIdx + 1)
  let inner
  if (status === 'champion') {
    inner = <>
      <EndCard tone="champ" trophy="/trophy.webp" eyebrow={SUPER_BOWL.name} title="Super Bowl champions" line={`${sbRound.mySc}–${sbRound.oppSc}${sbRound.overtime ? ' OT' : ''} vs ${sbRound.opponent}`} />
      <ActionBar><PrimaryButton onClick={onNext}>{nextLabel}</PrimaryButton></ActionBar>
    </>
  } else if (status === 'eliminated') {
    const r = playoffRounds[gameIdx]
    const sb = r.round === 'Super Bowl'
    inner = <>
      <EndCard tone="out" title={sb ? 'Lost the Super Bowl' : `Out in the ${r.round}`} line={`${r.mySc}–${r.oppSc}${r.overtime ? ' OT' : ''} ${r.home || sb ? 'vs' : 'at'} ${r.opponent}`} />
      <ActionBar><PrimaryButton onClick={onNext}>{nextLabel}</PrimaryButton></ActionBar>
    </>
  } else if (status === 'between') {
    const r = playoffRounds[gameIdx]
    const next = playoffRounds[gameIdx + 1]
    inner = <Between eyebrow={`${r.round}, Final`} result={`W ${r.mySc}–${r.oppSc}${r.overtime ? ' OT' : ''}`} line="Advancing" next={next ? `Next up: ${next.round}` : null} />
  } else if (!started) {
    inner = <Working label="Entering the playoffs" ms={500} />
  } else {
    inner = (
      <FootballLive
        key={gameIdx}
        round={current.round} opponent={current.opponent} home={current.home} weather={current.weather}
        mySc={current.mySc} oppSc={current.oppSc} won={current.won} overtime={current.overtime}
        team={team} isFinal={gameIdx === playoffRounds.length - 1}
        titleGame={current.round === 'Super Bowl' ? SUPER_BOWL : null}
        speed={speed} paused={paused} onSpeed={v => { setSpeed(v); setPaused(false) }} onPause={() => setPaused(p => !p)}
        words={{ champ: 'Champions', win: 'Advancing', loss: 'Eliminated' }}
        playsInto={setPlays}
        nextLabel={playoffRounds[gameIdx + 1]?.round ?? null}
        onDone={handleGameDone}
      />
    )
  }

  return (
    <SimGrid rail={<>
      {!IS_APP && plays && status !== 'champion' && status !== 'eliminated' && <PlayByPlay rows={plays.rows} title={`Scoring plays, ${plays.label}`} empty={plays.phase === 'pre' ? 'Kickoff' : 'No score yet'} />}
      {!IS_APP && logRounds.length > 0 && <GameList title="Playoff run" rows={playoffRows(logRounds)} />}
      {/* the playoffs' ad stays put through every game, the between-games and the end (owner 11-14) */}
    </>} mainLabel="Game" tabs={IS_APP && [
      plays && status !== 'champion' && status !== 'eliminated' && { key: 'plays', label: 'Scoring', node: <PlayByPlay rows={plays.rows} title={`Scoring plays, ${plays.label}`} empty={plays.phase === 'pre' ? 'Kickoff' : 'No score yet'} /> },
      logRounds.length > 0 && { key: 'run', label: 'Playoff run', node: <GameList title="Playoff run" rows={playoffRows(logRounds)} /> },
    ]}>
      <SectionHead>Playoffs</SectionHead>
      <PlayoffPath steps={pathSteps(playoffRounds, gameIdx, status, result.hasBye, plays?.phase === 'post')} />
      {inner}
      {APP_SIM && status === 'champion' && ringOpen && (
        <RingCeremony team={team} title="Super Bowl Champions"
          score={`${sbRound.mySc}–${sbRound.oppSc}${sbRound.overtime ? ' OT' : ''} vs ${sbRound.opponent}`}
          onClose={() => setRingOpen(false)} />
      )}
    </SimGrid>
  )
}

// ── Screen 4: GOAT status ─────────────────────────────────────────────────────
// ─── GOAT Status: where this season ranks among the all-time top 25 ──────────
// (football's version of basketball's GOAT screen; the lists are data/nfl-goat.js)
const GOAT_POS = { qb: 'QBs', rb: 'Running Backs', wr: 'Wide Receivers', te: 'Tight Ends', db: 'Defensive Backs', dl: 'Defensive Linemen', lb: 'Linebackers', ol: 'Offensive Linemen', k: 'Kickers' }
const GOAT_N = NFL_GOAT_N

// Your season's spot: lib/goatRank.js (the build and the season as one score; nothing under 98 OVR is No. 1, a Sandbox
// build is never ranked)

const NFL_TEAM = Object.fromEntries(TEAMS.map(t => [t.short, t]))

// the list, #1 first, with him at his spot (everyone from his spot down moves down one)
function goatRows({ withYou, rank, byRank, team, userName, buildPhoto }) {
  const entryAt = r => (!withYou ? byRank[r] : r < rank ? byRank[r] : r === rank ? null : byRank[r - 1] ?? null)
  return Array.from({ length: GOAT_N }, (_, i) => i + 1).map(r => {
    const me = withYou && r === rank
    const e = me ? null : entryAt(r)
    const short = me ? team?.short : e?.team
    return {
      rank: r, me, goat: !me && r === 1, color: NFL_TEAM[short]?.color,
      avatar: <QBAvatar photo={me ? buildPhoto : (e ? nflHeadshot(e.headshot ?? HEADSHOTS[e.name]) : null)} team={short} color={me ? team?.color : NFL_TEAM[short]?.color} size={me ? 48 : 40} who={me ? null : e} />,
      name: me ? <NameTag name={userName} self /> : (e?.name ?? '—'),
      meta: me ? `${short ?? ''}, this season` : [short, e?.years].filter(Boolean).join(', '),
    }
  })
}

function ScreenGOAT({ kind, result, wonAward, onNext, userName = 'Guest', buildPhoto = null, build = null, sandboxed = false, body = null }) {
  const sandbox = sandboxed || isSandboxBuild(build)
  const byRank = useMemo(() => Object.fromEntries((NFL_GOAT[kind] ?? []).map(g => [g.rank, g])), [kind])
  const playerRank = useMemo(() => nflGoatRank(kind, result, wonAward, build, sandbox), [kind, result, wonAward, build, sandbox])
  const qualified = playerRank != null
  const team = result.team
  const [phase, setPhase] = useState('checking')
  // No. 1 on the list: a GOAT (lib/progress.js earnGoat; a Sandbox build's seasons don't count, as for coins)
  const goatLine = `Ranked first among the top ${GOAT_N} ${String(GOAT_POS[kind] ?? 'players').toLowerCase().replace(/^qbs$/, 'quarterbacks')} of all time`
  const goatAward = wonAward ? (kind === 'ol' ? 'Protector of the Year' : kind === 'k' ? 'First-Team All-Pro' : (kind === 'db' || kind === 'dl' || kind === 'lb') ? 'Defensive Player of the Year' : (kind === 'wr' || kind === 'te' || kind === 'rb') ? 'Offensive Player of the Year' : 'Most Valuable Player') : null
  // (the snapshot: what the GOAT was won with, for the Profile showcase's list, lib/goatSnap.js)
  const [goat, closeGoat] = useGoatWin(playerRank === 1 && !sandbox, useMemo(() => seasonGoatKey('nfl', kind, result), [kind, result]),
    { from: 'season', sport: 'nfl', pos: kind, s: seasonSnap({ name: userName, result, build, award: goatAward, line: goatLine, stats: nflSeasonStats(kind, result), ht: body?.heightStr ?? null, wt: body?.weightLbs ?? null }) }, phase === 'revealed')
  const [tick, setTick] = useState(GOAT_N + 1)
  const listRef = useRef(null)

  useEffect(() => {
    const t = setTimeout(() => setPhase(qualified ? 'ticker' : 'miss'), 1000)
    return () => clearTimeout(t)
  }, [qualified])
  // the countdown from #25 to the player's spot (it never shows who's at that spot)
  useEffect(() => {
    if (phase !== 'ticker') return undefined
    if (tick <= playerRank) {
      const t = setTimeout(() => setPhase('revealed'), 1000)
      return () => clearTimeout(t)
    }
    const dist = tick - playerRank
    const t = setTimeout(() => setTick(r => r - 1), dist > 10 ? 80 : dist > 4 ? 160 : 280)
    return () => clearTimeout(t)
  }, [phase, tick, playerRank])
  // the list in, the player's row brought to the middle
  useEffect(() => {
    if (phase !== 'revealed') return undefined
    const t = setTimeout(() => listRef.current?.querySelector('[data-me]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 900)
    return () => clearTimeout(t)
  }, [phase])

  const tickEntry = tick > GOAT_N ? null : tick > playerRank ? byRank[tick - 1] : byRank[tick]
  // the list as it always ran: from the bottom of the top 25 up to No. 1, the player's row lit where he lands
  const rows = phase === 'revealed' || phase === 'miss' ? goatRows({ withYou: qualified && phase === 'revealed', rank: playerRank, byRank, team, userName, buildPhoto }).reverse() : null
  const key = <PrimaryButton onClick={onNext}>Final report</PrimaryButton>
  return (
    <SimGrid>
      <GoatScreen>
        <GoatHead list={`Top ${GOAT_N} ${GOAT_POS[kind] ?? ''}`} />
        {phase === 'checking' && <GoatChecking label="Checking the résumé" />}
        {phase === 'ticker' && (
          <GoatTicker rank={Math.min(tick, GOAT_N)} onSkip={() => setPhase('revealed')} name={tickEntry?.name ?? '…'} sub={tickEntry?.team ?? ''}
            avatar={<QBAvatar photo={tickEntry ? nflHeadshot(tickEntry.headshot ?? HEADSHOTS[tickEntry.name]) : null} team={tickEntry?.team} color={NFL_TEAM[tickEntry?.team]?.color} size={120} who={tickEntry} />} />
        )}
        {phase === 'miss' && <GoatMiss ovr={result.ovr} {...(sandbox ? { title: 'Not ranked', note: 'Sandbox builds are not ranked' } : {})} />}
        {phase === 'revealed' && <GoatBanner who={<><NameTag name={userName} self /> is ranked</>} rank={playerRank} />}
        {/* (missed the cut: only the last few places, the bar he didn't clear, and one key: owner 12-18) */}
        {rows && (phase === 'miss' ? <><RankList rows={rows.slice(0, 5)} listRef={listRef} />{key}</> : <>{key}<RankList rows={rows} listRef={listRef} />{key}</>)}
      </GoatScreen>
      {goat && <GoatMoment goat={goat} name={userName} eyebrow="GOAT status" whoSub={team?.name ?? null}
        deck={goatLine} onClose={closeGoat} />}
    </SimGrid>
  )
}

// ── Screen 5: the final report ────────────────────────────────────────────────
// his Super Bowl line, as a strip
const sbItems = (kind, s) => kind === 'k' ? [[`${s.fgm ?? 0}/${s.fga ?? 0}`, 'FG'], [s.long || '–', 'Long'], [s.pts ?? 0, s.gw ? 'Pts, winner' : 'Pts']]
  : kind === 'ol' ? [[s.sacks ?? 0, 'Sacks allowed'], [s.pressures ?? 0, 'Pressures'], [s.pancakes ?? 0, 'Pancakes']]
  : kind === 'lb' ? [[s.tackles ?? 0, 'Tkl'], [s.sacks ?? 0, 'Sacks'], [s.ints ?? 0, 'INT'], [s.pds ?? 0, 'PD']]
  : kind === 'dl' ? [[s.sacks ?? 0, 'Sacks'], [s.tfl ?? 0, 'TFL'], [s.tackles ?? 0, 'Tkl'], [s.qbHits ?? 0, 'QB hits']]
  : kind === 'db' ? [[s.ints ?? 0, 'INT'], [s.pbus ?? 0, 'PBU'], [s.tackles ?? 0, 'Tkl']]
  : kind === 'rb' ? [[s.rushYds ?? 0, 'Rush yds'], [s.rushTDs ?? 0, 'Rush TD'], [s.recYds ?? 0, 'Rec yds'], [s.recTDs ?? 0, 'Rec TD']]
  : (kind === 'wr' || kind === 'te') ? [[s.rec ?? 0, 'Rec'], [s.recYds ?? 0, 'Yds'], [s.recTDs ?? 0, 'TD']]
  : [[s.passYds, 'Pass yds'], [s.tds, 'TD'], [s.ints ?? 0, 'INT'], [s.rating, 'Rating']]
// a quarterback's legs in it, as a second strip under the passing (the way a box score splits them)
const SbRush = ({ kind, s }) => (kind === 'qb' && s?.rushYds != null ? <div style={{ marginTop: 14 }}><StatStrip items={[[s.rushYds, 'Rush yds'], [s.rushTDs ?? 0, 'Rush TD']]} size={26} /></div> : null)
// his best game, in a line
const bestLine = (kind, b) => kind === 'k' ? `${b.fgm}/${b.fga} FG${b.long ? `, long ${b.long}` : ''}, ${b.pts} pts${b.gw ? ', kicked the game-winner' : ''}`
  : kind === 'ol' ? `${b.sacks} sack${b.sacks !== 1 ? 's' : ''} allowed, ${b.pressures} pressure${b.pressures !== 1 ? 's' : ''}, ${b.pancakes} pancake${b.pancakes !== 1 ? 's' : ''}${b.penalties > 0 ? `, ${b.penalties} PEN` : ''}`
  : kind === 'lb' ? `${b.tackles} tkl, ${b.tfl} TFL${b.sacks > 0 ? `, ${b.sacks} sack${b.sacks !== 1 ? 's' : ''}` : ''}${b.ints > 0 ? `, ${b.ints} INT${b.pickSixes > 0 ? ` (${b.pickSixes} TD)` : ''}` : ''}${b.ff > 0 ? `, ${b.ff} FF` : ''}`
  : kind === 'dl' ? `${b.sacks} sack${b.sacks !== 1 ? 's' : ''}, ${b.tfl} TFL, ${b.tackles} tkl${b.ff > 0 ? `, ${b.ff} FF` : ''}${b.safeties > 0 ? `, ${b.safeties} SFTY` : ''}`
  : kind === 'db' ? `${b.ints > 0 ? `${b.ints} INT${b.pickSixes > 0 ? ` (${b.pickSixes} TD)` : ''}, ` : ''}${b.pbus} PBU, ${b.tackles} tkl${b.tfl > 0 ? `, ${b.tfl} TFL` : ''}`
  : kind === 'rb' ? `${b.rushYds} rush yds, ${b.rushTDs + b.recTDs} TD${b.recYds > 0 ? `, ${b.recYds} rec yds` : ''}${b.fumbles > 0 ? ', 1 FUM' : ''}`
  : (kind === 'wr' || kind === 'te') ? `${b.rec} rec, ${b.recYds} yds${b.recTDs > 0 ? `, ${b.recTDs} TD` : ''}`
  : `${b.passYds} yds, ${b.tds} TD, ${b.ints} INT${b.rushYds > 0 ? `, ${b.rushYds} rush yds` : ''}${b.rushTDs > 0 ? `, ${b.rushTDs} rush TD` : ''}, ${b.rating} RTG`

function ScreenFinal({ result, startOvr, build, types, kind, onReset, onBack, mvpWon = false, protWon = false, userName = 'Guest', isSalaryMode = false, sandboxed = false }) {
  const { ovr, wins, losses, playoffs, sbResult, bestGame, team } = result
  const champion = sbResult?.won
  const [sharing, setSharing] = useState(false)

  // the season as a share card (Share Season): the report's nameplate and the card's are one (same OVR, same archetype)
  const arch = build && types ? archOf(kind, ovr, build, types) : null
  const shareCard = useMemo(() => {
    if (!build || !types) return null
    return nflSeasonCard({
      result, pos: kind, name: userName, arch, salary: isSalaryMode,
      award: mvpWon || !!result.award?.userWins, protector: protWon,
      rows: buildRows(build, types, META[kind], isSalaryMode && kind === 'qb'),
    })
  }, [result, build, types, kind, arch, userName, isSalaryMode, mvpWon, protWon])

  const lastPo = playoffs ? result.playoffRounds?.[result.playoffRounds.length - 1] ?? null : null
  const sbLost = playoffs && (lastPo?.round ?? sbResult?.round) === 'Super Bowl' && !champion
  const tone = champion ? 'champ' : playoffs ? 'out' : 'miss'
  const title = champion ? 'Super Bowl champions' : playoffs ? (sbLost ? 'Lost the Super Bowl' : `Out in the ${lastPo?.round ?? sbResult?.round ?? 'playoffs'}`) : 'Missed the playoffs'
  const awardName = (kind === 'ol' || kind === 'k') ? 'First-Team All-Pro' : (kind === 'db' || kind === 'dl' || kind === 'lb') ? 'Defensive Player of the Year' : (kind === 'wr' || kind === 'te' || kind === 'rb') ? 'Offensive Player of the Year' : 'Most Valuable Player'
  const awards = [
    ...(kind === 'ol' && protWon ? [{ key: 'prot', award: 'Protector of the Year', his: true, name: <NameTag name={userName} self />, line: 'NFL award winner', avatar: <img src="/mvp.png" alt="" /> }] : []),
    ...(mvpWon ? [{ key: 'mvp', award: awardName, his: true, name: <NameTag name={userName} self />, line: (kind === 'ol' || kind === 'k') ? 'AP All-Pro selection' : 'NFL award winner', avatar: <img src="/mvp.png" alt="" /> }] : []),
  ]
  const goat = build ? nflGoatRank(kind, result, kind === 'ol' ? protWon : mvpWon, build, sandboxed) : null
  const changed = startOvr != null && startOvr !== ovr
  return (
    <>
    {/* (the report's rail: the awards he won. The GOAT row and the build list came off: GOAT status and the build
        screen just showed both, owner 12-18) */}
    <SimGrid rail={awards.length > 0 ? <AwardRows title="Awards" rows={awards} /> : null} mainLabel="Result" tabs={IS_APP && [
      { key: 'stats', label: 'Stats', desk: 'main', node: <section className="sk-sec">
        <NflSheet kind={kind} r={result} build={build} userName={userName} />
        {champion && <div className="bap-panel"><span className="bap-eyebrow sk-sb-lbl">Super Bowl</span><StatStrip items={sbItems(kind, sbResult)} size={26} /><SbRush kind={kind} s={sbResult} /></div>}
      </section> },
      (playoffs || bestGame) && { key: 'games', label: 'Games', desk: 'main', node: <>
        {playoffs && <GameList title="Playoff run" rows={playoffRows(result.playoffRounds)} />}
        {bestGame && (
          <GameList title="Best game" rows={[{ key: 'best', when: `WK ${bestGame.wk}`, logo: TEAM_OF[bestGame.opponent]?.logo, vs: bestGame.home === false ? '@' : 'vs', opp: nickOf(bestGame.opponent), result: bestGame.won == null ? null : bestGame.won ? 'W' : 'L', score: bestGame.mySc != null ? `${bestGame.mySc}–${bestGame.oppSc}` : '', line: bestLine(kind, bestGame), upcoming: '' }]} />
        )}
      </> },
      result.story && { key: 'story', label: 'Story', desk: 'main', node: <StoryList story={result.story} sport="nfl" fate={{ clinched: !!result.playoffs, eliminated: !result.playoffs }} /> },
    ]} railTab={IS_APP ? 'Legacy' : null}>
      <ResultHero tone={tone} title={title}
        line={lastPo ? `${lastPo.won ? 'W' : 'L'} ${lastPo.mySc}–${lastPo.oppSc}${lastPo.overtime ? ' OT' : ''} ${lastPo.home || /^super bowl/i.test(lastPo.round) ? 'vs' : 'at'} ${lastPo.opponent}` : null}
        record={`${wins}–${losses}`} ovr={ovr} trophy={champion ? '/trophy.webp' : null}>
        <div className="sk-result-bottom">
          <div className="bap-actions">
            {isSalaryMode
              ? <PrimaryButton onClick={onBack}>Back to Salary Cap</PrimaryButton>
              : <PrimaryButton onClick={onReset}>New build</PrimaryButton>}
            {shareCard && <ShareSquare onClick={() => { sfx('tap'); setSharing(true) }} />}
          </div>
          {!isSalaryMode && <button type="button" className="sk-textbtn" onClick={onBack}>Back to the build</button>}
        </div>
      </ResultHero>
      {/* the result first, then what the season earned */}
      {APP_SIM && <SeasonRewards result={result} />}
      {/* (the website: the page as it was before the app overhaul) */}
      {!IS_APP && <>
        <section className="sk-sec">
          <NflSheet kind={kind} r={result} build={build} userName={userName} />
          {champion && <div className="bap-panel"><span className="bap-eyebrow sk-sb-lbl">Super Bowl</span><StatStrip items={sbItems(kind, sbResult)} size={26} /><SbRush kind={kind} s={sbResult} /></div>}
        </section>
        {playoffs && <GameList title="Playoff run" rows={playoffRows(result.playoffRounds)} />}
        {bestGame && (
          <GameList title="Best game" rows={[{ key: 'best', when: `WK ${bestGame.wk}`, logo: TEAM_OF[bestGame.opponent]?.logo, vs: bestGame.home === false ? '@' : 'vs', opp: nickOf(bestGame.opponent), result: bestGame.won == null ? null : bestGame.won ? 'W' : 'L', score: bestGame.mySc != null ? `${bestGame.mySc}–${bestGame.oppSc}` : '', line: bestLine(kind, bestGame), upcoming: '' }]} />
        )}
        {result.story && <StoryList story={result.story} sport="nfl" fate={{ clinched: !!result.playoffs, eliminated: !result.playoffs }} />}
      </>}
      {sharing && shareCard && <SeasonShareSheet card={shareCard} onClose={() => setSharing(false)} />}
    </SimGrid>
    {/* the 32-0 cross-promo stays on the website, not in the app */}
    {!IS_APP && <Promo32 />}
    </>
  )
}

// ── SimPage ───────────────────────────────────────────────────────────────────
const STAGE_KEYS = ['start', 'season', 'playoffs', 'goat', 'final']
const STAGE_WORDS = ['Start', 'Season', 'Playoffs', 'Legacy', 'Report']

export default function SimPage({ result: baseResult, build, types = TYPES, onBack, onReset, replay = false, adsDisabled = false, isRB = false, isWR = false, isTE = false, isDB = false, isDL = false, isLB = false, isOL = false, isK = false, onMVPWon, simFn = null, onFinal = null, pool = null, userName = 'Guest', isSalaryMode = false, live: kept = null, sandbox = false }) {
  // a replay opens on the final report (after the GOAT screen; OL has none), and so does coming back
  // to a season that was already played and booked (it has its story): never a second run at it
  // a season kept on the device (lib/seasonLive.js) opens on the screen it was left on: the booked season from there
  // on, or the season still playing, picked back up where it was (owner 11-14)
  const [screen, setScreen] = useState(() => replay ? 4 : (kept && kept.screen > 0) ? Math.min(kept.screen, 4) : baseResult.story ? 4 : 0)
  useEffect(() => { if (kept && !replay) savePos(kept, { screen }) }, [screen]) // eslint-disable-line react-hooks/exhaustive-deps
  useRailOn(screen)   // each screen of the season brings the bottom rail back
  const tapGuard = useTapGuard()
  const [mvpResult, setMvpResult] = useState(null)
  const pastAward = !!kept && kept.booked && kept.screen >= 3
  const [mvpWon, setMvpWon] = useState(() => pastAward && !!baseResult.award?.userWins)
  const [protWon, setProtWon] = useState(() => pastAward && !!baseResult.award?.protector?.userWins)   // a lineman's Protector of the Year (his All-Pro is mvpWon)
  const [mvpContinuation, setMvpContinuation] = useState(null)
  // App: the season is steered by a director; `result` is the live version of it
  const [live, setLive] = useState(baseResult)
  const result = live
  const position = isK ? 'k' : isOL ? 'ol' : isDL ? 'dl' : isLB ? 'lb' : isDB ? 'db' : isTE ? 'te' : isWR ? 'wr' : isRB ? 'rb' : 'qb'
  const attrMap = META[position]
  const director = useMemo(() => (APP_SIM && (simFn || isSalaryMode) && !replay && !baseResult.story && baseResult.games?.length)
    ? (d => (kept?.snap && !kept.booked ? d.restore(kept.snap) : d))(createDirector({ sport: 'nfl', pos: position, build, team: baseResult.team, simFn: simFn ?? (() => baseResult), locked: isSalaryMode, base: baseResult, name: userName, attrMap, types, ...(kept?.seed && !kept.booked ? { seed: kept.seed } : {}), ...(isK ? { injuryOdds: { season: 0, playoffs: 0 } } : {}) }))   // (a kicker is never hurt)
    : null, []) // eslint-disable-line
  const handleFinal = final => { setLive(final); onFinal?.(final) }
  // leaving mid-season still books the season (`leaving`: booked on the way out, so it
  // doesn't send you back to this page, onto its final report, from wherever you went)
  // (useOnLeave: only a real leave, not React's development double mount, which finalized the director before a game)
  useOnLeave(() => { if (director && !director.finalized) onFinal?.(director.finalize(), { leaving: true }) })
  const isAllTime = !!result.team?.isAllTime
  const reachesSB = result.playoffRounds?.some(r => r.round === 'Super Bowl') ?? false
  const body = useMemo(() => (build ? buildBody(build, { isOL, isK, isDL, isLB, isDB, isTE, isWR, isRB }) : {}), [build]) // eslint-disable-line react-hooks/exhaustive-deps

  const advancePage = () => {
    tapGuard.mark()
    document.querySelector('.simp-page')?.scrollTo({ top: 0, behavior: 'instant' })
    window.scrollTo({ top: 0, behavior: 'instant' })
    setScreen(s => Math.min(s + 1, 4))   // never past the Final Report (a blank page with no way back)
  }

  const triggerMVP = (continuation = null) => {
    tapGuard.mark()
    // App decides the award when the season is simulated (so it saves with the
    // season and counts toward lifetime awards there); this only reveals it.
    const r = seasonAward(result, position)
    setMvpResult(r)
    if (r.protector?.userWins) setProtWon(true)
    if (r.userWins) {
      setMvpWon(true)
      onMVPWon?.(isAllTime, (isOL || isK) ? 'allpro' : (isDB || isDL || isLB) ? 'dpoy' : (isRB || isWR || isTE) ? 'opoy' : 'mvp')
    }
    if (continuation) setMvpContinuation(() => continuation)
  }

  const skipPoRef = useRef(false)
  const next = () => {
    // (owner 12-18: missed the playoffs, the Playoffs step only said so again: the award, then straight to GOAT status)
    if (screen === 1 && !result.playoffs && !mvpResult) {
      skipPoRef.current = true
      triggerMVP()
      return
    }
    // SB players get award pre-SB via onPreSuperBowl — skip here
    if (screen === 2 && !mvpResult && !reachesSB) {
      triggerMVP()
      return
    }
    advancePage()
  }

  const handleMVPDismiss = () => {
    setMvpResult(null)
    if (mvpContinuation) {
      mvpContinuation()
      setMvpContinuation(null)
    } else if (skipPoRef.current) {
      skipPoRef.current = false
      advancePage(); advancePage()   // (past the empty Playoffs step to GOAT status)
    } else {
      advancePage()
    }
  }

  const handlePreSuperBowl = (continuation) => {
    triggerMVP(continuation)
  }

  const handleReset = () => { setScreen(0); onReset() }
  const handleBack  = () => { setScreen(0); onBack()  }

  const team = result.team
  const depth0 = team && build ? (
    isWR ? <WRDepthChart team={team} build={build} types={types} isAllTime={isAllTime} userName={userName} />
    : isTE ? <TEDepthChart team={team} build={build} types={types} isAllTime={isAllTime} userName={userName} />
    : isRB ? <RBDepthChart team={team} build={build} types={types} isAllTime={isAllTime} userName={userName} />
    : isDB ? <DBDepthChart team={team} build={build} types={types} isAllTime={isAllTime} userName={userName} />
    : isLB ? <LBDepthChart team={team} build={build} types={types} isAllTime={isAllTime} userName={userName} />
    : isDL ? <DLDepthChart team={team} build={build} types={types} isAllTime={isAllTime} userName={userName} />
    // (no depth chart for a kicker: a team carries one, and he is always the starter)
    : isOL ? <OLDepthChart team={team} build={build} types={types} isAllTime={isAllTime} userName={userName} />
    : null
  ) : null
  const depth = depth0 && <UserNumber.Provider value={build?.size?.number ?? null}>{depth0}</UserNumber.Provider>
  // the moments switch: by the season's title, while there's a season to steer
  const momentsPill = team && director && !isSalaryMode && screen <= 1 ? <MomentsToggle className="sk-moments" /> : null
  const buildPhoto = types.map(t => build?.[t]?.photo).find(p => p) ?? null

  const screens = [
    <ScreenBuild    key="build"    result={result} build={build} types={types} kind={position} onNext={next} isSalaryMode={isSalaryMode} depth={depth} body={body} momentsPill={momentsPill} />,
    <ScreenSeason   key="season"   result={result} onNext={next} kind={position} adsDisabled={adsDisabled} build={build} director={director} onFinal={handleFinal} pool={pool} userName={userName} live={kept} depth={depth} momentsPill={momentsPill}
      plate={build ? <OvrPlate ovr={baseResult.ovr} pos={POS_LONG[position]} title={archOf(position, baseResult.ovr, build, types)} stats={[[body.heightStr, 'HT'], [body.weightLbs, 'WT']]} /> : null} />,
    <ScreenPlayoffs key="playoffs" result={result} onNext={next} onPreSuperBowl={handlePreSuperBowl} adsDisabled={adsDisabled} nextLabel="GOAT status" />,
    // where the season ranks among the all-time top 25 at the position
    <ScreenGOAT key="goat" kind={position} result={result} wonAward={isOL ? protWon : mvpWon} onNext={next} userName={userName} buildPhoto={buildPhoto} build={build} sandboxed={sandbox} body={body} />,
    <ScreenFinal    key="final"    result={result} startOvr={baseResult.ovr} build={build} types={types} kind={position} onReset={handleReset} onBack={handleBack} mvpWon={mvpWon} protWon={protWon || !!result.award?.protector?.userWins} userName={userName} isSalaryMode={isSalaryMode} sandboxed={sandbox} />,
  ]
  // a steered season can't be backed out of: going back would replay the year and its decisions
  const canBack = screen > 0 && screen < screens.length - 1 && !(director && screen <= 2)

  return (
    <SimFrame sport="nfl" team={team} stage={STAGE_KEYS[screen]} onClickCapture={tapGuard.onClickCapture}>
      {team && (
        <SimHeader team={team} logo={team.logo} stages={STAGE_WORDS} at={screen} tag={team.isAllTime ? 'All-Time' : null}
          onBack={canBack ? () => setScreen(s => s - 1) : null}
          grades={[...(team.off != null ? [['OFF', offDefGrade(team.off)]] : []), ...(team.def != null ? [['DEF', offDefGrade(team.def)]] : [])]} />
      )}
      <SimAd off={adsDisabled} />
      {screens[screen]}
      <SiteFooter sport="nfl" />
      {mvpResult && (
        <MVPModal
          nextLabel="Continue to GOAT Status"
          result={result}
          mvpResult={mvpResult}
          onDismiss={handleMVPDismiss}
          toSuperBowl={!!mvpContinuation}
          isRB={isRB}
          isWR={isWR}
          isTE={isTE}
          isDB={isDB} isDL={isDL} isLB={isLB}
          isOL={isOL} isK={isK}
          userPhoto={isOL ? (build?.size?.photo ?? null) : isK ? (build?.power?.photo ?? null) : null}
          userName={userName}
        />
      )}
    </SimFrame>
  )
}
