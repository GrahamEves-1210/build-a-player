// 2min Drill's kicks on the field, all 22 on the live bodies (live22.js: the same men, physics, blocks and tackling as
// a snap). Kickoffs: the 2025 setup (the kicking team's ten at the other side's 40, the receiving team's front at its
// 30 to 35, two men deep; nobody moves until the ball comes down), the run-up, the flight, then the coverage in its
// lanes, the return team's blocks on them and a returner reading those blocks. Punts: the snap, the protection and the
// rush, the gunners and the vise, the hang, a fair catch or a return. The result is the engine's, exactly: a
// touchback, a return to its spot with the tackle there, a return all the way, an onside kick and the side that comes
// up with it, a punt's net.
//   F = kickFormation({ k, drive, safety, onside })     k: the kicking team (0 or 1)
//   play = kickChoreograph(F, e, { seed })               e: the engine's kickoff or onside event
//   play = puntPlay(F, e, { seed })                      F: sim22's punt formation, e: the engine's punt event
import { rngOf } from './engine'
import { numberFor } from '../jerseyNumber'
import { FIELD_W, defenseCast } from './sim22'
import { liveKick } from './live22'

const MID = FIELD_W / 2
const clip = (v, a, b) => (v < a ? a : v > b ? b : v)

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

export function kickChoreograph(F, e, { seed = 1 } = {}) {
  const r = rngOf(seed ^ 0x5bd1)
  const { list, dir, losY: kickY } = F
  const k = F.offTeam
  const fieldY = (team, yl) => (team === 0 ? 100 - yl : yl)
  const goalRecv = k === 0 ? 100 : 0
  const rets = list.map((m, i) => (m.role === 'ret' ? i : -1)).filter(i => i >= 0)
  const retAt = list[rets[r() < 0.5 ? 0 : 1] ?? 0]
  let KP
  if (e.ev === 'onside') {
    // a short hop off the turf to the spot the engine has the next snap at, and a scramble for it
    const spotY = e.yl != null ? fieldY(e.got ? k : 1 - k, e.yl) : kickY + dir * 11
    KP = { kind: 'onside', land: { x: clip(MID + (r() < 0.5 ? -1 : 1) * (8 + r() * 6), 4, FIELD_W - 4), y: spotY }, hang: 1.1, stop: null, got: !!e.got }
  } else if (e.ev === 'kickoff' && e.ret !== 'td' && !e.safety && (e.tb ?? e.yl === 65)) {
    KP = { kind: 'tb', land: { x: clip(retAt.x + (r() - 0.5) * 3, 4, FIELD_W - 4), y: goalRecv + dir * (2 + r() * 6) }, hang: 2.9, stop: null }
  } else {
    const td = e.ret === 'td'
    const spotY = td ? null : fieldY(1 - k, e.yl)
    // the catch is always behind where he goes down (a free kick after a safety comes down shorter)
    let catchY = goalRecv - dir * (e.safety ? 18 + r() * 10 : 2 + r() * 6)
    if (!td && (spotY - catchY) * dir > -6) catchY = clip(spotY + dir * (8 + r() * 6), Math.min(goalRecv, 100 - goalRecv) + 1, Math.max(goalRecv, 100 - goalRecv) - 1)
    KP = { kind: 'ko', land: { x: clip(retAt.x + (r() - 0.5) * 4, 4, FIELD_W - 4), y: catchY }, hang: e.safety ? 3.4 : 2.8, stop: spotY, td, free: !!e.safety }
  }
  const { anim } = liveKick(F, KP, { seed })
  return anim
}
// a punt: the engine's net (and touchback). Where it comes down and whether he fair-catches it or brings it back are
// the field's to choose; the return always ends at the net.
export function puntPlay(F, e, { seed = 1 } = {}) {
  const r = rngOf(seed ^ 0x9e37)
  const { dir, losY } = F
  const yl = dir > 0 ? 100 - losY : losY
  const net = e.net ?? 40, spot = losY + dir * net
  const x = clip(MID + (r() - 0.5) * 14, 6, FIELD_W - 6)
  let KP
  if (e.tb || net >= yl) KP = { kind: 'punt', tb: true, land: { x, y: losY + dir * (yl + 2 + r() * 5) }, hang: 4.3 + r() * 0.3, stop: null }
  else {
    let ret = r() < 0.45 ? 0 : 3 + Math.floor(r() * 10)
    if (net + ret > yl - 3) ret = 0
    KP = ret ? { kind: 'punt', land: { x, y: spot + dir * ret }, hang: 4.1 + r() * 0.4, stop: spot } : { kind: 'punt', fair: true, land: { x, y: spot }, hang: 4.2 + r() * 0.4, stop: null }
  }
  const { anim } = liveKick(F, KP, { seed })
  return anim
}
