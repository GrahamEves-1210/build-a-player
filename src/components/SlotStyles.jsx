// Three trial looks for the build figure's trait slots (owner 12-15: "try 3 new thorough red block ideas").
// Dev only, for comparing: localStorage.bap_slot_style = 'a' | 'b' | 'c', read once at load. Production (and dev
// with nothing set) keeps today's cards (Silhouette.jsx CZCard). Everything here is scoped under .slots-a/-b/-c on
// the figure's .sil-wrap (slot-styles.css).
//   A  Broadcast graphic: a TV lower-third
//   B  Collectible tab: a mini trading card, its frame metal set by the grade tier; empty is the card back
//   C  Scouting readout: a sports-tech HUD with the grade, the name and the scout's word for the trait
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import QBAvatar from './QBAvatar'
import { spectrumColor } from '../lib/gradeColors'
import { valToGrade } from '../utils/simulation'

if (import.meta.env.DEV) import('./slot-styles.css')

export const SLOT_STYLE = (() => {
  if (!import.meta.env.DEV) return null
  try { const s = localStorage.getItem('bap_slot_style'); return s === 'a' || s === 'b' || s === 'c' ? s : null } catch { return null }
})()

// the spin's grades switch (SpinScreen.jsx gradesHiddenNow / setGradesHidden: 'bap-hide-grades' + 'bap:grades')
function useGradesHidden() {
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('bap-hide-grades') === 'true' } catch { return false } })
  useEffect(() => { const on = e => setHidden(!!e.detail); window.addEventListener('bap:grades', on); return () => window.removeEventListener('bap:grades', on) }, [])
  return hidden
}

// The tier a grade's card frame is struck in (B): F to C+ bronze, B- to B+ silver, A- to A+ gold, S legend
export const tierOf = v => { const r = Math.round(v ?? 0); return r >= 11 ? 'legend' : r >= 8 ? 'gold' : r >= 5 ? 'silver' : 'bronze' }

// The scout's word for a trait (C), read off the trait's label (the label is what the sport shows; a few labels
// mean something else in another sport, so those are keyed by sport first)
const SCOUT_BY_SPORT = {
  basketball: {
    Size: 'Frame', Speed: 'End-to-end speed', Strength: 'Plays through contact', Playmaking: 'Shot creation',
    Passing: 'Court vision', Finishing: 'Touch at the rim', Blocking: 'Shot blocking',
  },
  soccer: { Size: 'Physical presence', Passing: 'Link-up play', Finishing: 'Clinical finish' },
  k: { Power: 'Leg strength', Accuracy: 'Holds his line', Clutch: 'Late-game nerve' },
}
const SCOUT = {
  Arm: 'Arm talent', Legs: 'Escapability', Size: 'Frame', 'Pre-Snap': 'Pre-snap ID', Leadership: 'Command',
  'Post-Snap': 'Reads the field', Playmaking: 'Off-script', Accuracy: 'Ball placement', 'Pocket Presence': 'Pocket feel',
  'Long Speed': 'Breakaway speed', Burst: 'First-step burst', Strength: 'Play strength', Hands: 'Natural hands',
  'Contact Balance': 'Runs through contact', Elusiveness: 'Makes men miss', Carrying: 'Ball security', Vision: 'Run vision',
  Agility: 'Change of direction', 'Body Control': 'Body control', Blocking: 'Willing blocker', Vertical: 'High-points it',
  'Route Running': 'Route craft', Release: 'Beats press', 'Awareness/Grit': 'Toughness', 'After Catch': 'YAC ability',
  Speed: 'Top-end speed', Fluidity: 'Fluid hips', Press: 'Jams at the line', 'Ball Skills': 'Ball skills',
  'Zone IQ': 'Zone eyes', 'Man Coverage': 'Sticks in man', 'Play Recognition': 'Diagnoses fast', 'Run Support': 'Fills the alley',
  'Get Off': 'First step', Bend: 'Bends the edge', 'Power Moves': 'Power rush', 'Finesse Moves': 'Hand counters',
  'Block Shed': 'Sheds blocks', Range: 'Sideline range', Power: 'Pop on contact', Tackling: 'Wraps up',
  'Zone Instincts': 'Zone instincts', 'Pass Rush': 'Blitz timing', Length: 'Arm length', Anchor: 'Anchors down',
  'Pass Pro': 'Pass sets', 'Run Block': 'Drive blocking', Mobility: 'Moves in space', 'Blitz Pickup': 'Picks up blitz',
  Discipline: 'Clean technique', Pancake: 'Finishes blocks',
  'Jump Shot': 'Shot-making', Handles: 'Tight handle', Bounce: 'Vertical lift', 'Height/Length': 'Length',
  'Perimeter Defense': 'Point-of-attack D', 'Interior Defense': 'Rim protection', Athleticism: 'Explosiveness',
  Rebounding: 'Glass work', 'Basketball IQ': 'Feel for the game', 'Leadership/Clutch': 'Closer',
  Pace: 'Pace in behind', 'Shot Power': 'Strikes it clean', Dribbling: 'Close control', Positioning: 'Box movement',
  Heading: 'Aerial threat', Composure: 'Composure',
}
const scoutWord = (label, sport) => SCOUT_BY_SPORT[sport]?.[label] ?? SCOUT[label] ?? label

