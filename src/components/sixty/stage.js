// SIXTY FEET: the ballpark on the canvas. The mini games' retro art layer (lib/mg/baseball.js: the park at night, the
// men in real uniforms, the ball with its seams), driven by the room's messages instead of its own rules. No DOM, no
// timers, no sounds here: SixtyGame feeds it the room's events on the device's clock (performance.now() ms) and plays
// what it pushes to s.fx. The HUD (score bug, the call, the stamps) is hud.js, on its own sharp layer.
//
//   makeStage({ me, code })     → st
//   st.open(win, untilLocal, s) a call window (the next pitch)
//   st.pitch(path, goLocal, s)  the pitch: the windup at go, the release at go + T.WINDUP, the plate at + path.T
//   st.swing(atLocal, type)     this device's own press (the batter's screen), drawn at once
//   st.result(m, atLocal)       the room's `result` (THE CALL, the result, the new state)
//   st.half(m, atLocal) / st.final(m, atLocal)
//   drawStage(ctx, st, view, now)
//
// Cameras: the batting player's over the catcher's shoulder (mg/atbat.js), the pitching player's out behind the mound
// (mg/pitch.js), and on a ball in play both cut to the high broadcast angle over home, turned toward the ball.
import { clamp, lerp, prog, easeOut, easeInOut, nudge, lightMode, reduceMotion } from '../../lib/mg/kit.js'
import { INK } from '../../lib/mg/rig.js'
import {
  camOf, P, staticPark, baller, ballB, uniforms, dressB, BP, mixB, runB, swingPose, pitchPose, throwPose, flipB, STANCE,
  pitchPath, SWINGS, PLATE_Z, ZONE, RUBBER, MOUND_H, FIRST, SECOND, THIRD, crowdRise, flashesB, batFlip, scoreboard,
  gatorade, cooler, celebMsB,
} from '../../lib/mg/baseball.js'
import { T, CELLS, CELL_X, CELL_Y } from '../../lib/sixty/tune.js'
import { batSeat, pitSeat, handOf, arsenalFor } from '../../lib/sixty/rules.js'
import { hitterOf } from '../../lib/mg/baseballModel.js'
import { resultBeat } from '../../lib/sixty/net.js'

export const HOME = { x: 0, z: 0.35 }
const BASES = [HOME, FIRST, SECOND, THIRD, HOME]
const FIELDERS = [[0, 92, 'CF'], [-58, 74, 'LF'], [58, 74, 'RF'], [9, 36, '2B'], [-10, 35, 'SS'], [17, 23, '1B'], [-17.5, 22, '3B']]
const POS_AT = Object.fromEntries(FIELDERS.map(([x, z, k]) => [k, { x, z }]))
const SKINS = ['#8d5a3b', '#f0c4a0', '#5e3c22', '#c09060', '#a87548', '#7a5030']
const FIELD_NUM = [8, 12, 24, 4, 2, 35, 13]
// a seat's men: the same skin and number all game (from the room code, so both screens see the same men)
const hashOf = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 100003; return h }

// the PITCH colours (the mini games' three, plus the curve and the cutter)
export const PITCH_LOOK = {
  FB: { name: 'FASTBALL', short: 'FB', col: '#f2f2ee' },
  SL: { name: 'SLIDER', short: 'SL', col: '#f2c21b' },
  CB: { name: 'CURVEBALL', short: 'CB', col: '#a98bff' },
  CH: { name: 'CHANGEUP', short: 'CH', col: '#6cc4ef' },
  CT: { name: 'CUTTER', short: 'CT', col: '#3fd0c0' },
}

export function makeStage({ me = 0, code = '' } = {}) {
  const h0 = hashOf(code)
  return {
    me, code, fx: [], s: null, win: null, until: 0, p: null, sw: null, r: null, halfCard: null, fin: null,
    nudge: nudge(), pitches: [], book: [[], []], lastPn: 0, kicked: 0,
    men: [0, 1].map(i => ({ skin: SKINS[(h0 + i * 3) % SKINS.length], number: [27, 34, 22, 45, 9, 18][(h0 + i * 5) % 6], c: { skin: SKINS[(h0 + i * 2 + 1) % SKINS.length], number: [9, 12, 15][(h0 + i) % 3] } })),
    // the role this device plays this half ('watch' for a spectator)
    roleOf(s = this.s) { if (!s || this.me === 'watch') return 'watch'; return batSeat(s) === this.me ? 'bat' : 'pit' },
    open(win, until, s) {
      this.halfCard = null   // (the next pitch's window: the half-inning card has had its moment)
      if (win && win.count.b === 0 && win.count.s === 0) this.pitches = []   // (a new plate appearance: a clean zone)
      if (s) this.s = this.r && !this.r.applied ? this.s : s
      this.win = win; this.until = until
    },
    pitch(path, go, s) {
      if (this.r && !this.r.applied) this.applyR()
      if (s) this.s = s
      // the pitcher's and a watcher's screen run a beat behind the room, so the batter's swing is in before the ball
      // gets there (the batter's own screen is on time: he's the one swinging)
      const lag = this.roleOf() === 'bat' ? 0 : 280
      const rel = go + lag + T.WINDUP
      // (the pitcher's own screen: a leg already up from holding PITCH carries on into the delivery)
      this.p = { path, go: go + lag, rel, plate: rel + path.T, pn: path.pn, type: path.type, lift: !!this.hold }
      this.hold = null
      this.sw = null; this.r = null; this.win = null
      if (this.s && this.s.count.b === 0 && this.s.count.s === 0) this.pitches = []
    },
    swing(at, type) { if (this.p && !this.sw) { this.sw = { at, type, mine: true }; this.fx.push('sx-swing') } },
    result(m, at) {
      const res = m.res, call = m.call, before = this.s, after = m.state
      const p = this.p && this.p.pn === res.pn ? this.p : null
      // the batter's press, from the room's result (the other side's swing, or a check the room took)
      if (p && res.swung && !this.sw) {
        const el = (res.e ?? 0) + T.WINDUP + p.path.T - (SWINGS[call?.bat?.swing]?.ms ?? 135)
        this.sw = { at: p.go + el, type: call?.bat?.swing ?? 'contact', mine: false }
      }
      const contactAt = p ? (this.sw ? this.sw.at + (SWINGS[this.sw.type]?.ms ?? 135) : p.plate) : at
      const start = Math.max(at, p ? Math.min(contactAt, p.plate + 40) : at)
      this.r = { res, call, before, after, at: start, applied: false, beat: resultBeat(res, before, after), pn: res.pn, pitchType: p?.type ?? call?.pit?.type, mph: p?.path?.mph }
      if (p && res.to) this.pitches.push({ to: res.to, type: p.type, n: this.pitches.length + 1 })
      if (!p) this.p = null
      this.fxFor(this.r)
    },
    applyR() { if (this.r && !this.r.applied) { this.r.applied = true; this.s = this.r.after } },
    half(m, at) { this.applyR(); this.pitches = []; this.fx.push('sx-crowd-bed'); this.halfCard = { at, inning: m.inning, half: m.half, score: m.score } },
    final(m, at) { this.applyR(); this.fin = { at, m } },
    // the sounds and haptics a result asks for (the host plays them as each moment comes)
    fxFor(r) {
      const q = r.fxq = []
      const { res, before, after } = r
      const k = res.kind, pl = res.play, ended = after && before && after.pa > before.pa
      if (k === 'ball') q.push([0, 'sx-mitt'], [260, 'sx-ball'])
      else if (k === 'strike') q.push([0, 'sx-mitt'], [200, 'sx-strike'])
      else if (k === 'whiff') q.push([0, 'sx-mitt'])
      else if (k === 'foul') q.push([0, res.contact?.tip ? 'sx-tip' : 'sx-foul'], [0, 'h:light'])
      else if (k === 'play') {
        const hard = (res.contact?.ev ?? 0) >= 98
        q.push([0, hard ? 'sx-crack' : 'sx-crack-s'], [0, hard ? 'h:heavy' : 'h:medium'])
        if (pl?.kind === 'HR') q.push([400, 'sx-crowd'], [900, 'h:heavy'])
        else if (!pl?.out && (before?.bases?.[1] || before?.bases?.[2])) q.push([700, 'sx-crowd'])
        if (pl?.out && !['GO', 'DP', 'FC'].includes(pl.kind)) q.push([flyDur(r) * 1000, 'sx-glove'])
        else if (pl?.out) q.push([(flyDur(r) + 0.25) * 1000, 'sx-glove'], [(flyDur(r) + 0.85) * 1000, 'sx-glove'])
      }
      if (ended && (k === 'strike' || k === 'whiff')) q.push([380, 'stamp'], [380, 'h:success'], ...(after.outs === 0 || after.phase === 'over' ? [[500, 'sx-crowd']] : []))
      if (ended && (k === 'ball' || k === 'ibb')) q.push([380, 'stamp'])
      r.fxAt = 0
    },
  }
}

