import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useSheetDrag, sheetMotion, overlayMotion } from '../Sheet'
import { sfx, haptic } from '../../../lib/juice'
import { AvatarBadge } from '../NameTag'
import { APP_CLEAN } from '../../../lib/appClean'
import { EASE_DRAWER } from '../../../lib/motion'
import './ui2.css'

// UI2: the app's design system, its pieces (README.md in this folder). App only: render these behind IS_APP.
// Every piece leans by the one angle (--u2-skew), takes the sport's colour from html.is-bucket / is-soccer (or a
// .u2-sport--<id> wrapper), and keeps the type at 13px or more.

// ── glyphs (24 grid, stroke icons drawn once each) ─────────────────────────────────────────────────────────────
const G = ({ size = 24, children, ...rest }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...rest}>{children}</svg>
export const Chev = ({ dir = 'right', ...p }) => (
  <svg viewBox="0 0 20 32" aria-hidden="true" {...p}>
    <path d={dir === 'left' ? 'M15 3 4 16l11 13' : dir === 'down' ? 'M3 12l7 7 7-7' : dir === 'up' ? 'M3 19l7-7 7 7' : 'M5 3l11 13L5 29'} fill="none" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
export const GlyphHomeLine = p => <G {...p}><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" d="M3.5 11.2 12 3.8l8.5 7.4M5.8 9.4V20h4.4v-5.6h3.6V20h4.4V9.4" /></G>
export const GlyphMenu = p => <G {...p}><path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" d="M4 6.5h16M4 12h16M4 17.5h16" /></G>
export const GlyphPlus = p => <G {...p}><path fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" d="M12 5v14M5 12h14" /></G>
export const GlyphLock = p => <G {...p}><path fill="currentColor" d="M7 10V8a5 5 0 0 1 10 0v2h.6c.8 0 1.4.6 1.4 1.4v8.2c0 .8-.6 1.4-1.4 1.4H6.4c-.8 0-1.4-.6-1.4-1.4v-8.2c0-.8.6-1.4 1.4-1.4zm2.4 0h5.2V8a2.6 2.6 0 0 0-5.2 0z" /></G>

// ── SkewButton ─────────────────────────────────────────────────────────────────────────────────────────────────
// variant 'primary' (the sport's colour, glowing: one per screen), 'secondary' (navy), 'ghost' (outlined).
// tag: a small slanted plate on its top-right corner (NEW). breathe: the glow breathes while the key first shows
// (lib/fxPause.js rests it after 5 s; never an always-on loop).
export function SkewButton({ variant = 'primary', size = null, tag = null, breathe = false, className = '', children, onClick, haptics = 'medium', ...rest }) {
  return (
    <button type="button" className={`u2-btn u2-btn--${variant}${size ? ` u2-btn--${size}` : ''}${breathe ? ' u2-fx' : ''} u2-press${className ? ` ${className}` : ''}`}
      onPointerDown={() => haptic(haptics)} onClick={onClick} {...rest}>
      <span className="u2-btn-face" aria-hidden="true" />
      <span className="u2-btn-label">{children}</span>
      {tag && <i className="u2-tag u2-btn-tag">{tag}</i>}
    </button>
  )
}

// ── Tag ────────────────────────────────────────────────────────────────────────────────────────────────────────
export const Tag = ({ gold = false, className = '', children }) => <i className={`u2-tag${gold ? ' u2-tag--gold' : ''}${className ? ` ${className}` : ''}`}>{children}</i>

// ── MetalTitle: the hero title, brushed silver, leaning ────────────────────────────────────────────────────────
export const MetalTitle = ({ as: El = 'h1', className = '', style, children }) => <El className={`u2-metal${className ? ` ${className}` : ''}`} style={style}>{children}</El>

// ── ChevronKey: the stage's big arrows ─────────────────────────────────────────────────────────────────────────
export function ChevronKey({ dir = 'right', label, onClick, className = '' }) {
  return (
    <button type="button" className={`u2-chev u2-chev--${dir} u2-press${className ? ` ${className}` : ''}`} aria-label={label} onPointerDown={() => haptic('light')} onClick={onClick}>
      <Chev dir={dir} />
    </button>
  )
}

// ── EdgeBadge: an angled tab docked to the screen's left or right edge ─────────────────────────────────────────
// icon, title (one or two words), value (a level, a clock: the line under it), pip (a red count), hot (the accent
// rim: something to claim now)
export function EdgeBadge({ side = 'left', icon = null, title, value = null, pip = null, hot = false, label, onClick, className = '' }) {
  return (
    <button type="button" className={`u2-edge u2-edge--${side}${hot ? ' is-hot' : ''} u2-press${className ? ` ${className}` : ''}`} aria-label={label ?? title} onPointerDown={() => haptic('light')} onClick={onClick}>
      {icon && <span className="u2-edge-ico">{icon}</span>}
      <b>{title}</b>
      {value != null && <small>{value}</small>}
      {pip != null && <i className="u2-edge-pip">{pip}</i>}
    </button>
  )
}

// ── ChamferCard: a full-width card with cut corners, the name and a short rule on the left, art on the right ───
// on: picked (accent rim, warm wash). line: one short state line, only when there is a state. tag: NEW / UPDATED.
export function ChamferCard({ title, line = null, art = null, tag = null, on = false, locked = false, onClick, className = '', label }) {
  return (
    <button type="button" className={`u2-card${on ? ' is-on' : ''}${locked ? ' is-locked' : ''} u2-press${className ? ` ${className}` : ''}`} aria-pressed={on} aria-label={label ?? title}
      onPointerDown={() => haptic('light')} onClick={locked ? undefined : onClick} aria-disabled={locked || undefined}>
      <span className="u2-card-rim" aria-hidden="true" />
      <span className="u2-card-body" aria-hidden="true">
        {art && <span className="u2-card-art">{art}</span>}
        <span className="u2-card-streaks" />
      </span>
      <span className="u2-card-name">
        <b className={String(title).length > 14 ? 'is-long' : undefined}>{title}</b>
        <i className="u2-card-rule" aria-hidden="true" />
        {line && <small>{line}</small>}
      </span>
      <Chev dir="right" className="u2-card-go" />
      {tag && <i className="u2-tag">{tag}</i>}
    </button>
  )
}

// the clean look's sheet timing (owner 12-18, motion pass): in on the drawer curve in 340ms, out quicker (240ms) on the
// same fast-start curve, so a tap or a flick sends it at once with no hitch at the start; the veil fades in with the sheet and is gone
// before it (a veil that outlives the sheet reads as a dimmed screen lagging behind). A drag let go short of closing
// settles back critically damped: no wobble on the chrome.
const U3_SHEET = {
  initial: { y: '100%' },
  animate: { y: 0, transition: { duration: 0.34, ease: EASE_DRAWER } },
  exit: { y: '104%', transition: { duration: 0.24, ease: EASE_DRAWER } },
}
const U3_VEIL = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.26, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.2, ease: 'easeIn' } },
}
const U3_SETTLE = { bounceStiffness: 600, bounceDamping: 48 }

