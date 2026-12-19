import { StrictMode, lazy, Suspense, useEffect, useLayoutEffect, useState, startTransition } from 'react'

// Adds touch class on first touch — CSS uses this to kill sticky :hover states
document.addEventListener('touchstart', function() {
  document.documentElement.classList.add('is-touch')
}, { passive: true, once: true })

if (/Twitter|XInApp/i.test(navigator.userAgent)) {
  document.documentElement.classList.add('is-x-browser')
}

if (/Android/i.test(navigator.userAgent)) {
  document.documentElement.classList.add('is-android')
}

if (/Mac/.test(navigator.platform) && !/iPhone|iPad/.test(navigator.userAgent)) {
  document.documentElement.classList.add('is-mac')
}

if (/iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)) {
  document.documentElement.classList.add('is-tablet')
}
import { createRoot } from 'react-dom/client'
import { AppMotion } from './lib/motion'
import UsernamePrompt from './components/UsernamePrompt'
import PasswordReset from './components/PasswordReset'
import { HelmetProvider, Helmet } from 'react-helmet-async'
import './index.css'
import './app-game.css'
import './styles/top-light.css'   // the top light on raised surfaces (app + the website's app look), after app-game.css so it wins
import './styles/bap-ui.css'   // the design system: --bap-* tokens and .bap-* primitives (DESIGN-SYSTEM.md)
import './styles/nav-hud.css'   // the website's build and sim top bar as Home's top, and the joined sound + settings key
import './styles/sim-dialogs.css'   // Simulate Season's team picker and award popups, as they were (the season pages are the sim kit's)
import './styles/native-app.css'   // the phone app only (html.is-app): safe corners, no web tells
import './components/app/skeleton.css'   // loading placeholders and their per-block shine (components/app/Skeleton.jsx), every screen's
// Football and basketball are two games: a visit loads only the one it's on (and, on Home, warms the others for a
// switch: lib/sportSwitch.js)
const LOAD = {
  nfl: () => import('./App.jsx'),
  bucket: () => import('./components/BucketApp.jsx'),
  // Soccer, the third game (/soccer): only while it's switched on (lib/soccerLive.js)
  soccer: () => import('./components/SoccerApp.jsx'),
  // Baseball, the fourth game (/baseball): only while it's switched on (lib/baseballLive.js)
  baseball: () => import('./components/BaseballApp.jsx'),
}
const GAME = { nfl: lazy(LOAD.nfl), bucket: lazy(LOAD.bucket), soccer: lazy(LOAD.soccer), baseball: lazy(LOAD.baseball) }
import { SOCCER_LIVE, SOCCER_SOON } from './lib/soccerLive'
import { BASEBALL_LIVE } from './lib/baseballLive'
import { sportAt, startSports, onSportSwap, setSportLoaders, rootGen } from './lib/sportSwitch'
import SportWipe from './components/app/SportWipe'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { healAndReload } from './lib/chunkHeal'
import { initAppInfra, AppInfra } from './lib/appInfra'; initAppInfra()   // error log, deep links, notifications, rating, version (lib/appInfra.js)
import { APP_CLEAN } from './lib/appClean'
import { IS_APP, APP_LOOK, APP_PLATFORM, APP_ART } from './lib/platform'
// App shell (dock, Daily, Cards, shop, toasts). The website loads it too for
// the app-look home and profile screens (APP_LOOK in lib/platform.js).
const AppTabBar = (IS_APP || APP_LOOK) ? lazy(() => import('./components/AppTabBar.jsx')) : null
// the daily Trait Auction tournament's screen: an entrant's rooms, over whatever's on (components/app/TourneyHost.jsx)
const TourneyHost = (IS_APP || APP_LOOK) ? lazy(() => import('./components/app/TourneyHost.jsx')) : null

