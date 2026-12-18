// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// COLLEGE ON THE SIM KIT: the pieces College Football's and College Basketball's seasons share (cfb/CFBSimPage.jsx,
// cbb/CBBSimPage.jsx), on the kit's system (SimKit.jsx, simKit.css) in the NCAA blue (.bap-sport--cfb). What each
// sport says stays in its page (the result's view(), the awards, the scouting notes); what they draw is here, once:
//   the frame (the broadcast line, the team bar with the conference and the poll, the stages), the pre-season page,
//   the poll chart, the season line, the schedule, the key games, the game log, the conference table, the bracket
//   and a match card, the Selection Day field, the live basketball game (football's is sim/FootballLive.jsx), the
//   award vote (the Heisman, the Wooden), the honours, the draft stock, the final report's layout.
// Every piece takes `v`: the page's view of the result, with v.logo(short) (the dark-background logo, the regular one
// behind it) and v.school(short).
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react'
import './college.css'
import { NameTag } from '../app/NameTag'
import SiteFooter from '../SiteFooter'
import { sfx } from '../../lib/juice'
import { userScrolling } from '../../lib/userScroll'
import { reducedMotion } from '../simFlow'
import { Ico, SimFrame, SimHeader, SimGrid, ActionBar, PrimaryButton, ShareSquare, OvrPlate, FigureStage, BuildRows, GameList, SectionHead, StatStrip, ScoreBug, SpeedControl, LiveControls, ResultHero, StatSheet, Promo32 } from './SimKit'

const cx = (...a) => a.filter(Boolean).join(' ')
export const reduced = reducedMotion
export const n0 = v => (v == null || Number.isNaN(+v) ? '–' : Math.round(+v).toLocaleString())
export const ordinal = k => `${k}${(k % 100 > 10 && k % 100 < 14) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[k % 10] ?? 'th'}`
const lastName = s => String(s ?? '').trim().split(/\s+/).slice(-1)[0] ?? ''

// a school's logo on the dark page (its dark-background art first, the regular one behind it)
export function Logo({ v, short, size = 24, light = false, className = '' }) {
  return (
    <img className={cx('col-logo', className)} src={light ? v.logoLight(short) : v.logo(short)} alt="" width={size} height={size} loading="lazy" draggable={false}
      onError={e => { if (!light && !e.currentTarget.dataset.f) { e.currentTarget.dataset.f = 1; e.currentTarget.src = v.logoLight(short) } else e.currentTarget.style.visibility = 'hidden' }} />
  )
}

// ═══ THE FRAME ════════════════════════════════════════════════════════════════════════════════════════════════
// The broadcast line (COLLEGE FOOTBALL · 2026 SEASON, the close key when no navbar is over the page), the team bar
// (the conference and the poll over the school, his role under it, the team's grades), the stages in words.
// dock: no navbar (a Career): the action bar sits over the dock
export function CollegeFrame({ v, stage, brand, sandbox = false, nav = null, onHome = null, stages, at, onBack = null, eyebrow, role = null, grades = [], champ = false, onClickCapture, children, footer = 'nfl' }) {
  const t = v.team
  return (
    <>
      {nav}
      <SimFrame sport="cfb" team={{ color: t.color ?? '#0a3d91', color2: t.color2 }} stage={stage} onClickCapture={onClickCapture} className={cx('col-page', !nav && 'col-page--dock', champ && 'is-champ')}>
        {!nav && (
          <div className="col-brand">
            <span className="bap-eyebrow">{brand}{sandbox ? <b className="bap-chip bap-chip--outline">Sandbox</b> : null}</span>
            {onHome && <button type="button" className="bap-iconbtn" onClick={onHome} aria-label="Home">{Ico.close}</button>}
          </div>
        )}
        <SimHeader team={t} logo={v.logo(t.short)} logoFallback={v.logoLight(t.short)} eyebrow={eyebrow} name={v.school(t.short)} stages={stages} at={at} onBack={onBack} grades={grades}
          below={role ? <p className="col-role">{role}</p> : null} />
        {children}
        <SiteFooter sport={footer} />
      </SimFrame>
    </>
  )
}

