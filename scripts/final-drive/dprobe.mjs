// diag: drive-probe with per-play breakdowns (live vs rolled); team 0 reads its own concept (pass 8's dprobe)
//   node scripts/final-drive/dprobe.mjs [games 3000] [band mid]
const { createServer } = await import(process.cwd() + '/node_modules/vite/dist/node/index.js')
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
for (const k of ['LAM', 'HELD', 'TUNE']) if (process.env[k]) globalThis['__' + k] = k === 'TUNE' ? JSON.parse(process.env[k]) : +process.env[k]
const NG = +(process.argv[2] ?? 4000), band = process.argv[3] ?? 'mid', only = process.argv[4]
const inBand = yl => band === 'own25' ? yl >= 75 : band === 'own26-40' ? yl >= 60 && yl < 75 : band === 'mid' ? yl >= 40 && yl < 60 : yl < 40
const qAvg = E.qbMods(null)
globalThis.__QB = true; globalThis.__SLX = !!process.env.SLX
function run(live) {
  const T = { n: 0, end: {}, k: {} }
  const add = (k, v = 1) => { T.k[k] = (T.k[k] || 0) + v }
  for (let g = 0; g < NG; g++) {
    const d = D.ALL[(g * 7) % D.ALL.length]
    if (!inBand(d.yl)) continue
    const r = E.rngOf(50000 + g), s = E.startState(d)
    const men = PL.lineup(d)
    const roll = live ? LV.liveRoller({
      formOf: (act, st) => SIM.formation({ offTeam: st.pos, losY: st.pos === 0 ? 100 - st.yl : st.yl, ballX: 26.67, drive: d, men: st.pos === 0 && !process.env.NOCON ? PL.withConcept(men, st, { ballX: 26.67, seed: E.hashStr(`${d.id}|${st.snaps}|${st.look}`) }) : men, qbName: 'Guest', look: st.look || 'light', kind: 'normal', under: act.call === 'qb_sneak', seed: st.snaps }),
      seedOf: (act, st, df) => E.hashStr(`${d.id}|${st.snaps}|${st.t}|${act.call}|${df}`),
    }) : null
    T.n++
    let why = 'clock', best = 999, tdY = null
    for (let i = 0; i < 200 && !s.over; i++) {
      E.autoAdvance(s, r, null)
      if (E.needs(s) !== 'offense') break
      G.setupSnap(s, r)
      const ev = []
      const act = E.offensePolicy(s, r)
      const t0 = s.t, run0 = s.run, def = s.def, dn0 = s.down, ytg0 = s.ytg
      E.snap(s, act, s.def, r, qAvg, ev, roll)
      const P = ev.find(e => e.ev === 'play')
      if (s.pos === 0 && s.phase === 'play') best = Math.min(best, s.yl)
      if (P?.td) tdY = P.y
      const fam = E.CALL[act.call]?.fam ?? act.call
      if (P) {
        const k = P.kind === 'pass' ? (P.comp ? 'comp' : 'inc') : P.kind
        add(`n:${k}`); add(`y:${k}`, P.y || 0)
        add(`dur:${k}`, live ? (roll.last.res?.dur ?? 0) : 0)
        if (act.oob) { add('oobAsk'); add(`oobAsk:${k}`); if (P.oob) add(`oobGot:${k}`) }
        if (P.oob) add(`oob:${k}`)
        if (['comp','inc','int','sack','scramble'].includes(k)) { add(`dd:${def}:n`); add(`dd:${def}:y`, P.y || 0); if (k === 'comp') { add(`dd:${def}:c`); add(`dd:${def}:cy`, P.y || 0) } }
        if (k === 'run') { add(`rd:${def}:n`); add(`rd:${def}:y`, P.y || 0)
          if (live) { const A = roll.last.anim, f1 = Math.min(A.frames.length - 1, Math.round(A.T * 30)), x = A.frames[f1][A.carrier].x, sl = Math.min(x, 53.33 - x), b = sl < 2 ? 'a<2' : sl < 5 ? 'b<5' : sl < 10 ? 'c<10' : 'd>10'; add(`rsl:${b}`); if (P.oob) add(`rsl:${b}:oob`); if (act.oob) { add(`rslA:${b}`); if (P.oob) add(`rslA:${b}:oob`); const rc = E.CALL[act.call]?.cls ?? act.call; add(`rslC:${rc}:${b}`); if (P.oob) add(`rslC:${rc}:${b}:oob`) } } }
        if (act.oob && k === 'comp') { const lc = P.loc === 'middle' ? 'mid' : 'side'; add(`oobl:${lc}`); if (P.oob) add(`oobl:${lc}:got`); add(`oobly:${lc}`, P.y || 0)
          if (live) { const A = roll.last.anim, c = A.carrier, x = A.frames[Math.round(A.caughtAt * 30)]?.[c]?.x ?? 26; const sl = Math.min(x, 53.33 - x), b = sl < 4 ? 'a<4' : sl < 8 ? 'b<8' : sl < 12 ? 'c<12' : sl < 17 ? 'd<17' : 'e>17'; add(`csl:${b}`); if (P.oob) add(`csl:${b}:oob`); add(`csly:${b}`, P.y || 0); if (b === 'a<4' && !P.oob && (T.oex2 ??= []).length < 12) { const f0 = Math.round(A.caughtAt * 30), f1 = Math.min(A.frames.length - 1, Math.round(A.T * 30)), path = []; for (let f = f0; f <= f1; f += 4) path.push(A.frames[f][c].x.toFixed(1) + '/' + ((A.frames[f][c].y - roll.last.F.losY) * roll.last.F.dir).toFixed(0)); T.oex2.push(`${roll.last.res.rt} y${P.y} ${A.tag} T-c ${(A.T - A.caughtAt).toFixed(2)} tackler ${A.tackler} ${path.join(' ')}`) } }
          if (live && lc === 'side' && !P.oob && (T.oex ??= []).length < 0) { const A = roll.last.anim, c = A.carrier, f0 = Math.round(A.caughtAt * 30), f1 = Math.min(A.frames.length - 1, Math.round(A.T * 30)); const path = []; for (let f = f0; f <= f1; f += 6) path.push(A.frames[f][c].x.toFixed(1)); T.oex.push(`${roll.last.res.rt} y${P.y} catch x ${path[0]} -> ${path.slice(1).join(' ')} T-catch ${(A.T - A.caughtAt).toFixed(2)} ${A.tag}`) } }
        if (live && k === 'inc') { const R = roll.last.res; add(`incwhy:${E.CALL[act.call]?.cls}:${R.why ?? '?'}`); if (R.rk != null) add(`incrk:${R.rk}`) }
        if (live && ['comp','inc','int'].includes(k) && roll.last.res.missD != null) { const R = roll.last.res; const b = R.missD < 0.6 ? 'a<0.6' : R.missD < 1.2 ? 'b<1.2' : R.missD < 1.8 ? 'c<1.8' : 'd>1.8'; add(`miss:${b}:${k}`); if (b === 'd>1.8' && R.missRt === (process.env.RT ?? 'dig') && (T.ex ??= []).length < 8) T.ex.push(R.missInfo); add(`missrt:${R.missRt}:${b}`); add(`missrtn:${R.missRt}`); if (R.missP) add(`missP:${b}`) }
        if (live && ['comp','inc','int'].includes(k) && roll.last.res.winM != null && !roll.last.res.away) { const R = roll.last.res; const b = R.winM < -0.2 ? 'a<-.2' : R.winM < 0 ? 'b<0' : R.winM < 0.15 ? 'c<.15' : R.winM < 0.35 ? 'd<.35' : R.winM < 0.7 ? 'e<.7' : 'f>=.7'; add(`win:${b}:${k}`); add(`winy:${b}`, P.y || 0) }
        if (live && ['comp','inc','int'].includes(k) && roll.last.res.rt && !roll.last.res.away) { const R = roll.last.res, cc = E.CALL[act.call]?.cls; add(`trt:${cc}:${R.rt}`); if (['go', 'seam', 'post', 'corner'].includes(R.rt)) add(`trh:${cc}:${(R.how ?? '?').replace(/read\d/, 'read')}`); if (k !== 'comp') add(`trtw:${R.rt}:${k === 'int' ? 'int' : R.why}:${R.tp ? 'press' : 'clean'}`); if (k === 'comp') { add(`trtc:${cc}:${R.rt}`); add(`trty:${cc}:${R.rt}`, P.y || 0) } add(`tp:${cc}:${R.tp ? 1 : 0}`); if (k === 'comp') add(`tpc:${cc}:${R.tp ? 1 : 0}`) }
        if (live && k === 'comp') { const R = roll.last.res; if (R.rk != null) add(`comprk:${R.rk}`) }
        { const cc = E.CALL[act.call]?.cls; if (['comp','inc','int','sack','scramble'].includes(k) && cc) { add(`cc:${cc}:n`); add(`cc:${cc}:y`, P.y || 0); if (k === 'comp') { add(`cc:${cc}:c`); add(`cl:${P.cls}:n`); add(`cl:${P.cls}:y`, P.y || 0); add(`cl:${P.cls}:air`, P.air || 0) } } }
        if (P.fumble) add(`fum:${k}`)
        if (dn0 >= 3 && ytg0 >= 6 && ['comp','inc','int','sack','scramble'].includes(k)) { add(`L:${k}`); if (k === 'comp' || k === 'scramble') { add(`L:${k}:${(P.y||0) >= ytg0 ? 'conv' : 'short'}`); if (live && k === 'comp' && (P.y||0) < ytg0) add(`Lsh:${(roll.last.res.how ?? '?').replace(/read\d/, 'read')}`); if (live && (k === 'comp' || k === 'inc' || k === 'int')) add(`Lhow:${(roll.last.res.how ?? '?').replace(/read\d/, 'read')}`); if (k === 'comp') { add('L:air', P.air || 0); add('L:y', P.y || 0); add(`L:compair:${(P.air||0) >= ytg0 ? 'past' : 'short'}`) } } if (live && ['comp','inc','int'].includes(k) && roll.last.res.rt) add(`L:rt:${roll.last.res.rt}:${k}`); if (k === 'inc' && live) add(`L:why:${roll.last.res.why}`) }
        if (P.kind === 'sack') { add(`sack:def:${def}`); if (P.esc) add('sack:esc'); add(`sack:cls:${E.CALL[act.call]?.cls}`); add(`sack:cls:${E.CALL[act.call]?.cls}:${P.esc ? 'esc' : 'pocket'}`) }
        if (['comp','inc','sack','scramble','int'].includes(k)) { add('drop'); add(`drop:def:${def}`); add(`drop:cls:${E.CALL[act.call]?.cls}`); if (P.press) add('press') }
        if (P.away) { add('away'); if (live) add(`awwhy:${roll.last.res.awayK}`) }
        add(`call:${act.call}`)
        if (live && P.kind === 'sack') { const A = roll.last.anim, R = roll.last.res; (T.sk ??= []).push([+(A.T - A.snapT).toFixed(1), R.scrAt ?? -1, P.y, !!R.press, act.call, R.cov]) }
        if (live && P.kind === 'scramble') { const A = roll.last.anim, R = roll.last.res; (T.sc ??= []).push([+(A.T - A.snapT).toFixed(1), R.scrAt ?? -1, P.y, act.call]) }
        if (live && roll.last.res?.scrWhy) { const w = roll.last.res.scrWhy; add(`why:${w}:${k}`); add(`whyY:${w}:${k}`, P.y || 0) }
        if (live && ['comp','inc','int'].includes(k) && !P.away) { const A = roll.last.anim; add('ttt', A.tBall - A.snapT); add('tttN') }
      }
      add(`tempo:${act.tempo ?? 'none'}`)
      add('clock', t0 - s.t)
      const sc = ev.find(e => e.ev === 'score' && e.team === 0)
      if (sc) { why = sc.pts >= 6 ? 'TD' : 'FG'; break }
      if (ev.some(e => e.ev === 'fg' && !e.good)) { why = 'FGx'; break }
      if (ev.some(e => e.ev === 'punt')) { why = 'punt'; break }
      if (ev.some(e => e.ev === 'downs')) { why = 'downs'; break }
      if (P?.kind === 'int') { why = 'int'; break }
      if (P?.fumble) { why = 'fumble'; break }
      if (s.pos !== 0 || s.over || s.phase !== 'play') break
    }
    T.end[why] = (T.end[why] || 0) + 1
    const zb = best <= 10 ? 'z<=10' : best <= 20 ? 'z<=20' : best <= 35 ? 'z<=35' : 'z>35'
    T.zone ??= {}; (T.zone[zb] ??= {}); T.zone[zb][why] = (T.zone[zb][why] || 0) + 1
    if (why === 'TD') { const b = tdY >= 30 ? 'td30+' : tdY >= 15 ? 'td15-29' : tdY >= 5 ? 'td5-14' : 'td<5'; T.tdy ??= {}; T.tdy[b] = (T.tdy[b] || 0) + 1 }
  }
  return T
}
for (const live of only ? [only === 'live'] : [false, true]) {
  const T = run(live), K = T.k
  console.log(`\n${live ? 'LIVE' : 'ROLLED'} ${T.n} · ` + Object.entries(T.end).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / T.n).toFixed(1)}%`).join(' · '))
  console.log('  closest reached: ' + Object.entries(T.zone).sort().map(([z, o]) => { const n = Object.values(o).reduce((a, b) => a + b, 0); return `${z} ${n}: ` + Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' ') }).join(' | '))
  console.log('  TD play length: ' + JSON.stringify(T.tdy))
  const ks = ['run', 'comp', 'inc', 'sack', 'scramble', 'int', 'spike', 'kneel']
  console.log('  kinds: ' + ks.map(k => `${k} ${K['n:' + k] || 0} (${((K['y:' + k] || 0) / (K['n:' + k] || 1)).toFixed(1)}y, ${((K['dur:' + k] || 0) / (K['n:' + k] || 1)).toFixed(1)}s, oob ${K['oob:' + k] || 0}, fum ${K['fum:' + k] || 0})`).join(' · '))
  console.log(`  dropbacks ${K.drop} · sack ${(100 * (K['n:sack'] || 0) / K.drop).toFixed(1)}% · scr ${(100 * (K['n:scramble'] || 0) / K.drop).toFixed(1)}% · press ${(100 * (K.press || 0) / K.drop).toFixed(1)}% · away ${K.away || 0} · sack esc ${K['sack:esc'] || 0}`)
  console.log('  sack by def: ' + ['soft', 'load', 'blitz'].map(d => `${d} ${K['sack:def:' + d] || 0}/${K['drop:def:' + d] || 0}`).join(' · ') + ' · by cls: ' + ['quick', 'mid', 'deep', 'screen'].map(c => `${c} ${K['sack:cls:' + c] || 0}(${K['sack:cls:' + c + ':esc'] || 0} esc)/${K['drop:cls:' + c] || 0}`).join(' · '))
  console.log(`  oob asked ${K.oobAsk || 0}: ` + ks.map(k => `${k} ${K['oobGot:' + k] || 0}/${K['oobAsk:' + k] || 0}`).join(' · '))
  console.log('  oob-asked comps by loc: ' + ['side', 'mid'].map(l => `${l} ${K[`oobl:${l}:got`] || 0}/${K['oobl:' + l] || 0} (${((K['oobly:' + l] || 0) / (K['oobl:' + l] || 1)).toFixed(1)}y)`).join(' · '))
  if (T.oex) console.log(T.oex.join('\n'))
  if (T.oex2) console.log(T.oex2.join('\n'))
  console.log('  oob-asked comps by catch yds from sideline (oob/all, y): ' + ['a<4', 'b<8', 'c<12', 'd<17', 'e>17'].map(b => `${b} ${K[`csl:${b}:oob`] || 0}/${K['csl:' + b] || 0} ${((K['csly:' + b] || 0) / (K['csl:' + b] || 1)).toFixed(1)}`).join(' · '))
  console.log('  pass by def (y/db, comp%, y/comp): ' + ['soft', 'load', 'blitz'].map(d => `${d} ${((K[`dd:${d}:y`] || 0) / (K[`dd:${d}:n`] || 1)).toFixed(2)} ${(100 * (K[`dd:${d}:c`] || 0) / (K[`dd:${d}:n`] || 1)).toFixed(0)}% ${((K[`dd:${d}:cy`] || 0) / (K[`dd:${d}:c`] || 1)).toFixed(1)} (${K[`dd:${d}:n`] || 0})`).join(' · ') + ' · runs: ' + ['soft', 'load', 'blitz'].map(d => `${d} ${((K[`rd:${d}:y`] || 0) / (K[`rd:${d}:n`] || 1)).toFixed(2)} (${K[`rd:${d}:n`] || 0})`).join(' · '))
  console.log('  run end, yds from sideline (oob/all, asked oob/all): ' + ['a<2', 'b<5', 'c<10', 'd>10'].map(b => `${b} ${K[`rsl:${b}:oob`] || 0}/${K['rsl:' + b] || 0} ${K[`rslA:${b}:oob`] || 0}/${K['rslA:' + b] || 0}`).join(' · '))
  console.log('  oob-asked runs by class (oob/all per band a<2 b<5 c<10 d>10): ' + [...new Set(Object.keys(K).filter(k => k.startsWith('rslC:')).map(k => k.split(':')[1]))].map(rc => rc + ' ' + ['a<2', 'b<5', 'c<10', 'd>10'].map(b => `${K[`rslC:${rc}:${b}:oob`] || 0}/${K[`rslC:${rc}:${b}`] || 0}`).join(' ')).join(' · '))
  console.log('  3rd/4th & 6+ throws by how: ' + Object.entries(K).filter(([k]) => k.startsWith('Lhow:')).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.slice(5)} ${v} (short comp ${K['Lsh:' + k.slice(5)] || 0})`).join(' · '))
  console.log('  3rd/4th & 6+: ' + ['comp','inc','int','sack','scramble'].map(k => `${k} ${K['L:' + k] || 0}`).join(' · ') + ` | comp conv ${K['L:comp:conv'] || 0} short ${K['L:comp:short'] || 0} (air past ${K['L:compair:past'] || 0}) avg air ${((K['L:air']||0)/(K['L:comp']||1)).toFixed(1)} y ${((K['L:y']||0)/(K['L:comp']||1)).toFixed(1)} | scr conv ${K['L:scramble:conv'] || 0}`)
  console.log('    targets: ' + [...new Set(Object.keys(K).filter(k => k.startsWith('L:rt:')).map(k => k.split(':')[2]))].map(rt => `${rt} ${K[`L:rt:${rt}:comp`] || 0}/${(K[`L:rt:${rt}:comp`] || 0) + (K[`L:rt:${rt}:inc`] || 0) + (K[`L:rt:${rt}:int`] || 0)}`).join(' · ') + ' | inc why ' + Object.entries(K).filter(([k]) => k.startsWith('L:why:')).map(([k, v]) => `${k.slice(6)} ${v}`).join(' '))
  console.log('  tempo: ' + Object.entries(K).filter(([k]) => k.startsWith('tempo:')).map(([k, v]) => `${k.slice(6)} ${v}`).join(' · ') + ` · clock/drive ${(K.clock / T.n).toFixed(0)}`)
  if (T.sk) { const h = {}; for (const [tt, sa, y] of T.sk) { const k = sa < 0 ? 'pocket' : 'esc@' + Math.min(4, Math.floor(sa)) ; (h[k] ??= [0, 0, 0]); h[k][0]++; h[k][1] += y; h[k][2] += tt } ; console.log('  sacks: ' + Object.entries(h).map(([k, v]) => `${k} ${v[0]} (${(v[1] / v[0]).toFixed(1)}y, t ${(v[2] / v[0]).toFixed(1)})`).join(' · ')) }
  if (T.sc) { const h = {}; for (const [, , y] of T.sc) { const b = y <= 0 ? '<=0' : y <= 3 ? '1-3' : y <= 6 ? '4-6' : y <= 9 ? '7-9' : y <= 19 ? '10-19' : '20+'; h[b] = (h[b] || 0) + 1 } console.log(`  scrambles ${T.sc.length}: avg scrAt ${(T.sc.reduce((a, b) => a + b[1], 0) / T.sc.length).toFixed(2)} ` + JSON.stringify(h)) }
  { const ws = [...new Set(Object.keys(K).filter(k => k.startsWith('why:')).map(k => k.split(':')[1]))]; for (const w of ws) console.log(`  scr[${w}]: ` + ['scramble', 'sack', 'comp', 'inc', 'int'].map(k => `${k} ${K[`why:${w}:${k}`] || 0} (${((K[`whyY:${w}:${k}`] || 0) / (K[`why:${w}:${k}`] || 1)).toFixed(1)})`).join(' · ')) }
  console.log('  by call class (yds/dropback, comp%): ' + ['quick', 'mid', 'deep', 'screen'].map(c => `${c} ${((K[`cc:${c}:y`] || 0) / (K[`cc:${c}:n`] || 1)).toFixed(2)} ${(100 * (K[`cc:${c}:c`] || 0) / (K[`cc:${c}:n`] || 1)).toFixed(0)}% (${K[`cc:${c}:n`] || 0})`).join(' · '))
  console.log('  completions by air class: ' + ['screen', 'quick', 'mid', 'deep'].map(c => `${c} ${K[`cl:${c}:n`] || 0} (${((K[`cl:${c}:y`] || 0) / (K[`cl:${c}:n`] || 1)).toFixed(1)}y, air ${((K[`cl:${c}:air`] || 0) / (K[`cl:${c}:n`] || 1)).toFixed(1)})`).join(' · '))
  console.log('  inc why: ' + Object.entries(K).filter(([k]) => k.startsWith('incwhy:')).sort().map(([k, v]) => `${k.slice(7)} ${v}`).join(' · '))
  console.log('  read # thrown (comp/inc): ' + [0, 1, 2, 3, 4, 8, 9].map(k => `${k}: ${K['comprk:' + k] || 0}/${K['incrk:' + k] || 0}`).join(' · '))
  console.log('  catch-point miss: ' + ['a<0.6', 'b<1.2', 'c<1.8', 'd>1.8'].map(b => `${b} ${['comp', 'inc', 'int'].map(k => K[`miss:${b}:${k}`] || 0).join('/')} (press ${K['missP:' + b] || 0})`).join(' · '))
  console.log('  miss>1.8 by route: ' + Object.entries(K).filter(([k]) => k.startsWith('missrtn:')).sort((a, b) => b[1] - a[1]).map(([k, v]) => { const rt = k.slice(8); return `${rt} ${K[`missrt:${rt}:d>1.8`] || 0}/${v}` }).join(' · '))
  console.log('  window at release (comp/inc/int, yds/att): ' + ['a<-.2', 'b<0', 'c<.15', 'd<.35', 'e<.7', 'f>=.7'].map(b => { const a = ['comp', 'inc', 'int'].map(k => K[`win:${b}:${k}`] || 0); return `${b} ${a.join('/')} ${(100 * a[0] / (a[0] + a[1] + a[2] || 1)).toFixed(0)}% ${((K['winy:' + b] || 0) / (a[0] + a[1] + a[2] || 1)).toFixed(1)}` }).join(' · '))
  for (const cc of ['quick', 'mid', 'deep']) console.log(`  ${cc} calls, deep routes (go seam post corner) thrown how: ` + Object.entries(K).filter(([k]) => k.startsWith(`trh:${cc}:`)).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.split(':')[2]} ${v}`).join(' · '))
  for (const cc of ['quick', 'mid', 'deep']) console.log(`  ${cc} calls thrown to: ` + Object.entries(K).filter(([k]) => k.startsWith(`trt:${cc}:`)).sort((a, b) => b[1] - a[1]).map(([k, v]) => { const rt = k.split(':')[2]; return `${rt} ${v} (${(100 * (K[`trtc:${cc}:${rt}`] || 0) / v).toFixed(0)}%, ${((K[`trty:${cc}:${rt}`] || 0) / (K[`trtc:${cc}:${rt}`] || 1)).toFixed(1)}y)` }).join(' · '))
  console.log('  pressured at release (share, comp% pressured / clean): ' + ['quick', 'mid', 'deep'].map(c => { const a = K[`tp:${c}:1`] || 0, b = K[`tp:${c}:0`] || 0; return `${c} ${(100 * a / (a + b || 1)).toFixed(0)}% ${(100 * (K[`tpc:${c}:1`] || 0) / (a || 1)).toFixed(0)}/${(100 * (K[`tpc:${c}:0`] || 0) / (b || 1)).toFixed(0)}` }).join(' · '))
  for (const rt of ['dig', 'corner', 'post', 'seam', 'go', 'cross', 'out']) console.log(`  ${rt} misses: ` + Object.entries(K).filter(([k]) => k.startsWith(`trtw:${rt}:`)).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.split(':').slice(2).join(':')} ${v}`).join(' · '))
  console.log('  throwaways: ' + Object.entries(K).filter(([k]) => k.startsWith('awwhy:')).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.slice(6)} ${v}`).join(' · '))
  if (T.ex) console.log(T.ex.join('\n'))
  if (K.tttN) console.log(`  time to throw (AI reads) ${(K.ttt / K.tttN).toFixed(2)}`)
  console.log('  calls: ' + Object.entries(K).filter(([k]) => k.startsWith('call:')).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.slice(5)} ${v}`).join(' · '))
}
await server.close()
