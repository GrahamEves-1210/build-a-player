import { useEffect, useRef } from 'react'

// Playwire (Ramp) ads for the single-page site.
//
// Every page change goes through rampPage(): destroy every unit ('all'), wait
// for that to finish, then add exactly the units that page runs with one
// spaAds call (it also counts the pageview and sets the path explicitly, since
// the URL sync effects run after the page change). In-page units (rampAdd) wait
// for the same destroy, so a page change can't wipe a unit the new page just
// asked for. destroyUnits takes 'all' or slot names (e.g. pw-oop-left_rail),
// not unit types — rampDestroyType() maps a type to the slots that use it.

import { IS_APP } from './platform'

// ── The corner video's overlap check (owner 12-05: the live site lagged and its tab sat at gigabytes) ──────────────
// Playwire's corner video (their pageos build of 2026-12-01) keeps itself clear of "floating" page furniture: four times
// a second, and on every change to the page, it measures every painted element that sits under a position:fixed box.
// Our whole screen is one (.ag-home and the other screens are fixed scroll boxes), so on a desktop wide enough for the
// video (1440px+) it measured all ~1,200 elements of the app each time: about a third of a processor core with the page
// doing nothing. Their own setting overlapAllowedSelectors names what the video may overlap; with #root in it their walk
// stops at our app. Measured on the live site in Chrome: idle script 1.7s → 0.2s in every 6s, their script from ~1,900ms
// to ~20ms in 8s. The video still keeps clear of their own bottom rail, and our pages already leave its corner free.
// Their settings object can be swapped while their code starts, so it's checked often for the first two minutes and
// now and then after (a property check: no cost).
const allowOverlap = () => {
  try {
    const cfg = window.ramp?.activeConfig
    if (!cfg || typeof cfg !== 'object') return
    const ep = cfg.extra_params
    if (ep && typeof ep === 'object' && Array.isArray(ep.overlapAllowedSelectors) && ep.overlapAllowedSelectors.length) return
    cfg.extra_params = { ...(ep && typeof ep === 'object' ? ep : {}), overlapAllowedSelectors: ['#root'] }
  } catch {}
}
if (!IS_APP && typeof window !== 'undefined') {
  let n = 0
  const tick = () => { allowOverlap(); setTimeout(tick, ++n < 480 ? 250 : 3000) }
  tick()
}

const queue = fn => {
  window.ramp = window.ramp || {}
  window.ramp.que = window.ramp.que || []
  window.ramp.que.push(() => { allowOverlap(); return fn() })
}

// Every ad operation runs one at a time, in order, each finishing (its destroys and adds)
// before the next starts: two that overlapped (a rail refresh mid page change, e.g. NEW
// BUILD right after a spin) each added a bottom rail, and two rails stacked
let ready = Promise.resolve()
let pageGen = 0                       // bumped by every page change
const serial = job => {
  ready = ready.then(() => new Promise(resolve => {
    queue(() => { Promise.resolve().then(job).catch(() => {}).finally(resolve) })
  }))
  return ready
}

const OOP = type => ({ type })
// Off-page units by page kind (lib/routes.js picks: owner 2026-11-26). The five dock pages (Home, Daily, Shop, Ranks,
// Profile), Depth Chart and Career's hub run the left rail with the corner video and the bottom rail; every other page
// runs the corner video and the bottom rail. Never on a spin screen (rampNoLeftRail).
export const RAIL_UNITS = [OOP('corner_ad_video'), OOP('bottom_rail')]
export const DOCK_UNITS = [OOP('corner_ad_video'), OOP('left_rail'), OOP('bottom_rail')]
export const HOME_UNITS = DOCK_UNITS
// The pruned pages (owner 11-30: their smallest units cut for less clutter). Salary Cap and Depth Chart run the bottom
// rail alone; the season sims keep the corner video and the bottom rail (no left rail, no in-page unit)
export const RAIL_ONLY = [OOP('bottom_rail')]
export const RAIL_ONLY_PATH = /\/(salary(-cap)?|depth-chart|(?:final-drive|2-minute-drill)(?!\/spin))(\/|$)/
export const SIM_PATH = /\/simulate(\/|$)/
const railOnlyNow = () => { try { return RAIL_ONLY_PATH.test(window.location.pathname) || SIM_PATH.test(window.location.pathname) } catch { return false } }

