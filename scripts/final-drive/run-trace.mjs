// 2M Drill: one live run traced around the ball carrier (the nearest seven men every tenth).   node scripts/final-drive/run-trace.mjs <call> [seed] [def]
import { createServer } from 'vite'
const server = await createServer({ root: '/Users/grahameves/build-a-player', server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const [call = 'rb_inside_strong', seed = '1', def = 'soft'] = process.argv.slice(2)
const d = D.ALL[+seed % D.ALL.length], s = E.startState(d); s.yl = 60; s.look = def === 'blitz' ? 'blitz' : def === 'load' ? 'load' : 'light'
const men = PL.withConcept(PL.lineup(d), s, { ballX: 26.67, seed: +seed })
const F = SIM.formation({ offTeam: 0, losY: 40, ballX: 26.67, drive: d, men, qbName: 'Guest', look: s.look, kind: 'normal', under: false, seed: +seed })
globalThis.__LVDBG = !!process.env.DBG
const { res, anim } = LV.livePlay(F, { call, def, q: E.qbMods(null), yl: 60, ytg: 10, down: 1, mine: false, seed: +seed })
const L = F.list, dir = F.dir, c = anim.carrier
console.log(JSON.stringify(res), 'carrier', c, L[c]?.role, 'tackler', anim.tackler, L[anim.tackler]?.role)
const ab = r => ({ ol: 'O', qb: 'Q', rb: 'R', wr: 'W', te: 'T', dl: 'd', lb: 'l', cb: 'c', nb: 'n', s: 's' }[r] ?? '?')
for (let f = 15; f < anim.frames.length; f += 3) {
  const fr = anim.frames[f], b = anim.ball[f]
  const h = b.held != null ? b.held : c
  const p = fr[h]
  const near = fr.map((q, i) => ({ i, d: Math.hypot(q.x - p.x, q.y - p.y), q })).filter(o => o.i !== h).sort((a, b) => a.d - b.d).slice(0, 7)
  console.log(`t${(f / 30 - 0.5).toFixed(2)} ${ab(L[h].role)}${h} @${p.x.toFixed(1)},${((p.y - 40) * dir).toFixed(1)} v${Math.hypot(p.vx, p.vy).toFixed(1)}(${(p.vx).toFixed(1)},${(p.vy * dir).toFixed(1)})${p.p ? ' p' + p.p : ''} | ` + near.map(o => `${ab(L[o.i].role)}${o.i}${o.q.e ? '*' : ''}${o.q.dn ? '_' : ''} ${(o.q.x - p.x).toFixed(1)},${((o.q.y - p.y) * dir).toFixed(1)}`).join('  '))
}
await server.close()
