import { useState, useCallback, useRef, useEffect, useLayoutEffect, useMemo, lazy, Suspense } from 'react' // v2
import { Helmet } from 'react-helmet-async'
import Navbar from './components/Navbar'
import SpinScreen from './components/SpinScreen'
import Silhouette from './components/Silhouette'
import ReportCard from './components/ReportCard'
import ChallengeEnd from './components/app/ChallengeEnd'
import TeamPickerModal from './components/TeamPickerModal'
import PickerClose from './components/app/PickerClose'
import AuthModal from './components/AuthModal'
import SplashScreen, { POS_OPTIONS } from './components/SplashScreen'
import { decodeBuild } from './utils/shareUrl'

// Lazy-loaded pages — only downloaded when the user actually navigates there
const SimPage        = lazy(() => import('./components/SimPage'))
const QBSalaryCap    = lazy(() => import('./components/QBSalaryCap'))
const AboutPage      = lazy(() => import('./components/AboutPage'))
const PrivacyPage    = lazy(() => import('./components/PrivacyPage'))
const PatchNotesPage = lazy(() => import('./components/PatchNotesPage'))   // build-a-player.com/patch-notes (owner 12-17)
const TermsPage      = lazy(() => import('./components/TermsPage'))
const SharedBuildPage= lazy(() => import('./components/SharedBuildPage'))
const DepthChart     = lazy(() => import('./components/DepthChart'))
const FinalDrive     = lazy(() => import('./components/finalDrive/FinalDrive'))
const ProfilePage    = lazy(() => import('./components/ProfilePage'))
const LeaderboardPage= lazy(() => import('./components/LeaderboardPage'))
const AppLeaderboards = lazy(() => import('./components/app/AppLeaderboards'))
const VersusLobby    = lazy(() => import('./components/VersusLobby'))
const VersusResult   = lazy(() => import('./components/VersusResult'))
const AppSquad       = lazy(() => import('./components/app/AppSquad'))
const AppCareer      = lazy(() => import('./components/app/AppCareer'))
const CareerIntro    = lazy(() => import('./components/app/AppCareer').then(m => ({ default: m.CareerIntro })))
const AppTraitAuction = lazy(() => import('./components/app/AppTraitAuction'))
const Wiki           = lazy(() => import('./components/wiki/Wiki'))
const CFBMode        = lazy(() => import('./components/cfb/CFBMode'))   // College Football (a football mode): its rosters and sim load with it
const FranchiseMode  = lazy(() => import('./components/franchise2/FranchiseMode'))   // Franchise (a football mode): the mode, its engine and its art load with it
import { TYPES, LITE_TYPES, QBS, ATTR } from './data/qbs'
import { RBS, RB_TYPES, RB_LITE_TYPES, RB_ATTR } from './data/rbs'
import { WRS, WR_TYPES, WR_LITE_TYPES, WR_CATEGORIES, WR_ATTR } from './data/wrs'
import { WR_LEGENDS } from './data/wr-legends'
import { TES, TE_TYPES, TE_LITE_TYPES, TE_CATEGORIES, TE_ATTR } from './data/tes'
import { TE_LEGENDS } from './data/te-legends'
import { DBS, DB_TYPES, DB_LITE_TYPES, DB_CATEGORIES, DB_ATTR } from './data/dbs'
import { DB_LEGENDS } from './data/db-legends'
import { DLS, DL_TYPES, DL_LITE_TYPES, DL_CATEGORIES, DL_ATTR } from './data/dls'
import { DL_LEGENDS } from './data/dl-legends'
import { LBS, LB_TYPES, LB_LITE_TYPES, LB_CATEGORIES, LB_ATTR, LB_LIVE } from './data/lbs'
import { LB_LEGENDS } from './data/lb-legends'
import { OLS, OL_TYPES, OL_LITE_TYPES, OL_CATEGORIES, OL_ATTR } from './data/ols'
import { OL_LEGENDS } from './data/ol-legends'
import { OL_LIVE } from './lib/olLive'
import { KS, K_TYPES, K_LITE_TYPES, K_CATEGORIES, K_ATTR } from './data/ks'
import { K_LEGENDS } from './data/k-legends'
import { K_LIVE } from './lib/kLive'
import { CFB_LIVE } from './lib/cfbLive'
import { HS_LIVE } from './lib/hsLive'
import { FRANCHISE_LIVE } from './lib/franchiseLive'
import { FranchiseWait } from './components/franchise2/FranchiseCard'   // (the skeleton while the mode's file loads: FranchiseCard is on Home already)
import { ALLTIME_RATINGS, NFL_TEAMS, TEAMS } from './data/nfl-teams'
import { setLiveLock, liveLock, guardLeave } from './lib/liveLock'
import { useAuction } from './lib/auction'
import { FORFEIT_RATING } from './lib/progress'
import { LEGENDS, LEGEND_TYPES } from './data/qb-legends'
import { RB_LEGENDS } from './data/rb-legends'
import HEADSHOTS from './data/headshots.json'
import { isTester } from './lib/mimic'
import { runSimulation, getArchetype, calcOVR, runRBSimulation, calcOVRRB, getArchetypeRB, runWRSimulation, calcOVRWR, getArchetypeWR, runTESimulation, calcOVRTE, getArchetypeTE, runDBSimulation, calcOVRDB, getArchetypeDB, runDLSimulation, calcOVRDL, getArchetypeDL, runLBSimulation, calcOVRLB, getArchetypeLB, runOLSimulation, calcOVROL, getArchetypeOL, runKSimulation, calcOVRK, getArchetypeK, calcKAllProResult, HEADSHOT_BASE, nflHeadshot, calcMVPResult, calcOPOYResult, calcWROPOYResult, calcTEOPOYResult, calcDBDpoyResult, calcDLDpoyResult, calcLBDpoyResult, calcOLAllProResult } from './utils/simulation'
import { supabase, rtSupabase, apiHeaders, accountId } from './lib/supabase'
import { track } from './lib/track'
const CAREER_POS = ['qb', 'rb', 'wr', 'te', 'db', 'dl', ...(LB_LIVE ? ['lb'] : []), ...(OL_LIVE ? ['ol'] : []), ...(K_LIVE ? ['k'] : [])]   // (SPORT.nfl.positions in lib/career.js, which loads on its own)
// START IN COLLEGE is QB, WR, RB, TE, DL, LB and DB (College Football's rosters, AppCareer.jsx COLLEGE_POS): a switch on the build
// page to another position after picking it goes to the draft (it crashed CareerCollege, which has no other positions)
// a new Career's build spins today's players or the all-time ones (the pick is made as the career is: components/app/EraPick.jsx)
const careerPoolMode = cn => (cn?.pool === 'all-time' ? 'all-time' : 'classic')
const collegeStartFor = (cn, pos) => CFB_LIVE && cn.start === 'college' && ['qb', 'wr', 'rb', 'te', 'dl', 'lb', 'db'].includes(pos)
// HIGH SCHOOL (owner 12-18), the start before college: the same positions, and his school named on the form (cn.hs)
const hsStartFor = (cn, pos) => HS_LIVE && CFB_LIVE && cn.start === 'hs' && !!cn.hs && ['qb', 'wr', 'rb', 'te', 'dl', 'lb', 'db'].includes(pos)
import { blockReason, buildSig, markPlayed } from './lib/saveGuard'
import { readLive, startLive, bookLive, clearLive } from './lib/seasonLive'
import { buildPageAtLoad, markBuildPage } from './lib/buildSave'
import { saveSeason, saveSalary } from './lib/submit'
import CustomRatingsModal from './components/CustomRatingsModal'
import SiteFooter from './components/SiteFooter'
import SiteFeatures from './components/SiteFeatures'
import { IS_APP, APP_LOOK } from './lib/platform'
import { useClassicSpin } from './lib/classicSpin'   // Classic Home: the classic spin screen (lib/classicSpin.js)
import { restorePro } from './lib/webCheckout'
import AdConsentPrompt from './components/AdConsentPrompt'   // RELEVANT ADS on the classic look's Home (AppHomeSwitch has it on today's)
import AppHome from './components/app/AppHomeSwitch'   // today's Home, or the classic one (Settings → Classic Home)
import { finishDiscordSignIn, getUsername } from './lib/discord'
import { dailyState, setDailySpins, forfeitDaily } from './lib/progress'
import { LiveLeaveButton } from './components/app/LiveLeave'
import { FlipEdge, BuildComplete, useFlip, StackEdge, StackSeam, useDropMode, useDropSheet, DropBar, DropSheet } from './components/app/AppBuildTray'
import { loadSquad, saveSquad, clearSquad, syncSquadFromCloud, nextToBuild, fillSlot, afterBuilding } from './lib/squad'
import { setSandboxGate, sandboxItemFor, sandboxLocked, clearSandboxHint } from './components/app/AppSandbox'
import { routePage, pageAtLoad, onRoutePop, atRoot } from './lib/routes'
import { rootGen, goSport } from './lib/sportSwitch'

const _dd = arr => { const s = new Set(); return arr.filter(p => { const k = `${p.name}|${p.team}`; if (s.has(k)) return false; s.add(k); return true }) }
const _bt = (a, b) => a.team.localeCompare(b.team) || a.name.localeCompare(b.name)
// Salary Cap seasons by position (QBSalaryCap.jsx Change Position): the same season,
// award and trait list a normal build of that position plays
const SAL_SEASON = {
  qb: { sim: (b, t) => runSimulation(b, TYPES, t, false), award: calcMVPResult, awardName: 'MVP' },
  rb: { sim: (b, t) => runRBSimulation(b, RB_TYPES, t, false), award: calcOPOYResult, awardName: 'OPOY' },
  wr: { sim: (b, t) => runWRSimulation(b, WR_TYPES, t, false), award: calcWROPOYResult, awardName: 'OPOY' },
  te: { sim: (b, t) => runTESimulation(b, TE_TYPES, t, false), award: calcTEOPOYResult, awardName: 'OPOY' },
  db: { sim: (b, t) => runDBSimulation(b, t, false), award: calcDBDpoyResult, awardName: 'DPOY' },
  dl: { sim: (b, t) => runDLSimulation(b, t, false), award: calcDLDpoyResult, awardName: 'DPOY' },
  ol: { sim: (b, t) => runOLSimulation(b, t, false), award: calcOLAllProResult, awardName: 'All-Pro' },   // offered only when OL_LIVE (FB_SAL_POS)
}
// Custom Ratings pools: current players and legends kept apart so the modal's
// Current / All-Time toggle can show one or the other (OL has no legends)
const CUSTOM_POOLS = {
  qb: { current: _dd(QBS).sort(_bt), legends: _dd(LEGENDS).sort(_bt) },
  rb: { current: _dd(RBS).sort(_bt), legends: _dd(RB_LEGENDS).sort(_bt) },
  wr: { current: _dd(WRS).sort(_bt), legends: _dd(WR_LEGENDS).sort(_bt) },
  te: { current: _dd(TES).sort(_bt), legends: _dd(TE_LEGENDS).sort(_bt) },
  db: { current: _dd(DBS).sort(_bt), legends: _dd(DB_LEGENDS).sort(_bt) },
  dl: { current: _dd(DLS).sort(_bt), legends: _dd(DL_LEGENDS).sort(_bt) },
  lb: { current: _dd(LBS).sort(_bt), legends: _dd(LB_LEGENDS).sort(_bt) },
  ol: { current: _dd(OLS).sort(_bt), legends: _dd(OL_LEGENDS).sort(_bt) },
  k: { current: _dd(KS).sort(_bt), legends: _dd(K_LEGENDS).sort(_bt) },
}

function hideVideoAds() {
  const sel = '[id*="floating_video"],[class*="floating_video"],[id^="pw-oop-video"],[id^="pw-oop-interstitial"],[id*="interstitial"],[class*="interstitial"]'
  document.querySelectorAll(sel).forEach(el => el.style.setProperty('display', 'none', 'important'))
  document.querySelectorAll('div[id^="pw-"]').forEach(el => {
    const id = el.id.toLowerCase()
    if (id.includes('corner')) return // the corner video is requested on purpose (lib/ads.js)
    if (id.includes('video') || id.includes('interstitial')) el.style.setProperty('display', 'none', 'important')
  })
}

const RAMP_AD_UNITS = ['bottom_rail', 'corner_ad_video', 'left_rail', 'standard_iab', 'standard_iab_cntr1', 'video_bottom_rail']
const RAMP_FORCE_OFF = RAMP_AD_UNITS.map(unit => ({ unit, force: 'off' }))

function enableAdFreeMode() {
  document.documentElement.classList.add('ads-hidden')
  // (once a visit: each game's file asks for it as it loads, and a sport switch can bring in all four)
  if (window.__bapAdFreeOn) return
  window.__bapAdFreeOn = true
  window.ramp = window.ramp || {}
  window.ramp.forceUnits = RAMP_FORCE_OFF
  window.ramp.que = window.ramp.que || []
  window.ramp.que.push(() => {
    window.ramp.forceUnits = RAMP_FORCE_OFF
    try { window.ramp.destroyUnits('all') } catch {}
  })
  const hide = () => {
    document.querySelectorAll('[id^="pw-"],[id^="ramp-"],[class^="pw-"],[id^="adBanner"],[id*="bottom_rail"],[class*="bottom_rail"],[id*="video-bottom"],[class*="video-bottom"]').forEach(el => {
      el.style.setProperty('display', 'none', 'important')
    })
  }
  hide()
  const obs = new MutationObserver(hide)
  obs.observe(document.body, { childList: true, subtree: true })
}

// Early call — fires before Ramp initializes so forceUnits takes effect
// The app has no web ads (Ramp does not serve in-app), so it always runs ad-free here.
try { if (IS_APP || localStorage.getItem('bap_subscribed') === '1' || localStorage.getItem('bap_ads_off') === '1') enableAdFreeMode() } catch {}

