// SIXTY FEET's turn screen: a 1v1 card duel framed like a board game across a table. The other player's nameplate at
// the top, the ballpark window (the TV: the retro stage and the score bug, nothing to touch), the zone board in the
// middle, the hand of cards, the player's own nameplate at the bottom with the one action, LOCK IN.
//   Phone: one column. A wide screen: a centred table, the TV big on the left, the board and the hand on the right.
// Purely presentational: SixtyGame.jsx owns the turn (what's staged, the drag, the clock) and passes it in.
import { useEffect, useRef, useState } from 'react'
import './sixty-turn.css'
import { drawStage } from './stage.js'
import { drawHud } from './hud.js'
import { ZoneBoard } from './board.jsx'
import { Hand, Token } from './cards.jsx'
import { AvatarBadge } from '../app/NameTag'

const PIXEL_PT = 1.125

// The TV: the ballpark through the broadcast's camera, the score bug in its corner. Runs only while it's on screen
export function TvWindow({ st, colors, keys = false, className = '' }) {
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
      <div className="sxg-tv-scan" aria-hidden="true" />
      <canvas ref={hud} className="sxg-tv-c sxg-tv-hud" aria-hidden="true" />
    </div>
  )
}

// A player across the table: the avatar inside his clock ring, the username, the card he has in play (the pitcher or
// the batter, with its OVR), his stocks; the bottom one carries the action
export function Nameplate({ side, name, cos, uid, self = false, role, ovr, clock = null, stocks = null, locked = false, children }) {
  const R = 21, C = 2 * Math.PI * R
  return (
    <div className={`sxn is-${side}${locked ? ' is-locked' : ''}`}>
      <span className="sxn-av">
        <svg className="sxn-ring" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
          <circle cx="24" cy="24" r={R} className="sxn-ring-bg" />
          {clock != null && <circle cx="24" cy="24" r={R} className={`sxn-ring-fg${clock < 0.3 ? ' is-low' : ''}`} style={{ strokeDasharray: `${C * clock} ${C}` }} />}
        </svg>
        <AvatarBadge name={name} cos={cos} uid={uid} self={self} size={38} />
      </span>
      <span className="sxn-who">
        <b>{String(name || 'Guest').toUpperCase()}</b>
        <span className="sxn-card"><i className={`is-${role}`}>{role === 'pit' ? 'PITCHING' : 'AT BAT'}</i><em>{ovr}</em></span>
      </span>
      {stocks && <span className="sxn-stocks">{stocks}</span>}
      {locked && side === 'top' && <span className="sxn-set" aria-label={`${name} has picked`} />}
      <span className="sxn-act">{children}</span>
    </div>
  )
}

// the board fills the room it's given (it's about 1.21 times as tall as it is wide, plate and all)
function useBoardSize(ref, desk) {
  const [size, setSize] = useState(280)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => { const r = el.getBoundingClientRect(); setSize(Math.max(150, Math.floor(Math.min(r.width * (desk ? 0.86 : 0.74), (r.height - 8) / 1.27)))) }
    fit()
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [desk]) // eslint-disable-line react-hooks/exhaustive-deps
  return size
}
// This at-bat so far, pitch by pitch (a computer's left column, under the TV): each pitch's card face up with what
// came of it, the way a broadcast runs the pitch sequence
export function History({ items }) {
  if (!items?.length) return null
  return (
    <div className="sxg-hist" aria-label="This at-bat">
      {items.map(it => (
        <div key={it.n} className="sxg-hist-it">
          <span className="sxg-hist-n">{it.n}</span>
          {it.node}
          <b className={`is-${it.tone ?? 'plain'}`}>{it.word}</b>
          <small>{it.where}</small>
        </div>
      ))}
    </div>
  )
}
export function TurnScreen({ desk = false, st, colors, opp, me, board, hand, tokens, lock, history = null, overlay = null, corner = null, ghost = null }) {
  const wrap = useRef(null)
  const size = useBoardSize(wrap, desk)
  const boardEl = <ZoneBoard size={size} {...board} />
  const handEl = <Hand {...hand} />
  return (
    <div className={`sxg${desk ? ' is-desk' : ' is-phone'}`}>
      {corner}
      <div className="sxg-table">
        {desk ? (
          <>
            <div className="sxg-left"><TvWindow st={st} colors={colors} />{history}</div>
            <div className="sxg-right">
              <Nameplate side="top" {...opp} />
              <div className="sxg-boardwrap" ref={wrap}>{boardEl}</div>
              <div className="sxg-handrow">{handEl}</div>
              <Nameplate side="bottom" {...me} stocks={tokens}>{lock}</Nameplate>
            </div>
          </>
        ) : (
          <>
            <Nameplate side="top" {...opp} />
            <TvWindow st={st} colors={colors} />
            <div className="sxg-boardwrap" ref={wrap}>{boardEl}<div className="sxg-tokens">{tokens}</div></div>
            <div className="sxg-handrow">{handEl}</div>
            <Nameplate side="bottom" {...me}>{lock}</Nameplate>
          </>
        )}
      </div>
      {ghost}
      {overlay}
    </div>
  )
}
export { Token }
