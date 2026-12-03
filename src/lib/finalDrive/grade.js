// Final Drive: grading every call against the best one, the NFL play-callers' percentile and the head-coach match.
// Each option team 0 had is played to the end of the game many times from the same seeds (common random numbers),
// with the defense's call drawn from what its look gave away; the call's cost is the best option's win chance
// minus its own, counted only past the simulation's noise and at least half a point.
import { CALIB } from './calib'
import { clone, rngOf, needs, defPosterior, drawDef, tendOf, fgProb, fgDist, CALL, CALLS, SPECIAL, TEMPO, DEFS, defWeights, canKneel } from './engine'
import { applyDecision, playOut, optionsOf } from './game'

export const GRADE = { g: 'best', y: 'close', o: 'costly', r: 'a big miss' }
export const GLYPH = { g: '✓', y: '≈', o: '!', r: '✗' }
export const markOf = cost => (cost < 0.005 ? 'g' : cost < 0.02 ? 'y' : cost < 0.05 ? 'o' : 'r')

// win chance from a state with both sides called by the engine (the scoreboard's number)
export function winChance(s, q0, n = 300, seed = 1) {
  if (s.over) return s.result === 'W' ? 1 : s.result === 'T' ? 0.5 : 0
  let sum = 0
  const post = needs(s) === 'offense' && s.look ? defPosterior(s, s.look) : null
  for (let i = 0; i < n; i++) {
    const r = rngOf((seed + i * 7919) >>> 0), st = clone(s)
    if (post) st.def = drawDef(post, r)
    sum += playOut(st, r, q0)
  }
  return sum / n
}

// one option's simulated games: { wp, se, n }
function run(s, dec, q0, seeds, post) {
  let sum = 0, sq = 0
  for (const sd of seeds) {
    const r = rngOf(sd), st = clone(s)
    const d = post ? drawDef(post, r) : null
    applyDecision(st, dec, r, q0, { defOverride: d })
    const v = playOut(st, r, q0)
    sum += v; sq += v * v
  }
  const n = seeds.length, m = sum / n
  return { wp: m, se: Math.sqrt(Math.max(0, sq / n - m * m) / n), n }
}
const seedsOf = (base, from, n) => Array.from({ length: n }, (_, i) => ((base + (from + i) * 7919) ^ 0x5bd1e995) >>> 0)
// two passes: every option on a few hundred games, the best four again on more; yields to the page between options
export async function evaluate(s, options, q0, { seed = 1, n1 = 300, n2 = 1500, yieldEvery = 1, signal } = {}) {
  const post = needs(s) === 'offense' && s.look ? defPosterior(s, s.look) : null
  const out = {}
  const first = seedsOf(seed, 0, n1)
  let i = 0
  for (const o of options) {
    out[o.key] = run(s, o.dec, q0, first, post)
    if (++i % yieldEvery === 0) { await idle(); if (signal?.stop) return null }
  }
  const top = options.slice().sort((a, b) => out[b.key].wp - out[a.key].wp).slice(0, 4)
  const more = seedsOf(seed, n1, n2)
  for (const o of top) {
    const b = run(s, o.dec, q0, more, post), a = out[o.key]
    const n = a.n + b.n, wp = (a.wp * a.n + b.wp * b.n) / n
    out[o.key] = { wp, se: Math.sqrt((a.se ** 2 * a.n ** 2 + b.se ** 2 * b.n ** 2)) / n, n }
    await idle(); if (signal?.stop) return null
  }
  // the rest can't beat the best of the re-run four
  const best = Math.max(...top.map(o => out[o.key].wp))
  for (const o of options) if (!top.includes(o)) out[o.key].wp = Math.min(out[o.key].wp, best)
  return out
}
const idle = () => new Promise(res => (typeof requestAnimationFrame === 'function' && typeof document !== 'undefined' && !document.hidden ? setTimeout(res, 0) : res()))

// ── the options of a decision, labelled, and how often NFL play-callers pick each one there ────────────────────
export const callLabel = k => CALL[k]?.label ?? SPECIAL[k] ?? TEMPO[k] ?? DEFS[k] ?? ({ xp: 'Kick the extra point', two: 'Go for two', deep: 'Kick it deep', onside: 'Onside kick', none: 'Let it run' })[k] ?? k
const norm = o => { let t = 0; for (const k in o) t += o[k]; const out = {}; for (const k in o) out[k] = t > 0 ? o[k] / t : 1 / Object.keys(o).length; return out }

