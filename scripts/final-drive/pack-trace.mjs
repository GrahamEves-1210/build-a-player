// 2M Drill: who is behind the ball carrier and how fast they're going, a few moments of one snap (the trailing pack).
//   node scripts/final-drive/pack-trace.mjs <call> <seed> <def> [drive (S = the seed)] [look] [mine 0|1]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const [call, seed0, def = 'soft', drv = 'S', look = 'light', mine0 = '0'] = process.argv.slice(2)
const seed = +seed0, d = D.ALL[(drv === 'S' ? seed : +drv) % D.ALL.length], s = E.startState(d); s.yl = 60; s.look = look
const men = PL.withConcept(PL.lineup(d), s, { ballX: 26.67, seed })
const F = SIM.formation({ offTeam: 0, losY: 40, ballX: 26.67, drive: d, men, qbName: 'Guest', look, kind: 'normal', under: false, seed })
const mine = mine0 === '1'
const { res, anim } = LV.livePlay(F, { call, def, q: E.qbMods(null), yl: 60, ytg: 10, down: 1, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, seed })
const L = F.list, c = anim.carrier, dir = F.dir
console.log(JSON.stringify(res).slice(0, 120))
for (let f = Math.round(1.5 / SIM.DT); f < anim.frames.length; f += 15) {
  const fr = anim.frames[f], p = fr[c], v = Math.hypot(p.vx, p.vy) || 1
  const rows = []
  for (let i = 0; i < 22; i++) { if (i === c) continue; const q = fr[i], along = ((q.x - p.x) * p.vx + (q.y - p.y) * p.vy) / v; if (along > -3 || along < -16) continue; rows.push(`${L[i].side}${L[i].role}${i}${q.e ? '*' : ''}${q.dn ? '_' : ''} ${along.toFixed(0)}/${Math.hypot(q.vx, q.vy).toFixed(1)}`) }
  console.log(`t${(f * SIM.DT).toFixed(1)} carrier v${v.toFixed(1)} heading ${(Math.atan2(p.vx, p.vy * dir) * 57.3).toFixed(0)}°  behind 3-16: ${rows.length}  ${rows.join('  ')}`)
}
await server.close()
