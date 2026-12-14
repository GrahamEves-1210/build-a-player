// 2M Drill: the watch page's snaps (watch-main.js play0) played in node, to pick seeds worth a contact sheet.
//   node scripts/final-drive/find-plays.mjs <call> <def> [seeds 60] [from 1]   → seed, result, yards, whistle time
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
globalThis.__LVDBG = !!process.env.DBG
const [call, def = 'soft', NS = '60', from = '1'] = process.argv.slice(2)
const out = []
for (let seed = +from; seed < +from + +NS; seed++) {
  const yl = +(process.env.YL ?? 60), d = D.ALL[process.env.ROT ? (seed * 7) % D.ALL.length : 0], s = E.startState(d), ballX = 26.67
  s.yl = yl; s.ytg = Math.min(10, yl); s.down = 1; s.t = 100; s.pos = 0
  s.look = def === 'blitz' ? 'blitz' : def === 'load' ? 'load' : seed % 2 ? 'shell' : 'light'
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed })
  const F = SIM.formation({ offTeam: 0, losY: 100 - yl, ballX, drive: d, men, qbName: 'Guest', look: s.look, kind: 'normal', under: call === 'qb_sneak', seed })
  const { res, anim } = LV.livePlay(F, { call, def, q: E.qbMods(null), yl, ytg: Math.min(10, yl), down: 1, mine: process.env.MINE !== '0', routeOf: process.env.MINE === '0' ? null : Object.fromEntries(men.map(m => [m.id, m.route])), tid: null, seed, t: 100 })      // (MINE=0: the call sheet's own routes)
  if (process.env.TRACE && +process.env.TRACE === seed) {
    const L = F.list, dir = F.dir, c = anim.carrier, ab = r => ({ ol: 'O', qb: 'Q', rb: 'R', wr: 'W', te: 'T', dl: 'd', lb: 'l', cb: 'c', nb: 'n', s: 's' }[r] ?? '?')
    console.log(JSON.stringify(res).slice(0, 200), 'carrier', c, 'tackler', anim.tackler)
    for (let f = 15; f < anim.frames.length; f += +(process.env.EVERY ?? 3)) {
      const fr = anim.frames[f], b = anim.ball[f], h = b.held != null ? b.held : c; if (h < 0) continue
      const p = fr[h]
      const near = fr.map((q, i) => ({ i, d: Math.hypot(q.x - p.x, q.y - p.y), q })).filter(o => o.i !== h).sort((a, b) => a.d - b.d).slice(0, 7)
      console.log(`t${(f / 30 - 0.5).toFixed(2)} ${ab(L[h].role)}${h} @${p.x.toFixed(1)},${((p.y - F.losY) * dir).toFixed(1)} v${Math.hypot(p.vx, p.vy).toFixed(1)}${p.p ? ' p' + p.p : ''} | ` + near.map(o => `${ab(L[o.i].role)}${o.i}${o.q.e ? '*' : ''}${o.q.dn ? '_' : ''} ${(o.q.x - p.x).toFixed(1)},${((o.q.y - p.y) * dir).toFixed(1)} v${Math.hypot(o.q.vx, o.q.vy).toFixed(1)}`).join('  '))
    }
  }
  if (process.env.WHO && +process.env.TRACE === seed) { const i = +process.env.WHO; for (let f = 0; f < anim.frames.length; f += 6) { const q = anim.frames[f][i]; console.log((f / 30).toFixed(2), F.list[i].role, q.x.toFixed(1), ((q.y - F.losY) * F.dir).toFixed(1), Math.hypot(q.vx, q.vy).toFixed(1)) } }
  out.push(`${res.stunt ? "ST-" + res.stunt + ":" : ""}${res.pr2 != null ? "pr" + res.pr2 + ":" : ""}${seed}:${res.kind}${res.comp ? "+" : ""}:${res.y}:${res.cov}:${(anim.T - 0.5).toFixed(1)}s${res.broke ? ":b" + res.broke : ""}${res.scrWhy ? ":" + res.scrWhy : ""}${res.kind === "pass" && !res.away ? "@" + (anim.tBall - anim.snapT).toFixed(2) + (res.how ? ":" + res.how : "") + (res.rt ? ":" + res.rt : "") : ""}`)
}
console.log(out.join('  '))
await server.close()
