// NBA Franchise: every team plays 82 and the regular season always gets to the postseason.
//   bash scripts/franchise2/run.sh scripts/franchise2/nba-82.mjs [runs=24]
// A player's save (2026-12): 81 games played, the league's last day gone by, "Sim to the end" did nothing. A moment
// finished after a sim had already played its game booked it twice and turned the day over again, so a night was lost.
// 1. Seasons played the way players play them, many seeds and teams, FULL and LIGHT, every moments mode: play the next
//    game, sim a night / a week / to the deadline / to the break / to the end, the All-Star stop, trade calls answered,
//    saves packed and loaded in between, and (the bug) sims run with a moment still up and the moment finished after.
//    Every season must end with all 30 teams at 82 and the phase at 'post', and the postseason must start.
// 2. A save stuck the old way (a game unplayed on a day the league passed, the last day gone by) recovers when it
//    loads: the game played, the regular season closed. A night lost mid-season is made up on the next night played.
import * as N from '../../src/lib/franchise2/nba/index'
import { rngOf } from '../../src/lib/franchise2/rng'
const X = N.CAP_SIM
const RUNS = Math.max(1, +(process.argv[2] ?? 24))
let bad = 0
const flag = m => { bad++; console.log('  !! ' + m) }
const reload = F => { const G = N.unpackNba(N.packNba(F)); N.upgradeNba(G); return G }
const all82 = F => { const R = N.records(F); return N.SHORTS.filter(s => R[s].g !== 82).map(s => `${s} ${R[s].g}`) }
const t0 = Date.now()

// ── 1. seasons, played every way ─────────────────────────────────────────────
let stales = 0
for (let k = 0; k < RUNS; k++) {
  const R = rngOf(`n82-${k}`)
  const team = N.SHORTS[(k * 7) % 30], light = k % 4 === 3, mode = ['advanced', 'simple', 'off'][k % 3]
  let F = N.createNbaFranchise({ seed: `n82-${k}`, team, owner: 'T', pace: light ? 'light' : 'full', moments: mode })
  const opts = () => ({ moments: F.moments !== 'off' })
  let steps = 0
  try {
    while (F.phase === 'season' && steps < 4000) {
      steps++
      if (R.u() < 0.1) F = reload(F)
      if (F.tof && R.u() < 0.5) { const r = X.answerOffer(F, R.u() < 0.5); for (const x of r?.news ?? []) N.addNews(F, x) }
      if (light) {
        if (F.lt?.ph === 'card' && N.stretchOk(F)) R.u() < 0.85 ? N.lightPlay(F, { calls: true }) : N.lightSimAll(F, { calls: true })
        else if (F.lt?.ph === 'recap') N.lightNext(F)
        else if (!N.stretchOk(F) && F.lt?.ph !== 'done') N.openStretch(F, N.stretchOf(F))
        else N.lightSimAll(F, { calls: true })
        continue
      }
      if (F.pend) {
        const v = R.u()
        if (v < 0.25) F = reload(F)
        // (the bug: a sim run with the moment still up, then the moment finished)
        if (v > 0.8) { N.simTo(F, F.day + 1 + Math.floor(R.u() * 7)); stales++ }
        const w = R.u()
        N.finishMoment(F, w < 0.3 ? null : { side: F.pend?.spot, hit: w < 0.65, pts: 2, ...(F.pend?.spot === 'def' && { them: w < 0.65 ? 0 : 2 }) })
        continue
      }
      const u = R.u()
      if (N.allStarStop(F) === 'game' && u < 0.5) N.simTo(F, N.allStarDay(F) + 1)
      else if (u < 0.7) N.playNext(F, opts())
      else if (u < 0.85) { const w = N.callWatch(F); N.simTo(F, F.day + 7, w) }
      else if (u < 0.92) { const w = N.callWatch(F), to = R.u() < 0.5 ? F.ddl : F.asb[0]; while (F.phase === 'season' && F.day < to && !w.stop) N.simTo(F, Math.min(to, F.day + 2), w) }
      else if (u < 0.95) { const w = N.callWatch(F); while (F.phase === 'season' && F.day < F.days && !w.stop) N.simTo(F, Math.min(F.days, F.day + 2), w) }
      else N.simTo(F, F.day + 1)
    }
  } catch (e) { flag(`run ${k} ${team}: threw on day ${F.day}: ${e.message}`); continue }
  const short = all82(F)
  if (F.phase !== 'post' || short.length) { flag(`run ${k} ${team} ${light ? 'LIGHT' : mode}: phase ${F.phase}, day ${F.day} of ${F.days}, short: ${short.join(', ') || 'none'}`); continue }
  if (F.log.filter(r => !r.po).length !== 82) flag(`run ${k} ${team}: the GM's log has ${F.log.filter(r => !r.po).length} regular-season rows`)
  N.startPostseason(F)
  if (F.phase !== 'playin') flag(`run ${k} ${team}: the postseason didn't start`)
}
console.log(`1. ${RUNS} seasons played every way (${stales} sims run with a moment up): ${bad ? 'FAILED' : 'all 82, every one to the postseason'}`)

