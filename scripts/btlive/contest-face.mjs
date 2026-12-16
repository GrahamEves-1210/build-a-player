// Blacktop Live: a hand in his face. What a jumper is worth with nobody on him, with his man standing in front of him,
// and with his man up in his face jumping at it (owner 12-16: "if you're in their face jumping should be very hard to
// make jumpshot"). The make chance the referee gives it, the green window that leaves on the meter, and how often
// three kinds of hands land in it (a kid, an average player, a sharp one).
// Run: node scripts/btlive/contest-face.mjs
import { createServer } from 'vite'
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
const ref = await vite.ssrLoadModule('/src/lib/btlive/referee.js'), { derive, flatBuild } = await vite.ssrLoadModule('/src/lib/btlive/ratings.js')
const { T } = await vite.ssrLoadModule('/src/lib/btlive/tune.js'), meter = await vite.ssrLoadModule('/src/lib/btlive/meter.js')
const { RIM } = await vite.ssrLoadModule('/src/lib/btlive/tune.js').then(m => m.RIM ? m : vite.ssrLoadModule('/src/lib/btlive/referee.js'))
await vite.close()
const G = { C: 3, B: 6, A: 9, S: 11 }
const man = (pos, g, over = {}) => ({ R: derive(flatBuild(pos, G[g], over), pos) })
const rim = RIM ?? { x: 28, y: 5.25 }
const pct = x => `${(100 * x).toFixed(0)}%`.padStart(4)
for (const [name, d, three] of [['mid-range, 16 ft', 16, false], ['three, at the line', 24.5, true]]) {
  console.log(`\n${name}`)
  console.log('  shooter JS  defender        stance              contest  make%  window   kid  avg  sharp   block')
  for (const sg of ['B', 'A', 'S']) for (const dg of ['B', 'S']) for (const [stance, dd, act] of [['open (nobody near)', 99, 'stand'], ['in front, feet down', 2.6, 'stand'], ['in his face, jumping', 2.6, 'jump']]) {
    const sh = { ...man('guard', 'B', { jumpShot: G[sg] }), id: 0, x: rim.x, y: rim.y + d, vx: 0, vy: 0, act: 'shoot' }
    const df = { ...man('guard', 'B', { perimeterDefense: G[dg] }), id: 1, x: rim.x, y: rim.y + d - dd, vx: 0, vy: 0, act, actT: T.jumpTime * (T.blockIn + T.blockOut) / 2 }
    const defs = dd > 50 ? [] : [df]
    const c = defs.length ? ref.contestOf(sh, defs, 'jumper').c : 0
    const p = ref.makeChance({ R: sh.R, kind: 'jumper', d, past: three ? 0 : -1, c, run: 0, cs: null, rushed: false })
    const w = meter.windowFor(p, 'jumper'), odds = sd => meter.greenOdds(w, sd)
    // the block chance on that jump (judgeShot's own roll, read off by trying many)
    let blk = 0; if (act === 'jump') { const N = 4000; for (let i = 0; i < N; i++) if (ref.judgeShot(sh, defs, { kind: 'jumper', d, q: 1, three }, { block: [(i + 0.5) / N], make: 0 }).blocked != null) blk++; blk /= N }
    console.log(`  ${sg.padEnd(10)}  PD ${dg.padEnd(11)}  ${stance.padEnd(20)} ${c.toFixed(2).padStart(6)}  ${pct(p)}  ${String(Math.round(w)).padStart(4)}ms ${pct(odds(T.kidSd))} ${pct(odds(T.kidSd * 0.7))} ${pct(odds(T.kidSd * 0.45))}   ${act === 'jump' ? pct(blk) : '   -'}`)
  }
}
console.log(`\n(window: the green's half-width on the meter, never under ${T.winMin}ms; kid / avg / sharp: releases that scatter ${Math.round(T.kidSd)}ms, ${Math.round(T.kidSd * 0.7)}ms and ${Math.round(T.kidSd * 0.45)}ms about the mark)`)
