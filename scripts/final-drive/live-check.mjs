// 2min Drill's live snaps against the roll they replace: the same spots, the same calls, the same defensive calls,
// played both ways. Prints completion, yards, sacks, picks, scrambles and the run game for each, the drive-level
// scoring when whole games are played live, and the honesty checks on the frames (nobody faster than a man, nobody
// jumping, the same seed giving the same snap).   node scripts/final-drive/live-check.mjs [snaps] [games]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
if (process.env.TUNE) globalThis.__TUNE = JSON.parse(process.env.TUNE)
globalThis.__LVDBG = !!process.env.DBG
const N = +(process.argv[2] ?? 1500), NG = +(process.argv[3] ?? 300)
const ONLY = process.env.ONLY || null
const qAvg = E.qbMods(null)
let bad = 0
const kindsBad = {}
const fail = (...m) => { kindsBad[m[0]] = (kindsBad[m[0]] || 0) + 1; if (bad++ < 25) console.log('FAIL', ...m) }
const pct = x => (100 * x).toFixed(1) + '%'

function stats() { return { drop: 0, sack: 0, scr: 0, away: 0, att: 0, comp: 0, int: 0, py: 0, sy: 0, ry: [], runs: 0, tfl: 0, ex: 0, td: 0, air: 0, sneak: 0, sneakOk: 0, scrY: 0, tt: 0, ttn: 0, fum: 0, why: {}, yacs: [] } }
function tally(S, p, s, call) {
  const c = E.CALL[call]
  if (call === 'qb_sneak') { S.sneak++; if (p.y >= Math.min(s.ytg, s.yl)) S.sneakOk++ }
  if (p.fum) S.fum++
  if (p.kind === 'run') { S.runs++; S.ry.push(Math.min(p.y, s.yl)); if (p.y < 0) S.tfl++; if (p.y >= 10) S.ex++; return }
  S.drop++
  if (p.kind === 'sack') { S.sack++; S.sy += p.y; return }
  if (p.kind === 'scramble') { S.scr++; S.scrY += p.y; return }
  if (p.kind === 'pass' && p.away) { S.away++; return }
  S.att++
  if (p.why) S.why[p.why] = (S.why[p.why] || 0) + 1
  if (p.kind === 'int') { S.int++; return }
  if (p.comp) { S.yacs.push(Math.min(p.y, s.yl) - (p.air ?? 0)); S.comp++; S.py += Math.min(p.y, s.yl); S.air += p.air ?? 0; if (p.y >= s.yl) S.td++ }
  void c
}
function show(name, S) {
  const ry = S.ry.slice().sort((a, b) => a - b)
  console.log(`${name.padEnd(7)} dropbacks ${S.drop}: sack ${pct(S.sack / S.drop)} (${(S.sy / Math.max(1, S.sack)).toFixed(1)} yds) · scramble ${pct(S.scr / S.drop)} (${(S.scrY / Math.max(1, S.scr)).toFixed(1)}) · away ${pct(S.away / S.drop)} · comp ${pct(S.comp / S.att)} · int ${pct(S.int / S.att)} · Y/A ${(S.py / S.att).toFixed(2)} · aDOT(caught) ${(S.air / Math.max(1, S.comp)).toFixed(1)} · YAC ${((S.py - S.air) / Math.max(1, S.comp)).toFixed(1)} · Y/dropback ${((S.py + S.sy + S.scrY) / S.drop).toFixed(2)}`)
  const yc = S.yacs.slice().sort((a, b) => a - b); if (yc.length) console.log(`${''.padEnd(7)} YAC p25 ${yc[Math.floor(yc.length * 0.25)]} median ${yc[Math.floor(yc.length / 2)]} p75 ${yc[Math.floor(yc.length * 0.75)]} p90 ${yc[Math.floor(yc.length * 0.9)]}`)
  console.log(`${''.padEnd(7)} runs ${S.runs}: ${(ry.reduce((a, b) => a + b, 0) / Math.max(1, ry.length)).toFixed(2)} ypc · median ${ry[Math.floor(ry.length / 2)] ?? '-'} · loss ${pct(S.tfl / Math.max(1, S.runs))} · 10+ ${pct(S.ex / Math.max(1, S.runs))} · sneaks ${S.sneakOk}/${S.sneak} · fumbles ${S.fum}${Object.keys(S.why).length ? ' · incompletions ' + JSON.stringify(S.why) : ''}`)
}

