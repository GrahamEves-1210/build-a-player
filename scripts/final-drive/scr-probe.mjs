// 2M Drill: what becomes of a quarterback who leaves the pocket. Same spots, calls and seeds as calib22 / hold-probe;
// every dropback where he started to run: why he went, how it ended (scramble, sack, a throw, back to passing), how
// long he ran across before turning up, when he got to the line, how far he got.
//   node scripts/final-drive/scr-probe.mjs [snaps 9000]   (CONCEPT=1: the QB reads the concept on every snap)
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
globalThis.__SCR = true
if (process.env.LS) globalThis.__LS = []
const T = {}, ALL = { drop: 0, start: 0, scr: 0, scrY: 0, sack: 0, sackY: 0 }, LIST = []
const add = (k, f, v = 1) => { const e = (T[k] ??= {}); e[f] = (e[f] || 0) + v }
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
  const mine = !!process.env.CONCEPT
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  const { res, anim } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid: null, seed: 777 + g })
  if (res.kind === 'run') continue
  if (process.env.TRACE && +process.env.TRACE === g) {
    const L = F.list, dir = F.dir, ab = r => ({ ol: 'O', qb: 'Q', rb: 'R', wr: 'W', te: 'T', dl: 'd', lb: 'l', cb: 'c', nb: 'n', s: 's' }[r] ?? '?'), Qi = L.findIndex(m => m.side === 'o' && m.role === 'qb')
    console.log(call, s.def, res.cov, JSON.stringify(res).slice(0, 260))
    for (let f = 15; f < anim.frames.length; f += +(process.env.EVERY ?? 3)) {
      const fr = anim.frames[f], p = fr[Qi]
      const near = fr.map((q, i) => ({ i, d: Math.hypot(q.x - p.x, q.y - p.y), q })).filter(o => o.i !== Qi && L[o.i].side === 'd').sort((a, b) => a.d - b.d).slice(0, 6)
      console.log(`t${(f / 30 - 0.5).toFixed(2)} Q @${p.x.toFixed(1)},${((p.y - F.losY) * dir).toFixed(1)} v${Math.hypot(p.vx, p.vy).toFixed(1)}${p.p ? ' p' + p.p : ''}${anim.ball[f].held === Qi ? '' : ' -'} | ` + near.map(o => `${ab(L[o.i].role)}${o.i}${o.q.e ? '*' : ''}${o.q.dn ? '_' : ''} ${(o.q.x - p.x).toFixed(1)},${((o.q.y - p.y) * dir).toFixed(1)} v${Math.hypot(o.q.vx, o.q.vy).toFixed(1)}`).join('  '))
    }
  }
  ALL.drop++
  const y = Math.min(res.y || 0, s.yl)
  if (res.kind === 'scramble') { ALL.scr++; ALL.scrY += y }
  if (res.kind === 'sack') { ALL.sack++; ALL.sackY += y }
  if (!res.scrWhy) continue
  ALL.start++
  const end = res.kind === 'scramble' ? 'scr' : res.kind === 'sack' ? 'sack' : res.away ? 'away' : res.kind === 'int' ? 'int' : 'throw'
  const S = res.scrD ?? {}
  const w = res.scrWhy
  for (const key of [w, 'all']) {
    add(key, 'n'); add(key, end); if (end === 'scr') add(key, 'scrY', y); if (end === 'sack') add(key, 'sackY', y)
    if (S.stall) add(key, 'stalled')
    add(key, 'lat', S.lat ?? 0); add(key, 'f0', S.f0 ?? 0)
    if (S.crossT != null) { add(key, 'crossed'); add(key, 'crossT', S.crossT) }
    add(key, 'endF', S.endF ?? 0)
    if (end === 'sack' && key === 'all') add('sack-by', S.tk ?? '?')
  }
  if (process.env.LIST) LIST.push(`${g}:${call}:${w}:${end}:${y}:lat${(S.lat ?? 0).toFixed(1)}:x${S.crossT ?? '-'}${S.stall ? ':stall' + S.stall : ''}`)
}
const p = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-'), f = (a, b, d = 1) => (b ? (a / b).toFixed(d) : '-')
console.log(`dropbacks ${ALL.drop} · scrambles ${p(ALL.scr, ALL.drop)} (${f(ALL.scrY, ALL.scr)} yd) · sacks ${p(ALL.sack, ALL.drop)} (${f(-ALL.sackY, ALL.sack)} yd) · started to run ${p(ALL.start, ALL.drop)}`)
console.log('why        n    scr (yd)        sack (yd)      throw  away  int  stalled  across-yds  start-depth  crossed (s after)  end-depth')
for (const [k, e] of Object.entries(T).filter(([k]) => k !== 'sack-by').sort((a, b) => (b[1].n || 0) - (a[1].n || 0))) {
  const n = e.n || 0
  console.log(`${k.padEnd(8)} ${String(n).padStart(4)}  ${p(e.scr || 0, n).padStart(6)} (${f(e.scrY || 0, e.scr || 0)})  ${p(e.sack || 0, n).padStart(6)} (${f(-(e.sackY || 0), e.sack || 0)})  ${p(e.throw || 0, n).padStart(6)} ${p(e.away || 0, n).padStart(6)} ${String(e.int || 0).padStart(3)}  ${p(e.stalled || 0, n).padStart(6)}  ${f(e.lat || 0, n).padStart(6)}  ${f(e.f0 || 0, n).padStart(8)}  ${p(e.crossed || 0, n).padStart(7)} (${f(e.crossT || 0, e.crossed || 0, 2)})  ${f(e.endF || 0, n).padStart(6)}`)
}
console.log('sacked by', JSON.stringify(T['sack-by']))
if (globalThis.__LS) { const a = globalThis.__LS, h = {}; for (const [rc, mg] of a) { const k = `r${rc < -2 ? '<-2' : rc < 0 ? '<0' : rc < 2 ? '<2' : rc < 5 ? '<5' : '5+'} m${mg < -0.3 ? '<-.3' : mg < -0.1 ? '<-.1' : mg < 0.05 ? '<.05' : mg < 0.3 ? '<.3' : '.3+'}`; h[k] = (h[k] || 0) + 1 } console.log('lane looks', a.length, Object.entries(h).sort().map(([k, v]) => k + ' ' + v).join(' · ')) }
if (LIST.length) console.log(LIST.join('  '))
await server.close()
