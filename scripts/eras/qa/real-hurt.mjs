// QA: the man ahead of him really missed most of that season (the file's gp): the job comes when he went down, said
// as an injury; basketball: a man who played under half the year isn't the starter at his spot. Plays careers and
// prints every season where it happened, and the feed line.
//   node scripts/eras/qa/real-hurt.mjs <sport> <era> <pos> [careers=8] [seasons=6] [--save <dir>]
import { boot, play } from './drive.mjs'
import fs from 'node:fs'
const [sport, era, pos, n = '8', ns = '6'] = process.argv.slice(2)
const save = process.argv.includes('--save') ? process.argv[process.argv.indexOf('--save') + 1] : null
const B = await boot(), { C } = B
await C.ensureEra(sport, era)
let seen = 0
for (let i = 0; i < Number(n); i++) {
  play(B, sport, era, pos, i, { floor: Number(process.env.FLOOR ?? 4), cap: Number(process.env.CAP ?? 7), maxSeasons: Number(ns) }, {
    stop: (c, where) => {
      if (where === 'start') {
        const b = c.active?.benched, dc = C.depthChart(c), S = C.sportOf(c)
        const hurtMen = dc.all.filter(p => p.gp != null)
        if (b?.why?.real || hurtMen.length) {
          seen++
          console.log(`${sport}/${era}/${pos}#${i} ${c.season} ${c.team}: ${b ? `behind ${b.behind}, job after ${b.weeks} of ${c.active ? '' : ''}games, why ${JSON.stringify(b.why ?? null)}` : 'starter'} | room: ${dc.all.map(p => `${p.you ? '*ME*' : p.name} ${p.ovr}${p.gp != null ? ` (gp ${p.gp})` : ''}`).join(', ')}`)
          const note = (c.active?.feed ?? []).map(f => f.note).join(' / ')
          if (note) console.log('   feed: ' + note.slice(0, 300))
        }
      }
      if (where === 'week' && c.active?.benched?.why?.real) { const f = (c.active.feed ?? []).find(x => /INJURY/.test(x.noteKind ?? '')); if (f && !c.__told) { console.log('   week note: ' + f.note); c.__told = true } }
      if (save && where === 'booked' && !fs.existsSync(`${save}/${sport}-${era}-${pos}-${i}.json`) && c.seasons.length >= 3) fs.writeFileSync(`${save}/${sport}-${era}-${pos}-${i}.json`, JSON.stringify(c))
    },
    crash: e => console.log('CRASH', e.stack.split('\n').slice(0, 4).join(' | ')),
  })
}
console.log('seasons with a real injury in his room:', seen)
await B.server.close(); process.exit(0)