// ── The timeline of one pitch ────────────────────────────────────────────────
// set (on the rubber) → wind (go..rel) → flight (rel..plate) → result (from r.at)
function phaseOf(st, now) {
  const p = st.p
  if (!p) return 'set'
  if (now < p.go) return 'set'
  if (now < p.rel) return 'wind'
  if (st.r && now >= st.r.at) return 'result'
  if (now < p.plate + 60) return 'flight'
  return 'wait'
}
const flyDur = r => {
  const pl = r.res.play, la = r.res.contact?.la ?? 20
  if (!pl) return 1
  if (pl.kind === 'HR') return clamp((pl.hang ?? 3) * 0.5, 1.6, 2.6)
  return la >= 8 ? clamp((pl.hang ?? 1.5) * 0.55, 0.9, 2.4) : 1.0
}

// ── Cameras ──────────────────────────────────────────────────────────────────
// cyF: where the lens's middle sits, a share of the canvas's height (this screen has no title bar or pads)
// (the lens scales with the picture's height on a wide screen, so a computer sees the same framing with more at the sides)
// (o.fov: the widest the lens may go across, tan of the half-angle: the high cameras show only the park that's built)
function cam(view, o, cyF) { const C = camOf(view, o); C.F = o.F * Math.min(view.w / 360, view.h / 640); if (o.fov) C.F = Math.max(C.F, view.w / 2 / o.fov); C.vx = view.w / 2; C.cy = Math.round(view.h * cyF); return C }
// THE PLATE CAMERA, both players' (the established games' view): low behind the plate, a long lens, the zone big in the
// middle of the picture (about half the width of a phone) with the pitcher out beyond it. No catcher in the way: his
// mitt shows where he sets up. The hitter stands at the side of the frame.
export const batCam = view => cam(view, { x: 0, y: 1.05, z: -3.0, pitch: -0.01, F: 1100 }, 0.33)
const pitCam = (view, hand) => cam(view, { x: hand > 0 ? -0.62 : 0.62, y: 2.7, z: 27.5, yaw: Math.PI, pitch: 0.035, F: 1320 }, 0.27)
// THE BOARD's picture (board.jsx): the plate from behind the catcher, low and on a long lens, the plate and both boxes
// in chalk on the dirt at the bottom of the frame, the infield and the mound beyond. The zone's frame floats over it,
// drawn by the board just above the plate, as wide as the zone is to the plate. Held still: drawn once a state.
export function plateCam(view) {
  const C = camOf(view, { x: 0, y: 2.3, z: -5.4, pitch: 0.22, F: 400 })
  const frameH = Math.min(view.h * 0.6, view.w * 0.5 * 1.2), plateW = frameH / 1.2 / 1.16
  C.F = plateW * Math.hypot(5.83, 2.3) / 0.432; C.vx = view.w / 2; C.cy = 0
  const q = P(C, 0, 0, 0.22)
  C.cy = Math.round(view.h * 0.86 - q.y)
  return C
}
export function drawPlate(ctx, st, view) {
  const s = st.s, C = plateCam(view)
  if (!s) { ctx.fillStyle = '#060a12'; ctx.fillRect(0, 0, view.w, view.h); return C }
  const Pt = pitSeat(s), A = arsenalFor(s)
  const usSeat = st.me === 'watch' ? 0 : st.me
  const K = uniforms(view, s.home === usSeat)
  const kitOf = seat => (seat === usSeat ? K.us : K.them)
  const teamOf = seat => (seat === usSeat ? [view.colors.us, view.colors.trim] : [view.colors.them, view.colors.themTrim ?? '#f4efe6'])
  staticPark(ctx, view, C, 'sx-plate', { team: teamOf(s.home), noBoard: true })
  const pLook = dressB(kitOf(Pt), st.men[Pt], { front: true, glove: A.hand > 0 ? 'R' : 'L', capLetter: (nm(st, Pt) || 'G')[0], name: null })
  baller(ctx, C, 0, RUBBER + 0.2, BP.stand, pLook, { y: MOUND_H })
  return C
}
// the broadcast's high angle from behind home, turned toward the ball (in 2.5-degree steps, so the park bakes once a play)
function playCam(view, phi) {
  const yaw = Math.round(clamp(phi * 0.55, -26, 26) / 2.5) * 2.5 * Math.PI / 180, D = 15
  return cam(view, { x: -Math.sin(yaw) * D, y: 15, z: -Math.cos(yaw) * D, yaw, pitch: 0.5, F: 330, fov: 0.62 }, 0.64)
}

// the trot: low behind third, looking across the diamond at second and in at the plate
function trotCam(view, a) {
  const k = a < 3.6 ? 0 : 1
  return k ? cam(view, { x: 3.6, y: 1.5, z: -3.5, yaw: -0.74, pitch: 0.05, F: 330, fov: 0.62 }, 0.5) : cam(view, { x: 6, y: 2.2, z: 10, yaw: -0.29, pitch: 0.04, F: 520, fov: 0.42 }, 0.55)
}

// ── Where the ball is ────────────────────────────────────────────────────────
function pitchBall(p, now, held) {
  const f = (now - p.rel) / p.path.T
  if (f < 0) return null
  const g = held ? Math.min(f, 1) : Math.min(f, 1.06)
  return { ...pitchPath(p.path, g), spin: f * (p.type === 'FB' ? 26 : p.type === 'CB' ? 9 : p.type === 'CH' ? 7 : 14), f }
}
// off the bat: the flight from the result's exit velocity, launch and spray (mg/atbat.js), metres
function hitBall(r, a) {
  const c = r.res.contact ?? {}, pl = r.res.play
  if (r.res.kind === 'foul') {
    if (c.tip) return null
    const phi = c.phi ?? 60, back = Math.abs(phi) > 50, ux = Math.sin(phi * Math.PI / 180), vz = back ? -1 : Math.cos(phi * Math.PI / 180)
    return { x: ux * a * 26, y: Math.max(0.1, 0.9 + a * 14 - a * a * 6), z: PLATE_Z + vz * a * 20, spin: a * 30 }
  }
  if (!pl) return null
  const D = Math.max(pl.dist ?? 22, 18), rad = (c.phi ?? 0) * Math.PI / 180, la = c.la ?? 20
  const dur = flyDur(r)
  if (la < 8) {
    const k = clamp(a / dur, 0, 1), d = D * (1 - (1 - k) ** 2)
    return { x: Math.sin(rad) * d, y: 0.05 + Math.abs(Math.sin(k * 7)) * 0.4 * (1 - k), z: PLATE_Z + Math.cos(rad) * d, spin: a * 20, k }
  }
  const k = clamp(a / dur, 0, pl.kind === 'HR' ? 1.35 : 1)
  // (drawn at about half its real height: the high camera keeps a fly ball in the picture, its shadow tells the depth)
  const apex = clamp(((c.ev ?? 90) * 0.447 * Math.sin(la * Math.PI / 180)) ** 2 / (2 * 9.81) * 0.62, 3, 45) * 0.5
  const d = D * k * (pl.kind === 'HR' ? 1.08 : 1)
  return { x: Math.sin(rad) * d, y: Math.max(0.05, 0.9 + apex * 4 * k * (1 - k)), z: PLATE_Z + Math.cos(rad) * d, spin: a * 25, k }
}
// a throw: from one spot to another, a low arc, ms long
const throwAt = (a, b, f, hgt = 2.2) => ({ x: lerp(a.x, b.x, f), y: 1.6 + Math.sin(f * Math.PI) * hgt, z: lerp(a.z, b.z, f), spin: f * 30 })

