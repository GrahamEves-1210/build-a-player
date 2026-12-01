// How often each call grades best over many real spots (no call should be the answer everywhere)
//   node scripts/final-drive/best-calls.mjs [spots]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const R = await server.ssrLoadModule('/src/lib/finalDrive/grade.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const N = +(process.argv[2] ?? 150)
const q = E.qbMods(null)
const tally = {}, fam = {}, costs = {}
let n = 0
for (let i = 0; i < N * 3 && n < N; i++) {
  const d = D.ALL[(i * 37) % D.ALL.length], r = E.rngOf(400 + i), s = E.startState(d)
  // a few snaps in, so the spots aren't all first downs
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, q) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const sp = R.specsFor(s, { call: 'quick_strong' }).find(x => x.kind === 'call')
  const v = await R.evaluate(s, sp.options, q, { seed: i, n1: 200, n2: 800 })
  const x = R.decisionOf(sp, v, {})
  tally[x.best] = (tally[x.best] || 0) + 1
  const f = E.CALL[x.best]?.fam ?? x.best; fam[f] = (fam[f] || 0) + 1
  for (const w of x.wps) (costs[w.key] ??= []).push(w.c)
  n++
}
console.log('spots', n)
console.log('best by family', JSON.stringify(fam))
console.log(Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' | '))
console.log('mean cost (points) by call:', Object.entries(costs).map(([k, a]) => [k, a.reduce((x, y) => x + y, 0) / a.length * 100]).sort((a, b) => a[1] - b[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' | '))
await server.close()
process.exit(0)