// ── 1. snaps: the same spot and calls, rolled and played ──
const A = stats(), B = stats(), byCall = {}
let ms = 0, nLive = 0, ttSum = 0, ttN = 0
for (let g = 0; g < N; g++) {
  const d = D.ALL[(g * 13) % D.ALL.length], r = E.rngOf(9000 + g), s = E.startState(d)
  // a few snaps in, so the spots vary
  const k = Math.floor(r() * 4)
  for (let j = 0; j < k && !s.over; j++) { E.autoAdvance(s, r, null); if (E.needs(s) !== 'offense') break; G.setupSnap(s, r); G.applyDecision(s, E.offensePolicy(s, r), r, qAvg) }
  E.autoAdvance(s, r, null)
  if (s.over || E.needs(s) !== 'offense' || s.phase !== 'play') continue
  G.setupSnap(s, r)
  let call = E.offensePolicy(s, r).call
  if (!E.CALL[call]) call = r() < 0.5 ? 'quick_strong' : 'rb_inside_weak'
  if (ONLY && E.CALL[call].fam !== ONLY && call !== ONLY) continue
  const def = s.def
  const p0 = E.rollPlay(call, s, def, qAvg, r, false)
  tally(A, p0, s, call)
  const ballX = [23.58, 26.67, 29.75][g % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed: g })
  const tg = E.CALL[call].fam === 'pass' && call !== 'screen' && call !== 'hail_mary' && g % 2 ? men[g % 5] : null
  const F = SIM.formation({ offTeam: 0, losY: 100 - s.yl, ballX, drive: d, men, qbName: 'Guest', look: s.look || 'light', kind: 'normal', under: call === 'qb_sneak', seed: g })
  const t0 = performance.now()
  const o = { call, def, q: qAvg, yl: s.yl, ytg: s.ytg, down: s.down, mine: true, routeOf: Object.fromEntries(men.map(m => [m.id, m.route])), tid: tg?.id ?? null, seed: 777 + g }
  const { res, anim } = LV.livePlay(F, o)
  ms += performance.now() - t0; nLive++
  if (process.env.TRACE && +process.env.TRACE === g) {
    const ab = r => ({ ol: 'O', qb: 'Q', rb: 'R', wr: 'W', te: 'T', dl: 'd', lb: 'l', cb: 'c', nb: 'n', s: 's' }[r] ?? '?')
    const los = 100 - s.yl
    console.log(call, def, 'yl', s.yl, JSON.stringify(res), anim.tag, 'carrier', anim.carrier, 'tackler', anim.tackler)
    for (let f = 0; f < anim.frames.length; f += +(process.env.EVERY ?? 6)) { const fr = anim.frames[f], b = anim.ball[f]; console.log(`t=${(f / 30).toFixed(2)} ball ${b.x.toFixed(0)},${(b.y - los).toFixed(0)}${b.held != null ? 'h' + b.held + ' v' + Math.hypot(fr[b.held].vx, fr[b.held].vy).toFixed(1) : b.air ? 'a' : ''} ` + fr.map((p, i) => `${ab(F.list[i].role)}${i}:${p.x.toFixed(0)},${(p.y - los).toFixed(0)}${p.dn ? '_' : ''}${p.e ? '*' : ''}`).join(' ')) }
  }
  tally(B, res, s, call)
  ;(byCall[call] ??= { n: 0, y: 0, roll: 0 }).n++; byCall[call].y += Math.min(res.kind === 'int' ? -10 : res.y || 0, s.yl); byCall[call].roll += Math.min(p0.kind === 'int' ? -10 : p0.y || 0, s.yl)
  if (anim.tBall && res.kind === 'pass' && !res.away) { ttSum += anim.tBall - 0.28; ttN++ }
  // honesty: speeds, jumps, the same seed the same play
  for (let f = 1; f < anim.frames.length; f++) for (let i = 0; i < 22; i++) {
    const a = anim.frames[f - 1][i], b = anim.frames[f][i], v = Math.hypot(b.x - a.x, b.y - a.y) / SIM.DT
    if (v > 12.5) { fail('too fast', call, F.list[i].role, v.toFixed(1), 'f', f, 'g', g); f = 1e9; break }
    if (Math.abs(b.a - a.a) > 0.6 && Math.abs(Math.abs(b.a - a.a) - 2 * Math.PI) > 0.6) { fail('snapped around', call, F.list[i].role, (b.a - a.a).toFixed(2), 'f', f, 'g', g); f = 1e9; break }
  }
  for (let f = 1; f < anim.ball.length; f++) { const a = anim.ball[f - 1], b = anim.ball[f]; if (Math.hypot(b.x - a.x, b.y - a.y) / SIM.DT > 40) { fail('ball jumps', call, f, g, JSON.stringify(a), JSON.stringify(b)); break } }
  if (g % 50 === 0) { const again = LV.livePlay(F, o).res; if (JSON.stringify(again) !== JSON.stringify(res)) fail('same seed, another play', call, g) }
  if (process.env.OVER && res.why === 'over') console.log('over', call, res.rt, res.missBy, res.missF, tg ? 'forced' : 'read', g)
  if (process.env.SACK && res.kind === 'sack') console.log('sack', call, def, res.cov, 'g', g, anim.T.toFixed(2), F.list[anim.tackler]?.role)
  if (process.env.DUMP && res.kind === 'run' && res.y < 0) console.log('loss', call, def, 'g', g, res.y, anim.T.toFixed(2), F.list[anim.tackler]?.role)
  if (process.env.DUMP && res.comp && res.y - (res.air ?? 0) > 15) console.log('bigYAC', call, 'seed', 777 + g, 'g', g, res.y, res.air, res.rt)
  if (res.kind === 'pass' && res.comp && res.y < -12) fail('odd catch', JSON.stringify(res))
}
console.log(`\n── snaps (${nLive} live, ${(ms / Math.max(1, nLive)).toFixed(2)} ms each; time to throw ${(ttSum / Math.max(1, ttN)).toFixed(2)} s) ──`)
show('ROLLED', A)
show('LIVE', B)
console.log('by call (yards a snap, live vs rolled; a pick counts -10):')
console.log(Object.entries(byCall).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `  ${k.padEnd(18)} ${String(v.n).padStart(4)}  ${(v.y / v.n).toFixed(2).padStart(6)} vs ${(v.roll / v.n).toFixed(2)}`).join('\n'))

