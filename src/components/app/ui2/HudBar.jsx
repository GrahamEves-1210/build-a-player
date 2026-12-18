import { memo } from 'react'
import { useProgress } from '../../../lib/progress'
import { getUsername } from '../../../lib/discord'
import { sfx, haptic } from '../../../lib/juice'
import { AvatarBadge, NameTag } from '../NameTag'
import { CoinPill } from '../AppShop'
import { IconProfile } from '../icons'
import { GlyphMenu } from './kit'
import './hud.css'

// The app's top HUD (UI2, owner 12-17), the same on all five tabs: the player in a ring of the sport's colour (a tap
// opens the profile; a Guest's opens sign-in there), the name over the level and its bar, the coins (a tap opens the
// Shop's coins; the + says it), and the menu key (the More sheet). Rendered once by AppTabBar, over the tab's page.
const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const openMenu = () => window.dispatchEvent(new CustomEvent('bap:menu'))

export default memo(function HudBar() {
  const p = useProgress()
  const name = getUsername(p.user)
  const lvl = p.lvl?.level ?? 1
  const pct = name ? Math.max(0.04, Math.min(1, p.lvl?.pct ?? 0)) : 0
  return (
    <header className="u2-hud" aria-label="Player">
      <button type="button" className="u2-hud-me u2-press" onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); nav('profile') }}
        aria-label={name ? `${name}, level ${lvl}. Profile` : 'Guest. Profile and sign in'}>
        <span className="u2-hud-ring">{name ? <AvatarBadge self name={name} size={44} /> : <IconProfile size={26} />}</span>
        <span className="u2-hud-who">
          <b className={`u2-hud-name${name && name.length > 13 ? ' is-long' : ''}`}>{name ? <NameTag self name={name} plate={false} link={false} /> : 'Guest'}</b>
          <span className="u2-hud-lvl">
            <i>LV. {lvl}</i>
            <span className="u2-hud-xp" aria-hidden="true"><span style={{ width: `${pct * 100}%` }} /></span>
          </span>
        </span>
      </button>
      <span className="u2-hud-coins">
        <CoinPill className="u2-coin" />
      </span>
      <button type="button" className="u2-hud-menu u2-press" aria-label="Settings and more" onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); openMenu() }}>
        <GlyphMenu size={24} />
      </button>
    </header>
  )
})
