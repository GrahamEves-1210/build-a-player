import { useEffect, useMemo, useRef, useState } from 'react'
import { TEAMS as NFL_T } from '../../data/nfl-teams'
import { NBA_TEAMS as NBA_T } from '../../data/nba-teams'
import { whenStill } from '../../lib/userScroll'
import { createPortal } from 'react-dom'
import { GAME_LINE, setMomentsOff } from '../../lib/seasonDirector'
import { saveStop, savePos } from '../../lib/seasonLive'
import { leaderBoard } from '../../lib/seasonFacts'
import { sfx, haptic, victory, titleConfetti } from '../../lib/juice'
import { IconArrow, IconStar, IconFlame } from './icons'
import { AwardCard, statPairs } from '../sim/SimKit'
import { TrophyArt, TrophyDefs } from './TrophyArt'
import { NameTag } from './NameTag'
import { appSafe } from '../../lib/appTerms'
import { CLEAN, IS_APP } from '../../lib/platform'

// Season reveal, the app version: the moment card the season pauses on, the
// matchup card for the game just played, the season pulse, the wire of
// headlines, milestones, league leaders, a stretch card for the 82-game year,
// and the season story on the final report.

// a team's full name by its code (the left side: the team object carries only the code), named the way the right side is
const FULL = { nfl: Object.fromEntries(NFL_T.map(t => [t.short, t.name])), bucket: Object.fromEntries(NBA_T.map(t => [t.short, t.name])) }   // (by sport: WAS is the Commanders in football, the Wizards in basketball)
// (a club of another era keeps its full name in the app, where a bare nickname is read as today's club: lib/era.js isEraClub)
const isEraClubName = name => !!globalThis.__eraClubs && [...(globalThis.__eraClubs.nfl ?? []), ...(globalThis.__eraClubs.nba ?? [])].some(([place, club]) => `${place} ${club}` === name)
const nick = opp => (globalThis.__appSafe && isEraClubName(opp) ? opp : (opp || '').split(' ').slice(-1)[0])
// the score row's place, the way the clean build shows it, with the three long ones in their everyday short form
// (badge over name on a phone: twelve letters don't fit a third of the card; polish 12-02)
const LONG = { INDIANAPOLIS: 'Indy', PHILADELPHIA: 'Philly', JACKSONVILLE: 'Jax' }
// (the phone app only: the website shows the name as it was)
const placeOf = (name, sport) => { if (!IS_APP) return name; const t = CLEAN ? appSafe(String(name ?? ''), sport === 'bucket' ? 'basketball' : 'football') : String(name ?? ''); return LONG[t.toUpperCase()] ?? t }

// ── Moment: the season pauses here ──────────────────────────────────────────
// Moments on / off (the sim page's team card): components/simFlow.jsx, light enough for the soccer and baseball
// season pages to show it without loading the season director
export { MomentsToggle } from '../simFlow'

export function MomentCard({ moment, onPick, onTurnOff = null }) {
  const [picked, setPicked] = useState(null)
  const [outcome, setOutcome] = useState(null)
  // a moment that lands low on the screen comes up into view (clear of the dock / ad rail)
  const ref = useRef(null)
  // (never while the player is scrolling: it waits for the page to be still)
  useEffect(() => whenStill(() => ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })), [])
  const pick = o => {
    if (picked) return
    setPicked(o)
    const out = onPick(o)
    setOutcome(out)
    sfx(out ? (out.hit ? 'claim' : 'pop') : 'lock'); haptic('medium')
  }
  return (
    <div className="sm-moment ag-pop" ref={ref}>
      <span className="ag-eyebrow">{moment.kicker}</span>
      <h2 className="sm-moment-title">{moment.title}</h2>
      <p className="sm-moment-body">{moment.body}</p>
      <div className="sm-options">
        {moment.options.map(o => (
          <button key={o.id} className={`sm-option${picked ? (picked.id === o.id ? ' is-picked' : ' is-dim') : ''}`} onClick={() => pick(o)} disabled={!!picked}>
            <b>{o.label}</b><small>{o.sub}</small>
          </button>
        ))}
      </div>
      {onTurnOff && !picked && <button className="ag-btn ag-btn--ghost sm-moments-off" onClick={() => { sfx('tap'); onTurnOff() }}>TURN OFF MOMENTS</button>}
      {/* a gamble shows how it landed; a straight choice speaks for itself */}
      {picked && outcome && (
        <div className={`sm-outcome ag-pop${outcome.hit ? ' is-hit' : ' is-miss'}`}>{outcome.line}</div>
      )}
    </div>
  )
}