// ── DrawerSheet: slides up over the screen, its top edge notched with the chevron handle in the notch ─────────
// Drag the handle or the header down to close, or tap the veil. Keep it inside the component's own render: it
// portals to <body> and animates out on its own (AnimatePresence).
export function DrawerSheet({ open, onClose, title, accent = null, className = '', children, bodyRef = null }) {
  const { startDrag, dragProps, tap } = useSheetDrag('bottom', onClose)
  useEffect(() => {
    if (!open) return undefined
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="veil" className="u2-drawer-veil" {...(APP_CLEAN ? U3_VEIL : overlayMotion)} onClick={tap(onClose)} />
          <motion.section key="sheet" className={`u2-drawer${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : 'Game modes'} {...(APP_CLEAN ? U3_SHEET : sheetMotion('bottom'))} {...dragProps} {...(APP_CLEAN ? { dragTransition: U3_SETTLE } : null)}>
            <button type="button" className="u2-drawer-grab" aria-label="Close" onPointerDown={startDrag} onClick={tap(() => { sfx('tap'); onClose() })}><Chev dir="down" /></button>
            <header className="u2-drawer-head" onPointerDown={startDrag}>
              <h2>{title}{accent && <><span className="u2-drawer-sep" aria-hidden="true" /><i>{accent}</i></>}</h2>
            </header>
            <div className="u2-drawer-body" ref={bodyRef}>{children}</div>
          </motion.section>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

// ── LabeledSelect: a tiny label over a big value, a caret; on = the one in use (accent outline) ────────────────
export function LabeledSelect({ label, value, on = false, onClick, className = '' }) {
  return (
    <button type="button" className={`u2-select${on ? ' is-on' : ''} u2-press${className ? ` ${className}` : ''}`} aria-label={`${label}: ${value}`} onClick={onClick}>
      <span className="u2-select-txt"><small>{label}</small><b>{value}</b></span>
      <Chev dir="down" />
    </button>
  )
}

// ── RingAvatar: the player's avatar (self) or initials in a thick ring (metal: 'gold' | 'silver' | 'bronze') ──
const initials = name => { const s = String(name || '?').replace(/[^A-Za-z0-9 ]/g, ' ').trim(); const w = s.split(/\s+/); return (w.length > 1 ? w[0][0] + w[1][0] : s.slice(0, 2)).toUpperCase() || '?' }
export function RingAvatar({ name, size = 46, ring = 4, metal = null, self = false, cos = null, uid = null }) {
  return (
    <span className={`u2-ring${metal ? ` u2-ring--${metal}` : ''}`} style={{ '--rs': `${size}px`, '--rw': `${ring}px` }}>
      {self || cos || uid ? <AvatarBadge self={self} cos={cos} uid={uid} name={name} size={size - ring * 2 - 4} /> : initials(name)}
    </span>
  )
}

// ── Podium: rows[0..2] = first, second, third ({ name, pts, onClick }); drawn 2 - 1 - 3 ─────────────────────────
export function Podium({ rows = [], fmt = n => Number(n).toLocaleString('en-US'), unit = 'pts' }) {
  const order = [1, 0, 2]
  const metal = ['gold', 'silver', 'bronze']
  return (
    <div className="u2-podium">
      {order.map(i => {
        const r = rows[i]
        if (!r) return <span key={i} />
        return (
          <button type="button" key={i} className={`u2-pod u2-pod--${i + 1}`} onClick={r.onClick}>
            <RingAvatar name={r.name} size={i === 0 ? 92 : 74} ring={i === 0 ? 7 : 6} metal={metal[i]} cos={r.cos} uid={r.uid} />
            <span className="u2-pod-name">{r.name}</span>
            <span className="u2-pod-pts">{fmt(r.pts)}{unit ? ` ${unit}` : ''}</span>
            <span className="u2-pod-block" aria-hidden="true"><span>{i + 1}</span></span>
          </button>
        )
      })}
    </div>
  )
}

// ── RankRow ────────────────────────────────────────────────────────────────────────────────────────────────────
export function RankRow({ rank, name, pts, me = false, cos = null, uid = null, onClick, fmt = n => Number(n).toLocaleString('en-US'), unit = 'pts' }) {
  return (
    <button type="button" className={`u2-row${me ? ' is-me' : ''}`} onClick={onClick}>
      <span className="u2-row-rank">{rank}</span>
      <RingAvatar name={name} size={46} ring={4} cos={cos} uid={uid} />
      <span className="u2-row-name">{name}</span>
      <span className="u2-row-pts">{fmt(pts)}{unit ? ` ${unit}` : ''}</span>
    </button>
  )
}

// ── PinnedCard: stays at the bottom of a list (SIGN IN, the player's own rank) ─────────────────────────────────
export function PinnedCard({ title, line = null, action = null, className = '' }) {
  return (
    <div className={`u2-pinned${className ? ` ${className}` : ''}`}>
      <span className="u2-pinned-txt"><b>{title}</b>{line && <span>{line}</span>}</span>
      {action}
    </div>
  )
}
