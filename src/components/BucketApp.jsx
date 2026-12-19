import { useState, useCallback, useRef, useEffect, useLayoutEffect, useMemo, lazy, Suspense } from 'react'
import { BUCKET_DESC } from '../lib/siteCopy'
import { Helmet } from 'react-helmet-async'
import Navbar from './Navbar'
import SpinScreen from './SpinScreen'
import Silhouette from './Silhouette'
import ReportCard from './ReportCard'
import AuthModal from './AuthModal'
const BucketSimPage = lazy(() => import('./BucketSimPage'))
const TeamSpinModal = lazy(() => import('./BucketSimPage').then(m => ({ default: m.TeamSpinModal })))
import { runBucketSimulation, getBucketGuardArchetype, getBucketBigArchetype, calcBucketOVR } from '../utils/bucketSimulation'
const BucketLeaderboardPage = lazy(() => import('./BucketLeaderboardPage'))
const AppLeaderboards = lazy(() => import('./app/AppLeaderboards'))
const BucketSalaryCap = lazy(() => import('./BucketSalaryCap'))
const PrivacyPage = lazy(() => import('./PrivacyPage'))
import {
  NBA_GUARD_PLAYERS,
  GUARD_TYPES, GUARD_CATEGORIES,
  VERSUS_GUARD_TYPES, VERSUS_GUARD_CATEGORIES,
} from '../data/nba-guards'
import {
  NBA_BIG_PLAYERS,
  BIG_TYPES, BIG_CATEGORIES,
  VERSUS_BIG_TYPES, VERSUS_BIG_CATEGORIES,
} from '../data/nba-bigs'
import { NBA_ALLTIME_GUARD_PLAYERS } from '../data/nba-guard-legends'
import { NBA_ALLTIME_BIG_PLAYERS } from '../data/nba-big-legends'
import { NBA_TEAMS } from '../data/nba-teams'
import { BUCKET_ATTR } from '../data/nba-attrs'
import NBA_HEADSHOTS     from '../data/nba-headshots.json'
import { supabase, rtSupabase, apiHeaders, accountId } from '../lib/supabase'
import { track } from '../lib/track'
import { blockReason, buildSig, markPlayed } from '../lib/saveGuard'
import { readLive, startLive, bookLive, leaveLive } from '../lib/seasonLive'
import { buildPageAtLoad, markBuildPage } from '../lib/buildSave'
import { HEADSHOT_BASE } from '../utils/simulation'
const ProfilePage = lazy(() => import('./ProfilePage'))
import CustomRatingsModal from './CustomRatingsModal'
import SiteFooter from './SiteFooter'
import SiteFeatures from './SiteFeatures'
import { IS_APP, APP_LOOK, setClassicLook } from '../lib/platform'
import { useClassicSpin } from '../lib/classicSpin'   // Classic Home: the classic spin screen (lib/classicSpin.js)
import { restorePro } from '../lib/webCheckout'
import AppHome from './app/AppHomeSwitch'   // today's Home, or the classic one (Settings → Classic Home)
import PickerClose from './app/PickerClose'
import { FlipEdge, BuildComplete, useFlip, StackEdge, StackSeam, useDropMode, useDropSheet, DropBar, DropSheet } from './app/AppBuildTray'
import { saveSeason, saveSalary } from '../lib/submit'
import { seededTeams, seededPlayer } from '../lib/competeCore'
import { seatSeed, seatRespinSeed, seatKit } from '../lib/blacktopCore'
import { setLiveLock, liveLock, guardLeave } from '../lib/liveLock'
import { useAuction } from '../lib/auction'
import { FORFEIT_RATING, dailyState, setDailySpins, forfeitDaily } from '../lib/progress'
import { useBlacktop } from '../lib/blacktop'
import { setSandboxGate, sandboxItemFor, sandboxLocked, clearSandboxHint } from './app/AppSandbox'
import { BlacktopQueue, BlacktopHud, BlacktopChat, BlacktopGame, BlacktopHub, BlacktopWatch } from './app/AppBlacktop'
import { NameTag } from './app/NameTag'
import { VersusHud, VersusMatchup, VersusLeaveSheet, VersusOppLeftSheet } from './app/Blacktop1v1'
import { loadSquad, saveSquad, clearSquad, syncSquadFromCloud, nextToBuild, fillSlot, afterBuilding, SPOTS, spotsOf } from '../lib/squad'
const AppSquad = lazy(() => import('./app/AppSquad'))
const AppCareer = lazy(() => import('./app/AppCareer'))
const CareerIntro = lazy(() => import('./app/AppCareer').then(m => ({ default: m.CareerIntro })))
const CBBMode = lazy(() => import('./cbb/CBBMode'))   // College Basketball (a basketball mode): its rosters and sim load with it
const NbaFranchise = lazy(() => import('./franchise2/nba/NbaFranchise'))   // basketball Franchise (NBA_FRANCHISE_LIVE): the mode and its engine load with it
import { NBA_FRANCHISE_LIVE } from '../lib/franchiseLive'
import { CBB_LIVE } from '../lib/cbbLive'
import { HS_LIVE } from '../lib/hsLive'   // (HIGH SCHOOL, owner 12-18: the start before college, his school named on the form)
const AppTraitAuction = lazy(() => import('./app/AppTraitAuction'))
// DEV only: Blacktop's game screens on a made-up game (?btlook=live|final|watch|hud: app/BlacktopLook.jsx)
const BT_LOOK = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('btlook') : null
const BlacktopLook = import.meta.env.DEV ? lazy(() => import('./app/BlacktopLook')) : null
// DEV only: the headshot neck-fit contact sheet (?neckfitsheet=1&ids=...: NeckFitSheet.jsx, lib/neckFit.jsx)
const NECKFIT_SHEET = import.meta.env.DEV && new URLSearchParams(window.location.search).has('neckfitsheet')
const NeckFitSheet = import.meta.env.DEV ? lazy(() => import('./NeckFitSheet')) : null
// Blacktop's PRACTICE: Blacktop Live against CPUs (/bucket?btlive=1: lib/btLive.js, components/btlive; owner 11-26)
import { BT_LIVE_OPEN } from '../lib/btLive'
const BtLive = lazy(() => import('./btlive/BtLive'))
// Blacktop's 1V1, 2V2 and KING OF THE HILL online: the lobby and the build as players know them, then played live
// with the builds the lobby made (components/btlive/LobbyLive.jsx)
const LobbyLive = lazy(() => import('./btlive/LobbyLive'))
// the tip-off card before an online Blacktop game (the matchup, each man's build, the head to head)
import BlacktopTip from './app/BlacktopIntro'
const livePlayerOf = (() => { let m = null; return n => { if (!m) { m = new Map(); for (const pos of ['guard', 'big']) for (const p of LIVE_POOLS[pos]) m.set(p.name, p) } return m.get(n) ?? null } })()
// (the old King of the Hill page, a star picked from a list, is gone since 11-27: its link opens the Blacktop hub)
const KOTH_OPEN = BT_LIVE_OPEN && /[?&]koth=1\b/.test(window.location.search)
// which page a live Blacktop run is on, so Home → Play (or the card) resumes it
// A 1v1 player's match id starts with their account id when signed in (VersusLobby myId)
const uidFromVsId = id => (typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i.test(id) ? id.slice(0, 36) : null)
const btPageFor = phase => (phase === 'build' ? 'blacktop-build' : phase === 'game' || phase === 'result' ? 'blacktop-game' : 'blacktop')
import { finishDiscordSignIn, getUsername } from '../lib/discord'
import { isTester } from '../lib/mimic'
import { routePage, pageAtLoad, onRoutePop, holdLiveGame, atRoot } from '../lib/routes'
import { SOCCER_LIVE } from '../lib/soccerLive'
import { BASEBALL_LIVE } from '../lib/baseballLive'

import { pieceStyle } from './SplashScreen'   // (the figure's pieces: their shape, their fall, their pace)
import { goSport, rootGen } from '../lib/sportSwitch'
const VersusLobby        = lazy(() => import('./VersusLobby'))
const BucketVersusResult = lazy(() => import('./BucketVersusResult'))
const VsPvPLeaderboard   = lazy(() => import('./VsPvPLeaderboard'))

function parseHtToIn(ht) {
  if (!ht) return null
  const m = ht.match(/^(\d+)'(\d+)/)
  return m ? +m[1] * 12 + +m[2] : null
}

function genericHeadshot(skinHex) {
  if (!skinHex) return '/genericdark.webp'
  const r = parseInt(skinHex.slice(1, 3), 16)
  const g = parseInt(skinHex.slice(3, 5), 16)
  const b = parseInt(skinHex.slice(5, 7), 16)
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b
  return luminance > 155 ? '/genericlight.webp' : '/genericdark.webp'
}

const RAMP_AD_UNITS = ['bottom_rail', 'corner_ad_video', 'left_rail', 'standard_iab', 'video_bottom_rail']
const RAMP_FORCE_OFF = RAMP_AD_UNITS.map(unit => ({ unit, force: 'off' }))

function enableAdFreeMode() {
  document.documentElement.classList.add('ads-hidden')
  // (once a visit: each game's file asks for it as it loads, and a sport switch can bring in all four)
  if (window.__bapAdFreeOn) return
  window.__bapAdFreeOn = true
  // Tell Ramp not to load these units at all (must be set before Ramp initializes)
  window.ramp = window.ramp || {}
  window.ramp.forceUnits = RAMP_FORCE_OFF
  window.ramp.que = window.ramp.que || []
  window.ramp.que.push(() => {
    window.ramp.forceUnits = RAMP_FORCE_OFF
    try { window.ramp.destroyUnits('all') } catch {}
  })
  // DOM fallback: hide any elements that already loaded or slip through
  const hide = () => {
    document.querySelectorAll('[id^="pw-"],[id^="ramp-"],[class^="pw-"],[id^="adBanner"],[id*="bottom_rail"],[class*="bottom_rail"],[id*="video-bottom"],[class*="video-bottom"],[data-pw-desk-top],[data-pw-moat],.square-ad').forEach(el => {
      el.style.setProperty('display', 'none', 'important')
    })
  }
  hide()
  const obs = new MutationObserver(hide)
  obs.observe(document.body, { childList: true, subtree: true })
}

// Early call — fires before Ramp initializes so forceUnits takes effect
// the page the address names (lib/routes.js): /bucket/home, /bucket/ranks… (the old /bucket/salary, /bucket/simulate too)
// (WANT, START_ON_SALARY, OPEN_AT: read as the game opens, readBoot)
let WANT, START_ON_SALARY, OPEN_AT
// The app has no web ads (Ramp does not serve in-app), so it always runs ad-free here.
try { if (IS_APP || localStorage.getItem('bap_subscribed') === '1' || localStorage.getItem('bap_ads_off') === '1') enableAdFreeMode() } catch {}

const HoopU = () => (
  <svg className="hoop-u-svg" viewBox="0 0 68 90" fill="none" aria-hidden="true">
    <circle cx="34" cy="14" r="14.4" fill="#f97316"/>
    <path d="M8 24 L18 88 L50 88 L60 24" stroke="white" strokeWidth="6" strokeLinejoin="round" fill="none"/>
    <line x1="17" y1="25" x2="38" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="27" y1="25" x2="48" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="41" y1="25" x2="20" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="51" y1="25" x2="30" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="5" y1="26" x2="63" y2="26" stroke="white" strokeWidth="5" strokeLinecap="round"/>
  </svg>
)

const TEAM_META = Object.fromEntries(
  NBA_TEAMS.map(t => [t.short, { color: t.color, color2: t.color2, teamName: t.name }])
)

function enrichPlayer(p) {
  return {
    ...p,
    color:      TEAM_META[p.team]?.color    ?? '#888888',
    color2:     TEAM_META[p.team]?.color2   ?? '#555555',
    teamName:   TEAM_META[p.team]?.teamName ?? p.team,
    position:   p.position ?? '',
    skin:       p.skin ?? null,
    faceCenter: p.faceCenter ?? null,
  }
}

const ENRICHED_GUARDS         = NBA_GUARD_PLAYERS.map(enrichPlayer)
// A 1v1 played phone to phone: the other phone's build, each trait rated from the real
// player it names (a phone can't send its own numbers: a sandbox or an edited build).
// A player it doesn't name plays as a free agent, as on the live server (blacktopCore)
const OPP_FREE_AGENT_VAL = 3
function realOppBuild(b, pos) {
  if (!b || typeof b !== 'object') return {}
  const pool = pos === 'big' ? NBA_BIG_PLAYERS : NBA_GUARD_PLAYERS
  return Object.fromEntries(Object.entries(b).map(([t, c]) => {
    if (!c || typeof c !== 'object') return [t, c]
    const p = pool.find(x => x.name === c.qbFull && (!c.team || x.team === c.team)) ?? pool.find(x => x.name === c.qbFull)
    return [t, { ...c, val: typeof p?.attrs?.[t] === 'number' ? p.attrs[t] : OPP_FREE_AGENT_VAL }]
  }))
}
const ENRICHED_BIGS           = NBA_BIG_PLAYERS.map(enrichPlayer)
const ENRICHED_ALLTIME_GUARDS = NBA_ALLTIME_GUARD_PLAYERS.map(enrichPlayer)
const ENRICHED_ALLTIME_BIGS   = NBA_ALLTIME_BIG_PLAYERS.map(enrichPlayer)

const withPhoto = p => ({ ...p, photo: NBA_HEADSHOTS[p.name] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[p.name]}.webp` : genericHeadshot(p.skin) })
const LIVE_POOLS = { guard: ENRICHED_GUARDS.map(withPhoto), big: ENRICHED_BIGS.map(withPhoto) }
const LIVE_TYPES = { guard: VERSUS_GUARD_TYPES, big: VERSUS_BIG_TYPES }
// A Blacktop build spins the pool the server checks it against (blacktopCore seatKit), never
// the mode the player was last in: an All-Time build left open made every pick a free agent
const LIVE_SPIN_POOLS = { guard: seatKit('guard').pool.map(enrichPlayer), big: seatKit('big').pool.map(enrichPlayer) }
const livePhoto = p => p?.photo ?? (NBA_HEADSHOTS[p?.name] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[p.name]}.webp` : null)

const _dedup = arr => { const s = new Set(); return arr.filter(p => { const k = `${p.name}|${p.team}`; if (s.has(k)) return false; s.add(k); return true }) }
const _byTeam = (a, b) => a.team.localeCompare(b.team) || a.name.localeCompare(b.name)
const CUSTOM_MODAL_GUARDS = _dedup([...ENRICHED_GUARDS, ...ENRICHED_ALLTIME_GUARDS]).sort(_byTeam)
const CUSTOM_MODAL_BIGS   = _dedup([...ENRICHED_BIGS,   ...ENRICHED_ALLTIME_BIGS]).sort(_byTeam)
// the modal's Current / All-Time toggle shows one pool at a time
const CUSTOM_POOLS = {
  guard: { current: _dedup(ENRICHED_GUARDS).sort(_byTeam), legends: _dedup(ENRICHED_ALLTIME_GUARDS).sort(_byTeam) },
  big:   { current: _dedup(ENRICHED_BIGS).sort(_byTeam),   legends: _dedup(ENRICHED_ALLTIME_BIGS).sort(_byTeam) },
}

// ─── Bucket Splash ────────────────────────────────────────────────────────────
const BUCKET_SPLASH_ATTRS = {
  guard: [
    { label: 'Handles',     col: '#a78bfa', angle:  -35, dist: 1.32, mx: 58, my: 14, tall: true },
    { label: 'Jump Shot',   col: '#34d399', angle:   15, dist: 1.28, mx: 62, my: 52, grow: 1.6 },
    { label: 'Finishing',   col: '#f87171', angle:   55, dist: 1.30, mx: 3,  my: 30 },
    { label: 'Speed',       col: '#fb923c', angle:  210, dist: 1.31, mx: 4,  my: 62 },
    { label: 'Bounce',      col: '#fcd34d', angle: -130, dist: 1.30, mx: 55, my: 72 },
    { label: 'Passing',     col: '#60a5fa', angle:  -70, dist: 1.29, mx: 5,  my: 18, doy: -30, dox: 140 },
    { label: 'Perimeter D', col: '#4ade80', angle:  100, dist: 1.32, mx: 60, my: 34, dox: -240, doy: -20 },
    { label: 'Strength',    col: '#fdba74', angle: -160, dist: 1.28, mx: 3,  my: 48, doy: 200 },
    { label: 'H/L',         col: '#e879f9', angle:   80, dist: 1.31, mx: 58, my: 44, dox: 170, doy: 10 },
  ],
  big: [
    { label: 'Finishing',    col: '#f87171', angle:  -35, dist: 1.32, mx: 58, my: 14, tall: true },
    { label: 'Jump Shot',    col: '#34d399', angle:   55, dist: 1.30, mx: 3,  my: 30, grow: 1.6 },
    { label: 'Playmaking',   col: '#38bdf8', angle:   15, dist: 1.28, mx: 62, my: 52 },
    { label: 'Interior D',   col: '#4ade80', angle:  210, dist: 1.31, mx: 4,  my: 62 },
    { label: 'Rebounding',   col: '#a3e635', angle: -130, dist: 1.30, mx: 55, my: 72 },
    { label: 'Speed',        col: '#fb923c', angle:  -70, dist: 1.29, mx: 5,  my: 18, doy: -30, dox: 140 },
    { label: 'Bounce',       col: '#fcd34d', angle:  100, dist: 1.32, mx: 60, my: 34, dox: -210 },
    { label: 'Basketball IQ',col: '#38bdf8', angle: -160, dist: 1.28, mx: 3,  my: 48, doy: 200 },
    { label: 'Leadership',   col: '#818cf8', angle:   80, dist: 1.31, mx: 58, my: 44, dox: 90 },
  ],
}

// Basketball play-diagram sketch scattered faintly across the background in
// place of the old attribute pills.
function PlayBackground({ visible }) {
  return <div className={`splash-route-field${visible ? ' splash-route-field--visible' : ''}`} aria-hidden="true" />
}

// Manages its own "reveal shortly after mount" timer rather than reacting to
// an externally-toggled boolean. Combined with `key={position}` at the call
// site, a position switch fully unmounts the previous instance (killing any
// in-flight CSS transitions/timers outright) and mounts a clean one, so a
// fast switch can never leave a stale, half-finished animation behind.
function useRevealOnMount(ready) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setVisible(true), 360)
    return () => clearTimeout(t)
  }, [ready])
  return visible
}


