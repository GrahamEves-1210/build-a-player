// SIXTY FEET's menu: one screen, the two players at either end of sixty feet six inches. The screen IS the matchup.
//   The hero: SIXTY FEET over the faint diamond; the line drawn between the pitcher's rubber and home plate, ruled and
//   marked 60 FT 6 IN; him at one end (his avatar, his name, his tier and rating, his W-L and streak), the other
//   player's place at the other. The hero is the matchmaking too, every state in place:
//     open · looking (how many are looking, how long he's waited; the key becomes CANCEL) · found (the other player
//     arrives at his end; the series between the two and what the game is worth; the count to the build) · cooldown,
//     one seat, can't connect (the same key, saying why)
//   The keys: one primary. PRACTICE until he has finished a game on this device, then FIND A GAME.
//   His line, the back of a baseball card: AT THE PLATE and ON THE MOUND (only once he has played).
//   LAST GAMES (the newest with its line score open; a tap opens the box score) · THIS WEEK (the standings) · ON NOW
//   (a scoreboard line a game; a tap watches) · HOW IT PLAYS (a sheet made of the game's own pieces). Anything with
//   nothing to show isn't there.
// A wide screen: the hero, the keys and the line on the left and centre; the lists down the right.
// Purely presentational: SixtyLobby.jsx owns the state and the sockets.
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { NameTag, AvatarBadge, StreakFlame } from '../app/NameTag'
import { TierChip } from '../app/OnlineRecord'
import { IconClose, IconArrow, IconCoin } from '../app/icons'
import { sfx, haptic } from '../../lib/juice'
import { EASE_OUT } from '../../lib/motion'
import { INNINGS } from '../../lib/sixty/tune.js'
import { arsenalOf5 } from '../../lib/sixty/arsenal.js'
import { MLB_PITCHERS } from '../../data/mlb-pitchers.js'
import { ipOf, seriesWords } from '../../lib/sixtyH2H'
import { Diamond } from './diamond.jsx'
import { ZoneBoard } from './board.jsx'
import { PitchCard, whoOf } from './cards.jsx'
import { PITCH_LOOK } from './look.js'
import './sixty-turn.css'
import './sixty-menu.css'

