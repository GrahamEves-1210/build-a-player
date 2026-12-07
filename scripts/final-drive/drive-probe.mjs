// 2M Drill: the first drive from a starting band, played rolled and live, and how each ends (touchdown, field goal,
// missed kick, punt, downs, pick, fumble, clock) with the snaps it took and what they gained.
//   node scripts/final-drive/drive-probe.mjs [games 400] [band: own25 | own26-40 | mid | their40]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const NG = +(process.argv[2] ?? 400), band = process.argv[3] ?? 'mid'
const inBand = yl => band === 'own25' ? yl >= 75 : band === 'own26-40' ? yl >= 60 && yl < 75 : band === 'mid' ? yl >= 40 && yl < 60 : yl < 40
const qAvg = E.qbMods(null)
function run(live) {
  const T = { conv: {}, n: 0, end: {}, snaps: 0, kinds: {}, y: {}, start: 0, t0: 0, tEnd: 0, firstDowns: 0 }
  for (let g = 0; g < NG; g++) {
    const d = D.ALL[(g * 7) % D.ALL.length]
    if (!inBand(d.yl)) continue
    const r = E.rngOf(50000 + g), s = E.startState(d)
    const men = PL.lineup(d)
    const roll = live ? LV.liveRoller({
      formOf: (act, st) => SIM.formation({ offTeam: st.pos, losY: st.pos === 0 ? 100 - st.yl : st.yl, ballX: 26.67, drive: d, men: st.pos === 0 ? PL.withConcept(men, st, { ballX: 26.67, seed: E.hashStr(`${d.id}|${st.snaps}|${st.look}`) }) : men, qbName: 'Guest', look: st.look || 'light', kind: 'normal', under: act.call === 'qb_sneak', seed: st.snaps }),
      seedOf: (act, st, df) => E.hashStr(`${d.id}|${st.snaps}|${st.t}|${act.call}|${df}`),
    }) : null
    T.n++; T.start += d.yl; T.t0 += s.t
    let why = 'clock'
    for (let i = 0; i < 200 && !s.over; i++) {
      E.autoAdvance(s, r, null)
      if (E.needs(s) !== 'offense') { why = s.over ? 'clock' : 'other:' + E.needs(s); break }
      G.setupSnap(s, r)
      const ev = []
      const act = E.offensePolicy(s, r)
      const dn = s.down, tg = s.ytg
      E.snap(s, act, s.def, r, qAvg, ev, roll)
      T.snaps++
      const P = ev.find(e => e.ev === 'play')
      if (P && dn >= 3 && E.CALL[act.call]) { const kk = `${dn}th ${tg <= 2 ? '1-2' : tg <= 5 ? '3-5' : '6+'} ${E.CALL[act.call].fam}`; const c = (T.conv[kk] ??= [0, 0]); c[0]++; if (P.first || P.td || (P.y ?? 0) >= tg) c[1]++ }
      if (P) { const k = P.kind === 'pass' ? (P.comp ? 'pass-c' : 'pass-i') : P.kind; T.kinds[k] = (T.kinds[k] || 0) + 1; T.y[k] = (T.y[k] || 0) + (P.y || 0); if (P.first) T.firstDowns++ }
      const sc = ev.find(e => e.ev === 'score' && e.team === 0)
      if (sc) { why = sc.pts >= 6 ? 'TD' : 'FG'; break }
      if (ev.some(e => e.ev === 'fg' && !e.good)) { why = 'FG missed'; break }
      if (ev.some(e => e.ev === 'punt')) { why = 'punt'; break }
      if (ev.some(e => e.ev === 'downs')) { why = 'downs'; break }
      if (P?.kind === 'int') { why = 'int'; break }
      if (P?.fumble) { why = 'fumble'; break }
      if (s.pos !== 0) { why = 'other turnover'; break }
      if (s.over || s.phase !== 'play') { why = s.over ? 'clock' : 'phase ' + s.phase; break }
    }
    T.tEnd += s.t
    T.end[why] = (T.end[why] || 0) + 1
  }
  return T
}
for (const live of [false, true]) {
  const T = run(live)
  console.log(`\n${live ? 'LIVE' : 'ROLLED'}  ${T.n} drives from ${band} (avg start ${(T.start / T.n).toFixed(1)} to go, ${(T.t0 / T.n).toFixed(0)} s left) · ${(T.snaps / T.n).toFixed(1)} snaps a drive · first downs ${(T.firstDowns / T.n).toFixed(2)} · clock used ${((T.t0 - T.tEnd) / T.n).toFixed(0)} s`)
  console.log('  ends: ' + Object.entries(T.end).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / T.n).toFixed(1)}%`).join(' · '))
  console.log('  3rd/4th: ' + Object.entries(T.conv).sort().map(([k, [a, b]]) => `${k} ${b}/${a}`).join(' · '))
  console.log('  plays: ' + Object.entries(T.kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v} (${(T.y[k] / v).toFixed(1)} y)`).join(' · '))
}
await server.close()
