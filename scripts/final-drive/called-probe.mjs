// 2M Drill: the player's called throws (calib22's even spots: a man and his route, thrown on his timing), comp % by
// coverage and by route, and the nearest defender to the ball at the catch.   node scripts/final-drive/called-probe.mjs [snaps 3000]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
for (const k of ['LAM', 'HELD', 'TUNE']) if (process.env[k]) globalThis['__' + k] = k === 'TUNE' ? JSON.parse(process.env[k]) : +process.env[k]
globalThis.__WIN = true
const N = +(process.argv[2] ?? 3000), qAvg = E.qbMods(null)
const T = {}, add = (k, c, y = 0) => { const e = (T[k] ??= [0, 0, 0]); e[0]++; e[1] += c; e[2] += y }
for (let g = 0; g < N; g += 2) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r), call = pol.call, C0 = E.CALL[call]
  if (!C0 || C0.fam !== 'pass' || ['screen', 'hail_mary', 'spike', 'kneel'].includes(call)) continue
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const opt = { pa: !!C0.pa, roll: !!C0.roll }
  let cand = men.filter(m => PL.callOfThrow(PL.throwOf(m, opt)) === call)
  if (!cand.length) { const m = men.find(x => x.pos !== 'RB' && (!C0.side || C0.side === 'middle' || x.side === C0.side)) ?? men[0]; m.route = { quick: C0.side === 'middle' ? 'slant' : 'hitch', mid: !C0.side || C0.side === 'middle' ? 'dig' : 'comeback', deep: C0.side === 'middle' ? 'post' : 'go' }[C0.cls] ?? 'hitch'; cand = [m] }
  const tid = cand[g % cand.length].id
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  const { res } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine: true, routeOf: Object.fromEntries(men.map(m => [m.id, m.route])), tid, action: C0.roll ? 'boot' : C0.pa ? 'pa' : null, actionLoc: C0.loc ?? null, seed: 777 + g })
  if (res.kind !== 'pass' && res.kind !== 'int' || res.away) continue
  const c = res.comp ? 1 : 0, y = res.comp ? Math.min(res.y, s.yl) : 0
  add('all', c, y); add('cov:' + res.cov, c, y); add('rt:' + res.rt, c, y); add('press:' + (res.tp ? 1 : 0), c, y)
  if (res.csep != null) add('sep:' + (res.csep < 1 ? 'a<1' : res.csep < 2 ? 'b1-2' : res.csep < 3 ? 'c2-3' : 'd3+'), c, y)
  if (res.wm != null) add('win:' + (res.wm < -0.2 ? 'a' : res.wm < 0 ? 'b' : res.wm < 0.15 ? 'c' : res.wm < 0.35 ? 'd' : res.wm < 0.7 ? 'e' : 'f'), c, y)
  if (!c) add('why:' + (res.kind === 'int' ? 'int' : res.why), 0)
}
const grp = pre => Object.entries(T).filter(([k]) => k.startsWith(pre)).sort((a, b) => b[1][0] - a[1][0]).map(([k, [n, c, y]]) => `${k.slice(pre.length)} ${n} ${(100 * c / n).toFixed(0)}%${pre === 'why:' ? '' : ' ' + (y / n).toFixed(1)}`).join(' · ')
for (const p of ['all', 'cov:', 'rt:', 'press:', 'sep:', 'win:', 'why:']) console.log(p.padEnd(6), grp(p))
process.exit(0)