// The play, worked out once: who fields it, where the throw goes, where every runner ends up
function playPlan(r) {
  if (r.plan) return r.plan
  const pl = r.res.play, before = r.before, after = r.after
  const at = pl?.at ?? { x: 0, z: 30 }, dur = flyDur(r), la = r.res.contact?.la ?? 20
  const ground = la < 8, kind = pl?.kind
  // the man who gets to it
  let who = 0, best = Infinity
  FIELDERS.forEach(([x, z], i) => { const d = Math.hypot(x - at.x, z - at.z); if (d < best) { best = d; who = i } })
  const reach = kind === 'HR' ? { x: at.x * 0.97, z: at.z * 0.97 } : at
  const plan = { who, reach, dur, ground, throws: [] }
  if (kind === 'GO' || kind === 'FC' || kind === 'DP') {
    const t0 = dur + 0.25
    if (kind === 'DP') { plan.throws.push({ from: reach, to: SECOND, t0, t1: t0 + 0.5 }); plan.throws.push({ from: SECOND, to: FIRST, t0: t0 + 0.65, t1: t0 + 1.15 }) }
    else if (kind === 'FC') plan.throws.push({ from: reach, to: before?.bases?.[2] && before?.bases?.[1] && before?.bases?.[0] ? HOME : SECOND, t0, t1: t0 + 0.5 })
    else plan.throws.push({ from: reach, to: FIRST, t0, t1: t0 + 0.6 })
  } else if (kind === 'SF') plan.throws.push({ from: reach, to: HOME, t0: dur + 0.35, t1: dur + 1.35 })
  else if (pl && !pl.out && kind !== 'HR') plan.throws.push({ from: reach, to: SECOND, t0: dur + 0.75, t1: dur + 1.55 })
  // the runners: where each one starts and ends (the lead runners score first; anyone left over was put out)
  const on = before?.bases ?? [false, false, false], aft = after?.bases ?? [false, false, false]
  const scoreRuns = (after?.score?.[batSeat(before)] ?? 0) - (before?.score?.[batSeat(before)] ?? 0)
  const bDest = { '1B': 1, '2B': 2, '3B': 3, HR: 4, FC: 1 }[kind] ?? (pl && !pl.out ? 1 : 0)
  const taken = new Set()
  if (bDest >= 1 && bDest <= 3) taken.add(bDest)
  const runners = []
  let runs = scoreRuns - (kind === 'HR' ? 1 : 0)
  for (const i of [2, 1, 0]) {
    if (!on[i]) continue
    const from = i + 1
    let to
    if (runs > 0) { to = 4; runs-- }
    else {
      to = null
      for (let b = 3; b >= from; b--) if (aft[b - 1] && !taken.has(b)) { to = b; break }
      if (to == null) to = -(from + 1)   // put out going to the next base
    }
    if (to > 0 && to < 4) taken.add(to)
    runners.push({ from, to })
  }
  plan.runners = runners
  plan.batter = { from: 0, to: kind === 'HR' ? 4 : bDest >= 1 ? bDest : -1 }
  r.plan = plan
  return plan
}
// a runner from base `from` toward `to` (4 home; negative: out on the way to |to|), a seconds in, speed in bases a second
function runnerAt(from, to, a, perBase = 1.15, delay = 0) {
  const out = to < 0, dest = out ? Math.abs(to) : to
  const t = Math.max(0, a - delay), n = dest - from
  if (n <= 0) return { ...BASES[from], moving: false, out }
  const prog0 = clamp(t / perBase, 0, out ? n - 0.35 : n)
  const seg = Math.min(Math.floor(prog0), BASES.length - 2), f = prog0 - seg
  const A = BASES[from + seg], B = BASES[Math.min(from + seg + 1, 4)]
  return { x: lerp(A.x, B.x, f), z: lerp(A.z, B.z, f), moving: prog0 < (out ? n - 0.35 : n) - 0.001, out, done: !out && prog0 >= n }
}
// a man's lead off his base
const leadOf = i => (i === 2 ? { x: THIRD.x + 2.6, z: THIRD.z - 2.6 } : i === 0 ? { x: FIRST.x - 2.8, z: FIRST.z + 2.8 } : { x: SECOND.x - 2.6, z: SECOND.z - 2.4 })

