// SIXTY FEET: the thumb controls over the ballpark, the way the established baseball games put them on a phone. The
// field is the interface: the zone, the reticle and the target are drawn on it (hud.js) and moved by dragging anywhere
// on the field (SixtyGame.jsx). These are the round buttons at the two thumbs.
//   PitchFan     bottom-left: the pitches in an arc. The pitcher picks one (its colour, short name, speed, grade small,
//                the catcher's sign ringed in gold); the hitter taps one to sit on it, taps again to clear
//   SwingPair    bottom-right, the hitter's: POWER (big) and CONTACT. A press during the pitch is that swing (on press,
//                not on release)
//   PitchButton  bottom-right, the pitcher's: hold for the meter, let go for the effort, tap as the ring closes
//   MorePill     the pitcher's SLIDE STEP / PITCHOUT / WALK HIM, only when there's a choice
import { useState } from 'react'
import { valToGrade } from '../../utils/simulation.js'
import { PITCH_LOOK } from './stage.js'

// SIXTY FEET's quick chat (the room relays the index, 0-15): what players really say to each other between at-bats
export const QUICK_SX = ['Good luck', 'Good game', 'Nice hit', 'Nice pitch', 'Good at-bat', 'Good eye', 'Got me there', 'Tough pitch', 'Close one', 'Well played', 'Rematch?', 'One more']
export const TRAIT_OF = { FB: 'fastball', SL: 'slider', CB: 'curveball', CH: 'changeup', CT: 'cutter' }

// the arc: a quarter circle round the bottom-left corner, the first pitch nearest the thumb's rest
const fanAt = (i, n, R) => {
  const a0 = 0, a1 = 88, a = n === 1 ? 45 : a0 + (a1 - a0) * (i / (n - 1))
  const rad = a * Math.PI / 180
  return { left: Math.cos(rad) * R, bottom: Math.sin(rad) * R }
}

// layout: 'arc' (round the bottom-left corner) or 'col-left' / 'col-right' (a column up the edge away from the hitter,
// so his sit buttons never sit on him)
export function PitchFan({ items, selected, onPick, sign = null, keys = false, mode = 'pick', disabled = false, layout = 'arc' }) {
  const n = items.length, R = n > 4 ? 168 : n > 3 ? 150 : 132
  const col = layout !== 'arc'
  return (
    <div className={`sx-fan is-${mode}${disabled ? ' is-off' : ''}${col ? ` is-col is-${layout}` : ''}`} role="group" aria-label={mode === 'sit' ? 'Sit on a pitch' : 'Pitch'}>
      {items.map((it, i) => {
        const L = PITCH_LOOK[it.t], pos = col ? { left: 0, bottom: i * 58 } : fanAt(i, n, R), on = selected === it.t
        return (
          <button
            key={it.t} type="button" className={`sx-pb${on ? ' is-on' : ''}${sign === it.t ? ' is-sign' : ''}`}
            style={{ left: pos.left, bottom: pos.bottom, '--pc': L.col }}
            onPointerDown={e => { e.preventDefault(); e.stopPropagation(); if (!disabled) onPick(it.t) }}
            aria-pressed={on} aria-label={`${L.name}${it.mph ? `, ${Math.round(it.mph)} miles an hour` : ''}`}
          >
            <b>{L.short}</b>
            {it.mph ? <small>{Math.round(it.mph)}</small> : null}
            {it.grade != null && <i>{valToGrade(it.grade)}</i>}
            {keys && <kbd>{i + 1}</kbd>}
          </button>
        )
      })}
    </div>
  )
}

export function SwingPair({ onSwing, live, keys = false }) {
  const press = type => e => { e.preventDefault(); e.stopPropagation(); onSwing(type, e.timeStamp || performance.now()) }
  return (
    <div className={`sx-swings${live ? ' is-live' : ''}`}>
      <button type="button" className="sx-sw is-contact" onPointerDown={press('contact')} onContextMenu={e => e.preventDefault()} aria-label="Contact swing">
        <b>CONTACT</b>{keys && <kbd>CLICK</kbd>}
      </button>
      <button type="button" className="sx-sw is-power" onPointerDown={press('power')} onContextMenu={e => e.preventDefault()} aria-label="Power swing">
        <b>POWER</b>{keys && <kbd>RIGHT CLICK</kbd>}
      </button>
    </div>
  )
}

export function PitchButton({ phase, onDown, onUp, disabled, keys = false }) {
  const word = phase === 'hold' ? 'LET GO' : phase === 'ring' ? 'TAP' : phase === 'done' ? '' : 'PITCH'
  return (
    <button
      type="button" className={`sx-pitchbtn is-${phase}`} disabled={disabled}
      onPointerDown={e => { e.preventDefault(); e.stopPropagation(); onDown(e.timeStamp || performance.now()) }}
      onPointerUp={e => { e.stopPropagation(); onUp(e.timeStamp || performance.now()) }}
      onPointerCancel={e => onUp(e.timeStamp || performance.now())}
      onContextMenu={e => e.preventDefault()} aria-label="Pitch: hold, let go, then tap"
    >
      <b>{word}</b>{keys && phase === 'idle' && <kbd>HOLD SPACE</kbd>}
    </button>
  )
}

export function MorePill({ win, draft, setDraft, onIbb }) {
  const [open, setOpen] = useState(false)
  const items = [
    win.canSlideStep && { k: 'slide', label: 'SLIDE STEP' },
    win.canPitchout && { k: 'pitchout', label: 'PITCHOUT' },
  ].filter(Boolean)
  return (
    <div className="sx-more">
      {open && (
        <div className="sx-more-list" role="menu">
          {items.map(it => <button key={it.k} type="button" role="menuitemcheckbox" aria-checked={!!draft[it.k]} className={draft[it.k] ? 'is-on' : ''} onClick={() => setDraft(d => ({ ...d, [it.k]: !d[it.k] }))}>{it.label}</button>)}
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onIbb() }}>WALK HIM</button>
        </div>
      )}
      <button type="button" className={`sx-morebtn${open ? ' is-on' : ''}${draft.slide || draft.pitchout ? ' is-set' : ''}`} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label="More: slide step, pitchout, intentional walk">
        {draft.slide ? 'SLIDE STEP' : draft.pitchout ? 'PITCHOUT' : '•••'}
      </button>
    </div>
  )
}
