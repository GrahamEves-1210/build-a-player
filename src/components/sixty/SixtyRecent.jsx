// RECENT GAMES on the Sixty Feet hub: his last games, newest first, a bar a game like Blacktop's match history
// (app/BlacktopRecent.jsx): the result, online or practice, who against, the score (his runs first) and his line (H-AB,
// HR, K thrown). Tap a bar for that game's line score and both lines. The games: lib/sixtyH2H.js (this device's, with
// his booked games from sixty_games laid in).
import { useState } from 'react'
import { useSixtyRecent } from '../../lib/sixtyH2H'
import { useProgress } from '../../lib/progress'
import BlacktopSheet from '../app/BlacktopSheet'
import { IconArrow } from '../app/icons'
import { sfx } from '../../lib/juice'

const SHOW = 5
const ago = at => {
  const m = Math.max(0, Math.floor((Date.now() - at) / 60000))
  if (m < 1) return 'JUST NOW'
  if (m < 60) return `${m}M AGO`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}H AGO`
  const d = Math.floor(h / 24)
  return d < 7 ? `${d}D AGO` : new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()
}
const resOf = g => (g.tie ? 'T' : g.won ? 'W' : 'L')
const scoreOf = g => g.mineFirst ?? [g.score?.[g.me] ?? 0, g.score?.[1 - g.me] ?? 0]

function Line({ g }) {
  const b = g.bat, p = g.pit
  if (!b && !p) return <span className="btr-line"><span><b>{g.ended === 'forfeit' ? 'FORFEIT' : 'BOOKED'}</b></span></span>
  const cells = [['H-AB', `${b?.h ?? 0}-${b?.ab ?? 0}`], ['HR', b?.hr ?? 0], ['RBI', b?.rbi ?? 0], ['K', p?.k ?? 0], ['IP', p ? `${Math.floor(p.outs / 3)}.${p.outs % 3}` : '0.0']]
  return <span className="btr-line">{cells.map(([k, v]) => <span key={k}><b>{v}</b><small>{k}</small></span>)}</span>
}

function Bar({ g, onOpen }) {
  const s = scoreOf(g)
  return (
    <button className={`btr-bar${g.won ? ' is-w' : ' is-l'}`} role="listitem" onClick={() => { sfx('tap'); onOpen(g) }}
      aria-label={`${g.tie ? 'Tie' : g.won ? 'Win' : 'Loss'} against ${g.opp?.name ?? 'CPU'}, ${s[0]} to ${s[1]}. Line score`}>
      <b className="btr-res">{resOf(g)}</b>
      <span className="btr-mid">
        <span className="btr-top">
          <b className="btr-mode">{g.practice ? 'PRACTICE' : 'DUEL'}</b>
          {g.online && <span className="btr-kind is-online">ONLINE</span>}
          <span className="btr-vs">VS {g.opp?.name ?? 'CPU'}</span>
        </span>
        <Line g={g} />
      </span>
      <span className="btr-end">
        <span className="btr-score"><b className="is-me">{s[0]}</b><i>-</i><b>{s[1]}</b></span>
        <small>{ago(g.at)}</small>
      </span>
      <IconArrow size={13} className="btr-go" />
    </button>
  )
}

// one game's line score and both lines (a booked game read from the server carries its own line and box)
function GameSheet({ g, onClose }) {
  const s = scoreOf(g)
  const line = Array.isArray(g.line) ? g.line : null
  const me = g.me ?? 0
  const names = g.names ?? [null, null]
  const rows = line ? [me, 1 - me].map(seat => ({ seat, runs: line[seat] ?? [] })) : []
  const inn = line ? Math.max(...line.map(l => l?.length ?? 0)) : 0
  return (
    <BlacktopSheet label="Line score" title={`${resOf(g)} ${s[0]}-${s[1]}`} onClose={onClose} className="btr-sheet sxr-sheet">
      <div className="btr-sheet-meta">
        <b>{g.practice ? 'PRACTICE' : 'SIXTY FEET'}</b>
        <span className={`btr-kind${g.online ? ' is-online' : ''}`}>{g.online ? 'ONLINE' : 'CPU'}</span>
        <span>{ago(g.at)}</span>
      </div>
      {line && (
        <div className="sxr-line-t" role="table" style={{ '--inn': inn }}>
          <div className="sxr-line-row is-head" role="row"><span />{Array.from({ length: inn }, (_, i) => <span key={i}>{i + 1}</span>)}<span className="is-tot">R</span></div>
          {rows.map(r => (
            <div key={r.seat} className={`sxr-line-row${r.seat === me ? ' is-me' : ''}`} role="row">
              <span className="sxr-line-name">{names[r.seat] ?? (r.seat === me ? 'Guest' : g.opp?.name ?? 'CPU')}</span>
              {Array.from({ length: inn }, (_, i) => <span key={i}>{r.runs[i] ?? 'X'}</span>)}
              <b className="is-tot">{r.seat === me ? s[0] : s[1]}</b>
            </div>
          ))}
        </div>
      )}
      {g.lines && (
        <div className="sxr-bt" role="table" style={{ '--cols': 6 }}>
          <div className="sxr-bt-row is-head" role="row"><span />{['H-AB', 'HR', 'RBI', 'K', 'BB', 'IP'].map(h => <span key={h}>{h}</span>)}</div>
          {[me, 1 - me].map(seat => {
            const b = g.lines[seat]?.bat ?? {}, p = g.lines[seat]?.pit ?? {}
            return (
              <div key={seat} className={`sxr-bt-row${seat === me ? ' is-me' : ''}`} role="row">
                <span className="sxr-bt-name">{names[seat] ?? (seat === me ? 'Guest' : g.opp?.name ?? 'CPU')}</span>
                <span>{b.h ?? 0}-{b.ab ?? 0}</span><span>{b.hr ?? 0}</span><span>{b.rbi ?? 0}</span><span>{p.k ?? 0}</span><span>{p.bb ?? 0}</span><span>{Math.floor((p.outs ?? 0) / 3)}.{(p.outs ?? 0) % 3}</span>
              </div>
            )
          })}
        </div>
      )}
    </BlacktopSheet>
  )
}

export default function SixtyRecent() {
  const uid = useProgress().user?.id ?? null
  const games = useSixtyRecent(uid)
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState(null)
  const shown = all ? games : games.slice(0, SHOW)
  return (
    <section className="btr" aria-label="Recent games">
      <div className="btl-sec"><span className="btl-sec-title">RECENT GAMES</span>{games.length > 0 && <b>{games.length}</b>}</div>
      {games.length === 0
        ? <p className="btr-empty"><b>NO GAMES YET</b><span>THE LAST 10 SHOW UP HERE</span></p>
        : <div className="btr-list" role="list">{shown.map(g => <Bar key={g.id} g={g} onOpen={setOpen} />)}</div>}
      {games.length > SHOW && <button className="btl-more" onClick={() => { sfx('tap'); setAll(v => !v) }}>{all ? 'SHOW FEWER' : `SHOW ALL ${games.length}`}</button>}
      {open && <GameSheet g={open} onClose={() => setOpen(null)} />}
    </section>
  )
}