// ── The picture ──────────────────────────────────────────────────────────────
export function drawStage(ctx, st, view, now) {
  const s = st.s
  if (!s) { ctx.fillStyle = '#060a12'; ctx.fillRect(0, 0, view.w, view.h); return }
  const ph = phaseOf(st, now), r = st.r
  // the bug takes the new count at the umpire's call, the runs and outs once the play's done; after the beat the
  // field is the new state's
  if (r && !r.applied && now >= r.at + (r.res.kind === 'play' ? Math.min(r.beat - 500, 2400) : 250)) st.applyR()
  if (r && r.applied && now > r.at + r.beat + 150 && st.r === r) { st.lastR = r; st.r = null; if (st.p?.pn === r.pn) st.p = null; return drawStage(ctx, st, view, now) }
  // the beat's sounds, each as its moment comes
  if (r?.fxq) while (r.fxAt < r.fxq.length && now >= r.at + r.fxq[r.fxAt][0]) st.fx.push(r.fxq[r.fxAt++][1])
  if (st.p && !st.p.rFx && now >= st.p.rel) { st.p.rFx = true; st.fx.push('h:light', 'sx-release') }
  const S0 = r?.before ?? s
  const B = batSeat(S0), Pt = pitSeat(S0), hand = handOf(S0), A = arsenalFor(S0)
  const role = st.me === 'watch' ? 'watch' : B === st.me ? 'bat' : 'pit'
  const usSeat = st.me === 'watch' ? 0 : st.me
  const K = uniforms(view, S0.home === usSeat)
  const kitOf = seat => (seat === usSeat ? K.us : K.them)
  const teamOf = seat => (seat === usSeat ? [view.colors.us, view.colors.trim] : [view.colors.them, view.colors.themTrim ?? '#f4efe6'])
  const inPlayNow = r && now >= r.at && r.res.kind === 'play' && now < r.at + r.beat + 1400 && !st.halfCard
  const a = r ? (now - r.at) / 1000 : 0
  // the camera
  let C, camKind
  // a home run: once it's gone, the camera comes down to the base path for the trot (rounding second, then home)
  const trot = inPlayNow && r.res.play?.kind === 'HR' && a > 2.3
  if (trot) { C = trotCam(view, a); camKind = 'trot' }
  else if (inPlayNow) { C = playCam(view, r.res.contact?.phi ?? 0); camKind = 'play' }
  // (st.tv: the turn screen's TV, always the broadcast's camera; the zone is the board's)
  else if (!st.tv && (role !== 'watch' || st.watchCam === 'bat')) { C = batCam(view); camKind = 'bat' }
  else { C = pitCam(view, hand); camKind = 'pit' }
  st.C = C; st.camKind = camKind; st.view = view
  const home = teamOf(S0.home)
  // the cut to the high angle: a quick push in as it lands (the camera finding the ball), never under Reduce Motion
  ctx.save()
  if (camKind === 'play' && !reduceMotion()) { const z = 1 + 0.06 * (1 - easeOut(clamp(a / 0.45, 0, 1))); ctx.translate(view.w / 2, view.h * 0.6); ctx.scale(z, z); ctx.translate(-view.w / 2, -view.h * 0.6) }
  // contact: a 2 px kick for 80 ms
  if (r && r.res.kind === 'play' && !reduceMotion() && st.kicked !== r.pn && now >= r.at) { st.kicked = r.pn; st.nudge.kick(now, 2, 0, 1, 80) }
  if (r && r.res.play?.kind === 'HR' && !reduceMotion() && st.kickedHr !== r.pn && a > 0.15) { st.kickedHr = r.pn; st.nudge.kick(now, 3, 0, 1, 200) }
  st.nudge.apply(ctx, now, view)
  // (the park's scoreboard only when the whole of it is in the picture: never a black box cut at the edge)
  const bA = P(C, 22, 31, 150), bB = P(C, 52, 17, 140)
  const noBoard = !bA.ok || !bB.ok || Math.min(bA.x, bB.x) < 4 || Math.max(bA.x, bB.x) > view.w - 4 || Math.min(bA.y, bB.y) < 2
  staticPark(ctx, view, C, `sx-${camKind}`, { team: home, noBoard })
  // the scoreboard out in right-centre: the real score
  const awayS = 1 - S0.home
  if (!noBoard) scoreboard(ctx, C, { us: nm(st, S0.home).toUpperCase(), them: nm(st, awayS).toUpperCase(), mine: (r?.applied ? s : S0).score[S0.home], opp: (r?.applied ? s : S0).score[awayS], half: S0.half ? 'B' : 'T', inning: S0.inning, balls: S0.count.b, strikes: S0.count.s, outs: S0.outs })
  // the crowd on its feet: a hit with men in scoring position, a home run, a strikeout with two out
  const pop = popOf(r)
  if (pop) { crowdRise(ctx, C, home, (now - r.at) - pop.at, pop.ms); flashesB(ctx, C, (now - r.at) - pop.at, (r.pn % 9) + 3) }
  const list = []
  const push = (X, Z, fn) => { const q = P(C, X, 1, Z); list.push({ d: q.ok ? q.d : -1, fn }) }
  const pLook = dressB(kitOf(Pt), st.men[Pt], { front: camKind !== 'pit', glove: A.hand > 0 ? (camKind === 'pit' ? 'L' : 'R') : (camKind === 'pit' ? 'R' : 'L'), capLetter: (nm(st, Pt) || 'G')[0], name: null })
  const bLook = dressB(kitOf(B), st.men[B], { front: camKind !== 'bat', helmet: true, flap: -hand, batGloves: [teamOf(B)[1] ?? '#f2f2ee', '#1a1d22'], capLetter: (nm(st, B) || 'G')[0] })
  const fieldLook = i => dressB(kitOf(Pt), { number: FIELD_NUM[i], skin: SKINS[(i + Pt * 2) % SKINS.length] }, { front: camKind !== 'pit' || i >= 3, glove: 'R' })
  const plan = inPlayNow || (r && r.res.kind === 'play' && now >= r.at) ? playPlan(r) : null
  // the defence
  FIELDERS.forEach(([X, Z, pos], i) => {
    let x = X, z = Z, pose = BP.ready
    if (plan) {
      const f = plan.who === i
      if (f) {
        // to the ball: there as it comes down (a fly), or where it's fielded (a grounder); a hit, he chases it down
        const pl = r.res.play, arrive = plan.dur + (pl.out ? 0 : 0.7)
        const k = clamp(a / arrive, 0, 1)
        x = lerp(X, plan.reach.x, easeInOut(k)); z = lerp(Z, plan.reach.z, easeInOut(k))
        pose = k < 1 ? runB(now / 230, 0.9) : BP.ready
        if (pl.kind === 'HR') pose = k < 1 ? runB(now / 230, 0.9) : BP.stare
        else if (pl.out && !plan.ground && a >= plan.dur - 0.25 && a < plan.dur + 0.6) pose = { ...BP.ready, hry: -110, hrx: 8, mitt: 1, face: 1 }
        const th = plan.throws[0]
        if (th && a >= th.t0 - 0.3 && a < th.t1) pose = throwPose(clamp((a - (th.t0 - 0.3)) / 0.5, 0, 1), 1)
        else if (th && a >= th.t1) pose = BP.stand
      } else {
        // the others drift toward it, or cover a bag
        const pl = r.res.play
        if (i === 5 && plan.throws.some(t => t.to === FIRST)) { x = lerp(X, FIRST.x - 0.6, clamp(a / 0.6, 0, 1)); z = lerp(Z, FIRST.z + 0.2, clamp(a / 0.6, 0, 1)); pose = a > plan.dur ? { ...BP.ready, hry: -90, mitt: 1 } : runB(now / 230, 0.8) }
        else if ((i === 3 || i === 4) && plan.throws.some(t => t.to === SECOND) && i === (r.res.contact?.phi > 0 ? 4 : 3)) { x = lerp(X, SECOND.x, clamp(a / 0.8, 0, 1)); z = lerp(Z, SECOND.z - 0.6, clamp(a / 0.8, 0, 1)); pose = a < 0.8 ? runB(now / 230, 0.8) : { ...BP.ready, mitt: 1 } }
        else if (pl && Math.hypot(pl.at.x - X, pl.at.z - Z) < 30) { const k = clamp(a / 1.6, 0, 0.45); x = lerp(X, pl.at.x, k); z = lerp(Z, pl.at.z, k); pose = k < 0.45 ? runB(now / 240, 0.7) : BP.ready }
      }
    } else if (ph === 'wind' || ph === 'flight') {
      // in their crouch as the pitch is on the way
      const k = clamp((now - (st.p?.go ?? now)) / 500, 0, 1); pose = mixB(BP.stand, BP.ready, k)
    } else pose = mixB(BP.ready, BP.stand, 0.6)
    const L = fieldLook(i)
    push(x, z, () => baller(ctx, C, x, z, camKind === 'pit' && i < 3 ? pose : pose, L, { shadow: true }))
  })
  // the men on base, leading off; on contact they go
  const onBase = S0.bases
  if (plan) {
    for (const rn of plan.runners) {
      const q = runnerAt(rn.from, rn.to, a, 1.0, 0.05)
      const pose = q.moving ? runB(now / 220 + rn.from * 0.3, 1) : q.out ? BP.walkOff : BP.stand
      if (q.out && a > 2.4) continue
      push(q.x, q.z, () => baller(ctx, C, q.x, q.z, pose, dressB(kitOf(B), { number: [5, 17, 22][rn.from - 1], skin: SKINS[(rn.from + B) % SKINS.length] }, { front: true, helmet: true, noBat: true })))
    }
  } else {
    // a steal: the runner goes at the release
    const st2 = r?.res?.steal && !r.res.steal.hitAndRun ? r.res.steal : null
    ;[0, 1, 2].forEach(i => {
      if (!onBase[i]) return
      let { x, z } = leadOf(i), pose = BP.lead
      if (st2 && st.p && (i === st2.from || (st2.double && i === 0)) && now >= st.p.rel) {
        const k = clamp((now - st.p.rel) / 1500, 0, st2.safe || i !== st2.from ? 1 : 0.88), to = [SECOND, THIRD, HOME][i]
        x = lerp(x, to.x, k); z = lerp(z, to.z, k); pose = k < 1 ? runB(now / 220, 1) : (i === st2.from && !st2.safe ? BP.walkOff : BP.stand)
      } else if (ph === 'wind' || ph === 'flight') pose = mixB(BP.lead, { ...BP.lead, hy: 40 }, 0.5)
      push(x, z, () => baller(ctx, C, x, z, pose, dressB(kitOf(B), { number: [5, 17, 22][i], skin: SKINS[(i + 1 + B) % SKINS.length] }, { front: camKind !== 'bat', helmet: true, noBat: true })))
    })
  }
  // the pitcher on the mound
  const pit = pitcherPose(st, now, ph, camKind, A.hand, S0)
  push(0, RUBBER + 0.2, () => baller(ctx, C, 0, RUBBER + 0.2, pit.pose, pLook, { y: MOUND_H, turn: pit.turn, lift: pit.lift, name: camKind === 'bat' ? nm(st, Pt) : null }))
  // the umpire (from out past the mound and up high)
  if (camKind !== 'bat') { const ump = umpPose(st, now, ph); push(-0.28 * hand, -1.55, () => baller(ctx, C, -0.28 * hand, -1.55, ump, dressB(K.ump, { skin: '#c09060' }, { front: true }), { shadow: false })) }
  // the catcher: in his crouch behind the plate (in front of us from the hitter's camera)
  const cat = catcherPose(st, now, ph, camKind)
  const catLook = dressB(kitOf(Pt), st.men[Pt].c, { front: camKind !== 'bat', catcher: true, glove: camKind === 'bat' ? 'L' : 'R' })
  const catZ = camKind === 'bat' ? -0.95 : -0.82
  if (camKind !== 'bat') push(0.0, catZ, () => baller(ctx, C, 0, catZ, cat, catLook, { shadow: true, size: 0.94 }))
  // the hitter
  const bt = batterPose(st, now, ph, camKind, hand, r)
  if (bt && camKind !== 'bat') push(bt.x, bt.z, () => baller(ctx, C, bt.x, bt.z, bt.pose, bLook, { turn: bt.turn, name: camKind === 'pit' ? nm(st, B) : null }))
  // the ball
  const ball = ballNow(st, now, ph, plan, r)
  const ballFn = b => () => { ghosts(ctx, C, st, now, b); ballB(ctx, C, b.x, b.y, b.z, b.spin, { shadow: !!b.shadow }) }
  if (ball && !(camKind === 'bat' && ball.z <= 2.2)) push(ball.x, ball.z, ballFn(ball))
  list.sort((p, q) => q.d - p.d)
  for (const it of list) it.fn()
  if (camKind === 'bat') {
    // the hitter, big at the side of the frame (drawn a little in from where he stands so the long lens keeps him), the
    // catcher's mitt where he's set up (the zone itself is the HUD's), the ball into it
    const cheat = bt ? { x: bt.x * 0.42, z: bt.z } : null
    const bp = bt ? baller(ctx, C, cheat.x, cheat.z, bt.pose, bLook, { turn: bt.turn, shadow: true, size: 0.44 }) : null
    if (r?.res?.play?.kind === 'HR' && bp?.ok) batFlip(ctx, bp.x + hand * 20 * bp.s * 0.44 / 59, bp.y - 95 * bp.s * 0.44 / 59, now - r.at - 380, bp.s * 0.44, hand)
    mitt(ctx, C, st, now, ph, r)
    if (ball && ball.z <= 2.2 && !ball.hidden) ballFn(ball)()
  }
  // contact: the bat's flash and six square chalk shards off it, the way the ball went
  if (r && (r.res.kind === 'play' || r.res.kind === 'foul') && now >= r.at && now < r.at + 220 && camKind !== 'play') contactFlash(ctx, C, st, now, r)
  // the home run: fireworks over the fence, pixel squares, no glow
  if (r?.res?.play?.kind === 'HR' && camKind === 'play' && a > 1.2 && !lightMode()) fireworks(ctx, view, now - r.at - 1200, r.pn, teamOf(B))
  ctx.restore()
  // the walk-off: his team out of the dugout to meet him at the plate (over the play), the cooler
  if (st.fin && st.fin.m.ended === 'walkoff' && now - st.fin.at < 4200 && !lightMode()) mob(ctx, view, st, now - st.fin.at, K, kitOf, teamOf, B)
}
const nm = (st, seat) => st.names?.[seat] ?? (seat === 0 ? 'Guest' : 'CPU')
// when the crowd gets up, ms into the result, and for how long
function popOf(r) {
  if (!r) return null
  const k = r.res.kind, pl = r.res.play, b = r.before, af = r.after
  if (pl?.kind === 'HR') return { at: 500, ms: 3600 }
  if (k === 'play' && !pl.out && (b?.bases?.[1] || b?.bases?.[2])) return { at: 700, ms: 2400 }
  if ((k === 'strike' || k === 'whiff') && af && b && af.pa > b.pa && b.outs === 2) return { at: 300, ms: 2200 }
  return null
}

