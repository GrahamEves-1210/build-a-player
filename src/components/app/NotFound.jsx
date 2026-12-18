import { useState } from 'react'
import { IS_APP } from '../../lib/platform'
import { parsePath, PREFIX } from '../../lib/routes'
import GoatPose from './GoatPose'

// Page not found (owner 12-17): an address the site doesn't have. Cloudflare answers every path with the game
// (public/_redirects), which used to open Home as if nothing was wrong; now the goat says so first, over Home, with the
// one way back. Read once, on the first render, before the game puts its own address up (lib/routes.js). The website
// only: the app has no addresses to mistype.
// (known without lib/routes: the wiki, a shared build, an invite, the mini game's own address, the prerendered pages)
const OTHER = /^\/(wiki|share|join|minigame|assets|sfx-lab|support|email)(\/|$)|\.[a-z0-9]+$/i
function lostAt() {
  if (IS_APP || typeof window === 'undefined') return false
  const path = window.location.pathname.replace(/\/+$/, '')
  if (!path || OTHER.test(path)) return false
  const r = parsePath(path, window.location.search)
  return !r.page && !r.screen
}

export default function NotFound() {
  const [lost, setLost] = useState(lostAt)
  if (!lost) return null
  const home = () => {
    const r = parsePath()
    if (!r.page && !r.screen) window.history.replaceState(window.history.state, '', `${PREFIX[r.sport] ?? ''}/home`)
    setLost(false)
  }
  return (
    <div className="inf-crash inf-lost" role="alert">
      <div className="inf-crash-card">
        <GoatPose />
        <div className="inf-crash-title">Page not found</div>
        <p className="inf-crash-sub">That address isn't on Build-A-Player.</p>
        <button className="inf-btn" onClick={home}>HOME</button>
      </div>
    </div>
  )
}
