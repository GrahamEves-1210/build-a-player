// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Segmented: the native segmented control (app overhaul, owner 12-02). Styles: ../ovh-kit.css (ovh-seg*).
// Two to five options in one track; the lit one has a solid thumb that glides to the next (motion layoutId), a light
// haptic on change. Use it to split a screen's information into tabs instead of stacking it into a long page.
//
//   <Segmented options={[{ key: 'season', label: 'Season' }, { key: 'stats', label: 'Stats', badge: 2 }]}
//              value={tab} onChange={setTab} />
//
// Props
//   options    [{ key, label, badge? (number|true: a dot), disabled? }]
//   value      the lit option's key
//   onChange   fn(key)
//   size       'md' (default, 40px) | 'sm' (34px)
//   variant    'track' (default: a filled track with a thumb) | 'line' (text tabs with an underline, for a header)
//   id         a unique id when two controls are on screen at once (keeps their thumbs apart)
//   className  string
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { motion } from 'motion/react'
import { SPRING_LAYOUT } from '../../../lib/motion'
import { haptic } from '../../../lib/juice'
import '../ovh-kit.css'

const cx = (...a) => a.filter(Boolean).join(' ')

export default function Segmented({ options, value, onChange, size = 'md', variant = 'track', id = 'seg', className = '' }) {
  return (
    <div className={cx('ovh-seg', `is-${size}`, `is-${variant}`, className)} role="tablist" style={{ '--n': options.length }}>
      {options.map(o => {
        const on = o.key === value
        return (
          <button key={o.key} type="button" role="tab" aria-selected={on} disabled={o.disabled} className={cx('ovh-seg-opt', on && 'is-on')}
            onClick={() => { if (!on) { haptic('light'); onChange(o.key) } }}>
            {on && <motion.span layoutId={`ovh-seg-${id}`} className="ovh-seg-thumb" transition={SPRING_LAYOUT} />}
            <span className="ovh-seg-lbl">{o.label}</span>
            {o.badge ? <i className={cx('ovh-seg-badge', o.badge === true && 'is-dot')}>{o.badge === true ? '' : o.badge}</i> : null}
          </button>
        )
      })}
    </div>
  )
}