// Silhouette body re-rendered as stacked, color-coded bands — one per build
// attribute, using each attribute's real in-game color — clipped to the
// silhouette's outline via a CSS mask.
function BucketStackedSilhouette({ attrs, ready, fast = false }) {
  const visible = useRevealOnMount(ready)
  const flexes = attrs.map(a => a.grow ?? (a.tall ? 1.4 : 1))
  return (
    <div className="splash-stack-figure splash-stack-figure--pieces">
      {attrs.map((a, i) => <div key={a.label} className="splash-stack-band" style={pieceStyle({ src: '/basketballsilhouette.png', flexes, i, visible })} />)}
    </div>
  )
}

const POS_LABELS = { guard: 'Guard', big: 'Big' }

function BucketSplash({ onStart, onVersus }) {
  const [phase, setPhase]       = useState(0)
  const [position, setPosition] = useState(() => { try { const p = localStorage.getItem('bucketPosition'); return (p === 'guard' || p === 'big') ? p : 'guard' } catch { return 'guard' } })
  const isMobile = useMemo(() => window.innerWidth <= 768, [])

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 80)
    const t2 = setTimeout(() => setPhase(2), 420)
    const t3 = setTimeout(() => setPhase(3), 800)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [])

  const splashAttrs = BUCKET_SPLASH_ATTRS[position]

  const handlePosChange = pos => setPosition(pos)

  return (
    <div className={`splash-screen bucket-splash ${phase >= 1 ? 'splash-in' : ''}`}>
    <PlayBackground visible={phase >= 3} />
    <div className="splash-hero">
      {/* The visible logo is styled art (its "U" is a hoop graphic), so give
          search engines and screen readers the page's real heading in text. */}
      <h1 className="sr-only">Build-A-Bucket: Build a Basketball Player</h1>

      <div className="splash-glow" style={{ opacity: phase >= 2 ? 1 : 0 }} />

      <div className="splash-header" style={{ opacity: phase >= 1 ? 1 : 0, transform: phase >= 1 ? 'none' : 'translateY(-28px)' }}>
        <img src="/bap-mark.webp" alt="Build-A-Bucket" className="splash-logo-mark" draggable={false} />
        <div className="splash-title splash-title--small">
          BUIL<span className="logo-d">D</span><em>-<span className="logo-a">A</span>-</em>B<HoopU />CKET
        </div>
        <div className="splash-pos-toggle" style={{ opacity: phase >= 3 ? 1 : 0, transform: phase >= 3 ? 'none' : 'translateY(8px)' }}>
          {['guard', 'big'].map(pos => (
            <button
              key={pos}
              className={`splash-pos-btn${position === pos ? ' splash-pos-btn--active' : ''}`}
              onClick={() => handlePosChange(pos)}
            >
              {POS_LABELS[pos]}
              <span className="splash-pos-sub">{pos === 'guard' ? 'PG / SG / SF' : 'PF / C'}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="splash-figure-wrap bucket-figure-wrap" style={{ opacity: phase >= 2 ? 1 : 0, transform: phase >= 2 ? 'none' : 'translateY(40px) scale(0.92)' }}>
        <div className="splash-figure-parallax">
          <img src="/basketballsilhouette.png" className="splash-figure" alt="" draggable={false} style={{ position: 'absolute', inset: 0 }} />
          <BucketStackedSilhouette key={position} attrs={splashAttrs} ready={phase >= 3} />
          <div className="splash-figure-glow" />
        </div>
      </div>

      <div className="splash-footer" style={{ opacity: phase >= 3 ? 1 : 0, transform: phase >= 3 ? 'none' : 'translateY(16px)' }}>


        <div className="splash-modes">
          <button className="splash-mode-classic" onClick={() => { try { localStorage.setItem('bucketPosition', position) } catch {}; onStart('classic', position) }}>
            <div className="smode-title">Current</div>
            <div className="smode-badge">Current NBA</div>
            <div className="smode-cta">
              START DRAFTING
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7"/>
              </svg>
            </div>
          </button>

          <div className="splash-modes-secondary">
            <button className="splash-mode-alltime" onClick={() => { try { localStorage.setItem('bucketPosition', position) } catch {}; onStart('all-time', position) }}>
              <div className="smode-title">All-Time</div>
              <div className="smode-badge">NBA Legends</div>
            </button>

            <button className="splash-mode-salarycap" style={{ position: 'relative' }} onClick={() => { try { localStorage.setItem('bucketPosition', position) } catch {}; onStart('salarycap', position) }}>
              <div className="smode-daily-banner">DAILY</div>
              <div className="smode-title">Salary Cap</div>
              <div className="smode-badge">Build on a budget</div>
            </button>
          </div>
        </div>

        <button className="splash-minigame-btn splash-minigame-btn--h2h" style={{ position: 'relative' }} onClick={() => onVersus?.(position)}>
          <div className="splash-h2h-logo">HEAD<span className="h2h-to">-TO-</span>HEAD</div>
          <div className="splash-mg-sub splash-mg-sub--h2h">1v1</div>
        </button>

        <button className="splash-minigame-btn splash-minigame-btn--player" onClick={() => { try { localStorage.removeItem('bap_progress') } catch {}; goSport('nfl') }}>
          <div className="splash-xlink-logo">
            BUIL<span className="splash-xlink-d">D</span><em className="splash-xlink-em splash-xlink-em--player">-<span className="splash-xlink-a">A</span>-</em>PLAYER
          </div>
          <div className="splash-mg-sub">FOOTBALL BUILDER</div>
        </button>

        {SOCCER_LIVE && (
          <button className="splash-minigame-btn splash-minigame-btn--soccer" onClick={() => { goSport('soccer') }}>
            <div className="splash-xlink-logo">
              BUIL<span className="splash-xlink-d">D</span><em className="splash-xlink-em splash-xlink-em--soccer">-<span className="splash-xlink-a">A</span>-</em>PLAYER
            </div>
            <div className="splash-mg-sub">SOCCER BUILDER</div>
          </button>
        )}

        {BASEBALL_LIVE && (
          <button className="splash-minigame-btn splash-minigame-btn--baseball" onClick={() => { goSport('baseball') }}>
            <div className="splash-xlink-logo">
              BUIL<span className="splash-xlink-d">D</span><em className="splash-xlink-em splash-xlink-em--baseball">-<span className="splash-xlink-a">A</span>-</em>PLAYER
            </div>
            <div className="splash-mg-sub">BASEBALL BUILDER</div>
          </button>
        )}

        {/* the classic look's way back (Settings → Classic look brought them here) */}
        {!IS_APP && !APP_LOOK && <button className="splash-newlook" onClick={() => setClassicLook(false)}>Switch to the new look</button>}
      </div>
    </div>

    <SiteFeatures sport="bucket" />

    <SiteFooter sport="bucket" home />
    </div>
  )
}

// /bucket's search/preview tags. Rendered on the splash (the page crawlers
// actually land on) as well as the game screen — they used to live only on
// the game screen, so search engines indexed /bucket with the homepage's
// generic title and no canonical. scripts/prerender-bucket.mjs bakes the same
// title/description into the static bucket.html — keep the two in sync.
const BUCKET_TITLE = 'Build-A-Bucket: Build a Basketball Player (NBA) | Player Creator & Simulator'
// (the description is the site's one description of the game, basketball's line: lib/siteCopy.js)
const bucketHead = (
  <Helmet>
    <title>{BUCKET_TITLE}</title>
    <meta name="description" content={BUCKET_DESC} />
    <meta name="keywords" content="build a basketball player, create a basketball player, build a bucket, build-a-bucket, buildabucket, NBA player creator, NBA player builder, basketball player builder, basketball simulator, NBA game" />
    <link rel="canonical" href="https://build-a-player.com/bucket" />
    <meta property="og:title" content={BUCKET_TITLE} />
    <meta property="og:description" content={BUCKET_DESC} />
    <meta property="og:url" content="https://build-a-player.com/bucket" />
  </Helmet>
)

const POS_TYPES = { guard: GUARD_TYPES, big: BIG_TYPES }

// A build in progress (bab_progress), saved after every placement so a reload or a killed tab picks it back up: the
// build, its mode and position, which mode it's for (tk: a Squad Builder or Career build, with that career's player),
// Sandbox's mark and its Starters Only / One Team picks. Its spin is saved beside it (bab_spin_result: the build's own
// seed and the spin to deal next, so a reload never rerolls one). A Daily Challenge build counts only on its own day,
// while that run is still going; a Compete pool or a Blacktop build is never kept (a reload forfeits those).
const PROGRESS_KEY = 'bab_progress'
const BUILD_PAGE_OF = { squad: 'squad-build', career: 'career-build', nbafranchise: 'nbafranchise-build' }
function readProgress() {
  if (readLive('bucket')) return null   // a season kept on the device: its build is the one that comes back
  try {
    const p = JSON.parse(localStorage.getItem(PROGRESS_KEY))
    if (!p || (p.gameMode !== 'classic' && p.gameMode !== 'all-time') || !POS_TYPES[p.position] || !p.build || typeof p.build !== 'object') return null
    if (p.tk && !BUILD_PAGE_OF[p.tk]) return null
    if (p.tk === 'nbafranchise' && !(NBA_FRANCHISE_LIVE && p.job?.id)) return null   // (a Franchise build: only with the mode on, and the spot in the setup it's for)
    if (p.daily) {
      const r = JSON.parse(localStorage.getItem('bab_daily_run') || 'null'), dc = dailyState()
      if (!(r && r.key === p.daily && r.key === dc.key && dc.sport === 'bucket' && !dc.done)) return null
    }
    return p
  } catch { return null }
}
const POS_CATS  = { guard: GUARD_CATEGORIES, big: BIG_CATEGORIES }
const VERSUS_POS_TYPES = { guard: VERSUS_GUARD_TYPES, big: VERSUS_BIG_TYPES }
const VERSUS_POS_CATS  = { guard: VERSUS_GUARD_CATEGORIES, big: VERSUS_BIG_CATEGORIES }

// ─── BucketApp ────────────────────────────────────────────────────────────────
// What the address says as the game opens: read when the page loads, and again whenever a sport switch mounts this
// game afresh (lib/sportSwitch.js rootGen), as the reload it replaced would have
let bootAt = -1
function readBoot() {
  if (bootAt === rootGen()) return
  bootAt = rootGen()
  WANT = pageAtLoad('bucket')
  START_ON_SALARY = WANT === 'salarycap'
  // the pages a refresh opens straight from the address (the build pages come back through lib/buildSave.js; a Blacktop
  // build or game opens its hub; a season, a 1v1, Salary Cap's board need what the reload lost or start over)
  OPEN_AT = ['leaderboard', 'auction', 'career-intro', 'squad', 'profile', 'privacy', 'blacktop', 'pvp-leaderboard'].includes(WANT) ? WANT
    : ['blacktop-build', 'blacktop-game', 'btlive', 'koth', 'btlive-play'].includes(WANT) ? 'blacktop' : null
}

export default function BucketApp() {
  readBoot()
  // a season kept on the device (lib/seasonLive.js): after a reload its build, mode and season wait on CONTINUE
  const [liveAt] = useState(() => readLive('bucket'))
  // a build in progress kept on the device (bab_progress above)
  const [saved] = useState(readProgress)
  // its Sandbox picks: only a plain Current or All-Time build, with Sandbox still on
  const [savedPicks] = useState(() => {
    let on = false; try { on = localStorage.getItem('bab_custom_mode') === '1' } catch {}
    return saved && !saved.tk && !saved.daily && on
      ? { starters: saved.starters === true, oneTeam: saved.starters !== true && saved.oneTeam?.short ? saved.oneTeam : null }
      : { starters: false, oneTeam: null }
  })
  // a reload on the build page lands back on it (lib/buildSave.js); opened fresh, the build waits on Home's CONTINUE card
  const [page, setPage]               = useState(() => { if (/[?&]bthub=1\b/.test(window.location.search)) return 'blacktop'; if (OPEN_AT) return OPEN_AT; if (WANT === 'career' && APP_LOOK) return 'career'; if (WANT === 'cbb' && CBB_LIVE) return 'cbb'; if (WANT === 'nbafranchise' && NBA_FRANCHISE_LIVE) return 'nbafranchise'; if (!atRoot('bucket') && !['game', 'squad-build', 'career-build', 'nbafranchise-build'].includes(WANT)) return 'splash'; const want = saved ? (saved.tk ? BUILD_PAGE_OF[saved.tk] : 'game') : null; return want && buildPageAtLoad('bucket') === want ? want : CBB_LIVE && buildPageAtLoad('bucket') === 'cbb' ? 'cbb' : NBA_FRANCHISE_LIVE && buildPageAtLoad('bucket') === 'nbafranchise' ? 'nbafranchise' : (IS_APP || APP_LOOK) && buildPageAtLoad('bucket') === 'career' ? 'career' : 'splash' })   // (the Career hub marks itself too: a reload there opens the career he was playing)   // (basketball Franchise marks itself during a key moment's mini game: a reload there comes back to it)
  const [gameMode, setGameMode]       = useState(() => liveAt?.mode ?? saved?.gameMode ?? null)
  const [position, setPosition]       = useState(() => { if (liveAt?.pos) return liveAt.pos; if (saved) return saved.position; try { return localStorage.getItem('bucketPosition') || 'guard' } catch { return 'guard' } })
  const [build, setBuild]             = useState(() => liveAt?.build ?? saved?.build ?? {})
  const figureRef = useRef(null)
  const captureFigure = useCallback(async () => {
    const el = figureRef.current
    if (!el) return null
    try {
      const html2canvas = (await import('html2canvas')).default
      const c = await html2canvas(el, { backgroundColor: null, scale: 2, useCORS: true, allowTaint: true, logging: false })
      return c.toDataURL('image/png')
    } catch { return null }
  }, [])
  const [activeDrag, setActiveDrag]   = useState(null)
  const [activeCategory, setActiveCategory] = useState('skills')
  const [spinResetKey, setSpinResetKey] = useState(0)
  const [gameKey, setGameKey]         = useState(0)
  const [mobileView, setMobileView]   = useState('spin')
  const [user, setUser]               = useState(null)
  // Signing out while on the profile page: go Home, never fall through to whatever page sits under it
  const hadUserRef = useRef(false)
  useLayoutEffect(() => {
    if (user) { hadUserRef.current = true; return }
    if (hadUserRef.current && page === 'profile') {
      setPage('splash')
    }
  }, [user, page])
  const [adsDisabled, setAdsDisabled] = useState(IS_APP)
  const [isSubscribed, setIsSubscribed] = useState(() => { try { return localStorage.getItem('bap_subscribed') === '1' } catch { return false } })
  const [showAuth, setShowAuth]       = useState(false)
  const [spinPhase, setSpinPhase]     = useState('idle')
  const [showTeamSpin, setShowTeamSpin] = useState(false)
  const [simResult, setSimResult]     = useState(() => (liveAt ? (liveAt.booked ? liveAt.final : liveAt.base) : null))
  const [simInitialScreen, setSimInitialScreen] = useState(0)
  const [salaryReturnDate, setSalaryReturnDate] = useState(null)
  const [savedSpinResult, setSavedSpinResult] = useState(() => {
    // (a Starters Only or One Team spin only with its own build, picked back up with those picks)
    try { const r = JSON.parse(localStorage.getItem('bab_spin_result')); return (r?.starters && !savedPicks.starters) || (r?.lockedTeam && r.lockedTeam.short !== savedPicks.oneTeam?.short) ? null : r } catch { return null }
  })
  const [isBucketCustomMode, setIsBucketCustomMode] = useState(() => {
    try { return localStorage.getItem('bab_custom_mode') === '1' } catch { return false }
  })
  const [bucketCustomRatings, setBucketCustomRatings] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bab_bucket_custom_ratings') || '{}') } catch { return {} }
  })
  const [showBucketCustomModal, setShowBucketCustomModal] = useState(false)
  // Sandbox's Starters Only, for this build (kept with it: a reload picks it back up too). Only ever read through startersOn
  const [startersPick, setStartersPick] = useState(savedPicks.starters)
  // Sandbox's One Team, for this build (kept with it too): the first spin's team is the whole build's
  const [oneTeamPick, setOneTeamPick] = useState(savedPicks.oneTeam)        // the team (an NBA_TEAMS row), or null
  const [oneTeamAsk, setOneTeamAsk] = useState(false)          // the team picker, open

  // Versus mode
  const [versusRoom,     setVersusRoom]     = useState(null)
  const [oppBuild,       setOppBuild]       = useState({})
  const oppPosRef = useRef(null)   // the opponent's position, for rating the build they send (realOppBuild)
  const [oppPlayer,      setOppPlayer]      = useState(null)
  const [leaveConfirm,   setLeaveConfirm]   = useState(null)
  const [vsRecord,       setVsRecord]       = useState({ wins: 0, losses: 0 })
  const [oppRecord,      setOppRecord]      = useState(null)
  const [oppPosition,    setOppPosition]    = useState(null)
  const [showVsPrompt,   setShowVsPrompt]   = useState(false)
  const [oppDisconnected, setOppDisconnected] = useState(false)
  const [versusGame,     setVersusGame]     = useState(null)
  // App modes: BLACKTOP (3v3, live) and SQUAD BUILDER (lib/squad.js)
  const [btChatOpen, setBtChatOpen] = useState(false)
  const [btSeen, setBtSeen] = useState(0)
  const [squad, setSquad] = useState(null)
  const openSquadRef = useRef(null)
  const squadRef = useRef(null); squadRef.current = squad
  const btPhaseRef = useRef('idle')          // the live hook is declared further down; the dock handler reads it through this
  const lastPlayRef = useRef(saved?.tk ? BUILD_PAGE_OF[saved.tk] : null)   // the last mode page, so PLAY goes back to what you were doing (after a reload: the saved build's own page)
  const [vsCountdown,    setVsCountdown]    = useState(null)
  const lastOppRef = useRef(null)   // 1v1: who we were playing (kept after the room closes, for the they-left sheet)
  const vsResultRef      = useRef({ build: {}, user: null, position: 'guard' })
  const faceoffFiredRef  = useRef(false)
  const lastOppPingRef   = useRef(0)
  const oppLeaveTimerRef = useRef(null)
  const savedSpinRef     = useRef(null)
  const vsChannelReady   = useRef(false)
  useEffect(() => { vsResultRef.current = { build, user, position, matchType: versusRoom?.matchType ?? null } }, [build, user, position, versusRoom?.matchType])
  useEffect(() => { savedSpinRef.current = savedSpinResult }, [savedSpinResult])

  const activeDragRef = useRef(activeDrag)
  useLayoutEffect(() => { activeDragRef.current = activeDrag }, [activeDrag])

  // Once sandbox is ever turned on during a build session, taint it permanently
  // until reset — prevents toggle-on → edit → toggle-off → simulate exploit
  const sandboxTainted = useRef(isBucketCustomMode || !!saved?.sandbox || Object.values(saved?.build ?? {}).some(c => c?.sandbox))   // (a saved build keeps its mark through a reload)
  useEffect(() => {
    if (isBucketCustomMode) { sandboxTainted.current = true; clearSandboxHint() }
  }, [isBucketCustomMode])

  // Blocks the rubber-band bounce only at the bottom of .game-page-scroll,
  // leaving the top bounce untouched — overscroll-behavior has no directional
  // (top vs bottom) variant, so this does it by hand: preventDefault only
  // fires once already scrolled to the very bottom and still dragging up.
  useEffect(() => {
    let startY = 0
    const onTouchStart = (e) => { startY = e.touches[0].clientY }
    const onTouchMove = (e) => {
      const el = e.target.closest?.('.game-page-scroll')
      if (!el) return
      const draggingUp = e.touches[0].clientY - startY < 0
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 1
      if (draggingUp && atBottom) e.preventDefault()
    }
    document.addEventListener('touchstart', onTouchStart, { passive: true })
    document.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      document.removeEventListener('touchstart', onTouchStart)
      document.removeEventListener('touchmove', onTouchMove)
    }
  }, [])

  // Set basketball sport attribute on root
  useEffect(() => {
    document.documentElement.setAttribute('data-sport', 'bucket')
    return () => document.documentElement.removeAttribute('data-sport')
  }, [])

  // Measure bottom-rail ad height and set --ad-h so buttons move up correctly
  useEffect(() => {
    const root = document.documentElement
    let elObs = null

    function measure() {
      const el = document.querySelector('[id^="pw-oop-bottom_rail"][data-pw-status="loaded"]')
      if (!el) { root.style.removeProperty('--ad-h'); return }
      const cs = window.getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') {
        root.style.setProperty('--ad-h', '0px')
        return
      }
      let h = el.getBoundingClientRect().height
      if (h < 4) {
        for (const child of el.querySelectorAll('iframe, div')) {
          h = Math.max(h, child.getBoundingClientRect().height)
        }
      }
      if (h > 4) {
        const extra = Math.max(0, Math.ceil(h) - 50)
        if (extra > 0) {
          root.style.setProperty('--ad-h', `${extra}px`)
        } else {
          root.style.removeProperty('--ad-h')
        }
      } else {
        root.style.removeProperty('--ad-h')
      }
    }

    function attachElObs() {
      if (elObs) { elObs.disconnect(); elObs = null }
      const el = document.querySelector('[id^="pw-oop-bottom_rail"][data-pw-status="loaded"]')
      if (el) {
        elObs = new MutationObserver(measure)
        elObs.observe(el, { attributes: true, attributeFilter: ['style', 'class'] })
      }
    }

    measure()
    // Only watch data-pw-status at the body+subtree level — 'style' was here
    // too, which meant every inline-style animation frame anywhere in the app
    // (spin reels, chip drag/drop) re-triggered a layout-forcing measure().
    // The ad element's own style changes are already covered by elObs below.
    const bodyObs = new MutationObserver(() => { attachElObs(); measure() })
    bodyObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-pw-status'] })
    return () => { bodyObs.disconnect(); if (elObs) elObs.disconnect() }
  }, [])


  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', page === 'splash' ? '#080c14' : '#080c14')
  }, [page])

  // iOS/Android app: report the page to the bottom tab bar (AppTabBar) and
  // follow its taps. No-ops on the website.
  useEffect(() => {
    if (!IS_APP && !APP_LOOK) return
    window.__bapPage = { page, sport: 'bucket' }
    window.dispatchEvent(new CustomEvent('bap:page', { detail: window.__bapPage }))
    if (['game', 'sim', 'salarycap', 'squad', 'squad-build', 'career', 'career-build', 'blacktop', 'blacktop-build', 'blacktop-game', 'nbafranchise', 'nbafranchise-build'].includes(page)) lastPlayRef.current = page
  }, [page])
  useEffect(() => {
    if (!IS_APP && !APP_LOOK) return
    const onNav = e => {
      // in a live game (Compete, an auction, a Blacktop build, the Daily run) every
      // way out asks first and forfeits (deep links, the tutorial, after sign-in…);
      // going back to the game itself doesn't
      if (liveLock() && String(e.detail).split(':')[0] !== 'play') { guardLeave(() => onNav(e)); return }
      const to = e.detail
      if (to === 'home') setPage('splash')   // keeps the build in progress — PLAY resumes it
      else if (to === 'play') {
        if (page === 'game' || page === 'sim' || page === 'salarycap' || page.startsWith('blacktop') || page === 'squad' || page === 'squad-build' || page === 'career' || page === 'career-build' || page === 'cbb' || page === 'nbafranchise' || page === 'nbafranchise-build') return
        const live = btPhaseRef.current, last = lastPlayRef.current
        if (live !== 'idle') setPage(btPageFor(live))                                   // a live run always comes first
        else if (last === 'squad' && squadRef.current) setPage('squad')
        else if (last === 'squad-build' && gameMode) setPage('squad-build')
        else if (last === 'career' && careerRef.current) setPage('career')
        else if (last === 'career-build' && gameMode) setPage('career-build')
        // (a Franchise build left half done: back to it, or to the front office, which picks it up; never onto the plain build page, where it would play a season of its own)
        else if (NBA_FRANCHISE_LIVE && (last === 'nbafranchise' || last === 'nbafranchise-build' || tkRef.current === 'nbafranchise')) setPage(last === 'nbafranchise-build' && gameMode && nbaJob.current ? 'nbafranchise-build' : 'nbafranchise')
        // (a season played or in progress: straight back to it, as football's CONTINUE does: still playing, where it was)
        else if (gameMode && gameMode !== 'salarycap' && simResult) { const v = readLive('bucket'); setSimInitialScreen(v ? 0 : 4); setPage('sim') }
        else if (gameMode) setPage(gameMode === 'salarycap' ? 'salarycap' : 'game')
        else { let p = 'guard'; try { p = localStorage.getItem('bucketPosition') || 'guard' } catch {}; handleStart('classic', p) }   // quick play
      } else if (String(to).startsWith('mode:')) {   // the PLAY fan: straight into Current or All-Time
        let p = 'guard'; try { p = localStorage.getItem('bucketPosition') || 'guard' } catch {}
        handleStart(String(to).slice(5), p)
      } else if (to === 'leaderboard') setPage('leaderboard')
      else if (to === 'salarycap') handleStart('salarycap', position)
      else if (to === 'blacktop') setPage(btPageFor(btPhaseRef.current))
      else if (to === 'squad') openSquadRef.current?.()
      else if (to === 'career') openCareerRef.current?.()
      // signed out: the dock shows sign-in itself, since only some pages render AuthModal
      else if (to === 'profile') { if (user) setPage('profile'); else window.dispatchEvent(new CustomEvent('bap:auth')) }
      else if (to === 'about') { window.location.href = '/?about' }
      else if (to === 'wiki') { window.location.href = '/wiki' }
      else if (to === 'auction' || to === 'compete') setPage('auction')   // (Compete is retired: an old link opens the auction)
      else if (to === 'daily-challenge') startDailyRef.current?.()
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('bap:nav', onNav)
    return () => window.removeEventListener('bap:nav', onNav)
  }, [page, gameMode, user, position, simResult])

  // The address and the ads on every page change (lib/routes.js, lib/ads.js). A layout effect, so the ads are queued
  // before the new page's own in-page units.
  // (DEV: Blacktop Live on a phone asks for no ads at all: components/btlive/BtLive.jsx)
  // (Blacktop Live, ?btlive=1, is its own page over whichever this is: its menu's address, King of the Hill's)
  useLayoutEffect(() => { routePage('bucket', KOTH_OPEN ? 'koth' : BT_LIVE_OPEN ? 'btlive' : page, { ads: !(BT_LIVE_OPEN && window.matchMedia?.('(pointer: coarse), (max-width: 899px)').matches) }) }, [page])

  // Fetch my W-L record when entering the lobby or game
  useEffect(() => {
    if ((page !== 'versus-game' && page !== 'versus-lobby') || !user || !supabase) return
    supabase
      .from('vs_results')
      .select('result')
      .eq('user_id', user.id)
      .then(({ data }) => {
        if (!data) return
        const wins   = data.filter(r => r.result === 'win').length
        const losses = data.filter(r => r.result === 'loss' || r.result === 'forfeit').length
        setVsRecord({ wins, losses })
      })
  }, [page, user])

  // Fetch opponent W-L record when versusRoom is set
  useEffect(() => {
    if (!versusRoom?.oppId || !supabase) return
    setOppRecord(null)
    supabase
      .from('vs_results')
      .select('result')
      .eq('user_id', versusRoom.oppId)
      .then(({ data }) => {
        if (!data) return
        const wins   = data.filter(r => r.result === 'win').length
        const losses = data.filter(r => r.result === 'loss' || r.result === 'forfeit').length
        setOppRecord({ wins, losses })
      })
  }, [versusRoom?.oppId])

  useEffect(() => {
    if (!supabase) return
    const adFreeReturn = new URLSearchParams(window.location.search).get('ad_free') === '1'
    // Back from Stripe: the address alone proves nothing (anyone can type ?ad_free=1),
    // so nothing turns on until the account row says the purchase landed (below)
    if (adFreeReturn) window.history.replaceState({}, '', window.location.pathname)
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null
      setUser(u)
      if (!u) setPage(p => (p === 'profile' ? 'splash' : p))   // (/profile opened signed out: Home)
      if (!u) { try { localStorage.removeItem('bap_subscribed') } catch {}; try { localStorage.removeItem('bap_ads_off') } catch {}; return }
      // back from Stripe: the webhook can land a few seconds after us, so ask again until it has
      let attempts = 0
      const check = () => supabase.from('accounts').select('ads_disabled,subscription_status').eq('id', u.id).single()
        .then(({ data: p }) => {
          if (adFreeReturn && !p?.ads_disabled && p?.subscription_status !== 'active') {
            if (++attempts < 10) setTimeout(check, 2000)
            else restorePro()   // 20 s and the webhook never landed: find the payment in Stripe
          }
          if (p?.ads_disabled || p?.subscription_status === 'active') { setAdsDisabled(true); enableAdFreeMode() }
          if (p?.ads_disabled) { try { localStorage.setItem('bap_ads_off', '1') } catch {} }
          else { try { localStorage.removeItem('bap_ads_off') } catch {} }
          if (p?.subscription_status === 'active') { setIsSubscribed(true); try { localStorage.setItem('bap_subscribed', '1') } catch {} }
          else { try { localStorage.removeItem('bap_subscribed') } catch {} }
        })
      check()
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null)
      // Back from Discord sign-in: join the server, and pick up a Discord account's new username
      finishDiscordSignIn(session).then(u => { if (u) setUser(u) })
    })
    return () => subscription.unsubscribe()
  }, [])


  useEffect(() => {
    try {
      if (savedSpinResult) localStorage.setItem('bab_spin_result', JSON.stringify(savedSpinResult))
      else localStorage.removeItem('bab_spin_result')
    } catch {}
  }, [savedSpinResult])

  const liveBuild = page === 'blacktop-build'
  const isVersusMode = page === 'versus-lobby' || page === 'versus-game' || page === 'versus-result' || liveBuild
  const activeTypes = (isVersusMode ? VERSUS_POS_TYPES : POS_TYPES)[position] ?? (isVersusMode ? VERSUS_GUARD_TYPES : GUARD_TYPES)
  const activeCategories = (isVersusMode ? VERSUS_POS_CATS : POS_CATS)[position] ?? (isVersusMode ? VERSUS_GUARD_CATEGORIES : GUARD_CATEGORIES)

  // Tracks once per completed build (resets when the build becomes incomplete again)
  const buildCompleteTracked = useRef(false)
  useEffect(() => {
    if (isVersusMode) return
    const complete = activeTypes.length > 0 && activeTypes.every(t => build[t])
    if (complete && !buildCompleteTracked.current) {
      buildCompleteTracked.current = true
      track('build_complete', { app: 'bucket', position, gameMode })
    } else if (!complete) {
      buildCompleteTracked.current = false
    }
  }, [build, activeTypes, isVersusMode, position, gameMode])

  // App: Spin and Build are two sides of one card — swipe to flip, and the
  // last pick flips it to Build (drag-and-drop included)
  // Phones (app and website): the player is the screen and the spin drops down over it
  // Classic Home on (Settings): the classic spin screen, the website's tabbed one everywhere (lib/classicSpin.js)
  const classicSpin = useClassicSpin(gameMode !== 'salarycap' && (page === 'game' || page === 'versus-game' || page === 'blacktop-build' || page === 'squad-build' || page === 'career-build' || page === 'nbafranchise-build'))
  const drop = useDropMode((IS_APP || APP_LOOK) && !classicSpin && gameMode !== 'salarycap' && (page === 'game' || page === 'versus-game' || page === 'blacktop-build' || page === 'squad-build' || page === 'career-build' || page === 'nbafranchise-build'))
  const [dropOpen, setDropOpen] = useDropSheet(drop, build, activeTypes, spinResetKey)
  const flip = useFlip(IS_APP && !classicSpin && !drop && (page === 'game' || page === 'versus-game' || page === 'blacktop-build' || page === 'squad-build' || page === 'career-build' || page === 'nbafranchise-build'), mobileView, setMobileView)
  const buildComplete = activeTypes.length > 0 && activeTypes.every(t => build[t])
  useEffect(() => { if (IS_APP && !classicSpin && buildComplete && (page === 'game' || page === 'squad-build' || page === 'career-build' || page === 'nbafranchise-build')) flip('build') }, [buildComplete]) // eslint-disable-line react-hooks/exhaustive-deps
  // (the build-complete hit: BuildComplete plays it, the website's quick one too)

  const handleSandboxToggle = useCallback((on) => {
    try { localStorage.setItem('bab_custom_mode', on ? '1' : '0') } catch {}
    setIsBucketCustomMode(on)
  }, [])
  // a Career or Squad Builder build whose Sandbox isn't unlocked: sandbox from the plain modes doesn't carry in
  useEffect(() => { if (isBucketCustomMode && sandboxLocked(page)) handleSandboxToggle(false) }, [page]) // eslint-disable-line react-hooks/exhaustive-deps
  // and an online build (Blacktop, a 1v1) never runs on sandbox ratings (the server re-rates
  // them anyway; the screen shouldn't show sandbox numbers while you build)
  useEffect(() => { if (isBucketCustomMode && (page === 'blacktop-build' || page === 'versus-game')) setIsBucketCustomMode(false) }, [page]) // eslint-disable-line react-hooks/exhaustive-deps
  setSandboxGate(sandboxItemFor(page))

  const currentPool = useMemo(() => {
    // a Blacktop build: the server's pool, never All-Time or Sandbox (whatever gameMode was left at)
    if (liveBuild) return LIVE_SPIN_POOLS[position === 'big' ? 'big' : 'guard']
    if (gameMode === 'all-time') {
      return position === 'guard' ? ENRICHED_ALLTIME_GUARDS : ENRICHED_ALLTIME_BIGS
    }
    const base = position === 'guard' ? ENRICHED_GUARDS : ENRICHED_BIGS
    if (!isBucketCustomMode) return base
    const overrides = bucketCustomRatings[`bucket_${position}`] || {}
    if (Object.keys(overrides).length === 0) return base
    return base.map(p => {
      const override = overrides[`${p.name}|${p.team}`]
      return override ? { ...p, attrs: { ...p.attrs, ...override } } : p
    })
  }, [liveBuild, position, gameMode, isBucketCustomMode, bucketCustomRatings])

  // Blacktop 1v1: from the Blacktop hub (Pickup / Play a friend / a code) and the old splash
  const [versusAuto, setVersusAuto] = useState(null)
  const startVersus = useCallback((pos, auto = null) => {
    setVersusAuto(auto)
    const p = pos || position || 'guard'
    try { localStorage.setItem('bucketPosition', p) } catch {}
    setPosition(p)
    setGameMode('classic')
    setBuild(Object.fromEntries((VERSUS_POS_TYPES[p] ?? VERSUS_GUARD_TYPES).map(t => [t, null])))
    setPage('versus-lobby')
  }, [position])
  // a 1v1 invite link (deep link): join that room by its code
  useEffect(() => { const on = e => e.detail?.code && startVersus(null, { kind: 'join', code: e.detail.code }); window.addEventListener('bap:join', on); return () => window.removeEventListener('bap:join', on) }, [startVersus])

  // the kept season, for the sim page, when it's this build's (read as the page opens)
  const liveRec = useMemo(() => {
    if (page !== 'sim' || simInitialScreen !== 0 || !(IS_APP || APP_LOOK) || gameMode === 'salarycap') return null
    const v = readLive('bucket')
    return v && v.sig === buildSig(`${gameMode === 'all-time' ? 'bucket-all-time' : 'bucket-classic'}-${position}`, build, activeTypes) ? v : null
  }, [page, simResult, simInitialScreen]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleStart = useCallback((mode, pos = 'guard') => {
    leaveLive('bucket', markPlayed)   // (a season left in progress: played, as a reload made it)
    setDailyRun(null)
    if (IS_APP || APP_LOOK) {   // a finished game is kept around (Home → resume), so clear it
      setSimResult(null); setSavedSpinResult(null); setMobileView('spin'); setSpinResetKey(k => k + 1); setGameKey(k => k + 1)
    }
    setGameMode(mode)
    setPosition(pos)
    const types = POS_TYPES[pos] ?? GUARD_TYPES
    setBuild(Object.fromEntries(types.map(t => [t, null])))
    setActiveCategory((POS_CATS[pos] ?? GUARD_CATEGORIES)[0].id)
    sandboxTainted.current = isBucketCustomMode
    setStartersPick(false)   // a new build starts without it
    setOneTeamPick(null)
    setPage(mode === 'salarycap' ? 'salarycap' : 'game')
    window.scrollTo(0, 0)
  }, [isBucketCustomMode])

  // ── TRAIT AUCTION (lib/auction.js): its own online mode, locked in while it's on ──
  // (one queue for basketball: the room draws guard or big, owner 11-26)
  const au = useAuction({ enabled: IS_APP || APP_LOOK, user, sport: 'bucket' })
  const auctionLive = au.phase === 'auction'
  useEffect(() => {
    if (!auctionLive) return
    setLiveLock({
      title: 'Leave the auction?',
      body: `The auction goes on, and ${getUsername(user) || 'Guest'} finishes last: ${FORFEIT_RATING} rating, no XP or coins, and it counts as a loss.`,   // (the player by name, never "you": audit 12-15)
      forfeit: () => au.forfeit(),
    })
    return () => setLiveLock(null)
  }, [auctionLive]) // eslint-disable-line react-hooks/exhaustive-deps
  // a seeded build picks up after the last spin it placed (a reload never deals spin 0 again)
  const seedBuildRef = useRef(null); seedBuildRef.current = build
  const nextSeedSpin = useCallback(() => 1 + Math.max(-1, ...Object.values(seedBuildRef.current || {}).filter(Boolean).map(c => (Number.isInteger(c.spin?.i) ? c.spin.i : -1))), [])

  // ── BLACKTOP (app): the match lives in the hook; pages follow its phase ──
  // App: the shop reads Pro from storage; tell it when that changes
  useEffect(() => { if (IS_APP || APP_LOOK) window.dispatchEvent(new CustomEvent('bap:pro')) }, [isSubscribed])

  // The hook stays on across every page: Home never drops you out of a run.
  const bt = useBlacktop({
    enabled: IS_APP || APP_LOOK, user, position, pools: LIVE_POOLS, types: LIVE_TYPES,
    build, player: savedSpinResult, onExit: () => { setPage('splash'); setBtChatOpen(false) },
    // the spot you took in the lobby decides what you build
    onSeatPos: pos => { setPosition(pos); try { localStorage.setItem('bucketPosition', pos) } catch {} },
  })
  btPhaseRef.current = bt.phase
  // Blacktop: each seat spins its own seeded spins (respins too), so the server can check
  // every pick at the tip-off (blacktopCore cleanBuild). Different seats, different spins.
  const blacktopPlan = useMemo(() => (liveBuild && bt.match?.code
    ? { seed: seatSeed(bt.match.code, bt.me.vid), getStart: nextSeedSpin, onSpin: () => {}, separateRespins: true, respinSeed: seatRespinSeed(bt.match.code, bt.me.vid) }
    : null), [liveBuild, bt.match?.code, bt.me.vid])
  const resetLiveBuild = useCallback(() => {
    const types = VERSUS_POS_TYPES[position] ?? VERSUS_GUARD_TYPES
    setBuild(Object.fromEntries(types.map(t => [t, null])))
    setActiveCategory((VERSUS_POS_CATS[position] ?? VERSUS_GUARD_CATEGORIES)[0].id)
    setSavedSpinResult(null); setSimResult(null); setActiveDrag(null)
    setMobileView('spin'); setSpinResetKey(k => k + 1); setGameKey(k => k + 1)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [position])
  useEffect(() => {
    // the run moves on wherever you are — you queued for it
    if (bt.phase === 'build') { resetLiveBuild(); setPage('blacktop-build'); setBtChatOpen(false) }
    else if (bt.phase === 'game') { setPage('blacktop-game'); setBtChatOpen(false) }
    // ran it back: from the result straight to the lobby (the squad's spots held, names in)
    else if (bt.phase === 'queue' && (page === 'blacktop-game' || page === 'blacktop-build')) { setPage('blacktop'); setBtChatOpen(false) }
  }, [bt.phase]) // eslint-disable-line
  // left the lobby for another page (home, the menu): that's leaving it, the spot goes back
  // (game pages are routed to the lobby above, so they don't count)
  useEffect(() => {
    if (bt.phase === 'queue' && !['blacktop', 'blacktop-game', 'blacktop-build'].includes(page)) (bt.leaveLobby ?? bt.leave)()
  }, [page, bt.phase]) // eslint-disable-line
  // watching a live game from the Blacktop menu (lib/blacktopWatch.js): a seat in the
  // stands, not in the game, so nothing locks and leaving is free. Off the menu, it's over.
  const [btWatch, setBtWatch] = useState(null)
  useEffect(() => { if (page !== 'blacktop' || bt.phase !== 'idle') setBtWatch(null) }, [page, bt.phase])
  // one live game per device: another tab or window already has one going
  useEffect(() => {
    if (bt.phase !== 'busy') return
    window.alert("Already in a live game on another screen. Finish that one first.")
    bt.leave()
  }, [bt.phase]) // eslint-disable-line
  useEffect(() => {
    const on = () => resetLiveBuild()
    window.addEventListener('bap:blacktop-rebuild', on)
    return () => window.removeEventListener('bap:blacktop-rebuild', on)
  }, [resetLiveBuild])
  const btUnread = Math.max(0, bt.chat.length - btSeen)
  const openBtChat = () => { setBtChatOpen(true); setBtSeen(bt.chat.length) }

  // ── SQUAD BUILDER (app): one squad per account; its players are built on the build page ──
  // (the account's squad from the cloud comes in a moment later: lib/squadCloud.js)
  useEffect(() => {
    if (!(IS_APP || APP_LOOK)) return
    setSquad(loadSquad('bucket', user?.id))
    let live = true
    if (user?.id) syncSquadFromCloud('bucket', user.id).then(sq => { if (live) setSquad(sq) })
    return () => { live = false }
  }, [user?.id])
  // every change is saved; null starts over (one squad at a time)
  const putSquad = useCallback(sq => { setSquad(sq); if (sq) saveSquad(sq); else clearSquad('bucket', user?.id) }, [user?.id])
  const openSquad = useCallback(() => { setPage('squad'); window.scrollTo({ top: 0, behavior: 'instant' }) }, [])
  openSquadRef.current = openSquad
  // the squad's next player to build, on the normal build page (sandbox left on from the
  // plain modes doesn't carry in unless Squad Builder's Sandbox is unlocked: the switch goes off)
  const squadBuilding = useRef(saved?.tk === 'squad' ? 'saved' : null)   // the slot on the build page right now (Home and back resumes it; after a reload the saved build is it)
  const startSquadBuild = useCallback((slot, sq = squadRef.current) => {
    handleStart(sq?.pool === 'alltime' ? 'all-time' : 'classic', slot.pos)   // (an ALL-TIME squad spins from the legends)
    squadBuilding.current = slot.id
    if (sandboxLocked('squad-build')) sandboxTainted.current = false
    setPage('squad-build')
  }, [handleStart])
  const buildSquad = useCallback(sq => {
    const next = nextToBuild(sq)
    if (!next) { setPage('squad'); return }
    if ((squadBuilding.current === next.id || squadBuilding.current === 'saved') && gameMode === (sq.pool === 'alltime' ? 'all-time' : 'classic') && position === next.pos) { setPage('squad-build'); return }   // its build is still in progress
    startSquadBuild(next, sq)
  }, [startSquadBuild, gameMode, position])

  // ── DAILY CHALLENGE (basketball days; lib/verifyCore.js dailyFor) ──────────
  // One run on the day's shared spins, locked in like an online game: leaving ends the
  // day with no score. Football days send players to the football side.
  const [dailyRun, setDailyRun] = useState(() => {
    try { const r = JSON.parse(localStorage.getItem('bab_daily_run') || 'null'); const dc = dailyState(); return r && r.key === dc.key && dc.sport === 'bucket' && !dc.done ? r : null } catch { return null }
  })
  useEffect(() => { try { if (dailyRun) localStorage.setItem('bab_daily_run', JSON.stringify(dailyRun)); else { localStorage.removeItem('bab_daily_run'); localStorage.removeItem('bab_daily_build') } } catch {} }, [dailyRun])   // (bab_daily_build: the Daily's own save before bab_progress kept it, 11-17)
  const dailyLocked = !!dailyRun && !dailyState().done
  // The run's build so far is kept on the device as it fills, with every other build in progress (bab_progress, its
  // daily: the run's key). A reload or the app closing mid-run used to bring the Daily back with an empty build on the
  // next spins: every pick so far was thrown away, and once the spins ran past the day's set the server refused the
  // score ("not the day's spins")
  const dailyLockedRef = useRef(dailyLocked)
  dailyLockedRef.current = dailyLocked
  const dailyLive = (IS_APP || APP_LOOK) && dailyLocked && (page === 'game' || page === 'sim')
  useEffect(() => {
    if (!dailyLive) return
    setLiveLock({
      title: 'Leave the Daily Challenge?',
      body: 'One run a day. Leave now and today\'s challenge is over: no score on the board, and you can\'t play it again until tomorrow.',
      forfeit: () => { forfeitDaily(); setDailyRun(null); setGameMode(null); setBuild({}); setSimResult(null) },
    })
    return () => setLiveLock(null)
  }, [dailyLive]) // eslint-disable-line react-hooks/exhaustive-deps
  const startDaily = useCallback(() => {
    const dc = dailyState()
    if (dc.sport !== 'bucket') { goSport('nfl', { query: 'daily=1' }); return }
    if (dc.done) { window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'daily' })); return }
    if (dailyRun?.key === dc.key && gameMode === dc.mode && position === dc.pos) { setPage(simResult ? 'sim' : 'game'); return }
    try { localStorage.setItem('bucketPosition', dc.pos); localStorage.setItem('bab_custom_mode', '0') } catch {}
    // today's run, after a reload (or the app closed): the same run, with the build it had, on the spins it was on
    if (dailyRun?.key === dc.key) {
      let kept = null
      try { const k = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null'); if (k?.daily === dc.key && k.gameMode === dc.mode && k.position === dc.pos) kept = k.build } catch {}
      const types = POS_TYPES[dc.pos] ?? GUARD_TYPES
      setIsBucketCustomMode(false)
      setGameMode(dc.mode)
      setPosition(dc.pos)
      setBuild(Object.fromEntries(types.map(t => [t, kept?.[t] ?? null])))
      setActiveCategory((POS_CATS[dc.pos] ?? GUARD_CATEGORIES)[0].id)
      sandboxTainted.current = false
      setPage('game')
      window.scrollTo(0, 0)
      return
    }
    setIsBucketCustomMode(false)   // same spins for everyone: no custom ratings
    handleStart(dc.mode, dc.pos)
    sandboxTainted.current = false
    setDailyRun({ key: dc.key, pos: dc.pos, mode: dc.mode, seed: dc.seed })
  }, [dailyRun, gameMode, position, simResult, handleStart])
  const startDailyRef = useRef(null)
  startDailyRef.current = startDaily
  // opened from the Daily screen on the football side (/bucket?daily=1)
  useEffect(() => {
    if ((!IS_APP && !APP_LOOK) || !new URLSearchParams(window.location.search).has('daily')) return
    window.history.replaceState({}, '', window.location.pathname)
    startDaily()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // ── CAREER: one saved career per account; a fresh build starts one (lib/career.js) ──
  // (undefined: not read yet; null: none)
  const [career, setCareer] = useState(undefined)
  const careerRef = useRef(null); careerRef.current = career
  const openCareerRef = useRef(null)
  const pageRef = useRef(page); pageRef.current = page
  // the account his careers are saved under: the stored session's, before (or without) the network giving `user` back
  const careerUid = accountId(user)
  useEffect(() => {
    if (!IS_APP && !APP_LOOK) return
    // (the career code loads on its own: it's big, and the first screen doesn't wait for it)
    let off = false
    import('../lib/career').then(({ loadCareer, syncCareerFromCloud, lastCareerSlot }) => {
      if (off) return
      // the career he played last (Home's card, and the hub after a reload), never swapped for another under the open hub
      const slot = lastCareerSlot('bucket', careerUid)
      const busy = () => pageRef.current === 'career' && !!careerRef.current
      const land = c => { if (off || busy()) return; setCareer(c ?? null); if (!c && pageRef.current === 'career') setPage('splash') }
      if (!careerUid) { land(loadCareer('bucket', null, slot)); return }
      // signed in: the cloud copy (or a guest career moving onto the account). Home shows the device's copy meanwhile;
      // a reload into the hub waits for the merge, so it never opens on a copy the cloud then replaces
      if (pageRef.current !== 'career') setCareer(loadCareer('bucket', careerUid, slot))
      syncCareerFromCloud('bucket', careerUid, slot).then(land)
    })
    return () => { off = true }
  }, [careerUid])
  const startCareerBuild = useCallback(pos => {
    // (an old era's league starts loading now, so it's in by the time the build is done)
    if (careerNew.current?.era && careerNew.current.era !== 'now') import('../lib/career').then(m => m.ensureEra('bucket', careerNew.current.era), () => {})
    handleStart(careerNew.current?.pool === 'all-time' ? 'all-time' : 'classic', pos === 'big' ? 'big' : 'guard'); setPage('career-build')   // (his build's wheel: today's players or the all-time ones, picked on the way in)
  }, [handleStart])
  // Career opens on its home: the three save slots (CareerIntro)
  const careerNew = useRef((saved?.tk === 'career' && saved.cn) || { slot: 0, name: null })   // (a reload in the middle of the build: its player, from the save)
  const openCareer = useCallback(() => {
    setPage('career-intro')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  openCareerRef.current = openCareer
  const enterDraft = useCallback(async () => {
    const { newCareer, saveCareer, ensureEra, eraReady } = await import('../lib/career')
    // an old era's league is its own download (lib/era.js): the hub's waiting screen while it comes in; if it won't,
    // back on the finished build with a line saying so, nothing lost
    const era = careerNew.current.era ?? 'now'
    if (!eraReady('bucket', era)) {
      const was = careerRef.current
      setCareer(undefined); setPage('career')
      await ensureEra('bucket', era)
      if (!eraReady('bucket', era)) {
        setCareer(was ?? null); setPage('career-build')
        import('../lib/progress').then(m => m.toastNow({ kind: 'xp', title: 'THAT ERA DID NOT LOAD', sub: 'Check the connection and try again', ms: 4200 }), () => {})
        return
      }
    }
    const owner = getUsername(user) || 'Guest'
    const c = { ...newCareer({ sport: 'bucket', uid: careerUid, pos: position, build, name: careerNew.current.name || owner, slot: careerNew.current.slot, owner, games: careerNew.current.games, start: HS_LIVE && CBB_LIVE && careerNew.current.start === 'hs' && careerNew.current.hs ? 'hs' : CBB_LIVE && careerNew.current.start === 'college' ? 'college' : 'draft', ...(HS_LIVE && CBB_LIVE && careerNew.current.start === 'hs' && careerNew.current.hs ? { hs: careerNew.current.hs } : null), spot: careerNew.current.spot ?? null, era: careerNew.current.era ?? 'now' }), sandbox: !!isBucketCustomMode, ...(careerNew.current.face ? { face: careerNew.current.face } : null), ...(careerNew.current.number != null ? { number: careerNew.current.number } : null) }
    saveCareer(c); setCareer(c); setGameMode(null); setBuild({}); setPage('career')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [user, careerUid, position, build, isBucketCustomMode])
  // A Squad Builder build is done: into its slot, then the next one (or the team)
  const squadNext = useCallback(() => {
    const sq = squadRef.current, slot = nextToBuild(sq)
    if (!slot) { setPage('squad'); return }
    if (slot.pos !== position) { startSquadBuild(slot); return }
    const filled = fillSlot(sq, slot.id, build, activeTypes, isBucketCustomMode || sandboxTainted.current)
    const next = nextToBuild(filled)
    // the last build of a squad with no team yet: the team pick opens right here, over the build,
    // the way Simulate Season's does (the squad screen comes after it)
    if (!next && !filled.team) { putSquad({ ...filled, phase: 'team' }); setSquadPick(true); return }
    putSquad(next ? filled : { ...filled, phase: afterBuilding(filled) })
    if (next) startSquadBuild(next)
    else { squadBuilding.current = null; setGameMode(null); setBuild({}); setPage('squad') }   // the builds are the squad's now
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [position, build, activeTypes, isBucketCustomMode, putSquad, startSquadBuild])
  const [squadPick, setSquadPick] = useState(false)

  // ── BASKETBALL FRANCHISE (NBA_FRANCHISE_LIVE): the GM's own builds are made here, on the normal build page, one at a
  // time, the way football's Franchise does it (App.jsx). The mode asks for one (onBuild); the finished build goes
  // back to it (nbaBuilt) and the mode keeps it.
  //   job: { id, pos, n, of, team }   the build's id in the setup, guard or big, "player n of of" for the bar, and the
  //   franchise's team: the figure wears its uniform while he's built (Silhouette kitTeam)
  const nbaJob = useRef((saved?.tk === 'nbafranchise' && saved.job) || null)   // (a reload in the middle of the build: its spot and its team, from the save)
  const [nbaBuilt, setNbaBuilt] = useState(null)
  const startNbaFranchiseBuild = useCallback(job => {
    const same = nbaJob.current?.id === job.id && gameMode === 'classic' && position === job.pos && tkRef.current === 'nbafranchise'
    if (!same) handleStart('classic', job.pos)
    nbaJob.current = job
    // (the franchise's Sandbox on, and the unlock owned: the build page opens in Sandbox, ratings editable)
    const sbOn = !!job.sandbox && !sandboxLocked('nbafranchise-build')
    if (sbOn && !isBucketCustomMode) handleSandboxToggle(true)
    if (!same || sandboxLocked('nbafranchise-build')) sandboxTainted.current = (isBucketCustomMode || sbOn) && !sandboxLocked('nbafranchise-build')
    setPage('nbafranchise-build')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [handleStart, gameMode, position, isBucketCustomMode, handleSandboxToggle])
  const nbaFranchiseBuilt = useCallback(() => {
    setNbaBuilt({ ...(nbaJob.current ?? {}), pos: position, build, types: activeTypes, sandbox: !!(isBucketCustomMode || sandboxTainted.current || activeTypes.some(t => build?.[t]?.sandbox)) })
    nbaJob.current = null; setGameMode(null); setBuild({}); setSavedSpinResult(null); setPage('nbafranchise')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [position, build, activeTypes, isBucketCustomMode])
  const nbaFranchiseBack = useCallback(() => { setPage('nbafranchise'); window.scrollTo({ top: 0, behavior: 'instant' }) }, [])
  const squadPicked = useCallback(t => {
    setSquadPick(false)
    putSquad({ ...squadRef.current, team: t.short, phase: 'ready' })
    squadBuilding.current = null; setGameMode(null); setBuild({}); setPage('squad')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [putSquad])
  // the team spin lives in the sim page's chunk: have it ready before the squad's team pick needs it
  useEffect(() => { if (page === 'squad' || page === 'squad-build') import('./BucketSimPage') }, [page])
  const squadLeft = squad ? squad.slots.filter(s => !s.build).length : 0

  // ── The build in progress, kept on the device (bab_progress, readProgress above) ──
  // which mode the build on the page is for: a Squad Builder or Career build, a plain one (null), or a live one
  // (Blacktop, 1v1: never kept, a reload forfeits those)
  const tkRef = useRef(saved?.tk ?? null)
  if (page === 'squad-build') tkRef.current = 'squad'
  else if (page === 'career-build') tkRef.current = 'career'
  else if (page === 'nbafranchise-build') tkRef.current = 'nbafranchise'
  else if (page === 'game') tkRef.current = null
  else if (isVersusMode) tkRef.current = 'live'
  // (only a build this page has had: a page that never loaded the save leaves it alone)
  const progressOwned = useRef(!!saved)
  if (gameMode) progressOwned.current = true
  // saved after every placement; gone Home, into Salary Cap or a live game, there's no build left to keep
  useEffect(() => {
    const tk = tkRef.current
    if (!gameMode || gameMode === 'salarycap' || tk === 'live') { if (progressOwned.current) { try { localStorage.removeItem(PROGRESS_KEY) } catch {} }; return }
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify({
        gameMode, position, build, tk, daily: dailyRun?.key ?? null,
        sandbox: sandboxTainted.current || isBucketCustomMode,
        starters: startersPick && isBucketCustomMode, oneTeam: oneTeamPick && isBucketCustomMode ? oneTeamPick : null,
        // (a Franchise build: the spot in the setup it's for and the franchise's team, so a reload comes back to the same
        // build in the same uniform)
        ...(tk === 'career' ? { cn: careerNew.current } : tk === 'nbafranchise' && nbaJob.current ? { job: nbaJob.current } : null),
      }))
    } catch {}
  }, [build, gameMode, position, dailyRun, page, isBucketCustomMode, startersPick, oneTeamPick])
  // this tab is on a build page (a reload comes back to it: lib/buildSave.js)
  useEffect(() => { if (page !== 'cbb') markBuildPage('bucket', page === 'career' ? 'career' : gameMode && gameMode !== 'salarycap' && (page === 'game' || page === 'squad-build' || page === 'career-build' || page === 'nbafranchise-build') ? page : null) }, [page, gameMode])   // (College Basketball marks its own)
  // Home's CONTINUE card: which build it is
  const resumeKind = tkRef.current === 'career' ? 'Career' : tkRef.current === 'nbafranchise' ? 'Franchise' : tkRef.current === 'squad' ? 'Squad' : dailyRun ? 'Daily' : gameMode === 'all-time' ? 'All-Time' : 'Current'

  // Opened (or refreshed) straight on /bucket/salary-cap → go to Salary Cap (a fresh board)
  useEffect(() => {
    if (START_ON_SALARY) handleStart('salarycap')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Back / Forward (lib/routes.js): the page the address names, when it can still be shown; Home when it needs what's
  // gone (a season after a reload, a 1v1). The dock's screens (/bucket/daily…) are AppTabBar's: the page stays.
  const popToRef = useRef(null)
  popToRef.current = ({ page: want, screen }) => {
    if (screen || want === page || BT_LIVE_OPEN) return          // (a live game's Back stays on its own address: LiveLeave, versus)
    const built = !!gameMode && gameMode !== 'salarycap'
    if (want && want.startsWith('blacktop')) { setPage(btPageFor(btPhaseRef.current)); return }
    const ok = !want ? false
      : want === 'profile' ? !!user
      : want === 'sim' ? !!simResult && !!gameMode
      : want === 'game' ? built
      : want === 'squad-build' ? built && tkRef.current === 'squad'
      : want === 'career-build' ? built && tkRef.current === 'career'
      : want === 'nbafranchise-build' ? built && tkRef.current === 'nbafranchise' && NBA_FRANCHISE_LIVE
      : want === 'career' ? !!careerRef.current && (IS_APP || APP_LOOK)
      : want === 'cbb' ? CBB_LIVE
      : want === 'nbafranchise' ? NBA_FRANCHISE_LIVE
      : !(want === 'shared' || want.startsWith('versus') || ['wiki', 'about', 'terms', 'depth-chart', 'franchise', 'franchise-build', 'cfb'].includes(want))
    if (ok && want === 'salarycap' && gameMode !== 'salarycap') { handleStart('salarycap', position); return }
    setPage(ok ? want : 'splash')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  useEffect(() => onRoutePop('bucket', r => popToRef.current?.(r)), [])

  const handleSalaryCapConfirm = useCallback((capBuild, skipToEnd = false, dateStr = null, saveData = null, capPosition = null) => {
    if (dateStr) setSalaryReturnDate(dateStr)
    // Salary cap covers 10 specific types; fill gaps so sim can fire
    const fullBuild = { ...capBuild }
    const fallback = capBuild['passing'] ?? capBuild['playmaking'] ?? Object.values(capBuild).find(Boolean)
    activeTypes.forEach(t => {
      if (!fullBuild[t] && fallback) fullBuild[t] = { ...fallback, type: t }
    })
    // basketballIQ/clutch/rebounding now arrive already filled on capBuild
    // (real averaged player stats, not a flat default or an unrelated proxy —
    // see buildFromSel in BucketSalaryCap.jsx), anchored on the Size pick for
    // the model figure's photo/jersey number.
    // When effective position is big, add big attr keys alongside the guard ones
    // so getBucketBigArchetype can read interiorDefense and playmaking.
    // Build always uses guard-key names, so this remap is needed for any big sim.
    if (capPosition === 'big') {
      if (fullBuild.perimeterDefense)
        fullBuild.interiorDefense = { ...fullBuild.perimeterDefense, type: 'interiorDefense' }
      if (!fullBuild.playmaking)
        fullBuild.playmaking = { ...(fullBuild.passing ?? fallback), type: 'playmaking' }
    }
    setBuild(fullBuild)
    // Auto-sim: skip the build screen and go straight to results
    // Team is seeded from the date so "View Results" always returns the same team
    const dateSeed = dateStr ? parseInt(dateStr.replace(/-/g, ''), 10) : Date.now()
    let h = dateSeed | 0; h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) | 0; h ^= h >>> 16
    const randomTeam = NBA_TEAMS[Math.floor(((h >>> 0) / 0x100000000) * NBA_TEAMS.length)]
    const result = runBucketSimulation(fullBuild, activeTypes, randomTeam, capPosition ?? position, dateSeed)
    setSimResult(result)
    // App: a fresh Salary Cap play earns season XP (kept on the device — it isn't a saved season)
    if ((IS_APP || APP_LOOK) && !skipToEnd) {
      window.dispatchEvent(new CustomEvent('bap:season', { detail: {
        sport: 'bucket', pos: capPosition ?? position, mode: 'salarycap', localOnly: true, infinite: !!saveData?.infinite,
        wins: result.wins, losses: result.losses, playoffs: !!result.madePlayoffs,
        champion: !!result.champion, award: !!(result.mvp || result.dpoy), awardName: result.mvp ? 'MVP' : 'DPOY',
        ovr: result.ovr, ref: result,
      } }))
    }
    setSimInitialScreen(skipToEnd ? 4 : 0)
    setPage('sim')
    window.scrollTo(0, 0)
    // Save to leaderboard with the real sim OVR (only on fresh plays, not View Results)
    if (saveData?.userId && !saveData.noPost && supabase && !skipToEnd) {
      // checked by the live server on its way to the board (lib/submit.js)
      const row = {
        user_id: saveData.userId, username: saveData.username, picks: saveData.picks, overall_score: result.ovr,
        ppg: saveData.ppg, apg: saveData.apg, rpg: saveData.rpg, budget_used: saveData.totalCost,
      }
      saveSalary({ sport: 'bucket', infinite: !!saveData.infinite, date: dateStr, picks: saveData.picks, pos: position, sent: row },
        saveData.infinite ? row : { ...row, date_str: dateStr }, saveData.infinite ? 'salary_infinite_plays' : 'salary_cap_plays')
        .then(({ error }) => { if (error) console.error('[salary-cap] save failed:', error) })
    }
  }, [activeTypes, position])

  const handleSwitchPosition = useCallback((pos) => {
    try { localStorage.setItem('bucketPosition', pos) } catch {}
    setPosition(pos)
    const types = POS_TYPES[pos] ?? GUARD_TYPES
    setBuild(Object.fromEntries(types.map(t => [t, null])))
    setActiveCategory((POS_CATS[pos] ?? GUARD_CATEGORIES)[0].id)
    setActiveDrag(null)
    setSpinResetKey(k => k + 1)
    setGameKey(k => k + 1)
    setMobileView('spin')
  }, [])

  const handleDrop = useCallback(() => {
    const drag = activeDragRef.current
    if (!drag) return
    setBuild(prev => ({ ...prev, [drag.type]: drag }))
    setActiveDrag(null)
    setSpinResetKey(k => k + 1)
  }, [])

  const handleReset = useCallback(() => {
    if (dailyLockedRef.current) return
    leaveLive('bucket', markPlayed)
    faceoffFiredRef.current = false
    setVersusGame(null)
    setVersusRoom(prev => {
      if (prev) { recordVsForfeiture(); cleanupVersusChannel(prev.channel) }
      return null
    })
    setOppBuild({})
    setOppPlayer(null)
    setBuild(Object.fromEntries(activeTypes.map(t => [t, null])))
    setActiveDrag(null)
    setSpinResetKey(k => k + 1)
    setGameKey(k => k + 1)
    setMobileView('spin')
    setActiveCategory((POS_CATS[position] ?? GUARD_CATEGORIES)[0].id)
    setSimResult(null)
    setSavedSpinResult(null)
    setShowTeamSpin(false)
    sandboxTainted.current = isBucketCustomMode
    // a reset starts the build over in the same mode: a Career or Squad build stays one
    // (it dropped to 'game', so the finished build offered a plain season, not the draft)
    // (and a Franchise build: Reset dropped it into the regular build, player report 11-27)
    setPage(p => (p === 'career-build' || p === 'squad-build' || p === 'nbafranchise-build' ? p : 'game'))
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' })
  }, [activeTypes])

  // App look: a build that already played its season goes back to that season
  // (no fresh team, no fresh year: Back to Build can't re-roll it)
  const replayOrSpin = useCallback(() => {
    if ((IS_APP || APP_LOOK) && simResult && gameMode !== 'salarycap') {
      // (a season still in progress picks back up where it was, not on a final report it hasn't reached)
      const v = readLive('bucket')
      setSimInitialScreen(v && !v.booked && v.sig === buildSig(`${gameMode === 'all-time' ? 'bucket-all-time' : 'bucket-classic'}-${position}`, build, activeTypes) ? 0 : 4); setPage('sim'); window.scrollTo({ top: 0, behavior: 'instant' }); return
    }
    setShowTeamSpin(true)
  }, [simResult, gameMode])

  const commitBucketRef = useRef(null)
  const handleTeamPicked = useCallback((team) => {
    const kept = (IS_APP || APP_LOOK) && page === 'game' && !dailyRun
    const sig = buildSig(`${gameMode === 'all-time' ? 'bucket-all-time' : 'bucket-classic'}-${position}`, build, activeTypes)
    // this build's season is already under way (a reload, or Simulate again): pick it back up, never a second run
    if (kept) {
      const v = readLive('bucket')
      if (v && !v.booked && v.sig === sig) {
        setSimResult(v.base); setSimInitialScreen(0); setShowTeamSpin(false); setPage('sim')
        window.scrollTo({ top: 0, behavior: 'instant' })
        return
      }
    }
    const result = runBucketSimulation(build, activeTypes, team, position, null, gameMode)
    setSimResult(result)
    setSimInitialScreen(0)
    setShowTeamSpin(false)
    // The season is steered on the sim page; it's booked when it ends. Kept on the device as it plays (lib/seasonLive.js)
    if (kept) startLive({ sig, mode: gameMode, pos: position, types: activeTypes, build, base: result, seed: Math.random().toString(36).slice(2, 8) }, 'bucket')
    if (IS_APP || APP_LOOK) { setPage('sim'); window.scrollTo({ top: 0, behavior: 'instant' }); return }
    commitBucketRef.current?.(result)
  }, [build, activeTypes, position, gameMode, page, dailyRun])

  // `leaving`: booked as you leave the season page mid-season (BucketSimPage's unmount), so stay
  // where you were going: setting the page back to 'sim' dropped you on the final report
  const commitBucketSeason = useCallback((result, { leaving = false } = {}) => {
    setSimResult(result)
    { const v = readLive('bucket'); if (v && !v.booked && v.sig === buildSig(`${gameMode === 'all-time' ? 'bucket-all-time' : 'bucket-classic'}-${position}`, build, activeTypes)) bookLive(v, result) }
    // Leaderboard guard (lib/saveGuard.js): sandbox in any form, or a build that
    // already saved a season. Either way: no save, and no XP or coins either.
    const saveMode = gameMode === 'all-time' ? 'bucket-all-time' : 'bucket-classic'
    const saveBlock = blockReason({ mode: `${saveMode}-${position}`, build, types: activeTypes, pool: currentPool, sandboxOn: isBucketCustomMode, tainted: sandboxTainted.current })
    // Season XP, coins + missions (lib/progress.js)
    if (IS_APP || APP_LOOK) {
      window.dispatchEvent(new CustomEvent('bap:season', { detail: {
        sport: 'bucket', pos: position, mode: gameMode,
        wins: result.wins, losses: result.losses, playoffs: !!result.madePlayoffs,
        champion: !!result.champion, award: !!(result.mvp || result.dpoy), awardName: result.mvp ? 'MVP' : 'DPOY',
        ovr: result.ovr, sandbox: !!saveBlock, ref: result, daily: !!dailyRun,
        build: dailyRun ? Object.fromEntries(activeTypes.filter(t => build[t]).map(t => [t, { qb: build[t].qbFull, team: build[t].team, val: build[t].val }])) : undefined,
      } }))
    }
    setShowTeamSpin(false)
    if (!leaving) setPage('sim')
    track('simulate', { app: 'bucket', position, gameMode, userId: user?.id ?? null })
    if (!leaving) window.scrollTo({ top: 0, behavior: 'instant' })

    if (!supabase || !user || saveBlock) return
    markPlayed(buildSig(`${saveMode}-${position}`, build, activeTypes))
    const archetype = position === 'big'
      ? getBucketBigArchetype(result.ovr, build, activeTypes)
      : getBucketGuardArchetype(result.ovr, build, activeTypes)
    const buildJson = Object.fromEntries(
      activeTypes
        .filter(t => build[t])
        .map(t => [t, { qb: build[t].qbFull, team: build[t].team, val: build[t].val, number: build[t].number ?? null }])
    )
    // checked by the live server on its way to the boards (lib/submit.js)
    saveSeason('bucket', position, gameMode || 'classic', {
      user_id:     user.id,
      username:    getUsername(user),
      ovr:         result.ovr,
      archetype,
      game_mode:   gameMode === 'all-time' ? 'bucket-all-time' : 'bucket-classic',
      position,
      wins:        result.wins,
      losses:      result.losses,
      champion:    result.champion,
      finals_opp:  result.finalsOpp ?? null,
      finals_series: result.finalsSeries ?? null,
      mvp:         result.mvp,
      dpoy:        result.dpoy,
      ppg:         result.ppg,
      rpg:         result.rpg,
      apg:         result.apg,
      spg:         result.spg,
      bpg:         result.bpg,
      per:         result.per,
      fg_pct:      result.fgPct,
      three_pct:   result.threePct,
      best_pts:    result.bestGame?.pts ?? 0,
      team_short:  result.team?.short ?? null,     // the result carries the team: this runs when the season ends, not when it's picked
      build:       buildJson,
    }).then(({ error }) => { if (error && error.code !== '23505') console.error('[bucket save]', error.code, error.message, error.details, error.hint) })
  }, [build, activeTypes, position, user, gameMode, isBucketCustomMode, currentPool, dailyRun])
  commitBucketRef.current = commitBucketSeason
  const bucketSimFor = useCallback((b, t) => runBucketSimulation(b, activeTypes, t, position, null, gameMode), [activeTypes, position, gameMode])

  // TEST (testers only, a Blacktop build): fill the open traits with a believable build for
  // screen recordings: a different real player for each trait, picked from the good-not-elite
  // part of the pool (the top 5–45% at that trait), so it lands where real players' builds do
  // Testers: finish the build from this seat's own seeded spins (what spinning would have
  // dealt, each player to their best open slot), so the server takes it like any build
  const handleTestFill = useCallback(() => {
    const pool = currentPool.filter(p => p.attrs)
    if (!pool.length || !blacktopPlan) return
    const next = { ...build }
    const order = seededTeams(blacktopPlan.seed, NBA_TEAMS, pool)
    let i = 1 + Math.max(-1, ...Object.values(build).filter(Boolean).map(c => (Number.isInteger(c.spin?.i) ? c.spin.i : -1)))
    for (; activeTypes.some(t => !next[t]) && order.length; i++) {
      const p = seededPlayer(blacktopPlan.seed, i, order[i % order.length], pool)
      if (!p) continue
      const type = activeTypes.filter(t => !next[t]).sort((a, b) => (p.attrs[b] ?? -1) - (p.attrs[a] ?? -1))[0]
      const photo = NBA_HEADSHOTS[p.name] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[p.name]}.webp` : genericHeadshot(p.skin)
      next[type] = {
        type, val: p.attrs[type] ?? 5,
        qb: p.short, qbFull: p.name,
        teamColor: p.color, teamColor2: p.color2,
        skinColor: p.skin, number: p.number,
        team: p.team, captain: p.captain ?? false, photo,
        height: p.height ?? null, weight: p.weight ?? null,
        spin: { i, how: 'spin', d: 0 },
      }
    }
    setBuild(next)
  }, [currentPool, activeTypes, build, blacktopPlan])

  const handleDevFill = useCallback(() => {
    const pool = currentPool.filter(p => p.attrs)
    if (!pool.length) return
    const filled = Object.fromEntries(activeTypes.map(type => {
      const sorted = [...pool].sort((a, b) => (b.attrs[type] ?? 0) - (a.attrs[type] ?? 0))
      const topN = sorted.slice(0, 8)
      const p = topN[Math.floor(Math.random() * topN.length)]
      const photo = NBA_HEADSHOTS[p.name] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[p.name]}.webp` : genericHeadshot(p.skin)
      return [type, {
        type, val: p.attrs[type] ?? 5,
        qb: p.short, qbFull: p.name,
        teamColor: p.color, teamColor2: p.color2,
        skinColor: p.skin, number: p.number,
        team: p.team, captain: p.captain ?? false, photo,
        height: p.height ?? null, weight: p.weight ?? null,
      }]
    }))
    setBuild(filled)
    setMobileView('build')
  }, [currentPool, activeTypes])

  const handleChipTap = useCallback((chipData) => {
    setBuild(prev => {
      if (prev[chipData.type] !== undefined && prev[chipData.type]) return prev
      const next = { ...prev, [chipData.type]: chipData }
      if ((!IS_APP || classicSpin) && activeTypes.every(t => next[t])) setMobileView('build')   // the app turns the card itself
      return next
    })
    setSpinResetKey(k => k + 1)
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' })
  }, [activeTypes])

  const handleHome = useCallback(() => {
    faceoffFiredRef.current = false
    setVersusGame(null)
    setVersusRoom(prev => {
      if (prev) { recordVsForfeiture(); cleanupVersusChannel(prev.channel) }
      return null
    })
    setOppBuild({})
    setOppPlayer(null)
    setPage('splash')
    setGameMode(null)
    setBuild({})
    setActiveDrag(null)
    setSpinResetKey(0)
    setMobileView('spin')
    sandboxTainted.current = isBucketCustomMode
  }, [isBucketCustomMode])

  // Starters Only needs Sandbox on, on a plain build: so it also means the save guard is blocking this build
  const startersOk = !isVersusMode && !dailyRun && page !== 'career-build' && page !== 'squad-build' && page !== 'nbafranchise-build' && (gameMode === 'classic' || gameMode === 'all-time')
  const startersOn = startersPick && isBucketCustomMode && startersOk
  useEffect(() => { if (startersPick && !startersOn) setStartersPick(false) }, [startersPick, startersOn])
  const oneTeamOn = !!oneTeamPick && isBucketCustomMode && startersOk
  useEffect(() => { if (oneTeamPick && !oneTeamOn) setOneTeamPick(null) }, [oneTeamPick, oneTeamOn])
  // switching it needs a build that hasn't started: flipping it can't throw away a spin
  const startersProp = startersOk && page === 'game' ? { on: startersOn, locked: spinPhase !== 'idle' || activeTypes.some(t => build[t]) || !!savedSpinResult?.selectedQB, onToggle: v => { setStartersPick(v); if (v) setOneTeamPick(false) }, team: { on: oneTeamOn, short: oneTeamOn ? oneTeamPick.short : null, onToggle: v => { if (v) setOneTeamAsk(true); else setOneTeamPick(null) } } } : null
  // Sandbox off during a Starters Only build ends it: the build starts over, as a normal one
  const sandboxSwitch = on => {
    if (on || !(startersOn || oneTeamOn)) { handleSandboxToggle(on); return }
    handleSandboxToggle(false)
    setStartersPick(false)
    setOneTeamPick(null)
    handleReset()
    sandboxTainted.current = false
  }

  const handleNavPositionSwitch = useCallback((pos) => {
    try { localStorage.setItem('bucketPosition', pos) } catch {}
    handleHome()
  }, [handleHome])

  // Guard: show leave-confirmation modal before any action that exits an active versus game
  const guardedLeave = useCallback((fn) => {
    if (versusRoom) { setLeaveConfirm({ fn }); return }
    fn()
  }, [versusRoom])

  // Live games lock you in: every way out (dock, More, back, reload) asks first
  // and leaving forfeits (lib/liveLock.js). 1v1 keeps its own sheet and back trap.
  const versusLive = !!versusRoom && page === 'versus-game'
  const btGameLive = page === 'blacktop-game' && bt.phase === 'game'
  // an online Blacktop game being played: the corner video only, the rails would sit on the calls (lib/routes.js)
  useLayoutEffect(() => (btGameLive ? holdLiveGame() : undefined), [btGameLive])
  useEffect(() => {
    if ((liveBuild || btGameLive) && bt.match && !bt.match.bots) {
      // the build and the game itself (a practice run against CPUs isn't locked)
      setLiveLock({
        title: btGameLive ? 'Leave the game?' : 'Leave the run?',
        body: 'Your squad plays the game a player short. It counts as a loss on your Blacktop record and your online rating.',
        forfeit: () => { window.dispatchEvent(new CustomEvent('bap:blacktop', { detail: { won: false, mvp: false, line: null, bots: !!bt.match?.bots, forfeit: true, size: bt.size ?? 3 } })); (bt.quitRun ?? bt.leave)() },
      })
    } else if ((liveBuild || btGameLive) && bt.match) {
      // practice against CPUs asks too (like every online game), but nothing is on the line
      setLiveLock({
        title: 'Leave practice?',
        body: 'Your build and this practice game end here. It\'s only practice: nothing goes on your record.',
        leaveLabel: 'LEAVE PRACTICE',
        forfeit: () => bt.leave(),
      })
    } else if (versusLive) {
      setLiveLock({ ownBack: true, ask: go => setLeaveConfirm({ fn: () => { handleReset(); go?.() } }) })
    } else return
    return () => setLiveLock(null)
  }, [liveBuild && !!bt.match, btGameLive, versusLive]) // eslint-disable-line react-hooks/exhaustive-deps

  // Intercept browser back while in an active versus game
  useEffect(() => {
    if (!versusRoom) return
    window.history.pushState(null, '', window.location.href)
    const handler = () => {
      window.history.pushState(null, '', window.location.href)
      setLeaveConfirm({ fn: handleReset })
    }
    window.addEventListener('popstate', handler)
    return () => window.removeEventListener('popstate', handler)
  }, [versusRoom, handleReset])

  const handleVersusJoin = useCallback(({ code, role, oppId, oppName, oppCos = null, channel, matchType }) => {
    channel.on('broadcast', { event: 'bab_build' }, ({ payload }) => {
      if (payload.position) oppPosRef.current = payload.position
      setOppBuild(realOppBuild(payload.build, oppPosRef.current))
      setOppPlayer(payload.player || null)
      if (payload.position) setOppPosition(payload.position)
    })
    channel.on('broadcast', { event: 'bab_faceoff' }, () => {
      setPage('versus-result')
    })
    channel.on('broadcast', { event: 'bab_position' }, ({ payload }) => {
      oppPosRef.current = payload.position || null
      setOppPosition(payload.position || null)
    })
    // Guest stores game data broadcast by host (with perspective flipped)
    channel.on('broadcast', { event: 'bab_game' }, ({ payload }) => {
      if (role !== 'guest' || !payload?.plays) return
      const flipped = payload.plays.map(p => ({
        ...p,
        who: p.who === 'me' ? 'opp' : p.who === 'opp' ? 'me' : p.who,
        milestoneFor: p.milestoneFor === 'me' ? 'opp' : p.milestoneFor === 'opp' ? 'me' : p.milestoneFor,
        myPts: p.oppPts,
        oppPts: p.myPts,
      }))
      setVersusGame({ plays: flipped, finalMy: payload.finalOpp, finalOpp: payload.finalMy })
    })

    // Heartbeat: track last ping from opponent for fallback disconnect detection
    lastOppPingRef.current = Date.now()
    channel.on('broadcast', { event: 'bab_ping' }, () => {
      lastOppPingRef.current = Date.now()
    })

    // Detect opponent disconnect via Supabase presence (not available on BroadcastChannel mock).
    // A leave doesn't immediately end the match — a brief WiFi drop/reconnect (common
    // when both players share one router) looks identical to a real departure at
    // first, so we wait a few seconds for a rejoin before giving up.
    if (!channel._bc) {
      channel.on('presence', { event: 'leave' }, ({ leftPresences }) => {
        const theyLeft = leftPresences.some(p => p.vid === oppId)
        if (!theyLeft) return
        clearTimeout(oppLeaveTimerRef.current)
        oppLeaveTimerRef.current = setTimeout(() => {
          const { build: b, user: u, position: pos, matchType: mt } = vsResultRef.current
          if (u && supabase) {
            window.dispatchEvent(new CustomEvent('bap:h2h', { detail: { result: 'walkover', sport: 'bucket' } })); setVsRecord(prev => ({ wins: (prev?.wins ?? 0) + 1, losses: prev?.losses ?? 0 }))
            const winOvr = calcBucketOVR(b, VERSUS_POS_TYPES[pos] ?? VERSUS_GUARD_TYPES, pos)
            if (winOvr > 0) supabase.from('vs_results').insert({
              user_id:    u.id,
              username:   getUsername(u),
              result:     'win',
              ovr:        winOvr,
              position:   pos,
              match_type: mt,
            }).then(null, () => {})
          }
          setOppDisconnected(true)
          setVersusRoom(null)
          cleanupVersusChannel(channel)
        }, 4000)
      })
      channel.on('presence', { event: 'join' }, ({ newPresences }) => {
        if (!newPresences.some(p => p.vid === oppId)) return
        clearTimeout(oppLeaveTimerRef.current)
      })
    }

    setVersusRoom({ code, role, oppId, oppName, oppCos, channel, matchType })
    setOppBuild({})
    setOppPlayer(null)
    setOppPosition(null)
    oppPosRef.current = null
    setOppRecord(null)
    setBuild(Object.fromEntries(activeTypes.map(t => [t, null])))
    setActiveCategory((POS_CATS[position] ?? GUARD_CATEGORIES)[0].id)
    setSavedSpinResult(null)
    setSimResult(null)
    setMobileView('spin')
    setSpinResetKey(k => k + 1)
    setIsBucketCustomMode(false)
    setShowVsPrompt(true)
    setPage('versus-game')
    window.scrollTo(0, 0)

    // Subscribe the game channel now that all .on() handlers are registered.
    // For BC-wrapped channels, subscribe() is a no-op (BC is always ready).
    // For already-subscribed friend-room channels, this is also safe (idempotent).
    vsChannelReady.current = false
    let chRetries = 0
    channel.subscribe(s => {
      if (s === 'SUBSCRIBED') {
        chRetries = 0
        vsChannelReady.current = true
        channel.send({ type: 'broadcast', event: 'bab_position', payload: { position } }).catch?.(() => {})
        // Send current build state now that WebSocket is established.
        // This is the authoritative initial send — the useEffect is gated behind vsChannelReady.
        const { build: curBuild, position: curPos } = vsResultRef.current
        channel.send({ type: 'broadcast', event: 'bab_build', payload: { build: curBuild, player: savedSpinRef.current, position: curPos } }).catch?.(() => {})
        // Track presence so the opponent's 'presence leave' handler fires on disconnect.
        // vid must match the format used in VersusLobby's myId so oppId check works.
        if (!channel._bc) {
          const vsId = sessionStorage.getItem('bap_vs_id')
          const uid  = user?.id
          const vid  = uid ? `${uid}-${vsId}` : vsId
          const name = getUsername(user) || 'Guest'
          if (vid) channel.track({ vid, name }).catch?.(() => {})
        }
      } else if ((s === 'TIMED_OUT' || s === 'CHANNEL_ERROR') && !channel._bc && chRetries < 5) {
        // WebSocket dropped — retry resubscription with backoff.
        vsChannelReady.current = false
        chRetries++
        setTimeout(() => { try { channel.subscribe() } catch {} }, 1500 * chRetries)
      }
    })
  }, [activeTypes, position])

  useEffect(() => {
    if (!versusRoom?.channel || page !== 'versus-game' || !vsChannelReady.current) return
    versusRoom.channel.send({
      type: 'broadcast', event: 'bab_build',
      payload: { build, player: savedSpinResult, position },
    }).catch?.(() => {})
  }, [build, savedSpinResult, versusRoom, page])

  // Auto-start: both sides independently detect when both builds are done.
  // Host also broadcasts bab_faceoff as a backup for the guest.
  useEffect(() => {
    if (page !== 'versus-game' || !versusRoom) {
      if (!versusRoom || page !== 'versus-game') faceoffFiredRef.current = false
      return
    }
    const oppTypes = VERSUS_POS_TYPES[oppPosition] ?? VERSUS_GUARD_TYPES
    const myF  = activeTypes.filter(t => build[t]).length
    const oppF = oppTypes.filter(t => oppBuild[t]).length
    if (myF === activeTypes.length && oppF === oppTypes.length && !faceoffFiredRef.current) {
      faceoffFiredRef.current = true
      if (versusRoom.role === 'host') {
        versusRoom.channel?.send({ type: 'broadcast', event: 'bab_faceoff', payload: {} }).catch?.(() => {})
      }
      setTimeout(() => setPage('versus-result'), 300)
    }
  }, [build, oppBuild, page, versusRoom, activeTypes, oppPosition])

  // Heartbeat: send pings every 8s while in-game so opponent can detect disconnect
  useEffect(() => {
    if (page !== 'versus-game' || !versusRoom?.channel) return
    const id = setInterval(() => {
      versusRoom.channel.send({ type: 'broadcast', event: 'bab_ping', payload: {} }).catch?.(() => {})
    }, 8000)
    return () => clearInterval(id)
  }, [page, versusRoom])

  // Heartbeat: if no ping received in 45s, opponent is gone — award win.
  // Skips while tab is hidden (Chrome throttles background timers, causing false positives).
  // Resets the ping clock when tab becomes visible so returning players get a fresh window.
  useEffect(() => {
    if (page !== 'versus-game' || !versusRoom?.channel) return
    lastOppPingRef.current = Date.now()
    const onVisible = () => { if (!document.hidden) lastOppPingRef.current = Date.now() }
    document.addEventListener('visibilitychange', onVisible)
    const id = setInterval(() => {
      if (document.hidden) return
      if (Date.now() - lastOppPingRef.current > 30000) {
        lastOppPingRef.current = Date.now() // prevent double-fire
        const { build: b, user: u, position: pos, matchType: mt } = vsResultRef.current
        if (u && supabase) {
          window.dispatchEvent(new CustomEvent('bap:h2h', { detail: { result: 'walkover', sport: 'bucket' } })); setVsRecord(prev => ({ wins: (prev?.wins ?? 0) + 1, losses: prev?.losses ?? 0 }))
          const winOvr = calcBucketOVR(b, VERSUS_POS_TYPES[pos] ?? VERSUS_GUARD_TYPES, pos)
          if (winOvr > 0) supabase.from('vs_results').insert({
            user_id:    u.id,
            username:   getUsername(u),
            result:     'win',
            ovr:        winOvr,
            position:   pos,
            match_type: mt,
          }).then(null, () => {})
        }
        setOppDisconnected(true)
        cleanupVersusChannel(versusRoom.channel)
        setVersusRoom(null)
      }
    }, 5000)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible) }
  }, [page, versusRoom]) // eslint-disable-line

  // 3-minute build timer: start on entering versus-game, resolve at 0
  useEffect(() => {
    if (page !== 'versus-game' || !versusRoom) {
      setVsCountdown(null)
      return
    }
    setVsCountdown(180)
    const id = setInterval(() => {
      setVsCountdown(prev => {
        if (prev === null || prev <= 1) { clearInterval(id); return 0 }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [page, versusRoom]) // eslint-disable-line

  // When countdown hits 0, resolve outcome
  useEffect(() => {
    if (vsCountdown !== 0 || page !== 'versus-game' || !versusRoom) return
    setVsCountdown(null)
    const oppTypes = VERSUS_POS_TYPES[oppPosition] ?? VERSUS_GUARD_TYPES
    const myDone  = activeTypes.every(t => build[t])
    const oppDone = oppTypes.every(t => oppBuild[t])

    if (myDone && !oppDone) {
      // I win — record it, show disconnect overlay (reuses existing win UX)
      const { build: b, user: u, position: pos } = vsResultRef.current
      if (u && supabase) {
        window.dispatchEvent(new CustomEvent('bap:h2h', { detail: { result: 'walkover', sport: 'bucket' } })); setVsRecord(prev => ({ wins: (prev?.wins ?? 0) + 1, losses: prev?.losses ?? 0}))
        const winOvr = calcBucketOVR(b, VERSUS_POS_TYPES[pos] ?? VERSUS_GUARD_TYPES, pos)
        if (winOvr > 0) supabase.from('vs_results').insert({
          user_id:  u.id,
          username: getUsername(u),
          result:   'win',
          ovr:      winOvr,
          position: pos,
        }).then(null, () => {})
      }
      setOppDisconnected(true)
      cleanupVersusChannel(versusRoom?.channel)
      setVersusRoom(null)
    } else {
      // Opp won, or neither finished — just return both to menu
      cleanupVersusChannel(versusRoom?.channel)
      setVersusRoom(null)
      setVersusGame(null)
      setOppBuild({})
      setOppPlayer(null)
      setPage('splash')
    }
  }, [vsCountdown, page, versusRoom, oppPosition, activeTypes, build, oppBuild]) // eslint-disable-line

  function cleanupVersusChannel(ch) {
    vsChannelReady.current = false
    clearTimeout(oppLeaveTimerRef.current)
    if (!ch) return
    if (ch._bc) { ch.close() }
    else { try { (rtSupabase || supabase).removeChannel(ch) } catch {} }
  }

  function vsResultPayload(result) {
    return {
      user_id:    user.id,
      username:   getUsername(user),
      result,
      ovr:        calcBucketOVR(build, activeTypes, position),
      position,
      match_type: versusRoom?.matchType ?? null,
    }
  }

  async function recordVsForfeiture() {
    window.dispatchEvent(new CustomEvent('bap:h2h', { detail: { result: 'forfeit', sport: 'bucket' } }))
    if (!supabase || !user) return
    setVsRecord(prev => ({ wins: prev?.wins ?? 0, losses: (prev?.losses ?? 0) + 1 }))
    try { await supabase.from('vs_results').insert(vsResultPayload('forfeit')) } catch {}
  }

  async function recordVsResult(result, line = null) {
    window.dispatchEvent(new CustomEvent('bap:h2h', { detail: { result: result, sport: 'bucket', line } }))
    if (!supabase || !user) return
    setVsRecord(prev => result === 'win'
      ? { wins: (prev?.wins ?? 0) + 1, losses: prev?.losses ?? 0 }
      : { wins: prev?.wins ?? 0, losses: (prev?.losses ?? 0) + 1 }
    )
    const payload = vsResultPayload(result)
    if (payload.ovr > 0 || result !== 'win') try { await supabase.from('vs_results').insert(payload) } catch {}
  }

  // App: the game screen stays mounted while another tab is open (parked,
  // display:none) so a spin in flight keeps spinning, keeps its sound and
  // nothing resets (same shell on both sides of the switch, see App.jsx).
  const KEEP_GAME_ON = new Set(['splash', 'profile', 'leaderboard', 'pvp-leaderboard', 'privacy', 'auction'])
  const gameIsPlay = page === 'game' || (KEEP_GAME_ON.has(page) && lastPlayRef.current === 'game')
  const dailyPlan = dailyRun && dailyLocked && gameIsPlay ? { seed: dailyRun.seed, getStart: () => dailyState().spins, onSpin: setDailySpins } : null
  const filledCount = activeTypes.filter(t => build[t]).length

  const navbarProps = {
    gradesToggle: drop && !liveBuild && page !== 'versus-game',   // phones: the grades switch lives in the navbar
    onReset: dailyLocked ? undefined : () => guardedLeave(handleReset),   // the Daily: one run, no reset
    onHome: () => guardedLeave(handleHome),
    onSignIn: () => setShowAuth(true),
    onProfile: () => guardedLeave(() => user ? setPage('profile') : setShowAuth(true)),
    onAbout: () => guardedLeave(() => { window.location.href = '/?about' }),
    onLeaderboard: () => guardedLeave(() => setPage('leaderboard')),
    onSubscribe: async () => {
      if (!user) { setShowAuth(true); return }
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/create-checkout`, {
          method: 'POST',
          headers: await apiHeaders(),
          body: JSON.stringify({ userId: user.id, email: user.email }),
        })
        const { url } = await res.json()
        if (url) window.location.href = url
      } catch {}
    },
    onSwitchBucketPosition: (pos) => guardedLeave(() => handleNavPositionSwitch(pos)),
    user,
    // the Salary Cap pill only while you're in Salary Cap (not on the board or the profile)
    gameMode: (IS_APP || APP_LOOK) && page === 'versus-game' ? 'versus' : gameMode === 'salarycap' && page !== 'salarycap' && page !== 'sim' ? null : gameMode,
    isRB: false,
    isPlus: isSubscribed,
    isBucket: true,
    bucketPosition: position,
    versusState: !(IS_APP || APP_LOOK) && page === 'versus-game' && versusRoom ? (() => {
      const oppTypes = VERSUS_POS_TYPES[oppPosition] ?? VERSUS_GUARD_TYPES
      const myF  = activeTypes.filter(t => build[t]).length
      const oppF = oppTypes.filter(t => oppBuild[t]).length
      return {
        myFilled: myF, oppFilled: oppF, myTotal: activeTypes.length, oppTotal: oppTypes.length,
        oppName: versusRoom.oppName,
        myPosition: position,
        oppPosition,
        bothReady: myF === activeTypes.length && oppF === oppTypes.length,
        countdownSec: vsCountdown,
        onFaceOff: () => {
          versusRoom.channel?.send({ type: 'broadcast', event: 'bab_faceoff', payload: {} }).catch?.(() => {})
          setPage('versus-result')
        },
      }
    })() : null,
  }
  if (versusRoom) lastOppRef.current = { name: versusRoom.oppName || 'Guest', cos: versusRoom.oppCos ?? null, uid: uidFromVsId(versusRoom.oppId) }
  // 1v1: take a spot (guard or big) once matched
  const pickVsPos = pos => {
    try { localStorage.setItem('bucketPosition', pos) } catch {}
    setPosition(pos)
    const types = VERSUS_POS_TYPES[pos] ?? VERSUS_GUARD_TYPES
    setBuild(Object.fromEntries(types.map(t => [t, null])))
    setActiveCategory((VERSUS_POS_CATS[pos] ?? VERSUS_GUARD_CATEGORIES)[0].id)
    versusRoom?.channel?.send({ type: 'broadcast', event: 'bab_position', payload: { position: pos } }).catch?.(() => {})
    setShowVsPrompt(false)
  }
  const renderGame = parked => (
    <>
      {!parked && bucketHead}
      {/* live builds have no navbar: the HUD's LEAVE is the only way out */}
      {!parked && !liveBuild && !((IS_APP || APP_LOOK) && versusLive) && <Navbar {...navbarProps} />}

      <div className="game-page-scroll">
      {/* Squad Builder: which of the squad's players this is */}
      {page === 'nbafranchise-build' && <div className="cp-hud sq-hud fr-hud" role="status"><span><small>{String(position).toUpperCase()}{nbaJob.current?.of ? `, PLAYER ${nbaJob.current.n} OF ${nbaJob.current.of}` : ''}</small></span><span className="cp-hud-dots">{Array.from({ length: nbaJob.current?.of ?? 0 }, (_, i) => <i key={i} className={i < (nbaJob.current?.n ?? 1) - 1 ? 'is-in' : ''} />)}</span><button className="fr-hud-back" onClick={nbaFranchiseBack}>BACK</button></div>}
      {page === 'squad-build' && squad && <div className="cp-hud sq-hud" role="status"><span><small>{SPOTS[spotsOf(squad)[nextToBuild(squad)?.id]]?.label ?? String(position).toUpperCase()}, PLAYER {squad.slots.length - squadLeft + 1} OF {squad.slots.length}</small></span><span className="cp-hud-dots">{squad.slots.map(s => <i key={s.id} className={s.build ? 'is-in' : ''} />)}</span></div>}
      {liveBuild && bt.match && <BlacktopHud bt={bt} onOpenChat={openBtChat} unread={btUnread} />}
      {/* testers: fill the build in one tap (gone once it's complete, so it stays out of recordings) */}
      {liveBuild && bt.match && isTester(user) && activeTypes.some(t => !build[t]) && (
        <button type="button" className="bt-test-autofill" onClick={handleTestFill}>TEST · AUTO FILL</button>
      )}
      {(IS_APP || APP_LOOK) && page === 'versus-game' && versusRoom && (
        <VersusHud clock={vsCountdown}
          me={{ name: getUsername(user) || 'Guest', self: true, build, types: activeTypes, pos: position }}
          opp={{ name: versusRoom.oppName || 'Guest', cos: versusRoom.oppCos, uid: uidFromVsId(versusRoom.oppId), build: oppBuild, types: VERSUS_POS_TYPES[oppPosition] ?? VERSUS_GUARD_TYPES, pos: oppPosition }} />
      )}
      {IS_APP && !classicSpin && !drop && (
        <StackEdge view={mobileView} build={build} types={activeTypes} attrMap={BUCKET_ATTR} onFlip={flip}
          waiting={savedSpinResult?.selectedQB?.name ?? null} complete={buildComplete} />
      )}
      {drop && <DropBar open={dropOpen} setOpen={setDropOpen} build={build} types={activeTypes} attrMap={BUCKET_ATTR}
        waiting={savedSpinResult?.selectedQB?.name ?? null} complete={buildComplete} />}
      <main className={`game-layout ${drop ? 'mobile-build ag-drop' : IS_APP && !classicSpin ? 'mobile-build ag-stack' : `mobile-${mobileView}`}${gameMode === 'all-time' && !liveBuild ? ' alltime-mode' : ''}${page === 'versus-game' || liveBuild ? ' versus-active' : ''}`}>
        {(el => (drop ? <DropSheet open={dropOpen} setOpen={setDropOpen}>{el}</DropSheet> : el))(<SpinScreen
          build={build}
          activeDrag={activeDrag}
          onDragStart={setActiveDrag}
          onDragEnd={() => setActiveDrag(null)}
          activeCategory={activeCategory}
          resetKey={spinResetKey}
          onChipTap={handleChipTap}
          types={activeTypes}
          isLite={gameMode === 'lite'}
          qbPool={currentPool}
          savedResult={savedSpinResult}
          onSaveResult={setSavedSpinResult}
          onPhaseChange={setSpinPhase}
          gameKey={gameKey}
          onReset={liveBuild || dailyLocked || page === 'versus-game' ? undefined : handleReset}
          adsDisabled={adsDisabled}
          cardMeta={(IS_APP || APP_LOOK) && gameIsPlay && gameMode !== 'salarycap' ? { sport: 'bucket', pos: position, mode: gameMode } : null}
          seedPlan={blacktopPlan ?? dailyPlan}
          startersOnly={startersOn}
          oneTeam={oneTeamOn ? oneTeamPick : null}
          key={blacktopPlan ? `bt-${bt.match.code}` : dailyPlan ? `dc-${dailyRun.key}` : 'spin'}
          paused={parked}
          isRB={false}
          isBucket={true}
          isVersusMode={page === 'versus-game' || liveBuild}
          attrMap={BUCKET_ATTR}
          categoriesData={activeCategories}
          teamsPool={NBA_TEAMS}
          logoDir="/logos/nba/"
          playerLabel="PLAYER"
          headshotsMap={NBA_HEADSHOTS}
          headshotsDir={`${HEADSHOT_BASE}/nba/`}
          headshotFallback={genericHeadshot}
        />)}
        {IS_APP && !classicSpin && !drop && <StackSeam build={build} types={activeTypes} onFlip={flip} />}
        <Silhouette
          build={build}
          activeDrag={activeDrag}
          onDrop={handleDrop}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          types={activeTypes}
          isLite={gameMode === 'lite'}
          onReset={liveBuild || dailyLocked || page === 'versus-game' ? undefined : handleReset}
          isRB={false}
          isBucket={true}
          kitTeam={page === 'nbafranchise-build' && nbaJob.current?.team ? NBA_TEAMS.find(t => t.short === nbaJob.current.team) ?? null : null}
          isPlus={isSubscribed}
          isCustomMode={isBucketCustomMode}
          onOpenCustomModal={() => setShowBucketCustomModal(true)}
          onSandboxToggle={!isVersusMode && !dailyRun && (page === 'game' || page === 'career-build' || page === 'squad-build') && (gameMode === 'classic' || gameMode === 'all-time') ? sandboxSwitch : undefined}
          sandboxStarters={startersProp}
          attrMap={BUCKET_ATTR}
          categoriesData={activeCategories}
          figureRef={figureRef}
        />

        <div className="right-panel-wrap">
          <ReportCard
            build={build}
            onSimulate={page === 'squad-build' ? squadNext : page === 'nbafranchise-build' ? nbaFranchiseBuilt : page === 'career-build' ? enterDraft : replayOrSpin}
            simLabel={page === 'squad-build' ? (squadLeft > 1 ? 'NEXT PLAYER' : squad?.team ? 'BACK TO THE SQUAD' : 'PICK A TEAM') : page === 'nbafranchise-build' ? 'ADD TO THE ROSTER' : page === 'career-build' ? (HS_LIVE && CBB_LIVE && careerNew.current.start === 'hs' && careerNew.current.hs ? 'START HIGH SCHOOL' : CBB_LIVE && careerNew.current.start === 'college' ? 'GO TO COLLEGE' : 'ENTER THE DRAFT') : undefined}
            onReset={liveBuild || dailyLocked || page === 'versus-game' ? undefined : handleReset}
            types={activeTypes}
            hasResult={false}
            isRB={false}
            isBucket={true}
            bucketPosition={position}
            isPlus={isSubscribed}
            isCustomMode={isBucketCustomMode}
            onOpenCustomModal={() => setShowBucketCustomModal(true)}
            onSandboxToggle={!isVersusMode && !dailyRun && (page === 'game' || page === 'career-build' || page === 'squad-build') && (gameMode === 'classic' || gameMode === 'all-time') ? sandboxSwitch : undefined}
            sandboxStarters={startersProp}
            attrMap={BUCKET_ATTR}
            logoDir="/logos/nba/"
            captureFigure={captureFigure}
            isSalaryMode={gameMode === 'salarycap'}
            isVersusMode={page === 'versus-game' || liveBuild}
            oppPosition={oppPosition}
            oppFilledCount={(POS_TYPES[oppPosition] ?? GUARD_TYPES).filter(t => oppBuild[t]).length}
            oppTotal={(POS_TYPES[oppPosition] ?? GUARD_TYPES).length}
          />
        </div>
      </main>
      {!IS_APP && <div className="build-footer-section">
        <SiteFeatures sport="bucket" className="build-site-features" />
        <SiteFooter sport="bucket" />
      </div>}
      </div>

      {!parked && (page === 'game' || page === 'squad-build' || page === 'career-build' || page === 'nbafranchise-build') && <BuildComplete complete={buildComplete} ovr={buildComplete ? calcBucketOVR(build, activeTypes, position) : 0} name={buildComplete ? (position === 'big' ? getBucketBigArchetype : getBucketGuardArchetype)(calcBucketOVR(build, activeTypes, position), build, activeTypes) : null} build={build} types={activeTypes} attrMap={BUCKET_ATTR} />}
      {liveBuild && btChatOpen && <BlacktopChat bt={bt} user={user} onClose={() => setBtChatOpen(false)} />}

      {!parked && leaveConfirm && (IS_APP || APP_LOOK) && (
        <VersusLeaveSheet opp={lastOppRef.current} onStay={() => setLeaveConfirm(null)} onLeave={() => { leaveConfirm.fn(); setLeaveConfirm(null) }} />
      )}
      {!parked && leaveConfirm && !(IS_APP || APP_LOOK) && (
        <div className="leave-confirm-overlay" onClick={() => setLeaveConfirm(null)}>
          <div className="leave-confirm-modal" onClick={e => e.stopPropagation()}>
            <div className="lcm-title">Leave game?</div>
            <div className="lcm-body">Leaving an active game counts as a loss on your record.</div>
            <div className="lcm-actions">
              <button className="lcm-stay" onClick={() => setLeaveConfirm(null)}>Stay in game</button>
              <button className="lcm-leave" onClick={() => { leaveConfirm.fn(); setLeaveConfirm(null) }}>Leave</button>
            </div>
          </div>
        </div>
      )}

      {showVsPrompt && page === 'versus-game' && (IS_APP || APP_LOOK) && (
        <VersusMatchup onPick={pickVsPos} oppPos={oppPosition}
          me={{ name: getUsername(user) || 'Guest', self: true, record: user ? vsRecord : null }}
          opp={{ name: versusRoom?.oppName || 'Guest', cos: versusRoom?.oppCos, uid: uidFromVsId(versusRoom?.oppId), record: oppRecord }} />
      )}
      {showVsPrompt && page === 'versus-game' && !(IS_APP || APP_LOOK) && (
        <div className="vs-prompt-overlay">
          <div className="vs-prompt-modal">
            <div className="vs-prompt-eyebrow">{(IS_APP || APP_LOOK) ? 'BLACKTOP 1V1' : 'HEAD TO HEAD'}</div>
            <div className="vs-prompt-matchup">
              <div className="vs-prompt-side">
                <div className="vs-prompt-name">{(IS_APP || APP_LOOK) ? <NameTag name={getUsername(user) || 'Guest'} self /> : (getUsername(user) || 'Guest')}</div>
                <div className="vs-prompt-record">
                  {vsRecord.wins}W – {vsRecord.losses}L
                </div>
              </div>
              <div className="vs-prompt-vs">VS</div>
              <div className="vs-prompt-side">
                <div className="vs-prompt-name">{(IS_APP || APP_LOOK) ? <NameTag name={versusRoom?.oppName || 'Opponent'} uid={uidFromVsId(versusRoom?.oppId)} /> : (versusRoom?.oppName || 'Opponent')}</div>
                <div className="vs-prompt-record">
                  {oppRecord ? `${oppRecord.wins}W – ${oppRecord.losses}L` : '— W – — L'}
                </div>
              </div>
            </div>
            <div className="vs-prompt-pos-btns">
              {['guard', 'big'].map(pos => (
                <button
                  key={pos}
                  className={`vs-prompt-pos-btn${position === pos ? ' vs-prompt-pos-btn--active' : ''}`}
                  onClick={() => pickVsPos(pos)}
                >
                  {pos === 'guard' ? 'GUARD' : 'BIG'}
                  <span className="vs-ppb-sub">{pos === 'guard' ? 'PG / SG / SF' : 'PF / C'}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {oppDisconnected && (IS_APP || APP_LOOK) && (
        <VersusOppLeftSheet opp={lastOppRef.current} me={{ name: getUsername(user) || 'Guest', self: true }} onDone={() => { setOppDisconnected(false); handleHome() }} />
      )}
      {oppDisconnected && !(IS_APP || APP_LOOK) && (
        <div className="opp-disconnect-overlay" onClick={() => setOppDisconnected(false)}>
          <div className="opp-disconnect-modal" onClick={e => e.stopPropagation()}>
            <div className="odm-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="1" y1="1" x2="23" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.56 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>
              </svg>
            </div>
            <div className="odm-title">Opponent left</div>
            <div className="odm-body">You've been given the win.</div>
            <button className="odm-ok" onClick={() => { setOppDisconnected(false); handleHome(); }}>OK</button>
          </div>
        </div>
      )}


      {!parked && showTeamSpin && (
        <Suspense fallback={null}>
        <TeamSpinModal
          isCustomMode={isBucketCustomMode}
          onTeamSelected={handleTeamPicked}
          build={build}
          onClose={() => setShowTeamSpin(false)}
        />
        </Suspense>
      )}
      {/* Sandbox's One Team: pick the team the whole build comes from */}
      {oneTeamAsk && <Suspense fallback={null}><TeamSpinModal isCustomMode onTeamSelected={t => { setOneTeamPick(t); setStartersPick(false); setOneTeamAsk(false) }} build={build} anyTeam eyebrow="One Team" subheading="All 30 teams" onCancel={() => setOneTeamAsk(false)} /></Suspense>}
      {!parked && squadPick && page === 'squad-build' && <Suspense fallback={null}><PickerClose onClose={() => setSquadPick(false)}><TeamSpinModal isCustomMode={false} onTeamSelected={squadPicked} build={build} anyTeam eyebrow="Squad Builder" /></PickerClose></Suspense>}

      {!parked && showBucketCustomModal && (
        <CustomRatingsModal
          noPicks={startersOn || oneTeamOn}
          isBucket={true}
          bucketPosition={position}
          gameMode={gameMode}
          pool={position === 'guard' ? CUSTOM_MODAL_GUARDS : CUSTOM_MODAL_BIGS}
          poolCurrent={CUSTOM_POOLS[position === 'big' ? 'big' : 'guard'].current}
          poolLegends={CUSTOM_POOLS[position === 'big' ? 'big' : 'guard'].legends}
          build={build}
          buildTypes={activeTypes}
          onClose={() => setShowBucketCustomModal(false)}
          onSave={(ratings) => {
            setBucketCustomRatings(ratings)
            try { localStorage.setItem('bab_bucket_custom_ratings', JSON.stringify(ratings)) } catch {}
          }}
          onAddToBuild={(p, playerOverrides, slot) => {
            sandboxTainted.current = true
            const val = playerOverrides?.[slot] ?? p.attrs?.[slot] ?? 5
            setBuild(prev => ({ ...prev, [slot]: {
              type: slot, val,
              qb: p.short || p.name,
              qbFull: p.name,
              team: p.team,
              teamColor: p.color,
              teamColor2: p.color2,
              skinColor: p.skin,
              number: p.number,
              faceCenter: p.faceCenter,
              photo: NBA_HEADSHOTS[p.name] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[p.name]}.webp` : genericHeadshot(p.skin),
              captain: p.captain ?? false,
              sandbox: true,
              height: p.height ?? parseHtToIn(p.ht) ?? null,
              weight: p.weight ?? p.wt ?? null,
            }}))
          }}
          onAddAllToBuild={(p, playerOverrides) => {
            sandboxTainted.current = true
            setBuild(prev => {
              const next = { ...prev }
              activeTypes.forEach(slot => {
                if (!prev[slot]) {
                  const val = playerOverrides?.[slot] ?? p.attrs?.[slot] ?? 5
                  next[slot] = {
                    type: slot, val,
                    qb: p.short || p.name,
                    qbFull: p.name,
                    team: p.team,
                    teamColor: p.color,
                    teamColor2: p.color2,
                    skinColor: p.skin,
                    number: p.number,
                    faceCenter: p.faceCenter,
                    photo: NBA_HEADSHOTS[p.name] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[p.name]}.webp` : genericHeadshot(p.skin),
                    captain: p.captain ?? false,
                    sandbox: true,
                    height: p.height ?? parseHtToIn(p.ht) ?? null,
                    weight: p.weight ?? p.wt ?? null,
                  }
                }
              })
              return next
            })
            setShowBucketCustomModal(false)
          }}
        />
      )}

      {gameMode !== 'salarycap' && !drop && <nav className="mobile-tab-bar">
        <button
          className={`mtab ${mobileView === 'spin' ? 'active' : ''}`}
          onClick={() => { setMobileView('spin'); window.scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' }) }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10"/>
            <polyline points="1 20 1 14 7 14"/>
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
          </svg>
          Spin
        </button>
        <div className="mtab-sep" />
        <button
          className={`mtab ${mobileView === 'build' ? 'active' : ''}`}
          onClick={() => { setMobileView('build'); window.scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' }) }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
          </svg>
          Build
          {filledCount > 0 && (
            <span className="mtab-badge">{filledCount}/{activeTypes.length}</span>
          )}
        </button>
      </nav>}

      {!parked && showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onAuth={setUser}
        />
      )}

    </>
  )
  const shell = overlay => (
    <>
      <div className={`ag-game-host${overlay ? ' is-parked' : ''}`}>{renderGame(!!overlay)}</div>
      {overlay}
    </>
  )
  const withGame = el => (IS_APP && gameMode && gameMode !== 'salarycap' && KEEP_GAME_ON.has(page) ? shell(el) : el)

  if (KOTH_OPEN) { window.location.replace('/bucket?bthub=1'); return null }
  if (BT_LIVE_OPEN) return <Suspense fallback={null}><BtLive pools={LIVE_POOLS} user={user} /></Suspense>
  if (import.meta.env.DEV && NECKFIT_SHEET) return <Suspense fallback={null}><NeckFitSheet /></Suspense>
  if (import.meta.env.DEV && BT_LOOK) return <Suspense fallback={null}><BlacktopLook look={BT_LOOK} pools={LIVE_POOLS} types={LIVE_TYPES} photoFor={p => livePhoto(p.build?.basketballIQ ? { name: p.build.basketballIQ.qbFull, photo: p.build.basketballIQ.photo } : null)} /></Suspense>
  if (page === 'splash') {
    return withGame(
      <>
        {bucketHead}
        {(() => {
          const onVersus = startVersus
          return (IS_APP || APP_LOOK) ? (
            <AppHome
              sport="bucket"
              user={user}
              onStart={handleStart}
              onVersus={onVersus}
              onBlacktop={() => setPage(btPageFor(bt.phase))}
              blacktop={{ phase: bt.phase, queue: bt.seated, of: bt.roomSize }}
              onSquad={openSquad}
              squad={squad}
              onCareer={openCareer}
              career={career}
              onNbaFranchise={NBA_FRANCHISE_LIVE ? () => { setPage('nbafranchise'); window.scrollTo({ top: 0, behavior: 'instant' }); track('mode_selected', { position: null, gameMode: 'nbafranchise' }) } : undefined}
              onCBB={CBB_LIVE ? () => { setPage('cbb'); window.scrollTo({ top: 0, behavior: 'instant' }); track('mode_selected', { position: null, gameMode: 'cbb' }) } : undefined}
              onAuction={() => setPage('auction')}
              resume={(gameMode && gameMode !== 'salarycap' && (simResult || Object.values(build).some(Boolean) || savedSpinResult?.selectedQB)) ? { label: `${position === 'big' ? 'BIG' : 'GUARD'}, ${resumeKind}`, sub: simResult ? 'SEASON' : 'BUILD', onClick: () => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'play' })) } : null}
              footer={IS_APP ? null : <><SiteFooter sport="bucket" home /></>}
              bandAttrs={BUCKET_SPLASH_ATTRS}   // (Classic Home draws the figure in its trait colours with the names on: AppHomeClassic.jsx)
              renderBucketFigure={(pos, ready, fast) => (
                <>
                  <img src="/basketballsilhouette.png" className="splash-figure" alt="" draggable={false} style={{ position: 'absolute', inset: 0 }} />
                  <BucketStackedSilhouette attrs={BUCKET_SPLASH_ATTRS[pos]} ready={ready} fast={fast} />
                </>
              )}
            />
          ) : (
            <BucketSplash onStart={handleStart} onVersus={onVersus} />
          )
        })()}
      </>
    )
  }


  if (page === 'auction') {
    return withGame(
      <Suspense fallback={null}>
        <AppTraitAuction au={au} sport="bucket" onHome={() => setPage('splash')} />
      </Suspense>
    )
  }

  // Blacktop: the hub (1v1 · 2v2 · King of the Hill); JOIN LOBBY puts you in that lobby on this same page (King of
  // the Hill has its own lobby too, three spots)
  if (page === 'blacktop') {
    if (bt.phase === 'idle') {
      if (btWatch) return <BlacktopWatch code={btWatch} pools={LIVE_POOLS} types={LIVE_TYPES} onClose={() => setBtWatch(null)} />
      return <BlacktopHub onBack={() => setPage('splash')}
        onWatch={bt.server ? g => { setBtWatch(g.code); window.scrollTo({ top: 0, behavior: 'instant' }) } : null}
        onJoin2v2={bt.server ? () => { bt.clearKicked(); bt.join(false, 2) } : null}
        onJoin1v1={bt.server ? () => { bt.clearKicked(); bt.join(false, 1) } : null}
        onJoinKoth={bt.server ? () => { bt.clearKicked(); bt.join(false, 'koth') } : null}
        notice={bt.kicked ? 'The build clock ran out. A CPU player took the spot, and it counts as a loss.' : null} onNotice={bt.clearKicked}
        onPractice={() => { window.location.href = '/bucket?btlive=1' }}
        onPickup={() => startVersus(position, { kind: 'pickup' })} onFriend={() => startVersus(position, { kind: 'friend' })}
        onJoinCode={code => startVersus(position, { kind: 'join', code })} />
    }
    return <BlacktopQueue bt={bt} user={user} onBack={() => {}} />
  }
  if (page === 'blacktop-game') {
    // (both players let the build clock run out: the server skips the game and no match comes, which crashed the
    // game screen; back to Blacktop with a line that says why)
    if (!bt.final?.live && (!bt.match || !bt.game)) return (
      <div className="ag-screen" style={{ display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div><p style={{ fontSize: 16, margin: '0 0 14px' }}>No game: nobody picked a build in time.</p>
        <button type="button" className="ag-btn btl-btn btl-go" onClick={() => { bt.exit(); setPage('blacktop') }}>BACK TO BLACKTOP</button></div>
      </div>
    )
    // (the tip-off card first, app/BlacktopIntro.jsx: it plays before this device dials the live room, so no game runs under it)
    if (bt.final?.live) return <BlacktopTip key={bt.final.live} bt={bt} preload={() => import('./btlive/LobbyLive')}><Suspense fallback={null}><LobbyLive key={bt.final.live} bt={bt} photoOf={livePlayerOf} onMenu={() => { bt.exit(); setPage('blacktop') }} /></Suspense></BlacktopTip>
    return (
      <>
        <BlacktopGame bt={bt} user={user} photoFor={p => livePhoto(p.build?.basketballIQ ? { name: p.build.basketballIQ.qbFull, photo: p.build.basketballIQ.photo } : null)} onOpenChat={openBtChat} unread={btUnread} />
        {btChatOpen && <BlacktopChat bt={bt} user={user} onClose={() => setBtChatOpen(false)} />}
      </>
    )
  }
  // Career: what it is + your past careers, then a build; or the career itself
  if (page === 'career-intro') {
    return (
      <Suspense fallback={null}>
        <CareerIntro sport="bucket" uid={careerUid} onOpen={c => { setCareer(c); setPage('career'); window.scrollTo({ top: 0, behavior: 'instant' }) }} onNew={(slot, name, pos, games, start, spot, face, number, era = 'now', pool = 'current', hs = null) => { careerNew.current = { slot, name, games, start, spot, face, number, era, pool, ...(start === 'hs' && hs ? { hs } : null) }; startCareerBuild(pos) }} onClose={() => setPage('splash')} />
      </Suspense>
    )
  }
  if (page === 'career' && career) {
    return (
      <Suspense fallback={null}>
        <AppCareer career={career} setCareer={setCareer} user={user} onNewBuild={openCareer} onExit={() => setPage('splash')} />
      </Suspense>
    )
  }
  if (page === 'career' && career === undefined && (IS_APP || APP_LOOK)) return <div className="ag-screen ag-screen--wait" />   // (a reload on the hub: his career is being read)
  if (page === 'nbafranchise' && NBA_FRANCHISE_LIVE) {
    return (
      <Suspense fallback={<div className="ag-screen ag-screen--wait" />}>
        <NbaFranchise user={user} onHome={() => { setPage('splash'); window.scrollTo({ top: 0, behavior: 'instant' }) }}
          onBuild={startNbaFranchiseBuild} built={nbaBuilt} onBuiltTaken={() => setNbaBuilt(null)} onSquad={openSquad} />
      </Suspense>
    )
  }
  if (page === 'cbb' && CBB_LIVE) {
    return (
      <Suspense fallback={<div className="ag-screen ag-screen--wait" />}>
        <CBBMode user={user} onHome={() => { setPage('splash'); window.scrollTo({ top: 0, behavior: 'instant' }) }}
          onCareer={c => { setCareer(c); setPage('career'); window.scrollTo({ top: 0, behavior: 'instant' }) }} />
      </Suspense>
    )
  }
  if (page === 'squad') {
    return (
      <Suspense fallback={null}>
        <AppSquad sport="bucket" squad={squad} setSquad={putSquad} user={user} onBuild={buildSquad} onExit={() => setPage('splash')}
          renderPicker={(onPick, b) => <Suspense fallback={null}><TeamSpinModal isCustomMode={!!squad?.sandbox} onTeamSelected={onPick} build={b} anyTeam eyebrow="Squad Builder" /></Suspense>} />
      </Suspense>
    )
  }

  if (page === 'versus-lobby') {
    return (
      <>
        <Suspense fallback={null}>
          <VersusLobby
            on3v3={(IS_APP || APP_LOOK) ? () => setPage('blacktop') : null}
            autoStart={versusAuto}
            onJoin={handleVersusJoin}
            position={position}
            gameMode="classic"
            onBack={() => setPage('splash')}
            onLeaderboard={() => setPage('pvp-leaderboard')}
            onSignIn={() => setShowAuth(true)}
            onProfile={() => user ? setPage('profile') : setShowAuth(true)}
            onAbout={() => { window.location.href = '/?about' }}
            onSwitchBucketPosition={(pos) => guardedLeave(() => handleNavPositionSwitch(pos))}
            user={user}
            vsRecord={vsRecord}
            channelPrefix="bab"
          />
        </Suspense>
        {showAuth && (
          <AuthModal
            onClose={() => setShowAuth(false)}
            onAuth={setUser}
          />
        )}
      </>
    )
  }

  if (page === 'versus-result') {
    return (
      <Suspense fallback={null}>
        <BucketVersusResult
          myData={{ build, player: savedSpinResult, name: getUsername(user) || 'Guest' }}
          oppData={{ build: oppBuild, player: oppPlayer, name: versusRoom?.oppName || ((IS_APP || APP_LOOK) ? 'Guest' : 'Opponent'), uid: uidFromVsId(versusRoom?.oppId), cos: versusRoom?.oppCos ?? null }}
          position={position}
          oppPosition={oppPosition}
          role={versusRoom?.role}
          channel={versusRoom?.channel}
          versusGame={versusGame}
          user={user}
          adsDisabled={adsDisabled}
          onResult={recordVsResult}
          onRematch={() => {
            faceoffFiredRef.current = false
            lastOppPingRef.current  = Date.now()
            setVersusGame(null)
            setBuild(Object.fromEntries(activeTypes.map(t => [t, null])))
            setOppBuild({})
            setOppPlayer(null)
            setSavedSpinResult(null)
            setMobileView('spin')
            setSpinResetKey(k => k + 1)
            setPage('versus-game')
            window.scrollTo(0, 0)
          }}
          oppDisconnected={oppDisconnected}
          onExit={() => {
            setOppDisconnected(false)
            cleanupVersusChannel(versusRoom?.channel)
            setVersusRoom(null)
            setVersusGame(null)
            setOppBuild({})
            setOppPlayer(null)
            setPage('splash')
          }}
        />
      </Suspense>
    )
  }

  if (page === 'pvp-leaderboard') {
    return withGame(
      <Suspense fallback={null}>
        <VsPvPLeaderboard
          onBack={() => setPage('versus-game')}
          position={position}
        />
      </Suspense>
    )
  }

  if (page === 'salarycap') {
    return (
      <Suspense fallback={null}>
      <BucketSalaryCap
        onConfirm={handleSalaryCapConfirm}
        onBack={() => setPage('splash')}
        user={user}
        initialDateStr={salaryReturnDate}
        position={position}
      />
      </Suspense>
    )
  }


  if (page === 'sim') {
    return (
      <>
        <Navbar {...navbarProps} />
        <Suspense fallback={null}>
        <BucketSimPage
          result={simResult}
          build={build}
          types={activeTypes}
          position={position}
          onBack={() => { setPage(gameMode === 'salarycap' ? 'salarycap' : 'game'); window.scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' }) }}
          onReset={handleReset}
          adsDisabled={adsDisabled}
          isSalaryMode={gameMode === 'salarycap'}
          gameMode={gameMode}
          initialScreen={simInitialScreen}
          live={liveRec}
          simFn={(IS_APP || APP_LOOK) && gameMode !== 'salarycap' ? bucketSimFor : null}
          onFinal={(IS_APP || APP_LOOK) && gameMode !== 'salarycap' ? commitBucketSeason : null}
          pool={currentPool}
          userName={getUsername(user) || 'Guest'}
          sandbox={sandboxTainted.current || isBucketCustomMode}
        />
        </Suspense>
      </>
    )
  }

  if (page === 'leaderboard') {
    if (IS_APP || APP_LOOK) return withGame(
      <Suspense fallback={<div className="ag-screen ag-screen--wait" />}>
        <AppLeaderboards sport="bucket" adsDisabled={adsDisabled} />
      </Suspense>
    )
    return withGame(
      <>
        <Navbar {...navbarProps} />
        <Suspense fallback={null}>
        <BucketLeaderboardPage
          onBack={() => { setPage(simResult ? 'sim' : 'game'); window.scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' }) }}
          currentUser={user}
          adsDisabled={adsDisabled}
        />
        </Suspense>
      </>
    )
  }

  if (page === 'privacy') {
    return withGame(
      <>
        <Navbar {...navbarProps} />
        <Suspense fallback={null}>
        <PrivacyPage onBack={() => { setPage('game'); window.scrollTo({ top: 0, behavior: 'instant' }) }} />
        </Suspense>
      </>
    )
  }


  if (page === 'profile' && user) {
    return withGame(
      <>
        <Suspense fallback={null}>
        <ProfilePage
          user={user}
          build={build}
          types={activeTypes}
          isPlus={isSubscribed}
          isBucket={true}
          // the new look: back always means Home (history could land anywhere)
          onBack={() => { if (IS_APP || APP_LOOK) setPage('splash'); else window.history.back() }}
          onSignOut={() => { setUser(null); window.location.href = '/bucket' }}
          onAdsDisabled={() => { setAdsDisabled(true); setIsSubscribed(true); enableAdFreeMode() }}
          onThemeChange={(themeId) => {
            try { localStorage.setItem('bap_theme', themeId) } catch {}
            if (themeId === 'default') document.documentElement.removeAttribute('data-theme')
            else document.documentElement.setAttribute('data-theme', themeId)
          }}
          isBucketCustomMode={isBucketCustomMode && isSubscribed}
          onBucketCustomModeChange={(val) => {
            const next = val && isSubscribed
            setIsBucketCustomMode(next)
            try { localStorage.setItem('bab_custom_mode', next ? '1' : '0') } catch {}
          }}
          onOpenBucketCustomModal={() => setShowBucketCustomModal(true)}
        />
        </Suspense>
        {showBucketCustomModal && (
          <CustomRatingsModal
            isBucket={true}
            bucketPosition={position}
            gameMode={gameMode}
            pool={position === 'guard' ? CUSTOM_MODAL_GUARDS : CUSTOM_MODAL_BIGS}
            poolCurrent={CUSTOM_POOLS[position === 'big' ? 'big' : 'guard'].current}
            poolLegends={CUSTOM_POOLS[position === 'big' ? 'big' : 'guard'].legends}
            build={build}
            buildTypes={activeTypes}
            onClose={() => setShowBucketCustomModal(false)}
            onSave={(ratings) => {
              setBucketCustomRatings(ratings)
              try { localStorage.setItem('bab_bucket_custom_ratings', JSON.stringify(ratings)) } catch {}
            }}
            onAddToBuild={(p, playerOverrides, slot) => {
              sandboxTainted.current = true
              const val = playerOverrides?.[slot] ?? p.attrs?.[slot] ?? 5
              setBuild(prev => ({ ...prev, [slot]: {
                type: slot, val,
                qb: p.short || p.name,
                qbFull: p.name,
                team: p.team,
                teamColor: p.color,
                teamColor2: p.color2,
                skinColor: p.skin,
                number: p.number,
                faceCenter: p.faceCenter,
                photo: NBA_HEADSHOTS[p.name] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[p.name]}.webp` : genericHeadshot(p.skin),
                captain: p.captain ?? false,
                sandbox: true,
                height: p.height ?? parseHtToIn(p.ht) ?? null,
                weight: p.weight ?? p.wt ?? null,
              }}))
            }}
            onAddAllToBuild={(p, playerOverrides) => {
              sandboxTainted.current = true
              setBuild(prev => {
                const next = { ...prev }
                activeTypes.forEach(slot => {
                  if (!prev[slot]) {
                    const val = playerOverrides?.[slot] ?? p.attrs?.[slot] ?? 5
                    next[slot] = {
                      type: slot, val,
                      qb: p.short || p.name,
                      qbFull: p.name,
                      team: p.team,
                      teamColor: p.color,
                      teamColor2: p.color2,
                      skinColor: p.skin,
                      number: p.number,
                      faceCenter: p.faceCenter,
                      photo: NBA_HEADSHOTS[p.name] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[p.name]}.webp` : genericHeadshot(p.skin),
                      captain: p.captain ?? false,
                      sandbox: true,
                      height: p.height ?? parseHtToIn(p.ht) ?? null,
                      weight: p.weight ?? p.wt ?? null,
                    }
                  }
                })
                return next
              })
              setShowBucketCustomModal(false)
            }}
          />
        )}
      </>
    )
  }

  return IS_APP ? shell(null) : renderGame(false)
}
