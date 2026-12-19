// The Christmas skin on the menu pages (Home, Shop, Daily, Ranks, Profile), every sport, website and app: a light
// snowfall, a pine garland along the top edge and on Home's section rule, a soft frost at the top (owner 12-15).
// It switches itself off at local midnight going into Jan 2, 2027 (owner 12-17: through the new year); XMAS_THEME is the kill switch.
// Pieces: components/app/XmasLayer.jsx (mounted by AppTabBar), styles in components/app/xmas.css.
import { IS_APP } from './platform'

export const XMAS_THEME = true
// (owner 12-19: "on app remove christmas stuff": the app has none of it; the website keeps it)
const XMAS_APP = false
const START = new Date(2026, 11, 1)    // Dec 1, 2026
const END = new Date(2027, 0, 2)       // off from Jan 2, 2027 (through New Year's Day)

// dev only: ?xmas=1 / ?xmas=0 forces it on or off (kept for the session's later loads), ?xmas=auto clears it
const KEY = 'bap-xmas'
function devOverride() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null
  try {
    const q = new URLSearchParams(window.location.search).get('xmas')
    if (q === 'auto') localStorage.removeItem(KEY)
    else if (q === '1' || q === '0') localStorage.setItem(KEY, q)
    const v = localStorage.getItem(KEY)
    return v === '1' ? true : v === '0' ? false : null
  } catch { return null }
}

export function xmasOn(now = new Date()) {
  if (IS_APP && !XMAS_APP) return false
  const o = devOverride()
  if (o != null) return o
  return XMAS_THEME && now >= START && now < END
}
