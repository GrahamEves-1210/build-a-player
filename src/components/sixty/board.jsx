// SIXTY FEET's board: the plate from the umpire's spot (the ballpark's own art, stage.js drawPlate: the dirt, the
// chalk boxes, the plate, the hitter in his box and the pitcher out on the mound), with the broadcast's strike-zone frame
// floating over it, its thirds as fine lines. A card is played anywhere on it: inside the frame on one of the nine
// spots, or off the plate on one of the eight round it (high, low, in, away and the corners: just the space round the
// frame, nothing drawn there). The spot a card
// would land on lights up under it. This at-bat's pitches sit where they crossed as numbered balls in their colours.
//   spotAt(geom, x, y): the spot under a point of the board (its own pixels), for the screen's drag
import { useEffect, useRef, useState } from 'react'
import { CELLS, CELL_X, CELL_Y } from '../../lib/sixty/tune.js'
import { ZONE } from '../../lib/mg/baseballModel.js'
import { P } from '../../lib/mg/baseball.js'
import { handOf } from '../../lib/sixty/rules.js'
import { drawPlate, PITCH_LOOK } from './stage.js'

const PIXEL_PT = 1.125

// the board's geometry in its own CSS pixels: the frame (just above the plate, as wide as the zone is to the plate),
// each spot's centre and the rect it lights. A pitch's crossing (metres) maps into the frame by the zone's own box
function geomOf(C, k, W, H, hand) {
  const L = P(C, -0.216, 0, 0.43), R = P(C, 0.216, 0, 0.43)
  const fw = (R.x - L.x) * 1.16 * k, fh = fw * ((ZONE.y1 - ZONE.y0) / (ZONE.x1 - ZONE.x0)) * 0.96
  const cx = C.vx * k, y1 = L.y * k - Math.max(10, H * 0.035)
  const f = { x0: cx - fw / 2, x1: cx + fw / 2, y0: y1 - fh, y1 }
  const at = (x, y) => ({ x: f.x0 + ((x - ZONE.x0) / (ZONE.x1 - ZONE.x0)) * fw, y: f.y0 + ((ZONE.y1 - y) / (ZONE.y1 - ZONE.y0)) * fh })
  const cw = fw / 3, ch = fh / 3
  const spots = {}
  CELLS.forEach((id, i) => {
    const c = at(CELL_X[i % 3], CELL_Y[Math.floor(i / 3)])
    spots[id] = { ...c, r: { x: f.x0 + (i % 3) * cw, y: f.y0 + Math.floor(i / 3) * ch, w: cw, h: ch } }
  })
  // off the plate, the eight spots round the frame: up, down, in, away and the four corners between them (in is the
  // hitter's side: a right-handed hitter stands to the left of the plate from back here)
  const gap = 6, bandH = Math.max(28, Math.min(ch, f.y0 - 8)), bandW = Math.max(30, Math.min(cw * 1.3, f.x0 - 8))
  const lowH = Math.max(28, Math.min(ch, H - f.y1 - gap - 4))
  const inLeft = hand > 0
  const col = { mid: { x: f.x0, w: fw }, in: { x: inLeft ? f.x0 - gap - bandW : f.x1 + gap, w: bandW }, away: { x: inLeft ? f.x1 + gap : f.x0 - gap - bandW, w: bandW } }
  const row = { mid: { y: f.y0, h: fh }, up: { y: f.y0 - gap - bandH, h: bandH }, down: { y: f.y1 + gap, h: lowH } }
  const put = (id, c, r) => { const R = { x: col[c].x, y: row[r].y, w: col[c].w, h: row[r].h }; spots[id] = { x: R.x + R.w / 2, y: R.y + R.h / 2, r: R } }
  put('up', 'mid', 'up'); put('down', 'mid', 'down'); put('in', 'in', 'mid'); put('away', 'away', 'mid')
  put('upin', 'in', 'up'); put('upaway', 'away', 'up'); put('downin', 'in', 'down'); put('downaway', 'away', 'down')
  return { f, cw, ch, spots, at, W, H }
}

export function spotAt(g, x, y) {
  if (!g || x < 0 || y < 0 || x > g.W || y > g.H) return null
  const { f } = g
  if (x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1) {
    const c = Math.min(2, Math.floor((x - f.x0) / g.cw)), r = Math.min(2, Math.floor((y - f.y0) / g.ch))
    return CELLS[r * 3 + c]
  }
  // off the plate: which side of the frame, or which corner
  const v = y < f.y0 ? 'up' : y > f.y1 ? 'down' : '', left = x < f.x0, right = x > f.x1
  const h = left || right ? ((g.spots.in.x < (f.x0 + f.x1) / 2) === left ? 'in' : 'away') : ''
  return `${v}${h}` || null
}

