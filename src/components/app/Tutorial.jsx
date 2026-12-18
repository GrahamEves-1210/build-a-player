import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { track } from '../../lib/track'
import { createRoot } from 'react-dom/client'
import { createPortal } from 'react-dom'
import { IS_APP, APP_LOOK } from '../../lib/platform'
import { SOCCER_LIVE } from '../../lib/soccerLive'
import { IconArrow } from './icons'
import { wantsOnboarding, openOnboarding } from './onboarding/gate'
import { liveLock, setLiveLock } from '../../lib/liveLock'
import { sfx, haptic } from '../../lib/juice'
import QuitConfirm from './QuitConfirm'
import { NEW_WORDMARK, WM_LINE } from '../../lib/wordmark'
import { supabase } from '../../lib/supabase'
import { getUsername } from '../../lib/discord'
import GoatSays from './GoatSays'
import './tutorial.css'

// First-run tutorial for the new UI (app + APP_LOOK website).
//   1. Tour: Home itself, one section at a time. The rest of the screen dims,
//      the section is cut out of the dim, and a prompt explains it.
//   2. Guided game: a Current QB build (Guard on basketball) with coach marks
//      that read the page (spin button, attribute chips, sim button, the season)
//      instead of hooking into the game components.
// It renders into its own React root on <body>, so it keeps running when Home
// unmounts for the game. Home mounts <Tutorial> (first-run check + how to start
// the guided game); anything can replay it with startTutorial() or the
// 'bap:tutorial' window event. Tests skip it with localStorage bap_tutorial_done=1.
//
// Who tells it (owner 12-16): the goat. Every prompt is the mascot talking in a dialogue box whose line types out
// (GoatSays.jsx): a tap finishes the line, the next tap goes on, and a step that needs the player to do something
// (spin, take a trait, start the season) waits for that instead of a tap. The spotlight and the real guided build
// are the same as before. GOAT_TUTORIAL = false brings back the old prompt cards (Tour / Coach below, untouched).
export const GOAT_TUTORIAL = true

export const TUTORIAL_KEY = 'bap_tutorial_done'
export const TUTORIAL_EVENT = 'bap:tutorial'
const NEW_UI = IS_APP || APP_LOOK

const isDone = () => { try { return localStorage.getItem(TUTORIAL_KEY) === '1' } catch { return true } }
const markDone = () => { try { localStorage.setItem(TUTORIAL_KEY, '1') } catch {} }
const sportNow = () => (document.documentElement.classList.contains('is-soccer') || window.location.pathname.startsWith('/soccer') ? 'soccer'
  : document.documentElement.classList.contains('is-bucket') || window.location.pathname.startsWith('/bucket') ? 'bucket' : 'nfl')

// ── tiny store: { phase: 'idle' | 'tour' | 'coach', sport, run, ask } ──────────
// ask: the "Quit the tutorial?" sheet is up ({ go }: where the player was heading when it asked, if anywhere)
let state = { phase: 'idle', sport: 'nfl', run: 0, ask: null }
const subs = new Set()
const setState = patch => { state = { ...state, ...patch }; subs.forEach(f => f()) }
const subscribe = f => { subs.add(f); return () => subs.delete(f) }
const getState = () => state

let host = null          // the tutorial's own React root
let homeLink = null      // set while Home is mounted: () => starts the guided build
let autoShown = false    // the first-run tour shows once per page load at most

function ensureHost() {
  if (host || typeof document === 'undefined') return
  const el = document.createElement('div')
  el.id = 'bap-tutorial'
  document.body.appendChild(el)
  host = createRoot(el)
  host.render(<TutorialHost />)
}

function openTour() {
  if (!NEW_UI) return
  ensureHost()
  // replayed away from Home: go Home first, the tour waits for it
  if (!document.querySelector('.ag-home')) window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'home' }))
  setState({ phase: 'tour', sport: sportNow(), run: state.run + 1 })
}

/** Replay the tutorial from anywhere (e.g. the "Replay the tutorial" row in Settings). */
export function startTutorial() {
  window.dispatchEvent(new CustomEvent(TUTORIAL_EVENT))
}

// (the app's replay is its short intro reel, then the goat's welcome and tour as on the website, which ends in the guided
// game (owner 12-18); the website keeps the goat's tour on its own)
if (typeof window !== 'undefined') window.addEventListener(TUTORIAL_EVENT, () => (IS_APP ? openOnboarding({ onStart: openTour }) : openTour()))

function finish() {
  if (!isDone()) track('tutorial_done')
  markDone()
  if (liveLock()?.tutorial) setLiveLock(null)
  setState({ phase: 'idle', ask: null })
}
// every way out of the tutorial asks first: Skip, the close key, the dock, More, Back
const askQuit = (go = null) => { if (state.phase !== 'idle') setState({ ask: { go } }) }
const keepGoing = () => setState({ ask: null })
function quit() {
  const go = state.ask?.go
  finish()
  go?.()
}
// Back (Android's back gesture too) during the guided game: caught before the game's own Back handling (this listener
// is added when the module loads, ahead of the games' own, which are added as they mount), the step undone with a step
// forward (swallowed as well), then the question. backTrap is set by the guided game while it guards
let backTrap = null, undo = false, undoT = 0
if (typeof window !== 'undefined') window.addEventListener('popstate', e => {
  if (undo) { undo = false; clearTimeout(undoT); e.stopImmediatePropagation(); return }
  if (!backTrap) return
  e.stopImmediatePropagation()
  undo = true; undoT = setTimeout(() => { undo = false }, 800)
  window.history.go(1)
  backTrap()
})

// After the app's first-launch onboarding (onboarding/gate.jsx): straight into the guided game, on the sport it
// picked. `fresh`: it switched sport, so the guided game waits for the new sport's Home (not the one going away)
// the guided game is on (owner 12-01: its spins land on good players, SpinScreen.jsx)
export const isGuided = () => state.phase === 'coach'

export function startGuided(fresh = false) {
  if (!NEW_UI) return
  ensureHost()
  const stale = fresh ? homeLink : null
  setState({ phase: 'coach', sport: sportNow(), run: state.run + 1 })
  let n = 0
  const go = () => {
    if (homeLink && homeLink !== stale) { setState({ sport: sportNow() }); homeLink(); return }
    if (++n > 60) { finish(); return }
    setTimeout(go, 100)
  }
  go()
}

function launchGuided() {
  setState({ phase: 'coach' })
  if (homeLink) { homeLink(); return }
  window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'home' }))
  let n = 0
  const t = setInterval(() => {
    if (homeLink) { clearInterval(t); homeLink() }
    else if (++n > 40) { clearInterval(t); finish() }
  }, 100)
}

