// 2min Drill's kickoffs on the field, all 22: the 2025 setup (the kicking team's ten at the other side's 40, the
// receiving team's front at its 30 to 35, two men deep; nobody moves until the ball comes down), the kick's flight,
// then the coverage and the blocks. The result is the engine's, exactly: a touchback, a return to its spot with the
// tackle there, a return all the way, or an onside kick and the side that comes up with it.
//   F = kickFormation({ k, drive, safety, onside })     k: the kicking team (0 or 1)
//   play = kickChoreograph(F, e, { seed })               e: the engine's kickoff or onside event
import { rngOf } from './engine'
import { numberFor } from '../jerseyNumber'
import { FIELD_W, DT, pack, steer, separate, pathAt, ballAt, defenseCast } from './sim22'

const MID = FIELD_W / 2
const clip = (v, a, b) => (v < a ? a : v > b ? b : v)
const lerp = (a, b, f) => a + (b - a) * f
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

export function kickFormation({ k, drive, safety = false, onside = false }) {
  const dir = k === 0 ? 1 : -1                           // the way the ball goes
  const own = y => (k === 0 ? y : 100 - y)               // a yard line from the kicking team's goal
  const kickY = own(safety ? 20 : 35)
  const lineY = own(safety ? 30 : onside ? 44 : 60)
  const recvFront = own(safety ? 52 : onside ? 54 : 66)
  const deepY = own(safety ? 72 : 96)
  const K = defenseCast(k, drive), R = defenseCast(1 - k, drive)
  const kk = drive.kits?.[k], rk = drive.kits?.[1 - k]
  const list = []
  const add = (side, role, p, x, y) => list.push({ side, role, name: p?.name ?? null, num: String(p?.num ?? ''), x, y, x0: x, y0: y })
  // the kicking team: the kicker back off the ball, ten across the field
  add('o', 'k', { name: null, num: numberFor(`${drive.id}${k}k`, 'K') }, MID - 1, kickY - dir * 7)
  const cov = [K.lb[0], K.lb[1], K.lb[2], K.cb[0], K.cb[1], K.cb[2], K.s[0], K.s[1],
    { name: kk?.rec?.[3]?.name ?? null, num: kk?.rec?.[3]?.num ?? numberFor(`${drive.id}${k}c8`, 'WR') },
    { name: kk?.rb?.name ?? null, num: kk?.rb?.num ?? numberFor(`${drive.id}${k}c9`, 'RB') }]
  const xs = onside ? [6, 10.5, 15, 19.5, 23.5, 30, 34, 38.5, 43, 47.5] : [4, 9.5, 15, 20.5, 25, 28.5, 33, 38.5, 44, 49.5]
  cov.forEach((p, i) => add('o', 'cov', p, xs[i], lineY))
  // the receiving team: nine up front, two deep
  const front = [R.dl[0], R.dl[1], R.lb[0], R.lb[1], R.lb[2], R.dl[2], R.dl[3],
    { name: rk?.rec?.[2]?.name ?? null, num: rk?.rec?.[2]?.num ?? numberFor(`${drive.id}${1 - k}f7`, 'TE') }, R.s[1]]
  const fx = [7, 12.5, 18, 23, 26.7, 30.4, 35.3, 40.8, 46.3]
  front.forEach((p, i) => add('d', 'blk', p, fx[i], recvFront + dir * (i % 2 ? 0 : 2.5)))
  add('d', 'ret', { name: rk?.rb?.name ?? null, num: rk?.rb?.num ?? numberFor(`${drive.id}${1 - k}r`, 'RB') }, MID - 6, deepY)
  add('d', 'ret', R.cb[2], MID + 6, deepY)
  return { list, dir, losY: kickY, ballX: MID, offTeam: k, toGo: null, kick: true }
}

