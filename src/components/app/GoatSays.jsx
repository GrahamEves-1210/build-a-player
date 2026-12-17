import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { useReducedMotionApp } from '../../lib/motion'
import { sfx, haptic } from '../../lib/juice'
import './goat-says.css'

// The goat talks: his portrait and a dialogue box whose line types out (the tutorial's voice: Tutorial.jsx).
//   text      what he says in this box (two or three short sentences, 170 letters at most; nothing scrolls inside it)
//   onNext    the line is done and the player tapped on (not called while it is the player's turn)
//   onBack    optional: a small BACK beside SKIP
//   onSkip    SKIP (the caller asks before it quits)
//   wait      the player's turn: no next marker, the box says what to tap (`hint`) and stays until the page moves on
//   hint      'TAP SPIN'
//   last      the last line of all: the marker reads DONE
//   big       the whole goat stands on the box (the welcome); otherwise his head on the box's corner
//   avoid     the rectangle he is talking about: the box docks at the bottom, and at the top when that would cover it
//   lift      px from the bottom of the window that the page keeps for itself (a phone tab bar), on top of the ad rail
//   modal     true: Space / Enter / the arrows work from anywhere (the tour). false: only when nothing on the page has
//             the keyboard (the guided game, where the page stays playable)
//   paused    the quit question is up: keys do nothing
//   onLineDone  the line finished typing (or was tapped whole)
// A tap, a click, Space or Enter first finishes the line, then goes on. His mouth opens and closes only while letters
// are landing and rests closed. Reduce Motion: the line is there whole and the mouth stays closed. Screen readers get
// the whole line once (aria-live), never letter by letter. No sound: the one typing-sized sound the game has ('tick')
// was switched off by ear in the Sound Lab, and nothing else in lib/juice.js is quiet enough to play forty times a line.
// The open-mouth frames are used only once they have loaded; a missing one leaves the closed frame up.

const G = '/brand/goat/'
const ART = {
  head: { w: 471, h: 387, src: `${G}goat-head-brown.webp`, set: `${G}goat-head-brown-236.webp 236w, ${G}goat-head-brown.webp 471w`,
    talk: `${G}goat-head-brown-talk.webp`, talkSet: `${G}goat-head-brown-talk-236.webp 236w, ${G}goat-head-brown-talk.webp 471w` },
  body: { w: 765, h: 665, src: `${G}goat-brown.webp`, set: `${G}goat-brown-384.webp 384w, ${G}goat-brown.webp 765w`,
    talk: `${G}goat-brown-talk.webp`, talkSet: `${G}goat-brown-talk-384.webp 384w, ${G}goat-brown-talk.webp 765w` },
}

// about sixty letters a second (owner 12-16: "text doesnt move fast enough"): a row of the box in under a second, a
// short breath at a full stop, a shorter one at a comma
const CHAR_MS = 16
const pauseAfter = ch => (ch === '.' || ch === '!' || ch === '?' ? 110 : ch === ',' || ch === ':' || ch === ';' ? 45 : 0)
const MOUTH_MS = 95                                  // between mouth flips (about a syllable)

// how much of `text` is on screen, and whether the mouth is open
function useTypeOut(text, reduce, onDone) {
  const [n, setN] = useState(reduce ? text.length : 0)
  const [open, setOpen] = useState(false)
  const done = useRef(onDone); done.current = onDone
  const timer = useRef(0)
  const finish = () => { clearTimeout(timer.current); setOpen(false); setN(k => { if (k < text.length) setTimeout(() => done.current?.(), 0); return text.length }) }
  useEffect(() => {
    clearTimeout(timer.current)
    setOpen(false)
    if (reduce || document.hidden) { setN(text.length); setTimeout(() => done.current?.(), 0); return }
    setN(0)
    let k = 0, alive = true, flipped = 0
    const step = () => {
      if (!alive) return
      k++
      setN(k)
      if (k >= text.length) { setOpen(false); done.current?.(); return }
      const ch = text[k - 1], rest = pauseAfter(ch)
      const now = performance.now()
      if (rest) { setOpen(false); flipped = now }
      else if (now - flipped >= MOUTH_MS) { flipped = now; setOpen(o => !o) }
      timer.current = setTimeout(step, CHAR_MS + rest)
    }
    timer.current = setTimeout(step, 90)   // a beat before he speaks
    // a tab put away mid-line comes back to the whole line
    const vis = () => { if (document.hidden) { alive = false; clearTimeout(timer.current); setOpen(false); setN(text.length); done.current?.() } }
    document.addEventListener('visibilitychange', vis)
    return () => { alive = false; clearTimeout(timer.current); document.removeEventListener('visibilitychange', vis) }
  }, [text, reduce]) // eslint-disable-line react-hooks/exhaustive-deps
  return { n, open, complete: n >= text.length, finish }
}

function Portrait({ kind, open }) {
  const a = ART[kind]
  const [talk, setTalk] = useState(false)   // the open-mouth frame is in
  return (
    <span className={`gs-goat gs-goat--${kind}`} aria-hidden="true">
      <img className="gs-goat-img" src={a.src} srcSet={a.set} sizes={kind === 'body' ? '240px' : '176px'} width={a.w} height={a.h} alt="" draggable="false"
        style={talk && open ? { visibility: 'hidden' } : undefined} />
      <img className="gs-goat-img gs-goat-talk" src={a.talk} srcSet={a.talkSet} sizes={kind === 'body' ? '240px' : '176px'} width={a.w} height={a.h} alt="" draggable="false"
        style={talk && open ? undefined : { visibility: 'hidden' }}
        onLoad={e => setTalk(e.currentTarget.naturalWidth > 0)} onError={() => setTalk(false)} />
    </span>
  )
}

