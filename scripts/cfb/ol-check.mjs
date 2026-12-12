// College Football offensive line (2026-12-12): does an OL season read like a real one?  node scripts/cfb/ol-check.mjs [N=20]
// For a spun lineman at three grades (every trait C+, B+, A+) at three schools and two spots (LT, C), N seasons each:
//   his line (grade, sacks allowed, pressures, pancakes, flags), the Outland and All-America rates, his draft tier, his
//   team's wins against the same seeds without him; then the country's line: who wins the Outland (OL or DT), and an
//   All-America line of five (two tackles, two guards, a center).
// Benchmarks: an average P4 starter grades about 70 (PFF's college scale), the best 85-90; a starter gives up 1-4 sacks
// a season, the best none or one; the Outland goes to an offensive lineman about two years in three; about 30-35 OL
// are drafted a year, 4-7 in round 1.
import { loadCFB } from './load.mjs'
const N = +(process.argv[2] || 20)
const { vite, sim } = await loadCFB()
try {
  const types = sim.CFB_TYPES_BY_POS.ol
  const out = {}
  const outland = {}, aaPos = {}
  for (const [g, v] of [['C+', 4], ['B+', 7], ['A+', 10]]) {
    for (const team of ['OSU', 'MIZ', 'BOIS']) for (const spot of ['LT', 'C']) for (let k = 0; k < N; k++) {
      const build = Object.fromEntries(types.map(t => [t, { type: t, val: v, ...(t === 'size' ? { subpos: spot } : {}) }]))
      const r = sim.runCFBSimulation(build, types, team, 'ol', `olc-${team}-${spot}-${k}`, 'classic')
      const t = r.cfb.totals.regular, a = r.cfb.awards
      const o = (out[g] ??= { n: 0, grade: 0, sk: 0, prs: 0, pnk: 0, pen: 0, outland: 0, aa: 0, wins: 0, r1: 0, drafted: 0 })
      o.n++; o.grade += t.seasonGrade; o.sk += t.seasonSacksAllowed; o.prs += t.seasonPressures; o.pnk += t.seasonPancakes; o.pen += t.seasonPenalties
      o.outland += a.outland.userWon ? 1 : 0; o.aa += a.allAmerica.user ? 1 : 0; o.wins += r.wins
      o.r1 += ['top10', 'r1'].includes(r.cfb.draft.tier) ? 1 : 0; o.drafted += ['top10', 'r1', 'day2', 'day3'].includes(r.cfb.draft.tier) ? 1 : 0
      if (g === 'B+') { const w = a.outland.winner?.pos ?? '?'; outland[w] = (outland[w] ?? 0) + 1; for (const x of a.allAmerica.first.ol ?? []) aaPos[x.pos] = (aaPos[x.pos] ?? 0) + 1 }
    }
  }
  for (const [g, o] of Object.entries(out)) {
    const m = k => (o[k] / o.n).toFixed(k === 'wins' || k === 'grade' ? 1 : 2)
    console.log(`${g}: grade ${m('grade')} · sacks ${m('sk')} · pressures ${m('prs')} · pancakes ${m('pnk')} · flags ${m('pen')} · wins ${m('wins')} · Outland ${(o.outland / o.n * 100).toFixed(0)}% · All-America ${(o.aa / o.n * 100).toFixed(0)}% · 1st round ${(o.r1 / o.n * 100).toFixed(0)}% · drafted ${(o.drafted / o.n * 100).toFixed(0)}%`)
  }
  console.log('Outland winners by spot (B+ builds\' seasons):', JSON.stringify(outland))
  console.log('All-America first-team line spots:', JSON.stringify(aaPos))
} finally { await vite.close() }