function ballNow(st, now, ph, plan, r) {
  const p = st.p
  if (r && now >= r.at && (r.res.kind === 'play' || r.res.kind === 'foul')) {
    const a = (now - r.at) / 1000
    if (plan?.throws?.length) {
      for (const t of plan.throws) if (a >= t.t0 && a < t.t1) return { ...throwAt(t.from, t.to, (a - t.t0) / (t.t1 - t.t0)), shadow: true }
      const last = plan.throws[plan.throws.length - 1]
      if (a >= last.t1) return { x: last.to.x, y: 1.3, z: last.to.z, spin: 0, shadow: true }
      // a fly caught: it's in his glove until he lets it go
      if (r.res.play.out && !plan.ground && a >= plan.dur) return { x: plan.reach.x, y: 1.9, z: plan.reach.z, spin: 0, shadow: true }
    } else if (r.res.play?.out && !plan?.ground && plan && a >= plan.dur) return null
    const b = hitBall(r, a)
    // a hit dies in the outfield: picked up and held
    return b ? { ...b, shadow: true } : null
  }
  if (!p) return null
  if (ph === 'set' || ph === 'wind') return null
  // swung and it hasn't come back from the room yet: the ball is held at the bat (it's inside the swing)
  const contactAt = st.sw ? st.sw.at + (SWINGS[st.sw.type]?.ms ?? 135) : Infinity
  if (!r && now >= contactAt && now >= p.plate - 30) return { ...pitchPath(p.path, 1), spin: 0, hidden: true }
  const b = pitchBall(p, now, ph === 'wait' || (r && r.res.kind !== 'play'))
  if (!b) return null
  if (r && (r.res.kind === 'ball' || r.res.kind === 'strike' || r.res.kind === 'whiff') && b.f > 1.06) return { ...pitchPath(p.path, 1.06), held: true, hidden: true }
  return b
}
// two ghost balls trailing the pitch, flat (no glow)
function ghosts(ctx, C, st, now, b) {
  const p = st.p
  if (!p || b.f == null || b.f > 1.02 || b.f < 0.05) return
  for (const [df, al] of [[0.07, 0.32], [0.14, 0.16]]) {
    const q = pitchPath(p.path, Math.max(0, b.f - df)), pt = P(C, q.x, q.y, q.z)
    if (!pt.ok) continue
    const rr = Math.max(1.4, 0.037 * pt.s * lerp(2.4, 1, clamp(0.037 * pt.s / 5, 0, 1)))
    ctx.globalAlpha = al; ctx.fillStyle = PITCH_LOOK[p.type]?.col ?? '#f2f2ee'
    ctx.fillRect(Math.round(pt.x - rr), Math.round(pt.y - rr), Math.round(rr * 2), Math.round(rr * 2))
  }
  ctx.globalAlpha = 1
}

