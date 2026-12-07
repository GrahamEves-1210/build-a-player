// QA: the best men at each position that season, on the engine's own overall (S.realOvr), and a club's roster as a career sees it.
//   node scripts/eras/qa/tops.mjs <sport> <era> <years comma> [n=8]
//   node scripts/eras/qa/tops.mjs <sport> <era> club <year> <ID>
import { boot } from './drive.mjs'
const [sport, era, a, b, c] = process.argv.slice(2)
const B = await boot(), { C, E } = B
await C.ensureEra(sport, era)
const fy = y => (sport === 'bucket' ? y : y)   // (basketball: the FILE's season, the year it ends)
if (a === 'club') {
  const T = E.eraTable(sport, era, Number(b)), ro = C.CAREER_X.rosterOf({ sport, era, season: Number(b) - (sport === 'bucket' ? 1 : 0), phase: 'season', team: c, seasons: [] }, c)
  for (const g of T.groups) console.log(g.padEnd(6), (ro[g] ?? []).map(p => `${p.name} ${p.ovr}${p.slot ? '/' + p.slot : ''} (${p.age})`).join(', '))
} else for (const y of a.split(',').map(Number)) {
  const T = E.eraTable(sport, era, fy(y))
  for (const g of T.groups) {
    const list = T.pool[g].map(p => ({ p, o: T.realOvr(g, p) })).sort((x, z) => z.o - x.o)
    console.log(`${y} ${g.padEnd(5)} ${list.slice(0, Number(b ?? 8)).map(x => `${x.p.name} ${x.o} ${x.p.team}${x.p.age ? ' ' + x.p.age : ''}`).join(' · ')}  [n=${list.length}, median ${list[Math.floor(list.length / 2)]?.o}]`)
  }
}
await B.server.close(); process.exit(0)
