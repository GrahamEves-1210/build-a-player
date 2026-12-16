// SIXTY FEET's zone board: the broadcast's pitch tracker made into the table the game is played on, seen from behind
// the plate. Home plate and the batter's box chalked on the dirt, the strike zone's nine spots, and the border round it
// (UP, DOWN, IN, AWAY: off the plate, the chase pitches). This at-bat's pitches sit on it as numbered dots in their
// colours. A card dragged over it lights the spot it would land on; a staged pick sits on its spot; the other side's
// pick waits face down at the corner; on the reveal both cards turn over where they were played.
//   targets carry data-cell (the 9 cells c0-c8 and up / down / in / away): the screen finds the spot under the finger
import { CELLS } from '../../lib/sixty/tune.js'
import { ZONE } from '../../lib/mg/baseballModel.js'
import { PITCH_LOOK } from './stage.js'
import { CardBack } from './cards.jsx'

const ROWS = [0, 1, 2], COLS = [0, 1, 2]

export function ZoneBoard({ size = 300, hand = 1, dots = [], over = null, staged = null, oppLocked = false, oppName = '', reveal = null, disabled = false, onSpot }) {
  const W = size, band = Math.round(W * 0.14), zw = Math.round(W - band * 2), cw = zw / 3, zh = Math.round(cw * 3.3), ch = zh / 3
  const pw0 = zw * 0.5
  const H = Math.round(band * 2 + zh + W * 0.035 + pw0 * 0.42 + 8)
  const zx = band, zy = band
  // the hitter's side: a right-handed hitter stands on the left of the plate from behind it (x < 0), so IN is the left
  const inLeft = hand > 0
  const side = { left: inLeft ? 'in' : 'away', right: inLeft ? 'away' : 'in' }
  // a pitch's crossing (metres) on the board
  const bx = x => zx + ((x - ZONE.x0) / (ZONE.x1 - ZONE.x0)) * zw, by = y => zy + ((ZONE.y1 - y) / (ZONE.y1 - ZONE.y0)) * zh
  const spotRect = id => {
    const i = CELLS.indexOf(id)
    if (i >= 0) return { left: zx + (i % 3) * cw, top: zy + Math.floor(i / 3) * ch, width: cw, height: ch }
    if (id === 'up') return { left: zx, top: 0, width: zw, height: band }
    if (id === 'down') return { left: zx, top: zy + zh, width: zw, height: band }
    if (id === side.left) return { left: 0, top: zy, width: band, height: zh }
    return { left: zx + zw, top: zy, width: band, height: zh }
  }
  const centre = id => { const r = spotRect(id); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
  const plateY = zy + zh + band + Math.round(W * 0.035), pw = pw0
  const plate = `${W / 2 - pw / 2},${plateY} ${W / 2 + pw / 2},${plateY} ${W / 2 + pw / 2},${plateY + pw * 0.22} ${W / 2},${plateY + pw * 0.42} ${W / 2 - pw / 2},${plateY + pw * 0.22}`
  return (
    <div className={`sxz${disabled ? ' is-off' : ''}`} style={{ width: W, height: H }}>
      <svg className="sxz-art" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {/* the dirt round the plate */}
        <ellipse cx={W / 2} cy={plateY + pw * 0.16} rx={W * 0.44} ry={Math.min(pw * 0.5, H - plateY - pw * 0.16 - 1)} className="sxz-dirt" />
        <polygon points={plate} className="sxz-plate" />
        {/* the border off the plate: four chase spots */}
        <rect x="1" y="1" width={W - 2} height={zh + band * 2 - 2} rx="12" className="sxz-band" />
        <rect x={zx - 2} y={zy - 2} width={zw + 4} height={zh + 4} rx="5" className="sxz-zoneedge" />
      </svg>
      {/* the spots */}
      {['up', 'down', 'in', 'away'].map(id => {
        const r = spotRect(id), lit = over === id
        return (
          <button key={id} type="button" data-cell={id} className={`sxz-chase is-${id === 'up' || id === 'down' ? id : id === side.left ? 'left' : 'right'}${lit ? ' is-over' : ''}`} style={r} onClick={() => onSpot?.(id)} disabled={disabled} aria-label={`Off the plate, ${id}`}>
            <span>{id === 'up' ? 'UP' : id === 'down' ? 'DOWN' : id === 'in' ? 'IN' : 'AWAY'}</span>
          </button>
        )
      })}
      {ROWS.map(rw => COLS.map(cl => {
        const id = CELLS[rw * 3 + cl], r = spotRect(id), lit = over === id
        return <button key={id} type="button" data-cell={id} className={`sxz-cell${lit ? ' is-over' : ''}`} style={r} onClick={() => onSpot?.(id)} disabled={disabled} aria-label={`Zone ${id}`} />
      }))}
      {/* this at-bat's pitches */}
      {dots.map(d => (
        <span key={d.n} className="sxz-dot" style={{ left: Math.max(6, Math.min(W - 6, bx(d.to.x))), top: Math.max(6, Math.min(zh + band * 2 - 6, by(d.to.y))), '--pc': PITCH_LOOK[d.type]?.col ?? '#fff' }}>{d.n}</span>
      ))}
      {/* the staged pick, on its spot */}
      {staged && !reveal && (
        <div className="sxz-placed is-mine" style={{ left: centre(staged.cell).x, top: centre(staged.cell).y }}>{staged.node}</div>
      )}
      {/* the other side's pick, face down, until the reveal */}
      {oppLocked && !reveal && <div className="sxz-oppcard" aria-label={`${oppName} has picked`}><CardBack /></div>}
      {/* the reveal: both cards turned over where they were played, the verdict across the board */}
      {reveal && (
        <>
          {reveal.pit && <div className="sxz-placed is-pit is-flip" style={{ left: centre(reveal.pit.cell).x, top: centre(reveal.pit.cell).y }}>{reveal.pit.node}</div>}
          {reveal.bat && <div className={`sxz-placed is-bat is-flip${reveal.bat.cell ? '' : ' is-aside'}`} style={reveal.bat.cell ? { left: centre(reveal.bat.cell).x + (reveal.pit?.cell === reveal.bat.cell ? 18 : 0), top: centre(reveal.bat.cell).y + (reveal.pit?.cell === reveal.bat.cell ? 10 : 0) } : null}>{reveal.bat.node}</div>}
          {reveal.verdict && <div className={`sxz-verdict is-${reveal.tone ?? 'plain'}`}><b>{reveal.verdict}</b>{reveal.line && <small>{reveal.line}</small>}</div>}
        </>
      )}
    </div>
  )
}
