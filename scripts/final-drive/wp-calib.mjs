// 2min Drill's WIN CHANCE (lib/finalDrive/grade.js winChance, the number under every snap): of the times it says ~85%,
// how often does team 0 win? Whole games are played the way the field plays them (every scrimmage snap by all 22,
// live22.js) and the way the number assumes (every snap rolled), team 0 called by the engine's own play-caller, and
// the number shown before each of team 0's calls is put next to the result, in bands.
//   node scripts/final-drive/wp-calib.mjs [games] [rollouts]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const GR = await server.ssrLoadModule('/src/lib/finalDrive/grade.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const NG = +(process.argv[2] ?? 400), NR = +(process.argv[3] ?? 200)
const q = E.qbMods(null)
const pc = x => `${(x * 100).toFixed(1)}%`.padStart(6)

function run(live) {
  const bands = {}, first = { n: 0, s: 0, w: 0 }
  for (let g = 0; g < NG; g++) {
    const d = D.ALL[(g * 7) % D.ALL.length], r = E.rngOf(70000 + g), s = E.startState(d)
    const men = PL.lineup(d)
    const roll = live ? LV.liveRoller({
      formOf: (act, st) => SIM.formation({ offTeam: st.pos, losY: st.pos === 0 ? 100 - st.yl : st.yl, ballX: 26.67, drive: d, men, qbName: 'Guest', look: st.look || 'light', kind: 'normal', under: act.call === 'qb_sneak', seed: st.snaps }),
      seedOf: (act, st, df) => E.hashStr(`${d.id}|${st.snaps}|${st.t}|${act.call}|${df}`),
    }) : null
    const shown = []
    for (let i = 0; i < 400 && !s.over; i++) {
      E.autoAdvance(s, r, null)
      const need = E.needs(s)
      if (!need) break
      if (need === 'offense') {
        G.setupSnap(s, r)
        shown.push(GR.winChance(s, q, NR, E.hashStr(`${d.id}|wp|${g}|${i}`)))
        E.snap(s, E.offensePolicy(s, r), s.def, r, q, null, roll)
        if (!s.over && s.phase === 'play' && s.pos === 0 && E.cpuDefTimeout(s, 1)) E.takeTimeout(s, 1, null)
      } else if (need === 'defense') {
        shown.push(GR.winChance(s, q, NR, E.hashStr(`${d.id}|wp|${g}|${i}`)))
        if (E.cpuDefTimeout(s, 0)) E.takeTimeout(s, 0, null)
        E.snap(s, E.offensePolicy(s, r), E.defensePolicy(s, r), r, E.AVG_QB, null, roll)
      } else if (need === 'try') E.doTry(s, E.cpuTry(s, 0), r, null)
      else if (need === 'kick') E.kickoff(s, E.cpuKick(s, 0), r, null)
    }
    const w = s.result === 'W' ? 1 : s.result === 'T' ? 0.5 : 0
    if (shown.length) { first.n++; first.s += shown[0]; first.w += w }
    for (const x of shown) { const b = Math.min(90, Math.floor(x * 10) * 10); const B = (bands[b] ??= { n: 0, s: 0, w: 0 }); B.n++; B.s += x; B.w += w }
  }
  return { bands, first }
}
const t0 = Date.now()
for (const live of [true, false]) {
  const { bands, first } = run(live)
  console.log(`\n${live ? 'LIVE (the field: snaps by all 22)' : 'ROLLED (the number\'s own model)'}: ${NG} games`)
  console.log(`  first call of the game: shown ${pc(first.s / first.n)}, won ${pc(first.w / first.n)}`)
  console.log('  band      calls  shown    won')
  for (const b of Object.keys(bands).map(Number).sort((a, b) => a - b)) { const x = bands[b]; console.log(`  ${String(b).padStart(2)}-${String(b + 10).padStart(3)}%  ${String(x.n).padStart(6)}  ${pc(x.s / x.n)} ${pc(x.w / x.n)}`) }
}
console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)}s`)
await server.close()