// ── Mounted by Home ───────────────────────────────────────────────────────────
export default function Tutorial({ onGuided }) {
  const start = useRef(onGuided)
  start.current = onGuided
  useEffect(() => {
    const link = () => start.current?.()
    homeLink = link
    return () => { if (homeLink === link) homeLink = null }
  }, [])
  // the app opens it once by itself; the website doesn't (people clear their
  // browser data, and it would come back every time): it has a How to play
  // button on Home instead
  useEffect(() => {
    if (autoShown || state.phase !== 'idle') return
    // the app's first launch: the full-screen onboarding in place of the tour (app only, once: onboarding/gate.jsx)
    // (then the goat's welcome and tour, as on the website, which ends in the guided game: owner 12-18)
    if (wantsOnboarding()) { autoShown = true; openOnboarding({ onStart: IS_APP ? openTour : startGuided }); return }
    if (!IS_APP || isDone()) return
    const t = setTimeout(() => {
      if (autoShown || isDone() || state.phase !== 'idle') return
      autoShown = true
      openTour()
    }, 900)
    return () => clearTimeout(t)
  }, [])
  return null
}

function TutorialHost() {
  const s = useSyncExternalStore(subscribe, getState)
  return (
    <>
      {s.phase === 'tour' && (GOAT_TUTORIAL ? <GoatTour key={s.run} sport={s.sport} /> : <Tour key={s.run} sport={s.sport} />)}
      {s.phase === 'coach' && (GOAT_TUTORIAL ? <GoatCoach key={s.run} sport={s.sport} /> : <Coach key={s.run} sport={s.sport} />)}
      <QuitConfirm open={!!s.ask && s.phase !== 'idle'} title="Quit the tutorial?"
        body={<>The build in progress stays where it is. Run it again any time from <b>Settings → Replay the tutorial</b>.</>}
        onStay={keepGoing} onLeave={quit} />
    </>
  )
}

// ── Finding things on the page ────────────────────────────────────────────────
const shown = el => {
  if (!el || !el.getClientRects().length) return null
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return null
  const cs = getComputedStyle(el)
  if (cs.visibility === 'hidden' || cs.opacity === '0') return null
  return r
}
const firstShown = sel => {
  for (const el of document.querySelectorAll(sel)) { const r = shown(el); if (r) return { el, r } }
  return null
}
// every match, as one rectangle (the quick-game tiles side by side)
const unionShown = sel => {
  const hits = [...document.querySelectorAll(sel)].map(el => ({ el, r: shown(el) })).filter(x => x.r)
  if (!hits.length) return null
  const top = Math.min(...hits.map(h => h.r.top)), left = Math.min(...hits.map(h => h.r.left))
  const right = Math.max(...hits.map(h => h.r.right)), bottom = Math.max(...hits.map(h => h.r.bottom))
  return { el: hits[0].el, r: { top, left, right, bottom, width: right - left, height: bottom - top } }
}
// the part of a rectangle its scrolling parents actually show (the attribute buttons run on
// below the spin panel's fold, and the outline and the prompt must go by what can be seen)
function clipToParents(el, r) {
  let top = r.top, left = r.left, right = r.right, bottom = r.bottom
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p)
    if (cs.overflowY === 'visible' && cs.overflowX === 'visible') continue
    const pr = p.getBoundingClientRect()
    top = Math.max(top, pr.top); left = Math.max(left, pr.left); right = Math.min(right, pr.right); bottom = Math.min(bottom, pr.bottom)
  }
  top = Math.max(top, 0); bottom = Math.min(bottom, window.innerHeight)
  if (bottom - top < 2 || right - left < 2) return null
  return { top, left, right, bottom, width: right - left, height: bottom - top }
}
const unionVisible = sel => {
  const hits = [...document.querySelectorAll(sel)].map(el => { const r = shown(el); return { el, r: r && clipToParents(el, r) } }).filter(x => x.r)
  if (!hits.length) return null
  const top = Math.min(...hits.map(h => h.r.top)), left = Math.min(...hits.map(h => h.r.left))
  const right = Math.max(...hits.map(h => h.r.right)), bottom = Math.max(...hits.map(h => h.r.bottom))
  return { el: hits[0].el, r: { top, left, right, bottom, width: right - left, height: bottom - top }, union: true }
}
const findTarget = step => {
  for (const sel of step.sel) { const hit = step.all ? unionShown(sel) : firstShown(sel); if (hit) return hit }
  return null
}
// The usable bottom of the screen: above the website's ad rail and the phone tab bar
function floorY() {
  const vh = window.innerHeight
  let y = vh - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--web-rail')) || 0)
  const bar = shown(document.querySelector('.mobile-tab-bar'))
  if (bar && bar.top > vh * 0.5) y = Math.min(y, bar.top)
  return y
}
const toRect = r => (r ? { top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom, right: r.right } : null)
function sameRect(a, b) {
  if (!a || !b) return a === b
  return Math.abs(a.top - b.top) < 1 && Math.abs(a.left - b.left) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1
}
// a prompt next to a target: its preferred side when it fits, else the side with
// more room, kept on screen above the usable bottom
function place(r, floor, h, preferAbove = false) {
  const vw = window.innerWidth
  const w = Math.min(340, vw - 24)
  const left = Math.max(12, Math.min(vw - w - 12, r.left + r.width / 2 - w / 2))
  const fitsBelow = r.bottom + 18 + h <= floor - 8
  const fitsAbove = r.top - 18 - h >= 8
  const below = preferAbove ? !fitsAbove && (fitsBelow || floor - r.bottom > r.top) : fitsBelow || (!fitsAbove && floor - r.bottom > r.top)
  const top = below ? r.bottom + 18 : r.top - 18 - h
  return { pos: { left, top: Math.max(8, Math.min(floor - h - 8, top)), width: w }, arrow: Math.max(22, Math.min(w - 22, r.left + r.width / 2 - left)), below }
}
// the guided game's version: the prompt never sits on what it points at (it covered the attribute
// buttons when there was no room above or below them). Above, below, then beside; null when none fits
function placeClear(r, floor, h, preferAbove = false) {
  const p = place(r, floor, h, preferAbove)
  const t = p.pos.top
  if (t + h <= r.top - 4 || t >= r.bottom + 4) return p
  const vw = window.innerWidth
  const w = Math.min(340, vw - 24)
  const top = Math.max(8, Math.min(floor - h - 8, r.top + r.height / 2 - h / 2))
  if (r.right + 18 + w <= vw - 12) return { pos: { left: r.right + 18, top, width: w }, arrow: null, below: false, side: true }
  if (r.left - 18 - w >= 12) return { pos: { left: r.left - 18 - w, top, width: w }, arrow: null, below: false, side: true }
  return null
}
// follows a target as the page scrolls or resizes (polls lightly; no per-frame work)
function useTracked(read, deps) {
  const [view, setView] = useState({ hit: null, r: null, floor: window.innerHeight })
  const readRef = useRef(read); readRef.current = read
  useEffect(() => {
    let raf = 0, alive = true
    const tick = () => {
      if (!alive) return
      const out = readRef.current()
      const r = toRect(out?.hit?.r)   // measured fresh on every read
      const floor = floorY()
      // slide only when the step changes; otherwise stick to the target exactly (a scroll used to
      // leave the highlight chasing it, overshooting and springing back)
      setView(v => (v.key === out?.key && v.floor === floor && sameRect(v.r, r) ? v : { ...out, r, floor, animate: v.key !== out?.key }))
    }
    const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick) }
    const iv = setInterval(tick, 220)
    window.addEventListener('scroll', soon, true)
    window.addEventListener('resize', soon)
    tick()
    return () => { alive = false; clearInterval(iv); cancelAnimationFrame(raf); window.removeEventListener('scroll', soon, true); window.removeEventListener('resize', soon) }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return view
}

