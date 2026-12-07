import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ERA_IDS, eraMeta, isCustomEra } from '../../lib/eraMeta'
import { listRosters, validateRoster, saveRoster, removeRoster, exportRoster, rosterTemplate, rosterFileName, ROSTER_GUIDE, GRADES, MAX_BYTES, MAX_SAVED } from '../../lib/customRosters'
import { LEGENDS } from '../../data/qb-legends'
import { RB_LEGENDS } from '../../data/rb-legends'
import { WR_LEGENDS } from '../../data/wr-legends'
import { TE_LEGENDS } from '../../data/te-legends'
import { OL_LEGENDS } from '../../data/ol-legends'
import { DL_LEGENDS } from '../../data/dl-legends'
import { LB_LEGENDS } from '../../data/lb-legends'
import { DB_LEGENDS } from '../../data/db-legends'
import { K_LEGENDS } from '../../data/k-legends'
import { NBA_ALLTIME_GUARD_PLAYERS } from '../../data/nba-guard-legends'
import { NBA_ALLTIME_BIG_PLAYERS } from '../../data/nba-big-legends'
import ModeSheet from './ovh-modes/ModeSheet'
import { sfx, haptic } from '../../lib/juice'
import { IS_APP, shareNative } from '../../lib/platform'
import { IconArrow, IconCheck, IconClose, IconDoc, IconGear, IconQuestion } from './icons'
import { useSheetDrag, sheetMotion, overlayMotion } from './Sheet'
import { SectionHead } from '../ui/Bap'
import { EASE_OUT } from '../../lib/motion'
import './era-pick.css'

// CAREER'S ERA (football and basketball): when the career starts. A three-way switch (60s, 90s, TODAY) over one plate
// that is the chosen era, dressed in that era's own print (the 60s a newspaper page, the 90s a satin jacket, today the
// game's own panel). The plate is a control too: a tap on its left or right half, or a swipe, steps the era, and it
// follows the finger. Under it one row, ROSTER, opens a menu on the More sheet's pattern (the same classes, the same
// edge it comes from, the same room left for the website's ad rail): the built-in league or a roster file a player has
// brought in (lib/customRosters.js), and the ways to bring one in, look after them and make one.
// The words and numbers on the plate are lib/eraMeta.js's. PoolSheet: whose ratings a new career's build is spun from.

const lastName = name => { const w = String(name || '').split(' '); return w.length > 2 && /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w[w.length - 1]) ? w[w.length - 2] : w[w.length - 1] }
const ALL_TIME = { qb: LEGENDS, rb: RB_LEGENDS, wr: WR_LEGENDS, te: TE_LEGENDS, ol: OL_LEGENDS, dl: DL_LEGENDS, lb: LB_LEGENDS, db: DB_LEGENDS, k: K_LEGENDS, guard: NBA_ALLTIME_GUARD_PLAYERS, big: NBA_ALLTIME_BIG_PLAYERS }
// a pool's best, by overall, each man once
function topNames(S, pos, pool, n) {
  const best = new Map()
  for (const p of pool ?? []) { if (!p?.name || !p.attrs) continue; let o = 0; try { o = S.realOvr(pos, p) } catch {} if (!(best.get(p.name) >= o)) best.set(p.name, o) }
  return [...best].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name]) => lastName(name))
}
// The two pools a new career's build can be spun from, each with its best three by overall. null: this position has no
// all-time pool worth a choice (none, or one too thin to fill a wheel for every team), so the build spins today's.
const THIN = 40
export function poolChoices(S, pos) {
  const p = pos === 'wrdb' ? 'wr' : pos, cur = S?.pool?.[p], old = ALL_TIME[p]
  if (!cur?.length || !old?.length) return null
  const names = new Set(old.map(x => x.name)), teams = new Set(old.map(x => x.team))
  if (names.size < THIN || (S.teams ?? []).some(t => !teams.has(t.short))) return null
  // (the all-time pool holds today's best too: its line names the men who are only in it, so the two read apart)
  const now = new Set(cur.map(x => x.name)), past = old.filter(x => !now.has(x.name))
  return { current: topNames(S, p, cur, 3), allTime: topNames(S, p, past.length >= 3 ? past : old, 3) }
}
// today's names for the plate (eraMeta keeps the old eras' own): the best man at a few spots
function todayNames(S) {
  const spots = S.isBucket ? [['guard', 3], ['big', 2]] : [['qb', 2], ['rb', 1], ['wr', 1], ['dl', 1]]
  return [...new Set(spots.flatMap(([pos, n]) => topNames(S, pos, S.pool?.[pos], n)))]   // (a man in two pools, once)
}

