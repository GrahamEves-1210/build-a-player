// The app's review screen (components/app/AppReview.jsx): when it comes up. App only (IS_APP; on the dev server
// ?appsim=1 stands in for the app). Two moments, never in a game (both open on Home, from components/AppTabBar.jsx):
//   - first game: the player's first finished season (Simulate Season, Salary Cap, Career, Squad... any
//     'bap:season'), on the next visit Home. Once ever; players who already had seasons when this shipped skip it.
//   - major update: right after the auto-opened What's New closes, when that update is `major: true` (lib/whatsNew.js).
// Cooldowns:
//   - rated (tapped RATE BUILD-A-PLAYER): nothing for 120 days; then only the next major update brings it back.
//   - dismissed: the next major update brings it back (each major update offers it once).
//   - never twice within 14 days (the first-game one and a major update's).
// The rate tap also counts as an ask for the big-moment prompt (lib/ratePrompt.js), so that one waits too.
// State in localStorage (bap_review): { first: null|'due'|'shown'|'old', offered: update id, shownAt, ratedAt }

import { IS_APP } from './platform'

const KEY = 'bap_review'
const DAY = 86400000
export const RATED_GAP_DAYS = 120
export const CLOSE_GAP_DAYS = 14

// dev: ?appsim=1 (the app's look on the website, lib/platform.js) walks the app's path
const appSim = () => { try { return import.meta.env.DEV && sessionStorage.getItem('bap_appsim') === '1' } catch { return false } }
export const REVIEW_ON = IS_APP || appSim()

export function loadReview() {
  try { return { first: null, offered: null, shownAt: 0, ratedAt: 0, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { first: null, offered: null, shownAt: 0, ratedAt: 0 } }
}
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {} }

// rules shared by both moments: rated within 120 days, or any offer within 14
function cooling(s, now) {
  if (s.ratedAt && now - s.ratedAt < RATED_GAP_DAYS * DAY) return true
  if (s.shownAt && now - s.shownAt < CLOSE_GAP_DAYS * DAY) return true
  return false
}

// After the auto-opened What's New for `update`: offer it?
export function majorReviewDue(update, s = loadReview(), now = Date.now()) {
  if (!update?.major || s.offered === update.id) return false
  return !cooling(s, now)
}
// On Home: is the first-game one waiting?
export function firstReviewDue(s = loadReview(), now = Date.now()) {
  return s.first === 'due' && !cooling(s, now)
}

// The screen came up (kind: 'first' | 'major')
export function markShown(kind, update, now = Date.now()) {
  const s = loadReview()
  s.shownAt = now
  if (kind === 'first') s.first = 'shown'
  // a major update's id is spent either way: dismissing waits for the next one
  if (update?.major) s.offered = update.id
  save(s)
}
// RATE BUILD-A-PLAYER was tapped
export function markRated(now = Date.now()) {
  save({ ...loadReview(), ratedAt: now })
  import('./ratePrompt').then(m => m.noteAsked?.()).catch(() => {})
}

// Arms the first-game moment. Players with seasons already on the device when this first runs are past it.
let started = false
export function initReviewAsk(seasonsSoFar) {
  if (!REVIEW_ON || started) return
  started = true
  const s = loadReview()
  if (s.first == null && seasonsSoFar > 0) { s.first = 'old'; save(s) }
  window.addEventListener('bap:season', () => {
    const cur = loadReview()
    if (cur.first == null) save({ ...cur, first: 'due' })
  })
}