// ── The tour: Home, a section at a time ───────────────────────────────────────
function tourSteps(sport) {
  if (sport === 'soccer') return soccerTour()
  const nba = sport === 'bucket'
  return [
    // the first page: no spotlight yet, just the game in a sentence
    { id: 'welcome', sel: [], center: true, title: 'Welcome to Build-A-Player',
      text: `Real ${SOCCER_LIVE ? 'football, basketball and soccer' : 'football and basketball'} stars, one trait from each, one player built from all of them. Then the season decides how good the build is.` },
    { id: 'sport', sel: ['.sp-nav', '.ag-sport'], title: 'The sports', text: 'Each sport has its own modes, leaderboards and records. Switch here any time.' },
    { id: 'pos', sel: ['.ag-positions'], title: 'The position', text: nba ? 'Guard (PG, SG, SF) or Big (PF, C), each with its own traits.' : 'QB, RB, WR, TE and OL, and DEFENSE slides over to DL, LB, DB and K. Each has its own traits and its own leaderboard.' },
    { id: 'modes', sel: ['.ag-modes'], title: 'The main game', text: `Spin a team, then a player off its roster, and take one trait. Fill every slot, then play a season. Current is today's rosters; All-Time is the legends.` },
    // (Franchise: the website's football and basketball Homes; off in the app, where the step drops out)
    { id: 'franchise', sel: ['.ag-mc--fr', '.ag-squad--fr'], title: 'Franchise', text: 'Take over a real team as its general manager and head coach. Build the players; the real roster fills every other spot.' },
    { id: 'career', sel: ['.ag-way--career'], title: 'Career', text: 'One player from the combine and the draft through contracts and seasons, all the way to a legacy. Start in 1966, 1995 or today, with five save slots.' },
    { id: 'auction', sel: ['.ag-way--auction'], title: 'Trait Auction', text: 'Two or three players online, $20 each. Bid on traits one slot at a time; the best build takes the room. The daily tournament is played here too.' },
    { id: 'blacktop', sel: ['.ag-way--blacktop'], title: 'Blacktop', text: 'Live games online: 1v1, 2v2 or King of the Hill.' },
    { id: 'squad', sel: ['.ag-way--squad'], title: 'Squad Builder', text: 'A few builds on one real team, a season together, then run it back.' },
    { id: 'quick', sel: ['.ag-way--quick'], all: true, title: 'Quick games', text: nba ? 'Salary Cap: a new puzzle every day. The best player the budget can buy.' : 'Salary Cap: a daily puzzle, the best QB the budget can buy. The 2M Drill: build a QB, then run the day\'s two-minute drive.' },
    { id: 'coins', sel: ['.ovh-tabbar', '.ag-dock', '.ag-hud-coins'], title: 'Coins and looks', text: 'Every game pays XP and coins; Daily missions pay more. The Shop trades coins for name colors, effects and avatars.' },
    { id: 'go', sel: ['.ag-start'], title: 'Play one', text: 'A guided Current game: spin, draft, play the season. About two minutes.', last: true },
  ]
}

// Soccer's Home: the striker, the Champions League and the World Cup (the same sections, its own words)
function soccerTour() {
  return [
    { id: 'welcome', sel: [], center: true, title: 'Welcome to Build-A-Player',
      text: `Real strikers, one trait from each, one No. 9 built from all of them. Then the season decides how good the build is.` },
    { id: 'sport', sel: ['.sp-nav', '.ag-sport'], title: 'The sports', text: 'Each sport has its own modes, leaderboards and records. Switch here any time.' },
    { id: 'pos', sel: ['.ag-positions'], title: 'The striker', text: 'Every build is a No. 9: pace, finishing, shot power, dribbling, passing, positioning, heading, size and composure.' },
    { id: 'modes', sel: ['.ag-modes'], title: 'The main game', text: `Spin a club, then a player off its squad, and take one trait. Fill every slot, then play. Current is today's Champions League clubs; All-Time is the World Cup's legends.` },
    { id: 'career', sel: ['.ag-way--career'], title: 'Career', text: 'One striker from the academy through a first contract, loans and transfers, all the way to a legacy.' },
    { id: 'squad', sel: ['.ag-way--squad'], title: 'Squad Builder', text: 'A front line in one real club or nation, a season together, then run it back.' },
    { id: 'quick', sel: ['.ag-way--quick'], all: true, title: 'Quick games', text: 'Salary Cap: a daily puzzle, the best striker the budget can buy.' },
    { id: 'coins', sel: ['.ovh-tabbar', '.ag-dock', '.ag-hud-coins'], title: 'Coins and looks', text: 'Every game pays XP and coins; Daily missions pay more. The Shop trades coins for name colors, effects and avatars.' },
    { id: 'go', sel: ['.ag-start'], title: 'Play one', text: 'A guided Current game: spin, draft, play the Champions League. About two minutes.', last: true },
  ]
}

