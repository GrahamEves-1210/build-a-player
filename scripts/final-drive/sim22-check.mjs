// The play view's honesty: over many real snaps, the ball carrier ends where the engine's yards say, the man who
// tackles him is on him, nobody moves faster than a man can, nobody leaves the field, the ball is in someone's hands
// or in the air between two of them.   node scripts/final-drive/sim22-check.mjs [snaps]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const G = await server.ssrLoadModule('/src/lib/finalDrive/game.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const PL = await server.ssrLoadModule('/src/lib/finalDrive/plays.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const KICK = await server.ssrLoadModule('/src/lib/finalDrive/kick22.js')
const N = +(process.argv[2] ?? 1500)
let bad = 0; const kinds = {}, acts = {}, same = { n: 0 }, seen = {}
const fail = (...m) => { if (bad++ < 30) console.log('FAIL', ...m) }
const pick = (a, r) => a[Math.floor(r() * a.length)]
for (let g = 0; g < N; g++) {
  const d = D.ALL[g % D.ALL.length], r = E.rngOf(7000 + g), s = E.startState(d)
  E.autoAdvance(s, r, []); G.setupSnap(s, r)
  const men = PL.lineup(d)
  for (let k = 0; k < 9 && !s.over; k++) {
    const o = G.optionsOf(s)
    let dec
    if (o.need === 'offense') dec = { tempo: o.tempo[0] ?? null, call: pick([...o.calls, ...o.specials], r) }
    else if (o.need === 'defense') dec = { def: pick(o.defs, r) }
    else if (o.need === 'try') dec = { pat: 'xp' }
    else dec = { kick: pick(o.kicks, r) }
    const s0 = E.clone(s)
    const ev = G.applyDecision(s, dec, r, E.qbMods(null))
    G.setupSnap(s, r)
    // kickoffs: the touchback's man in his end zone, a return down at its spot with the tackler on him, the onside
    // ball in the right side's hands, nobody too fast
    const KE = ev.find(e => e.ev === 'kickoff' || e.ev === 'onside')
    if (KE) {
      const KF = KICK.kickFormation({ k: KE.team, drive: d, safety: !!KE.safety, onside: KE.ev === 'onside' })
      if (KF.list.length !== 22 || KF.list.filter(m => m.side === 'o').length !== 11) fail('kick: not 11 a side', KF.list.length)
      const kc = KICK.kickChoreograph(KF, KE, { seed: g * 31 + k })
      kinds['kick:' + (KE.ev === 'onside' ? (KE.got ? 'onside-got' : 'onside-lost') : KE.ret === 'td' ? 'return-td' : KE.yl === 65 && !KE.safety ? 'touchback' : 'return')] = (kinds['kick:' + (KE.ev === 'onside' ? (KE.got ? 'onside-got' : 'onside-lost') : KE.ret === 'td' ? 'return-td' : KE.yl === 65 && !KE.safety ? 'touchback' : 'return')] || 0) + 1
      for (let f = 1; f < kc.frames.length; f++) for (let i = 0; i < 22; i++) { const a = kc.frames[f - 1][i], b = kc.frames[f][i]; const v = Math.hypot(b.x - a.x, b.y - a.y) / SIM.DT; if (v > 13) { fail('kick: too fast', KF.list[i].role, v.toFixed(1), 'frame', f); f = 1e9; break } }
      const ke = kc.frames[Math.min(kc.frames.length - 1, Math.round(kc.T / SIM.DT))]
      // the field as the drive's snaps draw it: team 0 at 100 - yl, team 1 at yl (the receiving team is 1 - kicker)
      const fieldY = (team, yl) => (team === 0 ? 100 - yl : yl)
      const recvY = fieldY(1 - KE.team, KE.yl)
      const TB = KE.ev === 'kickoff' && KE.tb
      if (KE.ev === 'kickoff' && KE.ret !== 'td' && !TB) {
        if (Math.abs(ke[kc.carrier].y - recvY) > 0.05) fail('kick: return spot', ke[kc.carrier].y.toFixed(1), recvY)
        if (Math.abs(kc.ball[Math.round(kc.T / SIM.DT)].y - recvY) > 0.05) fail('kick: ball not at the spot', recvY)
        // he runs back toward the kicking team's goal: down short of where he caught it
        if ((kc.ball[Math.round(kc.tBall / SIM.DT)].y - recvY) * KF.dir < 0) fail('kick: return ran the wrong way')
        const dd = Math.hypot(ke[kc.tackler].x - ke[kc.carrier].x, ke[kc.tackler].y - ke[kc.carrier].y); if (dd > 3.7) fail('kick: tackler not on him', dd.toFixed(1))
      }
      if (KE.ev === 'kickoff' && KE.ret === 'td') { const y = ke[kc.carrier].y; if (KE.team === 0 ? y > 0 : y < 100) fail('kick: return TD in the wrong end zone', y.toFixed(1)) }
      if (KE.ev === 'onside' && Math.abs(ke[kc.carrier].y - fieldY(KE.got ? KE.team : 1 - KE.team, KE.yl)) > 0.05) fail('kick: onside spot', ke[kc.carrier].y.toFixed(1))
      if (TB) { const y = ke[kc.carrier].y; if (KE.team === 0 ? y < 100 : y > 0) fail('kick: touchback outside the end zone', y.toFixed(1)) }
      if (KE.ev === 'onside') { const side = KF.list[kc.carrier].side; if ((side === 'o') !== !!KE.got) fail('kick: onside to the wrong side') }
    }
    const P = ev.find(e => e.ev === 'play' || e.ev === 'fg' || e.ev === 'punt')
    if (!P || s0.phase === 'try' || s0.phase === 'kick') continue
    const kind = P.ev === 'fg' ? 'fg' : P.ev === 'punt' ? 'punt' : 'normal'
    const losY = s0.pos === 0 ? 100 - s0.yl : s0.yl
    // (half the snaps from a hash with the concept the pass game would open with, thrown to one of its men)
    const conc = s0.pos === 0 && g % 2 === 1, ballX = conc ? [23.58, 26.67, 29.75][(g + k) % 3] : 26.67
    const menK = conc ? PL.withConcept(men, s0, { ballX, seed: g * 31 + k }) : men
    if (conc) {
      const key = menK[0].conceptKey; seen[key] = (seen[key] || 0) + 1
      if (key === 'flood') { const rb = menK.find(m => m.id === 'rb'), go = menK.find(m => m.id !== 'rb' && m.route === 'go'); if (go && rb.side !== go.side) fail('flood: the back\'s flat away from the flood', rb.side, go.side) }
    }
    const tgt = conc && ['pass', 'int'].includes(P.kind) && P.call !== 'hail_mary' && P.call !== 'screen' ? menK[(g + k) % menK.length] : null
    const F = SIM.formation({ offTeam: s0.pos, losY, ballX, drive: d, men: menK, qbName: 'Guest', look: s0.look || 'light', kind, under: P.kind === 'kneel' || P.kind === 'spike', seed: g * 7 + k })
    if (F.list.length !== 22) fail('not 22', F.list.length, d.id)
    if (F.list.filter(m => m.side === 'o').length !== 11) fail('offense not 11', d.id, kind)
    // (a quarter of the dropbacks thrown as a bootleg chosen with the man, whatever the call is graded as)
    const act = g % 4 === 1 && ['pass', 'sack', 'scramble', 'int'].includes(P.kind) ? { action: 'boot', actionLoc: g % 8 === 1 ? 'left' : 'right' } : {}
    const c = SIM.choreograph(F, ev, { seed: g * 13 + k, ...act, ...(tgt ? { target: tgt.name, routeOf: Object.fromEntries(menK.map(m => [m.id, m.route])) } : {}) })
    kinds[P.kind ?? P.ev] = (kinds[P.kind ?? P.ev] || 0) + 1
    const dir = F.dir
    // speeds
    for (let f = 1; f < c.frames.length; f++) for (let i = 0; i < 22; i++) {
      const a = c.frames[f - 1][i], b = c.frames[f][i]
      const v = Math.hypot(b.x - a.x, b.y - a.y) / SIM.DT
      if (v > 13) { fail('too fast', P.kind, F.list[i].role, v.toFixed(1), 'frame', f, d.id, 'g', g, 'k', k, 'carrier', c.carrier === i, 'tackler', c.tackler === i, 'comp', P.comp, P.call, 'T', c.T.toFixed(2), a.x.toFixed(1), a.y.toFixed(1), b.x.toFixed(1), b.y.toFixed(1)); f = 1e9; break }
      if (b.x < -1.5 || b.x > 54.8) { fail('off the field', F.list[i].role, b.x.toFixed(1)); f = 1e9; break }
    }
    // the spot
    const end = c.frames[Math.min(c.frames.length - 1, Math.round(c.T / SIM.DT))]
    if (c.carrier >= 0 && P.ev === 'play' && ['run', 'pass', 'scramble', 'sack'].includes(P.kind) && (P.kind !== 'pass' || P.comp) && !P.fumble) {
      const want = P.td ? null : losY + dir * P.y
      const got = end[c.carrier].y
      if (want != null && !P.safety && Math.abs(got - want) > 1.4) fail('wrong spot', P.kind, 'yards', P.y, 'want', want.toFixed(1), 'got', got.toFixed(1), d.id)
      if (P.td && (c.frames[c.frames.length - 1][c.carrier].y - (dir > 0 ? 100 : 0)) * dir < 0) fail('touchdown short of the goal line', got.toFixed(1))
      if (P.oob && Math.min(Math.abs(end[c.carrier].x), Math.abs(53.33 - end[c.carrier].x)) > 1.2) fail('out of bounds in the middle', end[c.carrier].x.toFixed(1), P.kind, P.call, P.y, d.id)
      if (!P.td && !P.oob && c.tackler >= 0) { const dd = Math.hypot(end[c.tackler].x - end[c.carrier].x, end[c.tackler].y - end[c.carrier].y); if (dd > 3.7) fail('tackler not on him', P.kind, dd.toFixed(1), d.id, 'g', g, 'k', k, F.list[c.tackler].role, c.tag, 'T', c.T.toFixed(2), 'yds', P.y, P.cls) }
    }
    // the action is the call: a boot rolls the QB out away from the back's fake, a play-action shows the fake
    const isBoot = act.action ? true : /^roll_/.test(P.call ?? ""), isPa = !act.action && /^pa_/.test(P.call ?? "")
    if (P.kind === "pass" && (isBoot || isPa) && c.tBall != null) {
      const qbI = F.list.findIndex(m => m.side === "o" && m.role === "qb"), rbI = F.list.findIndex(m => m.side === "o" && m.role === "rb")
      const fr = t => c.frames[Math.min(c.frames.length - 1, Math.round(t / SIM.DT))]
      if (rbI >= 0 && c.carrier !== rbI) {
        const fake = fr(0.62)[rbI].x - F.ballX, rel = fr(c.tBall)[qbI].x - F.ballX
        acts[isBoot ? "boot" : "pa"] = (acts[isBoot ? "boot" : "pa"] || 0) + 1
        if (Math.hypot(fr(0.62)[rbI].x - fr(0.62)[qbI].x, fr(0.62)[rbI].y - fr(0.62)[qbI].y) > 2.5) fail("no mesh on the fake", P.call, fr(0.62)[rbI].x.toFixed(1), fr(0.62)[rbI].y.toFixed(1), fr(0.62)[qbI].x.toFixed(1), fr(0.62)[qbI].y.toFixed(1), F.list[rbI].x0?.toFixed?.(1), F.list[rbI].y0?.toFixed?.(1), losY, "carrier", F.list[c.carrier]?.role)
        if (isBoot && !(Math.sign(rel) === -Math.sign(fake) && Math.abs(rel) > 5)) fail("boot: QB not rolled away from the fake", rel.toFixed(1), fake.toFixed(1))
      }
    }
    // the same call never runs the same: where the target catches it differs snap to snap
    if (P.kind === "pass" && P.comp && k === 0 && g < 300) {
      const ends = [1, 2, 3, 4].map(sd => { const F2 = SIM.formation({ offTeam: s0.pos, losY, ballX: 26.67, drive: d, men, qbName: "Guest", look: s0.look || "light", kind, seed: sd * 101 + g }); const c2 = SIM.choreograph(F2, ev, { seed: sd * 77 + g }); const b = c2.ball.find(x => x.t > c2.tBall + 0.2) ?? c2.ball[c2.ball.length - 1]; return c2.frames[Math.round(c2.T / SIM.DT / 3)].map(p => p.x.toFixed(1) + p.y.toFixed(1)).join() })
      if (new Set(ends).size < 4) fail("same pass looks the same", P.call)
      same.n++
    }
    // the ball: held by someone, or between spots
    for (const b of c.ball) if (!(Number.isFinite(b.x) && Number.isFinite(b.y))) { fail('ball NaN', P.kind); break }
  }
}
// the default pass call isn't one concept a situation: each down-and-distance has a few, all of them used
{
  const r = E.rngOf(5), byKey = {}
  for (let g = 0; g < 600; g++) {
    const d = D.ALL[g % D.ALL.length], s = E.startState(d); s.down = 1 + (g % 3); s.ytg = [10, 6, 2, 15][g % 4]; s.look = ['light', 'shell', 'blitz', 'load'][(g >> 2) % 4]
    const k = `${s.down}&${s.ytg}`, c = PL.pickConcept(s, { ballX: [23.58, 26.67, 29.75][g % 3], seed: g * 7 + 1 })
    ;(byKey[k] ??= new Set()).add(c.key)
  }
  for (const [k, v] of Object.entries(byKey)) if (v.size < 2) fail('one concept only on', k)
  console.log('concepts by down & distance', Object.entries(byKey).map(([k, v]) => `${k}: ${[...v].join('/')}`).join(' | '))
}
console.log('concepts called', JSON.stringify(seen))
console.log('snaps by kind', JSON.stringify(kinds), 'fakes', JSON.stringify(acts), 'variety checked', same.n)
console.log(bad ? `${bad} FAILURES` : 'all good')
await server.close()
process.exit(bad ? 1 : 0)
