// SIXTY FEET's turn screen: information first, laid out like the Trait Auction room (flat rows, hairlines, the app's
// dark surface, Anton and Bebas). Top to bottom on a phone:
//   the score bug (SimKit's ScoreBug) · the situation (the diamond with the runners, the count's pips, the matchup:
//   the hitter's grades against the pitcher's, each side's stock) · the prompt (the next step in two or three words,
//   the other player's state, the clock in its last seconds) · the zone board (the main object) · the hand · the keys
// A wide screen: the score bug, the situation and the at-bat log on the left; the prompt, the board, the hand and the
// keys on the right. Purely presentational: SixtyGame.jsx owns the turn and passes it in.
import { useEffect, useRef, useState } from 'react'
import './sixty-turn.css'
import { ZoneBoard } from './board.jsx'
import { Diamond } from './diamond.jsx'
import { Hand, Pips, CardBack } from './cards.jsx'
import { PITCH_LOOK } from './look.js'
import { ScoreBug } from '../sim/SimKit.jsx'
import { NameTag } from '../app/NameTag'
import { IconClose } from '../app/icons'
import { valToGrade } from '../../utils/simulation.js'
import { spectrumColor } from '../../lib/gradeColors.js'

// The call, in the prompt's place: the verdict on a tab in the sport's red, the outcome in one line, and under it the
// rating that showed on its grade tile with the booth's few words
export function Banner({ tab, line, why = null, color = null }) {
  return (
    <div className="sxl3" key={`${tab}|${line}`}>
      <span className="sxl3-row">
        <span className="sxl3-tab" style={color ? { background: color } : null}>{tab}</span>
        <b className="sxl3-line">{line}</b>
      </span>
      {why && (
        <span className="sxl3-why">
          <small>{why.label}</small><i style={{ background: spectrumColor(why.grade) }}>{valToGrade(why.grade)}</i>{why.text && <em>{why.text}</em>}
        </span>
      )}
    </div>
  )
}

// a grade as the game draws one: the short label over its tile
const Tile = ({ k, v, warn = false }) => (
  <span className={`sxm-t${warn ? ' is-warn' : ''}`}><small>{k}</small><i style={{ background: v != null ? spectrumColor(v) : undefined }}>{v != null ? valToGrade(v) : '–'}</i></span>
)
// one side of the matchup: the role, the username, the stock; the grades that matter this pitch
function Side({ role, p, tiles, extra = null }) {
  return (
    <div className={`sxm-side is-${role}${p.self ? ' is-me' : ''}`}>
      <div className="sxm-head">
        <b className="sxm-role">{role === 'bat' ? 'AT BAT' : 'PITCHING'}</b>
        <span className="sxm-name"><NameTag name={p.name || 'Guest'} cos={p.cos ?? null} uid={p.uid ?? null} self={!!p.self} plate={false} link={false} /></span>
        {p.status && <span className="sxm-status">{p.status}</span>}
        {p.stock && <Pips kind={p.stock.kind} left={p.stock.left} />}
      </div>
      <div className="sxm-tiles">{tiles.map(t => <Tile key={t.k} {...t} />)}{extra}</div>
    </div>
  )
}
// the count as state: four ball pips (three to fill), three strike pips (two), outs
function Count({ b, s, o }) {
  const row = (k, n, of, cls) => <span className={`sxk ${cls}`}><small>{k}</small>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'is-on' : ''} />)}</span>
  return <div className="sxcount" aria-label={`${b} balls, ${s} strikes, ${o} out`}>{row('B', b, 3, 'is-b')}{row('S', s, 2, 'is-s')}{row('O', o, 2, 'is-o')}</div>
}

export function Situation({ bases, color, count, outs, bat, pit, anim, onSeat }) {
  return (
    <div className="sxsit">
      <div className="sxsit-field">
        <Diamond bases={bases} color={color} anim={anim} />
        <Count b={count.b} s={count.s} o={outs} />
      </div>
      <div className="sxsit-match">
        <button type="button" className="sxm-btn" onClick={() => onSeat?.(bat.seat)} aria-label={`${bat.p.name}'s cards`}><Side role="bat" p={bat.p} tiles={bat.tiles} /></button>
        <button type="button" className="sxm-btn" onClick={() => onSeat?.(pit.seat)} aria-label={`${pit.p.name}'s cards`}><Side role="pit" p={pit.p} tiles={pit.tiles} extra={pit.extra} /></button>
      </div>
    </div>
  )
}