// a surname sized to fill its box (like CZName), between min and max px
function FitName({ full, max = 30, min = 7, className = '' }) {
  const words = (full ?? '').split(' ')
  const first = words[0], last = words.slice(1).join(' ') || first
  const boxRef = useRef(null), lastRef = useRef(null)
  useLayoutEffect(() => {
    const box = boxRef.current, ln = lastRef.current
    if (!box || !ln) return
    const fit = () => {
      const w = box.clientWidth
      if (w <= 0) return
      let fs = max
      box.style.setProperty('--fit', `${fs}px`)
      for (let i = 0; i < 40 && ln.scrollWidth > w + 0.5 && fs > min; i++) { fs *= 0.94; box.style.setProperty('--fit', `${fs}px`) }
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  }, [full, max, min])
  return (
    <span ref={boxRef} className={`sl-name ${className}`}>
      {last !== first && <span className="sl-first">{first}</span>}
      <span ref={lastRef} className="sl-last">{last}</span>
    </span>
  )
}

// the emblem on a card back (B): the sport's ball in a shield, the series mark every card of the set carries
const BALL = {
  football: <g><ellipse cx="20" cy="22" rx="11" ry="7" transform="rotate(-35 20 22)" /><path className="slb-seam" d="M16 25.5 L24 18.5 M17.6 20.9 l1.6 1.8 M19.6 19.2 l1.6 1.8 M21.6 17.5 l1.6 1.8" /></g>,
  basketball: <g><circle cx="20" cy="22" r="10" /><path className="slb-seam" d="M10 22 H30 M20 12 V32 M13 15 C17 19 17 25 13 29 M27 15 C23 19 23 25 27 29" /></g>,
  soccer: <g><circle cx="20" cy="22" r="10" /><path className="slb-seam slb-seam--fill" d="M20 17.5 L24.3 20.6 L22.7 25.6 H17.3 L15.7 20.6 Z" /><path className="slb-seam" d="M20 17.5 V12 M24.3 20.6 L29.5 19 M22.7 25.6 L26 30 M17.3 25.6 L14 30 M15.7 20.6 L10.5 19" /></g>,
}
function Emblem({ sport }) {
  return (
    <span className="slb-emblem" aria-hidden="true">
      <svg viewBox="0 0 40 46" className="slb-shield">
        <path d="M20 1.5 L37.5 8 V24 C37.5 34 29.5 41 20 44.5 C10.5 41 2.5 34 2.5 24 V8 Z" />
        <path className="slb-shield-in" d="M20 6 L33.5 11 V24 C33.5 31.6 27.6 37 20 40 C12.4 37 6.5 31.6 6.5 24 V11 Z" />
        <g className="slb-ball">{BALL[sport] ?? BALL[sport === 'k' ? 'football' : 'basketball']}</g>
      </svg>
    </span>
  )
}

export function SlotCard({ style, zone, cardY, cardStyle, build, activeDrag, hidden, invisible, isMobile, attrMap, logoDir, league, sport }) {
  const meta = attrMap[zone.type] ?? { label: zone.type }
  const data = build[zone.type]
  const filled = !!data
  const target = !filled && activeDrag?.type === zone.type
  const gradesHidden = useGradesHidden()
  const v = data?.val ?? data?.value
  const hasGrade = filled && typeof v === 'number' && !gradesHidden
  const g = hasGrade ? valToGrade(v) : null
  const gc = hasGrade ? spectrumColor(v) : null
  const tier = hasGrade ? tierOf(v) : 'steel'
  const num = data && data.number != null && data.number !== '' ? data.number : null
  const avatar = filled && (
    // (in a plain wrapper: the app's art pass, lib/appArt.js, strips the backdrop off any clipped box about the
    // picture's size, which would take the team's colour off the block behind it)
    <span className="sl-av"><QBAvatar photo={data.photo} team={data.team} who={league ? data : null} league={league} size={isMobile ? 30 : 52} logoDir={logoDir} /></span>
  )
  const cls = ['cz-card', 'sl-card', `cz-${zone.side}`, `cz-type-${zone.type}`, filled && 'cz-filled sl-filled', target && 'sl-target', hidden && 'cz-hidden', invisible && 'cz-invisible', style === 'b' && `slb-tier-${tier}`].filter(Boolean).join(' ')
  const vars = { top: `${cardY ?? 50}%`, ...cardStyle, ...(gc ? { '--sl-g': gc } : null), ...(data?.teamColor ? { '--sl-team': data.teamColor } : null), ...(data?.teamColor2 ? { '--sl-team2': data.teamColor2 } : null) }

  if (style === 'a') return (
    <div className={cls} style={vars}>
      <div className="sla-label"><span>{meta.label}</span></div>
      <div className="sla-plate">
        <div className="sla-team">
          {filled ? <>{avatar}{data.team && <span className="sla-abbr">{data.team}</span>}{num != null && <span className="sla-num">{num}</span>}</> : <span className="sla-team-empty" />}
        </div>
        <div className="sla-body">
          {filled ? <FitName full={data.qbFull} max={isMobile ? 18 : 30} className="sla-name" /> : <span className="sla-open">{target ? 'Drop here' : 'Open'}</span>}
        </div>
        <div className={`sla-grade${hasGrade ? '' : ' sla-grade--off'}`}>{g ?? (filled ? '' : '–')}</div>
      </div>
    </div>
  )

  if (style === 'b') return (
    <div className={cls} style={vars}>
      {/* the card turns face up once, when it fills (a new key remounts the flip, which plays its turn once) */}
      <div className={`slb-flip${filled ? ' slb-flip--up' : ''}`} key={filled ? `up-${data.qbFull}` : 'down'}>
        {filled && (
          <div className="slb-face">
            <div className="slb-art">{avatar}{num != null && <span className="slb-num">{num}</span>}</div>
            <div className="slb-info">
              <span className="slb-trait">{meta.label}</span>
              <FitName full={data.qbFull} max={isMobile ? 16 : 26} className="slb-name" />
            </div>
          </div>
        )}
        <div className="slb-back">
          <Emblem sport={sport === 'k' ? 'football' : sport} />
          <span className="slb-back-label">{meta.label}</span>
        </div>
      </div>
      {hasGrade && <span className="slb-grade"><span>{g}</span></span>}
    </div>
  )

  return (
    <div className={cls} style={vars}>
      <span className="slc-tick slc-tl" /><span className="slc-tick slc-tr" /><span className="slc-tick slc-bl" /><span className="slc-tick slc-br" />
      <div className="slc-head"><span className="slc-label">{meta.label}</span>{filled && data.team && <span className="slc-team">{data.team}{num != null ? ` #${num}` : ''}</span>}</div>
      <div className="slc-body">
        <span className={`slc-grade${hasGrade ? '' : ' slc-grade--off'}`}>{g ?? (target ? '+' : '--')}</span>
        <div className="slc-read">
          {filled ? <FitName full={data.qbFull} max={isMobile ? 15 : 24} className="slc-name" /> : <span className="slc-none">{target ? 'Drop to scout' : 'Not scouted'}</span>}
          <span className="slc-word">{scoutWord(meta.label, sport)}</span>
        </div>
      </div>
    </div>
  )
}

// the line's colours per look (the sport's own colour stays: owner 12-15)
export const SPORT_LINE = { football: '#e8192c', basketball: '#f97316', soccer: '#f4f4f5', baseball: '#c8102e' }