function Tour({ sport }) {
  const [steps, setSteps] = useState(null)
  const [i, setI] = useState(0)
  const bubble = useRef(null)
  const [bh, setBh] = useState(170)
  const scrolledFor = useRef(-1)
  const lastRect = useRef(null)     // the outline holds here until the next section is measured
  // wait for Home, then keep the steps whose section is on it
  useEffect(() => {
    let n = 0
    const t = setInterval(() => {
      if (document.querySelector('.ag-home')) {
        clearInterval(t)
        const all = tourSteps(sport)
        setSteps(all.filter(s => s.center || findTarget(s)))
      } else if (++n > 40) { clearInterval(t); finish() }
    }, 100)
    return () => clearInterval(t)
  }, [sport])
  const step = steps?.[i]
  const view = useTracked(() => (step ? { key: step.id, hit: findTarget(step) } : null), [step?.id])
  useLayoutEffect(() => { const h = bubble.current?.offsetHeight; if (h && Math.abs(h - bh) > 1) setBh(h) })
  // bring each section to the middle of the screen
  useEffect(() => {
    if (!step || scrolledFor.current === i) return
    scrolledFor.current = i
    const hit = findTarget(step)
    // straight there, so the highlight slides once to where the target ends up
    hit?.el.scrollIntoView({ block: 'center', behavior: 'auto' })
  }, [i, step])
  const next = () => (step?.last ? launchGuided() : setI(k => Math.min((steps?.length ?? 1) - 1, k + 1)))
  const back = () => setI(k => Math.max(0, k - 1))
  useEffect(() => {
    const onKey = e => {
      if (state.ask) return
      if (e.key === 'Escape') { e.preventDefault(); askQuit() }
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); next() }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); back() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!steps?.length || !step) return <div className="tut-tour"><div className="tut-dim" /></div>
  if (step.center) {
    lastRect.current = null   // the outline starts fresh at the first section
    return (
      <div className="tut-tour" role="dialog" aria-modal="true" aria-labelledby="tut-welcome-title">
        <div className="tut-catch" />
        <div className="tut-dim" />
        <div className="tut-bubble tut-bubble--center" key={step.id}>
          <div className="tut-bubble-head">
            <span className="tut-bubble-step">{i + 1} / {steps.length}</span>
            <button type="button" className="tut-skip tut-skip--sm" onClick={() => askQuit()}>Quit tutorial</button>
          </div>
          {NEW_WORDMARK
            ? <img className="tut-welcome-logo tut-welcome-logo--wm" src={WM_LINE.src} srcSet={WM_LINE.srcSet} sizes="240px" width={WM_LINE.w} height={WM_LINE.h} alt="" />
            : <img className="tut-welcome-logo" src="/bap-mark.webp" alt="" />}
          <div className="tut-bubble-title tut-welcome-title" id="tut-welcome-title">{step.title}</div>
          <p className="tut-bubble-text tut-welcome-text">{step.text}</p>
          <div className="tut-bubble-actions">
            <button type="button" className="ag-btn tut-bubble-btn tut-welcome-go" onClick={next} autoFocus>TAKE THE TOUR <IconArrow size={15} /></button>
          </div>
        </div>
      </div>
    )
  }
  const fresh = view.key === step.id ? view.r : null
  if (fresh) lastRect.current = fresh
  // one outline for the whole tour: it slides from section to section, never from the corner
  const r = fresh ?? lastRect.current
  const p = fresh ? place(fresh, view.floor, bh) : null
  const pad = 8
  return (
    <div className="tut-tour" role="dialog" aria-modal="true" aria-label={`Tutorial: ${step.title}`}>
      {/* the page underneath stays put: a tap anywhere outside the prompt does nothing */}
      <div className="tut-catch" />
      {r
        ? <div key="hole" className="tut-hole" aria-hidden="true" style={{ transform: `translate(${r.left - pad}px, ${r.top - pad}px)`, width: r.width + pad * 2, height: r.height + pad * 2, ...(view.animate ? {} : { transition: 'none' }) }} />
        : <div key="dim" className="tut-dim" />}   {/* separate keys: the outline is never the dim reused (it would slide in from the corner) */}
      <div ref={bubble} key={step.id} className={`tut-bubble tut-bubble--tour${p ? (p.below ? ' tut-bubble--below' : ' tut-bubble--above') : ' tut-bubble--dock'}`} style={p ? p.pos : r ? { visibility: 'hidden' } : undefined}>
        {p && <span className="tut-bubble-arrow" style={{ left: p.arrow }} aria-hidden="true" />}
        <div className="tut-bubble-head">
          <span className="tut-bubble-step" aria-live="polite">{i + 1} / {steps.length}</span>
          <button type="button" className="tut-skip tut-skip--sm" onClick={() => askQuit()}>Quit tutorial</button>
        </div>
        <div className="tut-bubble-title">{step.title}</div>
        <p className="tut-bubble-text">{step.text}</p>
        <div className="tut-bubble-actions">
          {i > 0 && <button type="button" className="tut-bubble-ok tut-bubble-back" onClick={back}>BACK</button>}
          <button type="button" className="ag-btn tut-bubble-btn" onClick={next} autoFocus>{step.last ? 'PLAY ONE' : 'NEXT'} <IconArrow size={15} /></button>
        </div>
      </div>
    </div>
  )
}

// ── The pointing hand (app only; the dev server's app preview too): the flat white hand from the owner's reference
// with its dark offset shadow. It sits under the button to tap, comes in, taps twice and then stays still; it taps
// once more only after a few seconds with nothing tapped (three times at most), and leaves when the step moves on.
const handOn = () => IS_APP || document.documentElement.classList.contains('dev-brand')
const HAND = 'M93 8 118 0 140 88 162 80 170 92 190 78 205 88 230 78 260 92 272 200 270 250 275 252 272 310 150 328 135 275 80 178 105 150 100 110Z'
function Hand({ r, step }) {
  if (!r || !handOn()) return null
  // the fingertip lands a little inside the button's lower half, centred
  const x = r.left + r.width / 2, y = r.top + Math.min(r.height * 0.62, r.height - 8)
  return (
    <div className="tut-hand" key={step} style={{ transform: `translate(${x - 16}px, ${y - 2}px)` }} aria-hidden="true">
      <svg viewBox="30 -10 260 380" width="54" height="79">
        <path d={HAND} transform="translate(-44 34)" fill="rgba(4,8,6,.55)" />
        <path d={HAND} fill="#fff" stroke="rgba(4,8,6,.35)" strokeWidth="4" strokeLinejoin="round" />
      </svg>
      <span className="tut-hand-tap" />
    </div>
  )
}

// ── The first build's hint (owner 12-16: "for first time non logged in players, similar to the flashing How to play,
// have the hand pointer point to the spin button (on mobile just the one that opens the spin drop down), then the
// first click it disappears, super light and not annoying"): the same flat hand, under SPIN, once per device, for a
// signed-out player with nothing picked and no tutorial running. It comes in, taps three times and stays still; the
// first press anywhere takes it away for good. Mounted by SpinScreen.
const SPIN_HINT_KEY = 'bap_spin_hint'
export function SpinHint({ empty = true }) {
  const [r, setR] = useState(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!empty || state.phase !== 'idle') return
    try { if (localStorage.getItem(SPIN_HINT_KEY) === '1') return } catch { return }
    let live = true
    const t = setTimeout(async () => {
      try { const { data } = (await supabase?.auth?.getSession?.()) ?? {}; if (data?.session?.user) return } catch {}
      if (live && state.phase === 'idle') setOn(true)
    }, 900)
    return () => { live = false; clearTimeout(t) }
  }, [empty])
  useEffect(() => {
    if (!on) return
    const target = () => document.querySelector('.u2b-spin') || (window.matchMedia('(max-width: 767px)').matches ? document.querySelector('.drop-bar-spin') : null) || document.querySelector('.spin-btn') || document.querySelector('.drop-bar-spin')
    let raf = 0
    const place = () => { raf = 0; const el = target(); const b = el?.getBoundingClientRect(); setR(b && b.width ? { left: b.left, top: b.top, width: b.width, height: b.height } : null) }
    const soon = () => { if (!raf) raf = requestAnimationFrame(place) }
    place()
    const done = () => { try { localStorage.setItem(SPIN_HINT_KEY, '1') } catch {} setOn(false) }
    window.addEventListener('pointerdown', done, { capture: true, once: true })
    window.addEventListener('resize', soon); document.addEventListener('scroll', soon, { capture: true, passive: true })
    return () => { window.removeEventListener('pointerdown', done, { capture: true }); window.removeEventListener('resize', soon); document.removeEventListener('scroll', soon, { capture: true }); if (raf) cancelAnimationFrame(raf) }
  }, [on])
  if (!on || !r) return null
  const x = r.left + r.width / 2, y = r.top + Math.min(r.height * 0.62, r.height - 8)
  return createPortal(
    <div className="tut-hand tut-hand--hint" style={{ transform: `translate(${x - 16}px, ${y - 2}px)` }} aria-hidden="true">
      <svg viewBox="30 -10 260 380" width="54" height="79">
        <path d={HAND} transform="translate(-44 34)" fill="rgba(4,8,6,.55)" />
        <path d={HAND} fill="#fff" stroke="rgba(4,8,6,.35)" strokeWidth="4" strokeLinejoin="round" />
      </svg>
      <span className="tut-hand-tap" />
    </div>, document.body)
}

