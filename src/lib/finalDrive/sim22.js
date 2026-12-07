// 2min Drill's play view: all twenty-two on a top-down field, lined up the way the call and the defense's look
// say, then the snap played out the way the engine rolled it. Nothing here decides anything: the yards, the catch or
// the miss, the pick, the sack and where the ball carrier goes down all come from the engine's event, and the men
// are moved to make that happen the way football looks: routes run, the line engaged, coverage reacting, everyone
// pursuing the ball at a human speed, and the man who makes the tackle getting there when the yardage says.
//
// Field yards: x across, 0 at the left sideline to 53.33; y along, 0 at team 0's goal line to 100 at the other.
// Team 0 always goes up the screen (y grows). The offense's "strong" side is its right.
import { CALL, rngOf, hashStr } from './engine'
import { numberFor } from '../jerseyNumber'

export const FIELD_W = 53.33
export const HASH = [23.58, 29.75]
const MID = FIELD_W / 2
const clip = (v, a, b) => (v < a ? a : v > b ? b : v)
const lerp = (a, b, f) => a + (b - a) * f
const ease = f => (f < 0 ? 0 : f > 1 ? 1 : f * f * (3 - 2 * f))
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const DT = 1 / 30

// ── routes: shapes from where a man starts, x toward the middle (+), y up the field, in yards ────────────────
export const ROUTE_SHAPES = {
  go: [[0, 0], [-0.6, 8], [-1.2, 28]],
  post: [[0, 0], [0, 11], [8, 26]],
  corner: [[0, 0], [0, 10], [-7, 20]],
  seam: [[0, 0], [0.4, 8], [0.8, 27]],
  wheel: [[0, 0], [-4, 1], [-8, 4], [-8.5, 24]],
  dig: [[0, 0], [0, 12], [13, 12.5]],
  cross: [[0, 0], [2, 2], [20, 7]],
  comeback: [[0, 0], [0, 15], [-2.5, 12.5]],
  out: [[0, 0], [0, 6], [-8, 6]],
  slant: [[0, 0], [0, 2], [9, 8]],
  hitch: [[0, 0], [0, 6.5], [0.6, 5.5]],
  stick: [[0, 0], [0, 5.5], [1.4, 5.3]],
  drag: [[0, 0], [1.2, 1.6], [6, 3], [19, 3.5]],
  flat: [[0, 0], [-3, 1], [-9, 2.5]],
  angle: [[0, 0], [2.5, 0.5], [1.5, 4], [6, 6]],
  screen: [[0, 0], [-2.5, 0.7], [-6.5, 2.8]],
  block: [[0, 0], [0, 0.6]],
}
// which way is "in" for a man: toward the ball (a back offset to the strong side runs his flat to the strong side)
export const inwardOf = (m, ballX) => ((m.x0 ?? m.x) < ballX ? 1 : -1)
// a route laid on the field: absolute points
// jit: this snap's own version of the route ({ d: stem depth factor, l: how far the break goes across }), so the
// same call never runs exactly the same way twice
export function routePts(name, x0, y0, dir, inward, depth = null, jit = null) {
  const sh = ROUTE_SHAPES[name] ?? ROUTE_SHAPES.go
  const maxD = Math.max(...sh.map(p => p[1])) || 1
  const k = (depth != null && maxD > 0.5 ? Math.max(0.2, depth / maxD) : 1) * (depth == null && jit ? jit.d : 1)
  const l = jit ? jit.l : 1
  return sh.map(([dx, dy]) => ({ x: clip(x0 + dx * inward * l, 0.8, FIELD_W - 0.8), y: clip(y0 + dir * dy * (dy > 0 ? k : 1), -9.3, 109.3) }))
}
const plen = pts => { let t = 0; for (let i = 1; i < pts.length; i++) t += dist(pts[i - 1], pts[i]); return t }
// the point a given distance along a polyline (past its end: carries on the last leg's way)
function along(pts, d) {
  if (pts.length < 2) return { ...pts[0], ux: 0, uy: 1 }
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = dist(a, b)
    if (d <= l || i === pts.length - 1) {
      const f = l ? d / l : 0
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ux: l ? (b.x - a.x) / l : 0, uy: l ? (b.y - a.y) / l : 1 }
    }
    d -= l
  }
  return { ...pts[pts.length - 1], ux: 0, uy: 1 }
}

// ── the men: who's on the field for this snap ────────────────────────────────────────────────────────────────
const OL_NUMS = [74, 66, 62, 68, 77]
// a team's eligible men and quarterback for a snap. us: team 0 (the build's QB and the lineup with its routes)
function offenseCast({ team, drive, men, qbName }) {
  const kit = drive.kits?.[team]
  const num = (p, pos, key) => (p?.num != null ? String(p.num) : numberFor(key || p?.name || pos, pos))
  if (team === 0) {
    const elig = men.map((m, i) => {
      const k = m.pos === 'RB' ? kit?.rb : kit?.rec?.find(r => r.name === m.name)
      return { id: m.id, name: m.name, pos: m.pos, side: m.side, route: m.route, num: num(k, m.pos, m.name) }
    })
    while (elig.length < 5) elig.splice(elig.length - 1, 0, { id: `x${elig.length}`, name: null, pos: 'TE', side: 'strong', route: 'flat', num: numberFor(`${drive.me}te${elig.length}`, 'TE') })
    return { qb: { name: qbName, num: numberFor(qbName, 'QB') }, elig }
  }
  const rec = (kit?.rec ?? []).slice(0, 4)
  while (rec.length < 4) rec.push({ name: null, pos: rec.length === 2 ? 'TE' : 'WR', num: null })
  const elig = rec.map((r, i) => ({ id: `o${i}`, name: r.name, pos: r.pos, side: i === 0 || i === 2 ? 'strong' : 'weak', route: ['go', 'slant', 'dig', 'hitch'][i], num: num(r, r.pos, `${drive.opp}${i}`) }))
  elig.push({ id: 'orb', name: kit?.rb?.name ?? null, pos: 'RB', side: 'weak', route: 'flat', num: num(kit?.rb, 'RB', `${drive.opp}rb`) })
  return { qb: { name: kit?.qb?.name ?? null, num: num(kit?.qb, 'QB', `${drive.opp}qb`) }, elig }
}
export function defenseCast(team, drive) {
  const kit = drive.kits?.[team]
  const d = kit?.def ?? []
  const pick = (g, i) => { const m = d.filter(x => x.g === g)[i]; return { name: m?.name ?? null, num: m?.num != null ? String(m.num) : numberFor(`${team ? drive.opp : drive.me}${g}${i}`, g === 'dl' ? 'DL' : g === 'lb' ? 'LB' : g === 'cb' ? 'CB' : 'S') } }
  return { dl: [0, 1, 2, 3].map(i => pick('dl', i)), lb: [0, 1, 2].map(i => pick('lb', i)), cb: [0, 1, 2].map(i => pick('cb', i)), s: [0, 1].map(i => pick('s', i)) }
}