// The bottom rail's slots, by name. A rail the player closed isn't always
// cleared by destroyUnits('all'), and then it's never requested again: it's
// removed by name too, so every request brings it back
const railSlots = () => Object.entries(window.ramp?.settings?.slots ?? {})
  .filter(([, s]) => s?.type === 'bottom_rail')
  .map(([name]) => name)
// Requests of the rail are kept at least this far apart (refreshing faster is
// what ad networks police)
export const RAIL_GAP_MS = 30000
let lastRail = 0

// A page change that wants exactly what's already running, inside the gap, leaves it running:
// tearing an ad down seconds after it loaded wastes the request and counts against viewability.
// Anything else on the page (an in-page unit the new page won't have) needs the full reset.
let lastPage = 0
let lastPageUnits = ''
const keepRunning = units => units && units === lastPageUnits && Date.now() - lastPage < RAIL_GAP_MS
  && Object.values(window.ramp?.settings?.slots ?? {}).every(s => !s?.type || units.split(',').includes(s.type))

// The units that float over the page only run where the page leaves them room. The corner
// video (bottom right) needs a window at least 1440 wide: narrower, it covered the dock's
// right end and the game's own panel (on a phone it sat on half the bottom rail). The left
// rail needs 1500: narrower, it covered the left of the page. The bottom rail always runs:
// everything keeps clear of it (--web-rail, AppTabBar).
// the narrowest window the left rail runs in: the page moves over for it (index.css --web-shift), never under it
export const RAIL_MIN = 1280
const wide = px => !!window.matchMedia?.(`(min-width: ${px}px)`).matches
const forScreen = ads => ads.filter(a => (a.type === 'corner_ad_video' ? wide(1440) : a.type === 'left_rail' ? wide(RAIL_MIN) && !noLeft && !liveGame : a.type === 'bottom_rail' ? !liveGame : true))

// ── No left rail on a spin screen ────────────────────────────────────────────────────────────────
// Anything that draws the spin wheels (SpinScreen, the team spin) holds this while it's up: the left rail's slots are
// taken down at once, and no left rail is added until the last one lets go, whatever page asked for it and whenever
// its request runs (a page change still in the queue checks again as it runs, and anything it added is removed).
// Its slots are hidden by CSS too while it's held (html.no-left-rail, index.css). Returns the release.
let noLeft = 0
const leftSlots = () => Object.entries(window.ramp?.settings?.slots ?? {}).filter(([, s]) => s?.type === 'left_rail').map(([name]) => name)
const dropLeft = () => { const l = leftSlots(); try { return l.length ? window.ramp.destroyUnits(l) : null } catch { return null } }
const noLeftNow = ads => ads.filter(a => !((noLeft || liveGame) && a.type === 'left_rail') && !(liveGame && a.type === 'bottom_rail'))