// ── 2. a stuck save recovers ─────────────────────────────────────────────────
{
  // the player's save: the league's last night played without the GM's game, the day past the end, phase still season
  const F = N.createNbaFranchise({ seed: 'n82-stuck', team: 'MEM', owner: 'T' })
  N.simTo(F, F.days - 1)
  const last = F.days - 1
  for (const g of F.sched.filter(x => x.d === last && x.h !== F.team && x.a !== F.team)) N.playOne(F, g)
  F.day = F.days
  const R0 = N.records(F)
  if (R0.MEM.g !== 81 || N.nextMine(F) || F.phase !== 'season') flag(`stuck fixture isn't the player's state (MEM ${R0.MEM.g}, phase ${F.phase})`)
  const G = reload(F)
  const short = all82(G)
  if (G.phase !== 'post' || short.length) flag(`stuck save on load: phase ${G.phase}, short ${short.join(', ')}`)
  else { N.startPostseason(G); if (G.phase !== 'playin') flag('stuck save: the postseason did not start') }
  // the same save still in memory: SIM TO THE END (simTo) frees it too
  N.simTo(F, F.days)
  if (F.phase !== 'post' || all82(F).length) flag(`stuck save, sim to the end: phase ${F.phase}`)
  console.log(`2. stuck save (MEM 81 games, past ${N.dateText(F, last)}): on load ${G.phase}, MEM ${N.records(G).MEM.g}; simmed ${F.phase}`)
}
{
  // a night lost mid-season (the old double turn-over): made up on the next night played, and nobody short at the end
  const F = N.createNbaFranchise({ seed: 'n82-lost', team: 'BOS', owner: 'T' })
  N.simTo(F, 40)
  const lost = F.sched.filter(g => g.d === F.day).length
  F.day++
  N.simTo(F, F.days)
  if (F.phase !== 'post' || all82(F).length) flag(`lost night: phase ${F.phase}, short ${all82(F).join(', ')}`)
  console.log(`   a lost night (${lost} games) mid-season: ${F.phase}, ${all82(F).length} teams short`)
}
{
  // the bug's own steps: a moment up, a week simmed under it, the moment finished after: the stale moment is dropped
  const F = N.createNbaFranchise({ seed: 'n82-stale', team: 'BOS', owner: 'T' })
  let done = 0
  for (let i = 0; i < 300 && F.phase === 'season'; i++) {
    const out = N.playNext(F, { moments: true })
    if (!out?.pending) continue
    if (!done++) { const d = F.day; N.simTo(F, F.day + 7); const day = F.day, log = F.log.length; N.finishMoment(F, null); if (F.pend || F.day !== day || F.log.length !== log) flag(`stale moment from day ${d} was finished: day ${day} -> ${F.day}`) }
    else N.finishMoment(F, null)
  }
  if (F.phase !== 'post' || all82(F).length) flag(`stale moment season: phase ${F.phase}, short ${all82(F).join(', ')}`)
}
console.log(`${bad ? `${bad} PROBLEMS` : 'all good'} (${((Date.now() - t0) / 1000).toFixed(1)}s)`)
process.exit(bad ? 1 : 0)
