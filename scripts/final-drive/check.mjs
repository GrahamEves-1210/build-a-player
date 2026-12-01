// Final Drive checks: NFL rules over many random games, the QB build's effect, grading speed and sense.
//   node scripts/final-drive/check.mjs [games]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const R = await server.ssrLoadModule('/src/lib/finalDrive/grade.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const N = Number(process.argv[2] ?? 3000)
let bad = 0
const fail = (...m) => { if (bad++ < 40) console.log('FAIL', ...m) }

// ── 1. rules: random legal decisions, invariants after every step
const pickOf = (a, r) => a[Math.floor(r() * a.length)]
function randomDecision(s, r) {
  const o = G.optionsOf(s)
  if (o.need === 'offense') { const all = [...o.calls, ...o.specials]; return { tempo: o.tempo.length ? pickOf(o.tempo, r) : null, call: pickOf(all, r), oob: r() < 0.3 } }
  if (o.need === 'defense') return { def: pickOf(o.defs, r), timeout: o.timeout && r() < 0.15 }
  if (o.need === 'try') return { pat: pickOf(o.pats, r) }
  if (o.need === 'kick') return { kick: pickOf(o.kicks, r) }
  return null
}
const stats = { games: 0, W: 0, L: 0, T: 0, ot: 0, plays: 0, warn: 0, expired: 0, onside: 0, safety: 0, pick6: 0, ko: 0 }
for (let g = 0; g < N; g++) {
  const d = D.ALL[g % D.ALL.length]
  const r = E.rngOf(1000 + g)
  const s = E.startState(d)
  const q = E.qbMods(null)
  E.autoAdvance(s, r, [])
  G.setupSnap(s, r)
  let prevT = s.t, prevPer = s.per, prevScore = [...s.score]
  for (let k = 0; k < 500 && !s.over; k++) {
    const dec = randomDecision(s, r)
    if (!dec) { fail('no decision', d.id, JSON.stringify(s)); break }
    const before = E.clone(s)
    const ev = G.applyDecision(s, dec, r, q)
    G.setupSnap(s, r)
    stats.plays++
    for (const e of ev) { if (e.ev === 'warning') stats.warn++; if (e.ev === 'expired') stats.expired++; if (e.ev === 'onside') stats.onside++; if (e.how === 'safety') stats.safety++; if (e.how === 'pick-six') stats.pick6++; if (e.ev === 'kickoff') stats.ko++ }
    // the clock only runs down within a period
    if (s.per === prevPer && s.t > prevT + 1e-9) fail('clock went up', d.id, before.t, s.t, JSON.stringify(dec))
    if (s.t < 0) fail('negative clock', d.id)
    // scores only go up, by football's amounts
    for (const i of [0, 1]) { const dd = s.score[i] - prevScore[i]; if (dd < 0 || (dd > 0 && ![1, 2, 3, 6, 7, 8, 9].includes(dd))) fail('score jump', d.id, i, dd, JSON.stringify(ev)) }
    if (!s.over && (s.phase === 'play')) {
      if (s.down < 1 || s.down > 4) fail('down', s.down, d.id)
      if (s.ytg < 1 || s.ytg > s.yl) fail('ytg', s.ytg, s.yl, d.id, JSON.stringify(ev.slice(-2)))
      if (s.yl < 1 || s.yl > 99) fail('yl', s.yl)
      if (s.t <= 0) fail('playing at 0:00', d.id, JSON.stringify(ev))
    }
    if (s.to.some(x => x < 0 || x > 3)) fail('timeouts', s.to)
    // the two-minute warning: a play that started before 2:00 and ended after it stops the clock
    if (before.per === 4 && before.t > 120 && s.per === 4 && s.t < 120 && s.t > 0 && !s.warn) fail('no 2:00 warning', before.t, s.t)
    // the game ends only at 0:00 of the fourth, or in overtime
    if (s.over && s.per === 4 && s.t > 0) fail('ended early', d.id, s.t, JSON.stringify(ev))
    if (s.over && s.per === 4 && s.score[0] === s.score[1]) fail('tie in regulation', d.id)
    if (s.over && s.result !== (s.score[0] > s.score[1] ? 'W' : s.score[0] < s.score[1] ? 'L' : 'T')) fail('result', s.result, s.score)
    if (s.per > 4 && s.over && s.result === 'T' && s.playoff) fail('playoff tie')
    prevT = s.t; prevPer = s.per; prevScore = [...s.score]
  }
  if (!s.over) fail('never ended', d.id)
  stats.games++; stats[s.result]++; if (s.per > 4) stats.ot++
}
console.log('rules:', JSON.stringify(stats), 'plays/game', (stats.plays / stats.games).toFixed(1))

