import { useEffect, useLayoutEffect, useRef, useState, lazy, Suspense } from 'react'
import LiveLeave from './app/LiveLeave'
import { guardLeave } from '../lib/liveLock'
import { IS_APP, APP_LOOK } from '../lib/platform'
import AppMenu from './app/AppMenu'
import AuthModal from './AuthModal'
import AppToasts, { LevelUp } from './app/AppToasts'
import { useProgress, getProgress, STREAK_REWARDS, missionDef, cardsOpen } from '../lib/progress'
import { whatsNewSeen, markWhatsNewSeen, WHATS_NEW } from '../lib/whatsNew'
import { REVIEW_ON, initReviewAsk, majorReviewDue, firstReviewDue, markShown } from '../lib/reviewAsk'
import { IconBag, IconProfile, IconCalendar, IconPodium, IconBagLine, IconProfileLine, IconCalendarLine, IconPodiumLine, IconHome, IconPlay } from './app/icons'
import { slideIn, haptic } from '../lib/juice'
import './app/dock-motion.css'
import { startPresence } from '../lib/presence'
import { AnimatePresence, motion } from 'motion/react'
import { SPRING_LAYOUT } from '../lib/motion'
import { routeScreen, screenAtLoad, parsePath } from '../lib/routes'
import './app/ovh-shell.css'
import XmasLayer from './app/XmasLayer'
// the app's UI2 (owner 12-17): its dock tab and the top HUD on the five tabs (components/app/ui2, README.md)
import DockTab, { GlyphModes, GlyphModesLine } from './app/ui2/Dock'
import { useHomeView, setHomeView } from './app/ui2/homeView'
const HudBar = IS_APP ? lazy(() => import('./app/ui2/HudBar')) : null

const AppDaily = lazy(() => import('./app/AppDaily'))
const AppCards = lazy(() => import('./app/AppCards'))
const MiniGameLab = lazy(() => import('./app/MiniGameLab'))
const AppWhatsNew = lazy(() => import('./app/AppWhatsNew'))
const AppReview = lazy(() => import('./app/AppReview'))
const AppAchievements = lazy(() => import('./app/AppAchievements'))
const AppShop = lazy(() => import('./app/AppShop'))
const AppLocker = lazy(() => import('./app/AppLocker'))
const AppSoundLab = lazy(() => import('./app/AppSoundLab'))
const AppOnline = lazy(() => import('./app/AppOnline'))
const AppPass = lazy(() => import('./app/AppPass'))
const PlayerSheet = lazy(() => import('./app/PlayerSheet'))

// iOS/Android app only: floating game dock (Shop · Daily · Home · Ranks ·
// Profile) that replaces the website's menu, plus the app-only screens and
// layers that sit on top of whichever game page is open (Daily hub, card
// binder, toasts, level-up). Rendered once from main.jsx; talks to App /
// BucketApp through window events so neither game needs to know about it
// beyond a small listener:
//   game  → dock:  'bap:page'  { page, sport }   (which tab is lit)
//   dock  → game:  'bap:nav'   'home' | 'play' | 'leaderboard' | 'profile' | 'about' | 'daily-challenge'
//   anyone → dock: 'bap:nav' 'daily' | 'cards' | 'shop' | 'achievements' | 'pass' | 'pro', 'bap:menu', 'bap:auth'
//   anyone → dock: 'bap:player' { id, username }  (a player's profile, from a name anywhere)

// PLAY is Home: it's lit on Home and on the game screens
const TAB_FOR_PAGE = { splash: 'play', profile: 'profile', leaderboard: 'leaderboard', 'pvp-leaderboard': null, about: null }
// Full-screen pages that hide the dock (a head-to-head match in progress)
const HIDE_ON = new Set(['versus-game', 'versus-result', 'shared'])
// Website: the game screens keep the site's navbar, so the dock is only on the
// app-look pages (home, profile, Squad Builder, the Blacktop lobby + game)
const WEB_DOCK_ON = new Set(['splash', 'profile', 'career', 'career-intro', 'squad', 'blacktop', 'blacktop-game', 'auction', 'leaderboard', 'pvp-leaderboard'])

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
// the screens with an address of their own (lib/routes.js)
const routeScreenOf = s => ['daily', 'shop', 'cards', 'achievements', 'locker', 'pass', 'online'].includes(s)

