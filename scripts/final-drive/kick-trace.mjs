// 2M Drill: one kickoff from kick-check's list, traced around the ball (the returner, the men near him).
//   node scripts/final-drive/kick-trace.mjs <kickoff index g> [every n frames]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const KICK = await server.ssrLoadModule('/src/lib/finalDrive/kick22.js')
const g = +(process.argv[2] ?? 0), every = +(process.argv[3] ?? 6)
const d = D.ALL[g % D.ALL.length], r = E.rngOf(91000 + g)
const s = E.startState(d)
const k = g % 2, safety = g % 7 === 3, onside = !safety && g % 5 === 1
s.phase = 'kick'; s.kicker = k; s.safetyKick = safety; s.per = 4; s.t = 300
if (onside) s.score = k === 0 ? [10, 17] : [17, 10]
const ev = []
E.kickoff(s, onside ? 'onside' : 'deep', r, ev)
const KE = ev.find(e => e.ev === 'kickoff' || e.ev === 'onside')
const F = KICK.kickFormation({ k: KE.team, drive: d, safety: !!KE.safety, onside: KE.ev === 'onside' })
const c = KICK.kickChoreograph(F, KE, { seed: g * 13 + 5 })
console.log(JSON.stringify(KE), 'spot', s.pos === 0 ? 100 - s.yl : s.yl, 'tag', c.tag, 'why', c.why, 'T', c.T.toFixed(2), 'carrier', c.carrier, 'tackler', c.tackler, 'misses', c.misses, 'late', c.late)
const L = F.list
for (let f = 0; f < c.frames.length; f += every) {
  const fr = c.frames[f], b = c.ball[f], h = c.carrier >= 0 ? fr[c.carrier] : null
  const near = h ? fr.map((q, i) => ({ i, q, d: Math.hypot(q.x - h.x, q.y - h.y) })).filter(o => o.i !== c.carrier).sort((a, b) => a.d - b.d).slice(0, 5) : []
  console.log(`t${(f / 30).toFixed(2)} ball ${b.x.toFixed(1)},${b.y.toFixed(1)} h${b.h.toFixed(1)}${b.held != null ? ' held' + b.held : b.air ? ' air' : ''} | ret ${h ? h.x.toFixed(1) + ',' + h.y.toFixed(1) + (h.dn ? '_' : '') + ' p' + h.p : ''} | ` + near.map(o => `${L[o.i].side}${L[o.i].role}${o.i}${o.q.e ? '*' : ''}${o.q.dn ? '_' : ''} ${o.d.toFixed(1)}`).join('  '))
}
await server.close()