// ── 2. whole games: every scrimmage snap rolled, or played live ──
// (team 0's men get the concept the field shows him each snap, as FinalDrive.jsx does with withConcept; before pass 15
// they kept lineup()'s first routes, four verticals on every call, which no game ever plays)
function games(live) {
  let W = 0, TD = 0, FG = 0, drives = 0, snaps = 0
  for (let g = 0; g < NG; g++) {
    const d = D.ALL[(g * 7) % D.ALL.length], r = E.rngOf(50000 + g), s = E.startState(d)
    const men = PL.lineup(d)
    const roll = live ? LV.liveRoller({
      formOf: (act, st) => SIM.formation({ offTeam: st.pos, losY: st.pos === 0 ? 100 - st.yl : st.yl, ballX: 26.67, drive: d, men: st.pos === 0 ? PL.withConcept(men, st, { ballX: 26.67, seed: E.hashStr(`${d.id}|${st.snaps}|${st.look}`) }) : men, qbName: 'Guest', look: st.look || 'light', kind: 'normal', under: act.call === 'qb_sneak', seed: st.snaps }),
      seedOf: (act, st, df) => E.hashStr(`${d.id}|${st.snaps}|${st.t}|${act.call}|${df}`),
    }) : null
    // team 0's first possession: does it score?
    let first = true
    for (let i = 0; i < 400 && !s.over; i++) {
      E.autoAdvance(s, r, null)
      const need = E.needs(s)
      if (!need) break
      if (need === 'offense') {
        G.setupSnap(s, r)
        const ev = []
        const sc0 = s.score[0]
        E.snap(s, E.offensePolicy(s, r), s.def, r, qAvg, ev, roll); snaps++
        if (first && (s.pos !== 0 || s.over || s.phase !== 'play')) { first = false; drives++; if (s.score[0] - sc0 >= 6) TD++; else if (s.score[0] - sc0 === 3) FG++ }
      } else if (need === 'defense') { E.snap(s, E.offensePolicy(s, r), E.defensePolicy(s, r), r, E.AVG_QB, null, roll) }
      else if (need === 'try') E.doTry(s, E.cpuTry(s, 0), r, null)
      else if (need === 'kick') E.kickoff(s, E.cpuKick(s, 0), r, null)
    }
    if (s.result === 'W') W++
  }
  return { W: W / NG, TD: TD / Math.max(1, drives), FG: FG / Math.max(1, drives), snaps: snaps / NG }
}
if (NG > 0) {
  const a = games(false), b = games(true)
  console.log(`\n── whole games (${NG} each; team 0 called by the engine's NFL play-caller) ──`)
  console.log(`ROLLED  win ${pct(a.W)} · first drive TD ${pct(a.TD)} · FG ${pct(a.FG)} · score ${pct(a.TD + a.FG)} · offense snaps a game ${a.snaps.toFixed(1)}`)
  console.log(`LIVE    win ${pct(b.W)} · first drive TD ${pct(b.TD)} · FG ${pct(b.FG)} · score ${pct(b.TD + b.FG)} · offense snaps a game ${b.snaps.toFixed(1)}`)
}
console.log(bad ? `\n${bad} problems ${JSON.stringify(kindsBad)}` : '\nall checks pass')
await server.close()