// ── The game just played ────────────────────────────────────────────────────
export function NowCard({ game, pos, sport, team, logoFor, idx, total, label }) {
  if (!game) return null
  const line = GAME_LINE[pos]?.(game) ?? ''
  const opp = nick(game.opponent)
  return (
    <div key={game.wk ?? game.g} className={`sm-now${game.won ? ' is-w' : ' is-l'}${game.sat ? ' is-sat' : ''}`}>
      <div className="sm-now-top">
        <span className="ag-eyebrow">{label ?? <>{sport === 'bucket' ? `GAME ${game.g}` : `WEEK ${game.wk}`}, {game.home ? 'HOME' : 'AWAY'}</>}</span>
        <span className={`sm-now-badge${game.won ? ' is-w' : ' is-l'}`}>{game.won ? 'W' : 'L'}</span>
      </div>
      <div className="sm-now-match">
        <span className="sm-now-side"><img src={logoFor(team?.short)} alt="" /><b>{placeOf(nick(team?.name ?? FULL[sport === 'bucket' ? 'bucket' : 'nfl'][team?.short] ?? team?.short), sport)}</b></span>
        <span className="sm-now-score"><b>{game.mySc}</b><i>–</i><b>{game.oppSc}</b></span>
        <span className="sm-now-side"><img src={logoFor(game.opponent)} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden' }} /><b>{placeOf(opp, sport)}</b></span>
      </div>
      <div className="sm-now-line">{game.sat ? 'Missed the game: the team played without them' : line}</div>
      {game.tags?.length > 0 && <div className="sm-now-tags">{game.tags.map(t => <span key={t} className="sm-tag">{t}</span>)}</div>}
    </div>
  )
}

// ── Season pulse: games over .500, the playoff line, the current point ───────
// (it lives in components/simFlow.jsx, light enough for soccer's and baseball's season pages to share it)
export { Pulse } from '../simFlow'

// ── Wire: headlines ─────────────────────────────────────────────────────────
export function Wire({ items }) {
  const [i, setI] = useState(0)
  useEffect(() => { setI(items.length - 1) }, [items.length])
  useEffect(() => { if (items.length < 2) return; const t = setInterval(() => setI(x => (x + 1) % items.length), 4200); return () => clearInterval(t) }, [items.length])
  if (!items.length) return null
  const it = items[Math.max(0, Math.min(i, items.length - 1))]
  return (
    <div className="sm-wire">
      <span className="sm-wire-tag">NEWS</span>
      <span key={it.text} className="sm-wire-text">{it.text}</span>
    </div>
  )
}

// ── Milestone chips that pop as they land ───────────────────────────────────
export function Milestones({ items }) {
  if (!items.length) return null
  return (
    <div className="sm-ms">
      {items.slice(-6).map(m => <span key={m.id} className={`sm-ms-chip${m.big ? ' is-big' : ''}${m.record ? ' is-rec' : ''}`}><IconStar size={11} /> {m.label}</span>)}
    </div>
  )
}

// A record falls: the awards graphic (the kit's AwardCard): the record named, the new mark against the old one; it
// goes on its own
export function RecordOverlay({ record, name, onClose }) {
  return (
    <AwardCard eyebrow="All-time record" title={record.label} deck={`Was ${record.value}, ${record.holder}`}
      who={name} stats={[[record.got, 'New mark'], [record.value, 'Old mark']]} sound auto={5200} onClose={onClose} />
  )
}

// the award's piece (components/app/TrophyArt.jsx), by its name
const pieceOf = t => {
  const s = String(t ?? '').toUpperCase()
  return /BALLON/.test(s) ? 'ballon' : /GOLDEN BOOT/.test(s) ? 'boot' : /\bMVP\b/.test(s) ? 'mvp' : /CY YOUNG/.test(s) ? 'cy' : /DPOY|DEFENSIVE/.test(s) ? 'dpoy'
    : /OPOY|OFFENSIVE|PROTECTOR/.test(s) ? 'opoy' : /ROOKIE|\bROY\b/.test(s) ? 'roy' : /SIXTH|SMOY/.test(s) ? 'smoy' : 'rings'
}
// An award or a title: the league's awards-show graphic (owner 12-02). A short name (DPOY) sits over the award's full
// name; a long one (SUPER BOWL CHAMPIONS) is the title itself, its line under it. The player's name plain, no cosmetics.
export function HonorOverlay({ honor, name, onClose, look = '' }) {
  const short = String(honor.title ?? '').length <= 8 && !!honor.sub
  return (
    <AwardCard eyebrow={`${honor.season} season`} kicker={short ? honor.title : null} title={short ? honor.sub : honor.title} deck={short ? null : honor.sub}
      art={<span className="sk-aw-piece"><TrophyDefs /><TrophyArt kind={pieceOf(honor.title)} /></span>}
      who={name} whoSub={honor.team || null} stats={statPairs(honor.line)} line={honor.line} edge={honor.colors?.[0] ?? null}
      sound auto={6500} onClose={onClose} look={look} />
  )
}

