// 2M Drill: what a window is worth. Every live throw (both sides, called and read) by the quarterback's window
// margin at the throw and the depth he threw to: comp %, yards an attempt, picks.   node scripts/final-drive/margin-probe.mjs [snaps]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const N = +(process.argv[2] ?? 9000)
const qAvg = E.qbMods(null)
globalThis.__WIN = true
const MB = [-9, -0.6, -0.3, -0.1, 0.1, 0.3, 0.6, 9], DB = [-9, 3, 7, 12, 18, 99]
const T = DB.slice(1).map(() => MB.slice(1).map(() => ({ n: 0, c: 0, y: 0, i: 0 })))
for (let g = 0; g < N; g++) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r)
  let call = pol.call
  if (!E.CALL[call]) continue
  E.rollPlay(call, s, s.def, qAvg, r, !!pol.oob)
  const C0 = E.CALL[call]
  if (C0.fam !== 'pass' || call === 'screen' || call === 'hail_mary') continue
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const mine = g % 2 === 0
  let tid = null
  if (mine) {
    const opt = { pa: !!C0.pa, roll: !!C0.roll }
    let cand = men.filter(m => PL.callOfThrow(PL.throwOf(m, opt)) === call)
    if (!cand.length) { const m = men.find(x => x.pos !== 'RB' && (!C0.side || C0.side === 'middle' || x.side === C0.side)) ?? men[0]; m.route = { quick: C0.side === 'middle' ? 'slant' : 'hitch', mid: !C0.side || C0.side === 'middle' ? 'dig' : 'comeback', deep: C0.side === 'middle' ? 'post' : 'go' }[C0.cls] ?? 'hitch'; cand = [m] }
    tid = cand[g % cand.length].id
  }
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  const { res } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid, action: mine ? (C0.roll ? 'boot' : C0.pa ? 'pa' : null) : null, actionLoc: C0.loc ?? null, seed: 777 + g })
  if (res.wm == null || res.away || (res.kind !== 'pass' && res.kind !== 'int')) continue
  const mi = MB.findIndex((v, i) => res.wm >= v && res.wm < MB[i + 1]), di = DB.findIndex((v, i) => res.wd >= v && res.wd < DB[i + 1])
  if (res.csep != null) { const sb = res.csep < 1 ? 0 : res.csep < 2 ? 1 : res.csep < 3 ? 2 : res.csep < 5 ? 3 : 4, ee = ((globalThis.CS ??= {})[DB[di]] ??= [0, 1, 2, 3, 4].map(() => [0, 0, 0])); ee[sb][0]++; if (res.comp) ee[sb][1]++; if (res.kind === 'int') ee[sb][2]++ }
  const e = T[di][mi]; e.n++; if (res.kind === 'int') e.i++; else if (res.comp) { e.c++; e.y += Math.min(res.y, s.yl) }
}
console.log('depth \\ margin  ' + MB.slice(1).map((v, i) => `${MB[i]}..${v}`.padStart(17)).join(''))
DB.slice(1).forEach((v, di) => console.log(`${DB[di]}..${v}`.padEnd(16) + T[di].map(e => (e.n ? `${e.n} ${(100 * e.c / e.n).toFixed(0)}% ${(e.y / e.n).toFixed(1)} ${(100 * e.i / e.n).toFixed(0)}` : '-').padStart(17)).join('')))
if (globalThis.CS) { console.log('by defender distance to the catch point (<1 | 1-2 | 2-3 | 3-5 | 5+): n comp% int%'); for (const [k, a] of Object.entries(globalThis.CS)) console.log(`  depth from ${k}`.padEnd(18) + a.map(([n, c, i]) => (n ? `${n} ${(100 * c / n).toFixed(0)}% ${(100 * i / n).toFixed(0)}` : '-').padStart(14)).join('')) }
await server.close()