function kickPlay(F, e, { seed = 1, tackler: forced = null } = {}) {
  const r = rngOf(seed)
  const { list, dir, losY: kickY } = F
  const n = list.length, k = F.offTeam
  const pos0 = list.map(m => ({ x: m.x0, y: m.y0 }))
  const kicker = list.findIndex(m => m.role === 'k')
  const rets = list.map((m, i) => (m.role === 'ret' ? i : -1)).filter(i => i >= 0)
  const COV = list.map((m, i) => (m.role === 'cov' ? i : -1)).filter(i => i >= 0)
  const BLK = list.map((m, i) => (m.role === 'blk' ? i : -1)).filter(i => i >= 0)
  const script = new Array(n).fill(null)
  const fix = (i, pts) => { script[i] = pts }
  const tKick = 0.75
  fix(kicker, [[0, pos0[kicker].x, pos0[kicker].y], [tKick, MID - 0.4, kickY - dir * 0.6], [tKick + 0.9, MID + 0.6, kickY + dir * 4]])
  const keys = [{ t: 0, x: MID, y: kickY, h: 0 }, { t: tKick, x: MID, y: kickY, h: 0.1, kick: true }]
  let T, tag, carrier = -1, tackle = null, tLand, landing = null, live = false
  // the field's yard lines: team 0 defends y=0 and goes toward 100, team 1 the other way, as the drive's snaps do
  // (the engine's yl is the yards the team with the ball needs to score). The receiving team is 1 - k.
  const fieldY = (team, yl) => (team === 0 ? 100 - yl : yl)
  const recvAt = yl => fieldY(1 - k, yl)
  const goalRecv = k === 0 ? 100 : 0                  // the receiving team's goal line
  // a touchback: the engine says so (old events: a 65 that isn't a safety kick)
  const touchback = e.ev === 'kickoff' && e.ret !== 'td' && !e.safety && (e.tb ?? e.yl === 65)
  if (e.ev === 'onside') {
    // a short hop off the turf, and a scramble for it: the side the engine says comes up with it
    // (it's downed where the engine spots the next snap: the kicking team's ball, or the receiving team's)
    const spotY = e.yl != null ? fieldY(e.got ? k : 1 - k, e.yl) : kickY + dir * 11
    const land = { x: clip(MID + (r() < 0.5 ? -1 : 1) * (8 + r() * 6), 4, FIELD_W - 4), y: spotY }
    tLand = tKick + 1.0
    keys.push({ t: tLand, x: land.x, y: land.y, h: 0.3, arc: 1.5 })
    const pool = e.got ? COV : BLK
    const who = pool.reduce((b, i) => (dist(pos0[i], land) < dist(pos0[b], land) ? i : b), pool[0])
    const tGet = tLand + Math.max(0.25, dist(pos0[who], land) / 7.5 - 1.0)
    fix(who, [[0, pos0[who].x, pos0[who].y], [Math.max(tKick, tGet - dist(pos0[who], land) / 7.5), pos0[who].x, pos0[who].y], [tGet, land.x, land.y], [tGet + 1.2, land.x, land.y]])
    keys.push({ t: tGet, holder: who })
    carrier = who; T = tGet + 0.9; landing = land; live = true
    tag = e.got ? 'RECOVERED' : 'NOT THIS TIME'
  } else if (!touchback) {
    // it comes down to a man deep, and he brings it back toward the kicking team's goal, down at the engine's spot
    const ret = rets[r() < 0.5 ? 0 : 1]
    const td = e.ret === 'td'
    const spotY = td ? null : recvAt(e.yl)
    // the catch is always behind where he goes down (a free kick after a safety comes down shorter)
    let catchY = goalRecv - dir * (e.safety ? 18 + r() * 10 : 2 + r() * 6)
    if (!td && (spotY - catchY) * dir > -6) catchY = clip(spotY + dir * (8 + r() * 6), Math.min(goalRecv, 100 - goalRecv) + 1, Math.max(goalRecv, 100 - goalRecv) - 1)
    const land = { x: clip(pos0[ret].x + (r() - 0.5) * 4, 4, FIELD_W - 4), y: catchY }
    tLand = tKick + 2.6
    keys.push({ t: tLand, x: land.x, y: land.y, h: 1.6, arc: 14 })
    const end = { x: clip(land.x + (r() - 0.5) * 18, 4, FIELD_W - 4), y: td ? (k === 0 ? -2 : 102) : spotY }
    const mid = { x: clip(lerp(land.x, end.x, 0.4) + (r() - 0.5) * 6, 3, FIELD_W - 3), y: lerp(land.y, end.y, 0.45) }
    // he's down when the coverage can get there (they leave when the ball comes down), on a frame, so he stops on the spot
    const reach = td ? 0 : Math.min(...COV.map(i => dist(pos0[i], end) / 9.2)) - 0.35
    const runT = Math.max((dist(land, mid) + dist(mid, end)) / 7.6, reach)
    T = Math.ceil((tLand + 0.2 + runT) / DT) * DT
    fix(ret, [[0, pos0[ret].x, pos0[ret].y], [tLand - 0.6, land.x, land.y - dir * 0.6], [tLand, land.x, land.y], [tLand + 0.2 + runT * 0.45, mid.x, mid.y], [T, end.x, end.y], [T + 0.8, end.x, end.y]])
    keys.push({ t: tLand, holder: ret })
    carrier = ret; live = true
    if (!td) tackle = { t: T, at: end }
    tag = td ? 'TOUCHDOWN' : 'TACKLED'
  } else {
    // a touchback: into the end zone, a knee, the ball out to the 35
    const ret = rets[r() < 0.5 ? 0 : 1]
    const land = { x: clip(pos0[ret].x + (r() - 0.5) * 3, 4, FIELD_W - 4), y: goalRecv + dir * (2 + r() * 6) }
    tLand = tKick + 2.7
    keys.push({ t: tLand, x: land.x, y: land.y, h: 1.6, arc: 14 })
    fix(ret, [[0, pos0[ret].x, pos0[ret].y], [tLand - 0.4, land.x, land.y], [tLand + 1.8, land.x, land.y]])
    keys.push({ t: tLand, holder: ret })
    carrier = ret; T = tLand + 0.9
    tag = 'TOUCHBACK'
  }
  // everyone else: set until it comes down, then the coverage goes at the ball and the front meets them
  const pos = list.map((m, i) => ({ x: pos0[i].x, y: pos0[i].y, vx: 0, vy: 0 }))
  const tackler = tackle ? (forced ?? COV.reduce((b, i) => (dist(pos0[i], tackle.at) < dist(pos0[b], tackle.at) ? i : b), COV[0])) : -1
  const paired = new Map()
  BLK.forEach((b, j) => { const c = COV[(j * 7 + 3) % COV.length]; if (c !== tackler && ![...paired.values()].includes(c)) paired.set(b, c) })
  const frames = [], steps = Math.ceil((T + 1.1) / DT)
  for (let s = 0; s <= steps; s++) {
    const t = s * DT
    const go = t >= tLand - 0.15
    const cpos = carrier >= 0 && script[carrier] ? pathAt(script[carrier], t) : null
    const frame = []
    for (let i = 0; i < n; i++) {
      const m = list[i]
      if (script[i]) { const p = pathAt(script[i], t); pos[i].vx = (p.x - pos[i].x) / DT; pos[i].vy = (p.y - pos[i].y) / DT; pos[i].x = p.x; pos[i].y = p.y; frame.push(pack(pos[i], i)); continue }
      let tx = pos[i].x, ty = pos[i].y, vmax = 7.6
      if (!go || t > T + 0.1) { /* set, or pulling up once it's over */ }
      else if (i === tackler && tackle) {
        const left = tackle.t - t
        if (left <= 0) { tx = cpos.x + (pos[i].x < cpos.x ? -1.2 : 1.2); ty = cpos.y + dir * 1.3; vmax = 9 }
        else { tx = tackle.at.x + (pos[i].x < tackle.at.x ? -1.2 : 1.2); ty = tackle.at.y + dir * 1.3; vmax = clip((dist(pos[i], { x: tx, y: ty }) / Math.max(0.12, left)) * 1.05, 2, 10.5) }
      } else if (m.side === 'o') {
        const b = cpos ?? landing ?? { x: MID, y: kickY + dir * 60 }
        if (dist(pos[i], b) > 3 + (i % 4)) { tx = b.x; ty = b.y }
        vmax = 8
      } else if (m.role === 'blk' && live) {
        const c = paired.get(i)
        if (c != null) { tx = pos[c].x; ty = pos[c].y + dir * 2; vmax = 5.8 }
        else if (cpos) { tx = lerp(pos[i].x, cpos.x, 0.3); ty = cpos.y + dir * 4; vmax = 5.8 }
      } else if (m.role === 'ret' && cpos && live) { tx = cpos.x + (pos[i].x < cpos.x ? -3 : 3); ty = cpos.y + dir * 3; vmax = 7 }
      steer(pos[i], tx, ty, vmax, 14)
      frame.push(pack(pos[i], i))
    }
    separate(frame, script, paired, tackler, carrier)
    for (let i = 0; i < n; i++) if (!script[i]) { pos[i].x = frame[i].x; pos[i].y = frame[i].y }
    frames.push(frame)
  }
  const ball = []
  for (let s = 0; s <= steps; s++) ball.push(ballAt(keys, s * DT, null, frames[s]))
  const last = carrier >= 0 ? frames[Math.min(frames.length - 1, Math.round(T / DT))][carrier] : null
  return { frames, ball, T, tag, endX: last ? last.x : MID, carrier, tackler, dir, list, td: e.ret === 'td', tackleT: tackle ? tackle.t : null, tBall: tLand, free: COV.filter(i => i !== tackler) }
}
// played twice when someone has to make the tackle: the second time it's the coverage man who can get there first
export function kickChoreograph(F, e, opts = {}) {
  const a = kickPlay(F, e, opts)
  if (a.tackleT == null) return a
  const f0 = a.frames[Math.min(a.frames.length - 1, Math.round(a.tBall / DT))]
  const c = a.frames[Math.min(a.frames.length - 1, Math.round(a.tackleT / DT))][a.carrier]
  let best = -1, bd = Infinity
  for (const i of [...a.free, a.tackler]) { const d = Math.hypot(f0[i].x - c.x, f0[i].y - c.y); if (d < bd) { bd = d; best = i } }
  return best >= 0 && best !== a.tackler ? kickPlay(F, e, { ...opts, tackler: best }) : a
}
