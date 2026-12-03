// Current-NFL spins: do they land on backups more than starters? Each position's pool is spun the way SpinScreen deals
// a build's spins (lib/seatSpin.js dealTeam, then dealPlayer on that team's roster, seeded per build), many builds over,
// and the share of starters landed is put next to their share of the pool and the share a team-then-player spin should
// give (each team 1/32, then each of its men 1/roster). Reads the pools only; changes nothing.
//   node scripts/spin-starter-share.mjs [builds]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const load = p => server.ssrLoadModule(p)
const { dealTeam, dealPlayer } = await load('/src/lib/seatSpin.js')
const { TEAMS } = await load('/src/data/nfl-teams.js')
const POOLS = {
  QB: (await load('/src/data/qbs.js')).QBS, RB: (await load('/src/data/rbs.js')).RBS, WR: (await load('/src/data/wrs.js')).WRS,
  TE: (await load('/src/data/tes.js')).TES, OL: (await load('/src/data/ols.js')).OLS, DL: (await load('/src/data/dls.js')).DLS,
  LB: (await load('/src/data/lbs.js')).LBS, DB: (await load('/src/data/dbs.js')).DBS, K: (await load('/src/data/ks.js')).KS,
}
const N = Number(process.argv[2] ?? 20000)
const pc = x => `${(x * 100).toFixed(1)}%`.padStart(6)
console.log('pos   pool  start  bench  unflag   pool%  expect%  landed%   (starter share)')
for (const [pos, pool] of Object.entries(POOLS)) {
  if (!pool?.length) { console.log(pos, 'no pool'); continue }
  const isS = p => p.starter === true, unflag = pool.filter(p => p.starter == null).length
  const has = new Set(pool.map(p => p.team))
  const teams = (TEAMS.some(t => has.has(t.short)) ? TEAMS.filter(t => has.has(t.short)) : [...has].map(short => ({ short }))).slice().sort((a, b) => a.short.localeCompare(b.short))
  const roster = t => pool.filter(p => p.team === t.short).sort((a, b) => a.name.localeCompare(b.name))
  // what a team-then-player spin gives: each team equally, then each of his team's men equally
  const expect = teams.reduce((s, t) => { const r = roster(t); return s + (r.filter(isS).length / r.length) / teams.length }, 0)
  let hit = 0, n = 0
  for (let b = 0; b < N; b++) {
    const seed = `ss-${pos}-${b}`
    for (let i = 0; i < 9; i++) {   // a build's nine spins
      const team = dealTeam({ seed, sorted: teams, i })
      const p = dealPlayer({ seed, roster: roster(team), team, i })
      if (!p) continue
      n++; if (isS(p)) hit++
    }
  }
  const start = pool.filter(isS).length
  console.log(`${pos.padEnd(4)} ${String(pool.length).padStart(5)} ${String(start).padStart(6)} ${String(pool.length - start - unflag).padStart(6)} ${String(unflag).padStart(7)}  ${pc(start / pool.length)}   ${pc(expect)}   ${pc(hit / n)}`)
}
await server.close()
