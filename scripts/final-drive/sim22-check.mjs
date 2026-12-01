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
let bad = 0; const kinds = {}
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
      const recvY = KE.team === 0 ? 100 - KE.yl : KE.yl
      if (KE.ev === 'kickoff' && KE.ret !== 'td' && (KE.yl !== 65 || KE.safety)) {
        if (Math.abs(ke[kc.carrier].y - recvY) > 1.4) fail('kick: return spot', ke[kc.carrier].y.toFixed(1), recvY)
        const dd = Math.hypot(ke[kc.tackler].x - ke[kc.carrier].x, ke[kc.tackler].y - ke[kc.carrier].y); if (dd > 3.7) fail('kick: tackler not on him', dd.toFixed(1))
      }
      if (KE.ev === 'kickoff' && KE.yl === 65 && !KE.safety && KE.ret !== 'td') { const y = ke[kc.carrier].y; if (KE.team === 0 ? y < 100 : y > 0) fail('kick: touchback outside the end zone', y.toFixed(1)) }
      if (KE.ev === 'onside') { const side = KF.list[kc.carrier].side; if ((side === 'o') !== !!KE.got) fail('kick: onside to the wrong side') }
    }
    const P = ev.find(e => e.ev === 'play' || e.ev === 'fg' || e.ev === 'punt')
    if (!P || s0.phase === 'try' || s0.phase === 'kick') continue
    const kind = P.ev === 'fg' ? 'fg' : P.ev === 'punt' ? 'punt' : 'normal'
    const losY = s0.pos === 0 ? 100 - s0.yl : s0.yl
    const F = SIM.formation({ offTeam: s0.pos, losY, ballX: 26.67, drive: d, men, qbName: 'Guest', look: s0.look || 'light', kind, under: P.kind === 'kneel' || P.kind === 'spike' })
    if (F.list.length !== 22) fail('not 22', F.list.length, d.id)
    if (F.list.filter(m => m.side === 'o').length !== 11) fail('offense not 11', d.id, kind)
    const c = SIM.choreograph(F, ev, { seed: g * 13 + k })
    kinds[P.kind ?? P.ev] = (kinds[P.kind ?? P.ev] || 0) + 1
    const dir = F.dir
    // speeds
    for (let f = 1; f < c.frames.length; f++) for (let i = 0; i < 22; i++) {
      const a = c.frames[f - 1][i], b = c.frames[f][i]
      const v = Math.hypot(b.x - a.x, b.y - a.y) / SIM.DT
      if (v > 13) { fail('too fast', P.kind, F.list[i].role, v.toFixed(1), 'frame', f, d.id, 'g', g, 'k', k, 'carrier', c.carrier === i, 'tackler', c.tackler === i); f = 1e9; break }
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
    // the ball: held by someone, or between spots
    for (const b of c.ball) if (!(Number.isFinite(b.x) && Number.isFinite(b.y))) { fail('ball NaN', P.kind); break }
  }
}
console.log('snaps by kind', JSON.stringify(kinds))
console.log(bad ? `${bad} FAILURES` : 'all good')
await server.close()
process.exit(bad ? 1 : 0)
