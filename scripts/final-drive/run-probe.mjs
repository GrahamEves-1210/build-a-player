// 2M Drill: where the live runs die. Many run snaps (every run call x soft/load/blitz), and for each: the yards,
// when the back reached the line and how fast, who first got a hand on him (his role, whether he'd been blocked,
// how far past the line), how much the drag-down added, broken tackles.   node scripts/final-drive/run-probe.mjs [n per call x def] [calls]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const NS = +(process.argv[2] ?? 40)
const CALLS = (process.argv[3] ?? 'rb_inside_strong,rb_inside_weak,rb_middle,rb_tackle_strong,rb_tackle_weak,rb_out_strong,rb_out_weak,qb_run').split(',')
const hyp = Math.hypot, DT = SIM.DT
const B = { all: [] }
const hist = y => (y <= 0 ? 0 : y <= 3 ? 1 : y <= 6 ? 2 : y <= 9 ? 3 : y <= 19 ? 4 : 5)
const per = {}
const rows = []
for (const call of CALLS) for (const def of (process.env.DEFS ?? 'soft,load,blitz').split(',')) for (let k = 0; k < NS; k++) {
  const seed = 3000 + k * 31 + E.hashStr(call + def) % 997
  const d = D.ALL[(seed * 7) % D.ALL.length], s = E.startState(d)
  s.yl = 60; s.ytg = 10; s.down = 1; s.look = def === 'blitz' ? 'blitz' : def === 'load' ? 'load' : 'light'
  const ballX = [23.58, 26.67, 29.75][k % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed })
  const F = SIM.formation({ offTeam: 0, losY: 40, ballX, drive: d, men, qbName: 'Guest', look: s.look, kind: 'normal', under: false, seed })
  const { res, anim } = LV.livePlay(F, { call, def, q: E.qbMods(null), yl: 60, ytg: 10, down: 1, mine: k % 2 === 0, routeOf: null, seed, oob: !!process.env.OOB })
  if (res.kind !== 'run') continue
  const L = F.list, fr = anim.frames, c = anim.carrier, dir = F.dir
  const fwd = y => (y - 40) * dir
  const iT = Math.min(fr.length - 1, Math.round(anim.T / DT))
  let fTk = -1; for (let f = 0; f <= iT; f++) if (fr[f][c].p === 7) { fTk = f; break }
  let fLos = -1, vLos = 0; for (let f = 15; f <= iT; f++) if (fwd(fr[f][c].y) >= 0 && anim.ball[f].held === c) { fLos = f; vLos = hyp(fr[f][c].vx, fr[f][c].vy); break }
  const tk = anim.tackler
  let tkBlocked = false; if (tk >= 0) for (let f = 0; f <= iT; f++) if (fr[f][tk].e) { tkBlocked = true; break }
  const yAtHit = fTk >= 0 ? fwd(fr[fTk][c].y) : null
  // blocks alive when he crosses the line
  let alive = 0; if (fLos >= 0) for (let i = 0; i < 22; i++) if (L[i].side === 'd' && fr[fLos][i].e) alive++
  // defenders within 2 yards of him at the line
  let close = 0; if (fLos >= 0) for (let i = 0; i < 22; i++) if (L[i].side === 'd' && !fr[fLos][i].e && hyp(fr[fLos][i].x - fr[fLos][c].x, fr[fLos][i].y - fr[fLos][c].y) < 3) close++
  const hv = fTk >= 3 ? fr[fTk - 3][c] : null
  const tkp = tk >= 0 && fTk >= 0 ? fr[fTk][tk] : null, cp = fTk >= 0 ? fr[fTk][c] : null
  rows.push({ behindHit: tkp && cp ? (tkp.y - cp.y) * dir < -0.3 : false, ang: hv ? Math.abs(Math.atan2(hv.vx, hv.vy * dir)) * 57.3 : null, vfHit: hv ? hv.vy * dir : null, call, def, y: res.y, tLos: fLos >= 0 ? fLos * DT - 0.5 : null, vLos, tkRole: tk >= 0 ? L[tk].role : '-', tkBlocked, yAtHit, drag: yAtHit != null ? res.y - yAtHit : null, tHit: fTk >= 0 ? fTk * DT - 0.5 : null, broke: res.broke ?? 0, alive, close, out: anim.tag, endSl: Math.min(fr[iT][c].x, 53.33 - fr[iT][c].x) })
}
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-')
const avg = (xs) => xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2) : '-'
const by = (key) => { const g = {}; for (const r of rows) (g[r[key]] ??= []).push(r); return g }
const summ = (name, rs) => { const h = [0, 0, 0, 0, 0, 0]; rs.forEach(r => h[hist(r.y)]++); console.log(`${name.padEnd(18)} n${String(rs.length).padStart(4)}  ypc ${avg(rs.map(r => r.y))}  ` + h.map(v => pct(v, rs.length).padStart(6)).join(' ') + `  tLos ${avg(rs.filter(r => r.tLos != null).map(r => r.tLos))} vLos ${avg(rs.map(r => r.vLos))} hitAt ${avg(rs.filter(r => r.yAtHit != null).map(r => r.yAtHit))} drag ${avg(rs.filter(r => r.drag != null).map(r => r.drag))} tHit ${avg(rs.filter(r => r.tHit != null).map(r => r.tHit))} alive ${avg(rs.map(r => r.alive))} close ${avg(rs.map(r => r.close))} brk ${avg(rs.map(r => r.broke))} angHit ${avg(rs.filter(r => r.ang != null).map(r => r.ang))} vfHit ${avg(rs.filter(r => r.vfHit != null).map(r => r.vfHit))}`) }
console.log('                          ypc   <=0    1-3    4-6    7-9  10-19    20+')
summ('ALL', rows)
for (const [k, v] of Object.entries(by('call'))) summ(k, v)
for (const [k, v] of Object.entries(by('def'))) summ(k, v)
console.log('end: ' + JSON.stringify(rows.reduce((a, r) => (a[r.out] = (a[r.out] || 0) + 1, a), {})) + ' · ends within 5 yd of the sideline ' + pct(rows.filter(r => r.endSl < 5).length, rows.length))
console.log('\ntackler role (share · avg yards · was blocked first)')
for (const [k, v] of Object.entries(by('tkRole'))) console.log(`  ${k.padEnd(4)} ${pct(v.length, rows.length).padStart(6)}  y ${avg(v.map(r => r.y))}  blocked ${pct(v.filter(r => r.tkBlocked).length, v.length)}  hitAt ${avg(v.filter(r => r.yAtHit != null).map(r => r.yAtHit))}`)
const s13 = rows.filter(r => r.y >= 1 && r.y <= 3)
console.log('\n1-3 yd runs: hit at', avg(s13.filter(r => r.yAtHit != null).map(r => r.yAtHit)), 'drag', avg(s13.filter(r => r.drag != null).map(r => r.drag)), 'tHit', avg(s13.filter(r => r.tHit != null).map(r => r.tHit)), 'tackler roles', JSON.stringify(Object.fromEntries(Object.entries(s13.reduce((a, r) => (a[r.tkRole] = (a[r.tkRole] || 0) + 1, a), {})))))
const hh = {}; for (const r of rows) if (r.yAtHit != null) { const b = Math.floor(r.yAtHit); hh[b] = (hh[b] || 0) + 1 }
console.log('first contact yard (where the tackle that ended it began):', Object.keys(hh).sort((a, b) => a - b).map(k => `${k}:${hh[k]}`).join(' '))
const big = rows.filter(r => r.y >= 10)
console.log('10+ runs', big.length, 'tackler roles', JSON.stringify(big.reduce((a, r) => (a[r.tkRole] = (a[r.tkRole] || 0) + 1, a), {})), 'hit at', avg(big.filter(r => r.yAtHit != null).map(r => r.yAtHit)), 'behind share', pct(big.filter(r => r.behindHit).length, big.length), 'y', big.map(r => r.y).sort((a, b) => a - b).join(','))
const dh = {}; for (const r of rows) if (r.drag != null) { const b = Math.max(-1, Math.min(6, Math.round(r.drag))); dh[b] = (dh[b] || 0) + 1 }
console.log('yards after first contact:', Object.keys(dh).sort((a, b) => a - b).map(k => `${k}:${pct(dh[k], rows.length)}`).join(' '))
await server.close()
