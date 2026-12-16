import { useState, useEffect, useMemo, useRef, useCallback, cloneElement } from 'react'
import Silhouette from './Silhouette'
import QBAvatar from './QBAvatar'
import SiteFooter from './SiteFooter'
import { useTapGuard } from '../lib/tapGuard'
import { useRailOn } from '../lib/ads'
import { IS_APP, APP_LOOK } from '../lib/platform'
import { SeasonShareSheet } from './app/SeasonShare'
import { SOCCER_ATTR, SOCCER_CATEGORIES } from '../data/soccer-attrs'
import { UCL_CLUBS, SOCCER_ALL_CLUBS } from '../data/soccer-clubs'
import { WC_NATIONS, WC_ALL_NATIONS } from '../data/soccer-nations'
import * as SoccerSim from '../utils/soccerSimulation'
import { SOCCER_POOL, SOCCER_SIZE_SLOT } from '../lib/soccerUi'
import { rampAdd } from '../lib/ads'
import { sfx } from '../lib/juice'
import { NameTag } from './app/NameTag'
import { RingCeremony, SeasonRewards } from './app/AppSeason'
import { TrophyArt, TrophyDefs } from './app/TrophyArt'
import { useOnLeave, momentsOn, MomentsToggle, Pulse, useSeasonReveal, useStaged } from './simFlow'
import { MatchCentre, readSpeed } from './SoccerMatchDay'
import { wcTableAt, wcOtherGame, uclMatchdays, uclTableAt, uclRoundOf } from '../lib/soccerMatch'
import { SimFrame, SimHeader, SimGrid, ActionBar, PrimaryButton, ShareSquare, Working, OvrPlate, FigureStage, BuildRows as KitBuildRows, SectionHead, StatSheet, RecordHero, PulseFrame, Ticker, WeekStrip, GameList, EndCard, ResultHero, SheetShell, GoatScreen, GoatHead, GoatChecking, GoatTicker, GoatMiss, GoatBanner, Promo32 } from './sim/SimKit'
import { Bracket as ColBracket } from './sim/College'
import './sim/soccer.css'
import { clubWord } from '../lib/clubWord'
// (lib/seasonDirector.js setMomentsOff, without loading the director)
const setMomentsOff = off => { try { localStorage.setItem('bap_moments_off', off ? '1' : '0') } catch {} }
// The app's season screens run on the website too (as basketball's: BucketSimPage APP_SIM)
const APP_SIM = IS_APP || APP_LOOK

// ═════════════════════════════════════════════════════════════════════════════
// The soccer season page (SoccerApp's 'sim'), on the sim kit (components/sim: SimKit.jsx, the page's own pieces in
// sim/soccer.css) in soccer's chalk white (.bap-sport--soccer). It reads a season from utils/soccerSimulation.js (its
// result contract is at the top of that file) and plays it out, five stages:
//   a club season (pool 'current', the Champions League): the build · the league phase, match by match on the match
//   centre (SoccerMatchDay.jsx: the kit's score bug, speed and skip) · the knockouts, every tie leg by leg over the
//   bracket · UEFA's awards, counted out · the final report.
//   a World Cup (pool 'alltime'): the build · the group · the knockouts, live, over the bracket · the awards
//   (Golden Boot, Golden Ball, Best Young Player) · the final report.
//   (a domestic season kept from before 2026-11-16 plays on the older screens: the league, the cups and Europe, the
//   Ballon d'Or counted down and the Golden Shoe)
// The season is booked once (onFinal) when the league (or the group) has played out, or when the page is left.
// The striker is always the username (userName), never "You".
// ═════════════════════════════════════════════════════════════════════════════

const CLUB_MAP = Object.fromEntries(SOCCER_ALL_CLUBS.map(t => [t.short, t]))
// (an old result's 2026 nations still find their names: WC_ALL_NATIONS; the pick list is the 48 of history)
const NATION_MAP = Object.fromEntries(WC_ALL_NATIONS.map(t => [t.short, t]))
// the tournament's name: the all-time World Cup (WORLD CUP mode since 11-16), or a real year (an old result, Career)
const wcName = (season, fifa = false) => (season === 'All-Time' ? 'All-Time World Cup' : `${fifa ? 'FIFA ' : ''}World Cup ${season ?? ''}`.trim())
const LOGO = { current: '/logos/soccer/', alltime: '/logos/nations/' }
const teamOf = (short, pool) => (pool === 'alltime' ? NATION_MAP : CLUB_MAP)[short] ?? null
import { savePos, saveStop } from '../lib/seasonLive'
const BOOKED = new WeakSet()   // a season is booked once, however often its page opens
const GRADES = ['F', 'D', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S']

// how a broadcaster says it: in the Premier League, in the Bundesliga, but in La Liga, in Serie A, in Ligue 1
const inLeague = name => (/^(la liga|serie a|ligue 1)$/i.test(String(name ?? '').trim()) ? String(name) : `the ${name ?? 'league'}`)
// a match he didn't play, and why (soccerSimulation.js planOf; a moment's 'sit it out': seasonDirector)
const DNP_WHY = { inj: 'INJURED', knock: 'KNOCK', bench: 'UNUSED SUB', rest: 'RESTED' }
const ordinal = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return `${n}${s[(v - 20) % 10] || s[v] || s[0]}` }
const one = v => (v == null || Number.isNaN(+v) ? '–' : (Math.round(v * 10) / 10).toFixed(1))
// a side's 0–100 rating as a grade, against its own pool: the top five leagues' clubs run about 80–100
// (Opta's power rankings), the World Cup's nations about 67–100 (data/soccer-clubs.js, soccer-nations.js)
const SCALE = { current: [78, 100], alltime: [65, 100] }
const teamFrac = (v, pool) => { const [lo, hi] = SCALE[pool] ?? SCALE.current; return Math.max(0, Math.min(1, ((v ?? lo) - lo) / (hi - lo))) }
const teamGrade = (v, pool) => GRADES[Math.round(teamFrac(v, pool) * 11)]
const COMP_TAG = { ucl: 'UCL', uel: 'UEL', uecl: 'UECL', wc: 'WC' }
const STAGE_TAG = { group: 'GRP', r32: 'R32', r16: 'R16', qf: 'QF', sf: 'SF', third: '3RD', final: 'FINAL' }
const STAGE_NAME = { r32: 'Round of 32', r16: 'Round of 16', qf: 'Quarter-finals', sf: 'Semi-finals', third: 'Third-place play-off', final: 'Final' }
const WC_FINISH = {
  'Winners': 'WORLD CUP WINNERS', 'Runners-up': 'RUNNERS-UP', 'Third place': 'THIRD PLACE', 'Fourth place': 'FOURTH PLACE',
  'Quarter-finals': 'OUT IN THE QUARTER-FINALS', 'Round of 16': 'OUT IN THE ROUND OF 16', 'Round of 32': 'OUT IN THE ROUND OF 32', 'Group stage': 'OUT IN THE GROUP STAGE',
}
const BDO_FINISH = { winner: 'BALLON D\'OR WINNER', top3: 'THE BALLON D\'OR PODIUM', top10: 'IN THE BALLON D\'OR TOP 10', nominated: 'BALLON D\'OR NOMINEE' }
// A build's season is the Champions League (since 2026-11-16: utils/soccerSimulation.js uclSeason). A season kept from
// before that is a domestic one, and plays out on the domestic screens as it always did (isUclResult tells them apart).
const UCL_FINISH = {
  'Winners': 'CHAMPIONS LEAGUE WINNERS', 'Runners-up': 'RUNNERS-UP', 'Semi-finals': 'OUT IN THE SEMI-FINALS', 'Quarter-finals': 'OUT IN THE QUARTER-FINALS',
  'Round of 16': 'OUT IN THE ROUND OF 16', 'Knockout play-offs': 'OUT IN THE KNOCKOUT PLAY-OFFS', 'League phase': 'OUT IN THE LEAGUE PHASE',
}
const UCL_TAG = { po: 'PO', r16: 'R16', qf: 'QF', sf: 'SF', final: 'FINAL' }
// the league phase table's bands: 1st-8th the Round of 16, 9th-24th the play-offs, 25th-36th out
const UCL_INFO = { ucl: 8, uel: 16, down: 12 }
const fxTag = m => (m.comp === 'ucl' ? (m.stage === 'md' ? `MD${m.md ?? ''}` : UCL_TAG[m.stage] ?? 'UCL') : null)

// A crest: the club's or the nation's (a club without art gets its code)
// (a side outside the data, Europe's other clubs or a cup's lower-league one, `extra`: its ESPN crest since 2026-11-25,
// the initials if it has none)
function Crest({ short, pool, size = 22, className = '', extra = false }) {
  const [bad, setBad] = useState(false)
  if (!short) return null
  if (bad) return <span className={`so-crest so-crest--txt ${className}`} style={{ width: size, height: size }}>{String(short).slice(0, 3)}</span>
  return <img className={`so-crest ${className}`} src={`${LOGO[pool]}${short}.png`} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setBad(true)} />
}
// who an award entry is: the build is the username
const who = (e, userName) => (e?.isPlayer ? userName : e?.name ?? '–')

// a match's score as the scoreboard reads it (penalties after)
function scoreOf(m) {
  if (!m) return ''
  const pens = m.shootout ? ` (${m.shootout.my}–${m.shootout.opp} pens)` : ''
  return `${m.mySc}–${m.oppSc}${m.et && !m.shootout ? ' aet' : ''}${pens}`
}
const resultOf = m => (m.shootout ? (m.shootout.won ? 'W' : 'L') : m.result)