// A season that was running when the app last closed (a reload, a killed app) never got
// booked: its build counts as played, so simulating it again saves nothing and pays nothing
// Starters Only comes back after a reload only with its own plain Sandbox build (never a Daily, Career, Squad or Compete one)
const startersSaved = () => {
  try { return _saved?.starters === true && !_saved.daily && !_saved.tk && (_saved.gameMode === 'classic' || _saved.gameMode === 'all-time') && localStorage.getItem('bap_custom_mode') === '1' } catch { return false }
}
const SEASON_PENDING = 'bap_season_pending'
// A season in progress kept on the device (lib/seasonLive.js): the saved build's own season picks back up after a
// reload, on CONTINUE. One that isn't the saved build's any more was left behind: played, as a reload always made it
// the build page each kind of saved build is made on (bap_progress tk)
const BUILD_PAGE_OF = { squad: 'squad-build', career: 'career-build', franchise: 'franchise-build', drive: 'drive-build' }
// What the address and the device say as the game opens: read when the page loads, and again whenever a sport switch
// mounts this game afresh (lib/sportSwitch.js rootGen), as the reload it replaced would have
let _sharedData, _want, _isPatch, _isPrivacy, _isTerms, _isProfile, _isAbout, _isDepthChart, _isWiki, _openAt, _resumeOk, _goHome, _saved, _live, _resumeAt
let bootAt = -1
function readBoot() {
  if (bootAt === rootGen()) return
  bootAt = rootGen()
  // Detect shared build at module load time — before any React rendering
  _sharedData = null
  try {
    const _enc = new URLSearchParams(window.location.search).get('b')
    if (_enc) _sharedData = decodeBuild(_enc)
  } catch {}

  // the page the address names (lib/routes.js): /home, /ranks, /career… (the old /simulate, /leaderboard, /salary too)
  _want = pageAtLoad('nfl')
  _isPrivacy = _want === 'privacy'
  _isPatch   = !_sharedData && _want === 'patch-notes'
  _isTerms   = _want === 'terms'
  _isProfile = !_sharedData && _want === 'profile'
  _isAbout   = !_sharedData && _want === 'about'
  _isDepthChart = !_sharedData && _want === 'depth-chart'
  _isWiki     = !_sharedData && _want === 'wiki'   // /wiki and /wiki/<page>; the wiki routes its own pages
  // the other pages a refresh can open straight from the address (the build pages come back through lib/buildSave.js;
  // a season, a 1v1, Salary Cap's board need what the reload lost or start over: Salary Cap opens a fresh board below)
  _openAt = !_sharedData && ['leaderboard', 'auction', 'career-intro', 'squad'].includes(_want) ? _want
    : !_sharedData && _want === 'career' && APP_LOOK ? 'career'
    : !_sharedData && _want === 'cfb' && CFB_LIVE ? 'cfb'
    : !_sharedData && _want === 'franchise' && FRANCHISE_LIVE ? 'franchise'
    : !_sharedData && _want === 'final-drive' ? 'final-drive' : null
  // the build the tab was on comes back on the bare address or its own (/build, /career/spin…); any other address opens
  // what it names, or Home
  _resumeOk = atRoot('nfl') || ['game', 'squad-build', 'career-build', 'franchise-build', 'drive-build'].includes(_want)

  // App: switching sport from Home lands on Home (the build in progress waits for PLAY)
  _goHome = (() => { try { const v = sessionStorage.getItem('bap_go_home') === '1'; sessionStorage.removeItem('bap_go_home'); return v } catch { return false } })()

  _saved = (() => {
    if (_sharedData || _isPrivacy || _isAbout || _isProfile || _isDepthChart || _isWiki) return null
    try {
      const p = JSON.parse(localStorage.getItem('bap_progress'))
      // OL is Coming Soon — don't drop anyone back into an in-progress OL build
      return (p?.position === 'ol' && !OL_LIVE) || p?.tk === 'compete' ? null : p   // OL waits on OL_LIVE (lib/olLive.js)
    } catch { return null }
  })()

  _live = (() => {
    const v = readLive()
    if (!v) return null
    const mine = !!_saved && !_saved.tk && !v.tk && v.mode === _saved.gameMode && v.pos === (_saved.position ?? 'qb')
      && Array.isArray(v.types) && buildSig(v.mode, _saved.build, v.types) === v.sig
    if (mine) return v
    if (!v.booked) markPlayed(v.sig)
    clearLive()
    return null
  })()
  // a season simulated but never booked: played (no second run at a season by reloading), unless it's the one that picks back up
  try { const s = localStorage.getItem(SEASON_PENDING); if (s && !(_live && !_live.booked && _live.sig === s)) { markPlayed(s); localStorage.removeItem(SEASON_PENDING) } } catch {}
  // A reload (or iPhone Safari bringing back a tab it threw away) on the build page lands back on it, the build as it was
  // (lib/buildSave.js). Opening the site fresh still lands on Home, the build on its CONTINUE card
  _resumeAt = (() => {
    if (!_saved?.gameMode || _saved.gameMode === 'salarycap' || _goHome || _live) return null
    const want = _saved.tk ? BUILD_PAGE_OF[_saved.tk] : 'game'
    // (a Daily build only on its own day: an old one waits on Home as it always did)
    return want && buildPageAtLoad('nfl') === want && (want !== 'franchise-build' || FRANCHISE_LIVE) && (!_saved.daily || _saved.daily.key === dailyState().key) ? want : null
  })()
}

