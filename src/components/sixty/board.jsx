// SIXTY FEET's board: the strike zone as a flat vector chart, the way a pitch tracker draws it. A white frame with fine
// thirds, the off-plate margin round it (the eight spots up, down, in, away and the corners: just the space, nothing
// labelled), the plate's outline beneath and the hitter's box on his side, for orientation. A card is played anywhere
// on it; the spot it would land on lights under it. Pitches show as numbered dots in their colours; the hitter's looks
// (what the pitcher has learned from the reveals) as rings in the colour of the pitch he sat on.
//   spotAt(geom, x, y): the spot under a point of the board (its own pixels); spotWords(id, hand): the spot in words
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
const seat = (g, id, off = 0, of = 1, overlap = false) => {
  const s = g.spots[id]
  if (!s) return null
  const cw = Math.round(Math.max(44, Math.min(66, g.cw * 0.92)))
  // (the same spot: the look laid over the pitch, a little down and across, so both show and they read as one)
  const dx = of > 1 ? (overlap ? (off ? cw * 0.32 : -cw * 0.32) : (off - (of - 1) / 2) * (cw + 8)) : 0
  const dy = of > 1 && overlap ? (off ? 10 : -10) : 0
  return { left: s.x + dx, top: s.y + dy, '--cw': `${cw}px` }
}

// a spot in plain words, the booth's way (in and away by the hitter's hand: the board's geometry knows his side)
const CELL_WORDS = [['UP AND IN', 'UP', 'UP AND AWAY'], ['INSIDE', 'DOWN THE MIDDLE', 'AWAY'], ['LOW AND IN', 'AT THE KNEES', 'LOW AWAY']]
const OFF_WORDS = { up: 'UP, OUT OF THE ZONE', down: 'IN THE DIRT', in: 'OFF THE PLATE INSIDE', away: 'OFF THE PLATE AWAY', upin: 'HIGH AND TIGHT', upaway: 'HIGH AND AWAY, A BALL', downin: 'IN THE DIRT, INSIDE', downaway: 'IN THE DIRT, AWAY' }
export function spotWords(id, hand = 1) {
  const i = CELLS.indexOf(id)
  if (i < 0) return OFF_WORDS[id] ?? ''
  // the board's columns run third-base side to first; a right-handed hitter's inside is the third-base side
  const col = i % 3, inside = hand > 0 ? 0 : 2
  const k = col === 1 ? 1 : col === inside ? 0 : 2
  return CELL_WORDS[Math.floor(i / 3)][k]
}

// the plate's outline (its point toward the catcher) under the zone, and the hitter's side: IN and AWAY on the two
// sides of the zone, and which way he bats under the plate
function Ground({ g, bats }) {
  const { f } = g, low = g.spots.down.r, pw = (f.x1 - f.x0) * 0.86, cx = (f.x0 + f.x1) / 2, d = Math.min(pw * 0.24, low.h * 0.45), top = low.y + low.h - d - 4
  const pts = `${cx - pw / 2},${top} ${cx + pw / 2},${top} ${cx + pw / 2},${top + d * 0.5} ${cx},${top + d} ${cx - pw / 2},${top + d * 0.5}`
  const inR = g.spots.in.r, awR = g.spots.away.r, my = (f.y0 + f.y1) / 2
  const bx = g.inLeft ? cx - pw / 2 - 6 : cx + pw / 2 + 6
  return (
    <g className="sxz-ground">
      <polygon points={pts} className="sxz-plate" />
      <text x={inR.x + inR.w / 2} y={my} className="sxz-side" transform={`rotate(-90 ${inR.x + inR.w / 2} ${my})`}>IN</text>
      <text x={awR.x + awR.w / 2} y={my} className="sxz-side" transform={`rotate(-90 ${awR.x + awR.w / 2} ${my})`}>AWAY</text>
      {/* (his side of the plate: a short chalk line where he stands, and the word) */}
      <line x1={bx} y1={top - 2} x2={bx} y2={top + d + 2} className="sxz-bats-line" />
      <text x={g.inLeft ? bx - 6 : bx + 6} y={top + d * 0.6} className={`sxz-bats${g.inLeft ? ' is-l' : ''}`}>{bats}</text>
    </g>
  )
}

