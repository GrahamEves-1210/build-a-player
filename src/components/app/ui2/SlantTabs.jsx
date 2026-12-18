import { useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import { SPRING_LAYOUT } from '../../../lib/motion'
import { sfx, haptic } from '../../../lib/juice'
import './tabs.css'

// UI2 (phase 2): a screen's section tabs and the chips under them. App only (render behind IS_APP).
// SlantTabs: big leaning words; the lit one stands on a slanted navy plate with the sport's rule under it, and the
// plate glides to the next one. SlantChips: the second row, small slanted outlines, the lit one in the accent.
// tabs: [{ id, label, count, gold, pip }]. layout: a unique name per screen, so two strips never share a plate.

export function SlantTabs({ tabs, value, onChange, label, layout = 'u2tabs', className = '' }) {
  const ref = useRef(null)
  useOnInView(ref, value)
  return (
    <nav className={`u2-tabs${className ? ` ${className}` : ''}`} role="tablist" aria-label={label} ref={ref}>
      {tabs.map(t => {
        const on = t.id === value
        return (
          <button key={t.id} type="button" role="tab" aria-selected={on} className={`u2-tabs-t${on ? ' is-on' : ''}${t.gold ? ' is-gold' : ''}`}
            onPointerDown={() => haptic('light')} onClick={() => { if (on) return; sfx('tap'); onChange(t.id) }}>
            {on && <motion.span layoutId={`${layout}-lit`} className="u2-tabs-lit" transition={SPRING_LAYOUT} aria-hidden="true" />}
            <span className="u2-tabs-w">{t.label}</span>
            {t.pip ? <i className="u2-tabs-pip">{t.pip}</i> : null}
          </button>
        )
      })}
    </nav>
  )
}

export function SlantChips({ tabs, value, onChange, label, className = '' }) {
  const ref = useRef(null)
  useOnInView(ref, value)
  return (
    <div className={`u2-chips${className ? ` ${className}` : ''}`} role="tablist" aria-label={label} ref={ref}>
      {tabs.map(t => {
        const on = t.id === value
        return (
          <button key={t.id} type="button" role="tab" aria-selected={on} className={`u2-chip${on ? ' is-on' : ''}`}
            onPointerDown={() => haptic('light')} onClick={() => { if (on) return; sfx('tap'); onChange(t.id) }}>
            <span className="u2-chip-w">{t.label}{t.count != null && <b>{t.count}</b>}</span>
          </button>
        )
      })}
    </div>
  )
}

// the lit one stays in view in a row that scrolls (a deep link to a slot far along it)
function useOnInView(ref, value) {
  useEffect(() => {
    const row = ref.current, on = row?.querySelector('.is-on')
    if (!row || !on) return
    if (on.offsetLeft < row.scrollLeft || on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = on.offsetLeft - 16
  }, [ref, value])
}
