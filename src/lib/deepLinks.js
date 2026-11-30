// Deep links into the app (app only): the custom scheme buildaplayer://... and
// universal links / app links on https://build-a-player.com/...
//
//   /?b=<code> or /share/<code>   a shared build (App.jsx reads ?b= at load, so
//                                  the app reloads itself onto /?b=<code>)
//   /join/<CODE> or ?join=<CODE>   a 1v1 / Blacktop invite code: Build-A-Bucket's
//                                  Blacktop, then 'bap:join' { code }
//   /career                        Career (football)
//   /daily, /shop, /profile, /bucket
//   ?ref=<CODE> on any of them        an invite (lib/refLink.js keeps it until sign-up)
//
// buildaplayer://career is read like /career (the host is the first segment).
// Discord / Apple sign-in links (com.buildaplayer.app://auth) belong to
// lib/appAuth.js and are left alone.
//
// Native setup (Info.plist URL type, Associated Domains, Android intent filters,
// public/.well-known files) is described in public/.well-known and the infra notes.

import { IS_APP } from './platform'
import { captureRef } from './refLink'
import { parsePath } from './routes'
import { goSport, sportAt, CAN_SWAP } from './sportSwitch'

// a page's address → the screen 'bap:nav' opens (lib/routes.js)
const NAV_OF = { splash: 'home', leaderboard: 'leaderboard', profile: 'profile', career: 'career', 'career-intro': 'career', squad: 'squad', auction: 'auction', blacktop: 'blacktop', salarycap: 'salarycap', 'depth-chart': 'depth-chart', wiki: 'wiki', about: 'about' }

const PENDING_KEY = 'bap_pending_nav'
const SITE_HOST = /(^|\.)build-a-player\.com$/i
const isBucketPage = () => window.location.pathname.startsWith('/bucket')

// Runs fn once the app's page is mounted (App/BucketApp publish window.__bapPage
// from their first effect), so 'bap:nav' has someone listening.
export function whenReady(fn, extraMs = 250) {
  if (window.__bapPage) { setTimeout(fn, extraMs); return }
  let done = false
  const go = () => { if (done) return; done = true; window.removeEventListener('bap:page', go); setTimeout(fn, extraMs) }
  window.addEventListener('bap:page', go)
  setTimeout(go, 6000)
}

const dispatchNav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

function dispatchJoin(code) {
  window.__bapPendingJoin = code   // for a lobby that mounts after the event
  dispatchNav('blacktop')
  setTimeout(() => window.dispatchEvent(new CustomEvent('bap:join', { detail: { code, kind: 'h2h' } })), 300)
}

// Goes to a screen. sport: 'nfl' | 'bucket' | null (either). When the screen
// lives in the other sport's game, that game swaps in (lib/sportSwitch.js) and
// gets the target once it's up; the classic look still reloads, the target
// parked in sessionStorage for initDeepLinks() to pick up.
export function goNav(to, { sport = null, join = null } = {}) {
  const wrongSide = (sport === 'bucket' && !isBucketPage()) || (sport === 'nfl' && isBucketPage())
  if (wrongSide && CAN_SWAP) {
    // the other game opens in this one's place (lib/sportSwitch.js), then hears the target once it's up
    goSport(sport === 'bucket' ? 'bucket' : 'nfl')
    whenReady(() => (join ? dispatchJoin(join) : dispatchNav(to)), 500)
    return
  }
  if (wrongSide) {
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify({ to, join, at: Date.now() })) } catch {}
    window.location.href = sport === 'bucket' ? '/bucket' : '/'
    return
  }
  whenReady(() => (join ? dispatchJoin(join) : dispatchNav(to)))
}

function consumePending() {
  let p = null
  try { p = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null'); sessionStorage.removeItem(PENDING_KEY) } catch {}
  if (!p || Date.now() - (p.at ?? 0) > 60000) return
  whenReady(() => (p.join ? dispatchJoin(p.join) : dispatchNav(p.to)), 500)
}

const cleanCode = s => (String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || null)

// Returns true if the link was understood.
export function routeUrl(url) {
  if (!url || url.startsWith('com.buildaplayer.app:')) return false
  let u
  try { u = new URL(url) } catch { return false }
  let path
  if (u.protocol === 'buildaplayer:') path = `/${u.host}${u.pathname}`
  else if ((u.protocol === 'https:' || u.protocol === 'http:') && SITE_HOST.test(u.hostname)) path = u.pathname
  else return false
  path = path.replace(/\/+$/, '') || '/'
  const q = u.searchParams
  // an invite: kept for sign-up, and the link still opens what it points at
  if (q.has('ref')) captureRef(url)

  // a shared build
  const share = q.get('b') || (path.match(/^\/share\/([^/]+)/)?.[1] ?? null)
  if (share) { window.location.href = `/?b=${encodeURIComponent(decodeURIComponent(share))}`; return true }

  // an invite code
  const code = cleanCode(q.get('join') || path.match(/^\/join\/([^/]+)/)?.[1])
  if (code) { goNav('blacktop', { sport: 'bucket', join: code }); return true }

  if (path === '/career') { goNav('career', { sport: 'nfl' }); return true }
  if (path === '/daily' || q.has('daily')) { goNav('daily'); return true }
  if (path === '/shop') { goNav('shop'); return true }
  if (path === '/profile') { goNav('profile'); return true }
  // every page's own address (lib/routes.js): /ranks, /bucket/daily, /bucket/career… on its own side
  const r = parsePath(path, u.search)
  if (r.sport === 'nfl' || r.sport === 'bucket') {
    const to = r.screen === 'daily' || r.screen === 'shop' ? r.screen : NAV_OF[r.page]
    if (to) { goNav(to, { sport: r.sport }); return true }
  }
  if (path.startsWith('/bucket')) { if (!isBucketPage()) goSport('bucket'); return true }
  // soccer, once it's switched on (lib/soccerLive.js; main.jsx sends /soccer to football's Home until then)
  if (path.startsWith('/soccer')) { if (!window.location.pathname.startsWith('/soccer')) goSport(sportAt('/soccer')); return true }
  // baseball, the same way (lib/baseballLive.js)
  if (path.startsWith('/baseball')) { if (!window.location.pathname.startsWith('/baseball')) goSport(sportAt('/baseball')); return true }
  if (path === '/' || path === '') { if (isBucketPage() || window.location.pathname.startsWith('/soccer') || window.location.pathname.startsWith('/baseball')) goSport('nfl'); return true }
  return false
}

let started = false
export function initDeepLinks() {
  if (started) return
  started = true
  consumePending()
  // an invite link (?ref=CODE): kept until the visitor makes an account (lib/referral.js)
  if (!IS_APP) captureRef()
  if (!IS_APP) return
  let last = '', lastAt = 0
  import('@capacitor/app').then(({ App }) => {
    // Capacitor keeps the launch link until a listener is added, so a cold start
    // from a link arrives here too.
    App.addListener('appUrlOpen', ({ url }) => {
      if (url === last && Date.now() - lastAt < 2000) return
      last = url; lastAt = Date.now()
      try { routeUrl(url) } catch (e) { console.warn('[deepLinks]', e) }
    })
  }).catch(() => {})
}
