// SIXTY FEET: the call panel under the ballpark. The pitcher picks his pitch (each with its grade), his spot (the nine
// cells and the four chase spots, laid out the way his camera sees the plate), the effort, and delivers: he holds PITCH
// and lets go in the green band, then taps as the ring closes (the delivery is the lock). The hitter sits on a pitch
// (or nothing), looks in a cell (or anywhere), picks CONTACT or POWER, sends the runner when he can, and locks in.
// Keys on a computer: 1-5 the pitch, Q W E / A S D / Z X C the cells, the arrows the chase spots, Tab the effort,
// Space to pitch, Enter to lock.
import { useEffect, useRef, useState } from 'react'
import { CELLS } from '../../lib/sixty/tune.js'
import { valToGrade } from '../../utils/simulation.js'
import { spectrumColor } from '../../lib/gradeColors.js'
import { PITCH_LOOK } from './stage.js'
import { cellWords } from './hud.js'

// SIXTY FEET's quick chat (the room relays the index, 0-15): what players really say to each other between at-bats
export const QUICK_SX = ['Good luck', 'Good game', 'Nice hit', 'Nice pitch', 'Good at-bat', 'Good eye', 'Got me there', 'Tough pitch', 'Close one', 'Well played', 'Rematch?', 'One more']
const TRAIT_OF = { FB: 'fastball', SL: 'slider', CB: 'curveball', CH: 'changeup', CT: 'cutter' }
const KEY_CELLS = { q: 0, w: 1, e: 2, a: 3, s: 4, d: 5, z: 6, x: 7, c: 8 }
const BAND = [0.68, 0.86]           // the meter's green band: let go in it
const FILL_MS = 900                 // empty to full while he holds
const RING_MS = 460                 // the ring closing on the release point
const RING_GREEN = 55, RING_OK = 130   // ms either side of the close

function Grade({ v }) {
  if (v == null) return <span className="sx-grade is-none">-</span>
  return <span className="sx-grade" style={{ background: spectrumColor(v) }}>{valToGrade(v)}</span>
}

// the cells in screen order: the pitcher's camera looks in from the mound, so the plate's first-base side is on his left
const order = mirror => (mirror ? [2, 1, 0, 5, 4, 3, 8, 7, 6] : [0, 1, 2, 3, 4, 5, 6, 7, 8])

function ZoneGrid({ value, onPick, mirror, chase = false, hand = 1, label }) {
  // the chase spots: in (toward the hitter) and away, on the side his camera shows them
  const inLeft = mirror ? hand < 0 : hand > 0
  const side = (k, cls) => <button type="button" className={`sx-chase ${cls}${value === k ? ' is-on' : ''}`} onClick={() => onPick(k)} aria-label={`Chase ${k}`}>{k === 'up' ? 'UP' : k === 'down' ? 'DOWN' : k === 'in' ? 'IN' : 'AWAY'}</button>
  return (
    <div className={`sx-zonewrap${chase ? ' has-chase' : ''}`} aria-label={label}>
      {chase && side('up', 'is-up')}
      {chase && side(inLeft ? 'in' : 'away', 'is-left')}
      <div className="sx-zone" role="group">
        {order(mirror).map(i => {
          const c = CELLS[i]
          return <button key={c} type="button" className={`sx-cell${value === c ? ' is-on' : ''}`} onClick={() => onPick(value === c && !chase ? 'ANY' : c)} aria-label={cellWords(c, hand)}><span>{cellWords(c, hand).replace('MIDDLE', 'MID')}</span></button>
        })}
      </div>
      {chase && side(inLeft ? 'away' : 'in', 'is-right')}
      {chase && side('down', 'is-down')}
    </div>
  )
}

