// QA: football finals by era: regular-season and playoff scores against the league's scoring that season (env.ppg, a
// club a game), with the odd ones (a side under 3 in a playoff game, a total under 10, a score no game ends on).
//   node scripts/eras/qa/scores.mjs <era> [seeds=3]
import { boot, play, POS } from './drive.mjs'
const [era, seedsArg = '3'] = process.argv.slice(2)
const B = await boot(), { C, E } = B
await C.ensureEra('nfl', era)
const D = E.eraData('nfl', era)
const reg = [], po = []
const ok = n => { if (n === 0) return true; if (n < 2) return false; for (let a = Math.floor(n / 7); a >= 0; a--) for (let b = 0; 7 * a + 3 * b <= n; b++) if ((n - 7 * a - 3 * b) % 2 === 0 && (n - 7 * a - 3 * b) <= 4 || (n - 7 * a - 3 * b) % 6 === 0) return true; return false }
for (const pos of POS.nfl) for (let i = 0; i < Number(seedsArg); i++) play(B, 'nfl', era, pos, i, { floor: i % 2 ? 7 : 4, games: 'off' }, {
  season: (c, s, D0) => { const env = D.env[s.season]?.ppg; for (const g of D0.games) if (typeof g.mySc === 'number') reg.push({ y: s.season, a: g.mySc, b: g.oppSc, env, pos, won: g.won }); for (const r of s.rounds ?? []) if (!r.series) po.push({ y: s.season, a: r.mySc, b: r.oppSc, env, pos, won: r.won, round: r.round, tag: `${pos}#${i}` }) },
})
const avg = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), r1 = x => Math.round(x * 10) / 10
const per = y => (era === '60s' ? (y <= 1969 ? '1966-69' : y <= 1977 ? '1970-77' : '1978-90') : y <= 2003 ? '1995-03' : '2004-19')
for (const [name, list] of [['regular season', reg], ['playoffs', po]]) {
  console.log(`\n${name}: ${list.length} finals`)
  for (const p of [...new Set(list.map(x => per(x.y)))].sort()) { const l = list.filter(x => per(x.y) === p); console.log(`  ${p}: a club a game ${r1(avg(l.flatMap(x => [x.a, x.b])))} (league that span ${r1(avg(l.map(x => x.env)))}) · winner ${r1(avg(l.map(x => Math.max(x.a, x.b))))} loser ${r1(avg(l.map(x => Math.min(x.a, x.b))))} · ${l.length} games`) }
  const odd = list.filter(x => x.a === x.b || [x.a, x.b].some(v => v === 1 || v === 2 || v === 4 || v === 5) || x.a + x.b < 10 || (x.won !== (x.a > x.b)))
  console.log(`  odd finals (a tie, a 1/2/4/5, a total under 10, a result against the score): ${odd.length}${odd.length ? ' e.g. ' + odd.slice(0, 12).map(x => `${x.y} ${x.pos} ${x.won ? 'W' : 'L'} ${x.a}-${x.b}${x.round ? ' ' + x.round : ''}`).join(' | ') : ''}`)
  const pick = n => list.filter((_, i) => i % Math.max(1, Math.floor(list.length / n)) === 0).slice(0, n)
  console.log(`  sample of ${name === 'playoffs' ? 100 : 200}: ` + pick(name === 'playoffs' ? 100 : 200).map(x => `${x.a}-${x.b}`).join(' '))
}
await B.server.close(); process.exit(0)
