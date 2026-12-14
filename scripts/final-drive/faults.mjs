// 2M Drill: the coach's fault list, counted from the frames of live snaps (every call, every defensive call).
// Engine-agnostic: it only reads what the field draws (each man's spot, speed, facing, the ball) and the result.
//   node scripts/final-drive/faults.mjs [seeds per call x def, default 3] [json out]
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const LV = await server.ssrLoadModule('/src/lib/finalDrive/live22.js')
const NS = +(process.argv[2] ?? 3)
const DT = SIM.DT, W = SIM.FIELD_W
const hyp = Math.hypot
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
const CALLS = E.CALLS.map(c => c.id)
const DEFS = ['soft', 'load', 'blitz']
const F = {}        // fault → snaps it showed up in
const EX = {}       // fault → a few examples
const hit = (k, tag) => { F[k] = (F[k] || 0) + 1; (EX[k] ??= []).length < 6 && EX[k].push(tag) }
let snaps = 0
const sums = { overlapPairSec: 0, swarm: 0, swarmN: 0, ttt: 0, tttN: 0 }

for (const call of CALLS) for (const def of DEFS) for (let k = 0; k < NS; k++) {
  const seed = 1000 + E.hashStr(call + def) % 500 + k * 17
  const offTeam = k === 2 ? 1 : 0
  const d = D.ALL[(seed * 7) % D.ALL.length], s = E.startState(d)
  const yl = call === 'hail_mary' ? 45 : call === 'qb_sneak' ? 40 : [62, 38, 18, 75][seed % 4]
  const ytg = call === 'qb_sneak' ? 1 : Math.min(yl, [10, 6, 3, 14][seed % 4])
  s.yl = yl; s.ytg = ytg; s.down = 1 + seed % 3; s.t = 70; s.pos = offTeam
  s.look = def === 'blitz' ? (k ? 'blitz' : 'light') : def === 'load' ? 'load' : k % 2 ? 'shell' : 'light'
  const ballX = [23.58, 26.67, 29.75][seed % 3]
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed })
  const losY = offTeam === 0 ? 100 - yl : yl
  const Fm = SIM.formation({ offTeam, losY, ballX, drive: d, men, qbName: 'Guest', look: offTeam === 0 ? s.look : 'light', kind: 'normal', under: call === 'qb_sneak', seed })
  const mine = offTeam === 0
  const isPass = E.CALL[call].fam === 'pass' && call !== 'screen' && call !== 'hail_mary'
  const tid = mine && isPass && k === 1 ? men[seed % 5].id : null
  const oob = k === 1
  const { res, anim } = LV.livePlay(Fm, { call, def, q: E.qbMods(null), yl, ytg, down: s.down, oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid, seed, t: s.t })
  snaps++
  const tag = `${call}:${seed}:${def}${tid ? ':' + tid : ''}`
  const L = Fm.list, n = L.length, fr = anim.frames, nb = anim.ball, dir = Fm.dir
  if (process.env.ONLY === tag) { const c0 = anim.carrier; console.log(JSON.stringify(res)); if (c0 >= 0) { const pts = []; for (let f = 0; f < fr.length; f += 6) pts.push(`${(f * DT).toFixed(1)}:${fr[f][c0].x.toFixed(1)},${((fr[f][c0].y - losY) * dir).toFixed(1)}`); console.log(L[c0].role, 'tackler', anim.tackler, pts.join(' ')); if (anim.tackler >= 0) { const tk = anim.tackler, tp = []; for (let f = 0; f < fr.length; f += 6) tp.push(`${(f * DT).toFixed(1)}:${fr[f][tk].x.toFixed(1)},${((fr[f][tk].y - losY) * dir).toFixed(1)}`); console.log('tackler', L[tk].side + L[tk].role, tp.join(' ')) } } }
  const fwd = y => (y - losY) * dir
  if (process.env.OLD === tag) for (let f = 0; f < fr.length; f += 6) console.log(((f + 1) * DT - (anim.snapT ?? 0.5)).toFixed(2), L.map((m, i) => m.role === 'ol' || (m.side === 'd' && m.role !== 'cb' && m.role !== 's') || m.role === 'qb' ? `${m.side}${m.role}${i}:${fr[f][i].x.toFixed(1)},${fwd(fr[f][i].y).toFixed(1)}${fr[f][i].e ? '*' : ''}` : '').filter(Boolean).join(' '))      // (pass 14 diag: the line and the rush, frame by frame)
  const iT = Math.min(fr.length - 1, Math.round(anim.T / DT))
  const qb = L.findIndex(m => m.side === 'o' && m.role === 'qb')
  const SNAP = anim.snapT ?? 0.28, iS = Math.round(SNAP / DT)
  const sp = (f, i) => hyp(fr[f][i].vx, fr[f][i].vy)
  const run = res.kind === 'run', dropback = !run
  // ── lined up: nobody on top of anybody, nobody across the ball ──
  { let on = 0, off = 0
    for (let a = 0; a < n; a++) { for (let b = a + 1; b < n; b++) if (hyp(fr[0][a].x - fr[0][b].x, fr[0][a].y - fr[0][b].y) < 1.3) on++
      const f0 = fwd(fr[0][a].y); if ((L[a].side === 'o' && f0 > -0.3) || (L[a].side === 'd' && f0 < 0.3)) off++ }
    if (on) hit('01 lined up on top of each other', tag); if (off) hit('02 lined up offside', tag) }
  // ── bodies through bodies: pairs closer than a yard, in seconds of it a snap (the tackle itself excepted) ──
  { let ps = 0
    for (let f = iS; f <= iT; f += 2) for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      if ((a === anim.carrier && b === anim.tackler) || (b === anim.carrier && a === anim.tackler)) continue
      if (hyp(fr[f][a].x - fr[f][b].x, fr[f][a].y - fr[f][b].y) < 1.0) { ps += 2 * DT; if (process.env.OVL && (!process.env.OVTAG || process.env.OVTAG === tag)) { const k = [L[a].side + L[a].role + (a === anim.carrier ? 'C' : '') + (fr[f][a].e ? 'E' : '') + (fr[f][a].dn ? 'D' : ''), L[b].side + L[b].role + (b === anim.carrier ? 'C' : '') + (fr[f][b].e ? 'E' : '') + (fr[f][b].dn ? 'D' : '')].sort().join('-') + (anim.tackler >= 0 && fr[f][anim.tackler].p === 6 ? ' tackling' : ''); (globalThis.OV ??= {})[k] = (globalThis.OV[k] || 0) + 2 * DT } } }
    sums.overlapPairSec += ps
    if (ps > 3) hit('03 bodies overlapping (3+ pair-seconds under a yard apart)', tag) }
  // ── the line as one blob a second in: 5+ pairs under 1.2 yards in the box ──
  { const f = Math.min(iT, Math.round((SNAP + 1.0) / DT)); let c = 0
    const box = []; for (let a = 0; a < n; a++) if (Math.abs(fr[f][a].x - Fm.ballX) < 8 && Math.abs(fwd(fr[f][a].y)) < 3) box.push(a)
    for (let a = 0; a < box.length; a++) for (let b = a + 1; b < box.length; b++) if (hyp(fr[f][box[a]].x - fr[f][box[b]].x, fr[f][box[a]].y - fr[f][box[b]].y) < 1.2) c++
    if (c >= 5) hit('04 the line is one pile a second after the snap', tag) }
  // ── movement: instant cuts, impossible bursts, sliding, running in place ──
  { let cut = 0, burst = 0, slide = 0, frozen = 0, late = 0
    for (let i = 0; i < n; i++) {
      let slideT = 0, stillT = 0, cutHere = false
      for (let f = iS + 3; f <= iT; f++) {
        const a = fr[f - 3][i], b = fr[f][i], va = hyp(a.vx, a.vy), vb = hyp(b.vx, b.vy)
        if (va > 4.5 && vb > 4.5 && !a.e && !b.e && Math.abs(wrapA(Math.atan2(b.vy, b.vx) - Math.atan2(a.vy, a.vx))) > 1.2) cutHere = true
        const p = fr[f - 1][i]
        if (Math.abs(hyp(b.vx, b.vy) - hyp(p.vx, p.vy)) / DT > 16 && !b.dn && !p.dn && f < iT - 1 && !(b.p === 6 || b.p === 7)) { burst++; if (process.env.BURST) console.log('burst', tag, L[i].role, i, f, (Math.abs(hyp(b.vx, b.vy) - hyp(p.vx, p.vy)) / DT).toFixed(0), p.e, b.e, p.p, b.p) }   // (a tackle is a collision: the two men in it excepted)
        if (vb > 5.2 && b.a != null && Math.abs(wrapA(b.a - Math.atan2(b.vy, b.vx))) > 1.9) slideT += DT; else slideT = Math.max(0, slideT - DT)
        if (slideT > 0.5) { slide++; slideT = -9; if (process.env.WHY) console.log('slide', tag, L[i].side + L[i].role, i, (f * DT).toFixed(2), 'v', vb.toFixed(1), 'T', anim.T.toFixed(2), b.e, b.dn, b.p, i === anim.carrier) }
        // standing still while the play is on (a quarterback in the pocket and after his throw, a man in a block, a receiver sat down in a zone excepted)
        if (i !== qb && !b.e && !b.dn && vb < 0.25 && f > iS + 18) stillT += DT; else stillT = 0
        if (stillT > 1.6 && L[i].role !== 'wr' && L[i].role !== 'te') { frozen++; stillT = -99; if (process.env.WHY) console.log('frozen', tag, L[i].side + L[i].role, i, 'f', f, (f * DT).toFixed(2), 'T', anim.T.toFixed(2), b.x.toFixed(1), fwd(b.y).toFixed(1)) }
      }
      if (cutHere) cut++
      const fl = Math.min(fr.length - 1, iT + Math.round(1.0 / DT)); if (fl > iT + 20 && sp(fl, i) > 3.5) { late++; if (process.env.WHY) console.log('late', tag, L[i].side + L[i].role, i, sp(fl, i).toFixed(1), anim.tag) }
    }
    if (cut >= 2) hit('05 instant cuts at speed (2+ men turn 70 degrees in a tenth of a second)', tag)
    if (burst >= 3) hit('06 impossible bursts or stops (16+ yd/s2)', tag)
    if (slide) hit('07 sliding: fast one way, facing another', tag)
    if (frozen) hit('08 a man standing still with the play on', tag)
    if (late >= 3) hit('09 still running a second after the whistle', tag) }
  // ── teleports ──
  { let jump = false
    for (let f = 1; f < fr.length && !jump; f++) for (let i = 0; i < n; i++) if (hyp(fr[f][i].x - fr[f - 1][i].x, fr[f][i].y - fr[f - 1][i].y) / DT > 12.5) { jump = true; break }
    if (jump) hit('10 a man jumps (faster than a man runs)', tag)
    for (let f = 1; f < nb.length; f++) if (hyp(nb[f].x - nb[f - 1].x, nb[f].y - nb[f - 1].y) / DT > 40) { hit('11 the ball jumps', tag); break } }
  // ── the dropback: protection, the quarterback's clock, who he throws to ──
  if (dropback && qb >= 0) {
    const iB = anim.tBall > SNAP ? Math.round(anim.tBall / DT) : -1
    const thrown = iB > 0 && nb.some(b => b.air) && res.kind !== 'sack' && res.kind !== 'scramble'
    const tEnd = thrown ? iB : iT
    // a free runner at him: a defender within 1.6 yards inside two seconds who was never blocked
    let free = false
    for (let i = 0; i < n && !free; i++) { if (L[i].side !== 'd') continue; let blocked = false
      for (let f = iS; f <= Math.min(tEnd, Math.round((SNAP + 2.0) / DT)); f++) { if (fr[f][i].e) blocked = true; if (!blocked && hyp(fr[f][i].x - fr[f][qb].x, fr[f][i].y - fr[f][qb].y) < 1.6) { free = true; break } } }
    if (free && call !== 'screen') hit('12 an unblocked rusher on the quarterback inside two seconds', tag)
    if (res.kind === 'sack' && anim.T - SNAP < 2.0) hit('13 sacked inside two seconds', tag)
    if (thrown) {
      const ttt = anim.tBall - SNAP; sums.ttt += ttt; sums.tttN++
      if (ttt > 4.6) hit('14 held the ball 4.6+ seconds and still threw from the pocket', tag)
      if (ttt < 0.9 && call !== 'screen' && !/^rpo/.test(call)) hit('15 threw it inside 0.9 seconds', tag)
      // the pocket: the five linemen a second and a half in (or at the throw) should be behind the line, in an arc
      // (not on a bootleg: the line blocks the run fake the other way and the quarterback leaves the pocket by design; pass 14)
      const fp = Math.min(tEnd, Math.round((SNAP + 1.5) / DT)); let deep = 0, ol = 0
      for (let i = 0; i < n; i++) if (L[i].role === 'ol') { ol++; if (fwd(fr[fp][i].y) < -1.2) deep++ }
      if (ol && deep < 3 && call !== 'screen' && !/^rpo|trick|roll/.test(call) && ttt > 1.4) hit('16 no pocket: the line never sets back', tag)
      // the target at the release: covered tight while another man is wide open
      const tg = res.to ? L.findIndex(m => m.side === 'o' && m.name === res.to) : -1
      if (tg >= 0 && !tid) {
        const sepOf = i => { let m = 99; for (let j = 0; j < n; j++) if (L[j].side === 'd') m = Math.min(m, hyp(fr[iB][j].x - fr[iB][i].x, fr[iB][j].y - fr[iB][i].y)); return m }
        const st = sepOf(tg); let best = 0
        for (let i = 0; i < n; i++) if (L[i].side === 'o' && i !== tg && (L[i].role === 'wr' || L[i].role === 'te') && fwd(fr[iB][i].y) > 2 && hyp(fr[iB][i].vx, fr[iB][i].vy) > 1) best = Math.max(best, sepOf(i))
        if (st < 1.3 && best > 5 && call !== 'hail_mary') hit('17 threw to a blanketed man with another wide open', tag)
      }
      // a defender sitting on top of a route runner (under a yard for over a second)
      let glued = 0
      for (let i = 0; i < n; i++) { if (L[i].side !== 'o' || !(L[i].role === 'wr' || L[i].role === 'te')) continue
        let tt = 0; for (let f = iS + 15; f <= tEnd; f++) { let m = 99; for (let j = 0; j < n; j++) if (L[j].side === 'd') m = Math.min(m, hyp(fr[f][j].x - fr[f][i].x, fr[f][j].y - fr[f][i].y)); if (m < 0.9) tt += DT }
        if (tt > 1.0) glued++ }
      if (glued) hit('18 a defender on top of a receiver (same spot) for a second of the route', tag)
    }
    if (!thrown && res.kind !== 'sack' && res.kind !== 'scramble' && anim.T - SNAP > 5.5) hit('14 held the ball 4.6+ seconds and still threw from the pocket', tag)
  }
  // ── the carrier ──
  if (anim.carrier >= 0 && L[anim.carrier].side === 'o') {
    const c = anim.carrier
    let f0 = -1; for (let f = iS; f <= iT; f++) if (nb[f].held === c) { f0 = f; break }
    if (f0 >= 0) {
      let back = 0, stood = 0
      for (let f = f0 + 6; f <= iT; f++) { const p = fr[f][c]; if (fwd(p.y) > 1 && p.vy * dir < -2.5) back += DT; if (hyp(p.vx, p.vy) < 1.2 && L[c].role !== 'qb') stood += DT }
      if (back > 0.4) hit('19 the carrier runs backwards past the line', tag)
      if (stood > 0.5 && call !== 'qb_sneak') { hit('20 the carrier stands still with the ball', tag); if (process.env.OVL) { const st = []; for (let f = f0 + 6; f <= iT; f++) { const p = fr[f][c]; if (hyp(p.vx, p.vy) < 1.2) st.push(`${(f * DT).toFixed(2)}${p.p === 7 ? 'w' : ''}@${fwd(p.y).toFixed(1)}`) } console.log('STOOD', tag, L[c].role, 'T', anim.T.toFixed(2), st.join(' ')) } }
      // told to get out of bounds, near the sideline, and stayed in to be tackled
      if (oob && res.kind !== 'sack' && !res.oob && !res.td) { let near = false, hitF = iT; for (let f = f0 + 1; f <= iT; f++) if (fr[f][c].p === 7) { hitF = f; break } for (let f = f0; f <= hitF; f++) { const x = fr[f][c].x; if ((x < 4 || x > W - 4) && fwd(fr[f][c].y) > 0) near = true } if (process.env.ONLY === tag) console.log('caught', (f0 * DT).toFixed(2), 'hit', (hitF * DT).toFixed(2), 'x at hit', fr[hitF][c].x.toFixed(1)); if (near && hitF - f0 > 20) hit('21 near the sideline needing the clock, tackled in bounds', tag) }
    }
    // the swarm at the whistle
    if (anim.tackler >= 0) { let c8 = 0; for (let i = 0; i < n; i++) if (L[i].side === 'd' && hyp(fr[iT][i].x - fr[iT][c].x, fr[iT][i].y - fr[iT][c].y) < 4) c8++; sums.swarm += c8; sums.swarmN++; if (c8 >= 7) hit('22 seven or more defenders within four yards at the whistle', tag) }
    if (run && call !== 'qb_sneak' && anim.T - SNAP < 1.5 && res.y <= 1) hit('23 a run buried inside a second and a half', tag)
    // a trailing chain: men behind him (relative to the way he's going) running his line after him, a second at a time
    { let worst = 0
      for (let f = f0 >= 0 ? f0 + 15 : iT; f <= iT; f += 6) { const p = fr[f][c], v = hyp(p.vx, p.vy); if (v < 5) continue
        const ux = p.vx / v, uy = p.vy / v; let k = 0
        for (let i = 0; i < n; i++) { if (i === c) continue; const q = fr[f][i], dx = q.x - p.x, dy = q.y - p.y, along = dx * ux + dy * uy, across = Math.abs(-dx * uy + dy * ux), vq = hyp(q.vx, q.vy)
          if (along < -1 && along > -12 && across < 2.5 + -along * 0.25 && vq > 4 && (q.vx * ux + q.vy * uy) / vq > 0.85) { k++; if (process.env.WHY) (globalThis.CH ??= []).push(`${L[i].side}${L[i].role}@${along.toFixed(0)}v${vq.toFixed(1)}`) } }
        if (process.env.WHY && k >= 5) console.log('chain', tag, (f * DT).toFixed(2), 'v', v.toFixed(1), globalThis.CH.join(' '))
        globalThis.CH = []
        worst = Math.max(worst, k) }
      sums.chain = (sums.chain ?? 0) + worst; if (worst >= 5) hit('25 a chain of five or more men trailing the ball carrier', tag) }
  }
  // ── a throw that is caught or picked with nobody near where it comes down ──
  if (res.kind === 'int') { const f = nb.findIndex((b, k2) => k2 > iS + 5 && b.held != null && L[b.held].side === 'd'); if (f > 3) { const b0 = nb[f - 3], who = nb[f].held; if (hyp(fr[f - 3][who].x - b0.x, fr[f - 3][who].y - b0.y) > 4) hit('24 a pick by a man who was not there', tag) } }
}
const rows = Object.entries(F).sort((a, b) => a[0].localeCompare(b[0]))
console.log(`\n── faults over ${snaps} live snaps (every call x soft/load/blitz x ${NS}) ──`)
for (const [k, v] of rows) console.log(`${String(v).padStart(4)}  ${(100 * v / snaps).toFixed(0).padStart(3)}%  ${k}   e.g. ${EX[k].slice(0, 3).join(' ')}`)
console.log(`overlap pair-seconds a snap ${(sums.overlapPairSec / snaps).toFixed(2)} · defenders within 4 yds at the tackle ${(sums.swarm / Math.max(1, sums.swarmN)).toFixed(2)} · time to throw ${(sums.ttt / Math.max(1, sums.tttN)).toFixed(2)} s · trailing men (worst moment, per carry) ${((sums.chain ?? 0) / Math.max(1, sums.swarmN)).toFixed(2)}`)
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify({ snaps, F, EX, sums }, null, 1))
if (process.env.OVL) console.log(Object.entries(globalThis.OV ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k} ${v.toFixed(1)}`).join('\n'))
await server.close()