// ── The pitcher ──────────────────────────────────────────────────────────────
export function PitcherPanel({ win, card, ars, draft, setDraft, sign, locked, onDeliver, onIbb, onHold, keys, oppName, oppLocked, secs }) {
  const hand = win.hand
  const [m, setM] = useState({ phase: 'idle' })
  const mRef = useRef(m); mRef.current = m
  const raf = useRef(0)
  const [, tick] = useState(0)
  const busy = m.phase !== 'idle' || locked
  const set = patch => !busy && setDraft(d => ({ ...d, ...patch }))
  // the meter's moving parts redraw on frames only while it's in use
  useEffect(() => {
    if (m.phase === 'idle' || m.phase === 'done') return
    const f = () => { tick(x => x + 1); raf.current = requestAnimationFrame(f) }
    raf.current = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf.current)
  }, [m.phase])
  const press = t => { if (locked || mRef.current.phase !== 'idle' || !draft.type || !draft.target) return; setM({ phase: 'hold', at: t }) }
  const letGo = t => {
    const k = mRef.current
    if (k.phase !== 'hold') return
    const f = Math.min(1, (t - k.at) / FILL_MS)
    setM({ phase: 'ring', band: f >= BAND[0] && f <= BAND[1] ? 1 : Math.abs(f - (BAND[0] + BAND[1]) / 2) < 0.2 ? 0.5 : 0, fill: f, ringAt: t, closeAt: t + RING_MS })
  }
  const tap = t => {
    const k = mRef.current
    if (k.phase !== 'ring') return
    const e = Math.abs(t - k.closeAt)
    finish(k, e <= RING_GREEN ? 1 : e <= RING_OK ? 0.5 : 0, e <= RING_GREEN ? 'PERFECT' : e <= RING_OK ? 'GOOD' : 'LATE')
  }
  const finish = (k, ring, word) => {
    const pts = k.band + ring
    const release = pts >= 1.75 ? 'perfect' : pts >= 0.75 ? 'good' : 'poor'
    setM({ phase: 'done', release, word: release === 'perfect' ? 'PERFECT RELEASE' : release === 'good' ? 'GOOD RELEASE' : 'POOR RELEASE', fill: k.fill })
    onDeliver(release)
  }
  // held too long: it goes at the top of the meter; the ring missed: late
  const now = performance.now()
  if (m.phase === 'hold' && now - m.at > FILL_MS + 120) setTimeout(() => letGo(mRef.current.at + FILL_MS + 120), 0)
  if (m.phase === 'ring' && now > m.closeAt + RING_OK + 40) setTimeout(() => { const k = mRef.current; if (k.phase === 'ring') finish(k, 0, 'LATE') }, 0)
  // a new pitch: the meter resets
  useEffect(() => { setM({ phase: 'idle' }) }, [win.pn])
  // the pitcher on the canvas: holding PITCH, he comes set and the leg comes up
  useEffect(() => { onHold?.(m.phase === 'idle' ? null : m.phase === 'hold' ? { at: m.at } : undefined) }, [m.phase]) // eslint-disable-line react-hooks/exhaustive-deps
  // keys
  useEffect(() => {
    if (!keys) return
    const kd = e => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return
      const k = e.key
      if (k === ' ') { e.preventDefault(); if (e.repeat) return; const t = e.timeStamp || performance.now(); if (mRef.current.phase === 'idle') press(t); else if (mRef.current.phase === 'ring') tap(t); return }
      if (e.repeat) return
      const n = Number(k)
      if (n >= 1 && n <= win.arsenal.length) { set({ type: win.arsenal[n - 1] }); return }
      const lk = k.toLowerCase()
      if (KEY_CELLS[lk] != null) { const i = order(true)[KEY_CELLS[lk]]; set({ target: CELLS[i] }); return }
      const arrow = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: hand < 0 ? 'in' : 'away', ArrowRight: hand < 0 ? 'away' : 'in' }[k]
      if (arrow) { e.preventDefault(); set({ target: arrow }); return }
      if (k === 'Tab') { e.preventDefault(); set({ effort: draft.effort === 'max' ? 'normal' : 'max' }) }
    }
    const ku = e => { if (e.key === ' ') { e.preventDefault(); letGo(e.timeStamp || performance.now()) } }
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku) }
  })
  const fill = m.phase === 'hold' ? Math.min(1, (now - m.at) / FILL_MS) : m.fill ?? 0
  const ringLeft = m.phase === 'ring' ? Math.max(0, (m.closeAt - now) / RING_MS) : 0
  return (
    <div className={`sx-panel is-pit${locked ? ' is-locked' : ''}`}>
      <div className="sx-panel-head">
        <span className="sx-role">PITCHING</span>
        <span className={`sx-opp${oppLocked ? ' is-on' : ''}`}>{oppName} {oppLocked ? 'IS SET' : 'IS DECIDING'}</span>
        <span className={`sx-secs${secs <= 3 ? ' is-low' : ''}`}>{locked ? 'LOCKED' : `${secs}s`}</span>
      </div>
      <div className="sx-chips" role="group" aria-label="Pitch">
        {win.arsenal.map((t, i) => {
          const L = PITCH_LOOK[t]
          return (
            <button key={t} type="button" className={`sx-chip${draft.type === t ? ' is-on' : ''}`} onClick={() => set({ type: t })} style={{ '--pc': L.col }}>
              <span className="sx-chip-top"><b>{L.short}</b><Grade v={card?.[TRAIT_OF[t]] ?? (t === 'CH' ? 2 : null)} /></span>
              <span className="sx-chip-sub">{sign === t ? 'SIGN ' : ''}{ars?.[t] ? `${Math.round(ars[t].mph)}${sign === t ? '' : ' MPH'}` : L.short}</span>
              {keys && <kbd>{i + 1}</kbd>}
            </button>
          )
        })}
      </div>
      <div className="sx-body">
        <ZoneGrid value={draft.target} onPick={target => set({ target })} mirror chase hand={hand} label="Location" />
        <div className="sx-side">
          <div className="sx-seg" role="group" aria-label="Effort">
            <button type="button" className={draft.effort !== 'max' ? 'is-on' : ''} onClick={() => set({ effort: 'normal' })}>NORMAL</button>
            <button type="button" className={draft.effort === 'max' ? 'is-on is-max' : ''} onClick={() => set({ effort: 'max' })}>MAX</button>
          </div>
          <div className="sx-extras">
            {win.canSlideStep && <button type="button" className={`sx-tog${draft.slide ? ' is-on' : ''}`} onClick={() => set({ slide: !draft.slide })}>SLIDE STEP</button>}
            {win.canPitchout && <button type="button" className={`sx-tog${draft.pitchout ? ' is-on' : ''}`} onClick={() => set({ pitchout: !draft.pitchout })}>PITCHOUT</button>}
            {win.canIBB && <button type="button" className="sx-tog is-quiet" disabled={busy} onClick={onIbb}>WALK</button>}
          </div>
          <button
            type="button" className={`sx-go sx-pitch is-${m.phase}`} disabled={locked || m.phase === 'done' || !draft.type || !draft.target}
            onPointerDown={e => { e.preventDefault(); const t = e.timeStamp || performance.now(); if (mRef.current.phase === 'ring') tap(t); else press(t) }}
            onPointerUp={e => letGo(e.timeStamp || performance.now())}
            onPointerCancel={e => letGo(e.timeStamp || performance.now())}
            onContextMenu={e => e.preventDefault()}
          >
            {m.phase === 'idle' && !locked && <span className={`sx-go-word${keys ? ' is-keys' : ''}`}>{keys ? 'HOLD SPACE TO PITCH' : 'HOLD TO PITCH'}</span>}
            {(m.phase === 'hold' || m.phase === 'ring') && (
              <>
                <span className="sx-meter" aria-hidden="true">
                  <span className="sx-meter-band" style={{ left: `${BAND[0] * 100}%`, width: `${(BAND[1] - BAND[0]) * 100}%` }} />
                  <span className="sx-meter-fill" style={{ width: `${fill * 100}%` }} />
                </span>
                <span className={`sx-ring${m.phase === 'ring' ? ' is-on' : ''}`} style={{ '--k': ringLeft }} aria-hidden="true" />
              </>
            )}
            {m.phase === 'hold' && <span className="sx-go-word is-small">LET GO ON GREEN</span>}
            {m.phase === 'ring' && <span className="sx-go-word is-small">TAP AS IT CLOSES</span>}
            {(m.phase === 'done' || locked) && <span className="sx-go-word">{m.word ?? 'LOCKED'}</span>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── The hitter ───────────────────────────────────────────────────────────────
export function BatterPanel({ win, pitCard, ars, draft, setDraft, locked, onLock, keys, oppName, oppLocked, secs }) {
  const set = patch => !locked && setDraft(d => ({ ...d, ...patch }))
  useEffect(() => {
    if (!keys) return
    const kd = e => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA' || e.repeat) return
      const k = e.key, n = Number(k)
      if (n >= 1 && n <= win.arsenal.length + 1) { set({ sit: n === 1 ? 'ANY' : win.arsenal[n - 2] }); return }
      const lk = k.toLowerCase()
      if (KEY_CELLS[lk] != null) { const c = CELLS[KEY_CELLS[lk]]; set({ look: draft.look === c ? 'ANY' : c }); return }
      if (k === 'Tab') { e.preventDefault(); set({ swing: draft.swing === 'power' ? 'contact' : 'power' }); return }
      if (k === 'Enter') { e.preventDefault(); if (!locked) onLock() }
    }
    window.addEventListener('keydown', kd)
    return () => window.removeEventListener('keydown', kd)
  })
  return (
    <div className={`sx-panel is-bat${locked ? ' is-locked' : ''}`}>
      <div className="sx-panel-head">
        <span className="sx-role">AT BAT</span>
        <span className={`sx-opp${oppLocked ? ' is-on' : ''}`}>{oppName} {oppLocked ? 'IS SET' : 'IS DECIDING'}</span>
        <span className={`sx-secs${secs <= 3 ? ' is-low' : ''}`}>{locked ? 'LOCKED' : `${secs}s`}</span>
      </div>
      <div className="sx-chips" role="group" aria-label="Sit on">
        <button type="button" className={`sx-chip is-any${draft.sit === 'ANY' ? ' is-on' : ''}`} onClick={() => set({ sit: 'ANY' })}>
          <span className="sx-chip-top"><b>ANY</b></span><span className="sx-chip-sub">PITCH</span>{keys && <kbd>1</kbd>}
        </button>
        {win.arsenal.map((t, i) => {
          const L = PITCH_LOOK[t]
          return (
            <button key={t} type="button" className={`sx-chip${draft.sit === t ? ' is-on' : ''}`} onClick={() => set({ sit: t })} style={{ '--pc': L.col }}>
              <span className="sx-chip-top"><b>{L.short}</b><Grade v={pitCard?.[TRAIT_OF[t]] ?? (t === 'CH' ? 2 : null)} /></span>
              <span className="sx-chip-sub">{ars?.[t] ? `${Math.round(ars[t].mph)} MPH` : L.short}</span>
              {keys && <kbd>{i + 2}</kbd>}
            </button>
          )
        })}
      </div>
      <div className="sx-body">
        <div className="sx-lookcol">
          <ZoneGrid value={draft.look} onPick={look => set({ look })} hand={win.hand} label="Look" />
          <button type="button" className={`sx-tog sx-anyzone${draft.look === 'ANY' ? ' is-on' : ''}`} onClick={() => set({ look: 'ANY' })}>LOOK ANYWHERE</button>
        </div>
        <div className="sx-side">
          <div className="sx-seg" role="group" aria-label="Swing">
            <button type="button" className={draft.swing !== 'power' ? 'is-on' : ''} onClick={() => set({ swing: 'contact' })}>CONTACT</button>
            <button type="button" className={draft.swing === 'power' ? 'is-on' : ''} onClick={() => set({ swing: 'power' })}>POWER</button>
          </div>
          <div className="sx-extras">
            {win.canSend && <button type="button" className={`sx-tog${draft.send ? ' is-on' : ''}`} onClick={() => set({ send: !draft.send })}>SEND THE RUNNER</button>}
          </div>
          <button type="button" className="sx-go" disabled={locked} onClick={onLock}>
            <span className="sx-go-word">{locked ? 'LOCKED IN' : keys ? 'LOCK IN  ·  ENTER' : 'LOCK IN'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