// ── 2. the QB build: the same drives with a poor, an average and an elite build, called by the engine itself
const B = v => Object.fromEntries(['arm', 'legs', 'size', 'processing', 'leadership', 'vision', 'playmaking', 'accuracy', 'pocket-presence'].map(k => [k, { val: v }]))
for (const [name, b] of [['poor (2)', B(2)], ['average (5.5)', B(5.5)], ['elite (10)', B(10)], ['statue (acc 10, legs 1)', { ...B(8), legs: { val: 1 } }]]) {
  const q = E.qbMods(b)
  const t = { dropbacks: 0, comp: 0, att: 0, sack: 0, scr: 0, int: 0, wins: 0, games: 0, ypa: 0 }
  for (let g = 0; g < 4000; g++) {
    const d = D.ALL[g % D.ALL.length], r = E.rngOf(50000 + g), s = E.startState(d)
    // a pass snap from this spot against the defense's own call
    const def = E.defensePolicy(s, r)
    const p = E.rollPlay(E.sampleCall({ ...s, down: 1, ytg: 10 }, r).startsWith('rb') ? 'quick_strong' : 'quick_strong', s, def, q, r)
    t.dropbacks++
    if (p.kind === 'sack') t.sack++
    else if (p.kind === 'scramble') t.scr++
    else { t.att++; if (p.kind === 'int') t.int++; else if (p.comp) { t.comp++; t.ypa += p.y } }
  }
  let w = 0
  for (let g = 0; g < 1500; g++) { const d = D.ALL[g % D.ALL.length], r = E.rngOf(90000 + g), s = E.startState(d); w += G.playOut(s, r, q) }
  console.log(name.padEnd(26), 'comp', (t.comp / t.att * 100).toFixed(1) + '%', 'sack', (t.sack / t.dropbacks * 100).toFixed(1) + '%', 'scr', (t.scr / t.dropbacks * 100).toFixed(1) + '%', 'int', (t.int / t.att * 100).toFixed(2) + '%', 'win', (w / 1500 * 100).toFixed(1) + '%')
}
// deep balls
for (const [name, b] of [['poor', B(2)], ['avg', B(5.5)], ['elite', B(10)]]) {
  const q = E.qbMods(b); let c = 0, a = 0, i = 0
  for (let g = 0; g < 6000; g++) { const d = D.ALL[g % D.ALL.length], r = E.rngOf(70000 + g), s = E.startState(d); const p = E.rollPlay('deep_strong', s, 'soft', q, r); if (p.kind === 'pass' || p.kind === 'int') { a++; if (p.comp) c++; if (p.kind === 'int') i++ } }
  console.log('deep vs soft', name, (c / a * 100).toFixed(1) + '% comp', (i / a * 100).toFixed(1) + '% int')
}

// two-point tries (real: about 48%), by run and by pass, against the defense's own call
{
  const q = E.qbMods(null), out = {}
  for (const call of ['rb_inside_strong', 'rb_tackle_strong', 'quick_strong', 'quick_middle', 'pa_short', 'qb_sneak']) {
    let good = 0
    for (let g = 0; g < 4000; g++) {
      const r = E.rngOf(123000 + g), s = E.startState({ id: 't', myScore: 20, oppScore: 20, clock: 300, yl: 75, toMine: 3, toOpp: 3, round: 'R' })
      s.phase = 'try'; s.scorer = 0; s.score[0] = 26
      E.doTry(s, 'two', r, null)
      E.snap(s, { call }, E.defensePolicy(s, r), r, q, null)
      if (s.score[0] === 28) good++
    }
    out[call] = (good / 40).toFixed(0) + '%'
  }
  console.log('two-point tries:', JSON.stringify(out))
}

// ── 3. grading: speed, and the obvious calls come out on top
const d0 = D.ALL.find(x => x.myScore < x.oppScore && x.clock < 130) ?? D.ALL[0]
const s0 = E.startState(d0); const r0 = E.rngOf(5); G.setupSnap(s0, r0)
const q0 = E.qbMods(null)
let t0 = Date.now()
const specs = R.specsFor(s0, { tempo: null, call: 'quick_strong', oob: false })
for (const sp of specs) { const v = await R.evaluate(s0, sp.options, q0, { seed: 3 }); const x = R.decisionOf(sp, v, {}); console.log('grade', sp.kind, 'best', x.bestLabel, (x.bestWp * 100).toFixed(1), 'mine', (x.wp * 100).toFixed(1), 'cost', x.cost.toFixed(3)) }
console.log('grading ms', Date.now() - t0, 'for', d0.id, 'down', s0.score, s0.t)
// up 3 with the ball, 0:35, opp no timeouts: kneel must be the best
{
  const s = E.startState({ id: 'k', myScore: 21, oppScore: 18, clock: 35, yl: 60, toMine: 2, toOpp: 0, round: 'R' })
  const r = E.rngOf(9); G.setupSnap(s, r)
  const sp = R.specsFor(s, { call: 'deep_strong' }).find(x => x.kind === 'call')
  const v = await R.evaluate(s, sp.options, q0, { seed: 4 }); const x = R.decisionOf(sp, v, {})
  console.log('kneel spot: best', x.best, 'deep shot cost', x.cost.toFixed(3)); if (x.best !== 'kneel' && x.wps.find(w => w.key === 'kneel').wp < x.bestWp - 0.01) fail('kneel not best')
}
// down 2, 0:04 left, 4th & 8 at their 20: the field goal must be the best
{
  const s = E.startState({ id: 'f', myScore: 20, oppScore: 22, clock: 4, yl: 20, toMine: 0, toOpp: 1, round: 'R' }); s.down = 4; s.ytg = 8
  const r = E.rngOf(9); G.setupSnap(s, r)
  const sp = R.specsFor(s, { call: 'quick_strong' }).find(x => x.kind === 'call')
  const v = await R.evaluate(s, sp.options, q0, { seed: 4 }); const x = R.decisionOf(sp, v, {})
  console.log('last-second kick: best', x.best, (x.bestWp * 100).toFixed(1), 'quick pass cost', x.cost.toFixed(3)); if (x.best !== 'fg') fail('fg not best')
}
console.log(bad ? `${bad} FAILURES` : 'all good')
await server.close()
process.exit(bad ? 1 : 0)