// the catcher's mitt, seen from behind him: where he's set up (the pitcher's target, or the middle), then reaching for
// where the ball really is; a strikeout and it pops up for the throw
function mitt(ctx, C, st, now, ph, r) {
  const p = st.p, set = st.aim ?? { x: 0, y: 0.6 }
  let x = set.x, y = set.y
  if (p && (ph === 'flight' || ph === 'wait' || ph === 'result')) { const k = clamp((now - p.rel) / p.path.T, 0, 1) ** 2; x = lerp(set.x, p.path.to.x, k); y = lerp(set.y, p.path.to.y, k) }
  if (r && now >= r.at && r.res.kind !== 'ball' && r.res.kind !== 'strike' && r.res.kind !== 'whiff') return
  const q = P(C, x, y - 0.05, PLATE_Z - 0.45)
  if (!q.ok) return
  const R = 0.07 * q.s
  paintMitt(ctx, q.x, q.y, R)
}
// A catcher's mitt in the art layer's style: the ink outline, the round body and the thumb, the dark pocket, the laced
// web between thumb and fingers, the rim's lacing, the wrist strap. R: its radius on the screen
export function paintMitt(ctx, x, y, R) {
  const body = () => { ctx.beginPath(); ctx.ellipse(x - R * 0.08, y, R, R * 1.05, 0, 0, 6.2832) }
  const thumb = () => { ctx.beginPath(); ctx.ellipse(x + R * 0.78, y + R * 0.18, R * 0.42, R * 0.66, -0.35, 0, 6.2832) }
  ctx.fillStyle = INK
  ctx.save(); ctx.translate(0, 0)
  for (const f of [body, thumb]) { f(); ctx.lineWidth = Math.max(2, R * 0.16); ctx.strokeStyle = INK; ctx.stroke() }
  // the leather: lit from the upper left
  thumb(); ctx.fillStyle = '#7a4524'; ctx.fill()
  body(); ctx.fillStyle = '#8f5530'; ctx.fill()
  ctx.save(); body(); ctx.clip(); ctx.fillStyle = '#74411f'; ctx.beginPath(); ctx.ellipse(x + R * 0.35, y + R * 0.5, R * 0.9, R * 0.75, 0, 0, 6.2832); ctx.fill(); ctx.restore()
  // the web: laced squares between the fingers and the thumb
  const wx = x + R * 0.48, wy = y - R * 0.62, ws = R * 0.5
  ctx.fillStyle = '#4a2a15'; ctx.fillRect(wx - ws / 2, wy - ws / 2, ws, ws)
  ctx.strokeStyle = '#c79a62'; ctx.lineWidth = Math.max(1, R * 0.07); ctx.beginPath()
  for (let k = 1; k < 3; k++) { const t = k / 3; ctx.moveTo(wx - ws / 2 + ws * t, wy - ws / 2); ctx.lineTo(wx - ws / 2 + ws * t, wy + ws / 2); ctx.moveTo(wx - ws / 2, wy - ws / 2 + ws * t); ctx.lineTo(wx + ws / 2, wy - ws / 2 + ws * t) }
  ctx.stroke()
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, R * 0.08); ctx.strokeRect(wx - ws / 2, wy - ws / 2, ws, ws)
  // the pocket
  ctx.fillStyle = '#5c3219'; ctx.beginPath(); ctx.ellipse(x - R * 0.02, y + R * 0.08, R * 0.5, R * 0.56, 0, 0, 6.2832); ctx.fill()
  ctx.strokeStyle = 'rgba(255,214,160,.28)'; ctx.lineWidth = Math.max(1, R * 0.08); ctx.beginPath(); ctx.arc(x - R * 0.02, y + R * 0.08, R * 0.44, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke()
  // the rim's lacing
  ctx.save(); ctx.setLineDash([Math.max(2, R * 0.16), Math.max(2, R * 0.14)]); ctx.strokeStyle = '#d6a96c'; ctx.lineWidth = Math.max(1, R * 0.08)
  ctx.beginPath(); ctx.ellipse(x - R * 0.08, y, R * 0.86, R * 0.9, 0, Math.PI * 0.62, Math.PI * 1.85); ctx.stroke(); ctx.restore()
  // the wrist strap
  ctx.fillStyle = INK; ctx.fillRect(x - R * 0.55, y + R * 0.92, R * 0.9, R * 0.3)
  ctx.fillStyle = '#3b2414'; ctx.fillRect(x - R * 0.5, y + R * 0.95, R * 0.8, R * 0.22)
  ctx.restore()
}
// the zone at the plate: chalk lines and its nine boxes; his LOOK cell faint on his own screen
function zoneFrame(ctx, C, st) {
  const a = P(C, ZONE.x0, ZONE.y1, PLATE_Z), b = P(C, ZONE.x1, ZONE.y0, PLATE_Z)
  if (!a.ok || !b.ok) return
  ctx.strokeStyle = 'rgba(244,244,236,.5)'; ctx.lineWidth = 1.4; ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y)
  ctx.strokeStyle = 'rgba(244,244,236,.16)'; ctx.lineWidth = 1; ctx.beginPath()
  for (let k = 1; k < 3; k++) { const x = lerp(a.x, b.x, k / 3), y = lerp(a.y, b.y, k / 3); ctx.moveTo(x, a.y); ctx.lineTo(x, b.y); ctx.moveTo(a.x, y); ctx.lineTo(b.x, y) }
  ctx.stroke()
  const look = st.look
  const i = CELLS.indexOf(look)
  if (i >= 0) {
    const cw = (b.x - a.x) / 3, ch = (b.y - a.y) / 3, cx = a.x + (i % 3) * cw, cy = a.y + Math.floor(i / 3) * ch
    ctx.fillStyle = 'rgba(98,226,159,.13)'; ctx.fillRect(cx, cy, cw, ch)
    ctx.strokeStyle = 'rgba(98,226,159,.55)'; ctx.lineWidth = 1.2; ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1)
  }
}

