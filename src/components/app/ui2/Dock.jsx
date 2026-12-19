import { haptic } from '../../../lib/juice'
import './hud.css'
import './overlays.css'   // (phase 3C: the toasts and the confirm sheets on the kit; every rule is html.is-app's)
import './modes.css'      // (phase 3C: Salary Cap, the auction room, the tournament, Practice; html.is-app's too)

// MODES: four cards in a grid, filled when lit and in outline when not (the app icon set has no such pair)
export const GlyphModes = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" /><rect x="13" y="3" width="8" height="8" rx="2" fill="currentColor" /><rect x="3" y="13" width="8" height="8" rx="2" fill="currentColor" /><rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor" /></svg>
)
export const GlyphModesLine = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3.9" y="3.9" width="6.6" height="6.6" rx="1.6" /><rect x="13.5" y="3.9" width="6.6" height="6.6" rx="1.6" /><rect x="3.9" y="13.5" width="6.6" height="6.6" rx="1.6" /><rect x="13.5" y="13.5" width="6.6" height="6.6" rx="1.6" /></svg>
)

// The app's dock tab: the website's dock (owner 12-19, "the app ui style diverges from the website"): five slanted
// plates floating over the page, HOME the wide one in the middle, the lit one filled with the sport's colour, outline
// icons on the others. The look is hud.css's THE DOCK, copied from the website's .ag-dock / .ag-tab.
// Same props as AppTabBar's other tabs (badge: a red count; tag: the streak's day when nothing waits).
export default function DockTab({ label, Icon, Line, active, onClick, badge, tag = null, tagKind = '', home = false }) {
  const Glyph = active || home ? Icon : Line
  return (
    <button type="button" className={`u4-tab${active ? ' is-on' : ''}${home ? ' u4-tab--home' : ''}`} aria-current={active ? 'page' : undefined} aria-label={label}
      onPointerDown={() => haptic('light')} onClick={onClick}>
      <span className="u4-tab-ico"><Glyph size={23} /></span>
      <span className="u4-tab-lbl">{label}</span>
      {badge ? <i className="u4-tab-badge">{badge > 9 ? '9+' : badge}</i> : tag != null ? <i className={`u4-tab-badge${tagKind ? ` is-${tagKind}` : ''}`}>{tag}</i> : null}
    </button>
  )
}
