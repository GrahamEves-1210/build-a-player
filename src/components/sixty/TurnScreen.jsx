// SIXTY FEET's turn screen: information first, laid out like the Trait Auction room (flat rows, hairlines, the app's
// dark surface, Anton and Bebas). Top to bottom on a phone:
//   the score bug (the players' avatars and names, the score, the inning, and the count and outs big in its middle) ·
//   the role (GUEST AT BAT, the diamond with the runners, the matchup in one line) · the prompt (the next step in two or
//   three words, a coaching line on a first game, the pick clock draining under it) · the zone board (the main object;
//   THIS AT-BAT / GAME quietly under it) · the hand · the runner and the walk (only when legal) · the keys
// A wide screen: the score bug, the role and the at-bat log on the left; the prompt, the board, the hand and the keys
// on the right. Purely presentational: SixtyGame.jsx owns the turn and passes it in.
import { useEffect, useRef, useState } from 'react'
import './sixty-turn.css'
import { ZoneBoard } from './board.jsx'
import { Diamond } from './diamond.jsx'
import { Hand, CardBack } from './cards.jsx'
import { PITCH_LOOK } from './look.js'
import { ScoreBug } from '../sim/SimKit.jsx'
import { NameTag, AvatarBadge } from '../app/NameTag'
import { IconClose } from '../app/icons'
import { valToGrade } from '../../utils/simulation.js'
import { spectrumColor } from '../../lib/gradeColors.js'

// The count and the outs, the way a broadcast shows them: the count big, the outs beside it, the pips as the second form
export function CountBig({ b, s, o }) {
  return (
    <span className="sxcb" aria-label={`${b} and ${s}, ${o} out`}>
      <b key={`${b}-${s}`}>{b}-{s}</b>
      <span className="sxcb-o">
        <small key={`o${o}`}>{o} OUT</small>
        <span className="sxcb-pips">{[0, 1].map(i => <i key={i} className={i < o ? 'is-on' : ''} />)}</span>
      </span>
    </span>
  )
}
// a side of the score bug: the player's own avatar and name (no club marks: the players aren't clubs)
export function BugName({ name, cos = null, uid = null, self = false, seat = null }) {
  return (
    <span className={`sxbn${self ? ' is-me' : ''}`}>
      <span className="sxring" style={{ '--seat': seat }}><AvatarBadge name={name} cos={cos} uid={uid} self={self} size={24} className="cp-avb" /></span>
      <span className="sxbn-n"><NameTag name={name || 'Guest'} cos={cos} uid={uid} self={self} plate={false} link={false} /></span>
    </span>
  )
}

// The call, in the prompt's place: who won the pitch first (the outcome big, in his colour: green good for this player,
// red bad, white neither), the verdict on its tab, then the why on its grade tile
export function Banner({ outcome, verdict = null, why = null, tone = 'even', sub = null }) {
  return (
    <div className={`sxl3 is-${tone}`} key={`${outcome}|${verdict}`}>
      <span className="sxl3-row">
        <b className="sxl3-line">{outcome}</b>
        {verdict && <span className="sxl3-tab">{verdict}</span>}
      </span>
      {why && (
        <span className="sxl3-why">
          <small>{why.label}</small><i style={{ background: spectrumColor(why.grade) }}>{valToGrade(why.grade)}</i>{why.text && <em>{why.text}</em>}
        </span>
      )}
      {sub && <span className="sxl3-sub">{sub}</span>}
    </div>
  )
}

// The role strip: whose job it is (this player's own side marked), the diamond with the runners, the matchup in one line
export function RoleStrip({ title, mine = false, avatar = null, line = null, bases, color, anim, status = null, onSeat }) {
  return (
    <div className={`sxrole${mine ? ' is-me' : ''}`}>
      <Diamond bases={bases} color={color} anim={anim} tight />
      <button type="button" className="sxrole-who" onClick={onSeat} aria-label="The players' cards">
        <span className="sxrole-title">{avatar}<b>{title}</b>{status && <em>{status}</em>}</span>
        {line && <span className="sxrole-line">{line}</span>}
      </button>
    </div>
  )
}

// the next step, in two or three words; a coaching line on a first game; the other player's state; the pick clock
export function Prompt({ text, tone = 'go', coach = null, ticker = null, opp = null, clock = null }) {
  return (
    <div className={`sxpr is-${tone}`}>
      <span className="sxpr-row">
        <b key={text} className="sxpr-say">{text}</b>
        {opp && (
          <span className={`sxpr-opp is-${opp.state}`}>
            {opp.state === 'locked' && <span className="sxpr-back" style={{ '--cw': '18px' }}><CardBack /></span>}
            <span>{opp.text}</span>
          </span>
        )}
      </span>
      {ticker && <span className="sxpr-ticker">{ticker}</span>}
      {coach && <span className="sxpr-coach">{coach}</span>}
      {clock && (
        <span className={`sxpr-clock${clock.low ? ' is-low' : ''}`} aria-label={`${clock.secs} seconds to pick`}>
          <i style={{ transform: `scaleX(${clock.frac.toFixed(3)})` }} />
          {clock.low && <em>{clock.secs}</em>}
        </span>
      )}
    </div>
  )
}

// THIS AT-BAT / GAME, quietly under the zone: what its dots show
export function ViewToggle({ mode, onMode, legend }) {
  return (
    <div className="sxv" onClick={e => e.stopPropagation()}>
      {[['ab', 'THIS AT-BAT'], ['game', 'ALL GAME']].map(([k, l]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => onMode(k)}>{l}</button>)}
      {legend && <span className="sxv-legend">{legend}</span>}
    </div>
  )
}

// this at-bat, pitch by pitch: the numbered ball, the pitch, its speed, the call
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

export function TurnScreen({ desk = false, step = 'card', bug, role, prompt, board, view = null, banner = null, moment = null, hand, keys, options = null, log = null, onLeave, overlay = null, ghost = null, boardRef = null }) {
  const handRef = useRef(null)
  const hw = useWidth(handRef)
  const top = (
    <div className="sxg-top">
      <div className="sxg-bug"><ScoreBug {...bug} /></div>
      <button type="button" className="ag-icon-btn sxg-leave" onClick={onLeave} aria-label="Leave the game"><IconClose size={18} /></button>
    </div>
  )
  const strip = <RoleStrip {...role} />
  const n = hand?.items?.length ?? 5
  const play = (
    <>
      {/* (the call takes the prompt's place while it's up) */}
      <div className="sxg-say">{banner ?? (prompt && <Prompt {...prompt} />)}</div>
      <div className={`sxg-board is-${step}`} ref={boardRef}>
        <ZoneBoard {...board}>{moment}</ZoneBoard>
      </div>
      {view}
      {hand && <div className={`sxg-hand is-${step}`} ref={handRef}><Hand {...hand} width={hw} maxW={desk ? 92 : 76} gap={n > 5 ? 4 : 6} /></div>}
      {options && <div className="sxg-opts">{options}</div>}
      <div className="sxg-keys">{keys}</div>
    </>
  )
  return (
    <div className={`sxg${desk ? ' is-desk' : ' is-phone'}`} data-sport="baseball">
      {desk ? (
        <div className="sxg-cols">
          <div className="sxg-left">{top}{strip}{log}</div>
          <div className="sxg-right">{play}</div>
        </div>
      ) : (
        <div className="sxg-col">{top}{strip}{play}</div>
      )}
      {ghost}
      {overlay}
    </div>
  )
}
