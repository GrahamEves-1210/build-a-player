// SIXTY FEET: the pure game engine, one import for the worker (live/src/sixtyRoom.js), practice on the device and the
// checks (scripts/sixty). No DOM, no Date.now, no Math.random: time comes in as numbers, randomness as a seed.
//
//   The room's loop, one pitch:
//     const w = callWindow(s)                               → `open {pn: w.pn, until, role}` to each seat
//     pc = legalPitCall(s, pitCallFromDevice)  bc = legalBatCall(s, batCallFromDevice)   (or the CPU / catcher's sign)
//     const { pitch, play } = rollsFor(secret, w.pn)
//     const path = throwPitch(s, pc, pitch)                 → `pitch {pn, go, path: pathOf(path)}`
//     swing = { el: swingEl({ el, recvAt, goAt, rtt, plateMs: T.WINDUP + path.T }) } or null
//     const res = resolvePitch(s, pc, bc, path, swing, play) → `result {pn, call: res.reveal, res, state}`
//     s = applyResult(s, res); s = capIfDue(s, wallMs)   (save s; s.phase 'over' → book with boxScore(s))
//   playPitch(s, pc, bc, swingOf, secret) does the middle of that in one call (swingOf(path) → swing).
export * from './rules.js'
export * from './resolve.js'
export * from './arsenal.js'
export * from './cpu.js'
import { applyResult, callWindow, capIfDue, newMatch } from './rules.js'
import { rollsFor, throwPitch, resolvePitch, legalPitCall, legalBatCall } from './resolve.js'
import { cpuPitch, cpuBat, cpuSwing } from './cpu.js'
import { seeded } from '../rng.js'
import { T } from './tune.js'

/**
 * One pitch, start to finish: the calls cleaned, the pitch thrown, the swing asked for (swingOf(path) → {el} | null),
 * the result resolved and applied. Returns { state, res, path }.
 */
export function playPitch(s, pitCall, batCall, swingOf, secret) {
  const pc = legalPitCall(s, pitCall), bc = legalBatCall(s, batCall)
  const pn = s.pn + 1, rolls = rollsFor(secret, pn)
  const path = throwPitch(s, pc, rolls.pitch)
  const swing = path ? swingOf(path, pc, bc) : null
  const res = resolvePitch(s, pc, bc, path, swing, rolls.play)
  return { state: applyResult(s, res), res, path }
}

/**
 * A whole game between two CPU brains (practice's fast-forward, the checks). bots: per seat { pitch?, bat?, swing? }
 * overrides (each (s, r, ...) like cpu.js), swingSd per seat. Deterministic in (cards, seed, secret, bots).
 * Returns { state, log } (log: every PitchResult in order, when o.log).
 */
export function simGame({ cards, seed, secret = `${seed}:secret`, home, bots = [{}, {}], swingSd = [45, 45], log = false, onPitch = null, capMs = T.CAP, hardMs = T.CAP_HARD }) {
  let s = newMatch({ seed, cards, home })
  const out = []
  const r = [seeded(`${secret}:cpu0`), seeded(`${secret}:cpu1`)]
  for (let guard = 0; s.phase === 'play' && guard < 2000; guard++) {
    const w = callWindow(s)
    const P = w.pit, B = w.bat
    const pc = (bots[P].pitch ?? cpuPitch)(s, r[P])
    const bc = (bots[B].bat ?? cpuBat)(s, r[B])
    const before = s
    const step = playPitch(s, pc, bc, (path, lpc, lbc) => (bots[B].swing ?? cpuSwing)(before, lbc, path, r[B], { sd: swingSd[B] }), secret)
    s = capIfDue(step.state, step.state.ms, capMs, hardMs)
    if (log) out.push(step.res)
    if (onPitch) onPitch(before, step.res, s)
  }
  return { state: s, log: out }
}
