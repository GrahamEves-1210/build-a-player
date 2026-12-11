// 2M Drill: what holding the ball buys. Same spots, calls and seeds as calib22; dropbacks split into the QB's own
// reads and the player's called throws, then by how long he held it: comp %, yards an attempt, depth of target,
// sacks and scrambles, and which read he threw to.   node scripts/final-drive/hold-probe.mjs [snaps 9000]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
for (const k of ['LAM', 'HELD', 'TUNE']) if (process.env[k]) globalThis['__' + k] = k === 'TUNE' ? JSON.parse(process.env[k]) : +process.env[k]
const N = +(process.argv[2] ?? 9000)
const qAvg = E.qbMods(null)
if (process.env.CNT) globalThis.__CNT = {}
if (process.env.T) globalThis.__T = JSON.parse(process.env.T)
const BK = [[0, 2.0], [2.0, 2.4], [2.4, 2.8], [2.8, 3.2], [3.2, 3.8], [3.8, 99]]
const mk = () => ({ drop: 0, sack: 0, sackY: 0, sackT: 0, scr: 0, scrY: 0, away: 0, att: 0, comp: 0, int: 0, py: 0, ttt: 0, adot: 0, b: BK.map(() => ({ att: 0, comp: 0, y: 0, adot: 0, int: 0, sack: 0, scr: 0 })), rk: {}, cov: {}, why: {}, cc: {}, sw: {} })
const S = { read: mk(), called: mk() }
const bOf = t => BK.findIndex(([a, b]) => t >= a && t < b)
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
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const mine = process.env.CONCEPT ? true : g % 2 === 0
  let tid = null
  if (!process.env.CONCEPT && mine && C0.fam === 'pass' && call !== 'screen' && call !== 'hail_mary') {
    const opt = { pa: !!C0.pa, roll: !!C0.roll }
    let cand = men.filter(m => PL.callOfThrow(PL.throwOf(m, opt)) === call)
    if (!cand.length) { const m = men.find(x => x.pos !== 'RB' && (!C0.side || C0.side === 'middle' || x.side === C0.side)) ?? men[0]; m.route = { quick: C0.side === 'middle' ? 'slant' : 'hitch', mid: !C0.side || C0.side === 'middle' ? 'dig' : 'comeback', deep: C0.side === 'middle' ? 'post' : 'go' }[C0.cls] ?? 'hitch'; cand = [m] }
    tid = cand[g % cand.length].id
  }
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: call === 'qb_sneak', seed: g })
  const { res, anim } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid, action: mine && tid && C0.fam === 'pass' ? (C0.roll ? 'boot' : C0.pa ? 'pa' : null) : null, actionLoc: C0.loc ?? null, seed: 777 + g })
  if (res.kind === 'run') continue
  const T = S[mine && tid ? 'called' : 'read']
  T.drop++
  { const ck = call === 'screen' ? 'screen' : (C0.cls ?? '?') + (C0.pa ? '-pa' : C0.roll ? '-boot' : ''); const e = ((T.dc ??= {})[ck] ??= { n: 0, sack: 0, scr: 0, away: 0 }); e.n++; if (res.kind === 'sack') e.sack++; else if (res.kind === 'scramble') e.scr++; else if (res.away) e.away++ }
  const y = Math.min(res.y || 0, s.yl)
  if (res.kind === 'sack') { T.sw[(res.scrWhy ?? 'pocket') + (res.stuck ? '-stuck' : '')] = (T.sw[(res.scrWhy ?? 'pocket') + (res.stuck ? '-stuck' : '')] || 0) + 1; T.sack++; T.sackY += res.y; T.sackT += anim.T - anim.snapT; T.b[Math.max(0, bOf(anim.T - anim.snapT))].sack++; continue }
  if (res.kind === 'scramble') { T.scr++; T.scrY += y; T.why[res.scrWhy ?? '?'] = (T.why[res.scrWhy ?? '?'] || 0) + 1; T.b[Math.max(0, bOf((res.scrAt ?? 2)))].scr++; continue }
  if (res.away) { T.away++; continue }
  if (res.kind !== 'pass' && res.kind !== 'int') continue
  const tt = anim.tBall - anim.snapT, B = T.b[Math.max(0, bOf(tt))]
  T.att++; T.ttt += tt; B.att++
  const cv = (T.cov[res.cov] ??= { att: 0, comp: 0, y: 0, ttt: 0 }); cv.att++; cv.ttt += tt
  const cc = (T.cc[call === 'screen' ? 'screen' : (C0.cls ?? '?') + (C0.pa ? '-pa' : C0.roll ? '-boot' : '')] ??= { att: 0, comp: 0, y: 0, ttt: 0 }); cc.att++; cc.ttt += tt; if (res.comp) { cc.comp++; cc.y += y }
  if (process.env.RTA) { const e = ((globalThis.RTS ??= {})[res.rt ?? '?'] ??= [0, 0, 0]); e[0]++; if (res.comp) { e[1]++; e[2] += y } }
  if (process.env.RT && C0.pa && C0.cls === 'mid' && !(mine && tid)) { const e = ((globalThis.RTS ??= {})[(res.rt ?? '?') + '/' + (res.how ?? '?')] ??= [0, 0, 0]); e[0]++; if (res.comp) { e[1]++; e[2] += y } }
  if (res.kind === 'int') { T.int++; B.int++; continue }
  if (res.comp) { T.comp++; T.py += y; T.adot += res.air ?? 0; B.comp++; B.y += y; B.adot += res.air ?? 0; cv.comp++; cv.y += y }
  const rk = (res.how ?? '?').replace(/read[3-9]/, 'read3+'); const e = (T.rk[rk] ??= [0, 0, 0]); e[0]++; if (res.comp) { e[1]++; e[2] += y }
}
const p = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-'), f = (a, b, d = 2) => (b ? (a / b).toFixed(d) : '-')
for (const [k, T] of Object.entries(S)) {
  console.log(`\n── ${k}: ${T.drop} dropbacks ──`)
  console.log(`  sacks ${p(T.sack, T.drop)} (${f(-T.sackY, T.sack, 1)} yd, at ${f(T.sackT, T.sack)} s) · scrambles ${p(T.scr, T.drop)} (${f(T.scrY, T.scr, 1)} yd) · away ${p(T.away, T.drop)}`)
  console.log(`  att ${T.att} · comp ${p(T.comp, T.att)} · YPA ${f(T.py, T.att)} · int ${p(T.int, T.att)} · ttt ${f(T.ttt, T.att)} s · air/comp ${f(T.adot, T.comp, 1)}`)
  console.log('  scramble why ' + JSON.stringify(T.why) + '  sacks after ' + JSON.stringify(T.sw))
  console.log('  held        att   share  comp    YPA   air/c  int   | sacks  scr (by when)')
  T.b.forEach((B, i) => console.log(`  ${(BK[i][0] + '-' + (BK[i][1] > 50 ? '' : BK[i][1])).padEnd(10)} ${String(B.att).padStart(5)} ${p(B.att, T.att).padStart(6)} ${p(B.comp, B.att).padStart(6)} ${f(B.y, B.att).padStart(6)} ${f(B.adot, B.comp, 1).padStart(6)} ${p(B.int, B.att).padStart(5)}  | ${String(B.sack).padStart(5)} ${String(B.scr).padStart(4)}`))
  console.log('  by read thrown to (att comp% YPA): ' + Object.entries(T.rk).sort().map(([r, [a, c, y]]) => `${r}: ${a} ${p(c, a)} ${f(y, a)}`).join(' · '))
  console.log('  by call (att comp% YPA ttt): ' + Object.entries(T.cc).sort().map(([r, c]) => `${r}: ${c.att} ${p(c.comp, c.att)} ${f(c.y, c.att)} ${f(c.ttt, c.att)}`).join(' · '))
  console.log('  dropbacks by call (n sack scr away): ' + Object.entries(T.dc ?? {}).sort().map(([r, c]) => `${r}: ${c.n} ${p(c.sack, c.n)} ${p(c.scr, c.n)} ${p(c.away, c.n)}`).join(' · '))
  console.log('  by coverage (att comp% YPA ttt): ' + Object.entries(T.cov).sort().map(([r, c]) => `${r}: ${c.att} ${p(c.comp, c.att)} ${f(c.y, c.att)} ${f(c.ttt, c.att)}`).join(' · '))
}
if (globalThis.RTS) console.log(Object.entries(globalThis.RTS).sort((a, b) => b[1][0] - a[1][0]).map(([k, [a, c, y]]) => `${k} ${a} ${(100 * c / a).toFixed(0)}% ${(y / a).toFixed(1)}`).join(' · '))
await server.close()
