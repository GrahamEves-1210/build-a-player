import { useEffect, useRef, useState } from 'react'
import './ovh-hub.css'
import { motion } from 'motion/react'
import { PATCH_NOTES } from '../../lib/whatsNew'
import { RATINGS_PATCH } from '../../data/ratings-patch'
import { SPRING_LAYOUT } from '../../lib/motion'
import { sfx } from '../../lib/juice'
import { IconClose } from './icons'
import { CLEAN, IS_APP } from '../../lib/platform'

// Patch notes (opens once after an update; the menu has it too). The words: lib/whatsNew.js.
// The Ratings tab: data/ratings-patch.js, generated from scripts/ratings, by team.
const TABS = [['notes', 'PATCH NOTES'], ['ratings', 'RATINGS UPDATE']]
// (the clean build names the sports: its filter would read both leagues' names as "PRO")
const SPORTS = [['nfl', CLEAN ? 'FOOTBALL' : 'NFL', '2026-27 season · through Week 8'], ['nba', CLEAN ? 'BASKETBALL' : 'NBA', '2026-27 season · through November 2']]
// the clean build (lib/platform.js CLEAN) leaves out the screenshots that show real players' photos or a team's marks
const CLEAN_SHOTS = /world-cup-build|bomb-it/
const shotOk = img => !!img && !(CLEAN && CLEAN_SHOTS.test(img.src))
// (a note can name a basketball team on football's screens: the clean build's filter, lib/appTerms.js, reads it as
// basketball first, then as the screen's sport)
const bothSports = t => (CLEAN && typeof globalThis.__appSafe === 'function' ? globalThis.__appSafe(t, 'basketball') : t)
const logoOf = (sport, team) => (sport === 'nba' ? `/logos/nba/${team}.png` : `/logos/${team}.png`)

function Ratings() {
  const [sport, setSport] = useState('nfl')
  const teams = RATINGS_PATCH[sport]
  const span = SPORTS.find(s => s[0] === sport)[2]
  return (
    <>
      <div className="wn-sports" role="tablist" aria-label="League">
        {SPORTS.map(([id, label]) => <button key={id} role="tab" aria-selected={sport === id} className={sport === id ? 'is-on' : ''} onClick={() => { setSport(id); sfx('tap') }}>{label}</button>)}
      </div>
      <p className="wn-span">{span}</p>
      {teams.map(t => (
        <section key={`${sport}-${t.team}`} className="wn-team">
          <h2><img src={logoOf(sport, t.team)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden' }} />{t.name}</h2>
          {t.players.map(p => (
            <div key={p.name} className="wn-player">
              <b>{p.name}</b>
              {p.changes.map(c => (
                <p key={c.attr} className="wn-change">
                  {c.attr} <span className={c.up ? 'wn-up' : 'wn-down'}>{c.from} → {c.to}</span>{c.why && <small> ({c.why.replace(/\.$/, '')})</small>}
                </p>
              ))}
            </div>
          ))}
        </section>
      ))}
    </>
  )
}

export default function AppWhatsNew({ onClose }) {
  const [tab, setTab] = useState('notes')
  const [at, setAt] = useState(0)   // which update: 0 is the newest (the date menu goes back through them)
  const N = PATCH_NOTES[at]
  const tabs = N.ratings ? TABS : TABS.slice(0, 1)
  const view = N.ratings ? tab : 'notes'
  const bodyRef = useRef(null)
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }) }, [at, tab])
  // the date, title and tabs
  const top = (
    <>
        <header className="wn-top">
          <div>
            <label className="wn-date">
              <span className="ag-eyebrow">{N.fullDate}</span>
              <select value={at} aria-label="Update date" onChange={e => { setAt(Number(e.target.value)); setTab('notes'); sfx('tap') }}>
                {PATCH_NOTES.map((p, i) => <option key={p.id} value={i}>{p.fullDate}</option>)}
              </select>
            </label>
            <h1 className="ag-h1">Patch Notes</h1>
          </div>
          <button className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
        </header>
        {tabs.length > 1 && <div className="ag-seg wn-tabs" role="tablist" aria-label="Patch notes">
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => { setTab(id); sfx('tap') }}>
              {tab === id && <motion.span layoutId="wn-tab" className="ag-seg-pill" transition={SPRING_LAYOUT} />}
              {label}
            </button>
          ))}
        </div>}
    </>
  )
  // the notes (or the ratings)
  const notes = view === 'notes' ? N.sections.map((s, i) => (
          <section key={`${N.id}-${s.name}`} className="wn-sec" data-sec={i}>
            <h2>{s.name}</h2>
            {shotOk(s.image) && <img className="wn-shot" src={s.image.src} alt={s.image.alt} width={s.image.w ?? 240} height={s.image.h ?? 409} style={s.image.w > 240 ? { width: s.image.w } : undefined} loading="lazy" />}
            <ul>{s.items.map(text => <li key={text}>{bothSports(text)}</li>)}</ul>
          </section>
        )) : <Ratings />
  // the website keeps one page that scrolls whole (the overhaul below is the phone app's only)
  if (!IS_APP) return (
    <div className="ag-screen ag-screen--read wn-screen">
      <div className="wn-wrap">
        {top}
        {notes}
      </div>
    </div>
  )
  return (
    <div className="ag-screen ag-screen--read wn-screen hub-fit">
      {/* (app overhaul 12-02) the date, title, tabs and the sections' chips stay put; the notes scroll under them */}
      <div className="wn-wrap hub-top wn-head2">
        {top}
        {view === 'notes' && N.sections.length > 2 && (
          <div className="wn-jump" role="tablist" aria-label="Sections">
            {N.sections.map((s, i) => <button key={s.name} onClick={() => { const el = bodyRef.current?.querySelector(`[data-sec="${i}"]`); if (el) bodyRef.current.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' }); sfx('tap') }}>{s.name}</button>)}
          </div>
        )}
      </div>
      <div className="wn-wrap hub-scroll wn-body2" ref={bodyRef}>
        {notes}
      </div>
    </div>
  )
}
