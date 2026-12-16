// SIXTY FEET's board: the strike zone as a flat vector chart, the way a pitch tracker draws it. A white frame with fine
// thirds, the off-plate margin round it (the eight spots up, down, in, away and the corners: just the space, nothing
// labelled), the plate's outline beneath and the hitter's box on his side, for orientation. A card is played anywhere
// on it; the spot it would land on lights under it. Pitches show as numbered dots in their colours; the hitter's looks
// (what the pitcher has learned from the reveals) as rings in the colour of the pitch he sat on.
//   spotAt(geom, x, y): the spot under a point of the board (its own pixels)
import { useLayoutEffect, useRef, useState } from 'react'
import { CELLS } from '../../lib/sixty/tune.js'
import { ZONE } from '../../lib/mg/baseballModel.js'
import { PITCH_LOOK } from './look.js'

const ZW = ZONE.x1 - ZONE.x0, ZH = ZONE.y1 - ZONE.y0

// the board's geometry in its own CSS pixels: the frame in the middle, the margin's bands round it
function geomOf(W, H, hand) {
  const k = { band: 0.3, top: 0.24, low: 0.3 }
  const fh = Math.floor(Math.min(H / (1 + k.top + k.low + 0.04), W / ((ZW / ZH) * (1 + k.band * 2) + 0.02)))
  const fw = fh * (ZW / ZH)
  const bandW = fw * k.band, upH = fh * k.top, lowH = fh * k.low
  const x0 = (W - fw) / 2, y0 = Math.max(upH + 2, (H - fh - upH - lowH) / 2 + upH)
  const f = { x0, x1: x0 + fw, y0, y1: y0 + fh }
  const cw = fw / 3, ch = fh / 3, gap = 3
  // metres at the plate → the board (anything off the plate lands in the margin)
  const at = (x, y) => ({ x: x0 + ((x - ZONE.x0) / ZW) * fw, y: y0 + ((ZONE.y1 - y) / ZH) * fh })
  const spots = {}
  CELLS.forEach((id, i) => { const r = { x: x0 + (i % 3) * cw, y: y0 + Math.floor(i / 3) * ch, w: cw, h: ch }; spots[id] = { x: r.x + cw / 2, y: r.y + ch / 2, r } })
  const inLeft = hand > 0
  const col = { mid: { x: x0, w: fw }, in: { x: inLeft ? x0 - gap - bandW : f.x1 + gap, w: bandW }, away: { x: inLeft ? f.x1 + gap : x0 - gap - bandW, w: bandW } }
  const row = { mid: { y: y0, h: fh }, up: { y: y0 - gap - upH, h: upH }, down: { y: f.y1 + gap, h: lowH } }
  const put = (id, c, r) => { const R = { x: col[c].x, y: row[r].y, w: col[c].w, h: row[r].h }; spots[id] = { x: R.x + R.w / 2, y: R.y + R.h / 2, r: R } }
  put('up', 'mid', 'up'); put('down', 'mid', 'down'); put('in', 'in', 'mid'); put('away', 'away', 'mid')
  put('upin', 'in', 'up'); put('upaway', 'away', 'up'); put('downin', 'in', 'down'); put('downaway', 'away', 'down')
  const outer = { x: x0 - gap - bandW, y: y0 - gap - upH, w: fw + (gap + bandW) * 2, h: fh + upH + lowH + gap * 2 }
  return { f, cw, ch, spots, at, W, H, outer, inLeft }
}

export function spotAt(g, x, y) {
  if (!g) return null
  const { f, outer } = g
  if (x < outer.x - 24 || x > outer.x + outer.w + 24 || y < outer.y - 24 || y > outer.y + outer.h + 24) return null
  if (x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1) {
    const c = Math.min(2, Math.floor((x - f.x0) / g.cw)), r = Math.min(2, Math.floor((y - f.y0) / g.ch))
    return CELLS[r * 3 + c]
  }
  const v = y < f.y0 ? 'up' : y > f.y1 ? 'down' : '', left = x < f.x0, right = x > f.x1
  const h = left || right ? (g.inLeft === left ? 'in' : 'away') : ''
  return `${v}${h}` || null
}

// a card sat on a spot: centred on it, about a third of the frame wide
const seat = (g, id, off = 0, of = 1) => {
  const s = g.spots[id]
  if (!s) return null
  const cw = Math.round(Math.max(44, Math.min(66, g.cw * 0.92)))
  const dx = of > 1 ? (off - (of - 1) / 2) * (cw + 8) : 0
  return { left: s.x + dx, top: s.y, '--cw': `${cw}px` }
}

