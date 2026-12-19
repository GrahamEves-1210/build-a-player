// QA: a long career's season lines beside his age, overall and build (owner 12-19, a player's report: 60s stats fall off
// a cliff after 30 with no real drop in ratings; basketball scoring falls ~20 a game after the first moment)
//   node scripts/eras/qa/age-stats.mjs <sport> <era|now> <pos> [floor] [seeds]
import { boot, play } from './drive.mjs'
const [sport = 'bucket', era = '60s', pos = 'guard', floor = '8', seeds = '1'] = process.argv.slice(2)
const B = await boot()
for (let i = 0; i < +seeds; i++) {
  const o = play(B, sport, era === 'now' ? undefined : era, pos, i, { floor: +floor, maxSeasons: 16 }, {
    season(c, s) {
      const st = s.stats ?? {}, b = Object.entries(c.build ?? {}).map(([k, v]) => `${k.slice(0, 4)}${Math.round(v.val * 10) / 10}`).join(' ')
      console.log(`${s.season ?? s.year} age ${s.age ?? c.age} ovr ${s.ovr} ${s.role ?? ''} gp ${st.gp} | ${Object.entries(st).filter(([k]) => /pg$|Yds$|tds$|recs$/.test(k)).map(([k, v]) => k + ' ' + v).join(' ')} | ${b}`)
    },
    crash(e) { console.log('CRASH', e.stack) },
  })
  console.log(o.tag, o.seasons, o.ended)
}
process.exit(0)
