// SIXTY FEET's cards, in the family of the build screen's trait slots (SlotCard.jsx, design A) and the Trait Auction's
// lot: a tab over a dark plate, the team's colour as a solid block with the man's picture, his surname in italic Anton,
// the grade on a tile in its colour. Every size is a share of the card's width (--cw), so one card sits in the hand, on
// a spot of the board, or in a list.
//   PitchCard   one pitch of the build: the real pitcher whose card it came from (his team, his picture, his surname),
//               the pitch on the tab in its colour, its speed big, its grade; thrown today as a count in the corner,
//               how it has done today on a strip, WORN once it's lost stuff
//   ActionCard  the hitter's TAKE and SWING AWAY: the same card, the word on the tab, what it means on the plate
//   CardBack    the other player's pick, face down until the reveal
//   Hand        the hand: the cards side by side, none covering another
//   Pips        a stock (MAX for the pitcher, POWER for the hitter): the word, five pips, the spent ones dimmed
import { useLayoutEffect, useRef, useState } from 'react'
import { valToGrade } from '../../utils/simulation.js'
import { HEADSHOT_BASE } from '../../utils/simulation.js'
import { spectrumColor } from '../../lib/gradeColors.js'
import { photoOr } from '../../lib/noPhoto.js'
import { MLB_TEAMS } from '../../data/mlb-teams.js'
import { MLB_PITCHERS } from '../../data/mlb-pitchers.js'
import { PITCH_LOOK } from './look.js'
import HS from '../../data/mlb-headshots.json'

const TAB_SHORT = { CB: 'CURVE', CH: 'CHANGE' }
const TEAM = Object.fromEntries(MLB_TEAMS.map(t => [t.short, t]))
const PITCHER = new Map(MLB_PITCHERS.map(p => [`${p.name}|${p.team}`, p]))
// dark ink on a light team colour, white on the rest (SlotCard's rule)
const lightHex = hex => {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex ?? '')?.[1]
  if (!h) return false
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62
}
// the man on a card: a build chip ({ qbFull, team, espn }) as his roster row, his team and his picture (the ESPN
// headshot; in the app, his jersey where there's none: lib/noPhoto.js)
export function whoOf(chip) {
  if (!chip?.qbFull || !chip.team) return null
  const row = PITCHER.get(`${chip.qbFull}|${chip.team}`) ?? null
  const espn = chip.espn ?? row?.espn
  const file = espn != null ? HS[String(espn)] : null
  const photo = file ? `${HEADSHOT_BASE}/${String(file).replace(/\.(webp|png|jpe?g)$/i, '')}.webp` : null
  const team = TEAM[chip.team] ?? null
  return { name: chip.qbFull, team: chip.team, color: team?.color ?? '#2a3140', photo: photoOr(photo, { name: chip.qbFull, qbFull: chip.qbFull, team: chip.team, number: row?.number }, 'mlb') }
}

// text sized to its box, from the CSS's size down to --min (SlotCard's useFit, one pass)
function Fit({ text, alt = null, className }) {
  const box = useRef(null), tx = useRef(null)
  const [short, setShort] = useState(false)
  useLayoutEffect(() => {
    const b = box.current
    if (!b) return
    let wasShort = false, at = 0
    const fit = () => {
      const t = tx.current
      if (!t) return
      // (the card grew since the short word went in: try the full one again)
      if (wasShort && b.clientWidth > at + 4) { wasShort = false; setShort(false); return }
      b.style.removeProperty('--fit')
      const cs = getComputedStyle(b), min = parseFloat(cs.getPropertyValue('--min')) || 12
      let fs = parseFloat(cs.fontSize) || 16
      for (let i = 0; i < 30 && t.scrollWidth > b.clientWidth + 0.5 && fs > min; i++) { fs = Math.max(min, fs * 0.94); b.style.setProperty('--fit', `${fs}px`) }
      // still too long at the smallest size: the broadcast's short word (CURVE, CHANGE)
      if (alt && !wasShort && t.scrollWidth > b.clientWidth + 0.5) { wasShort = true; at = b.clientWidth; setShort(true) }
    }
    fit()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fit()) : null
    ro?.observe(b)
    return () => ro?.disconnect()
  }, [text, alt])
  return <span ref={box} className={className}><span ref={tx}>{short && alt ? alt : text}</span></span>
}