// ── A live Blacktop game: the corner video only ───────────────────────────────────────────────────
// The bottom rail sat on the game's controls (owner 11-26): while one is played (Blacktop Live's Game, an online
// Blacktop game) the bottom and left rails are taken down and nothing brings them back (a page change, rampRail,
// useRailOn, a mini game closing) until it ends. lib/routes.js holdLiveGame holds this and re-asks the page's units after.
let liveGame = 0
const railAndLeft = () => Object.entries(window.ramp?.settings?.slots ?? {}).filter(([, s]) => s?.type === 'bottom_rail' || s?.type === 'left_rail').map(([name]) => name)
const dropRails = () => { const l = railAndLeft(); try { return l.length ? window.ramp.destroyUnits(l) : null } catch { return null } }
export function rampLiveGame() {
  if (IS_APP) return () => {}
  liveGame++
  document.documentElement.classList.add('ads-live-game')
  serial(dropRails)
  let done = false
  return () => {
    if (done) return
    done = true
    if (--liveGame) return
    document.documentElement.classList.remove('ads-live-game')
    lastPageUnits = ''
  }
}
export function rampNoLeftRail() {
  if (IS_APP) return () => {}
  noLeft++
  document.documentElement.classList.add('no-left-rail')
  if (lastPageUnits.includes('left_rail')) lastPageUnits = lastPageUnits.split(',').filter(t => t !== 'left_rail').join()
  serial(dropLeft)
  let done = false
  return () => {
    if (done) return
    done = true
    noLeft--
    if (noLeft) return
    document.documentElement.classList.remove('no-left-rail')
    // the page under it wants the rail (nothing changed page in the same commit): it comes back
    Promise.resolve().then(() => {
      if (noLeft || inGame || !pageWants || !forScreen(pageWants.ads).some(a => a.type === 'left_rail') || lastPageUnits.split(',').includes('left_rail')) return
      lastPageUnits = ''
      rampPage(pageWants)
    })
  }
}

// A sport switch (lib/sportSwitch.js) is a new page load to Playwire, as the reload it replaced was: the new game's
// first rampPage tears everything down and adds its units with one spaAds (countPageview), never the soft keep or the
// same-units-in-the-gap keep an in-game page change gets
export function rampFreshPage() { lastPageUnits = ''; lastPage = 0 }

// ads: units to add after the destroy ([] = none)
// soft: the same units already up stay up, however long ago they came (the dock's own pages, Home, Ranks and Profile: the rail
// reloading there read as the ad refreshing for nothing, the owner 11-13)
export function rampPage({ ads: wanted = [], path, soft = false } = {}) {
  pageWants = { ads: wanted, path }; inPage = []
  if (inGame) return ready
  const ads = forScreen(wanted)
  const units = ads.map(a => a.type).join()
  if (keepRunning(units)) return ready
  // soft (Ranks, Profile): the same rail and corner units stay up as they are; only the last page's own in-page units
  // (Home's, the spin's 320x50) are taken down. Home carried in-page ads, so the old check never held and the rail reloaded
  if (soft && units && units === lastPageUnits) {
    const keep = units.split(',')
    return serial(() => {
      const extra = Object.entries(window.ramp?.settings?.slots ?? {}).filter(([, sl]) => sl?.type && !keep.includes(sl.type)).map(([name]) => name)
      try { return extra.length ? window.ramp.destroyUnits(extra) : null } catch { return null }
    })
  }
  lastPage = Date.now()
  lastPageUnits = units
  pageGen++
  return serial(() => {
    let destroyed
    try { destroyed = window.ramp.destroyUnits('all') } catch { destroyed = null }
    return Promise.resolve(destroyed)
      .catch(() => {})
      .then(() => { const left = railSlots(); return left.length ? window.ramp.destroyUnits(left) : null })
      .catch(() => {})
      .then(() => {
        if (!ads.length) return
        if (ads.some(a => a.type === 'bottom_rail')) lastRail = Date.now()
        const now = noLeftNow(ads)
        if (!now.length) return
        return Promise.resolve(window.ramp.spaAds({ ads: now, countPageview: true, ...(path ? { path } : {}) }))
          .then(() => (liveGame ? dropRails() : noLeft ? dropLeft() : null))   // (a spin screen or a live game came up while it loaded)
      })
  })
}

// In-page units (e.g. { type: 'standard_iab_cntr1', selectorId: 'ramp-cntr1-sim' })
export function rampAdd(ads) {
  // (no in-page units on the rail-only pages)
  if (railOnlyNow()) ads = ads.filter(a => !/^standard_iab/.test(a.type))
  if (!ads.length) return
  inPage.push(...ads)
  if (inGame) return
  // read `ready` after the current render's effects, so a page change in the
  // same commit is waited for too
  Promise.resolve().then(() => serial(() => { const now = noLeftNow(ads); return now.length ? window.ramp.spaAddAds(now) : null }))
}

