// The 2M Drill's last seconds: run it down to 0:03 and the timeout, the kick at the end, and the win chance after.
//   node scripts/final-drive/rundown-check.mjs
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const R = await server.ssrLoadModule('/src/lib/finalDrive/grade.js')
let bad = 0
const fail = (...m) => { bad++; console.log('FAIL', ...m) }
const base = (o = {}) => ({ per: 4, t: 40, score: [17, 20], to: [2, 1], pos: 0, yl: 5, down: 1, ytg: 5, run: true, warn: true, phase: 'play', ot: null, over: false, result: null, kicker: null, safetyKick: false, playoff: false, coin: 0, mem: { run: 0, pass: 0, n: 0 }, snaps: 3, try2: false, def: null, look: null, ...o })
const show = s => `${s.t.toFixed(1)}s ${s.run ? 'running' : 'stopped'} TO ${s.to[0]} ${s.down}&${s.ytg} at ${s.yl} ${s.score.join('-')}${s.over ? ' over ' + s.result : ''}`

// 1. the report: opp 5, 0:40, 2 timeouts, down 3. Run it down: the clock stops at 0:03 and the kick is there
for (const ld of [-3, -1, 0]) {
  const s = base({ score: [20 + ld, 20] }); const r = E.rngOf(7)
  G.setupSnap(s, r)
  const o = G.optionsOf(s)
  console.log(`lead ${ld}, 0:40: tempo ${o.tempo.join(',')} | specials ${o.specials.join(',')}`)
  const dec = o.specials.includes('rundown') ? { tempo: 'hurry', call: 'rundown' } : { tempo: 'rundown', call: 'quick_strong' }
  const ev = G.applyDecision(s, dec, r, E.AVG_QB)
  console.log('  after', JSON.stringify(dec), '→', show(s), ev.map(e => e.ev).join(','))
  if (ev.some(e => e.ev === 'play') || Math.ceil(s.t) !== 3 || s.run) fail('run it down did not stop at 0:03', show(s))
  const o2 = G.optionsOf(s)
  console.log('  then: specials', (o2.specials ?? []).join(','))
  if (s.over || !o2.specials.includes('fg')) fail('no field goal after running it down', show(s))
  const wp = R.winChance(s, E.AVG_QB, 300)
  console.log('  win chance', wp.toFixed(3))
  if (wp < 0.3) fail('win chance with the kick to come', wp)
  // and the grade: running it down there is never the mistake
  const s0 = base({ score: [20 + ld, 20] }); G.setupSnap(s0, E.rngOf(7))
  const specs = R.specsFor(s0, dec)
  for (const sp of specs) {
    const v = await R.evaluate(s0, sp.options, E.AVG_QB, { seed: 5, n1: 200, n2: 600 })
    const x = R.decisionOf(sp, v, {})
    console.log(`  grade ${sp.kind}: chose ${x.chosenLabel} ${(x.wp * 100).toFixed(1)}%, best ${x.bestLabel} ${(x.bestWp * 100).toFixed(1)}%, cost ${(x.cost * 100).toFixed(1)}`)
    if (ld > -3 && x.cost >= 0.02) fail('running it down graded a mistake', sp.kind, x.bestLabel)   // (down 3 the kick only ties: going for the touchdown first is the better call, and the grade says so)
  }
}
// 2. after a play, the clock: the kick must be there whenever it can get off, and the win chance must count it
for (const [t, to, ld, run] of [[1, 1, -3, true], [1, 1, 0, true], [2, 1, -1, true], [1, 0, -3, false], [1, 0, -3, true], [5, 0, -3, true], [12, 0, -3, true], [1, 1, -4, true], [3, 0, -3, false]]) {
  const s = base({ t, to: [to, 1], score: [20 + ld, 20], down: 2, ytg: 3, yl: 3, run }); const r = E.rngOf(11)
  G.setupSnap(s, r)
  const o = G.optionsOf(s)
  const fg = o.specials.includes('fg')
  const wp = R.winChance(s, E.AVG_QB, 300)
  console.log(`${run ? 'running' : 'stopped'} ${t}s, ${to} TO, lead ${ld}: fg ${fg ? 'yes' : 'no'}, win chance ${wp.toFixed(3)}`)
  const should = ld >= -3 && (!run || to > 0 || t >= 10)
  if (fg !== should) fail('fg offered', fg, 'expected', should, { t, to, ld, run })
  if (fg) {
    for (let i = 0; i < 20; i++) {
      const s2 = E.clone(s), ev = G.applyDecision(s2, { tempo: 'hurry', call: 'fg' }, E.rngOf(100 + i), E.AVG_QB)
      if (!ev.some(e => e.ev === 'fg')) { fail('fg not kicked', { t, to, ld }, ev.map(e => e.ev)); break }
    }
    if (wp < 0.3) fail('win chance too low with the kick there', wp)
  }
}
console.log(bad ? `${bad} failures` : 'all good')
await server.close()
process.exit(bad ? 1 : 0)
