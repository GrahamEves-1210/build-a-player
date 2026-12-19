import { useLayoutEffect, useSyncExternalStore } from 'react'
import { useClassicHome } from './homeLook'
import '../styles/classic-spin.css'

// Classic Home's spin screen (owner 12-19: "make it the classic spin screen when on"): with Settings → Classic Home
// on, the build screen is the one from early November 2026 (commit 68560375): the spin panel on the left, the player
// in the middle, the report on the right, and on a phone the SPIN / BUILD tabs at the bottom. Every sport's game
// screen calls this with "a build page is up"; it returns whether Classic Home is on, and the game uses its own
// tabbed layout then (no drop-down spin, no flipping card).
//
// The app's look (html.is-app / html.u3) and the website's app look (html.app-look) are lifted off <html> while the
// classic build page is up, so the build screen is the classic one underneath, then styles/classic-spin.css (all of it
// under html.classic-spin) puts the November look on it. They go back the moment the page changes.
const LIFT = ['is-app', 'u3', 'app-look']

// whether the classic build page is up right now (the navbar keeps the website's classic bar then)
let up = false
const subs = new Set()
const setUp = v => { if (up !== v) { up = v; subs.forEach(f => f()) } }
export const useClassicSpinUp = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => up, () => false)

export function useClassicSpin(buildPageUp) {
  const classic = useClassicHome()
  const on = classic && !!buildPageUp
  useLayoutEffect(() => {
    if (!on) return
    const h = document.documentElement
    const had = LIFT.filter(c => h.classList.contains(c))
    h.classList.remove(...had)
    h.classList.add('classic-spin')
    if (had.includes('is-app')) h.classList.add('classic-spin--app')
    setUp(true)
    return () => {
      setUp(false)
      h.classList.remove('classic-spin', 'classic-spin--app')
      h.classList.add(...had)
    }
  }, [on])
  return classic
}
