import { haptic, sfx } from '../../../lib/juice'
import { fmtCount } from '../../../lib/presence'
import { TierChip } from '../OnlineRecord'
import { MetalTitle } from './kit'
import './lobby.css'

// UI2 (phase 3C): the pieces every mode lobby shares. App only (render behind IS_APP).
//   LobbyStage: the mode's stage up top: its arena behind, lit warm and cool; the close key; the name in metal between
//     two slanted rules and what it is under it; the mode's art on the right; the players on now and the online rating.
//   RecordStrip: the player's numbers for the mode on one ruled strip, the last results under it.
//   LobbyFoot: the bar held above the dock with the lobby's one primary key.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const ARENA = { nfl: '/footballbackground-soft.webp', bucket: '/bucketbackground.webp', soccer: '/soccerbackground-nolights.webp', baseball: '/baseballbackground.webp' }

export const GlyphX = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /></svg>

export function CloseKey({ onClick, label = 'Home', className = '' }) {
  return (
    <button type="button" className={`u2l-x u2-press${className ? ` ${className}` : ''}`} aria-label={label}
      onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); onClick() }}>
      <span className="u2l-x-face" aria-hidden="true" /><GlyphX />
    </button>
  )
}

export function LobbyStage({ sport = 'nfl', title, line, art = null, floor = null, onClose, here = 0, rating = null, compact = false, children = null }) {
  return (
    <header className={`u2l-stage${compact ? ' is-compact' : ''}`}>
      <div className="u2l-stage-bg" aria-hidden="true">
        {floor ?? <img src={ARENA[sport] ?? ARENA.nfl} alt="" draggable={false} />}
        <i className="u2l-lamp u2l-lamp--warm" /><i className="u2l-lamp u2l-lamp--cool" />
      </div>
      {art && <div className="u2l-stage-art" aria-hidden="true">{art}</div>}
      <CloseKey onClick={onClose} />
      <div className="u2l-stage-in">
        <i className="u2l-rule u2l-rule--top" aria-hidden="true" />
        <MetalTitle className={`u2l-title${String(title).length > 12 ? ' is-long' : ''}`}>{title}</MetalTitle>
        <i className="u2l-rule" aria-hidden="true" />
        {line && <span className="u2l-line">{line}</span>}
        {!compact && (here > 0 || rating != null) && (
          <div className="u2l-stage-foot">
            {here > 0 && <span className="u2l-on"><b>{fmtCount(here)}</b> PLAYING</span>}
            {rating != null && (
              <button type="button" className="u2l-rating u2-press" onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); nav('online') }} aria-label={`Online rating ${rating}`}>
                <small>RATING</small><TierChip rating={rating} size="sm" /><b>{rating}</b>
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </header>
  )
}

// cells: [[label, value, hot?]]; form: the last results (OnlineRecord's Form) or null
export function RecordStrip({ cells, form = null, label = 'RECORD' }) {
  return (
    <section className="u2l-rec" aria-label={label}>
      <div className="u2l-rec-cells" style={{ '--n': cells.length }}>
        {cells.map(([k, v, hot]) => <span key={k} className={`u2l-rec-cell${hot ? ' is-hot' : ''}`}><b>{v}</b><small>{k}</small></span>)}
      </div>
      {form && <div className="u2l-rec-form"><small>LAST GAMES</small>{form}</div>}
    </section>
  )
}

// a section's heading inside a tab: the name leaning, a rule running out to the right, a figure at the end
export const SecHead = ({ title, end = null }) => (
  <div className="u2l-sec"><b>{title}</b><i aria-hidden="true" />{end != null && <span>{end}</span>}</div>
)

// (owner 12-19: the live dots next to "playing" / "searching" are gone: "AI slop")
export const LiveDot = () => null

export function LobbyFoot({ children, note = null }) {
  return (
    <div className="u2l-foot">
      {note && <div className="u2l-foot-note">{note}</div>}
      <div className="u2l-foot-keys">{children}</div>
    </div>
  )
}