// the next step, in two or three words; the other player's state; the clock only in its last seconds
export function Prompt({ text, tone = 'go', opp = null, secs = null }) {
  return (
    <div className={`sxpr is-${tone}`}>
      <b key={text} className="sxpr-say">{text}</b>
      <span className="sxpr-side">
        {secs != null && <em className={`sxpr-clock${secs <= 3 ? ' is-low' : ''}`}>{secs}</em>}
        {opp && (
          <span className={`sxpr-opp is-${opp.state}`}>
            {opp.state === 'locked' && <span className="sxpr-back" style={{ '--cw': '18px' }}><CardBack /></span>}
            <span>{opp.text}</span>
          </span>
        )}
      </span>
    </div>
  )
}

// THIS AT-BAT / GAME over the board: what the dots show
export function ViewToggle({ mode, onMode, legend }) {
  return (
    <div className="sxv" onClick={e => e.stopPropagation()}>
      <div className="bap-seg sxv-seg" role="group" aria-label="What the zone shows">
        {[['ab', 'THIS AT-BAT'], ['game', 'GAME']].map(([k, l]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => onMode(k)}>{l}</button>)}
      </div>
      {legend && <span className="sxv-legend">{legend}</span>}
    </div>
  )
}

// this at-bat, pitch by pitch: the numbered ball, the pitch, its speed, the call (a wide screen's left column; the
// phone's cards sheet)
export function AtBatLog({ items, title = 'THIS AT-BAT' }) {
  return (
    <div className="sxlog">
      <h3 className="sxlog-h">{title}</h3>
      {items?.length ? (
        <ol>
          {items.map(it => (
            <li key={it.n}>
              <i style={{ '--pc': PITCH_LOOK[it.type]?.col ?? '#fff' }}>{it.n}</i>
              <b>{PITCH_LOOK[it.type]?.name ?? it.type}</b>
              <span>{it.mph ? Math.round(it.mph) : ''}</span>
              <em className={it.tone ? `is-${it.tone}` : ''}>{it.word}</em>
            </li>
          ))}
        </ol>
      ) : <p className="sxlog-none">FIRST PITCH COMING</p>}
    </div>
  )
}

// the pitcher's mix today (a wide screen's left column): each pitch, how often, how it has done, whether it's worn
export function MixLog({ title, rows }) {
  return (
    <div className="sxlog sxmix">
      <h3 className="sxlog-h">{title}</h3>
      <ol>
        {rows.map(r => (
          <li key={r.t} className={r.worn ? 'is-worn' : ''}>
            <i style={{ '--pc': PITCH_LOOK[r.t]?.col ?? '#fff' }} />
            <b>{PITCH_LOOK[r.t]?.name ?? r.t}</b>
            <span>{r.n ? `×${r.n}` : ''}</span>
            <em>{r.worn ? 'WORN' : r.stat ?? (r.n ? '' : 'NOT YET')}</em>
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

export function TurnScreen({ desk = false, bug, situation, prompt, board, view = null, banner = null, moment = null, hand, keys, log = null, onLeave, onSeat, overlay = null, ghost = null, boardRef = null }) {
  const handRef = useRef(null)
  const hw = useWidth(handRef)
  const top = (
    <div className="sxg-top">
      <div className="sxg-bug"><ScoreBug {...bug} /></div>
      <button type="button" className="ag-icon-btn sxg-leave" onClick={onLeave} aria-label="Leave the game"><IconClose size={18} /></button>
    </div>
  )
  const sit = <Situation {...situation} onSeat={onSeat} />
  const n = hand?.items?.length ?? 5
  const play = (
    <>
      {/* (the call takes the prompt's place while it's up: the verdict and the outcome, the why under it) */}
      <div className="sxg-say">{banner ?? (prompt && <Prompt {...prompt} />)}</div>
      <div className="sxg-board" ref={boardRef}>
        <ZoneBoard {...board}>
          {!banner && view}
          {moment}
        </ZoneBoard>
      </div>
      {hand && <div className="sxg-hand" ref={handRef}><Hand {...hand} width={hw} maxW={desk ? 84 : 76} gap={n > 5 ? 4 : 6} /></div>}
      <div className="sxg-keys">{keys}</div>
    </>
  )
  return (
    <div className={`sxg${desk ? ' is-desk' : ' is-phone'}`} data-sport="baseball">
      {desk ? (
        <div className="sxg-cols">
          <div className="sxg-left">{top}{sit}{log}</div>
          <div className="sxg-right">{play}</div>
        </div>
      ) : (
        <div className="sxg-col">{top}{sit}{play}</div>
      )}
      {ghost}
      {overlay}
    </div>
  )
}