// ── Coach marks for the guided game ───────────────────────────────────────────
const COPY = sport => {
  const fc = sport === 'soccer'
  return {
    spin: { n: 1, title: 'Spin', text: fc ? 'A club first, then a player off its squad.' : 'A team first, then a player off its roster.', dim: true },
    pick: { n: 2, title: 'Take one trait', text: 'Each player fills one slot. Take the trait the build needs most.', dim: true },
    more: { n: 2, title: 'Next slot', text: 'Spin again and keep drafting until every slot is filled.' },
    sim: { n: 3, title: 'Build complete', text: 'Take the build into a full season.', dim: true },
    team: { n: 3, title: fc ? 'Pick a club' : 'Pick a team', text: fc ? 'Spin for one or choose it. The build plays the Champions League there.' : 'Spin for one or choose it. The build plays the season there.', above: true },
    season: { n: 4, title: 'The season', text: fc ? 'The grades set the overall, and the overall plays the matches. Tap through the league phase, the knockouts and the awards, then build a better one.' : 'The grades set the overall, and the overall plays the games. With Key Moments on, the season stops on its big calls. Then the playoffs, the awards and a better build.', end: true },
  }
}

function readStep(m) {
  // the app's BUILD COMPLETE splash and the award reveal play out untouched
  if (firstShown('.ag-bc, .u2b-bc, .mvp-overlay')) return { step: 'quiet' }
  if (document.querySelector('.simp-page')) { m.seen = true; return { step: 'season', a: firstShown('.simp-page .simp-cta, .simp-page .bap-btn--primary') } }
  const tpm = firstShown('.tpm-card')
  if (tpm) { m.seen = true; return { step: 'team', a: firstShown('.tpm-mode-tabs') ?? tpm } }
  // Home (the app keeps a parked game mounted under it) or some other page
  if (firstShown('.ag-home') || !document.querySelector('.game-layout')) {
    if (m.seen || Date.now() - m.t0 > 9000) return { step: 'gone' }
    return { step: 'wait' }
  }
  m.seen = true
  const sim = firstShown('.sim-btn:not(.sim-btn-locked):not([disabled]), .rcf-cta:not(.is-locked)')
  if (sim) return { step: 'sim', a: sim }
  // the app's spin lives in a sheet: while it's closed, the bar's SPIN / PICK button is the one to tap
  const sheet = document.querySelector('.drop-sheet')
  const closed = !!sheet && !sheet.classList.contains('is-open')
  // (the app's build screen: the key under the nameplate is SPIN, and PICK A TRAIT opens the sheet: ui2/BuildU2.jsx)
  const key = firstShown('.u2b-spin')
  const bar = closed ? (key ?? firstShown('.drop-bar-spin')) : null
  const chip = firstShown('.attr-chip')
  if (chip) {
    m.chips = true
    // all the chips as one target, so the tip sits beside them rather than on them
    return { step: m.picks === 0 ? 'pick' : 'quiet', a: bar ?? unionVisible('.attr-chip') ?? chip }
  }
  const spin = (key?.el.classList.contains('u2-btn--primary') ? key : null) ?? firstShown('.spin-btn')
  if (spin && !spin.el.disabled) {
    if (m.chips) { m.picks++; m.chips = false }   // the chips went away and SPIN is back: a slot was filled
    return { step: m.picks === 0 ? 'spin' : m.picks === 1 ? 'more' : 'quiet', a: key ? spin : bar ?? spin }
  }
  return { step: 'quiet' }   // spinning
}

