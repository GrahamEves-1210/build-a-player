import { useEffect, useState } from 'react'
import { IS_APP } from '../../../lib/platform'

// App overhaul (owner 12-02): the modes' hubs fit one phone screen. In the app at phone width (never the website,
// which keeps its own page layout at every width) a hub is a fixed column: its title bar, its tabs, ONE inner scroll for the tab's content, and its primary
// action (ADVANCE / SIM / PLAY) held at the bottom above the dock. Wider screens keep the page as it was.
export const FIT_QUERY = '(max-width: 760px)'
const fits = () => { if (!IS_APP) return false; try { return window.matchMedia(FIT_QUERY).matches } catch { return false } }

export function usePhoneFit() {
  const [on, setOn] = useState(fits)
  useEffect(() => {
    if (!IS_APP) return
    let m
    try { m = window.matchMedia(FIT_QUERY) } catch { return }
    const f = () => setOn(m.matches)
    m.addEventListener?.('change', f)
    return () => m.removeEventListener?.('change', f)
  }, [])
  return on
}

// a tab's content starts at its top again when the tab changes (the one inner scroll is shared by the tabs)
export function scrollFitTop(root = document) {
  try { root.querySelectorAll('.ovh-scroll, .ovh-fit > .ag-screen-body').forEach(el => { el.scrollTop = 0 }) } catch {}
}
