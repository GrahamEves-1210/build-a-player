// Deep shots, every spot: each shot call at every field position, look, target and seed, live; any throw is a crash.
//   node scripts/final-drive/deep-stress.mjs [seeds]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const N = +(process.argv[2] ?? 6)
const CALLS = ['deep_strong', 'deep_weak', 'deep_middle', 'pa_deep', 'hail_mary', 'trick_flea', 'trick_pass']
let n = 0, bad = 0; const seen = {}
for (const call of CALLS) for (let yl = 1; yl <= 99; yl += 2) for (const def of ['blitz', 'load', 'soft']) for (let g = 0; g < N; g++) {
  const d = D.ALL[(g * 13 + yl) % D.ALL.length], s = E.startState(d)
  s.yl = yl; s.ytg = Math.min(yl, 1 + (g * 3) % 15); s.down = 1 + g % 4; s.look = def === 'blitz' ? 'blitz' : def === 'load' ? 'load' : 'shell'
  const ballX = [23.58, 26.67, 29.75][g % 3]
  try {
    const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
    const tg = g % 2 ? men[g % men.length] : null
    const F = SIM.formation({ offTeam: 0, losY: 100 - yl, ballX, drive: d, men, qbName: 'Guest', look: s.look, kind: 'normal', under: false, seed: g })
    const { res, anim } = LV.livePlay(F, { call, def, q: E.qbMods(null), yl, ytg: s.ytg, down: s.down, mine: true, routeOf: Object.fromEntries(men.map(m => [m.id, m.route])), tid: tg?.id ?? null, seed: 31 * g + yl })
    if (!res || !anim || !anim.frames?.length || anim.frames.some(f => f.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y)))) throw new Error('bad output ' + JSON.stringify(res))
    n++
  } catch (e) { bad++; const k = call + ' ' + String(e.message).slice(0, 80); if (!seen[k]) { seen[k] = 1; console.log('CRASH', call, 'yl', yl, def, 'g', g, e.stack.split('\n').slice(0, 4).join(' | ')) } }
}
console.log(`${n} ok, ${bad} crashed`)
await server.close()
