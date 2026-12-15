// Final Drive: the game loop around the engine. Team 0's decisions go in (applyDecision), everything nobody
// calls is played by the engine's NFL play-caller, and playOut finishes a game the same way for the grader.
import {
  needs, snap, doTry, kickoff, autoAdvance, offensePolicy, defensePolicy, lookOf, cpuDefTimeout, takeTimeout, ownTimeout,
  cpuTry, cpuKick, AVG_QB, tempoOptions, callOptions, canOnside,
} from './engine'

// before team 0's snap on offense: the defense's call, hidden, and the look it shows
export function setupSnap(s, r) {
  if (needs(s) === 'offense') { s.def = defensePolicy(s, r); s.look = lookOf(s.def, r) }
  else { s.def = null; s.look = null }
  return s
}

// what team 0 can do now
export function optionsOf(s) {
  const need = needs(s)
  if (need === 'offense') {
    const { calls, specials } = callOptions(s)
    return { need, tempo: s.phase === 'try2' ? [] : tempoOptions(s), calls, specials }
  }
  if (need === 'defense') return { need, defs: ['blitz', 'load', 'soft'], timeout: s.run && s.to[0] > 0 && s.phase === 'play' }
  if (need === 'try') return { need, pats: ['xp', 'two'] }
  if (need === 'kick') return { need, kicks: canOnside(s, 0) ? ['deep', 'onside'] : ['deep'] }
  return { need: null }
}

// team 0's decision: { tempo, call, oob } | { def, timeout } | { pat } | { kick }
// defOverride: the defense's call for this snap (the grader draws it from what the look gives away)
// live: the snap played by all 22 (live22.js) instead of rolled (the field's real snaps; the grader keeps the roll)
export function applyDecision(s, dec, r, q0, { defOverride = null, live = null } = {}) {
  const ev = []
  const need = needs(s)
  if (need === 'offense') {
    const def = defOverride ?? s.def ?? defensePolicy(s, r)
    snap(s, { tempo: dec.tempo, call: dec.call, oob: !!dec.oob, route: dec.route || null, to: dec.to || null, tid: dec.tid ?? null }, def, r, q0, ev, live)
    if (!s.over && s.phase === 'play' && s.pos === 0 && cpuDefTimeout(s, 1)) takeTimeout(s, 1, ev)
    // (and the player's own sideline stops it when the drive needs it: engine.js ownTimeout)
    if (!s.over && s.phase === 'play' && s.pos === 0 && ownTimeout(s, 0)) takeTimeout(s, 0, ev)
  } else if (need === 'defense') {
    if (dec.timeout && s.run && s.to[0] > 0) { s.to[0]--; s.run = false; ev.push({ ev: 'timeout', team: 0, auto: false }) }
    const off = offensePolicy(s, r)
    snap(s, off, dec.def || 'soft', r, AVG_QB, ev, live)
    // behind with the other side running it: the player's sideline stops it as the whistle goes
    if (!s.over && s.phase === 'play' && s.pos === 1 && ownTimeout(s, 0)) takeTimeout(s, 0, ev)
  } else if (need === 'try') doTry(s, dec.pat === 'two' ? 'two' : 'xp', r, ev)
  else if (need === 'kick') kickoff(s, dec.kick === 'onside' ? 'onside' : 'deep', r, ev)
  autoAdvance(s, r, ev)
  return ev
}

// the rest of the game, both sides called by the engine's play-caller: 1 a win for team 0, 0.5 a tie, 0 a loss
export function playOut(s, r, q0, live = null) {
  for (let i = 0; i < 400 && !s.over; i++) {
    autoAdvance(s, r, null)
    const need = needs(s)
    if (!need) break
    if (need === 'offense') {
      const a = offensePolicy(s, r)
      snap(s, a, defensePolicy(s, r), r, q0, null, live)
      if (!s.over && s.phase === 'play' && s.pos === 0 && cpuDefTimeout(s, 1)) takeTimeout(s, 1, null)
    } else if (need === 'defense') {
      if (cpuDefTimeout(s, 0)) takeTimeout(s, 0, null)
      snap(s, offensePolicy(s, r), defensePolicy(s, r), r, AVG_QB, null, live)
    } else if (need === 'try') doTry(s, cpuTry(s, 0), r, null)
    else if (need === 'kick') kickoff(s, cpuKick(s, 0), r, null)
  }
  return s.result === 'W' ? 1 : s.result === 'T' ? 0.5 : 0
}
