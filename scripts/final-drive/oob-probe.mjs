// 2M Drill (pass 15 diag): the same spots and calls rolled and played live, split by whether the call asks for the
// sideline (pol.oob) and by the defense's call: yards a dropback, completion, out of bounds, YAC.
//   node scripts/final-drive/oob-probe.mjs [snaps 8000]      (OOB=1|0 to keep one side only)
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
if (process.env.TUNE) globalThis.__TUNE = JSON.parse(process.env.TUNE)
const N = +(process.argv[2] ?? 8000), qAvg = E.qbMods(null)
const B = {}, row = k => (B[k] ??= { R: { n: 0, y: 0, c: 0, a: 0, o: 0, g: 0, sk: 0 }, L: { n: 0, y: 0, c: 0, a: 0, o: 0, g: 0, sk: 0 } })
const add = (e, p, s) => { e.n++; const y = p.kind === 'int' ? -10 : Math.min(p.y || 0, s.yl); e.y += y; if (p.kind === 'sack') e.sk++; if ((p.kind === 'pass' && !p.away) || p.kind === 'int') { e.a++; if (p.comp) e.c++ } if ((p.comp || p.kind === 'run' || p.kind === 'scramble') && p.y < s.yl) { e.g++; if (p.oob) e.o++ } }
for (let g = 0; g < N; g++) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 6)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r), call = pol.call, C = E.CALL[call]
  if (!C || call === 'hail_mary') continue
  if (process.env.OOB && !!pol.oob !== (process.env.OOB === '1')) continue
  const p0 = E.rollPlay(call, s, s.def, qAvg, r, !!pol.oob, null)
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: call === 'qb_sneak', seed: g })
  const ld = s.score[0] - s.score[1]
  const { res } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, clock: pol.oob ? 'stop' : ld > 0 && s.per === 4 && s.t <= 300 ? 'run' : null, mine: true, routeOf: Object.fromEntries(men.map(m => [m.id, m.route])), seed: 777 + g })
  const fam = C.fam === 'run' ? 'run' : call === 'screen' ? 'screen' : C.cls ?? C.fam
  for (const key of [`${pol.oob ? 'OOB' : 'in '} ${fam}`, `${pol.oob ? 'OOB' : 'in '} ${s.def}`, `${pol.oob ? 'OOB' : 'in '} all`, ...(process.env.BYCALL ? [`${pol.oob ? 'OOB' : 'in '} ${call}`] : [])]) { add(row(key).R, p0, s); add(row(key).L, res, s) }
}
const f = (e) => `${String(e.n).padStart(5)} ${(e.y / Math.max(1, e.n)).toFixed(2).padStart(6)}y comp ${(100 * e.c / Math.max(1, e.a)).toFixed(0).padStart(3)}% out ${(100 * e.o / Math.max(1, e.g)).toFixed(0).padStart(3)}% sack ${(100 * e.sk / Math.max(1, e.n)).toFixed(1)}%`
for (const [k, v] of Object.entries(B).sort()) console.log(`${k.padEnd(14)} rolled ${f(v.R)} | live ${f(v.L)}`)
process.exit(0)
