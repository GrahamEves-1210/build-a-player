import { motion } from 'motion/react'
import { SPRING_LAYOUT } from '../../../lib/motion'
import { haptic } from '../../../lib/juice'
import { IconHome } from '../icons'
import { APP_CLEAN } from '../../../lib/appClean'
import './hud.css'
import './overlays.css'   // (phase 3C: the toasts and the confirm sheets on the kit; every rule is html.is-app's)
import './modes.css'      // (phase 3C: Salary Cap, the auction room, the tournament, Practice; html.is-app's too)

// (the house in outline, for HOME when it isn't lit: the app's icon set has only the filled one)
const GlyphHomeLine = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" d="M3.5 11.2 12 3.8l8.5 7.4M5.8 9.4V20h4.4v-5.6h3.6V20h4.4V9.4" /></svg>
)

// The app's dock tab (UI2, owner 12-17; the raised plate 12-18). Five on a dark steel bar with a light bevel along its
// top. The lit tab is a plate of the sport's colour standing up out of the bar: a flat top, shoulders that curve down
// into the bar's top edge, and its body running on to the bottom of the screen, the icon (filled) and the word on it;
// it glides to the tab tapped (motion layoutId). The others: the outline icon and a small caps word.
// Same props as AppTabBar's other tabs (badge: a red count; tag: the streak's day when nothing waits).
// (owner 12-18, 'looks nothing like the reference': the lit tab is now the reference's slanted plate, a leaning block
// of the sport's colour standing a little proud of the bar, not a cap on curved shoulders; all of it in hud.css)
const LitPlate = () => <span className="u2-lit-plate" />

export default function DockTab({ label, Icon, Line, active, onClick, badge, tag = null, tagKind = '', home = false }) {
  const Glyph = active ? (home ? IconHome : Icon) : (home ? GlyphHomeLine : Line)
  return (
    <button type="button" className={`u2-tab${active ? ' is-on' : ''}${home ? ' u2-tab--home' : ''}`} aria-current={active ? 'page' : undefined} aria-label={label}
      onPointerDown={() => haptic('light')} onClick={onClick}>
      {/* the clean look (clean-motion.css): a short cobalt bar over the lit tab, one element gliding tab to tab on a
          critically damped spring (no overshoot on the chrome); the old plate's layer isn't drawn at all */}
      {active && (APP_CLEAN
        ? <motion.i layoutId="u3-tab-bar" className="u3-tab-bar" transition={SPRING_LAYOUT} aria-hidden="true" />
        : <motion.span layoutId="u2-tab-lit" className="u2-tab-lit" transition={SPRING_LAYOUT} aria-hidden="true"><LitPlate /></motion.span>)}
      <span className="u2-tab-ico">
        <Glyph size={27} />
        {badge ? <i className="u2-tab-badge">{badge > 9 ? '9+' : badge}</i> : tag != null ? <i className={`u2-tab-badge${tagKind ? ` is-${tagKind}` : ''}`}>{tag}</i> : null}
      </span>
      <span className="u2-tab-lbl">{label}</span>
    </button>
  )
}
