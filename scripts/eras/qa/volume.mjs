// QA: career volume. Great and good builds played to the end at every spot: the career totals and the honors (per
// spot: mean, top, and the most of any career) beside the real all-time levels of that kind of player.
//   node scripts/eras/qa/volume.mjs <sport> <era> [n=6] [pos] [floor=9,7]
import fs from 'node:fs'
import { boot, play, POS } from './drive.mjs'
const [sport, era, nArg = '6', posArg, floorsArg = '10,9,7'] = process.argv.slice(2)
const n = Number(nArg), floors = floorsArg.split(',').map(Number)
const B = await boot(), { C } = B
const KEYS = { qb: ['passYds', 'tds', 'ints', 'rushYds'], rb: ['rushYds', 'rushTDs'], wr: ['recs', 'recYds', 'recTDs'], te: ['recs', 'recYds', 'recTDs'], dl: ['sacks'], lb: ['ints', 'sacks', 'tackles'], db: ['ints', 'pds', 'pbus'], ol: [], k: ['fgm'], guard: ['pts', 'reb', 'ast'], big: ['pts', 'reb', 'blk'] }
const HON = sport === 'bucket' ? ['awards', 'allPros', 'allNba1', 'allDef1', 'allDef2', 'proBowls', 'dpoys', 'scoring', 'rings'] : ['awards', 'allPros', 'proBowls', 'rings']
const out = []
for (const pos of POS[sport]) {
  if (posArg && posArg !== pos) continue
  const rows = []
  for (const floor of floors) for (let i = 0; i < n; i++) {
    const a = play(B, sport, era, pos, 100 * floor + i, { floor }, {})
    if (!a.c) continue
    const T = C.careerTotals(a.c), best = {}
    for (const k of KEYS[pos]) best[k] = Math.max(0, ...a.c.seasons.map(s => s.stats?.[k] ?? 0))
    rows.push({ floor, seasons: T.seasons, ...Object.fromEntries(KEYS[pos].map(k => [k, Math.round(T.stats[k] ?? 0)])), ...Object.fromEntries(KEYS[pos].map(k => ['best_' + k, best[k]])), ...Object.fromEntries(HON.map(h => [h, T[h] ?? 0])), mvp: a.c.seasons.filter(s => s.mvp || /^MVP/.test(s.award ? s.awardName ?? '' : '')).length })
  }
  out.push({ pos, rows })
  for (const floor of floors) {
    const R = rows.filter(r => r.floor === floor); if (!R.length) continue
    const cols = Object.keys(R[0]).filter(k => k !== 'floor')
    console.log(`${sport}/${era} ${pos} floor ${floor} (${R.length}): ` + cols.map(k => { const v = R.map(r => r[k]); return `${k} ${Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10}/${Math.max(...v)}` }).join(' · '))
  }
}
fs.mkdirSync('scripts/eras/qa/out', { recursive: true })
fs.writeFileSync(`scripts/eras/qa/out/volume-${sport}-${era}${posArg ? '-' + posArg : ''}.json`, JSON.stringify(out))
await B.server.close(); process.exit(0)