const motionOk = () => { try { return !document.documentElement.classList.contains('bap-reduce-motion') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }
const SEG_WORD = { '60s': '60s', '90s': '90s', now: 'TODAY' }

function Plate({ S, era, roster, className = '', ...rest }) {
  const names = useMemo(() => (era === 'now' ? todayNames(S) : eraMeta(S.id, era)?.names ?? []), [S, era])
  if (roster) return (
    <div className={`era-plate era-plate--custom ${className}`} style={{ '--era-n': Math.max(12, String(roster.name).length) }} {...rest}>
      <span className="era-league">CUSTOM ROSTER</span>
      <span className="era-stamp">{roster.name}</span>
      <span className="era-count"><span><b>{roster.teams}</b> TEAMS</span><span><b>{roster.players}</b> PLAYERS</span></span>
    </div>
  )
  const m = eraMeta(S.id, era)
  return (
    <div className={`era-plate era-plate--${era} ${className}`} style={{ '--era-n': String(m.stamp).length }} {...rest}>
      <span className="era-art" aria-hidden="true"><i /><i /><i /></span>
      <span className="era-league">{m.league}</span>
      <span className="era-stamp" data-stamp={m.stamp}>{m.stamp}</span>
      <span className="era-count"><span><b>{m.clubs}</b> TEAMS</span><span><b>{m.games}</b> GAMES</span></span>
      {names.length > 0 && <span className="era-names">{names.map(n => <i key={n}>{n}</i>)}</span>}
    </div>
  )
}
const Chev = ({ d }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points={d < 0 ? '15 5 8 12 15 19' : '9 5 16 12 9 19'} /></svg>

export default function EraPick({ S, value, onChange }) {
  const [rosters, setRosters] = useState(() => listRosters(S.id))
  const [menu, setMenu] = useState(null)   // the roster menu, and the view it opens on
  const rosterOf = era => (isCustomEra(era) ? rosters.find(r => `custom:${r.id}` === era) ?? null : null)
  // (a roster deleted while it was the one in use: back to the built-in league, today's)
  useEffect(() => { if (isCustomEra(value) && !rosters.some(r => `custom:${r.id}` === value)) onChange('now') }, [rosters, value]) // eslint-disable-line react-hooks/exhaustive-deps
  const cur = isCustomEra(value) ? (rosterOf(value) ? value : 'now') : ERA_IDS.includes(value) ? value : 'now'
  const curRoster = rosterOf(cur), idx = ERA_IDS.indexOf(cur)   // (idx -1: a roster file is in use, no era is on)
  const lastEra = useRef('now')
  if (idx >= 0) lastEra.current = cur
  // the wipe: the plate before stays under the new one while it comes across (from the side the switch moved from).
  // It never holds a tap up: a second pick part-way through starts a new one from where things are
  const [wipe, setWipe] = useState(null)   // { from: era, dir: 'r' | 'l', n }
  const box = useRef(null)
  const order = era => { const i = ERA_IDS.indexOf(era); return i < 0 ? ERA_IDS.length : i }
  const pick = (era, focus = false) => {
    if (era === value) return
    setWipe(w => (motionOk() ? { from: cur, dir: order(era) > order(cur) ? 'r' : 'l', n: (w?.n ?? 0) + 1 } : null))
    onChange(era); sfx('tap'); haptic('light')
    if (focus) requestAnimationFrame(() => box.current?.querySelector(`[data-era="${era}"]`)?.focus())
  }
  const step = d => { const to = ERA_IDS[idx + d]; if (idx >= 0 && to) pick(to) }
  // a segment: a mouse picks on the press; a finger on the tap (lifted within 8px and 400ms), so a scroll that starts
  // on one scrolls the page and picks nothing. (The click that follows is the keyboard's way, and a slow tap's)
  const segDown = useRef(null)
  // a radiogroup: the arrows move the choice, Home and End jump (from a roster file: onto the nearest era)
  const onKey = e => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? ERA_IDS.length - 1 : !d ? -1 : idx < 0 ? (d > 0 ? 0 : ERA_IDS.length - 1) : (idx + d + ERA_IDS.length) % ERA_IDS.length
    if (to < 0) return
    e.preventDefault(); pick(ERA_IDS[to], true)
  }

  // THE PLATE AS A CONTROL: a tap on its left or right half steps the era; a drag follows the finger, the era beside
  // it coming in behind, and lets go onto it past a fifth of the way (or with a flick), else springs back
  const track = useRef(null), drag = useRef(null)
  const [peek, setPeek] = useState(null)   // the era shown beside the plate while it's dragged: { era, side }
  const settle = (x, then) => {
    const el = track.current
    if (!el) { then(); return }
    if (!motionOk()) { el.style.transition = 'none'; then(); return }
    el.style.transition = 'transform .16s cubic-bezier(.2, .8, .2, 1)'
    el.style.transform = `translateX(${x}px)`
    let done = false
    const end = () => { if (done) return; done = true; el.removeEventListener('transitionend', end); then() }
    el.addEventListener('transitionend', end); setTimeout(end, 220)
  }
  // (the track back where it belongs before the next paint, whatever moved it)
  useLayoutEffect(() => { const el = track.current; if (el && !drag.current) { el.style.transition = 'none'; el.style.transform = '' } }, [cur, peek])
  const onDown = e => {
    if (idx < 0 || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest?.('.era-nudge')) return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), w: e.currentTarget.offsetWidth, on: false, dx: 0, to: null }
  }
  const onMove = e => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (!d.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag.current = null; return }   // (the page is being scrolled)
      if (Math.abs(dx) < 8) return
      d.on = true
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
    }
    const to = ERA_IDS[idx + (dx < 0 ? 1 : -1)] ?? null
    d.to = to; d.dx = to ? dx : dx * 0.22   // (nothing that way: it gives a little and no more)
    const el = track.current
    if (el) { el.style.transition = 'none'; el.style.transform = `translateX(${d.dx}px)` }
    const side = dx < 0 ? 'r' : 'l'
    setPeek(p => (to ? (p?.era === to && p.side === side ? p : { era: to, side }) : null))
  }
  const onUp = e => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.on) {   // a tap: the half it landed on
      if (e.type === 'pointerup' && performance.now() - d.t < 600) { const r = e.currentTarget.getBoundingClientRect(); step(e.clientX - r.left > r.width / 2 ? 1 : -1) }
      return
    }
    const speed = Math.abs(d.dx) / Math.max(1, performance.now() - d.t)
    if (e.type === 'pointerup' && d.to && (Math.abs(d.dx) > d.w * 0.2 || speed > 0.45)) {
      const to = d.to
      sfx('tap'); haptic('light')
      settle(d.dx < 0 ? -d.w : d.w, () => { setWipe(null); setPeek(null); onChange(to) })
    } else settle(0, () => setPeek(null))
  }

  const m = idx >= 0 ? eraMeta(S.id, cur) : null
  return (
    <div className="era" ref={box}>
      <div className="era-seg" role="radiogroup" aria-label="Era" onKeyDown={onKey}>
        {ERA_IDS.map((id, i) => {
          const e = eraMeta(S.id, id), on = cur === id
          return (
            <button key={id} type="button" role="radio" data-era={id} aria-checked={on} tabIndex={on || (idx < 0 && i === ERA_IDS.length - 1) ? 0 : -1}
              aria-label={`${id === 'now' ? 'Today' : `The 19${id}`}: ${e.stamp}, ${e.league}, ${e.clubs} teams, ${e.games} games`}
              className={`era-seg-btn era-seg-btn--${id}${on ? ' is-on' : ''}`}
              onPointerDown={ev => { if (ev.pointerType === 'mouse') { if (ev.button === 0) pick(id) } else segDown.current = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: performance.now() } }}
              onPointerUp={ev => { const d = segDown.current; segDown.current = null; if (d && d.id === ev.pointerId && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 8 && performance.now() - d.t < 400) pick(id) }}
              onPointerCancel={() => { segDown.current = null }} onClick={() => pick(id)}>
              <b>{SEG_WORD[id]}</b><small>{e.stamp}</small>
            </button>
          )
        })}
      </div>
      <div className={`era-stage${idx >= 0 ? ' is-steps' : ''}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="era-track" ref={track}>
          {wipe && <Plate key={`o${wipe.n}`} S={S} era={wipe.from} roster={rosterOf(wipe.from)} className="is-out" aria-hidden="true" />}
          <Plate key={`p${cur}`} S={S} era={cur} roster={curRoster} className={wipe ? `is-in is-in--${wipe.dir}` : ''} onAnimationEnd={e => { if (e.target === e.currentTarget) setWipe(null) }} />
          {peek && <Plate key={`k${peek.era}`} S={S} era={peek.era} roster={null} className={`is-peek is-peek--${peek.side}`} aria-hidden="true" />}
        </div>
        {idx >= 0 && <>
          <button type="button" className="era-nudge era-nudge--l" tabIndex={-1} disabled={idx === 0} aria-label="The era before" onClick={() => step(-1)}><Chev d={-1} /></button>
          <button type="button" className="era-nudge era-nudge--r" tabIndex={-1} disabled={idx === ERA_IDS.length - 1} aria-label="The era after" onClick={() => step(1)}><Chev d={1} /></button>
        </>}
      </div>
      <button type="button" className="cr-nation cr-name-in era-roster" aria-haspopup="dialog" aria-label={`Roster: ${curRoster ? curRoster.name : 'Built-in'}. Change`} onClick={() => { setMenu('menu'); sfx('tap') }}>
        <span className="era-roster-k">ROSTER</span>
        <b>{curRoster ? curRoster.name : 'Built-in'}</b>
        <span className="cr-nation-go">CHANGE <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="5 9 12 16 19 9" /></svg></span>
      </button>
      {menu && <RosterMenu S={S} view0={menu} cur={cur} builtIn={eraMeta(S.id, lastEra.current)}
        onPick={id => { setRosters(listRosters(S.id)); pick(id ? `custom:${id}` : lastEra.current) }}
        onChange={() => setRosters(listRosters(S.id))} onClose={() => { setRosters(listRosters(S.id)); setMenu(null) }} />}
      <span className="era-sr" aria-live="polite">{m ? `${m.stamp}, ${m.league}` : curRoster ? `Custom roster: ${curRoster.name}` : ''}</span>
    </div>
  )
}

// ── THE ROSTER MENU ───────────────────────────────────────────────────
// a file out of the game: a download on the website, the share sheet in the app (its WebView can't download)
async function giveFile(text, filename) {
  const blob = new Blob([text], { type: 'application/json' })
  if (IS_APP) { try { await shareNative({ title: filename, blob, filename }) } catch {} return }
  const url = URL.createObjectURL(blob), a = document.createElement('a')
  a.href = url; a.download = filename; a.rel = 'noopener'
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
const SHOWN = 12   // the problems listed before "and N more"
const VIEW = {     // (the More sheet's: a view comes in from the side it was opened toward)
  enter: d => ({ opacity: 0, x: d * 18 }),
  show: { opacity: 1, x: 0, transition: { duration: 0.22, ease: EASE_OUT } },
  leave: d => ({ opacity: 0, x: d * -18, transition: { duration: 0.14 } }),
}
const TITLE = { menu: 'Roster', import: 'Import a roster', manage: 'Manage rosters', guide: 'Make a roster file' }
const RowChev = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 5 16 12 9 19" /></svg>

// The sheet is the More menu's own (AppMenu.jsx: ag-menu-overlay, ag-menu, its title bar, its lists and rows), so it
// comes from the same edge (the website: down from the top; the app: up from the bottom), drags back the same way and
// stops short of the website's ad rail by the same rules (app-game.css "nothing under the rail").
export function RosterMenu({ onClose, ...p }) {
  const [open, setOpen] = useState(true)
  if (typeof document === 'undefined') return null
  return createPortal(<AnimatePresence onExitComplete={onClose}>{open && <RosterPanel key="m" {...p} close={() => setOpen(false)} />}</AnimatePresence>, document.body)
}
function RosterPanel({ S, view0, cur, builtIn, onPick, onChange, close }) {
  const sport = S.isBucket ? 'nba' : 'nfl', sportWord = S.isBucket ? 'basketball' : 'football'
  const from = IS_APP ? 'bottom' : 'top'
  const { startDrag, dragProps } = useSheetDrag(from, close)
  const [view, setViewNow] = useState(view0)
  const [dir, setDir] = useState(1)
  const setView = v => { setDir(v === view0 ? -1 : 1); setViewNow(v); sfx('tap') }
  const [saved, setSaved] = useState(() => listRosters(sport))
  const refresh = () => { setSaved(listRosters(sport)); onChange() }
  useEffect(() => { const k = e => { if (e.key === 'Escape') close() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // the import: the file, what's in it, save
  const [paste, setPaste] = useState(false)
  const [text, setText] = useState('')
  const [res, setRes] = useState(null)       // the last check: { ok, errors, warnings, roster, summary, from }
  const [note, setNote] = useState(null)     // a save that didn't take, in its own words
  const [ask, setAsk] = useState(null)       // the roster a delete is being asked about
  const fileRef = useRef(null), resRef = useRef(null)
  const check = (json, source) => {
    const v = validateRoster(json)
    // (a file for the other sport reads fine and is still not this screen's)
    if (v.ok && v.roster.sport !== sport) { v.ok = false; v.errors = [`This is a ${v.roster.sport === 'nba' ? 'basketball' : 'football'} roster. Import it from ${v.roster.sport === 'nba' ? 'basketball' : 'football'}'s Career.`]; v.roster = null }
    setRes({ ...v, from: source }); setNote(null); sfx(v.ok ? 'tap' : 'deny')
    requestAnimationFrame(() => resRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }
  const fail = (msg, source) => { setRes({ ok: false, errors: [msg], warnings: [], roster: null, summary: null, from: source }); setNote(null); sfx('deny') }
  const onFile = async e => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > MAX_BYTES) { fail('This file is over 1.5 MB. A roster file has to be smaller than that.', f.name); return }
    let body = ''
    try { body = await f.text() } catch { fail('This file could not be read.', f.name); return }
    check(body, f.name)
  }
  const saveAndUse = () => {
    try { const id = saveRoster(res.roster); haptic('medium'); onPick(id); close() }
    catch (err) { setNote(err?.message ?? 'The roster was not saved.'); sfx('deny') }
  }
  const choose = id => { onPick(id); close() }
  const G = ROSTER_GUIDE[sport]
  const row = (key, { Icon = null, on = false, title, end = null, chev = false, onClick, more = {} }) => (
    <button key={key} type="button" className={`bap-row ag-mrow era-mrow${on ? ' is-on' : ''}`} onClick={onClick} {...more}>
      <span className="ag-mrow-ico" aria-hidden="true">{Icon ? <Icon size={20} /> : on ? <IconCheck size={18} /> : <i className="era-mrow-dot" />}</span>
      <span className="bap-row-title">{title}</span>
      <span className="ag-mrow-end">{end && <small>{end}</small>}{chev && RowChev}</span>
    </button>
  )
  return (
    <motion.div className="ag-menu-overlay era-menu-overlay" {...overlayMotion} onClick={e => e.target === e.currentTarget && close()}>
      <motion.div className={`ag-menu ag-menu--${S.id} era-menu`} role="dialog" aria-modal="true" aria-label={TITLE[view]} {...sheetMotion(from)} {...dragProps}>
        {from === 'bottom' && <div className="ag-menu-grab" onPointerDown={startDrag} aria-hidden="true" />}
        <div className="ag-menu-head bap-titlebar" onPointerDown={startDrag}>
          {view !== view0 && (
            <button type="button" className="bap-iconbtn" onClick={() => setView(view0)} aria-label="Back">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 5 8 12 15 19" /></svg>
            </button>
          )}
          <div className="bap-titlebar-txt">
            <span className="bap-eyebrow">{view === 'menu' ? `CAREER · ${sportWord.toUpperCase()}` : 'ROSTER'}</span>
            <h2 className="bap-title ag-menu-title">{TITLE[view]}</h2>
          </div>
          <button type="button" className="bap-iconbtn" onClick={close} aria-label="Close"><IconClose size={18} /></button>
        </div>
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div key={view} custom={dir} variants={VIEW} initial="enter" animate="show" exit="leave">
            {view === 'menu' && <>
              <SectionHead small>Play with</SectionHead>
              <div className="bap-list ag-mlist" role="radiogroup" aria-label="Roster">
                {row('built', { on: !isCustomEra(cur), title: 'Built-in', end: `${builtIn.league} ${builtIn.stamp}`, onClick: () => choose(null), more: { role: 'radio', 'aria-checked': !isCustomEra(cur) } })}
                {saved.map(r => row(r.id, { on: cur === `custom:${r.id}`, title: r.name, end: `${r.teams} TEAMS · ${r.players} PLAYERS`, onClick: () => choose(r.id), more: { role: 'radio', 'aria-checked': cur === `custom:${r.id}` } }))}
              </div>
              <SectionHead small>Roster files</SectionHead>
              <div className="bap-list ag-mlist">
                {row('imp', { Icon: IconDoc, title: 'Import a roster file', chev: true, onClick: () => setView('import') })}
                {saved.length > 0 && row('man', { Icon: IconGear, title: 'Manage rosters', end: `${saved.length} OF ${MAX_SAVED}`, chev: true, onClick: () => setView('manage') })}
                {row('tpl', { Icon: IconArrow, title: 'Get the template', end: '.JSON', onClick: () => { giveFile(rosterTemplate(sport), rosterFileName(`${sport} template`)); sfx('tap') } })}
                {row('how', { Icon: IconQuestion, title: 'How to make a roster file', chev: true, onClick: () => setView('guide') })}
              </div>
            </>}
            {view === 'import' && <>
              <p className="era-say">Play a career in a league someone made: custom teams and players, shared as a file.</p>
              <div className="ag-steps era-steps">
                <div className="ag-step">
                  <span className="ag-step-num">1</span>
                  <span className="ag-step-txt">
                    <span className="ag-step-title">Pick the .json file</span>
                    <input ref={fileRef} className="era-file-in" type="file" accept=".json,application/json,text/plain" onChange={onFile} tabIndex={-1} aria-hidden="true" />
                    <button type="button" className={`ag-btn era-key${res?.ok ? ' ag-btn--ghost' : ''}`} onClick={() => fileRef.current?.click()}>{res ? 'PICK ANOTHER FILE' : 'CHOOSE FILE'}</button>
                    <button type="button" className="era-link" aria-expanded={paste} onClick={() => { setPaste(v => !v); sfx('tap') }}>or paste it {paste ? '−' : '+'}</button>
                    {paste && (
                      <span className="era-paste">
                        <textarea className="cr-name-in" value={text} onChange={e => setText(e.target.value)} placeholder={'{ "format": "bap-roster", "v": 1, ... }'} aria-label="Roster JSON" spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" rows={4} />
                        <button type="button" className="ag-btn ag-btn--ghost" disabled={!text.trim()} onClick={() => check(text, 'Pasted text')}>CHECK IT</button>
                      </span>
                    )}
                  </span>
                </div>
                <div className={`ag-step${res ? '' : ' is-wait'}`} ref={resRef} aria-live="polite">
                  <span className="ag-step-num">2</span>
                  <span className="ag-step-txt">
                    <span className="ag-step-title">{!res ? 'What\'s in it' : res.ok ? res.summary.name : res.errors.length === 1 ? '1 problem to fix' : `${res.errors.length} problems to fix`}</span>
                    {!res && <span className="ag-step-body">The teams and players in the file show here.</span>}
                    {res?.ok && <>
                      <span className="era-found">{res.summary.teams} teams · {res.summary.players} players · {sportWord}{res.summary.author ? ` · by ${res.summary.author}` : ''}</span>
                      {res.warnings.map((w, i) => <span key={i} className="ag-step-body">{w}</span>)}
                    </>}
                    {res && !res.ok && <>
                      <ol className="era-problems">{res.errors.slice(0, SHOWN).map((x, i) => <li key={i}>{x}</li>)}</ol>
                      {res.errors.length > SHOWN && <span className="ag-step-body">and {res.errors.length - SHOWN} more</span>}
                    </>}
                  </span>
                </div>
                <div className={`ag-step${res?.ok ? '' : ' is-wait'}`}>
                  <span className="ag-step-num">3</span>
                  <span className="ag-step-txt">
                    <span className="ag-step-title">Save it and play</span>
                    {note && <span className="ag-step-body era-note">{note}</span>}
                    <button type="button" className="ag-btn era-key" disabled={!res?.ok} onClick={saveAndUse}>SAVE AND USE</button>
                  </span>
                </div>
              </div>
              <button type="button" className="era-link era-link--foot" onClick={() => setView('guide')}>How to make a roster file</button>
            </>}
            {view === 'manage' && <>
              <SectionHead small end={`${saved.length} OF ${MAX_SAVED}`}>Saved on this device</SectionHead>
              {saved.length === 0 && <p className="era-say">No roster files saved.</p>}
              <div className="era-saved">
                {saved.map(r => (ask === r.id ? (
                  <div key={r.id} className="era-row era-row--ask" role="alertdialog" aria-label={`Delete ${r.name}`}>
                    <b>Delete {r.name}?</b>
                    <span className="era-row-acts"><button type="button" onClick={() => setAsk(null)} autoFocus>KEEP</button><button type="button" className="is-del" onClick={() => { removeRoster(r.id); setAsk(null); refresh(); sfx('deny') }}>DELETE</button></span>
                  </div>
                ) : (
                  <div key={r.id} className={`era-row${cur === `custom:${r.id}` ? ' is-on' : ''}`}>
                    <span className="era-row-txt"><b>{r.name}</b><small>{r.teams} teams · {r.players} players{r.author ? ` · ${r.author}` : ''}{cur === `custom:${r.id}` ? ' · in use' : ''}</small></span>
                    <span className="era-row-acts">
                      <button type="button" onClick={() => { const t = exportRoster(r.id); if (t) giveFile(t, rosterFileName(r.name)); sfx('tap') }} aria-label={`Export ${r.name}`}>EXPORT</button>
                      <button type="button" onClick={() => { setAsk(r.id); sfx('tap') }} aria-label={`Delete ${r.name}`}>DELETE</button>
                    </span>
                  </div>
                )))}
              </div>
            </>}
            {view === 'guide' && (
              <div className="era-guide">
                <p>A roster is one .json file: 4 to 40 teams in 1 or 2 conferences, and their players. Start from the template, change the names and ratings, and send the file to a friend.</p>
                <button type="button" className="ag-btn ag-btn--ghost era-key" onClick={() => { giveFile(rosterTemplate(sport), rosterFileName(`${sport} template`)); sfx('tap') }}>GET THE TEMPLATE</button>
                <p>{G.need}</p>
                <p>Ratings are a number 0 to 11 or a grade: {GRADES.join(' ')}. One left out is a C.</p>
                <dl>
                  {G.attrs.map(([pos, keys]) => <div key={pos}><dt>{pos}{G.subs[pos] && <small>sub: {G.subs[pos].join(' ')}</small>}</dt><dd>{keys.join(', ')}</dd></div>)}
                </dl>
                <p>Optional for a player: age 18 to 45, height 60 to 96 (inches), weight 140 to 400 (pounds), number 0 to 99. Team colours are written #rrggbb.</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}

// ── THE BUILD'S POOL ──────────────────────────────────────────────────
// asked once BUILD is pressed and before the build page opens: whose ratings the wheel deals (choices: poolChoices)
export function PoolSheet({ name, choices, onPick, onClose }) {
  const row = (id, label, names) => (
    <button type="button" className="era-pool-row" onClick={() => { sfx('tap'); haptic('light'); onPick(id) }}>
      <span><b>{label}</b><small>{names.join(' · ')}</small></span>
      <IconArrow size={18} />
    </button>
  )
  return (
    <ModeSheet eyebrow={`${String(name || 'Guest').toUpperCase()}'S BUILD`} title="Spin from" onClose={onClose} className="era-sheet era-pool-sheet">
      <div className="era-pool">
        {row('current', 'CURRENT PLAYERS', choices.current)}
        {row('all-time', 'ALL-TIME PLAYERS', choices.allTime)}
      </div>
    </ModeSheet>
  )
}
