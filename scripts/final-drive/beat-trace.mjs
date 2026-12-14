// 2M Drill (pass 14 diag): what a rusher does after he beats his block: how close he gets to the quarterback, how
// fast, whether he is picked up again, and when the ball comes out.   node scripts/final-drive/beat-trace.mjs [snaps]
// (was: where the pressure comes from on the QB's reads (concept-probe's spots): when it first registers, from whom
// (a free rusher, one who beat his man, one loose off a blocker, one driving his man into the QB's lap), the rush count,
// the coverage, the drop.   node scripts/final-drive/prot-probe.mjs [snaps 4000]   (MINE=0: the call's own routes)
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
for (const k of ['LAM', 'HELD', 'TUNE']) if (process.env[k]) globalThis['__' + k] = k === 'TUNE' ? JSON.parse(process.env[k]) : +process.env[k]
const N = +(process.argv[2] ?? 4000)
const qAvg = E.qbMods(null)
const mine = process.env.MINE !== '0'
globalThis.__PROT = true; if (process.env.LAM) globalThis.__LAM = +process.env.LAM; if (process.env.HELD) globalThis.__HELD = +process.env.HELD; globalThis.__BEAT = []
const QBI = () => 0
const A = {}, ad = (k, v = 1) => { A[k] = (A[k] || 0) + v }
for (let g = 0; g < N; g++) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r), call = pol.call, C0 = E.CALL[call]
  if (!C0 || C0.fam !== 'pass' || ['hail_mary', 'spike', 'kneel', 'screen'].includes(call)) continue
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = mine ? PL.withConcept(PL.lineup(d), s, { ballX, seed: g }) : PL.lineup(d)
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  globalThis.__MOVES = []
  const { res, anim } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid: null, seed: 777 + g })
  if (res.kind === 'run' && !res.esc) continue
  const DT = 1 / 30, fr = anim.frames, tb = anim.tBall
  if (res.__st) { const { C, L, oC, oL, Q: QI } = res.__st, k = res.stunt; ad('st:' + k); let mn = 99, mt = 0, e1 = -1, cE = -1, cmn = 99
    for (let f = 0; f < fr.length && (f + 1) * DT < (tb > LV.SNAP ? tb : 99); f++) { const q = fr[f][QI], l = fr[f][L], c = fr[f][C]; const d = Math.hypot(l.x - q.x, l.y - q.y); if (d < mn) { mn = d; mt = (f + 1) * DT - LV.SNAP } if (l.e && e1 < 0) e1 = (f + 1) * DT - LV.SNAP; if (c.e && cE < 0) cE = (f + 1) * DT - LV.SNAP; cmn = Math.min(cmn, Math.hypot(c.x - q.x, c.y - q.y)) }
    ad('stmn:' + k, mn); ad('stmt:' + k, mt); ad('ste:' + k, e1 < 0 ? 3 : e1); ad('stce:' + k, cE < 0 ? 3 : cE); ad('stcmn:' + k, cmn); if (mn < 2.2) ad('sthit:' + k) }
  for (const [ts, mv, rr, di, oi, ps] of globalThis.__MOVES) {
    const k0 = Math.round((ts + LV.SNAP) / DT) - 1; if (k0 < 0 || k0 >= fr.length) continue
    if (tb > LV.SNAP && tb < ts + LV.SNAP) continue
    const cls = rr + ':' + (ts < 2.0 ? 'a<2' : ts < 2.6 ? 'b<2.6' : 'c>=2.6')
    ad('n:' + cls)
    let minD = 99, reEng = 0, tMin = -1
    const d0 = Math.hypot(fr[k0][di].x - fr[k0][ps].x, fr[k0][di].y - fr[k0][ps].y)
    for (let k = k0; k < Math.min(fr.length, k0 + 36); k++) { const R2 = fr[k][di], Q = fr[k][ps]; const d = Math.hypot(R2.x - Q.x, R2.y - Q.y); if (d < minD) { minD = d; tMin = (k - k0) * DT } if (k > k0 + 3 && R2.e) reEng = 1 }
    const left = tb > LV.SNAP ? tb - LV.SNAP - ts : 9
    ad('d0:' + cls, d0); ad('min:' + cls, minD); ad('re:' + cls, reEng); ad('left:' + cls, Math.min(left, 3)); if (minD < 2.2) ad('hit:' + cls); ad('tmin:' + cls, tMin)
  }
}
for (const k of Object.keys(A).filter(k => k.startsWith('n:')).sort()) { const c = k.slice(2), n = A[k]; console.log(`${c.padEnd(14)} n ${String(n).padStart(5)} · from QB at the beat ${(A['d0:' + c] / n).toFixed(1)} · closest in 1.2 s ${(A['min:' + c] / n).toFixed(1)} (at +${(A['tmin:' + c] / n).toFixed(2)}) · within 2.2 ${(100 * (A['hit:' + c] || 0) / n).toFixed(0)}% · blocked again ${(100 * (A['re:' + c] || 0) / n).toFixed(0)}% · ball out in ${(A['left:' + c] / n).toFixed(2)} s`) }
for (const k of ['picked', 'beat']) { const n = A['st:' + k] || 1; console.log(`stunt ${k} ${A['st:' + k] || 0}: looper closest ${(A['stmn:' + k] / n).toFixed(1)} yd at ${(A['stmt:' + k] / n).toFixed(2)} s, within 2.2 ${(100 * (A['sthit:' + k] || 0) / n).toFixed(0)}%, first blocked at ${(A['ste:' + k] / n).toFixed(2)} s · crasher blocked at ${(A['stce:' + k] / n).toFixed(2)} s, closest ${(A['stcmn:' + k] / n).toFixed(1)}`) }
process.exit(0)