export function nflCallShares(s, keys) {
  const T = tendOf(s)
  const [, pass, runN, spike, kneel, fgN, puntN] = T
  const pcls = norm({ screen: 1, quick: 4, mid: 2, deep: 1.5, ...(T[8] || {}) }), rcls = norm({ inside: 2, tackle: 1, outside: 1, middle: 1, qb: 0.2, ...(T[9] || {}) })
  const ploc = norm({ left: 1, right: 1, middle: 0.6, ...(T[10] || {}) })
  let base = { pass, run: runN, spike, kneel, fg: fgN, punt: puntN }
  if (s.down === 4) {
    const k4 = `${Math.min(9, Math.floor(s.yl / 10))}|${s.ytg <= 2 ? 0 : s.ytg <= 6 ? 1 : s.ytg <= 10 ? 2 : 3}|${s.score[s.pos] < s.score[1 - s.pos] ? 'T' : s.score[s.pos] === s.score[1 - s.pos] ? 'E' : 'L'}|${s.t <= 120 ? 0 : 1}`
    const F = CALIB.fourth[k4]
    if (F) { const go = F[1] / F[0]; const pr = pass / Math.max(1, pass + runN); base = { pass: go * pr, run: go * (1 - pr), spike: 0, kneel: 0, fg: F[2] / F[0], punt: F[3] / F[0] } }
  }
  base = norm(base)
  const q = {}
  const P = base.pass, R = base.run
  const deepS = T[7] || 0.15
  const set = (k, v) => { if (keys.includes(k)) q[k] = (q[k] || 0) + v }
  set('quick_strong', P * pcls.quick * ploc.right); set('quick_weak', P * pcls.quick * ploc.left); set('quick_middle', P * (pcls.quick * ploc.middle + pcls.mid * 0.3))
  set('screen', P * pcls.screen)
  set('deep_strong', P * pcls.deep * 0.85 * ploc.right); set('deep_weak', P * pcls.deep * 0.85 * ploc.left); set('deep_middle', P * pcls.deep * 0.85 * ploc.middle)
  set('pa_deep', P * pcls.deep * 0.15); set('pa_short', P * pcls.mid * 0.45); set('roll_strong', P * pcls.mid * 0.125); set('roll_weak', P * pcls.mid * 0.125)
  set('hail_mary', s.t <= 8 && s.yl >= 40 ? P * 3 : P * 0.002)
  void deepS
  for (const [cls, ids] of [['outside', ['rb_out_strong', 'rb_out_weak']], ['tackle', ['rb_tackle_strong', 'rb_tackle_weak']], ['inside', ['rb_inside_strong', 'rb_inside_weak']]]) { set(ids[0], R * (rcls[cls] || 0) * 0.55 * 0.93); set(ids[1], R * (rcls[cls] || 0) * 0.45 * 0.93) }
  set('rb_middle', R * (rcls.middle || 0) * 0.93); set('qb_run', R * (rcls.qb || 0) * 0.93); set('qb_sneak', R * (rcls.sneak || 0.02) * 0.93)
  set('rpo_strong', (P + R) * 0.035); set('rpo_weak', (P + R) * 0.035)
  for (const k of ['trick_flea', 'trick_reverse', 'trick_pass', 'trick_direct']) set(k, (P + R) * 0.0025)
  set('spike', base.spike + (s.run && s.t <= 30 && s.to[s.pos] === 0 ? 0.4 : 0)); set('kneel', base.kneel + (canKneel(s) ? 0.9 : 0)); set('fg', base.fg + (s.t <= 5 && fgProb(fgDist(s)) > 0.3 ? 2 : 0)); set('punt', base.punt)
  set('rundown', 1.5)   // (tied or a kick down, in range late with a timeout: the league runs it down and kicks)
  for (const k of keys) if (!(k in q)) q[k] = 0.001
  return norm(q)
}
export function nflTempoShares(s, keys) {
  const ld = s.score[s.pos] - s.score[1 - s.pos]
  const q = ld > 0 ? { milk: 0.75, huddle: 0.2, hurry: 0.04, timeout: 0.01 } : ld === 0 && s.t > 120 ? { hurry: 0.35, huddle: 0.5, milk: 0.1, timeout: 0.05 } : s.t <= 60 ? { hurry: 0.5, timeout: 0.45, huddle: 0.04, milk: 0.01 } : { hurry: 0.72, huddle: 0.15, milk: 0.03, timeout: 0.1 }
  const o = {}; for (const k of keys) o[k] = q[k] ?? 0.01
  if (keys.includes('rundown')) o.rundown = 0.6
  return norm(o)
}
export function nflDefShares(s) { return norm(defWeights(s)) }
export function nflTryShares(s) {
  const ld = s.score[0] - s.score[1]
  const R = CALIB.twoRate[String(Math.max(-16, Math.min(16, ld)))]
  const two = R ? R[1] / Math.max(1, R[0]) : 0.1
  return { xp: 1 - two, two }
}
export function nflKickShares(s) {
  const ld = s.score[0] - s.score[1]
  const on = s.t <= 120 ? 0.9 : s.t <= 300 && ld <= -9 ? 0.55 : 0.04
  return { deep: 1 - on, onside: on }
}

