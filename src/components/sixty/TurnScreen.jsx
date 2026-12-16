// SIXTY FEET's turn screen, laid out like the Trait Auction room: the score bug (SimKit's ScoreBug), the two players in
// one flat row (avatar, username, their stock), the ballpark on the TV, the board (the plate, the zone's frame), the
// hand, and one row of keys at the thumb with the one primary action, LOCK IN.
//   Phone: one column. A wide screen: the score bug, the TV and this at-bat's pitches on the left; the players, the
//   board, the hand and the keys on the right.
// Purely presentational: SixtyGame.jsx owns the turn (what's staged, the drag, the clock) and passes it in.
import { useEffect, useRef, useState } from 'react'
import './sixty-turn.css'
import { drawStage, PITCH_LOOK } from './stage.js'
import { drawHud } from './hud.js'
import { ZoneBoard } from './board.jsx'
import { Hand, Pips, CardBack } from './cards.jsx'
import { ScoreBug } from '../sim/SimKit.jsx'
import { NameTag, AvatarBadge } from '../app/NameTag'
import { IconClose } from '../app/icons'

const PIXEL_PT = 1.125

// The TV: the ballpark through the broadcast's camera; the call as a lower third over its bottom edge
export function TvWindow({ st, colors, keys = false, lower = null, className = '' }) {
  const box = useRef(null), cv = useRef(null), hud = useRef(null)
  useEffect(() => {
    const el = cv.current, ov = hud.current
    if (!el || !ov) return
    const ctx = el.getContext('2d', { alpha: false }), octx = ov.getContext('2d')
    const view = { w: 360, h: 260, px: 1, scale: 1, sport: 'baseball', accent: '#f1e9d8', colors, keys, empty: false }
    let raf = 0, hudPx = 1
    const fit = () => {
      const r = box.current?.getBoundingClientRect()
      if (!r || r.width < 10 || r.height < 10) return
      const scale = r.width / r.height < 1.6 ? r.width / 360 : r.height / 240
      const lw = Math.round(r.width / scale), lh = Math.round(r.height / scale)
      const W = Math.round(r.width / PIXEL_PT), px = W / lw
      Object.assign(view, { scale, w: lw, h: lh, px })
      el.style.width = `${r.width}px`; el.style.height = `${r.height}px`
      if (el.width !== W || el.height !== Math.round(lh * px)) { el.width = W; el.height = Math.round(lh * px) }
      ctx.imageSmoothingEnabled = false
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      hudPx = scale * dpr
      ov.style.width = `${r.width}px`; ov.style.height = `${r.height}px`
      ov.width = Math.round(r.width * dpr); ov.height = Math.round(r.height * dpr)
    }
    fit()
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null
    ro?.observe(box.current)
    const frame = () => {
      const now = performance.now()
      if (colors) view.colors = colors
      if (st?.s) {
        ctx.setTransform(view.px, 0, 0, view.px, 0, 0)
        try { drawStage(ctx, st, view, now) } catch (e) { if (import.meta.env.DEV) setTimeout(() => { throw e }) }
        octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height); octx.setTransform(hudPx, 0, 0, hudPx, 0, 0)
        try { drawHud(octx, st, view, now, { tv: true }) } catch (e) { if (import.meta.env.DEV) setTimeout(() => { throw e }) }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); ro?.disconnect() }
  }, [st]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`sxg-tv ${className}`} ref={box}>
      <canvas ref={cv} className="sxg-tv-c" aria-label="The ballpark" />
      <canvas ref={hud} className="sxg-tv-c sxg-tv-hud" aria-hidden="true" />
      {lower}
    </div>
  )
}

// The call, as the build screen's slot card made a lower third: the verdict on the tab, then the plate with the
// batting side's colour as a solid block (its logo) and the play in one line
export function LowerThird({ tab, line, team = null, color = '#232934' }) {
  return (
    <div className="sxl3" key={`${tab}|${line}`}>
      <span className="sxl3-tab">{tab}</span>
      <span className="sxl3-plate">
        <span className="sxl3-team" style={{ '--tc': color }}>{team && <img src={`/logos/mlb/${team}.png`} alt="" draggable={false} onError={e => { e.currentTarget.style.display = 'none' }} />}</span>
        <b className="sxl3-line">{line}</b>
      </span>
    </div>
  )
}