// the plate (its point toward the catcher: down) and the batter's box on the hitter's side, flat outlines
function Plate({ g }) {
  const { f } = g, low = g.spots.down.r, pw = (f.x1 - f.x0) * 0.86, cx = (f.x0 + f.x1) / 2, d = Math.min(pw * 0.24, low.h * 0.45), top = low.y + low.h - d - 4
  const pts = `${cx - pw / 2},${top} ${cx + pw / 2},${top} ${cx + pw / 2},${top + d * 0.5} ${cx},${top + d} ${cx - pw / 2},${top + d * 0.5}`
  // the batter's box beside the plate, on the hitter's side (where he stands: in is toward it)
  const bw = (f.x1 - f.x0) * 0.24, bh = low.h * 0.8, bx = g.inLeft ? cx - pw / 2 - 8 - bw : cx + pw / 2 + 8, by = low.y + low.h - bh - 2
  return <g className="sxz-ground"><polygon points={pts} className="sxz-plate" /><rect x={bx} y={by} width={bw} height={bh} rx="2" className="sxz-box" /></g>
}

export function ZoneBoard({ hand = 1, dots = [], rings = [], over = null, staged = null, reveal = null, disabled = false, onSpot, onGeom, children }) {
  const box = useRef(null)
  const [g, setG] = useState(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => { const r = el.getBoundingClientRect(); if (r.width > 20 && r.height > 20) { const geo = geomOf(r.width, r.height, hand); setG(geo); onGeom?.(geo) } }
    fit()
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [hand]) // eslint-disable-line react-hooks/exhaustive-deps
  const litId = over ?? (!reveal ? staged?.cell : null), lit = litId && g?.spots[litId]?.r
  const same = reveal?.pit && reveal?.bat?.cell && reveal.pit.cell === reveal.bat.cell
  const tap = e => {
    if (disabled || !g || !onSpot) return
    const r = box.current.getBoundingClientRect(), id = spotAt(g, e.clientX - r.left, e.clientY - r.top)
    if (id) onSpot(id)
  }
  return (
    <div className={`sxz${disabled ? ' is-off' : ''}`} ref={box} onClick={tap}>
      {g && (
        <svg className="sxz-o" width={g.W} height={g.H} aria-hidden="true">
          <rect className="sxz-margin" x={g.outer.x} y={g.outer.y} width={g.outer.w} height={g.outer.h} rx="8" />
          <Plate g={g} />
          {lit && <rect className="sxz-lit" x={lit.x} y={lit.y} width={lit.w} height={lit.h} rx="4" />}
          <rect className="sxz-frame-fill" x={g.f.x0} y={g.f.y0} width={g.f.x1 - g.f.x0} height={g.f.y1 - g.f.y0} />
          <path className="sxz-thirds" d={`M${g.f.x0 + g.cw} ${g.f.y0}V${g.f.y1}M${g.f.x0 + g.cw * 2} ${g.f.y0}V${g.f.y1}M${g.f.x0} ${g.f.y0 + g.ch}H${g.f.x1}M${g.f.x0} ${g.f.y0 + g.ch * 2}H${g.f.x1}`} />
          <rect className="sxz-frame" x={g.f.x0} y={g.f.y0} width={g.f.x1 - g.f.x0} height={g.f.y1 - g.f.y0} />
          {rings.map((d, i) => {
            const s = g.spots[d.cell]
            if (!s) return null
            // (several looks at one spot fan round its middle)
            const k = rings.slice(0, i).filter(x => x.cell === d.cell).length, a = k * 2.1, rr = k ? 7 + k * 1.5 : 0
            return <circle key={`r${i}`} className="sxz-ring" cx={s.x + Math.cos(a) * rr} cy={s.y + Math.sin(a) * rr} r="9" style={{ '--pc': PITCH_LOOK[d.sit]?.col ?? '#fff' }} />
          })}
          {dots.map(d => {
            const q = g.at(d.to.x, d.to.y), x = Math.max(11, Math.min(g.W - 11, q.x)), y = Math.max(11, Math.min(g.H - 11, q.y))
            return (
              <g key={d.n} className={`sxz-dot${d.small ? ' is-small' : ''}`} style={{ '--pc': PITCH_LOOK[d.type]?.col ?? '#fff' }}>
                <circle cx={x} cy={y} r={d.small ? 5 : 10} />
                {!d.small && <text x={x} y={y + 0.5}>{d.n}</text>}
              </g>
            )
          })}
        </svg>
      )}
      {g && staged && !reveal && (staged.cell
        ? <div className="sxz-card" style={seat(g, staged.cell)}>{staged.node}</div>
        : <div className="sxz-card is-aside" style={{ '--cw': '54px' }}>{staged.node}</div>)}
      {g && reveal && (
        <>
          {reveal.pit && <div className="sxz-card is-flip" style={seat(g, reveal.pit.cell, 0, same ? 2 : 1)}>{reveal.pit.node}<em>{reveal.pit.who}</em></div>}
          {reveal.bat && (reveal.bat.cell
            ? <div className="sxz-card is-flip is-late" style={seat(g, reveal.bat.cell, 1, same ? 2 : 1)}>{reveal.bat.node}<em>{reveal.bat.who}</em></div>
            : <div className="sxz-card is-flip is-late is-aside" style={{ '--cw': '54px' }}>{reveal.bat.node}<em>{reveal.bat.who}</em></div>)}
        </>
      )}
      {children}
    </div>
  )
}