// ── the decisions a snap asks for: what's graded, against what ────────────────────────────────────────────────
// returns [{ kind, options: [{ key, label, dec }], chosen, q }]
export function specsFor(s, dec) {
  const o = optionsOf(s), out = []
  if (o.need === 'offense') {
    const keys = [...o.calls, ...o.specials]
    const tempo = dec.call === 'spike' ? null : dec.tempo ?? null
    // pre-snap: the tempo, with the call he made (running it down snaps nothing: there's no tempo to it)
    if (o.tempo.length && dec.call !== 'spike' && dec.call !== 'kneel' && dec.call !== 'rundown') {
      out.push({ kind: 'tempo', options: o.tempo.map(k => ({ key: k, label: callLabel(k), dec: { ...dec, tempo: k } })), chosen: tempo || (o.tempo.includes('hurry') ? 'hurry' : o.tempo[0]), q: nflTempoShares(s, o.tempo) })
    }
    out.push({ kind: 'call', options: keys.map(k => ({ key: k, label: callLabel(k), dec: { ...dec, call: k, route: k === dec.call ? dec.route : null, oob: CALL[k] ? dec.oob : false } })), chosen: dec.call, q: nflCallShares(s, keys) })
  } else if (o.need === 'defense') {
    if (o.timeout) out.push({ kind: 'deftime', options: [{ key: 'none', label: callLabel('none'), dec: { ...dec, timeout: false } }, { key: 'timeout', label: 'Timeout', dec: { ...dec, timeout: true } }], chosen: dec.timeout ? 'timeout' : 'none', q: { none: s.score[0] > s.score[1] ? 0.97 : 0.4, timeout: s.score[0] > s.score[1] ? 0.03 : 0.6 } })
    out.push({ kind: 'def', options: o.defs.map(k => ({ key: k, label: DEFS[k], dec: { ...dec, def: k } })), chosen: dec.def, q: nflDefShares(s) })
  } else if (o.need === 'try') {
    out.push({ kind: 'try', options: o.pats.map(k => ({ key: k, label: callLabel(k), dec: { pat: k } })), chosen: dec.pat, q: nflTryShares(s) })
  } else if (o.need === 'kick' && o.kicks.length > 1) {
    out.push({ kind: 'kick', options: o.kicks.map(k => ({ key: k, label: callLabel(k), dec: { kick: k } })), chosen: dec.kick, q: nflKickShares(s) })
  }
  return out
}

