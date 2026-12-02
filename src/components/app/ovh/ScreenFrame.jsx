// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
// ScreenFrame: a pushed screen's native frame (app overhaul, owner 12-02). Styles: ../ovh-kit.css (ovh-frame*).
// A fixed top bar (back on the left, the title, one or two actions on the right), a body that fills the room between
// the bar and the tab bar, and an optional footer whose primary action sits fixed above the tab bar. The screen
// pushes in from the right (none under Reduce Motion), and a swipe from the left edge goes back.
//
//   <ScreenFrame title="Salary Cap" eyebrow="Daily grid" onBack={close} actions={<FrameAction .../>}
//                footer={<button className="ovh-primary">Simulate</button>} scroll={false}>
//     ...body...
//   </ScreenFrame>
//
// Props
//   title       string | node   the screen's name (Bebas, centred under an eyebrow when there is one)
//   eyebrow     string | null   a small caps line over the title (the mode, the sport)
//   onBack      fn | null       the back chevron (and the edge swipe); no back key without it
//   backLabel   string          the back key's aria-label (default 'Back')
//   actions     node | null     right side of the bar: up to two <FrameAction>s
//   footer      node | null     pinned to the bottom above the tab bar (the screen's one primary action)
//   scroll      bool            false (default): the body is a fixed-height flex column (fit the screen; any true
//                               list inside scrolls itself with .ovh-scroll). true: the body is ONE inner scroller.
//   dock        bool            true (default) keeps clear of the tab bar; false for a full-screen moment
//   push        bool            true (default) plays the push-in; false appears in place (a tab root)
//   tone        'dark'|'clear'  the bar's fill: 'clear' lets the screen's art run under it
//   className   string          extra class on the frame
// FrameAction: { icon (node), label (aria + optional text), onClick, badge (number), text (bool: show the label) }
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef } from 'react'
import '../ovh-kit.css'

const cx = (...a) => a.filter(Boolean).join(' ')
export const Chevron = () => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 5 8 12 15 19" /></svg>

export function FrameAction({ icon = null, label, onClick, badge = 0, text = false, className = '' }) {
  return (
    <button type="button" className={cx('ovh-frame-act', text && 'has-text', className)} onClick={onClick} aria-label={label}>
      {icon}{text && <span>{label}</span>}
      {badge > 0 && <i className="ovh-badge">{badge > 9 ? '9+' : badge}</i>}
    </button>
  )
}

// a swipe that starts at the left edge and travels right: back (cheap, touch only)
export function useEdgeSwipe(ref, onBack) {
  useEffect(() => {
    const el = ref.current
    if (!el || !onBack) return undefined
    let s = null
    const down = e => { const t = e.touches[0]; s = t.clientX < 24 ? { x: t.clientX, y: t.clientY, t: Date.now() } : null }
    const up = e => {
      if (!s) return
      const t = e.changedTouches[0], dx = t.clientX - s.x, dy = Math.abs(t.clientY - s.y)
      if (dx > 70 && dy < 60 && Date.now() - s.t < 600) onBack()
      s = null
    }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchend', up, { passive: true })
    return () => { el.removeEventListener('touchstart', down); el.removeEventListener('touchend', up) }
  }, [ref, onBack])
}

export default function ScreenFrame({ title, eyebrow = null, onBack = null, backLabel = 'Back', actions = null, footer = null, scroll = false, dock = true, push = true, tone = 'dark', className = '', children }) {
  const ref = useRef(null)
  useEdgeSwipe(ref, onBack)
  return (
    <section ref={ref} className={cx('ovh-frame', push && 'is-push', !dock && 'no-dock', tone === 'clear' && 'is-clear', className)}>
      <header className="ovh-frame-bar">
        <span className="ovh-frame-side">
          {onBack && <button type="button" className="ovh-frame-back" onClick={onBack} aria-label={backLabel}><Chevron /></button>}
        </span>
        <span className="ovh-frame-title">
          {eyebrow && <small>{eyebrow}</small>}
          <b>{title}</b>
        </span>
        <span className="ovh-frame-side is-end">{actions}</span>
      </header>
      <div className={cx('ovh-frame-body', scroll && 'ovh-scroll')}>{children}</div>
      {footer && <footer className="ovh-frame-foot">{footer}</footer>}
    </section>
  )
}
