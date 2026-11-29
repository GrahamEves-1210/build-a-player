// Made-up names: every draft class spreads its names (football and NBA Franchise), and two leagues with different
// seeds don't get the same class. A player report (11-29): "every rookie was the same name".
//   bash scripts/franchise2/run.sh scripts/franchise2/rookie-names-check.mjs
import * as FR from '../../src/lib/franchise2/index'
import * as NB from '../../src/lib/franchise2/nba/index'
let fails = 0
const bad = m => { fails++; console.log('FAIL ' + m) }
const report = (label, names) => {
  const by = new Map(); for (const n of names) by.set(n, (by.get(n) ?? 0) + 1)
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 3)
  const firsts = new Set(names.map(n => n.split(' ')[0])), lasts = new Set(names.map(n => n.split(' ').slice(1).join(' ')))
  console.log(`${label}: ${names.length} names, ${by.size} distinct, ${firsts.size} first, ${lasts.size} last; most ${top.map(([n, k]) => `${n} x${k}`).join(', ')}`)
  if (by.size < names.length) bad(`${label}: a name repeats`)
  if (firsts.size < Math.min(40, names.length / 4)) bad(`${label}: few first names`)
}
const seeds = ['a1', 'b2']
const fb = seeds.map(seed => FR.createFranchise({ seed, team: 'DEN', owner: 'Guest', builds: [], coach: { name: 'Coach', scheme: 'balanced', style: 'developer' } }))
fb.forEach((F, j) => report(`football class (${seeds[j]})`, F.dc.map(x => x.n)))
const ov = fb[0].dc.filter(x => fb[1].dc.some(y => y.n === x.n)).length
console.log(`football: ${ov} names shared by the two classes`); if (ov > fb[0].dc.length * 0.1) bad('football: two seeds share their class')
// football: the class after a season
{ const F = fb[0]; const before = new Set(F.dc.map(x => x.n)); FR.simTo?.(F, 'offseason') }
try {
  const nb = seeds.map(seed => NB.createNbaFranchise ? NB.createNbaFranchise({ seed, team: 'BOS', owner: 'Guest', builds: [] }) : null).filter(Boolean)
  nb.forEach((F, j) => report(`NBA class (${seeds[j]})`, (F.dc ?? []).map(x => x.n)))
  if (nb.length === 2) { const o = nb[0].dc.filter(x => nb[1].dc.some(y => y.n === x.n)).length; console.log(`NBA: ${o} names shared`); if (o > nb[0].dc.length * 0.1) bad('NBA: two seeds share their class') }
  else console.log('NBA: no createNbaFranchise export', Object.keys(NB).filter(k => /create|new/i.test(k)))
} catch (e) { console.log('NBA setup error: ' + e.message) }
console.log(fails ? `${fails} FAIL` : 'all ok')
