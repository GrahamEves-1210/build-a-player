// LB quick look: node scripts/cfb/lb-quick.mjs [team] [n] [grades: range,size,power,tackling,blockShed,zoneInstincts,passRush,playRecognition,leadership]
import { loadEngine } from './new-pos-load.mjs'
const [team = 'UNLV', n = '20', g = '7,5,5,6,3,6,5,4,9'] = process.argv.slice(2)
const { vite, sim } = await loadEngine()
const types = sim.CFB_TYPES_BY_POS.lb, vals = g.split(',').map(Number)
const build = Object.fromEntries(types.map((t, i) => [t, { type: t, val: vals[i] ?? 7 }]))
const rows = []
for (let i = 0; i < +n; i++) {
  const r = sim.runCFBSimulation(build, types, team, 'lb', `lbq-${i}`, 'classic', null, { noClass: true, name: 'Guest' })
  const t = r.cfb.totals.full
  rows.push([t.seasonTackles, t.seasonTFL, t.seasonSacks, t.seasonINTs, t.seasonPD, t.gp])
}
const avg = k => (rows.reduce((s, x) => s + x[k], 0) / rows.length).toFixed(1)
console.log(`ovr ${sim.calcCFBOVR(build, types, 'lb')} at ${team}: tk ${avg(0)} tfl ${avg(1)} sck ${avg(2)} int ${avg(3)} pd ${avg(4)} gp ${avg(5)}`)
console.log(rows.map(x => x.join('/')).join('  '))
await vite.close()