function Coach({ sport }) {
  const copy = COPY(sport)
  const [hidden, setHidden] = useState({})
  const bubble = useRef(null)
  const [bh, setBh] = useState(160)
  useLayoutEffect(() => { const h = bubble.current?.offsetHeight; if (h && Math.abs(h - bh) > 1) setBh(h) })
  const mem = useRef({ t0: Date.now(), seen: false, chips: false, picks: 0, scrolled: {} })
  const [pressed, setPressed] = useState(null)
  useEffect(() => {
    const down = e => setPressed(e.target instanceof Element ? e.target : null)
    window.addEventListener('pointerdown', down, true)
    return () => window.removeEventListener('pointerdown', down, true)
  }, [])
  const view = useTracked(() => {
    const m = mem.current
    const { step, a } = readStep(m)
    if (step === 'gone') { setTimeout(finish, 0); return { key: 'gone' } }
    if (a && !m.scrolled[step]) {   // bring the target into view once per step
      m.scrolled[step] = true
      const floor = floorY()
      // (the attribute buttons as a group: only the first one is brought in, by the least scroll,
      // so the build screen doesn't jump up under the page's footer)
      if (a.union) { const er = a.el.getBoundingClientRect(); if (er.top < 70 || er.bottom > floor - 30) a.el.scrollIntoView({ block: 'nearest', behavior: 'auto' }) }
      else if (a.r.top < 70 || a.r.bottom > floor - 30) a.el.scrollIntoView({ block: 'center', behavior: 'auto' })
    }
    return { key: step, hit: a }
  }, [])
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !state.ask) askQuit() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const step = view.key
  useEffect(() => { setPressed(null) }, [step])
  // the dock, More and anything else that leaves the game ask first (lib/liveLock.js, the live games' guard, with
  // nothing to forfeit); Back too. Off once the season is on screen: the tutorial has done its job by then
  const guarded = step !== 'season' && step !== 'gone'
  useEffect(() => {
    if (!guarded || (liveLock() && !liveLock().tutorial)) return
    setLiveLock({ tutorial: true, soft: true, ownBack: true, ask: go => askQuit(go) })
    // Back asks too (backTrap, above); with the question up, Back puts it away
    const trap = () => {
      if (state.ask) keepGoing()
      else askQuit(() => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'home' })))
    }
    backTrap = trap
    return () => { if (backTrap === trap) backTrap = null; if (liveLock()?.tutorial) setLiveLock(null) }
  }, [guarded])
  const c = copy[step]
  const showBubble = c && !hidden[step]
  const r = view.r
  let p = showBubble && r ? placeClear(r, view.floor ?? window.innerHeight, bh, c.above) : null
  // nowhere to put the prompt clear of its target (a short screen, the attribute buttons filling it):
  // no prompt then, just the outline and the small skip pill, so every button stays tappable
  const noRoom = showBubble && r && !p
  const pad = 6
  // where the hand points: the first trait on the pick step (the step's outline is all of them), the team list's
  // big SPIN on the team step (a team in Pick), else the step's own button; none on the season's last card or while it's quiet
  const hit = step === 'pick' ? (document.querySelector('.drop-sheet:not(.is-open)') ? view.hit : firstShown('.attr-chip'))
    : step === 'team' ? (firstShown('.tpm-card .spin-btn:not([disabled])') ?? firstShown('.tpm-team-btn'))
    : (step === 'spin' || step === 'more' || step === 'sim') ? view.hit : null
  // once the thing it points at is pressed, the hand goes (it never chases a trait flying to its slot); a new target
  // or the next step brings it back
  const tapped = pressed && ((step === 'pick' && pressed.closest?.('.attr-chip')) || (hit?.el && (hit.el === pressed || hit.el.contains(pressed) || pressed.contains(hit.el))))
  const handR = tapped ? null : hit?.el === view.hit?.el ? r : hit?.r ?? null
  // a prompt under the target moves down clear of the hand, when the screen has the room
  if (p && p.below && handR && handOn()) {
    const handFoot = handR.top + Math.min(handR.height * 0.62, handR.height - 8) + 84
    if (p.pos.top < handFoot && handFoot + bh <= (view.floor ?? window.innerHeight) - 8) p = { ...p, pos: { ...p.pos, top: handFoot } }
  }
  // the quit key with the tip put away: clear of the build's OVR panel and its key (tutorial.css .is-over-build)
  const foot = shown(document.querySelector('.rcf'))
  const pill = IS_APP && foot && foot.top > window.innerHeight * 0.45 ? { bottom: Math.round(window.innerHeight - foot.top + 8) } : undefined   // (the app's build screen; the website's is as it was)
  return (
    <div className="tut-coach" aria-live="polite">
      {showBubble && r && !noRoom && (
        <div className={`tut-hole tut-hole--coach${c.dim ? '' : ' tut-hole--clear'}`} aria-hidden="true"
          style={{ transform: `translate(${r.left - pad}px, ${r.top - pad}px)`, width: r.width + pad * 2, height: r.height + pad * 2, ...(view.animate ? {} : { transition: 'none' }) }} />
      )}
      <Hand r={handR} step={step} />
      {showBubble && !noRoom ? (
        <div ref={bubble} className={`tut-bubble${p ? (p.side ? '' : p.below ? ' tut-bubble--below' : ' tut-bubble--above') : ' tut-bubble--dock'}`}
          style={p?.pos} role="dialog" aria-label={`Tutorial step ${c.n} of 4: ${c.title}`}>
          {p && p.arrow != null && <span className="tut-bubble-arrow" style={{ left: p.arrow }} aria-hidden="true" />}
          <div className="tut-bubble-head">
            <span className="tut-bubble-step">STEP {c.n} OF 4</span>
            <button type="button" className="tut-skip tut-skip--sm" onClick={() => askQuit()}>Quit tutorial</button>
          </div>
          <div className="tut-bubble-title">{c.title}</div>
          <p className="tut-bubble-text">{c.text}</p>
          <div className="tut-bubble-actions">
            {c.end
              ? <button type="button" className="ag-btn tut-bubble-btn" onClick={() => { sfx('chime'); haptic('success'); finish() }}>FINISH</button>
              : <button type="button" className="tut-bubble-ok" onClick={() => { sfx('tap'); haptic('light'); setHidden(h => ({ ...h, [step]: true })) }} aria-label="Got it, hide this tip">GOT IT</button>}
          </div>
        </div>
      ) : step !== 'gone' && (
        <button type="button" className={`tut-skip tut-skip--pill${pill ? ' is-over-build' : ''}`} style={pill} onClick={() => askQuit()}>Quit tutorial</button>
      )}
    </div>
  )
}

// ══ The goat tells it (GOAT_TUTORIAL) ═════════════════════════════════════════
// The same tour and the same guided game, said by the goat (GoatSays.jsx): a veteran who has seen every kind of build,
// dry and a bit blunt, talking the way a player talks in a locker room. A box holds two or three short sentences (170
// letters at most, so nothing scrolls in it). He uses the player's username when there is one and no name when there isn't.

// the signed-in player's username; null for a guest; undefined until it's known (asked once, the tour waits a moment)
function usePlayerName() {
  const [name, setName] = useState(undefined)
  useEffect(() => {
    let live = true
    const t = setTimeout(() => { if (live) setName(n => (n === undefined ? null : n)) }, 500)
    try { supabase?.auth?.getSession?.()?.then(({ data }) => { if (live) setName(getUsername(data?.session?.user) || null) }).catch(() => { if (live) setName(null) }) } catch { setName(null) }
    return () => { live = false; clearTimeout(t) }
  }, [])
  return name
}