const GoatSays = forwardRef(function GoatSays({ text, onNext, onBack, onSkip, wait = false, hint, last = false, big = false, avoid = null, lift = 0, modal = false, paused = false, onLineDone }, ref) {
  const reduce = useReducedMotionApp()
  const { n, open, complete, finish } = useTypeOut(text, reduce, onLineDone)
  const root = useRef(null), probeB = useRef(null), probeT = useRef(null)
  const [dock, setDock] = useState('bottom')

  const advance = () => {
    if (paused) return
    if (!complete) { finish(); return }
    if (wait) return
    sfx('tap'); haptic('light')
    onNext?.()
  }
  const live = useRef(null); live.current = { advance, onBack, onSkip, paused }
  useImperativeHandle(ref, () => ({
    advance: () => live.current.advance(),
    // how much of the window's bottom he takes when docked there (the tour scrolls its section clear of it)
    span: () => (root.current?.querySelector('.gs-box')?.offsetHeight ?? 150) + 64 + (probeB.current?.offsetHeight ?? 16),
  }), [])

  useEffect(() => {
    const onKey = e => {
      const L = live.current
      if (L.paused || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target instanceof Element ? e.target : document.body
      const inBox = !!root.current?.contains(t)
      if (e.key === 'Escape') { e.preventDefault(); L.onSkip?.(); return }
      if (inBox && t.closest('button') && (e.key === ' ' || e.key === 'Enter')) return   // his own keys act as themselves
      if (!modal && !inBox && t !== document.body) return          // the page has the keyboard (a focused SPIN stays SPIN)
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); L.advance() }
      else if (e.key === 'ArrowLeft' && L.onBack) { e.preventDefault(); L.onBack() }
    }
    // (a button under the tour that still has the keyboard, How to play itself, would be pressed again as Space comes up)
    const onUp = e => { if (modal && e.key === ' ' && !root.current?.contains(e.target)) e.preventDefault() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onUp) }
  }, [modal])

  // bottom by default; the top when the bottom would sit on what he is talking about (and the top wouldn't, or less)
  const ax = avoid ? `${Math.round(avoid.top)}:${Math.round(avoid.bottom)}:${Math.round(avoid.left)}:${Math.round(avoid.right)}` : ''
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    if (!avoid) { if (dock !== 'bottom') setDock('bottom'); return }
    const H = el.offsetHeight, r = el.getBoundingClientRect()
    const b = probeB.current?.offsetHeight ?? 0, t = probeT.current?.offsetHeight ?? 0, vh = window.innerHeight
    const beside = avoid.right < r.left - 4 || avoid.left > r.right + 4
    const over = (top, bot) => (beside ? 0 : Math.max(0, Math.min(bot, avoid.bottom + 10) - Math.max(top, avoid.top - 10)))
    const ob = over(vh - b - H, vh - b), ot = over(t, t + H)
    const want = ob === 0 ? 'bottom' : ot < ob ? 'top' : 'bottom'
    if (want !== dock) setDock(want)
  }, [ax, text, lift, big, dock]) // eslint-disable-line react-hooks/exhaustive-deps

  const shownText = text.slice(0, n), restText = text.slice(n)
  return (
    <div ref={root} className={`gs gs--${dock} gs--big${wait ? ' is-turn' : ''}${complete ? ' is-said' : ''}`}
      style={lift ? { '--gs-lift': `${Math.round(lift)}px` } : undefined}>
      <i ref={probeB} className="gs-probe gs-probe--b" aria-hidden="true" />
      <i ref={probeT} className="gs-probe gs-probe--t" aria-hidden="true" />
      {/* (all of him on every line, as on the welcome: owner 12-17 "just show how it is at the start the whole way") */}
      <Portrait kind="body" open={open && !complete} />
      <div className="gs-box" onClick={advance}>
        <span className="gs-name" aria-hidden="true">THE GOAT</span>
        <p className="gs-line" aria-hidden="true"><span className="gs-typed">{shownText}</span><span className="gs-untyped">{restText}</span></p>
        <span className="gs-sr" role="status" aria-live="polite">{`The Goat: ${text}${wait && hint ? ` Your turn: ${hint.toLowerCase()}.` : ''}`}</span>
        <div className="gs-foot">
          {onSkip && <button type="button" className="gs-skip" onClick={e => { e.stopPropagation(); onSkip() }}>SKIP</button>}
          {onBack && <button type="button" className="gs-back" onClick={e => { e.stopPropagation(); sfx('back'); onBack() }}>BACK</button>}
          {wait
            ? (complete && hint && <span className="gs-turn" aria-hidden="true">{hint}</span>)
            : <button type="button" className="gs-next" autoFocus={modal} aria-label={complete ? (last ? 'Done' : 'Next') : 'Show the whole line'}
                onClick={e => { e.stopPropagation(); advance() }}>
                {complete && <>{last && <span className="gs-next-word">DONE</span>}<svg className="gs-next-mark" viewBox="0 0 14 10" width="14" height="10" aria-hidden="true"><path d="M1 1h12L7 9z" /></svg></>}
              </button>}
        </div>
      </div>
    </div>
  )
})

export default GoatSays
