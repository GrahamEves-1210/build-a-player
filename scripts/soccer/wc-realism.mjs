// World Cup realism check: node scripts/soccer/wc-realism.mjs [tournaments=2000] [field=legends|wc2026]
// Plays N World Cups (the build an average one, at a different nation each time; that nation is left out of its own
// tallies) and prints each nation's chance of reaching the round of 32, the quarter-finals and winning, the goals a
// match, and the favourites' and long shots' runs by pot.
import { build } from 'esbuild'
import { mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { tmpdir } from 'os'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const N = Number(process.argv[2] ?? 2000)
const FIELD = process.argv[3] ?? 'legends'
const outDir = join(tmpdir(), 'bap-soccer-test'); mkdirSync(outDir, { recursive: true })
const outfile = join(outDir, `wcr-${Date.now()}.mjs`)
await build({ entryPoints: [join(ROOT, 'src', 'utils', 'soccerSimulation.js')], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error', define: { 'import.meta.env': '{}' } })
const S = await import(pathToFileURL(outfile).href)
const D = await import(pathToFileURL(join(ROOT, 'src/data/soccer-nations.js')).href)
const T = S.SOCCER_TRAITS
const AVG = Object.fromEntries(T.map(t => [t, { type: t, val: 6 }]))
const NAT = FIELD === 'wc2026' ? D.WC2026_NATIONS : D.WC_NATIONS
const tally = Object.fromEntries(NAT.map(n => [n.short, { n: 0, r32: 0, r16: 0, qf: 0, sf: 0, win: 0 }]))
let goals = 0, games = 0, level = 0, big = 0
const hist = {}
for (let i = 0; i < N; i++) {
  const nat = NAT[i % NAT.length]
  const r = S.runSoccerSimulation(AVG, T, FIELD === 'wc2026' ? { ...nat, wc: 2026 } : nat, 'alltime', `wcr-${i}`)
  const b = r.bracket
  const inR = k => new Set((b[k] ?? []).flatMap(m => [m.home, m.away]))
  const r32 = inR('r32'), r16 = inR('r16'), qf = inR('qf'), sf = inR('sf')
  for (const s of Object.keys(tally)) {
    if (s === nat.short) continue
    const t = tally[s]; t.n++
    if (r32.has(s)) t.r32++
    if (r16.has(s)) t.r16++
    if (qf.has(s)) t.qf++
    if (sf.has(s)) t.sf++
    if (r.worldChampion === s) t.win++
  }
  for (const rows of Object.values(r.groups)) for (const row of rows) { goals += row.gf; level += (row.draws ?? 0) / 2 }
  games += 72
  for (const m of [...b.r32, ...b.r16, ...b.qf, ...b.sf, b.third, b.final]) {
    goals += m.hs + m.as; games++
    if (m.et) level++
    if (Math.abs(m.hs - m.as) >= 4) big++
    const sc = `${Math.max(m.hs, m.as)}-${Math.min(m.hs, m.as)}`; hist[sc] = (hist[sc] ?? 0) + 1
  }
}
const p = (a, n) => `${(100 * a / Math.max(1, n)).toFixed(1)}`.padStart(5)
const rows = NAT.map(n => ({ n, t: tally[n.short] })).sort((a, b) => (b.n.att + b.n.def) - (a.n.att + a.n.def))
console.log(`${N} World Cups, field ${FIELD}: ${(goals / games).toFixed(2)} goals a match, ${p(level, games).trim()}% level after 90, ${p(big, N * 32).trim()}% of knockouts won by 4+`)
console.log('nation  att def grp   R32%  R16%   QF%   SF%  Win%')
for (const { n, t } of rows) console.log(`${n.short.padEnd(6)} ${String(n.att).padStart(3)} ${String(n.def).padStart(3)}  ${n.group ?? '-'}   ${p(t.r32, t.n)} ${p(t.r16, t.n)} ${p(t.qf, t.n)} ${p(t.sf, t.n)} ${p(t.win, t.n)}`)
console.log('\nby strength (pots of 12):   R32%   QF%  Win%')
for (const [a, z] of [[0, 12], [12, 24], [24, 36], [36, 48]]) {
  const s = rows.slice(a, z), sum = k => s.reduce((x, r) => x + r.t[k], 0), nn = s.reduce((x, r) => x + r.t.n, 0)
  console.log(`  ${a + 1}-${z}`.padEnd(26), p(sum('r32'), nn), p(sum('qf'), nn), p(sum('win'), nn))
}
const tot = Object.values(hist).reduce((a, b) => a + b, 0)
console.log('\nknockout scorelines (after ET, winner first):', Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${p(v, tot).trim()}%`).join('  '))
