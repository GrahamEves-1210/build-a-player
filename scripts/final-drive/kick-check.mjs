// Kickoffs on the field agree with the engine: thousands of kickoffs (each team kicking, deep, onside, the free kick
// after a safety), and the ball ends where the next snap is spotted (FinalDrive's losY: team 0 at 100 - yl, team 1 at yl),
// a return runs at the kicking team's goal and is tackled on that yard line, a touchback sits in the receiving end zone.
//   node scripts/final-drive/kick-check.mjs [kickoffs]
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const E = await server.ssrLoadModule('/src/lib/finalDrive/engine.js')
const D = await server.ssrLoadModule('/src/lib/finalDrive/drives.js')
const SIM = await server.ssrLoadModule('/src/lib/finalDrive/sim22.js')
const KICK = await server.ssrLoadModule('/src/lib/finalDrive/kick22.js')
const N = +(process.argv[2] ?? 4000)
let bad = 0, maxErr = 0
const kinds = {}
const fail = (...m) => { if (bad++ < 30) console.log('FAIL', ...m) }
const losY = s => (s.pos === 0 ? 100 - s.yl : s.yl)
for (let g = 0; g < N; g++) {
  const d = D.ALL[g % D.ALL.length], r = E.rngOf(91000 + g)
  const s = E.startState(d)
  const k = g % 2, safety = g % 7 === 3, onside = !safety && g % 5 === 1
  s.phase = 'kick'; s.kicker = k; s.safetyKick = safety; s.per = 4; s.t = 300
  if (onside) s.score = k === 0 ? [10, 17] : [17, 10]
  const ev = []
  E.kickoff(s, onside ? 'onside' : 'deep', r, ev)
  const KE = ev.find(e => e.ev === 'kickoff' || e.ev === 'onside')
  const F = KICK.kickFormation({ k: KE.team, drive: d, safety: !!KE.safety, onside: KE.ev === 'onside' })
  const c = KICK.kickChoreograph(F, KE, { seed: g * 13 + 5 })
  const kind = KE.ev === 'onside' ? (KE.got ? 'onside-got' : 'onside-lost') : KE.ret === 'td' ? 'return-td' : KE.tb ? 'touchback' : KE.safety ? 'safety-return' : 'return'
  kinds[`${kind} k${k}`] = (kinds[`${kind} k${k}`] || 0) + 1
  const fT = Math.min(c.frames.length - 1, Math.round(c.T / SIM.DT))
  const ballEnd = c.ball[fT], carrierEnd = c.frames[fT][c.carrier]
  if (F.dir !== (k === 0 ? 1 : -1)) fail('kick goes the wrong way', k)
  // the kick itself flies toward the receiving team's goal
  const ballLand = c.ball[Math.round(c.tBall / SIM.DT)]
  if ((ballLand.y - F.losY) * F.dir <= 0) fail('ball flew backwards', kind, k)
  if (kind === 'return-td') { if (k === 0 ? carrierEnd.y > 0 : carrierEnd.y < 100) fail('return TD in the wrong end zone', k, carrierEnd.y.toFixed(1)); continue }
  if (kind === 'touchback') { if (k === 0 ? carrierEnd.y < 100 : carrierEnd.y > 0) fail('touchback outside the end zone', k, carrierEnd.y.toFixed(1)); if (losY(s) !== (k === 0 ? 65 : 35)) fail('touchback spot', losY(s)); continue }
  const want = losY(s)
  const err = Math.max(Math.abs(carrierEnd.y - want), Math.abs(ballEnd.y - want)); maxErr = Math.max(maxErr, err)
  if (err > 0.05) fail(kind, 'k' + k, 'animation ends at', carrierEnd.y.toFixed(1), 'next snap at', want, process.env.WHY ? JSON.stringify({ g, why: c.why, misses: c.misses, late: c.late, T: +c.T.toFixed(2), carrier: c.carrier, tackler: c.tackler }) : '')
  if (kind === 'onside-got' ? F.list[c.carrier].side !== 'o' : F.list[c.carrier].side !== 'd') fail('wrong side has it', kind)
  if (kind === 'return' || kind === 'safety-return') {
    if ((ballLand.y - want) * F.dir < 0) fail('return ran the wrong way', kind, k, ballLand.y.toFixed(1), want)
    const t = c.frames[fT][c.tackler]; if (!t || Math.hypot(t.x - carrierEnd.x, t.y - carrierEnd.y) > 3.7) fail('tackler not on him', kind, process.env.WHY ? JSON.stringify({ g, why: c.why, late: c.late, misses: c.misses, d: t ? +Math.hypot(t.x - carrierEnd.x, t.y - carrierEnd.y).toFixed(1) : null, T: +c.T.toFixed(2), end: +carrierEnd.y.toFixed(1), want }) : '')
  }
}
console.log(kinds)
console.log(`${N} kickoffs, max spot error ${maxErr.toFixed(3)} yd, ${bad} failures`)
await server.close()
process.exit(bad ? 1 : 0)
