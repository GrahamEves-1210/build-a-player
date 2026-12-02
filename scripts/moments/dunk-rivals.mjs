// the Dunk Contest's rivals: what a rival's dunk is judged, by tier mix, at his grade (2026-12-02: most in the 40s,
// a 50 now and then). node scripts/moments/dunk-rivals.mjs
import { simDunk, judge } from '../../src/lib/allStar.js'
import { seeded } from '../../src/lib/rng.js'
const r = seeded('dunk-rivals')
for (const v of [7, 8, 9, 10, 11]) {
  const all = [], rounds = []
  for (let n = 0; n < 4000; n++) {
    let rt = 0
    for (let k = 0; k < 2; k++) {
      const pHard = Math.min(0.6, Math.max(0.05, 0.2 + (v - 9) * 0.06 + (k ? 0.06 : 0))), pEasy = Math.min(0.35, Math.max(0.05, 0.22 - (v - 9) * 0.04))
      const x = r(), tier = x < pHard ? 'hard' : x < pHard + pEasy ? 'easy' : 'medium'
      const j = judge(tier, simDunk(tier, v, r, true), r)
      all.push(j.total); rt += j.total
    }
    rounds.push(rt)
  }
  const pc = (a, f) => (100 * a.filter(f).length / a.length).toFixed(1)
  const mean = a => (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1)
  console.log(`v ${v}: dunk mean ${mean(all)} · 40-49 ${pc(all, x => x >= 40 && x < 50)}% · <40 ${pc(all, x => x < 40)}% · 50 ${pc(all, x => x === 50)}% · 47+ ${pc(all, x => x >= 47)}% | round mean ${mean(rounds)} · 95+ ${pc(rounds, x => x >= 95)}%`)
}