// ── lining up ────────────────────────────────────────────────────────────────────────────────────────────────
// look: what the defense shows (load / light / blitz / shell). Returns 22 men with their spots.
export function formation({ offTeam, losY, ballX, drive, men, qbName, look = 'light', kind = 'normal', under = false, seed = 1 }) {
  const rj = rngOf(seed * 7 + 3), jig = a => (rj() - 0.5) * 2 * a
  const dir = offTeam === 0 ? 1 : -1
  const R = dir             // the offense's right, on the screen
  const O = offenseCast({ team: offTeam, drive, men, qbName })
  const D = defenseCast(1 - offTeam, drive)
  const list = []
  const at = (x, back) => ({ x: clip(x, 1, FIELD_W - 1), y: losY - dir * back })
  // (each man's own wobble: his spot, and his route's stem and break this snap)
  const add = (side, role, p, o) => { const x = role === 'ol' || role === 'qb' || role === 'k' ? o.x : clip(o.x + jig(role === 'dl' ? 0.25 : side === 'd' ? 1.0 : 0.9), 1, FIELD_W - 1), y = role === 'ol' || role === 'dl' || role === 'qb' || role === 'k' ? o.y : o.y + jig(side === 'd' ? (role === 's' ? 2 : 0.9) : 0.3); list.push({ side, role, name: p?.name ?? null, num: String(p?.num ?? ''), ...o, x, y, x0: x, y0: y, jit: { d: 0.86 + rj() * 0.28, l: 0.8 + rj() * 0.45 }, lag: rj() * 0.3 }) }
  // the line: center over the ball, splits a little over two yards
  ;[-2, -1, 0, 1, 2].forEach((k, i) => add('o', 'ol', { num: OL_NUMS[i] }, { ...at(ballX + k * 2.9 * R, 0.9), slot: k }))
  if (kind === 'fg' || kind === 'punt') {
    // the kicking unit: the line, two wings, the holder (or the punter) and the kicker
    add('o', 'te', O.elig[2], at(ballX + 3.4 * R * 2, 1.2)); add('o', 'te', O.elig[3], at(ballX - 3.4 * R * 2, 1.2))
    add('o', 'wr', O.elig[0], at(kind === 'punt' ? 6 : ballX + 9 * R, 1)); add('o', 'wr', O.elig[1], at(kind === 'punt' ? FIELD_W - 6 : ballX - 9 * R, 1))
    // (a field goal: the holder kneels at seven; a punt: the up-back in front of the punter)
    if (kind === 'punt') add('o', 'rb', O.elig[4], at(ballX + 1.5 * R, 6))
    else add('o', 'qb', O.qb, at(ballX - 0.4 * R, 7))
    add('o', 'k', { name: null, num: numberFor(`${offTeam}k`, 'K') }, at(ballX - (kind === 'fg' ? 2 * R : 0), kind === 'fg' ? 9.5 : 14))
  } else {
    const wide = s => (s === 'strong' ? R : -R)
    const used = { strong: 0, weak: 0 }, spots = { strong: [], weak: [] }
    const slotX = sd => (wide(sd) > 0 ? Math.max(ballX + 8, FIELD_W - 15) : Math.min(ballX - 8, 15))
    O.elig.forEach(p => {
      // the back: offset to the side his release goes to (a flood's flat from the flooded side), behind the QB under center
      if (p.pos === 'RB') { add('o', 'rb', p, { ...at(under ? ballX : ballX + wide(p.side) * 2.8, under ? 6.5 : 5.5), id: p.id, route: p.route }); return }
      const n = used[p.side]++
      // the first man to a side is out wide; the next is the slot, or a tight end on the line; a third (trips) the
      // other of those two, or between the slot and the tackle
      const te = ballX + wide(p.side) * 8.8, sl = slotX(p.side), had = spots[p.side]
      let x, back
      if (n === 0) { x = wide(p.side) > 0 ? FIELD_W - 7 : 7; back = 1 }
      else if (p.pos === 'TE' && !had.includes('te')) { x = te; back = 0.9; had.push('te') }
      else if (!had.includes('slot')) { x = sl; back = 1.6; had.push('slot') }
      else { x = had.includes('te') ? te + wide(p.side) * 2.8 : (sl + te) / 2; back = had.includes('te') ? 1.5 : 1.5 }
      add('o', p.pos === 'TE' ? 'te' : 'wr', p, { ...at(x, back), id: p.id, route: p.route, wideSide: p.side })
    })
    add('o', 'qb', O.qb, { ...at(ballX, under ? 2.7 : 5), id: 'qb', mine: offTeam === 0 })
  }
  // the defense, as it shows
  const dd = (x, depth) => ({ x: clip(x, 1, FIELD_W - 1), y: losY + dir * depth })
  const recs = list.filter(m => m.side === 'o' && (m.role === 'wr' || m.role === 'te'))
  // the widest man on each side draws a corner; the next one in is the slot the nickel takes
  const wideL = recs.filter(m => m.x < MID).sort((a, b) => a.x - b.x)[0], wideR = recs.filter(m => m.x >= MID).sort((a, b) => b.x - a.x)[0]
  const outside = [wideL, wideR].filter(Boolean)
  const slot = recs.filter(m => !outside.includes(m)).sort((a, b) => Math.abs(b.x - MID) - Math.abs(a.x - MID))[0]
  ; [-6.9, -1.6, 3.3, 6.9].forEach((k, i) => add('d', 'dl', D.dl[i], { ...dd(ballX + k * R, 1.3), gap: k }))
  const cbDepth = look === 'shell' ? 7.5 : look === 'light' ? 5.5 : 1.6
  // two corners every snap: on the men out wide, or out at the numbers when nobody's there
  for (let i = 0; i < 2; i++) { const m = outside[i]; const x = m ? m.x + (m.x < MID ? 0.8 : -0.8) : (outside[0] && outside[0].x < MID ? FIELD_W - 8 : 8); add('d', 'cb', D.cb[i], { ...dd(x, cbDepth), cover: m?.id ?? null }) }
  if (kind === 'fg' || kind === 'punt') {
    for (let i = 0; i < 3; i++) add('d', 'lb', D.lb[i], dd(ballX + (i - 1) * 4.5, kind === 'punt' ? 5 : 1.6))
    add('d', 's', D.s[0], dd(MID, kind === 'punt' ? 42 : 3)); add('d', 's', D.s[1], dd(ballX + 6, 2.5))
  } else if (look === 'load') {
    ;[-4.6, 0, 4.6].forEach((k, i) => add('d', 'lb', D.lb[i], dd(ballX + k * R, 4.6)))
    add('d', 's', D.s[0], dd(ballX + 6.5 * R, 6)); add('d', 's', D.s[1], dd(MID, 13.5))
  } else if (look === 'blitz') {
    ;[-4.2, 0.9].forEach((k, i) => add('d', 'lb', D.lb[i], dd(ballX + k * R, 2.9)))
    add('d', 'nb', D.cb[2], dd(slot ? slot.x + (slot.x < MID ? 1.2 : -1.2) : ballX - 8, 2.2))
    add('d', 's', D.s[0], dd(MID + 3, 8)); add('d', 's', D.s[1], dd(MID - 2, 14))
  } else {
    ;[-3.2, 3.2].forEach((k, i) => add('d', 'lb', D.lb[i], dd(ballX + k * R, 5.2)))
    add('d', 'nb', D.cb[2], dd(slot ? slot.x + (slot.x < MID ? 1 : -1) : ballX - 8, look === 'shell' ? 6 : 4.5))
    add('d', 's', D.s[0], dd(MID - 10, look === 'shell' ? 14 : 12)); add('d', 's', D.s[1], dd(MID + 10, look === 'shell' ? 14 : 12))
  }
  // nobody lines up on top of anybody: men who would be shoulder into shoulder slide apart along the line (the
  // five linemen, the quarterback and the kicker stay where the ball puts them)
  if (kind === 'normal') for (let it = 0; it < 6; it++) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
    const A = list[a], B = list[b], dx = B.x - A.x, dy = B.y - A.y
    if (Math.hypot(dx * 0.55, dy) >= 1.3) continue
    const fixed = m => m.role === 'ol' || m.role === 'qb' || m.role === 'k' || m.role === 'dl'
    const need = (Math.sqrt(Math.max(0, 1.69 - dy * dy)) / 0.55 - Math.abs(dx)) + 0.05, sg = dx >= 0 ? 1 : -1
    const wa = fixed(A) ? 0 : 1, wb = fixed(B) ? 0 : 1; if (!wa && !wb) continue
    A.x = clip(A.x - sg * need * wa / (wa + wb), 1, FIELD_W - 1); B.x = clip(B.x + sg * need * wb / (wa + wb), 1, FIELD_W - 1)
    A.x0 = A.x; B.x0 = B.x
  }
  // (no two men on one side in the same number: a kicking unit pulls men from all over the roster)
  for (const side of ['o', 'd']) { const all = new Set(list.filter(m => m.side === side).map(m => m.num)), seen = new Set(); list.forEach((m, i) => { if (m.side !== side || !m.num) return; if (seen.has(m.num)) { for (let k = 1; k < 60 && all.has(m.num); k++) m.num = String(numberFor(`${offTeam}${side}${i}${k}`, m.role === 'k' ? 'K' : m.role === 'ol' ? 'OL' : m.role === 'rb' ? 'RB' : m.role === 'te' ? 'TE' : 'WR')); all.add(m.num) } seen.add(m.num) }) }
  return { list, dir, losY, ballX, offTeam }
}

