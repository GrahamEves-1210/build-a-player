import React, { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } from 'react'
import { useFigureFace, usesDrawnHead } from '../lib/useFigureFace'
import { FillerHead, fitsFiller, FIG_NECK } from '../lib/fillerHead'
import { PhotoHead, photoId, FIG_NECK as NECK_FIT_PT } from '../lib/neckFit'
import { NameTag } from './app/NameTag'
import { createPortal } from 'react-dom'
import { useTapGuard } from '../lib/tapGuard'
import { teamSpinSig, readTeamSpin, dealTeamSpin } from '../lib/teamSpin'
import { NBA_TEAMS } from '../data/nba-teams'
import { BUCKET_ATTR } from '../data/nba-attrs'
import { NBA_GUARD_PLAYERS, GUARD_TYPES } from '../data/nba-guards'
import { NBA_BIG_PLAYERS, BIG_TYPES } from '../data/nba-bigs'
import NBA_HEADSHOTS from '../data/nba-headshots.json'
import { valToGrade, HEADSHOT_BASE, readableTextColor } from '../utils/simulation'
import { getBucketGuardArchetype, getBucketBigArchetype, TEAM_RATINGS, ALLTIME_TEAM_RATINGS, calcBucketOVR } from '../utils/bucketSimulation'
import { SAL_REP_TYPES, SAL_ATTR_MAP } from './BucketSalaryCap'
import QBAvatar from './QBAvatar'
import BucketFigureOverlay, { warmSkin, DEFAULT_SKIN } from './BucketFigureOverlay'
import { teamHint } from '../lib/teamHint'
import { SeasonShareSheet } from './app/SeasonShare'
import { buildBody } from './ReportCard'
import { leaderBoard } from '../lib/seasonFacts'
import { Promo32, SimFrame, SimHeader, SimGrid, ActionBar, PrimaryButton, ShareSquare, Working, OvrPlate, FigureStage, BuildRows, RecordHero, PulseFrame, Ticker, MomentCard, MilestoneList, WeekStrip, GameList, StatSheet, StatStrip, LeadersList, StandingsTable, AwardRows, ScoreBug, SpeedControl, SeriesPips, Between, EndCard, ResultHero, RankList, StoryList, SectionHead, SheetShell, GoatScreen, GoatHead, GoatChecking, GoatTicker, GoatMiss, GoatBanner } from './sim/SimKit'
import { bucketSeasonCard } from '../utils/seasonCard'
import SiteFooter from './SiteFooter'
import { IS_APP, APP_LOOK } from '../lib/platform'
// The app's season screen runs on the website too (site ads and promo stay)
const APP_SIM = IS_APP || APP_LOOK
import { RingCeremony, SeasonRewards } from './app/AppSeason'
import { createDirector } from '../lib/seasonDirector'
import { Pulse, RecordOverlay, useDirectedReveal, MomentsToggle } from './app/AppSeasonPlus'
import { savePos } from '../lib/seasonLive'
import { rampAdd, useRailOn, rampNoLeftRail } from '../lib/ads'
import { useCountUp as countUp } from '../lib/useCountUp'
import { useOnLeave } from './simFlow'
import { spectrumColor } from '../lib/gradeColors'
import { buildSpot } from '../lib/hoopSpot'

const gradeColor = spectrumColor   // one shade a step (lib/gradeColors.js)

// ─── Constants ─────────────────────────────────────────────────────────────────
const TEAM_MAP = Object.fromEntries(NBA_TEAMS.map(t => [t.short, t]))

const GOAT_75 = [
  { rank: 75, name: 'Dave DeBusschere',        team: 'NYK', rings: 2 },
  { rank: 74, name: 'Tracy McGrady',           team: 'ORL', rings: 0 },
  { rank: 73, name: 'Damian Lillard',          team: 'POR', rings: 0 },
  { rank: 72, name: 'Anthony Davis',           team: 'LAL', rings: 1 },
  { rank: 71, name: 'Dolph Schayes',           team: 'PHI', rings: 1 },
  { rank: 70, name: 'Carmelo Anthony',         team: 'DEN', rings: 0 },
  { rank: 69, name: 'Russell Westbrook',       team: 'OKC', rings: 0 },
  { rank: 68, name: 'Dennis Rodman',           team: 'CHI', rings: 5 },
  { rank: 67, name: 'Paul Arizin',             team: 'GSW', rings: 1 },
  { rank: 66, name: 'Lenny Wilkens',           team: 'OKC', rings: 0 },
  { rank: 65, name: 'Hal Greer',               team: 'PHI', rings: 1 },
  { rank: 64, name: 'Robert Parish',           team: 'BOS', rings: 4 },
  { rank: 63, name: 'Paul Pierce',             team: 'BOS', rings: 1 },
  { rank: 62, name: 'Shai Gilgeous-Alexander', team: 'OKC', rings: 0 },
  { rank: 61, name: 'Sam Jones',               team: 'BOS', rings: 10 },
  { rank: 60, name: 'Nate Archibald',          team: 'BOS', rings: 1 },
  { rank: 59, name: 'Elvin Hayes',             team: 'WAS', rings: 1 },
  { rank: 58, name: 'Willis Reed',             team: 'NYK', rings: 2 },
  { rank: 57, name: 'James Worthy',            team: 'LAL', rings: 3 },
  { rank: 56, name: 'Earl Monroe',             team: 'NYK', rings: 1 },
  { rank: 55, name: 'Pete Maravich',           team: 'NOP', rings: 0 },
  { rank: 54, name: 'Clyde Drexler',           team: 'POR', rings: 1 },
  { rank: 53, name: 'George Gervin',           team: 'SAS', rings: 0 },
  { rank: 52, name: 'Reggie Miller',           team: 'IND', rings: 0 },
  { rank: 51, name: 'James Harden',            team: 'HOU', rings: 0 },
  { rank: 50, name: 'Nate Thurmond',           team: 'GSW', rings: 0 },
  { rank: 49, name: 'Wes Unseld',              team: 'WAS', rings: 1 },
  { rank: 48, name: 'Ray Allen',               team: 'BOS', rings: 2 },
  { rank: 47, name: 'Jerry Lucas',             team: 'NYK', rings: 1 },
  { rank: 46, name: 'Bob McAdoo',              team: 'LAL', rings: 2 },
  { rank: 45, name: 'Bill Walton',             team: 'POR', rings: 2 },
  { rank: 44, name: 'Jason Kidd',              team: 'DAL', rings: 1 },
  { rank: 43, name: 'Gary Payton',             team: 'OKC', rings: 1 },
  { rank: 42, name: 'Walt Frazier',            team: 'NYK', rings: 2 },
  { rank: 41, name: 'Patrick Ewing',           team: 'NYK', rings: 0 },
  { rank: 40, name: 'Kevin McHale',            team: 'BOS', rings: 3 },
  { rank: 39, name: 'Rick Barry',              team: 'GSW', rings: 1 },
  { rank: 38, name: 'Steve Nash',              team: 'PHX', rings: 0 },
  { rank: 37, name: 'Dominique Wilkins',       team: 'ATL', rings: 0 },
  { rank: 36, name: 'Bob Pettit',              team: 'ATL', rings: 1 },
  { rank: 35, name: 'Bob Cousy',               team: 'BOS', rings: 6 },
  { rank: 34, name: 'Kawhi Leonard',           team: 'SAS', rings: 2 },
  { rank: 33, name: 'Scottie Pippen',          team: 'CHI', rings: 6 },
  { rank: 32, name: 'Allen Iverson',           team: 'PHI', rings: 0 },
  { rank: 31, name: 'Dwyane Wade',             team: 'MIA', rings: 3 },
  { rank: 30, name: 'Chris Paul',              team: 'PHX', rings: 0 },
  { rank: 29, name: 'George Mikan',            team: 'LAL', rings: 5 },
  { rank: 28, name: 'Isiah Thomas',            team: 'DET', rings: 2 },
  { rank: 27, name: 'John Havlicek',           team: 'BOS', rings: 8 },
  { rank: 26, name: 'David Robinson',          team: 'SAS', rings: 2 },
  { rank: 25, name: 'John Stockton',           team: 'UTA', rings: 0 },
  { rank: 24, name: 'Karl Malone',             team: 'UTA', rings: 0 },
  { rank: 23, name: 'Charles Barkley',         team: 'PHX', rings: 0 },
  { rank: 22, name: 'Kevin Garnett',           team: 'MIN', rings: 1 },
  { rank: 21, name: 'Elgin Baylor',            team: 'LAL', rings: 0 },
  { rank: 20, name: 'Jerry West',              team: 'LAL', rings: 1 },
  { rank: 19, name: 'Giannis Antetokounmpo',  team: 'MIL', rings: 1 },
  { rank: 18, name: 'Dirk Nowitzki',           team: 'DAL', rings: 1 },
  { rank: 17, name: 'Moses Malone',            team: 'PHI', rings: 1 },
  { rank: 16, name: 'Kevin Durant',            team: 'OKC', rings: 2 },
  { rank: 15, name: 'Julius Erving',           team: 'PHI', rings: 1 },
  { rank: 14, name: 'Nikola Jokic',            team: 'DEN', rings: 1 },
  { rank: 13, name: 'Wilt Chamberlain',        team: 'PHI', rings: 2 },
  { rank: 12, name: 'Oscar Robertson',         team: 'MIL', rings: 1 },
  { rank: 11, name: 'Bill Russell',            team: 'BOS', rings: 11 },
  { rank: 10, name: "Shaquille O'Neal",        team: 'LAL', rings: 4 },
  { rank:  9, name: 'Hakeem Olajuwon',         team: 'HOU', rings: 2 },
  { rank:  8, name: 'Stephen Curry',           team: 'GSW', rings: 4 },
  { rank:  7, name: 'Larry Bird',              team: 'BOS', rings: 3 },
  { rank:  6, name: 'Tim Duncan',              team: 'SAS', rings: 5 },
  { rank:  5, name: 'Kobe Bryant',             team: 'LAL', rings: 5 },
  { rank:  4, name: 'Magic Johnson',           team: 'LAL', rings: 5 },
  { rank:  3, name: 'Kareem Abdul-Jabbar',     team: 'LAL', rings: 6 },
  { rank:  2, name: 'Michael Jordan',          team: 'CHI', rings: 6 },
  { rank:  1, name: 'LeBron James',            team: 'CLE', rings: 4 },
]
const GOAT_MAP = Object.fromEntries(GOAT_75.map(g => [g.rank, g]))