// ── League leaders you slot into ────────────────────────────────────────────
export function Leaders({ sport, pos, pool, seed, you, league = null }) {
  const board = useMemo(() => leaderBoard({ sport, pos, pool, seed, you, league }), [sport, pos, pool, seed, you.value, league])
  if (!board) return null
  return (
    <div className="sm-leaders ag-pop">
      <div className="sm-leaders-head"><span className="ag-eyebrow">LEAGUE LEADERS, {board.label}</span><span className="sm-leaders-rank"><NameTag name={you.name || 'Guest'} self />: #{board.rank}</span></div>
      {board.rows.map((r, i) => (
        <div key={r.name} className={`sm-leader${r.me ? ' is-me' : ''}`}>
          <span className="sm-leader-n">{r.rank ?? i + 1}</span>
          <span className="sm-leader-name">{r.me ? <NameTag name={r.name} self /> : r.name}<small>{r.team}</small></span>
          <span className="sm-leader-val">{typeof r.value === 'number' && !Number.isInteger(r.value) ? r.value.toFixed(1) : r.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  )
}

// ── Stretch card (basketball: the last ten games) ───────────────────────────
export function StretchCard({ games, from, to, pos }) {
  const slice = games.slice(from, to)
  if (!slice.length) return null
  const w = slice.filter(g => g.won).length
  const avg = k => (slice.reduce((s, g) => s + (g[k] ?? 0), 0) / slice.length).toFixed(1)
  const best = [...slice].sort((a, b) => b.pts - a.pts)[0]
  return (
    <div className={`sm-stretch${w >= slice.length - w ? ' is-w' : ' is-l'} ag-pop`}>
      <span className="ag-eyebrow">{slice.length >= 10 ? 'LAST 10 GAMES' : `FIRST ${slice.length} ${slice.length === 1 ? 'GAME' : 'GAMES'}`}, {from + 1}–{to}</span>
      <div className="sm-stretch-row">
        <span className="sm-stretch-rec"><b>{w}</b>–<b>{slice.length - w}</b></span>
        <span className="sm-stretch-stat"><b>{avg('pts')}</b><small>PPG</small></span>
        <span className="sm-stretch-stat"><b>{avg('reb')}</b><small>RPG</small></span>
        <span className="sm-stretch-stat"><b>{avg('ast')}</b><small>APG</small></span>
      </div>
      {best && <div className="sm-stretch-best">Best: {GAME_LINE[pos]?.(best)} {best.home ? 'vs' : '@'} {best.opponent}</div>}
    </div>
  )
}

// ── Season story (final report) ─────────────────────────────────────────────
export function SeasonStory({ story, pos, sport, name }) {
  if (!story) return null
  const { moments = [], milestones = [], records = [], headlines = [] } = story
  const top = headlines.slice(-3)
  return (
    <section className="sm-story ag-pop">
      <div className="sm-story-head"><span className="ag-eyebrow">SEASON STORY</span></div>
      {records.length > 0 && records.map(r => <div key={r.id} className="sm-story-rec"><IconStar size={14} /> <b>RECORD</b> {r.label}: {r.got} <small>(was {r.value}, {r.holder})</small></div>)}
      <div className="sm-story-timeline">
        {moments.map((m, i) => (
          <div key={i} className="sm-story-moment">
            <span className="sm-story-at">{m.stop.kind === 'playoffs' ? 'PLAYOFFS' : sport === 'bucket' ? `GM ${m.stop.at}` : `WK ${m.stop.at}`}</span>
            <span className="sm-story-txt"><b>{m.moment.title}</b>: {m.option.label}{m.outcome ? <i className={m.outcome.hit ? ' is-hit' : ' is-miss'}>, {m.outcome.hit ? 'paid off' : 'backfired'}</i> : null}</span>
          </div>
        ))}
        {moments.length === 0 && milestones.length === 0 && top.length === 0 && <div className="sm-story-moment"><span className="sm-story-at">—</span><span className="sm-story-txt">No key moments</span></div>}
      </div>
      {milestones.length > 0 && <div className="sm-ms">{milestones.map(m => <span key={m.id} className={`sm-ms-chip${m.big ? ' is-big' : ''}`}><IconStar size={11} /> {m.label}</span>)}</div>}
      {top.length > 0 && <div className="sm-story-wire">{top.map((h, i) => <div key={i}><span className="sm-wire-tag">NEWS</span> {h.text}</div>)}</div>}
    </section>
  )
}

// Hook: drives a director-based reveal. Returns everything a season screen
// needs to draw. `pace` ms per game; the reveal pauses at each stop.
// `live`: a season kept on the device (lib/seasonLive.js, football): it starts where it was left (the director already
// holds its state at the last stop; the games since are looked at again for their milestones, silently), the place is
// saved at each game and the director's state at each stop, and a moment's outcome as it's chosen (a reload can't
// roll it again)
// (hold: a game count the reveal waits at, for as long as it's given: a Career's college moment, components/cfb)
export function useDirectedReveal({ director, pace, onFinal, live = null, hold = null }) {
  const [k, setK] = useState(() => {
    if (!live || !director) return 0
    const k0 = Math.min(Math.max(0, live.k | 0), director.total)
    for (let i = (live.snapK | 0) + 1; i <= k0; i++) director.observe(i)
    return k0
  })               // games revealed
  const [moment, setMoment] = useState(() => (live && director ? live.moment ?? null : null))
  const [fresh, setFresh] = useState([])
  const [record, setRecord] = useState(null)
  const [tick, setTick] = useState(0)
  const [done, setDone] = useState(false)
  const stopIdx = useRef(live && director ? live.stopIdx | 0 : 0)
  const timer = useRef(null)
  const lastAt = useRef(null)   // when the last game came in (the frame's time)
  const total = director?.total ?? 0
  const keep = (at, m) => { if (live) saveStop(live, { snap: director.snapshot(), snapK: at, stopIdx: stopIdx.current, moment: m }) }

  useEffect(() => {
    if (!director || moment || done || hold === k) return
    const stop = director.stops[stopIdx.current]
    const stopAt = stop ? stop.at : total
    if (k >= stopAt) {
      if (stop) {
        const m = director.open(stop)
        stopIdx.current++
        keep(k, m || null)
        if (m) { setMoment(m); return }
        setTick(t => t + 1)   // no moment at this stop: run again for the next one
        return
      }
      if (!done) {
        const final = director.finalize()
        setDone(true)
        onFinal?.(final)
      }
      return
    }
    // the next game on a frame, an even beat: `pace` after the last game came in (not after this render, which let the
    // render's own time pile onto the gap, and a timer landing between frames made the gaps 67 and 84 ms by turns).
    // Half a frame early counts, so a 70 ms pace is every 4th frame at 60 Hz, every 8th at 120
    const wait = k === 0 ? 700 : pace
    const now = performance.now()
    const from = k > 0 && lastAt.current != null && now - lastAt.current < wait ? lastAt.current : now
    const due = from + wait - 8
    const frame = t => {
      if (t < due) { timer.current = requestAnimationFrame(frame); return }
      lastAt.current = t
      const next = k + 1
      const hits = director.observe(next)
      if (hits.length) {
        setFresh(f => [...f, ...hits])
        const rec = hits.find(h => h.record)
        if (rec) setRecord(director.records[director.records.length - 1])
        else if (hits.some(h => h.big)) { sfx('chime'); haptic('light') }
      }
      if (live) savePos(live, { k: next })
      setK(next)
    }
    timer.current = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(timer.current)
  }, [k, moment, done, director, pace, tick, hold]) // eslint-disable-line

  const choose = option => {
    const out = director.choose(moment, option)
    keep(k, null)   // (at once: the outcome is the season's from here, a reload included)
    // let a gamble's outcome line read, then roll on
    setTimeout(() => { setMoment(null); setTick(t => t + 1) }, out ? 1900 : 700)
    return out
  }
  // Off from the card itself: this one goes away with nothing changed, and the season plays straight through
  const turnOff = () => {
    setMomentsOff(true)
    window.dispatchEvent(new Event('bap:moments-off'))
    keep(k, null)
    setMoment(null); setTick(t => t + 1)
  }
  return { k, games: director ? director.games.slice(0, k) : [], moment, choose, turnOff, fresh, record, clearRecord: () => setRecord(null), done, headlines: director?.headlines ?? [], total }
}
