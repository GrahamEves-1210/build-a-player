// 2M Drill: how passes fall incomplete, calib22's spots and seeds. For the QB's own reads (or the player's called
// throws, CALLED=1): by route and by depth thrown, comp % and why the rest fell (off target, broken up, dropped,
// batted, tipped, out of bounds, picked), the bad balls by kind, and how close to the sideline the catch point was.
//   node scripts/final-drive/inc-probe.mjs [snaps 9000]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const N = +(process.argv[2] ?? 9000), CALLED = !!process.env.CALLED
const qAvg = E.qbMods(null)
const A = {}, row = k => (A[k] ??= { att: 0, comp: 0, why: {} }), bad = {}, csl = {}
for (let g = 0; g < N; g++) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r)
  let call = pol.call
  if (!E.CALL[call]) call = r() < 0.5 ? 'quick_strong' : 'rb_inside_weak'
  E.rollPlay(call, s, s.def, qAvg, r, !!pol.oob)
  const C0 = E.CALL[call]
  if (C0.fam !== 'pass') continue
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const mine = g % 2 === 0
  let tid = null
  if (mine && call !== 'screen' && call !== 'hail_mary') {
    const opt = { pa: !!C0.pa, roll: !!C0.roll }
    let cand = men.filter(m => PL.callOfThrow(PL.throwOf(m, opt)) === call)
    if (!cand.length) { const m = men.find(x => x.pos !== 'RB' && (!C0.side || C0.side === 'middle' || x.side === C0.side)) ?? men[0]; m.route = { quick: C0.side === 'middle' ? 'slant' : 'hitch', mid: !C0.side || C0.side === 'middle' ? 'dig' : 'comeback', deep: C0.side === 'middle' ? 'post' : 'go' }[C0.cls] ?? 'hitch'; cand = [m] }
    tid = cand[g % cand.length].id
  }
  if (CALLED !== !!(mine && tid)) continue
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  const { res } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid, action: mine && tid ? (C0.roll ? 'boot' : C0.pa ? 'pa' : null) : null, actionLoc: C0.loc ?? null, seed: 777 + g })
  if ((res.kind !== 'pass' && res.kind !== 'int') || res.away) continue
  const w = res.kind === 'int' ? 'int' : res.comp ? null : (res.why ?? '?')
  for (const key of ['all', 'rt:' + (res.rt ?? '?'), 'cls:' + (res.cls ?? '?'), 'clock:' + (pol.oob ? 'stop' : 'run')]) { const B = row(key); B.att++; if (res.comp) B.comp++; else B.why[w] = (B.why[w] || 0) + 1 }
  if (res.bad) { const b = (bad[res.bad] ??= [0, 0]); b[0]++; if (res.comp) b[1]++ }
  if (res.csl != null) { const k2 = res.csl < 1 ? 'a<1' : res.csl < 2 ? 'b<2' : res.csl < 4 ? 'c<4' : res.csl < 8 ? 'd<8' : 'e8+'; const b = (csl[k2] ??= [0, 0, {}]); b[0]++; if (res.comp) b[1]++; else b[2][w] = (b[2][w] || 0) + 1 }
}
const p = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-')
console.log(CALLED ? "the player's called throws" : "the QB's own reads")
for (const [k, B] of Object.entries(A).sort((a, b) => b[1].att - a[1].att)) console.log(`${k.padEnd(16)} att ${String(B.att).padStart(5)} comp ${p(B.comp, B.att).padStart(6)}  inc/att: ` + Object.entries(B.why).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${p(n, B.att)}`).join(' · '))
console.log('bad balls (n, caught): ' + Object.entries(bad).map(([k, [n, c]]) => `${k} ${n} ${p(c, n)}`).join(' · '))
console.log('catch point from the sideline: ' + Object.entries(csl).sort().map(([k, [n, c, w]]) => `${k} ${n} ${p(c, n)} ${JSON.stringify(w)}`).join(' · '))
await server.close()