// the dock's order, for which way a screen slides in (Home is PLAY, in the middle)
const TAB_ORDER = { shop: 0, daily: 1, play: 2, leaderboard: 3, profile: 4, locker: 4, cards: 4, achievements: 4 }
const DOCK_TABS = new Set(['shop', 'daily', 'leaderboard'])
// The account screens: not about a sport, so their accent is the Build-A-Player blue whichever sport they were opened
// from (html.ag-acct; styles/bap-ui.css ACCOUNT SCREENS; owner 12-16). Every dock screen but the two that are ways to
// play (Online, Practice), and the Profile and Ranks pages.
const PLAY_SCREENS = new Set(['online', 'mglab'])
const ACCT_PAGES = new Set(['profile', 'leaderboard', 'pvp-leaderboard'])

// The website's dock (as before the app overhaul): outline when it's not lit, filled when it is. art: something in the
// icon's place (the player's own avatar on PROFILE). badge: what's waiting there (red); tag: what the tab knows when
// nothing is waiting (the streak's day, a free reward)
function WebTab({ label, Icon, Line, active, onClick, badge, tag = null, tagKind = '', art = null, home = false }) {
  const Glyph = active ? Icon : Line
  const className = home ? 'ag-tab--home' : ''
  return (
    <button className={`ag-tab${active ? ' ag-tab--on' : ''}${className ? ` ${className}` : ''}`} aria-current={active ? 'page' : undefined} onPointerDown={() => haptic('light')} onClick={onClick}>
      {active && <motion.span layoutId="dock-lit" className="ag-tab-lit" transition={SPRING_LAYOUT} />}
      <span className={`ag-tab-icon${art ? ' has-art' : ''}`}>{art ?? <Glyph size={23} />}</span>
      <span className="ag-tab-label">{label}</span>
      {badge ? <span className="ag-tab-badge">{badge}</span> : tag != null ? <span className={`ag-tab-tag${tagKind ? ` is-${tagKind}` : ''}`}>{tag}</span> : null}
    </button>
  )
}

// the app gets its own bar (UI2's DockTab, owner 12-17; the 12-02 native bar before it); the website keeps its dock
const Tab = IS_APP ? DockTab : WebTab

// The dock steps out of the way while a phone scrolls down a page and comes back on the first scroll up, at the top and
// at the very end of the page (owner 12-16, the way the big apps do it). Phones only. One passive listener for every
// scroller (scroll events don't bubble, so it listens in the capture phase), read once a frame. html.dock-away does the
// rest (app/dock-motion.css): on the website the dock only fades and sinks a few px, so it never crosses the ad rail
// under it; in the app (no ads) it slides off the bottom.
function useDockAway(key) {
  useEffect(() => { document.documentElement.classList.remove('dock-away') }, [key])
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia?.('(max-width: 900px)').matches) return
    const root = document.documentElement
    let last = new WeakMap(), raf = 0, pend = null
    const read = () => {
      raf = 0; const el = pend; pend = null; if (!el) return
      const top = el.scrollTop, prev = last.get(el) ?? top; last.set(el, top)
      const d = top - prev, end = top + el.clientHeight >= el.scrollHeight - 6
      if (top < 48 || end || d < -6) root.classList.remove('dock-away')
      else if (d > 8 && top > 120) root.classList.add('dock-away')
    }
    const onScroll = e => {
      const t = e.target, el = t === document || t === document.documentElement || t === document.body ? (document.scrollingElement || document.documentElement) : t
      if (!(el instanceof Element) || el.closest?.('.ag-dock, .ovh-tabbar, .ag-menu, .ag-sheet')) return
      pend = el; if (!raf) raf = requestAnimationFrame(read)
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => { document.removeEventListener('scroll', onScroll, { capture: true }); if (raf) cancelAnimationFrame(raf); root.classList.remove('dock-away') }
  }, [])
}

