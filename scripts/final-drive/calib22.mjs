// 2M Drill: the live 22-man snap against real football. The same late-game spots and calls (the engine's NFL
// play-caller), played live and rolled from nflverse's tables (calib.js: 2021-2026 play-by-play), next to the
// league's own numbers.   node scripts/final-drive/calib22.mjs [snaps 3000] [games 400]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
for (const k of ['LAM', 'HELD', 'TUNE']) if (process.env[k]) globalThis['__' + k] = k === 'TUNE' ? JSON.parse(process.env[k]) : +process.env[k]
const N = +(process.argv[2] ?? 3000), NG = +(process.argv[3] ?? 400)
const qAvg = E.qbMods(null)
const mk = () => ({ n: 0, drop: 0, sack: 0, sackY: 0, scr: 0, scrY: 0, away: 0, att: 0, comp: 0, int: 0, py: 0, air: 0, p20: 0, runs: 0, ry: 0, r0: 0, r10: 0, dur: 0, td: 0, ttt: 0, tttN: 0, press: 0, brk: 0, touch: 0, los: 0, losN: 0, oobW: 0, oobG: 0, cls: {}, ms: 0, rh: [0, 0, 0, 0, 0, 0], pile: 0, pileN: 0, pile5: 0 })
function tally(S, p, s, anim, F, oob) {
  S.n++; S.dur += p.dur ?? 5
  const y = Math.min(p.y || 0, s.yl)
  if (p.kind === 'run') { S.runs++; S.ry += y; if (y <= 0) S.r0++; if (y >= 10) S.r10++; const b = y <= 0 ? 0 : y <= 3 ? 1 : y <= 6 ? 2 : y <= 9 ? 3 : y <= 19 ? 4 : 5; S.rh[b]++; (S.rby ??= [0, 0, 0, 0, 0, 0])[b] += y }
  else {
    S.drop++
    if (p.press) S.press++
    if (anim) { const sd = globalThis.__MINE ? 'called' : 'read', o = p.kind === 'sack' ? (p.esc ? 'sack-esc' : 'sack-pocket') : p.kind === 'scramble' ? 'scramble' : p.away ? 'away' : p.kind === 'int' ? 'int' : p.comp ? 'comp' : 'inc'; const e = ((S.sd ??= {})[sd] ??= {}); e[o] = (e[o] || 0) + 1; e.n = (e.n || 0) + 1; if (p.kind === 'sack') e[o + 'Y'] = (e[o + 'Y'] || 0) + p.y; if (o === 'inc' || o === 'int') { const w = (e.why ??= {}); w[p.why ?? '?'] = (w[p.why ?? '?'] || 0) + 1 } if (p.away) { const k = (S.awk ??= {}); k[p.awayK ?? '?'] = (k[p.awayK ?? '?'] || 0) + 1 } }
    if (p.kind === 'sack') { S.sack++; S.sackY += p.y }
    else if (p.kind === 'scramble') { S.scr++; S.scrY += y }
    else if (p.away) S.away++
    else {
      S.att++
      const c = (S.cls[p.cls ?? '?'] ??= { att: 0, comp: 0, y: 0, int: 0 }); c.att++
      if (p.kind === 'int') { S.int++; c.int++ }
      else if (p.comp) { S.comp++; S.py += y; S.air += Math.min(p.air ?? 0, s.yl); if (y >= 20) S.p20++; c.comp++; c.y += y }
    }
  }
  if (y >= s.yl && p.kind !== 'int') S.td++
  if (!anim) return
  if (anim.tBall > anim.snapT && p.kind === 'pass' && !p.away) { S.ttt += anim.tBall - anim.snapT; S.tttN++; if (!globalThis.__MINE) { S.tttA = (S.tttA ?? 0) + anim.tBall - anim.snapT; S.tttAN = (S.tttAN ?? 0) + 1 } }
  if (p.kind === 'run' || p.comp) { S.touch++; S.brk += p.broke ?? 0 }
  if (p.kind === 'run' && anim.carrier >= 0) { const dir = F.dir; for (let f = 0; f < anim.frames.length; f++) if ((anim.frames[f][anim.carrier].y - F.losY) * dir >= 0 && anim.ball[f].held === anim.carrier) { S.los += f / 30 - anim.snapT; S.losN++; break } }
  // yards before first contact (a defender's body on him, blocked or not, once he has it) and after it (Next Gen's split)
  if (p.kind === 'run' && anim.carrier >= 0) { const dir = F.dir, c = anim.carrier, iT = Math.min(anim.frames.length - 1, Math.round(anim.T * 30)); let yb = null; for (let f = 16; f <= iT && yb == null; f++) { if (anim.ball[f].held !== c) continue; const q = anim.frames[f][c]; for (let i = 0; i < 22; i++) { if (F.list[i].side !== 'd' || anim.frames[f][i].dn) continue; const o = anim.frames[f][i]; if (Math.hypot((o.x - q.x) * 0.55, o.y - q.y) < 1.15) { yb = (q.y - F.losY) * dir; break } } } const yy = Math.min(p.y, s.yl); if (yb == null) yb = yy; yb = Math.min(yb, yy); S.ybc = (S.ybc ?? 0) + yb; S.yac = (S.yac ?? 0) + (yy - yb); S.ybcN = (S.ybcN ?? 0) + 1 }
  if (oob && (p.kind === 'run' || p.comp || p.kind === 'scramble') && anim.carrier >= 0) { let near = false; for (let f = Math.round((anim.caughtAt > 0 ? anim.caughtAt : anim.snapT + 1) * 30); f < anim.frames.length && f <= anim.T * 30; f++) { const q = anim.frames[f][anim.carrier]; if ((q.x < 8 || q.x > 45.33) && (q.y - F.losY) * F.dir > 0) near = true } if (near) { S.oobW++; if (p.oob) S.oobG++ } }
  if (anim.carrier >= 0 && anim.tackler >= 0) { const f = Math.min(anim.frames.length - 1, Math.round((anim.T + 0.9) * 30)), c = anim.frames[f][anim.carrier]; let nb = 0; for (let i = 0; i < 22; i++) if (Math.hypot(anim.frames[f][i].x - c.x, anim.frames[f][i].y - c.y) < 2.5) nb++; S.pile += nb; S.pileN++; if (nb > 4) S.pile5++ }
}
const A = mk(), B = mk(), RC = {}
let bad = 0
for (let g = 0; g < N; g++) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  const pol = E.offensePolicy(s, r)
  let call = pol.call
  if (!E.CALL[call]) call = r() < 0.5 ? 'quick_strong' : 'rb_inside_weak'
  const def = s.def
  tally(A, E.rollPlay(call, s, def, qAvg, r, !!pol.oob), s, null, null, !!pol.oob)
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  // the two ways a pass is really called: the player's (always a man and his route, the throw that call is) and the
  // other team's (routes by the call, the quarterback reading it out)
  const C0 = E.CALL[call], mine = g % 2 === 0
  let tid = null
  if (mine && C0.fam === 'pass' && call !== 'screen' && call !== 'hail_mary') {
    const opt = { pa: !!C0.pa, roll: !!C0.roll }
    let cand = men.filter(m => PL.callOfThrow(PL.throwOf(m, opt)) === call)
    if (!cand.length) { const m = men.find(x => x.pos !== 'RB' && (!C0.side || C0.side === 'middle' || x.side === C0.side)) ?? men[0]; m.route = { quick: C0.side === 'middle' ? 'slant' : 'hitch', mid: !C0.side || C0.side === 'middle' ? 'dig' : 'comeback', deep: C0.side === 'middle' ? 'post' : 'go' }[C0.cls] ?? 'hitch'; cand = [m] }
    tid = cand[g % cand.length].id
  }
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: call === 'qb_sneak', seed: g })
  const t0 = performance.now()
  const { res, anim } = LV.livePlay(F, { call, def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!pol.oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid, action: mine && C0.fam === 'pass' ? (C0.roll ? 'boot' : C0.pa ? 'pa' : null) : null, actionLoc: C0.loc ?? null, seed: 777 + g })
  B.ms += performance.now() - t0
  globalThis.__MINE = mine && !!tid
  tally(B, res, s, anim, F, !!pol.oob)
  if (res.comp && res.kind === 'pass') { const k = res.cls ?? '?'; const e = ((globalThis.YAC ??= {})[k] ??= { n: 0, air: 0, yac: 0, h: [0, 0, 0, 0, 0], rt: {} }); const y = Math.min(res.y, s.yl), yac = y - (res.air ?? 0); e.n++; e.air += res.air ?? 0; e.yac += yac; e.h[yac <= 0 ? 0 : yac <= 3 ? 1 : yac <= 7 ? 2 : yac <= 14 ? 3 : 4]++; const rr = (e.rt[res.rt ?? '?'] ??= [0, 0]); rr[0]++; rr[1] += yac }
  if (res.kind === 'scramble') { (globalThis.SCR ??= []).push([Math.min(res.y, s.yl), res.oob ? 'oob' : anim.tag, +(anim.T - anim.snapT).toFixed(1), res.scrAt ?? null, s.ytg]) }
  if (res.kind === 'run') { const e = (RC[call] ??= { n: 0, y: 0, h: [0, 0, 0, 0, 0, 0], d: {} }), y = Math.min(res.y, s.yl); e.n++; e.y += y; e.h[y <= 0 ? 0 : y <= 3 ? 1 : y <= 6 ? 2 : y <= 9 ? 3 : y <= 19 ? 4 : 5]++; e.d[def] = (e.d[def] || 0) + 1 }
  for (let f = 1; f < anim.frames.length && bad < 5; f++) for (let i = 0; i < 22; i++) { const a = anim.frames[f - 1][i], b = anim.frames[f][i]; if (Math.hypot(b.x - a.x, b.y - a.y) * 30 > 12.5) { bad++; console.log('too fast', call, F.list[i].role, g, f); break } }
}
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-'), f2 = (a, b, d = 2) => (b ? (a / b).toFixed(d) : '-')
const NFL = { comp: '64.8%', ya: '7.1', sack: '6.5%', int: '2.3%', scr: '4.8%', away: '3-4%', adot: '5.9 (caught)', yac: '5.1', p20: '9.5%', ypc: '4.4', r0: '18-20%', r10: '11.5%', dur: '5.5 s', ttt: '2.7-2.8 s', press: '33-35%', brk: '0.10-0.12' }
const row = (name, nfl, a, b) => console.log(`${name.padEnd(34)} ${String(nfl).padStart(14)} ${String(a).padStart(10)} ${String(b).padStart(10)}`)
console.log(`\n── ${B.n} snaps, the engine's NFL play-caller in late-game spots (live ${(B.ms / B.n).toFixed(2)} ms a snap) ──`)
row('', 'NFL', 'rolled', 'LIVE')
row('completion %', NFL.comp, pct(A.comp, A.att), pct(B.comp, B.att))
row('yards per attempt', NFL.ya, f2(A.py, A.att), f2(B.py, B.att))
row('sack rate (per dropback)', NFL.sack, pct(A.sack, A.drop), pct(B.sack, B.drop))
row('yards lost per sack', '6.7', f2(-A.sackY, A.sack, 1), f2(-B.sackY, B.sack, 1))
row('interception rate (per attempt)', NFL.int, pct(A.int, A.att), pct(B.int, B.att))
row('scramble rate (per dropback)', NFL.scr, pct(A.scr, A.drop), pct(B.scr, B.drop))
row('yards per scramble', '7.2', f2(A.scrY, A.scr, 1), f2(B.scrY, B.scr, 1))
row('thrown away (per dropback)', NFL.away, pct(A.away, A.drop), pct(B.away, B.drop))
row('air yards per completion', NFL.adot, f2(A.air, A.comp, 1), f2(B.air, B.comp, 1))
row('yards after catch per completion', NFL.yac, f2(A.py - A.air, A.comp, 1), f2(B.py - B.air, B.comp, 1))
row('20+ yard passes (per attempt)', NFL.p20, pct(A.p20, A.att), pct(B.p20, B.att))
row('yards per carry', NFL.ypc, f2(A.ry, A.runs), f2(B.ry, B.runs))
row('runs for no gain or a loss', NFL.r0, pct(A.r0, A.runs), pct(B.r0, B.runs))
row('10+ yard runs', NFL.r10, pct(A.r10, A.runs), pct(B.r10, B.runs))
row('runs: <=0 | 1-3 | 4-6 | 7-9 | 10-19 | 20+', '', '', '')
console.log('   rolled ' + A.rh.map(v => pct(v, A.runs)).join(' | ') + '\n   LIVE   ' + B.rh.map(v => pct(v, B.runs)).join(' | '))
console.log('   avg yards in each: rolled ' + A.rh.map((v, k) => (v ? A.rby[k] / v : 0).toFixed(1)).join(' | ') + ' · LIVE ' + B.rh.map((v, k) => (v ? B.rby[k] / v : 0).toFixed(1)).join(' | '))
row('seconds per play (snap to whistle)', NFL.dur, f2(A.dur, A.n, 1), f2(B.dur, B.n, 1))
row('touchdowns per snap', '-', pct(A.td, A.n), pct(B.td, B.n))
row('time to throw', NFL.ttt, '-', f2(B.ttt, B.tttN) + ' s')
row("  the QB's own reads (not a called throw)", NFL.ttt, '-', f2(B.tttA, B.tttAN) + ' s')
row('pressure rate (per dropback)', NFL.press, '-', pct(B.press, B.drop))
row('broken tackles per touch', NFL.brk, '-', f2(B.brk, B.touch))
row('rush yards before / after first contact', '1.5-2 / 2.8-3.0', '-', f2(B.ybc, B.ybcN) + ' / ' + f2(B.yac, B.ybcN))
row('back reaches the line (after snap)', '1.6-1.9 s', '-', f2(B.los, B.losN) + ' s')
row('out of bounds, told to, near the sideline', '50%+', '-', pct(B.oobG, B.oobW) + ' (' + B.oobW + ')')
row('bodies within 2.5 yd of the tackle, 0.9 s on', '3-4', '-', f2(B.pile, B.pileN, 1) + ' · 5+: ' + pct(B.pile5, B.pileN))
for (const [sd, e] of Object.entries(B.sd ?? {})) console.log(`  ${sd} dropbacks ${e.n}: ` + ['comp', 'inc', 'int', 'away', 'scramble', 'sack-pocket', 'sack-esc'].map(k => `${k} ${pct(e[k] || 0, e.n)}` + (k.startsWith('sack') ? ` (${f2(-(e[k + 'Y'] || 0), e[k] || 0, 1)} yd)` : '')).join(' · ') + ` · comp/att ${pct(e.comp || 0, (e.comp || 0) + (e.inc || 0) + (e.int || 0))}` + (e.why ? '\n     incompletions per attempt: ' + Object.entries(e.why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v, (e.comp || 0) + (e.inc || 0) + (e.int || 0))}`).join(' · ') : ''))
if (B.awk) console.log('  thrown away from: ' + Object.entries(B.awk).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '))
for (const c of ['screen', 'quick', 'mid', 'deep']) { const a = A.cls[c] ?? {}, b = B.cls[c] ?? {}; row(`  ${c}: comp % · yds/catch · int %`, '', `${pct(a.comp, a.att)} ${f2(a.y, a.comp, 1)} ${pct(a.int, a.att)} (${a.att ?? 0})`, `${pct(b.comp, b.att)} ${f2(b.y, b.comp, 1)} ${pct(b.int, b.att)}  (${b.att ?? 0})`) }

// ── drives: team 0's first possession by where it starts, rolled and live (the player's side calls its pass game
// the way the game does: the concept for the down, distance and look, as FinalDrive sets it each snap) ──
function games(live) {
  const bk = {}
  let W = 0
  for (let g = 0; g < NG; g++) {
    const d = D.ALL[(g * 7) % D.ALL.length], r = E.rngOf(50000 + g), s = E.startState(d)
    const men = PL.lineup(d)
    const roll = live ? LV.liveRoller({
      formOf: (act, st) => SIM.formation({ offTeam: st.pos, losY: st.pos === 0 ? 100 - st.yl : st.yl, ballX: 26.67, drive: d, men: st.pos === 0 ? PL.withConcept(men, st, { ballX: 26.67, seed: E.hashStr(`${d.id}|${st.snaps}|${st.look}`) }) : men, qbName: 'Guest', look: st.look || 'light', kind: 'normal', under: act.call === 'qb_sneak', seed: st.snaps }),
      seedOf: (act, st, df) => E.hashStr(`${d.id}|${st.snaps}|${st.t}|${act.call}|${df}`),
    }) : null
    const key = d.yl >= 75 ? 'own 25 or deeper' : d.yl >= 60 ? 'own 26-40' : d.yl >= 40 ? 'own 41 - their 40' : 'inside their 40'
    const b = (bk[key] ??= { n: 0, td: 0, fg: 0 })
    let first = true
    for (let i = 0; i < 400 && !s.over; i++) {
      E.autoAdvance(s, r, null)
      const need = E.needs(s)
      if (!need) break
      if (need === 'offense') {
        G.setupSnap(s, r)
        const sc0 = s.score[0]
        E.snap(s, E.offensePolicy(s, r), s.def, r, qAvg, [], roll)
        if (first && (s.pos !== 0 || s.over || s.phase !== 'play')) { first = false; b.n++; if (s.score[0] - sc0 >= 6) b.td++; else if (s.score[0] - sc0 === 3) b.fg++ }
      } else if (need === 'defense') E.snap(s, E.offensePolicy(s, r), E.defensePolicy(s, r), r, E.AVG_QB, null, roll)
      else if (need === 'try') E.doTry(s, E.cpuTry(s, 0), r, null)
      else if (need === 'kick') E.kickoff(s, E.cpuKick(s, 0), r, null)
    }
    if (s.result === 'W') W++
  }
  return { bk, W: W / NG }
}
if (NG > 0) {
  const a = games(false), b = games(true)
  console.log(`\n── the first drive of ${NG} real late-game spots, by where it starts (touchdown · field goal · any score) ──`)
  row('', 'drives', 'rolled', 'LIVE')
  for (const k of ['own 25 or deeper', 'own 26-40', 'own 41 - their 40', 'inside their 40']) { const x = a.bk[k], y = b.bk[k]; if (!x || !y) continue; row(k, x.n, `${pct(x.td, x.n)} ${pct(x.fg, x.n)} ${pct(x.td + x.fg, x.n)}`, `${pct(y.td, y.n)} ${pct(y.fg, y.n)} ${pct(y.td + y.fg, y.n)}`) }
  row('games won', '', pct(a.W, 1), pct(b.W, 1))
}
if (process.env.YAC && globalThis.YAC) for (const [k, e] of Object.entries(globalThis.YAC)) console.log(`   yac ${k.padEnd(7)} n${e.n} air ${(e.air / e.n).toFixed(1)} yac ${(e.yac / e.n).toFixed(1)}  <=0|1-3|4-7|8-14|15+ ` + e.h.map(v => (100 * v / e.n).toFixed(0)).join('|') + '  ' + Object.entries(e.rt).sort((a, b) => b[1][0] - a[1][0]).slice(0, 6).map(([r, [n, y]]) => `${r} ${n}:${(y / n).toFixed(1)}`).join(' '))
if (process.env.SCR && globalThis.SCR) { const a = globalThis.SCR; const h = {}; for (const [y] of a) { const b = y <= 0 ? '<=0' : y <= 3 ? '1-3' : y <= 6 ? '4-6' : y <= 9 ? '7-9' : y <= 19 ? '10-19' : '20+'; h[b] = (h[b] || 0) + 1 } console.log('   scrambles', a.length, JSON.stringify(h), 'ends', JSON.stringify(a.reduce((o, r) => (o[r[1]] = (o[r[1]] || 0) + 1, o), {})), 'left at', (a.reduce((x, r) => x + (r[3] ?? 0), 0) / a.length).toFixed(2)) }
if (process.env.RUNCALLS) for (const [k, e] of Object.entries(RC).sort((a, b) => b[1].n - a[1].n)) console.log(`   ${k.padEnd(18)} n${String(e.n).padStart(4)} ypc ${(e.y / e.n).toFixed(2)}  ` + e.h.map(v => (100 * v / e.n).toFixed(0).padStart(3)).join(' ') + '  ' + JSON.stringify(e.d))
await server.close()
