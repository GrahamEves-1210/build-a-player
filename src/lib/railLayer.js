// Playwire's bottom rail sets its own layering inline (forced), which beats any
// stylesheet, so the bottom nav ended up under the ad and so did the rail's own
// close button. This sets them in code, where an inline style can be overridden:
// the rail one layer under the nav (the tab bar is 200), its close button on top.
// Nothing moves. Re-applied every couple of seconds and whenever the page's
// elements change, since Playwire redraws the rail.
import { rampRail } from './ads'
import { findRails } from './railWatch'

const RAIL = '[id^="pw-oop-bottom_rail"], [id^="pw-oop"][style*="bottom"]'
// a second, taller ad Playwire stacks at the bottom (116px, the very top layer): under the nav too
const STICKY = '.st-adunit-ad'
const CLOSE = '[id*="close" i], [class*="close" i], [aria-label*="close" i], button'
const isClose = el => /close/i.test(`${el.id} ${el.className} ${el.getAttribute?.('aria-label') ?? ''}`)
const force = (el, z) => { if (el.style.getPropertyValue('z-index') !== String(z) || el.style.getPropertyPriority('z-index') !== 'important') el.style.setProperty('z-index', String(z), 'important') }

// The new website: the rail sits over the screens (home 1000, screens 1040) and under the dock (1050) and every sheet,
// so a screen running to the bottom shows through beside the ad and never covers it. Elsewhere, one under the old tab bar
const railZ = () => { const c = document.documentElement.classList; return c.contains('app-look') && !c.contains('is-app') ? 1045 : 199 }
function apply() {
  const z = railZ()
  for (const el of document.querySelectorAll(RAIL)) {
    if (isClose(el)) { force(el, 2147483647); continue }
    force(el, z)
    for (const c of el.querySelectorAll(CLOSE)) force(c, 2147483647)
  }
  for (const el of document.querySelectorAll(STICKY)) {
    force(el, z)
    for (const c of el.querySelectorAll(CLOSE)) force(c, 2147483647)
  }
  // any other bottom rail on the page (lib/railWatch.js knows one by what it is, not by its name)
  for (const el of findRails()) { if (!isClose(el)) force(el, z); watch(el) }
  // a close button Playwire put next to the rail rather than inside it
  for (const c of document.querySelectorAll('[id^="pw-"][id*="close" i], [class*="pw-"][class*="close" i]')) force(c, 2147483647)
}

// Playwire puts its own layer back when it redraws the rail: the moment it does, ours goes back on (it used to wait
// for the next check, a second and a half with the ad under the screen)
// (if an ad script ever answers every correction with its own, the watch lets go and the regular check carries on:
// two observers undoing each other would never stop)
const watching = new WeakSet()
function watch(el) {
  if (watching.has(el) || typeof MutationObserver === 'undefined') return
  watching.add(el)
  let burst = 0, since = 0
  const mo = new MutationObserver(() => {
    const now = Date.now()
    if (now - since > 2000) { since = now; burst = 0 }
    if (++burst > 8) { mo.disconnect(); return }
    apply()
  })
  mo.observe(el, { attributes: true, attributeFilter: ['style'] })
}

let started = false
export function startRailLayer() {
  if (started || typeof document === 'undefined') return
  started = true
  apply()
  new MutationObserver(apply).observe(document.body, { childList: true })
  // (not while a Blacktop game is up: html.btlv-playing; there's no rail then, and the court gets every frame)
  setInterval(() => { if (!document.documentElement.classList.contains('btlv-playing')) apply() }, 1500)
  // a tap in the nav (the bottom tabs, the new UI's dock, the top bar) is a
  // navigation even when the page doesn't change: the rail is requested again
  // (closed or not; lib/ads.js keeps it to once every 30 s)
  document.addEventListener('click', e => {
    if (e.target?.closest?.('.mobile-tab-bar, .ag-dock, .ovh-tabbar, .navbar, .ag-hud')) rampRail()
  }, true)
}