if (IS_APP) {
  document.documentElement.classList.add('is-app')
  // the clean look (lib/appClean.js): html.u3, components/app/ui2/clean.css
  if (APP_CLEAN) { document.documentElement.classList.add('u3'); import('./components/app/ui2/clean.css').then(() => Promise.all([import('./components/app/ui2/clean-shop.css'), import('./components/app/ui2/clean-tabs.css'), import('./components/app/ui2/clean-build.css'), import('./components/app/ui2/clean-career.css'), import('./components/app/ui2/clean-motion.css'), import('./components/app/ui2/clean-art.css')])).catch(() => {}) }
  // no sticky hover after a tap, the scrollbar only while scrolling (lib/nativeApp.js)
  import('./lib/nativeApp').then(m => m.initNativeApp()).catch(() => {})
  // UI2's look for the season sim, Career and College (screens shared with the website): the app only loads it
  import('./components/app/ui2/modes.js').catch(() => {})
  // Android's WebView is far slower at live blur and big animated layers than iOS (app-game.css)
  if (APP_PLATFORM === 'android') document.documentElement.classList.add('is-android')
  // No pinch/auto zoom in the app: iOS zooms into any focused field under 16px
  // (chat, search); a fixed scale keeps the screen still while you type.
  document.querySelector('meta[name="viewport"]')?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover')
}
// Website with the app look: the app's colours and type (app-game.css)
if (!IS_APP && APP_LOOK) document.documentElement.classList.add('app-look')
// Sound effects, haptics and confetti (lib/juice.js); sound starts off on the website
if (IS_APP || APP_LOOK) import('./lib/juice').then(m => m.initJuice()).catch(() => {})
// XP, coins, streak, missions, cards (lib/progress.js)
if (IS_APP || APP_LOOK) import('./lib/progress').then(m => m.initProgress()).catch(() => {})
// Cosmetic effects pause while they're off screen (lib/fxPause.js)
if (IS_APP || APP_LOOK) import('./lib/fxPause').then(m => m.initFxPause()).catch(() => {})
// App: Discord sign-in comes back through the app's own link
if (IS_APP) import('./lib/appAuth').then(m => m.initAppAuth()).catch(() => {})
// which App Store the phone shops in (buying is offered only on the US one: lib/storefront.js)
if (IS_APP) import('./lib/storefront').then(m => m.loadStorefront()).catch(() => {})

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(regs => {
    if (regs.length > 0) {
      Promise.all(regs.map(r => r.unregister())).then(() => window.location.reload())
    }
  })
}

// A deploy replaced the files an open tab still asks for, or the browser kept a bad copy of one: fetch them again past
// the cache and reload (lib/chunkHeal.js; at most once a minute, never a loop). The error still goes up to the error
// boundary, which shows a plain backdrop until the reload (holding it back left React a missing component: "reading
// 'default'").
window.addEventListener('vite:preloadError', e => { healAndReload(e.payload) })

// /soccer while soccer is off: its Home under the COMING SOON board (SOCCER_SOON), or football's Home without it
if (!(SOCCER_LIVE || SOCCER_SOON) && window.location.pathname.startsWith('/soccer')) window.history.replaceState({}, '', '/')
// /baseball while baseball is off is football's Home (nothing about baseball shows until BASEBALL_LIVE)
if (!BASEBALL_LIVE && window.location.pathname.startsWith('/baseball')) window.history.replaceState({}, '', '/')
// the game this address opens; its app theme on <html> (is-bucket orange, is-soccer black and white, is-baseball cream,
// red and navy), kept right by every switch after (lib/sportSwitch.js)
const firstSport = sportAt()
// index.html's title, under every game's own: football's Home has none of its own, and react-helmet-async leaves the
// last game's title up when that game unmounts (a switch from basketball kept Build-A-Bucket's). A prerendered page
// (the wiki, About: scripts/prerender-pages.mjs) carries its own title, and the site's on <html data-site-title>
const BOOT_TITLE = document.documentElement.dataset.siteTitle || document.title
setSportLoaders(LOAD)
startSports(firstSport)

// The game on screen. A sport switch (or Back/Forward across sports) swaps it in place, no reload: the old game
// unmounts, the new one mounts on the address just pushed (lib/sportSwitch.js). A transition keeps the old one up
// until the new one's chunk is in (Home warms them), so nothing blanks the dock or the prompts meanwhile.
function Game() {
  const [on, setOn] = useState({ sport: firstSport, gen: rootGen() })
  useEffect(() => onSportSwap(sport => startTransition(() => setOn({ sport, gen: rootGen() }))), [])
  // the old Home's switch slid its thumb over while it went: the new Home stands on its own
  useLayoutEffect(() => {
    if (!on.gen) return
    const html = document.documentElement
    html.classList.remove('ag-sport-leaving')
    html.style.removeProperty('--sport-to')
    delete html.dataset.sportTo
    window.dispatchEvent(new Event('bap:sport-shown'))   // (the wipe over it can go: SportWipe.jsx)
  }, [on])
  const G = GAME[on.sport] ?? GAME.nfl
  return <><Helmet><title>{BOOT_TITLE}</title></Helmet><G key={on.gen} /></>
}

// the boot guard in index.html: the app's code is running
window.__bapStarted = true