// Destroy every slot of one unit type (destroyUnits wants slot names)
// (after any page change in progress, which may already have removed them)
export function rampDestroyType(type) {
  Promise.resolve().then(() => serial(() => {
    const slots = Object.entries(window.ramp?.settings?.slots ?? {})
      .filter(([, s]) => s?.type === type)
      .map(([name]) => name)
    return slots.length ? window.ramp.destroyUnits(slots) : null
  }))
}

// The rewarded video (lib/rewardedAd.js): asked for only while its offer is on screen (each spaAddAds is a real
// ad request), and taken down when the offer goes. Not kept in inPage: a mini game closing doesn't bring it back
const REWARDED_UNIT = 'rewarded_ad_video'
export function rampRewardedAdd() {
  if (inGame) return
  Promise.resolve().then(() => serial(() => window.ramp.spaAddAds([{ type: REWARDED_UNIT }])))
}
export const rampRewardedDestroy = () => rampDestroyType(REWARDED_UNIT)

// The 320x50 under the spin wheels (Playwire, 2026-11-13: a container with this id, and a spaAddAds of
// { type: '320x50', selectorId } when the spin button is pressed). Phones on the website only: the slot is
// hidden everywhere else (app-game.css .spin-ad-slot), and a hidden slot is never asked for. At most once every
// RAIL_GAP_MS while one is showing; its old slot is removed first so two never stack
export const SPIN_AD_ID = 'ramp-cntr1-spin-mob-1'
const SPIN_AD_TYPE = '320x50'
// the build screen's second 320x50 (mobile leaderboard), above the Starters Only / Sandbox card (owner 11-30)
export const SANDBOX_AD_ID = 'ramp-cntr1-spin-mob-2'
export const SANDBOX_AD_TYPE = SPIN_AD_TYPE
let lastSpinAd = 0
export function rampSpinAd() {
  if (inGame || IS_APP) return
  if (document.documentElement.classList.contains('ads-hidden')) return
  const el = document.getElementById(SPIN_AD_ID)
  if (!el || !el.offsetParent) return
  if (Date.now() - lastSpinAd < RAIL_GAP_MS && el.childElementCount) return
  lastSpinAd = Date.now()
  Promise.resolve().then(() => serial(() => {
    // (only the spin's own: the build screen's second 320x50, SANDBOX_AD_ID, stays up)
    const mine = s => String(s?.selectorId ?? s?.element?.id ?? s?.el?.id ?? '') !== SANDBOX_AD_ID
    const slots = Object.entries(window.ramp?.settings?.slots ?? {}).filter(([, s]) => s?.type === SPIN_AD_TYPE && mine(s)).map(([name]) => name)
    let gone
    try { gone = slots.length ? window.ramp.destroyUnits(slots) : null } catch { gone = null }
    return Promise.resolve(gone).catch(() => {}).then(() => {
      if (!document.getElementById(SPIN_AD_ID)) return
      // (the build screen's second 320x50 comes back with it: a destroy by type can take it down too, and it
      // showed for a second, then went, owner 11-30)
      const sb = document.getElementById(SANDBOX_AD_ID)
      return window.ramp.spaAddAds([{ type: SPIN_AD_TYPE, selectorId: SPIN_AD_ID }, ...(sb && sb.offsetParent ? [{ type: SPIN_AD_TYPE, selectorId: SANDBOX_AD_ID }] : [])])
    })
  }))
}

// The season sim's 320x50 under the team bar (owner 12-18, components/sim/SimKit.jsx SimAd): phones on the website
// only (the slot is hidden everywhere else, and a hidden slot is never asked for). Asked for once as the season opens
// and kept on every stage to the report: the stages are one page, so nothing takes it down until he leaves (rampPage)
// or a mini game opens (it comes back with the page's other in-page units when the game closes: rampAdd's inPage)
export const SIM_AD_ID = 'ramp-cntr1-sim-mob'
export function rampSimAd() {
  if (inGame || IS_APP) return
  if (document.documentElement.classList.contains('ads-hidden')) return
  const el = document.getElementById(SIM_AD_ID)
  if (!el || !el.offsetParent || el.childElementCount) return
  rampAdd([{ type: SPIN_AD_TYPE, selectorId: SIM_AD_ID }])
}