// Visual-only ratings — display grades only, sim uses TEAM_RATINGS from bucketSimulation.js
const TEAM_VISUAL_RATINGS = {
  // EAST — 2025-26 season / 2026 outlook
  BOS: { off: 80, def: 78 }, // Still elite core, slight aging but championship-caliber
  CLE: { off: 76, def: 88 }, // Best defense in league, Mobley/Garland/Mitchell locked in
  NYK: { off: 83, def: 76 }, // Brunson-led contender, Finals experience
  DET: { off: 78, def: 74 }, // Cade Cunningham emerging as star, legit playoff team
  ORL: { off: 73, def: 80 }, // Franz/Banchero maturing, elite scheme defense
  IND: { off: 77, def: 62 }, // Haliburton system — top-5 offense, bottom-5 defense
  MIL: { off: 66, def: 64 }, // Post-Giannis rebuild, major regression
  PHI: { off: 77, def: 73 }, // Embiid availability drives everything
  ATL: { off: 75, def: 66 }, // Jalen Johnson-led offense, no defensive identity
  MIA: { off: 74, def: 82 }, // Giannis + Spoelstra system — legitimate East contender
  CHI: { off: 68, def: 66 }, // Middle-of-road, no clear direction
  TOR: { off: 68, def: 68 }, // Young core, patience mode
  CHA: { off: 66, def: 64 }, // Lottery team, LaMelo health a concern
  WAS: { off: 60, def: 58 }, // Full tear-down, asset accumulation
  BKN: { off: 58, def: 57 }, // Tank mode, no recognizable roster
  // WEST — 2025-26 season / 2026 outlook
  OKC: { off: 86, def: 86 }, // SGA + Chet + Jalen Williams — best team in NBA
  SAS: { off: 82, def: 85 }, // Wembanyama year 3 + De'Aaron Fox — legitimate Finals threat
  DEN: { off: 85, def: 72 }, // Jokic historically elite offense, defense remains liability
  LAL: { off: 82, def: 70 }, // Luka + AD — massive offense ceiling, defensive questions
  MIN: { off: 76, def: 84 }, // Anthony Edwards ascending, Gobert anchors elite defense
  HOU: { off: 80, def: 76 }, // Sengun/Amen Thompson — best young duo in West
  PHX: { off: 78, def: 68 }, // Durant/Booker still dangerous, no defensive buy-in
  MEM: { off: 70, def: 68 }, // Ja Morant healthy = good offense, leaky D
  GSW: { off: 75, def: 66 }, // Curry still dangerous, window closing fast
  DAL: { off: 70, def: 68 }, // Post-Luka rebuild, young pieces finding identity
  LAC: { off: 72, def: 70 }, // Competent but ceiling-less, treadmill team
  SAC: { off: 68, def: 62 }, // Post-Fox era, offensive identity lost
  POR: { off: 71, def: 70 }, // Scoot Henderson developing, improved defensive core
  NOP: { off: 63, def: 62 }, // Full reset mode
  UTA: { off: 60, def: 60 }, // Full tank, stockpiling picks
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
function offDefMeterPct(val) {
  return Math.min(100, Math.max(0, Math.round((val - 54) / (82 - 54) * 100)))
}
function offDefGrade(val) {
  if (val >= 84) return 'A+'
  if (val >= 80) return 'A'
  if (val >= 76) return 'A-'
  if (val >= 72) return 'B+'
  if (val >= 68) return 'B'
  if (val >= 64) return 'B-'
  if (val >= 60) return 'C+'
  if (val >= 56) return 'C'
  if (val >= 52) return 'C-'
  return 'D'
}

// the shared count-up (lib/useCountUp.js); runs once there's a number to count to
const useCountUp = (target, duration = 900, enabled = true) => countUp(target, { run: enabled && !!target, ms: duration })

function nbaScore(won) {
  const loserBase = 94 + Math.floor(Math.random() * 22)
  const margin    = 3  + Math.floor(Math.random() * 17)
  return won
    ? { myScore: loserBase + margin, oppScore: loserBase }
    : { myScore: loserBase, oppScore: loserBase + margin }
}

// ─── buildNBATimeline ──────────────────────────────────────────────────────────
function buildNBATimeline(myFinal, oppFinal) {
  const GAME_SECS = 2880
  const toPlays = total => {
    const plays = []
    let rem = total
    while (rem > 0) {
      if (rem >= 3 && Math.random() < 0.28) { plays.push(3); rem -= 3 }
      else if (rem >= 2) { plays.push(2); rem -= 2 }
      else { plays.push(1); rem -= 1 }
    }
    return plays
  }
  const myPlays = toPlays(myFinal)
  const oppPlays = toPlays(oppFinal)
  const all = [
    ...myPlays.map(pts => ({ team: 'me', pts })),
    ...oppPlays.map(pts => ({ team: 'opp', pts })),
  ]
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  const spacing = GAME_SECS / Math.max(1, all.length)
  return all.map((evt, i) => ({
    ...evt,
    gameSec: Math.round(spacing * i + Math.random() * spacing * 0.7 + 10),
  })).sort((a, b) => a.gameSec - b.gameSec)
}

// ─── SlotReel ──────────────────────────────────────────────────────────────────
const ITEM_H       = 44
const CENTER       = 2
const IDLE_MS_REEL = 1200

// target: the team the spin was dealt when it started (lib/teamSpin.js): the wheel comes to rest on it
function SlotReel({ label, items, spinning, idle, locked, getDisplay, getSub, onStop, target = null }) {
  const COPIES = useMemo(() => {
    const loopH  = items.length * ITEM_H
    const needed = Math.ceil(14000 / Math.max(loopH, 1))
    return Math.max(3, Math.min(needed, Math.ceil(99 / Math.max(items.length, 1))))
  }, [items])
  const allItems   = useMemo(() => Array.from({ length: COPIES }, () => items).flat(), [items, COPIES])
  const initOffset = useMemo(() => Math.floor(COPIES / 2) * items.length * ITEM_H + CENTER * ITEM_H, [COPIES, items])
  const posRef     = useRef(initOffset)
  const trackRef   = useRef(null)
  const rafRef     = useRef(null)
  const stopRef    = useRef(null)
  const onStopRef  = useRef(onStop)
  onStopRef.current = onStop

  useLayoutEffect(() => {
    if (trackRef.current)
      trackRef.current.style.transform = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
  })

  useEffect(() => {
    cancelAnimationFrame(rafRef.current)
    clearTimeout(stopRef.current)
    const loopH = items.length * ITEM_H
    const wrap  = () => { if (posRef.current >= initOffset + loopH) posRef.current -= loopH }

    if (spinning && target) {
      // the same speed curve as before, run by distance so it always stops on `target`
      const duration = 1900
      const KICK = 0.45
      const area = KICK + (1 - KICK) * 0.5
      const len = items.length
      const start = posRef.current
      let end = Math.ceil((start + (ITEM_H / 36) * duration * area) / ITEM_H)
      for (let n = 0; n < len && items[((end % len) + len) % len]?.short !== target.short; n++) end++
      const dist = end * ITEM_H - start
      const ease = t => {
        if (t < KICK) return t / area
        const u = (t - KICK) / (1 - KICK)
        return (KICK + (1 - KICK) * (u - u * u * u + (u * u * u * u) / 2)) / area
      }
      const startTime = performance.now()
      if (trackRef.current) trackRef.current.style.transition = 'none'
      const frame = now => {
        const t = Math.min((now - startTime) / duration, 1)
        let pos = start + dist * ease(t)
        const over = pos - initOffset - loopH
        if (over >= 0) pos -= Math.ceil((over + 1) / loopH) * loopH
        posRef.current = pos
        if (trackRef.current) trackRef.current.style.transform = `translate3d(0,${-(pos - CENTER * ITEM_H)}px,0)`
        if (t < 1) { rafRef.current = requestAnimationFrame(frame); return }
        stopRef.current = setTimeout(() => {
          const idx = Math.round(posRef.current / ITEM_H)
          onStopRef.current?.(items[((idx % len) + len) % len])
        }, 150)
      }
      rafRef.current = requestAnimationFrame(frame)
    } else if (spinning) {
      const duration  = 1600 + Math.random() * 600
      const startTime = performance.now()
      const MAX_VEL   = (ITEM_H / 36) * (0.93 + Math.random() * 0.10)
      let lastFrame   = startTime
      if (trackRef.current) trackRef.current.style.transition = 'none'
      const frame = (now) => {
        const elapsed = now - startTime
        const t       = Math.min(elapsed / duration, 1.0)
        const KICK    = 0.45
        const t2      = t < KICK ? 0 : (t - KICK) / (1 - KICK)
        const eased   = t2 * t2 * (3 - 2 * t2)
        const vel     = MAX_VEL * (1 - eased)
        const dt      = Math.min(now - lastFrame, 50)
        lastFrame = now
        posRef.current += vel * dt
        wrap()
        if (trackRef.current)
          trackRef.current.style.transform = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
        if (t >= 1.0) {
          const snapped = Math.round(posRef.current / ITEM_H) * ITEM_H
          posRef.current = snapped
          if (trackRef.current) {
            trackRef.current.style.transition = 'transform 140ms cubic-bezier(0.25,0.46,0.45,0.94)'
            trackRef.current.style.transform = `translate3d(0,${-(snapped - CENTER * ITEM_H)}px,0)`
          }
          stopRef.current = setTimeout(() => {
            if (trackRef.current) trackRef.current.style.transition = 'none'
            const idx    = Math.round(snapped / ITEM_H)
            const winner = items[((idx % items.length) + items.length) % items.length]
            onStopRef.current?.(winner)
          }, 150)
        } else {
          rafRef.current = requestAnimationFrame(frame)
        }
      }
      rafRef.current = requestAnimationFrame(frame)
    } else if (idle) {
      const VEL     = ITEM_H / IDLE_MS_REEL
      let lastFrame = performance.now()
      if (trackRef.current) trackRef.current.style.transition = 'none'
      const frame = (now) => {
        const dt = Math.min(now - lastFrame, 50)
        lastFrame = now
        posRef.current += VEL * dt
        wrap()
        if (trackRef.current)
          trackRef.current.style.transform = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
        rafRef.current = requestAnimationFrame(frame)
      }
      rafRef.current = requestAnimationFrame(frame)
    }
    return () => { cancelAnimationFrame(rafRef.current); clearTimeout(stopRef.current) }
  }, [spinning, idle, items, initOffset])

  return (
    <div className={`reel-outer${locked ? ' reel-locked' : ''}`}>
      <div className="reel-label">{label}</div>
      <div className="reel-window">
        <div className="reel-selector" />
        <div ref={trackRef} className="reel-track" style={{ willChange: 'transform' }}>
          {allItems.map((item, i) => (
            <div key={i} className="reel-row" style={{ height: ITEM_H }}>
              <div className="reel-primary">{getDisplay(item)}</div>
              {getSub && <div className="reel-secondary">{getSub(item)}</div>}
            </div>
          ))}
        </div>
      </div>
      {locked && <div className="reel-locked-pip" />}
    </div>
  )
}

// ─── Live NBA Playoff Game ─────────────────────────────────────────────────────
const NBA_GAME_SECS  = 2880
// Home court by game: true = higher seed (lower number) is home
const NBA_HOME_PATTERN = [true, true, false, false, true, false, true]

function NBAPlayoffGame({ gameNum, seriesName, oppShort, myColor, myShort, myFinal, oppFinal, won, isHome = false, speedMult = 1, paused = false, mySeed = null, oppSeed = null, onDone }) {
  const TOTAL_TICK = 50  // constant: GAME_MS/TICK_MS = (2500*sm)/(50*sm) = 50

  const [phase,    setPhase]    = useState('pre')
  const [gameSec,  setGameSec]  = useState(0)
  const [myScore,  setMyScore]  = useState(0)
  const [oppScore, setOppScore] = useState(0)
  const [visEvt,   setVisEvt]   = useState(null)
  const [evtKey,   setEvtKey]   = useState(0)
  const [noAnim,   setNoAnim]   = useState(false)
  const [events]               = useState(() => buildNBATimeline(myFinal, oppFinal))
  const tickRef       = useRef(0)
  const evtIdxRef     = useRef(0)
  const myScoreRef    = useRef(0)
  const oppScoreRef   = useRef(0)
  const ivRef         = useRef(null)
  const doneRef       = useRef(false)
  const phaseRef      = useRef('pre')
  const speedMultRef  = useRef(speedMult)
  const tickFnRef     = useRef(null)

  const pausedRef = useRef(paused)

  // Keep speed/pause refs current and restart interval mid-game if speed or pause changes
  useEffect(() => {
    speedMultRef.current = speedMult
    pausedRef.current = paused
    if (phaseRef.current === 'live' && tickFnRef.current) {
      clearInterval(ivRef.current)
      if (!paused) {
        ivRef.current = setInterval(tickFnRef.current, 50 * speedMult)
      }
    }
  }, [speedMult, paused])

  useEffect(() => {
    const tick = () => {
      tickRef.current++
      const t  = tickRef.current
      const gs = Math.min(NBA_GAME_SECS - 1, Math.round((t / TOTAL_TICK) * NBA_GAME_SECS))
      setGameSec(gs)
      while (evtIdxRef.current < events.length && events[evtIdxRef.current].gameSec <= gs) {
        const e = events[evtIdxRef.current]
        if (e.team === 'me') { myScoreRef.current += e.pts; setMyScore(myScoreRef.current) }
        else { oppScoreRef.current += e.pts; setOppScore(oppScoreRef.current) }
        setVisEvt(e); setEvtKey(k => k + 1)
        evtIdxRef.current++
      }
      if (t >= TOTAL_TICK && !doneRef.current) {
        clearInterval(ivRef.current)
        setNoAnim(true)
        if (myScoreRef.current !== myFinal)   setMyScore(myFinal)
        if (oppScoreRef.current !== oppFinal) setOppScore(oppFinal)
        setGameSec(NBA_GAME_SECS - 1)
        phaseRef.current = 'post'
        setPhase('post')
        doneRef.current = true
        setTimeout(onDone, 1260)
      }
    }
    tickFnRef.current = tick

    const pre = setTimeout(() => {
      phaseRef.current = 'live'
      setPhase('live')
      if (!pausedRef.current) {
        ivRef.current = setInterval(tick, 50 * speedMultRef.current)
      }
    }, 600)
    return () => { clearTimeout(pre); clearInterval(ivRef.current) }
  }, [])

  const q        = Math.min(3, Math.floor(gameSec / 720))
  const qSec     = 720 - (gameSec % 720)
  const progress = gameSec / (NBA_GAME_SECS - 1)
  const oppColor = TEAM_MAP[oppShort]?.color ?? '#888'
  // (no scoring list: a basketball game has too many baskets for one, owner 11-30)
  const me = { short: myShort, logo: `/logos/nba/${myShort}.png`, color: myColor, seed: mySeed ? `#${mySeed}` : null, score: myScore, me: true }
  const them = { short: oppShort, logo: `/logos/nba/${oppShort}.png`, color: oppColor, seed: oppSeed ? `#${oppSeed}` : null, score: oppScore }
  return (
    <>
      <ScoreBug label={`${seriesName} · Game ${gameNum}`} info={isHome ? `Home · ${myShort}` : `Away · at ${oppShort}`} title={seriesName === 'NBA Finals'}
        away={isHome ? them : me} home={isHome ? me : them}
        phase={phase} clock={phase === 'live' ? `Q${q + 1} · ${Math.floor(qSec / 60)}:${String(qSec % 60).padStart(2, '0')}` : phase === 'post' ? 'Final' : null}
        progress={phase === 'post' ? 1 : progress}
        evt={visEvt ? `${visEvt.pts >= 3 ? '3PT' : visEvt.pts >= 2 ? '2PT' : 'FT'} · ${visEvt.team === 'me' ? myShort : oppShort}` : null}
        result={`${won ? 'Won' : 'Lost'} · ${myFinal}–${oppFinal}`} win={won} />
    </>
  )
}

// ─── ScreenTeamSpin ────────────────────────────────────────────────────────────
// anyTeam: every team is on offer (Squad Builder), not only the build's
export function TeamSpinModal({ isCustomMode, onTeamSelected, build = {}, anyTeam = false, eyebrow = 'Simulate Season', subheading = 'From the build', onCancel = null }) {
  useLayoutEffect(() => rampNoLeftRail(), [])   // (a spin: no left rail while it's up, lib/ads.js)
  const tapGuard = useTapGuard()   // the second tap on Simulate isn't a spin
  const [phase,      setPhase]      = useState('idle')
  const [result,     setResult]     = useState(null)
  const [spinCount,  setSpinCount]  = useState(0)
  const [mode,       setMode]       = useState(isCustomMode ? 'pick' : 'spin')
  const [search,     setSearch]     = useState('')

  // Sandbox: any of the 30 teams. Normal mode: only the teams actually
  // represented in the player's build (the 9-10 drafted attribute sources).
  const draftedTeamsPool = useMemo(() => {
    const shorts = [...new Set(Object.values(build).filter(Boolean).map(c => c.team))]
    return shorts.map(s => NBA_TEAMS.find(t => t.short === s)).filter(Boolean)
  }, [build])
  const pickPool = isCustomMode || anyTeam ? NBA_TEAMS : draftedTeamsPool

  const items = useMemo(() => [...NBA_TEAMS].sort(() => Math.random() - 0.5), [spinCount])

  // The spin counts the moment it starts (lib/teamSpin.js): its team is dealt and kept with the build, so
  // Pick, Cancel or a reload mid-spin can't throw it away. Once a build has spun, it's the spin's team
  const sig = useMemo(() => (NBA_TEAMS.some(t => !pickPool.includes(t)) ? teamSpinSig(eyebrow, build, NBA_TEAMS) : null), [pickPool]) // eslint-disable-line react-hooks/exhaustive-deps
  const [spun, setSpun] = useState(() => !!readTeamSpin(sig, NBA_TEAMS))
  const [target, setTarget] = useState(null)
  const locked = spun || phase !== 'idle'

  const handleSpin = () => {
    if (phase === 'spinning' || phase === 'done') return
    setResult(null)
    setTarget(dealTeamSpin(sig, NBA_TEAMS))
    setSpun(true)
    setSpinCount(c => c + 1)
    setPhase('spinning')
  }

  const handleStop = useCallback((team) => {
    setResult(team)
    setPhase('done')
    setTimeout(() => onTeamSelected(team), 400)
  }, [onTeamSelected])

  const handlePickTeam = (team) => {
    setResult(team)
    setTimeout(() => onTeamSelected(team), 800)
  }

  const filteredTeams = useMemo(() => {
    if (!search) return pickPool
    const s = search.toLowerCase()
    return pickPool.filter(t =>
      t.name.toLowerCase().includes(s) || t.short.toLowerCase().includes(s)
    )
  }, [search, pickPool])

  const cardStyle = result
    ? { '--tpm-color': result.color, borderColor: result.color + '55', boxShadow: `0 0 32px ${result.color}22, 0 32px 80px rgba(0,0,0,0.55)` }
    : undefined

  return (
    <div className="tpm-overlay" onClickCapture={tapGuard.onClickCapture}>
      <div className={`tpm-card${mode === 'pick' ? ' tpm-card-pick' : ''}`} style={cardStyle}>
        <div className="tpm-eyebrow">{eyebrow}</div>
        <div className="tpm-heading">{mode === 'pick' ? 'Pick a Team' : 'Spin a Team'}</div>

        <div className="tpm-mode-tabs">
          <button
            className={`tpm-tab${mode === 'spin' ? ' tpm-tab-active' : ''}`}
            onClick={() => { if (locked) return; setMode('spin'); setResult(null); setSearch(''); setPhase('idle') }}
          >Spin</button>
          <button
            className={`tpm-tab${mode === 'pick' ? ' tpm-tab-active' : ''}`}
            onClick={() => { if (locked) return; setMode('pick'); setResult(null); setPhase('idle') }}
            disabled={locked}
          >Pick</button>
        </div>

        {mode === 'spin' ? (
          <>
            <div className="reels-wrap tpm-reels">
              <div className="reel-tri reel-tri-l" />
              <div className="reels-row">
                <SlotReel
                  label="TEAM"
                  items={items}
                  spinning={phase === 'spinning'}
                  idle={phase === 'idle'}
                  locked={phase === 'done'}
                  getDisplay={t => t.short}
                  getSub={t => t.name.split(' ').slice(-1)[0]}
                  target={target}
                  onStop={handleStop}
                />
              </div>
              <div className="reel-tri reel-tri-r" />
            </div>

            <button
              className="spin-btn"
              onClick={handleSpin}
              disabled={phase === 'spinning' || phase === 'done'}
            >
              SPIN
            </button>
          </>
        ) : (
          <div className="tpm-pick-wrap">
            {result ? (
              <div className="tpm-result" style={{ '--tpm-color': result.color }}>
                <div className="tpm-result-bg" />
                <img src={`/logos/nba/${result.short}.png`} alt={result.name} className="tpm-result-logo" />
                <div className="tpm-result-name">{result.name}</div>
                              </div>
            ) : (
              <>
                <div className="tpm-subheading">{subheading}</div>
                <input
                  className="tpm-pick-search"
                  placeholder="Search teams…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  autoComplete="off"
                />
                <div className="tpm-team-grid">
                  {filteredTeams.map(team => (
                    <button
                      key={team.short}
                      className="tpm-team-btn"
                      style={{ '--t-color': team.color }}
                      onClick={() => handlePickTeam(team)}
                    >
                      <img src={`/logos/nba/${team.short}.png`} alt={team.short} className="tpm-team-logo" />
                                          </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
        {onCancel && <button className="ag-btn ag-btn--ghost tpm-cancel" onClick={onCancel}>CANCEL</button>}
      </div>
    </div>
  )
}

// ─── Shared bucket figure constants ────────────────────────────────────────────
const BUCKET_FIG_W       = 936
const BUCKET_FIG_H       = 897
const BUCKET_FIGURE_SCALE = 1.10
const BUCKET_HEAD        = { ax: 468, ay: 74, r: 54 }
const BUCKET_COLLAR_AY   = 140

// Reusable player model — exact same headshot math as ScreenBuild/ScreenFinal
export function BucketModelFigure({ build, team, className = '', style = {}, headYOffset = 0, photoKey = 'basketballIQ' }) {
  const modelRef   = useRef(null)
  const [modelW, setModelW] = useState(0)
  const [hsImgRatio, setHsImgRatio] = useState(1.333)

  const monoTeamBuild = team
    ? Object.fromEntries(Object.entries(build).map(([k, v]) => [k, v ? { ...v, teamColor: team.color, teamColor2: team.color2, team: team.short } : v]))
    : build

  // (the app shows no photos: a drawn face in his skin tone instead, lib/useFigureFace.js)
  const drawnHead = useFigureFace(build[photoKey])
  const bucketPhoto = usesDrawnHead(build[photoKey]?.photo) ? drawnHead : (build[photoKey]?.photo || null)

  useLayoutEffect(() => {
    if (!modelRef.current) return
    const compute = () => setModelW(modelRef.current?.offsetWidth ?? 0)
    compute()
    const ro = new ResizeObserver(compute)
    ro.observe(modelRef.current)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!bucketPhoto) { setHsImgRatio(1.333); return }
    const img = new Image()
    img.onload = () => setHsImgRatio(img.naturalHeight / img.naturalWidth)
    img.src = bucketPhoto
  }, [bucketPhoto])

  const scale     = modelW / BUCKET_FIG_W
  const hx        = 50
  const collarY   = 50 + (BUCKET_COLLAR_AY / BUCKET_FIG_H * 100 - 50) * BUCKET_FIGURE_SCALE
  const hpx       = BUCKET_HEAD.r * 2 * scale * 1.805 * BUCKET_FIGURE_SCALE * 1.05
  const fc        = drawnHead ? null : build['basketballIQ']?.faceCenter
  const R         = hsImgRatio
  const objPosY   = fc && Math.abs(R - 1) > 0.05
    ? Math.max(0, Math.min(100, 100 * (0.58 - (fc[1] / 100) * R) / (1 - R)))
    : (fc ? fc[1] : 50)
  const faceScale = fc ? Math.max(0.93, Math.min(1.12, 1 + (42 - fc[1]) * 0.014)) : 1

  return (
    <div ref={modelRef} className={`simp-team-model simp-team-model--bucket ${className}`} style={style}>
      <img
        src="/basketballsilhouetteheadless.png"
        alt="" className="simp-sil-ghost" draggable={false}
        style={{ transform: 'scale(1.10)', transformOrigin: 'center center', zIndex: 4 }}
      />
      <BucketFigureOverlay build={monoTeamBuild} backCollar={!fitsFiller(bucketPhoto)} />
      {/* (the clean build's filler head: placed by its neck, flush in the V-neck, lib/fillerHead.jsx) */}
      {fitsFiller(bucketPhoto) && modelW > 0 && (
        <FillerHead key={bucketPhoto} src={bucketPhoto} unit={scale * BUCKET_FIGURE_SCALE} skin={warmSkin(build[photoKey]?.skinColor || DEFAULT_SKIN, -40)}
          left={`${50 + (FIG_NECK.x / BUCKET_FIG_W * 100 - 50) * BUCKET_FIGURE_SCALE}%`}
          top={`${50 + (FIG_NECK.y / BUCKET_FIG_H * 100 - 50) * BUCKET_FIGURE_SCALE}%`} />
      )}
      {bucketPhoto && !fitsFiller(bucketPhoto) && modelW > 0 && (() => {
        const isGeneric = bucketPhoto === '/genericdark.webp' || bucketPhoto === '/genericlight.webp'
        const isGenericLight = bucketPhoto === '/genericlight.webp'
        const genericYAdj = isGenericLight ? 2.5 : isGeneric ? 4.5 : 0
        const legacy = (
        <div style={{
          position: 'absolute',
          left: `${hx}%`, top: `${collarY}%`,
          width: `${hpx}px`, height: `${hpx}px`,
          transform: `translate(calc(-50% + ${0.75 + (isGeneric ? 0.75 : 0)}px), calc(-89% + ${4 + headYOffset + genericYAdj}px))`,
          overflow: 'hidden', borderRadius: '50%', pointerEvents: 'none', zIndex: 1,
          WebkitMaskImage: 'radial-gradient(ellipse 82% 78% at 50% 45%, black 52%, transparent 84%)',
          maskImage: 'radial-gradient(ellipse 82% 78% at 50% 45%, black 52%, transparent 84%)',
        }}>
          <img src={bucketPhoto} alt="" draggable={false}
            onError={e => { e.currentTarget.parentElement.style.display = 'none' }}
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              objectFit: 'cover', objectPosition: `50% ${objPosY}%`,
              transform: `scale(${isGenericLight ? faceScale * 1.05 : faceScale})`, transformOrigin: `50% ${objPosY}%`,
              filter: 'saturate(0.75) contrast(1.05)',
            }}
          />
        </div>
        )
        // a real NBA headshot: placed by its measured neck, flush in the V-neck (lib/neckFit.jsx); the framing above
        // is its fallback
        if (!photoId(bucketPhoto)) return legacy
        return (
          <PhotoHead key={bucketPhoto} src={bucketPhoto} chip={build[photoKey]} unit={scale * BUCKET_FIGURE_SCALE} fallback={legacy} nudge={false}
            left={`${50 + (NECK_FIT_PT.x / BUCKET_FIG_W * 100 - 50) * BUCKET_FIGURE_SCALE}%`}
            top={`${50 + (NECK_FIT_PT.y / BUCKET_FIG_H * 100 - 50) * BUCKET_FIGURE_SCALE}%`} />
        )
      })()}
    </div>
  )
}

// ─── Screen 0: Build Overview ─────────────────────────────────────────────────

function ScreenBuild({ result, build, types, attrMap, onNext, isSalaryMode = false, momentsPill = null }) {
  const { ovr, position, team } = result
  const archetype  = position === 'big'
    ? getBucketBigArchetype(ovr, build, types)
    : getBucketGuardArchetype(ovr, build, types)
  const [rowsVisible, setRowsVisible] = useState(0)
  const filled = types.filter(t => build[t])
  const body = useMemo(() => buildBody(build, { isBucket: true }), [build])

  useEffect(() => {
    let i = 0, t
    const tick = () => {
      if (i >= filled.length) return
      i++; setRowsVisible(i)
      t = setTimeout(tick, 80)
    }
    t = setTimeout(tick, 600)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const plate = <OvrPlate ovr={filled.length ? ovr : null} pos={position === 'big' ? 'Big' : 'Guard'} title={archetype} stats={[[body.heightStr, 'HT'], [body.weightLbs, 'WT']]} />
  return (
    <SimGrid rail={<>
      <div className="bap-panel bap-panel--raised sk-desk">{plate}</div>
      <ActionBar><PrimaryButton onClick={onNext} data-whistle>Tip off the season</PrimaryButton></ActionBar>
      {momentsPill && <div className="sk-optrow sk-desk"><span><b>Key moments</b><small>The season stops on its big calls</small></span>{momentsPill}</div>}
    </>} mainLabel="Tip-off" tabs={IS_APP && [{ key: 'build', label: 'The build', desk: 'main', node: (
      <section className="sk-sec">
        <SectionHead small className="is-bare">The build</SectionHead>
        <BuildRows reveal={rowsVisible} rows={filled.map(t => {
          const meta = attrMap[t] ?? { label: t, hex: '#888' }
          const data = build[t]
          const displayVal = t === 'size' ? Math.min(11, data.val + 1) : data.val
          return { key: t, label: meta.label, name: data.qbFull, val: displayVal, avatar: <QBAvatar who={data} photo={data.photo} team={data.team} color={data.teamColor} size={44} logoDir="/logos/nba/" faceCenter={data.faceCenter} /> }
        })} />
      </section>
    ) }]}>
      <div className="sk-phone">{plate}</div>
      {momentsPill && <div className="sk-optrow sk-phone"><span><b>Key moments</b><small>The season stops on its big calls</small></span>{momentsPill}</div>}
      {team && <FigureStage><BucketModelFigure build={build} team={team} photoKey={isSalaryMode ? 'size' : 'basketballIQ'} /></FigureStage>}
      {/* (the website: the page as it was before the app overhaul) */}
      {!IS_APP && (
        <section className="sk-sec">
          <SectionHead small className="is-bare">The build</SectionHead>
          <BuildRows reveal={rowsVisible} rows={filled.map(t => {
            const meta = attrMap[t] ?? { label: t, hex: '#888' }
            const data = build[t]
            const displayVal = t === 'size' ? Math.min(11, data.val + 1) : data.val
            return { key: t, label: meta.label, name: data.qbFull, val: displayVal, avatar: <QBAvatar who={data} photo={data.photo} team={data.team} color={data.teamColor} size={44} logoDir="/logos/nba/" faceCenter={data.faceCenter} /> }
          })} />
        </section>
      )}
    </SimGrid>
  )
}

// ─── Season Stat Components ───────────────────────────────────────────────────
// The season's stat block (the kit's StatSheet): per game first, the NBA's own way, then the season's totals; points
// in the team's colour, the scoring rank as a tag when there's a league to rank in
function StatCard({ r, name, board = null }) {
  const gp = r.games?.length ?? 82
  const n = v => (v == null ? null : Number(v))
  const tot = v => (v == null ? null : Math.round(Number(v) * gp).toLocaleString())
  const pct = v => (v != null ? `${v}%` : null)
  const cols = [['gp', 'GP'], ['pts', 'PTS'], ['reb', 'REB'], ['ast', 'AST'], ['stl', 'STL'], ['blk', 'BLK'], ['tov', 'TOV'], ['fg', 'FG%'], ['tp', '3P%'], ['ft', 'FT%'], ['per', 'PER']].map(([key, label]) => ({ key, label }))
  const rows = [
    // (one line, the way basketball's stats read: per game, games played first; owner 12-01: no second row)
    { label: 'Per game', cells: { gp, pts: n(r.ppg)?.toFixed(1), reb: n(r.rpg)?.toFixed(1), ast: n(r.apg)?.toFixed(1), stl: n(r.spg)?.toFixed(1), blk: n(r.bpg)?.toFixed(1), tov: n(r.tov)?.toFixed(1), fg: pct(r.fgPct), tp: pct(r.threePct), ft: pct(r.ftPct), per: r.per } },
  ]
  const tag = board?.rank ? { text: board.rank === 1 ? 'Leads the league in scoring' : `No. ${board.rank} in the league in scoring`, top: board.rank === 1 } : null
  return <StatSheet name={name} meta={`${r.team?.short ?? '—'} · ${r.position === 'big' ? 'Big' : 'Guard'}`} cols={cols} rows={rows} lead="pts" per={6} tags={tag ? [tag] : []} color={r.team?.color} />
}

// ─── Screen 1: Regular Season ─────────────────────────────────────────────────
const CONF_LABEL = { east: 'Eastern', west: 'Western' }

function ConferenceStandings({ standings, myShort, conf }) {
  if (!standings?.length) return null
  const topWins = standings[0].wins
  const topLosses = standings[0].losses ?? 82 - topWins
  const rows = standings.map((row, i) => ({
    short: row.short, logo: `/logos/nba/${row.short}.png`, w: row.wins, l: row.losses ?? 82 - row.wins, me: row.short === myShort,
    // games behind: half of (the wins gap + the losses gap), as the NBA counts it
    gb: i === 0 ? '-' : (((topWins - row.wins) + ((row.losses ?? 82 - row.wins) - topLosses)) / 2).toFixed(1).replace('.0', ''),
  }))
  return <StandingsTable title={`${CONF_LABEL[conf] ?? ''} Conference`} rows={rows} lines={{ 6: 'Play-in', 10: 'Out' }} />
}

// a stretch of the season (the last ten games): the record and his averages
function Stretch({ games, from, to }) {
  const slice = games.slice(from, to)
  if (!slice.length) return null
  const w = slice.filter(g => g.won).length
  const avg = k => (slice.reduce((s, g) => s + (g[k] ?? 0), 0) / slice.length).toFixed(1)
  return (
    <div className="bap-panel sk-stretch">
      <span className="bap-eyebrow">{slice.length >= 10 ? 'Last 10 games' : `First ${slice.length} ${slice.length === 1 ? 'game' : 'games'}`} · {from + 1}–{to}</span>
      <StatStrip items={[[`${w}–${slice.length - w}`, 'Record', w >= slice.length - w ? 'w' : 'l'], [avg('pts'), 'PPG'], [avg('reb'), 'RPG'], [avg('ast'), 'APG']]} size={26} />
    </div>
  )
}


const awardRow = (key, award, x, line) => x && ({
  key, award, his: !!x.isPlayer, line,
  name: x.isPlayer ? <NameTag name={x.name} self /> : x.name,
  avatar: <img src={`/logos/nba/${x.team}.png`} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden' }} />,
})

function ScreenSeason({ result, awards, onNext, adsDisabled = false, isAllTime = false, director = null, onFinal = null, pool = null, userName = 'Guest', live = null, momentsPill = null, plate = null }) {
  const { games = [], madePlayoffs, seed: rawSeed, playoffRounds = [], conference, ppg, rpg, apg, spg, bpg, tov, fgPct, threePct, ftPct, per, standings, team } = result
  const dr = useDirectedReveal({ director, pace: 70, onFinal, live: live && !live.booked ? live : null })
  const playinRound = playoffRounds.find(r => r.type === 'playin' && r.advanced)
  const seed = playinRound?.newSeed ?? rawSeed
  const [phase,       setPhase]       = useState('playing')   // (no Simulating season beat, owner 11-30: the season starts at once)
  const [revealed,    setRevealed]    = useState(0)
  const [awardsPhase, setAwardsPhase] = useState(0)
  const allDone = director ? dr.done : revealed === games.length
  // the scoring leaders, worked out once the season is in (the stat block's rank tag and the leaders list)
  const board = useMemo(() => (allDone && director && pool ? leaderBoard({ sport: 'bucket', pos: result.position, pool, seed: director.seed, you: { name: userName, team: team?.short, value: ppg }, league: isAllTime ? (result.position === 'big' ? NBA_BIG_PLAYERS : NBA_GUARD_PLAYERS) : null }) : null), [allDone]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!allDone || adsDisabled || window.innerWidth > 768) return
    rampAdd([{ type: 'standard_iab_cntr1', selectorId: 'ramp-cntr1-square' }])
  }, [allDone]) // eslint-disable-line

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
        t = setTimeout(revealNext, 45)
      }
      revealNext()
    }, 0)
    return () => { clearTimeout(loadTimer); clearTimeout(t) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the awards land one after another once the season's in
  useEffect(() => {
    if (!allDone) return undefined
    const base = 900
    const ts = [1800, 2150, 2900, 3200, 3800].map((ms, i) => setTimeout(() => setAwardsPhase(i + 1), base + ms))
    return () => ts.forEach(clearTimeout)
  }, [allDone])

  if (phase === 'loading') return <Working label="Simulating season" />
  const shown = director ? dr.games : games.slice(0, revealed)
  const total = director ? dr.total : games.length
  const w = shown.filter(g => g.won).length
  const seedLabel = !allDone ? null : madePlayoffs ? (playinRound ? `Through the play-in · #${seed} seed` : `#${seed} seed · ${CONF_LABEL[conference] ?? ''}`) : rawSeed <= 10 ? `Play-in · #${rawSeed}` : 'Missed the playoffs'
  const mvp  = awards?.mvp
  const dpoy = awards?.dpoy
  const awardRows = [
    awardsPhase >= 2 && awardRow('mvp', 'Most Valuable Player', mvp, mvp && `${mvp.ppg} PPG · ${mvp.rpg} RPG · ${mvp.apg} APG`),
    awardsPhase >= 4 && awardRow('dpoy', 'Defensive Player of the Year', dpoy, dpoy && `${dpoy.spg} SPG · ${dpoy.bpg} BPG`),
  ].filter(Boolean)
  return (
    <SimGrid rail={<>
      {awardsPhase >= 5 && <ActionBar><PrimaryButton onClick={onNext}>Enter the playoffs</PrimaryButton></ActionBar>}
      {plate && !allDone && <div className="bap-panel bap-panel--raised sk-desk">{plate}</div>}
      {!IS_APP && allDone && <StatCard r={result} name={userName} board={board} />}
      {!IS_APP && allDone && awards && (awardsPhase === 0 ? <Working label="Tallying the votes" ms={2400} /> : <AwardRows title="Season awards" rows={awardRows} />)}
      {!IS_APP && allDone && board && <LeadersList name={userName} board={board} />}
      {allDone && !adsDisabled && <div id="ramp-cntr1-square" className="simp-season-ad" />}
    </>} mainLabel="Season" tabs={IS_APP && [
      allDone && { key: 'stats', label: 'Stats', node: <StatCard r={result} name={userName} board={board} /> },
      allDone && awards && { key: 'awards', label: 'Awards', node: awardsPhase === 0 ? <Working label="Tallying the votes" ms={2400} /> : <AwardRows title="Season awards" rows={awardRows} /> },
      allDone && board && { key: 'leaders', label: 'Leaders', node: <LeadersList name={userName} board={board} /> },
      allDone && { key: 'table', label: 'Table', desk: 'main', node: <ConferenceStandings standings={standings} myShort={team?.short} conf={conference} /> },
    ]}>
      <SectionHead end={momentsPill}>{isAllTime ? 'All-Time regular season' : 'Regular season'}</SectionHead>
      <RecordHero w={w} l={shown.length - w} label={allDone ? `Final · ${total} games` : `Game ${shown.length} of ${total}`} sub={seedLabel} tone={allDone ? (madePlayoffs ? 'w' : 'l') : null} />
      {director && <PulseFrame><Pulse games={dr.games} total={dr.total} playoffWins={44} /></PulseFrame>}
      {director && <Ticker items={dr.headlines} />}
      {/* only the moments get a card: a card per game flashed by too fast to read */}
      {director && dr.moment && <MomentCard moment={dr.moment} onPick={dr.choose} onTurnOff={dr.turnOff} />}
      {director && dr.record && <RecordOverlay record={dr.record} name={userName} onClose={dr.clearRecord} />}
      <section className="sk-sec">
        <SectionHead small count={`${shown.length}/${total}`}>The season</SectionHead>
        <WeekStrip games={director ? director.games : games} revealed={shown.length} total={total} />
      </section>
      {/* (the milestones under the W/L strip, owner 11-30) */}
      {director && <MilestoneList items={dr.fresh} />}
      {director && dr.k >= 10 && !dr.moment && (
        <Stretch games={director.games} from={Math.max(0, dr.k - 10)} to={dr.k} />
      )}
      {!IS_APP && allDone && <ConferenceStandings standings={standings} myShort={team?.short} conf={conference} />}
    </SimGrid>
  )
}

// ─── Screen 4: GOAT Status ────────────────────────────────────────────────────
function computeGoatRank(result, awards) {
  const { ovr, ppg = 0, rpg = 0, apg = 0, spg = 0, bpg = 0, champion = false } = result
  if (ovr < 92) return null

  const wonMVP  = !!(awards?.mvp?.isPlayer)
  const wonDPOY = !!(awards?.dpoy?.isPlayer)

  // Base rank from OVR — 92→75, 95→46, 97→26, 99→7 (before floors)
  const baseRank = Math.round(75 - ((ovr - 92) / 7) * 68)

  // Stats nudge — capped at 8 positions total
  const statScore =
    Math.max(0, ppg - 24) * 0.5 +
    Math.max(0, rpg - 9)  * 0.4 +
    Math.max(0, apg - 7)  * 0.4 +
    Math.max(0, spg - 1.8) * 0.8 +
    Math.max(0, bpg - 1.8) * 0.8
  const statBoost = Math.min(8, Math.round(statScore * 1.2))

  // Accolades — ring worth less than MVP; #1 still requires 99 OVR + MVP + ring
  const champBoost = champion ? 2 : 0
  const mvpBoost   = wonMVP  ? 4 : 0
  const dpoyBoost  = wonDPOY ? 2 : 0

  let rank = baseRank - statBoost - champBoost - mvpBoost - dpoyBoost

  // Very hard to crack top 10 without a championship (rank 10 possible with elite build)
  if (!champion) rank = Math.max(rank, 10)

  // Rank 3 requires championship + 97+ OVR (MVP not required)
  if (rank <= 3 && !(champion && ovr >= 97)) rank = 4

  // Rank 2 requires MVP + championship + 97+ OVR
  if (rank <= 2 && !(wonMVP && champion && ovr >= 97)) rank = 3

  // #1 requires MVP + championship + 99 OVR
  if (rank <= 1 && !(wonMVP && champion && ovr >= 99)) rank = 2

  return Math.max(1, Math.min(75, rank))
}

// When player inserts at playerRank, everyone at playerRank+ shifts down one
function getEffectiveEntry(displayRank, playerRank) {
  if (displayRank < playerRank)  return GOAT_MAP[displayRank]
  if (displayRank === playerRank) return null
  return GOAT_MAP[displayRank - 1] ?? null
}

function GoatAvatar({ entry, isPlayer, playerTeam, playerTeamColor, size = 56, photo: own = null }) {
  const teamShort  = isPlayer ? playerTeam : entry?.team
  const teamObj    = TEAM_MAP[teamShort]
  const color      = isPlayer ? playerTeamColor : teamObj?.color
  const headshotId = !isPlayer ? NBA_HEADSHOTS[entry?.name] : null
  const photo      = isPlayer ? own : headshotId ? `${HEADSHOT_BASE}/nba/${headshotId}.webp` : null
  return <QBAvatar photo={photo} team={teamShort} color={color} size={size} logoDir="/logos/nba/" who={isPlayer ? null : entry} />
}

function ScreenGOAT({ result, awards, onNext, userName = 'Guest', iqPhoto = null }) {
  const { ovr, team } = result
  const playerRank   = computeGoatRank(result, awards)
  const qualified    = playerRank !== null
  const [phase,       setPhase]      = useState('checking')
  const [tickerRank,  setTickerRank] = useState(76)
  const listRef = useRef(null)

  useEffect(() => {
    const t = setTimeout(() => setPhase(qualified ? 'ticker' : 'miss'), 2200)
    return () => clearTimeout(t)
  }, [qualified])

  useEffect(() => {
    if (phase !== 'ticker') return undefined
    if (tickerRank === 76) { setTickerRank(75); return undefined }
    if (tickerRank === playerRank) {
      const t = setTimeout(() => {
        setPhase('revealed')
        setTimeout(() => listRef.current?.querySelector('[data-me]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 1100)
      }, 1100)
      return () => clearTimeout(t)
    }
    if (tickerRank < playerRank) { setPhase('revealed'); return undefined }
    const dist  = tickerRank - playerRank
    const delay = dist > 20 ? 50 : dist > 10 ? 90 : dist > 5 ? 170 : 290
    const t = setTimeout(() => setTickerRank(r => r - 1), delay)
    return () => clearTimeout(t)
  }, [phase, tickerRank, playerRank])

  // the ticker uses the shifted list so it never gives the player's place away
  const tickerEntry = tickerRank > playerRank ? GOAT_MAP[tickerRank - 1] : GOAT_MAP[tickerRank]
  const listed = phase === 'revealed' && qualified
  const rows = phase === 'revealed' || phase === 'miss' ? Array.from({ length: 75 }, (_, i) => i + 1).map(r => {
    const me = listed && r === playerRank
    const e = me ? null : listed ? getEffectiveEntry(r, playerRank) : GOAT_MAP[r]
    const short = me ? team?.short : e?.team
    return {
      rank: r, me, goat: !me && r === 1, color: TEAM_MAP[short]?.color,
      avatar: <GoatAvatar entry={e ?? {}} isPlayer={me} playerTeam={team?.short} playerTeamColor={team?.color} size={me ? 48 : 40} photo={iqPhoto} />,
      name: me ? <NameTag name={userName} self /> : (e?.name ?? '—'),
      meta: me ? `${short ?? ''} · this season` : [short, e?.rings ? `${e.rings} ${e.rings === 1 ? 'ring' : 'rings'}` : null].filter(Boolean).join(' · '),
    }
  }).reverse() : null
  const key = <PrimaryButton onClick={onNext}>Final report</PrimaryButton>
  return (
    <SimGrid>
      <GoatScreen>
        <GoatHead list="Top 75 Players" />
        {phase === 'checking' && <GoatChecking label="Checking the credentials" ms={2100} />}
        {phase === 'ticker' && (
          <GoatTicker rank={tickerRank} onSkip={() => setPhase('revealed')} name={tickerEntry?.name ?? '…'} sub={tickerEntry?.team ?? ''}
            avatar={<GoatAvatar entry={tickerEntry ?? {}} isPlayer={false} size={120} />} />
        )}
        {phase === 'miss' && <GoatMiss ovr={ovr} />}
        {phase === 'revealed' && qualified && <GoatBanner who={<><NameTag name={userName} self /> is ranked</>} rank={playerRank} />}
        {rows && <>{key}<RankList rows={rows} listRef={listRef} />{key}</>}
      </GoatScreen>
    </SimGrid>
  )
}

// ─── Playoff per-game stat generator ─────────────────────────────────────────
function genPlayoffGameStats(baseStats, won) {
  // Form: tight bell-curve via average of 3 randoms (central limit), range ~0.65–1.35
  const form   = (Math.random() + Math.random() + Math.random()) / 3
  const wl     = won ? 1.06 : 0.94
  const factor = (0.65 + form * 0.70) * wl

  const rng = (base, noiseFrac) => {
    const noise = (Math.random() - 0.5) * base * noiseFrac
    return Math.max(0, Math.round(base * factor + noise))
  }
  // Blocks/steals are discrete rare events — use Poisson-like zero probability
  // P(0) = e^(-λ) so bpg=0.8 → ~45% zeros, bpg=1.5 → ~22% zeros
  const rngSparse = (base) => {
    const λ = base * factor
    if (Math.random() < Math.exp(-λ)) return 0
    return Math.max(1, Math.round(λ + (Math.random() - 0.5) * base * 0.5))
  }
  return {
    pts: rng(baseStats.ppg, 0.4),
    reb: rng(baseStats.rpg, 0.4),
    ast: rng(baseStats.apg, 0.4),
    blk: rngSparse(baseStats.bpg),
    stl: rngSparse(baseStats.spg),
  }
}

// ─── Playoff Stats Log ────────────────────────────────────────────────────────
function PlayoffStatsLog({ log }) {
  // log: [{ roundIdx, roundName, oppShort, gameNum, won, pts, reb, ast, blk, stl }]
  const [selRound, setSelRound] = useState(null)
  if (!log.length) return null
  const byRound = {}
  for (const entry of log) {
    if (!byRound[entry.roundIdx]) byRound[entry.roundIdx] = { name: entry.roundName, opp: entry.oppShort, games: [] }
    byRound[entry.roundIdx].games.push(entry)
  }
  const roundKeys = Object.keys(byRound).map(Number).sort((a, b) => a - b)
  const displayRound = selRound !== null ? selRound : roundKeys[roundKeys.length - 1]
  const roundData = byRound[displayRound]
  const seriesAvg = key => (roundData.games.reduce((s, g) => s + g[key], 0) / roundData.games.length).toFixed(1)
  return (
    <section className="sk-sec">
      <SectionHead small>Playoff game log</SectionHead>
      <div className="bap-tabs" role="tablist" aria-label="Round">
        {roundKeys.map(rk => <button key={rk} type="button" role="tab" aria-selected={displayRound === rk} onClick={() => setSelRound(rk)}>{byRound[rk].name.replace('Conference ', 'Conf ')}</button>)}
      </div>
      {roundData && (
        <div className="bap-list sk-log">
          <div className="sk-log-row sk-log-head"><span>vs {roundData.opp}</span><span className="sk-log-avg">{seriesAvg('pts')} / {seriesAvg('reb')} / {seriesAvg('ast')} avg</span></div>
          <div className="sk-log-row sk-log-cols"><span>G</span><span></span><span>PTS</span><span>REB</span><span>AST</span><span>BLK</span><span>STL</span></div>
          {roundData.games.map((g, i) => (
            <div key={i} className={`sk-log-row sk-log-game ${g.won ? 'is-w' : 'is-l'}`}>
              <span>{g.gameNum}</span><b>{g.won ? 'W' : 'L'}</b><span>{g.pts}</span><span>{g.reb}</span><span>{g.ast}</span><span>{g.blk}</span><span>{g.stl}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// ─── Bracket Generator ────────────────────────────────────────────────────────
const CONF_TEAMS_LISTS = {
  east: ['ATL','BOS','BKN','CHA','CHI','CLE','DET','IND','MIA','MIL','NYK','ORL','PHI','TOR','WAS'],
  west: ['DAL','DEN','GSW','HOU','LAC','LAL','MEM','MIN','NOP','OKC','PHX','POR','SAC','SAS','UTA'],
}

function generateConfBracket(standings, myShort, playoffRounds) {
  const get = s => ({ ...(standings[s - 1] ?? { short: '???', wins: 30 }), seed: s })
  const simGame = (aAdv = 0) => (0.38 + aAdv + Math.random() * 0.24) > 0.50

  // Use standings positions directly for seeds 7 and 8 — this matches what simPlayoffs uses
  // (get(8) = standings[7]) so the bracket teams are always consistent with the actual opponents.
  // Only override if the player themselves went through the play-in.
  let playin7 = { ...get(7), seed: 7 }
  let playin8 = { ...get(8), seed: 8 }

  const myPlayin = playoffRounds?.find(r => r.type === 'playin')
  // the 7 and 8 seeds the play-in left, as the series were played (bucketSimulation simPlayoffs)
  const [s7, s8] = myPlayin?.seeds ?? []
  if (s7?.short && s8?.short) {
    const at = t => ({ ...(standings.find(x => x.short === t.short) ?? t) })
    playin7 = { ...at(s7), seed: 7 }
    playin8 = { ...at(s8), seed: 8 }
  } else if (myPlayin) {
    // (a season played before the play-in carried its seeds)
    const myTeamObj = [get(7), get(8), get(9), get(10)].find(t => t.short === myShort)
    if (myTeamObj) {
      // the other team in the 7-vs-8 game (when we were in it): it takes the seed we didn't.
      // (Taking it from the standings put our own team in both slots when we started 7th and
      // came through as the 8, or started 8th and won the 7.)
      const pair = [get(7), get(8)]
      const other = pair.some(t => t.short === myShort) ? pair.find(t => t.short !== myShort) : null
      if (myPlayin.newSeed === 7) {
        playin7 = { ...myTeamObj, seed: 7 }
        playin8 = { ...(other ?? get(8)), seed: 8 }
      }
      if (myPlayin.newSeed === 8) {
        playin8 = { ...myTeamObj, seed: 8 }
        playin7 = { ...(other ?? get(7)), seed: 7 }
      }
    }
  }

  const seeds = [get(1),get(2),get(3),get(4),get(5),get(6), playin7, playin8]
  const byS = s => seeds.find(t => t.seed === s) ?? { short: '???', seed: s }

  const simMatchup = (a, b) => {
    const adv = ((b.seed ?? 5) - (a.seed ?? 5)) / 20
    return simGame(adv) ? { ...a } : { ...b }
  }
  const resolveForPlayer = (a, b, roundIndex) => {
    const isMyMatchup = a.short === myShort || b.short === myShort
    if (isMyMatchup) {
      const r = playoffRounds.find(r => r.type === 'series' && r.roundIndex === roundIndex)
      if (r) return r.won ? (a.short === myShort ? { ...a } : { ...b }) : (a.short === myShort ? { ...b } : { ...a })
    }
    // A team the player meets in any later round wins every matchup on its way there (only the next
    // round's was forced: the Conference Finals opponent could lose its first round in the bracket,
    // which then showed a different team in the Conference Finals than the one the series was played against)
    const later = playoffRounds?.filter(r => r.type === 'series' && r.roundIndex > roundIndex && r.opponent)
    for (const r of later ?? []) {
      if (a.short === r.opponent.short) return { ...a }
      if (b.short === r.opponent.short) return { ...b }
    }
    return simMatchup(a, b)
  }

  // R1: 1v8, 4v5, 2v7, 3v6
  const r1pairs = [[byS(1),byS(8)],[byS(4),byS(5)],[byS(2),byS(7)],[byS(3),byS(6)]]
  const r1res   = r1pairs.map(([a,b]) => resolveForPlayer(a, b, 0))

  const sfPairs = [[r1res[0],r1res[1]],[r1res[2],r1res[3]]]
  const sfRes   = sfPairs.map(([a,b]) => resolveForPlayer(a, b, 1))

  const cfPair  = [sfRes[0], sfRes[1]]
  const cfRes   = resolveForPlayer(cfPair[0], cfPair[1], 2)

  return {
    r1: { pairs: r1pairs, results: r1res },
    sf: { pairs: sfPairs, results: sfRes },
    cf: { pair: cfPair,   result: cfRes  },
    confChamp: cfRes,
  }
}

// forcedChamp: the real NBA Finals opponent the player actually faced
// (from playoffRounds[3].opponent) — without this, the bracket's "other
// conference" was simulated completely independently of that real matchup,
// so the displayed conference champion could (and often did) disagree with
// who the player actually played in the Finals.
function generateOtherConfBracket(otherConf, forcedChamp) {
  const teams = CONF_TEAMS_LISTS[otherConf]
    .map(s => {
      const tr = TEAM_RATINGS[s] ?? { off: 65, def: 65 }
      const base = (tr.off + tr.def) / 2
      return { short: s, wins: Math.round(base * 0.9 + Math.random() * 8 - 4) }
    })
    .sort((a, b) => b.wins - a.wins)

  if (forcedChamp) {
    // Guarantee the real Finals opponent is actually seeded into this bracket
    // (as the #1 seed) — otherwise it might not even be one of the 8 teams
    // generated here and could never be forced to win through to the CF.
    const idx = teams.findIndex(t => t.short === forcedChamp)
    if (idx > 0) { const [t] = teams.splice(idx, 1); teams.unshift(t) }
    else if (idx === -1) teams.unshift({ short: forcedChamp, wins: teams[0]?.wins ?? 60 })
  }

  // Force the real opponent to win every round it's part of, all the way to
  // the Conference Finals — same "next round's opponent" mechanism already
  // used to keep the player's own bracket half consistent.
  const forcedRounds = forcedChamp
    ? [1, 2, 3].map(roundIndex => ({ type: 'series', roundIndex, opponent: { short: forcedChamp } }))
    : []

  return generateConfBracket(teams, null, forcedRounds)
}

// ─── Full Bracket Component ────────────────────────────────────────────────────
function FullBracket({ myConf, confBracket, otherBracket, myShort, mySeed, teamColor,
                       activeRoundIdx, activeGames, parallelSeriesMap = {}, allPlayoffRounds = [], showAllRounds = false }) {
  const [mobileConf, setMobileConf] = useState(myConf)

  const eastBracket = myConf === 'east' ? confBracket : otherBracket
  const westBracket = myConf === 'west' ? confBracket : otherBracket

  // Round is "visible" for player's conf only once the prior round is complete
  // Finals column (rIdx=3) always shown (teams appear as TBD until ready)
  const roundVisible = rIdx => showAllRounds || rIdx === 3 || !confBracket || rIdx === 0 || activeRoundIdx >= rIdx

  // Player's current series score for in-progress matchup
  const myActiveW = activeGames ? activeGames.filter(g => g === 'W').length : 0
  const myActiveL = activeGames ? activeGames.filter(g => g === 'L').length : 0

  const completedRoundsMap = {
    0: showAllRounds || activeRoundIdx > 0,
    1: showAllRounds || activeRoundIdx > 1,
    2: showAllRounds || activeRoundIdx > 2,
    // the Finals are the last round: done once the playoffs are (champion or out). It used to be done as soon
    // as the season had a Finals at all, so from Game 1 the bracket showed the series' final score and winner
    3: showAllRounds,
  }

  function TeamRow({ team, winner, seriesDone, isMyTeam, isActive, visible, parallelWins, isFinalsRow }) {
    if (!visible || !team || team.short === '???') {
      return <div className="brk2-team brk2-team-tbd"><span className="brk2-abbr">TBD</span></div>
    }
    const eliminated = seriesDone && winner?.short !== team.short
    const advancing  = seriesDone && winner?.short === team.short
    const isChampion = isFinalsRow && advancing
    const displaySeed = isMyTeam && mySeed != null ? mySeed : team.seed
    const showWins = isActive || parallelWins != null
    const winsDisplay = isActive
      ? (isMyTeam ? myActiveW : myActiveL)
      : parallelWins
    return (
      <div
        className={`brk2-team${isMyTeam ? ' brk2-team-me' : ''}${eliminated ? ' brk2-team-elim' : ''}${isChampion ? ' brk2-team-champ' : advancing ? ' brk2-team-adv' : ''}`}
        style={isMyTeam ? { '--my-color': teamColor } : {}}
      >
        <img src={`/logos/nba/${team.short}.png`} alt={team.short} className="brk2-logo" onError={e => e.target.style.display='none'} />
        <span className="brk2-seed">{displaySeed}</span>
        <span className="brk2-abbr" />
        {showWins && <span className="brk2-live-score">{winsDisplay}</span>}
      </div>
    )
  }

  function Matchup({ a, b, winner, rIdx, myBracket, matchupIdx }) {
    const visible     = roundVisible(rIdx)
    const aIsMe       = a?.short === myShort
    const bIsMe       = b?.short === myShort
    const isPlayerMatchup = aIsMe || bIsMe

    // Parallel data for every non-player matchup (default 0-0 so it shows from game 1)
    const parallelKey  = myBracket ? `${rIdx}-${matchupIdx}` : `other-${rIdx}-${matchupIdx}`
    const parallelData = !isPlayerMatchup && visible
      ? (parallelSeriesMap[parallelKey] ?? { winsA: 0, winsB: 0, done: false })
      : null

    // seriesDone: player's own matchup uses completedRoundsMap; everything else uses parallelData.done
    const seriesDone = isPlayerMatchup
      ? !!completedRoundsMap[rIdx]
      : (parallelData?.done ?? false)

    const isActive = myBracket && !seriesDone && activeRoundIdx === rIdx && isPlayerMatchup

    // Player's own series wins — live from activeGames, or final score from playoffRounds when done
    const playerWinsA = isPlayerMatchup ? (() => {
      if (!seriesDone) return aIsMe ? myActiveW : myActiveL
      const pr = allPlayoffRounds.find(r => r.type === 'series' && r.roundIndex === rIdx)
      if (!pr) return null
      const w = pr.games.filter(g => g === 'W').length, l = pr.games.filter(g => g === 'L').length
      return aIsMe ? w : l
    })() : null
    const playerWinsB = isPlayerMatchup ? (() => {
      if (!seriesDone) return bIsMe ? myActiveW : myActiveL
      const pr = allPlayoffRounds.find(r => r.type === 'series' && r.roundIndex === rIdx)
      if (!pr) return null
      const w = pr.games.filter(g => g === 'W').length, l = pr.games.filter(g => g === 'L').length
      return bIsMe ? w : l
    })() : null

    const isFinalsRow = rIdx === 3
    return (
      <div className="brk2-matchup">
        <TeamRow team={a} winner={seriesDone ? winner : null}
                 seriesDone={seriesDone} isMyTeam={aIsMe}
                 isActive={isActive} visible={visible}
                 parallelWins={parallelData != null ? parallelData.winsA : playerWinsA}
                 isFinalsRow={isFinalsRow} />
        <div className="brk2-mid-line" />
        <TeamRow team={b} winner={seriesDone ? winner : null}
                 seriesDone={seriesDone} isMyTeam={bIsMe}
                 isActive={isActive} visible={visible}
                 parallelWins={parallelData != null ? parallelData.winsB : playerWinsB}
                 isFinalsRow={isFinalsRow} />
      </div>
    )
  }

  // eastStyle: apply row-reverse CSS (brk2-conf-rev) but keep col array in natural order
  // so East reads: Finals(left/inner) | CF | Semis | R1(right/outer) — traditional bracket orientation
  function ConfBracket({ bracket, conf, reversed, eastStyle, finalsA, finalsB, finalsDone, finalsWinner, showFinals }) {
    if (!bracket) return null
    const { r1, sf, cf } = bracket
    const isMyConf = conf === myConf

    const cols = [
      { key: 'r1', label: 'R1',
        matchups: r1.pairs.map(([a,b], i) => ({ a, b, winner: r1.results[i], rIdx: 0 })) },
      { key: 'sf', label: 'Semis',
        matchups: sf.pairs.map(([a,b], i) => ({ a, b, winner: sf.results[i], rIdx: 1 })) },
      { key: 'cf', label: 'Conf Finals',
        matchups: [{ a: cf.pair[0], b: cf.pair[1], winner: cf.result, rIdx: 2 }] },
    ]
    // West reversed: array flipped + row-reverse → visual [R1|Semis|CF] left-to-right
    // East eastStyle: array normal + row-reverse → visual [CF|Semis|R1] left-to-right
    const orderedCols = reversed ? [...cols].reverse() : cols
    const useRevClass = reversed || eastStyle

    // Finals sits innermost — after CF for West, before CF (DOM-wise, before
    // row-reverse) for East — so it always lands visually closest to center.
    const finalsCol = showFinals && (
      <div key="finals" className="brk2-col brk2-col-finals">
        <div className="brk2-col-lbl">NBA Finals</div>
        <div className="brk2-matchups">
          <Matchup a={finalsA} b={finalsB} winner={finalsWinner} rIdx={3} matchupIdx={0} myBracket={true} />
        </div>
      </div>
    )

    return (
      <div className={`brk2-conf${useRevClass ? ' brk2-conf-rev' : ''}`}>
        <div className="brk2-conf-label">{conf === 'east' ? 'Eastern' : 'Western'}</div>
        <div className="brk2-cols">
          {reversed && finalsCol}
          {orderedCols.map((col) => (
            <div key={col.key} className={`brk2-col brk2-col-${col.key}`}>
              <div className="brk2-col-lbl">{col.label}</div>
              <div className="brk2-matchups">
                {col.matchups.map((m, mi) => (
                  <Matchup key={mi} {...m} matchupIdx={mi} myBracket={isMyConf} />
                ))}
              </div>
            </div>
          ))}
          {!reversed && finalsCol}
        </div>
      </div>
    )
  }

  // Finals teams: only reveal once player reaches Finals OR bracket has been fully simulated (post-elimination)
  const finalsSimulated = !!(parallelSeriesMap['3-0'] || parallelSeriesMap['other-3-0'])
  const finalsReady = activeRoundIdx > 2 || finalsSimulated
  const finalsA = finalsReady ? (westBracket?.confChamp ?? null) : null
  const finalsB = finalsReady ? (eastBracket?.confChamp ?? null) : null
  // Round 3 (Finals) is done when it appears in allPlayoffRounds as a completed series
  const finalsDone = !!allPlayoffRounds.find(r => r.type === 'series' && r.roundIndex === 3)
  // Determine Finals winner for bracket highlight
  const finalsWinner = (() => {
    const playerFinalsRound = allPlayoffRounds.find(r => r.type === 'series' && r.roundIndex === 3)
    if (playerFinalsRound) {
      const playerWon = playerFinalsRound.games.filter(g => g === 'W').length === 4
      return playerWon ? (myConf === 'west' ? finalsA : finalsB) : playerFinalsRound.opponent
    }
    const finSim = parallelSeriesMap['3-0']
    if (finSim?.done && finalsA && finalsB) {
      return finSim.winsA === 4 ? finalsA : finalsB
    }
    return null
  })()

  return (
    <div className="brk2-root">
      {/* Mobile conf toggle — segmented pill */}
      <div className="brk2-mobile-toggle">
        <div className="brk2-tog-seg">
          <button
            className={`brk2-tog-btn${mobileConf === 'west' ? ' brk2-tog-btn--active' : ''}`}
            onClick={() => setMobileConf('west')}
          >West</button>
          <button
            className={`brk2-tog-btn${mobileConf === 'east' ? ' brk2-tog-btn--active' : ''}`}
            onClick={() => setMobileConf('east')}
          >East</button>
        </div>
      </div>

      {/* Desktop: West (3 cols) | Finals (1 col) | East (3 cols) */}
      <div className="brk2-desktop">
        <ConfBracket bracket={westBracket} conf="west" reversed={true}  finalsA={finalsA} finalsB={finalsB} finalsDone={finalsDone} />
        <div className="brk2-col brk2-col-finals brk2-col-finals-center">
          <div className="brk2-col-lbl">NBA Finals</div>
          <div className="brk2-matchups">
            <Matchup a={finalsA} b={finalsB} winner={finalsWinner} rIdx={3} matchupIdx={0} myBracket={true} />
          </div>
        </div>
        <ConfBracket bracket={eastBracket} conf="east" eastStyle={true} finalsA={finalsA} finalsB={finalsB} finalsDone={finalsDone} />
      </div>

      {/* Mobile: one conference at a time */}
      <div className="brk2-mobile">
        <ConfBracket
          bracket={mobileConf === 'west' ? westBracket : eastBracket}
          conf={mobileConf}
          reversed={mobileConf === 'west'}
          eastStyle={mobileConf === 'east'}
          finalsA={finalsA} finalsB={finalsB} finalsDone={finalsDone} finalsWinner={finalsWinner}
          showFinals
        />
      </div>
    </div>
  )
}

// The bracket redrawn only when what it shows changes: its parts are made inside it, so every redraw built the whole
// tree again, and the live game's scoring (shown beside it) redraws the screen at every basket
const sameBracket = (a, b) => Object.keys(a).every(k => (Array.isArray(a[k]) && Array.isArray(b[k]) && k === 'activeGames' ? a[k].join() === b[k].join() : a[k] === b[k]))
const MemoBracket = React.memo(FullBracket, sameBracket)

// ─── Screen 3: NBA Playoffs ───────────────────────────────────────────────────
function ScreenPlayoffs({ result, onNext, autoSkip = false, isAllTime = false, adsDisabled = false }) {
  const { playoffRounds = [], madePlayoffs, team, standings = [], seed: rawSeed } = result
  const playinRound = playoffRounds.find(r => r.type === 'playin' && r.advanced)
  const seed = playinRound?.newSeed ?? rawSeed
  const teamColor = team?.color ?? '#fb923c'
  const teamShort = team?.short ?? 'YOU'

  const [allScores] = useState(() =>
    playoffRounds.map(r =>
      r.type === 'series' ? r.games.map(g => nbaScore(g === 'W')) : []
    )
  )
  const [roundIdx,   setRoundIdx]   = useState(0)
  const [gameIdx,    setGameIdx]    = useState(0)
  const [status,     setStatus]     = useState('playing')
  const [tipOff,     setTipOff]     = useState(autoSkip) // skip tip-off in autoSkip mode
  const [ballFired,  setBallFired]  = useState(false)  // jump animation playing
  const [speedMult,  setSpeedMult]  = useState(1)      // 1=fast 4=slow
  const [paused,     setPaused]     = useState(false)
  const [playoffGameLog,   setPlayoffGameLog]   = useState([])
  const [showStatsLog,     setShowStatsLog]     = useState(false)
  const [parallelSeriesMap,  setParallelSeriesMap]  = useState({})
  const [ringOpen,           setRingOpen]           = useState(false)   // app: the title moment, once the Finals are won
  useEffect(() => {
    if (!APP_SIM || status !== 'champion') return undefined
    const t = setTimeout(() => setRingOpen(true), 900)
    return () => clearTimeout(t)
  }, [status])

  // Ref so autoSkip effect can call handleSkip even though it's defined after early returns
  const handleSkipRef = useRef(null)
  useEffect(() => { if (autoSkip) handleSkipRef.current?.() }, []) // eslint-disable-line

  useEffect(() => {
    if (!showStatsLog || adsDisabled || window.innerWidth > 768) return
    rampAdd([{ type: 'standard_iab_cntr1', selectorId: 'ramp-cntr1-plf-log' }])
  }, [showStatsLog]) // eslint-disable-line

  const conf = result.conference ?? 'east'
  const otherConf = conf === 'east' ? 'west' : 'east'
  const [confBracket, otherBracket] = useMemo(() => {
    if (!standings.length) return [null, null]
    const finalsOpponentShort = playoffRounds.find(r => r.type === 'series' && r.roundIndex === 3)?.opponent?.short
    return [
      generateConfBracket(standings, teamShort, playoffRounds),
      generateOtherConfBracket(otherConf, finalsOpponentShort),
    ]
  }, []) // eslint-disable-line

  // Between rounds: the series result holds until the player taps on (owner 11-30: nothing moves on by itself)
  const nextSeries = () => { setRoundIdx(r => r + 1); setGameIdx(0); setStatus('playing') }
  // the play-in's result holds the same way
  const afterPlayIn = () => {
    const cur = playoffRounds[roundIdx]
    if (cur?.advanced) { setRoundIdx(r => r + 1); setGameIdx(0); setTipOff(false); setBallFired(false) }
    else onNext()
  }

  // autoSkip + play-in bug fix: when salary cap mode passes autoSkip=true and the team starts
  // at a play-in round, the component early-returns before handleSkipRef.current is assigned,
  // so the mount effect's handleSkipRef.current?.() is a no-op. This effect advances past the
  // play-in round so the next render (a series round) sets handleSkipRef.current, then calls handleSkip.
  const _autoSkipPlayinRef = useRef(false)
  useEffect(() => {
    if (!autoSkip || _autoSkipPlayinRef.current) return
    const cur = playoffRounds[roundIdx]
    if (!cur) return
    if (cur.type === 'playin') {
      if (cur.advanced) { setRoundIdx(r => r + 1); setGameIdx(0) }
      else onNext()
      return
    }
    _autoSkipPlayinRef.current = true
    handleSkipRef.current?.()
  }, [roundIdx]) // eslint-disable-line

  const handleTipOff = () => {
    setBallFired(true)
    setTimeout(() => setTipOff(true), 400)
  }

  const playinEliminatedRound = !madePlayoffs && playoffRounds.find(r => r.type === 'playin' && !r.advanced)

  if (!madePlayoffs && !playinEliminatedRound) {
    return (
      <SimGrid>
        <SectionHead>Postseason</SectionHead>
        <EndCard tone="miss" eyebrow={`${result.wins}–${result.losses} season`} title="Missed the playoffs" line="No postseason this year" />
        <ActionBar><PrimaryButton onClick={onNext}>See the summary</PrimaryButton></ActionBar>
      </SimGrid>
    )
  }

  if (playinEliminatedRound) {
    return (
      <SimGrid>
        <SectionHead>Play-in tournament</SectionHead>
        <EndCard tone="out" eyebrow="Season over" title="Out in the play-in" line={playinEliminatedRound.opponent?.short ? `Lost to ${playinEliminatedRound.opponent.short}` : 'Better luck next season'} />
        <ActionBar><PrimaryButton onClick={onNext}>See the summary</PrimaryButton></ActionBar>
      </SimGrid>
    )
  }

  // Derive current series state for bracket
  const currentSeriesRound = (() => {
    const r = playoffRounds[roundIdx]
    return r?.type === 'series' ? r : null
  })()
  const activeRoundIdx = currentSeriesRound?.roundIndex ?? -1
  const activeGames = currentSeriesRound ? currentSeriesRound.games.slice(0, gameIdx) : []

  // ── Tip-off screen ──
  if (!tipOff) {
    return (
      <SimGrid mainLabel="Tip-off" railTab={IS_APP ? 'Bracket' : null} rail={<FullBracket myConf={conf} confBracket={confBracket} otherBracket={otherBracket} myShort={teamShort} mySeed={seed} teamColor={teamColor} activeRoundIdx={-1} activeGames={[]} />}>
        <SectionHead>{isAllTime ? 'All-Time playoffs' : 'Playoffs'}</SectionHead>
        <div className="bap-panel bap-panel--raised sk-tip">
          <span className="bap-eyebrow">{CONF_LABEL[conf] ?? ''} Conference · First round</span>
          <span className="sk-tip-seed">#{seed} seed</span>
          <span className="sk-tip-team"><img src={`/logos/nba/${teamShort}.png`} alt="" /><b>{team?.name ?? teamShort}</b></span>
        </div>
        <ActionBar><PrimaryButton onClick={handleTipOff} disabled={ballFired}>{ballFired ? 'Starting…' : 'Tip off the playoffs'}</PrimaryButton></ActionBar>
      </SimGrid>
    )
  }

  const currentRound = playoffRounds[roundIdx]
  if (!currentRound) { return null }

  // Play-in
  if (currentRound.type === 'playin') {
    return (
      <SimGrid>
        <SectionHead>Play-in tournament</SectionHead>
        <div className={`sk-endcard ${currentRound.advanced ? 'is-champ sk-endcard--adv' : 'is-out'}`}>
          <span className="bap-eyebrow">{currentRound.advanced ? 'Through to the playoffs' : 'Eliminated'}</span>
          <h2 className="sk-endcard-title">{currentRound.label}</h2>
          {currentRound.games && <SeriesPips games={currentRound.games} of={currentRound.games.length} />}
        </div>
        <ActionBar><PrimaryButton onClick={afterPlayIn}>{currentRound.advanced ? 'Tip off the playoffs' : 'See the summary'}</PrimaryButton></ActionBar>
      </SimGrid>
    )
  }

  // ── Parallel series helpers ───────────────────────────────────────────────
  const getConfRoundData = (rIdx) => {
    if (!confBracket) return null
    if (rIdx === 0) return { pairs: confBracket.r1.pairs, results: confBracket.r1.results }
    if (rIdx === 1) return { pairs: confBracket.sf.pairs, results: confBracket.sf.results }
    return { pairs: [confBracket.cf.pair], results: [confBracket.cf.result] }
  }

  const getPlayerMatchupIdx = (rIdx) => {
    const rd = getConfRoundData(rIdx)
    if (!rd) return -1
    return rd.pairs.findIndex(([a, b]) => a?.short === teamShort || b?.short === teamShort)
  }

  const simParallelGame = (winsA, winsB, aShort, winnerShort) => {
    const aIsWinner = aShort === winnerShort
    const aWins = Math.random() < (aIsWinner ? 0.62 : 0.38)
    return { winsA: winsA + (aWins ? 1 : 0), winsB: winsB + (aWins ? 0 : 1) }
  }

  // Guarantee the correct bracket winner with NBA-realistic series length (4-0 through 4-3)
  const simSeriesDirect = (existingWinsA, existingWinsB, aShort, winnerShort) => {
    const aIsWinner = aShort === winnerShort
    const existingLoserWins = aIsWinner ? existingWinsB : existingWinsA
    // Weighted distribution: ~15% sweep, ~25% 4-1, ~30% 4-2, ~30% 4-3
    const dist = [0.15, 0.25, 0.30, 0.30]
    const slice = dist.slice(existingLoserWins)
    const total = slice.reduce((s, v) => s + v, 0)
    let r = Math.random() * total, loserFinal = 3
    for (let i = 0; i < slice.length; i++) {
      r -= slice[i]
      if (r <= 0) { loserFinal = existingLoserWins + i; break }
    }
    return aIsWinner
      ? { winsA: 4, winsB: loserFinal, done: true }
      : { winsA: loserFinal, winsB: 4, done: true }
  }

  const getOtherConfRoundData = (rIdx) => {
    if (!otherBracket) return null
    if (rIdx === 0) return { pairs: otherBracket.r1.pairs, results: otherBracket.r1.results }
    if (rIdx === 1) return { pairs: otherBracket.sf.pairs, results: otherBracket.sf.results }
    return { pairs: [otherBracket.cf.pair], results: [otherBracket.cf.result] }
  }

  const advanceParallelSeries = (rIdx) => {
    setParallelSeriesMap(prev => {
      const next = { ...prev }
      // Player's conference (skip player's own matchup)
      const myIdx = getPlayerMatchupIdx(rIdx)
      const rd = getConfRoundData(rIdx)
      if (rd) {
        rd.pairs.forEach(([a, b], i) => {
          if (i === myIdx) return
          const key = `${rIdx}-${i}`
          const cur = next[key] ?? { winsA: 0, winsB: 0, done: false }
          if (cur.done) return
          const raw = simParallelGame(cur.winsA, cur.winsB, a?.short, rd.results[i]?.short)
          const winnerIsA = a?.short === rd.results[i]?.short
          // Cap loser at 3 so the wrong team never falsely ends the series
          const winsA = (!winnerIsA && raw.winsA > 3) ? 3 : raw.winsA
          const winsB = (winnerIsA  && raw.winsB > 3) ? 3 : raw.winsB
          next[key] = { winsA, winsB, done: winsA === 4 || winsB === 4 }
        })
      }
      // Other conference — all series run in parallel
      const ord = getOtherConfRoundData(rIdx)
      if (ord) {
        ord.pairs.forEach(([a, b], i) => {
          const key = `other-${rIdx}-${i}`
          const cur = next[key] ?? { winsA: 0, winsB: 0, done: false }
          if (cur.done) return
          const raw = simParallelGame(cur.winsA, cur.winsB, a?.short, ord.results[i]?.short)
          const winnerIsA = a?.short === ord.results[i]?.short
          const winsA = (!winnerIsA && raw.winsA > 3) ? 3 : raw.winsA
          const winsB = (winnerIsA  && raw.winsB > 3) ? 3 : raw.winsB
          next[key] = { winsA, winsB, done: winsA === 4 || winsB === 4 }
        })
      }
      return next
    })
  }

  const completeParallelSeries = (rIdx) => {
    setParallelSeriesMap(prev => {
      const next = { ...prev }
      const myIdx = getPlayerMatchupIdx(rIdx)
      const rd = getConfRoundData(rIdx)
      if (rd) {
        rd.pairs.forEach(([a, b], i) => {
          if (i === myIdx) return
          const key = `${rIdx}-${i}`
          const cur = next[key] ?? { winsA: 0, winsB: 0, done: false }
          if (cur.done) return
          next[key] = simSeriesDirect(cur.winsA, cur.winsB, a?.short, rd.results[i]?.short)
        })
      }
      const ord = getOtherConfRoundData(rIdx)
      if (ord) {
        ord.pairs.forEach(([a, b], i) => {
          const key = `other-${rIdx}-${i}`
          const cur = next[key] ?? { winsA: 0, winsB: 0, done: false }
          if (cur.done) return
          next[key] = simSeriesDirect(cur.winsA, cur.winsB, a?.short, ord.results[i]?.short)
        })
      }
      return next
    })
  }

  const completeAllRemainingRounds = (fromRoundIdx) => {
    setParallelSeriesMap(prev => {
      const next = { ...prev }

      // Simulate all rounds after the current one for both confs (player is out, no skipping)
      for (let rIdx = fromRoundIdx + 1; rIdx <= 2; rIdx++) {
        const rd = getConfRoundData(rIdx)
        if (rd) {
          rd.pairs.forEach(([a, b], i) => {
            const key = `${rIdx}-${i}`
            if (next[key]?.done) return
            const cur = next[key] ?? { winsA: 0, winsB: 0 }
            next[key] = simSeriesDirect(cur.winsA, cur.winsB, a?.short, rd.results[i]?.short)
          })
        }
        const ord = getOtherConfRoundData(rIdx)
        if (ord) {
          ord.pairs.forEach(([a, b], i) => {
            const key = `other-${rIdx}-${i}`
            if (next[key]?.done) return
            const cur = next[key] ?? { winsA: 0, winsB: 0 }
            next[key] = simSeriesDirect(cur.winsA, cur.winsB, a?.short, ord.results[i]?.short)
          })
        }
      }

      // Simulate the NBA Finals between the two conf champs
      const westChampTeam = conf === 'west' ? confBracket?.confChamp : otherBracket?.confChamp
      const eastChampTeam = conf === 'east' ? confBracket?.confChamp : otherBracket?.confChamp
      if (westChampTeam && eastChampTeam) {
        const wRat = (TEAM_RATINGS[westChampTeam.short]?.off ?? 65) + (TEAM_RATINGS[westChampTeam.short]?.def ?? 65)
        const eRat = (TEAM_RATINGS[eastChampTeam.short]?.off ?? 65) + (TEAM_RATINGS[eastChampTeam.short]?.def ?? 65)
        const finWinner = Math.random() < wRat / (wRat + eRat) ? westChampTeam.short : eastChampTeam.short
        const finResult = simSeriesDirect(0, 0, westChampTeam.short, finWinner)
        next['3-0']       = finResult
        next['other-3-0'] = finResult
      }

      return next
    })
  }

  const handleSkip = () => {
    const seriesRounds = playoffRounds.filter(r => r.type === 'series')
    if (!seriesRounds.length) return
    const finalSeries = seriesRounds[seriesRounds.length - 1]
    const finalSeriesPlayoffIdx = playoffRounds.length - 1 - [...playoffRounds].reverse().findIndex(r => r === finalSeries)
    const isChampion = finalSeries.games.filter(g => g === 'W').length === 4

    // Generate game log for all remaining unplayed games
    const baseStats = { ppg: result.ppg ?? 22, rpg: result.rpg ?? 5, apg: result.apg ?? 4, spg: result.spg ?? 1.2, bpg: result.bpg ?? 0.8 }
    const newLogEntries = []
    for (let rIdx = roundIdx; rIdx < playoffRounds.length; rIdx++) {
      const round = playoffRounds[rIdx]
      if (round.type !== 'series') continue
      const startGame = rIdx === roundIdx ? gameIdx : 0
      for (let gIdx = startGame; gIdx < round.games.length; gIdx++) {
        const won = round.games[gIdx] === 'W'
        const stats = genPlayoffGameStats(baseStats, won)
        newLogEntries.push({
          roundIdx: round.roundIndex ?? rIdx,
          roundName: round.name,
          oppShort: round.opponent?.short ?? '???',
          gameNum: gIdx + 1,
          won,
          ...stats,
        })
      }
    }
    if (newLogEntries.length > 0) setPlayoffGameLog(prev => [...prev, ...newLogEntries])

    setParallelSeriesMap(prev => {
      const next = { ...prev }
      for (let rIdx = 0; rIdx <= 2; rIdx++) {
        const myIdx = getPlayerMatchupIdx(rIdx)
        const rd = getConfRoundData(rIdx)
        if (rd) {
          rd.pairs.forEach(([a, b], i) => {
            if (i === myIdx) return
            const key = `${rIdx}-${i}`
            if (next[key]?.done) return
            const cur = next[key] ?? { winsA: 0, winsB: 0 }
            next[key] = simSeriesDirect(cur.winsA, cur.winsB, a?.short, rd.results[i]?.short)
          })
        }
        const ord = getOtherConfRoundData(rIdx)
        if (ord) {
          ord.pairs.forEach(([a, b], i) => {
            const key = `other-${rIdx}-${i}`
            if (next[key]?.done) return
            const cur = next[key] ?? { winsA: 0, winsB: 0 }
            next[key] = simSeriesDirect(cur.winsA, cur.winsB, a?.short, ord.results[i]?.short)
          })
        }
      }
      if (!next['3-0']) {
        const westChampTeam = conf === 'west' ? confBracket?.confChamp : otherBracket?.confChamp
        const eastChampTeam = conf === 'east' ? confBracket?.confChamp : otherBracket?.confChamp
        if (westChampTeam && eastChampTeam) {
          const wRat = (TEAM_RATINGS[westChampTeam.short]?.off ?? 65) + (TEAM_RATINGS[westChampTeam.short]?.def ?? 65)
          const eRat = (TEAM_RATINGS[eastChampTeam.short]?.off ?? 65) + (TEAM_RATINGS[eastChampTeam.short]?.def ?? 65)
          const finWinner = Math.random() < wRat / (wRat + eRat) ? westChampTeam.short : eastChampTeam.short
          const finResult = simSeriesDirect(0, 0, westChampTeam.short, finWinner)
          next['3-0']       = finResult
          next['other-3-0'] = finResult
        }
      }
      return next
    })

    setRoundIdx(finalSeriesPlayoffIdx)
    setGameIdx(finalSeries.games.length - 1)
    setStatus(isChampion ? 'champion' : 'eliminated')
  }

  // Keep ref current so the early-mounted autoSkip effect can call handleSkip
  handleSkipRef.current = handleSkip

  const handleGameDone = () => {
    const gms    = currentRound.games
    const played = gameIdx + 1
    const won    = gms[gameIdx] === 'W'
    const myW    = gms.slice(0, played).filter(g => g === 'W').length
    const oppW   = gms.slice(0, played).filter(g => g === 'L').length

    // Generate per-game stats
    const baseStats = { ppg: result.ppg ?? 22, rpg: result.rpg ?? 5, apg: result.apg ?? 4, spg: result.spg ?? 1.2, bpg: result.bpg ?? 0.8 }
    const stats = genPlayoffGameStats(baseStats, won)
    setPlayoffGameLog(prev => [...prev, {
      roundIdx: currentRound.roundIndex ?? roundIdx,
      roundName: currentRound.name,
      oppShort: currentRound.opponent?.short ?? '???',
      gameNum: gameIdx + 1,
      won,
      ...stats,
    }])

    if (myW === 4 || oppW === 4) {
      completeParallelSeries(activeRoundIdx)
      // Advance gameIdx here too — otherwise games.slice(0, gameIdx) reads used
      // for the series-complete banner and the bracket's live score exclude the
      // clinching game itself, showing e.g. "3-0" instead of "4-0".
      setGameIdx(g => g + 1)
      if (oppW === 4) { completeAllRemainingRounds(activeRoundIdx); setStatus('eliminated') }
      else if (roundIdx >= playoffRounds.length - 1) setStatus('champion')
      else                                          setStatus('between-rounds')
    } else {
      advanceParallelSeries(activeRoundIdx)
      setGameIdx(g => g + 1)
    }
  }

  const getSeriesScore = () => {
    const played = gameIdx + 1
    const myW  = currentRound.games.slice(0, played).filter(g => g === 'W').length
    const oppW = currentRound.games.slice(0, played).filter(g => g === 'L').length
    return { myW, oppW }
  }

  const bracketProps = {
    myConf: conf, confBracket, otherBracket, myShort: teamShort, mySeed: seed, teamColor,
    activeRoundIdx, activeGames, parallelSeriesMap, allPlayoffRounds: playoffRounds,
    showAllRounds: status === 'eliminated' || status === 'champion',
  }

  // Playing state — NBA home court by game number
  const isBetween = status === 'between-rounds'
  const currentScore = allScores[roundIdx]?.[gameIdx]
  const endScore = (status === 'champion' || status === 'eliminated') ? getSeriesScore() : null

  const oppShort = currentRound.opponent?.short ?? 'OPP'
  const prevW = currentRound.games.slice(0, gameIdx).filter(g => g === 'W').length
  const prevL = currentRound.games.slice(0, gameIdx).filter(g => g === 'L').length
  const nextRound = isBetween ? playoffRounds[roundIdx + 1] : null
  const higherSeedHome  = NBA_HOME_PATTERN[gameIdx] ?? true
  const playerHigherSeed = seed <= (currentRound.opponent?.seed ?? 9)
  const isHome = higherSeedHome ? playerHigherSeed : !playerHigherSeed

  const lastOpp = currentRound.name === 'NBA Finals' ? (otherBracket?.confChamp?.short ?? currentRound.opponent?.short) : currentRound.opponent?.short
  const speed = (
    <SpeedControl speed={speedMult} paused={paused} onSpeed={v => { setSpeedMult(v); setPaused(false) }} onPause={() => setPaused(p => !p)} onSkip={handleSkip} skipLabel={['Skip', 'playoffs']} />
  )
  return (
    <SimGrid rail={<>
      {(status === 'champion' || status === 'eliminated') && <ActionBar><PrimaryButton onClick={onNext}>GOAT status</PrimaryButton></ActionBar>}
      {!IS_APP && <section className="sk-sec"><SectionHead small>Bracket</SectionHead><MemoBracket {...bracketProps} /></section>}
      {!IS_APP && (status === 'champion' || status === 'eliminated' || showStatsLog) && <PlayoffStatsLog log={playoffGameLog} />}
      {showStatsLog && !adsDisabled && status !== 'champion' && status !== 'eliminated' && <div id="ramp-cntr1-plf-log" className="plf-banner-ad" />}
    </>} mainLabel="Game" tabs={IS_APP && [
      { key: 'bracket', label: 'Bracket', node: <section className="sk-sec"><SectionHead small>Bracket</SectionHead><MemoBracket {...bracketProps} /></section> },
      playoffGameLog.length > 0 && { key: 'log', label: 'Game log', node: <PlayoffStatsLog log={playoffGameLog} />, deskShow: status === 'champion' || status === 'eliminated' || showStatsLog },
    ]}>
      <SectionHead>{isAllTime ? 'All-Time playoffs' : 'Playoffs'}</SectionHead>
      {status === 'champion' && endScore && (
        <EndCard tone="champ" trophy="/trophybasketball.webp" eyebrow={currentRound.name} title="NBA champions" line={`${endScore.myW}–${endScore.oppW} vs ${otherBracket?.confChamp?.short ?? currentRound.opponent?.short}`} />
      )}
      {status === 'champion' && endScore && ringOpen && (
        <RingCeremony team={{ name: team?.name ?? teamShort, color: teamColor, color2: team?.color2 }} title="NBA Champions"
          score={`${endScore.myW}–${endScore.oppW} in the ${currentRound.name}`} trophy="/trophybasketball.webp"
          onClose={() => setRingOpen(false)} />
      )}
      {status === 'eliminated' && endScore && (
        <EndCard tone="out" eyebrow="Season over" title={currentRound.name === 'NBA Finals' ? 'Lost the Finals' : `Out in the ${currentRound.name}`} line={`Lost the series ${endScore.myW}–${endScore.oppW} vs ${lastOpp}`} />
      )}
      {status !== 'champion' && status !== 'eliminated' && (currentScore || isBetween) && (
        <>
          <div className="sk-seriesbar">
            <span className="sk-seriesbar-txt">
              <span className="sk-seriesbar-round">{currentRound.name}</span>
              <span className="sk-seriesbar-opp">vs {oppShort}{currentRound.opponent?.seed ? ` · #${currentRound.opponent.seed} seed` : ''}</span>
            </span>
            <span style={{ display: 'flex', alignItems: 'center' }}><SeriesPips games={currentRound.games.slice(0, gameIdx)} /><span className="sk-seriesbar-score">{prevW}–{prevL}</span></span>
          </div>
          {isBetween ? (
            <Between eyebrow={`${currentRound.name} · Series final`} result={`W ${prevW}–${prevL}`} line="Advancing"
              next={nextRound ? `Next up · ${nextRound.name}${nextRound.opponent?.short ? ` vs ${nextRound.opponent.short}` : ''}` : null} />
          ) : (
            <NBAPlayoffGame
              key={`${roundIdx}-${gameIdx}`}
              gameNum={gameIdx + 1}
              seriesName={currentRound.name}
              oppShort={oppShort}
              myColor={teamColor}
              myShort={teamShort}
              myFinal={currentScore.myScore}
              oppFinal={currentScore.oppScore}
              won={currentRound.games[gameIdx] === 'W'}
              isHome={isHome}
              speedMult={speedMult}
              paused={paused}
              mySeed={seed}
              oppSeed={currentRound.opponent?.seed}
              onDone={handleGameDone}
            />
          )}
          {isBetween ? <ActionBar><PrimaryButton onClick={nextSeries}>{nextRound ? `Tip off the ${nextRound.name === 'Conference Semifinals' ? 'conference semis' : nextRound.name}` : 'Continue'}</PrimaryButton></ActionBar> : speed}
          {playoffGameLog.length > 0 && (
            <button type="button" className="bap-btn bap-btn--sm sk-logbtn" onClick={() => setShowStatsLog(s => !s)} aria-expanded={showStatsLog}>
              {showStatsLog ? 'Hide' : 'Show'} the game log
            </button>
          )}
        </>
      )}
    </SimGrid>
  )
}

// ─── Screen 3: Final Report ───────────────────────────────────────────────────
function ScreenFinal({ result, startOvr = null, awards, build, types, attrMap, onReset, onBack, isSalaryMode = false, isAllTime = false, userName = 'Guest' }) {
  const {
    ovr, wins, losses, champion, madePlayoffs, playoffRounds = [],
    ppg, rpg, apg, spg, bpg, tov, fgPct, threePct, ftPct, per, bestGame, team,
  } = result
  const goatRank = computeGoatRank(result, awards)
  const [sharing, setSharing] = useState(false)

  // the season as a share card (Share Season); the awards as this report shows them. The report's nameplate and the
  // card's are one: the same OVR, the same archetype
  const arch = useMemo(() => { try { return result.position === 'big' ? getBucketBigArchetype(ovr, build, types) : getBucketGuardArchetype(ovr, build, types) } catch { return null } }, [result, ovr, build, types])
  const shareCard = useMemo(() => bucketSeasonCard({
    result, build, types, attrMap, name: userName, arch, allTime: isAllTime, salary: isSalaryMode,
    mvp: awards ? !!awards.mvp?.isPlayer : !!result.mvp,
    dpoy: awards ? !!awards.dpoy?.isPlayer : !!result.dpoy,
  }), [result, awards, build, types, attrMap, arch, userName, isAllTime, isSalaryMode])


  const seriesRounds  = playoffRounds.filter(r => r.type === 'series')
  const lastSeries    = seriesRounds[seriesRounds.length - 1]
  const playinOut = playoffRounds.some(r => r.type === 'playin' && !r.advanced)
  const tone = champion ? 'champ' : madePlayoffs || playinOut ? 'out' : 'miss'
  const title = !madePlayoffs
    ? (playinOut ? 'Out in the play-in' : 'Missed the playoffs')
    : champion ? 'NBA champions' : lastSeries ? (lastSeries.name === 'NBA Finals' ? 'Lost the Finals' : `Out in the ${lastSeries.name}`) : 'Season over'
  const filled = types.filter(t => build[t])
  const awardRows = awards ? [
    awardRow('mvp', 'Most Valuable Player', awards.mvp, awards.mvp && `${awards.mvp.ppg} PPG · ${awards.mvp.rpg} RPG · ${awards.mvp.apg} APG`),
    awardRow('dpoy', 'Defensive Player of the Year', awards.dpoy, awards.dpoy && `${awards.dpoy.spg} SPG · ${awards.dpoy.bpg} BPG`),
  ].filter(Boolean) : []
  const seriesRows = seriesRounds.map((r, i) => {
    const w = r.games.filter(g => g === 'W').length, l = r.games.filter(g => g === 'L').length
    return { key: i, when: r.name === 'NBA Finals' ? 'FIN' : r.name.split(' ').map(x => x[0]).join('').slice(0, 3).toUpperCase(), logo: r.opponent?.short ? `/logos/nba/${r.opponent.short}.png` : null, vs: 'vs', opp: r.opponent?.short ?? '—', result: w > l ? 'W' : 'L', score: `${w}–${l}`, line: r.name }
  })
  const changed = startOvr != null && startOvr !== ovr
  return (
    <>
    <SimGrid rail={<>
      <section className="sk-sec">
        <SectionHead small>GOAT status</SectionHead>
        <div className="bap-list">
          <div className={`bap-row bap-row--stripe sk-lead${goatRank ? ' is-gold' : ''}`}>
            <span className="bap-row-rank">{goatRank ? `#${goatRank}` : '—'}</span>
            <span className="bap-row-main"><span className="sk-lead-name">{goatRank ? 'Top 75 players of all time' : 'Outside the all-time top 75'}</span><span className="bap-row-sub">All-time rank{goatRank ? ` · ${goatRank <= 5 ? 'Legend' : goatRank <= 15 ? 'Elite' : goatRank <= 35 ? 'Great' : 'Qualified'}` : ''}</span></span>
            <span />
          </div>
        </div>
      </section>
      <AwardRows title="Season awards" rows={awardRows} />
      {filled.length > 0 && (
        <section className="sk-sec">
          <SectionHead small>The build</SectionHead>
          <OvrPlate size="md" ovr={ovr} pos={result.position === 'big' ? 'Big' : 'Guard'} title={arch} note={changed ? `Started the season at ${startOvr} OVR: the key moments made it ${ovr}.` : null} />
          <BuildRows rows={filled.map(t => {
            const meta = attrMap[t] ?? { label: t, hex: '#888' }
            const data = build[t]
            return { key: t, label: meta.label, name: data.qbFull, val: data.val, avatar: <QBAvatar who={data} photo={data.photo} team={data.team} color={data.teamColor} size={44} logoDir="/logos/nba/" faceCenter={data.faceCenter} /> }
          })} />
        </section>
      )}
    </>} mainLabel="Result" railTab={IS_APP ? 'Legacy' : null} tabs={IS_APP && [
      { key: 'stats', label: 'Stats', desk: 'main', node: <StatCard r={result} name={userName} /> },
      (seriesRows.length > 0 || bestGame) && { key: 'games', label: 'Games', desk: 'main', node: <>
        {seriesRows.length > 0 && <GameList title="Playoff run" rows={seriesRows} />}
        {bestGame && (
          <GameList title="Best game" rows={[{ key: 'best', when: `G ${bestGame.g}`, logo: `/logos/nba/${bestGame.opponent}.png`, vs: bestGame.home ? 'vs' : '@', opp: bestGame.opponent, result: bestGame.won == null ? null : bestGame.won ? 'W' : 'L', score: bestGame.mySc != null ? `${bestGame.mySc}–${bestGame.oppSc}` : '', line: `${bestGame.pts} pts · ${bestGame.reb} reb · ${bestGame.ast} ast`, upcoming: '' }]} />
        )}
      </> },
      result.story && { key: 'story', label: 'Story', desk: 'main', node: <StoryList story={result.story} sport="bucket" /> },
    ]}>
      <ResultHero tone={tone} eyebrow={`${team?.name ?? ''} · ${wins}–${losses}`} title={title}
        line={champion && lastSeries ? `${lastSeries.wins}–${lastSeries.losses} vs ${lastSeries.opponent?.short ?? ''} in the Finals` : lastSeries ? `${lastSeries.wins ?? lastSeries.games.filter(g => g === 'W').length}–${lastSeries.losses ?? lastSeries.games.filter(g => g === 'L').length} vs ${lastSeries.opponent?.short ?? ''}` : null}
        record={`${wins}–${losses}`} ovr={ovr} trophy={champion ? '/trophybasketball.webp' : null}>
        <div className="sk-result-bottom">
          <div className="bap-actions">
            {isSalaryMode
              ? <PrimaryButton onClick={onBack}>Back to Salary Cap</PrimaryButton>
              : <PrimaryButton onClick={onReset}>New build</PrimaryButton>}
            <ShareSquare onClick={() => setSharing(true)} />
          </div>
          {!isSalaryMode && <button type="button" className="sk-textbtn" onClick={onBack}>Back to the build</button>}
        </div>
      </ResultHero>
      {/* the result first, then what the season earned */}
      {APP_SIM && <SeasonRewards result={result} />}
      {/* (the website: the page as it was before the app overhaul) */}
      {!IS_APP && <>
        <StatCard r={result} name={userName} />
        {seriesRows.length > 0 && <GameList title="Playoff run" rows={seriesRows} />}
        {bestGame && (
          <GameList title="Best game" rows={[{ key: 'best', when: `G ${bestGame.g}`, logo: `/logos/nba/${bestGame.opponent}.png`, vs: bestGame.home ? 'vs' : '@', opp: bestGame.opponent, result: bestGame.won == null ? null : bestGame.won ? 'W' : 'L', score: bestGame.mySc != null ? `${bestGame.mySc}–${bestGame.oppSc}` : '', line: `${bestGame.pts} pts · ${bestGame.reb} reb · ${bestGame.ast} ast`, upcoming: '' }]} />
        )}
        {result.story && <StoryList story={result.story} sport="bucket" />}
      </>}
      {sharing && shareCard && <SeasonShareSheet card={shareCard} onClose={() => setSharing(false)} />}
    </SimGrid>
    {/* the 32-0 cross-promo stays on the website, not in the app */}
    {!IS_APP && <Promo32 />}
    </>
  )
}

// ─── All-Time Starting 5: ordered PG → SG → SF → PF → C (each franchise at its peak era) ─
// Replacement slot per team — lowest OVR among the guard (0-2) or big (3-4) positions
const ALLTIME_REPLACE_IDX = {
  ATL: {g:1, b:4}, BOS: {g:0, b:3}, BKN: {g:2, b:4}, CHA: {g:1, b:3},
  CHI: {g:0, b:3}, CLE: {g:1, b:4}, DAL: {g:1, b:4}, DEN: {g:2, b:3},
  DET: {g:1, b:4}, GSW: {g:1, b:3}, HOU: {g:0, b:3}, IND: {g:0, b:4},
  LAC: {g:1, b:4}, LAL: {g:1, b:3}, MEM: {g:1, b:3}, MIA: {g:0, b:3},
  MIL: {g:1, b:3}, MIN: {g:0, b:4}, NOP: {g:2, b:4}, NYK: {g:2, b:4},
  OKC: {g:2, b:4}, ORL: {g:1, b:4}, PHI: {g:0, b:3}, PHX: {g:2, b:4},
  POR: {g:0, b:3}, SAC: {g:2, b:4}, SAS: {g:0, b:4}, TOR: {g:0, b:3},
  UTA: {g:1, b:4}, WAS: {g:2, b:3},
}

const ALLTIME_STARTERS = {
  ATL: ['Pete Maravich',    'Trae Young',        'Dominique Wilkins',   'Bob Pettit',          'Dikembe Mutombo'],
  BOS: ['Bob Cousy',        'Paul Pierce',       'Larry Bird',          'Kevin McHale',         'Bill Russell'],
  BKN: ['Jason Kidd',       'Kyrie Irving',      'Kevin Durant',        'Julius Erving',        'Brook Lopez'],
  CHA: ['Muggsy Bogues',    'Dell Curry',        'Glen Rice',           'Larry Johnson',        'Alonzo Mourning'],
  CHI: ['Derrick Rose',     'Michael Jordan',    'Scottie Pippen',      'Dennis Rodman',        'Joakim Noah'],
  CLE: ['Kyrie Irving',     'Mark Price',        'LeBron James',        'Kevin Love',           'Zydrunas Ilgauskas'],
  DAL: ['Jason Kidd',       'Jason Terry',       'Luka Doncic',         'Dirk Nowitzki',        'Tyson Chandler'],
  DEN: ['Chauncey Billups', 'David Thompson',    'Alex English',        'Carmelo Anthony',      'Nikola Jokic'],
  DET: ['Isiah Thomas',     'Joe Dumars',        'Grant Hill',          'Dennis Rodman',        'Bill Laimbeer'],
  GSW: ['Stephen Curry',    'Klay Thompson',     'Rick Barry',          'Draymond Green',       'Wilt Chamberlain'],
  HOU: ['Steve Francis',    'James Harden',      'Clyde Drexler',       'Charles Barkley',      'Hakeem Olajuwon'],
  IND: ['Mark Jackson',     'Reggie Miller',     'Paul George',         "Jermaine O'Neal",     'Rik Smits'],
  LAC: ['Chris Paul',       'Lou Williams',      'Kawhi Leonard',       'Blake Griffin',        'DeAndre Jordan'],
  LAL: ['Magic Johnson',    'Kobe Bryant',       'LeBron James',        "Shaquille O'Neal",     'Kareem Abdul-Jabbar'],
  MEM: ['Mike Conley',      'Tony Allen',        'Pau Gasol',           'Zach Randolph',        'Marc Gasol'],
  MIA: ['Tim Hardaway',     'Dwyane Wade',       'LeBron James',        'Chris Bosh',           'Alonzo Mourning'],
  MIL: ['Oscar Robertson',  'Ray Allen',         'Giannis Antetokounmpo','Marques Johnson',     'Kareem Abdul-Jabbar'],
  MIN: ['Stephon Marbury',  'Anthony Edwards',   'Jimmy Butler',        'Kevin Garnett',        'Karl-Anthony Towns'],
  NOP: ['Chris Paul',       'Jrue Holiday',      'Brandon Ingram',      'Anthony Davis',        'Zion Williamson'],
  NYK: ['Walt Frazier',     'Earl Monroe',       'Carmelo Anthony',     'Patrick Ewing',        'Willis Reed'],
  OKC: ['Gary Payton',      'Russell Westbrook', 'Kevin Durant',        'Shawn Kemp',           'Serge Ibaka'],
  ORL: ['Penny Hardaway',   'Nick Anderson',     'Tracy McGrady',       "Shaquille O'Neal",     'Dwight Howard'],
  PHI: ['Maurice Cheeks',   'Allen Iverson',     'Julius Erving',       'Charles Barkley',      'Wilt Chamberlain'],
  PHX: ['Steve Nash',       'Devin Booker',      'Dan Majerle',         'Charles Barkley',      "Amar'e Stoudemire"],
  POR: ['Damian Lillard',   'Clyde Drexler',     'Brandon Roy',         'LaMarcus Aldridge',    'Bill Walton'],
  SAC: ['Jason Williams',   'Mitch Richmond',    'Peja Stojakovic',     'Chris Webber',         'Vlade Divac'],
  SAS: ['Tony Parker',      'Manu Ginobili',     'Kawhi Leonard',       'Tim Duncan',           'David Robinson'],
  TOR: ['Kyle Lowry',       'Vince Carter',      'Kawhi Leonard',       'Chris Bosh',           'Pascal Siakam'],
  UTA: ['John Stockton',    'Donovan Mitchell',  'Adrian Dantley',      'Karl Malone',          'Mark Eaton'],
  WAS: ['John Wall',        'Gilbert Arenas',    'Bradley Beal',        'Elvin Hayes',          'Wes Unseld'],
}

const ALLTIME_VISUAL_RATINGS = ALLTIME_TEAM_RATINGS

// ─── Starting 5: the team's real starters (starter: true in data/nba-guards.js and
// nba-bigs.js, the same marks Squad Builder starts), ordered PG → SG → SF → PF → C.
// A player in both lists plays his bigs-list spot (LeBron, Giannis: PF). ─
const POS_RANK = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 }
const TEAM_STARTERS = (() => {
  const byKey = new Map()
  for (const p of [...NBA_GUARD_PLAYERS, ...NBA_BIG_PLAYERS]) if (p.starter) byKey.set(`${p.team}|${p.name}`, p)   // bigs come second: they win
  const out = {}
  for (const p of byKey.values()) (out[p.team] ??= []).push(p)
  return out
})()

// The team's five today: its marked starters; a team marked short is filled with its best
// others, so the five is never a man down
function startersFor(short) {
  const five = [...(TEAM_STARTERS[short] ?? [])]
  if (five.length < 5) {
    const have = new Set(five.map(p => p.name))
    const rest = [...NBA_GUARD_PLAYERS, ...NBA_BIG_PLAYERS].filter(p => p.team === short && p.attrs && !have.has(p.name))
      .sort((a, b) => playerOvr(b) - playerOvr(a))
    for (const p of rest) { if (five.length >= 5) break; if (!have.has(p.name)) { have.add(p.name); five.push(p) } }
  }
  return five.slice(0, 5).sort((a, b) => (POS_RANK[a.position] ?? 2) - (POS_RANK[b.position] ?? 2))
}

const SUFFIXES = new Set(['Jr.', 'Jr', 'II', 'III', 'IV'])
function starterDisplayName(p) {
  if (!SUFFIXES.has(p.short)) return p.short
  const parts    = p.name.split(' ')
  const nameParts = parts.filter(pt => !SUFFIXES.has(pt))
  return nameParts[nameParts.length - 1]
}

// a real starter's OVR, the way the game rates a guard or a big
const GUARD_NAMES = new Set(NBA_GUARD_PLAYERS.map(p => p.name))
function playerOvr(p) {
  if (!p?.attrs) return 0
  const guard = GUARD_NAMES.has(p.name), types = guard ? GUARD_TYPES : BIG_TYPES
  return calcBucketOVR(Object.fromEntries(types.map(t => [t, { val: p.attrs[t] ?? 5 }])), types, guard ? 'guard' : 'big')
}

// (your spot in the five, from your build: lib/hoopSpot.js buildSpot, shared with Career)
// The five with you in it: the weakest starter in your group (guards 1-3, bigs 4-5)
// comes out, you go in at your spot, and the rest of your group keep their order
// and slide over to fill (a PG on a team whose SF is the weakest: the PG moves to
// SG, the SG to SF)
function withYou(five, worstIdx, isBig, spot) {
  const [lo, hi] = isBig ? [3, 5] : [0, 3]
  const group = five.slice(lo, hi).filter((_, i) => lo + i !== worstIdx)
  group.splice(Math.min(spot, group.length), 0, { you: true })
  return [...five.slice(0, lo), ...group, ...five.slice(hi)]
}
const SPOT_LABELS = ['PG', 'SG', 'SF', 'PF', 'C']

// ─── TeamStarters ─────────────────────────────────────────────────────────────
function TeamStarters({ teamShort, teamColor, isBig, iqPhoto, isAllTime = false, userName = 'Guest', build = null }) {
  const spot = buildSpot(build, isBig)
  let five
  if (isAllTime) {
    // the all-time fives: the weakest in each group is picked by hand (ALLTIME_REPLACE_IDX)
    const names = ALLTIME_STARTERS[teamShort] ?? []
    if (names.length < 5) return null
    const ri = ALLTIME_REPLACE_IDX[teamShort] ?? { g: 2, b: 3 }
    five = withYou(names.map(name => ({ name, label: name, team: teamShort })), isBig ? ri.b : ri.g, isBig, spot)
  } else {
    const starters = startersFor(teamShort)
    if (starters.length < 5) return null
    // the weakest real starter in your group, by OVR
    const mine = isBig ? [3, 4] : [0, 1, 2]
    const worst = mine.reduce((w, k) => (playerOvr(starters[k]) < playerOvr(starters[w]) ? k : w), mine[0])
    five = withYou(starters.map(p => ({ name: p.name, label: starterDisplayName(p), team: p.team })), worst, isBig, spot)
  }
  return (
    <div className="sk-five" aria-label="Starting five">
      {five.map((p, k) => {
        const isMe  = !!p.you
        const hid   = !isMe && NBA_HEADSHOTS[p.name]
        const photo = isMe ? teamHint(iqPhoto, teamShort) : (hid ? `${HEADSHOT_BASE}/nba/${hid}.webp` : null)
        return (
          <div key={isMe ? 'you' : p.name} className={`sk-five-p${isMe ? ' is-me' : ''}`}>
            <QBAvatar photo={photo} team={isMe ? teamShort : p.team} color={teamColor} size={42} logoDir="/logos/nba/" who={isMe ? null : p} />
            <span className="sk-five-name">{isMe ? <NameTag name={userName} self /> : p.label}</span>
            <span className="sk-five-spot">{SPOT_LABELS[k]}</span>
          </div>
        )
      })}
    </div>
  )
}

// ─── Main BucketSimPage ───────────────────────────────────────────────────────
export default function BucketSimPage({ result: baseResult, build, types, position, onBack, onReset, adsDisabled = false, isSalaryMode = false, initialScreen = 0, gameMode = null, simFn = null, onFinal = null, pool = null, userName = 'Guest', live: kept = null }) {
  const tapGuard = useTapGuard()
  // a season already played and booked (it has its story) opens on its final report: never a second run at it
  // (a season kept on the device opens on the screen it was left on: lib/seasonLive.js)
  const [screen, setScreen] = useState(() => (kept && kept.screen > 0 && initialScreen === 0) ? Math.min(kept.screen, 4) : initialScreen === 0 && baseResult?.story && !isSalaryMode ? 4 : initialScreen)
  useEffect(() => { if (kept) savePos(kept, { screen }) }, [screen]) // eslint-disable-line react-hooks/exhaustive-deps
  useRailOn(screen)   // each screen of the season brings the bottom rail back
  // App: the season is steered by a director; `result` is the live version of it
  const [live, setLive] = useState(baseResult)
  const result = live
  const director = useMemo(() => (APP_SIM && (simFn || isSalaryMode) && initialScreen === 0 && !baseResult?.story && baseResult?.games?.length)
    ? (d => (kept?.snap && !kept.booked ? d.restore(kept.snap) : d))(createDirector({ sport: 'bucket', pos: position, build, team: baseResult.team, simFn: simFn ?? (() => baseResult), locked: isSalaryMode, base: baseResult, name: userName, attrMap: BUCKET_ATTR, types, ...(kept?.seed && !kept.booked ? { seed: kept.seed } : {}) }))
    : null, []) // eslint-disable-line
  const handleFinal = final => { setLive(final); onFinal?.(final) }
  // leaving mid-season still books it; `leaving` keeps that from sending you back here, onto the final report
  // (useOnLeave: only a real leave, not React's development double mount, which finalized the director on its first
  // render and froze the booked season before the moments changed it: the 53–29 ticker over a 56–26 final report)
  useOnLeave(() => { if (director && !director.finalized) onFinal?.(director.finalize(), { leaving: true }) })

  // Compute awards once — result is stable after sim runs
  const awards = useMemo(() => {
    if (!result) return null
    const { ppg, rpg, apg, spg, bpg, ovr, team } = result
    const isAllTime = gameMode === 'all-time'
    const rb = (lo, hi) => parseFloat((lo + Math.random() * (hi - lo)).toFixed(1))
    const mvpScore = (p, r, a) => p * 2.0 + r * 1.0 + a * 1.5
    const MVP_POOL = isAllTime ? [
      { name: 'Michael Jordan',    short: 'Jordan',   team: 'CHI', ppg: rb(31,35), rpg: rb(5,6),   apg: rb(5,6)   },
      { name: 'LeBron James',      short: 'LeBron',   team: 'MIA', ppg: rb(27,30), rpg: rb(7,9),   apg: rb(7,9)   },
      { name: 'Wilt Chamberlain',  short: 'Wilt',     team: 'PHI', ppg: rb(38,50), rpg: rb(22,27), apg: rb(2,4)   },
      { name: 'Kareem Abdul-Jabbar', short: 'Kareem', team: 'LAL', ppg: rb(28,35), rpg: rb(13,17), apg: rb(3,5)   },
      { name: 'Magic Johnson',     short: 'Magic',    team: 'LAL', ppg: rb(20,23), rpg: rb(6,8),   apg: rb(10,13) },
      { name: 'Larry Bird',        short: 'Bird',     team: 'BOS', ppg: rb(27,30), rpg: rb(9,11),  apg: rb(6,7)   },
      { name: 'Oscar Robertson',   short: 'Oscar',    team: 'MIL', ppg: rb(28,31), rpg: rb(10,13), apg: rb(10,12) },
      { name: 'Shaquille O\'Neal', short: 'Shaq',     team: 'LAL', ppg: rb(27,30), rpg: rb(12,14), apg: rb(3,4)   },
      { name: 'Hakeem Olajuwon',   short: 'Hakeem',   team: 'HOU', ppg: rb(24,27), rpg: rb(12,14), apg: rb(3,4)   },
      { name: 'Moses Malone',      short: 'Moses',    team: 'HOU', ppg: rb(27,31), rpg: rb(13,15), apg: rb(1,2)   },
    ] : [
      { name: 'Nikola Jokic',            short: 'Jokic',   team: 'DEN', ppg: rb(26,30), rpg: rb(11,14), apg: rb(9,12)  },
      { name: 'Shai Gilgeous-Alexander', short: 'SGA',     team: 'OKC', ppg: rb(29,33), rpg: rb(4,6),   apg: rb(5,7)   },
      { name: 'Giannis Antetokounmpo',   short: 'Giannis', team: 'MIA', ppg: rb(28,32), rpg: rb(10,13), apg: rb(5,7), mult: 0.35 },
      { name: 'Luka Doncic',             short: 'Luka',    team: 'LAL', ppg: rb(26,30), rpg: rb(8,10),  apg: rb(8,11)  },
      { name: 'Victor Wembanyama',       short: 'Wemby',   team: 'SAS', ppg: rb(24,28), rpg: rb(9,12),  apg: rb(3,5)   },
    ]
    const topScore = Math.max(...MVP_POOL.map(c => mvpScore(c.ppg, c.rpg, c.apg)))
    const myScore = mvpScore(ppg, rpg, apg)
    let mvp
    if (myScore >= topScore) {
      mvp = { name: userName, short: userName, team: team?.short, ppg, rpg, apg, isPlayer: true }
    } else {
      const playerEntry = { name: userName, short: userName, team: team?.short, ppg, rpg, apg, isPlayer: true }
      // (only a line that beats his can take it from him: owner 12-02, 32/13/9 lost to Magic's 22/7/9)
      const allMVP = [...MVP_POOL.filter(c => mvpScore(c.ppg, c.rpg, c.apg) > myScore), playerEntry].map(c => ({ ...c, w: Math.pow(Math.max(0, mvpScore(c.ppg, c.rpg, c.apg)), 2.5) }))
      const totalW = allMVP.reduce((s, c) => s + c.w, 0)
      let rand = Math.random() * totalW; mvp = allMVP[0]
      for (const c of allMVP) { rand -= c.w; if (rand <= 0) { mvp = c; break } }
    }
    const playerDPOY = ovr >= 80 && bpg >= 2.8 && spg >= 1.5
    const dpoy = playerDPOY
      ? { name: userName, short: userName, team: team?.short, spg, bpg, isPlayer: true }
      : isAllTime
        ? (() => {
            const DPOY_POOL = [
              { name: 'Hakeem Olajuwon', short: 'Hakeem', team: 'HOU', spg: rb(1.6,2.0), bpg: rb(3.7,4.2) },
              { name: 'Bill Russell',    short: 'Russell', team: 'BOS', spg: rb(1.8,2.2), bpg: rb(4.5,5.5) },
              { name: 'David Robinson', short: 'Robinson', team: 'SAS', spg: rb(1.7,1.9), bpg: rb(3.8,4.5) },
              { name: 'Dikembe Mutombo', short: 'Mutombo', team: 'DEN', spg: rb(0.5,0.7), bpg: rb(3.0,3.5) },
              { name: 'Gary Payton',    short: 'Payton',   team: 'SEA', spg: rb(1.8,2.3), bpg: rb(0.2,0.4) },
              { name: 'Ben Wallace',    short: 'Wallace',  team: 'DET', spg: rb(1.2,1.6), bpg: rb(3.0,3.7) },
            ]
            return DPOY_POOL[Math.floor(Math.random() * DPOY_POOL.length)]
          })()
        : { name: 'Victor Wembanyama', short: 'Wembanyama', team: 'SAS', spg: rb(1.2, 1.6), bpg: rb(3.2, 3.8) }
    return { mvp, dpoy }
  }, [result?.wins, result?.ppg, result?.story]) // eslint-disable-line

  const advancePage = () => {
    tapGuard.mark()
    document.querySelector('.simp-page')?.scrollTo({ top: 0, behavior: 'instant' })
    window.scrollTo({ top: 0, behavior: 'instant' })
    setScreen(s => s + 1)
  }

  const handleReset    = () => { setScreen(0); onReset() }
  const handleBack     = () => { setScreen(0); onBack()  }
  const handleGoatBack = () => setScreen(s => s - 1)

  const momentsPillFor = at => (result?.team && director && !isSalaryMode && screen === at ? <MomentsToggle className="sk-moments" /> : null)
  const simTypes   = isSalaryMode ? SAL_REP_TYPES : types
  const simAttrMap = isSalaryMode ? SAL_ATTR_MAP  : BUCKET_ATTR
  const isAllTime  = gameMode === 'all-time'
  const screens = [
    <ScreenBuild    key="build"    result={result} build={build} types={simTypes} attrMap={simAttrMap} onNext={advancePage} isSalaryMode={isSalaryMode} momentsPill={momentsPillFor(0)} />,
    <ScreenSeason   key="season"   result={result} awards={awards} onNext={advancePage} adsDisabled={adsDisabled} isAllTime={isAllTime} director={director} onFinal={handleFinal} pool={pool} userName={userName} live={kept} momentsPill={momentsPillFor(1)}
      plate={baseResult?.team ? <OvrPlate ovr={baseResult.ovr} pos={baseResult.position === 'big' ? 'Big' : 'Guard'} title={(() => { try { return baseResult.position === 'big' ? getBucketBigArchetype(baseResult.ovr, build, simTypes) : getBucketGuardArchetype(baseResult.ovr, build, simTypes) } catch { return null } })()} /> : null} />,
    <ScreenPlayoffs key="playoffs" result={result} onNext={advancePage} isAllTime={isAllTime} adsDisabled={adsDisabled} />,
    <ScreenGOAT     key="goat"     result={result} awards={awards} onNext={advancePage} userName={userName} iqPhoto={build?.basketballIQ?.photo ?? null} />,
    <ScreenFinal    key="final"    result={result} startOvr={baseResult?.ovr ?? null} awards={awards} build={build} types={simTypes} attrMap={simAttrMap} onReset={handleReset} onBack={handleBack} isSalaryMode={isSalaryMode} isAllTime={isAllTime} userName={userName} />,
  ]

  const team      = result?.team
  const teamStyle = team
    ? { '--team-color': team.color, '--team-color2': team.color2 ?? team.color }
    : undefined
  const tr = team
    ? (isAllTime ? (ALLTIME_VISUAL_RATINGS[team.short] ?? null) : (TEAM_VISUAL_RATINGS[team.short] ?? TEAM_RATINGS[team.short] ?? null))
    : null
  const myIsBig  = result?.position === 'big'
  const myIQPhoto = build?.basketballIQ?.photo ?? null

  const stageKey = screens[screen]?.key
  // the moments switch: by the season's title, while there's a season to steer
  const canBack = screen > 0 && !(director && screen <= 2) && !(baseResult?.story && initialScreen !== 0 || baseResult?.story && !director && screen >= 4)
  return (
    <SimFrame sport="bucket" team={team} stage={['start', 'season', 'playoffs', 'goat', 'final'][screen]} onClickCapture={tapGuard.onClickCapture}>
      {team && (
        <SimHeader team={team} logo={`/logos/nba/${team.short}.png`} stages={['Start', 'Season', 'Playoffs', 'Legacy', 'Report']} at={screen}
          tag={isAllTime ? 'All-Time era' : null}
          // (a steered season can't be backed out of: going back would replay the year and its decisions; a season
          // reopened on its final report, already booked, stays there)
          onBack={canBack ? () => setScreen(s => s - 1) : null}
          grades={tr ? [['OFF', offDefGrade(tr.off)], ['DEF', offDefGrade(tr.def)]] : []}
          below={(stageKey === 'build' || stageKey === 'season') ? <TeamStarters teamShort={team.short} teamColor={team.color} isBig={myIsBig} iqPhoto={myIQPhoto} isAllTime={isAllTime} userName={userName} build={build} /> : null} />
      )}
      {screens[screen]}
      <SiteFooter sport="bucket" />
    </SimFrame>
  )
}
