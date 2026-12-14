// 2M Drill: where the pressure comes from on the QB's reads (concept-probe's spots): when it first registers, from whom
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
const C = {}, add = (k, v = 1) => { C[k] = (C[k] || 0) + v }
let drop = 0, press = 0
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
  const nb0 = globalThis.__BEAT.length
  const { res, anim } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid: null, seed: 777 + g })
  if (res.kind === 'run' && !res.esc) continue
  drop++; add('def:' + s.def); add('cls:' + C0.cls)
  const P = res.__prot
  { const bs = globalThis.__BEAT.slice(nb0), tb = anim.tBall - anim.snapT; add('tb', tb); add('tbN')
    if (bs.length) { const fb = Math.min(...bs.map(b => b[0])); const k = fb < 2.0 ? 'a<2.0' : fb < 2.5 ? 'b<2.5' : fb < 3.0 ? 'c<3.0' : 'd>=3'; add('fb:' + k); if (P && P.t >= fb - 0.05) add('fbP:' + k); add('fbG:' + k, tb - fb) } else add('fb:none') }
  const out = res.kind === 'sack' ? 'sack' : res.kind === 'scramble' ? 'scr' : res.away ? 'away' : res.comp ? 'comp' : 'inc'
  add('out:' + out)
  if (res.stunt) { add('stunt:' + res.stunt); add('stunt:' + res.stunt + '>' + out); if (res.pr2 != null || res.kind === 'sack') add('stunt:' + res.stunt + '>pr') }
  { const pt = res.pr2 ?? (res.kind === 'sack' ? 9 : null); if (pt != null) { add('pr2'); add('pr2t:' + (pt < 2.0 ? 'a<2.0' : pt < 2.5 ? 'b<2.5' : pt < 3.0 ? 'c<3.0' : pt < 9 ? 'd>=3.0' : 'sack-only')) } }
  if (res.kind === 'scramble' || res.scrWhy) add('scrWhy:' + (res.scrWhy ?? '?') + (res.kind === 'scramble' ? '' : '>' + out))
  if (res.ttt != null) { add('ttN'); add('ttS', res.ttt) }
  if (!P) continue
  press++
  add('P:def:' + s.def); add('P:cls:' + C0.cls); add('P:k:' + P.k); add('P:kr:' + P.k + ':' + P.rr + '/' + P.br); add('P:nr:' + P.nr); add('P:cov:' + P.cov); add('P:rb:' + P.rb); add('P:inDrop:' + P.inDrop)
  add('P:t:' + (P.t < 1.5 ? 'a<1.5' : P.t < 2.0 ? 'b<2.0' : P.t < 2.5 ? 'c<2.5' : P.t < 3.0 ? 'd<3.0' : P.t < 3.5 ? 'e<3.5' : 'f>=3.5'))
  add('P:out:' + out); add('P:k:' + P.k + ':' + out); add('P:tout:' + (P.t < 2.0 ? 'a<2.0' : P.t < 2.5 ? 'b<2.5' : P.t < 3.0 ? 'c<3.0' : 'd>=3.0') + ':' + out); add('P:cout:' + C0.cls + ':' + out)
  add('Pt', P.t)
}
const pc = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-')
console.log(`${mine ? 'concept' : 'call routes'} dropbacks ${drop} · pressured ${pc(press, drop)} · mean t of first pressure ${(C.Pt / press).toFixed(2)}`)
console.log(`objective pressure (rusher within 2.2 yd while he has it, or a sack) ${pc(C.pr2 || 0, drop)} · when: ` + ['a<2.0', 'b<2.5', 'c<3.0', 'd>=3.0', 'sack-only'].map(k => `${k} ${pc(C['pr2t:' + k] || 0, C.pr2 || 0)}`).join(' · '))
const grp = pre => Object.entries(C).filter(([k]) => k.startsWith(pre)).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.slice(pre.length)} ${v}`).join(' · ')
for (const g2 of ['stunt:', 'scrWhy:', 'def:', 'cls:', 'out:', 'P:def:', 'P:cls:', 'P:t:', 'P:k:', 'P:nr:', 'P:cov:', 'P:rb:', 'P:inDrop:', 'P:out:']) console.log(`${g2.padEnd(10)} ${grp(g2).split(' · ').filter(x => !x.includes(':')).join(' · ')}`)
console.log('P:kr:     ' + grp('P:kr:').split(' · ').slice(0, 16).join(' · '))
console.log('P:t x out ' + grp('P:tout:').split(' · ').sort().join(' · '))
console.log('P:cls x out ' + grp('P:cout:').split(' · ').sort().join(' · '))
console.log('P:k:out   ' + grp('P:k:').split(' · ').filter(x => x.split(':').length === 2).join(' · '))
{ const B = globalThis.__BEAT, bins = {}; for (const [ts, te, rr, br, df] of B) { const k = rr + '/' + br; const e = (bins[k] ??= { n: 0, ts: 0, te: 0, df: 0, early: 0, e2: 0 }); e.n++; e.ts += ts; e.te += te; e.df += df; if (ts < 2.5) e.early++; if (ts < 2.0) e.e2++ }
  console.log(`beats (pass-pro blocks lost before the ball's out) ${B.length} per dropback ${(B.length / drop).toFixed(2)}: ` + Object.entries(bins).sort((a, b) => b[1].n - a[1].n).map(([k, e]) => `${k} ${e.n} (snap+${(e.ts / e.n).toFixed(2)} s, held ${(e.te / e.n).toFixed(2)} s, diff ${(e.df / e.n).toFixed(2)}, <2.5s ${e.early}, <2.0s ${e.e2})`).join(' · ')) }
console.log('first lost block (n, then pressured after it, mean s left until the ball came out): ' + ['a<2.0', 'b<2.5', 'c<3.0', 'd>=3', 'none'].map(k => `${k} ${C['fb:' + k] || 0} ${pc(C['fbP:' + k] || 0, C['fb:' + k] || 0)} ${((C['fbG:' + k] || 0) / (C['fb:' + k] || 1)).toFixed(2)}`).join(' · ') + ` · mean ball out ${(C.tb / C.tbN).toFixed(2)} s`)
process.exit(0)
