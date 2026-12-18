// Football Career game lines, end to end through lib/career.js (loaded the way the app loads it, through Vite): rookie
// careers played through a full regular season, every game he played as the starter kept with what happened in it (a
// COLD STRETCH, another tag, a moment). Reports how often a full game falls under the line a real starter rarely goes
// under (QB: 130 passing yards) and the averages. Fails when a quarterback goes under 130 too often, overall or in a
// cold stretch (player report 12-18: "I randomly just start throwing for only 100 yards"; it was 2-3% of his games and
// about 10% of a cold stretch's; now under 1% and about 2%). The sim's dice are unseeded: the rates move a little run to run.
// Run from the repo root:  node scripts/moments/qb-line-check.mjs [careers-per-position] [pos,pos] [-v]
//   PICKS=n (default 0): each trait the best of n+1 real players' grades (0 a plain rookie, 3 a strong build)
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const N = Number(process.argv[2] ?? 450)
const POS = (process.argv[3] && !process.argv[3].startsWith('-') ? process.argv[3] : 'qb').split(',')
const VERBOSE = process.argv.includes('-v')
const PICKS = Number(process.env.PICKS ?? 0)

const buildFor = (S, pos, r) => {
  const pool = S.pool[pos].filter(p => p.attrs), b = {}
  for (const t of S.types[pos]) {
    let p = pool[Math.floor(r() * pool.length)]
    for (let j = 0; j < PICKS; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q }
    b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos }
  }
  return b
}
// the stat that reads as his workload, and the line a starter's full game rarely goes under
const KEY = { qb: ['passYds', 130], rb: ['rushYds', 25], wr: ['recYds', 15], te: ['recYds', 8] }
// a season played the way the Career screen drives it, a random choice at every moment
function season(c0, pick) {
  let c = C.skipCombine(c0); c = C.runDraft(c)
  let D; [c, D] = C.startSeason(c)
  let guard = 0
  while (c.active.k < D.total && guard++ < 900) {
    if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
    if (c.active.injury) { const [n] = C.resolveInjury(c, D, false, false); c = n; continue }
    if (c.active.moment) { const m = c.active.moment; const [n] = C.chooseMoment(c, D, m.options[pick(m.options.length)]); c = n; continue }
    const [n] = C.advanceWeek(c, D); c = n
  }
  return { c, D }
}
const kindOf = g => ((g.tags ?? []).includes('COLD STRETCH') ? 'cold stretch' : g.moment ? 'moment' : (g.tags ?? []).length ? 'other tag' : 'plain')
let fail = 0
for (const pos of POS) {
  const S = C.SPORT.nfl, [k, floor] = KEY[pos]
  const all = [], low = [], by = {}
  let seasons = 0
  for (let i = 0; i < N; i++) {
    const r = seeded(`qbline-${pos}-${i}`)
    let got = null
    for (let t = 0; t < 10 && !got; t++) {
      try { got = season(C.newCareer({ sport: 'nfl', pos, build: buildFor(S, pos, seeded(`qbline-${pos}-${i}-${t}`)), name: 'Cole Norwood', owner: 'Guest', games: 'advanced', slot: 0 }), n => Math.floor(r() * n)) } catch (e) { if (t === 9) console.log(pos, i, 'failed:', e.message) }
    }
    if (!got) continue
    const { c, D } = got
    if (c.active?.share || c.active?.benched) continue   // (a backup: his games are a share of the snaps, or none)
    seasons++
    D.games.forEach((g, gi) => {
      if (!g || g.sat) return
      all.push(g[k]); (by[kindOf(g)] ??= []).push(g[k])
      if (g[k] < floor) low.push({ ovr: c.ovr, wk: gi + 1, [k]: g[k], tds: g.tds ?? g.recTDs ?? g.rushTDs, score: `${g.mySc}-${g.oppSc}`, tags: (g.tags ?? []).join('/') })
    })
  }
  const under = a => a.filter(v => v < floor).length / Math.max(1, a.length)
  const line = a => `${a.length} games, avg ${(a.reduce((s, v) => s + v, 0) / Math.max(1, a.length)).toFixed(1)}, under ${floor} ${(100 * under(a)).toFixed(1)}%`
  const sorted = [...all].sort((a, b) => a - b), pct = p => sorted[Math.floor(p * (sorted.length - 1))]
  console.log(`${pos} (${k}): ${seasons} starter seasons, ${line(all)}  p5 ${pct(0.05)} p10 ${pct(0.1)} p50 ${pct(0.5)} p90 ${pct(0.9)}`)
  for (const [t, a] of Object.entries(by)) console.log(`  ${t}: ${line(a)}`)
  if (VERBOSE) for (const x of low.slice(0, 25)) console.log('   ', JSON.stringify(x))
  if (pos !== 'qb') continue
  if (under(all) > 0.015) { fail++; console.log('  TOO MANY FULL GAMES UNDER 130 PASSING YARDS') }
  const cold = by['cold stretch'] ?? []
  if (cold.length >= 50 && under(cold) > 0.065) { fail++; console.log('  A COLD STRETCH GOES UNDER 130 TOO OFTEN') }
}
await server.close()
process.exit(fail ? 1 : 0)