// ── The men ──────────────────────────────────────────────────────────────────
function pitcherPose(st, now, ph, camKind, hand, S0) {
  const p = st.p, r = st.r, slide = S0.bases.some(Boolean)
  let f = 0
  if (ph === 'wind') f = p.lift ? lerp(0.3, 0.68, clamp((now - p.go) / T.WINDUP, 0, 1)) : 0.68 * clamp((now - p.go) / T.WINDUP, 0, 1)
  else if (p && ph !== 'set') f = lerp(0.68, 1, prog(now - p.rel, 0, 520))
  let pose = ph === 'set' ? BP.set : pitchPose(f, hand, { slide })
  // holding PITCH on his own screen: he comes set and the leg comes up (the delivery's first third), and holds there
  if (ph === 'set' && st.hold && !st.r) pose = pitchPose(0.3 * easeOut(clamp((now - st.hold.at) / 450, 0, 1)), hand, { slide })
  let turn = 0, lift = 0
  if (r && now >= r.at) {
    const a = now - r.at, k = r.res.kind, ended = r.after && r.before && r.after.pa > r.before.pa
    if (ended && (k === 'strike' || k === 'whiff')) {
      // the strikeout: the fist pump off the mound
      turn = camKind === 'pit' ? easeOut(prog(a, 80, 420)) * 0.5 : 0
      lift = a > 420 && a < 760 ? Math.sin(prog(a, 420, 760) * Math.PI) * 0.18 : 0
      pose = a < 420 ? mixB(pose, BP.stand, prog(a, 0, 300)) : { ...BP.fist, hry: -100 - Math.abs(Math.sin((a - 420) / 150)) * 14 }
    } else if (k === 'play' && r.res.play?.kind === 'HR') pose = a < 1200 ? mixB(pose, BP.stare, prog(a, 0, 400)) : mixB(BP.stare, BP.hipsDown, prog(a, 1200, 1600))
    else if (k === 'play' && !r.res.play?.out) pose = mixB(pose, BP.hips, prog(a, 300, 900))
    else if (k !== 'play') pose = mixB(pose, BP.set, prog(a, 500, 1000))
  }
  if (camKind !== 'pit') pose = flipB(pose)
  return { pose, turn, lift }
}
function batterPose(st, now, ph, camKind, hand, r) {
  const X = -0.92 * hand, Z = 0.25
  let f = 0
  const p = st.p, sw = st.sw
  if (ph === 'wind') f = 0.2 * prog(now - p.go, T.WINDUP - 520, T.WINDUP - 120)
  if (ph === 'flight' || ph === 'wait' || ph === 'result') {
    f = lerp(0.2, 0.38, prog(now - p.rel, 0, 280))
    if (sw && now >= sw.at) { const S = SWINGS[sw.type] ?? SWINGS.contact, e = now - sw.at; f = e < S.ms ? lerp(0.38, 0.55, e / S.ms) : lerp(0.55, 1, prog(e, S.ms, S.ms + (sw.type === 'power' ? 360 : 300))) }
    // a take: the check step, then out of it
    else if (ph === 'result' && r) f = lerp(0.38, 0.12, prog(now - r.at, 100, 600))
  }
  if (!p) f = 0
  let pose = swingPose(f, 1, null)
  let x = X, z = Z, turn = 0, batGone = false
  if (r && now >= r.at) {
    const a = now - r.at, k = r.res.kind, pl = r.res.play, ended = r.after && r.before && r.after.pa > r.before.pa
    if (k === 'play') {
      batGone = a > (pl.kind === 'HR' ? 380 : 120)
      if (pl.kind === 'HR' && a < 380) pose = swingPose(1, 1)
      else if (pl.kind === 'HR' && a < 900) pose = mixB(swingPose(1, 1), { ...BP.stand, tilt: 0.6, face: 1 }, prog(a, 380, 640))
      else {
        // out of the box: the plan's bases (the high camera follows him round)
        const plan = playPlan(r), q = runnerAt(0, plan.batter.to, a / 1000, pl.kind === 'HR' ? 0.9 : 1.05, pl.kind === 'HR' ? 0.9 : 0.12)
        x = q.x; z = q.z; turn = 0.15
        pose = q.moving ? runB(a / (pl.kind === 'HR' ? 330 : 240), pl.kind === 'HR' ? 0.55 : 1, pl.kind === 'HR' && a > 2600 ? { arms: 'fist' } : null) : (q.out ? BP.walkOff : BP.stand)
        if (q.out && a > 2200) return null
      }
    } else if (ended && (k === 'strike' || k === 'whiff')) {
      // struck out: the head drops, and the walk back
      const kk = prog(a, 600, 3400) * 0.5
      pose = a < 600 ? mixB(pose, { ...STANCE, bat: 1, ba: Math.PI / 2 + 0.3, bl: 0.7, hlx: 6, hly: -60, hrx: 9, hry: -58, tilt: -0.9 }, prog(a, 0, 400)) : { ...runB(a / 520, 0.25), bat: 1, ba: Math.PI / 2 + 0.25, bl: 0.75, hlx: 10, hly: -52, hrx: 12, hry: -50, tilt: -1 }
      x = lerp(X, X - hand * 5.5, kk); z = lerp(Z, Z - 1.2, kk)
    } else if (ended && (k === 'ball' || k === 'ibb')) {
      // ball four: the bat tossed, down to first
      batGone = true
      const kk = prog(a, 250, 1800); x = lerp(X, FIRST.x - 3, easeOut(kk)); z = lerp(Z, FIRST.z - 3, easeOut(kk)); pose = runB(a / 420, 0.4); turn = 0.15
    }
  }
  if (camKind === 'bat') { if (hand < 0) pose = flipB(pose) }
  else if (hand > 0) pose = flipB(pose)
  if (camKind !== 'bat') pose = { ...pose, face: pose.face ?? 0 }
  return { x, z, pose: batGone ? { ...pose, bat: 0 } : pose, turn }
}
function catcherPose(st, now, ph, camKind) {
  const base = camKind === 'bat' ? { ...BP.crouch, hy: 21, bow: 0.34 } : { ...BP.crouch, hlx: -8, hrx: 15, hry: -56, hly: -32 }
  const p = st.p, r = st.r
  // he sets up on the target (the pitcher's own screen: where he called it; anyone else: middle until it's thrown),
  // then reaches for where it really is
  const setUp = st.aim ?? { x: 0, y: 0.75 }
  let tx = setUp.x, ty = setUp.y
  if (p && (ph === 'flight' || ph === 'wait' || ph === 'result')) { const k = clamp((now - p.rel) / p.path.T, 0, 1) ** 2; tx = lerp(setUp.x, p.path.to.x, k); ty = lerp(setUp.y, p.path.to.y, k) }
  if (camKind === 'bat') { base.hlx = clamp(((tx - 0.02) / (1.85 / 110)) * 0.9, -34, 30) - 2; base.hly = clamp(-(ty / (1.85 / 110)) * 0.92, -84, -34) }
  else { base.hrx = clamp(-(tx / (1.85 / 110)) * 0.9 + 4, -30, 34); base.hry = clamp(-(ty / (1.85 / 110)) * 0.92, -84, -30) }
  if (r && now >= r.at) {
    const a = now - r.at, k = r.res.kind, ended = r.after && r.before && r.after.pa > r.before.pa
    if (ended && (k === 'strike' || k === 'whiff')) {
      // the strikeout: up out of the crouch and the ball around the horn
      if (a < 350) return mixB(base, { ...BP.ready, hy: 34 }, prog(a, 0, 350))
      const tp = throwPose(clamp((a - 350) / 520, 0, 1), 1)
      return camKind === 'bat' ? tp : flipB(tp)
    }
    if (k === 'play' || k === 'foul') return mixB(base, { ...BP.ready, hy: 34, mitt: 1 }, prog(a, 100, 500))
  }
  return base
}
function umpPose(st, now, ph) {
  const r = st.r
  if (r && now >= r.at) {
    const a = now - r.at, k = r.res.kind, ended = r.after && r.before && r.after.pa > r.before.pa
    if (k === 'strike' && ended) return a < 160 ? mixB(BP.umpSet, BP.punch, a / 160) : { ...BP.punch, hrx: 34 + Math.sin(a / 70) * 2 }
    if (k === 'strike') return mixB(BP.umpSet, { ...BP.outCall, hry: -98 }, prog(a, 0, 180))
    if (r.res.steal && !r.res.steal.hitAndRun) return mixB(BP.umpSet, BP.stand, prog(a, 0, 300))
    return mixB(BP.umpSet, BP.stand, prog(a, 300, 700))
  }
  return BP.umpSet
}

