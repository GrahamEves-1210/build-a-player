// 2M Drill (pass 15 diag): team 0's first drive, rolled vs live: how it ends, the snaps it gets, the clock each snap
// takes (before the snap / the play itself), and how plays end (in bounds, out, incomplete, sack).
//   node scripts/final-drive/clock-probe.mjs [games 1500]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
if (process.env.TUNE) globalThis.__TUNE = JSON.parse(process.env.TUNE)
const NG = +(process.argv[2] ?? 1500), qAvg = E.qbMods(null)
const f1 = x => x.toFixed(1), pc = (a, b) => (100 * a / Math.max(1, b)).toFixed(1) + '%'
function run(live) {
  const LG = {}, DN = {}, BD = {}, S = { oobAsk: [0, 0, 0], oobNo: [0, 0], W: 0, snaps: 0, pre: 0, dur: 0, ends: {}, k: {}, y: 0, ydrop: 0, drop: 0 }
  const kinds = {}
  for (let g = 0; g < NG; g++) {
    const d = D.ALL[(g * 7) % D.ALL.length], r = E.rngOf(50000 + g), s = E.startState(d)
    const men = PL.lineup(d)
    const roll = live ? LV.liveRoller({ formOf: (act, st) => SIM.formation({ offTeam: st.pos, losY: st.pos === 0 ? 100 - st.yl : st.yl, ballX: 26.67, drive: d, men: process.env.RAW || st.pos !== 0 ? men : PL.withConcept(men, st, { ballX: 26.67, seed: E.hashStr(`${d.id}|${st.snaps}|${st.look}`) }), qbName: 'Guest', look: st.look || 'light', kind: 'normal', under: act.call === 'qb_sneak', seed: st.snaps }), seedOf: (act, st, df) => E.hashStr(`${d.id}|${st.snaps}|${st.t}|${act.call}|${df}`) }) : null
    const wrap = live ? roll : null
    let first = true, lastP = null
    const hook = (act, st, df, q) => { const p = wrap ? wrap(act, st, df, q) : E.rollPlay(act.call, st, df, q, r, !!act.oob, act.route || null); lastP = p; return p }
    for (let i = 0; i < 400 && !s.over; i++) {
      E.autoAdvance(s, r, null)
      const need = E.needs(s)
      if (!need) break
      if (need === 'offense') {
        G.setupSnap(s, r)
        const dn0 = s.down, ytg0 = s.ytg, s0def = s.def, t0 = s.t, sc0 = s.score[0], yl0 = s.yl, run0 = s.run
        const pol = E.offensePolicy(s, r)
        lastP = null
        // (rolled: rollPlay through the same hook so r is drawn the same way the engine would)
        E.snap(s, pol, s.def, r, qAvg, null, hook)
        if (first) {
          S.snaps++; S.dur += lastP?.dur ?? 0; S.pre += Math.max(0, t0 - s.t - (lastP ? Math.min(t0, lastP.dur ?? 0) : 0))
          const kk = lastP ? (lastP.kind === 'pass' ? (lastP.away ? 'away' : lastP.comp ? (lastP.oob ? 'comp-oob' : 'comp-in') : 'inc') : lastP.kind + (lastP.oob ? '-oob' : '')) : pol.call
          const K = (kinds[kk] ??= { n: 0, dur: 0, y: 0 }); K.n++; K.dur += lastP?.dur ?? 0; K.y += lastP?.y ?? 0
          if (s.pos === 0 && s.phase === 'play') S.y += yl0 - s.yl
          if (lastP && dn0 >= 3) { const band = ytg0 <= 2 ? 's' : ytg0 <= 6 ? 'm' : 'l', fam = E.CALL[pol.call]?.fam === 'run' ? 'R' : 'P', key = `${dn0}${band}${fam}`, e = (DN[key] ??= [0, 0]); e[0]++; if ((s.pos === 0 && s.phase === 'play' && s.down === 1) || s.score[0] > sc0) e[1]++ }
          if (lastP && dn0 >= 3 && ytg0 > 6 && E.CALL[pol.call]?.fam !== 'run') { const k = lastP.kind === 'pass' ? (lastP.away ? 'away' : lastP.comp ? (lastP.y >= ytg0 ? 'conv' : 'short') : 'inc:' + (lastP.why ?? '?')) : lastP.kind; const kk = `${dn0}:${k}`; LG[kk] = (LG[kk] || 0) + 1; if (lastP.kind === 'pass' && !lastP.away) { const h = `${dn0}how:${lastP.how ?? '?'}:${lastP.comp ? (lastP.y >= ytg0 ? 'C' : 'S') : 'I'}`; LG[h] = (LG[h] || 0) + 1 } }
          if (lastP) { const fam = lastP.kind === 'run' ? 'run' : lastP.kind === 'pass' || lastP.kind === 'int' ? 'pass' : lastP.kind; const e = ((BD[s0def] ??= {})[fam] ??= { n: 0, c: 0, y: 0 }); e.n++; if (lastP.comp) e.c++; if (lastP.kind !== 'int') e.y += Math.min(lastP.y ?? 0, yl0) }
          if (lastP && (lastP.kind === 'run' || lastP.kind === 'scramble' || (lastP.kind === 'pass' && lastP.comp)) && !lastP.fum && lastP.y < yl0) { if (pol.oob) { S.oobAsk[0]++; if (lastP.oob) S.oobAsk[1]++; S.oobAsk[2] += lastP.y } else { S.oobNo[0]++; if (lastP.oob) S.oobNo[1]++ } }
          void run0
          if (s.pos !== 0 || s.over || s.phase !== 'play') {
            first = false
            const end = s.score[0] - sc0 >= 6 ? 'TD' : s.score[0] - sc0 === 3 ? 'FG' : s.over || s.t <= 0 ? 'clock' : pol.call === 'fg' ? 'FG miss' : pol.call === 'punt' ? 'punt' : lastP?.kind === 'int' ? 'int' : lastP?.fum ? 'fumble' : s.pos !== 0 ? 'downs' : 'other(' + s.phase + ')'
            S.ends[end] = (S.ends[end] || 0) + 1
          }
        }
      } else if (need === 'defense') { E.snap(s, E.offensePolicy(s, r), E.defensePolicy(s, r), r, E.AVG_QB, null, roll) }
      else if (need === 'try') E.doTry(s, E.cpuTry(s, 0), r, null)
      else if (need === 'kick') E.kickoff(s, E.cpuKick(s, 0), r, null)
    }
    if (s.result === 'W') S.W++
  }
  console.log(`${live ? 'LIVE  ' : 'ROLLED'} win ${pc(S.W, NG)} · first drive: snaps ${f1(S.snaps / NG)} · play secs ${f1(S.dur / S.snaps)} · pre-snap secs ${f1(S.pre / S.snaps)} · yds/snap ${(S.y / S.snaps).toFixed(2)}`)
  console.log(`   gains with the sideline called: ${S.oobAsk[0]} out ${pc(S.oobAsk[1], S.oobAsk[0])} (${f1(S.oobAsk[2] / Math.max(1, S.oobAsk[0]))} y) · not called: ${S.oobNo[0]} out ${pc(S.oobNo[1], S.oobNo[0])}`)
  console.log('   by def: ' + Object.entries(BD).map(([d, o]) => d + ' ' + Object.entries(o).map(([k, e]) => `${k} ${e.n} ${k === 'pass' ? pc(e.c, e.n) + ' ' : ''}${(e.y / e.n).toFixed(2)}y`).join(', ')).join(' | '))
  console.log('   3rd/4th conv (down,s<=2 m<=6 l,Run/Pass): ' + Object.entries(DN).sort().map(([k, [n, c]]) => `${k} ${c}/${n} ${pc(c, n)}`).join(' · '))
  console.log('   3rd/4th & 7+: ' + Object.entries(LG).sort().map(([k, v]) => `${k} ${v}`).join(' · '))
  console.log('   ends ' + Object.entries(S.ends).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v, NG)}`).join(' · '))
  console.log('   plays ' + Object.entries(kinds).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `${k} ${pc(v.n, S.snaps)} (${f1(v.dur / v.n)}s, ${f1(v.y / v.n)}y)`).join(' · '))
}
if (!process.env.LIVEONLY) run(false); run(true)
process.exit(0)
