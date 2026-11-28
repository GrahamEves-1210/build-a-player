import { useEffect, useMemo, useState } from 'react'
import { QBS, ATTR, TYPES } from '../data/qbs'
import { RBS, RB_ATTR, RB_TYPES } from '../data/rbs'
import { WRS, WR_ATTR, WR_TYPES } from '../data/wrs'
import { TES, TE_ATTR, TE_TYPES } from '../data/tes'
import { DBS, DB_ATTR, DB_TYPES } from '../data/dbs'
import { DLS, DL_ATTR, DL_TYPES } from '../data/dls'
import { LEGENDS, LEGEND_TYPES } from '../data/qb-legends'
import { RB_LEGENDS, RB_LEGEND_TYPES } from '../data/rb-legends'
import { WR_LEGENDS, WR_LEGEND_TYPES } from '../data/wr-legends'
import { TE_LEGENDS, TE_LEGEND_TYPES } from '../data/te-legends'
import { DB_LEGENDS, DB_LEGEND_TYPES } from '../data/db-legends'
import { DL_LEGENDS, DL_LEGEND_TYPES } from '../data/dl-legends'
import { LBS, LB_ATTR, LB_TYPES, LB_LIVE } from '../data/lbs'
import { LB_LEGENDS, LB_LEGEND_TYPES } from '../data/lb-legends'
import { OLS, OL_ATTR, OL_TYPES, OL_LIVE } from '../data/ols'
import { KS, K_ATTR, K_TYPES, K_LIVE } from '../data/ks'
import { K_LEGENDS } from '../data/k-legends'
import { OL_LEGENDS, OL_LEGEND_TYPES } from '../data/ol-legends'
import { NBA_GUARD_PLAYERS, GUARD_TYPES } from '../data/nba-guards'
import { NBA_BIG_PLAYERS, BIG_TYPES } from '../data/nba-bigs'
import { NBA_ALLTIME_GUARD_PLAYERS } from '../data/nba-guard-legends'
import { NBA_ALLTIME_BIG_PLAYERS } from '../data/nba-big-legends'
import { BUCKET_ATTR } from '../data/nba-attrs'
import { SOCCER_ATTR, SOCCER_TYPES } from '../data/soccer-attrs'
import { SOCCER_LIVE } from '../lib/soccerLive'
import { MLB_ATTR, BAT_TYPES, PIT_TYPES } from '../data/mlb-attrs'   // (the traits only: the rosters load on demand below)
import { BASEBALL_LIVE } from '../lib/baseballLive'
const MLB_ROSTERS = import.meta.glob(['../data/mlb-batters.js', '../data/mlb-pitchers.js', '../data/mlb-legend-batters.js', '../data/mlb-legend-pitchers.js'])
import { valToGrade } from '../utils/simulation'
import { spectrumColor } from '../lib/gradeColors'

// Every rating in the game, straight from the roster files the spins draw
// from, so the table changes whenever the data does. The "as of" dates come
// from git at build time (vite.config.js): the last commit that touched each
// pool. Ratings only: no derived overall, which the per-attribute grades were
// never tuned to produce.