// one decision's grade from its simulated games
export function decisionOf(spec, vals, ctx) {
  const wps = spec.options.map(o => ({ key: o.key, label: o.label, wp: vals[o.key].wp, se: vals[o.key].se, n: vals[o.key].n }))
  const mine = wps.find(w => w.key === spec.chosen) ?? wps[0]
  const best = wps.reduce((a, b) => (b.wp > a.wp ? b : a))
  let stake = false
  for (const w of wps) {
    const gap = Math.max(0, best.wp - w.wp)
    const noise = w === best ? 0 : Math.sqrt(w.se ** 2 + best.se ** 2) * 0.8   // (the same seeds: the difference is steadier than either)
    w.c = gap > noise && gap >= 0.005 ? gap : 0
    if (w.c && gap >= 2 * noise) stake = true
  }
  if (!stake) for (const w of wps) w.c = 0
  const typical = wps.reduce((a, w) => a + (spec.q[w.key] || 0) * w.c, 0)
  return {
    kind: spec.kind, chosen: mine.key, chosenLabel: mine.label, best: best.key, bestLabel: best.label, bestWp: best.wp, wp: mine.wp,
    cost: mine.c, gap: Math.max(0, best.wp - mine.wp), q: spec.q, wps: wps.map(w => ({ key: w.key, label: w.label, wp: w.wp, c: w.c })), typical, ...ctx,
  }
}

// ── the day's score: how many NFL play-callers the calls and the result beat ─────────────────────────────────
const RESULT_W = 0.2
export function percentile(decs, startWp, won, seed = 7) {
  const r = rngOf(seed)
  const my = RESULT_W * (won ? 1 : 0) - decs.reduce((a, x) => a + x.cost, 0)
  const N = 4000
  const D = decs.map(x => ({ q: x.wps.map(o => x.q[o.key] || 0), c: x.wps.map(o => o.c) }))
  let better = 0
  for (let i = 0; i < N; i++) {
    // a play-caller somewhere between sharp and loose; a third of them just call what the league calls there
    const freq = r() < 0.35, tau = Math.exp(Math.log(0.003) + r() * (Math.log(0.08) - Math.log(0.003)))
    let tot = 0
    for (const x of D) {
      let t = 0
      const w = x.q.map((q, j) => { const v = q * (freq ? 1 : Math.exp(-x.c[j] / tau)); t += v; return v })
      let u = r() * t, j = 0
      for (; j < w.length - 1; j++) { u -= w[j]; if (u <= 0) break }
      tot += x.c[j]
    }
    const win = r() < Math.min(0.998, Math.max(0.002, startWp - tot)) ? 1 : 0
    const m = RESULT_W * win - tot
    if (m < my - 1e-9) better += 1
    else if (Math.abs(m - my) <= 1e-9) better += 0.5
  }
  const p = better / N
  return won ? p : Math.min(p, 0.69)
}
export const scoreOf = p => Math.round(Math.max(0, Math.min(1, p)) * 100)

