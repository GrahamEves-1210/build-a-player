// 2M Drill: a quick call read out by the QB on the concept: each read's window as the play goes (el, route, window,
// ready, depth, read #, read on, pressT), and when/where the ball went.   node scripts/final-drive/quick-probe.mjs [n 6] [cls quick]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
for (const k of ['LAM', 'HELD', 'TUNE']) if (process.env[k]) globalThis['__' + k] = k === 'TUNE' ? JSON.parse(process.env[k]) : +process.env[k]
const NS = +(process.argv[2] ?? 6), CL = process.argv[3] ?? 'quick'
globalThis.__WIN = true; globalThis.__PROT = true
const qAvg = E.qbMods(null)
let shown = 0
for (let g = 0; g < 4000 && shown < NS; g++) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r), call = pol.call, C0 = E.CALL[call]
  if (!C0 || C0.fam !== 'pass' || C0.cls !== CL || ['hail_mary', 'screen'].includes(call)) continue
  if (process.env.SKIP && g % +process.env.SKIP) continue
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: false, seed: g })
  const { res, anim } = LV.livePlay(F, { call, def: s.def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine: true, routeOf: Object.fromEntries(men.map(m => [m.id, m.route])), tid: null, seed: 777 + g })
  if (res.kind === 'run' && !res.esc) continue
  if (process.env.KIND && res.kind !== process.env.KIND) continue
  shown++
  console.log(`\n#${g} ${call} ${men[0].concept} ${s.down}&${s.ytg} yl${s.yl} def ${s.def} cov ${res.cov} -> ${res.kind}${res.comp ? ' comp' : ''}${res.away ? ' away' : ''} ${res.rt ?? ''} how ${res.how ?? '-'} ttt ${(anim.tBall - anim.snapT).toFixed(2)} y ${res.y} prot ${JSON.stringify(res.__prot ?? null)}`)
  const rows = {}
  for (const w of res.__win ?? []) { if (w[0] < 1.2 || w[0] > 3.4) continue; (rows[w[0].toFixed(1)] ??= []).push(`${w[1]}${w[3] ? '' : '~'}:${w[2]}${w[5] === w[6] ? '*' : ''}`) }
  for (const [el, a] of Object.entries(rows)) console.log(`  ${el} ${a.join(' ')}`)
}
process.exit(0)