const DATES = typeof __RATINGS_DATES__ !== 'undefined' ? __RATINGS_DATES__ : {}
export const RATINGS_DATES = DATES
export const RATINGS_AS_OF = DATES.all ?? null
export const fmtDate = s => (s ? new Date(s + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'the latest update')

export const POOLS = [
  { id: 'qb',    sport: 'nfl', label: 'QB',     plural: 'quarterbacks',    players: QBS, legends: LEGENDS,    types: TYPES,    legendTypes: LEGEND_TYPES,    attr: ATTR },
  { id: 'rb',    sport: 'nfl', label: 'RB',     plural: 'running backs',   players: RBS, legends: RB_LEGENDS, types: RB_TYPES, legendTypes: RB_LEGEND_TYPES, attr: RB_ATTR },
  { id: 'wr',    sport: 'nfl', label: 'WR',     plural: 'wide receivers',  players: WRS, legends: WR_LEGENDS, types: WR_TYPES, legendTypes: WR_LEGEND_TYPES, attr: WR_ATTR },
  { id: 'te',    sport: 'nfl', label: 'TE',     plural: 'tight ends',      players: TES, legends: TE_LEGENDS, types: TE_TYPES, legendTypes: TE_LEGEND_TYPES, attr: TE_ATTR },
  { id: 'db',    sport: 'nfl', label: 'DB',     plural: 'defensive backs', players: DBS, legends: DB_LEGENDS, types: DB_TYPES, legendTypes: DB_LEGEND_TYPES, attr: DB_ATTR },
  { id: 'dl',    sport: 'nfl', label: 'DL',     plural: 'defensive linemen', players: DLS, legends: DL_LEGENDS, types: DL_TYPES, legendTypes: DL_LEGEND_TYPES, attr: DL_ATTR },
  ...(LB_LIVE ? [{ id: 'lb',    sport: 'nfl', label: 'LB',     plural: 'linebackers', players: LBS, legends: LB_LEGENDS, types: LB_TYPES, legendTypes: LB_LEGEND_TYPES, attr: LB_ATTR }] : []),
  ...(OL_LIVE ? [{ id: 'ol',    sport: 'nfl', label: 'OL',     plural: 'offensive linemen', players: OLS, legends: OL_LEGENDS, types: OL_TYPES, legendTypes: OL_LEGEND_TYPES, attr: OL_ATTR }] : []),
  ...(K_LIVE ? [{ id: 'k',     sport: 'nfl', label: 'K',      plural: 'kickers', players: KS, legends: K_LEGENDS, types: K_TYPES, legendTypes: K_TYPES, attr: K_ATTR }] : []),
  { id: 'guard', sport: 'nba', label: 'Guards', plural: 'guards',          players: NBA_GUARD_PLAYERS, legends: NBA_ALLTIME_GUARD_PLAYERS, types: GUARD_TYPES, legendTypes: GUARD_TYPES, attr: BUCKET_ATTR },
  { id: 'big',   sport: 'nba', label: 'Bigs',   plural: 'bigs',            players: NBA_BIG_PLAYERS,   legends: NBA_ALLTIME_BIG_PLAYERS,   types: BIG_TYPES,   legendTypes: BIG_TYPES,   attr: BUCKET_ATTR },
  // soccer's players (every forward and midfielder on the wheel; the build is a striker): the Top Divisions
  // and the World Cup pools sit where Current and All-Time do
  // (their rosters load only when a page needs them, useLazyPools: football and basketball visitors never download them)
  ...(SOCCER_LIVE ? [{ id: 'st', sport: 'soccer', label: 'Soccer', plural: 'players', players: [], legends: [], types: SOCCER_TYPES, legendTypes: SOCCER_TYPES, attr: SOCCER_ATTR, eras: ['Top Divisions', 'World Cup'], lazy: () => import('../data/soccer-strikers').then(m => [m.SOCCER_STRIKERS, m.WC_STRIKERS]) }] : []),
  // baseball's hitters and pitchers: the 2026 rosters as Current, the franchise legends as All-Time (lazy, like soccer's)
  ...(BASEBALL_LIVE ? [
    { id: 'bat', sport: 'baseball', label: 'Batters', plural: 'batters', players: [], legends: [], types: BAT_TYPES, legendTypes: BAT_TYPES, attr: MLB_ATTR, lazy: () => mlbPool('batters', 'MLB_BATTERS', 'MLB_LEGEND_BATTERS') },
    { id: 'pit', sport: 'baseball', label: 'Pitchers', plural: 'pitchers', players: [], legends: [], types: PIT_TYPES, legendTypes: PIT_TYPES, attr: MLB_ATTR, lazy: () => mlbPool('pitchers', 'MLB_PITCHERS', 'MLB_LEGEND_PITCHERS') },
  ] : []),
]
// (a glob, so a roster file not written yet is an empty pool, not a broken page)
function mlbPool(kind, cur, leg) {
  const load = f => (MLB_ROSTERS[`../data/mlb-${f}.js`]?.() ?? Promise.resolve({}))
  const arr = (m, k) => m[k] ?? Object.values(m).find(Array.isArray) ?? []
  return Promise.all([load(kind), load(`legend-${kind}`)]).then(([a, b]) => [arr(a, cur), arr(b, leg)])
}
// Loads the pools kept out of the first download (soccer's) and re-renders once they're in (`on`: load now)
const lazyLoads = new Map()
export function useLazyPools(on = true) {
  const [n, bump] = useState(0)
  useEffect(() => {
    if (!on) return
    let live = true
    for (const p of POOLS.filter(x => x.lazy && !x.players.length)) {
      if (!lazyLoads.has(p.id)) lazyLoads.set(p.id, p.lazy().then(([players, legends]) => { p.players = players; p.legends = legends }))
      lazyLoads.get(p.id).then(() => { if (live) bump(n => n + 1) }, () => {})
    }
    return () => { live = false }
  }, [on])
  return n
}
export const poolCounts = () => POOLS.map(p => ({ id: p.id, sport: p.sport, label: p.label, plural: p.plural, current: p.players.length, legends: p.legends.length, updated: DATES[p.id] ?? null }))

export const gradeColor = spectrumColor   // one shade a step (lib/gradeColors.js)   // rounded like the letter (valToGrade)
const short = (attr, t) => attr[t]?.shortLabel ?? t.slice(0, 3).toUpperCase()
const long = (attr, t) => attr[t]?.label ?? t

export default function RatingsTable({ initialQuery = '', initialPool = 'qb' }) {
  useLazyPools()
  const [poolId, setPoolId] = useState(POOLS.some(p => p.id === initialPool) ? initialPool : 'qb')
  const [era, setEra] = useState('current')          // current | legends
  const [q, setQ] = useState(initialQuery)
  const [team, setTeam] = useState('all')
  const [sort, setSort] = useState({ key: 'avg', dir: -1 })
  useEffect(() => { setQ(initialQuery) }, [initialQuery])
  useEffect(() => { if (POOLS.some(p => p.id === initialPool)) setPoolId(initialPool) }, [initialPool])

  const pool = POOLS.find(p => p.id === poolId) ?? POOLS[0]
  const types = era === 'legends' ? pool.legendTypes : pool.types
  const source = era === 'legends' ? pool.legends : pool.players

  // (a baseball pitch he doesn't throw is null: his average is over the grades he has)
  const avgOf = p => { const v = types.filter(t => p.attrs[t] !== null); return v.length ? v.reduce((s, t) => s + (p.attrs[t] ?? 0), 0) / v.length : 0 }
  const rows = useMemo(() => {
    const list = source.filter(p => p && p.attrs)
    const val = p => (sort.key === 'name' ? p.name : sort.key === 'avg' ? avgOf(p) : (p.attrs[sort.key] ?? -1))
    return [...list].sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sort.dir })
  }, [source, types, sort]) // eslint-disable-line
  const teams = useMemo(() => [...new Set(source.map(p => p.team).filter(Boolean))].sort(), [source])
  const needle = q.trim().toLowerCase()
  const shown = rows.filter(p => (team === 'all' || p.team === team) && (!needle || `${p.name} ${p.team ?? ''} ${p.teamName ?? ''}`.toLowerCase().includes(needle)))

  const pick = id => { setPoolId(id); setTeam('all') }
  const header = (key, label, title) => (
    <th key={key} className={`wk-rt-th${sort.key === key ? ' is-sorted' : ''}`} title={title} onClick={() => setSort(s => ({ key, dir: s.key === key ? -s.dir : -1 }))} scope="col">
      {label}{sort.key === key && <span className="wk-rt-sort">{sort.dir < 0 ? ' ▾' : ' ▴'}</span>}
    </th>
  )

  return (
    <div className="wk-rt">
      <div className="wk-rt-controls">
        <div className="wk-rt-pills" role="tablist" aria-label="Position">
          {POOLS.filter(p => p.sport === 'nfl').map(p => <button key={p.id} role="tab" aria-selected={poolId === p.id} className={`wk-pill${poolId === p.id ? ' is-on' : ''}`} onClick={() => pick(p.id)}>{p.label}</button>)}
          <span className="wk-pill-sep" aria-hidden="true" />
          {POOLS.filter(p => p.sport === 'nba').map(p => <button key={p.id} role="tab" aria-selected={poolId === p.id} className={`wk-pill wk-pill--nba${poolId === p.id ? ' is-on' : ''}`} onClick={() => pick(p.id)}>{p.label}</button>)}
          {POOLS.some(p => p.sport === 'soccer') && <span className="wk-pill-sep" aria-hidden="true" />}
          {POOLS.filter(p => p.sport === 'soccer').map(p => <button key={p.id} role="tab" aria-selected={poolId === p.id} className={`wk-pill wk-pill--soccer${poolId === p.id ? ' is-on' : ''}`} onClick={() => pick(p.id)}>{p.label}</button>)}
          {POOLS.some(p => p.sport === 'baseball') && <span className="wk-pill-sep" aria-hidden="true" />}
          {POOLS.filter(p => p.sport === 'baseball').map(p => <button key={p.id} role="tab" aria-selected={poolId === p.id} className={`wk-pill wk-pill--baseball${poolId === p.id ? ' is-on' : ''}`} onClick={() => pick(p.id)}>{p.label}</button>)}
          <span className="wk-pill-sep" aria-hidden="true" />
          <button className={`wk-pill${era === 'current' ? ' is-on' : ''}`} onClick={() => { setEra('current'); setTeam('all') }}>{pool.eras?.[0] ?? 'Current'}</button>
          <button className={`wk-pill wk-pill--gold${era === 'legends' ? ' is-on' : ''}`} onClick={() => { setEra('legends'); setTeam('all') }}>{pool.eras?.[1] ?? 'All-Time'}</button>
        </div>
        <div className="wk-rt-filters">
          <input className="wk-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Filter by player or team" aria-label="Filter players" />
          <select className="wk-select" value={team} onChange={e => setTeam(e.target.value)} aria-label="Team">
            <option value="all">All teams</option>
            {teams.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>
      <p className="wk-rt-meta">
        <span><b>{shown.length}</b> {pool.eras ? `${pool.eras[era === 'legends' ? 1 : 0]}` : era === 'legends' ? 'all-time' : 'current'} {pool.plural} · ratings updated <b>{fmtDate(DATES[pool.id])}</b></span>
        <span className="wk-rt-legend">{[['S', 11], ['A', 9], ['B', 6], ['C', 3], ['D', 1], ['F', 0]].map(([g, v]) => <i key={g} style={{ '--g': gradeColor(v) }}>{g}</i>)} scale 0–11, F to S</span>
      </p>
      <div className="wk-rt-scroll">
        <table className="wikitable wk-rt-table">
          <thead>
            <tr>
              {header('name', 'Player', 'Sort by name')}
              {types.map(t => header(t, short(pool.attr, t), long(pool.attr, t)))}
              {header('avg', 'Avg', 'Plain average of the ratings')}
            </tr>
          </thead>
          <tbody>
            {shown.map(p => (
              <tr key={`${p.name}-${p.team}`}>
                <th scope="row" className="wk-rt-player">
                  <span className="wk-rt-name">{p.name}</span>
                  <span className="wk-rt-team">{p.team}{p.number != null ? ` · #${p.number}` : ''}{p.role ? ` · ${p.role}` : p.position ? ` · ${p.position}` : pool.id === 'dl' ? ` · ${p.pos}` : ''}{p.years ? ` · ${p.years}` : ''}</span>
                </th>
                {types.map(t => { const v = p.attrs[t]; return <td key={t} className="wk-rt-cell"><span className="wk-grade" style={{ '--g': v == null ? 'rgba(128, 128, 128, 0.35)' : gradeColor(v) }} title={`${long(pool.attr, t)}: ${v ?? 'not rated'}${v == null ? '' : ' of 11'}`}>{v == null ? '-' : valToGrade(v)}</span></td> })}
                <td className="wk-rt-cell wk-rt-avg">{avgOf(p).toFixed(1)}</td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td className="wk-rt-empty" colSpan={types.length + 2}>No players match.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
