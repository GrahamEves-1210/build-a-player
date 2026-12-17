// GOAT status check (lib/goatRank.js): sims many builds through the real season sims and the real awards, football QB
// and basketball guard/big, from plain to all-S, and prints where they land. It fails when a build under 98 OVR reaches
// No. 1, when an all-S build does not, or when a Sandbox build is ranked at all.
//   export PATH="$HOME/.local/node/bin:$PATH"; node scripts/goat-rank-check.mjs [seasons per tier, default 120]
import { createServer } from 'vite'

const N = +(process.argv[2] ?? 120)
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const fails = []
try {
  const G = await server.ssrLoadModule('/src/lib/goatRank.js')
  const sim = await server.ssrLoadModule('/src/utils/simulation.js')
  const bsim = await server.ssrLoadModule('/src/utils/bucketSimulation.js')
  const { bucketSeasonAwards } = await server.ssrLoadModule('/src/lib/bucketAwards.js')
  const { QBS, TYPES } = await server.ssrLoadModule('/src/data/qbs.js')
  const { TEAMS } = await server.ssrLoadModule('/src/data/nfl-teams.js')
  const { NBA_TEAMS } = await server.ssrLoadModule('/src/data/nba-teams.js')
  const { NBA_GUARD_PLAYERS, GUARD_TYPES } = await server.ssrLoadModule('/src/data/nba-guards.js')
  const { NBA_BIG_PLAYERS, BIG_TYPES } = await server.ssrLoadModule('/src/data/nba-bigs.js')

  let s = 12345
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const pick = a => a[Math.floor(rnd() * a.length)]
  // a build at a tier: every trait drawn near `mean` (grades 0 F … 11 S); 'S' is all S
  const buildAt = (types, mean) => Object.fromEntries(types.map(t => [t, { type: t, val: mean >= 11 ? 11 : Math.max(1, Math.min(11, Math.round(mean + (rnd() - 0.5) * 3))) }]))
  const TIERS = [8, 9, 9.5, 10, 10.5, 11]

  const report = (label, rows) => {
    const one = rows.filter(r => r.rank === 1)
    const byOvr = {}
    for (const r of one) byOvr[r.ovr] = (byOvr[r.ovr] ?? 0) + 1
    console.log(`\n${label}: ${rows.length} seasons, ${rows.filter(r => r.rank != null).length} ranked, ${one.length} at No. 1`)
    console.log('  No. 1 by OVR:', JSON.stringify(byOvr))
    for (const m of TIERS) {
      const t = rows.filter(r => r.tier === m)
      if (!t.length) continue
      const ranked = t.filter(r => r.rank != null).map(r => r.rank).sort((a, b) => a - b)
      const med = ranked.length ? ranked[Math.floor(ranked.length / 2)] : '-'
      console.log(`  tier ${m === 11 ? 'all-S' : `mean ${m}`}: OVR ${Math.min(...t.map(r => r.ovr))}-${Math.max(...t.map(r => r.ovr))}, No. 1 ${t.filter(r => r.rank === 1).length}/${t.length}, median place ${med}, rings ${t.filter(r => r.ring).length}, awards ${t.filter(r => r.award).length}`)
    }
    for (const r of one) if (r.ovr < G.GOAT_FLOOR_OVR) fails.push(`${label}: No. 1 at ${r.ovr} OVR`)
    for (const r of rows) if (r.tier === 11 && r.rank !== 1) fails.push(`${label}: an all-S build placed ${r.rank}`)
  }

  // football, QB
  const nfl = []
  for (const m of TIERS) for (let i = 0; i < N; i++) {
    const b = buildAt(TYPES, m)
    const r = sim.runSimulation(b, TYPES, pick(TEAMS), false)
    const aw = sim.calcMVPResult(r, false, r.team?.short)
    const rank = G.nflGoatRank('qb', r, !!aw?.userWins, b)
    nfl.push({ tier: m, ovr: r.ovr, rank, ring: !!r.sbResult?.won, award: !!aw?.userWins })
  }
  report('Football QB (top 25)', nfl)

  // basketball, guard and big
  for (const [pos, types] of [['guard', GUARD_TYPES], ['big', BIG_TYPES]]) {
    const rows = []
    for (const m of TIERS) for (let i = 0; i < N; i++) {
      const b = buildAt(types, m)
      const r = bsim.runBucketSimulation(b, types, pick(NBA_TEAMS), pos, Math.floor(rnd() * 1e9))
      const awards = bucketSeasonAwards(r, { name: 'Check' })
      rows.push({ tier: m, ovr: r.ovr, rank: G.nbaGoatRank(r, awards, b), ring: !!r.champion, award: !!awards?.mvp?.isPlayer })
    }
    report(`Basketball ${pos} (top 75)`, rows)
  }

  // Sandbox: never ranked
  const sb = buildAt(TYPES, 11); sb[TYPES[0]].sandbox = true
  if (G.nflGoatRank('qb', sim.runSimulation(sb, TYPES, pick(TEAMS), false), true, sb) != null) fails.push('a Sandbox football build was ranked')
  if (G.nbaGoatRank({ ovr: 99, champion: true }, { mvp: { isPlayer: true } }, null, true) != null) fails.push('a Sandbox basketball season was ranked')
  void NBA_GUARD_PLAYERS; void NBA_BIG_PLAYERS; void QBS
} finally { await server.close() }

console.log(fails.length ? `\nFAIL (${fails.length}):\n  ${[...new Set(fails)].slice(0, 20).join('\n  ')}` : '\nOK: nothing under 98 OVR at No. 1, every all-S build at No. 1, Sandbox never ranked')
process.exit(fails.length ? 1 : 0)