// The mini game's result screen 320x50 (owner 12-18, MiniGameLab AfterKeys): under GO AGAIN / ALL GAMES once a game is
// over. The one unit a mini game allows: asked for as the result shows (never while the game's being played), taken down
// the moment the next game starts or he leaves. html.mg-ad lifts ads-hidden off this slot alone (index.css); the rail and
// the rest stay down. Website phones only (hidden above 768px, so never asked for there); never in the app or for an
// ad-free player (a mini game hid the ads only if they were showing: hidHere). At most once every RAIL_GAP_MS: a quick
// GO AGAIN, GO AGAIN, GO AGAIN doesn't ask each time (the slot isn't drawn on those)
export const MG_AD_ID = 'ramp-cntr1-mg-result'
let lastMgAd = 0
export function mgResultAdOk() {
  if (IS_APP || Date.now() - lastMgAd < RAIL_GAP_MS) return false
  return inGame ? hidHere : !document.documentElement.classList.contains('ads-hidden')
}
// (call as the slot mounts; returns the take-down for its unmount)
export function rampMgResultAd() {
  if (IS_APP) return () => {}
  const root = document.documentElement
  root.classList.add('mg-ad')
  const el = document.getElementById(MG_AD_ID)
  if (!el || !el.offsetParent) { root.classList.remove('mg-ad'); return () => {} }
  lastMgAd = Date.now()
  serial(() => (document.getElementById(MG_AD_ID) ? window.ramp.spaAddAds([{ type: SPIN_AD_TYPE, selectorId: MG_AD_ID }]) : null))
  return () => {
    root.classList.remove('mg-ad')
    serial(() => {
      const slots = Object.entries(window.ramp?.settings?.slots ?? {}).filter(([, s]) => String(s?.selectorId ?? s?.element?.id ?? s?.el?.id ?? '') === MG_AD_ID).map(([name]) => name)
      return slots.length ? window.ramp.destroyUnits(slots) : null
    })
  }
}

// The bottom rail on its own, between page changes (a tab in the nav, a spin):
// its slots removed, then requested again, closed or not. At most once every
// RAIL_GAP_MS; never for ad-free players
export function rampRail() {
  if (inGame || liveGame) return
  if (Date.now() - lastRail < RAIL_GAP_MS) return
  if (document.documentElement.classList.contains('ads-hidden')) return
  lastRail = Date.now()
  const gen = pageGen
  Promise.resolve().then(() => serial(() => {
    if (gen !== pageGen) return                 // a page change came in: it brings its own rail
    const slots = railSlots()
    let gone
    try { gone = slots.length ? window.ramp.destroyUnits(slots) : null } catch { gone = null }
    return Promise.resolve(gone).catch(() => {}).then(() => {
      if (gen !== pageGen || liveGame || document.querySelector('[id^="pw-oop-bottom_rail"]')) return   // never a second rail on the page
      return window.ramp.spaAddAds([{ type: 'bottom_rail' }])
    })
  }))
}

// The rail again when a mode moves on without a page change (the next screen of
// a season, a Career game, a Squad Builder screen, a Blacktop game, an auction lot):
// whenever `key` changes after the first render. rampRail keeps it to once
// every RAIL_GAP_MS, so a fast-changing key costs nothing extra.
export function useRailOn(key) {
  const seen = useRef(key)
  useEffect(() => {
    if (seen.current === key) return
    seen.current = key
    rampRail()
  }, [key])
}

