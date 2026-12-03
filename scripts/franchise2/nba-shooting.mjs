// NBA Franchise: who shoots, and how well. A season (or several) of the real Franchise, then the lines of named men
// against their real ranges, the league's shot mix, and how shot volume follows the grades: a poor shooter takes few
// threes and makes them at a poor rate, a non-scorer doesn't lead his team in shots, the stars lead.
// (player report 12-02: "Draymond is averaging 20 ... in the finals he's shooting 5-12 from 3, hitting more than Steph")
//   bash scripts/franchise2/run.sh scripts/franchise2/nba-shooting.mjs [seasons=2] [playoffGames=60]
import * as N from '../../src/lib/franchise2/nba/index'
import { perGame } from '../../src/lib/franchise2/nba/stats'
import { prof } from '../../src/lib/franchise2/nba/skills'
import { TUNE } from '../../src/lib/franchise2/nba/game'
// (trying dials: TUNE='{"usage":0.3}' bash ...)
if (process.env.TUNE) { const o = JSON.parse(process.env.TUNE); if (o.po) Object.assign(TUNE.po, o.po); delete o.po; Object.assign(TUNE, o) }
const SEASONS = +(process.argv[2] ?? 2), POG = +(process.argv[3] ?? 60)
const X = N.CAP_SIM
// real ranges (2023-25): [PPG lo, hi], [3PA lo, hi], [3P% lo, hi]; null = no check. The checked men (MUST) fail the
// run; the rest are a read on the shape (their grades, not the sim, put some outside: Gobert's finishing is a 4)
const MUST = new Set(['Stephen Curry', 'Draymond Green'])
const REAL = {
  'Stephen Curry': [[21, 30], [8.5, 13], [37, 45]],
  'Draymond Green': [[6, 11.5], [1.5, 4.5], [25, 38]],
  'Giannis Antetokounmpo': [[26, 33], [0.3, 2.5], null],
  'Rudy Gobert': [[9, 15], [0, 0.3], null],
  'Ben Simmons': [[3, 9], [0, 0.3], null],
  'Nikola Jokic': [[24, 31], [2, 5], [32, 42]],
  'Shai Gilgeous-Alexander': [[27, 34], [4, 7], [32, 40]],
  'Luka Doncic': [[26, 34], [8, 12], [34, 39]],
  'Jarrett Allen': [[10, 16], [0, 0.3], null],
  'Josh Hart': [[8, 14], [2, 4.5], [30, 38]],
  'Klay Thompson': [[11, 18], [6, 9], [35, 41]],
}
let bad = 0
const tot = {}, names = {}, teamOf = {}
const lg = { fga: 0, tpa: 0, tpm: 0, pts: 0, g: 0 }
for (let y = 0; y < SEASONS; y++) {
  const F = N.createNbaFranchise({ seed: 'shoot' + y, team: 'GSW', owner: 'QA' })
  F.noInj = 1
  for (const T of Object.values(F.teams)) for (const p of T.r) { names[p.i] = p.n; teamOf[p.n] = T.s }
  N.simTo(F, F.days)
  for (const [id, r] of Object.entries(F.ss)) {
    const n = names[id]; if (!n) continue
    const t = (tot[n] ??= { gp: 0, min: 0, pts: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, fta: 0, ast: 0, o: 0 })
    for (const k of ['gp', 'min', 'pts', 'fga', 'fgm', 'tpa', 'tpm', 'fta', 'ast']) t[k] += r[k] ?? 0
    lg.fga += r.fga ?? 0; lg.tpa += r.tpa ?? 0; lg.tpm += r.tpm ?? 0; lg.pts += r.pts ?? 0; lg.g += r.gp ?? 0
  }
  // the men's grades (the court's read)
  for (const T of Object.values(F.teams)) for (const p of T.r) if (tot[p.n]) { tot[p.n].sh = prof(p).sh; tot[p.n].fin = prof(p).fin; tot[p.n].o = p.o; tot[p.n].s = T.s }
}
const pg = (t, k) => t[k] / Math.max(1, t.gp)
const pct = (a, b) => (b ? (a / b) * 100 : 0)
const row = (n, t) => `${n.padEnd(24)} ${String(t.s).padEnd(4)} sh ${String(t.sh).padStart(2)} OVR ${t.o}  ${pg(t, 'min').toFixed(1)} MIN  ${pg(t, 'pts').toFixed(1)} PPG  ${pg(t, 'fga').toFixed(1)} FGA  ${pct(t.fgm, t.fga).toFixed(1)} FG%  ${pg(t, 'tpm').toFixed(1)}-${pg(t, 'tpa').toFixed(1)} 3P  ${pct(t.tpm, t.tpa).toFixed(1)} 3P%  ${pg(t, 'ast').toFixed(1)} AST`
console.log(`regular season, ${SEASONS} season(s), no injuries`)
console.log(`league: ${(lg.fga / lg.g * 10).toFixed(1)} FGA, ${(lg.tpa / lg.g * 10).toFixed(1)} 3PA a team-game (NBA 2024-25: 89, 37.6), 3P% ${pct(lg.tpm, lg.tpa).toFixed(1)} (36.0)`)
for (const [n, r] of Object.entries(REAL)) {
  const t = tot[n]; if (!t) { console.log(`(${n} not in the league)`); continue }
  const v = [pg(t, 'pts'), pg(t, 'tpa'), pct(t.tpm, t.tpa)]
  const miss = r.map((x, k) => (x && (v[k] < x[0] - 0.01 || v[k] > x[1] + 0.01) ? ['PPG', '3PA', '3P%'][k] : null)).filter(Boolean)
  console.log(`${miss.length ? (MUST.has(n) ? 'BAD ' : 'off ') : 'ok  '}${row(n, t)}${miss.length ? '  <- ' + miss.join(', ') + ' outside ' + JSON.stringify(r) : ''}`)
  if (miss.length && MUST.has(n)) bad++
}
// the shape across the league: rotation men (20+ MIN) by jump shot grade
const rot = Object.entries(tot).filter(([, t]) => t.gp >= 40 && pg(t, 'min') >= 20)
console.log('\nrotation men (20+ MIN) by jump shot grade: men, 3PA, 3P%, FGA')
for (const [lo, hi] of [[0, 3], [3.5, 4.5], [5, 5.5], [6, 6.5], [7, 7.5], [8, 8.5], [9, 11]]) {
  const g = rot.filter(([, t]) => t.sh >= lo && t.sh <= hi).map(([, t]) => t)
  if (!g.length) continue
  const s = k => g.reduce((a, t) => a + t[k], 0)
  console.log(`  sh ${lo}-${hi}: ${String(g.length).padStart(3)}  ${(s('tpa') / s('gp')).toFixed(1)} 3PA  ${pct(s('tpm'), s('tpa')).toFixed(1)}%  ${(s('fga') / s('gp')).toFixed(1)} FGA`)
}
// (the shape: more threes and a better rate, grade by grade; a poor shooter's rate under 33%)
{
  const band = (lo, hi) => { const g = rot.filter(([, t]) => t.sh >= lo && t.sh <= hi).map(([, t]) => t); const s = k => g.reduce((a, t) => a + t[k], 0); return { a: s('tpa') / Math.max(1, s('gp')), p: pct(s('tpm'), s('tpa')) } }
  const lo = band(3.5, 4.5), mid = band(6, 6.5), hi = band(9, 11)
  if (!(lo.a < mid.a && mid.a < hi.a && lo.p < mid.p && mid.p < hi.p && lo.p < 33)) { bad++; console.log('BAD: threes do not follow the jump shot grade') }
}
// a poor shooter (sh <= 4) taking 7+ threes a night (Morant, Giddey take about 5, Jalen Green 7), or making 38%+ on 3+ a night
const poor = rot.filter(([, t]) => t.sh <= 4 && (pg(t, 'tpa') >= 7 || (pg(t, 'tpa') >= 3 && pct(t.tpm, t.tpa) >= 38)))
console.log(`poor shooters (jump shot 4 or under) with 7+ 3PA or 38%+ on 3+: ${poor.length}${poor.length ? '  ' + poor.map(([n, t]) => `${n} ${pg(t, 'tpa').toFixed(1)}/${pct(t.tpm, t.tpa).toFixed(0)}%`).join(', ') : ''}`)
if (poor.length) bad++
// scoring leaders
console.log('\nPPG leaders: ' + Object.entries(tot).filter(([, t]) => t.gp >= 50).sort((a, b) => pg(b[1], 'pts') - pg(a[1], 'pts')).slice(0, 12).map(([n, t]) => `${n} ${pg(t, 'pts').toFixed(1)}`).join(' | '))
console.log('3PA leaders: ' + Object.entries(tot).filter(([, t]) => t.gp >= 50).sort((a, b) => pg(b[1], 'tpa') - pg(a[1], 'tpa')).slice(0, 10).map(([n, t]) => `${n} ${pg(t, 'tpa').toFixed(1)}`).join(' | '))
// (a man's line is his seasons together: the count is of men at 20 over them)
const n20 = Object.values(tot).filter(t => t.gp >= 50 && pg(t, 'pts') >= 20).length, n30 = Object.values(tot).filter(t => t.gp >= 50 && pg(t, 'pts') >= 30).length
console.log(`20+ PPG men: ${n20} (NBA: about 35-45), 30+: ${n30} (NBA: 2-5)`)
if (n20 < 28 || n20 > 52) { bad++; console.log('BAD: 20-point scorers off') }
// the Finals: Golden State against a good team, playoff games
{
  const F = N.createNbaFranchise({ seed: 'shoot-po', team: 'GSW', owner: 'QA' }); F.noInj = 1
  const T = F.teams.GSW, by = new Map(T.r.map(p => [p.i, p.n]))
  const sum = {}
  for (let k = 0; k < POG; k++) {
    const opp = ['BOS', 'OKC', 'DEN', 'NYK'][k % 4]
    const r = k % 2 ? X.simGame(F, 'GSW', opp, { seed: `po-${k}`, playoff: true }) : X.simGame(F, opp, 'GSW', { seed: `po-${k}`, playoff: true })
    for (const l of r.box.GSW) { if (!(l.min > 0)) continue; const s = (sum[by.get(l.i)] ??= { gp: 0, min: 0, pts: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, ast: 0 }); s.gp++; for (const x of ['min', 'pts', 'fga', 'fgm', 'tpa', 'tpm', 'ast']) s[x] += l[x] }
  }
  console.log(`\nGolden State, ${POG} playoff games:`)
  for (const [n, t] of Object.entries(sum).sort((a, b) => b[1].pts / b[1].gp - a[1].pts / a[1].gp).slice(0, 8)) console.log('  ' + row(n, { ...t, s: 'GSW', sh: tot[n]?.sh ?? '?', o: tot[n]?.o ?? '?' }))
  const c = sum['Stephen Curry'], d = sum['Draymond Green']
  if (c && d && !(pg(c, 'pts') > pg(d, 'pts') * 1.8 && pg(c, 'tpa') > pg(d, 'tpa') * 2.5)) { bad++; console.log('  BAD: Curry does not lead Draymond the way he does') }
}
console.log(bad ? `\n${bad} BAD` : '\nall ok')
