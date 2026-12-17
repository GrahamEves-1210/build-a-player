import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { IconCaret, IconCheck, IconLock } from './icons'
import { sfx, haptic } from '../../lib/juice'
import './ways-drop.css'

// MORE WAYS TO PLAY on a phone, as one row (owner 12-17, a try: AppHome WAYS_DROPDOWN): the mode the player last
// chose (its art in small, its name, its one live line) with PLAY beside it. A tap on the row drops the list of every
// mode for this sport out of it, each in its own art, the chosen one marked; a pick there selects it and the list
// closes, PLAY opens it. The pick is kept per sport on this device, and any mode opened from Home becomes the pick
// (AppHome wayPick). The website only: the app's Home v2 has its own mode picker; desktops keep the cards.
//   modes: [{ id, title, line (node), cls (the card's tone classes), style, art (node), soon, run }]
// The open list sits over the page (a layer on the body, over the dock, the rest dimmed), its top the row itself, so
// the row stays lit, and it ends above the dock and the ad rail (--app-bottom), scrolling inside when it's longer.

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
        <b ref={ref}><span>{m.title}</span><i className="wd-caret"><IconCaret dir={open ? 'up' : 'down'} size={15} /></i></b>
        <span className="wd-line">{m.line}</span>
      </span>
    </>
  )
}

const reduced = () => document.documentElement.classList.contains('bap-reduce-motion') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function WaysDrop({ sport, modes, playWord, fallback = 'career' }) {
  const [pick, setPick] = useState(() => readWayPick(sport))
  const [open, setOpen] = useState(false)
  const [box, setBox] = useState(null)   // the row's place on screen while the list is down
  const rowRef = useRef(null), listRef = useRef(null), pushed = useRef(false)
  useEffect(() => {
    const on = e => { if (e.detail?.sport === sport) setPick(e.detail.id) }
    window.addEventListener('bap:ways-pick', on)
    return () => window.removeEventListener('bap:ways-pick', on)
  }, [sport])
  const live = modes.filter(m => !m.soon)
  const chosen = live.find(m => m.id === pick) ?? live.find(m => m.id === fallback) ?? live[0]

  // Back closes it: one history step while it's down, taken back when it closes some other way
  const close = (how = 'tap') => {
    setOpen(false)
    if (how !== 'back' && pushed.current) { pushed.current = false; try { window.history.back() } catch {} }
  }
  const closeRef = useRef(close); closeRef.current = close
  useEffect(() => {
    if (!open) return undefined
    const onPop = () => { if (pushed.current) { pushed.current = false; closeRef.current('back') } }
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); closeRef.current() } }
    window.addEventListener('popstate', onPop)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('keydown', onKey) }
  }, [open])
  useEffect(() => () => { if (pushed.current) { pushed.current = false; try { window.history.back() } catch {} } }, [])

  const scroller = () => rowRef.current?.closest('.ag-home')
  // the row's place on screen, Home's scale (phones: .ag-home-inner is zoomed, app-game.css) and the room under the
  // row down to the dock's top (the ad rail is under the dock: --app-bottom when the dock isn't up)
  const measure = () => {
    const row = rowRef.current
    if (!row) return
    const r = row.getBoundingClientRect()
    const z = parseFloat(getComputedStyle(row.closest('.ag-home-inner') ?? row).zoom) || 1
    const probe = document.createElement('div')
    probe.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:var(--app-bottom, 90px);visibility:hidden;pointer-events:none'
    document.body.appendChild(probe)
    let floor = window.innerHeight - probe.getBoundingClientRect().height
    probe.remove()
    const dock = document.querySelector('.ag-dock')?.getBoundingClientRect()
    if (dock && dock.height > 0 && dock.top < window.innerHeight) floor = Math.min(floor, dock.top - 8)
    setBox({ top: r.top, left: r.left, width: r.width, z, list: Math.max(120, (floor - r.bottom - 6) / z) })
  }
  // opening: when the room under the row is short of the list, the page first brings the row up near the top
  const toggle = () => {
    if (open) { sfx('tap'); close(); return }
    sfx('tap'); haptic('light')
    const row = rowRef.current, sc = scroller()
    if (row && sc) {
      const r = row.getBoundingClientRect()
      const need = r.height + Math.min(modes.length * 60 + 12, 420)
      const room = window.innerHeight - 150   // (the dock and the ad rail, about)
      if (r.top + need > room && r.top > 16) sc.scrollTop += r.top - 16
    }
    measure()
    try { window.history.pushState({ ...(window.history.state ?? {}), waysDrop: 1 }, ''); pushed.current = true } catch {}
    setOpen(true)
  }
  useLayoutEffect(() => {
    if (!open) return undefined
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open])
  // the chosen row in view inside the list when it opens
  useEffect(() => {
    if (!open) return
    const l = listRef.current, on = l?.querySelector('.wd-opt.is-on')
    if (l && on && on.offsetTop + on.offsetHeight > l.clientHeight) l.scrollTop = on.offsetTop - 8
  }, [open])

  const choose = m => {
    if (m.soon) return
    sfx('tap'); haptic('light')
    setPick(m.id); saveWayPick(sport, m.id)
    close()
  }
  const play = () => {
    if (!chosen) return
    sfx('tap'); haptic('medium')
    if (open) close()
    saveWayPick(sport, chosen.id)
    chosen.run?.()
  }
  if (!chosen) return null

  const row = (inLayer = false) => (
    <div className={`wd-row${inLayer ? ' is-layer' : ''}`} ref={inLayer ? undefined : rowRef}>
      <span className={`wd-tone ag-mc ${chosen.cls}`} style={chosen.style} aria-hidden="true" />
      <button type="button" className="wd-pick" onClick={toggle} aria-expanded={open} aria-haspopup="listbox" aria-label={`${chosen.title}. Change the mode`}>
        <Face m={chosen} open={inLayer} />
      </button>
      <button type="button" className="wd-play" onClick={play} aria-label={`Play ${chosen.title}`}>{playWord}</button>
    </div>
  )

  return (
    <section className={`ag-ways wd${open ? ' is-open' : ''}`} aria-label="More ways to play">
      <h2 className="ag-ways-label">MORE WAYS TO PLAY</h2>
      {row()}
      {open && box && createPortal(
        <div className={`wd-layer ag-home--${sport}${reduced() ? ' is-still' : ''}`}>
          <div className="wd-scrim" onPointerDown={e => { e.preventDefault(); close() }} aria-hidden="true" />
          <div className="wd-panel" style={{ top: box.top, left: box.left, width: box.width }}>
            <div className="wd-scale" style={box.z !== 1 ? { zoom: box.z } : undefined}>
            {row(true)}
            <div className="wd-list" ref={listRef} role="listbox" aria-label="Game modes" style={{ maxHeight: box.list }}>
              {modes.map(m => (
                <button key={m.id} type="button" role="option" aria-selected={m.id === chosen.id} aria-disabled={m.soon || undefined}
                  className={`wd-opt${m.id === chosen.id ? ' is-on' : ''}${m.soon ? ' is-soon' : ''}`} onClick={() => choose(m)} disabled={m.soon}>
                  <Thumb m={m} />
                  <span className="wd-txt">
                    <b>{m.title}</b>
                    {m.soon
                      ? <span className="wd-line"><i className="ag-mc-tag ag-mc-tag--soon"><IconLock size={11} /> COMING SOON</i></span>
                      : <span className="wd-line">{m.line}</span>}
                  </span>
                  {m.id === chosen.id && <i className="wd-check" aria-hidden="true"><IconCheck size={18} /></i>}
                </button>
              ))}
            </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  )
}
