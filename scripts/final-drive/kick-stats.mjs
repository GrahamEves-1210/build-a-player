// 2M Drill: what kick returns look like on the field, over many kickoffs and punts: how long the return runs (catch
// to whistle), tackles slipped, the most bodies within 2.5 yd of the returner at any moment and at the whistle + 0.9 s.
//   node scripts/final-drive/kick-stats.mjs [kickoffs 400]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const PUNT = process.env.PUNT === '1'
const KICK = await server.ssrLoadModule('/src/lib/finalDrive/kick22.js')
const N = +(process.argv[2] ?? 400), DT = SIM.DT, hyp = Math.hypot
const rows = []
for (let g = 0; g < N; g++) {
  const d = D.ALL[g % D.ALL.length], r = E.rngOf(91000 + g), s = E.startState(d)
  const k = g % 2
  s.phase = 'kick'; s.kicker = k; s.per = 4; s.t = 300
  let F, c, KE
  if (PUNT) {
    const yl = 55 + (g % 25); s.yl = yl; s.pos = 0
    F = SIM.formation({ offTeam: 0, losY: 100 - yl, ballX: 26.67, drive: d, men: PL.lineup(d), qbName: 'Guest', look: 'light', kind: 'punt', seed: g })
    KE = { ev: 'punt', team: 0, net: 36 + (g % 12), tb: false }
    c = KICK.puntPlay(F, KE, { seed: g * 13 + 5 })
  } else {
    const ev = []; E.kickoff(s, 'deep', r, ev)
    KE = ev.find(e => e.ev === 'kickoff'); if (!KE || KE.tb) continue
    F = KICK.kickFormation({ k: KE.team, drive: d })
    const t0 = performance.now(); c = KICK.kickChoreograph(F, KE, { seed: g * 13 + 5 }); (globalThis.KT ??= []).push(performance.now() - t0)
  }
  if (c.why === 'fair' || c.why === 'tb') continue
  if (c.caughtAt < 0 || c.carrier < 0) continue
  if (process.env.TRACE && +process.env.TRACE === g) {
    console.log('stop', KE.yl, 'dir', F.dir, 'caught', c.caughtAt.toFixed(2), 'T', c.T.toFixed(2), 'misses', c.misses)
    for (let f = Math.round(c.caughtAt / DT) - 30; f < Math.round(c.caughtAt / DT) + 90; f += 9) console.log((f * DT).toFixed(2), F.list.map((m, i) => m.role === 'cov' || m.role === 'blk' ? `${m.role[0]}${i}:${c.frames[f][i].y.toFixed(0)}/${c.frames[f][i].x.toFixed(0)}${c.frames[f][i].e ? 'E' : ''}` : '').join(' '))
    for (let f = Math.round(c.caughtAt / DT) - 6; f < c.frames.length; f += 6) { const q = c.frames[f][c.carrier]; const near = []; for (let i = 0; i < 22; i++) { if (i === c.carrier) continue; const p = c.frames[f][i], dd = hyp(p.x - q.x, p.y - q.y); if (dd < 6) near.push(`${F.list[i].side}${F.list[i].role}${i}${p.e ? 'E' : ''}${p.dn ? 'D' : ''}@${dd.toFixed(1)}`) } console.log((f * DT).toFixed(2), 'c', q.x.toFixed(1), q.y.toFixed(1), 'v', hyp(q.vx, q.vy).toFixed(1), near.join(' ')) }
  }
  const fT = Math.min(c.frames.length - 1, Math.round(c.T / DT))
  let mx = 0, mxF = 0
  for (let f = Math.round(c.caughtAt / DT); f <= Math.min(c.frames.length - 1, fT + 27); f++) { const q = c.frames[f][c.carrier]; let nb = 0; for (let i = 0; i < 22; i++) if (i !== c.carrier && hyp(c.frames[f][i].x - q.x, c.frames[f][i].y - q.y) < 2.5) nb++; if (nb > mx) { mx = nb; mxF = f } }
  const fP = Math.min(c.frames.length - 1, fT + 27), q = c.frames[fP][c.carrier]; let end = 0, end5 = 0
  for (let i = 0; i < 22; i++) { if (i === c.carrier) continue; const dd = hyp(c.frames[fP][i].x - q.x, c.frames[fP][i].y - q.y); if (dd < 2.5) end++; if (dd < 5) end5++ }
  const yds = Math.abs(c.frames[fT][c.carrier].y - c.frames[Math.round(c.caughtAt / DT)][c.carrier].y)
  rows.push({ g, td: c.td, dur: c.T - c.caughtAt, misses: c.misses ?? 0, mx, end, end5, yds })
}
const avg = a => (a.reduce((x, y) => x + y, 0) / (a.length || 1)).toFixed(2)
const pc = (a, n) => (100 * a / (n || 1)).toFixed(1) + '%'
const R = rows.filter(r => !r.td)
console.log(`${R.length} returns (+${rows.length - R.length} TDs): return ${avg(R.map(r => r.yds))} yd in ${avg(R.map(r => r.dur))} s (max ${Math.max(...R.map(r => r.dur)).toFixed(1)}, >7 s ${pc(R.filter(r => r.dur > 7).length, R.length)}), slipped ${avg(R.map(r => r.misses))} (3+ ${pc(R.filter(r => r.misses >= 3).length, R.length)}, max ${Math.max(...R.map(r => r.misses))})`)
console.log(`bodies within 2.5 yd: most at any moment ${avg(R.map(r => r.mx))} (6+ ${pc(R.filter(r => r.mx >= 6).length, R.length)}, max ${Math.max(...R.map(r => r.mx))}); 0.9 s after the whistle ${avg(R.map(r => r.end))}, within 5 yd ${avg(R.map(r => r.end5))} (9+ ${pc(R.filter(r => r.end5 >= 9).length, R.length)})`)
const worst = R.slice().sort((a, b) => b.dur - a.dur).slice(0, 5).map(r => `g${r.g} ${r.dur.toFixed(1)}s ${r.misses}m ${r.mx}b`)
console.log('longest:', worst.join(' · '), '| most piled:', R.slice().sort((a, b) => b.end5 - a.end5).slice(0, 5).map(r => `g${r.g} ${r.end5}`).join(' '))
{ const a = (globalThis.KT ?? []).sort((x, y) => x - y); if (a.length) console.log(`kickoff compute: median ${a[a.length >> 1].toFixed(0)} ms, 95th ${a[Math.floor(a.length * 0.95)].toFixed(0)} ms, max ${a[a.length - 1].toFixed(0)} ms`) }
await server.close()
