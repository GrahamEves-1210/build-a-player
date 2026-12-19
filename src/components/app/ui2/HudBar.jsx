import { memo } from 'react'
import { useProgress } from '../../../lib/progress'
import { getUsername } from '../../../lib/discord'
import { AvatarBadge, NameTag } from '../NameTag'
import { CoinPill } from '../AppShop'
import { TierBadge } from '../RatingChange'
import SoundToggle from '../SoundToggle'
import { IconProfile, IconGear } from '../icons'
import './hud.css'

// The app's top bar on Shop, Daily, Ranks, Profile and MODES: the website's own top row from Home (AppHome.jsx Hud and
// PlayerChip, owner 12-19: the app matches the website), held at the top of the screen under the safe area. The
// player (a tap opens the profile), the coins, the sound and the gear (the More sheet). Home shows the website's row
// itself, in the page; MODES has this one. Rendered once by AppTabBar.
const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const openMenu = () => window.dispatchEvent(new CustomEvent('bap:menu'))

export default memo(function HudBar({ badge = 0 }) {
  const p = useProgress()
  const name = getUsername(p.user)
  return (
    <header className="u2-hud" aria-label="Player">
      {/* (inside Home's own wrappers, so the row wears exactly Home's look: hud.css flattens the wrappers' page layout) */}
      <div className="ag-home u4-hud-home"><div className="ag-home-inner"><div className="ag-hud">
        {/* (the profile's door now the dock has no PROFILE tab: its count of rewards to claim rides on the avatar) */}
        <button className="ag-player-chip" onClick={() => nav('profile')} aria-label={badge ? `Profile, ${badge} to claim` : 'Profile'}>
          {badge ? <i className="u4-hud-badge">{badge > 9 ? '9+' : badge}</i> : null}
          {name ? <AvatarBadge self name={name} size={46} level={p.lvl.level} /> : <span className="ag-avatar"><IconProfile size={22} /></span>}
          <span className="ag-player-txt">
            <span className="ag-player-row">
              <span className="ag-player-name">{name ? <NameTag self name={name} /> : 'Guest'}</span>
              {name && <span className="ag-player-title">{p.lvl.title}</span>}
              {name && (p.stats?.online?.played ?? 0) > 0 && <TierBadge rating={p.stats.online.rating} className="ag-player-tier" />}
            </span>
            {name && <span className="ag-xpbar"><span style={{ width: `${Math.max(3, p.lvl.pct * 100)}%` }} /></span>}
            <span className="ag-player-sub">{name ? `${p.lvl.into.toLocaleString()}/${p.lvl.need.toLocaleString()} XP` : 'Sign in to save'}</span>
          </span>
        </button>
        <CoinPill className="ag-hud-coins" />
        <SoundToggle className="ag-hud-sound" />
        <button className="ag-icon-btn" onClick={openMenu} aria-label="Settings and more"><IconGear size={22} /></button>
      </div></div></div>
    </header>
  )
})