// Rewards waiting on the Daily screen
function useDailyBadge() {
  const p = useProgress()
  const missions = (p.day?.missions ?? []).filter(m => !m.claimed && m.n >= (missionDef(m.id)?.goal ?? Infinity)).length
  const streak = STREAK_REWARDS.filter(r => p.streak.count >= r.days && !p.streak.claimed?.[r.days]).length
  return missions + streak
}

function useShopBadge() {
  const p = useProgress()
  if (!IS_APP) return 0
  return (p.bp?.ready ?? 0) + (p.freeReady && p.signedIn ? 1 : 0)
}

startPresence()   // players online (lib/presence.js): once, for the app and the new website

// the HUD's classes on <html> (the app: the tab screens clear it, hud.css)
function HudClass({ on, solid }) {
  useEffect(() => {
    const r = document.documentElement
    r.classList.toggle('u2-hud-on', on); r.classList.toggle('u2-hud-solid', solid)
    return () => { r.classList.remove('u2-hud-on'); r.classList.remove('u2-hud-solid') }
  }, [on, solid])
  return null
}

export default function AppTabBar() {
  const [state, setState]       = useState(() => window.__bapPage ?? { page: 'splash', sport: 'nfl' })
  const homeV = useHomeView()   // the app's Home: 'play' (the game) or 'modes' (every mode), the dock's PLAY and MODES
  const [menuOpen, setMenuOpen] = useState(false)   // false | true (More) | 'pro' (More → BAP Pro)
  const [player, setPlayer]     = useState(null)    // { id, username }: their profile sheet
  const [shopTab, setShopTab]   = useState('featured')
  const [authOpen, setAuthOpen] = useState(false)
  const [screen, setScreen]     = useState(screenAtLoad)   // 'daily' | 'cards' | 'shop' | 'achievements' | null (a visit to /daily opens on it)
  useDockAway(`${state.page}|${screen ?? ''}`)   // (the dock comes back on every page and screen change)
  // its address and ads (lib/routes.js: /daily, /shop… over the page; a layout effect, as the games' page reports)
  useLayoutEffect(() => { routeScreen(screen) }, [screen])
  // Back / Forward onto a screen's address opens it; off one closes it
  useEffect(() => {
    const on = () => setScreen(s => { const want = parsePath().screen; return want ?? (s && routeScreenOf(s) ? null : s) })
    window.addEventListener('popstate', on)
    return () => window.removeEventListener('popstate', on)
  }, [])
  const badge = useDailyBadge()
  // the app: SHOP shows what waits there (Builder Pass rewards to claim, the daily drop), now Home no longer carries
  // the pass and drop panels (Home v2, owner 12-15). The website's dock is as before
  const shopBadge = useShopBadge()
  const progress = useProgress()
  const claimable = (progress.claimable || 0) + (progress.setsReady || 0)
  // What's New opens once after an update, on Home, for someone who has played before
  const playedBefore = (progress.stats?.seasons ?? 0) > 0
  useEffect(() => {
    if (state.page !== 'splash' || !playedBefore || whatsNewSeen() || new URLSearchParams(window.location.search).has('mg')) return
    const t = setTimeout(() => { markWhatsNewSeen(); if (!screenRef.current) { autoWhatsNew.current = true; setScreen('whatsnew') } }, 1200)
    return () => clearTimeout(t)
  }, [state.page, playedBefore])
  // The review screen (app only, rules in lib/reviewAsk.js), only ever on Home: right after the auto-opened What's
  // New of a major update, or on the first visit Home after the player's first finished season
  const screenRef = useRef(screen)
  screenRef.current = screen
  const autoWhatsNew = useRef(false)
  useEffect(() => { initReviewAsk(getProgress().stats?.seasons ?? 0) }, [])
  const openReview = kind => { markShown(kind, WHATS_NEW); setScreen('review') }
  const closeWhatsNew = () => {
    const auto = autoWhatsNew.current
    autoWhatsNew.current = false
    const kind = !auto || !REVIEW_ON || state.page !== 'splash' ? null : firstReviewDue() ? 'first' : majorReviewDue(WHATS_NEW) ? 'major' : null
    if (kind) openReview(kind)
    else setScreen(null)
  }
  useEffect(() => {
    // (What's New about to open on Home chains it instead)
    if (!REVIEW_ON || state.page !== 'splash' || !firstReviewDue() || (playedBefore && !whatsNewSeen())) return
    const t = setTimeout(() => { if (!screenRef.current && firstReviewDue()) openReview('first') }, 1200)
    return () => clearTimeout(t)
  }, [state.page, playedBefore])
  const activeRef = useRef('play')   // the lit tab, for the nav listener (set every render)
  // the app: the screen (Shop or Daily) another screen was opened from. Its X returns there, and that tab stays lit
  // while it's up (the Locker, the pass and Achievements opened from the Shop used to close to Home; audit 12-15)
  const backRef = useRef(null)
  // the tab just tapped, lit at once until its page arrives (owner 11-30: leaving Shop for Ranks lit HOME for a
  // moment in between, the screen closing before the page came, and the highlight flicked back and forth)
  const [pendingTab, setPendingTab] = useState(null)
  useEffect(() => { if (!pendingTab) return undefined; const t = setTimeout(() => setPendingTab(null), 1500); return () => clearTimeout(t) }, [pendingTab])
  const slideTo = to => slideIn(DOCK_TABS.has(to) || to === 'profile' || to === 'play' || to === 'home'
    ? Math.sign((TAB_ORDER[to === 'home' ? 'play' : to] ?? 2) - (TAB_ORDER[activeRef.current] ?? 2))
    : 1)

  useEffect(() => {
    const onPage = e => { backRef.current = null; setState(e.detail); setScreen(null); setPendingTab(null) }
    const onAuth = () => { setMenuOpen(false); setAuthOpen(true) }
    const onMenu = () => setMenuOpen(true)
    const onNav = e => {
      const [to, arg] = String(e.detail).split(':')
      // web: cards live on an account, so a guest gets the sign-in sheet
      if (to === 'cards' && !cardsOpen()) { setMenuOpen(false); setAuthOpen(true); return }
      if (to === 'pro') { setMenuOpen('pro'); return }
      slideTo(to)
      // (the app: a screen opened from the Shop or Daily remembers it, and its X goes back there, not to Home: backRef)
      if (['daily', 'shop', 'locker', 'soundlab', 'online', 'pass', 'cards', 'achievements', 'mglab', 'whatsnew'].includes(to)) { setMenuOpen(false); if (to === 'shop') setShopTab(arg || 'featured'); setScreen(prev => { backRef.current = IS_APP && (prev === 'shop' || prev === 'daily') && to !== prev ? prev : null; return to }) }
      else { backRef.current = null; setScreen(null) }
    }
    window.addEventListener('bap:page', onPage)
    // (a page set before this listened, e.g. opening /wiki directly, would leave the dock on the old page)
    if (window.__bapPage && window.__bapPage.page !== undefined) setState(s => (s.page === window.__bapPage.page && s.sport === window.__bapPage.sport ? s : window.__bapPage))
    window.addEventListener('bap:auth', onAuth)
    window.addEventListener('bap:menu', onMenu)
    window.addEventListener('bap:nav', onNav)
    const onPlayer = e => { if (e.detail?.id) setPlayer(e.detail) }
    if (new URLSearchParams(window.location.search).has('mg')) setScreen('mglab')
    window.addEventListener('bap:player', onPlayer)
    return () => {
      window.removeEventListener('bap:player', onPlayer)
      window.removeEventListener('bap:page', onPage)
      window.removeEventListener('bap:auth', onAuth)
      window.removeEventListener('bap:menu', onMenu)
      window.removeEventListener('bap:nav', onNav)
    }
  }, [])

  // The game's fixed SPIN/BUILD switch would float over an open Daily/Cards screen
  // (the sign-in sheet and a player's profile sheet count too: they are the game's own, over whatever mode is open,
  // and College Football's blue stays off them: cfb.css)
  useEffect(() => { document.documentElement.classList.toggle('ag-screen-open', !!screen || authOpen || !!player) }, [screen, authOpen, player])
  useEffect(() => { document.documentElement.classList.toggle('ag-acct', screen ? !PLAY_SCREENS.has(screen) : ACCT_PAGES.has(state.page)) }, [screen, state.page])
  // (Website: the bottom ad rail is measured into --web-rail by lib/railWatch.js, started in main.jsx: the dock,
  // screens and sheets sit above it)
  // Website: the app-look pages (home, profile) take the app's page styling
  // (the app too, owner 12-19: "the app ui style diverges from the website". The app is the website, wrapped: it wears
  // the website's own look, html.app-look, and ag-page on the same pages; its own differences are the html.is-app rules)
  useEffect(() => { document.documentElement.classList.toggle('ag-page', WEB_DOCK_ON.has(state.page)) }, [state.page])
  useEffect(() => { if (!IS_APP) return undefined; const r = document.documentElement; r.classList.add('app-look'); return () => r.classList.remove('app-look') }, [])
  // the native shell (app/ovh-shell.css): the tab bar's height for everything that keeps clear of it; ovh-nodock when
  // the bar is away (a head-to-head match), so a screen's own bottom bar drops to the edge
  const dockAway = HIDE_ON.has(state.page) || screen === 'review' || (!IS_APP && !screen && !WEB_DOCK_ON.has(state.page))   // (no tab bar on the review screen: owner 12-15)
  // (the app only: the website keeps its own dock and page clearances)
  useEffect(() => { if (!IS_APP) return; document.documentElement.classList.add('ovh-shell'); return () => document.documentElement.classList.remove('ovh-shell') }, [])
  useEffect(() => { if (IS_APP) document.documentElement.classList.toggle('ovh-dock-on', !dockAway) }, [dockAway])
  useEffect(() => { if (!IS_APP) return; document.documentElement.classList.add('u2-dock-on'); return () => document.documentElement.classList.remove('u2-dock-on') }, [])

  // (a screen opened over another screen, not over a page)
  const lastScreen = useRef(null), swapRef = useRef(false)
  if (screen !== lastScreen.current) { swapRef.current = !!screen && !!lastScreen.current; lastScreen.current = screen }
  const swapped = swapRef.current
  if (!IS_APP && !APP_LOOK) return null
  const hidden = HIDE_ON.has(state.page) || screen === 'review' || (!IS_APP && !screen && !WEB_DOCK_ON.has(state.page))
  // (the sign-in sheet is the profile's door for a guest: PROFILE stays lit under it, not the page behind; polish 12-02)
  const active0 = (screen && backRef.current) || screen || pendingTab || (IS_APP && authOpen ? 'profile' : state.page in TAB_FOR_PAGE ? TAB_FOR_PAGE[state.page] : 'play')
  // (the app: Home's MODES face lights MODES)
  const active = IS_APP && active0 === 'play' && homeV === 'modes' ? 'modes' : active0
  // Home itself, with nothing over it: only then does the Home button sit dimmed
  const atHome = state.page === 'splash' && !screen && !menuOpen && !authOpen && !player
  activeRef.current = active
  // in a live game every tab is a way out: it asks first (lib/liveLock.js)
  // (an open screen stays up until the tab's page has arrived, bap:page closes it: closing it first showed whatever
  // page was under it for a moment, owner 12-01; a tab whose page is already the one underneath closes it at once)
  const go = to => () => guardLeave(() => {
    const tab = to === 'home' ? 'play' : to
    backRef.current = null; setMenuOpen(false); setPendingTab(tab); slideTo(to)
    if (!screen || TAB_FOR_PAGE[state.page] === tab) setScreen(null)
    else setTimeout(() => setScreen(null), 1500)
    nav(to)
  })
  // a tab for the screen that's already open does nothing (it used to close it and
  // drop you on whatever page was underneath, often the profile)
  const open = which => () => { if (screen === which) return; guardLeave(() => { backRef.current = null; setMenuOpen(false); slideTo(which); setScreen(which) }) }
  // Daily, Shop and Cards: the X always goes Home (not back to whatever page was under
  // it); the profile's own screens (achievements, locker…) close back to the profile
  const closeHome = () => { backRef.current = null; setScreen(null); nav('home') }
  // (the profile's own screens close to whatever is under them; opened from the Shop or Daily in the app, back to it)
  const closeBack = () => { const b = backRef.current; backRef.current = null; if (b) slideIn(-1); setScreen(b) }

  // the menu pages (Home, Shop, Daily, Ranks, Profile): the seasonal skin shows there only (lib/xmas.js)
  const menuPage = !hidden && (screen ? screen === 'shop' || screen === 'daily' : ['splash', 'profile', 'leaderboard'].includes(state.page))
  // the app's top HUD (UI2): on the five tabs, with nothing over them (html.u2-hud-on: their screens start under it;
  // u2-hud-solid: a night band behind it where the page scrolls under, everywhere but Home's stage)
  // (Classic Home has its own top on Home: the player, coins and the menu, AppHomeClassic.jsx)
  // (Home is the website's Home in the app, owner 12-19: its own top row, the website's, stands in for the HUD there)
  const hudOn = IS_APP && menuPage && !authOpen && !player && !(state.page === 'splash' && !screen && homeV !== 'modes')
  const hudSolid = hudOn

  return (
    <>
      <XmasLayer on={menuPage} replay={`${state.sport}-${screen ?? state.page}`} />
      {hudOn && <Suspense fallback={null}><HudBar badge={claimable} /></Suspense>}
      <HudClass on={hudOn} solid={hudSolid} />
      {/* one screen swapped for another (Daily ↔ Shop): a solid floor under the incoming one while it slides in, so the
          page underneath never shows through its fade (owner 12-01: it flashed another screen) */}
      {screen && swapped && <div className="ag-screen-floor" aria-hidden="true" />}
      {screen && (
        <Suspense fallback={<div className="ag-screen ag-screen--wait" />}>
          {screen === 'daily' ? <AppDaily sport={state.sport} onClose={closeHome} />
            : screen === 'shop' ? <AppShop key={shopTab} tab={shopTab} onClose={closeHome} />
            : screen === 'locker' ? <AppLocker onClose={closeBack} />
            : screen === 'soundlab' ? <AppSoundLab onClose={closeBack} />
            : screen === 'online' ? <AppOnline sport={state.sport} onClose={() => setScreen(null)} />
            : screen === 'mglab' ? <MiniGameLab onClose={() => setScreen(null)} />
            : screen === 'whatsnew' ? <AppWhatsNew onClose={closeWhatsNew} />
            : screen === 'review' ? <AppReview onClose={() => setScreen(null)} />
            : screen === 'cards' ? <AppCards sport={state.sport} onClose={closeBack} />
            : screen === 'achievements' ? <AppAchievements onClose={closeBack} />
            : screen === 'pass' ? <AppPass onClose={closeBack} />
            : null}
        </Suspense>
      )}
      {/* the floor under the dock: the strip between it and the screen's bottom edge is the page's dark, not whatever
          scrolls behind it (the College Football card's blue showed there, and iPhone's Safari tints its bar from it) */}
      {!hidden && !IS_APP && <div className="ag-dock-floor" aria-hidden="true" />}
      {!hidden && (
        <nav className={IS_APP ? `ovh-tabbar u2-dock ovh-tabbar--${state.sport}` : `ag-dock ag-dock--${state.sport}`} aria-label="Main">
          {IS_APP ? (
            <>
              {/* the app (owner 12-19): the game in the middle as PLAY, the modes beside it; Profile is the HUD's avatar */}
              <Tab label="SHOP" Icon={IconBag} Line={IconBagLine} active={active === 'shop'} onClick={open('shop')} badge={shopBadge} />
              <Tab label="DAILY" Icon={IconCalendar} Line={IconCalendarLine} active={active === 'daily'} onClick={open('daily')} badge={badge} tag={progress.streak?.count > 1 ? progress.streak.count : null} tagKind="streak" />
              <Tab label="PLAY" home Icon={IconPlay} Line={IconPlay} active={active === 'play'} onClick={() => { setHomeView('play'); if (!atHome) go('home')() }} />
              <Tab label="MODES" Icon={GlyphModes} Line={GlyphModesLine} active={active === 'modes'} onClick={() => { setHomeView('modes'); if (!atHome) go('home')() }} />
              <Tab label="RANKS" Icon={IconPodium} Line={IconPodiumLine} active={active === 'leaderboard'} onClick={state.page === 'leaderboard' && !screen ? undefined : go('leaderboard')} />
            </>
          ) : (
            <>
            {/* the login streak's day on Daily (a reward to claim outranks it) */}
            <Tab label="SHOP" Icon={IconBag} Line={IconBagLine} active={active === 'shop'} onClick={open('shop')} badge={shopBadge} />
            <Tab label="DAILY" Icon={IconCalendar} Line={IconCalendarLine} active={active === 'daily'} onClick={open('daily')} badge={badge} tag={progress.streak?.count > 1 ? progress.streak.count : null} tagKind="streak" />
            {/* HOME: raised in the middle, lit green when it's the page */}
            <Tab label="HOME" home Icon={IconHome} Line={IconHome} active={active === 'play'} onClick={() => { if (!atHome) go('home')() }} />
            <Tab label="RANKS" Icon={IconPodium} Line={IconPodiumLine} active={active === 'leaderboard'} onClick={state.page === 'leaderboard' && !screen ? undefined : go('leaderboard')} />
            {/* unclaimed achievements and completed sets show here and on the profile's own buttons */}
            <Tab label="PROFILE" Icon={IconProfile} Line={IconProfileLine} active={['profile', 'locker', 'cards', 'achievements'].includes(active)} badge={claimable}
              onClick={state.page === 'profile' && !screen ? undefined : go('profile')} />
            </>
          )}
        </nav>
      )}
      {/* the More sheet slides back out when it closes */}
      <AnimatePresence>{menuOpen && <AppMenu key="menu" sport={state.sport} initialView={menuOpen === 'pro' ? 'pro' : 'menu'} onClose={() => setMenuOpen(false)} />}</AnimatePresence>
      {player && <Suspense fallback={null}><PlayerSheet player={player} isBucket={state.sport === 'bucket'} onClose={() => setPlayer(null)} /></Suspense>}
      {/* The games pick up the new session from Supabase's auth listener; then open the profile */}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} onAuth={() => setTimeout(() => nav('profile'), 400)} />}
      <AppToasts />
      <LiveLeave />
      {/* The season's rewards panel shows its own level-up, so hold this during a sim */}
      <LevelUp hold={state.page === 'sim'} />
    </>
  )
}
