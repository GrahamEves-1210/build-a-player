// how far the quarterback's picture of where his man will be is off from where he gets to (ROUTE=dig)
import { createServer } from 'vite'
const server = await createServer({ root: '/Users/grahameves/build-a-player', server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
globalThis.__WIN = true; globalThis.__PRED = true
const RT = process.env.ROUTE ?? 'dig'
const qAvg = E.qbMods(null)
const err = [0.2, 0.4, 0.6, 0.8, 1.0].map(() => []); let shown = 0
for (let g = 0; g < 6000; g++) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r), call = pol.call, C0 = E.CALL[call]
  if (!C0 || C0.fam !== 'pass' || call === 'hail_mary') continue
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  const { res, anim } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine: true, routeOf: Object.fromEntries(men.map(m => [m.id, m.route])), tid: null, seed: 777 + g })
  if (!res.__pred || (res.rt ?? '') !== RT) continue
  res.__pred.forEach((pp, i) => { if (pp.ax != null && pp.t - res.__pred[0].t < 0.42 * (res.tf ?? 1) - 0.15 + 0.2) err[i].push(Math.hypot(pp.ax - pp.x, pp.ay - pp.y)) })
  { const f = Math.min(anim.frames.length - 1, Math.round(anim.tBall * 30)), fr = anim.frames[f], c = fr[res.tgt]; let sd = 99; for (let i = 0; i < 22; i++) if (F.list[i].side === 'd') sd = Math.min(sd, Math.hypot(fr[i].x - c.x, fr[i].y - c.y)); (globalThis.SEP ??= []).push([sd, res.comp ? 1 : 0, res.wby ?? '-']); if (process.env.SHOW && sd > 3 && !res.comp && (globalThis.SH = (globalThis.SH ?? 0) + 1) <= 14) console.log(`sep ${sd.toFixed(1)} why ${res.why} kind ${res.kind} crd ${res.crd} lae ${res.lae} cra ${res.cra} pt ${res.pt} sig ${res.sig} kd ${res.kd} tf ${res.tf} wm ${res.wm} wd ${res.wd} y ${s.yl}`) }
  if (!process.env.SHOW && shown < 6) { shown++; console.log(JSON.stringify(res.__pv), res.comp, res.why, res.__pred.map(pp => `${pp.x.toFixed(1)},${pp.y.toFixed(1)}→${pp.ax?.toFixed(1)},${pp.ay?.toFixed(1)} v${pp.av?.toFixed(1)}`).join(' | ')) }
}
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)].toFixed(2) + ` (${b.length})` : '-' }
console.log(RT, 'prediction error by tau (before he turns for the ball):', err.map(med).join(' · '))
{ const S = globalThis.SEP ?? [], b = {}; for (const [sd, c, wb] of S) { const k = sd < 1 ? 'a<1' : sd < 2 ? 'b1-2' : sd < 3 ? 'c2-3' : 'd3+'; const e = (b[k] ??= [0, 0]); e[0]++; e[1] += c } const ss = S.map(x => x[0]).sort((a, c) => a - c); console.log(RT, 'separation from the nearest defender as the ball gets there: median', ss[Math.floor(ss.length / 2)]?.toFixed(2), Object.entries(b).sort().map(([k, [a, c]]) => `${k} ${a} ${(100 * c / a).toFixed(0)}%`).join(' · ')) }
await server.close()