function TeamBlock({ who }) {
  const [bad, setBad] = useState(false)
  const light = lightHex(who?.color)
  return (
    <span className={`sxc-team${light ? ' is-light' : ''}`} style={{ '--tc': who?.color ?? '#232934' }}>
      {who?.team && <img className="sxc-logo" src={`/logos/mlb/${who.team}.png`} alt="" draggable={false} onError={e => { e.currentTarget.style.display = 'none' }} />}
      {/* (in a plain wrapper: the app's art pass strips the backdrop off a clipped box about the picture's size) */}
      {who?.photo && !bad && <span className="sxc-pic"><img src={who.photo} alt="" draggable={false} onError={() => setBad(true)} /></span>}
    </span>
  )
}

// stat: how it has done today, in a word or two (2 WHIFFS); worn: thrown past the point where it loses stuff
export function PitchCard({ t, mph, grade, who = null, thrown = 0, stat = null, worn = false, style, className = '' }) {
  const L = PITCH_LOOK[t] ?? PITCH_LOOK.FB
  return (
    <div className={`sxc${worn ? ' is-worn' : ''} ${className}`} style={{ '--pc': L.col, ...style }}>
      <Fit className="sxc-tab" text={L.name} alt={TAB_SHORT[t]} />
      <div className="sxc-plate">
        <TeamBlock who={who} />
        <div className="sxc-row">
          <b className="sxc-mph">{mph ? Math.round(mph) : '--'}</b>
          <i className="sxc-grade" style={{ background: grade != null ? spectrumColor(grade) : undefined }}>{grade != null ? valToGrade(grade) : '–'}</i>
        </div>
        <Fit className="sxc-last" text={(who?.name ?? '').split(' ').slice(1).join(' ') || who?.name || L.name} />
        {/* today: how often, how it's done, worn; its own line, never over the picture */}
        {(thrown > 0 || stat || worn) && (
          <span className={`sxc-tend${stat || worn ? ' has-stat' : ''}`} aria-label={`Thrown ${thrown} today${worn ? ', wearing down' : ''}`}>
            {thrown > 0 && <b>×{thrown}</b>}
            {(stat || worn) && <em>{worn ? 'WORN' : stat}</em>}
          </span>
        )}
      </div>
    </div>
  )
}

// TAKE: the bat stays on his shoulder. SWING AWAY: a swing at whatever comes, no guess. The word on the tab, what it
// means big on the plate
export function ActionCard({ kind, style, className = '' }) {
  const take = kind === 'take'
  return (
    <div className={`sxc is-act is-${kind} ${className}`} style={style}>
      <Fit className="sxc-tab" text={take ? 'TAKE' : 'SWING AWAY'} alt={take ? null : 'SWING'} />
      <div className="sxc-plate"><b className="sxc-word">{take ? <>NO<br />SWING</> : <>ANY<br />PITCH</>}</b></div>
    </div>
  )
}

export function CardBack({ style, className = '' }) {
  return (
    <div className={`sxc is-back ${className}`} style={style} aria-label="A card, face down">
      <span className="sxc-tab"><span>&nbsp;</span></span>
      <div className="sxc-plate"><b>BAP</b></div>
    </div>
  )
}

// The hand: the cards side by side, each as wide as the row allows (up to maxW); a staged or touched one lifts.
// onDragStart(index, pointerEvent) hands the drag to the screen
export function Hand({ items, staged = null, lifted = null, sign = null, dragging = null, onPick, onDragStart, width = 360, maxW = 76, gap = 6 }) {
  const n = items.length
  const cw = Math.floor(Math.min(maxW, (width - gap * (n - 1)) / n))
  return (
    <div className="sxh" style={{ '--cw': `${cw}px`, gap }} role="group" aria-label="Hand">
      {items.map((it, i) => (
        <button
          key={it.id} type="button" data-id={it.id} className={`sxh-slot${staged === it.id || lifted === it.id ? ' is-up' : ''}${sign === it.id ? ' is-sign' : ''}${dragging === it.id ? ' is-gone' : ''}`}
          onPointerDown={e => onDragStart?.(i, e)} onClick={() => onPick?.(i)} aria-label={it.label}
        >
          {sign === it.id && <span className="sxh-sign">SIGN</span>}
          {it.node}
        </button>
      ))}
    </div>
  )
}

// A stock: the word once, then five plain pips, the spent ones dimmed
export function Pips({ kind, left, of = 5, word = true }) {
  return (
    <span className={`sxp is-${kind}`} aria-label={`${kind === 'max' ? 'Max effort' : 'Power'}: ${left} of ${of} left`}>
      {word && <em>{kind === 'max' ? 'MAX' : 'POWER'}</em>}
      {Array.from({ length: of }, (_, i) => <i key={i} className={i < left ? 'is-in' : ''} />)}
    </span>
  )
}
