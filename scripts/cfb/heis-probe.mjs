// Heisman and the defense's awards against a spun build: node scripts/cfb/heis-probe.mjs [pos] [sub] [team] [n] [grade]
import { loadCFB } from './load.mjs'
const [pos = 'dl', sub = 'edge', team = 'OSU', n = 60, grade = 10] = process.argv.slice(2)
const { vite, sim } = await loadCFB()
try {
  const types = sim.CFB_TYPES_BY_POS[pos]
  const b = Object.fromEntries(types.map(t => [t, { type: t, val: +grade, qbFull: 'Check', team: 'X', ...(t === 'size' ? { subpos: sub === '-' ? undefined : sub } : {}) }]))
  let heis = 0, heisNoDef = 0, fin = 0, finNoDef = 0, defWin = 0, worse = 0, lost = 0, ex = []
  const winPos = {}
  for (let i = 0; i < +n; i++) {
    const r = sim.runCFBSimulation(b, null, team, pos, `hp${pos}${sub}${grade}-${i}`)
    const A = r.cfb.awards, H = A.heisman
    winPos[H.winner?.pos] = (winPos[H.winner?.pos] ?? 0) + 1
    if (['EDGE', 'DT', 'CB', 'S', 'LB'].includes(H.winner?.pos)) defWin++
    const def = A.bednarik.userWon || A.nagurski.userWon
    if (H.userWon) { heis++; if (!def) heisNoDef++ }
    if (H.userFinalist) { fin++; if (!def) finNoDef++ }
    if (pos === 'qb' && !H.userWon) {
      lost++
      const me = H.ballot.find(x => x.isUser), w = H.winner
      if (me && w?.pos === 'QB') {
        const s = me.stats, t = w.stats
        const td = x => x.seasonTDs + x.seasonRushTDs, yd = x => x.seasonPassYds + Math.max(0, x.seasonRushYds)
        if (process.env.ALL || (td(s) >= td(t) && s.seasonINTs <= t.seasonINTs && yd(s) >= yd(t) && (td(s) > td(t) || s.seasonINTs < t.seasonINTs))) { worse++; if (ex.length < 25) ex.push(`#${H.userPlace} ${me.line} (${me.team} ${r.wins}-${r.losses}) behind ${w.name} ${w.team}: ${w.line} | pts ${me.pts} vs ${w.pts}`) }
      }
    }
  }
  console.log(`${pos}/${sub} grade ${grade} at ${team}, ${n} seasons: Heisman ${heis} (no Bednarik/Nagurski ${heisNoDef}), finalist ${fin} (no Bednarik/Nagurski ${finNoDef}); Heisman winners by spot ${JSON.stringify(winPos)}`)
  if (pos === 'qb') { console.log(`lost the Heisman ${lost}, to a QB with fewer TD, more INT and fewer yards: ${worse}`); for (const e of ex) console.log('  ', e) }
} finally { await vite.close() }
