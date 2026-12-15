// Salary Cap season awards: how often a build wins MVP / DPOY, by build strength, and the winners' lines.
//   bash scripts/franchise2/run.sh scripts/salary/awards-probe.mjs [n] [old]
// "old" also runs the page's former MVP lottery (score^2.5 weights) for a before/after.
import { BUCKET_SAL_POOL, SAL_COLS, salTypesFor, playerPosGroup } from '../../src/data/nba-salary.js'
import { GUARD_TYPES } from '../../src/data/nba-guards.js'
import { BIG_TYPES } from '../../src/data/nba-bigs.js'
import { NBA_TEAMS } from '../../src/data/nba-teams.js'
import { runBucketSimulation } from '../../src/utils/bucketSimulation.js'
import { bucketSeasonAwards } from '../../src/lib/bucketAwards.js'

const N = +(process.argv[2] ?? 4000), OLD = process.argv[3] === 'old'
let seed = 12345
const R = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
const pick = a => a[Math.floor(R() * a.length)]
const pool = BUCKET_SAL_POOL.filter((p, i, a) => a.findIndex(q => q.name === p.name) === i && p.attrs)
const colScore = (p, col) => { const v = salTypesFor(p, col).map(t => p.attrs[t] ?? 5); return v.reduce((s, x) => s + x, 0) / v.length }
const sorted = SAL_COLS.map(col => [...pool].sort((a, b) => colScore(b, col) - colScore(a, col)))

function oldMvp(r) {
  const rb = (lo, hi) => +(lo + Math.random() * (hi - lo)).toFixed(1), sc = (p, rr, a) => p * 2 + rr + a * 1.5
  const P = [[rb(26,30), rb(11,14), rb(9,12)], [rb(29,33), rb(4,6), rb(5,7)], [rb(28,32), rb(10,13), rb(5,7)], [rb(26,30), rb(8,10), rb(8,11)], [rb(24,28), rb(9,12), rb(3,5)]]
  const me = sc(r.ppg, r.rpg, r.apg), top = Math.max(...P.map(c => sc(...c)))
  if (me >= top) return true
  const all = [...P.filter(c => sc(...c) > me).map(c => sc(...c)), me].map(s => Math.pow(Math.max(0, s), 2.5))
  let x = Math.random() * all.reduce((s, w) => s + w, 0)
  for (let i = 0; i < all.length; i++) { x -= all[i]; if (x <= 0) return i === all.length - 1 }
  return false
}

const bands = {}
const wins = { mvp: [], dpoy: [] }
for (let i = 0; i < N; i++) {
  // strength: 0 = any player in each column, 1 = from the column's top tenth
  const str = R()
  const sel = SAL_COLS.map((col, ci) => { const top = Math.max(5, Math.round(sorted[ci].length * (1 - str * 0.9))); return pick(sorted[ci].slice(0, top)) })
  const position = playerPosGroup(sel[4]) === 'big' ? 'big' : 'guard'
  const build = {}
  SAL_COLS.forEach((col, ci) => col.guardTypes.forEach(t => { const p = sel[ci]; build[t] = { type: t, val: p.attrs[t] ?? col.bigTypes.map(b => p.attrs[b]).find(v => v != null) ?? 5 } }))
  const avg = k => { const v = sel.map(p => p.attrs[k]).filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 5 }
  for (const k of ['basketballIQ', 'clutch', 'rebounding']) build[k] = { type: k, val: avg(k) }
  if (position === 'big') { build.interiorDefense = { ...build.perimeterDefense, type: 'interiorDefense' }; build.playmaking ??= { ...build.passing, type: 'playmaking' } }
  for (const t of [...GUARD_TYPES, ...BIG_TYPES]) build[t] ??= { ...build.passing, type: t }
  const AT = process.env.ALLTIME === '1'
  const r = runBucketSimulation(build, position === 'big' ? BIG_TYPES : GUARD_TYPES, pick(NBA_TEAMS), position, 1000 + i, AT ? 'all-time' : 'classic')
  const a = bucketSeasonAwards(r, { allTime: AT })
  const band = r.ovr >= 95 ? '95+' : r.ovr >= 90 ? '90-94' : r.ovr >= 85 ? '85-89' : r.ovr >= 80 ? '80-84' : '<80'
  const b = (bands[band] ??= { n: 0, mvp: 0, dpoy: 0, old: 0, simOld: 0, place: [] })
  b.n++; if (a.mvp.isPlayer) b.mvp++; if (a.dpoy.isPlayer) b.dpoy++; if (r.mvp !== !!a.mvp.isPlayer || r.dpoy !== !!a.dpoy.isPlayer) b.mismatch = (b.mismatch ?? 0) + 1
  if (OLD && oldMvp(r)) b.old++
  b.place.push(a.mvpPlace ?? 6)
  wins.mvp.push(a.mvp); wins.dpoy.push(a.dpoy)
  if (r.ppg < 22 && a.mvp.isPlayer) console.log('LOW MVP', r.ppg, r.rpg, r.apg, r.wins)
}
console.log('band   n     MVP%   DPOY%  medianMVPplace' + (OLD ? '  oldMVP%' : ''))
for (const k of ['<80', '80-84', '85-89', '90-94', '95+']) {
  const b = bands[k]; if (!b) continue
  const pl = [...b.place].sort((x, y) => x - y)[Math.floor(b.place.length / 2)]
  console.log(k.padEnd(6), String(b.n).padEnd(5), (100 * b.mvp / b.n).toFixed(1).padEnd(6), (100 * b.dpoy / b.n).toFixed(1).padEnd(6), String(pl > 5 ? '>5' : pl).padEnd(15) + (OLD ? (100 * b.old / b.n).toFixed(1) : ''), b.mismatch ? `sim/page mismatch ${b.mismatch}` : '')
}
const line = (arr, f) => { const ps = arr.filter(f); const m = k => (ps.reduce((s, x) => s + x[k], 0) / ps.length).toFixed(1); return ps.length ? `${ps.length} · ${m('ppg')}/${m('rpg')}/${m('apg')} · min ppg ${Math.min(...ps.map(x => x.ppg))}` : '0' }
console.log('MVP winners, the build:', line(wins.mvp, x => x.isPlayer))
console.log('MVP winners, league:', line(wins.mvp, x => !x.isPlayer))
const byName = {}; wins.mvp.forEach(x => { byName[x.short] = (byName[x.short] ?? 0) + 1 }); console.log('MVP by name:', JSON.stringify(byName))
const dl = arr => { const m = k => (arr.reduce((s, x) => s + x[k], 0) / arr.length).toFixed(1); return arr.length ? `${arr.length} · ${m('spg')} SPG / ${m('bpg')} BPG, min bpg ${Math.min(...arr.map(x => x.bpg))}` : '0' }
console.log('DPOY, the build:', dl(wins.dpoy.filter(x => x.isPlayer)))
const dn = {}; wins.dpoy.forEach(x => { dn[x.short] = (dn[x.short] ?? 0) + 1 }); console.log('DPOY by name:', JSON.stringify(dn))
