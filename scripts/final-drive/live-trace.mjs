// One live snap, traced: every man's spot a few times a second, the ball, the result.
//   node scripts/final-drive/live-trace.mjs <call> [seed] [def] [target r0|r1|r2|r3|rb] [every n frames]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
globalThis.__LVDBG = !!process.env.DBG
const [call = 'rb_inside_strong', seed = '1', def = 'soft', tid0 = '-', every = '9'] = process.argv.slice(2)
const tid = tid0 === '-' ? null : tid0
const d = D.ALL[+seed % D.ALL.length], s = E.startState(d); s.yl = 60; s.look = def === 'blitz' ? 'blitz' : def === 'load' ? 'load' : 'shell'
const men = PL.withConcept(PL.lineup(d), s, { ballX: 26.67, seed: +seed })
const F = SIM.formation({ offTeam: 0, losY: 40, ballX: 26.67, drive: d, men, qbName: 'Guest', look: s.look, kind: 'normal', under: call === 'qb_sneak', seed: +seed })
const { res, anim } = LV.livePlay(F, { call, def, q: E.qbMods(null), yl: 60, ytg: 10, down: 1, mine: true, routeOf: Object.fromEntries(men.map(m => [m.id, m.route])), tid, seed: +seed })
console.log('routes', men.map(m => `${m.id}:${m.route}`).join(' '))
console.log(JSON.stringify(res))
console.log('tag', anim.tag, 'T', anim.T.toFixed(2), 'carrier', anim.carrier, F.list[anim.carrier]?.role, 'tackler', anim.tackler, F.list[anim.tackler]?.role)
const ab = r => ({ ol: 'O', qb: 'Q', rb: 'R', wr: 'W', te: 'T', dl: 'd', lb: 'l', cb: 'c', nb: 'n', s: 's' }[r] ?? '?')
for (let f = 0; f < anim.frames.length; f += +every) {
  const fr = anim.frames[f], b = anim.ball[f]
  console.log(`t=${(f / 30).toFixed(2)} ball ${b.x.toFixed(1)},${(b.y - 40).toFixed(1)} h${b.h.toFixed(1)}${b.held != null ? ' held ' + ab(F.list[b.held].role) + b.held : b.air ? ' air' : b.loose ? ' loose' : ''}  ` + fr.map((p, i) => `${ab(F.list[i].role)}${i}:${p.x.toFixed(0)},${(p.y - 40).toFixed(0)}${p.dn ? '_' : ''}${p.e ? '*' : ''}`).join(' '))
}
await server.close()
