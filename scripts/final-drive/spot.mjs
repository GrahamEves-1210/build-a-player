// one spot's win chance and its graded options: node scripts/final-drive/spot.mjs '<state json>' [call]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const R = await server.ssrLoadModule('/src/lib/finalDrive/grade.js')
const over = JSON.parse(process.argv[2] || '{}')
const s = E.startState({ id: 'x', myScore: 20, oppScore: 25, clock: 20, yl: 8, toMine: 0, toOpp: 2, round: 'R', ...over.d })
Object.assign(s, over.s || {})
const r = E.rngOf(3); G.setupSnap(s, r)
const q = E.qbMods(null)
console.log('state', JSON.stringify({ t: s.t, yl: s.yl, down: s.down, ytg: s.ytg, run: s.run, to: s.to, score: s.score, look: s.look }))
console.log('win chance', (R.winChance(s, q, 2000, 5) * 100).toFixed(1))
// a few played-out games, narrated
for (let g = 0; g < (+process.env.TRACE || 0); g++) {
  const st = E.clone(s), rr = E.rngOf(100 + g)
  const evs = []
  for (let i = 0; i < 60 && !st.over; i++) {
    E.autoAdvance(st, rr, evs)
    const need = E.needs(st); if (!need) break
    const before = `${st.pos}:${Math.round(st.t)}s ${st.down}&${st.ytg}@${st.yl} run=${st.run} to=${st.to}`
    let a
    if (need === 'offense') { a = E.offensePolicy(st, rr); E.snap(st, a, E.defensePolicy(st, rr), rr, q, evs) }
    else if (need === 'defense') { a = E.offensePolicy(st, rr); E.snap(st, a, E.defensePolicy(st, rr), rr, E.AVG_QB, evs) }
    else if (need === 'try') { a = 'try'; E.doTry(st, E.cpuTry(st, 0), rr, evs) }
    else { a = 'kick'; E.kickoff(st, E.cpuKick(st, 0), rr, evs) }
    console.log('  ', before, JSON.stringify(a), '→', JSON.stringify(evs.filter(e => e.ev !== 'score').slice(-1)[0] || {}).slice(0, 140))
    evs.length = 0
  }
  console.log('  result', st.result, st.score)
}
const call = process.argv[3]
if (call) {
  for (const sp of R.specsFor(s, { call, tempo: null })) {
    const v = await R.evaluate(s, sp.options, q, { seed: 9 })
    const x = R.decisionOf(sp, v, {})
    console.log(sp.kind, x.wps.sort((a, b) => b.wp - a.wp).slice(0, 8).map(w => `${w.key} ${(w.wp * 100).toFixed(1)}`).join(' | '), '… chosen', call, (x.wp * 100).toFixed(1), 'cost', x.cost.toFixed(3))
  }
}
await server.close()
process.exit(0)
