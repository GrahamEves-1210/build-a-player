// QA: an era kicker's extra points by season: made / tried and the rate, against the league's of the day (2-yard
// line before 2015, about 96% in the sixties to 99.6% in 2014; the 33-yarder after, about 94%).
//   node scripts/eras/qa/pat.mjs [careers=3] [seasons=20]
import { boot, play } from './drive.mjs'
const B = await boot(), { C } = B
const [n = '3', ns = '20'] = process.argv.slice(2)
for (const era of ['60s', '90s']) {
  await C.ensureEra('nfl', era)
  const by = new Map()
  for (let i = 0; i < Number(n); i++) play(B, 'nfl', era, 'k', i, { maxSeasons: Number(ns) }, { season: (c, s) => { const st = s.stats ?? {}; const d = Math.floor(s.season / 5) * 5; const v = by.get(d) ?? [0, 0, 0]; v[0] += st.xpm ?? 0; v[1] += st.xpa ?? 0; v[2]++; by.set(d, v) }, crash: e => console.log('CRASH', e.stack.split('\n').slice(0, 3).join(' | ')) })
  for (const [d, [m, a, k]] of [...by].sort((x, y) => x[0] - y[0])) console.log(`${era} ${d}-${d + 4}: ${m}/${a} = ${a ? (m / a * 100).toFixed(1) : '-'}% over ${k} seasons`)
}
await B.server.close(); process.exit(0)