// a card sat on a spot: centred on it, as wide as a third of the frame allows
const seat = (g, id, off = 0, of = 1) => {
  const s = g.spots[id]
  if (!s) return null
  const cw = Math.round(Math.max(40, Math.min(58, g.cw * 1.02)))
  const dx = of > 1 ? (off - (of - 1) / 2) * (cw + 6) : 0
  return { left: s.x + dx, top: s.y, '--cw': `${cw}px` }
}

export function ZoneBoard({ st, colors, dots = [], over = null, staged = null, reveal = null, disabled = false, onGeom }) {
  const box = useRef(null), cv = useRef(null)
  const [g, setG] = useState(null)
  const s = st?.s
  useEffect(() => {
    const el = cv.current, wrap = box.current
    if (!el || !wrap) return
    const ctx = el.getContext('2d', { alpha: false })
    const draw = () => {
      const r = wrap.getBoundingClientRect()
      if (r.width < 10 || r.height < 10) return
      // (a wide board draws finer: about one art pixel to one and a half screen pixels, never coarser than a phone's)
      const lw = Math.max(360, Math.round(r.width / 1.5)), k = r.width / lw, lh = Math.round(r.height / k)
      const W = Math.round(r.width / PIXEL_PT), px = W / lw
      el.style.width = `${r.width}px`; el.style.height = `${r.height}px`
      el.width = W; el.height = Math.round(lh * px)
      ctx.imageSmoothingEnabled = false
      ctx.setTransform(px, 0, 0, px, 0, 0)
      const view = { w: lw, h: lh, px, scale: k, sport: 'baseball', accent: '#f1e9d8', colors, keys: false, empty: false }
      let C = null
      try { C = drawPlate(ctx, st, view) } catch (e) { if (import.meta.env.DEV) setTimeout(() => { throw e }) }
      if (C) { const geo = geomOf(C, k, r.width, r.height, s ? handOf(s) : 1); setG(geo); onGeom?.(geo) }
    }
    draw()
    const ro = window.ResizeObserver ? new ResizeObserver(draw) : null
    ro?.observe(wrap)
    return () => ro?.disconnect()
  }, [st, s, colors]) // eslint-disable-line react-hooks/exhaustive-deps

  const litId = over ?? (!reveal ? staged?.cell : null), lit = litId && g?.spots[litId]?.r
  const same = reveal?.pit && reveal?.bat?.cell && reveal.pit.cell === reveal.bat.cell
  return (
    <div className={`sxz${disabled ? ' is-off' : ''}`} ref={box}>
      <canvas ref={cv} className="sxz-c" aria-hidden="true" />
      {g && (
        <svg className="sxz-o" width={g.W} height={g.H} aria-hidden="true">
          {lit && <rect className="sxz-lit" x={lit.x} y={lit.y} width={lit.w} height={lit.h} rx="3" />}
          <rect className="sxz-frame-sh" x={g.f.x0} y={g.f.y0} width={g.f.x1 - g.f.x0} height={g.f.y1 - g.f.y0} />
          <path className="sxz-thirds" d={`M${g.f.x0 + g.cw} ${g.f.y0}V${g.f.y1}M${g.f.x0 + g.cw * 2} ${g.f.y0}V${g.f.y1}M${g.f.x0} ${g.f.y0 + g.ch}H${g.f.x1}M${g.f.x0} ${g.f.y0 + g.ch * 2}H${g.f.x1}`} />
          <rect className="sxz-frame" x={g.f.x0} y={g.f.y0} width={g.f.x1 - g.f.x0} height={g.f.y1 - g.f.y0} />
          {dots.map(d => {
            const q = g.at(d.to.x, d.to.y), x = Math.max(11, Math.min(g.W - 11, q.x)), y = Math.max(11, Math.min(g.H - 11, q.y))
            return (
              <g key={d.n} className="sxz-dot" style={{ '--pc': PITCH_LOOK[d.type]?.col ?? '#fff' }}>
                <circle cx={x} cy={y} r="10" />
                <text x={x} y={y + 0.5}>{d.n}</text>
              </g>
            )
          })}
        </svg>
      )}
      {g && staged && !reveal && <div className="sxz-card" style={seat(g, staged.cell)}>{staged.node}</div>}
      {g && reveal && (
        <>
          {reveal.pit && <div className="sxz-card is-flip" style={seat(g, reveal.pit.cell, 0, same ? 2 : 1)}>{reveal.pit.node}<em>{reveal.pit.who}</em></div>}
          {reveal.bat && (reveal.bat.cell
            ? <div className="sxz-card is-flip is-late" style={seat(g, reveal.bat.cell, 1, same ? 2 : 1)}>{reveal.bat.node}<em>{reveal.bat.who}</em></div>
            : <div className="sxz-card is-flip is-late is-aside" style={{ '--cw': '52px' }}>{reveal.bat.node}<em>{reveal.bat.who}</em></div>)}
        </>
      )}
    </div>
  )
}
