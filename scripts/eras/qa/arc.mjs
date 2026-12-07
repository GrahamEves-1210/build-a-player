// QA: a man's overall season by season on the engine's scale (S.realOvr), with his club, age and real line: rookies under their peak, old men past it, the right club each year.
//   node scripts/eras/qa/arc.mjs <sport> <era> "Name[;Name...]"
import { boot } from './drive.mjs'
const [sport, era, names] = process.argv.slice(2)
const B = await boot(), { C, E } = B
await C.ensureEra(sport, era)
const D = E.eraData(sport, era)
for (const n of names.split(';')) {
  const out = []
  for (let y = D.first; y <= D.last; y++) { const T = E.eraTable(sport, era, y); for (const g of T.groups) for (const p of T.pool[g]) if (p.name === n || p.name.startsWith(n + ' (b.')) out.push(`${y}:${T.realOvr(g, p)}${p.team}${p.age}`) }
  console.log(`${n}: ${out.join(' ') || 'NOT IN THE FILE'}`)
}
await B.server.close(); process.exit(0)