// ── /minigame: no ads while a mini game is open ─────────────────────────────
// A video and a rail running beside a canvas game cost it frames, so a mini game gets its own address
// with nothing on it. The address replaces the current one (no new history entry, so Back never lands
// on it) and is put back the moment the game closes. A refresh there goes back to the page the game was opened from;
// Forward onto it goes Home.
const GAME_PATH = '/minigame'
const leaveGameUrl = to => { if (window.location.pathname === GAME_PATH) window.history.replaceState(window.history.state, '', to) }
// (the page it was opened from: this tab's, kept as the game opened; this runs as the site loads, before main.jsx picks
// football's or basketball's app by the address, so a reload in basketball Franchise's key moment comes back to /bucket)
const openedFrom = () => { try { const s = sessionStorage.getItem('bap_mg_from'); return s && s[0] === '/' && s[1] !== '/' && !s.startsWith(GAME_PATH) ? s : '/' } catch { return '/' } }
if (!IS_APP && typeof window !== 'undefined') {
  leaveGameUrl(openedFrom())
  window.addEventListener('popstate', () => { if (!games) leaveGameUrl('/') })
}
let inGame = false, games = 0, cameFrom = '/', adsBack = 0, hidHere = false
let pageWants = null, inPage = []
// url: false keeps the address as it is (a screen that runs ad-free where it stands: adsOffHere)
export function minigameOpen({ url = true } = {}) {
  if (IS_APP) return () => {}
  clearTimeout(adsBack)
  games++
  if (url && window.location.pathname !== GAME_PATH) {
    cameFrom = window.location.pathname + window.location.search + window.location.hash
    try { sessionStorage.setItem('bap_mg_from', cameFrom) } catch {}   // (a reload here goes back to it: openedFrom)
    window.history.replaceState(window.history.state, '', GAME_PATH + window.location.search)
  }
  if (!inGame) {
    inGame = true
    pageGen++
    const root = document.documentElement
    if (!root.classList.contains('ads-hidden')) { root.classList.add('ads-hidden'); hidHere = true }   // (the rail's room goes too)
    // (the left rail stays on in a mini game, desktop ≥1500 only, never for ad-free players: it sits beside the game,
    // owner 11-27. Everything else comes down)
    const keepLeft = hidHere && wide(RAIL_MIN) && !noLeft && !liveGame
    if (keepLeft) document.documentElement.classList.add('mg-left')
    Promise.resolve().then(() => serial(() => {
      const slots = Object.entries(window.ramp?.settings?.slots ?? {})
      const drop = slots.filter(([, sl]) => !(keepLeft && sl?.type === 'left_rail')).map(([name]) => name)
      let gone
      try { gone = keepLeft ? (drop.length ? window.ramp.destroyUnits(drop) : null) : window.ramp.destroyUnits('all') } catch { gone = null }
      return Promise.resolve(gone).catch(() => {}).then(() => { const left = railSlots(); return left.length ? window.ramp.destroyUnits(left) : null })
        .then(() => (keepLeft && !leftSlots().length && inGame ? window.ramp.spaAddAds([{ type: 'left_rail' }]) : null))
    }))
  }
  let closed = false
  return () => {
    if (closed) return
    closed = true
    games--
    if (games) return
    if (url) { leaveGameUrl(cameFrom); window.dispatchEvent(new Event('bap:minigame-closed')) }   // (lib/routes.js)
    // (a wait for the ads: the next drill in a combine, or AGAIN, opens straight away)
    adsBack = setTimeout(() => {
      if (games || !inGame) return
      inGame = false
      document.documentElement.classList.remove('mg-left')
      const root = document.documentElement
      if (!hidHere) return   // an ad-free player: nothing to bring back
      hidHere = false
      root.classList.remove('ads-hidden')
      lastPageUnits = ''
      const held = inPage.filter(a => !a.selectorId || document.getElementById(a.selectorId))
      if (pageWants) rampPage(pageWants)
      if (held.length) rampAdd(held)
    }, 500)
  }
}

// A screen with no ads at all while it's up, on the address it's on (every unit taken down, none added, the rail's
// room gone): the same as a mini game without the mini game's address. Returns the way back
export const adsOffHere = () => minigameOpen({ url: false })