// The bases, for the score bug's middle: three small diamonds, the occupied ones filled
export function Bases({ on = [false, false, false] }) {
  const d = (x, y, i) => <path key={i} d={`M${x} ${y - 6} L${x + 6} ${y} L${x} ${y + 6} L${x - 6} ${y} Z`} className={on[i] ? 'is-on' : ''} />
  return <svg className="sxg-bases" viewBox="0 0 32 22" aria-label={`Runners: ${['first', 'second', 'third'].filter((_, i) => on[i]).join(', ') || 'none'}`}>{[d(24, 14, 0), d(16, 7, 1), d(8, 14, 2)]}</svg>
}

// A player in the room's row (the auction's paddle): the avatar, the username, the stock under it; the other player's
// pick sits face down by his name once he's made it. Tapping a player opens his cards
export function Seat({ name, cos = null, uid = null, self = false, stock, picked = false, onOpen }) {
  return (
    <button type="button" className={`sxs${self ? ' is-me' : ''}`} onClick={onOpen} aria-label={`${name || 'Guest'}'s cards`}>
      <AvatarBadge name={name} cos={cos} uid={uid} self={self} size={30} className="cp-avb" />
      <span className="sxs-who">
        <span className="sxs-name"><NameTag name={name || 'Guest'} cos={cos} uid={uid} self={self} plate={false} link={false} /></span>
        {stock && <Pips kind={stock.kind} left={stock.left} />}
      </span>
      {picked && <span className="sxs-pick" style={{ '--cw': '22px' }}><CardBack /></span>}
    </button>
  )
}

// This at-bat's pitches so far (the wide screen, under the TV): plain rows, the numbered ball, the pitch, the call
export function History({ items }) {
  if (!items?.length) return null
  return (
    <div className="sxg-hist">
      <span className="sxg-eyebrow">THIS AT-BAT</span>
      <ol>
        {items.map(it => (
          <li key={it.n}>
            <i style={{ '--pc': PITCH_LOOK[it.type]?.col ?? '#fff' }}>{it.n}</i>
            <b>{PITCH_LOOK[it.type]?.name ?? it.type}</b>
            <span>{it.mph ? `${Math.round(it.mph)}` : ''}</span>
            <em>{it.word}</em>
          </li>
        ))}
      </ol>
    </div>
  )
}

// the hand's width: the room the row has
function useWidth(ref) {
  const [w, setW] = useState(340)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setW(Math.floor(el.getBoundingClientRect().width))
    fit()
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return w
}

export function TurnScreen({ desk = false, st, colors, bug, seats, board, hand, keys, lower = null, history = null, onLeave, overlay = null, ghost = null }) {
  const handRef = useRef(null)
  const hw = useWidth(handRef)
  const top = (
    <div className="sxg-top">
      <div className="sxg-bug"><ScoreBug {...bug} /></div>
      <button type="button" className="ag-icon-btn sxg-leave" onClick={onLeave} aria-label="Leave the game"><IconClose size={18} /></button>
    </div>
  )
  const row = <div className="sxg-seats">{seats.map((p, i) => <Seat key={i} {...p} />)}</div>
  const tv = <TvWindow st={st} colors={colors} lower={lower} />
  const play = (
    <>
      <div className="sxg-board"><ZoneBoard st={st} colors={colors} {...board} /></div>
      <div className="sxg-hand" ref={handRef}><Hand {...hand} width={hw} maxW={desk ? 84 : 76} /></div>
      <div className="sxg-keys">{keys}</div>
    </>
  )
  return (
    <div className={`sxg${desk ? ' is-desk' : ' is-phone'}`} data-sport="baseball">
      {desk ? (
        <div className="sxg-cols">
          <div className="sxg-left">{top}{tv}{history}</div>
          <div className="sxg-right">{row}{play}</div>
        </div>
      ) : (
        <div className="sxg-col">{top}{row}{tv}{play}</div>
      )}
      {ghost}
      {overlay}
    </div>
  )
}
