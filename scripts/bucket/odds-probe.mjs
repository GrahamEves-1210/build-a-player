// Basketball Simulate Season odds: MVP and the all-time rank (lib/goatRank.js) for builds spun the way players get them,
// All-Time and Current, by OVR band. Each build: ten spins (a team from its seeded order, one of its players), the
// player's best trait placed in the open slot it helps most, one player respin and one team respin used on a weak
// spin; the season's team spun from the build's teams. Guards and bigs half each.
//   bash scripts/franchise2/run.sh scripts/bucket/odds-probe.mjs [builds per mode, default 4000]
import { NBA_GUARD_PLAYERS, GUARD_TYPES } from '../../src/data/nba-guards.js'
import { NBA_BIG_PLAYERS, BIG_TYPES } from '../../src/data/nba-bigs.js'
import { NBA_ALLTIME_GUARD_PLAYERS } from '../../src/data/nba-guard-legends.js'
import { NBA_ALLTIME_BIG_PLAYERS } from '../../src/data/nba-big-legends.js'
import { NBA_TEAMS } from '../../src/data/nba-teams.js'
import { runBucketSimulation, OVR_WEIGHTS } from '../../src/utils/bucketSimulation.js'
import { bucketSeasonAwards } from '../../src/lib/bucketAwards.js'
import { nbaGoatRank } from '../../src/lib/goatRank.js'

const N = +(process.argv[2] ?? 4000)
let s = 20261218
const R = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = a => a[Math.floor(R() * a.length)]
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

function spinBuild(pool, types, pos) {
  const W = OVR_WEIGHTS[pos]
  const mean = Object.fromEntries(types.map(t => [t, pool.reduce((a, p) => a + (p.attrs[t] ?? 5), 0) / pool.length]))
  const byTeam = {}
  for (const p of pool) (byTeam[p.team] ??= []).push(p)
  const order = shuffle(Object.keys(byTeam))
  const build = {}, used = new Set()
  let ti = 0, teamRespin = 1, playerRespin = 1
  const best = p => { let b = null; for (const t of types) if (!build[t]) { const g = (W[t] ?? 0.1) * ((p.attrs[t] ?? 5) - mean[t]); if (!b || g > b.g) b = { t, g, v: p.attrs[t] ?? 5 } } return b }
  while (types.some(t => !build[t])) {
    let team = order[ti++ % order.length]
    const roster = () => byTeam[team].filter(p => !used.has(p.name))
    let p = pick(roster().length ? roster() : byTeam[team])
    let b = best(p)
    if (b.v < 7 && playerRespin && roster().length > 1) { playerRespin--; p = pick(roster().filter(q => q !== p)); b = best(p) }
    if (b.v < 7 && teamRespin) { teamRespin--; team = order[ti++ % order.length]; p = pick(roster().length ? roster() : byTeam[team]); b = best(p) }
    used.add(p.name)
    build[b.t] = { type: b.t, val: b.v, team: p.team, name: p.name }
  }
  return build
}

const BANDS = [[0, 84], [85, 89], [90, 93], [94, 96], [97, 99]]
const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1).padStart(5) : '    -')
for (const [mode, pools] of [['all-time', { guard: NBA_ALLTIME_GUARD_PLAYERS, big: NBA_ALLTIME_BIG_PLAYERS }], ['classic', { guard: NBA_GUARD_PLAYERS, big: NBA_BIG_PLAYERS }]]) {
  const rows = []
  for (let i = 0; i < N; i++) {
    const pos = i % 2 ? 'big' : 'guard', types = pos === 'big' ? BIG_TYPES : GUARD_TYPES
    const build = spinBuild(pools[pos], types, pos)
    const teams = [...new Set(Object.values(build).map(c => c.team))]
    const team = NBA_TEAMS.find(t => t.short === pick(teams)) ?? pick(NBA_TEAMS)
    const r = runBucketSimulation(build, types, team, pos, Math.floor(R() * 1e9), mode)
    const aw = bucketSeasonAwards(r, { allTime: mode === 'all-time', name: 'Probe' })
    rows.push({ ovr: r.ovr, mvp: !!aw.mvp.isPlayer, rank: nbaGoatRank(r, aw, build, false, mode === 'all-time'), ring: r.champion })
  }
  console.log(`\n${mode === 'all-time' ? 'ALL-TIME' : 'CURRENT'}: ${N} builds, OVR median ${rows.map(r => r.ovr).sort((a, b) => a - b)[N >> 1]}`)
  console.log('  band      share   MVP%  ring%  top75%  top10%  top5%   No.1%')
  for (const [lo, hi] of [...BANDS, [0, 99]]) {
    const b = rows.filter(r => r.ovr >= lo && r.ovr <= hi), n = b.length
    const c = f => b.filter(f).length
    console.log(`  ${lo === 0 && hi === 99 ? 'all   ' : `${lo}-${hi}`.padEnd(6)}  ${pct(n, N)}  ${pct(c(r => r.mvp), n)}  ${pct(c(r => r.ring), n)}  ${pct(c(r => r.rank != null), n)}   ${pct(c(r => r.rank != null && r.rank <= 10), n)}  ${pct(c(r => r.rank != null && r.rank <= 5), n)}  ${pct(c(r => r.rank === 1), n)}`)
  }
}
