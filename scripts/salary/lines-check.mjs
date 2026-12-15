// One line per player on a season page: every man who shows in an award row and in the League Leaders list shows the
// same numbers in both (basketball: lib/bucketAwards bucketLeagueLines feeds both races and the leaders list; football:
// the award's line feeds the leaders list, lib/seasonFacts nflAwardLeaderLines). Also reports the scoring leader's range.
//   FR_TMP=$TMPDIR bash scripts/franchise2/run.sh scripts/salary/lines-check.mjs [n]
import { NBA_GUARD_PLAYERS, GUARD_TYPES } from '../../src/data/nba-guards.js'
import { NBA_BIG_PLAYERS, BIG_TYPES } from '../../src/data/nba-bigs.js'
import { NBA_ALLTIME_GUARD_PLAYERS } from '../../src/data/nba-guard-legends.js'
import { NBA_ALLTIME_BIG_PLAYERS } from '../../src/data/nba-big-legends.js'
import { NBA_TEAMS } from '../../src/data/nba-teams.js'
import { runBucketSimulation } from '../../src/utils/bucketSimulation.js'
import { bucketSeasonAwards } from '../../src/lib/bucketAwards.js'
import { leaderField, nflAwardLeaderLines } from '../../src/lib/seasonFacts.js'
import { QBS } from '../../src/data/qbs.js'
import { RBS } from '../../src/data/rbs.js'
import { WRS } from '../../src/data/wrs.js'
import { TES } from '../../src/data/tes.js'
import { DBS } from '../../src/data/dbs.js'
import { DLS } from '../../src/data/dls.js'
import { LBS } from '../../src/data/lbs.js'
import { OLS } from '../../src/data/ols.js'
import { KS } from '../../src/data/ks.js'
import { calcMVPResult, calcOPOYResult, calcWROPOYResult, calcTEOPOYResult, calcDBDpoyResult, calcDLDpoyResult, calcLBDpoyResult, calcOLAllProResult, calcKAllProResult } from '../../src/utils/simulation.js'

const N = +(process.argv[2] ?? 1500)
let seed = 777
const R = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
const pick = a => a[Math.floor(R() * a.length)]
let fails = 0, compared = 0
const fail = (...m) => { if (fails++ < 20) console.log('MISMATCH', ...m) }

// ── basketball ──
const STATS = ['ppg', 'rpg', 'apg', 'spg', 'bpg', 'wins']
const leaders = { 'classic guard': [], 'classic big': [], 'all-time guard': [], 'all-time big': [] }
for (let i = 0; i < N; i++) {
  const allTime = i % 3 === 2
  const position = R() < 0.5 ? 'guard' : 'big'
  const types = position === 'big' ? BIG_TYPES : GUARD_TYPES
  const cur = position === 'big' ? NBA_BIG_PLAYERS : NBA_GUARD_PLAYERS
  const pool = allTime ? (position === 'big' ? NBA_ALLTIME_BIG_PLAYERS : NBA_ALLTIME_GUARD_PLAYERS) : cur
  const src = pool.filter(p => p.attrs)
  const build = {}
  for (const t of types) { const p = pick(src); build[t] = { type: t, val: p.attrs?.[t] ?? 5 + R() * 5 } }
  const r = runBucketSimulation(build, types, pick(NBA_TEAMS), position, 5000 + i, allTime ? 'all-time' : 'classic')
  const a = bucketSeasonAwards(r, { allTime })
  // both races: a man in both has one line
  const inMvp = new Map(a.mvpRace.filter(c => !c.isPlayer).map(c => [c.name, c]))
  for (const c of a.dpoyRace.filter(c => !c.isPlayer)) {
    const m = inMvp.get(c.name); if (!m) continue
    compared++
    for (const k of STATS) if (m[k] !== c[k]) fail('bucket races', c.name, k, m[k], c[k])
  }
  // the leaders list (the page's call: the build's pool, the director's seed, the awards' lines)
  const field = leaderField({ sport: 'bucket', pos: position, pool, seed: 9000 + i, league: allTime ? cur : null, lines: a.lines })
  const byName = new Map(field.map(x => [x.name, x.value]))
  for (const c of [...a.mvpRace, ...a.dpoyRace]) {
    if (c.isPlayer || !byName.has(c.name)) continue
    compared++
    if (byName.get(c.name) !== c.ppg) fail('bucket leaders', c.name, 'award ppg', c.ppg, 'leaders', byName.get(c.name))
  }
  leaders[`${allTime ? 'all-time' : 'classic'} ${position}`].push(Math.max(...field.map(x => x.value), r.ppg))
}

// ── football: the award card's man in the leaders list ──
const NFL = {
  qb: [QBS, calcMVPResult, 'seasonPassYds', s => s.passYds], rb: [RBS, calcOPOYResult, 'seasonRushYds', s => s.rushYds], wr: [WRS, calcWROPOYResult, 'seasonRecYds', s => s.recYds],
  te: [TES, calcTEOPOYResult, 'seasonRecYds', s => s.recYds], db: [DBS, calcDBDpoyResult, 'seasonINTs', s => s.ints], dl: [DLS, calcDLDpoyResult, 'seasonSacks', s => s.sacks],
  lb: [LBS, calcLBDpoyResult, 'seasonTackles', s => s.tackles], ol: [OLS, calcOLAllProResult, 'seasonPancakes', s => s.pancakes], k: [KS, calcKAllProResult, 'seasonPoints', s => s.points],
}
const nflHits = {}
for (const [pos, [pool, calc, , stat]] of Object.entries(NFL)) {
  nflHits[pos] = 0
  for (let i = 0; i < Math.ceil(N / 3); i++) {
    const aw = calc({ wins: 9, ovr: 80, spot: 'LT' }, false, null)
    const field = leaderField({ sport: 'nfl', pos, pool, seed: 300 + i, lines: nflAwardLeaderLines(aw) })
    const byName = new Map(field.map(x => [x.name, x.value]))
    const shown = aw.line ? aw.line.filter(p => !p.isUser).map(p => [p.name, p.stats]) : aw.winner ? [[aw.winner.name, aw.winnerStats]] : []
    for (const [name, st] of shown) {
      if (!byName.has(name)) continue
      compared++; nflHits[pos]++
      if (byName.get(name) !== stat(st)) fail('nfl', pos, name, 'award', stat(st), 'leaders', byName.get(name))
    }
  }
}

const sum = arr => { const s = [...arr].sort((x, y) => x - y); return `${s.length} · min ${s[0]} · median ${s[s.length >> 1]} · max ${s[s.length - 1]}` }
for (const [k, v] of Object.entries(leaders)) if (v.length) console.log(`scoring leader, ${k}: ${sum(v)}`)
console.log('football award men found in the leaders list:', JSON.stringify(nflHits))
console.log(`${compared} shared lines compared, ${fails} mismatches`)
if (fails) process.exit(1)