// ─── The team spin (Simulate Season): a club, or the nation at the World Cup ──
// The kit's dialog (TeamPickerModal's): Spin or Pick, the reel of crests, the one key, the list to search
const ITEM_H = 44, CENTER = 2, COPIES = 8
function TeamReel({ items, spinning, onStop, label, pool }) {
  const track = useRef(null)
  // the row in the middle of the window: one whole copy in, so the rows above it are filled before the first spin
  // (from row 0 the window's top two rows were empty: the wheel looked unfinished)
  const [pos, setPos] = useState(items.length)
  const [anim, setAnim] = useState(false)
  useEffect(() => { if (!spinning) { setAnim(false); setPos(items.length) } }, [items]) // eslint-disable-line react-hooks/exhaustive-deps
  const stopRef = useRef(onStop); stopRef.current = onStop
  useEffect(() => {
    if (!spinning || !items.length) return
    const w = Math.floor(Math.random() * items.length)
    const target = (COPIES - 2) * items.length + w
    setAnim(true); setPos(target)
    const t = setTimeout(() => { stopRef.current?.(items[w]) }, 1750)
    return () => clearTimeout(t)
  }, [spinning]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => Array.from({ length: COPIES }, () => items).flat(), [items])
  return (
    <div className={`reel-outer${spinning ? ' reel-spinning' : ''}`}>
      <div className="reel-label">{label}</div>
      <div className="reel-window">
        <div className="reel-selector" />
        <div ref={track} className="reel-track" style={{ transform: `translate3d(0,${-(pos - CENTER) * ITEM_H}px,0)`, transition: anim ? 'transform 1.6s cubic-bezier(.12,.8,.22,1)' : 'none' }}>
          {rows.map((t, i) => (
            <div key={i} className="reel-row ssp-reel-row" style={{ height: ITEM_H }}>
              <Crest short={t.short} pool={pool} size={26} />
              <span className="ssp-reel-txt"><span className="reel-secondary">{t.name}</span></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
// `pool`: 'current' (a club) or 'alltime' (a nation). Normal builds spin the sides in the build; Sandbox (or
// anyTeam) any of them. Pick lists them to choose from. `teams`: the clubs to deal (a build's: the Champions
// League's 36; Squad Builder hands in the domestic leagues' clubs).
export function SoccerTeamSpin({ pool = 'current', isCustomMode, onTeamSelected, build = {}, anyTeam = false, eyebrow = null, teams = null, onClose = null }) {
  const tapGuard = useTapGuard()
  const all = teams ?? (pool === 'alltime' ? WC_NATIONS : UCL_CLUBS)
  const word = pool === 'alltime' ? 'Nation' : 'Club'
  const [phase, setPhase] = useState('idle')
  const [result, setResult] = useState(null)
  const [mode, setMode] = useState(isCustomMode ? 'pick' : 'spin')
  const [search, setSearch] = useState('')
  const inBuild = useMemo(() => {
    const shorts = [...new Set(Object.values(build).filter(Boolean).map(c => c.team))]
    return shorts.map(s => all.find(t => t.short === s)).filter(Boolean)
  }, [build, all])
  const pickPool = isCustomMode || anyTeam || !inBuild.length ? all : inBuild
  const items = useMemo(() => [...pickPool].sort(() => Math.random() - 0.5), [pickPool])
  const done = useCallback(team => { setResult(team); setPhase('done'); setTimeout(() => onTeamSelected(team), 450) }, [onTeamSelected])
  const shown = useMemo(() => {
    const s = search.trim().toLowerCase()
    return s ? pickPool.filter(t => t.name.toLowerCase().includes(s) || t.short.toLowerCase().includes(s)) : pickPool
  }, [search, pickPool])
  const style = result ? { '--tpm-color': result.color, borderColor: `${result.color}55` } : undefined
  return (
    <div className="tpm-overlay" onClickCapture={tapGuard.onClickCapture}>
      <div className={`tpm-card${mode === 'pick' ? ' tpm-card-pick' : ''}`} style={style}>
        {onClose && !result && phase === 'idle' && <button type="button" className="tpm-x" onClick={onClose} aria-label="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>}
        <div className="tpm-eyebrow">{eyebrow ?? (pool === 'alltime' ? 'The World Cup' : 'Simulate Season')}</div>
        <div className="tpm-heading">{mode === 'pick' ? `Pick a ${word}` : `Spin a ${word}`}</div>
        <div className="tpm-mode-tabs">
          <button className={`tpm-tab${mode === 'spin' ? ' tpm-tab-active' : ''}`} onClick={() => { if (phase !== 'idle') return; setMode('spin'); setResult(null); setSearch(''); setPhase('idle') }}>Spin</button>
          <button className={`tpm-tab${mode === 'pick' ? ' tpm-tab-active' : ''}`} onClick={() => { if (phase !== 'idle') return; setMode('pick'); setResult(null); setPhase('idle') }} disabled={phase !== 'idle'}>Pick</button>
        </div>
        {mode === 'spin' ? (
          <>
            <div className="reels-wrap tpm-reels">
              <div className="reel-tri reel-tri-l" />
              <div className="reels-row"><TeamReel items={items} spinning={phase === 'spinning'} onStop={done} label={SOCCER_POOL[pool].team} pool={pool} /></div>
              <div className="reel-tri reel-tri-r" />
            </div>
            <button className="spin-btn" onClick={() => { if (phase === 'idle') setPhase('spinning') }} disabled={phase !== 'idle'}>SPIN</button>
          </>
        ) : (
          <div className="tpm-pick-wrap">
            {result ? (
              <div className="tpm-result" style={{ '--tpm-color': result.color }}>
                <div className="tpm-result-bg" />
                <Crest short={result.short} pool={pool} size={96} className="tpm-result-logo" />
                <div className="tpm-result-name">{result.name}</div>
                              </div>
            ) : (
              <>
                <div className="tpm-subheading">{pickPool === all ? `Every ${word.toLowerCase()}` : 'From the build'}</div>
                <input className="tpm-pick-search" placeholder={`Search ${pool === 'alltime' ? 'nations' : 'clubs'}…`} value={search} onChange={e => setSearch(e.target.value)} autoComplete="off" />
                <div className="tpm-team-grid">
                  {shown.map(t => (
                    <button key={t.short} className="tpm-team-btn" style={{ '--t-color': t.color }} onClick={() => done(t)}>
                      <Crest short={t.short} pool={pool} size={40} className="tpm-team-logo" />
                      {pool !== 'alltime' && <span className="tpm-team-place">{clubWord(t.name)}</span>}
                                          </button>
                  ))}
                </div>
                {!shown.length && <p className="tpm-pick-none">No {pool === 'alltime' ? 'nation' : 'club'} matches "{search.trim()}".</p>}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Pieces ──────────────────────────────────────────────────────────────────
function Section({ title, aside = null, children, className = '' }) {
  return (
    <section className={`sk-sec ${className}`}>
      <SectionHead small end={aside ? <span className="so-aside">{aside}</span> : null}>{title}</SectionHead>
      {children}
    </section>
  )
}
// his numbers as ruled strips: the two big ones first, then the rest in rows of `small`
// his season, as the broadcast graphic reads it
function StrikerLine({ r, title = 'The season', comps = true }) {
  const all = r.allComps ?? {}
  return (
    <section className="sk-sec">
      <StrikerSheet s={r} title={title} meta={[r.starts != null ? `${r.starts} starts` : null, comps && all.goals != null && all.goals !== r.goals ? `${all.goals} in all comps` : null, r.motm ? `${r.motm} POTM` : null].filter(Boolean).join(', ') || null} />
      {(r.hatTricks > 0 || r.braces > 0 || r.pens > 0 || r.headers > 0) && (
        <p className="so-notes">
          {[r.hatTricks > 0 && `${r.hatTricks} ${r.hatTricks === 1 ? 'hat-trick' : 'hat-tricks'}`, r.braces > 0 && `${r.braces} ${r.braces === 1 ? 'brace' : 'braces'}`,
            r.headers > 0 && `${r.headers} headed`, r.outside > 0 && `${r.outside} from outside the box`, r.pensTaken > 0 && `${r.pens}/${r.pensTaken} penalties`].filter(Boolean).join(', ')}
        </p>
      )}
    </section>
  )
}
// the league table, his club's row lit; Europe and the drop marked down the side
function LeagueTable({ rows = [], pool, info, compact = false }) {
  if (!rows.length) return null
  const n = rows.length
  const zone = pos => (!info ? '' : pos <= (info.ucl ?? 4) ? ' is-ucl' : pos <= (info.ucl ?? 4) + (info.uel ?? 1) ? ' is-uel' : pos > n - (info.down ?? 3) ? ' is-down' : '')
  return (
    <div className="so-table-wrap">
      <table className={`so-table${compact ? ' is-compact' : ''}`}>
        <thead><tr><th className="so-c-pos">#</th><th className="so-c-team">{pool === 'alltime' ? 'Nation' : 'Club'}</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th className="so-c-pts">Pts</th></tr></thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.short} className={`${row.isUs ? 'is-us' : ''}${zone(row.pos)}`}>
              <td className="so-c-pos">{row.pos}</td>
              <td className="so-c-team"><span><Crest short={row.short} pool={pool} size={20} extra={!!row.extra} /><span>{teamOf(row.short, pool)?.name ?? row.name ?? row.short}</span></span></td>
              <td>{row.played}</td><td>{row.wins}</td><td>{row.draws}</td><td>{row.losses}</td>
              <td>{row.gd > 0 ? `+${row.gd}` : row.gd}</td><td className="so-c-pts">{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
const ZoneKey = () => <p className="so-zone-key"><span className="is-ucl">1–8 Round of 16</span><span className="is-uel">9–24 knockout play-offs</span><span className="is-down">25–36 out</span></p>
// match by match: the competition, home or away, the score, his goals and assists, his rating
function Fixtures({ list = [], pool, league, initial = 10 }) {
  const [all, setAll] = useState(false)
  const shown = all ? list : list.slice(0, initial)
  return (
    <>
      <ol className="bap-list so-fx">
        {shown.map((m, i) => {
          const res = resultOf(m)
          const tag = fxTag(m) ?? (m.comp === 'league' ? (league?.short ?? 'LGE') : m.comp === 'cup' ? 'CUP' : m.stage ? STAGE_TAG[m.stage] ?? 'WC' : COMP_TAG[m.comp] ?? String(m.comp).toUpperCase())
          return (
            <li key={i} className={`so-fx-row is-${String(res).toLowerCase()}`}>
              <span className="so-fx-comp">{tag}</span>
              <span className="so-fx-ha">{m.neutral ? 'N' : m.home ? 'H' : 'A'}</span>
              <span className="so-fx-opp"><Crest short={m.opponent} pool={pool} size={22} extra={!!m.oppExtra} /><span>{teamOf(m.opponent, pool)?.name ?? m.oppName ?? m.opponent}</span></span>
              <span className="so-fx-score"><i>{res}</i>{scoreOf(m)}</span>
              <span className="so-fx-line">
                {m.app ? <>{Array.from({ length: Math.min(5, m.goals ?? 0) }, (_, k) => <b key={k} className="so-ball" aria-label="goal" />)}{m.goals > 5 ? <small>+{m.goals - 5}</small> : null}{m.assists > 0 && <small className="so-ast">{m.assists > 1 ? `${m.assists} A` : 'A'}</small>}</> : <small className="so-dnp">{DNP_WHY[m.why] ?? 'DNP'}</small>}
              </span>
              <span className={`so-fx-rt${m.motm ? ' is-motm' : ''}`}>{m.rating != null ? one(m.rating) : ''}</span>
            </li>
          )
        })}
      </ol>
      {list.length > initial && <button type="button" className="sk-textbtn so-more" onClick={() => setAll(a => !a)}>{all ? 'Fewer matches' : `All ${list.length} matches`}</button>}
    </>
  )
}
// a knockout tie as the kit's game row: the round, the opponent, the score (on aggregate over two legs), through or out
function tieRows(ties, pool) {
  return ties.map((t, i) => {
    const legs = t.legs ?? []
    const one1 = legs.length === 1 ? legs[0] : null
    const line = one1 ? scoreOf(one1) : t.agg ? `${t.agg[0]}–${t.agg[1]} agg${t.shootout ? ` (${t.shootout.my}–${t.shootout.opp} pens)` : ''}` : legs.map(scoreOf).join(', ')
    const goals = legs.reduce((s, m) => s + (m.goals ?? 0), 0)
    return {
      key: i, when: t.final ? 'FINAL' : String(t.round ?? t.name ?? 'Tie').split(/\s+/).map(w => (/^\d+$/.test(w) ? w : w[0])).join('').toUpperCase().slice(0, 4),
      logo: teamOf(t.opponent?.short, pool) || !t.opponent?.extra ? `${LOGO[pool]}${t.opponent?.short}.png` : null, vs: '',
      opp: teamOf(t.opponent?.short, pool)?.name ?? t.opponent?.name ?? t.opponent?.short,
      result: t.won ? 'W' : 'L', score: line, line: `${t.won ? (t.final ? 'Won it' : 'Through') : 'Out'}${goals > 0 ? `, ${goals} ${goals === 1 ? 'goal' : 'goals'}` : ''}`,
      tag: t.final ? 'FINAL' : null,
    }
  })
}
// an award's race: the top of the list, the build lit (him in his place when he's further down)
function Race({ list = [], userName, pool, unit = 'goals', n = 6 }) {
  if (!list.length) return null
  const at = list.findIndex(e => e.isPlayer)
  const rows = (at >= n ? [...list.slice(0, n - 1).map((e, i) => [e, i]), [null, -1], [list[at], at]] : list.slice(0, n).map((e, i) => [e, i]))
  return (
    <div className="bap-list so-race">
      {rows.map(([e, i], k) => (e == null ? <div key="gap" className="so-race-gap" aria-hidden="true">···</div> : (
        <div key={k} className={`bap-row bap-row--stripe so-race-row${e.isPlayer ? ' is-me' : ''}`}>
          <span className={`bap-place${i < 3 ? ` is-${i + 1}` : ''}`}>{i + 1}</span>
          <span className="so-race-who"><Crest short={e.team} pool={pool} size={22} /><span className="so-race-name">{e.isPlayer ? <NameTag name={userName} self /> : e.name}</span></span>
          {unit && e[unit] != null ? <b className="so-race-n">{e[unit]}</b> : <span />}
        </div>
      )))}
    </div>
  )
}
// an award: its name, how he did (a gold WINNER, a place, who won it), the race under it
function Award({ title, won, tag, children }) {
  return (
    <section className={`bap-panel so-award${won ? ' is-won' : ''}`}>
      <div className="so-award-head"><b>{title}</b>{tag && <span className={`bap-chip${won ? ' bap-chip--gold' : ' bap-chip--outline'}`}>{tag}</span>}</div>
      {children}
    </section>
  )
}

// ─── Screens ─────────────────────────────────────────────────────────────────
// (basketball's order and buttons: the build · the season · the knockouts · the legacy · the final report)
function ScreenBuild({ result, build, types, onNext, pool, arch, team, momentsPill = null }) {
  const ovr = result?.ovr ?? 0   // (the OVR shows at its value from the first frame: no count-up, owner 11-30)
  const [rows, setRows] = useState(0)
  const filled = types.filter(t => build[t])
  useEffect(() => {
    let i = 0, t = 0
    const tick = () => { if (i >= filled.length) return; i++; setRows(i); t = setTimeout(tick, 80) }
    t = setTimeout(tick, 500)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // the model in his side's colours, every part of the kit
  const mono = useMemo(() => (team ? Object.fromEntries(Object.entries(build).map(([k, v]) => [k, v ? { ...v, teamColor: team.color, teamColor2: team.color2, team: team.short } : v])) : build), [build, team])
  const kitNick = useCallback(c => (teamOf(c?.team, pool)?.name ?? c?.team ?? '').toUpperCase(), [pool])
  // the size the build plays at: height and weight off his Strength player
  const sz = build?.[SOCCER_SIZE_SLOT]
  const plate = <OvrPlate ovr={ovr || result?.ovr} pos={`Striker, ${pool === 'alltime' ? 'All-Time World Cup' : `Champions League ${result?.season ?? ''}`}`} title={arch}
    stats={[[sz?.height ? `${Math.round(sz.height * 2.54)}` : null, 'CM'], [sz?.weight ? `${Math.round(sz.weight * 0.45359)}` : null, 'KG']]} />
  const mom = momentsPill && <div className="sk-optrow"><span><b>Key moments</b></span>{momentsPill}</div>
  return (
    <SimGrid rail={<>
      <div className="bap-panel bap-panel--raised sk-desk">{plate}</div>
      <ActionBar><PrimaryButton onClick={onNext}>{pool === 'alltime' ? 'Simulate World Cup' : 'Simulate season'}</PrimaryButton></ActionBar>
      {mom && <div className="sk-desk sk-sec">{mom}</div>}
    </>} mainLabel="Kick-off" tabs={IS_APP && [{ key: 'build', label: 'The build', desk: 'main', node: (
      <section className="sk-sec">
        <SectionHead small className="is-bare">The build</SectionHead>
        <BuildRows build={build} types={types} pool={pool} rows={rows} />
      </section>
    ) }]}>
      <div className="sk-phone">{plate}</div>
      {mom && <div className="sk-phone sk-sec">{mom}</div>}
      <FigureStage className="so-stage">
        <div className="cr-model cr-model--bucket so-model">
          <Silhouette isSoccer modelOnly build={mono} types={types} attrMap={SOCCER_ATTR} categoriesData={SOCCER_CATEGORIES} logoDir={LOGO[pool]} kitNick={kitNick} />
        </div>
      </FigureStage>
      {/* (the website: the page as it was before the app overhaul) */}
      {!IS_APP && (
        <section className="sk-sec">
          <SectionHead small className="is-bare">The build</SectionHead>
          <BuildRows build={build} types={types} pool={pool} rows={rows} />
        </section>
      )}
    </SimGrid>
  )
}
// the build as the kit's report-card rows (his face, the trait, the player, the grade)
function BuildRows({ build, types, pool, rows = 99 }) {
  return (
    <KitBuildRows reveal={rows} rows={types.filter(t => build[t]).map(t => {
      const d = build[t]
      return { key: t, label: SOCCER_ATTR[t]?.label ?? t, name: d.qbFull, val: d.val, avatar: <QBAvatar photo={d.photo} team={d.team} color={d.teamColor} size={44} logoDir={LOGO[pool]} faceCenter={d.faceCenter} /> }
    })} />
  )
}

// his line over a stretch of matches (the group stage: the three he played)
function lineOf(ms) {
  const played = ms.filter(m => m.app)
  const rated = played.filter(m => m.rating != null)
  return {
    goals: played.reduce((s, m) => s + (m.goals ?? 0), 0), assists: played.reduce((s, m) => s + (m.assists ?? 0), 0), apps: played.length,
    shots: played.reduce((s, m) => s + (m.shots ?? 0), 0), xg: played.reduce((s, m) => s + (m.xg ?? 0), 0),
    avgRating: rated.length ? rated.reduce((s, m) => s + m.rating, 0) / rated.length : null, motm: played.filter(m => m.motm).length,
  }
}
// the wire: what the papers say as the matches come in (the latest one shows)
function wireOf(games, n, { userName, team, isWc, isUcl = false }) {
  const out = []
  const club = team?.name ?? 'The side'
  let run = 0, winless = 0, goals = 0
  const marks = [10, 20, 25, 30, 40]
  for (let i = 0; i < n; i++) {
    const m = games[i]
    const res = resultOf(m)
    const opp = teamOf(m.opponent, isWc ? 'alltime' : 'current')?.name ?? m.oppName ?? m.opponent
    run = res === 'W' ? run + 1 : 0
    winless = res === 'W' ? 0 : winless + 1
    const before = goals
    goals += m.goals ?? 0
    if ((m.goals ?? 0) >= 3) out.push(`Hat-trick for ${userName} against ${opp}`)
    else if ((m.goals ?? 0) === 2 && res === 'W') out.push(`A brace from ${userName} sinks ${opp}`)
    else if (run >= 3 && run % 2 === 1) out.push(`${club} make it ${run} wins in a row`)
    else if (winless >= 4 && winless % 2 === 0) out.push(`${club} without a win in ${winless}`)
    else if (res === 'W' && i === 0) out.push(`${club} open with a win over ${opp}`)
    const mk = marks.find(x => before < x && goals >= x)
    if (mk && !isWc && !isUcl) out.push(`${userName} reaches ${mk} league goals`)
  }
  return out
}
// the record's games for the kit's strip: a win, a draw, a loss
const stripOf = games => games.map(g => ({ won: resultOf(g) === 'W', tie: resultOf(g) === 'D' }))
// where the side finished the group or the league phase, said once: the eyebrow, the head, the record, the band
function StageEnd({ r, isWc, isUcl, compLine }) {
  const lg = r.league ?? {}
  const head = isWc
    ? (r.seed === 1 ? 'Top of the group' : r.madePlayoffs ? `Through in ${ordinal(r.seed)}` : `${ordinal(r.seed)}, out in the group`)
    : isUcl ? (r.seed === 1 ? 'Top of the league phase' : `${ordinal(r.seed ?? 0)} in the league phase`)
    : r.champion ? `${lg.name ?? 'League'} champions` : r.relegated ? 'Relegated' : `${ordinal(r.seed ?? 0)} in ${inLeague(lg.name)}`
  const band = isUcl ? (r.seed <= 8 ? 'Through to the Round of 16' : r.seed <= 24 ? 'Into the knockout play-offs' : 'Out of the competition') : null
  const good = isWc ? r.seed <= 2 : isUcl ? r.seed <= 8 : r.champion
  const out = isWc ? !r.madePlayoffs : isUcl ? r.seed > 24 : r.relegated
  return (
    <EndCard tone={good ? 'champ' : out ? 'out' : 'miss'} eyebrow={compLine} title={head} line={band}>
      <span className="so-record">{r.wins}W, {r.draws}D, {r.losses}L, {r.points} pts, {r.gf}–{r.ga}</span>
    </EndCard>
  )
}

// dr: the season director's reveal (the moments on: SeasonMoments.jsx), else the season plays straight from the result
function ScreenSeason({ r, pool, info, onNext, onDone, userName, adsDisabled, seen, dr = null, M = null, momentsPill = null }) {
  const isWc = pool === 'alltime'
  const isUcl = !isWc && SoccerSim.isUclResult(r)
  // (the Champions League's league phase: eight matches, a beat each, as the World Cup's group)
  const short = isWc || isUcl
  const games = useMemo(() => (dr ? dr.all : isWc ? (r.games ?? []).filter(g => g.stage === 'group') : (r.games ?? [])), [r, isWc, dr?.all])
  const total = games.length
  // basketball's pace: the season in about six seconds (a group's three matches a beat each)
  const sr = useSeasonReveal(total, { pace: isWc ? 850 : isUcl ? 700 : Math.round(5600 / Math.max(1, total)), instant: seen || !!dr })
  const rv = dr ? { n: dr.k, phase: dr.done ? 'done' : 'playing', done: dr.done } : sr
  useEffect(() => { if (rv.done) onDone?.() }, [rv.done]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (rv.done && !adsDisabled && window.innerWidth <= 768) rampAdd([{ type: 'standard_iab_cntr1', selectorId: 'ramp-cntr1-square' }]) }, [rv.done]) // eslint-disable-line react-hooks/exhaustive-deps
  // the season awards, tallied: the Golden Boot, then the Player of the Season, then the button
  const k = useStaged(rv.done, short ? [600] : [2700, 3050, 4100, 4700], seen)
  const shown = dr ? dr.games : games.slice(0, rv.n)
  const W = shown.filter(g => resultOf(g) === 'W').length, D = shown.filter(g => resultOf(g) === 'D').length, L = shown.length - W - D
  const wireOwn = useMemo(() => (dr ? [] : wireOf(games, rv.n, { userName, team: r.team, isWc, isUcl })), [games, rv.n, !!dr]) // eslint-disable-line react-hooks/exhaustive-deps
  const wire = dr ? dr.headlines.filter(h => h.at <= dr.k).map(h => h.text) : wireOwn
  const lg = r.league ?? {}
  const gb = r.goldenBoot, poty = r.playerOfSeason
  const cta = short ? (r.madePlayoffs ? 'Enter the knockouts' : 'The knockouts') : 'Enter the knockouts'
  const compLine = isWc ? `${wcName(r.season, true)}, Group ${r.conference}` : isUcl ? `Champions League ${r.season}, League phase` : `${lg.name}, ${r.season}`
  if (rv.phase === 'loading') return <SimGrid><Working label={isWc ? 'Simulating the group' : isUcl ? 'Simulating the league phase' : 'Simulating season'} /></SimGrid>
  const ready = rv.done && (short ? k >= 1 : k >= 4)
  return (
    <SimGrid rail={<>
      {ready && <ActionBar><PrimaryButton onClick={onNext}>{cta}</PrimaryButton></ActionBar>}
      {!IS_APP && rv.done && !short && gb?.race?.length > 0 && (
        <Section title="Golden Boot race" aside={gb.rank ? `${userName}, ${ordinal(gb.rank)}` : null}>
          <Race list={gb.race.some(e => e.isPlayer) ? gb.race : [...gb.race, { isPlayer: true, team: r.team?.short, goals: gb.goals }]} userName={userName} pool="current" />
        </Section>
      )}
      {!adsDisabled && rv.done && <div id="ramp-cntr1-square" className="simp-season-ad" />}
    </>} mainLabel="Season" tabs={IS_APP && rv.done ? [
      { key: 'table', label: 'Table', desk: 'main', node: isWc
        ? <Section title={`Group ${r.conference}`}><LeagueTable rows={r.standings} pool="alltime" compact /></Section>
        : isUcl ? (
          <Section title="The table" aside={`${r.standings?.length ?? 36} clubs`}>
            <LeagueTable rows={r.standings} pool="current" info={UCL_INFO} />
            <ZoneKey />
            {r.team?.inPlaceOf && <p className="so-notes">{r.team.name} play in the place of {r.standings.find(x => x.short === r.team.inPlaceOf)?.name ?? teamOf(r.team.inPlaceOf, 'current')?.name ?? r.team.inPlaceOf}, in pot {r.team.pot}.</p>}
          </Section>
        )
        : <Section title="The table" aside={r.qualified ? { ucl: 'Champions League next season', uel: 'Europa League next season', uecl: 'Conference League next season' }[r.qualified] : null}><LeagueTable rows={r.standings} pool="current" info={info} /></Section> },
      { key: 'matches', label: 'Matches', desk: 'main', node: <>
        {isWc ? <GroupLine ms={games} /> : isUcl ? <GroupLine ms={shown} title="The league phase" /> : <StrikerLine r={r} title={`The ${lg.name ?? 'league'} season`} comps={false} />}
        <Section title={isWc ? 'The group games' : 'Match by match'}><Fixtures list={games} pool={pool} league={lg} initial={isWc ? 3 : isUcl ? 8 : 10} /></Section>
      </> },
      !short && (gb || poty) && { key: 'awards', label: 'Awards', desk: 'main', node: (
        <section className="sk-sec">
          <SectionHead small>Season awards</SectionHead>
          {k === 0 && <Working label="Tallying the votes" ms={2600} />}
          {k >= 2 && gb && (
            <Award title={gb.name ?? 'Golden Boot'} won={gb.won} tag={gb.won ? (gb.shared ? 'Shared' : 'Winner') : `${ordinal(gb.rank)}, ${gb.goals} goals`}>
              <p className="so-award-note">{gb.won ? `${userName}, ${gb.goals} league goals.` : `Won by ${who(gb.winner, userName)}${gb.winner?.goals != null ? `, ${gb.winner.goals} goals` : ''}.`}</p>
            </Award>
          )}
          {k >= 3 && poty && (
            <Award title={poty.name ?? 'Player of the Season'} won={poty.won} tag={poty.won ? 'Winner' : `Won by ${who(poty.winner, userName)}`}>
              {r.teamOfSeason && <p className="so-award-note">Named in the Team of the Season.</p>}
            </Award>
          )}
        </section>
      ) },
      !short && gb?.race?.length > 0 && { key: 'boot', label: 'Golden Boot', node: (
        <Section title="Golden Boot race" aside={gb.rank ? `${userName}, ${ordinal(gb.rank)}` : null}>
          <Race list={gb.race.some(e => e.isPlayer) ? gb.race : [...gb.race, { isPlayer: true, team: r.team?.short, goals: gb.goals }]} userName={userName} pool="current" />
        </Section>
      ) },
    ] : null}>
      <SectionHead end={momentsPill}>{isWc ? `Group ${r.conference}` : isUcl ? 'League phase' : lg.name ?? 'The league'}</SectionHead>
      <RecordHero w={W} draws={D} l={L} label={`${W * 3 + D} pts, ${total - shown.length > 0 ? `${total - shown.length} ${isWc ? 'to play' : 'matches left'}` : isWc ? 'the group is done' : isUcl ? 'the league phase is done' : 'full time on the season'}`} />
      {!isWc && <PulseFrame keys={['Knockout pace', 'Level']}><Pulse games={shown} all={games} pace={dr ? 150 : isUcl ? 700 : Math.round(5600 / Math.max(1, total))} total={total} step={g => (resultOf(g) === 'W' ? 1 : resultOf(g) === 'D' ? 0 : -1)} need={Math.round(total * 0.3)} /></PulseFrame>}
      <Ticker items={wire} />
      {dr && M && <M.MomentsLayer dr={dr} userName={userName} part="moment" />}
      <WeekStrip tieWord="D" games={stripOf(games)} revealed={shown.length} total={total} per={total > 24 ? Math.ceil(total / 2) : 0} />
      {/* (the milestones under the W-D-L strip, owner 11-30) */}
      {dr && M && <M.MomentsLayer dr={dr} userName={userName} part="milestones" />}
      {IS_APP && rv.done && <StageEnd r={r} isWc={isWc} isUcl={isUcl} compLine={compLine} />}
      {/* (the website: the page as it was before the app overhaul) */}
      {!IS_APP && rv.done && (
        <>
          <StageEnd r={r} isWc={isWc} isUcl={isUcl} compLine={compLine} />
          {isWc
            ? <Section title={`Group ${r.conference}`}><LeagueTable rows={r.standings} pool="alltime" compact /></Section>
            : isUcl ? (
              <Section title="The table" aside={`${r.standings?.length ?? 36} clubs`}>
                <LeagueTable rows={r.standings} pool="current" info={UCL_INFO} />
                <ZoneKey />
                {r.team?.inPlaceOf && <p className="so-notes">{r.team.name} play in the place of {r.standings.find(x => x.short === r.team.inPlaceOf)?.name ?? teamOf(r.team.inPlaceOf, 'current')?.name ?? r.team.inPlaceOf}, in pot {r.team.pot}.</p>}
              </Section>
            )
            : <Section title="The table" aside={r.qualified ? { ucl: 'Champions League next season', uel: 'Europa League next season', uecl: 'Conference League next season' }[r.qualified] : null}><LeagueTable rows={r.standings} pool="current" info={info} /></Section>}
          {isWc ? <GroupLine ms={games} /> : isUcl ? <GroupLine ms={shown} title="The league phase" /> : <StrikerLine r={r} title={`The ${lg.name ?? 'league'} season`} comps={false} />}
          <Section title={isWc ? 'The group games' : 'Match by match'}><Fixtures list={games} pool={pool} league={lg} initial={isWc ? 3 : isUcl ? 8 : 10} /></Section>
          {!short && (gb || poty) && (
            <section className="sk-sec">
              <SectionHead small>Season awards</SectionHead>
              {k === 0 && <Working label="Tallying the votes" ms={2600} />}
              {k >= 2 && gb && (
                <Award title={gb.name ?? 'Golden Boot'} won={gb.won} tag={gb.won ? (gb.shared ? 'Shared' : 'Winner') : `${ordinal(gb.rank)}, ${gb.goals} goals`}>
                  <p className="so-award-note">{gb.won ? `${userName}, ${gb.goals} league goals.` : `Won by ${who(gb.winner, userName)}${gb.winner?.goals != null ? `, ${gb.winner.goals} goals` : ''}.`}</p>
                </Award>
              )}
              {k >= 3 && poty && (
                <Award title={poty.name ?? 'Player of the Season'} won={poty.won} tag={poty.won ? 'Winner' : `Won by ${who(poty.winner, userName)}`}>
                  {r.teamOfSeason && <p className="so-award-note">Named in the Team of the Season.</p>}
                </Award>
              )}
            </section>
          )}
        </>
      )}
    </SimGrid>
  )
}
// a striker's stat block (the kit's StatSheet): apps, goals and assists, the expected goals, the shots, the rating;
// the season line and per match, goals in the club's colour
function StrikerSheet({ s, title, name, meta = null, color = null }) {
  const apps = s.apps ?? 0
  const pm = v => (apps > 0 && v != null ? (v / apps).toFixed(2) : null)
  const cols = [['apps', 'APPS'], ['g', 'G'], ['a', 'A'], ['xg', 'xG'], ['sh', 'SH'], ['rtg', 'RTG']].map(([key, label]) => ({ key, label }))
  return <StatSheet title={title} name={name} meta={meta} cols={cols} per={6} lead="g" color={color} rows={[
    { label: 'Season', cells: { apps, g: s.goals ?? 0, a: s.assists ?? 0, xg: one(s.xg), sh: s.shots ?? null, rtg: one(s.avgRating) } },
    { label: 'Per match', cells: { g: pm(s.goals ?? 0), a: pm(s.assists ?? 0), xg: pm(s.xg), sh: pm(s.shots) } },
  ]} />
}
function GroupLine({ ms, title = 'The group stage' }) {
  const s = lineOf(ms)
  return (
    <section className="sk-sec"><StrikerSheet s={s} title={title} meta={s.motm ? `${s.motm} POTM` : null} /></section>
  )
}

// ── The match day: the group (the league phase), match by match, live ────────
// The season director (the moments on: a Champions League season on the app's look) is driven a match at a time:
// before each match its stops are opened (lib/seasonDirector.js; a story card comes up before kick-off, an in-match
// moment at its minute inside the live match), and after each one it looks at the match for the milestones.
// Without a director the matches are the result's. A kept season (lib/seasonLive.js) saves its place as it goes.
const momentMinute = mo => { const t = `${mo?.title ?? ''} ${mo?.body ?? ''}`; const x = /(\d{2,3})(?:st|nd|rd|th)\s+minute/i.exec(t) ?? /(\d{2,3})'/.exec(t); const v = x ? Number(x[1]) : 84; return Math.max(60, Math.min(89, v)) }
function useMatchDriver({ director, total, live = null, onFinal = null, start = 0 }) {
  const [k, setK] = useState(() => {
    if (!director) return start
    if (!live) return 0
    const k0 = Math.min(Math.max(0, live.k | 0), director.total)
    for (let i = (live.snapK | 0) + 1; i <= k0; i++) director.observe(i)
    return k0
  })
  const [moment, setMoment] = useState(() => (live && director ? live.moment ?? null : null))
  const [fresh, setFresh] = useState([])
  const [record, setRecord] = useState(null)
  const [done, setDone] = useState(false)
  const [tick, setTick] = useState(0)
  const stopIdx = useRef(live && director ? live.stopIdx | 0 : 0)
  const fin = useRef(onFinal); fin.current = onFinal
  const keep = (at, mo) => { if (live && director) saveStop(live, { snap: director.snapshot(), snapK: at, stopIdx: stopIdx.current, moment: mo }) }
  // the stops due before match k is played (and, after the last match, the knockouts' stop, then the season booked)
  useEffect(() => {
    if (!director || moment || done) return
    let stop = director.stops[stopIdx.current]
    while (stop && k >= stop.at) {
      const mo = director.open(stop)
      stopIdx.current++
      keep(k, mo || null)
      if (mo) { setMoment(mo); return }
      stop = director.stops[stopIdx.current]
    }
    if (k >= director.total) { const f = director.finalize(); setDone(true); fin.current?.(f) }
  }, [k, moment, done, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const step = next => {
    if (director) {
      const hits = director.observe(next)
      if (hits.length) {
        setFresh(f => [...f, ...hits])
        if (hits.find(h => h.record)) setRecord(director.records[director.records.length - 1])
        else if (hits.some(h => h.big)) sfx('chime')
      }
      if (live) savePos(live, { k: next })
    }
  }
  // (a moment still open when the match is left, its match skipped to full time past the minute it was due: it goes
  // with that match, or the next match picks it up and holds at its minute under the wrong fixture)
  const passed = at => { if (moment) { setMoment(null); keep(at, null) } }
  const played = () => { const next = Math.min(total, k + 1); step(next); passed(next); setK(next) }
  // straight on: to the next moment (the moments still stop it), or to the end
  const simOn = () => {
    let to = total
    if (director) { const s = director.stops[stopIdx.current]; if (s && s.at > k) to = Math.min(total, s.at) }
    for (let i = k + 1; i <= to; i++) step(i)
    passed(to)
    setK(to)
  }
  const choose = option => { const out = director.choose(moment, option); keep(k, null); return out }
  const clear = () => { setMoment(null); setTick(t => t + 1) }
  const turnOff = () => { setMomentsOff(true); window.dispatchEvent(new Event('bap:moments-off')); keep(k, null); clear() }
  return { k, moment, fresh, record, clearRecord: () => setRecord(null), done: director ? done : k >= total, played, simOn, choose, clear, turnOff }
}

// the table part way through: his row and the rows around it (the Champions League's 36), the whole of it a tap away
function TableNow({ rows, pool, info = null, title, aside = null, around = 0, notes = null }) {
  const [all, setAll] = useState(false)
  if (!rows?.length) return null
  const at = rows.findIndex(x => x.isUs)
  const cut = around && !all && rows.length > around * 2 + 3
  const shown = cut ? rows.filter((x, i) => Math.abs(i - at) <= around || i === 0) : rows
  return (
    <Section title={title} aside={aside} className="smd-table">
      <LeagueTable rows={shown} pool={pool} info={info} compact />
      {notes}
      {cut || all ? <button type="button" className="sk-textbtn so-more" onClick={() => setAll(a => !a)}>{all ? 'Around them only' : `All ${rows.length} clubs`}</button> : null}
    </Section>
  )
}
// another match's line: Japan 1–1 Ghana
function OtherLine({ h, a, hs, as, pool, note = null }) {
  return (
    <li className="smd-other">
      <span className="smd-other-t"><Crest short={h} pool={pool} size={18} /><span>{teamOf(h, pool)?.name ?? h}</span></span>
      <b>{hs}–{as}{note ? <small className="smd-other-note">{note}</small> : null}</b>
      <span className="smd-other-t is-r"><span>{teamOf(a, pool)?.name ?? a}</span><Crest short={a} pool={pool} size={18} /></span>
    </li>
  )
}
const ctxTeam = (short, pool, extra = {}) => { const t = teamOf(short, pool); return { short, name: t?.name ?? extra.name ?? short, color: t?.color ?? extra.color, color2: t?.color2 ?? extra.color2, att: t?.att ?? extra.att, def: t?.def ?? extra.def } }
const crestNode = pool => (short, size, className = '', extra = false) => <Crest short={short} pool={pool} size={size} className={className} extra={extra} />
const logoUrl = pool => short => (teamOf(short, pool) ? `${LOGO[pool]}${short}.png` : null)

function ScreenMatchDay({ r, pool, onNext, onDone, userName, seen, director = null, M = null, kept = null, onFinal = null, play, speed, setSpeed, paused, setPaused }) {
  const isWc = pool === 'alltime'
  const team = r.team
  const us = team?.short
  const games0 = useMemo(() => (isWc ? (r.games ?? []).filter(g => g.stage === 'group') : (r.games ?? [])), [r, isWc])
  const total = director ? director.total : games0.length
  const drv = useMatchDriver({ director, total, live: kept, onFinal, start: seen ? games0.length : 0 })
  const k = drv.k
  // the league phase / the group plays out like every other sport's regular season (owner 11-30): no MATCH DAY switch,
  // the matches tick in one after another with the record climbing (the kit's season board: the record, the points
  // pace, the wire, the milestones, the W-D-L strip), stopping only for a key moment; a moment inside a match plays
  // that match live (it holds for the tap at full time), and the knockouts are the ones played live
  const drvRef = useRef(drv); drvRef.current = drv
  const [liveK, setLiveK] = useState(-1)
  useEffect(() => { if (drv.moment?.inGame) setLiveK(k) }, [drv.moment]) // eslint-disable-line react-hooks/exhaustive-deps
  const pace = isWc ? 900 : 650
  useEffect(() => {
    if (seen || drv.moment || k >= total || liveK === k) return undefined
    const t = setTimeout(() => { const d = drvRef.current; if (!d.moment && d.k === k && d.k < total) d.played() }, k === 0 ? 500 : pace)
    return () => clearTimeout(t)
  }, [k, drv.moment, liveK]) // eslint-disable-line react-hooks/exhaustive-deps
  const games = director ? director.games : games0
  const [held, setHeld] = useState(false)
  const [outcome, setOutcome] = useState(null)
  useEffect(() => { setHeld(false); setOutcome(null) }, [k])
  useEffect(() => { if (drv.done) onDone?.() }, [drv.done]) // eslint-disable-line react-hooks/exhaustive-deps
  const mds = useMemo(() => (!isWc && r.leaguePhase ? uclMatchdays(r.leaguePhase, us) : []), [r.leaguePhase, us, isWc])
  // the record counts a match from its full time (the table after it shows then too)
  const [ftK, setFtK] = useState(-1)
  const counted = Math.min(total, ftK === k ? k + 1 : k)
  const shown = games.slice(0, counted)
  const W = shown.filter(g => resultOf(g) === 'W').length, D = shown.filter(g => resultOf(g) === 'D').length, L = shown.length - W - D
  const compLine = isWc ? `${wcName(r.season)}, Group ${r.conference}` : `Champions League ${r.season}, League phase`
  const tableAt = n => (isWc ? wcTableAt(r.groupGames, r.standings, n, director ? games.slice(0, n) : null, us) : uclTableAt(r.leaguePhase, mds, n, r.standings, director ? games.slice(0, n) : null, us))
  const ctxFor = m => ({ key: `${r.season}|${us}|${isWc ? 'wc' : 'ucl'}|${m.g ?? ''}`, userName, pool, us: ctxTeam(us, pool, team), them: ctxTeam(m.opponent, pool, { name: m.oppName }), crest: crestNode(pool), logo: logoUrl(pool) })
  const momentsLayer = M && (drv.moment || drv.fresh.length || drv.record) ? (
    <M.MomentsLayer userName={userName} dr={{
      moment: drv.moment && (!drv.moment.inGame || held || k >= total) ? drv.moment : null, fresh: drv.fresh, record: drv.record, clearRecord: drv.clearRecord, turnOff: () => { const mo = drv.moment; drv.turnOff(); if (mo?.inGame) setOutcome({ to: games[k], line: null }) },
      choose: o => {
        const mo = drv.moment
        const out = drv.choose(o)
        setTimeout(() => { if (mo?.inGame) setOutcome({ to: director.games[k], line: out?.line ?? null }); drv.clear() }, out ? 1900 : 700)
        return out
      },
    }} />
  ) : null
  // the record so far, over the strip of matches
  const top = (
    <div className="so-mdtop">
      <SectionHead small end={<span className="so-aside">{`${W}W ${D}D ${L}L, ${W * 3 + D} pts`}</span>}>{isWc ? `Group ${r.conference}` : 'League phase'}</SectionHead>
      <WeekStrip tieWord="D" games={stripOf(games.slice(0, total))} revealed={counted} total={total} />
    </div>
  )

  // ── the group (the league phase) played out: where they finished ──
  if (k >= total) {
    const waiting = director && !drv.done
    return (
      <SimGrid rail={!waiting ? <>
        <ActionBar><PrimaryButton onClick={onNext}>{r.madePlayoffs ? 'Enter the knockouts' : 'The knockouts'}</PrimaryButton></ActionBar>
        {!IS_APP && <GroupLine ms={games} title={isWc ? 'The group stage' : 'The league phase'} />}
      </> : null} mainLabel="Summary" tabs={waiting || !IS_APP ? null : [
        { key: 'table', label: 'Table', desk: 'main', node: isWc
          ? <Section title={`Group ${r.conference}`}><LeagueTable rows={r.standings} pool="alltime" compact /></Section>
          : <TableNow rows={r.standings} pool="current" info={UCL_INFO} title="The table" aside={`${r.standings?.length ?? 36} clubs`} around={4} notes={<ZoneKey />} /> },
        { key: 'matches', label: 'Matches', desk: 'main', node: <Section title={isWc ? 'The group games' : 'Match by match'}><Fixtures list={games} pool={pool} initial={8} /></Section> },
        { key: 'line', label: 'Stats', node: <GroupLine ms={games} title={isWc ? 'The group stage' : 'The league phase'} /> },
      ]}>
        {momentsLayer && cloneElement(momentsLayer, { part: 'moment' })}
        {!waiting && (
          <>
            {top}
            {momentsLayer && cloneElement(momentsLayer, { part: 'milestones' })}
            <StageEnd r={r} isWc={isWc} isUcl={!isWc} compLine={compLine} />
            {/* (the website: the page as it was before the app overhaul) */}
            {!IS_APP && (isWc
              ? <Section title={`Group ${r.conference}`}><LeagueTable rows={r.standings} pool="alltime" compact /></Section>
              : <TableNow rows={r.standings} pool="current" info={UCL_INFO} title="The table" aside={`${r.standings?.length ?? 36} clubs`} around={4} notes={<ZoneKey />} />)}
            {!IS_APP && <Section title={isWc ? 'The group games' : 'Match by match'}><Fixtures list={games} pool={pool} initial={8} /></Section>}
          </>
        )}
      </SimGrid>
    )
  }

  // ── the run of matches ticking in (everything but a match with a moment inside it) ──
  if (liveK !== k && !drv.moment?.inGame) {
    const wire = wireOf(games, counted, { userName, team, isWc, isUcl: !isWc })
    return (
      <SimGrid rail={counted > 0 ? <section className="sk-sec"><SectionHead small count={`${counted}/${total}`}>{isWc ? 'The group games' : 'Match by match'}</SectionHead><Fixtures list={shown} pool={pool} initial={8} /></section> : null}>
        <SectionHead>{isWc ? `Group ${r.conference}` : 'League phase'}</SectionHead>
        <RecordHero w={W} draws={D} l={L} label={`${W * 3 + D} pts, ${total - counted > 0 ? `${total - counted} ${isWc ? 'to play' : 'matches left'}` : isWc ? 'the group is done' : 'the league phase is done'}`} />
        {!isWc && <PulseFrame keys={['Knockout pace', 'Level']}><Pulse games={shown} all={games} total={total} step={g => (resultOf(g) === 'W' ? 1 : resultOf(g) === 'D' ? 0 : -1)} need={Math.round(total * 0.3)} /></PulseFrame>}
        <Ticker items={wire} />
        {momentsLayer && cloneElement(momentsLayer, { part: 'moment' })}
        <WeekStrip tieWord="D" games={stripOf(games.slice(0, total))} revealed={counted} total={total} />
        {momentsLayer && cloneElement(momentsLayer, { part: 'milestones' })}
      </SimGrid>
    )
  }

  // ── a match with a moment inside it, played live ──
  const m = games[k]
  const label = isWc ? `Group ${r.conference}, Matchday ${k + 1}` : `League phase, Matchday ${m.md ?? k + 1}`
  const inGame = drv.moment?.inGame
  const tAfter = tableAt(k + 1)
  const other = isWc ? wcOtherGame(r.groupGames, k + 1, us) : null
  const round = !isWc ? uclRoundOf(r.leaguePhase, mds, k + 1, r.standings) : []
  const after = (
    <>
      {isWc
        ? tAfter && <Section title={`Group ${r.conference}, after matchday ${k + 1}`} className="smd-table"><LeagueTable rows={tAfter} pool="alltime" compact />{other && <ul className="smd-others"><li className="smd-others-h">Elsewhere in Group {r.conference}</li><OtherLine h={other[1]} a={other[2]} hs={other[3]} as={other[4]} pool={pool} /></ul>}</Section>
        : tAfter && <TableNow rows={tAfter} pool="current" info={UCL_INFO} title={`The table, after matchday ${k + 1}`} around={3}
            notes={round.length > 0 && <ul className="smd-others"><li className="smd-others-h">Around Europe</li>{round.map((x, i) => <OtherLine key={i} h={x[0]} a={x[1]} hs={x[2]} as={x[3]} pool={pool} />)}</ul>} />}
    </>
  )
  return (
    <div className="smd-screen">
      {top}
      {drv.moment && !inGame ? momentsLayer : (
        <MatchCentre key={`${k}-${director ? 'd' : 'r'}`} item={{ m, label, kicker: isWc ? wcName(r.season, true) : `Champions League, ${m.home ? 'Home' : 'Away'}`, before: null, cap: inGame ? momentMinute(drv.moment) : null }}
          ctx={ctxFor(m)} play={drv.moment ? 'live' : play} speed={speed} paused={paused} onSpeed={v => { setSpeed(v); setPaused(false) }} onPause={() => setPaused(p => !p)}
          onNext={() => drv.played()} nextLabel={k + 1 >= total ? (isWc ? 'The group table' : 'The final table') : 'Next match'}
          after={after} onHeld={() => setHeld(true)} onFullTime={() => setFtK(k)} moment={inGame && held ? momentsLayer : (!drv.moment ? momentsLayer : null)} outcome={outcome}
          simAll={k + 1 < total ? <button type="button" className="sk-textbtn" onClick={drv.simOn}>{isWc ? 'Sim the rest of the group' : 'Sim the rest of the league phase'}</button> : null} />
      )}
    </div>
  )
}

// ── The knockouts: every match he plays, live, over the bracket ──────────────
const tieLine = t => {
  const legs = t.legs ?? []
  if (legs.length === 1) return scoreOf(legs[0])
  return t.agg ? `${t.agg[0]}–${t.agg[1]} on aggregate${t.shootout ? ` (${t.shootout.my}–${t.shootout.opp} pens)` : ''}` : legs.map(scoreOf).join(', ')
}
const trophyArt = (cls = 'so-trophy') => <span className={cls}><TrophyDefs /><TrophyArt kind="mvp" shine={1} /></span>
function ScreenKnockouts({ r, pool, onNext, userName, adsDisabled, seen, onSeen, play, speed, setSpeed, paused, setPaused }) {
  const isWc = pool === 'alltime'
  const isUcl = !isWc && SoccerSim.isUclResult(r)
  const ties = useMemo(() => (r.playoffRounds ?? []).filter(t => t?.legs?.length), [r])
  const legs = useMemo(() => ties.flatMap((t, ti) => t.legs.map((m, li) => ({ t, ti, li, m }))), [ties])
  const team = r.team
  const us = team?.short
  const compName = t => (isWc ? 'World Cup' : isUcl ? 'Champions League' : t.comp === 'cup' ? (r.cup?.name ?? 'The Cup') : (r.europe?.name ?? 'Europe'))
  const roundName = t => (isWc ? (STAGE_NAME[t.legs?.[0]?.stage] ?? t.name) : t.name)
  const title = t => (isWc || isUcl ? roundName(t) : `${compName(t)} ${roundName(t)}`)
  const oppOf = t => teamOf(t.opponent?.short, pool)?.name ?? t.opponent?.name ?? t.opponent?.short
  const last = ties[ties.length - 1]
  const champ = isWc ? !!r.champion : !!(last?.final && last.won)
  const seen0 = useRef(seen).current
  const [j, setJ] = useState(seen ? legs.length : 0)
  const [ringOpen, setRingOpen] = useState(false)
  const end = j >= legs.length
  useEffect(() => { if (end) onSeen?.() }, [end]) // eslint-disable-line react-hooks/exhaustive-deps
  // the title: the trophy comes up with the result, and the ring ceremony (the app's look) a beat after it
  useEffect(() => {
    if (!end || !champ || seen0) return undefined
    sfx('claim')
    if (!APP_SIM) return undefined
    const t = setTimeout(() => setRingOpen(true), 1300)
    return () => clearTimeout(t)
  }, [end]) // eslint-disable-line react-hooks/exhaustive-deps
  const nextLbl = isWc || isUcl ? 'The awards' : 'Ballon d\'Or'
  const tiesDone = end ? ties.length : legs.slice(0, j).filter(x => x.li === x.t.legs.length - 1).length
  const uclUpto = end ? 99 : (ties[tiesDone]?.roundIndex ?? 99)
  // the bracket on the college bracket's columns (crests, codes, the scores once a round is played)
  const bv = { team: { short: us }, logo: s => `${LOGO[pool]}${s}.png`, logoLight: s => `${LOGO[pool]}${s}.png`, school: s => teamOf(s, pool)?.name ?? s }
  const pens = (g, p, i) => (p ? <>{g}<small className="so-pens">({p[i]})</small></> : g)
  const bracket = isWc && r.bracket
    ? <Section title="The bracket" className="smd-bracket"><ColBracket v={bv} abbr through={end ? 99 : tiesDone} scoresThrough={end ? 99 : tiesDone - 1}
        rounds={['r32', 'r16', 'qf', 'sf', 'final'].filter(x => (x === 'final' ? r.bracket.final : r.bracket[x]?.length)).map(x => ({ name: STAGE_NAME[x] ?? x, games: (x === 'final' ? [r.bracket.final] : r.bracket[x]).map(m => ({ a: m.home, b: m.away, aSc: pens(m.hs, m.pens, 0), bSc: pens(m.as, m.pens, 1), winner: m.winner })) }))} /></Section>
    : isUcl && r.bracket ? <Section title="The bracket" className="smd-bracket" aside={`${ordinal(r.seed ?? 0)} of ${r.standings?.length ?? 36} in the league phase`}>
        <ColBracket v={bv} abbr={s => clubWord(teamOf(s, pool)?.name, true) ?? ''} through={uclUpto} scoresThrough={uclUpto - 1}
          rounds={[['po', 'Play-offs'], ['r16', 'Round of 16'], ['qf', 'Quarter-finals'], ['sf', 'Semi-finals'], ['final', 'Final']].map(([x, name]) => ({ name, games: (r.bracket[x] ?? []).map(t => ({ a: t.a, b: t.b, aSc: pens(t.sa, t.pens, 0), bSc: pens(t.sb, t.pens, 1), winner: t.winner })) }))} /></Section>
    : !isWc && !isUcl ? (
      <Section title="The road">
        {r.europe && <p className="so-notes"><b>{r.europe.name}</b>: {ordinal(r.europe.position ?? 0)} in the league phase{r.europe.table?.length ? ` of ${r.europe.table.length}` : ''}{r.europe.result === 'League phase' ? ', out' : ''}</p>}
        {tiesDone > 0 && <GameList rows={tieRows(ties.slice(0, tiesDone).map(x => ({ ...x, name: title(x) })), pool)} />}
      </Section>
    ) : null
  const cta = <ActionBar><PrimaryButton onClick={onNext}>{nextLbl}</PrimaryButton></ActionBar>
  const head = <SectionHead>{isWc ? 'The knockouts' : isUcl ? 'Champions League knockouts' : 'Cups & Europe'}</SectionHead>

  if (isWc && !r.madePlayoffs) return <SimGrid rail={cta}>{head}<EndCard tone="out" eyebrow="The knockouts" title="Out in the group stage" line={`${ordinal(r.seed ?? 0)} in Group ${r.conference}`} /></SimGrid>
  if (isUcl && (!r.madePlayoffs || !ties.length)) return <SimGrid rail={cta}>{head}<EndCard tone="out" eyebrow="The knockouts" title="Out in the league phase" line={`${ordinal(r.seed ?? 0)} of ${r.standings?.length ?? 36}. The top 24 go through.`} />{bracket}</SimGrid>
  if (!ties.length) return <SimGrid rail={cta}>{head}<EndCard tone="miss" eyebrow="Cups & Europe" title="No cup run" line="No knockout football this season." /></SimGrid>

  if (end) {
    const wonFinals = ties.filter(x => x.final && x.won && x !== last).map(compName)
    const endTitle = isWc
      ? ({ 'Runners-up': 'Lost the final', 'Third place': 'Third place', 'Fourth place': 'Fourth place' }[r.finish] ?? 'Knocked out')
      : last?.final ? 'Lost the final' : 'Knocked out'
    return (
      <SimGrid rail={IS_APP ? cta : <>{cta}<Section title="Match by match"><Fixtures list={legs.map(x => x.m)} pool={pool} initial={20} /></Section></>} mainLabel="Result" tabs={IS_APP && [{ key: 'matches', label: 'Matches', node: <Section title="Match by match"><Fixtures list={legs.map(x => x.m)} pool={pool} initial={20} /></Section> }]}>
        {head}
        {champ
          ? <EndCard tone="champ" eyebrow={roundName(last)} title={isWc ? 'World champions' : `${compName(last)} winners`} line={`${tieLine(last)} v ${oppOf(last)}`}>{trophyArt()}</EndCard>
          : <EndCard tone="out" eyebrow={isWc ? 'Tournament over' : 'Season over'} title={endTitle} line={`${title(last)}, ${last?.won ? 'Won' : 'Lost'} ${tieLine(last)} v ${oppOf(last)}`}>
              {wonFinals.length > 0 && <span className="so-won">{wonFinals.map(x => <b key={x} className="bap-chip bap-chip--gold">{x} winners</b>)}</span>}
            </EndCard>}
        {bracket}
        {ringOpen && (
          <RingCeremony team={{ name: team?.name, color: team?.color, color2: team?.color2 }} title={isWc ? 'World Champions' : `${compName(last)} Winners`}
            score={`${tieLine(last)} v ${oppOf(last)}`} art={trophyArt('ag-ring-trophy so-ring-art')}
            onClose={() => setRingOpen(false)} />
        )}
      </SimGrid>
    )
  }

  const { t, li, m } = legs[j]
  const two = t.legs.length > 1
  const lastLeg = li === t.legs.length - 1
  const first = two && li > 0 ? t.legs[0] : null
  const final = !!t.final || m.stage === 'final'
  const label = `${title(t)}${two ? `, ${li === 0 ? 'First' : 'Second'} leg` : ''}`
  const usName = team?.name ?? us
  const oppName = oppOf(t)
  const beforeLine = first ? `First leg: ${first.home ? `${usName} ${first.mySc}–${first.oppSc} ${oppName}` : `${oppName} ${first.oppSc}–${first.mySc} ${usName}`}` : null
  const outLine = lastLeg ? `${t.won ? (t.final ? `${usName} win the ${compName(t)}` : `${usName} go through`) : `${usName} are out`}${two || m.shootout || m.et ? `, ${tieLine(t)}` : ''}.` : (two ? `First leg to ${m.mySc > m.oppSc ? usName : m.mySc < m.oppSc ? oppName : 'neither side'}. The tie is ${m.mySc}–${m.oppSc} at half-way.` : null)
  // the rest of his round, once his match is done (the World Cup's, the Champions League's ties)
  const stage = m.stage ?? (isUcl ? ['po', 'r16', 'qf', 'sf', 'final'][t.roundIndex] : null)
  const others = lastLeg && r.bracket && stage && stage !== 'final' && stage !== 'third'
    ? (r.bracket[stage] ?? []).filter(x => (x.home ?? x.a) !== us && (x.away ?? x.b) !== us).slice(0, 8)
    : []
  const after = (
    <>
      {others.length > 0 && (
        <ul className="smd-others smd-others--ko">
          <li className="smd-others-h">The rest of the {roundName(t)}</li>
          {others.map((x, i) => <OtherLine key={i} h={x.home ?? x.a} a={x.away ?? x.b} hs={x.hs ?? x.sa} as={x.as ?? x.sb} pool={pool} note={x.pens ? `${x.pens[0]}–${x.pens[1]} pens` : x.et ? 'aet' : x.legs ? 'agg' : null} />)}
        </ul>
      )}
    </>
  )
  const ctx = { key: `${r.season}|${us}|ko|${j}`, userName, pool, us: ctxTeam(us, pool, team), them: ctxTeam(m.opponent, pool, { name: m.oppName }), crest: crestNode(pool), logo: logoUrl(pool) }
  const before = first ? [first.mySc, first.oppSc] : null
  return (
    <div className="smd-screen">
      <SectionHead small end={<span className="so-aside">{title(t)}{two ? `, ${li === 0 ? 'first' : 'second'} leg` : ''}</span>}>{isWc ? wcName(r.season, true) : isUcl ? `Champions League ${r.season}` : compName(t)}</SectionHead>
      <MatchCentre key={j} item={{ m, label, kicker: final ? `${isWc ? wcName(r.season, true) : compName(t)}` : compName(t), before, final, beforeLine, tieLine: outLine }}
        ctx={ctx} play={final ? 'live' : play} speed={speed} paused={paused} onSpeed={v => { setSpeed(v); setPaused(false) }} onPause={() => setPaused(p => !p)}
        onNext={() => setJ(x => x + 1)} nextLabel={j + 1 >= legs.length ? (champ ? 'The trophy' : isWc ? 'Tournament over' : 'Season over') : lastLeg ? 'Next round' : 'Second leg'}
        after={<>{after}{bracket}</>}
        simAll={j + 1 < legs.length ? <button type="button" className="sk-textbtn" onClick={() => setJ(legs.length)}>Sim to the end</button> : null} />
    </div>
  )
}

// ── The legacy screen (basketball's GOAT Status) ─────────────────────────────
// A club season: the Ballon d'Or, counted down to where he finished, then the Golden Shoe
// (seen: shown before, so Back from the final report finds it as it ended, not counted again)
function ScreenBallon({ r, onNext, userName, seen, onSeen }) {
  const bdo = r.ballonDor, shoe = r.goldenShoe
  const rank = bdo?.rank ?? 99
  const top = bdo?.top ?? []
  const inTop = rank <= Math.max(10, top.length)
  const [phase, setPhase] = useState(seen ? (inTop ? 'revealed' : 'miss') : 'checking')
  const [tk, setTk] = useState(seen ? rank : 11)
  useEffect(() => { onSeen?.(); if (seen) return; const t = setTimeout(() => setPhase(inTop ? 'ticker' : 'miss'), 2200); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (phase !== 'ticker') return
    if (tk <= rank) { const t = setTimeout(() => setPhase('revealed'), 1100); return () => clearTimeout(t) }
    const d = tk - rank
    const t = setTimeout(() => setTk(x => x - 1), d > 5 ? 170 : 290)
    return () => clearTimeout(t)
  }, [phase, tk, rank])
  // (the ticker shows who sits at each place once he's in: it never gives his place away)
  const at = tk <= 10 ? top[tk - 1] : null
  const tickEntry = at?.isPlayer ? null : at
  const verdict = rank === 1 ? `${userName} wins the Ballon d'Or` : `${userName} finishes ${ordinal(rank)}`
  const key = <PrimaryButton onClick={onNext}>Final report</PrimaryButton>
  const done = phase === 'revealed' || phase === 'miss'
  return (
    <SimGrid>
      <GoatScreen>
        <GoatHead title="Ballon d'Or" list="The best player in the world" eyebrow={r.season} />
        {phase === 'checking' && <GoatChecking label="Counting the votes" ms={2100} />}
        {phase === 'ticker' && (
          <GoatTicker rank={Math.min(10, tk)} onSkip={() => setPhase('revealed')} name={tickEntry ? tickEntry.name : '…'} sub={tickEntry ? (teamOf(tickEntry.team, 'current')?.name ?? tickEntry.team) : ''}
            avatar={tickEntry ? <Crest short={tickEntry.team} pool="current" size={110} className="so-tick-crest" /> : <span className="so-tick-crest so-tick-q">?</span>} />
        )}
        {phase === 'miss' && <GoatMiss title={bdo?.finish === 'nominated' ? `${ordinal(rank)} in the voting` : 'Not nominated'} ovr={r.ovr}
          note={bdo?.finish === 'nominated' ? 'On the 30-man shortlist, outside the top ten' : 'Left off the 30-man shortlist'} />}
        {phase === 'revealed' && <GoatBanner who={verdict} rank={rank} />}
        {done && <>
          {key}
          {bdo && (
            <Award title="Ballon d'Or" won={bdo.finish === 'winner'} tag={bdo.finish === 'winner' ? 'Winner' : rank <= 30 ? ordinal(rank) : 'Not nominated'}>
              <Race list={top} userName={userName} pool="current" unit={null} n={10} />
            </Award>
          )}
          {shoe && (
            <Award title="European Golden Shoe" won={shoe.won} tag={shoe.won ? 'Winner' : `${ordinal(shoe.rank)} in Europe`}>
              <Race list={shoe.race} userName={userName} pool="current" n={5} />
            </Award>
          )}
          {key}
        </>}
      </GoatScreen>
    </SimGrid>
  )
}

// A World Cup: the tournament's awards, counted one at a time
function ScreenWcAwards({ r, onNext, userName, seen, onSeen }) {
  const gb = r.goldenBoot, ball = r.goldenBall, young = r.bestYoungPlayer
  const k = useStaged(true, [2200, 2900, 3600, 4300, 4900], !!seen)
  useEffect(() => { onSeen?.() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <SimGrid rail={k >= 5 ? <ActionBar><PrimaryButton onClick={onNext}>Final report</PrimaryButton></ActionBar> : null}>
      <SectionHead end={<span className="so-aside">{wcName(r.season, true)}</span>}>The awards</SectionHead>
      {k === 0 && <Working label="Counting the votes" ms={2100} />}
      {k >= 1 && <StrikerLine r={r} title="The tournament" comps={false} />}
      {k >= 2 && gb && (
        <Award title="Golden Boot" won={gb.won} tag={gb.won ? 'Winner' : `${ordinal(gb.rank)}, ${gb.goals} ${gb.goals === 1 ? 'goal' : 'goals'}`}>
          <Race list={gb.race} userName={userName} pool="alltime" />
        </Award>
      )}
      {k >= 3 && ball && <Award title={ball.medal ?? 'Golden Ball'} won={!!ball.medal} tag={ball.medal ? (ball.won ? 'The best player at the World Cup' : `Golden Ball: ${who(ball.winner, userName)}`) : `Won by ${who(ball.winner, userName)}`} />}
      {k >= 4 && young?.eligible && <Award title="Best Young Player" won={young.won} tag={young.won ? 'Winner' : `Won by ${who(young.winner, userName)}`} />}
    </SimGrid>
  )
}

// A Champions League season: UEFA's awards, counted one at a time (the top scorer, the Player of the Season, the Young
// Player of the Season, the Team of the Season)
function ScreenUclAwards({ r, onNext, userName, seen, onSeen }) {
  const gb = r.goldenBoot, poty = r.playerOfSeason, young = r.youngPlayer
  const k = useStaged(true, [2000, 2700, 3400, 4100, 4700], !!seen)
  useEffect(() => { onSeen?.() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <SimGrid rail={k >= 5 ? <ActionBar><PrimaryButton onClick={onNext}>Final report</PrimaryButton></ActionBar> : null}>
      <SectionHead end={<span className="so-aside">Champions League {r.season}</span>}>The awards</SectionHead>
      {k === 0 && <Working label="Counting the votes" ms={1900} />}
      {k >= 1 && <StrikerLine r={r} title="The campaign" comps={false} />}
      {k >= 2 && gb && (
        <Award title="Top scorer" won={gb.won} tag={gb.won ? (gb.shared ? 'Shared' : 'Winner') : `${ordinal(gb.rank)}, ${gb.goals} ${gb.goals === 1 ? 'goal' : 'goals'}`}>
          <Race list={gb.race} userName={userName} pool="current" />
        </Award>
      )}
      {k >= 3 && poty && (
        <Award title="Player of the Season" won={poty.won} tag={poty.won ? 'Winner' : `Won by ${who(poty.winner, userName)}`}>
          <Race list={poty.top} userName={userName} pool="current" unit={null} n={5} />
          {r.teamOfSeason && <p className="so-award-note">{userName} is named in the Team of the Season.</p>}
        </Award>
      )}
      {k >= 4 && young?.eligible && <Award title="Young Player of the Season" won={young.won} tag={young.won ? 'Winner' : `Won by ${who(young.winner, userName)}`} />}
    </SimGrid>
  )
}

function ScreenFinal({ r, pool, build, types, arch, onReset, onBack, userName, isSalaryMode }) {
  const isWc = pool === 'alltime'
  const isUcl = !isWc && SoccerSim.isUclResult(r)
  const lg = r.league ?? {}
  const [sharing, setSharing] = useState(false)
  const head = isWc ? (WC_FINISH[r.finish] ?? 'THE WORLD CUP')
    : isUcl ? (UCL_FINISH[r.finish] ?? 'THE CHAMPIONS LEAGUE')
    : r.champion ? `${String(lg.name ?? 'League').toUpperCase()} CHAMPIONS` : r.relegated ? 'RELEGATED' : `${ordinal(r.seed ?? 0)} in ${inLeague(lg.name)}`.toUpperCase()
  const ribbons = isWc
    ? [r.champion && 'WORLD CHAMPIONS', r.goldenBoot?.won && 'GOLDEN BOOT', r.goldenBall?.medal && r.goldenBall.medal.toUpperCase(), r.bestYoungPlayer?.won && 'BEST YOUNG PLAYER'].filter(Boolean)
    : isUcl
    ? [r.champion && 'CHAMPIONS LEAGUE WINNERS', r.goldenBoot?.won && (r.goldenBoot.shared ? 'JOINT TOP SCORER' : 'TOP SCORER'), r.playerOfSeason?.won && 'PLAYER OF THE SEASON', r.youngPlayer?.won && 'YOUNG PLAYER OF THE SEASON', r.teamOfSeason && 'TEAM OF THE SEASON'].filter(Boolean)
    : [...(r.trophies ?? []).map(t => t.toUpperCase()), r.goldenBoot?.won && String(r.goldenBoot.name ?? 'Golden Boot').toUpperCase(), r.playerOfSeason?.won && 'PLAYER OF THE SEASON', r.goldenShoe?.won && 'GOLDEN SHOE', BDO_FINISH[r.ballonDor?.finish]].filter(Boolean)
  const tier = r.champion ? 'champ' : r.madePlayoffs ? 'playoffs' : 'miss'
  const card = useMemo(() => ({
    sport: 'soccer', name: userName || 'Guest',
    tag: ['ST', isSalaryMode ? 'SALARY CAP' : SOCCER_POOL[pool].label].join(', '),
    hero: { value: r.ovr ?? '–', label: 'OVR' }, sub: arch && !/remaining$/.test(arch) ? arch : null,
    record: `${r.wins}-${r.draws}-${r.losses}`, headline: head, tier,
    ribbons: ribbons.slice(0, 3),
    team: r.team ? { name: r.team.name, short: r.team.short, color: r.team.color, color2: r.team.color2, logo: `${LOGO[pool]}${r.team.short}.png` } : null,
    stats: [{ v: r.goals ?? 0, k: 'GOALS' }, { v: r.assists ?? 0, k: 'ASSISTS' }, { v: one(r.avgRating), k: 'RATING' }],
    chips: types.filter(t => build[t]).map(t => ({ label: SOCCER_ATTR[t]?.label ?? t, name: build[t].qbFull, photo: build[t].photo, faceCenter: build[t].faceCenter, val: build[t].val })),
    site: 'build-a-player.com/soccer',
  }), [r]) // eslint-disable-line react-hooks/exhaustive-deps
  const best = r.bestGame
  const bestOpp = best ? (teamOf(best.opponent, pool)?.name ?? best.oppName ?? best.opponent) : null
  // the line under the result: the last knockout match, the way the scoreline is read out
  const lastKo = (isWc || isUcl) ? (r.games ?? []).filter(g => g.stage && g.stage !== 'group' && g.stage !== 'md').slice(-1)[0] : null
  const koLine = lastKo ? `${resultOf(lastKo) === 'W' ? 'W' : resultOf(lastKo) === 'L' ? 'L' : 'D'} ${scoreOf(lastKo)} vs ${teamOf(lastKo.opponent, pool)?.name ?? lastKo.oppName ?? lastKo.opponent}` : null
  const tone = r.champion ? 'champ' : r.madePlayoffs || isWc ? 'out' : 'miss'
  return (
    <>
      <SimGrid rail={<>
        {ribbons.length > 0 && (
          <section className="sk-sec">
            <SectionHead small>Honours</SectionHead>
            <div className="bap-list">{ribbons.map(x => <div key={x} className="bap-row bap-row--stripe is-gold so-honour"><span className="so-honour-name">{x}</span><span className="bap-chip bap-chip--gold">Won</span></div>)}</div>
          </section>
        )}
        <section className="sk-sec">
          <SectionHead small>The build</SectionHead>
          <OvrPlate size="md" ovr={r.ovr} pos="Striker" title={arch} />
          <BuildRows build={build} types={types} pool={pool} />
        </section>
      </>} mainLabel="Result" railTab={IS_APP ? 'Legacy' : null} tabs={IS_APP && [
        { key: 'stats', label: 'Stats', desk: 'main', node: <section className="sk-sec"><StrikerSheet s={r} title={isWc ? 'The tournament' : 'Season stats'} name={userName} color={r.team?.color}
          meta={!isWc && !isUcl && r.allComps?.goals != null && r.allComps.goals !== r.goals ? `${r.allComps.goals} in all comps` : null} /></section> },
        best && { key: 'best', label: 'Best match', desk: 'main', node: (
          <GameList title="Best match" rows={[{ key: 'best', when: isWc ? (STAGE_TAG[best.stage] ?? 'WC') : fxTag(best) ?? `MW ${best.wk ?? best.g ?? ''}`, logo: teamOf(best.opponent, pool) ? `${LOGO[pool]}${best.opponent}.png` : null, vs: best.home || best.neutral ? 'v' : 'at', opp: bestOpp,
            result: resultOf(best), score: scoreOf(best), line: `${best.goals ?? 0} ${best.goals === 1 ? 'goal' : 'goals'}${best.assists ? `, ${best.assists} ${best.assists === 1 ? 'assist' : 'assists'}` : ''}${best.rating != null ? `, rated ${one(best.rating)}` : ''}` }]} />
        ) },
      ]}>
        <ResultHero tone={tone} eyebrow={`${userName}, ST, ${isWc ? wcName(r.season) : isUcl ? `${r.team?.name}, Champions League ${r.season}` : `${r.team?.name} ${r.season}`}`} title={head}
          line={koLine} record={`${r.wins}-${r.draws}-${r.losses}`} ovr={r.ovr} trophy={null}>
          <div className="sk-result-bottom">
            <div className="bap-actions">
              {isSalaryMode
                ? <PrimaryButton onClick={onBack}>Back to Salary Cap</PrimaryButton>
                : <PrimaryButton onClick={onReset}>New build</PrimaryButton>}
              {APP_SIM && <ShareSquare onClick={() => { sfx('tap'); setSharing(true) }} />}
            </div>
            {!isSalaryMode && <button type="button" className="sk-textbtn" onClick={onBack}>Back to the build</button>}
          </div>
        </ResultHero>
        {/* the result first, then what the season earned */}
        {APP_SIM && <SeasonRewards result={r} what={isWc ? 'tournament' : 'season'} />}
        {/* (the website: the page as it was before the app overhaul) */}
        {!IS_APP && <section className="sk-sec"><StrikerSheet s={r} title={isWc ? 'The tournament' : 'Season stats'} name={userName} color={r.team?.color}
          meta={!isWc && !isUcl && r.allComps?.goals != null && r.allComps.goals !== r.goals ? `${r.allComps.goals} in all comps` : null} /></section>}
        {!IS_APP && best && (
          <GameList title="Best match" rows={[{ key: 'best', when: isWc ? (STAGE_TAG[best.stage] ?? 'WC') : fxTag(best) ?? `MW ${best.wk ?? best.g ?? ''}`, logo: teamOf(best.opponent, pool) ? `${LOGO[pool]}${best.opponent}.png` : null, vs: best.home || best.neutral ? 'v' : 'at', opp: bestOpp,
            result: resultOf(best), score: scoreOf(best), line: `${best.goals ?? 0} ${best.goals === 1 ? 'goal' : 'goals'}${best.assists ? `, ${best.assists} ${best.assists === 1 ? 'assist' : 'assists'}` : ''}${best.rating != null ? `, rated ${one(best.rating)}` : ''}` }]} />
        )}
        {sharing && <SeasonShareSheet card={card} onClose={() => setSharing(false)} what={isWc ? 'tournament' : 'season'} />}
      </SimGrid>
      {!IS_APP && <Promo32 />}
    </>
  )
}

// ─── The page ────────────────────────────────────────────────────────────────
export default function SoccerSimPage({ result, build, types, pool = 'current', onBack, onReset, isSalaryMode = false, initialScreen = 0, onFinal = null, userName = 'Guest', arch = '', adsDisabled = false, live: kept = null }) {
  const tapGuard = useTapGuard()
  const isWc = pool === 'alltime'
  const LAST = 4
  // a season that's already booked opens on its final report: no second run at it
  // a season kept on the device (lib/seasonLive.js): booked, it opens on the screen it was left on (and is never booked
  // again); still playing, the director picks back up where it was
  const keptDone = !!kept?.booked
  const keptDir = !!kept && !kept.booked && !!kept.dir
  const [reopened] = useState(() => { if (keptDone && result) BOOKED.add(result); return initialScreen === 'final' || keptDone || (result && BOOKED.has(result) && !isSalaryMode) })
  const [screen, setScreen] = useState(() => (keptDone && kept.screen > 0 ? Math.min(LAST, kept.screen) : reopened ? LAST : kept && kept.screen > 0 ? 1 : 0))
  useRailOn(screen)   // each screen brings the bottom rail back
  useEffect(() => { if (kept) savePos(kept, { screen }) }, [screen]) // eslint-disable-line react-hooks/exhaustive-deps
  const isUcl = !isWc && SoccerSim.isUclResult(result)
  const info = useMemo(() => (isUcl ? UCL_INFO : !isWc && result?.league?.id ? SoccerSim.soccerLeagueInfo?.(result.league.id) : null), [isWc, isUcl, result])
  // what's been watched once plays back straight to its end (Back onto it)
  const [seen, setSeen] = useState(() => (keptDone ? { season: true, ko: kept.screen > 2, awards: kept.screen > 3 } : reopened ? { season: true, ko: true, awards: true } : {}))
  const awardsSeen = useCallback(() => setSeen(s => (s.awards ? s : { ...s, awards: true })), [])
  // the season as played: the result, or the director's booked season once the moments have changed it
  const [live, setLive] = useState(result)
  // how the matches play (every one live, or the results only), the clock's speed, the pause: kept across the screens
  const play = 'live'   // (no MATCH DAY switch, owner 11-30: the league phase sims at once, the knockouts play live)
  const [speed, setSpeed] = useState(readSpeed)
  const [paused, setPaused] = useState(false)
  const r = live ?? result

  // The moments (basketball's): a club season on the app's look, while they're on. The director and its story cards
  // load only then (lib/soccerDirector.js, SeasonMoments.jsx), so the default page stays light.
  const canMoments = APP_SIM && !isWc && !isSalaryMode && !reopened && !!result?.games?.length
  const [M, setM] = useState(null)
  const [director, setDirector] = useState(null)
  const loading = useRef(null)
  const loadMoments = useCallback(() => {
    loading.current ??= Promise.all([import('./SeasonMoments'), import('../lib/soccerDirector')]).then(([a, b]) => { const m = { ...a, ...b }; setM(m); return m })
    return loading.current
  }, [])
  // (a season the director was playing: rebuilt from its seed and its state at the last stop)
  const directorOf = m => {
    const d = m.oneOffDirector({ result, build, types, name: userName, attrMap: SOCCER_ATTR, seed: kept && !keptDone ? kept.seed : null })
    return keptDir && kept.snap ? d.restore(kept.snap) : d
  }
  useEffect(() => { if (keptDir) loadMoments().then(m => setDirector(d => d ?? directorOf(m))) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!canMoments) return
    if (momentsOn()) loadMoments()
    const on = () => { if (momentsOn()) loadMoments() }
    window.addEventListener('bap:moments-off', on)
    return () => window.removeEventListener('bap:moments-off', on)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // booked once: when the season's been played out (basketball's moment), or on the way out
  const book = useCallback((res = live ?? result, leaving = false) => {
    if (!result || BOOKED.has(result)) return
    BOOKED.add(result); BOOKED.add(res)
    onFinal?.(res, leaving ? { leaving: true } : undefined)
  }, [result, live, onFinal])
  const handleFinal = final => { setLive(final); book(final) }
  useEffect(() => { if (screen === LAST) book() }, [screen, book])
  // (a real leave only, not React's development double mount: a season left mid-way is booked as far as it went)
  useOnLeave(() => { if (director && !director.finalized) book(director.finalize(), true); else if (!(keptDir && !director)) book(undefined, true) })   // (a kept season whose director hadn't loaded stays as it was)

  if (!result) return null
  const go = () => {
    tapGuard.mark()
    document.querySelector('.simp-page')?.scrollTo({ top: 0, behavior: 'instant' })
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (screen === 1) setSeen(x => ({ ...x, season: true }))
    setScreen(s => Math.min(LAST, s + 1))
  }
  // Simulate Season: with the moments on, the director takes the season (its module waited for, if it isn't in yet)
  const next = () => {
    if (screen !== 0 || director || !canMoments || !momentsOn()) { go(); return }
    tapGuard.mark()
    loadMoments().then(m => { setDirector(d => d ?? directorOf(m)); if (kept && !keptDone) saveStop(kept, { dir: true }); go() }).catch(() => go())
  }
  const team = result.team
  const reset = () => { setScreen(0); onReset() }
  const back = () => { setScreen(0); onBack() }
  // the moments switch: on the build and the season, while a club season can have them (basketball's)
  const momentsPill = canMoments && screen < 2 ? <MomentsToggle className="sk-moments" /> : null
  // the Champions League and the World Cup are played a match at a time (SoccerMatchDay.jsx); a domestic season kept
  // from before 2026-11-16 plays out as it always did
  const matchDay = isWc || isUcl
  const live1 = { play, speed, setSpeed, paused, setPaused }
  const screens = [
    <ScreenBuild key="build" result={result} build={build} types={types} onNext={next} pool={pool} arch={arch} team={team} momentsPill={momentsPill} />,
    matchDay
      ? (director && M && !seen.season
        ? <ScreenMatchDay key="season-dr" r={r} pool={pool} onNext={next} userName={userName} seen={false} director={director} M={M} kept={kept && !keptDone ? kept : null} onFinal={handleFinal} {...live1} />
        : keptDir && !(director && M) ? null
        : <ScreenMatchDay key="season" r={r} pool={pool} onNext={next} onDone={() => { if (!director) book(result) }} userName={userName} seen={!!seen.season} M={M} {...live1} />)
    : director && M && !seen.season
      ? <M.DirectedReveal key="season-dr" director={director} pace={150} onFinal={handleFinal} live={kept && !keptDone ? kept : null}>
          {dr => <ScreenSeason r={r} pool={pool} info={info} onNext={next} userName={userName} adsDisabled={adsDisabled} seen={false} dr={{ ...dr, all: director.games }} M={M} momentsPill={momentsPill} />}
        </M.DirectedReveal>
      : keptDir && !(director && M) ? null   // (the director still loading: never the plain season, which would book the unsteered one)
      : <ScreenSeason key="season" r={r} pool={pool} info={info} onNext={next} onDone={() => { if (!director) book(result) }} userName={userName} adsDisabled={adsDisabled} seen={!!seen.season} momentsPill={momentsPill} />,
    <ScreenKnockouts key="ko" r={r} pool={pool} onNext={next} userName={userName} adsDisabled={adsDisabled} seen={!!seen.ko} onSeen={() => setSeen(s => ({ ...s, ko: true }))} {...live1} />,
    isWc ? <ScreenWcAwards key="awards" r={r} onNext={next} userName={userName} seen={!!seen.awards} onSeen={awardsSeen} /> : isUcl ? <ScreenUclAwards key="awards" r={r} onNext={next} userName={userName} seen={!!seen.awards} onSeen={awardsSeen} /> : <ScreenBallon key="ballon" r={r} onNext={next} userName={userName} seen={!!seen.awards} onSeen={awardsSeen} />,
    <ScreenFinal key="final" r={r} pool={pool} build={build} types={types} arch={arch} onReset={reset} onBack={back} userName={userName} isSalaryMode={isSalaryMode} adsDisabled={adsDisabled} />,
  ]
  const sub = isWc ? `${wcName(result.season)}, Group ${result.conference}` : `${result.league?.name ?? 'Champions League'}, ${result.season}`
  const words = ['Start', isWc ? 'Group' : isUcl ? 'League phase' : 'Season', 'Knockouts', isWc || isUcl ? 'Awards' : 'Ballon d\'Or', 'Report']
  const STAGE_KEYS = ['start', 'season', 'playoffs', 'awards', 'final']
  return (
    <SimFrame sport="soccer" team={team ? { color: team.color, color2: team.color2 ?? team.color } : null} stage={STAGE_KEYS[screen]} onClickCapture={tapGuard.onClickCapture} className="so-page">
      {team && (
        <SimHeader team={team} logo={<Crest short={team.short} pool={pool} size={46} />} eyebrow={sub} name={team.name} stages={words} at={screen}
          onBack={screen > 0 && !reopened ? () => setScreen(s => Math.max(0, s - 1)) : null}
          grades={[['ATT', teamGrade(team.att, pool)], ['DEF', teamGrade(team.def, pool)]]} />
      )}
      {screens[screen]}
      {/* (the site's footer and its partner offer only once it's all played: never under a match) */}
      {screen === LAST && <SiteFooter sport="soccer" />}
    </SimFrame>
  )
}
