// 2M Drill: why live throws are caught or not, by depth (screen / quick / mid / deep): the outcome of each attempt
// (caught, broken up, overthrown, dropped, batted, picked), the separation at the throw and the time to throw.
// Same spots and calls as calib22.   node scripts/final-drive/pass-probe.mjs [snaps]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const N = +(process.argv[2] ?? 3000)
const qAvg = E.qbMods(null)
const T = {}
for (let g = 0; g < N; g++) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r)
  let call = pol.call
  if (!E.CALL[call]) call = r() < 0.5 ? 'quick_strong' : 'rb_inside_strong'
  E.rollPlay(call, s, s.def, qAvg, r, !!pol.oob)
  const C0 = E.CALL[call]
  if (C0.fam !== 'pass' && C0.fam !== 'rpo') continue
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const mine = g % 2 === 0
  let tid = null
  if (mine && C0.fam === 'pass' && call !== 'screen' && call !== 'hail_mary') {
    const opt = { pa: !!C0.pa, roll: !!C0.roll }
    let cand = men.filter(m => PL.callOfThrow(PL.throwOf(m, opt)) === call)
    if (!cand.length) { const m = men.find(x => x.pos !== 'RB' && (!C0.side || C0.side === 'middle' || x.side === C0.side)) ?? men[0]; m.route = { quick: C0.side === 'middle' ? 'slant' : 'hitch', mid: !C0.side || C0.side === 'middle' ? 'dig' : 'comeback', deep: C0.side === 'middle' ? 'post' : 'go' }[C0.cls] ?? 'hitch'; cand = [m] }
    tid = cand[g % cand.length].id
  }
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  const { res, anim } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid, action: mine && C0.fam === 'pass' ? (C0.roll ? 'boot' : C0.pa ? 'pa' : null) : null, actionLoc: C0.loc ?? null, seed: 777 + g })
  if (res.kind === 'sack') { const k2 = res.esc ? 'sack after leaving the pocket' : 'sack in the pocket'; const t = (T['~' + k2] ??= { n: 0, out: {}, sep: 0, ttt: 0, rt: {}, y: 0, tt: 0 }); t.n++; t.y += res.y; t.tt += anim.T - anim.snapT; continue }
  if (res.kind !== 'pass' && res.kind !== 'int') continue
  if (res.away) continue
  const key = `${res.cls}${mine ? ' (called)' : ' (read)'}`
  const t = (T[key] ??= { n: 0, out: {}, sep: 0, ttt: 0, rt: {} })
  t.n++; t.sep += Math.min(9, res.sep ?? 9); t.ttt += anim.tBall - anim.snapT
  const o = res.kind === 'int' ? 'int' : res.comp ? 'caught' : (res.why ?? 'inc')
  t.out[o] = (t.out[o] || 0) + 1
  const rr = (t.rt[(res.rt ?? '?') + (process.env.BYCALL ? '@' + call : '')] ??= [0, 0]); rr[0]++; if (res.comp) rr[1]++
}
for (const [k, t] of Object.entries(T).sort()) {
  if (k[0] === '~') { console.log(`${k.slice(1).padEnd(30)} n${t.n} yards ${(t.y / t.n).toFixed(2)} at ${(t.tt / t.n).toFixed(2)} s`); continue }
  console.log(`${k.padEnd(18)} n${String(t.n).padStart(4)} sep ${(t.sep / t.n).toFixed(2)} ttt ${(t.ttt / t.n).toFixed(2)}  ` + Object.entries(t.out).sort((a, b) => b[1] - a[1]).map(([o, v]) => `${o} ${(100 * v / t.n).toFixed(1)}%`).join(' · '))
  console.log('    by route (comp/att):', Object.entries(t.rt).sort((a, b) => b[1][0] - a[1][0]).map(([r, [a, c]]) => `${r} ${c}/${a}`).join(' '))
}
await server.close()
