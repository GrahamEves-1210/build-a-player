// Switching sport without a reload (owner, 2026-11-28).
//
// Each sport is its own game root (App, BucketApp, SoccerApp, BaseballApp: main.jsx picks it by the address). A switch
// used to load the other game's page; now it pushes the other game's address and swaps the mounted root in place: the
// old game unmounts (its effects clean up its listeners, timers and classes), the new one mounts and reads the address
// as a fresh load would. Back/Forward across sports swap the root the same way (popstate).
//
// What a fresh load reset that a swap has to reset by hand:
//   - each game's "read at load" values (the page the address names, a shared build, a saved build to resume):
//     rootGen() counts the roots mounted, and each game re-reads them when it changes (perRoot / its boot())
//   - the sport's theme class on <html> (is-bucket, is-soccer, is-baseball)
//   - the address book-keeping and the ads (lib/routes.js routeRootChange, lib/ads.js rampFreshPage): the new game's
//     first page goes through rampPage as a new page, the same single spaAds a reload's first page made
//   - window.__bapPage (deep links wait for the new game's first report: lib/deepLinks.js whenReady)
// The classic look (Settings → Classic look: no dock, the old splash, colour themes) keeps the reload.

import { IS_APP, APP_LOOK } from './platform'
import { SOCCER_LIVE, SOCCER_SOON } from './soccerLive'
import { BASEBALL_LIVE } from './baseballLive'
import { sportOfPath, PREFIX, keptQuery, routeRootChange } from './routes'
import { rampFreshPage } from './ads'
import { guardLeave } from './liveLock'

// the game an address opens (main.jsx's rule: soccer and baseball only while they're on)
export function sportAt(pathname = window.location.pathname) {
  const s = sportOfPath(pathname)
  if (s === 'soccer' && !(SOCCER_LIVE || SOCCER_SOON)) return 'nfl'
  if (s === 'baseball' && !BASEBALL_LIVE) return 'nfl'
  return s
}

// the swap needs the dock's look (APP_LOOK); the classic look reloads as before
export const CAN_SWAP = IS_APP || APP_LOOK

// how many game roots have mounted this visit (0: the one the page loaded with)
let gen = 0
export const rootGen = () => gen
// a value read once per game root (in place of once per page load)
export function perRoot(fn) {
  let at = -1, v
  return () => { if (at !== gen) { at = gen; v = fn() } return v }
}

const THEME = { bucket: 'is-bucket', soccer: 'is-soccer', baseball: 'is-baseball' }
function theme(sport) {
  if (!CAN_SWAP) return
  const html = document.documentElement
  for (const [s, c] of Object.entries(THEME)) html.classList.toggle(c, s === sport)
}

let current = null
const subs = new Set()
export const currentSport = () => current
// main.jsx's root: fn(sport, how) on every swap ('push': a switch, 'pop': Back/Forward)
export const onSportSwap = fn => { subs.add(fn); return () => subs.delete(fn) }

// The chunk each game is in (main.jsx's lazy roots use the same), so a switch can warm them first
const LOADERS = {}
export const setSportLoaders = l => Object.assign(LOADERS, l)
export const prefetchSport = s => { try { return LOADERS[s]?.() ?? Promise.resolve() } catch { return Promise.resolve() } }
// Home, idle: the other games' chunks, so a first switch is as quick as the rest
let warmed = false
export function prefetchSports() {
  if (warmed || !CAN_SWAP) return
  warmed = true
  const idle = window.requestIdleCallback ?? (f => setTimeout(f, 1200))
  const others = Object.keys(LOADERS).filter(s => s !== current && (s !== 'soccer' || SOCCER_LIVE || SOCCER_SOON) && (s !== 'baseball' || BASEBALL_LIVE))
  const next = () => { const s = others.shift(); if (s) idle(() => { prefetchSport(s).catch(() => {}).finally(next) }, { timeout: 4000 }) }
  // (after the first screen's own pictures and data: a few seconds in, one game at a time, each when the page is idle)
  setTimeout(next, 2500)
}

export function startSports(sport) {
  current = sport
  theme(sport)
  // (after lib/routes.js's own listener, which marks the landing as a Back/Forward: routeRootChange keeps that)
  window.addEventListener('popstate', () => {
    const to = sportAt()
    if (to !== current) swap(to, 'pop')
  })
}

function swap(to, how) {
  current = to
  gen++
  window.__bapPage = null
  theme(to)
  routeRootChange()
  rampFreshPage()
  subs.forEach(f => { try { f(to, how) } catch (e) { console.error(e) } })
}

// Go to another sport's page: its Home, or `path` under it ('/bucket/salary'), with `query` ('daily=1') on top of the
// sticky dev switches. Same sport or the classic look: a plain page load, as before.
export function goSport(to, { path = null, query = '' } = {}) {
  const base = path ?? (PREFIX[to] || '/')
  const kept = keptQuery()
  const [q, hash] = kept.split('#')
  const search = [q.replace(/^\?/, ''), query].filter(Boolean).join('&')
  const url = base + (search ? `?${search}` : '') + (hash ? `#${hash}` : '')
  if (!CAN_SWAP || to === current || !LOADERS[to]) { window.location.href = url; return }
  const go = () => {
    window.history.pushState({}, '', url)
    swap(to, 'push')
  }
  // in a live game every way out asks first and forfeits (lib/liveLock.js), as a page load did through LiveLeave
  guardLeave(go)
}