export default function App() {
  readBoot()
  const [page, setPage]               = useState(_sharedData ? 'shared' : _isPatch ? 'patch-notes' : _isPrivacy ? 'privacy' : _isTerms ? 'terms' : _isProfile ? 'profile' : _isAbout ? 'about' : _isDepthChart ? 'depth-chart' : _isWiki ? 'wiki' : _openAt ?? (!_resumeOk ? 'splash' : _resumeAt ?? (CFB_LIVE && !_sharedData && buildPageAtLoad('nfl') === 'cfb' ? 'cfb' : !_sharedData && (IS_APP || APP_LOOK) && buildPageAtLoad('nfl') === 'career' ? 'career' : 'splash')))   // opening the app lands on the menu; a saved build waits on its Resume card (a reload on the build page goes back to it)
  const [sharedBuild]                 = useState(_sharedData?.build ?? null)
  const [sharedTypes]                 = useState(_sharedData?.types ?? null)
  const [gameMode, setGameMode]         = useState(_saved?.gameMode ?? null)
  const [position, setPosition]         = useState(_saved?.position ?? 'qb')
  const [build, setBuild]               = useState(_saved?.build ?? {})
  const [activeDrag, setActiveDrag]     = useState(null)
  const [activeCategory, setActiveCategory] = useState('physical')
  const [simResult, setSimResult]       = useState(_live ? (_live.booked ? _live.final : _live.base) : null)
  const [simReplaying, setSimReplaying] = useState(false)
  const [spinResetKey, setSpinResetKey] = useState(0)
  const [gameKey, setGameKey]           = useState(0)
  const [mobileView, setMobileView]     = useState('spin')
  const [user, setUser]                 = useState(null)
  // Signing out while on the profile page: go Home, never fall through to whatever page sits under it
  const hadUserRef = useRef(false)
  useLayoutEffect(() => {
    if (user) { hadUserRef.current = true; return }
    if (hadUserRef.current && page === 'profile') {
      setPage('splash')
    }
  }, [user, page])
  const [showAuth, setShowAuth]         = useState(false)
  const [showTeamPicker, setShowTeamPicker] = useState(false)
  // App: today's Daily Challenge run ({ key, pos, mode, seed }) — same seeded spins for everyone
  const [squad, setSquad] = useState(null)               // App: SQUAD BUILDER (lib/squad.js)
  const [dailyRun, setDailyRun] = useState(() => ((IS_APP || APP_LOOK) && _saved?.daily?.key === dailyState().key ? _saved.daily : null))
  const [savedSpinResult, setSavedSpinResult] = useState(() => {
    try { const r = JSON.parse(localStorage.getItem('bap_spin_result')); return r?.starters && !startersSaved() ? null : r } catch { return null }
  })
  const [spinPhase, setSpinPhase] = useState('idle')
  const [adsDisabled, setAdsDisabled] = useState(IS_APP)
  const [isSubscribed, setIsSubscribed] = useState(() => {
    try { return localStorage.getItem('bap_subscribed') === '1' } catch { return false }
  })
  const [isCustomMode, setIsCustomMode] = useState(() => {
    try { return localStorage.getItem('bap_custom_mode') === '1' } catch { return false }
  })
  const [customRatings, setCustomRatings] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bap_custom_ratings') || '{}') } catch { return {} }
  })
  // Sandbox's Starters Only, for this build. Only ever read through startersOn below
  const [startersPick, setStartersPick] = useState(startersSaved)
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [saveToast, setSaveToast] = useState(null)
  const saveToastTimer = useRef(null)

  // Versus mode state
  const [versusRoom, setVersusRoom]     = useState(null)  // { code, role, oppId, oppName, channel }
  const [oppBuild, setOppBuild]         = useState({})
  const [oppQB, setOppQB]               = useState(null)
  const [vsRecord, setVsRecord]         = useState({ wins: 0, losses: 0 })
  const [oppDisconnected, setOppDisconnected] = useState(false)
  const [vsFinalResult, setVsFinalResult] = useState(null) // host-computed, broadcast to guest
  const vsChannelReady = useRef(false)
  const lastOppPingRef = useRef(Date.now())
  const oppLeaveTimerRef = useRef(null)
  const faceoffFiredRef = useRef(false)
  // Latest build/user/position for handlers set up once (heartbeat timers, etc.)
  // that would otherwise close over stale values.
  const vsResultRef = useRef({ build: {}, user: null, position: 'qb' })
  useEffect(() => {
    vsResultRef.current = { build, user, position }
  })

  // Once sandbox is ever turned on during a build session, taint it permanently
  // until reset — prevents toggle-on → edit → toggle-off → simulate exploit.
  // The mark is saved with the build (bap_progress), so a refresh can't clear it.
  const sandboxTainted = useRef(isCustomMode || !!_saved?.sandbox || Object.values(_saved?.build ?? {}).some(c => c?.sandbox))
  useEffect(() => {
    if (isCustomMode) { sandboxTainted.current = true; clearSandboxHint() }
  }, [isCustomMode])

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

  useEffect(() => {
    hideVideoAds()
    const obs = new MutationObserver(hideVideoAds)
    obs.observe(document.body, { childList: true, subtree: true })
    const interval = setInterval(hideVideoAds, 1000)
    // Ads only need hiding briefly right after load — leaving this observer
    // running for the whole session means every DOM mutation anywhere in the
    // app (chip animations, spin reels, drag state) re-triggers two full-page
    // querySelectorAll scans. Cap it to match the interval's own 15s window.
    const stopTimer = setTimeout(() => { clearInterval(interval); obs.disconnect() }, 15000)
    return () => { obs.disconnect(); clearInterval(interval); clearTimeout(stopTimer) }
  }, [])

  // Fine-tune --ad-h to exact rail height; CSS :has() provides 48px fallback
  useEffect(() => {
    const root = document.documentElement
    let elObs = null

    function measure() {
      const el = document.querySelector('[id^="pw-oop-bottom_rail"][data-pw-status="loaded"]')
      if (!el) { root.style.removeProperty('--ad-h'); return }

      // Check if Playwire hid it via display:none (e.g. user clicked X or ad-free mode)
      // Use setProperty('0px') here specifically to suppress the CSS :has() fallback,
      // since a hidden element still matches :has() but shouldn't trigger padding.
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
          // Ad fits within tab bar's base clearance — remove inline override so
          // the CSS :has() fallback (48px) can apply for the spin button.
          root.style.removeProperty('--ad-h')
        }
      } else {
        // Not yet sized — remove so CSS :has() fallback can handle it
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
    // NOTE: this used to also watch 'style' at the body+subtree level, which
    // means ANY inline style change ANYWHERE in the app (every spin-reel/chip
    // animation frame) re-triggered a querySelector + layout-forcing
    // getBoundingClientRect() here — that's what was making the build screen
    // laggy. Style changes on the ad element itself are already covered by
    // elObs below, scoped to just that one element, so the body-wide watch
    // only needs data-pw-status (rare) plus childList (to catch the ad
    // element first appearing).
    const bodyObs = new MutationObserver(() => { attachElObs(); measure() })
    bodyObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-pw-status'] })
    return () => { bodyObs.disconnect(); if (elObs) elObs.disconnect() }
  }, [])

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', page === 'splash' ? '#080c14' : page === 'depth-chart' ? '#080c14' : page === 'wiki' ? '#ffffff' : '#080c14')
  }, [page])

  // iOS/Android app: report the page to the bottom tab bar (AppTabBar) and
  // follow its taps. No-ops on the website.
  useEffect(() => {
    if (!IS_APP && !APP_LOOK) return
    window.__bapPage = { page, sport: 'nfl' }
    window.dispatchEvent(new CustomEvent('bap:page', { detail: window.__bapPage }))
    if (['game', 'sim', 'squad', 'squad-build', 'career', 'career-build', 'franchise', 'franchise-build', 'final-drive', 'drive-build'].includes(page)) lastPlayRef.current = page
  }, [page])
  const startDailyRef = useRef(null)
  const openSquadRef = useRef(null)
  const squadRef = useRef(null); squadRef.current = squad
  const openCareerRef = useRef(null)
  const careerRef = useRef(null)
  const lastPlayRef = useRef(_saved?.tk ? BUILD_PAGE_OF[_saved.tk] ?? null : null)   // the last mode page, so PLAY goes back to what you were doing (after a reload: the saved build's own page)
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
        if (page === 'game' || page === 'sim' || page === 'salarycap' || page === 'squad' || page === 'squad-build' || page === 'career' || page === 'career-build' || page === 'cfb' || page === 'final-drive' || page === 'franchise' || page === 'franchise-build' || page === 'drive-build') return
        const last = lastPlayRef.current
        if (last === 'squad' && squadRef.current) setPage('squad')
        else if (last === 'squad-build' && gameMode) setPage('squad-build')
        else if (last === 'career' && careerRef.current) setPage('career')
        else if (last === 'career-build' && gameMode) setPage('career-build')
        else if (last === 'final-drive' || last === 'drive-build') setPage(last === 'drive-build' && gameMode && tkRef.current === 'drive' ? 'drive-build' : 'final-drive')
        else if (FRANCHISE_LIVE && (last === 'franchise' || last === 'franchise-build' || tkRef.current === 'franchise')) setPage(last === 'franchise-build' && gameMode ? 'franchise-build' : 'franchise')   // (a Franchise build left half done: back to the front office, which picks it up)
        else if (gameMode === 'salarycap') setPage('salarycap')   // back to the board, as basketball's does
        else if (gameMode) setPage(simResult ? 'sim' : 'game')
        else { let p = 'qb'; try { p = localStorage.getItem('lastPosition') || 'qb' } catch {}; handleStart('classic', p) }   // quick play
      } else if (String(to).startsWith('mode:')) {   // the PLAY fan: straight into Current or All-Time
        let p = 'qb'; try { p = localStorage.getItem('lastPosition') || 'qb' } catch {}
        handleStart(String(to).slice(5), p)
      } else if (to === 'leaderboard') setPage('leaderboard')
      else if (to === 'daily-challenge') startDailyRef.current?.()
      else if (to === 'squad') openSquadRef.current?.()
      else if (to === 'career') openCareerRef.current?.()
      else if (to === 'depth-chart') setPage('depth-chart')
      else if (to === 'final-drive') setPage('final-drive')
      else if (to === 'salarycap') handleStart('salarycap', 'qb')
      // signed out: the dock shows sign-in itself, since only some pages render AuthModal
      else if (to === 'profile') { if (user) setPage('profile'); else window.dispatchEvent(new CustomEvent('bap:auth')) }
      else if (to === 'about') setPage('about')
      else if (to === 'wiki') setPage('wiki')
      else if (to === 'auction' || to === 'compete') setPage('auction')   // (Compete is retired: an old link opens the auction)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('bap:nav', onNav)
    return () => window.removeEventListener('bap:nav', onNav)
  }, [page, gameMode, simResult, user])

  // The address and the ads on every page change (lib/routes.js, lib/ads.js). A layout effect, so the ads are queued
  // before the new page's own in-page units.
  useLayoutEffect(() => { routePage('nfl', page) }, [page])

  // Which mode the build belongs to (Squad Builder, Career), saved with it
  const tkRef = useRef(_saved?.tk ?? null)
  if (page === 'squad-build') tkRef.current = 'squad'
  else if (page === 'career-build') tkRef.current = 'career'
  else if (page === 'franchise-build') tkRef.current = 'franchise'
  else if (page === 'drive-build') tkRef.current = 'drive'
  else if (page === 'game') tkRef.current = null
  // (only a build this page has had: opening /wiki or a profile, which never load the save, leaves it alone)
  const progressOwned = useRef(!!_saved)
  if (gameMode) progressOwned.current = true
  // saved after every placement: a reload or a killed tab picks it back up (a Career build with its player's name,
  // slot and face; a Franchise build with the roster spot it's for). No build (gone Home, Salary Cap): nothing to keep
  useEffect(() => {
    if (!gameMode || gameMode === 'salarycap') { if (progressOwned.current) { try { localStorage.removeItem('bap_progress') } catch {} }; return }
    const tk = tkRef.current
    try { localStorage.setItem('bap_progress', JSON.stringify({ gameMode, position, build, daily: dailyRun, tk, sandbox: sandboxTainted.current || isCustomMode, starters: startersPick && isCustomMode, ...(tk === 'career' ? { cn: careerNew.current } : tk === 'franchise' && frJob.current ? { job: frJob.current } : tk === 'drive' && fdJob.current ? { job: fdJob.current } : null) })) } catch {}
  }, [build, gameMode, position, dailyRun, page, isCustomMode, startersPick])
  // this tab is on a build page (a reload comes back to it: lib/buildSave.js)
  useEffect(() => { if (page !== 'cfb') markBuildPage('nfl', page === 'career' ? 'career' : gameMode && gameMode !== 'salarycap' && (page === 'game' || page === 'squad-build' || page === 'career-build' || page === 'franchise-build' || page === 'drive-build') ? page : null) }, [page, gameMode])   // (the Career hub too: a reload there opens the career he was playing)   // (College Football marks its own)

  useEffect(() => {
    try {
      if (savedSpinResult) localStorage.setItem('bap_spin_result', JSON.stringify(savedSpinResult))
      else localStorage.removeItem('bap_spin_result')
    } catch {}
  }, [savedSpinResult])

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
      if (!u) {
        try { localStorage.removeItem('bap_subscribed') } catch {}
        try { localStorage.removeItem('bap_ads_off') } catch {}
        return
      }
      if (adFreeReturn) {
        // Poll DB until webhook confirms ads_disabled, up to 10 attempts
        let attempts = 0
        const poll = () => {
          supabase.from('accounts').select('ads_disabled,subscription_status').eq('id', u.id).single()
            .then(({ data: p }) => {
              if (p?.ads_disabled || p?.subscription_status === 'active') { setAdsDisabled(true); enableAdFreeMode() }
              if (p?.ads_disabled) { try { localStorage.setItem('bap_ads_off', '1') } catch {} }
              if (p?.subscription_status === 'active') { setIsSubscribed(true); try { localStorage.setItem('bap_subscribed', '1') } catch {} }
              else if (p?.ads_disabled) { /* the ad-free purchase landed */ }
              else if (++attempts < 10) setTimeout(poll, 2000)
              else {
                try { localStorage.removeItem('bap_subscribed'); localStorage.removeItem('bap_ads_off') } catch {}
                restorePro()   // 20 s and the webhook never landed: find the payment in Stripe
              }
            })
        }
        poll()
      } else {
        supabase.from('accounts').select('ads_disabled,subscription_status').eq('id', u.id).single()
          .then(({ data: p }) => {
            if (p?.ads_disabled || p?.subscription_status === 'active') { setAdsDisabled(true); enableAdFreeMode() }
            if (p?.ads_disabled) { try { localStorage.setItem('bap_ads_off', '1') } catch {} }
            else { try { localStorage.removeItem('bap_ads_off') } catch {} }
            if (p?.subscription_status === 'active') {
              setIsSubscribed(true)
              try { localStorage.setItem('bap_subscribed', '1') } catch {}
            } else {
              try { localStorage.removeItem('bap_subscribed') } catch {}
            }
          })
      }
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null)
      // Back from Discord sign-in: join the server, and pick up a Discord account's new username
      finishDiscordSignIn(session).then(u => { if (u) setUser(u) })
    })
    return () => subscription.unsubscribe()
  }, [])


  const isRB        = position === 'rb'
  const isWR        = position === 'wr'
  const isTE        = position === 'te'
  const isDB        = position === 'db'
  const isDL        = position === 'dl'
  const isLB        = position === 'lb'
  const isOL        = position === 'ol'
  const isK         = position === 'k'
  const activeTypes = isK ? (gameMode === 'lite' ? K_LITE_TYPES : K_TYPES) : isOL ? (gameMode === 'lite' ? OL_LITE_TYPES : OL_TYPES) : isDL ? (gameMode === 'lite' ? DL_LITE_TYPES : DL_TYPES) : isLB ? (gameMode === 'lite' ? LB_LITE_TYPES : LB_TYPES) : isDB ? (gameMode === 'lite' ? DB_LITE_TYPES : DB_TYPES) : isTE ? (gameMode === 'lite' ? TE_LITE_TYPES : TE_TYPES) : isWR ? (gameMode === 'lite' ? WR_LITE_TYPES : WR_TYPES) : gameMode === 'lite' ? (isRB ? RB_LITE_TYPES : LITE_TYPES) : (gameMode === 'all-time' && !isRB) ? LEGEND_TYPES : (isRB ? RB_TYPES : TYPES)
  const activePool  = isK ? (gameMode === 'all-time' ? K_LEGENDS : KS) : isOL ? (gameMode === 'all-time' ? OL_LEGENDS : OLS) : isDL ? (gameMode === 'all-time' ? DL_LEGENDS : DLS) : isLB ? (gameMode === 'all-time' ? LB_LEGENDS : LBS) : isDB ? (gameMode === 'all-time' ? DB_LEGENDS : DBS) : isTE ? (gameMode === 'all-time' ? TE_LEGENDS : TES) : isWR ? (gameMode === 'all-time' ? WR_LEGENDS : WRS) : gameMode === 'all-time' ? (isRB ? RB_LEGENDS : LEGENDS) : (isRB ? RBS : QBS)
  const isPlus      = isSubscribed

  // Tracks once per completed build (resets when the build becomes incomplete
  // again, e.g. after a reset), independent of the drag vs. tap-to-place path.
  const buildCompleteTracked = useRef(false)
  useEffect(() => {
    const complete = activeTypes.length > 0 && activeTypes.every(t => build[t])
    if (complete && !buildCompleteTracked.current) {
      buildCompleteTracked.current = true
      track('build_complete', { position, gameMode })
    } else if (!complete) {
      buildCompleteTracked.current = false
    }
  }, [build, activeTypes, position, gameMode])

  // Theme must be declared after isPlus
  useEffect(() => {
    try {
      // the new UI has no color themes (Pro opens the shop's Pro Vault instead); a theme picked before stays off
      if (!isPlus || IS_APP || APP_LOOK) { document.documentElement.removeAttribute('data-theme'); return }
      const t = localStorage.getItem('bap_theme')
      if (t && t !== 'default') document.documentElement.setAttribute('data-theme', t)
      else document.documentElement.removeAttribute('data-theme')
    } catch {}
  }, [isPlus])
  // App: the shop reads Pro from storage; tell it when that changes
  useEffect(() => { if (IS_APP || APP_LOOK) window.dispatchEvent(new CustomEvent('bap:pro')) }, [isPlus])

  const customModeKey = isK ? 'k' : isOL ? 'ol' : isDL ? 'dl' : isLB ? 'lb' : isDB ? 'db' : isTE ? 'te' : isWR ? 'wr' : `${isRB ? 'rb' : 'qb'}${gameMode === 'all-time' ? '_legends' : ''}`
  const customPoolKey = isK ? 'k' : isOL ? 'ol' : isDL ? 'dl' : isLB ? 'lb' : isDB ? 'db' : isTE ? 'te' : isWR ? 'wr' : isRB ? 'rb' : 'qb'
  const displayPool = (isCustomMode && customRatings[customModeKey])
    ? activePool.map(p => {
        const override = customRatings[customModeKey][`${p.name}|${p.team}`]
        return override ? { ...p, attrs: { ...p.attrs, ...override } } : p
      })
    : activePool



  // ── FRIEND CHALLENGE (lib/challenge.js): the build page on the challenge's seeded spins, the build to the server ──
  const challengeRef = useRef(null)
  const [challengeOn, setChallengeOn] = useState(null)    // the challenge being built (its row)
  const [challengeEnd, setChallengeEnd] = useState(null)  // { row, err } after SUBMIT BUILD
  const nextSeedSpinRef = useRef(null)
  const activeDragRef = useRef(activeDrag)
  useLayoutEffect(() => { activeDragRef.current = activeDrag }, [activeDrag])

  // ── TRAIT AUCTION (lib/auction.js): its own online mode, locked in while it's on ──
  // (one queue for football: the room draws QB, RB or WR, owner 11-26)
  const au = useAuction({ enabled: IS_APP || APP_LOOK, user, sport: 'nfl' })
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

  const handleStart = useCallback((mode, pos = 'qb') => {
    leaveLive()
    challengeRef.current = null; setChallengeOn(null)   // (a friend challenge's build ends with any other start)
    // Salary Cap (QB): its own page picks the build from the day's grid
    if (mode === 'salarycap') {
      setPosition('qb'); setGameMode('salarycap'); setBuild({}); setSimResult(null); setDailyRun(null)
      setPage('salarycap'); window.scrollTo(0, 0)
      track('mode_selected', { position: 'qb', gameMode: 'salarycap' })
      return
    }
    setPosition(pos)
    const isRBMode = pos === 'rb'
    const isWRMode = pos === 'wr'
    const isTEMode = pos === 'te'
    const isDBMode = pos === 'db'
    const isDLMode = pos === 'dl'
    const isLBMode = pos === 'lb'
    const isOLMode = pos === 'ol'
    const isKMode = pos === 'k'
    const types = isKMode ? (mode === 'lite' ? K_LITE_TYPES : K_TYPES) : isOLMode ? (mode === 'lite' ? OL_LITE_TYPES : OL_TYPES) : isDLMode ? (mode === 'lite' ? DL_LITE_TYPES : DL_TYPES) : isLBMode ? (mode === 'lite' ? LB_LITE_TYPES : LB_TYPES) : isDBMode ? (mode === 'lite' ? DB_LITE_TYPES : DB_TYPES) : isTEMode ? (mode === 'lite' ? TE_LITE_TYPES : TE_TYPES) : isWRMode ? (mode === 'lite' ? WR_LITE_TYPES : WR_TYPES) : mode === 'lite' ? (isRBMode ? RB_LITE_TYPES : LITE_TYPES) : (isRBMode ? RB_TYPES : TYPES)
    setGameMode(mode)
    setBuild(Object.fromEntries(types.map(t => [t, null])))
    setActiveCategory('physical')
    setSavedSpinResult(null)
    setDailyRun(null)
    if (IS_APP || APP_LOOK) {   // a finished game is kept around (Home → resume), so clear it
      setSimResult(null)
      setMobileView('spin')
    }
    // a new build's reels start empty everywhere (owner 12-02: on the website a two-way build's corner page kept the
    // receiver last spun on the reels, and his chips went in with no DB ratings)
    setSpinResetKey(k => k + 1)
    setGameKey(k => k + 1)
    sandboxTainted.current = isCustomMode
    setStartersPick(false)   // a new build starts without it
    setPage('game')
    track('mode_selected', { position: pos, gameMode: mode })
    window.scrollTo(0, 0)
  }, [isCustomMode])

  // 2 Minute Drill's test FILL (owner 11-30): every empty slot filled at once from today's QBs, for testing the drive
  // fast. Testers only (dev, the demo account) or ?fill on the address
  const showDriveFill = isTester(user) || (typeof window !== 'undefined' && /[?&]fill\b/.test(window.location.search))   // (back 12-14, owner: "add fill button back for 2m drill")
  const driveFill = useCallback(() => {
    const pool = QBS.filter(q => q.attrs)
    setBuild(prev => {
      const next = { ...prev }
      for (const type of activeTypes) {
        if (next[type]) continue
        const q = pool[Math.floor(Math.random() * pool.length)]
        const hsKey = q.headshot ?? HEADSHOTS[q.name]
        next[type] = {
          type, val: q.attrs[type] ?? 5, qb: q.short, qbFull: q.name, teamColor: q.color, teamColor2: q.color2,
          skinColor: q.skin, number: q.number, team: q.team, captain: q.captain ?? false,
          photo: hsKey ? `${HEADSHOT_BASE}/${hsKey}.webp` : null, height: q.height ?? null, weight: q.weight ?? null, attrs: q.attrs,
        }
      }
      return next
    })
  }, [activeTypes])
  const handleDrop = useCallback((type) => {
    const drag = activeDragRef.current
    if (!drag) return
    setBuild(prev => ({ ...prev, [drag.type]: drag }))
    setActiveDrag(null)
    setSpinResetKey(k => k + 1)
  }, [])


  // Bumps the lifetime award counter on `accounts`. Called once the season it
  // was won in has saved. (All-Pro has no counter — it's counted from the
  // season_award tag, like Daily's per-day award counts.)
  const recordAward = useCallback(async (isAllTime, awardType) => {
    if (!user || !supabase || awardType === 'allpro') return
    const col = awardType === 'opoy'
      ? (isAllTime ? 'alltime_opoys' : 'classic_opoys')
      : awardType === 'dpoy'
        ? (isAllTime ? 'alltime_dpoys' : 'classic_dpoys')
        : (isAllTime ? 'alltime_mvps'  : 'classic_mvps')
    // Read only this award's column, so one missing column can't take every
    // other award's counter down with it.
    const { data, error: readError } = await supabase.from('accounts').select(col).eq('id', user.id).maybeSingle()
    if (readError) { console.error('[award] failed to read award count:', readError); return }
    const current = data?.[col] ?? 0
    const q = data
      ? supabase.from('accounts').update({ [col]: current + 1 }).eq('id', user.id)
      : supabase.from('accounts').insert({ id: user.id, [col]: 1 })
    q.then(({ error }) => { if (error) console.error('[award] failed to save award:', error) })
  }, [user])

  // Daily Challenge: no resets until the run has been simulated
  const dailyLocked = !!dailyRun && !dailyState().done
  const dailyLockedRef = useRef(dailyLocked)
  dailyLockedRef.current = dailyLocked
  // The Daily Challenge plays like an online mode: one run, locked in. Leaving
  // (dock, More, back, reload) asks first, and ends the day with no score.
  const dailyLive = (IS_APP || APP_LOOK) && dailyLocked && (page === 'game' || page === 'sim')
  useEffect(() => {
    if (!dailyLive) return
    setLiveLock({
      title: 'Leave the Daily Challenge?',
      body: 'One run a day. Leave now and today\'s challenge is over: no score on the board, and you can\'t play it again until tomorrow.',
      forfeit: () => { forfeitDaily(); setDailyRun(null); setGameMode(null); setBuild({}); setSimResult(null); try { localStorage.removeItem('bap_progress') } catch {} },
    })
    return () => setLiveLock(null)
  }, [dailyLive]) // eslint-disable-line react-hooks/exhaustive-deps

  // App: Spin and Build are two sides of one card — swipe to flip, and the
  // last pick flips it to Build (drag-and-drop included)
  // Phones (app and website): the player is the screen and the spin drops down over it
  // Classic Home on (Settings): the classic spin screen, the website's tabbed one everywhere (lib/classicSpin.js)
  const classicSpin = useClassicSpin((page === 'game' || page === 'versus-game' || page === 'squad-build' || page === 'career-build' || page === 'franchise-build' || page === 'drive-build'))
  const drop = useDropMode((IS_APP || APP_LOOK) && !classicSpin && (page === 'game' || page === 'versus-game' || page === 'squad-build' || page === 'career-build' || page === 'franchise-build' || page === 'drive-build'))
  const [dropOpen, setDropOpen] = useDropSheet(drop, build, activeTypes, spinResetKey)
  const flip = useFlip(IS_APP && !classicSpin && !drop && (page === 'game' || page === 'versus-game' || page === 'squad-build' || page === 'career-build' || page === 'franchise-build' || page === 'drive-build'), mobileView, setMobileView)
  const buildComplete = activeTypes.length > 0 && activeTypes.every(t => build[t])
  useEffect(() => { if (IS_APP && !classicSpin && buildComplete && (page === 'game' || page === 'squad-build' || page === 'career-build' || page === 'franchise-build' || page === 'drive-build')) flip('build') }, [buildComplete]) // eslint-disable-line react-hooks/exhaustive-deps
  // (the build-complete hit: BuildComplete plays it, the website's quick one too)

  // ── SQUAD BUILDER (app): one squad per account; its players are built on the build page ──
  // (the account's squad from the cloud comes in a moment later: lib/squadCloud.js)
  useEffect(() => {
    if (!(IS_APP || APP_LOOK)) return
    setSquad(loadSquad('nfl', user?.id))
    let live = true
    if (user?.id) syncSquadFromCloud('nfl', user.id).then(sq => { if (live) setSquad(sq) })
    return () => { live = false }
  }, [user?.id])
  // every change is saved; null starts over (one squad at a time)
  const putSquad = useCallback(sq => { setSquad(sq); if (sq) saveSquad(sq); else clearSquad('nfl', user?.id) }, [user?.id])
  const openSquad = useCallback(() => { setPage('squad'); window.scrollTo({ top: 0, behavior: 'instant' }) }, [])
  // the squad's next player to build, on the normal build page (sandbox left on from the
  // plain modes doesn't carry in unless Squad Builder's Sandbox is unlocked: the switch goes off)
  // the slot on the build page right now (Home and back resumes it; after a reload the saved build is it)
  const squadBuilding = useRef(_saved?.tk === 'squad' ? 'saved' : null)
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
  // ── CAREER (app): one saved career per account; a fresh build starts one ──
  // (undefined: not read yet; null: none)
  const [career, setCareer] = useState(undefined)
  careerRef.current = career
  const pageRef = useRef(page); pageRef.current = page
  // the account his careers are saved under: the stored session's, before (or without) the network giving `user` back
  const careerUid = accountId(user)
  useEffect(() => {
    if (!IS_APP && !APP_LOOK) return
    // (the career code loads on its own: it's big, and the first screen doesn't wait for it)
    let off = false
    import('./lib/career').then(({ loadCareer, syncCareerFromCloud, lastCareerSlot }) => {
      if (off) return
      // the career he played last (Home's card, and the hub after a reload), never swapped for another under the open hub
      const slot = lastCareerSlot('nfl', careerUid)
      const busy = () => pageRef.current === 'career' && !!careerRef.current
      const land = c => { if (off || busy()) return; setCareer(c ?? null); if (!c && pageRef.current === 'career') setPage('splash') }
      if (!careerUid) { land(loadCareer('nfl', null, slot)); return }
      // signed in: the cloud copy (or a guest career moving onto the account). Home shows the device's copy meanwhile;
      // a reload into the hub waits for the merge, so it never opens on a copy the cloud then replaces
      if (pageRef.current !== 'career') setCareer(loadCareer('nfl', careerUid, slot))
      syncCareerFromCloud('nfl', careerUid, slot).then(land)
    })
    return () => { off = true }
  }, [careerUid])
  const startCareerBuild = useCallback(pos => {
    const p = CAREER_POS.includes(pos) ? pos : 'qb'
    // (an old era's league starts loading now, so it's in by the time the build is done)
    if (careerNew.current?.era && careerNew.current.era !== 'now') import('./lib/career').then(m => m.ensureEra('nfl', careerNew.current.era), () => {})
    handleStart(careerPoolMode(careerNew.current), p); setPage('career-build')   // (his build's wheel: today's players or the all-time ones, picked on the way in)
  }, [handleStart])
  // Career opens on its home: the three save slots (CareerIntro)
  const careerNew = useRef((_saved?.tk === 'career' && _saved.cn) || { slot: 0, name: null })   // (a reload in the middle of the build: its player, from the save; its era and its wheel's pool with him)
  const openCareer = useCallback(() => {
    setPage('career-intro')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  openCareerRef.current = openCareer
  const enterDraft = useCallback(async () => {
    // two-way (WR/DB, lib/twoWay.js): the receiver built, the corner's page next, his four carried ratings already in
    // their slots; the corner built, the two make one card
    const cn = careerNew.current, tw = await import('./lib/twoWay')
    if (cn.twoWay && position === 'wr') {
      careerNew.current = { ...cn, wrBuild: build }
      handleStart(careerPoolMode(cn), 'db'); setPage('career-build'); setBuild(tw.carriedDbBuild(build))
      return
    }
    const two = !!cn.twoWay && position === 'db' && !!cn.wrBuild
    const pos = two ? 'wr' : position, b = two ? tw.unionBuild(cn.wrBuild, build) : build
    const { newCareer, saveCareer, ensureEra, eraReady } = await import('./lib/career')
    // an old era's league is its own download (lib/era.js): the hub's waiting screen while it comes in; if it won't,
    // back on the finished build with a line saying so, nothing lost
    const era = careerNew.current.era ?? 'now'
    if (!eraReady('nfl', era)) {
      const was = careerRef.current
      setCareer(undefined); setPage('career')
      await ensureEra('nfl', era)
      if (!eraReady('nfl', era)) {
        setCareer(was ?? null); setPage('career-build')
        import('./lib/progress').then(m => m.toastNow({ kind: 'xp', title: 'THAT ERA DID NOT LOAD', sub: 'Check the connection and try again', ms: 4200 }), () => {})
        return
      }
    }
    const owner = getUsername(user) || 'Guest'
    const c = { ...newCareer({ sport: 'nfl', uid: careerUid, pos, build: b, name: careerNew.current.name || owner, slot: careerNew.current.slot, owner, games: careerNew.current.games, start: hsStartFor(careerNew.current, pos) ? 'hs' : collegeStartFor(careerNew.current, pos) ? 'college' : 'draft', ...(hsStartFor(careerNew.current, pos) ? { hs: careerNew.current.hs } : null), twoWay: two, era: careerNew.current.era ?? 'now' }), sandbox: !!isCustomMode, ...(careerNew.current.face ? { face: careerNew.current.face } : null), ...(careerNew.current.number != null ? { number: careerNew.current.number } : null) }
    saveCareer(c); setCareer(c); setGameMode(null); setBuild({}); setPage('career')
    try { localStorage.removeItem('bap_progress') } catch {}   // the build is the career's now: a reload lands on Home, not the build page
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [user, careerUid, position, build, isCustomMode, handleStart])

  // A Squad Builder build is done: into its slot, then the next one (or the team)
  const squadNext = useCallback(() => {
    const sq = squadRef.current, slot = nextToBuild(sq)
    if (!slot) { setPage('squad'); return }
    if (slot.pos !== position) { startSquadBuild(slot); return }
    const filled = fillSlot(sq, slot.id, build, activeTypes, isCustomMode || sandboxTainted.current)
    const next = nextToBuild(filled)
    // the last build of a squad with no team yet: the team pick opens right here, over the build,
    // the way Simulate Season's does (the squad screen comes after it)
    if (!next && !filled.team) { putSquad({ ...filled, phase: 'team' }); setSquadPick(true); return }
    putSquad(next ? filled : { ...filled, phase: afterBuilding(filled) })
    if (next) startSquadBuild(next)
    else { squadBuilding.current = null; setGameMode(null); setBuild({}); setPage('squad'); try { localStorage.removeItem('bap_progress') } catch {} }   // the builds are the squad's now
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [position, build, activeTypes, isCustomMode, putSquad, startSquadBuild])
  const [squadPick, setSquadPick] = useState(false)
  const squadPicked = useCallback(t => {
    setSquadPick(false)
    putSquad({ ...squadRef.current, team: t.short, phase: 'ready' })
    squadBuilding.current = null; setGameMode(null); setBuild({}); setPage('squad'); try { localStorage.removeItem('bap_progress') } catch {}
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [putSquad])
  const squadLeft = squad ? squad.slots.filter(s => !s.build).length : 0

  // ── FRANCHISE (lib/franchiseLive.js): the players a new franchise builds are built here, on the normal build
  // page, one roster spot at a time, like Squad Builder's. The mode asks for a spot (onBuild); the finished build
  // goes back to it (frBuilt) and the mode keeps it: nothing of a franchise is held here.
  //   job: { id, pos, n, of }   the spot's id in the mode's setup, its position, and "player n of of" for the bar
  const frJob = useRef((_saved?.tk === 'franchise' && _saved.job) || null)   // (a reload in the middle of the build: its spot, from the save)
  const [frBuilt, setFrBuilt] = useState(null)
  const openFranchise = useCallback(() => { setPage('franchise'); window.scrollTo({ top: 0, behavior: 'instant' }); track('mode_selected', { position: null, gameMode: 'franchise' }) }, [])
  const startFranchiseBuild = useCallback(job => {
    // (the same spot, left half built for Home or the setup: its build is still on the page)
    const same = frJob.current?.id === job.id && gameMode === 'classic' && position === job.pos && tkRef.current === 'franchise'
    if (!same) handleStart('classic', job.pos)
    frJob.current = job
    // (the franchise's Sandbox on, and the unlock owned: the build page opens in Sandbox, ratings editable)
    const sbOn = !!job.sandbox && !sandboxLocked('franchise-build')
    if (sbOn && !isCustomMode) { try { localStorage.setItem('bap_custom_mode', '1') } catch {} setIsCustomMode(true) }
    if (!same || sandboxLocked('franchise-build')) sandboxTainted.current = (isCustomMode || sbOn) && !sandboxLocked('franchise-build')
    setPage('franchise-build')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [handleStart, gameMode, position, isCustomMode])
  const franchiseBuilt = useCallback(() => {
    // (a Sandbox build makes the franchise a Sandbox one: FranchiseMode.jsx)
    setFrBuilt({ ...(frJob.current ?? {}), pos: position, build, types: activeTypes, sandbox: !!(isCustomMode || sandboxTainted.current || activeTypes.some(t => build?.[t]?.sandbox)) })
    frJob.current = null; setGameMode(null); setBuild({}); setSavedSpinResult(null); setPage('franchise')
    try { localStorage.removeItem('bap_progress') } catch {}   // the build is the franchise's now
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [position, build, activeTypes, isCustomMode])
  // back to the setup without finishing: the build stays on the page for the same spot
  const franchiseBack = useCallback(() => { setPage('franchise'); window.scrollTo({ top: 0, behavior: 'instant' }) }, [])

  // ── FINAL DRIVE (components/finalDrive): the QB for a drive is built here, on the normal QB build page, and handed
  // back to the mode (fdBuilt), the way Franchise's players are.  job: { mode: 'daily' }
  const fdJob = useRef((_saved?.tk === 'drive' && _saved.job) || null)
  const [fdBuilt, setFdBuilt] = useState(null)
  const openFinalDrive = useCallback(() => { setPage('final-drive'); window.scrollTo({ top: 0, behavior: 'instant' }); track('mode_selected', { position: 'qb', gameMode: 'final-drive' }) }, [])
  const startDriveBuild = useCallback(job => {
    // (a real QB build: no Sandbox ratings, as on the Daily)
    try { localStorage.setItem('bap_custom_mode', '0') } catch {}
    setIsCustomMode(false)
    handleStart('classic', 'qb')
    fdJob.current = job
    sandboxTainted.current = false
    setPage('drive-build')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [handleStart])
  const driveBuilt = useCallback(() => {
    setFdBuilt({ job: fdJob.current ?? { mode: 'daily' }, build, types: activeTypes })
    fdJob.current = null; setGameMode(null); setBuild({}); setSavedSpinResult(null); setPage('final-drive')
    try { localStorage.removeItem('bap_progress') } catch {}   // the QB is the drive's now
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [build, activeTypes])
  const driveBack = useCallback(() => { setPage('final-drive'); window.scrollTo({ top: 0, behavior: 'instant' }) }, [])


  const startDaily = useCallback(() => {
    const dc = dailyState()
    if (dc.sport === 'bucket') { goSport('bucket', { query: 'daily=1' }); return }   // a basketball day
    if (dc.done) { window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'daily' })); return }
    if (dailyRun?.key === dc.key && gameMode) { setPage(simResult ? 'sim' : 'game'); return }
    try { localStorage.setItem('lastPosition', dc.pos) } catch {}
    // Same spins for everyone, so custom ratings are off for the run (on, they'd also stop it counting)
    try { localStorage.setItem('bap_custom_mode', '0') } catch {}
    setIsCustomMode(false)
    handleStart(dc.mode, dc.pos)
    sandboxTainted.current = false
    setDailyRun({ key: dc.key, pos: dc.pos, mode: dc.mode, seed: dc.seed })
  }, [dailyRun, gameMode, simResult, handleStart])
  startDailyRef.current = startDaily
  openSquadRef.current = openSquad

  // Opened from Build-A-Bucket's Daily screen (/?daily=1)
  useEffect(() => {
    if ((!IS_APP && !APP_LOOK) || !new URLSearchParams(window.location.search).has('daily')) return
    window.history.replaceState({}, '', window.location.pathname)
    startDaily()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleReset = useCallback(() => {
    if (dailyLockedRef.current) return
    leaveLive()
    setDailyRun(null)
    setVersusRoom(prev => {
      if (prev) { recordVsForfeiture(); cleanupVersusChannel(prev.channel) }
      return null
    })
    setBuild(Object.fromEntries(activeTypes.map(t => [t, null])))
    setSimResult(null)
    setSimReplaying(false)
    setActiveDrag(null)
    setSpinResetKey(k => k + 1)
    setGameKey(k => k + 1)
    setSavedSpinResult(null)
    sandboxTainted.current = isCustomMode
    setMobileView('spin')
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' })
  }, [activeTypes, isCustomMode])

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

  const handleSimulate = useCallback(() => {
    const isReplay = !!simResult
    if (isReplay) {
      setSimReplaying(true)
      setPage('sim')
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    setShowTeamPicker(true)
  }, [simResult])

  const handleSandboxToggle = useCallback((on) => {
    try { localStorage.setItem('bap_custom_mode', on ? '1' : '0') } catch {}
    setIsCustomMode(on)
  }, [])
  // a Career or Squad Builder build whose Sandbox isn't unlocked: sandbox from the plain modes doesn't carry in
  useEffect(() => { if (isCustomMode && sandboxLocked(page)) handleSandboxToggle(false) }, [page]) // eslint-disable-line react-hooks/exhaustive-deps

  const showSaveToast = useCallback((type, msg) => {
    setSaveToast({ type, msg })
    clearTimeout(saveToastTimer.current)
    saveToastTimer.current = setTimeout(() => setSaveToast(null), 4500)
  }, [])

  const commitRef = useRef(null)
  const handleTeamPicked = useCallback((team) => {
    setShowTeamPicker(false)
    // this build's season is already under way (a reload, or Simulate again): pick it back up, never a second run
    if ((IS_APP || APP_LOOK) && !tkRef.current) {
      const v = readLive()
      if (v && !v.booked && v.sig === buildSig(gameMode, build, activeTypes)) {
        setSimResult(v.base); setSimReplaying(false); setPage('sim')
        window.scrollTo({ top: 0, behavior: 'instant' })
        return
      }
    }
    const atRatings = ALLTIME_RATINGS[team.short]
    const effectiveTeam = gameMode === 'all-time' && atRatings
      ? { ...team, off: atRatings.off, def: atRatings.def, isAllTime: true }
      : team
    const result = isK
      ? runKSimulation(build, effectiveTeam, gameMode === 'all-time')
      : isOL
      ? runOLSimulation(build, effectiveTeam, gameMode === 'all-time')
      : isDL
      ? runDLSimulation(build, effectiveTeam, gameMode === 'all-time')
      : isLB
      ? runLBSimulation(build, effectiveTeam, gameMode === 'all-time')
      : isDB
      ? runDBSimulation(build, effectiveTeam, gameMode === 'all-time')
      : isTE
        ? runTESimulation(build, activeTypes, effectiveTeam, gameMode === 'all-time')
        : isWR
          ? runWRSimulation(build, activeTypes, effectiveTeam, gameMode === 'all-time')
          : isRB
            ? runRBSimulation(build, activeTypes, effectiveTeam, gameMode === 'all-time')
            : runSimulation(build, activeTypes, effectiveTeam, gameMode === 'all-time')
    // The season is steered on the sim page (moments re-simulate the rest of
    // the year), so it's booked when it ends — SimPage calls commitSeason.
    if (IS_APP || APP_LOOK) {
      // until it's booked, the build is a season in progress: a reload or a killed app
      // before the end makes it a played build (no second run at a season by reloading)
      if (!dailyRun) { try { localStorage.setItem(SEASON_PENDING, buildSig(gameMode, build, activeTypes)) } catch {} }
      // kept on the device as it plays, so a reload picks it back up (lib/seasonLive.js)
      if (!tkRef.current) startLive({ sig: buildSig(gameMode, build, activeTypes), mode: gameMode, pos: position, types: activeTypes, build, base: result, seed: Math.random().toString(36).slice(2, 8), tk: null })
      else clearLive()
      setSimResult(result); setSimReplaying(false); setPage('sim')
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    commitRef.current?.(result)
  }, [build, activeTypes, gameMode, isK, isOL, isDB, isDL, isLB, isTE, isWR, isRB]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── SALARY CAP (QB): picks from the day's grid → a season on a date-seeded team ──
  const [salaryReturnDate, setSalaryReturnDate] = useState(null)
  const [salaryResults, setSalaryResults] = useState(false)   // View Results: straight to the final screen
  const handleQBSalaryConfirm = useCallback((fullBuild, skipToEnd, dateStr, saveData) => {
    setSalaryReturnDate(dateStr ?? null)
    // Change Position (QBSalaryCap.jsx): Infinite plays at any football position, each with
    // its own season and award; the daily board (a date) is always QB's
    const salPos = !dateStr && SAL_SEASON[saveData?.pos] ? saveData.pos : 'qb'
    const salSeason = SAL_SEASON[salPos]
    setPosition(salPos); setGameMode('salarycap')
    setBuild(fullBuild)
    // the team is seeded from the date, so "View Results" always returns the same season
    const dateSeed = dateStr ? parseInt(dateStr.replace(/-/g, ''), 10) : Date.now()
    let h = dateSeed | 0; h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) | 0; h ^= h >>> 16
    const team = NFL_TEAMS[Math.floor(((h >>> 0) / 0x100000000) * NFL_TEAMS.length)]
    // ...and the season itself plays on a date-seeded RNG (as basketball's does), so
    // View Results replays the exact season that was saved, not a fresh roll
    const realRandom = Math.random
    let s = dateSeed | 0
    Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    let result
    try {
      result = salSeason.sim(fullBuild, team)
      result.award = salSeason.award(result, false, team.short)
    } finally { Math.random = realRandom }
    setSimResult(result); setSimReplaying(false); setSalaryResults(!!skipToEnd)
    // a fresh play earns season XP (kept on the device: it isn't a saved season)
    if ((IS_APP || APP_LOOK) && !skipToEnd) {
      window.dispatchEvent(new CustomEvent('bap:season', { detail: {
        sport: 'nfl', pos: salPos, mode: 'salarycap', localOnly: true, infinite: !!saveData?.infinite,
        wins: result.wins, losses: result.losses, playoffs: !!result.playoffs,
        champion: !!result.sbResult?.won, award: !!result.award?.userWins, awardName: salSeason.awardName,
        ovr: result.ovr, ref: result,
      } }))
    }
    setPage('sim')
    window.scrollTo(0, 0)
    // the day's board (or the infinite one) — real sim OVR, fresh plays only
    if (saveData?.userId && !saveData.noPost && supabase && !skipToEnd) {
      const qbRow = salPos === 'qb'
      const row = {
        user_id: saveData.userId, username: saveData.username, picks: saveData.picks, overall_score: result.ovr,
        pass_yds: qbRow ? result.seasonPassYds ?? saveData.passYds ?? null : null, pass_tds: qbRow ? result.seasonTDs ?? saveData.passTds ?? null : null,
        ints: qbRow ? result.seasonINTs ?? saveData.ints ?? null : null, budget_used: saveData.totalCost,
        // another position's Infinite play says which (QB rows leave it to the column's default;
        // supabase/salary_positions.sql adds it)
        ...(qbRow ? {} : { pos: salPos }),
      }
      // checked by the live server on its way to the board (lib/submit.js)
      saveSalary({ sport: 'nfl', infinite: !!saveData.infinite, date: dateStr, picks: saveData.picks, pos: salPos, sent: row },
        saveData.infinite ? row : { ...row, date_str: dateStr }, saveData.infinite ? 'qb_salary_infinite_plays' : 'qb_salary_cap_plays')
        .then(({ error }) => { if (error) console.error('[qb salary save]', error.code, error.message) })
    }
  }, [])
  // Salary Cap has its own address (/salary-cap, lib/routes.js): a refresh there opens a fresh board
  const salaryStartRef = useRef(_want === 'salarycap')
  useEffect(() => { if (salaryStartRef.current) { salaryStartRef.current = false; handleStart('salarycap', 'qb') } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Back / Forward (lib/routes.js): the page the address names, when it can still be shown; Home when it needs what's
  // gone (a season after a reload, a 1v1). The dock's screens (/daily, /shop) are AppTabBar's: the page stays.
  const popToRef = useRef(null)
  popToRef.current = ({ page: want, screen }) => {
    if (screen || want === page) return          // (a live game's Back stays on its own address: LiveLeave)
    const built = !!gameMode && gameMode !== 'salarycap'
    const ok = !want ? false
      : want === 'profile' ? !!user
      : want === 'sim' ? !!simResult && !!gameMode
      : want === 'game' ? built
      : want === 'squad-build' ? built && tkRef.current === 'squad'
      : want === 'career-build' ? built && tkRef.current === 'career'
      : want === 'franchise-build' ? built && tkRef.current === 'franchise'
      : want === 'drive-build' ? built && tkRef.current === 'drive'
      : want === 'career' ? !!careerRef.current && (IS_APP || APP_LOOK)
      : want === 'cfb' ? CFB_LIVE
      : want === 'franchise' ? FRANCHISE_LIVE
      : !(want === 'shared' || want.startsWith('versus'))
    if (ok && want === 'salarycap' && gameMode !== 'salarycap') { handleStart('salarycap', 'qb'); return }
    setPage(ok ? want : 'splash')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  useEffect(() => onRoutePop('nfl', r => popToRef.current?.(r)), [])

  // Books a finished season: award, save, lifetime counters, XP
  // `leaving`: booked as you leave the season page mid-season (SimPage's unmount): stay where
  // you were going (setting the page back to 'sim' dropped you on the final report)
  const commitSeason = useCallback((result, { leaving = false } = {}) => {
    // Decide the season's award (MVP / OPOY / DPOY / All-Pro) now and save it
    // on the season's own row. Players can't edit a saved season afterwards —
    // the database ignores client updates to `simulations` — so tagging the row
    // after the reveal never landed. SimPage reveals this same result.
    const isAllTimeSeason = !!result.team?.isAllTime
    const awardType = (isOL || isK) ? 'allpro' : (isDB || isDL || isLB) ? 'dpoy' : (isRB || isWR || isTE) ? 'opoy' : 'mvp'
    const calcAward = isK ? calcKAllProResult : isOL ? calcOLAllProResult : isDL ? calcDLDpoyResult : isLB ? calcLBDpoyResult : isDB ? calcDBDpoyResult : isTE ? calcTEOPOYResult
      : isWR ? calcWROPOYResult : isRB ? calcOPOYResult : calcMVPResult
    result.award = result.award ?? calcAward(result, isAllTimeSeason, result.team?.short)
    setSimResult(result)
    { const v = readLive(); if (v && !v.booked && !tkRef.current && v.sig === buildSig(gameMode, build, activeTypes)) bookLive(v, result) }
    // Leaderboard guard (lib/saveGuard.js): sandbox in any form, or a build that
    // already saved a season. Either way: no save, and no XP or coins either.
    const saveBlock = blockReason({ mode: gameMode, build, types: activeTypes, pool: activePool, sandboxOn: isCustomMode, tainted: sandboxTainted.current })
    try { localStorage.removeItem(SEASON_PENDING) } catch {}
    // Season XP, coins, missions and the Daily Challenge score (lib/progress.js)
    if (IS_APP || APP_LOOK) {
      window.dispatchEvent(new CustomEvent('bap:season', { detail: {
        sport: 'nfl', pos: position, mode: gameMode,
        wins: result.wins, losses: result.losses, playoffs: !!result.playoffs,
        champion: !!result.sbResult?.won, award: !!result.award?.userWins,
        awardName: { mvp: 'MVP', opoy: 'OPOY', dpoy: 'DPOY', allpro: 'All-Pro' }[awardType],
        ovr: result.ovr, sandbox: !!saveBlock, daily: !!dailyRun, ref: result,
        build: dailyRun ? Object.fromEntries(activeTypes.filter(t => build[t]).map(t => [t, { qb: build[t].qbFull, team: build[t].team, val: build[t].val }])) : undefined,
      } }))
    }
    track('simulate', { position, gameMode, userId: user?.id ?? null })
    if (!user) {
      // the new look doesn't nag guests after every season (Sign in is on Home)
      if (!IS_APP && !APP_LOOK) showSaveToast('no-auth', 'Sign in to save your stats')
    } else if (saveBlock === 'sandbox') {
      showSaveToast('custom', 'Custom mode — results not saved')
    } else if (saveBlock === 'played') {
      showSaveToast('custom', 'This build already has a saved season — start a new build to save another')
    } else if (!supabase) {
      console.warn('[build-a-player] sim result not saved — supabase not configured')
    } else {
      const arch = isK
        ? getArchetypeK(result.ovr, build, activeTypes)
        : isOL
        ? getArchetypeOL(result.ovr, build, activeTypes)
        : isDL
        ? getArchetypeDL(result.ovr, build, activeTypes)
        : isLB
        ? getArchetypeLB(result.ovr, build, activeTypes)
        : isDB
        ? getArchetypeDB(result.ovr, build, DB_TYPES)
        : isTE
          ? getArchetypeTE(result.ovr, build, activeTypes)
          : isWR
            ? getArchetypeWR(result.ovr, build, activeTypes)
            : isRB
              ? getArchetypeRB(result.ovr, build, activeTypes)
              : getArchetype(result.ovr, build, activeTypes)
      markPlayed(buildSig(gameMode, build, activeTypes))
      // checked by the live server on its way to the boards (lib/submit.js)
      saveSeason('nfl', isK ? 'k' : isOL ? 'ol' : isDL ? 'dl' : isLB ? 'lb' : isDB ? 'db' : isTE ? 'te' : isWR ? 'wr' : isRB ? 'rb' : 'qb', gameMode || 'classic', {
        user_id: user.id,
        username: getUsername(user) || 'Player',
        ovr: result.ovr,
        archetype: arch,
        // OL reuses the generic stat columns: pancakes / sacks allowed /
        // pressures allowed / pass-block win rate / penalties
        game_mode: isK ? `k-${gameMode || 'classic'}` : isOL ? `ol-${gameMode || 'classic'}` : isDL ? `dl-${gameMode || 'classic'}` : isLB ? `lb-${gameMode || 'classic'}` : isDB ? `db-${gameMode || 'classic'}` : isTE ? `te-${gameMode || 'classic'}` : isWR ? `wr-${gameMode || 'classic'}` : isRB ? `rb-${gameMode || 'classic'}` : gameMode,
        wins: result.wins ?? null,
        losses: result.losses ?? null,
        season_pass_yds: isK ? result.seasonPoints : isOL ? result.seasonPancakes : (isDL || isLB) ? result.seasonTackles : isDB ? result.seasonTackles : (isWR || isTE) ? result.seasonRecYds : isRB ? result.seasonRushYds : result.seasonPassYds,
        season_tds: isK ? result.seasonFGM : isOL ? result.seasonSacksAllowed : isDL ? result.seasonSacks : isLB ? result.seasonSacks : isDB ? result.seasonINTs : (isWR || isTE) ? result.seasonRecTDs : isRB ? (result.seasonRushTDs + result.seasonRecTDs) : result.seasonTDs,
        season_ints: isK ? result.seasonFGA : isOL ? result.seasonPressures : isDL ? result.seasonTFL : isLB ? result.seasonINTs : isDB ? result.seasonPBUs : (isWR || isTE) ? result.seasonRecs : isRB ? null : result.seasonINTs,
        season_comp_pct: isK ? result.seasonFGPct : isOL ? result.seasonPBWR : isDL ? result.seasonQBHits : isLB ? result.seasonTFL : isDB ? null : (isWR || isTE) ? result.seasonTargets : isRB ? null : result.seasonCompPct,
        season_rating: isK ? result.seasonLong : isOL ? result.seasonPenalties : (isDB || isDL || isLB || isRB || isWR || isTE) ? null : result.seasonRating,
        playoffs: result.playoffs,
        champion: result.sbResult?.won ?? false,
        // Daily's per-day award counts and OL All-Pros read this (current-mode seasons only)
        season_award: (!isAllTimeSeason || isDL || isLB || isOL || isK) && result.award.userWins ? awardType : null,
        build: Object.fromEntries(
          activeTypes.filter(t => build[t]).map(t => [t, {
            qb: build[t].qbFull || build[t].name, team: build[t].team, val: build[t].val,
          }])
        ),
      }).then(({ error }) => {
        if (error?.code === '23505') {
          showSaveToast('custom', 'This build already has a saved season — start a new build to save another')
        } else if (error) {
          console.error('[build-a-player] simulation save failed:', error)
          showSaveToast('error', `Save failed: ${error.message}`)
        } else {
          showSaveToast('saved', 'Saved to profile!')
          // Only seasons that actually saved count toward lifetime awards (not sandbox / signed-out)
          if (result.award.userWins && !isDL && !isLB) recordAward(isAllTimeSeason, awardType)
        }
      })
    }
    setSimReplaying(false)
    if (leaving) return
    setPage('sim')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [build, activeTypes, user, gameMode, position, showSaveToast, recordAward, dailyRun, isCustomMode, isK, isOL, isDB, isDL, isLB, isTE, isWR, isRB, activePool])

  commitRef.current = commitSeason

  // The director re-simulates the rest of a season with tweaked inputs
  // a season in progress that isn't picked back up (a new build): played, as a reload always made it
  const leaveLive = () => {
    const v = readLive()
    if (!v) return
    if (!v.booked) { markPlayed(v.sig); try { localStorage.removeItem(SEASON_PENDING) } catch {} }
    clearLive()
  }
  // the kept season, for the sim page, when it's this build's (read as the page opens, not every render)
  const liveRec = useMemo(() => {
    if (page !== 'sim' || simReplaying || !(IS_APP || APP_LOOK) || gameMode === 'salarycap' || tkRef.current) return null
    const v = readLive()
    return v && v.sig === buildSig(gameMode, build, activeTypes) ? v : null
  }, [page, simResult]) // eslint-disable-line react-hooks/exhaustive-deps

  const simFor = useCallback((b, t) => {
    const at = gameMode === 'all-time'
    return isK ? runKSimulation(b, t, at) : isOL ? runOLSimulation(b, t, at) : isDL ? runDLSimulation(b, t, at) : isLB ? runLBSimulation(b, t, at) : isDB ? runDBSimulation(b, t, at) : isTE ? runTESimulation(b, activeTypes, t, at)
      : isWR ? runWRSimulation(b, activeTypes, t, at) : isRB ? runRBSimulation(b, activeTypes, t, at) : runSimulation(b, activeTypes, t, at)
  }, [gameMode, isK, isOL, isDB, isDL, isLB, isTE, isWR, isRB, activeTypes])

  const handleHome = useCallback(() => {
    setVersusRoom(prev => {
      if (prev) { recordVsForfeiture(); cleanupVersusChannel(prev.channel) }
      return null
    })
    setPage('splash')
    setGameMode(null)
    setBuild({})
    setSimResult(null)
    setActiveDrag(null)
    setSpinResetKey(0)
    setMobileView('spin')
    sandboxTainted.current = isCustomMode
  }, [isCustomMode])

  function cleanupVersusChannel(ch) {
    vsChannelReady.current = false
    clearTimeout(oppLeaveTimerRef.current)
    if (!ch) return
    if (ch._bc) { ch.close() }
    else { try { (rtSupabase || supabase).removeChannel(ch) } catch {} }
  }

  async function recordVsResult(result) {
    window.dispatchEvent(new CustomEvent('bap:h2h', { detail: { result: result, sport: 'nfl' } }))
    setVsRecord(prev => result === 'win'
      ? { wins: (prev?.wins ?? 0) + 1, losses: prev?.losses ?? 0 }
      : { wins: prev?.wins ?? 0, losses: (prev?.losses ?? 0) + 1 })
    if (!supabase || !user) return
    const { build: b, position: pos } = vsResultRef.current
    const ovr = isK ? calcOVRK(b) : isOL ? calcOVROL(b) : isDL ? calcOVRDL(b) : isLB ? calcOVRLB(b) : isDB ? calcOVRDB(b) : isTE ? calcOVRTE(b) : isWR ? calcOVRWR(b) : isRB ? calcOVRRB(b) : calcOVR(b)
    try {
      await supabase.from('vs_results').insert({
        user_id: user.id,
        username: getUsername(user),
        result, ovr: ovr || null, position: pos,
        match_type: versusRoom?.matchType ?? null,
      })
    } catch {}
  }

  async function recordVsForfeiture() {
    window.dispatchEvent(new CustomEvent('bap:h2h', { detail: { result: 'forfeit', sport: 'nfl' } }))
    setVsRecord(prev => ({ wins: prev?.wins ?? 0, losses: (prev?.losses ?? 0) + 1 }))
    if (!supabase || !user) return
    const { build: b, position: pos } = vsResultRef.current
    const ovr = isK ? calcOVRK(b) : isOL ? calcOVROL(b) : isDL ? calcOVRDL(b) : isLB ? calcOVRLB(b) : isDB ? calcOVRDB(b) : isTE ? calcOVRTE(b) : isWR ? calcOVRWR(b) : isRB ? calcOVRRB(b) : calcOVR(b)
    try {
      await supabase.from('vs_results').insert({
        user_id: user.id,
        username: getUsername(user),
        result: 'forfeit', ovr: ovr || null, position: pos,
        match_type: versusRoom?.matchType ?? null,
      })
    } catch {}
  }

  // Opponent presumed gone — award the local player a win and bail to the lobby.
  function handleOppGone(ch) {
    window.dispatchEvent(new CustomEvent('bap:h2h', { detail: { result: 'walkover', sport: 'nfl' } }))
    setVsRecord(prev => ({ wins: (prev?.wins ?? 0) + 1, losses: prev?.losses ?? 0 }))
    if (supabase && user) {
      const { build: b, position: pos } = vsResultRef.current
      const ovr = isK ? calcOVRK(b) : isOL ? calcOVROL(b) : isDL ? calcOVRDL(b) : isLB ? calcOVRLB(b) : isDB ? calcOVRDB(b) : isTE ? calcOVRTE(b) : isWR ? calcOVRWR(b) : isRB ? calcOVRRB(b) : calcOVR(b)
      if (ovr > 0) {
        supabase.from('vs_results').insert({
          user_id: user.id,
          username: getUsername(user),
          result: 'win', ovr, position: pos,
          match_type: versusRoom?.matchType ?? null,
        }).then(null, () => {})
      }
    }
    cleanupVersusChannel(ch)
    setVersusRoom(null)
    setOppDisconnected(true)
    setPage('versus-lobby')
  }

  const handleVersusJoin = useCallback(({ code, role, oppId, oppName, channel, matchType }) => {
    faceoffFiredRef.current = false
    setOppDisconnected(false)

    channel.on('broadcast', { event: 'vs_build' }, ({ payload }) => {
      lastOppPingRef.current = Date.now()
      setOppBuild(payload.build || {})
      setOppQB(payload.qb || null)
    })
    channel.on('broadcast', { event: 'vs_ping' }, () => { lastOppPingRef.current = Date.now() })
    channel.on('broadcast', { event: 'vs_faceoff' }, () => setPage('versus-result'))
    channel.on('broadcast', { event: 'vs_result_final' }, ({ payload }) => setVsFinalResult(payload))

    // Presence-based disconnect detection (real Realtime channels only — the
    // BroadcastChannel fallback has no presence equivalent). A leave doesn't
    // immediately end the match — a brief WiFi drop/reconnect (common when
    // both players share one router) looks identical to a real departure at
    // first, so we wait a few seconds for a rejoin before giving up.
    if (!channel._bc) {
      channel.on('presence', { event: 'leave' }, ({ leftPresences }) => {
        if (!leftPresences.some(p => p.vid === oppId)) return
        clearTimeout(oppLeaveTimerRef.current)
        oppLeaveTimerRef.current = setTimeout(() => handleOppGone(channel), 4000)
      })
      channel.on('presence', { event: 'join' }, ({ newPresences }) => {
        if (!newPresences.some(p => p.vid === oppId)) return
        clearTimeout(oppLeaveTimerRef.current)
      })
    }

    // Opponent never showed up at all — give up after 20s of total silence.
    const ghostTimer = setTimeout(() => {
      if (Date.now() - lastOppPingRef.current > 19000) {
        cleanupVersusChannel(channel)
        setVersusRoom(null)
        setPage('versus-lobby')
        alert('Opponent didn\'t show up. Returning to matchmaking.')
      }
    }, 20000)
    channel.on('broadcast', { event: 'vs_build' }, () => clearTimeout(ghostTimer))
    channel.on('broadcast', { event: 'vs_ping' }, () => clearTimeout(ghostTimer))

    setVersusRoom({ code, role, oppId, oppName, channel, matchType })
    setOppBuild({})
    setOppQB(null)
    setVsFinalResult(null)
    setBuild(Object.fromEntries(activeTypes.map(t => [t, null])))
    setActiveCategory('physical')
    setSavedSpinResult(null)
    setSimResult(null)
    setMobileView('spin')
    setSpinResetKey(k => k + 1)
    setIsCustomMode(false)
    setPage('versus-game')
    window.scrollTo(0, 0)

    // Subscribe now that every .on() handler above is registered. Nothing is
    // sent until Realtime confirms SUBSCRIBED — sending immediately after
    // calling subscribe() races the WebSocket handshake and gets silently
    // dropped, which is what made matches "connect" but never actually sync.
    vsChannelReady.current = false
    lastOppPingRef.current = Date.now()
    let retries = 0
    channel.subscribe(async s => {
      if (s === 'SUBSCRIBED') {
        retries = 0
        vsChannelReady.current = true
        const { build: curBuild } = vsResultRef.current
        channel.send({ type: 'broadcast', event: 'vs_ping', payload: {} }).catch(() => {})
        channel.send({ type: 'broadcast', event: 'vs_build', payload: { build: curBuild, qb: savedSpinResult } }).catch(() => {})
        if (!channel._bc) {
          const vsId = sessionStorage.getItem('bap_vs_id')
          const vid  = user?.id ? `${user.id}-${vsId}` : vsId
          const name = getUsername(user) || 'Guest'
          if (vid) channel.track({ vid, name }).catch(() => {})
        }
      } else if ((s === 'TIMED_OUT' || s === 'CHANNEL_ERROR') && !channel._bc && retries < 5) {
        vsChannelReady.current = false
        retries++
        setTimeout(() => { try { channel.subscribe() } catch {} }, 1500 * retries)
      }
    })
  }, [activeTypes])

  // Broadcast my build + qb to the versus channel whenever they change —
  // gated on vsChannelReady so nothing is lost to the subscribe race above.
  useEffect(() => {
    if (!versusRoom?.channel || page !== 'versus-game' || !vsChannelReady.current) return
    versusRoom.channel.send({
      type: 'broadcast', event: 'vs_build',
      payload: { build, qb: savedSpinResult },
    }).catch(() => {})
  }, [build, savedSpinResult, versusRoom, page])

  // Heartbeat — lets the opponent detect a dropped connection mid-game even
  // when Supabase presence doesn't fire a clean 'leave' (e.g. tab killed, wifi drop).
  useEffect(() => {
    if (page !== 'versus-game' || !versusRoom?.channel) return
    const id = setInterval(() => {
      versusRoom.channel.send({ type: 'broadcast', event: 'vs_ping', payload: {} }).catch(() => {})
    }, 8000)
    return () => clearInterval(id)
  }, [page, versusRoom])

  useEffect(() => {
    if (page !== 'versus-game' || !versusRoom?.channel) return
    lastOppPingRef.current = Date.now()
    const onVisible = () => { if (!document.hidden) lastOppPingRef.current = Date.now() }
    document.addEventListener('visibilitychange', onVisible)
    const id = setInterval(() => {
      if (document.hidden) return
      if (Date.now() - lastOppPingRef.current > 30000) {
        lastOppPingRef.current = Date.now()
        handleOppGone(versusRoom.channel)
      }
    }, 5000)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible) }
  }, [page, versusRoom]) // eslint-disable-line

  // Auto-faceoff once both builds are complete — host broadcasts as the
  // authoritative trigger so both sides transition together instead of each
  // player having to separately notice and click Face Off.
  useEffect(() => {
    if (page !== 'versus-game' || !versusRoom) { faceoffFiredRef.current = false; return }
    const myFilled  = activeTypes.filter(t => build[t]).length
    const oppFilled = activeTypes.filter(t => oppBuild[t]).length
    if (myFilled === activeTypes.length && oppFilled === activeTypes.length && !faceoffFiredRef.current) {
      faceoffFiredRef.current = true
      if (versusRoom.role === 'host') {
        versusRoom.channel?.send({ type: 'broadcast', event: 'vs_faceoff', payload: {} }).catch(() => {})
      }
      setTimeout(() => setPage('versus-result'), 300)
    }
  }, [build, oppBuild, page, versusRoom, activeTypes])

  const handleFaceoff = useCallback(() => {
    if (faceoffFiredRef.current) return
    faceoffFiredRef.current = true
    versusRoom?.channel?.send({ type: 'broadcast', event: 'vs_faceoff', payload: {} }).catch(() => {})
    setPage('versus-result')
  }, [versusRoom])

  // Fetch my H2H W-L record when entering the lobby or a game
  useEffect(() => {
    if ((page !== 'versus-game' && page !== 'versus-lobby') || !user || !supabase) return
    supabase.from('vs_results').select('result').eq('user_id', user.id).then(({ data }) => {
      if (!data) return
      const wins   = data.filter(r => r.result === 'win').length
      const losses = data.filter(r => r.result === 'loss' || r.result === 'forfeit').length
      setVsRecord({ wins, losses })
    })
  }, [page, user])

  // App: the game screen stays mounted while another tab is open (parked,
  // display:none) so a spin in flight keeps spinning, keeps its sound and
  // nothing resets. Both the game page and the parked pages render the same
  // shell, so React keeps the spin's state across the switch.
  const KEEP_GAME_ON = new Set(['splash', 'profile', 'leaderboard', 'about', 'privacy', 'terms', 'patch-notes', 'depth-chart', 'auction'])
  const gameIsPlay = page === 'game' || (KEEP_GAME_ON.has(page) && lastPlayRef.current === 'game')
  const filledCount = activeTypes.filter(t => build[t]).length
  const currentAttrMap = isK ? K_ATTR : isOL ? OL_ATTR : isDL ? DL_ATTR : isLB ? LB_ATTR : isDB ? DB_ATTR : isTE ? TE_ATTR : isWR ? WR_ATTR : isRB ? RB_ATTR : ATTR
  const completeOvr = buildComplete && (page === 'game' || page === 'squad-build' || page === 'career-build' || page === 'franchise-build' || page === 'drive-build')
    ? (isK ? calcOVRK(build) : isOL ? calcOVROL(build) : isDL ? calcOVRDL(build) : isLB ? calcOVRLB(build) : isDB ? calcOVRDB(build) : isTE ? calcOVRTE(build) : isWR ? calcOVRWR(build) : isRB ? calcOVRRB(build) : calcOVR(build))
    : 0
  // the build's name (the one the season screen shows), not a tier
  const completeName = completeOvr
    ? (isK ? getArchetypeK(completeOvr, build, activeTypes) : isOL ? getArchetypeOL(completeOvr, build, activeTypes) : isDL ? getArchetypeDL(completeOvr, build, activeTypes) : isLB ? getArchetypeLB(completeOvr, build, activeTypes) : isDB ? getArchetypeDB(completeOvr, build, DB_TYPES) : isTE ? getArchetypeTE(completeOvr, build, activeTypes) : isWR ? getArchetypeWR(completeOvr, build, activeTypes) : isRB ? getArchetypeRB(completeOvr, build, activeTypes) : getArchetype(completeOvr, build, activeTypes))
    : null
  const dailyPlan = dailyRun && dailyLocked && gameIsPlay
    ? { seed: dailyRun.seed, getStart: () => dailyState().spins, onSpin: setDailySpins }
    : null
  // a friend challenge: Compete's deal (the seed's spins, respins his own: competeCore legalSlots checks both)
  const challengePlan = useMemo(() => (challengeOn && page === 'game' ? { seed: challengeOn.seed, getStart: () => nextSeedSpinRef.current?.() ?? 0, onSpin: () => {}, separateRespins: true, respinSeed: `${challengeOn.seed}:${user?.id ?? 'guest'}` } : null), [challengeOn, page, user?.id])
  // a seeded build picks up after the last spin it placed (a reload never deals spin 0 again)
  const seedBuildRef = useRef(null); seedBuildRef.current = build
  const nextSeedSpin = useCallback(() => 1 + Math.max(-1, ...Object.values(seedBuildRef.current || {}).filter(Boolean).map(c => (Number.isInteger(c.spin?.i) ? c.spin.i : -1))), [])
  nextSeedSpinRef.current = nextSeedSpin
  const submitChallengeBuild = useCallback(async () => {
    const row = challengeRef.current
    if (!row) return
    try {
      const { submitChallenge, settleChallenge } = await import('./lib/challenge')
      const saved = await submitChallenge(row.id, build)
      setChallengeEnd({ row: saved })
      if (saved?.status === 'done') settleChallenge(saved, user?.id)
    } catch (e) { setChallengeEnd({ row: e?.row ?? row, err: e?.message || 'Couldn’t send the build' }) }
  }, [build, user?.id])
  // signed in: a friend's challenge waiting on him says so (once a session), and a finished one pays (lib/challenge.js)
  useEffect(() => {
    if (!user?.id) return
    let off = false
    import('./lib/challenge').then(m => m.loadChallenges(user.id).then(list => {
      if (off) return
      list.forEach(r => m.settleChallenge(r, user.id))
      const mine = list.filter(r => r.status === 'pending' && r.to_id === user.id)
      if (mine.length) import('./lib/progress').then(p => p.toastNow({ kind: 'mission', title: mine.length > 1 ? `${mine.length} CHALLENGES` : 'FRIEND CHALLENGE', sub: `${mine[0].from_username || 'A friend'} challenged ${getUsername(user) || 'you'} · Profile, Friends`, ms: 4200 }))
    })).catch(() => {})
    return () => { off = true }
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Profile → Friends → BUILD: the challenge's position, on its spins
  useEffect(() => {
    const go = e => { const r = e.detail; if (!r?.seed || !r.pos) return; handleStart('classic', r.pos); challengeRef.current = r; setChallengeOn(r); setChallengeEnd(null) }
    window.addEventListener('bap:challenge-build', go)
    return () => window.removeEventListener('bap:challenge-build', go)
  }, [handleStart])
  // Sandbox is only for the plain Current and All-Time modes
  // (Career and Squad Builder builds too, once that mode's Sandbox is unlocked: the switch asks)
  const sandboxOk = (gameMode === 'classic' || gameMode === 'all-time') && !dailyRun && !challengeOn && page !== 'versus-game' && page !== 'drive-build'   // (a Franchise build too, once its Sandbox is unlocked: sandbox-franchise)
  setSandboxGate(sandboxItemFor(page))
  // Starters Only needs Sandbox on, on a plain build: so it also means the save guard is blocking this build
  const startersOk = sandboxOk && page !== 'career-build' && page !== 'squad-build' && page !== 'franchise-build' && page !== 'drive-build'
  const startersOn = startersPick && isCustomMode && startersOk
  useEffect(() => { if (startersPick && !startersOn) setStartersPick(false) }, [startersPick, startersOn])
  // switching it needs a build that hasn't started: flipping it can't throw away a spin
  const startersProp = startersOk && page === 'game' ? { on: startersOn, locked: spinPhase !== 'idle' || activeTypes.some(t => build[t]), onToggle: setStartersPick } : null
  // Sandbox off during a Starters Only build ends it: the build starts over, as a normal one
  const sandboxSwitch = on => {
    if (on || !startersOn) { handleSandboxToggle(on); return }
    handleSandboxToggle(false)
    setStartersPick(false)
    handleReset()
    sandboxTainted.current = false
  }

  const navbarProps = {
    gradesToggle: drop && page !== 'versus-game',   // phones: the grades switch lives in the navbar
    onReset: dailyLocked ? undefined : handleReset,   // the Daily: one run, no reset
    onAbout: () => setPage('about'),
    onHome: handleHome,
    onSignIn: () => setShowAuth(true),
    onProfile: () => setPage('profile'),
    onLeaderboard: () => setPage('leaderboard'),
    // switching position leaves the game: a live one (the Daily, a pool, an auction) asks first and forfeits
    // (a new Career's build switches in place: going home dropped the career, so RB couldn't be picked)
    onSwitchPosition: (pos) => guardLeave(() => {
      try { localStorage.setItem('lastPosition', pos) } catch {}
      if (page === 'career-build' && CAREER_POS.includes(pos)) { handleStart(careerPoolMode(careerNew.current), pos); setPage('career-build') }
      else handleHome()
    }),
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
    onOpenCustomRatings: () => setShowCustomModal(true),
    user,
    // the Salary Cap pill only while you're in Salary Cap (not on the board or the profile)
    gameMode: gameMode === 'salarycap' && page !== 'salarycap' && page !== 'sim' ? null : gameMode,
    isRB,
    isWR,
    isTE,
    isDB,
    isDL,
    isLB,
    isOL,
    isK,
    isPlus,
  }

  // Home's CONTINUE card: which build it is (a Career or Franchise build is that mode's, not a plain Current one)
  const resumeKind = tkRef.current === 'career' ? 'Career' : tkRef.current === 'franchise' ? 'Franchise' : tkRef.current === 'drive' ? 'The 2M Drill' : tkRef.current === 'squad' ? 'Squad' : dailyRun ? 'Daily' : gameMode === 'all-time' ? 'All-Time' : gameMode === 'classic' ? 'Current' : gameMode

  const renderGame = parked => (
    <>
      {/* a live pool has no navbar: no position switch, no way out but LEAVE */}
      {!parked && !dailyLive && <Navbar {...navbarProps} />}

      <div className="game-page-scroll">
      {/* Squad Builder: which of the squad's players this is */}
      {page === 'squad-build' && squad && <div className="cp-hud sq-hud" role="status"><span><small>SQUAD BUILDER · {String(position).toUpperCase()} · PLAYER {squad.slots.length - squadLeft + 1} OF {squad.slots.length}</small></span><span className="cp-hud-dots">{squad.slots.map(s => <i key={s.id} className={s.build ? 'is-in' : ''} />)}</span></div>}
      {/* Franchise: which of the new franchise's players this is, and the way back to its setup */}
      {page === 'franchise-build' && <div className="cp-hud sq-hud fr-hud" role="status"><span><small>FRANCHISE · {String(position).toUpperCase()}{frJob.current?.id === 'prospect' ? ' · DRAFT PROSPECT' : frJob.current?.of ? ` · PLAYER ${frJob.current.n} OF ${frJob.current.of}` : ''}</small></span><span className="cp-hud-dots">{Array.from({ length: frJob.current?.id === 'prospect' ? 0 : frJob.current?.of ?? 0 }, (_, i) => <i key={i} className={i < (frJob.current?.n ?? 1) - 1 ? 'is-in' : ''} />)}</span><button className="fr-hud-back" onClick={franchiseBack}>BACK</button></div>}
      {/* Final Drive: the QB this drive is built for, and the way back to the mode */}
      {page === 'drive-build' && <div className="cp-hud sq-hud fr-hud" role="status"><span><small>THE 2M DRILL · DAILY · BUILD THE QB</small></span>{showDriveFill && <button className="fr-hud-back" onClick={driveFill}>FILL</button>}<button className="fr-hud-back" onClick={driveBack}>BACK</button></div>}
      {dailyLive && page === 'game' && <div className="cp-hud dc-hud" role="status"><span><small>DAILY CHALLENGE · {String(dailyRun.pos).toUpperCase()} · ONE RUN</small></span><LiveLeaveButton /></div>}
      {IS_APP && !classicSpin && !drop && (
        <StackEdge view={mobileView} build={build} types={activeTypes} attrMap={currentAttrMap} onFlip={flip}
          waiting={savedSpinResult?.selectedQB?.name ?? null} complete={buildComplete} />
      )}
      {drop && <DropBar open={dropOpen} setOpen={setDropOpen} build={build} types={activeTypes} attrMap={currentAttrMap}
        waiting={savedSpinResult?.selectedQB?.name ?? null} complete={buildComplete} />}
      <main className={`game-layout ${drop ? 'mobile-build ag-drop' : IS_APP && !classicSpin ? 'mobile-build ag-stack' : `mobile-${mobileView}`}${gameMode === 'all-time' ? ' alltime-mode' : ''}${page === 'versus-game' ? ' versus-active' : ''}`}>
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
          qbPool={displayPool}
          savedResult={savedSpinResult}
          onSaveResult={setSavedSpinResult}
          onPhaseChange={setSpinPhase}
          gameKey={gameKey}
          onReset={dailyLocked || page === 'versus-game' ? undefined : handleReset}
          adsDisabled={adsDisabled}
          seedPlan={dailyPlan ?? challengePlan}
          startersOnly={startersOn}
          key="spin"
          cardMeta={(IS_APP || APP_LOOK) && gameIsPlay ? { sport: 'nfl', pos: position, mode: gameMode } : null}
          paused={parked}
          isRB={isRB}
          isWR={isWR}
          isTE={isTE}
          isDB={isDB}
          isDL={isDL}
          isLB={isLB}
          isOL={isOL} isK={isK}
          isAllTime={gameMode === 'all-time'}
          playerLabel={isK ? 'K' : isOL ? 'OL' : isDL ? 'DL' : isLB ? 'LB' : isDB ? 'DB' : isTE ? 'TE' : isWR ? 'WR' : undefined}
          attrMap={isK ? K_ATTR : isOL ? OL_ATTR : isDL ? DL_ATTR : isLB ? LB_ATTR : isDB ? DB_ATTR : isTE ? TE_ATTR : isWR ? WR_ATTR : isRB ? RB_ATTR : undefined}
          categoriesData={isK ? K_CATEGORIES : isOL ? OL_CATEGORIES : isDL ? DL_CATEGORIES : isLB ? LB_CATEGORIES : isDB ? DB_CATEGORIES : isTE ? TE_CATEGORIES : isWR ? WR_CATEGORIES : undefined}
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
          onReset={dailyLocked || page === 'versus-game' ? undefined : handleReset}
          isRB={isRB}
          isWR={isWR}
          isTE={isTE}
          isDB={isDB}
          isDL={isDL}
          isLB={isLB}
          isOL={isOL} isK={isK}
          categoriesData={isK ? K_CATEGORIES : isOL ? OL_CATEGORIES : isDL ? DL_CATEGORIES : isLB ? LB_CATEGORIES : isDB ? DB_CATEGORIES : isTE ? TE_CATEGORIES : isWR ? WR_CATEGORIES : undefined}
          attrMap={isK ? K_ATTR : isOL ? OL_ATTR : isDL ? DL_ATTR : isLB ? LB_ATTR : isDB ? DB_ATTR : isTE ? TE_ATTR : isWR ? WR_ATTR : isRB ? RB_ATTR : undefined}
          isPlus={isPlus}
          isCustomMode={isCustomMode}
          onOpenCustomModal={() => setShowCustomModal(true)}
          onSandboxToggle={sandboxOk ? sandboxSwitch : undefined}
          sandboxStarters={startersProp}
        />

        <div className="right-panel-wrap">
          <ReportCard
            build={build}
            onSimulate={page === 'versus-game' ? handleFaceoff : page === 'squad-build' ? squadNext : page === 'franchise-build' ? franchiseBuilt : page === 'drive-build' ? driveBuilt : page === 'career-build' ? enterDraft : challengeOn && page === 'game' ? submitChallengeBuild : handleSimulate}
            simLabel={challengeOn && page === 'game' ? 'SUBMIT BUILD' : page === 'drive-build' ? 'RUN THE DRIVE' : page === 'squad-build' ? (squadLeft > 1 ? 'NEXT PLAYER' : squad?.team ? 'BACK TO THE SQUAD' : 'PICK A TEAM') : page === 'franchise-build' ? (frJob.current?.id === 'prospect' ? 'ADD TO THE DRAFT CLASS' : 'ADD TO THE ROSTER') : page === 'career-build' ? (careerNew.current.twoWay && position === 'wr' ? 'NEXT: BUILD THE CORNER' : hsStartFor(careerNew.current, careerNew.current.twoWay ? 'wr' : position) ? 'START HIGH SCHOOL' : collegeStartFor(careerNew.current, careerNew.current.twoWay ? 'wr' : position) ? 'GO TO COLLEGE' : 'ENTER THE DRAFT') : undefined}
            onReset={dailyLocked || page === 'versus-game' ? undefined : handleReset}
            types={activeTypes}
            hasResult={page === 'versus-game' ? false : !!simResult}
            isRB={isRB}
            isWR={isWR}
            isTE={isTE}
            isDB={isDB}
            isDL={isDL}
            isLB={isLB}
            isOL={isOL} isK={isK}
            attrMap={isK ? K_ATTR : isOL ? OL_ATTR : isDL ? DL_ATTR : isLB ? LB_ATTR : isDB ? DB_ATTR : isTE ? TE_ATTR : isWR ? WR_ATTR : isRB ? RB_ATTR : undefined}
            isPlus={isPlus}
            isCustomMode={isCustomMode}
            onOpenCustomModal={() => setShowCustomModal(true)}
            onSandboxToggle={sandboxOk ? sandboxSwitch : undefined}
            sandboxStarters={startersProp}
            isVersusMode={page === 'versus-game'}
          />
        </div>

        {/* a friend challenge's build is in: the result, or waiting on his */}
        {challengeEnd && <ChallengeEnd end={challengeEnd} uid={user?.id} me={getUsername(user) || 'Guest'} onFriends={() => { setChallengeEnd(null); challengeRef.current = null; setChallengeOn(null); setGameMode(null); setBuild({}); setPage('profile'); window.scrollTo(0, 0) }} />}
        {/* Versus opponent status overlay */}

        {page === 'versus-game' && versusRoom && (() => {
          const oppFilled = activeTypes.filter(t => oppBuild[t]).length
          const myFilled  = activeTypes.filter(t => build[t]).length
          return (
            <div className="versus-hud">
              <div className="versus-hud-inner">
                <div className="vhud-side vhud-side--me">
                  <span className="vhud-label">YOU</span>
                  <span className="vhud-count">{myFilled}/{activeTypes.length}</span>
                </div>
                <div className="vhud-vs">VS</div>
                <div className="vhud-side vhud-side--opp">
                  <span className="vhud-label">{versusRoom.oppName}</span>
                  <span className="vhud-count">{oppFilled}/{activeTypes.length}</span>
                </div>
              </div>
              {myFilled === activeTypes.length && (
                <button className="vhud-faceoff-btn" onClick={handleFaceoff}>
                  FACE OFF
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M12 5l7 7-7 7"/>
                  </svg>
                </button>
              )}
            </div>
          )
        })()}
      </main>
      {!IS_APP && <div className="build-footer-section">
        <SiteFeatures sport="nfl" className="build-site-features" />
        <SiteFooter sport="nfl" />
      </div>}
      </div>


      {/* Mobile bottom tab bar (phones with the drop-down spin don't need it) */}
      {!drop && <nav className="mobile-tab-bar">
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

      {!parked && (page === 'game' || page === 'squad-build' || page === 'career-build' || page === 'franchise-build' || page === 'drive-build') && <BuildComplete complete={buildComplete} ovr={completeOvr} name={completeName} build={build} types={activeTypes} attrMap={currentAttrMap} />}

      {!parked && showTeamPicker && (
        <TeamPickerModal onSelect={handleTeamPicked} isPlus={isCustomMode} build={build} onClose={() => setShowTeamPicker(false)} />
      )}
      {!parked && squadPick && page === 'squad-build' && <PickerClose onClose={() => setSquadPick(false)}><TeamPickerModal onSelect={squadPicked} anyTeam eyebrow="Squad Builder" build={build} /></PickerClose>}

      {!parked && saveToast && (
        <div
          className={`save-toast save-toast--${saveToast.type}`}
          onClick={() => setSaveToast(null)}
        >
          {saveToast.type === 'saved' && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          )}
          {saveToast.msg}
        </div>
      )}

      {!parked && showCustomModal && (isPlus || isCustomMode) && (
        <CustomRatingsModal
          noPicks={startersOn}
          isRB={isRB}
          isWR={isWR}
          isTE={isTE}
          isDB={isDB}
          isDL={isDL}
          isLB={isLB}
          isOL={isOL} isK={isK}
          gameMode={gameMode}
          pool={CUSTOM_POOLS[customPoolKey].current}
          poolCurrent={CUSTOM_POOLS[customPoolKey].current}
          poolLegends={CUSTOM_POOLS[customPoolKey].legends}
          onClose={() => setShowCustomModal(false)}
          onSave={(ratings) => {
            setCustomRatings(ratings)
            try { localStorage.setItem('bap_custom_ratings', JSON.stringify(ratings)) } catch {}
          }}
          build={build}
          buildTypes={activeTypes}
          onAddToBuild={(p, playerOverrides, attrType) => {
            sandboxTainted.current = true
            const hsKey = p.headshot ?? HEADSHOTS[p.name]; const photo = hsKey ? `${HEADSHOT_BASE}/${hsKey}.webp` : null
            const chipData = {
              type: attrType,
              val: playerOverrides?.[attrType] ?? p.attrs?.[attrType] ?? 5,
              qb: p.short || p.name,
              qbFull: p.name,
              teamColor: p.color,
              teamColor2: p.color2,
              skinColor: p.skin,
              number: p.number,
              team: p.team,
              captain: p.captain ?? false,
              sandbox: true,
              ...((isDL || isLB || isOL || isK) ? { subpos: p.subpos ?? null, height: p.height ?? null, weight: p.weight ?? null } : {}),
              photo,
            }
            setBuild(prev => ({ ...prev, [attrType]: chipData }))
            setMobileView('build')
          }}
          onAddAllToBuild={(p, playerOverrides) => {
            sandboxTainted.current = true
            const hsKey = p.headshot ?? HEADSHOTS[p.name]; const photo = hsKey ? `${HEADSHOT_BASE}/${hsKey}.webp` : null
            setBuild(prev => {
              const next = { ...prev }
              activeTypes.forEach(attrType => {
                if (!prev[attrType]) {
                  next[attrType] = {
                    type: attrType,
                    val: playerOverrides?.[attrType] ?? p.attrs?.[attrType] ?? 5,
                    qb: p.short || p.name,
                    qbFull: p.name,
                    teamColor: p.color,
                    teamColor2: p.color2,
                    skinColor: p.skin,
                    number: p.number,
                    team: p.team,
                    captain: p.captain ?? false,
                    sandbox: true,
                    ...((isDL || isLB || isOL || isK) ? { subpos: p.subpos ?? null, height: p.height ?? null, weight: p.weight ?? null } : {}),
                    photo,
                  }
                }
              })
              return next
            })
            setMobileView('build')
            setShowCustomModal(false)
          }}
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
  const withGame = el => (IS_APP && gameMode && KEEP_GAME_ON.has(page) ? shell(el) : el)

  const openWiki = () => { setPage('wiki'); window.scrollTo({ top: 0, behavior: 'instant' }) }
  const openCFB = () => { setPage('cfb'); window.scrollTo({ top: 0, behavior: 'instant' }); track('mode_selected', { position: null, gameMode: 'cfb' }) }
  const startVersus = (pos) => {
    const p = pos || 'qb'
    try { localStorage.setItem('lastPosition', p) } catch {}
    setPosition(p)
    setGameMode('classic')
    setBuild(Object.fromEntries(
      (p === 'rb' ? RB_TYPES : TYPES).map(t => [t, null])
    ))
    setPage('versus-lobby')
  }

  if (page === 'splash') {
    return withGame(
      <>
      <Helmet>
        <link rel="canonical" href="https://build-a-player.com/" />
      </Helmet>
      {IS_APP ? (
        <AppHome sport="nfl" user={user} onStart={handleStart} onDepthChart={() => setPage('depth-chart')} onFinalDrive={openFinalDrive} onSquad={openSquad} squad={squad} onCareer={openCareer} career={career} onCFB={CFB_LIVE ? openCFB : undefined} onFranchise={FRANCHISE_LIVE ? openFranchise : undefined}
          onAuction={() => setPage('auction')} resume={(gameMode && gameMode !== 'salarycap' && (simResult || Object.values(build).some(Boolean) || savedSpinResult?.selectedQB)) ? { label: `${position.toUpperCase()}, ${resumeKind}`, sub: simResult ? 'SEASON' : 'BUILD', onClick: () => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'play' })) } : null} />
      ) : APP_LOOK ? (
        <AppHome sport="nfl" user={user} onStart={handleStart} onDepthChart={() => setPage('depth-chart')} onFinalDrive={openFinalDrive}
          onSquad={openSquad} squad={squad} onCareer={openCareer} career={career} onCFB={CFB_LIVE ? openCFB : undefined} onFranchise={FRANCHISE_LIVE ? openFranchise : undefined}
          onAuction={() => setPage('auction')} resume={(gameMode && gameMode !== 'salarycap' && (simResult || Object.values(build).some(Boolean) || savedSpinResult?.selectedQB)) ? { label: `${position.toUpperCase()}, ${resumeKind}`, sub: simResult ? 'SEASON' : 'BUILD', onClick: () => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'play' })) } : null}
          footer={IS_APP ? null : <><SiteFooter sport="nfl" home onWiki={openWiki} /></>} />
      ) : (
      <SplashScreen
        onStart={handleStart}
        onDepthChart={() => setPage('depth-chart')}
        onWiki={openWiki}
        onVersus={startVersus}
      />
      )}
      {!IS_APP && !APP_LOOK && <AdConsentPrompt user={user} />}
      </>
    )
  }

  if (page === 'auction') {
    return withGame(
      <Suspense fallback={null}>
        <AppTraitAuction au={au} sport="nfl" onHome={() => setPage('splash')} />
      </Suspense>
    )
  }

  if (page === 'career-intro') {
    return (
      <Suspense fallback={null}>
        <CareerIntro uid={careerUid} onOpen={c => { setCareer(c); setPage('career'); window.scrollTo({ top: 0, behavior: 'instant' }) }} onNew={(slot, name, pos, games, start, _spot, face, number, era = 'now', pool = 'current', hs = null) => { careerNew.current = { slot, name, games, start, face, number, era, pool, ...(start === 'hs' && hs ? { hs } : null), ...(pos === 'wrdb' ? { twoWay: true } : null) }; startCareerBuild(pos === 'wrdb' ? 'wr' : pos) }} onClose={() => setPage('splash')} />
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

  if (page === 'cfb' && CFB_LIVE) {
    return (
      <Suspense fallback={<div className="ag-screen ag-screen--wait" />}>
        <CFBMode user={user} onHome={() => { setPage('splash'); window.scrollTo({ top: 0, behavior: 'instant' }) }}
          onCareer={c => { setCareer(c); setPage('career'); window.scrollTo({ top: 0, behavior: 'instant' }) }} />
      </Suspense>
    )
  }

  // Franchise: the mode's own screens (its builds go through the build page: onBuild out, built back)
  if (page === 'franchise' && FRANCHISE_LIVE) {
    return (
      <Suspense fallback={<FranchiseWait />}>
        <FranchiseMode user={user} onHome={() => { setPage('splash'); window.scrollTo({ top: 0, behavior: 'instant' }) }}
          onBuild={startFranchiseBuild} built={frBuilt} onBuiltTaken={() => setFrBuilt(null)} onSquad={openSquad} />
      </Suspense>
    )
  }

  if (page === 'squad') {
    return (
      <Suspense fallback={null}>
        <AppSquad sport="nfl" squad={squad} setSquad={putSquad} user={user} onBuild={buildSquad} onExit={() => setPage('splash')}
          renderPicker={(onPick, b) => <TeamPickerModal onSelect={onPick} isPlus={!!squad?.sandbox} build={b} anyTeam eyebrow="Squad Builder" />} />
      </Suspense>
    )
  }

  if (page === 'final-drive') {
    return withGame(
      <Suspense fallback={<div className="ag-screen ag-screen--wait" />}>
        <FinalDrive user={user} built={fdBuilt} onBuiltTaken={() => setFdBuilt(null)} onBuild={startDriveBuild}
          onHome={() => { setPage('splash'); window.scrollTo({ top: 0, behavior: 'instant' }) }} />
      </Suspense>
    )
  }

  if (page === 'depth-chart') {
    return withGame(
      <Suspense fallback={null}>
        <DepthChart onBack={() => setPage('splash')} user={user} />
      </Suspense>
    )
  }

  if (page === 'versus-lobby') {
    return (
      <Suspense fallback={null}>
        <VersusLobby
          onJoin={handleVersusJoin}
          position={position}
          gameMode={gameMode || 'classic'}
          onBack={() => setPage('splash')}
          user={user}
          vsRecord={vsRecord}
          onSignIn={() => setShowAuth(true)}
          onProfile={() => setPage('profile')}
          onAbout={() => setPage('about')}
          onLeaderboard={() => setPage('leaderboard')}
        />
      </Suspense>
    )
  }

  if (page === 'versus-result') {
    return (
      <Suspense fallback={null}>
        <VersusResult
          myData={{ build, qb: savedSpinResult }}
          oppData={{ build: oppBuild, qb: oppQB, name: versusRoom?.oppName || 'Opponent' }}
          position={position}
          gameMode={gameMode || 'classic'}
          role={versusRoom?.role}
          channel={versusRoom?.channel}
          vsFinalResult={vsFinalResult}
          onResult={recordVsResult}
          onRematch={() => {
            faceoffFiredRef.current = false
            setBuild(Object.fromEntries(activeTypes.map(t => [t, null])))
            setOppBuild({})
            setOppQB(null)
            setVsFinalResult(null)
            setSavedSpinResult(null)
            setMobileView('spin')
            setSpinResetKey(k => k + 1)
            setPage('versus-game')
            window.scrollTo(0, 0)
          }}
          onExit={() => {
            cleanupVersusChannel(versusRoom?.channel)
            setVersusRoom(null)
            setPage('splash')
          }}
        />
      </Suspense>
    )
  }

  if (page === 'leaderboard') {
    if (IS_APP || APP_LOOK) return withGame(
      <Suspense fallback={<div className="ag-screen ag-screen--wait" />}>
        <AppLeaderboards sport="nfl" adsDisabled={adsDisabled} />
      </Suspense>
    )
    return withGame(
      <Suspense fallback={null}>
        <Navbar {...navbarProps} />
        <LeaderboardPage key={position} onBack={() => { setPage(simResult ? 'sim' : 'game'); window.scrollTo({ top: 0, behavior: 'instant' }) }} currentUser={user} adsDisabled={adsDisabled} isRB={isRB} isWR={isWR} isTE={isTE} isDB={isDB} isDL={isDL} isLB={isLB} isOL={isOL} isK={isK} onPositionChange={setPosition} />
      </Suspense>
    )
  }

  if (page === 'shared' && sharedBuild) {
    return (
      <Suspense fallback={null}>
        <Navbar {...navbarProps} />
        <SharedBuildPage
          build={sharedBuild}
          types={sharedTypes}
          onPlay={() => {
            setPage('splash')
          }}
        />
      </Suspense>
    )
  }

  if (page === 'about') {
    return withGame(
      <Suspense fallback={null}>
        <Navbar {...navbarProps} />
        <AboutPage onBack={() => { setPage(IS_APP || APP_LOOK ? 'splash' : simResult ? 'sim' : 'game'); window.scrollTo({ top: 0, behavior: 'instant' }) }} onPrivacy={() => setPage('privacy')} />
      </Suspense>
    )
  }

  // The wiki is its own page: no game chrome, its own header and navigation
  if (page === 'wiki') {
    return (
      <Suspense fallback={null}>
        <Wiki onExit={() => { setPage('splash'); window.scrollTo({ top: 0, behavior: 'instant' }) }} />
      </Suspense>
    )
  }

  // the patch notes' own address: the game's patch notes screen itself (no second copy); its X goes Home
  if (page === 'patch-notes') {
    return withGame(
      <Suspense fallback={null}>
        <PatchNotesPage onBack={() => { setPage('splash'); window.scrollTo({ top: 0, behavior: 'instant' }) }} />
      </Suspense>
    )
  }

  if (page === 'privacy') {
    return withGame(
      <Suspense fallback={null}>
        <Navbar {...navbarProps} />
        <PrivacyPage onBack={() => setPage('about')} />
      </Suspense>
    )
  }

  if (page === 'terms') {
    return withGame(
      <Suspense fallback={null}>
        <Navbar {...navbarProps} />
        <TermsPage onBack={() => setPage('about')} />
      </Suspense>
    )
  }

  if (page === 'profile' && user) {
    return withGame(
      <Suspense fallback={null}>
        <ProfilePage
          user={user}
          build={build}
          simResult={simResult}
          types={activeTypes}
          isRB={isRB}
          isWR={isWR}
          isTE={isTE}
          isDB={isDB}
          isDL={isDL}
          isLB={isLB}
          isOL={isOL} isK={isK}
          isPlus={isPlus}
          currentPool={activePool}
          isCustomMode={isCustomMode}
          onCustomModeChange={(val) => {
            setIsCustomMode(val)
            try { localStorage.setItem('bap_custom_mode', val ? '1' : '0') } catch {}
          }}
          onCustomRatingsChange={(ratings) => {
            setCustomRatings(ratings)
            try { localStorage.setItem('bap_custom_ratings', JSON.stringify(ratings)) } catch {}
          }}
          onThemeChange={(themeId) => {
            try { localStorage.setItem('bap_theme', themeId) } catch {}
            if (themeId === 'default') document.documentElement.removeAttribute('data-theme')
            else document.documentElement.setAttribute('data-theme', themeId)
          }}
          // the new look: back always means Home (history could land anywhere)
          onBack={() => { if (IS_APP || APP_LOOK) setPage('splash'); else window.history.back() }}
          onSignOut={() => { setUser(null); window.location.href = '/' }}
          onAdsDisabled={() => { setAdsDisabled(true); setIsSubscribed(true); enableAdFreeMode() }}
          onOpenCustomModal={() => setShowCustomModal(true)}
        />
        {showCustomModal && (
          <CustomRatingsModal
            isRB={isRB}
            isWR={isWR}
            isTE={isTE}
            isDB={isDB}
            isDL={isDL}
            isLB={isLB}
            isOL={isOL} isK={isK}
            gameMode={gameMode}
            pool={CUSTOM_POOLS[customPoolKey].current}
            poolCurrent={CUSTOM_POOLS[customPoolKey].current}
            poolLegends={CUSTOM_POOLS[customPoolKey].legends}
            onClose={() => setShowCustomModal(false)}
            onSave={(ratings) => {
              setCustomRatings(ratings)
              try { localStorage.setItem('bap_custom_ratings', JSON.stringify(ratings)) } catch {}
            }}
            build={build}
            buildTypes={activeTypes}
            onAddToBuild={(p, playerOverrides, attrType) => {
              sandboxTainted.current = true
              const hsKey = p.headshot ?? HEADSHOTS[p.name]; const photo = hsKey ? `${HEADSHOT_BASE}/${hsKey}.webp` : null
              const chipData = {
                type: attrType,
                val: playerOverrides?.[attrType] ?? p.attrs?.[attrType] ?? 5,
                qb: p.short || p.name,
                qbFull: p.name,
                teamColor: p.color,
                teamColor2: p.color2,
                skinColor: p.skin,
                number: p.number,
                team: p.team,
                captain: p.captain ?? false,
                sandbox: true,
                ...((isDL || isLB || isOL || isK) ? { subpos: p.subpos ?? null, height: p.height ?? null, weight: p.weight ?? null } : {}),
                photo,
              }
              setBuild(prev => ({ ...prev, [attrType]: chipData }))
            }}
            onAddAllToBuild={(p, playerOverrides) => {
              sandboxTainted.current = true
              const hsKey = p.headshot ?? HEADSHOTS[p.name]; const photo = hsKey ? `${HEADSHOT_BASE}/${hsKey}.webp` : null
              setBuild(prev => {
                const next = { ...prev }
                activeTypes.forEach(attrType => {
                  if (!prev[attrType]) {
                    next[attrType] = {
                      type: attrType,
                      val: playerOverrides?.[attrType] ?? p.attrs?.[attrType] ?? 5,
                      qb: p.short || p.name,
                      qbFull: p.name,
                      teamColor: p.color,
                      teamColor2: p.color2,
                      skinColor: p.skin,
                      number: p.number,
                      team: p.team,
                      captain: p.captain ?? false,
                      sandbox: true,
                      ...((isDL || isLB || isOL || isK) ? { subpos: p.subpos ?? null, height: p.height ?? null, weight: p.weight ?? null } : {}),
                      photo,
                    }
                  }
                })
                return next
              })
              setShowCustomModal(false)
            }}
          />
        )}
      </Suspense>
    )
  }

  // Salary Cap (QB): the day's grid; confirm plays the season
  if (page === 'salarycap') {
    return (
      <Suspense fallback={null}>
        <QBSalaryCap user={user} initialDateStr={salaryReturnDate} onConfirm={handleQBSalaryConfirm}
          onBack={() => { setGameMode(null); setPage('splash') }} />
      </Suspense>
    )
  }

  if (page === 'sim' && simResult) {
    return (
      <Suspense fallback={null}>
        <Navbar {...navbarProps} />
        <SimPage
          result={simResult}
          build={build}
          types={activeTypes}
          replay={simReplaying || (gameMode === 'salarycap' && salaryResults)}
          adsDisabled={adsDisabled}
          isRB={isRB}
          isWR={isWR}
          isTE={isTE}
          isDB={isDB}
          isDL={isDL}
          isLB={isLB}
          isOL={isOL} isK={isK}
          onBack={() => { /* straight there: stepping back through history could land on Home */ setPage(gameMode === 'salarycap' ? 'salarycap' : 'game'); window.scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' }) }}
          onReset={() => { if (gameMode === 'salarycap') { setPage('salarycap'); window.scrollTo({ top: 0, behavior: 'instant' }); return } handleReset(); setPage('game'); window.scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' }) }}
          simFn={(IS_APP || APP_LOOK) && gameMode !== 'salarycap' ? simFor : null}
          onFinal={(IS_APP || APP_LOOK) && gameMode !== 'salarycap' ? commitSeason : null}
          live={liveRec}
          pool={displayPool}
          userName={getUsername(user) || 'Guest'}
          isSalaryMode={gameMode === 'salarycap'}
          sandbox={sandboxTainted.current || isCustomMode}
        />
        {saveToast && (
          <div className={`save-toast save-toast--${saveToast.type}`} onClick={() => setSaveToast(null)}>
            {saveToast.type === 'saved' && (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            )}
            {saveToast.msg}
          </div>
        )}
      </Suspense>
    )
  }

  return IS_APP ? shell(null) : renderGame(false)
}