// The script. Each beat is one box: two or three short sentences, and one tap. A beat with `parts` lights every part
// that is on this Home as one cut-out and says only those parts' sentences (Franchise isn't in the app, Blacktop is
// basketball's, Squad Builder is soccer's), so he never talks about something that isn't there.
function goatTour(sport, name) {
  const fc = sport === 'soccer', nba = sport === 'bucket'
  const team = fc ? 'club' : 'team'
  return [
    // the welcome, in the order a handheld RPG's professor opens (who he is, what this place is, what the player does
    // here), written plainly for 12-16 year olds (owner 12-16: "so incredibly cheesy, this is not for 10 year olds"; edited
    // against the humanizer skill's checklist: no staged openers, no one-line closers, no hype, no forced triads)
    { id: 'welcome', sel: [], text: `${name ? `${name}. ` : ''}Welcome to Build-A-Player. I'm the GOAT. I'll show you around Home, then walk you through your first build.` },
    { id: 'goal', sel: [], text: "Every player in here is real, from this season's rosters to the all-time greats. Each spin lands one of them and you take one of his traits. Fill every slot, then play a season to see how good the build is." },
    { id: 'sport', sel: ['.sp-nav', '.ag-sport'], text: `Pick a sport up top. Each one has its own rosters and its own leaderboards.` },
    // the app's Home (UI2, ui2/HomeStage.jsx): the sports under PLAY, the mode as the title, MODE's drawer, the edge tabs
    { id: 'sport2', sel: ['.u2-pager'], text: `Pick a sport down here. Each one has its own rosters and its own leaderboards.` },
    { id: 'stage', sel: ['.u2-title'], text: 'This is the mode PLAY starts. The arrows at the sides, or a swipe across the player, go through the others.' },
    { id: 'drawer', sel: ['.u2-mode'], text: fc ? "MODE opens every way to play: Career, Squad Builder, Salary Cap and the rest. It's also where Quick Build's pool is set."
      : "MODE opens every way to play: Career, Trait Auction, Salary Cap and the rest. It's also where Quick Build's position and players are set." },
    { id: 'pass', sel: ['.u2-edges--left'], text: 'The Builder Pass is on the left. Every game moves it up a tier, and each tier pays out.' },
    { id: 'drop', sel: ['.u2-edges--right'], text: 'The daily drop is on the right: free coins once a day.' },
    { id: 'main', parts: [
      { sel: '.ag-positions', say: fc ? 'Every build here is a striker.' : nba ? 'Choose Guard or Big.' : 'Choose a position.' },
      { sel: '.ag-modes', say: fc ? "One pool is this season's clubs. The other is national teams from every era, so the ceiling is higher."
        : "Current uses this season's rosters. All-Time uses the legends, so the ceiling is higher." },
      { sel: '.ag-start', say: 'PLAY starts the build.' },
    ] },
    { id: 'ways', parts: [
      { sel: '.ag-way--career', say: fc ? "Career follows one striker from the academy to retirement." : "Career follows one player from the draft to retirement." },
      { sel: '.ag-way--auction', say: "In Trait Auction you get $20 to bid on traits against other players online." },
    ] },
    { id: 'more', parts: [
      { sel: '.ag-way--blacktop', say: 'Blacktop is live games against other players.' },
      { sel: '.ag-way--quick', say: nba || fc ? "Salary Cap is a daily puzzle on a budget." : "Salary Cap is a daily puzzle on a budget, and the 2M Drill is a two-minute drive." },
      { sel: '.ag-mc--cfb', one: true, say: `College ${nba ? "Basketball" : "Football"} uses school rosters.` },
      { sel: '.ag-way--squad', say: `Squad Builder puts a few builds on one real ${team} for a season.` },
      { sel: '.ag-mc--fr, .ag-squad--fr', one: true, say: 'In Franchise you run a real team.' },
    ] },
    { id: 'coins', sel: ['.u2-hud-coins', '.ovh-tabbar', '.ag-dock', '.ag-hud-coins'], text: "Every game pays coins. You can spend them in the Shop on name colors and avatars. They're cosmetic and don't change your builds." },
    { id: 'go', sel: ['.ag-start', '.u2-play'], last: true, text: `Your first build is a ${fc ? 'striker' : nba ? 'guard' : 'quarterback'}. Hit PLAY when you're ready.` },
  ]
}
// a beat's parts that are on the page, as one rectangle (and the first of them, to scroll by)
function partsHit(step) {
  const hits = step.parts.flatMap(p => { const all = [...document.querySelectorAll(p.sel)].map(el => ({ el, r: shown(el) })).filter(x => x.r); return p.one ? all.slice(0, 1) : all })
  if (!hits.length) return null
  const top = Math.min(...hits.map(h => h.r.top)), left = Math.min(...hits.map(h => h.r.left))
  const right = Math.max(...hits.map(h => h.r.right)), bottom = Math.max(...hits.map(h => h.r.bottom))
  return { el: hits[0].el, r: { top, left, right, bottom, width: right - left, height: bottom - top } }
}
const beatHit = step => (step.parts ? partsHit(step) : step.sel.length ? findTarget(step) : null)

function GoatTour({ sport }) {
  const name = usePlayerName()
  const [steps, setSteps] = useState(null)
  const [i, setI] = useState(0)
  const goat = useRef(null)
  const scrolledFor = useRef(-1)
  const lastRect = useRef(null)     // the outline holds here until the next section is measured
  // wait for Home (and a moment for the player's name), then keep the beats whose section is on it
  useEffect(() => {
    if (name === undefined) return
    let n = 0
    const t = setInterval(() => {
      if (document.querySelector('.ag-home')) {
        clearInterval(t)
        // (a beat's words are settled here, from what is on this Home; a beat with nothing on it drops out)
        setSteps(goatTour(sport, name).map(s => (s.parts ? { ...s, text: s.parts.filter(p => firstShown(p.sel)).map(p => p.say).join(' ') } : s))
          .filter(s => (s.parts ? s.text : !s.sel.length || findTarget(s))))
      } else if (++n > 40) { clearInterval(t); finish() }
    }, 100)
    return () => clearInterval(t)
  }, [sport, name])
  const step = steps?.[i]
  const view = useTracked(() => (step ? { key: step.id, hit: beatHit(step) } : null), [step?.id])
  // bring each section into the part of the screen the goat's box leaves free
  useEffect(() => {
    if (!step || scrolledFor.current === i) return
    scrolledFor.current = i
    const hit = beatHit(step)
    if (!hit) return
    // (scrolled by its first piece, with margins out to the whole section and down past his box, so the section's
    // middle lands in the middle of what's left above him)
    const el = hit.el, er = el.getBoundingClientRect(), was = [el.style.scrollMarginTop, el.style.scrollMarginBottom]
    el.style.scrollMarginTop = `${Math.max(0, er.top - hit.r.top)}px`
    el.style.scrollMarginBottom = `${Math.max(0, hit.r.bottom - er.bottom) + (goat.current?.span() ?? 240)}px`
    el.scrollIntoView({ block: 'center', behavior: 'auto' })
    el.style.scrollMarginTop = was[0]; el.style.scrollMarginBottom = was[1]
  }, [i, step])
  if (!steps?.length || !step) return <div className="tut-tour"><div className="tut-dim" /></div>
  const next = () => (step.last || i >= steps.length - 1 ? launchGuided() : setI(i + 1))
  const back = i === 0 ? null : () => setI(i - 1)
  const spot = !!step.parts || step.sel.length > 0
  if (!spot) lastRect.current = null   // the outline starts fresh at the first section
  const fresh = spot && view.key === step.id ? view.r : null
  if (fresh) lastRect.current = fresh
  const r = spot ? fresh ?? lastRect.current : null
  const pad = 8
  const floor = view.floor ?? window.innerHeight
  return (
    <div className="tut-tour tut-tour--goat" role="dialog" aria-modal="true" aria-label="Tutorial">
      {/* the page underneath stays put: a tap anywhere is a tap on the goat's box */}
      <div className="tut-catch" onClick={() => goat.current?.advance()} />
      {r
        ? <div key="hole" className="tut-hole" aria-hidden="true" style={{ transform: `translate(${r.left - pad}px, ${r.top - pad}px)`, width: r.width + pad * 2, height: r.height + pad * 2, ...(view.animate ? {} : { transition: 'none' }) }} />
        : <div key="dim" className="tut-dim" />}
      <GoatSays ref={goat} text={step.text} onNext={next} onBack={back} onSkip={() => askQuit()} modal paused={!!state.ask}
        big={!spot && window.innerHeight > 600} avoid={fresh} lift={window.innerHeight - floor} />
    </div>
  )
}