// the bat's flash at contact (2 frames) and six chalk shards off it
function contactFlash(ctx, C, st, now, r) {
  const p = st.p
  if (!p) return
  const at = P(C, p.path.to.x, p.path.to.y, PLATE_Z + 0.3)
  if (!at.ok) return
  const a = now - r.at
  if (a < 34) { ctx.fillStyle = '#ffffff'; const s = Math.max(6, 0.22 * at.s); ctx.fillRect(Math.round(at.x - s / 2), Math.round(at.y - 1), Math.round(s), 3); ctx.fillRect(Math.round(at.x - 1), Math.round(at.y - s / 2), 3, Math.round(s)) }
  const phi = (r.res.contact?.phi ?? 0) * Math.PI / 180, la = (r.res.contact?.la ?? 20) * Math.PI / 180
  ctx.fillStyle = '#f2efe4'
  for (let i = 0; i < 6; i++) {
    const ang = -Math.PI / 2 + Math.sin(phi) * 0.9 + (i - 2.5) * 0.32 - la * 0.3, v = 30 + (i * 37 % 23), t = a / 1000
    const x = at.x + Math.cos(ang) * v * t * 3, y = at.y + Math.sin(ang) * v * t * 3 + 80 * t * t
    const sz = a < 120 ? 3 : 2
    ctx.fillRect(Math.round(x), Math.round(y), sz, sz)
  }
}
// pixel-square fireworks over the outfield: bursts in the hitter's colours and white
function fireworks(ctx, view, age, seed, team) {
  if (age < 0 || age > 3400) return
  let s0 = seed * 7919 + 13
  const R = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647
  const cols = [team[0], team[1] ?? '#ffffff', '#ffffff', '#f5dc8a']
  for (let b = 0; b < 5; b++) {
    const t0 = b * 520 + R() * 200, cx = 40 + R() * (view.w - 80), cy = view.h * (0.12 + R() * 0.18), col = cols[b % cols.length]
    const t = (age - t0) / 1000
    if (t < 0 || t > 1.4) { R(); R(); continue }
    if (t < 0.3) { ctx.fillStyle = '#f5dc8a'; ctx.fillRect(Math.round(cx) - 1, Math.round(cy + (0.3 - t) * 160), 2, 4); continue }
    const k = t - 0.3, n = 14
    ctx.globalAlpha = clamp(1.3 - k, 0, 1)
    ctx.fillStyle = col
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2, v = 46 + (i % 3) * 8
      const x = cx + Math.cos(ang) * v * k, y = cy + Math.sin(ang) * v * k + 30 * k * k
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3)
    }
    ctx.globalAlpha = 1
  }
}
// The walk-off: the plate camera, the hero coming in to his team, the mob bouncing round him, the helmet in the air,
// the cooler (mg/atbat.js drawMob)
function mob(ctx, view, st, a, K, kitOf, teamOf, B) {
  const at = { x: 0, z: 0.4 }
  const C = camOf(view, { x: at.x + 3.6, y: 1.5, z: at.z - 3.9, yaw: -0.74, pitch: 0.05, F: 330 }); C.cy = Math.round(view.h * 0.5)
  const team = teamOf(B)
  ctx.save()
  ctx.globalAlpha = clamp(a / 250, 0, 1)
  staticPark(ctx, view, C, 'sx-mob', { team })
  ctx.globalAlpha = 1
  crowdRise(ctx, C, team, a + 1700, 4200)
  flashesB(ctx, C, a + 400, 11)
  const list = []
  const from = { x: -6.5, z: 6.5 }, k = prog(a, 0, 700)
  const hx = lerp(from.x, at.x, easeOut(k)), hz = lerp(from.z, at.z, easeOut(k))
  const leap = a > 600 && a < 900 ? Math.sin(prog(a, 600, 900) * Math.PI) * 0.35 : 0
  const bounce = a > 900 ? Math.abs(Math.sin((a - 900) / 170)) * 0.22 : 0
  const heroPose = a < 650 ? runB(a / 220, 1, { arms: a > 300 ? 'up' : null }) : a < 900 ? BP.jump : { ...BP.armsUp, tilt: 0.7 }
  const meLook = dressB(kitOf(B), st.men[B], { front: true, helmet: a < 820, flap: -1, noBat: true })
  let heroTop = null
  list.push({ z: hz, fn: () => { heroTop = baller(ctx, C, hx, hz, { ...heroPose, cap: a < 820 ? 1 : 0 }, meLook, { lift: leap + bounce, name: nm(st, B) }) } })
  const ring = [[-1.4, 0.9], [1.3, 1.1], [-0.9, -1.2], [1.0, -1.0], [-2.1, -0.2], [2.2, 0.2], [0.1, 1.9]]
  ring.forEach(([dx, dz], i) => {
    const x = at.x + dx, z = at.z + dz, delay = 200 + i * 70
    const j = a > delay ? Math.abs(Math.sin((a - delay) / (150 + i * 9))) * 0.3 : 0
    const pose = a < delay ? BP.clap : i % 3 === 0 ? BP.jump : i % 3 === 1 ? BP.armsUp : BP.roar
    list.push({ z, fn: () => baller(ctx, C, x, z, pose, dressB(kitOf(B), { number: [5, 17, 22, 31, 7, 44, 2][i], skin: SKINS[i % SKINS.length] }, { front: dz < 0, noBat: true }), { lift: j }) })
  })
  list.sort((p, q) => q.z - p.z)
  for (const it of list) it.fn()
  if (a > 820 && a < 2000) {
    const p = P(C, at.x + 0.3, 2.2 + (a - 820) / 1000 * 5 - ((a - 820) / 1000) ** 2 * 6, at.z), rr = Math.max(2, 0.17 * (p.s || 0))
    if (p.ok) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((a - 820) / 90); ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, rr + 1, rr * 0.8 + 1, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = team[0]; ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * 0.8, 0, Math.PI, 0); ctx.fill(); ctx.restore() }
  }
  if (heroTop?.ok) {
    const s = heroTop.s, hx2 = heroTop.x, hy2 = heroTop.y - 1.95 * s, pour = a - 1300
    if (pour > -500 && pour < 200) cooler(ctx, hx2 + 0.5 * s, hy2 - 0.25 * s, s, clamp((pour + 500) / 700, 0, 1))
    gatorade(ctx, hx2, hy2, s, pour)
  }
  ctx.restore()
}
export const CELEB_MS = () => celebMsB()

// the book on a hitter this game, for the pitcher's tracker: per cell, what he's done (swung and missed: cold; hit it
// hard: hot), from the results both screens have seen
export function bookAdd(book, res, hand) {
  if (!res?.to || !res.swung) return
  const ix = res.to.x < -0.083 ? 0 : res.to.x > 0.083 ? 2 : 1, iy = res.to.y > 0.88 ? 0 : res.to.y < 0.68 ? 2 : 1
  const cell = iy * 3 + ix
  const v = res.kind === 'whiff' ? -1 : res.kind === 'play' ? ((res.contact?.ev ?? 0) >= 95 ? 2 : (res.play?.out ? 0 : 1)) : 0
  book.push({ cell, v, hand })
}
// the aim's spot at the plate for a call target (the catcher sets up there)
export function aimAt(target, hand) {
  const i = CELLS.indexOf(target)
  if (i >= 0) return { x: CELL_X[i % 3], y: CELL_Y[Math.floor(i / 3)] }
  if (target === 'up') return { x: 0, y: 1.25 }
  if (target === 'down') return { x: 0, y: 0.31 }
  if (target === 'in') return { x: -hand * 0.4, y: 0.74 }
  if (target === 'away') return { x: hand * 0.4, y: 0.74 }
  return { x: 0, y: 0.78 }
}
// the hitter's read: the share of the flight when he picks up the spin (Discipline; sooner when he sat on it)
export function readOf(s, sat, type) {
  const H = hitterOf(s.cards[batSeat(s)].bat.eye ?? 6)
  return clamp(H.read * (sat && sat === type ? 0.8 : 1), 0.18, 0.7)
}
