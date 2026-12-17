// BAP UI: thin React helpers over the design system's classes (styles/bap-ui.css; spec DESIGN-SYSTEM.md).
// Only the primitives with markup or logic worth sharing are here; the rest are a class on your own element.
// For a choice of 2-5 use simFlow's GamesSwitch dressed as a seg: cls={{ root: 'bap-switch', top: 'bap-switch-top', group: 'bap-seg' }}.
import { ovrTierColor, letterColor } from '../../lib/gradeColors'

const cx = (...a) => a.filter(Boolean).join(' ')

function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="15 5 8 12 15 19" />
    </svg>
  )
}

// The top of a screen: a square back key, the eyebrow over the title, one thing at the right (a pill, a key).
export function TitleBar({ eyebrow, title, onBack, backLabel = 'Back', end, as: H = 'h1', className = '' }) {
  return (
    <header className={cx('bap-titlebar', className)}>
      {onBack && <button type="button" className="bap-iconbtn" onClick={onBack} aria-label={backLabel}><BackIcon /></button>}
      <div className="bap-titlebar-txt">
        {eyebrow && <span className="bap-eyebrow">{eyebrow}</span>}
        <H className="bap-title">{title}</H>
      </div>
      {end && <div className="bap-titlebar-end">{end}</div>}
    </header>
  )
}

// "MORE WAYS TO PLAY ———": the name, its rule, then a count or a link
export function SectionHead({ children, count, end, small = false, as: H = 'h2', className = '' }) {
  return (
    <H className={cx('bap-sechead', small && 'bap-sechead--sm', end && 'bap-sechead--end', className)}>
      <span>{children}</span>
      {count != null && <b>{count}</b>}
      {end && <span className="bap-sechead-end">{end}</span>}
    </H>
  )
}

// A value and its caps label. tone: w | l | accent | gold. stack: value over label. size: the value's px.
export function Stat({ v, label, tone, stack = false, size, className = '' }) {
  const empty = v === null || v === undefined || v === ''
  return (
    <span className={cx('bap-stat', stack && 'bap-stat--stack', tone && `is-${tone}`, empty && 'is-empty', className)} style={size ? { '--s': `${size}px` } : undefined}>
      <b>{empty ? '--' : v}</b><small>{label}</small>
    </span>
  )
}

// Several stacked stats across, split by rules: items [[v, label, tone?]]
export function StatStrip({ items, size, className = '' }) {
  return (
    <div className={cx('bap-strip', className)} style={{ '--n': items.length }}>
      {items.map(([v, label, tone]) => <Stat key={label} v={v} label={label} tone={tone} stack size={size} />)}
    </div>
  )
}

// The OVR in its tier ring (the build screen's nameplate, any size). While a build fills, pass filled/total and the
// ring is one segment a slot, lit as they land; complete, it fills to the OVR out of 99 in the tier's colour.
// size: sm (48, no label) | md (72) | lg (104), or a number in px.
const R = 44, SW = 6, BOX = 2 * R + SW, C = 2 * Math.PI * R
export function TierRing({ ovr, size = 'md', label = 'OVR', filled, total, className = '' }) {
  const counting = total != null && filled != null && filled < total
  const shown = ovr && (!counting || filled > 0) ? ovr : null
  const px = typeof size === 'number' ? size : null
  const segs = []
  if (counting) {
    const step = C / total, gap = total > 1 ? Math.min(5, step * 0.22) : 0
    for (let i = 0; i < total; i++) {
      segs.push(<circle key={i} cx={BOX / 2} cy={BOX / 2} r={R} strokeWidth={SW} className={cx('bap-ring-seg', i < filled && 'on')}
        strokeDasharray={`${step - gap} ${C}`} strokeDashoffset={-(i * step + gap / 2)} />)
    }
  }
  const pct = Math.min(99, ovr || 0) / 99
  return (
    <span className={cx('bap-ring', !px && `bap-ring--${size}`, !shown && 'is-empty', className)} style={px ? { '--ring': `${px}px` } : undefined}>
      <svg viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true">
        <g transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}>
          {counting ? segs : (
            <>
              <circle cx={BOX / 2} cy={BOX / 2} r={R} strokeWidth={SW} className="bap-ring-track" />
              {shown && <circle cx={BOX / 2} cy={BOX / 2} r={R} strokeWidth={SW} className="bap-ring-fill" stroke={ovrTierColor(ovr)} strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />}
            </>
          )}
        </g>
      </svg>
      <span className="bap-ring-in">
        <span className="bap-ring-num">{shown ?? '--'}</span>
        {label && <span className="bap-ring-lbl">{label}</span>}
      </span>
    </span>
  )
}

// A letter grade in its colour (lib/gradeColors letterColor). solid: the letter on its colour.
export function GradeBadge({ g, size, solid = false, className = '' }) {
  const style = { '--c': letterColor(g) }
  if (size) style['--gs'] = `${size}px`
  return <span className={cx('bap-grade', solid && 'bap-grade--solid', className)} style={style}>{g}</span>
}

// tone: accent | gold | outline | w | l | live
export const Chip = ({ tone, children, className = '' }) => <span className={cx('bap-chip', tone && `bap-chip--${tone}`, className)}>{children}</span>

// Nothing here yet: a plain title, a line, the way to fill it (children: a .bap-btn)
export function Empty({ title, line, children, center = false, className = '' }) {
  return (
    <div className={cx('bap-empty', center && 'bap-empty--center', className)}>
      {title && <b>{title}</b>}
      {line && <span>{line}</span>}
      {children}
    </div>
  )
}
