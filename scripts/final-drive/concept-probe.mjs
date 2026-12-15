// 2M Drill: the QB reading the player's concept (hold-probe CONCEPT=1's spots), broken down by concept and by call
// class: comp %, time to throw, which read, thrown under pressure, how the incompletions happen; sacks (pocket or
// after he got out, and how deep), throwaways (where from).   node scripts/final-drive/concept-probe.mjs [snaps 6000]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
for (const k of ['LAM', 'HELD', 'TUNE']) if (process.env[k]) globalThis['__' + k] = k === 'TUNE' ? JSON.parse(process.env[k]) : +process.env[k]
const N = +(process.argv[2] ?? 6000)
const qAvg = E.qbMods(null)
const mine = !process.env.ROLLED
if (process.env.LAM) globalThis.__LAM = +process.env.LAM; if (process.env.HELD) globalThis.__HELD = +process.env.HELD
const T = { drop: 0, sack: 0, sackY: 0, pk: [0, 0], esc: [0, 0], away: 0, awayK: {}, scr: 0, scrY: 0, att: 0, comp: 0, y: 0, ttt: 0, tttN: 0, int: 0 }
const by = {}, row = k => (by[k] ??= { att: 0, comp: 0, y: 0, ttt: 0, tp: 0, tpc: 0, why: {}, rk: {} })
const rt = {}, RT = process.env.ROUTE, rd = { n: 0, bins: {}, crd: [], tp: [0, 0], cl: [0, 0], why: {}, brk: [], tf: [], lae: [], cra: [], wby: {}, csep: [] }
if (RT) globalThis.__WIN = true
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
  const C0 = E.CALL[call]
  if (C0.fam !== 'pass' || call === 'hail_mary' || call === 'spike' || call === 'kneel') continue
  if (process.env.DEF && s.def !== process.env.DEF) continue
  if (process.env.OOB && !!pol.oob !== (process.env.OOB === '1')) continue
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const ck = men[0].conceptKey
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  const { res, anim } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid: null, seed: 777 + g })
  if (res.kind === 'run' && !res.esc) continue
  T.drop++
  { const cl0 = call === 'screen' ? 'screen' : C0.cls, e = ((T.bc ??= {})[cl0] ??= { n: 0, sack: 0, sT: 0, away: 0, scr: 0, press: 0 }); e.n++; if (res.press) e.press++; if (res.kind === 'sack') { e.sack++; e.sT += anim.T - anim.snapT } else if (res.away) e.away++; else if (res.kind === 'scramble') e.scr++ }
  { const o2 = res.kind === 'sack' ? 'sack' : res.kind === 'scramble' ? 'scr' : res.away ? 'away' : res.kind === 'run' ? 'run' : res.tp ? 'throw-p' : 'throw'; if (o2 === 'throw-p' && res.press) { const hw = (T.hw ??= {}); const e = (hw[(res.how ?? '?').replace(/read\d/, 'read')] ??= [0, 0]); e[0]++; if (res.comp) e[1]++ } const pk = res.press ? 'pressured' : 'clean'; ((T.po ??= {})[pk] ??= {})[o2] = (T.po[pk][o2] || 0) + 1 }
  if (res.kind === 'sack') { T.sack++; T.sackY += res.y; const b = res.esc ? T.esc : T.pk; b[0]++; b[1] += res.y; continue }
  if (res.kind === 'scramble') { T.scr++; T.scrY += Math.min(res.y, s.yl); continue }
  if (res.away) { T.away++; const kk = res.awayK ?? '?'; T.awayK[kk] = (T.awayK[kk] || 0) + 1; continue }
  if (res.kind !== 'pass' && res.kind !== 'int') continue
  const tt = anim.tBall - anim.snapT
  const cl = call === 'screen' ? 'screen' : C0.cls
  for (const key of [ck, 'cls:' + cl, 'all']) {
    const B = row(key); B.att++; B.ttt += tt
    if (res.tp) { B.tp++; if (res.comp) B.tpc++ }
    if (res.comp) { B.comp++; B.y += Math.min(res.y, s.yl) } else if (res.kind === 'int') B.why.int = (B.why.int || 0) + 1; else B.why[res.why ?? '?'] = (B.why[res.why ?? '?'] || 0) + 1
    const rk = res.how ?? '?'; const e = (B.rk[rk] ??= [0, 0]); e[0]++; if (res.comp) e[1]++
  }
  if (RT && (res.rt === RT || (RT === 'all' && res.rt && res.rt !== 'screen'))) { rd.n++; const wb = res.wm < -0.2 ? 'a<-.2' : res.wm < 0 ? 'b<0' : res.wm < 0.15 ? 'c<.15' : res.wm < 0.35 ? 'd<.35' : 'e>=.35'; const e = (rd.bins[wb] ??= [0, 0]); e[0]++; if (res.comp) e[1]++; const pe = res.tp ? rd.tp : rd.cl; pe[0]++; if (res.comp) pe[1]++; if (!res.comp) rd.why[res.why ?? res.kind] = (rd.why[res.why ?? res.kind] || 0) + 1; if (res.crd != null) rd.crd.push(res.crd); rd.brk.push(res.brk); rd.tf.push(res.tf); rd.lae.push(res.lae); rd.cra.push(res.cra); const wb2 = (rd.wby[res.wby ?? '-'] ??= [0, 0]); wb2[0]++; if (res.comp) wb2[1]++; if (!res.tp) rd.csep.push([res.csep, res.comp ? 1 : 0, res.crd]); else { const pb = res.kd === 'duck' ? 'duck' : res.pt < 0.2 ? 'pt<.2' : res.pt < 0.4 ? 'pt<.4' : 'pt<.6'; const e = ((rd.pb ??= {})[pb + (res.mv ? '+mv' : '')] ??= [0, 0, 0]); e[0]++; if (res.comp) e[1]++; e[2] += res.sig } }
  if (RT && res.wm != null && res.rt && res.rt !== 'screen') { const db = res.wd < 3 ? 'd<3' : res.wd < 7 ? 'd<7' : res.wd < 12 ? 'd<12' : res.wd < 18 ? 'd<18' : 'd18+', wb = res.wm < -0.2 ? 'a' : res.wm < 0 ? 'b' : res.wm < 0.15 ? 'c' : res.wm < 0.35 ? 'd' : res.wm < 0.7 ? 'e' : 'f'; const e = ((rd.dw ??= {})[(process.env.HOW ? (res.how ?? '?').replace(/^read(\d)$/, 'r$1') + (res.tp ? 'P' : 'C') : res.tp ? 'P' : 'C') + ' ' + db + ' ' + wb] ??= [0, 0]); e[0]++; if (res.comp) e[1]++ }
  const re = (rt[res.rt ?? '?'] ??= [0, 0, 0]); re[0]++; if (res.comp) { re[1]++; re[2] += res.y }
  if (call !== 'screen') { T.ttt += tt; T.tttN++ }
}
const p = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-'), f = (a, b, d = 1) => (b ? (a / b).toFixed(d) : '-')
console.log(`dropbacks ${T.drop} · sacks ${p(T.sack, T.drop)} (${f(-T.sackY, T.sack)} yd: pocket ${T.pk[0]} ${f(-T.pk[1], T.pk[0])} · after escaping ${T.esc[0]} ${f(-T.esc[1], T.esc[0])}) · scrambles ${p(T.scr, T.drop)} (${f(T.scrY, T.scr)}) · away ${p(T.away, T.drop)} ${JSON.stringify(T.awayK)} · ttt non-screen ${f(T.ttt, T.tttN, 2)}`)
console.log('  dropbacks by call class (n, pressured, sack @t, away, scr): ' + Object.entries(T.bc).map(([k, e]) => `${k} ${e.n} ${p(e.press, e.n)} ${p(e.sack, e.n)} @${f(e.sT, e.sack, 2)} ${p(e.away, e.n)} ${p(e.scr, e.n)}`).join(' · '))
for (const [pk, o2] of Object.entries(T.po)) { const n = Object.values(o2).reduce((a, b) => a + b, 0); console.log(`  ${pk} dropbacks ${n} (${p(n, T.drop)}): ` + Object.entries(o2).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${p(v, n)}`).join(' · ')) }
console.log('  pressured throws by path: ' + Object.entries(T.hw ?? {}).sort((a, b) => b[1][0] - a[1][0]).map(([k, [a, c]]) => `${k} ${a} ${p(c, a)}`).join(' · '))
for (const [k, B] of Object.entries(by).sort((a, b) => b[1].att - a[1].att)) console.log(`${k.padEnd(14)} att ${String(B.att).padStart(5)} comp ${p(B.comp, B.att).padStart(6)} ypa ${f(B.y, B.att, 2)} ttt ${f(B.ttt, B.att, 2)} press-throws ${p(B.tp, B.att)} (${p(B.tpc, B.tp)}) inc ${JSON.stringify(B.why)} reads ${Object.entries(B.rk).sort((a, b) => b[1][0] - a[1][0]).slice(0, 6).map(([r, [a, c]]) => `${r} ${a} ${p(c, a)}`).join(' · ')}`)
console.log('routes: ' + Object.entries(rt).sort((a, b) => b[1][0] - a[1][0]).map(([k, [a, c, y]]) => `${k} ${a} ${(100 * c / a).toFixed(0)}% ${(y / a).toFixed(1)}`).join(' · '))
if (RT) { const med = a => { const b = a.filter(x => x != null).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)].toFixed(2) : '-' }; console.log(`${RT}: ${rd.n} · by window ${Object.entries(rd.bins).sort().map(([k, [a, c]]) => `${k} ${a} ${p(c, a)}`).join(' · ')} · pressured ${rd.tp[0]} ${p(rd.tp[1], rd.tp[0])} clean ${rd.cl[0]} ${p(rd.cl[1], rd.cl[0])} · inc ${JSON.stringify(rd.why)} · receiver from ball at catch (median) ${med(rd.crd)} · <1: ${p(rd.crd.filter(x => x < 1).length, rd.crd.length)} >2: ${p(rd.crd.filter(x => x > 2).length, rd.crd.length)} · thrown s after break (median) ${med(rd.brk)} · flight ${med(rd.tf)} · throw error (median) ${med(rd.lae)} · receiver off the aim point ${med(rd.cra)}`); console.log('  closest at window: ' + Object.entries(rd.wby).sort((a, b) => b[1][0] - a[1][0]).map(([k, [a, c]]) => `${k} ${a} ${p(c, a)}`).join(' · ')); const sb = {}; for (const [cs, c, cr] of rd.csep) { const k = cs < 1 ? '<1' : cs < 2 ? '1-2' : cs < 3 ? '2-3' : '3+'; const e = (sb[k] ??= [0, 0]); e[0]++; e[1] += c } console.log('  pressured by how close: ' + Object.entries(rd.pb ?? {}).sort().map(([k, [a, c, sg]]) => `${k} ${a} ${p(c, a)} sig ${(sg / a).toFixed(2)}`).join(' · ')); console.log('  clean throws by nearest defender to the ball at the catch: ' + Object.entries(sb).sort().map(([k, [a, c]]) => `${k} ${a} ${p(c, a)}`).join(' · ')) }
await server.close()
if (rd.dw) { const rows = {}; for (const [k, [a, c]] of Object.entries(rd.dw)) { const [pc, db, wb] = k.split(' '); (rows[pc + ' ' + db] ??= {})[wb] = `${wb}:${a}/${(100 * c / a).toFixed(0)}%` } console.log('comp by depth x window at release (a<-.2 b<0 c<.15 d<.35 e<.7 f>=.7), C clean / P pressured:'); for (const k of Object.keys(rows).sort()) console.log('  ' + k.padEnd(9) + Object.keys(rows[k]).sort().map(w => rows[k][w]).join('  ')) }