const fmt = s => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`
const signed = n => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')
const nameOf = p => (p?.bot ? 'CPU' : p?.name || 'Guest')

// ── The line: rubber, sixty feet six inches ruled, home plate ────────────────
// (a tick every ten feet along 60.5 of them; the measure sits on the line's middle)
const TICKS = [0, 10, 20, 30, 40, 50, 60].map(ft => (ft / 60.5) * 100)
function Measure() {
  return (
    <div className="sxm-measure" aria-label="Sixty feet, six inches">
      <span className="sxm-rubber" aria-hidden="true" />
      <span className="sxm-rule" aria-hidden="true">
        {TICKS.map((x, i) => <i key={i} style={{ left: `${x}%` }} className={i === 0 ? 'is-end' : ''} />)}
        <i className="is-end" style={{ left: '100%' }} />
      </span>
      <b className="sxm-ft">60 FT 6 IN</b>
      <svg className="sxm-plate" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 3h9l7 7-7 7H2z" /></svg>
    </div>
  )
}

// one end of the line: a player (his avatar, name, tier and rating, the record under it), or the place open
function End({ p, me = false, side, rating = null, record = null, streak = 0, state = 'open', looking = null, waited = 0, onRanks }) {
  if (!p) {
    return (
      <div className={`sxm-end is-${side} is-open is-${state}`}>
        <span className="sxm-ring" aria-hidden="true">{state === 'looking' && <b>{fmt(waited)}</b>}</span>
        <span className="sxm-who">
          <b className="sxm-name is-open">{state === 'looking' ? 'LOOKING' : 'OPEN'}</b>
          {state === 'looking' && <small className="sxm-sub">{looking > 1 ? `${looking} LOOKING NOW` : 'FIRST IN LINE'}</small>}
        </span>
      </div>
    )
  }
  return (
    <motion.div className={`sxm-end is-${side}${me ? ' is-me' : ''}`} initial={me ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.34, ease: EASE_OUT }}>
      {p.bot ? <span className="sxm-cpu">CPU</span> : <AvatarBadge name={p.name} cos={me ? null : p.cos ?? null} uid={me ? null : p.uid ?? null} self={me} size={64} />}
      <span className="sxm-who">
        <b className="sxm-name">{p.bot ? 'CPU' : <NameTag name={p.name || 'Guest'} cos={me ? null : p.cos ?? null} uid={me ? null : p.uid ?? null} self={me} plate={false} link={!me} />}</b>
        {rating != null && (
          <button type="button" className="sxm-rating" onClick={onRanks} disabled={!onRanks} aria-label={`Online rating ${rating}`}>
            <TierChip rating={rating} size="sm" /><b>{rating}</b>
          </button>
        )}
        {record && <small className="sxm-sub">{record}{streak >= 3 && <StreakFlame n={streak} />}</small>}
      </span>
    </motion.div>
  )
}

// the hero: the lockup, the line and the two ends, and under the line what the found game means
function Hero({ me, line, rating, hero, onRanks }) {
  const st = hero.state
  const found = st === 'found' && hero.opp
  const rec = line ? `${line.w}-${line.l}${line.t ? `-${line.t}` : ''}${line.streak > 0 ? `, W${line.streak}` : line.streak < 0 ? `, L${-line.streak}` : ''}` : null
  return (
    <section className={`sxm-hero is-${st}`} aria-label="Sixty Feet">
      <Diamond className="sxm-ghost" />
      <h1 className="sxm-lock">Sixty Feet</h1>
      <div className="sxm-ends">
        <End p={me} me side="l" rating={rating} record={rec} streak={line?.streak ?? 0} onRanks={onRanks} />
        <End p={found ? hero.opp : null} side="r" rating={found ? hero.opp.rating ?? null : null} record={found && hero.opp.record ? hero.opp.record : null} state={st} looking={hero.looking} waited={hero.waited ?? 0} />
      </div>
      <Measure />
      {found && (
        <motion.div className="sxm-stakes" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.3, ease: EASE_OUT }}>
          <span className="sxm-series">{seriesWords(hero.series) ?? 'FIRST MEETING'}</span>
          {hero.stakes && <span className="sxm-worth"><small>WIN</small><b>{signed(hero.stakes.win)}</b><small>LOSS</small><b>{signed(hero.stakes.loss)}</b></span>}
          <span className="sxm-count"><small>BUILD IN</small><b key={hero.count}>{hero.count}</b></span>
        </motion.div>
      )}
    </section>
  )
}

// the keys: exactly one primary. what the find key says in each state
function Keys({ hero, primary: want, onFind, onCancel, onPractice, onRetry }) {
  const st = hero.state
  // (a find he can't make right now never stays the primary: PRACTICE steps up)
  const primary = st === 'cooldown' || st === 'seat' ? 'practice' : want
  if (st === 'found') return null
  if (st === 'looking') {
    return (
      <div className="sxm-keys is-one">
        <button type="button" className="ag-btn ag-btn--ghost sxm-key sxm-cancel" onClick={() => { sfx('back'); haptic('light'); onCancel?.() }}>CANCEL</button>
      </div>
    )
  }
  const findBlocked = st === 'cooldown' || st === 'seat'
  const findWord = st === 'cooldown' ? `BACK IN ${hero.cooldown ?? ''}` : st === 'seat' ? 'IN A GAME ELSEWHERE' : st === 'offline' ? 'RETRY' : 'FIND A GAME'
  const find = (
    <button key="find" type="button" className={`ag-btn sxm-key${primary === 'find' || st === 'offline' ? ' is-go' : ' ag-btn--ghost'}`} disabled={findBlocked}
      onClick={() => { sfx('tap'); haptic('medium'); (st === 'offline' ? onRetry : onFind)?.() }}>{findWord}</button>
  )
  const practice = (
    <button key="practice" type="button" className={`ag-btn sxm-key${primary === 'practice' && st !== 'offline' ? ' is-go' : ' ag-btn--ghost'}`} onClick={() => { sfx('tap'); haptic('medium'); onPractice?.() }}>PRACTICE</button>
  )
  const first = primary === 'practice' && st !== 'offline'
  return (
    <div className="sxm-keys-wrap">
      <div className="sxm-keys">{first ? [practice, find] : [find, practice]}</div>
      {st === 'cooldown' && <p className="sxm-why">{nameOf(hero.me)} left too many games early today</p>}
      {st === 'seat' && <p className="sxm-why">{nameOf(hero.me)} is already in a game on another screen</p>}
      {st === 'offline' && <p className="sxm-why">Couldn't reach the game server</p>}
    </div>
  )
}

// ── His line: the back of the card ───────────────────────────────────────────
function CardBack({ line }) {
  if (!line) return null
  const rows = [
    ['AT THE PLATE', ['G', 'AB', 'H', 'HR', 'AVG', 'READ'], line.bat],
    ['ON THE MOUND', ['G', 'IP', 'K', 'ER', 'ERA', 'FOOLED'], line.pit],
  ]
  return (
    <section className="sxm-back" aria-label="Career line">
      <h2 className="sxm-h">Career</h2>
      <div className="sxm-back-t" role="table">
        {rows.map(([label, cols, v]) => (
          <div key={label} className="sxm-back-grp" role="rowgroup">
            <div className="sxm-back-row is-head" role="row"><span role="columnheader" />{cols.map(c => <span key={c} role="columnheader">{c}</span>)}</div>
            <div className="sxm-back-row" role="row"><span className="sxm-back-lbl" role="rowheader">{label}</span>{cols.map(c => <b key={c} role="cell">{v[c]}</b>)}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

// ── The line score (a game's), as the scoreboard shows it ────────────────────
function LineScore({ g }) {
  if (!Array.isArray(g.line)) return null
  const inn = Math.max(INNINGS, ...g.line.map(l => l?.length ?? 0))
  const away = 1 - (g.home ?? 0), home = g.home ?? 0
  return (
    <div className="sxm-ls" role="table" style={{ '--inn': inn }}>
      <div className="sxm-ls-row is-head" role="row"><span />{Array.from({ length: inn }, (_, i) => <span key={i}>{i + 1}</span>)}<span className="is-r">R</span><span>H</span></div>
      {[away, home].map(seat => (
        <div key={seat} className={`sxm-ls-row${seat === g.me ? ' is-me' : ''}`} role="row">
          <span className="sxm-ls-name">{g.names?.[seat] ?? (seat === g.me ? 'Guest' : g.opp?.name ?? 'CPU')}</span>
          {Array.from({ length: inn }, (_, i) => <span key={i}>{g.line[seat]?.[i] ?? (i < (g.line[seat]?.length ?? 0) ? 0 : 'X')}</span>)}
          <b className="is-r">{g.score?.[seat] ?? 0}</b><span>{g.hits?.[seat] ?? 0}</span>
        </div>
      ))}
    </div>
  )
}

// ── LAST GAMES ───────────────────────────────────────────────────────────────
const scoreOf = g => g.mineFirst ?? [g.score?.[g.me] ?? 0, g.score?.[1 - g.me] ?? 0]
function LastGames({ games, onOpen }) {
  if (!games.length) return null
  return (
    <section className="sxm-sec" aria-label="Last games">
      <h2 className="sxm-h">Last games</h2>
      <div className="sxm-rows" role="list">
        {games.slice(0, 5).map((g, i) => {
          const s = scoreOf(g), res = g.tie ? 'T' : g.won ? 'W' : 'L'
          return (
            <div key={g.id} className="sxm-game" role="listitem">
              <button type="button" className={`sxm-row sxm-gr is-${res.toLowerCase()}`} onClick={() => { sfx('tap'); onOpen(g) }}
                aria-label={`${g.tie ? 'Tie' : g.won ? 'Win' : 'Loss'}, ${s[0]} to ${s[1]}, against ${g.opp?.name ?? 'CPU'}. Box score`}>
                <b className="sxm-gr-res">{res}</b>
                <b className="sxm-gr-score">{s[0]}-{s[1]}</b>
                <span className="sxm-gr-opp"><small>VS</small>{g.practice || !g.opp?.name ? 'CPU' : <NameTag name={g.opp.name} uid={g.opp.uid ?? null} cos={g.opp.cos ?? null} plate={false} link={false} />}</span>
                <span className="sxm-gr-tail">
                  {g.practice ? <small>PRACTICE</small> : g.delta != null ? <b className={g.delta < 0 ? 'is-down' : ''}>{signed(g.delta)}</b> : null}
                  {g.series && <small>{g.series.w}-{g.series.l}</small>}
                </span>
                <IconArrow size={13} className="sxm-go" />
              </button>
              {i === 0 && <LineScore g={g} />}
            </div>
          )
        })}
      </div>
    </section>
  )
}

// ── THIS WEEK: the standings ─────────────────────────────────────────────────
function ThisWeek({ week, uid, left }) {
  if (!week?.rows?.length) return null
  const top = week.rows.slice(0, 5)
  const at = uid ? week.rows.findIndex(r => r.uid === uid) : -1
  const row = (r, place, me) => (
    <div key={`${r.uid}:${place}`} className={`sxm-st-row${me ? ' is-me' : ''}`} role="row">
      <b className="sxm-st-rank">{place}</b>
      <span className="sxm-st-name"><NameTag name={r.name} uid={r.uid} self={me} plate={false} /></span>
      <span className="sxm-st-wl">{r.w != null ? `${r.w}-${r.l ?? 0}` : `${r.games} G`}</span>
      <b className={`sxm-st-gain${r.gain < 0 ? ' is-down' : ''}`}>{signed(r.gain)}</b>
      <span className="sxm-st-coin">{r.coins ? <><IconCoin size={13} />{r.coins.toLocaleString('en-US')}</> : null}</span>
    </div>
  )
  return (
    <section className="sxm-sec" aria-label="This week">
      <h2 className="sxm-h">This week<small>{left}</small></h2>
      <div className="sxm-st" role="table">
        <div className="sxm-st-row is-head" role="row"><span /><span>NAME</span><span>W-L</span><span>RATING</span><span /></div>
        {top.map((r, i) => row(r, i + 1, r.uid === uid))}
        {at >= top.length && row(week.rows[at], at + 1, true)}
      </div>
    </section>
  )
}

// ── ON NOW: a scoreboard line a game ─────────────────────────────────────────
function OnNow({ list, onWatch }) {
  if (!list?.length) return null
  return (
    <section className="sxm-sec" aria-label="On now">
      <h2 className="sxm-h">On now</h2>
      <div className="sxm-rows" role="list">
        {list.slice(0, 4).map(g => {
          const sc = g.score ?? [0, 0]
          return (
            <button key={g.code} type="button" role="listitem" className="sxm-row sxm-on" onClick={() => { sfx('tap'); onWatch?.(g) }} disabled={!onWatch}
              aria-label={`${g.players?.[0]?.name ?? 'Guest'} ${sc[0]}, ${g.players?.[1]?.name ?? 'Guest'} ${sc[1]}. Watch`}>
              <b className="sxm-on-inn">{g.inning ? `${g.half ? 'BOT' : 'TOP'} ${g.inning}` : 'LIVE'}</b>
              <span className="sxm-on-side"><NameTag name={g.players?.[0]?.name || 'Guest'} uid={g.players?.[0]?.uid ?? null} plate={false} link={false} /><b>{sc[0]}</b></span>
              <span className="sxm-on-side"><NameTag name={g.players?.[1]?.name || 'Guest'} uid={g.players?.[1]?.uid ?? null} plate={false} link={false} /><b>{sc[1]}</b></span>
              <span className="sxm-on-watch">WATCH</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

// ── A sheet over the menu (the box score, how it plays) ──────────────────────
export function Sheet({ title, onClose, children, className = '' }) {
  return createPortal(
    <motion.div className="sxm-sheet" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div className={`sxm-sheet-in ${className}`} role="dialog" aria-label={title} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.28, ease: EASE_OUT }}>
        <div className="sxm-sheet-head">
          <h3>{title}</h3>
          <button type="button" className="sxm-x" onClick={() => { sfx('back'); onClose() }} aria-label="Close"><IconClose size={16} /></button>
        </div>
        {children}
      </motion.div>
    </motion.div>,
    document.body,
  )
}

// a game's box score: the line score, then each player's batting and pitching line
function BoxScore({ g, onClose }) {
  const s = scoreOf(g), me = g.me ?? 0
  const name = seat => g.names?.[seat] ?? (seat === me ? 'Guest' : g.opp?.name ?? 'CPU')
  const read = L => (L?.g ? `${L.gp ?? 0}/${L.g}` : '–')
  return (
    <Sheet title={`${g.tie ? 'T' : g.won ? 'W' : 'L'} ${s[0]}-${s[1]}${g.practice ? ', PRACTICE' : ''}`} onClose={onClose} className="sxm-box">
      {Array.isArray(g.line) ? <LineScore g={g} /> : <p className="sxm-why">The line score of this game is on the device that played it</p>}
      {g.lines && (
        <>
          <div className="sxm-bt" role="table" style={{ '--cols': 7 }}>
            <div className="sxm-bt-row is-head" role="row"><span>BATTING</span>{['AB', 'H', 'HR', 'RBI', 'BB', 'K', 'READ'].map(h => <span key={h}>{h}</span>)}</div>
            {[me, 1 - me].map(seat => { const x = g.lines[seat]?.bat ?? {}; return (
              <div key={seat} className={`sxm-bt-row${seat === me ? ' is-me' : ''}`} role="row"><span className="sxm-bt-name">{name(seat)}</span>{[x.ab, x.h, x.hr, x.rbi, x.bb, x.k].map((c, i) => <b key={i}>{c ?? 0}</b>)}<b>{read(x)}</b></div>
            ) })}
          </div>
          <div className="sxm-bt" role="table" style={{ '--cols': 7 }}>
            <div className="sxm-bt-row is-head" role="row"><span>PITCHING</span>{['IP', 'H', 'R', 'ER', 'BB', 'K', 'PC'].map(h => <span key={h}>{h}</span>)}</div>
            {[me, 1 - me].map(seat => { const x = g.lines[seat]?.pit ?? {}; return (
              <div key={seat} className={`sxm-bt-row${seat === me ? ' is-me' : ''}`} role="row"><span className="sxm-bt-name">{name(seat)}</span>{[ipOf(x.outs), x.h, x.r, x.er ?? x.r, x.bb, x.k, x.pitches].map((c, i) => <b key={i}>{c ?? 0}</b>)}</div>
            ) })}
          </div>
        </>
      )}
    </Sheet>
  )
}

// HOW IT PLAYS: the game's own pieces. The zone with a real pitcher's best slider low and away on it, the hitter's card
// on the same spot (he sat on it), and the few words of each side's job. The pitcher is picked from the data by code
const BEST_SL = (() => {
  const p = [...MLB_PITCHERS].filter(x => x.attrs?.slider != null).sort((a, b) => (b.attrs.slider - a.attrs.slider) || (b.attrs.velocity - a.attrs.velocity) || a.name.localeCompare(b.name))[0]
  return p ?? null
})()
function HowBody() {
  const p = BEST_SL
  const who = p ? whoOf({ qbFull: p.name, team: p.team, espn: p.espn }) : null
  const mph = p ? Math.round(arsenalOf5(p.attrs, p.throws).SL?.mph ?? 86) : 86
  const card = <PitchCard t="SL" mph={mph} grade={p?.attrs?.slider ?? 9} who={who} />
  const reveal = { pit: { cell: 'c8', node: card, who: 'THE PITCH' }, bat: { cell: 'c8', node: <PitchCard t="SL" mph={mph} grade={p?.attrs?.slider ?? 9} who={who} />, who: 'THE READ' }, read: { type: true, spot: true }, readWho: 'SAT ON IT' }
  const say = [
    ['THE PITCHER', 'Plays a pitch card on a spot of the zone, or off the plate.'],
    ['THE HITTER', 'Plays the pitch he expects on the spot he looks at. Or takes, or swings away.'],
    ['THE FLIP', 'Both cards turn over. Sat on it: he squares it up. Fooled: he swings through it, or lets a strike go by.'],
    ['THE GAME', `${INNINGS} innings. Each player brings a batter and a pitcher, bats a half and pitches a half.`],
  ]
  return (
    <>
      <div className="sxm-how-board"><ZoneBoard hand={1} bats="BATS RIGHT" reveal={reveal} /></div>
      <dl className="sxm-how-say">
        {say.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <p className="sxm-how-legend">{['FB', 'SL', 'CB', 'CH', 'CT'].map(t => <span key={t} style={{ '--pc': PITCH_LOOK[t].col }}><i />{PITCH_LOOK[t].name}</span>)}</p>
    </>
  )
}
const HowItPlays = ({ onClose }) => <Sheet title="How it plays" onClose={onClose} className="sxm-how"><HowBody /></Sheet>

// ── The screen ───────────────────────────────────────────────────────────────
//   me: { name, uid, cos, self } · rating · line (sixtyH2H lineOf) · hero: { state, me, looking, waited, opp: { name,
//   uid, cos, rating, record }, series, stakes: { win, loss }, count, cooldown } · primary: 'practice' | 'find'
//   games (LAST GAMES) · week ({ rows }) · weekLeft · live (ON NOW) · the actions
export default function SixtyMenu({ me, rating, line, hero, primary, games = [], week = null, weekLeft = '', live = [], onFind, onCancel, onPractice, onRetry, onWatch, onRanks, onBack }) {
  const [box, setBox] = useState(null)
  const [how, setHow] = useState(false)
  const h = useMemo(() => ({ ...hero, me }), [hero, me])
  return (
    <div className={`ag-screen sxm${line ? ' has-line' : ''}`}>
      <button type="button" className="sxm-x sxm-back" onClick={() => { sfx('back'); onBack?.() }} aria-label="Baseball home"><IconClose size={18} /></button>
      <div className="sxm-grid">
        <div className="sxm-main">
          <Hero me={me} line={line} rating={rating} hero={h} onRanks={onRanks} />
          <Keys hero={h} primary={primary} onFind={onFind} onCancel={onCancel} onPractice={onPractice} onRetry={onRetry} />
          <CardBack line={line} />
        </div>
        <div className="sxm-side">
          <LastGames games={games} onOpen={setBox} />
          <ThisWeek week={week} uid={me.uid} left={weekLeft} />
          <OnNow list={live} onWatch={onWatch} />
          <button type="button" className={`sxm-row sxm-howrow${games.length ? '' : ' has-open'}`} onClick={() => { sfx('tap'); setHow(true) }}><b>How it plays</b><IconArrow size={14} className="sxm-go" /></button>
          {/* (a wide screen before his first game: the how-to laid open in the column, where the lists will be) */}
          {!games.length && <section className="sxm-how-open" aria-label="How it plays"><h2 className="sxm-h">How it plays</h2><HowBody /></section>}
        </div>
      </div>
      {box && <BoxScore g={box} onClose={() => setBox(null)} />}
      {how && <HowItPlays onClose={() => setHow(false)} />}
    </div>
  )
}
