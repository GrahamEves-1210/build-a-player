// 2M Drill: how windows open and close through a dropback on the QB's own reads (not the player's called throws).
// For each route: how often it's ready and open (margin > 0.3 s) at each moment, and the deepest open man there is.
//   node scripts/final-drive/window-probe.mjs [snaps 4000]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const N = +(process.argv[2] ?? 4000), OPEN = +(process.env.OPEN ?? 0.3)
const qAvg = E.qbMods(null)
globalThis.__WIN = true
const TB = [1.6, 1.9, 2.2, 2.5, 2.8, 3.1, 3.4, 3.7, 4.0]
const tb = el => { let k = -1; for (let i = 0; i < TB.length; i++) if (el >= TB[i] - 0.15 && el < TB[i] + 0.15) k = i; return k }
const RT = {}, BEST = TB.map(() => ({ n: 0, any: 0, d: 0, d10: 0 }))
for (let g = 1; g < N; g += 2) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r)
  let call = pol.call
  if (!E.CALL[call]) continue
  E.rollPlay(call, s, s.def, qAvg, r, !!pol.oob)
  if (E.CALL[call].fam !== 'pass' || call === 'screen' || call === 'hail_mary') continue
  if (process.env.CALL && call !== process.env.CALL) continue      // (one call only)
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  const mine = !!process.env.MINE
  const { res } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid: null, action: null, actionLoc: null, seed: 777 + g })
  const W = res.__win ?? []
  const byT = new Map()
  for (const [el, rn, m, rdy, dep, , , , by, cov, dd, da, sat, tf] of W) {
    if (process.env.DUMP && rn === process.env.DUMP && el > 2.6 && el < 2.75) console.log(rn, cov, el, 'm', m, 'by', by, 'defd', dd, 'aimd', da, 'sat', sat, 'Tf', tf, 'dep', dep)
    const i = tb(el); if (i < 0) continue
    if (process.env.BY && rdy && i >= 2 && i <= 5) { const kk = `${rn}|${cov}`; const e = (globalThis.BYC ??= {})[kk] ??= {}; e[by] = (e[by] || 0) + 1 }
    const key = `${rn}`
    const e = (RT[key] ??= TB.map(() => ({ n: 0, open: 0, m: 0 })))[i]
    e.n++; e.m += Math.max(-1.5, Math.min(1.5, m)); if (rdy && m > OPEN) e.open++
    const b = byT.get(el) ?? { i, best: -9, any: 0 }
    if (rdy && m > OPEN) { b.any = 1; if (dep > b.best) b.best = dep }
    byT.set(el, b)
  }
  const seen = new Set()
  for (const [, b] of byT) { if (seen.has(b.i)) continue; seen.add(b.i); const B = BEST[b.i]; B.n++; if (b.any) { B.any++; B.d += b.best; if (b.best >= 10) B.d10++ } }
}
console.log('route      ' + TB.map(t => String(t).padStart(11)).join(''))
for (const [k, a] of Object.entries(RT).sort()) console.log(k.padEnd(10) + ' ' + a.map(e => (e.n ? `${(100 * e.open / e.n).toFixed(0)}%/${(e.m / e.n).toFixed(2)}` : '-').padStart(11)).join(''))
console.log('alive      ' + BEST.map(B => String(B.n).padStart(11)).join(''))
console.log('any open   ' + BEST.map(B => (B.n ? (100 * B.any / B.n).toFixed(0) + '%' : '-').padStart(11)).join(''))
console.log('deepest    ' + BEST.map(B => (B.any ? (B.d / B.any).toFixed(1) : '-').padStart(11)).join(''))
console.log('10+ open   ' + BEST.map(B => (B.n ? (100 * B.d10 / B.n).toFixed(0) + '%' : '-').padStart(11)).join(''))
if (globalThis.BYC) for (const [k, e] of Object.entries(globalThis.BYC).sort()) { const n = Object.values(e).reduce((a, b) => a + b, 0); if (n > 60) console.log(k.padEnd(16), n, Object.entries(e).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([b, v]) => `${b} ${(100 * v / n).toFixed(0)}%`).join(' · ')) }
await server.close()