// The app's launch screen (index.html, the light coming up on the icon's goat and stripes) stays until the app is ready: the code is
// running now, then the fonts, the account (who's signed in, their coins, level and seasons, so home doesn't open as a
// guest and then change), the first real screen drawn and its pictures. It plays its own second while this loads and
// never holds the app past it (BOOT_MIN 0: the old logo animation held it 1.6 s); nothing it waits on can hold it past its cap.
const BOOT_MIN = 0
window.__bapLoad?.(0.6)
try { document.fonts?.ready?.then(() => window.__bapLoad?.(0.7)) } catch {}
function dropLoader() {
  if (!document.getElementById('bap-loader')) return
  const root = document.getElementById('root')
  const t0 = performance.now()
  const cap = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))])
  const ready = () => root && root.children.length > 0 && root.querySelector('.ag-screen, .ag-home, main, .game-layout, .ag-shell, section, header')
  const account = (IS_APP || APP_LOOK)
    ? cap(import('./lib/progress').then(m => { m.prefetchPlayersOfDay(); return Promise.all([m.progressSettled, m.cachedPlayersOfDay()]) }), 3000).catch(() => {})
    : Promise.resolve()
  account.then(() => window.__bapLoad?.(0.85))
  const drawn = new Promise(r => {
    const tick = () => (ready() || performance.now() - t0 > 12000 ? r() : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  })
  Promise.all([account, drawn])
    .then(() => cap(Promise.all([...root.querySelectorAll('img')].filter(img => img.getBoundingClientRect().top < innerHeight).map(img => (img.complete ? 0 : img.decode().catch(() => 0)))), 2000))
    .then(() => {
      window.__bapLoad?.(0.95)
      setTimeout(() => requestAnimationFrame(() => window.__bapLoaded?.()), Math.max(0, BOOT_MIN - performance.now()))
      // the app's own files are on the phone: warm the screens people open next
      if (IS_APP) (window.requestIdleCallback ?? (f => setTimeout(f, 1500)))(() => {
        for (const f of [() => import('./components/SimPage'), () => import('./components/app/AppCareer'), () => import('./components/app/AppTraitAuction'), () => import('./components/app/AppSquad')]) f().catch(() => {})
      })
    })
}

// the website's bottom rail: under the nav, its close button on top (lib/railLayer.js)
if (!IS_APP) import('./lib/railLayer').then(m => m.startRailLayer()).catch(() => {})
// and measured into --web-rail, which every layout keeps clear of (lib/railWatch.js)
if (!IS_APP) import('./lib/railWatch').then(m => m.startRailWatch()).catch(() => {})
// dev server only: ?rail puts a simulated rail on the page and outlines anything left under it (lib/railGuard.js)
// the sport tiles, soccer's colour on every screen and the tutorial's hand on SPIN (components/app/app-brand.css): on the
// website too, as the owner saw and approved them on localhost (owner 12-17: the push was missing them, they were
// dev-server only). The class keeps its old name
document.documentElement.classList.add('dev-brand')
if (import.meta.env.DEV && !IS_APP) import('./lib/railGuard').then(m => m.startRailGuard()).catch(() => {})

// dev server only: ?sixty=play opens SIXTY FEET's game screen on practice against the CPU, ?sixty=turn its turn screen
// static (components/sixty/SixtyDev.jsx)
const SixtyDev = import.meta.env.DEV && /[?&]sixty=play\b/.test(location.search) ? lazy(() => import('./components/sixty/SixtyDev.jsx')) : null
// The app: jerseys and team tags in place of photos and logos (lib/appArt.js), in before the first picture
const start = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <HelmetProvider>
        <AppMotion>
          {/* (one boundary: the game mounts before the dock, as it did when it wasn't lazy) */}
          <Suspense fallback={null}>
            <Game />
            <UsernamePrompt />
            <PasswordReset />
            {AppTabBar && <Suspense fallback={null}><AppTabBar /></Suspense>}
            {TourneyHost && <Suspense fallback={null}><TourneyHost /></Suspense>}
            {SixtyDev && <Suspense fallback={null}><SixtyDev /></Suspense>}
          </Suspense>
          <SportWipe />
        </AppMotion>
      </HelmetProvider>
      <AppInfra />
    </ErrorBoundary>
  </StrictMode>,
)
// and the leagues' trademarks out of its copy (lib/appTerms.js; after appArt, whose <img> hook it keeps)
if (APP_ART) import('./lib/appArt').then(m => m.installAppArt()).then(() => import('./lib/appTerms')).then(m => m.installAppTerms()).catch(() => {}).finally(start)
else start()
// the native splash waits for the loading screen (capacitor.config.json); index.html
// lets it go once its first frame (the same picture) is drawn, and this is the backup
// once the app's code runs when there's no launch screen (a later page load)
if (IS_APP && !document.getElementById('bap-loader')) import('@capacitor/splash-screen').then(m => m.SplashScreen.hide({ fadeOutDuration: 150 })).catch(() => {})
dropLoader()
