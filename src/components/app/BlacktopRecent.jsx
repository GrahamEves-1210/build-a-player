// RECENT GAMES on the Blacktop hub: his last games, newest first, a bar a game like a match history: the result,
// the game, online or against the CPU, the score (his side first), and his line. Tap a bar for that game's full box
// score (btlive/BtBox.jsx, the final's own). The games are kept by lib/btHistory.js.
import { useState } from 'react'
import { useBtRecent, boxSetupOf } from '../../lib/btHistory'
import { BtBox } from '../btlive/BtBox'
import { MODES } from '../../lib/btlive/modes.js'
import BlacktopSheet from './BlacktopSheet'
import { IconArrow } from './icons'
import { sfx } from '../../lib/juice'

const SHOW = 5
const LEVEL_LABEL = { rookie: 'ROOKIE', pro: 'PRO', allstar: 'ALL-STAR', legend: 'LEGEND' }
const tagOf = m => (m === 'koth' ? 'KOTH' : MODES[m]?.label ?? String(m).toUpperCase())
const ago = at => {
  const m = Math.max(0, Math.floor((Date.now() - at) / 60000))
  if (m < 1) return 'JUST NOW'
  if (m < 60) return `${m}M AGO`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}H AGO`
  const d = Math.floor(h / 24)
  return d < 7 ? `${d}D AGO` : new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()
}
// the game as he reads it: his side, the other side(s), the score with his first
function readGame(g) {
  const koth = g.mode === 'koth'
  const myTeam = g.teamOf[g.me] ?? 0
  const men = g.teamOf.map((t, i) => ({ i, t, label: g.labels[i] || 'CPU' }))
  const mates = men.filter(m => m.t === myTeam && m.i !== g.me)
  const opps = men.filter(m => m.t !== myTeam)
  const score = koth
    ? g.teamOf.map((_, i) => ({ v: g.score[i] ?? g.stats[i]?.pts ?? 0, me: i === g.me })).sort((a, b) => b.v - a.v)
    : [{ v: g.score[myTeam] ?? 0, me: true }, { v: g.score[1 - myTeam] ?? 0, me: false }]
  const order = koth ? g.teamOf.map((_, i) => i).sort((a, b) => (g.score[b] ?? 0) - (g.score[a] ?? 0)) : [myTeam, 1 - myTeam]
  return { koth, mates, opps, score, order, line: g.stats[g.me] }
}
const who = g => (g.online ? 'ONLINE' : `CPU${g.level && LEVEL_LABEL[g.level] ? ` · ${LEVEL_LABEL[g.level]}` : ''}`)

function Line({ x }) {
  if (!x) return <span className="btr-line"><span><b>-</b></span></span>
  const cells = [['PTS', x.pts], ['REB', x.reb], ['AST', x.ast], ['STL', x.stl], ['BLK', x.blk], ['FG', `${x.fgm}/${x.fga}`]]
  return <span className="btr-line">{cells.map(([k, v]) => <span key={k}><b>{v}</b><small>{k}</small></span>)}</span>
}

function Bar({ g, onOpen }) {
  const r = readGame(g)
  const vs = r.mates.length ? `WITH ${r.mates.map(m => m.label).join(' & ')}` : `VS ${r.opps.map(m => m.label).join(' & ')}`
  return (
    <button className={`btr-bar${g.won ? ' is-w' : ' is-l'}`} role="listitem" onClick={() => { sfx('tap'); onOpen(g) }}
      aria-label={`${g.won ? 'Win' : 'Loss'}, ${tagOf(g.mode)}, ${r.score.map(s => s.v).join(' to ')}. Box score`}>
      <b className="btr-res">{g.won ? 'W' : 'L'}</b>
      <span className="btr-mid">
        <span className="btr-top">
          <b className="btr-mode">{tagOf(g.mode)}</b>
          <span className={`btr-kind${g.online ? ' is-online' : ''}`}>{who(g)}</span>
          <span className="btr-vs">{vs}</span>
        </span>
        <Line x={r.line} />
      </span>
      <span className="btr-end">
        <span className="btr-score">{r.score.map((s, i) => <span key={i}>{i > 0 && <i>-</i>}<b className={s.me ? 'is-me' : ''}>{s.v}</b></span>)}</span>
        <small>{ago(g.at)}</small>
      </span>
      <IconArrow size={13} className="btr-go" />
    </button>
  )
}

function BoxSheet({ g, onClose }) {
  const r = readGame(g)
  const setup = boxSetupOf(g)
  const title = `${g.won ? 'W' : 'L'} ${r.score.map(s => s.v).join('-')}`
  return (
    <BlacktopSheet label="Box score" title={title} onClose={onClose} className="btr-sheet">
      <div className="btr-sheet-meta">
        <b>{MODES[g.mode]?.label ?? tagOf(g.mode)}</b>
        <span className={`btr-kind${g.online ? ' is-online' : ''}`}>{who(g)}</span>
        <span>{ago(g.at)}</span>
      </div>
      <BtBox setup={setup} stats={g.stats} order={r.order} title="BOX SCORE" />
    </BlacktopSheet>
  )
}

export default function BlacktopRecent() {
  const games = useBtRecent()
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
      {open && <BoxSheet g={open} onClose={() => setOpen(null)} />}
    </section>
  )
}
