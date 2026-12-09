// QA: the retirement lines' ages in the league's year in review (lib/eraTimeline.js farewells), from the files' birthdays
//   node scripts/eras/qa/retire-ages.mjs
import { boot } from './drive.mjs'
const B = await boot(), { C } = B
const T = await B.server.ssrLoadModule('/src/lib/eraTimeline.js')
for (const [sport, era, years] of [['nfl', '60s', [1975, 1978, 1983]], ['bucket', '60s', [1973, 1974, 1989]], ['nfl', '90s', [1999, 2005]], ['bucket', '90s', [2003, 2016]]]) {
  const c = { sport, era, season: years[0], seasons: [], name: 'Cole Norwood' }
  for (const y of years) { const L = T.eraLeagueYear(c, { season: sport === 'bucket' ? y - 1 : y }); console.log(sport, era, y, JSON.stringify(L?.farewells ?? L)) }
}
await B.server.close(); process.exit(0)