// ── the head coach whose late-game calls look most like these ───────────────────────────────────────────────
const DEEP = new Set(['deep_strong', 'deep_weak', 'deep_middle', 'pa_deep', 'hail_mary', 'trick_flea', 'trick_pass'])
function traitsOf(x) {
  const out = []
  if (x.kind === 'call') {
    let qPlay = 0, qPass = 0, qPassOnly = 0, qDeep = 0, qAll = 0
    for (const w of x.wps) {
      const q = x.q[w.key] || 0; qAll += q
      const c = CALL[w.key]; if (!c) continue
      qPlay += q; qPass += q * (c.fam === 'pass' ? 1 : c.fam === 'rpo' ? 0.5 : 0)
      if (c.fam === 'pass') { qPassOnly += q; if (DEEP.has(c.id)) qDeep += q }
    }
    const c = CALL[x.chosen]
    if (c && qPlay > 0) {
      out.push(['pass', c.fam === 'pass' ? 1 : c.fam === 'rpo' ? 0.5 : 0, qPass / qPlay])
      if (c.fam === 'pass' && qPassOnly > 0) out.push(['deep', DEEP.has(c.id) ? 1 : 0, qDeep / qPassOnly])
    }
    if (x.down === 4 && qAll > 0 && x.wps.some(w => w.key === 'fg' || w.key === 'punt')) out.push(['go', c ? 1 : 0, qPlay / qAll])
  } else if (x.kind === 'try') out.push(['two', x.chosen === 'two' ? 1 : 0, x.q.two || 0])
  return out
}
export function coachMatch(decs) {
  const acc = { pass: [0, 0, 0, 0], deep: [0, 0, 0, 0], go: [0, 0, 0, 0], two: [0, 0, 0, 0] }
  for (const x of decs) for (const [k, mine, theirs] of traitsOf(x)) { const a = acc[k]; a[0] += mine - theirs; a[1]++; a[2] += mine; a[3] += theirs }
  const zu = {}, w = {}
  for (const k in acc) { const [sum, n] = acc[k]; zu[k] = n ? sum / (n + 1) / (CALIB.spread[k] || 1) : 0; w[k] = n ? n / (n + 1) : 0 }
  if (!Object.values(w).some(v => v > 0)) return null
  let best = null, bd = Infinity
  for (const c of CALIB.coaches) {
    const z = { pass: c[5], deep: c[6], go: c[7], two: c[8] }
    let d = 0
    for (const k in w) if (w[k]) d += w[k] * (zu[k] - (z[k] || 0)) ** 2
    if (d < bd) { bd = d; best = c }
  }
  const z = { pass: best[5], deep: best[6], go: best[7], two: best[8] }
  const why = Object.keys(w).filter(k => w[k] && Math.abs(zu[k]) >= 0.35 && Math.sign(zu[k]) === Math.sign(z[k] || 0))
    .sort((a, b) => w[b] * Math.abs(zu[b]) - w[a] * Math.abs(zu[a])).map(k => whyText(k, zu[k] > 0, acc[k])).filter(Boolean).slice(0, 2)
  return { name: best[0], teams: best[1], from: best[2], to: best[3], snaps: best[4], why }
}
function whyText(k, more, [, n, mine, theirs]) {
  const a = Math.round(mine), e = Math.round(theirs), na = n - a, ne = n - e
  if (more ? a <= e : a >= e) return null
  const of = (x, what) => `${x} of ${n} ${what}`
  return {
    pass: more ? `threw on ${of(a, 'plays')} (most play-callers: ${e})` : `ran it on ${of(na, 'plays')} (most play-callers: ${ne})`,
    deep: more ? `took ${of(a, 'throws')} deep (most: ${e})` : `kept ${of(na, 'throws')} short (most: ${ne})`,
    go: more ? `went for it on ${of(a, 'fourth downs')} (most: ${e})` : `kicked on ${of(na, 'fourth downs')} (most: ${ne})`,
    two: more ? `went for two ${a} of ${n} times (most: ${e})` : `kicked the extra point ${na} of ${n} times (most: ${ne})`,
  }[k]
}

// the reason a better call was better, in a coach's words
export function whyLine(x) {
  if (!x || !x.cost) return null
  const pct = Math.round((x.q[x.best] || 0) * 100)
  const often = pct >= 1 ? ` Play-callers make that call ${pct}% of the time here.` : ' Play-callers almost never make that call here.'
  if (x.best === 'kneel') return 'Ahead with the ball: a kneel takes time off with no chance of a turnover.' + often
  if (x.best === 'rundown') return 'Run the clock down and stop it at the end: the kick is the last play of the game.' + often
  if (x.best === 'timeout') return 'The clock was the enemy: stopping it saved the seconds this drive needed.' + often
  if (x.best === 'spike') return 'Stop it and get the next call in: the seconds were worth more than the down.' + often
  if (x.best === 'milk') return 'Ahead late: every second off the clock is one the other side never gets.' + often
  if (x.best === 'hurry') return 'Behind the clock: get to the line and get the snap off.' + often
  if (x.best === 'fg') return 'Take the points: the kick wins more of the simulated games from here.' + often
  if (x.best === 'punt') return 'Punt it: pinning them deep is worth more than the chance of converting here.' + often
  if (x.best === 'two') return 'Go for two: the math at this margin favours the two-point try.' + often
  if (x.best === 'xp') return 'Kick it: the extra point is the percentage play at this margin.' + often
  if (x.best === 'onside') return 'Onside: with this little time, the ball is worth more than the field position.' + often
  if (x.kind === 'def') return `${x.bestLabel} holds up better against what they like to do from this down and distance.` + often
  return `${x.bestLabel} wins more of the simulated games from this down, distance and clock than ${x.chosenLabel}.` + often
}
export { CALLS }