// ═══ PRE-SEASON ═══════════════════════════════════════════════════════════════════════════════════════════════
// the nameplate, SIMULATE SEASON, the figure in school colours, the build as the report card's rows (rolling in)
export function CollegePre({ ovr, pos, title, onNext, cta = 'Simulate season', figure, rows }) {
  const [vis, setVis] = useState(0)
  useEffect(() => {
    let i = 0, t
    const tick = () => { if (i >= rows.length) return; i++; setVis(i); t = setTimeout(tick, 80) }
    t = setTimeout(tick, 600)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const plate = <OvrPlate ovr={ovr} pos={pos} title={title} />
  return (
    <SimGrid rail={<>
      <div className="bap-panel bap-panel--raised sk-desk">{plate}</div>
      <ActionBar><PrimaryButton onClick={onNext} data-whistle>{cta}</PrimaryButton></ActionBar>
    </>}>
      <div className="sk-phone">{plate}</div>
      {figure && <FigureStage className="col-stage">{figure}</FigureStage>}
      {rows.length > 0 && (
        <section className="sk-sec">
          <SectionHead small count={`${rows.length}`}>The build</SectionHead>
          <BuildRows rows={rows} reveal={vis} />
        </section>
      )}
    </SimGrid>
  )
}

// ═══ THE SEASON ═══════════════════════════════════════════════════════════════════════════════════════════════
// The AP poll: one line through the season (the top 25 and unranked under it), then the week by week moves (football)
export function PollChart({ ranks, final = false, moves = false, every = 3, short }) {
  if (!ranks.length) return null
  const now = ranks[ranks.length - 1]?.ap ?? null
  const W = 320, H = 98, top = 10, floor = 76
  const y = rk => (rk == null ? floor + 14 : top + ((rk - 1) / 24) * (floor - top))
  const x = i => 22 + (i * (W - 36)) / Math.max(1, ranks.length - 1)
  const pts = ranks.map((p, i) => [x(i), y(p.ap)])
  const best = ranks.reduce((b, p) => (p.ap != null && (b == null || p.ap < b) ? p.ap : b), null)
  const bestAt = ranks.findIndex(p => p.ap === best)
  const showVal = i => i === 0 || i === pts.length - 1 || i === bestAt
  return (
    <section className="sk-sec">
      <SectionHead small end={<span className="col-poll-now">{now ? `${final ? 'Final ' : ''}No. ${now}` : 'Unranked'}</span>}>AP Top 25</SectionHead>
      <div className="bap-panel col-poll">
        <svg viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label={`AP poll: ${ranks.map(r => `${r.label} ${r.ap ? `No. ${r.ap}` : 'unranked'}`).join(', ')}`}>
          {[1, 10, 25].map(rk => (
            <g key={rk}><line x1="22" x2={W - 12} y1={y(rk)} y2={y(rk)} className="col-poll-grid" /><text x="0" y={y(rk) + 4} className="col-poll-axis">{rk}</text></g>
          ))}
          <line x1="22" x2={W - 12} y1={floor + 14} y2={floor + 14} className="col-poll-grid is-nr" />
          <text x="0" y={floor + 18} className="col-poll-axis">NR</text>
          {pts.length > 1 && <polyline points={pts.map(p => p.join(',')).join(' ')} className="col-poll-line" />}
          {pts.map(([px, py], i) => (
            <g key={i}>
              <circle cx={px} cy={py} r={i === pts.length - 1 ? 4.5 : 3} className={cx('col-poll-dot', ranks[i].ap == null && 'is-nr', i === pts.length - 1 && 'is-last')} />
              {showVal(i) && <text x={px} y={py - 8} className="col-poll-val">{ranks[i].ap ?? 'NR'}</text>}
              {(i === 0 || i === pts.length - 1 || (i % every === 0 && pts.length - 1 - i >= 2)) && <text x={px} y={H + 13} className="col-poll-wk">{short(ranks[i].label)}</text>}
            </g>
          ))}
        </svg>
      </div>
      {moves && (
        <ol className="col-moves" aria-label="AP poll by week">
          {ranks.map((p, i) => {
            const prev = i ? ranks[i - 1].ap : null
            const d = p.ap != null && prev != null ? prev - p.ap : p.ap != null && i && prev == null ? 'in' : p.ap == null && prev != null ? 'out' : 0
            const up = typeof d === 'number' ? d > 0 : d === 'in', down = typeof d === 'number' ? d < 0 : d === 'out'
            return (
              <li key={p.label} className={cx(up && 'is-up', down && 'is-down')}>
                <small>{short(p.label)}</small>
                <b>{p.ap ?? 'NR'}</b>
                <em>{d === 'in' ? 'IN' : d === 'out' ? 'OUT' : d > 0 ? `▲${d}` : d < 0 ? `▼${-d}` : '–'}</em>
                <i>{p.rec}</i>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

// his line, as the graphic puts it up: a ruled strip (a second, smaller one under it: basketball's)
// The season's stat block (the kit's StatSheet): the line in caps headers over big numbers, the school's colour on top
export function SeasonLine({ title = 'Season stats', sub, line, more = null, color = null, lead = 0, rowLabel = 'Season', per = 6 }) {
  const all = [...line, ...(more ?? [])]
  const cols = all.map(([k], i) => ({ key: `c${i}`, label: k }))
  const cells = Object.fromEntries(all.map(([, v], i) => [`c${i}`, v]))
  const [who, ...rest] = (Array.isArray(sub) ? sub : [sub]).filter(Boolean)
  return <StatSheet title={title} name={who} meta={rest.join(', ') || null} cols={cols} rows={[{ label: rowLabel, cells }]} lead={`c${lead}`} per={per} color={color} />
}

// The schedule: the kit's game rows. rows: GameList rows (the page builds them). A long one (basketball's 31) shows
// the latest `max` with the whole schedule a tap away; while the season plays it keeps the newest result in view
export function CollegeSchedule({ rows, shown, total, title = 'Schedule', max = 14, live = false }) {
  const [all, setAll] = useState(false)
  const long = rows.length > max
  let list = rows
  if (long && !all) {
    const end = Math.min(rows.length, Math.max(shown + (live ? 2 : 0), max))
    list = rows.slice(Math.max(0, end - max), end)
  }
  return (
    <section className="sk-sec">
      <GameList title={title} count={`${shown}/${total}`} rows={list}
        end={long ? <button type="button" className="sk-textbtn" onClick={() => { setAll(a => !a); sfx('tap') }}>{all ? 'Latest' : `All ${rows.length}`}</button> : null} />
    </section>
  )
}

// the games that made the regular season: the biggest win, the one that got away, his best day
// cards: [{ k, g, when, opp (node), line }]
export function KeyGames({ v, cards }) {
  if (!cards.length) return null
  return (
    <section className="sk-sec">
      <SectionHead small>Key games</SectionHead>
      <div className="bap-list">
        {cards.map(({ k, g, when, opp, line }) => (
          <div key={k} className={cx('bap-row bap-row--stripe col-key', g.won ? 'is-w' : 'is-l')}>
            <Logo v={v} short={g.oppShort} size={34} />
            <span className="bap-row-main">
              <span className={cx('col-key-k', !g.won && 'is-l')}>{k}, {when}</span>
              <span className="col-key-opp">{opp}</span>
              <span className="col-key-line">{line}</span>
            </span>
            <span className="col-key-sc"><b>{g.won ? 'W' : 'L'}</b>{g.mySc}–{g.oppSc}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

// a box-score table: the first two columns stay put while the rest scroll on a phone, an edge fade says there's more
// cols: labels after the first two · rows: [{ key, lead: [a, b], cells, l }] · foot: [label, ...cells]
export function LogTable({ title = 'Game log', sub = null, lead = ['WK', 'OPP'], cols, rows, foot = null }) {
  const ref = useRef(null)
  const [more, setMore] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const f = () => setMore(el.scrollWidth - el.scrollLeft - el.clientWidth > 4)
    f(); el.addEventListener('scroll', f, { passive: true }); window.addEventListener('resize', f)
    return () => { el.removeEventListener('scroll', f); window.removeEventListener('resize', f) }
  }, [cols.length, rows.length])
  return (
    <section className="sk-sec">
      <SectionHead small end={sub ? <span className="col-sub">{sub}</span> : null}>{title}</SectionHead>
      <div className={cx('col-log', more && 'has-more')}>
        <div className="col-log-scroll" ref={ref}>
          <table>
            <thead><tr><th className="col-log-a">{lead[0]}</th><th className="col-log-b">{lead[1]}</th>{cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.key} className={r.l ? 'is-l' : 'is-w'}>
                  <td className="col-log-a">{r.lead[0]}</td><td className="col-log-b">{r.lead[1]}</td>
                  {r.cells.map((c, i) => <td key={i}>{c}</td>)}
                </tr>
              ))}
            </tbody>
            {foot && <tfoot><tr><td className="col-log-a" colSpan={2}>{foot[0]}</td>{foot.slice(1).map((c, i) => <td key={i}>{c}</td>)}</tr></tfoot>}
          </table>
        </div>
      </div>
    </section>
  )
}

// the conference table: conference record, the overall record, the ranking by the school, a CHAMP tag
// rows: [{ short, rank, conf, all, champ }]
export function ConfTable({ v, title, sub = null, rows }) {
  if (!rows?.length) return null
  const me = v.team.short
  return (
    <section className="sk-sec">
      <SectionHead small end={sub ? <span className="col-sub">{sub}</span> : null}>{title}</SectionHead>
      <div className="bap-list col-std">
        <div className="col-std-row col-std-head"><span>#</span><span>Team</span><span>Conf</span><span>All</span></div>
        {rows.map((x, i) => (
          <div key={x.short} className={cx('col-std-row', x.short === me && 'is-me')}>
            <span className="col-std-n">{i + 1}</span>
            <span className="col-std-team"><Logo v={v} short={x.short} size={22} /><span>{x.rank ? <em>{x.rank}</em> : null}{v.school(x.short)}</span>{x.champ && <b className="bap-chip bap-chip--gold">Champ</b>}</span>
            <span className="col-std-rec">{x.conf}</span>
            <span className="col-std-rec is-all">{x.all}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

// ═══ THE POSTSEASON ═══════════════════════════════════════════════════════════════════════════════════════════
// A team in a matchup: the seed, the logo, the name (a phone's bracket cell: the abbreviation), the score
// (abbr: true for the logo alone; a function for a short word beside it, a soccer club's town)
export function MatchRow({ v, short, seed, sc, win, abbr = false, tbd = false }) {
  const me = short === v.team.short
  if (tbd) return <div className="col-mrow is-tbd"><span className="col-mrow-name">To be decided</span><b /></div>
  return (
    <div className={cx('col-mrow', win && 'is-win', me && 'is-me')}>
      {seed != null && <em>{seed}</em>}
      <Logo v={v} short={short} size={22} />
      <span className="col-mrow-name" title={v.school(short)}>{typeof abbr === 'function' ? abbr(short) : abbr ? '' : v.school(short)}</span>
      <b>{sc ?? ''}</b>
    </div>
  )
}
// one game between two schools under a header (a title game, a bowl, the national championship)
export function MatchCard({ v, title, site = null, a, b, aSc, bSc, winner, aSeed = null, bSeed = null, foot = null, gold = false }) {
  const me = v.team.short
  return (
    <div className={cx('bap-panel col-match', gold && 'is-title', winner === me && 'is-won')}>
      <div className="col-match-hd"><b>{title}</b>{site && <small>{site}</small>}</div>
      <MatchRow v={v} short={a} seed={aSeed} sc={aSc} win={winner === a} />
      <MatchRow v={v} short={b} seed={bSeed} sc={bSc} win={winner === b} />
      {foot && <div className="col-match-foot">{foot}</div>}
    </div>
  )
}
// A bracket as columns of games (the Playoff, a region, a conference tournament). Rounds past `through` are TBD,
// past `scoresThrough` without their scores (while he's still playing it shows only what has happened).
// rounds: [{ name, games: [{ a, b, aSeed, bSeed, aSc, bSc, winner, label }] }]
export function Bracket({ v, rounds, through = 99, scoresThrough = 99, abbr = false, wide = false }) {
  const me = v.team.short
  return (
    <div className="col-brk-scroll">
      <div className={cx('col-brk', wide && 'is-wide')} style={{ '--rounds': rounds.length }}>
        {rounds.map((r, ri) => (
          <div key={r.name} className="col-brk-round">
            <h3>{r.name}</h3>
            <div className="col-brk-games">
              {r.games.map((g, i) => {
                const tbd = ri > through
                const res = ri <= scoresThrough
                return (
                  <div key={i} className={cx('col-brk-game', !tbd && (g.a === me || g.b === me) && 'is-me')}>
                    {g.label && <small>{g.label}</small>}
                    <MatchRow v={v} abbr={abbr} tbd={tbd} short={g.a} seed={g.aSeed} sc={res ? g.aSc : null} win={res && g.winner === g.a} />
                    <MatchRow v={v} abbr={abbr} tbd={tbd} short={g.b} seed={g.bSeed} sc={res ? g.bSc : null} win={res && g.winner === g.b} />
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// the road through a tournament as the kit's path: a step a round (won, lost, live, a bye, to come)
// stages: [{ id, label, test(round) }] · games: his games in order · status: playing | between | won | out
export function runSteps(stages, games, gameIdx, status, hasBye = false, titleId = null) {
  const ended = status === 'out' || status === 'won'
  return stages.map(st => {
    const ri = games.findIndex(g => st.test(g.round))
    const g = ri >= 0 ? games[ri] : null
    let state = 'pending'
    if (!g) state = hasBye && st.id === stages[0].id ? 'bye' : ended ? 'out' : 'pending'
    else if (ri < gameIdx || (ri === gameIdx && (status === 'between' || status === 'won'))) state = g.won ? (st.id === titleId ? 'title' : 'won') : 'lost'
    else if (ri === gameIdx && status === 'out') state = 'lost'
    else if (ri === gameIdx) state = 'live'
    const val = state === 'bye' ? 'BYE' : (state === 'won' || state === 'lost' || state === 'title') ? `${g.mySc}-${g.oppSc}` : state === 'live' ? 'LIVE' : '—'
    return { key: st.id, label: st.label, state, val }
  })
}

// a run of games played live one after another, until the team loses or the run ends (a conference tournament, the
// CFP, the NCAA Tournament, the NIT, a bowl). status: playing | out | won | none. Nothing moves on by itself (owner
// 11-30): each final holds on its "Next up" key, and the tap goes straight on to the next game
// (from: a run picked up at that game, played whatever the motion setting: a Career's college moment is waiting there)
export function useRun(games, live, from = null) {
  const lastI = games.length - 1
  const play = from != null ? games.length > 0 : live && !reduced() && games.length > 0
  const end = () => (games[lastI]?.won ? 'won' : 'out')
  const [gameIdx, setGameIdx] = useState(play ? Math.max(0, Math.min(lastI, from ?? 0)) : Math.max(0, lastI))
  const [status, setStatus] = useState(play ? 'playing' : games.length ? end() : 'none')
  const [started, setStarted] = useState(!play)
  useEffect(() => { if (!play) return undefined; const t = setTimeout(() => setStarted(true), 500); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const done = () => {
    const g = games[gameIdx]
    if (!g.won) { setStatus('out'); return }
    if (gameIdx === lastI) { setStatus('won'); return }
    setGameIdx(i => i + 1); setStatus('playing')
  }
  return { gameIdx, status, started, cur: games[gameIdx], done, ended: status === 'out' || status === 'won' || status === 'none', shown: games.slice(0, status === 'playing' ? gameIdx : gameIdx + 1) }
}

// A college basketball game live on the kit's score bug: two halves of 20 minutes in about 30 seconds at Fast (the
// owner's pace, 2026-11-13: 5 game seconds a 40 ms tick), a beat at halftime and before each overtime, the clock held
// while free throws are shot, each make landing one at a time (cbbTimeline: cbbShared.js). Slow / Slowest / pause /
// Skip as football's. side: { short, logo, color, seed } · timeline: cbbTimeline(...)
const LIVE_TICK = 40, LIVE_SECS = 5, LIVE_HALF = 16, LIVE_FT = 5
export const HOOPS_SPEEDS = [[4, 'Slowest'], [2, 'Slow'], 'pause', [1, 'Fast']]
// (quarters: high school's game, four 8-minute quarters and 4-minute overtimes, its timeline cut to match)
export function HoopsLive({ g, tl, me, op, label, sub = null, info = null, title = false, speed = 1, paused = false, onSpeed, onPause, onDone, nextLabel = null, quarters = false }) {
  const PER = quarters ? 480 : 1200, NP = quarters ? 4 : 2, REG = PER * NP, OTL = quarters ? 240 : 300
  const [phase, setPhase] = useState('pre')
  const [sec, setSec] = useState(0)
  const [sc, setSc] = useState([0, 0])
  const [brk, setBrk] = useState(false)
  const [lastMake, setLastMake] = useState(null)
  const S = useRef({ s: 0, k: 0, my: 0, opp: 0, hold: 0, b: 0, iv: null, end: null, over: false })
  const doneRef = useRef(onDone); doneRef.current = onDone
  const breaks = useRef([...Array.from({ length: NP - 1 }, (_, i) => PER * (i + 1)), ...Array.from({ length: g.ot ?? 0 }, (_, i) => REG + i * OTL)]).current
  const finish = () => {
    const L = S.current
    if (L.over) return
    L.over = true; clearInterval(L.iv); setBrk(false); setSc([g.mySc, g.oppSc]); setSec(tl.len - 1); setPhase('post')   // the final holds for the tap
  }
  const step = useRef(null)
  step.current = () => {
    const L = S.current, { events, len } = tl
    if (L.over) return
    if (L.hold > 0) { L.hold--; return }
    const e = events[L.k]
    if (e && e.at <= L.s) {   // one make a tick; the clock waits while the line is busy
      if (e.team === 'me') L.my += e.pts; else L.opp += e.pts
      L.k++
      setSc([L.my, L.opp]); setLastMake(e)
      const nx = events[L.k]
      if (nx && nx.at <= e.at) L.hold = LIVE_FT
      return
    }
    if (L.b < breaks.length && L.s >= breaks[L.b]) { L.b++; L.hold = LIVE_HALF; setBrk(true); return }
    if (L.s >= len - 1 && L.k >= events.length) { finish(); return }
    L.s = Math.min(len - 1, L.s + LIVE_SECS, L.b < breaks.length ? breaks[L.b] : len - 1)
    setSec(L.s); setBrk(false)
  }
  useEffect(() => {
    const t = setTimeout(() => setPhase(p => (p === 'pre' ? 'live' : p)), 600)
    return () => { clearTimeout(t); clearInterval(S.current.iv) }
  }, [])
  useEffect(() => {
    const L = S.current
    clearInterval(L.iv)
    if (phase === 'live' && !paused && !L.over) L.iv = setInterval(() => step.current(), LIVE_TICK * speed)
    return () => clearInterval(L.iv)
  }, [phase, speed, paused])
  const at = brk ? sec - 1 : sec
  const otN = at >= REG ? Math.floor((at - REG) / OTL) + 1 : 0
  const half = otN ? NP : Math.floor(at / PER), left = brk ? 0 : otN ? OTL - ((sec - REG) % OTL) : PER - (sec % PER)
  const period = otN ? (otN > 1 ? `${otN}OT` : 'OT') : quarters ? `Q${half + 1}` : half ? '2nd half' : '1st half'
  const brkWord = quarters ? (half === 1 ? 'Halftime' : half < NP - 1 ? `End of the ${['1st', '2nd', '3rd'][half]}` : 'End of regulation') : half === 0 ? 'Halftime' : 'End of regulation'
  const homeOpp = g.home && !g.neutral
  const mine = { ...me, score: sc[0], me: true }, theirs = { ...op, score: sc[1] }
  return (
    <>
      <ScoreBug label={label} sub={sub} info={info} title={title}
        away={homeOpp ? theirs : mine} home={homeOpp ? mine : theirs} sym={g.neutral ? 'vs' : '@'}
        phase={phase} clock={phase === 'live' ? (brk ? brkWord : `${period} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`) : phase === 'post' ? `Final${g.ot ? `/${g.ot > 1 ? `${g.ot}OT` : 'OT'}` : ''}` : null}
        progress={phase === 'post' ? 1 : sec / Math.max(1, tl.len - 1)}
        evt={phase === 'live' && lastMake ? `${lastMake.team === 'me' ? mine.short : theirs.short} ${lastMake.pts >= 3 ? '3PT' : lastMake.pts >= 2 ? '2PT' : 'FT'}` : null}
        result={`${g.won ? 'Won' : 'Lost'} ${g.mySc}–${g.oppSc}${g.ot ? ` ${g.ot > 1 ? `${g.ot}OT` : 'OT'}` : ''}`} win={!!g.won} />
      <LiveControls phase={phase} won={!!g.won} nextLabel={nextLabel} onDone={() => doneRef.current?.()}>
        <SpeedControl steps={HOOPS_SPEEDS} speed={speed} paused={paused} onSpeed={onSpeed} onPause={onPause} onSkip={() => { sfx('tap'); finish() }} skipLabel={['Skip', 'to final']} />
      </LiveControls>
    </>
  )
}

// ═══ SELECTION DAY ════════════════════════════════════════════════════════════════════════════════════════════
// where he landed, big (No. 5 Seed, the bowl, NIT), the committee's line under it
export function SelectionHero({ eyebrow, big, note, tone = 'in' }) {
  return (
    <div className={cx('bap-panel bap-panel--raised col-sel', `is-${tone}`)}>
      {eyebrow && <span className="bap-eyebrow">{eyebrow}</span>}
      <span className="col-sel-big">{big}</span>
      <p className="col-sel-note">{note}</p>
    </div>
  )
}
// the field: seed, logo, school, record and conference, the bid
export function FieldList({ v, field, label }) {
  const me = v.team.short
  return (
    <div className="bap-list col-field" aria-label={label}>
      {field.map(f => (
        <div key={f.short} className={cx('bap-row bap-row--stripe col-field-row', f.short === me && 'is-me')}>
          <span className="bap-place">{f.seed}</span>
          <span className="col-field-who"><Logo v={v} short={f.short} size={26} /><span className="bap-row-main"><span className="col-field-name">{v.school(f.short)}</span><span className="bap-row-sub">{f.sub}</span></span></span>
          <span className={cx('bap-chip', f.bid === 'auto' ? 'bap-chip--accent' : 'bap-chip--outline')}>{f.bid === 'auto' ? 'Auto bid' : 'At-large'}</span>
        </div>
      ))}
    </div>
  )
}
// a top 25 in two columns on a computer: rank, logo, school, record
export function Top25({ v, list }) {
  const me = v.team.short
  return (
    <ol className="bap-list col-top25">
      {list.map(t => (
        <li key={t.short} className={cx('col-top25-row', t.short === me && 'is-me')}>
          <em>{t.rank}</em><Logo v={v} short={t.short} size={20} /><span>{v.school(t.short)}</span><small>{t.rec}</small>
        </li>
      ))}
    </ol>
  )
}
// tabs (the four regions): the kit's tabs, his region marked
export function RegionTabs({ tabs, at, mine, onPick }) {
  return (
    <div className="bap-tabs col-tabs" role="tablist" aria-label="Regions">
      {tabs.map(t => <button key={t} type="button" role="tab" aria-selected={at === t} onClick={() => { onPick(t); sfx('tap') }}>{t}{t === mine ? <i className="col-tab-dot" aria-label="(his region)" /> : null}</button>)}
    </div>
  )
}

// ═══ THE AWARD VOTE ═══════════════════════════════════════════════════════════════════════════════════════════
// The ceremony as the broadcast runs it (the Heisman, the Wooden): THE FINALISTS in alphabetical order (the order
// they're seated in: it gives nothing away), the ballots counted with every bar filling at one pace, then THE VOTE in
// the order they finished, the winner in gold, first-place votes beside the points, and where the build finished when
// he wasn't a finalist. Reduce Motion (or coming back to the page): THE VOTE, at once.
//   head: { title, city, sub, call: [finalists line, winner line (name, school)], none, missed (no vote) }
function Face({ v, short, photo }) {
  // the school's logo on a plate is always there; the headshot goes over it once it has loaded (never an empty frame)
  const [on, setOn] = useState(false)
  return (
    <span className="col-face">
      <img className="col-face-logo" src={v.logoLight(short)} alt="" draggable={false} onError={e => { e.currentTarget.style.visibility = 'hidden' }} />
      {photo && <img className={cx('col-face-photo', on && 'is-on')} src={photo} alt="" draggable={false} onLoad={() => setOn(true)} onError={e => { e.currentTarget.style.display = 'none' }} />}
    </span>
  )
}
export function VoteCeremony({ h, v, head, userName, userYear, photoOf, live, onDone }) {
  const quick = !live || reduced()
  const [phase, setPhase] = useState(quick ? 2 : 0)   // 0 the finalists · 1 the count · 2 the vote
  useEffect(() => {
    if (quick) { onDone?.(); return undefined }
    const a = setTimeout(() => setPhase(1), 1500)
    const b = setTimeout(() => { setPhase(2); if (h?.userWon) sfx('complete', 2); onDone?.() }, 1500 + 2900)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [k, setK] = useState(0)
  useEffect(() => {
    if (phase !== 1) return undefined
    let raf, t0
    const step = now => { t0 ??= now; const t = Math.min(1, (now - t0) / 2600); setK(t); if (t < 1) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [phase])
  const p = phase === 2 ? 1 : phase === 1 ? k : 0
  const fin = h?.finalists ?? []
  const w = h?.winner
  if (!w) return <p className="col-note">{head.none}</p>
  const isWinner = f => (f.isUser && w.isUser) || (f.name === w.name && f.team === w.team)
  const nameOf = f => (f.isUser ? userName : f.name)
  const rows = phase === 2 ? fin : [...fin].sort((a, b) => lastName(nameOf(a)).localeCompare(lastName(nameOf(b))))
  const top = Math.max(1, ...fin.map(f => f.pts ?? 0))
  const cls = f => (f.isUser ? userYear : f.year)
  return (
    <section className={cx('col-vote', phase === 2 && 'is-done')} aria-label={head.title}>
      <div className="col-vote-hd"><b>{head.title}</b><small>{head.city}</small></div>
      <div className="col-vote-bar"><span>{phase === 0 ? 'The finalists' : phase === 1 ? 'Counting the ballots' : 'The vote'}</span><small>{fin.length} finalists, {head.sub}</small></div>
      <p className="col-vote-call" aria-live="polite">{phase === 2
        ? <>{head.goesTo} <b>{nameOf(w)}</b>, {v.school(w.team)}.</>
        : phase === 1 ? 'The ballots are in.' : head.call}</p>
      <ol className="col-vote-list">
        {rows.map((f, i) => (
          <li key={`${f.name}|${f.team}`} className={cx(f.isUser && 'is-me', phase === 2 && isWinner(f) && 'is-win')}>
            {phase === 2 && <span className="col-vote-place">{i + 1}</span>}
            <Face v={v} short={f.team} photo={f.isUser ? null : photoOf(f)} />
            <span className="col-vote-who">
              <b>{f.isUser ? <NameTag name={userName} self /> : f.name}</b>
              <small><Logo v={v} short={f.team} size={18} />{f.pos}, {v.school(f.team)}{cls(f) ? `, ${cls(f)}` : ''}</small>
            </span>
            <span className="col-vote-pts">{phase > 0 ? <><b>{n0((f.pts ?? 0) * p)}</b><small>PTS</small></> : null}</span>
            <span className="col-vote-line">{f.line}</span>
            <span className="bap-meter col-vote-meter" aria-hidden="true"><i style={{ '--v': Math.round(((f.pts ?? 0) / top) * p * 100) }} /></span>
            {phase === 2 && f.first != null && <span className="col-vote-votes">{n0(f.first)} first-place {f.first === 1 ? 'vote' : 'votes'}</span>}
          </li>
        ))}
      </ol>
      {phase === 2 && !h.userFinalist && (
        <p className="col-vote-me">{h.userPlace ? <><b>{userName}</b> finished {ordinal(h.userPlace)} in the voting.</> : <><b>{userName}</b> {head.missed}</>}</p>
      )}
    </section>
  )
}

// his honours: the award, who won it when he didn't, where he finished (WINNER in gold, FINALIST, a team)
// rows: [{ name, state, won, sub }]
export function HonorList({ title = 'Awards', sub = null, rows }) {
  if (!rows.length) return null
  return (
    <section className="sk-sec">
      <SectionHead small end={sub ? <span className="col-sub">{sub}</span> : null}>{title}</SectionHead>
      <div className="bap-list">
        {rows.map(x => (
          <div key={x.name} className={cx('bap-row bap-row--stripe col-honor', x.won ? 'is-gold' : x.state ? 'is-part' : 'is-none')}>
            <span className="bap-row-main"><span className="col-honor-name">{x.name}</span>{x.sub && <span className="col-honor-sub">{x.sub}</span>}</span>
            <span className={cx('col-honor-state', x.won && 'is-won')}>{x.state ?? '–'}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

// ═══ DRAFT STOCK ══════════════════════════════════════════════════════════════════════════════════════════════
// The scouting report: the projection, the track it sits on (rounds, or basketball's top 5 / lottery…), his numbers,
// what scouts like and question, the board at his position.
//   who: the line over the headline · track: [{ label, on }] · nums: [[value, label]] · notes: { like, ask }
//   board: { group, cols: [c1, c2], rows: [{ key, rank, short, name (node), sub, c1, c2, proj, me }], gap: row after a gap }
export function DraftStock({ v, title, who, headline, proj, track, nums, notes, board }) {
  return (
    <>
      <section className="sk-sec">
        <SectionHead end={<span className="col-sub">Scouting report</span>}>{title}</SectionHead>
        <div className="bap-panel bap-panel--raised col-draft">
          <span className="bap-eyebrow">{who}</span>
          <b className="col-draft-head">{headline}</b>
          <span className="col-draft-proj">{proj}</span>
          <ol className="col-draft-track" style={{ '--n': track.length }} aria-label={proj}>
            {track.map(t => <li key={t.label} className={t.on ? 'is-on' : undefined}>{t.label}</li>)}
          </ol>
          <StatStrip items={nums} size={26} />
        </div>
      </section>
      <section className="sk-sec">
        <SectionHead small>What scouts like</SectionHead>
        <ul className="col-notes">{notes.like.map((x, i) => <li key={i}><b>{x.k}</b><span>{x.text}</span></li>)}</ul>
      </section>
      <section className="sk-sec">
        <SectionHead small>The questions</SectionHead>
        <ul className="col-notes is-ask">{notes.ask.map((x, i) => <li key={i}><b>{x.k}</b><span>{x.text}</span></li>)}</ul>
      </section>
      {board?.rows?.length > 0 && (
        <section className="sk-sec">
          <SectionHead small end={<span className="col-sub">{board.group}</span>}>The board</SectionHead>
          <div className="bap-list col-board">
            <div className="col-board-row col-board-head"><span>Rk</span><span>Prospect</span><span>{board.cols[0]}</span><span>{board.cols[1]}</span><span>Proj</span></div>
            {board.rows.map(x => (
              <div key={x.key} style={{ display: 'contents' }}>
                {x.gap && <div className="col-board-gap" aria-hidden="true">···</div>}
                <div className={cx('col-board-row', x.me && 'is-me')}>
                  <span className="col-board-n">{x.rank}</span>
                  <span className="col-board-who"><Logo v={v} short={x.short} size={22} /><span className="bap-row-main"><span className="col-board-name">{x.name}</span><span className="bap-row-sub">{x.sub}</span></span></span>
                  <span className="col-board-v">{x.c1}</span>
                  <span className="col-board-v">{x.c2}</span>
                  <span className="col-board-proj">{x.proj}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

// ═══ THE FINAL REPORT ═════════════════════════════════════════════════════════════════════════════════════════
// The result first (the headline, the record, the OVR, the trophy), the way on under it (one primary, the share key,
// the other ways as secondary keys), then the season; the rail: honours, rewards, the build.
// ways: [{ key, label, onClick, main }] (the first main is the primary) · endActions: a Career's own (in their place)
// a report key's words: the verb, with the school on a small second line (RETURN / Florida International), so no
// school's name ever runs off its key
const wayLabel = w => (w.sub ? <><span className="col-way-l">{w.label}</span><small className="col-way-sub">{w.sub}</small></> : w.label)
export function CollegeFinal({ tone, eyebrow, title, line, record, ovr, trophy = null, note = null, ways = [], endActions = null, onShare = null, rail, children, promo = true }) {
  const main = ways.find(w => w.main) ?? null
  const rest = ways.filter(w => w !== main)
  return (
    <>
      <SimGrid rail={rail}>
        <ResultHero tone={tone} eyebrow={eyebrow} title={title} line={line} record={record} ovr={ovr} trophy={trophy}>
          {note && <p className="col-result-note">{note}</p>}
          {endActions ? <div className="col-end">{endActions}{onShare && <ShareSquare onClick={onShare} />}</div> : (
            <div className="col-ways">
              <div className="bap-actions">
                {main && <PrimaryButton onClick={main.onClick} className={main.sub ? 'col-way--sub' : ''}>{wayLabel(main)}</PrimaryButton>}
                {onShare && <ShareSquare onClick={onShare} />}
              </div>
              {rest.length > 0 && (
                <div className="col-ways-more">
                  {rest.map(w => <button key={w.key} type="button" className={cx('bap-btn bap-btn--block', w.sub && 'col-way--sub')} onClick={w.onClick}>{wayLabel(w)}</button>)}
                </div>
              )}
            </div>
          )}
        </ResultHero>
        {children}
      </SimGrid>
      {promo && <Promo32 />}
    </>
  )
}