// choosing: a spot is wanted (a card is up): the spots show they can be tapped. hint: the catcher's sign's spot
export function ZoneBoard({ hand = 1, bats = 'BATS RIGHT', dots = [], rings = [], over = null, staged = null, reveal = null, hint = null, choosing = false, disabled = false, onSpot, onGeom, children }) {
  const box = useRef(null)
  const [g, setG] = useState(null)
  const [hov, setHov] = useState(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => { const r = el.getBoundingClientRect(); if (r.width > 20 && r.height > 20) { const geo = geomOf(r.width, r.height, hand); setG(geo); onGeom?.(geo) } }
    fit()
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [hand]) // eslint-disable-line react-hooks/exhaustive-deps
  const at = e => { const r = box.current.getBoundingClientRect(); return spotAt(g, e.clientX - r.left, e.clientY - r.top) }
  const tap = e => { if (disabled || !g || !onSpot) return; const id = at(e); if (id) onSpot(id) }
  // (a mouse over the board while a spot is wanted: the spot under it lights, with its words)
  const move = e => { if (e.pointerType !== 'mouse' || !choosing || !g) return; const id = at(e); if (id !== hov) setHov(id) }
  const litId = over ?? (choosing ? hov : null) ?? (!reveal ? staged?.cell : null), lit = litId && g?.spots[litId]?.r
  const named = over ?? (choosing ? hov : null)
  const read = reveal?.read
  // (the same spot: side by side; read right, the pitch and the pitch he sat on laid one over the other)
  const same = reveal?.pit && reveal?.bat?.cell && reveal.pit.cell === reveal.bat.cell
  const ontop = same && !!read?.type
  const margin = g ? ['up', 'down', 'in', 'away', 'upin', 'upaway', 'downin', 'downaway'] : []
  return (
    <div className={`sxz${disabled ? ' is-off' : ''}${choosing ? ' is-choosing' : ''}`} ref={box} onClick={tap} onPointerMove={move} onPointerLeave={() => setHov(null)}>
      {g && (
        <svg className="sxz-o" width={g.W} height={g.H} aria-hidden="true">
          {/* the eight spots off the plate: part of the board, clearer while a spot is wanted */}
          {margin.map(id => { const r = g.spots[id].r; return <rect key={id} className="sxz-spot" x={r.x} y={r.y} width={r.w} height={r.h} rx="4" /> })}
          <Ground g={g} bats={bats} />
          {lit && <rect className="sxz-lit" x={lit.x} y={lit.y} width={lit.w} height={lit.h} rx="4" />}
          <rect className="sxz-frame-fill" x={g.f.x0} y={g.f.y0} width={g.f.x1 - g.f.x0} height={g.f.y1 - g.f.y0} />
          <path className="sxz-thirds" d={`M${g.f.x0 + g.cw} ${g.f.y0}V${g.f.y1}M${g.f.x0 + g.cw * 2} ${g.f.y0}V${g.f.y1}M${g.f.x0} ${g.f.y0 + g.ch}H${g.f.x1}M${g.f.x0} ${g.f.y0 + g.ch * 2}H${g.f.x1}`} />
          <rect className="sxz-frame" x={g.f.x0} y={g.f.y0} width={g.f.x1 - g.f.x0} height={g.f.y1 - g.f.y0} />
          {hint && !staged && !reveal && g.spots[hint] && (
            <g className="sxz-hint"><circle cx={g.spots[hint].x} cy={g.spots[hint].y} r={Math.min(g.cw, g.ch) * 0.3} /><text x={g.spots[hint].x} y={g.spots[hint].y + 1}>SIGN</text></g>
          )}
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
          {/* the reveal: the pitch comes in, its colour, bending the way it breaks, to where it crossed */}
          {reveal?.trail && (() => {
            const t = reveal.trail, end = g.at(t.to.x, t.to.y)
            const ex = Math.max(8, Math.min(g.W - 8, end.x)), ey = Math.max(8, Math.min(g.H - 8, end.y))
            // (from up beyond the zone, a little to the arm side; the bend late: the control point off the break)
            const sx = (g.f.x0 + g.f.x1) / 2 - (t.rel?.x ?? 0) * (g.f.x1 - g.f.x0) * 0.6, sy = Math.max(4, g.f.y0 - g.ch * 1.4)
            const kx = (g.f.x1 - g.f.x0) / ZW, ky = (g.f.y1 - g.f.y0) / ZH
            // (the bend kept to a share of the flight, so a big breaking ball bows and never loops)
            const bx = Math.max(-0.5, Math.min(0.5, -(t.M?.x ?? 0) * kx * 1.4 / Math.max(40, Math.abs(ey - sy)))), byy = Math.max(-0.25, Math.min(0.25, (t.M?.y ?? 0) * ky * 1.4 / Math.max(40, Math.abs(ey - sy))))
            const cx = sx + (ex - sx) * 0.55 + bx * Math.abs(ey - sy), cy = sy + (ey - sy) * 0.55 + byy * Math.abs(ey - sy)
            return (
              <g className="sxz-trail" style={{ '--pc': PITCH_LOOK[t.type]?.col ?? '#fff' }}>
                <path d={`M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}`} pathLength="1" />
                <circle cx={ex} cy={ey} r="8" />
              </g>
            )
          })()}
          {/* the reveal: his look and the pitch joined, so how close the read was is a picture */}
          {reveal?.pit && reveal?.bat?.cell && !same && g.spots[reveal.pit.cell] && g.spots[reveal.bat.cell] && (
            <line className={`sxz-join${read?.type ? ' is-type' : ''}`} x1={g.spots[reveal.bat.cell].x} y1={g.spots[reveal.bat.cell].y} x2={g.spots[reveal.pit.cell].x} y2={g.spots[reveal.pit.cell].y} />
          )}
        </svg>
      )}
      {g && named && g.spots[named] && <span className="sxz-name" style={{ left: g.spots[named].x, top: g.spots[named].r.y + g.spots[named].r.h + 4 }}>{spotWords(named, hand)}</span>}
      {g && staged && !reveal && (staged.cell
        ? <div className="sxz-card" style={seat(g, staged.cell)}>{staged.node}</div>
        : <div className="sxz-card is-aside" style={{ '--cw': '54px' }}>{staged.node}</div>)}
      {g && reveal && (() => {
        // (two cards on spots next to each other would cover each other: the hitter's moves aside, across from the pitch)
        // (a touch smaller on the reveal, so two fit)
        const small = p => p && { ...p, '--cw': `${Math.round(parseFloat(p['--cw']) * 0.86)}px` }
        let batPos = small(reveal.bat?.cell ? seat(g, reveal.bat.cell, 1, same ? 2 : 1, ontop) : null)
        let pitPos = small(reveal.pit ? seat(g, reveal.pit.cell, 0, same ? 2 : 1, ontop) : null)
        if (batPos && pitPos && !same) {
          const cw = parseFloat(pitPos['--cw']), dx = batPos.left - pitPos.left, dy = batPos.top - pitPos.top
          if (Math.abs(dx) < cw + 6 && Math.abs(dy) < cw * 1.9) batPos = { ...batPos, left: pitPos.left + (pitPos.left > g.W / 2 ? -1 : 1) * (cw + 10), top: (batPos.top + pitPos.top) / 2 }
        }
        // every card inside the board's own area: one that would hang off an edge is moved in, a marker on its true spot
        const marks = []
        const inside = (p, id) => {
          if (!p) return p
          const cw = parseFloat(p['--cw']), hw = cw / 2 + 4, hh = cw * 0.98 + 4
          const left = Math.max(hw, Math.min(g.W - hw, p.left)), top = Math.max(hh, Math.min(g.H - hh - 20, p.top))
          if (Math.abs(left - p.left) > 2 || Math.abs(top - p.top) > 2) marks.push(id)
          return { ...p, left, top }
        }
        pitPos = inside(pitPos, reveal.pit?.cell)
        batPos = inside(batPos, reveal.bat?.cell)
        return (
        <>
          {marks.map(id => g.spots[id] && <span key={`m${id}`} className="sxz-mark" style={{ left: g.spots[id].x, top: g.spots[id].y }} />)}
          {reveal.pit && <div className={`sxz-card is-flip${ontop ? ' is-under' : ''}`} style={pitPos}>{reveal.pit.node}{!ontop && <em>{reveal.pit.who}</em>}</div>}
          {reveal.bat && (reveal.bat.cell
            ? <div className={`sxz-card is-flip is-late${ontop ? ' is-over is-read' : ''}`} style={batPos}>{reveal.bat.node}<em className={ontop ? 'is-read' : ''}>{ontop ? reveal.readWho ?? 'READ IT' : reveal.bat.who}</em></div>
            : <div className="sxz-card is-flip is-late is-aside" style={{ '--cw': '54px' }}>{reveal.bat.node}<em>{reveal.bat.who}</em></div>)}
        </>
        )
      })()}
      {children}
    </div>
  )
}