// the guided game's lines; `hint` is what the box asks for when it is the player's turn
const GOAT_COPY = sport => {
  const fc = sport === 'soccer'
  return {
    spin: { lines: [fc ? "Tap SPIN. It picks a club, then a player from that club's squad."
      : "Tap SPIN. It picks a team, then a player from that team's roster."], hint: 'TAP SPIN', dim: true },
    pick: { lines: ["Choose one of his traits for your build. You only get one per player, so take his best one."], hint: 'TAP A TRAIT', dim: true },
    more: { lines: ["Spin again for the next slot. If a spin lands a weak player, use him where it costs you the least."], hint: 'TAP SPIN' },
    sim: { lines: ["The build is full. Start the season to see how it plays."], hint: 'START THE SEASON', dim: true },
    team: { lines: [`Pick a ${fc ? 'club' : 'team'} for him, or spin for one. He plays the season there.`], hint: fc ? 'PICK A CLUB' : 'PICK A TEAM' },
    season: { end: true, lines: [
      fc ? 'Your trait grades set the overall, and the overall decides the matches. The league phase comes first, then the knockouts.'
        : 'Your trait grades set the overall, and the overall decides the games. With Key Moments on, you play the biggest plays yourself.',
      "After the season, start a new build and try to beat this one.",
    ] },
  }
}

function GoatCoach({ sport }) {
  const copy = GOAT_COPY(sport)
  const mem = useRef({ t0: Date.now(), seen: false, chips: false, picks: 0, scrolled: {} })
  const [pressed, setPressed] = useState(null)
  const [line, setLine] = useState({ step: null, li: 0 })     // which of the step's lines he is on
  const [said, setSaid] = useState(null)                       // the step whose turn line has landed (the outline pulses once)
  useEffect(() => {
    const down = e => setPressed(e.target instanceof Element ? e.target : null)
    window.addEventListener('pointerdown', down, true)
    return () => window.removeEventListener('pointerdown', down, true)
  }, [])
  const view = useTracked(() => {
    const m = mem.current
    const { step, a } = readStep(m)
    // (between the team picker closing and the season page arriving there can be a moment with neither on screen:
    // the game counts as left only once that has lasted, so the season's lines are never lost to it)
    if (step === 'gone') {
      m.goneAt = m.goneAt || Date.now()
      if (Date.now() - m.goneAt < 1500) return { key: 'quiet' }
      setTimeout(finish, 0); return { key: 'gone' }
    }
    m.goneAt = 0
    if (a && !m.scrolled[step]) {   // bring the target into view once per step
      m.scrolled[step] = true
      const floor = floorY()
      if (a.union) { const er = a.el.getBoundingClientRect(); if (er.top < 70 || er.bottom > floor - 30) a.el.scrollIntoView({ block: 'nearest', behavior: 'auto' }) }
      else if (a.r.top < 70 || a.r.bottom > floor - 30) a.el.scrollIntoView({ block: 'center', behavior: 'auto' })
    }
    return { key: step, hit: a }
  }, [])
  const step = view.key
  useEffect(() => { setPressed(null) }, [step])
  // the dock, More and anything else that leaves the game ask first (lib/liveLock.js); Back too. Off once the season
  // is on screen: the tutorial has done its job by then
  const guarded = step !== 'season' && step !== 'gone'
  useEffect(() => {
    if (!guarded || (liveLock() && !liveLock().tutorial)) return
    setLiveLock({ tutorial: true, soft: true, ownBack: true, ask: go => askQuit(go) })
    const trap = () => {
      if (state.ask) keepGoing()
      else askQuit(() => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'home' })))
    }
    backTrap = trap
    return () => { if (backTrap === trap) backTrap = null; if (liveLock()?.tutorial) setLiveLock(null) }
  }, [guarded])
  const c = copy[step]
  const li = c ? Math.min(line.step === step ? line.li : 0, c.lines.length - 1) : 0
  const lastLine = !!c && li === c.lines.length - 1
  const turn = !!c && !c.end && lastLine          // the player's turn: the box waits for the tap on the page
  const r = c ? view.r : null
  const pad = 6
  const floor = view.floor ?? window.innerHeight
  // the app's spin lives in a sheet: while it's closed the bar's own button is the one to tap
  const viaBar = !!view.hit?.el?.classList?.contains('drop-bar-spin')
  const viaKey = step === 'pick' && !!view.hit?.el?.classList?.contains('u2b-spin')
  const hint = !c ? null : viaBar ? (step === 'pick' ? 'TAP PICK' : 'TAP SPIN') : viaKey ? 'TAP PICK A TRAIT' : c.hint
  // where the hand points (app only): as before
  const hit = step === 'pick' ? (document.querySelector('.drop-sheet:not(.is-open)') ? view.hit : firstShown('.attr-chip'))
    : step === 'team' ? (firstShown('.tpm-card .spin-btn:not([disabled])') ?? firstShown('.tpm-team-btn'))
    : (step === 'spin' || step === 'more' || step === 'sim') ? view.hit : null
  const tapped = pressed && ((step === 'pick' && pressed.closest?.('.attr-chip')) || (hit?.el && (hit.el === pressed || hit.el.contains(pressed) || pressed.contains(hit.el))))
  const handR = tapped ? null : hit?.el === view.hit?.el ? r : hit?.r ?? null
  // the quit key while he has nothing to say: clear of the build's OVR panel and its key (tutorial.css .is-over-build)
  const foot = shown(document.querySelector('.rcf'))
  const pill = IS_APP && foot && foot.top > window.innerHeight * 0.45 ? { bottom: Math.round(window.innerHeight - foot.top + 8) } : undefined
  const next = () => {
    if (!c) return
    if (!lastLine) { setLine({ step, li: li + 1 }); return }
    if (c.end) { sfx('chime'); haptic('success'); finish() }
  }
  return (
    <div className="tut-coach tut-coach--goat">
      {c && r && (
        <div className={`tut-hole tut-hole--coach${c.dim ? '' : ' tut-hole--clear'}`} aria-hidden="true"
          style={{ transform: `translate(${r.left - pad}px, ${r.top - pad}px)`, width: r.width + pad * 2, height: r.height + pad * 2, ...(view.animate ? {} : { transition: 'none' }) }}>
          {turn && said === step && <i className="tut-ring" />}
        </div>
      )}
      <Hand r={handR} step={step} />
      {c ? (
        <GoatSays key={step} text={c.lines[li]} onNext={next} onSkip={() => askQuit()} wait={turn} hint={hint} last={!!c.end && lastLine}
          avoid={r} lift={window.innerHeight - floor} paused={!!state.ask} onLineDone={() => setSaid(step)} />
      ) : step !== 'gone' && (
        <button type="button" className={`tut-skip tut-skip--pill${pill ? ' is-over-build' : ''}`} style={pill} onClick={() => askQuit()}>Quit tutorial</button>
      )}
    </div>
  )
}
