// NBA Franchise: the top of the draft over many classes. Makes N classes (draft.js makeClass), takes the board's top
// three, and develops each the way the league does (aging.js ageMan, a summer at a time to 33; minutes by his level),
// then prints the No. 1 pick's rookie and peak OVR spread, the top three's, the generational prospects (how often a
// class has one, what they become) and the real league's OVR scale for reference.
//   bash scripts/franchise2/run.sh scripts/franchise2/nba-toppicks.mjs [classes=1000]
import * as N from '../../src/lib/franchise2/nba/index'
import { ageMan } from '../../src/lib/franchise2/nba/aging'
import { rngOf } from '../../src/lib/franchise2/rng'
const C = Number(process.argv[2] ?? 1000)
const F = N.createNbaFranchise({ seed: 'tp0', team: 'WAS', owner: 'QA' })
const men = N.SHORTS.flatMap(s => F.teams[s].r).map(p => p.o).sort((a, b) => b - a)
console.log(`league now: best ${men.slice(0, 5).join(' ')} · No.10 ${men[9]} · No.25 ${men[24]} · No.60 ${men[59]} · No.150 ${men[149]}`)
const mpgOf = o => (o >= 85 ? 34 : o >= 79 ? 30 : o >= 73 ? 22 : 12)
function develop(p0, R) {
  const p = { ...p0, a: { ...p0.a }, ag: p0.ag - 1 }
  let peak = p.o, first = true
  while (p.ag < 33) { ageMan(p, R, { mpg: first ? null : mpgOf(p.o) }); first = false; peak = Math.max(peak, p.o) }
  return peak
}
const q = (a, f) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))] }
const pc = (a, f) => `${(a.filter(f).length / a.length * 100).toFixed(0)}%`
const row = a => `p10 ${q(a, 0.1)} p25 ${q(a, 0.25)} med ${q(a, 0.5)} p75 ${q(a, 0.75)} p90 ${q(a, 0.9)} max ${Math.max(...a)} · 95+ ${pc(a, v => v >= 95)} 90+ ${pc(a, v => v >= 90)} 85+ ${pc(a, v => v >= 85)} under 80 ${pc(a, v => v < 80)}`
const no1 = [], no1o = [], top3 = [], gen = [], genO = []
let gens = 0, flagged = 0
for (let n = 0; n < C; n++) {
  F.seed = `tp-${n}`; F.year = 2026 + (n % 30)
  const dc = N.makeClass(F)
  const R = rngOf(`tp-dev-${n}`)
  dc.slice(0, 3).forEach((p, k) => { const pk = develop(p, R); top3.push(pk); if (k === 0) { no1.push(pk); no1o.push(p.o) } })
  const g = dc.filter(p => p.gen)
  if (g.length) { gens++; for (const p of g) { gen.push(develop(p, R)); genO.push(p.o) } }
  if (dc.some(p => N.genLine(F, p))) flagged++
}
console.log(`No. 1 rookie OVR: ${row(no1o)}`)
console.log(`No. 1 peak OVR:   ${row(no1)}`)
console.log(`Top 3 peak OVR:   ${row(top3)}`)
console.log(`generational: ${gens} classes of ${C} (one every ${(C / Math.max(1, gens)).toFixed(1)} drafts)${gen.length ? `\n  rookie ${row(genO)}\n  peak   ${row(gen)}` : ''}`)
console.log(`scouts flag a generational talent in ${flagged} classes`)
