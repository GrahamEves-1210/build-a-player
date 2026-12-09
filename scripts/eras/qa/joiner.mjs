// QA: where the word joiner (U+2060) on an era's second club of a city (lib/era.js SAME_CITY) is carried: the saves, the
// past-career archive, the week's games. It stays there by design (the app's term map reads it back); lib/plainText.js
// takes it out of every word on the way out. The browser side: joiner-web.mjs.
//   node scripts/eras/qa/joiner.mjs [n=4] [save.json: the first career that played for such a club, to load in the browser]
import fs from 'node:fs'
import { boot, play } from './drive.mjs'
const n = Number(process.argv[2] ?? 4), saveOut = process.argv[3]
let saved = false
const B = await boot(), { C } = B
const WJ = '\u2060'
const hits = new Map(), add = (where, path) => { const k = `${where}: ${path}`; hits.set(k, (hits.get(k) ?? 0) + 1) }
const scan = (where, v, path = '') => {
  if (typeof v === 'string') { if (v.includes(WJ)) add(where, path.replace(/\.\d+/g, '[]') + ` "${v.slice(0, 60).replace(WJ, '<WJ>')}"`); return }
  if (Array.isArray(v)) { v.forEach((x, i) => scan(where, x, `${path}.${i}`)); return }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) scan(where, x, `${path}.${k}`)
}
let careers = 0
for (const [sport, era, pos] of [['nfl', '60s', 'qb'], ['nfl', '90s', 'wr'], ['nfl', '90s', 'k'], ['bucket', '90s', 'guard'], ['bucket', '60s', 'big']]) {
  for (let i = 0; i < n; i++) {
    const a = play(B, sport, era, pos, 900 + i, { wild: true, floor: 7 }, { season: (c, s, D) => { scan('week games', D?.games ?? null, 'D.games') } })
    if (!a.c) continue
    careers++
    if (saveOut && !saved && a.c.seasons.some(s => String(s.teamName ?? '').includes(WJ))) { fs.writeFileSync(saveOut, JSON.stringify({ ...a.c, owner: 'Guest', games: 'off' })); saved = true; console.log('saved', a.tag, a.c.seasons.length, 'seasons') }
    scan('save', a.c, 'c')
    scan('archive', C.archiveOf(a.c), 'archive')
    try { C.logCareer(a.c); scan('past list', C.pastCareers(sport), 'past') } catch (e) { console.log('logCareer', e.message) }
  }
}
console.log(`careers ${careers}; places the joiner reached: ${hits.size}`)
for (const [k, v] of [...hits].slice(0, 40)) console.log(` ${v}× ${k}`)
await B.server.close(); process.exit(0)