// ── the play ─────────────────────────────────────────────────────────────────────────────────────────────────
const SPEED = { wr: 8.6, te: 7.6, rb: 8.3, qb: 6.8, ol: 4.6, dl: 5.6, lb: 7.4, cb: 8.6, nb: 8.5, s: 8.4, k: 6 }
// what the field shows at the end of it, and where the next snap is
// play: { frames: [[{x, y, f}] per man], ball: [{x, y, h, held}], T, tag, endX, endY }
// played twice when someone has to make a tackle: the second time the man who chased it down best is the one who does
export function choreograph(F, ev, opts = {}) {
  const a = choreo(F, ev, opts)
  if (a.tackleT == null || a.byRule) return a
  // the man who can get there first from where he is when the ball comes out
  const f0 = a.frames[Math.min(a.frames.length - 1, Math.round(a.tBall / DT))]
  const f = a.frames[Math.min(a.frames.length - 1, Math.round(a.tackleT / DT))]
  const c = f[a.carrier]
  let best = -1, bd = Infinity
  for (const i of a.free) { const d = Math.hypot(f0[i].x - c.x, f0[i].y - c.y) / (SPEED[a.list[i].role] ?? 7); if (d < bd) { bd = d; best = i } }
  return best >= 0 && best !== a.tackler ? choreo(F, ev, { ...opts, tackler: best }) : a
}
function choreo(F, ev, { seed = 1, target = null, routeOf = {}, tackler: forced = null, oob: outOk = false, action = null, actionLoc = null } = {}) {
  const r = rngOf(seed)
  const { list, dir, losY } = F
  const n = list.length
  const P = ev.find(e => e.ev === 'play' || e.ev === 'fg' || e.ev === 'punt') ?? null
  const kind = !P ? 'none' : P.ev === 'fg' ? 'fg' : P.ev === 'punt' ? 'punt' : P.kind
  const idx = role => list.map((m, i) => (m.role === role ? i : -1)).filter(i => i >= 0)
  let qb = list.findIndex(m => m.role === 'qb'); const rb = list.findIndex(m => m.role === 'rb')
  if (qb < 0) qb = list.findIndex(m => m.role === 'k')   // (a punt: the punter is the man the ball goes back to)
  const OL = idx('ol'), DL = idx('dl'), LB = idx('lb'), CB = [...idx('cb'), ...idx('nb')], S = idx('s')
  const DEF = list.map((m, i) => (m.side === 'd' ? i : -1)).filter(i => i >= 0)
  const RECS = list.map((m, i) => (m.side === 'o' && (m.role === 'wr' || m.role === 'te' || (m.role === 'rb' && m.route)) ? i : -1)).filter(i => i >= 0)
  const def = P?.def ?? 'soft'
  const run = kind === 'run'
  const pass = kind === 'pass' || kind === 'int'
  const yards = P?.y ?? 0
  const endY = clip(losY + dir * yards, -9, 109)
  // the scripted men: a path a time (t, x, y) for each, everyone else steers
  const script = new Array(n).fill(null)
  const fix = (i, pts) => { script[i] = pts }
  // ball: where it is, a time
  const ballKeys = []    // { t, x, y, h, holder }
  const pos0 = list.map(m => ({ x: m.x0, y: m.y0 }))
  let carrier = -1, tBall = 0, T = 3.2, tag = null, endX = F.ballX
  const qbP = pos0[qb] ?? pos0[rb] ?? { x: F.ballX, y: losY - dir * 5 }
  const snapT = 0.28
  ballKeys.push({ t: 0, x: F.ballX, y: losY, h: 0 }, { t: snapT, holder: qb })
  // the defender who makes the tackle, and when
  let tackle = null   // { i, t, at: {x, y} }
  // QB's drop
  const drop = (back) => ({ x: qbP.x, y: qbP.y - dir * back })
  // the call's own action: a bootleg (a fake one way, the QB out the other), play-action (the fake handoff), a
  // flea flicker (the handoff and the pitch back), an RPO (the mesh, then the throw)
  let boot = false, bootSide = 0, pa = false, flea = false, rpoFake = false, fakeSide = 0
  const target0 = target != null ? list.findIndex(m => m.name && m.name === target && m.side === 'o') : -1
  // (the action is what was called: the man's throw, a bootleg or a play-action chosen with him, or the call itself;
  // a dropback that ends in a sack or a scramble still starts with its fake)
  if (pass || kind === 'sack' || kind === 'scramble') {
    boot = action ? action === 'boot' : /^roll_/.test(P.call ?? '')
    bootSide = !boot ? 0 : action ? (actionLoc === 'left' ? -dir : dir) : (P.call === 'roll_weak' ? -dir : dir)
    pa = action ? action === 'pa' : /^pa_/.test(P.call ?? ''); flea = P.call === 'trick_flea'; rpoFake = P.rpo === 'pass'
  }
  // the back carries out the fake: into the line on the fake side
  const fakeOf = () => {
    const fs = boot ? -bootSide : (rb >= 0 && pos0[rb].x < qbP.x ? -1 : 1)
    return { fs, mesh: { x: qbP.x + fs * 1.3, y: qbP.y - dir * 0.2 } }
  }
  const backFake = (fs, mesh, until) => { if (rb >= 0) fix(rb, [[0, pos0[rb].x, pos0[rb].y], [0.62, mesh.x + fs * 0.4, mesh.y + dir * 0.3], [1.47, F.ballX + fs * 5.6, losY - dir * 0.7], [until, F.ballX + fs * 7.5, losY + dir * 0.9]]) }

  if (kind === 'run' && P.call === 'qb_sneak') {
    carrier = qb
    const end = { x: F.ballX + (r() - 0.5) * 0.8, y: P.td ? endY + dir * 1 : endY - dir * 0.3 }
    T = 1.6 + Math.abs(yards) * 0.15
    fix(qb, [[0, qbP.x, qbP.y], [snapT + 0.1, qbP.x, qbP.y + dir * 0.4], [T - 0.3, end.x, end.y], [T, end.x, end.y]])
    tBall = snapT
    if (!P.td) tackle = { t: T - 0.25, at: end, near: true }
  } else if (kind === 'run' || kind === 'scramble' && false) {
    // the handoff, the hole, the yards, the stop
    const c = CALL[P.call] ?? {}
    const isQb = c.cls === 'qb' || P.call === 'trick_direct' && false
    carrier = isQb ? qb : (P.call === 'trick_reverse' ? (RECS.find(i => list[i].role === 'wr') ?? rb) : rb)
    if (carrier < 0) carrier = qb
    const side = c.side === 'weak' ? -1 : c.side === 'strong' ? 1 : (r() < 0.5 ? -1 : 1)
    const R = dir
    const holeX = F.ballX + R * side * (c.cls === 'outside' ? 9.5 : c.cls === 'tackle' ? 4.2 : c.cls === 'inside' ? 1.8 : c.cls === 'qb' ? 2.5 : P.call === 'trick_reverse' ? 13 : 0.6)
    const start = pos0[carrier]
    const mesh = isQb ? { x: qbP.x, y: qbP.y } : { x: lerp(start.x, qbP.x, 0.7), y: qbP.y - dir * 0.2 }
    const tMesh = isQb ? snapT + 0.35 : Math.max(snapT + 0.45, dist(start, { x: lerp(start.x, qbP.x, 0.7), y: qbP.y }) / 7.5)
    // past the line: on to the spot, a cut on the way; out of bounds: the sideline
    let ex = clip(holeX + (r() - 0.5) * Math.min(8, Math.abs(yards)) * 0.6, 2, FIELD_W - 2)
    if (outOk && yards > 2) ex = holeX < MID ? 2 + r() * 4 : FIELD_W - 2 - r() * 4   // (told to get out: he bends it to the sideline)
    if (P.oob) ex = holeX < MID ? 0.4 : FIELD_W - 0.4
    const end = { x: ex, y: P.td ? losY + dir * (yards + 1.5) : endY - dir * (P.oob ? 0 : 0.5) }
    const lineY = losY + dir * (yards > 0 ? 1 : Math.min(-0.5, yards))
    const tHole = tMesh + Math.max(0.5, dist(mesh, { x: holeX, y: lineY }) / 6.8)
    const spd = yards > 12 ? 7.6 : 6.6
    T = tHole + Math.max(0.35, dist({ x: holeX, y: lineY }, end) / spd) + 0.05
    if (yards <= 0 && !P.oob) { T = tHole + 0.3; end.x = holeX }
    const path = [[0, start.x, start.y], [tMesh, mesh.x, mesh.y], [tHole, holeX, yards <= 0 ? end.y : lineY], [T, end.x, end.y]]
    if (isQb) path.splice(1, 0, [snapT, qbP.x, qbP.y])
    fix(carrier, path)
    if (!isQb) fix(qb, [[0, qbP.x, qbP.y], [snapT, qbP.x, qbP.y], [tMesh, mesh.x + 0.8 * dir, mesh.y + 0.2], [tMesh + 0.7, mesh.x + (mesh.x < MID ? -1 : 1) * 2.5, mesh.y - dir * 1.5], [T + 1, mesh.x + (mesh.x < MID ? -1 : 1) * 3, mesh.y - dir * 2]])
    ballKeys.push({ t: tMesh, holder: carrier })
    // a direct snap: the ball goes straight to the back
    if (P.call === 'trick_direct') { ballKeys.splice(1, 1, { t: snapT + 0.08, holder: carrier }) }
    tBall = tMesh
    if (!P.td && !P.oob && !P.safety) tackle = { t: T, at: end }
    if (P.fumble) tag = 'FUMBLE'
  } else if (kind === 'scramble') {
    carrier = qb
    const holdT = 2.3 + r() * 0.7   // (he looks for a man first: a scramble starts when the pocket breaks down, 2.5-3 s in)
    const side = r() < 0.5 ? -1 : 1
    const out = { x: clip(qbP.x + side * 6, 3, FIELD_W - 3), y: qbP.y - dir * 0.5 }
    let ex = clip(out.x + side * Math.min(6, Math.abs(yards) * 0.4), 1, FIELD_W - 1)
    if (P.oob) ex = side < 0 ? 0.4 : FIELD_W - 0.4
    const end = { x: ex, y: P.td ? losY + dir * (yards + 1.5) : endY - dir * 0.4 }
    T = holdT + 0.6 + dist(out, end) / 6.6
    if ((boot || pa) && rb >= 0) {
      // the fake first; on a boot he is already on the move to that side, so he just turns it up
      const { fs, mesh } = fakeOf()
      const sd = boot ? Math.sign(bootSide) : side
      const o2 = { x: clip(F.ballX + sd * (boot ? 10 : 6), 3, FIELD_W - 3), y: qbP.y - dir * (boot ? 4.5 : 1) }
      let ex2 = clip(o2.x + sd * Math.min(6, Math.abs(yards) * 0.4), 1, FIELD_W - 1)
      if (P.oob) ex2 = sd < 0 ? 0.4 : FIELD_W - 0.4
      const end2 = { x: ex2, y: P.td ? losY + dir * (yards + 1.5) : endY - dir * 0.4 }
      const tOut = Math.max(boot ? 2.0 : 2.2, 0.62 + dist(mesh, o2) / 6.4)
      T = tOut + 0.1 + dist(o2, end2) / 6.6
      fix(qb, [[0, qbP.x, qbP.y], [snapT, qbP.x, qbP.y], [0.62, mesh.x, mesh.y], ...(pa ? [[1.4, mesh.x, qbP.y - dir * 3.4]] : []), [tOut, o2.x, o2.y], [T, end2.x, end2.y]])
      backFake(fs, mesh, T + 1)
      end.x = end2.x; end.y = end2.y
    } else fix(qb, [[0, qbP.x, qbP.y], [snapT, qbP.x, qbP.y], [0.9, drop(2).x, drop(2).y], [holdT, drop(2.4).x + side * 0.6, drop(2.4).y], [holdT + 0.6, out.x, out.y], [T, end.x, end.y]])
    tBall = snapT
    if (!P.td && !P.oob) tackle = { t: T, at: end }
  } else if (kind === 'sack') {
    carrier = qb
    const spot = { x: boot ? clip(F.ballX + bootSide * (5 + r() * 4), 2, FIELD_W - 2) : qbP.x + (r() - 0.5) * 3, y: endY + dir * 0.6 }
    let tSack
    if ((boot || pa) && rb >= 0) {
      // caught coming out of the fake, or on the edge of the boot
      const { fs, mesh } = fakeOf()
      tSack = Math.max(2.9 + r() * 0.7, 0.62 + dist(mesh, spot) / 6)
      fix(qb, [[0, qbP.x, qbP.y], [snapT, qbP.x, qbP.y], [0.62, mesh.x, mesh.y], [tSack, spot.x, spot.y], [tSack + 0.6, spot.x, spot.y]])
      backFake(fs, mesh, tSack + 1)
    } else {
      tSack = Math.max((def === 'blitz' ? 2.35 : 2.9) + r() * 0.8, 0.95 + dist(drop(2), spot) / 6)   // (Next Gen: about 3 s to a sack, quicker on a blitz)
      fix(qb, [[0, qbP.x, qbP.y], [snapT, qbP.x, qbP.y], [0.95, drop(2).x, drop(2).y], [tSack, spot.x, spot.y], [tSack + 0.6, spot.x, spot.y]])
    }
    T = tSack + 0.5
    tBall = snapT
    tackle = { t: tSack, at: spot, rusher: true }
    if (P.fumble) tag = 'FUMBLE'
    else tag = 'SACKED'
  } else if (pass) {
    // the throw: who to, how deep, when it leaves and when it gets there
    let ti = target0
    if (ti < 0) {
      // (no man named: the side and depth the call goes to)
      const want = P.cls === 'screen' ? ['rb', 'wr'] : P.cls === 'deep' || P.cls === 'hail' ? ['wr'] : ['wr', 'te', 'rb']
      const side = P.loc === 'middle' ? 0 : P.loc === 'left' ? -1 : 1
      const cand = RECS.filter(i => want.includes(list[i].role))
      cand.sort((a, b) => sideScore(list[a]) - sideScore(list[b]))
      function sideScore(m) { const s = (m.x - MID) * dir; return side === 0 ? Math.abs(s) : -s * side }
      ti = cand[0] ?? RECS[0]
    }
    const tm = list[ti]
    const AIR = { screen: -1.5, quick: 6, mid: 13, deep: 24, hail: Math.min(52, Math.abs(endY - losY) + 2) }
    const air = P.kind === 'int' ? Math.max(1, P.air ?? AIR[P.cls] ?? 8) : P.comp ? Math.min(AIR[P.cls] ?? 8, Math.max(0.5, yards - (P.cls === 'screen' ? Math.max(0, yards + 1.5) : P.cls === 'quick' ? Math.min(5, yards * 0.4) : P.cls === 'mid' ? Math.min(6, yards * 0.25) : Math.min(14, yards * 0.15)))) * (0.92 + r() * 0.16) : (AIR[P.cls] ?? 10) * (0.85 + r() * 0.3)
    // the fake: the QB meets the back on one side; on a boot he rolls out the other way
    fakeSide = boot ? -bootSide : (rb >= 0 && pos0[rb].x < qbP.x ? -1 : 1)
    const mesh = { x: qbP.x + fakeSide * 1.3, y: qbP.y - dir * 0.2 }
    const fakeT = pa || boot || rpoFake ? 0.62 : 0
    // the back as the target on a fake: he takes the fake first, then leaks out (to the boot side on a boot)
    const rbFake = ti === rb && fakeT > 0
    const inward = rbFake ? (boot ? -bootSide : -fakeSide) : inwardOf(tm, F.ballX)
    const rname = routeOf[tm.id] ?? (boot ? (tm.role === 'te' || tm.role === 'rb' ? 'flat' : P.cls === 'deep' ? 'corner' : 'comeback') : P.cls === 'screen' ? 'screen' : P.cls === 'deep' ? (P.loc === 'middle' ? 'post' : r() < 0.7 ? 'go' : 'corner') : P.cls === 'mid' ? (P.loc === 'middle' ? (r() < 0.5 ? 'dig' : 'cross') : 'comeback') : P.loc === 'middle' ? (r() < 0.6 ? 'slant' : 'angle') : (r() < 0.5 ? 'out' : 'hitch'))
    tm.route = rname
    const r0 = rbFake ? { x: mesh.x + fakeSide * 0.4, y: losY - dir * 1.2 } : { x: tm.x0, y: losY - dir * (tm.role === 'rb' ? 4.5 : 1) }
    const route = rbFake && boot ? routePts('flat', r0.x, r0.y, dir, inward, Math.max(0.6, air), tm.jit) : routePts(rname, r0.x, r0.y, dir, inward, Math.max(0.6, air), tm.jit)
    // the catch point: where his route gets to that depth from the line
    let cp = route[route.length - 1]
    const L = plen(route)
    for (let d = 0; d <= L; d += 0.25) { const a = along(route, d); if ((a.y - losY) * dir >= air - 0.05) { cp = { x: a.x, y: a.y }; break } }
    if (P.cls === 'screen') cp = route[route.length - 1]
    let lenTo = (() => { let best = L; for (let d = 0; d <= L; d += 0.25) { const a = along(route, d); if (Math.hypot(a.x - cp.x, a.y - cp.y) < 0.3) { best = d; break } } return best })()
    // a route at a route runner's pace (the breaks cost him), not his top speed
    const vR = SPEED[tm.role] * (0.8 + r() * 0.08)
    // the QB: his drop, the fake on a play-action or a boot, the roll out the other way on a boot. When the ball comes
    // out (from t=0, the snap at 0.28): NFL Next Gen time to throw, about 2.2 s on the quick game, 1.3 on a screen, 2.6
    // on an intermediate throw, 2.9 deep, 3.1 off play-action, 2.9 on a bootleg, 1.4 on an RPO's pull and throw
    const minRel = boot ? 2.75 + r() * 0.3 : pa ? (P.cls === 'deep' ? 3.15 : 2.85) + r() * 0.3 : flea ? 3.0 : rpoFake ? 1.4 : P.cls === 'screen' ? 1.4 : P.cls === 'quick' ? 1.95 + r() * 0.4 : P.cls === 'mid' ? 2.45 + r() * 0.4 : 2.8 + r() * 0.45
    let tCatch = Math.max(P.cls === 'screen' ? 1.05 : 1.25, (rbFake ? fakeT + 0.55 : 0.3) + lenTo / vR)
    // where he throws it from
    const setX = boot ? clip(F.ballX + bootSide * (8.5 + r() * 3), 3, FIELD_W - 3) : qbP.x + (r() - 0.5) * 1.6
    const setBack = boot ? 4.5 + r() * 2 : (P.cls === 'quick' || P.cls === 'screen' ? 1.0 : 2.2) + r() * 1.2 + (pa ? 1.2 : 0)
    const dp = { x: setX, y: qbP.y - dir * setBack }
    const vBall = 22 + r() * 4
    let flight = 0.35 + Math.hypot(cp.x - dp.x, cp.y - dp.y) / vBall
    // he gets to his spot at a QB's pace (out of the fake on a boot), and lets it go once he's set
    const from = flea ? { x: qbP.x, y: qbP.y - dir * 1.5 } : fakeT ? mesh : qbP
    const tSet = (flea ? 1.25 : fakeT || snapT) + dist(from, dp) / (boot ? 6.2 : 5.2)
    let tRel = Math.max(minRel, tSet + (boot ? 0.05 : 0.12), tCatch - flight)
    const t0r = rbFake ? fakeT + 0.4 : 0.12
    // the time the ball takes lets him run on through his break: the catch is further along the route at about the same
    // depth (a slant caught across the middle, an out at the sideline), never deeper than the yards say
    if (P.cls !== 'screen' && !(rbFake && boot)) {
      const can = (tRel + flight - t0r) * vR
      const maxD = Math.min(air + 0.6, P.comp && yards > 0 ? Math.max(air, yards - 0.3) : 99)
      let d = lenTo
      while (d + 0.25 <= Math.min(L, can)) { const a = along(route, d + 0.25); if ((a.y - losY) * dir > maxD) break; d += 0.25 }
      if (d > lenTo) { lenTo = d; const a = along(route, d); cp = { x: a.x, y: a.y }; flight = 0.35 + Math.hypot(cp.x - dp.x, cp.y - dp.y) / vBall }
    }
    tCatch = Math.max(t0r + lenTo / vR, tRel + flight)
    tRel = tCatch - flight
    // the receiver runs it at his pace; there before the ball, he settles in the window and works back to it
    const rp = [[0, tm.x0, tm.y0]]
    if (rbFake) rp.push([fakeT, mesh.x + fakeSide * 0.4, mesh.y + dir * 0.3])
    const steps = 10, tArr = t0r + lenTo / vR
    for (let k = rbFake ? 0 : 1; k <= steps; k++) { const a = along(route, (lenTo * k) / steps); rp.push([t0r + (tArr - t0r) * (k / steps), a.x, a.y]) }
    if (tCatch - tArr > 0.05) { const back = Math.min(0.8, (tCatch - tArr) * 1.2); rp.push([tCatch, cp.x + (dp.x - cp.x) * 0.04, cp.y - dir * back]); cp = { x: cp.x + (dp.x - cp.x) * 0.04, y: cp.y - dir * back } }
    fix(ti, rp)
    const qbPath = [[0, qbP.x, qbP.y], [snapT, qbP.x, qbP.y]]
    if (fakeT) qbPath.push([fakeT, mesh.x, mesh.y])
    if (flea) qbPath.push([1.25, qbP.x, qbP.y - dir * 1.5])
    qbPath.push([tSet, dp.x, dp.y], [tRel + 0.01, dp.x + (boot ? bootSide * 0.5 : 0), dp.y], [tRel + 1.6, dp.x + (boot ? bootSide * 1.2 : 0), dp.y])
    fix(qb, qbPath)
    // the back: carries out the fake (into the line on the fake side) or, on a flea flicker, takes it and pitches it back
    if (rb >= 0 && rb !== ti && (fakeT || flea)) {
      const b0 = pos0[rb]
      fix(rb, [[0, b0.x, b0.y], [fakeT || 0.5, mesh.x + fakeSide * 0.4, mesh.y + dir * 0.3], [(fakeT || 0.5) + 0.85, F.ballX + fakeSide * 5.6, losY - dir * 0.7], [tRel + 2, F.ballX + fakeSide * 7.5, losY + dir * 0.9]])
      if (flea) { ballKeys.push({ t: 0.55, holder: rb }, { t: 1.25, holder: qb }) }
    }
    ballKeys.push({ t: tRel, x: dp.x, y: dp.y, h: 1.8, throw: true }, { t: tRel + flight, x: cp.x, y: cp.y, h: 1.6, arc: Math.min(9, 1 + flight * 4.5) })
    tBall = tRel
    if (P.kind === 'int') {
      // the man in coverage on him gets there first and takes it the other way
      const cover = [...CB, ...S, ...LB].map(i => ({ i, p: pos0[i], e: dist(pos0[i], cp) })).sort((a, b) => a.e - b.e)[0]
      const rr = P.tb ? 0 : Math.max(0, P.ret ?? 0)
      const back = { x: clip(cp.x + (r() - 0.5) * Math.min(6, rr * 0.4), 2, FIELD_W - 2), y: clip(cp.y - dir * rr, -9, 109) }
      const tIn = tRel + flight
      const pre = cover.p
      // (a man too far to get to the receiver jumps it earlier in its flight: the ball comes down where he can be)
      const can = Math.max(0.5, (tIn - 0.3) * 9.5)
      if (dist(pre, cp) > can) { const k = can / dist(pre, cp); cp = { x: lerp(pre.x, cp.x, k), y: lerp(pre.y, cp.y, k) }; const last = ballKeys[ballKeys.length - 1]; last.x = cp.x; last.y = cp.y; back.x = clip(cp.x, 2, FIELD_W - 2); back.y = clip(cp.y - dir * rr, -9, 109) }
      fix(cover.i, [[0, pre.x, pre.y], [Math.max(0.3, tIn - dist(pre, cp) / 9.2), pre.x, pre.y], [tIn, cp.x, cp.y + dir * 0.4], [tIn + 0.15 + rr / 7.5, back.x, back.y], [tIn + 0.6 + rr / 7.5, back.x, back.y - dir * 0.2]])
      // the receiver keeps on to the spot it came down
      rp.push([tCatch + 0.4, cp.x + (cp.x < MID ? 1 : -1), cp.y - dir * 0.5])
      carrier = cover.i
      ballKeys.push({ t: tIn, holder: cover.i })
      T = tIn + 0.15 + rr / 7.5
      tag = 'INTERCEPTED'
      if (!(P.td === true)) tackle = { t: T, at: back, picker: true }
    } else if (P.comp) {
      // the catch, and what he gets after it
      carrier = ti
      const near = cp.x < MID ? 0.4 : FIELD_W - 0.4
      let ex = clip(cp.x + (r() - 0.5) * Math.min(10, 2 + yards * 0.5), 1.5, FIELD_W - 1.5)
      if (P.oob) ex = near
      else if (outOk) ex = clip(near + (near < MID ? 1 : -1) * (2 + r() * 4), 1.5, FIELD_W - 1.5)
      const end = { x: ex, y: P.td ? losY + dir * (Math.abs(endY - losY) + 1.5) : endY - dir * (P.oob ? 0 : 0.4) }
      const yac = Math.max(0, dist(cp, end))
      const f0 = Math.min(0.05, 0.9 / Math.max(1, yac))
      // after the catch: turn up, make a man miss with a cut somewhere along the way, finish
      const cut = { x: clip(lerp(cp.x, end.x, 0.5) + (r() - 0.5) * Math.min(6, yac * 0.45), 1, FIELD_W - 1), y: lerp(cp.y, end.y, 0.35 + r() * 0.3) }
      const yacLen = dist(cp, cut) + dist(cut, end)
      T = tCatch + 0.15 + yacLen / (yac > 10 ? 7.4 : 6.4)
      rp.push([tCatch + 0.15, cp.x + (end.x - cp.x) * f0, cp.y + (end.y - cp.y) * f0])
      if (yac > 4) rp.push([tCatch + 0.15 + (dist(cp, cut) / yacLen) * (T - tCatch - 0.15), cut.x, cut.y])
      rp.push([T, end.x, end.y], [T + 0.6, end.x + (P.oob ? (end.x < MID ? -0.8 : 0.8) : 0), end.y + dir * (P.td ? 1 : 0)])
      ballKeys.push({ t: tCatch, holder: ti })
      if (!P.td && !P.oob) tackle = { t: T, at: end }
      if (P.fumble) tag = 'FUMBLE'
    } else {
      // incomplete: the ball gets there with a man on him, and it's down
      const cover = nearestDef(pos0, list, cp, [...CB, ...S, ...LB])
      const tIn = tRel + flight
      // he closes at a defensive back's speed: there for the breakup, or as near as he can get
      const spot = { x: cp.x + (cover.p.x < cp.x ? -0.8 : 0.8), y: cp.y + dir * 0.5 }
      const reach = Math.max(0.5, (tIn - 0.3) * 8.3), dd0 = dist(cover.p, spot), f = Math.min(1, reach / Math.max(0.01, dd0))
      const at = { x: lerp(cover.p.x, spot.x, f), y: lerp(cover.p.y, spot.y, f) }
      fix(cover.i, [[0, cover.p.x, cover.p.y], [Math.max(0.3, tIn - Math.min(dd0, reach) / 8.3), cover.p.x, cover.p.y], [tIn, at.x, at.y], [tIn + 0.7, at.x + (cover.p.x < cp.x ? -0.1 : 0.1), at.y]])
      rp.push([tCatch + 0.6, cp.x + (cp.x < MID ? 1 : -1), cp.y + dir * 0.8])
      ballKeys.push({ t: tIn + 0.45, x: cp.x + (r() - 0.5) * 2, y: cp.y + dir * 1.6, h: 0, loose: true })
      T = tIn + 0.7
      tag = P.away ? 'THROWN AWAY' : 'INCOMPLETE'
    }
    if (kind === 'pass' && P.call === 'hail_mary' && !P.comp) tag = 'INCOMPLETE'
  } else if (kind === 'spike') {
    fix(qb, [[0, qbP.x, qbP.y], [snapT, qbP.x, qbP.y], [0.6, qbP.x, qbP.y - dir * 0.3], [1.6, qbP.x, qbP.y - dir * 0.3]])
    ballKeys.push({ t: 0.6, x: qbP.x + 0.3, y: qbP.y, h: 0, loose: true })
    T = 1.4; tag = 'SPIKED'
  } else if (kind === 'kneel') {
    fix(qb, [[0, qbP.x, qbP.y], [snapT, qbP.x, qbP.y], [0.7, qbP.x, qbP.y - dir * 0.6], [1.6, qbP.x, qbP.y - dir * 0.6]])
    carrier = qb; T = 1.5; tag = 'KNEEL'
  } else if (kind === 'fg') {
    // snap, hold, kick: through the uprights, or wide of them
    const k = list.findIndex(m => m.role === 'k')
    const holder = qb
    const hp = pos0[holder]
    ballKeys.length = 0
    ballKeys.push({ t: 0, x: F.ballX, y: losY, h: 0 }, { t: 0.42, x: hp.x + 0.4 * dir, y: hp.y, h: 0 })
    const postY = dir > 0 ? 110 : -10
    // a miss the way the booth calls it: wide right or left of the kicker, or short of the bar
    const short = !P.good && P.miss === 'short'
    const miss = !P.good && !short ? (P.miss === 'wide left' ? -1 : P.miss === 'wide right' ? 1 : (r() < 0.5 ? -1 : 1)) * dir * (3.4 + r() * 2.5) : (r() - 0.5) * (short ? 3 : 2.2)
    fix(k, [[0, pos0[k].x, pos0[k].y], [0.55, pos0[k].x, pos0[k].y], [0.95, hp.x + 0.2, hp.y + dir * 0.1], [1.6, hp.x + 0.2, hp.y + dir * 1.5]])
    // (hang: about two seconds to the posts from 40-plus)
    const landY = short ? postY - dir * (11 + r() * 5) : postY + dir * 1
    const hang = Math.abs(landY - hp.y) / 26
    ballKeys.push({ t: 0.95, x: hp.x, y: hp.y, h: 0, kick: true }, { t: 0.95 + hang, x: MID + miss, y: landY, h: short ? 0 : 3, arc: short ? 10 : 12 })
    T = 1.2 + hang; tag = P.good ? "IT'S GOOD" : 'NO GOOD'
  } else if (kind === 'punt') {
    const p = list.findIndex(m => m.role === 'k')
    const pp = pos0[p]
    ballKeys.length = 0
    ballKeys.push({ t: 0, x: F.ballX, y: losY, h: 0 }, { t: 0.55, x: pp.x, y: pp.y, h: 1 })
    const land = { x: clip(MID + (r() - 0.5) * 14, 6, FIELD_W - 6), y: clip(losY + dir * ((P.net ?? 40) + 4), -8, 108) }
    ballKeys.push({ t: 1.1, x: pp.x, y: pp.y + dir * 0.5, h: 1, kick: true }, { t: 1.1 + 4.3, x: land.x, y: land.y, h: 1.5, arc: 24 })   // (an NFL punt hangs about 4.3 s)
    T = 5.9; tag = P.tb ? 'TOUCHBACK' : 'PUNT'
    const ret = S.length ? S[0] : DEF[DEF.length - 1]
    const tLand = Math.max(2.5, dist(pos0[ret], land) / 7)
    fix(ret, [[0, pos0[ret].x, pos0[ret].y], [tLand, land.x, land.y], [Math.max(6.1, tLand + 0.5), land.x, land.y]])
  }

  // ── everyone else: a job for the snap, then the ball tells them where to go ──
  const pos = list.map((m, i) => ({ x: pos0[i].x, y: pos0[i].y, vx: 0, vy: 0 }))
  const frames = []
  const steps = Math.ceil((T + 1.1) / DT)
  const engaged = new Map()   // OL i ↔ DL j
  OL.forEach((o, k) => { const j = DL[Math.min(DL.length - 1, k < 2 ? k : k === 2 ? (r() < 0.5 ? 1 : 2) : k - 1)]; if (j != null) engaged.set(o, j) })
  // the pass rush's winner on a sack: the man nearest the QB's side
  const sacker = kind === 'sack' ? (def === 'blitz' && LB.length && r() < 0.5 ? LB[0] : DL[Math.floor(r() * DL.length)]) : -1
  // who brings him down: picked now so he can take his angle from the start of the chase
  let tackler = -1
  if (tackle) tackler = tackle.picker ? -1 : tackle.rusher ? sacker : forced ?? nearestDef(pos0, list, tackle.at, DEF.filter(i => script[i] == null && (run || list[i].role !== 'dl'))).i
  const tChase = tBall + 0.1
  // man coverage: corners and the nickel on their man, the rest in zones
  const coverOf = new Map()
  const man = def === 'blitz' || (def === 'load' && r() < 0.7)
  if (man) CB.forEach(c => { const m = nearestRec(pos0, RECS, pos0[c]); if (m >= 0) coverOf.set(c, m) })
  const blitzers = def === 'blitz' ? LB.slice(0, 2) : []
  for (let s = 0; s <= steps; s++) {
    const t = s * DT
    const ballOut = t >= tBall
    const cpos = carrier >= 0 ? (script[carrier] ? pathAt(script[carrier], t) : pos[carrier]) : null
    const frame = []
    for (let i = 0; i < n; i++) {
      const m = list[i]
      let tx, ty, vmax = SPEED[m.role] ?? 7
      if (script[i]) { const p = pathAt(script[i], t); pos[i].vx = (p.x - pos[i].x) / DT; pos[i].vy = (p.y - pos[i].y) / DT; pos[i].x = p.x; pos[i].y = p.y; frame.push(pack(pos[i], i)); continue }
      if (t < snapT) { frame.push(pack(pos[i], i)); continue }
      const chase = carrier >= 0 && t >= tChase && (run || kind === 'scramble' || P?.comp || kind === 'int' || kind === 'punt')
      if (i === tackler && tackle) {
        // he takes his angle and gets there when the yardage says
        const left = tackle.t - t
        if (left <= 0) { tx = cpos.x + (pos[i].x < cpos.x ? -1.2 : 1.2); ty = cpos.y + dir * 1.3; vmax = 9 }
        else { tx = tackle.at.x + (pos[i].x < tackle.at.x ? -1.2 : 1.2); ty = tackle.at.y + dir * 1.3; vmax = clip(dist(pos[i], { x: tx, y: ty }) / Math.max(0.12, left) * 1.05, 2, 10.5) }
      } else if (m.side === 'o') {
        if (m.role === 'ol') {
          const j = engaged.get(i)
          const fakeLook = (pa || boot || rpoFake || flea) && t < 1.4
          if (fakeLook) { tx = pos0[i].x + fakeSide * Math.min(1.8, (t - snapT) * 2); ty = pos0[i].y + dir * Math.min(0.9, (t - snapT) * 1.5) }
          // run blocking: fire off and drive his man (a yard or two of push when the run goes, driven back when it's
          // stuffed); pass protection: kick back to his set point and anchor, his man on him
          else if (run) { const push = yards >= 2 ? Math.min(1.6, (t - snapT) * 1.2) : yards < 0 ? -Math.min(1.1, (t - snapT) * 0.9) : Math.min(0.4, (t - snapT) * 0.6); tx = j != null ? lerp(pos0[i].x, pos[j].x, 0.5) : pos0[i].x; ty = pos0[i].y + dir * push }
          else { tx = pos0[i].x; ty = pos0[i].y - dir * Math.min(1.4, (t - snapT) * 2.2); if (j != null && t > 0.5 && j !== sacker) tx = lerp(tx, pos[j].x, 0.5) }
          vmax = 3.2
        } else if (m.role === 'qb') { tx = pos[i].x; ty = pos[i].y }
        else if (m.route && !run && kind !== 'sack' || (m.route && kind === 'sack' && t < 2.6)) {
          const onBoot = boot && Math.sign(m.x0 - F.ballX) === Math.sign(bootSide)
          const rn = boot ? (onBoot ? (m.role === 'te' || m.role === 'rb' ? 'flat' : 'corner') : 'cross') : m.route
          const rp = boot && !onBoot ? routePts("cross", m.x0, m.y0, dir, Math.sign(bootSide), 14, m.jit) : routePts(rn, m.x0, m.y0, dir, inwardOf(m, F.ballX), null, m.jit)
          const a = along(rp, Math.max(0, t - 0.15 - (m.lag ?? 0) * 0.4) * vmax * 0.9)
          tx = a.x; ty = a.y
          if (ballOut && P?.comp && cpos && t > tBall + 0.4) { tx = lerp(tx, cpos.x, 0.4); ty = lerp(ty, cpos.y, 0.4) }
        } else {
          // run blocking / the back in protection: lead out in front of the play
          const front = cpos ?? pos0[qb]
          tx = (m.role === 'rb' && !run) ? pos0[qb].x + (m.x0 < pos0[qb].x ? -1.2 : 1.2) : lerp(pos[i].x, front.x, 0.3)
          ty = (m.role === 'rb' && !run) ? pos0[qb].y + dir * 1.2 : (front.y + dir * 2.5)
          if (m.role === 'wr' && run) { ty = pos0[i].y + dir * Math.min(6, (t - snapT) * 4); tx = pos0[i].x }
          vmax *= 0.8
        }
      } else {
        // the defense
        if (m.role === 'dl') {
          const o = [...engaged].find(([, j]) => j === i)?.[0]
          if (i === sacker && kind === 'sack') { const q = script[qb] ? pathAt(script[qb], Math.min(t + 0.2, tackle.t)) : pos[qb]; tx = q.x; ty = q.y + dir * 1.7; vmax = t > tackle.t - 0.9 ? 7 : 2.2 }
          // (he sheds his block when the ball carrier is by the line or right on him; till then he's locked up)
          else if (o != null && !(chase && cpos && (dist(pos[i], cpos) < 2.6 || (cpos.y - losY) * dir > 1.5 || t > tBall + 2.2))) { tx = pos[o].x + (r() - 0.5) * 0.05; ty = pos[o].y + dir * 1.3; vmax = 3.4 }   // (locked up with his blocker, chest to chest)
          else if (chase && cpos) { tx = cpos.x; ty = cpos.y + dir * 1.2; vmax = 5.5 }
          else { tx = pos0[i].x; ty = pos0[i].y - dir * 0.4; vmax = 3 }
        } else if (chase && cpos) {
          // pursuit: the angle to where he'll be, never through him
          const lead = 0.45
          const cv = carrier >= 0 ? { x: (pathAt(script[carrier] ?? [[0, cpos.x, cpos.y]], t + lead).x), y: (pathAt(script[carrier] ?? [[0, cpos.x, cpos.y]], t + lead).y) } : cpos
          const d0 = dist(pos[i], cpos)
          const stop = 3.2 + (i % 4) * 1.1
          // once he's down, they pull up where they are
          if (d0 < stop || t > T + 0.1) { tx = pos[i].x + (t > T ? 0 : 0); ty = pos[i].y } else { tx = cv.x; ty = cv.y }
          vmax *= 0.92
        } else if (blitzers.includes(i) || (sacker === i)) {
          const q = pos[qb]; tx = q.x + (pos0[i].x < q.x ? -1.3 : 1.3); ty = q.y + dir * 1.4; vmax = 6.8
        } else if (coverOf.has(i)) {
          const m2 = coverOf.get(i), w = pos[m2]
          tx = w.x + (w.x < MID ? 0.9 : -0.9); ty = w.y + dir * 1.1; vmax *= 0.97
        } else if (run && t > 0.5) {
          // fill: downhill to the ball
          const b = cpos ?? pos[qb]
          tx = lerp(pos0[i].x, b.x, 0.7); ty = b.y + dir * (m.role === 's' ? 4 : 1.5); vmax *= 0.85
        } else {
          // zone: drop to his landmark, then squeeze the nearest route
          const depth = (m.role === 's' ? 17 : m.role === 'lb' ? 7.5 : 9) + ((m.lag ?? 0.15) - 0.15) * 10
          const land = { x: pos0[i].x + (m.role === 's' ? 0 : (MID - pos0[i].x) * 0.1), y: losY + dir * Math.max(depth, (pos0[i].y - losY) * dir) }
          tx = land.x; ty = land.y
          const near = nearestRecNow(pos, RECS, land, 7)
          if (near >= 0) { tx = lerp(tx, pos[near].x, 0.55); ty = m.role === 's' ? Math.max(ty * dir, (pos[near].y + dir * 3) * dir) * dir : lerp(ty, pos[near].y + dir * 1, 0.5) }
          if (ballOut && pass && t > tBall + 0.1) { const b = ballAt(ballKeys, t + 0.5, pos); tx = lerp(tx, b.x, 0.6); ty = lerp(ty, b.y, 0.6) }
          vmax *= 0.85
        }
      }
      // steer: a human's speed and turn
      steer(pos[i], tx, ty, vmax, t < snapT + 0.25 ? 6 : 14)
      frame.push(pack(pos[i], i))
    }
    // nobody stands in anybody (the line's locked men and the ball carrier excepted)
    separate(frame, script, engaged, tackler, carrier)
    for (let i = 0; i < n; i++) if (!script[i]) { pos[i].x = frame[i].x; pos[i].y = frame[i].y }
    frames.push(frame)
  }
  // the ball at every frame
  const ball = []
  for (let s = 0; s <= steps; s++) ball.push(ballAt(ballKeys, s * DT, null, frames[s]))
  const last = carrier >= 0 ? frames[Math.min(frames.length - 1, Math.round(T / DT))][carrier] : null
  endX = last ? last.x : F.ballX
  if (!tag && P) tag = P.td ? 'TOUCHDOWN' : P.safety ? 'SAFETY' : P.oob ? 'OUT OF BOUNDS' : (P.kind === 'run' || P.comp || P.kind === 'scramble') ? 'TACKLED' : null
  return { frames, ball, T, tag, endX, carrier, tackler, dir, list, td: !!P?.td, tackleT: tackle && !tackle.picker ? tackle.t : null, byRule: !!(tackle?.rusher || tackle?.picker), tBall, free: DEF.filter(i => script[i] == null && i !== sacker && (run || list[i].role !== 'dl')) }
}
export function pack(p, i) { return { x: p.x, y: p.y, vx: p.vx, vy: p.vy, i } }
export function steer(p, tx, ty, vmax, acc) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy)
  const want = d < 0.05 ? 0 : Math.min(vmax, d / DT * 0.5, d * 4 + 0.5)
  const wx = d ? (dx / d) * want : 0, wy = d ? (dy / d) * want : 0
  const ax = clip((wx - p.vx) / DT, -acc * 3, acc * 3), ay = clip((wy - p.vy) / DT, -acc * 3, acc * 3)
  p.vx += ax * DT; p.vy += ay * DT
  const v = Math.hypot(p.vx, p.vy)
  if (v > vmax) { p.vx *= vmax / v; p.vy *= vmax / v }
  p.x = clip(p.x + p.vx * DT, -1, FIELD_W + 1); p.y += p.vy * DT
}
export function separate(frame, script, engaged, tackler, carrier) {
  const lockedD = new Set(engaged.values()), lockedO = new Set(engaged.keys())
  const mx = new Float64Array(frame.length), my = new Float64Array(frame.length)
  for (let a = 0; a < frame.length; a++) for (let b = a + 1; b < frame.length; b++) {
    const A = frame[a], B = frame[b]
    if ((lockedO.has(a) && lockedD.has(b)) || (lockedO.has(b) && lockedD.has(a))) continue
    if ((a === tackler && b === carrier) || (b === tackler && a === carrier)) continue
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), min = 2.4
    if (d >= min || d === 0) continue
    const push = Math.min(0.06, (min - d) / 2), ux = dx / d, uy = dy / d
    const fa = script[a] || a === carrier ? 0 : script[b] || b === carrier ? 2 : 1, fb = script[b] || b === carrier ? 0 : script[a] || a === carrier ? 2 : 1
    mx[a] -= ux * push * fa * 0.5; my[a] -= uy * push * fa * 0.5; mx[b] += ux * push * fb * 0.5; my[b] += uy * push * fb * 0.5
  }
  // (a man in a crowd is nudged, never shoved: at most a tenth of a yard a frame)
  for (let i = 0; i < frame.length; i++) { const m = Math.hypot(mx[i], my[i]); if (!m) continue; const k = Math.min(1, 0.1 / m); frame[i].x += mx[i] * k; frame[i].y += my[i] * k }
}
export function pathAt(path, t) {
  if (t <= path[0][0]) return { x: path[0][1], y: path[0][2] }
  for (let k = 1; k < path.length; k++) {
    const [t1, x1, y1] = path[k], [t0, x0, y0] = path[k - 1]
    if (t <= t1) { const f = t1 > t0 ? (t - t0) / (t1 - t0) : 1; return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f } }
  }
  const l = path[path.length - 1]
  return { x: l[1], y: l[2] }
}
function nearestDef(pos, list, at, pool) {
  let best = -1, bd = Infinity
  for (const i of pool) { const d = Math.hypot(pos[i].x - at.x, pos[i].y - at.y); if (d < bd) { bd = d; best = i } }
  return { i: best, p: pos[best] }
}
function nearestRec(pos, recs, at) { let b = -1, bd = Infinity; for (const i of recs) { const d = Math.hypot(pos[i].x - at.x, (pos[i].y - at.y) * 0.5); if (d < bd) { bd = d; b = i } } return b }
function nearestRecNow(pos, recs, at, within) { let b = -1, bd = within; for (const i of recs) { const d = Math.hypot(pos[i].x - at.x, pos[i].y - at.y); if (d < bd) { bd = d; b = i } } return b }
// the ball: in someone's hands, or in the air between two spots (h: height in yards, for the arc and the shadow)
export function ballAt(keys, t, pos, frame) {
  let cur = keys[0]
  for (let k = 1; k < keys.length; k++) {
    const K = keys[k]
    if (t < K.t) {
      const prev = keys[k - 1]
      if (K.holder != null) break
      // in flight from the previous spot
      const from = prev.holder != null && frame ? frame[prev.holder] : prev
      const f = (t - prev.t) / Math.max(0.01, K.t - prev.t)
      return { x: lerp(from.x, K.x, f), y: lerp(from.y, K.y, f), h: lerp(prev.h ?? 1, K.h ?? 1, f) + (K.arc ?? 0) * 4 * f * (1 - f), air: true }
    }
    cur = K
  }
  if (cur.holder != null) { const p = frame ? frame[cur.holder] : pos?.[cur.holder]; return p ? { x: p.x, y: p.y, h: 1, held: cur.holder } : { x: 0, y: 0, h: 0 } }
  return { x: cur.x, y: cur.y, h: cur.h ?? 0, loose: !!cur.loose }
}
export { hashStr }
