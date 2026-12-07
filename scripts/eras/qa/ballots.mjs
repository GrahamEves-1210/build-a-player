// QA: the award ballots a career shows each season: the men on them, their clubs and lines (real men of that season? the season's real stars?).
//   node scripts/eras/qa/ballots.mjs <sport> <era> <pos> [seasons=4] [floor=5]
import { boot, play } from './drive.mjs'
const [sport, era, pos, n = '4', floor = '5'] = process.argv.slice(2)
const B = await boot(), { C, E } = B
await C.ensureEra(sport, era)
play(B, sport, era, pos, 7, { floor: Number(floor), cap: Number(floor) + 1, maxSeasons: Number(n) }, {
  season: (c, s) => { for (const [A, v] of Object.entries(s.race ?? {})) console.log(`${s.season} ${A}: ` + (v.rows ?? v ?? []).slice(0, 6).map(x => `${x.name}${x.me ? '*' : ''} ${x.team ?? ''} [${x.line ?? ''}]${x.pts != null ? ' ' + x.pts : ''}`).join(' | ')) },
  crash: (e) => console.log('CRASH', e.stack.split('\n').slice(0, 3).join(' | ')),
})
await B.server.close(); process.exit(0)
