// SIXTY FEET: the pure game engine, one import for the worker (live/src/sixtyRoom.js), practice on the device and the
// checks (scripts/sixty). No DOM, no Date.now, no Math.random: time comes in as numbers, randomness as a seed.
// RULES_V 2, the turn-based duel: one turn is one pitch, both sides pick in secret, the result comes at once.
//
//   The room's loop, one turn:
//     s = openPA(s, secret)                                 (a new plate appearance opens at its quick count)
//     const w = callWindow(s)                               → `open { pn: w.pn, until, role, win: w, state: s }`
//     ... one `call` from each seat (or the CPU / the auto pick) ...
//     const { state, res } = playTurn(s, pitCall, batCall, secret)   → `result { pn, call, res, state }`
//     s = capIfDue(state, wallMs)                           (save s; s.phase 'over' → book with boxScore(s))
export * from './rules.js'
export * from './resolve.js'
export * from './arsenal.js'
export * from './cpu.js'
import { applyResult, capIfDue, newMatch, openPA, pitSeat, batSeat } from './rules.js'
import { rollsFor, throwPitch, resolvePitch, legalPitCall, legalBatCall } from './resolve.js'
import { cpuPitch, cpuBat } from './cpu.js'
import { seeded } from '../rng.js'
import { T } from './tune.js'

/**
 * One turn, start to finish: both picks cleaned, the pitch thrown, the result resolved and applied.
 * Returns { state, res, path }. (s: after openPA.)
 */
export function playTurn(s, pitCall, batCall, secret) {
  const pc = legalPitCall(s, pitCall), bc = legalBatCall(s, batCall)
  const pn = s.pn + 1, rolls = rollsFor(secret, pn)
  const path = throwPitch(s, pc, rolls.pitch)
  const res = resolvePitch(s, pc, bc, path, rolls.play)
  return { state: applyResult(s, res), res, path }
}
// (the old name)
export const playPitch = (s, pitCall, batCall, _swingOf, secret) => playTurn(s, pitCall, batCall, secret)

/**
 * A whole game between two CPU brains (practice's fast-forward, the checks). bots: per seat { pitch?, bat? } overrides,
 * each (s, r, o) like cpu.js; a bat bot also gets the pitcher's cleaned pick as a 4th argument (the checks' oracle).
 * skill: per seat. Deterministic in (cards, seed, secret, bots). Returns { state, log } (log: every PitchResult, when o.log).
 */
export function simGame({ cards, seed, secret = `${seed}:secret`, home, bots = [{}, {}], skill = [0.8, 0.8], log = false, onPitch = null, capMs = T.CAP, hardMs = T.CAP_HARD }) {
  let s = newMatch({ seed, cards, home })
  const out = []
  const r = [seeded(`${secret}:cpu0`), seeded(`${secret}:cpu1`)]
  for (let guard = 0; s.phase === 'play' && guard < 3000; guard++) {
    s = openPA(s, secret)
    const P = pitSeat(s), B = batSeat(s)
    const pc = (bots[P].pitch ?? cpuPitch)(s, r[P], { skill: skill[P] })
    const bc = (bots[B].bat ?? cpuBat)(s, r[B], { skill: skill[B] }, legalPitCall(s, pc))
    const before = s
    const step = playTurn(s, pc, bc, secret)
    s = capIfDue(step.state, step.state.ms, capMs, hardMs)
    if (log) out.push(step.res)
    if (onPitch) onPitch(before, step.res, s)
  }
  return { state: s, log: out }
}
