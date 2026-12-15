// 2M Drill (pass 14 diag): whole games rolled vs live, team by team: points, snaps, plays by kind, yards a snap,
// seconds a snap off the clock, and how each team's drives end.   node scripts/final-drive/game-probe.mjs [games 1500]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
if (process.env.TUNE) globalThis.__TUNE = JSON.parse(process.env.TUNE)
const NG = +(process.argv[2] ?? 1500), qAvg = E.qbMods(null)
function games(live) {
  const T = [0, 1].map(() => ({ pts: 0, snaps: 0, y: 0, clk: 0, k: {} })); let W = 0
  for (let g = 0; g < NG; g++) {
    const d = D.ALL[(g * 7) % D.ALL.length], r = E.rngOf(50000 + g), s = E.startState(d)
    const men = PL.lineup(d)
    const roll = live ? LV.liveRoller({ formOf: (act, st) => SIM.formation({ offTeam: st.pos, losY: st.pos === 0 ? 100 - st.yl : st.yl, ballX: 26.67, drive: d, men: st.pos === 0 ? PL.withConcept(men, st, { ballX: 26.67, seed: E.hashStr(`${d.id}|${st.snaps}|${st.look}`) }) : men, qbName: 'Guest', look: st.look || 'light', kind: 'normal', under: act.call === 'qb_sneak', seed: st.snaps }), seedOf: (act, st, df) => E.hashStr(`${d.id}|${st.snaps}|${st.t}|${act.call}|${df}`) }) : null
    for (let i = 0; i < 400 && !s.over; i++) {
      E.autoAdvance(s, r, null)
      const need = E.needs(s)
      if (!need) break
      const tm = s.pos, t0 = s.t, yl0 = s.yl
      if (need === 'offense') { G.setupSnap(s, r); const pol = E.offensePolicy(s, r); E.snap(s, pol, s.def, r, qAvg, [], roll); const k = E.CALL[pol.call]?.fam ?? pol.call; T[0].snaps++; T[0].clk += Math.abs((t0 ?? 0) - (s.t ?? 0)); T[0].k[k] = (T[0].k[k] || 0) + 1; if (s.pos === 0) T[0].y += yl0 - s.yl }
      else if (need === 'defense') { const pol = E.offensePolicy(s, r); E.snap(s, pol, E.defensePolicy(s, r), r, E.AVG_QB, null, roll); const k = E.CALL[pol.call]?.fam ?? pol.call; T[1].snaps++; T[1].clk += Math.abs((t0 ?? 0) - (s.t ?? 0)); T[1].k[k] = (T[1].k[k] || 0) + 1; if (s.pos === 1) T[1].y += yl0 - s.yl }
      else if (need === 'try') E.doTry(s, E.cpuTry(s, 0), r, null)
      else if (need === 'kick') E.kickoff(s, E.cpuKick(s, 0), r, null)
      void tm
    }
    T[0].pts += s.score[0]; T[1].pts += s.score[1]; if (s.result === 'W') W++
  }
  return { W: W / NG, T }
}
for (const live of [false, true]) { const { W, T } = games(live); console.log(`${live ? 'LIVE  ' : 'ROLLED'} win ${(100 * W).toFixed(1)}% · ` + T.map((e, i) => `team ${i}: pts ${(e.pts / NG).toFixed(2)} snaps ${(e.snaps / NG).toFixed(1)} yds/snap ${(e.y / Math.max(1, e.snaps)).toFixed(2)} clock/snap ${(e.clk / Math.max(1, e.snaps)).toFixed(1)} ${JSON.stringify(e.k)}`).join(' | ')) }
process.exit(0)
