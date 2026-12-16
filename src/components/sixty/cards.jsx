// SIXTY FEET's cards: the pitches as playing cards, the hand they're held in, and the tokens of the stocks.
//   PitchCard   a pitch: its colour edge, speed big, the grade tile, a break diagram (the path it takes to the plate),
//               its name, and how often it's been thrown today
//   ActionCard  the hitter's TAKE and SWING AWAY: the same card family
//   CardBack    the other player's pick, face down until the reveal
//   Hand        the fan: overlapping, a little rotated, lifting under the finger; drag a card out onto the board (or tap
//               it, then tap a spot)
//   Token       MAX EFFORT / POWER: a small stock, spent on the staged pick
import { useRef } from 'react'
import { valToGrade } from '../../utils/simulation.js'
import { spectrumColor } from '../../lib/gradeColors.js'
import { PITCH_LOOK } from './stage.js'

// the break diagram: the plate seen from behind it, the pitch coming in from the top and bending late (M: its movement
// in metres, as arsenal.js gives it; hand: the pitcher's, so the sweep goes the right way)
export function BreakPath({ M = { x: 0, y: 0 }, col = '#fff', w = 64, h = 52 }) {
  const bx = Math.max(-1, Math.min(1, M.x / 0.32)), by = Math.max(-1, Math.min(1, -M.y / 0.36))
  const x0 = w / 2, y0 = 6, x1 = w / 2 + bx * w * 0.34, y1 = h - 12 + by * 4
  const cx = w / 2, cy = h * 0.55
  const d = `M ${x0} ${y0} Q ${cx} ${cy} ${x1} ${y1}`
  return (
    <svg className="sxc-break" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <rect x={w / 2 - 11} y={h - 25} width="22" height="22" rx="2" className="sxc-break-zone" />
      <path d={d} className="sxc-break-trail" style={{ stroke: col }} />
      <circle cx={x1} cy={y1} r="4.2" className="sxc-break-ball" />
      <circle cx={x0} cy={y0} r="2" style={{ fill: col }} />
    </svg>
  )
}

export function PitchCard({ t, mph, grade, M, thrown = 0, of = 0, sign = false, small = false, style, className = '' }) {
  const L = PITCH_LOOK[t] ?? PITCH_LOOK.FB
  const share = of ? thrown / of : 0
  return (
    <div className={`sxc${small ? ' is-small' : ''}${sign ? ' is-sign' : ''} ${className}`} style={{ '--pc': L.col, ...style }}>
      {/* (the left edge is what shows in a fanned hand: the speed and the grade sit there) */}
      <div className="sxc-top">
        <b className="sxc-mph">{mph ? Math.round(mph) : '--'}</b>
        {grade != null && <i className="sxc-grade" style={{ background: spectrumColor(grade) }}>{valToGrade(grade)}</i>}
      </div>
      {!small && <BreakPath M={M} col={L.col} />}
      <div className="sxc-name">{small ? L.short : L.name}</div>
      {!small && (
        <div className="sxc-thrown" aria-label={`Thrown ${thrown} times today`}>
          <span className="sxc-thrown-bar"><span style={{ width: `${Math.round(share * 100)}%` }} /></span>
          <small>{thrown}×</small>
        </div>
      )}
      {sign && !small && <span className="sxc-sign">SIGN</span>}
    </div>
  )
}

// TAKE: the bat stays on the shoulder. SWING AWAY: a cut at whatever comes, no guess
export function ActionCard({ kind, small = false, style, className = '' }) {
  const take = kind === 'take'
  return (
    <div className={`sxc is-action is-${kind}${small ? ' is-small' : ''} ${className}`} style={style}>
      <div className="sxc-top"><b className="sxc-mph is-word">{take ? 'TAKE' : 'SWING'}</b></div>
      {!small && (
        <svg className="sxc-break" viewBox="0 0 64 52" width="64" height="52" aria-hidden="true">
          <rect x="21" y="27" width="22" height="22" rx="2" className="sxc-break-zone" />
          {take
            ? <path d="M 14 46 L 50 10" className="sxc-act-line" />
            : <path d="M 8 36 Q 32 14 58 30" className="sxc-act-arc" />}
          {!take && <path d="M 52 22 L 58 30 L 49 32" className="sxc-act-arc" />}
        </svg>
      )}
      <div className="sxc-name">{take ? 'NO SWING' : 'SWING AWAY'}</div>
      {!small && <div className="sxc-thrown is-note"><small>{take ? 'LET IT GO BY' : 'NO GUESS'}</small></div>}
    </div>
  )
}

export function CardBack({ small = true, style, className = '' }) {
  return (
    <div className={`sxc is-back${small ? ' is-small' : ''} ${className}`} style={style} aria-label="Face-down pick">
      <svg viewBox="0 0 40 40" width="26" height="26" aria-hidden="true"><path d="M20 4 L36 20 L20 36 L4 20 Z" className="sxc-back-diamond" /><circle cx="20" cy="20" r="5" className="sxc-back-ball" /></svg>
    </div>
  )
}

// The fan: n cards spread round a point below the hand, each turned a little, overlapping. The card under the finger (or
// staged) lifts. onDragStart(index, pointerEvent) hands the drag to the screen (it moves the card over the board)
export function Hand({ items, staged = null, lifted = null, dragging = null, onPick, onDragStart, width = 360, cardW = 86 }) {
  const n = items.length
  const spread = Math.min(width - cardW - 8, (cardW * 0.74) * (n - 1))
  const step = n > 1 ? spread / (n - 1) : 0
  const arc = Math.min(5, 18 / Math.max(1, n - 1))
  const down = useRef(null)
  return (
    <div className="sxh" style={{ width, '--cw': `${cardW}px` }} role="group" aria-label="Hand">
      {items.map((it, i) => {
        const k = i - (n - 1) / 2
        const rot = k * arc, x = width / 2 - cardW / 2 + k * step, y = Math.abs(k) * Math.abs(k) * 1.8
        const up = staged === it.id || lifted === it.id
        const gone = dragging === it.id
        return (
          <button
            key={it.id} type="button" className={`sxh-slot${up ? ' is-up' : ''}${gone ? ' is-gone' : ''}`}
            style={{ transform: `translate(${x}px, ${y - (up ? 22 : 0)}px) rotate(${up ? 0 : rot}deg)`, zIndex: up ? 40 : 10 + i }}
            onPointerDown={e => { down.current = { x: e.clientX, y: e.clientY, i }; onDragStart?.(i, e) }}
            onClick={() => onPick?.(i)}
            aria-label={it.label}
          >
            {it.node}
          </button>
        )
      })}
    </div>
  )
}

export function Token({ kind, left, on = false, onToggle, disabled = false }) {
  const label = kind === 'max' ? 'MAX' : 'POWER'
  return (
    <button type="button" className={`sxt is-${kind}${on ? ' is-on' : ''}`} disabled={disabled || (!left && !on)} onClick={onToggle} aria-pressed={on} aria-label={`${kind === 'max' ? 'Max effort' : 'Power swing'}, ${left} left`}>
      <b>{label}</b>
      <i>{left}</i>
    </button>
  )
}
