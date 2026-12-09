// QA: play a career to a season count and write it as a save, to load into the browser (localStorage) and play on
// from there: node scripts/eras/qa/save-at.mjs <sport> <era> <pos> <seasons> <out.json> [seed=1] [floor=9]
import fs from 'node:fs'
import { boot, play } from './drive.mjs'
const [sport, era, pos, n, out, seed = '1', floor = '9'] = process.argv.slice(2)
const B = await boot()
let keep = null
play(B, sport, era, pos, Number(seed), { floor: Number(floor), maxSeasons: Number(n) + 1 }, { next: c => { if (c.seasons.length === Number(n)) keep = JSON.parse(JSON.stringify(c)) } })
if (!keep) { console.log('never reached', n); process.exit(1) }
fs.writeFileSync(out, JSON.stringify({ ...keep, owner: 'Guest', games: 'off' }))
console.log(`${sport}/${era} ${pos}: ${keep.seasons.length} seasons, now ${keep.season} ${keep.team} age ${keep.age} ovr ${keep.ovr} phase ${keep.phase} v ${keep.v}`)
await B.server.close(); process.exit(0)
