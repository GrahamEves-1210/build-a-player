import { PlayerChip } from './app/AppHome'
import { CoinPill } from './app/AppShop'
import SoundToggle from './app/SoundToggle'
import { IconGear } from './app/icons'
import { guardLeave } from '../lib/liveLock'

// The website's build and sim top bar as Home's top (owner 12-17: "basically the homes top area with the logo in middle"):
// Home's own player chip on the left (a tap opens the profile, or sign-in for a guest, as on Home), and on the right
// Home's coins pill and the sound and settings key. Navbar.jsx puts the wordmark between them (styles/nav-hud.css)
const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

export function NavMe({ user }) {
  return (
    <div className="nav-me">
      <PlayerChip user={user} onClick={() => guardLeave(() => nav('profile'))} />
    </div>
  )
}

// coins: Home's coins pill (not on a head-to-head's bar); grades: the phone's grades switch (the bar's own GradesSwitch), first in the group; onMenu: before the More sheet opens
export function NavKeys({ coins = true, grades = null, onMenu = null }) {
  return (
    <>
      {grades}
      {coins && <CoinPill className="nav-coins" />}
      <SoundToggle className="nav-sound-btn" />
      <button className="ag-icon-btn nav-more-btn" onClick={() => { onMenu?.(); window.dispatchEvent(new CustomEvent('bap:menu')) }} aria-label="Settings and more">
        <IconGear size={21} />
      </button>
    </>
  )
}
