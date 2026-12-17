import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { IconCaret } from './icons'
import { sfx, haptic } from '../../lib/juice'
import './ways-drop.css'

// MORE WAYS TO PLAY on a phone, as one row (owner 12-17, a try: AppHome WAYS_DROPDOWN): the mode the player last
// chose (its art in small, its name, its one live line) with PLAY beside it. A tap on the row drops the list of every
// mode for this sport out of it, each in its own art, the chosen one marked; a pick there selects it and the list
// closes, PLAY opens it. The pick is kept per sport on this device, and any mode opened from Home becomes the pick
// (AppHome wayPick). The website only: the app's Home v2 has its own mode picker; desktops keep the cards.
//   modes: [{ id, title, line (node), cls (the card's tone classes), style, art (node), soon, run }]
// (owner 12-17, "make it a more standard in-page drop down of the cards"): a tap on the row opens the mode cards
// themselves (the same cards computers show, `cards`) right under it, in the page, pushing what follows down; a card
// opens its mode; the row again folds them away. Nothing over the page, nothing scrolls by itself.

const KEY = sport => `bap_ways_pick_${sport}`
export const readWayPick = sport => { try { return localStorage.getItem(KEY(sport)) } catch { return null } }
export const saveWayPick = (sport, id) => {
  try { localStorage.setItem(KEY(sport), id) } catch {}
  window.dispatchEvent(new CustomEvent('bap:ways-pick', { detail: { sport, id } }))
}

// a mode's art in small: its card, drawn at full size and scaled down into the tile (the name left off)
const Thumb = ({ m, big = false }) => (
  <span className={`wd-thumb${big ? ' is-big' : ''}`} aria-hidden="true">
    <span className={`ag-mc ${m.cls} wd-mini`} style={m.style}>{m.art}</span>
  </span>
)
// the chosen mode: its tile, its name with the drop mark, its line. A long name (COLLEGE BASKETBALL) is set smaller
// until it fits beside PLAY (measured: the narrowest phones have the least room)
function Face({ m, open }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const b = ref.current
    if (!b) return undefined
    const fit = () => {
      let px = 27
      b.style.fontSize = `${px}px`
      while (px > 17 && b.scrollWidth > b.clientWidth + 1) { px -= 1; b.style.fontSize = `${px}px` }
    }
    fit()
    let live = true
    document.fonts?.ready?.then(() => { if (live) fit() })
    window.addEventListener('resize', fit)
    return () => { live = false; window.removeEventListener('resize', fit) }
  }, [m.title])
  return (
    <>
      <Thumb m={m} big />
      <span className="wd-txt">
        <b ref={ref}><span>{m.title}</span><i className="wd-caret"><IconCaret dir="down" size={15} /></i></b>
        <span className="wd-line">{m.line}</span>
      </span>
    </>
  )
}

export default function WaysDrop({ sport, modes, cards, playWord, fallback = 'career' }) {
  const [pick, setPick] = useState(() => readWayPick(sport))
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = e => { if (e.detail?.sport === sport) setPick(e.detail.id) }
    window.addEventListener('bap:ways-pick', on)
    return () => window.removeEventListener('bap:ways-pick', on)
  }, [sport])
  const live = modes.filter(m => !m.soon)
  const chosen = live.find(m => m.id === pick) ?? live.find(m => m.id === fallback) ?? live[0]
  const toggle = () => { sfx('tap'); haptic('light'); setOpen(o => !o) }
  const play = () => {
    if (!chosen) return
    sfx('tap'); haptic('medium')
    saveWayPick(sport, chosen.id)
    chosen.run?.()
  }
  if (!chosen) return null
  return (
    <section className={`ag-ways wd${open ? ' is-open' : ''}`} aria-label="More ways to play">
      <h2 className="ag-ways-label">MORE WAYS TO PLAY</h2>
      <div className="wd-row">
        <span className={`wd-tone ag-mc ${chosen.cls}`} style={chosen.style} aria-hidden="true" />
        <button type="button" className="wd-pick" onClick={toggle} aria-expanded={open} aria-controls={`wd-cards-${sport}`} aria-label={`${chosen.title}. ${open ? 'Hide' : 'Show'} every mode`}>
          <Face m={chosen} />
        </button>
        <button type="button" className="wd-play" onClick={play} aria-label={`Play ${chosen.title}`}>{playWord}</button>
      </div>
      {/* the cards, folded: their height eases open and shut (grid rows 0fr to 1fr); folded, they're out of the tab order */}
      <div className="wd-cards" id={`wd-cards-${sport}`} inert={open ? undefined : ''}>
        <div className="wd-cards-in">{cards}</div>
      </div>
    </section>
  )
}
