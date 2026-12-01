// 2min Drill's live snap: all twenty-two played out a thirtieth of a second at a time, and the result is whatever
// happens to them. Nothing is rolled first. The line fights (a rusher beats his man or he doesn't, and the pocket
// gives ground the longer the ball is held), the receivers run their routes with real stems and breaks, the
// coverage plays the call (man with its trail and lag, zones with their drops, carries and pass-offs), the
// quarterback works a progression on a clock his ratings set, the ball flies on a real arc to a spot his accuracy
// decides, and the catch point is fought for by whoever is there. After the catch, or on a run, the carrier looks for
// daylight, the blocks are made or shed, the pursuit takes its angles and every tackle is a try that can miss.
//
// Same seed, same snap: every random number comes from one rngOf(seed), so the daily is the same play for everyone
// who makes the same call in the same spot. Field yards as in sim22.js: x across (0 to 53.33), y along (team 0
// goes up the screen). Each man also carries the way he faces (a, field radians), turned smoothly.
//
// livePlay(F, o) → { res, anim }: res is the engine's play result (engine.js rollPlay's shape, plus who caught it,
// who made the play); anim is what the field draws (sim22.js choreograph's shape).
import { CALL, rngOf, hashStr, AVG_QB } from './engine'
import { CALIB } from './calib'
import { FIELD_W, DT, routePts, inwardOf } from './sim22'

const W = FIELD_W, MID = W / 2
const G = 10.7              // gravity in yards a second a second (the ball's arc)
const SNAP = 0.28
const clip = (v, a, b) => (v < a ? a : v > b ? b : v)
const hyp = Math.hypot
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
// top speed and acceleration by position (yards a second; Next Gen's game-speed tops sit around 8-10)
const TOP = { wr: 9.1, cb: 9.0, nb: 8.9, s: 8.7, rb: 8.9, te: 8.1, lb: 8.2, qb: 7.4, dl: 7.3, ol: 6.3, k: 6.5 }
const ACC = { wr: 8.8, cb: 8.8, nb: 8.8, s: 8.4, rb: 9.4, te: 7.4, lb: 8.0, qb: 7.4, dl: 7.0, ol: 5.6, k: 6 }
// how far along a route (yards) before it's ready to be thrown: the top of the stem, the break made
const READY = { go: 9, post: 11, corner: 10, seam: 8.5, wheel: 9, dig: 13, cross: 8, comeback: 15.5, out: 6.6, slant: 3.2, hitch: 6.3, stick: 5.4, drag: 5, flat: 2.6, angle: 4.5, screen: 2.2, hail: 30 }
// routes that end with the man sitting down in the window, facing his quarterback
const SETTLE = new Set(['hitch', 'stick', 'comeback', 'screen'])
// the read's depth, high to low (the progression), and the openness the quarterback wants before he lets it go
const DEPTH = { go: 30, post: 22, corner: 18, seam: 22, wheel: 20, dig: 12, cross: 9, comeback: 13, out: 6, slant: 6, hitch: 6, stick: 5, drag: 3, flat: 2, angle: 5, screen: -1, hail: 40 }
const WANT = d => (d >= 17 ? 0.5 : d >= 9 ? 0.32 : 0.15)

export function livePlay(F, o) {
  const r = rngOf((o.seed >>> 0) || 1)
  const gs = () => (r() + r() + r() + r() - 2) * 1.732
  const { list, dir, losY, ballX } = F
  const n = list.length
  const q = o.q ?? AVG_QB
  const Q = q.raw ?? AVG_QB.raw
  const callId = o.call
  const C = CALL[callId] ?? CALL.quick_middle
  const def = o.def ?? 'soft'
  const yl = o.yl ?? 50
  const fwd = p => (p.y - losY) * dir
  const fy = d => losY + dir * d
  const goalY = losY + dir * yl            // the goal line the offense attacks
  const ownGoalY = goalY - dir * 100
  const oobWant = !!o.oob

  // ── the men ──
  const M = list.map((m, i) => {
    const h = hashStr(`${m.side}|${m.role}|${m.name ?? ''}|${m.num}`)
    const rt = ((h % 1000) / 1000 - 0.5) * 0.6
    const isQB = m.side === 'o' && m.role === 'qb'
    return {
      i, f: m, side: m.side, role: m.role, name: m.name ?? null, x: m.x0, y: m.y0, vx: 0, vy: 0,
      a: Math.atan2(m.side === 'o' ? dir : -dir, 0), top: isQB ? 7.0 + 0.9 * Q.legs : (TOP[m.role] ?? 7) * (1 + 0.035 * rt),
      acc: ACC[m.role] ?? 7, rt: isQB ? 0.5 * (Q.pp + Q.sz) : rt, stun: -1, dn: -1, tried: -9, job: 'idle',
      tx: m.x0, ty: m.y0, spd: 0, arrive: true, look: null, faceLook: false, bp: false, open: false,
      rname: null, wps: null, wp: 0, ran: 0, rel: SNAP, eng: null, react: 0.3,
    }
  })
  const idx = f => M.filter(f).map(m => m.i)
  const OL = idx(m => m.side === 'o' && m.role === 'ol')
  const QB = M.findIndex(m => m.side === 'o' && m.role === 'qb')
  const RB = M.findIndex(m => m.side === 'o' && m.role === 'rb')
  const ELIG = idx(m => m.side === 'o' && (m.role === 'wr' || m.role === 'te' || m.role === 'rb'))
  const OFF = idx(m => m.side === 'o'), DEF = idx(m => m.side === 'd')
  const DL = idx(m => m.side === 'd' && m.role === 'dl'), LB = idx(m => m.side === 'd' && m.role === 'lb')
  const CB = idx(m => m.side === 'd' && m.role === 'cb'), NB = idx(m => m.side === 'd' && m.role === 'nb'), SS = idx(m => m.side === 'd' && m.role === 's')
  const qbm = M[QB]

  // ── the call ──
  let plan = 'pass'
  if (callId === 'qb_sneak') plan = 'sneak'
  else if (C.fam === 'run') plan = 'run'
  else if (C.fam === 'rpo') plan = 'rpo'
  else if (callId === 'screen') plan = 'screen'
  else if (callId === 'hail_mary') plan = 'hail'
  else if (callId === 'trick_flea') plan = 'flea'
  else if (callId === 'trick_reverse') plan = 'reverse'
  else if (callId === 'trick_pass') plan = 'wrpass'
  else if (callId === 'trick_direct') plan = 'direct'
  // the play side, across the screen (+1: toward x = 53): strong is the offense's right
  const sideOf = sd => (sd === 'strong' ? dir : sd === 'weak' ? -dir : 0)
  let S = sideOf(C.side) || (r() < 0.5 ? -1 : 1)
  const pa = o.action ? o.action === 'pa' : !!C.pa
  const boot = (plan === 'pass') && (o.action ? o.action === 'boot' : !!C.roll)
  const bootSide = !boot ? 0 : o.actionLoc ? (o.actionLoc === 'left' ? -dir : dir) : (sideOf(C.side) || S)
  if (boot) S = -bootSide          // (the run fake goes the other way)
  const cls = C.cls ?? 'quick'
  const isRun = plan === 'run' || plan === 'direct' || plan === 'reverse'
  const runCls = plan === 'direct' ? 'inside' : plan === 'reverse' ? 'outside' : plan === 'rpo' ? 'inside' : cls

  // routes: the player's men run what the call sheet says; the other team's (and any man without one) by the call
  for (const i of ELIG) M[i].rname = o.routeOf?.[M[i].f.id] ?? (M[i].side === 'o' && o.mine ? M[i].f.route : null)
  if (!o.mine || ELIG.some(i => !M[i].rname)) {
    const T = { quick: [['hitch', 'slant', 'out'], ['stick', 'slant', 'drag']], mid: [['comeback', 'dig'], ['cross', 'dig', 'seam']], deep: [['go', 'post', 'corner'], ['seam', 'dig']], screen: [['go'], ['go']] }[cls] ?? [['hitch', 'slant'], ['stick', 'drag']]
    for (const i of ELIG) {
      if (M[i].rname && o.mine) continue
      const m = M[i]
      if (m.role === 'rb') { m.rname = cls === 'mid' ? 'angle' : 'flat'; continue }
      const wide = Math.abs(m.x - ballX) > 12
      const opts = T[wide ? 0 : 1]
      m.rname = opts[Math.floor(r() * opts.length)]
    }
  }
  if (boot) for (const i of ELIG) {
    const m = M[i], onBoot = Math.sign(m.x - ballX) === Math.sign(bootSide)
    m.rname = m.role === 'rb' ? 'flat' : onBoot ? (m.role === 'te' ? 'flat' : 'corner') : 'cross'
    if (m.role === 'rb') m.bootFlat = true
  }
  if (plan === 'hail') for (const i of ELIG) M[i].rname = M[i].role === 'rb' ? null : 'hail'
  if (plan === 'screen') for (const i of ELIG) M[i].rname = M[i].role === 'rb' ? 'screen' : M[i].role === 'te' ? null : 'go'
  if (plan === 'flea' || plan === 'wrpass') for (const i of ELIG) M[i].rname = M[i].role === 'rb' ? null : M[i].role === 'te' ? 'seam' : Math.abs(M[i].x - ballX) > 12 ? (r() < 0.6 ? 'go' : 'post') : 'post'
  // an RPO: the slot (or tight end) to the call's side runs the slant behind the conflict defender
  let rpoMan = -1
  if (plan === 'rpo') {
    const cand = ELIG.filter(i => M[i].role !== 'rb' && Math.sign(M[i].x - ballX) === S).sort((a, b) => Math.abs(M[a].x - ballX) - Math.abs(M[b].x - ballX))
    rpoMan = cand[0] ?? ELIG.find(i => M[i].role !== 'rb')
    for (const i of ELIG) M[i].rname = i === rpoMan ? 'slant' : null
  }
  if (isRun || plan === 'sneak') for (const i of ELIG) M[i].rname = null
  // the target the player picked (a man to throw to), or none: the quarterback reads it out
  let forced = -1
  if (o.tid != null) forced = M.findIndex(m => m.side === 'o' && m.f.id === o.tid)
  if (forced < 0 && o.target) forced = M.findIndex(m => m.side === 'o' && m.name && m.name === o.target)
  if (forced >= 0 && !M[forced].rname) forced = -1
  if (plan !== 'pass') forced = -1

  // lay the routes on the field
  for (const i of ELIG) {
    const m = M[i]
    if (!m.rname) continue
    if (m.rname === 'hail') {
      const k = ELIG.indexOf(i)
      m.wps = [{ x: m.x, y: m.y }, { x: clip(m.x + (MID - m.x) * 0.55, 6, W - 6), y: fy(12) }, { x: clip(MID + (k - 1.5) * 3.2, 8, W - 8), y: goalY + dir * 3.5 }]
    } else {
      // (a bootleg's crosser and the back's flat run toward the boot side; everyone else the way his route goes)
      let inward = inwardOf(m.f, ballX)
      if (boot && m.rname === 'cross') inward = Math.sign(bootSide)
      if (boot && m.bootFlat) inward = -Math.sign(bootSide)
      m.wps = routePts(m.rname, m.x, m.y, dir, inward, null, m.f.jit)
      if (m.role === 'rb') m.rel = SNAP + (pa || boot ? 0.75 : 0.35)
    }
    // the route's way past its last point: on through (an out bends up the sideline), or none for one that sits down
    const a = m.wps[m.wps.length - 2], b = m.wps[m.wps.length - 1]
    const L = hyp(b.x - a.x, b.y - a.y) || 1
    m.ext = SETTLE.has(m.rname) ? null : { ux: (b.x - a.x) / L, uy: (b.y - a.y) / L }
  }

  // ── the defense's call: the coverage behind it and who comes ──
  let cov
  if (plan === 'hail') cov = 'prevent'
  else if (def === 'blitz') cov = r() < 0.3 ? 'c0' : 'c1'
  else if (def === 'load') cov = r() < 0.55 ? 'c3' : 'c1'
  else { const u = r(); cov = u < 0.42 ? 'c3' : u < 0.74 ? 'c2' : 'c4' }
  const rush = new Set(DL)
  const safeties = SS.slice().sort((a, b) => fwd(M[b]) - fwd(M[a]))
  const man = new Map(), zone = new Map()
  let fs = -1
  const routeRunners = ELIG.filter(i => M[i].rname)
  if (cov === 'c0' || cov === 'c1') {
    const lbs = LB.slice().sort((a, b) => Math.abs(M[a].x - ballX) - Math.abs(M[b].x - ballX))
    if (cov === 'c0') { lbs.slice(0, 2).forEach(i => rush.add(i)) } else { rush.add(lbs[0]); fs = safeties[0] }
    if (def === 'blitz' && cov === 'c1' && NB.length && r() < 0.35) { rush.add(NB[0]) }
    const pool = DEF.filter(i => !rush.has(i) && i !== fs)
    const recs = ELIG.slice().sort((a, b) => Math.abs(M[b].x - ballX) - Math.abs(M[a].x - ballX))
    const pen = (d, rc) => { const rd = M[d].role, rr = M[rc].role; return rr === 'wr' ? (rd === 'cb' ? 0 : rd === 'nb' ? 1 : rd === 's' ? 5 : 10) : rr === 'te' ? (rd === 's' ? 0 : rd === 'lb' ? 2 : 3) : (rd === 'lb' ? 0 : rd === 's' ? 3 : 6) }
    for (const rc of recs) {
      let best = -1, bc = Infinity
      for (const d of pool) { if ([...man.values()].includes(d) || man.has(d)) continue; const c = hyp(M[d].x - M[rc].x, (M[d].y - M[rc].y) * 0.5) + pen(d, rc) * 2.2; if (c < bc) { bc = c; best = d } }
      if (best >= 0) man.set(best, rc)
    }
    // anyone left: a robber in the middle, or more pressure on a zero
    for (const d of pool) if (!man.has(d)) { if (cov === 'c0') rush.add(d); else zone.set(d, { lx: ballX, ld: 9, rad: 9, under: true }) }
    if (fs >= 0) zone.set(fs, { deep: true, x0: 0, x1: W, lx: MID, ld: 14 })
  } else if (cov === 'prevent') {
    const back = DEF.filter(i => !rush.has(i)).sort((a, b) => M[a].x - M[b].x)
    back.forEach((d, k) => zone.set(d, { deep: true, x0: (k / back.length) * W - 4, x1: ((k + 1) / back.length) * W + 4, lx: ((k + 0.5) / back.length) * W, ld: Math.max(10, yl - 6 + (k % 2) * 4) }))
  } else {
    const cbs = CB.slice().sort((a, b) => M[a].x - M[b].x), sf = SS.slice().sort((a, b) => M[a].x - M[b].x)
    const deep = []
    if (cov === 'c3') {
      zone.set(cbs[0], { deep: true, x0: 0, x1: W / 3 + 2, lx: W / 6 + 2, ld: 12 }); zone.set(cbs[cbs.length - 1], { deep: true, x0: (2 * W) / 3 - 2, x1: W, lx: (5 * W) / 6 - 2, ld: 12 })
      const mid = safeties[0]; zone.set(mid, { deep: true, x0: W / 3 - 3, x1: (2 * W) / 3 + 3, lx: MID, ld: 14 })
      deep.push(...cbs, mid)
    } else if (cov === 'c2') {
      zone.set(sf[0], { deep: true, x0: 0, x1: MID + 2, lx: W * 0.27, ld: 14 }); zone.set(sf[1], { deep: true, x0: MID - 2, x1: W, lx: W * 0.73, ld: 14 })
      zone.set(cbs[0], { lx: 8, ld: 5, rad: 8, under: true, flat: true }); zone.set(cbs[cbs.length - 1], { lx: W - 8, ld: 5, rad: 8, under: true, flat: true })
      deep.push(...sf, ...cbs)
    } else {
      const four = [...cbs, ...sf].sort((a, b) => M[a].x - M[b].x)
      four.forEach((d, k) => zone.set(d, { deep: true, x0: (k * W) / 4 - 2, x1: ((k + 1) * W) / 4 + 2, lx: ((k + 0.5) * W) / 4, ld: M[d].role === 'cb' ? 10 : 12 }))
      deep.push(...four)
    }
    const under = DEF.filter(i => !rush.has(i) && !deep.includes(i)).sort((a, b) => M[a].x - M[b].x)
    const Z = {
      flatL: { lx: 9, ld: 6, rad: 8 }, flatR: { lx: W - 9, ld: 6, rad: 8 }, curlL: { lx: 16, ld: 10, rad: 7 }, curlR: { lx: W - 16, ld: 10, rad: 7 },
      cfL: { lx: 13, ld: 8, rad: 9 }, cfR: { lx: W - 13, ld: 8, rad: 9 }, hookL: { lx: ballX - 4.5, ld: 9, rad: 7 }, hookR: { lx: ballX + 4.5, ld: 9, rad: 7 }, hookM: { lx: ballX, ld: 9, rad: 8 },
    }
    const sets = cov === 'c2' ? { 1: ['hookM'], 2: ['hookL', 'hookR'], 3: ['curlL', 'hookM', 'curlR'], 4: ['curlL', 'hookL', 'hookR', 'curlR'] }
      : { 1: ['hookM'], 2: ['cfL', 'cfR'], 3: ['cfL', 'hookM', 'cfR'], 4: ['cfL', 'hookL', 'hookR', 'cfR'], 5: ['flatL', 'curlL', 'hookM', 'curlR', 'flatR'], 6: ['flatL', 'curlL', 'hookL', 'hookR', 'curlR', 'flatR'] }
    const keys = sets[Math.min(6, under.length)] ?? []
    under.forEach((d, k) => { const z = Z[keys[k]] ?? Z.hookM; zone.set(d, { ...z, under: true, flat: /flat|cf/.test(keys[k] ?? '') }) })
  }
  // how quickly each defender sees run (the box first) and how hard he bites on a fake
  for (const d of DEF) {
    const m = M[d]
    const box = m.role === 'lb' || (m.role === 's' && fwd(m) < 9) || m.role === 'nb'
    m.runRead = SNAP + (box ? (def === 'load' ? 0.42 : def === 'soft' ? 0.62 : 0.5) : m.role === 's' ? 0.75 : 0.65) - 0.1 * m.rt
    m.react = clip(0.3 - 0.12 * m.rt, 0.16, 0.42)
  }

  // ── blocking ──
  const eng = []
  const engOf = new Map()
  const engage = (oi, di, kind, push = 0) => {
    if (M[oi].eng || M[di].eng) return
    const e = { o: oi, d: di, kind, t0: tNow, lev: push, clock: -Math.log(1 - r() * 0.999), nx: M[di].x - M[oi].x, ny: M[di].y - M[oi].y }
    const L = hyp(e.nx, e.ny) || 1; e.nx /= L; e.ny /= L
    M[oi].eng = e; M[di].eng = e
    eng.push(e); if (globalThis.__LVDBG) console.log("engage", tNow.toFixed(2), M[oi].role + oi, M[di].role + di, kind, push.toFixed(2))
  }
  const release = (e, stunO = 0) => { if (globalThis.__LVDBG) console.log("release", tNow.toFixed(2), e.o, e.d)
    M[e.o].eng = null; M[e.d].eng = null
    if (stunO) M[e.o].stun = tNow + stunO
    M[e.o].lastShed = M[e.d].lastShed = tNow
    const k = eng.indexOf(e); if (k >= 0) eng.splice(k, 1)
  }
  // assignments: who each blocker is after
  const blockOf = new Map()
  const passPro = () => {
    const rushers = [...rush].sort((a, b) => M[a].x - M[b].x)
    const ol = OL.slice().sort((a, b) => M[a].x - M[b].x)
    const taken = new Set()
    // each lineman the rusher in front of him, then the spare one the nearest man left (a double on a four-man rush)
    for (const b of ol) {
      let best = -1, bd = 4.2
      for (const d of rushers) { if (taken.has(d) || M[d].role !== 'dl') continue; const dd = Math.abs(M[d].x - M[b].x); if (dd < bd) { bd = dd; best = d } }
      if (best >= 0) { blockOf.set(b, best); taken.add(best) }
    }
    for (const b of ol) {
      if (blockOf.has(b)) continue
      let best = -1, bd = 9
      for (const d of rushers) { if (taken.has(d)) continue; const dd = hyp(M[d].x - M[b].x, M[d].y - M[b].y); if (dd < bd) { bd = dd; best = d } }
      if (best >= 0) { blockOf.set(b, best); taken.add(best) } else {
        // the double: help on the nearest
        let h = -1, hd = 5; for (const d of rushers) { const dd = Math.abs(M[d].x - M[b].x); if (dd < hd) { hd = dd; h = d } }
        if (h >= 0) blockOf.set(b, { help: h })
      }
    }
    // the back (and a tight end on a seven-man rush): the man coming free, or out into his route
    const free = rushers.filter(d => !taken.has(d))
    if (free.length && RB >= 0 && plan !== 'screen') {
      const d = free.sort((a, b) => hyp(M[a].x - qbm.x, M[a].y - qbm.y) - hyp(M[b].x - qbm.x, M[b].y - qbm.y))[0]
      if (forced !== RB) { blockOf.set(RB, d); taken.add(d); M[RB].rname = null; M[RB].job = 'pp' }
    }
  }
  const runBlock = () => {
    const lane = laneX
    const ol = OL.slice().sort((a, b) => (M[b].x - M[a].x) * S)      // play side first
    const box = [...DL, ...LB, ...NB, ...SS.filter(i => fwd(M[i]) < 8)].filter(i => i >= 0)
    const taken = new Set()
    const pullG = runCls === 'tackle' ? ol[3] : -1                    // power: the backside guard pulls
    for (const b of ol) {
      if (b === pullG) continue
      let best = -1, bc = Infinity
      for (const d of DL) {
        if (taken.has(d)) continue
        const off = (M[d].x - M[b].x) * S
        // zone and toss: the man on or outside his play-side shoulder; power: the down block, the man inside him
        const ok = runCls === 'tackle' ? off > -3.4 && off < 1.2 : runCls === 'middle' ? Math.abs(off) < 2 : off > -1.4 && off < 3.6
        if (!ok) continue
        const c = Math.abs(off - (runCls === 'tackle' ? -1 : 0.8))
        if (c < bc) { bc = c; best = d }
      }
      if (best >= 0) { blockOf.set(b, best); taken.add(best); continue }
      // uncovered: climb to the second level
      let lb = -1, ld = 9
      for (const d of box) { if (taken.has(d) || M[d].role === 'dl') continue; const dd = Math.abs(M[d].x - (M[b].x + S * 1.2)); if (dd < ld) { ld = dd; lb = d } }
      if (lb >= 0) { blockOf.set(b, { climb: lb, at: SNAP + 0.3 }); taken.add(lb) }
    }
    if (pullG >= 0) {
      // the kick-out: the end man on the play side
      const edge = DL.filter(d => !taken.has(d)).sort((a, b) => (M[b].x - M[a].x) * S)[0] ?? box.filter(d => !taken.has(d)).sort((a, b) => Math.abs(M[a].x - lane) - Math.abs(M[b].x - lane))[0]
      if (edge != null) { blockOf.set(pullG, { pull: edge }); taken.add(edge) }
    }
    // tight ends and receivers: the edge and the men over them (stalk blocks)
    for (const i of ELIG) {
      const m = M[i]
      if (i === RB || i === carrierPlan) continue
      let best = -1, bd = 12
      for (const d of DEF) { if (taken.has(d) || rush.has(d) && M[d].role === 'dl' && m.role !== 'te') continue; const dd = hyp(M[d].x - m.x, M[d].y - m.y); if (dd < bd) { bd = dd; best = d } }
      if (best >= 0) { blockOf.set(i, { stalk: best }); taken.add(best) }
      m.job = 'stalk'
    }
  }

  // ── the ball ──
  const ball = { st: 'held', h: -1, x: ballX, y: losY, z: 0, t0: 0, t1: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, tgt: -1, by: -1 }
  // snap (the ball flies back to the quarterback, or to the back on a direct snap)
  const snapTo = plan === 'direct' ? RB : QB
  const toss = (from, to, dur, zArc = 0.6) => { const a = from >= 0 ? M[from] : { x: ballX, y: losY }, b = M[to]; ball.st = 'air'; ball.kind = 'toss'; ball.x0 = a.x; ball.y0 = a.y; ball.z0 = 1.2; ball.t0 = tNow; ball.t1 = tNow + dur; ball.to = to; ball.x1 = b.x + b.vx * dur; ball.y1 = b.y + b.vy * dur; ball.z1 = 1.2; ball.arc = zArc; ball.x = ball.x0; ball.y = ball.y0; ball.z = ball.z0 }

  // ── the run's design ──
  const laneW = { outside: 9, tackle: 4.6, inside: 1.8, middle: 0.6, qb: 3, sneak: 0 }
  const laneX = plan === 'reverse' ? clip(ballX - S * 12, 3, W - 3) : clip(ballX + S * (laneW[runCls] ?? 1.8), 2, W - 2)
  let carrierPlan = -1       // the man the design gives it to
  if (plan === 'run') carrierPlan = runCls === 'qb' ? QB : RB >= 0 ? RB : QB
  if (plan === 'direct') carrierPlan = RB >= 0 ? RB : QB
  if (plan === 'reverse') carrierPlan = ELIG.filter(i => M[i].role === 'wr').sort((a, b) => (M[b].x - M[a].x) * S)[0] ?? RB
  if (plan === 'rpo') carrierPlan = RB

  // ── state through the snap ──
  let tNow = 0
  let carrier = -1, tackler = -1, whistle = -1, outcome = null
  const res = { kind: 'pass', y: 0, comp: false, oob: false, fum: false }
  let tag = null
  let qbState = 'drop', readOrder = [], readK = 0, readT0 = 0, readNoise = 0, readBlind = false, windup = null, thrownAt = -1, throwPress = false
  let scrambleSide = 0, everEscaped = false, rpoPull = null, handedOff = false, pressT = 9
  let passer = QB, everCrossed = false
  const designedRun = () => isRun || plan === 'sneak' || (plan === 'rpo' && rpoPull === false)
  let catchSpot = null
  let runAction = isRun || plan === 'rpo' || plan === 'flea' || pa || boot   // the defense sees run first
  const fakeEnd = pa || boot ? SNAP + 0.75 : plan === 'flea' ? SNAP + 1.0 : 0
  // the quarterback's drop: how deep, when
  const fDepth = forced >= 0 ? DEPTH[M[forced].rname] ?? 6 : Math.max(...routeRunners.map(i => DEPTH[M[i].rname] ?? 6), 0)
  const dropTo = plan === 'screen' ? -8.5 : plan === 'hail' ? -9 : fDepth >= 15 ? -8.2 : fDepth >= 9 ? -7.4 : -6.3
  const setAt = SNAP + (plan === 'screen' ? 1.0 : fDepth >= 15 ? 1.1 : fDepth >= 9 ? 0.85 : 0.55) + (pa ? 0.55 : 0)
  // the progression, high to low, the checkdown last (a bootleg: his side of the field, then the crosser coming back)
  const progression = () => {
    let o2 = routeRunners.filter(i => M[i].rname && M[i].job !== 'pp')
    if (boot) o2 = o2.sort((a, b) => (Math.sign(M[b].x - ballX) === Math.sign(bootSide)) - (Math.sign(M[a].x - ballX) === Math.sign(bootSide)) || DEPTH[M[a].rname] - DEPTH[M[b].rname])
    else o2 = o2.sort((a, b) => (M[a].role === 'rb') - (M[b].role === 'rb') || DEPTH[M[b].rname] - DEPTH[M[a].rname])
    return o2
  }

  // ── helpers ──
  const tooFar = q.reach ?? 52
  const vBall = d => (plan === 'hail' ? 15.5 + 2 * Q.arm : (17.8 + 3.2 * Q.arm) * (d < 12 ? 1 : d < 25 ? 0.93 : 0.84))
  // where a route runner will be in tau seconds if he keeps on his route
  const predict = (j, tau) => {
    const m = M[j]
    if (!m.wps || carrier === j) return { x: m.x + m.vx * tau, y: m.y + m.vy * tau }
    // his speed as he'll build it back up (out of a break he's slower than his top)
    const v0 = hyp(m.vx, m.vy), vm = m.top * 0.93, a = m.acc * 0.7
    const tu = Math.max(0, (vm - v0) / a)
    let left = (tu >= tau ? v0 * tau + 0.5 * a * tau * tau : (vm * vm - v0 * v0) / (2 * a) + vm * (tau - tu)) * (tNow < m.rel ? 0 : 1)
    let px = m.x, py = m.y
    for (let k = m.wp; k < m.wps.length && left > 0; k++) {
      const p = m.wps[k], d = hyp(p.x - px, p.y - py)
      if (d >= left) return { x: px + (p.x - px) * left / d, y: py + (p.y - py) * left / d }
      left -= d; px = p.x; py = p.y
    }
    if (m.ext && left > 0) return { x: clip(px + m.ext.ux * left, 1, W - 1), y: py + m.ext.uy * left }
    return { x: px, y: py }
  }
  // the window the quarterback sees on a man right now: seconds to spare before the nearest defender can get to the
  // ball (the throwing lane checked for underneath men unless he's blind to it), and where he'd put it
  const windowOf = (j, blind = false, from = M[passer]) => {
    let aim = predict(j, 0.8), Tf = 0.8, d = 0
    for (let k = 0; k < 3; k++) { d = hyp(aim.x - from.x, aim.y - from.y); Tf = d / vBall(d) + 0.15; aim = predict(j, Tf) }
    aim = { x: clip(aim.x, 0.6, W - 0.6), y: aim.y }
    d = hyp(aim.x - from.x, aim.y - from.y)
    let m = 9
    for (const k of DEF) {
      const dm = M[k]
      if (dm.eng || (rush.has(k) && fwd(dm) < 1.5)) continue
      const dd = Math.max(0, hyp(dm.x - aim.x, dm.y - aim.y) - 1.0)
      const tk = dm.react + dd / (dm.top * 0.95) + (dm.stun > tNow ? dm.stun - tNow : 0)
      m = Math.min(m, tk - Tf)
      if (!blind && fwd(dm) > 0.5) {
        // under the throw: the nearest point of its path, and the ball's height there
        const ux = aim.x - from.x, uy = aim.y - from.y, L2 = ux * ux + uy * uy || 1
        const s = clip(((dm.x - from.x) * ux + (dm.y - from.y) * uy) / L2, 0.05, 0.92)
        const px = from.x + ux * s, py = from.y + uy * s
        const tS = Tf * s, z = 2 + (1.5 - 2) * s + (G / 2) * tS * (Tf - tS)
        if (z < 3.1) { const ld = Math.max(0, hyp(dm.x - px, dm.y - py) - 0.8); m = Math.min(m, dm.react * 0.7 + ld / dm.top - tS + 0.15) }
      }
    }
    if (d > tooFar) m = -9
    return { m, aim, Tf, d }
  }
  const nearestFree = (p, pool, exclude = -1) => { let b = -1, bd = Infinity; for (const k of pool) { if (k === exclude) continue; const m = M[k]; if (m.eng || m.dn > tNow) continue; const d = hyp(m.x - p.x, m.y - p.y); if (d < bd) { bd = d; b = k } } return { i: b, d: bd } }
  const ready = j => M[j].ran >= (READY[M[j].rname] ?? 6) - 0.2
  // the throw: release, the spot it comes down (aim plus his error), the arc
  const throwBall = (j, kind = 'pass') => {
    const p = M[passer]
    const w = windowOf(j, true, p)
    const moving = hyp(p.vx, p.vy) > 2.2
    const pressure = pressT < 0.6
    const acc = passer === QB ? Q.acc : -0.5
    let sig = (0.24 + 0.016 * w.d) * (1 - 0.3 * acc) * (1 + (pressure ? 0.7 : 0) + (moving ? 0.35 : 0)) * (kind === 'duck' ? 2.4 : 1)
    if (plan === 'hail') sig = 2.2
    // a contested deep ball goes away from the man on him (the back shoulder, the sideline)
    let ax = w.aim.x, ay = w.aim.y
    const cov2 = nearestFree(w.aim, DEF)
    if (cov2.i >= 0 && cov2.d < 3 && w.d > 15) { const dm = M[cov2.i]; const ux = (ax - dm.x) / (cov2.d || 1), uy = (ay - dm.y) / (cov2.d || 1); ax += ux * 0.7; ay += uy * 0.4 }
    const ux = (ax - p.x) / (w.d || 1), uy = (ay - p.y) / (w.d || 1)
    const ea = gs() * sig, ec = gs() * sig * 0.75
    let lx = ax + ux * ea - uy * ec, ly = ay + uy * ea + ux * ec
    // past his range: it dies short
    const dd = hyp(lx - p.x, ly - p.y)
    if (dd > tooFar) { lx = p.x + (lx - p.x) * tooFar / dd; ly = p.y + (ly - p.y) * tooFar / dd }
    const D = hyp(lx - p.x, ly - p.y)
    const Tf = D / vBall(D)
    Object.assign(ball, { st: 'air', kind: 'pass', x0: p.x + ux * 0.4, y0: p.y + uy * 0.4, z0: 2.1, x1: lx, y1: ly, z1: 1.4, t0: tNow, t1: tNow + Tf, tgt: j, tried: new Set(), arc: 1 }); ball.x = ball.x0; ball.y = ball.y0; ball.z = ball.z0
    thrownAt = tNow; throwPress = pressure
    if (globalThis.__LVDBG) console.log('throw', tNow.toFixed(2), 'to', j, M[j].rname, 'at', M[j].x.toFixed(1), fwd(M[j]).toFixed(1), 'aim', w.aim.x.toFixed(1), fwd(w.aim).toFixed(1), 'land', lx.toFixed(1), fwd({ y: ly }).toFixed(1), 'Tf', Tf.toFixed(2), 'sig', sig.toFixed(2), 'win', w.m.toFixed(2))
    catchSpot = { x: lx, y: ly }
    qbState = 'thrown'
    M[j].ballAim = { x: lx, y: ly, t: tNow + Tf }
  }
  const throwAway = () => {
    const p = M[passer], side = p.x < MID ? -1 : 1
    const lx = side < 0 ? -3 : W + 3, ly = p.y + dir * (6 + r() * 8)
    const D = hyp(lx - p.x, ly - p.y), Tf = D / 19
    Object.assign(ball, { st: 'air', kind: 'away', x0: p.x, y0: p.y, z0: 2.1, x1: lx, y1: ly, z1: 0.8, t0: tNow, t1: tNow + Tf, tgt: -1, tried: new Set(), arc: 1 }); ball.x = ball.x0; ball.y = ball.y0; ball.z = ball.z0
    thrownAt = tNow; qbState = 'thrown'
    res.away = true
  }
  const blowDead = (why, t = tNow) => { if (whistle < 0) { whistle = t; outcome = why } }

  // ── set the blocks up ──
  if (isRun || plan === 'rpo') runBlock()
  else if (plan !== 'sneak') passPro()
  if (globalThis.__LVDBG) console.log('blocks', JSON.stringify([...blockOf]))
  for (const b of OL) M[b].job = isRun || plan === 'rpo' ? 'rb' : 'pp'
  for (const i of ELIG) if (M[i].rname && M[i].job !== 'pp') M[i].job = 'route'
  for (const d of DEF) M[d].job = rush.has(d) ? 'rush' : man.has(d) ? 'man' : zone.has(d) ? 'zone' : 'zone'
  for (const d of DEF) if (!zone.has(d) && !man.has(d) && !rush.has(d)) zone.set(d, { lx: M[d].x, ld: 8, rad: 8, under: true })
  qbm.job = 'qb'
  readOrder = progression()

  // the pile on a sneak: how far the push goes, from the fronts' fight and his size
  let pile = null
  if (plan === 'sneak') {
    const inside = OL.slice().sort((a, b) => Math.abs(M[a].x - ballX) - Math.abs(M[b].x - ballX)).slice(0, 3)
    let lev = 0
    for (const b of inside) { const d = nearestFree(M[b], DL).i; lev += 0.3 * (M[b].rt - (d >= 0 ? M[d].rt : 0)) + gs() * 0.45 }
    const surge = lev / 3 + 0.3 * Q.sz + 0.08 * Q.legs + (def === 'load' ? -0.18 : def === 'soft' ? 0.1 : 0) + 0.42 - 0.22 * Math.max(0, (o.ytg ?? 1) - 1)
    pile = { gain: clip(0.6 + 1.5 * surge + gs() * 0.35, -1.2, 4.2) }
    if (r() < 0.04) pile.gain += 3 + r() * 6
  }

  // ── a man's move toward where he wants to be, at a human's speed and turn ──
  const move = (m) => {
    const t = tNow
    let tx = m.tx, ty = m.ty
    let want = m.spd
    if (m.stun > t) want = Math.min(want, m.dn > t ? 0.4 : 2.2)
    const dx = tx - m.x, dy = ty - m.y, d = hyp(dx, dy)
    if (m.arrive) want = Math.min(want, Math.sqrt(2 * m.acc * 0.8 * Math.max(0, d - 0.05)))
    if (d < 0.04) want = 0
    // a backpedal is slower than a sprint: the defensive back who must go has to open up and run
    const ang = Math.atan2(dy, dx)
    if (m.bp && m.look && want > 0.5) {
      const la = Math.atan2(m.look.y - m.y, m.look.x - m.x)
      if (Math.abs(wrapA(ang - la)) > 1.9) { if (!m.open && (want > m.top * 0.7 && d > 3)) m.open = true; if (!m.open) want = Math.min(want, m.top * 0.6) } else m.open = false
    }
    const wx = d ? (dx / d) * want : 0, wy = d ? (dy / d) * want : 0
    let ax = (wx - m.vx) / DT, ay = (wy - m.vy) / DT
    const sp = hyp(m.vx, m.vy)
    const amax = m.acc * (want < sp - 0.3 ? 1.5 : 1)
    const al = hyp(ax, ay)
    if (al > amax) { ax *= amax / al; ay *= amax / al }
    m.vx += ax * DT; m.vy += ay * DT
    const v2 = hyp(m.vx, m.vy), cap = m.top * (m.stun > t ? 0.5 : 1)
    if (v2 > cap) { m.vx *= cap / v2; m.vy *= cap / v2 }
    m.x += m.vx * DT; m.y += m.vy * DT
    m.x = clip(m.x, -3, W + 3)
  }
  const face = m => {
    const sp = hyp(m.vx, m.vy)
    let want = null
    if (m.dn > tNow) return
    const la = m.look ? Math.atan2(m.look.y - m.y, m.look.x - m.x) : null
    const va = Math.atan2(m.vy, m.vx)
    if (la != null && (m.faceLook || sp < 1.6 || (m.bp && !m.open && Math.abs(wrapA(va - la)) > 1.9))) want = la
    else if (sp > 0.6) {
      want = va
      // a man shuffling sideways while he watches (a lineman, a backer reading) keeps his eyes
      if (la != null && m.shuffle && Math.abs(wrapA(va - la)) < 2.2 && sp < m.top * 0.55) want = la
    } else if (la != null) want = la
    if (want == null) return
    const da = wrapA(want - m.a), rate = (sp < 2 ? 11 : 8) * DT
    m.a = wrapA(m.a + clip(da, -rate, rate))
  }
  // the man going to a spot: hard, through it, or settling into it
  const go = (m, x, y, spd = m.top, arrive = true) => { m.tx = x; m.ty = y; m.spd = spd; m.arrive = arrive }

  // ── the ball carrier: daylight, the sideline when he wants it, never through a man ──
  let laneT = 0
  const runner = (c, gdir) => {
    const m = M[c]
    if (tNow - laneT < 0.099 && m.hd != null) { go(m, m.x + m.hd.x * 6, m.y + m.hd.y * 6, m.top * (designedRun() ? 0.9 : 0.82), false); return }
    laneT = tNow
    const opp = m.side === 'o' ? DEF : OFF
    const behindLos = m.side === 'o' && fwd(m) < -0.5
    const designed = isRun && behindLos && c === carrier && tNow < SNAP + 2.2
    let best = -Infinity, bh = null
    const tau = 0.65
    const H = behindLos ? [-1.75, -1.4, -1.1, -0.8, -0.55, -0.3, -0.1, 0.1, 0.3, 0.55, 0.8, 1.1, 1.4, 1.75] : [-1.5, -1.2, -0.95, -0.7, -0.45, -0.22, 0, 0.22, 0.45, 0.7, 0.95, 1.2, 1.5]
    const sl = m.x < MID ? m.x : W - m.x, slDir = m.x < MID ? -1 : 1
    for (const h of H) {
      const ux = Math.sin(h) * (gdir > 0 ? 1 : -1) * 1, uy = Math.cos(h) * gdir
      const v = m.top * 0.95
      const px = m.x + ux * v * tau, py = m.y + uy * v * tau
      let sc = (py - m.y) * gdir
      let danger = 0
      for (const k of opp) {
        const dm = M[k]
        if (dm.dn > tNow) continue
        const dd = hyp(dm.x - px, dm.y - py)
        if (dm.eng) { if (dd < 0.9) danger += 0.8; continue }
        const tk = Math.max(0, dd - 1.0) / dm.top + (dm.stun > tNow ? dm.stun - tNow : 0)
        const mg = tk - tau
        if (mg < 0.4) danger += (0.4 - mg) * (mg < 0 ? 7 : 4)
        // a body right in the way
        const d0 = hyp(dm.x - m.x, dm.y - m.y)
        if (d0 < 3 && !dm.eng) { const along = ((dm.x - m.x) * ux + (dm.y - m.y) * uy) / (d0 || 1); if (along > 0.6) danger += (3 - d0) * along * 1.4 }
      }
      // his own blockers' backs: a wall to run behind, not through
      for (const k of (m.side === 'o' ? OFF : DEF)) { if (k === c) continue; const om = M[k]; const dd = hyp(om.x - px, om.y - py); if (dd < 0.7) danger += (0.7 - dd) }
      // momentum: a cut costs him, so he keeps his line unless it's worth changing
      const vs = hyp(m.vx, m.vy); if (vs > 1) sc += 0.9 * (ux * m.vx + uy * m.vy) / vs
      if (behindLos) sc = sc * 2.2 - danger * 0.8; else sc -= danger * 1.15
      if (px < 0.6 || px > W - 0.6) sc += oobWant ? 2 : -5
      if (oobWant && !designed) sc += (slDir * ux) * 2.2 + (sl < 6 ? 1 : 0)
      if (designed) sc -= Math.abs(px - laneX) * (fwd(m) < -2 ? 0.55 : 0.3)
      if (m.role === 'qb' && everEscaped && fwd(m) < 0) sc += 0.5 * Math.abs(ux)
      if (sc > best) { best = sc; bh = { x: ux, y: uy } }
    }
    m.hd = bh
    go(m, m.x + bh.x * 6, m.y + bh.y * 6, m.top * (designedRun() ? 0.9 : 0.82), false)
  }

  // ── each man's job a frame ──
  const think = () => {
    const t = tNow
    const live = whistle < 0
    const cpos = carrier >= 0 ? M[carrier] : null
    const ballOwnerSide = carrier >= 0 ? M[carrier].side : 'o'
    const rec = ball.st === 'air' && ball.kind === 'pass'
    for (const m of M) {
      m.look = null; m.faceLook = false; m.bp = false; m.shuffle = false
      if (!live) {
        if (m.fall) { go(m, m.fall.x, m.fall.y, 4.5); continue }
        if (m.i === tackler && cpos?.fall) { go(m, cpos.fall.x, cpos.fall.y - (cpos.side === 'o' ? dir : -dir) * 0.6, 4.5); continue }
        go(m, m.x + m.vx * 0.25, m.y + m.vy * 0.25, Math.max(0, hyp(m.vx, m.vy) - 5 * DT)); if (cpos) m.look = cpos; continue
      }
      if (t < SNAP) { go(m, m.x, m.y, 0); m.look = { x: m.x, y: m.y + (m.side === 'o' ? dir : -dir) * 10 }; m.faceLook = true; continue }
      if (m.i === carrier) { runner(m.i, m.side === 'o' ? dir : -dir); continue }
      if (m.eng) { const e = m.eng, other = M[e.o === m.i ? e.d : e.o]; m.look = other; m.faceLook = true; continue }
      // once there's a carrier, the other side chases him and his side blocks for him
      if (cpos) {
        if (m.side !== ballOwnerSide) { if (!designedRun() || t > (m.runRead ?? 0) || rush.has(m.i)) { pursue(m, cpos); continue } }
        else if (!designedRun() || fwd(cpos) > 0.5 || t > SNAP + 1.8) { if (escort(m, cpos)) continue }
      }
      if (m.side === 'o') offense(m); else defense(m)
    }
    void rec
  }
  const pursue = (m, c) => {
    // the angle: the spot where he can meet the carrier if the carrier keeps going (constant-speed intercept),
    // a step inside it; one he can't catch, the spot down the field to cut him off before the goal line
    const rx = c.x - m.x, ry = c.y - m.y, vx = c.vx, vy = c.vy, sp = m.top * (m.stun > tNow ? 0.5 : 1)
    const A = vx * vx + vy * vy - sp * sp, B = 2 * (rx * vx + ry * vy), Cc = rx * rx + ry * ry
    let tau = null
    if (Math.abs(A) < 1e-6) tau = B < 0 ? -Cc / B : null
    else { const disc = B * B - 4 * A * Cc; if (disc >= 0) { const r1 = (-B - Math.sqrt(disc)) / (2 * A), r2 = (-B + Math.sqrt(disc)) / (2 * A); tau = [r1, r2].filter(x => x > 0).sort((a, b) => a - b)[0] ?? null } }
    if (tau == null || tau > 3.5) tau = Math.min(3.5, Math.hypot(rx, ry) / Math.max(1, sp) * 1.6)
    const lead = clip(tau, 0, 3.5)
    let px = c.x + vx * lead, py = c.y + vy * lead
    px = clip(px, -0.5, W + 0.5)
    // a man in front of him comes downhill to meet him (he doesn't wait for him)
    const gd = c.side === 'o' ? dir : -dir
    if ((m.y - c.y) * gd > 0.5) {
      const k = Math.min(0.45, Math.hypot(rx, ry) / (sp + 6)); px = c.x + vx * k; py = c.y + vy * k
      // (a backer or a safety fits his gap at the line; he doesn't run into the backfield after a back who's coming)
      if (designedRun() && m.role !== 'dl' && c.side === 'o' && fwd({ y: py }) < 0.6) py = fy(0.6)
    }
    const near = Math.hypot(rx, ry) < 2.2
    go(m, near ? c.x + vx * 0.12 : px, near ? c.y + vy * 0.12 : py, sp, false)
    m.look = c
  }
  const escort = (m, c) => {
    if (m.role === 'qb' && c.i !== QB) { go(m, m.x + (c.x - m.x) * 0.2, m.y + (c.y - m.y) * 0.1, 3); m.look = c; return true }
    // the nearest defender with a shot at the carrier, from in front of him (no blocks in the back)
    let best = -1, bd = 8
    const gdir = c.side === 'o' ? dir : -dir
    for (const k of (c.side === 'o' ? DEF : OFF)) {
      const dm = M[k]
      if (dm.eng || dm.dn > tNow) continue
      if (hyp(dm.x - c.x, dm.y - c.y) > 11) continue
      const d = hyp(dm.x - m.x, dm.y - m.y)
      const inFront = ((dm.y - m.y) * gdir) > -0.6
      if (d < bd && inFront) { bd = d; best = k }
    }
    if (best < 0) { go(m, c.x + (m.x < c.x ? -3 : 3), c.y + gdir * 4, m.top * 0.85); m.look = c; return true }
    const dm = M[best]
    go(m, dm.x + (c.x - dm.x) * 0.25, dm.y + (c.y - dm.y) * 0.25, m.top, false)
    m.look = dm
    if (bd < 1.15 && m.side === c.side) engage(m.i, best, 'open', 0.2 + 0.2 * (m.rt - dm.rt) + gs() * 0.3)
    return true
  }

  const offense = m => {
    const t = tNow
    if (m.i === QB) return qbMove(m)
    if (m.role === 'ol') {
      const b = blockOf.get(m.i)
      const pass = m.job === 'pp' && !(plan === 'screen' && t > SNAP + 0.95) && !((pa || plan === 'flea') && t < SNAP + 0.5)
      if (plan === 'screen' && t > SNAP + 0.95) {
        // the screen: let them go, then out in front of the back
        const rb = M[RB >= 0 ? RB : QB]
        go(m, rb.x + (m.x - ballX) * 0.4 + S * 2, fy(Math.max(2, fwd(m) + 2)), m.top * 0.9); m.look = rb; return
      }
      if (pass) {
        // the set: kick back to his spot, square to his man
        const d = b != null && typeof b === 'number' ? M[b] : b?.help != null ? M[b.help] : null
        const setY = fy(Math.max(-2.3, -0.8 - (t - SNAP) * 1.6))
        if (d) { go(m, m.f.x0 + (d.x - m.f.x0) * 0.5, Math.abs(fwd(d) - fwd(m)) < 1.4 ? m.y : setY, 4.5); m.look = d; m.faceLook = true; if (typeof b === 'number' && hyp(d.x - m.x, d.y - m.y) < 1.5 && !d.eng && !(d.lastShed > t - 0.8)) engage(m.i, b, 'pass', 0) }
        else { go(m, m.f.x0, setY, 4); m.look = { x: m.x, y: m.y + dir * 5 } }
        return
      }
      // run blocking (and a play-action's first steps): fire off at his man
      const tg = b == null ? null : typeof b === 'number' ? b : b.climb ?? b.pull ?? b.help ?? null
      if (tg == null) { go(m, m.x + S * 1.5, fy(1.5), m.top * 0.7); m.look = { x: m.x + S * 3, y: fy(3) }; return }
      const d = M[tg]
      if (b?.climb != null && t < b.at) { go(m, m.x + S * 1, fy(0.6), 3); m.look = d; return }
      if (b?.pull != null && t < SNAP + 0.7) { go(m, laneX - S * 2, fy(-1.4), m.top); return }
      go(m, d.x - S * 0.35 + d.vx * 0.15, d.y - dir * 0.4 + d.vy * 0.15, m.top, false); m.look = d
      if (hyp(d.x - m.x, d.y - m.y) < 1.55 && !d.eng && !(d.lastShed > t - 0.8)) engage(m.i, tg, pa && !isRun ? 'pass' : 'run', 0.4 + 0.25 * (m.rt - d.rt) + gs() * 0.35 + (def === 'load' ? -0.18 : def === 'soft' ? 0.15 : def === 'blitz' ? -0.05 : 0) + (b?.pull != null ? 0.15 : 0))
      return
    }
    // the back: the mesh, the fake, his protection, his route
    if (m.i === RB && (isRun || plan === 'rpo' || plan === 'flea' || pa || boot) && !ballIs(RB) && t < SNAP + 1.0 && carrier !== RB) {
      if (plan === 'run' && runCls === 'outside') { go(m, ballX + S * 7, fy(-5.2), m.top); m.look = qbm; return }
      const mesh = { x: qbm.f.x0 + S * 0.8, y: fy(-3.7) }
      if (plan === 'reverse' && handedOff) { go(m, m.x + S * 4, fy(-1), m.top * 0.8); return }
      if (!m.meshed && hyp(mesh.x - m.x, mesh.y - m.y) > 0.8) { go(m, mesh.x, mesh.y, m.top, false); m.look = { x: laneX, y: fy(1) }; m.faceLook = true; return }
      m.meshed = true
      // the fake carried out: into the line
      if (!isRun && plan !== 'rpo') { go(m, laneX, fy(0.3), m.top * 0.75); return }
      go(m, laneX, fy(0), m.top); return
    }
    if (m.job === 'pp' || (m.role === 'te' && !m.rname)) {
      const d = blockOf.get(m.i)
      const tg = typeof d === 'number' ? M[d] : nearestFree(m, [...rush]).i >= 0 ? M[nearestFree(m, [...rush]).i] : null
      if (tg && hyp(tg.x - qbm.x, tg.y - qbm.y) < 12) {
        go(m, tg.x + (qbm.x - tg.x) * 0.3, tg.y + (qbm.y - tg.y) * 0.3, m.top * 0.9); m.look = tg; m.faceLook = hyp(tg.x - m.x, tg.y - m.y) < 4
        if (hyp(tg.x - m.x, tg.y - m.y) < 1.45 && !tg.eng && !(tg.lastShed > t - 0.8)) engage(m.i, tg.i, 'pass', 0)
      } else { go(m, qbm.x + (m.x < qbm.x ? -1.5 : 1.5), fy(fwd(qbm) + 1.5), 3); m.look = { x: m.x, y: m.y + dir * 5 } }
      return
    }
    if (m.job === 'stalk') {
      const b = blockOf.get(m.i)
      const d = b?.stalk != null ? M[b.stalk] : null
      if (!d) { go(m, m.x, fy(Math.min(6, fwd(m) + 3)), 4); return }
      // a receiver on a run: come off the ball like a route, then break down on his man
      const near = hyp(d.x - m.x, d.y - m.y)
      if (plan === 'reverse' && m.i === carrierPlan) return
      go(m, d.x + (laneX - d.x) * 0.15, d.y - dir * 0.8, near > 4 ? m.top * 0.8 : 3.5); m.look = d; m.faceLook = near < 3
      if (near < 1.15 && t > SNAP + 0.4 && !d.eng && !(d.lastShed > t - 0.8)) engage(m.i, d.i, 'run', 0.1 + 0.25 * (m.rt - d.rt) + gs() * 0.35)
      return
    }
    if (m.job === 'route' && m.wps) return routeRun(m)
    if (m.job === 'passer') { go(m, m.x - S * 0.5, fy(-3.5), 4); const j = readOrder[readK % Math.max(1, readOrder.length)]; m.look = j != null ? M[j] : null; m.faceLook = ballIs(m.i); return }
    // the reverse's man: around behind the quarterback for the exchange
    if (plan === 'reverse' && m.i === carrierPlan) {
      if (t < SNAP + 0.3) { go(m, m.x, m.y, 0); return }
      go(m, ballX - S * 3, fy(-5), m.top); m.look = M[RB]; return
    }
    go(m, m.x, m.y, 0)
  }
  const ballIs = i => ball.st === 'held' && ball.h === i

  const routeRun = m => {
    const t = tNow
    if (t < m.rel) { go(m, m.x, m.y, 0); m.look = { x: m.x, y: m.y + dir * 5 }; m.faceLook = true; return }
    // the ball's in the air to him: he goes and gets it (his eyes on it)
    if (ball.st === 'air' && ball.kind === 'pass' && ball.tgt === m.i && t > ball.t0 + 0.12) {
      const ta = Math.max(0.05, ball.t1 - t)
      const d = hyp(ball.x1 - m.x, ball.y1 - m.y)
      go(m, ball.x1, ball.y1, Math.min(m.top, d / ta * 1.25 + 1), d / ta < m.top * 0.6)
      m.look = { x: ball.x, y: ball.y }
      if (d < 3) m.faceLook = true
      return
    }
    // a scramble: work back to the quarterback's side, find grass
    if (qbState === 'scramble') { go(m, clip(m.x + scrambleSide * 6, 2, W - 2), fy(Math.max(3, fwd(m) - 1)), m.top * 0.8); m.look = qbm; return }
    // on the route: to the next point, slowing into a sharp break
    while (m.wp < m.wps.length && hyp(m.wps[m.wp].x - m.x, m.wps[m.wp].y - m.y) < 0.55) m.wp++
    if (m.wp >= m.wps.length) {
      if (!m.ext) {
        // sat down: the window, away from the nearest man, eyes on the quarterback
        const nd = nearestFree(m, DEF)
        let sx = m.x
        if (nd.i >= 0 && nd.d < 3) sx += (m.x - M[nd.i].x > 0 ? 1 : -1) * 1.2
        go(m, clip(sx, 1, W - 1), m.y, 2.2); m.look = M[passer]; m.faceLook = true; return
      }
      let ux = m.ext.ux, uy = m.ext.uy
      // the sideline: an out (or a crosser that runs out of field) turns up it
      if ((m.x < 2.5 && ux < 0) || (m.x > W - 2.5 && ux > 0) || ((m.x < 6 || m.x > W - 6) && Math.abs(ux) > 0.6 && (m.rname === 'cross' || m.rname === 'drag' || m.rname === 'dig'))) { m.ext = { ux: 0, uy: dir }; ux = 0; uy = dir }
      go(m, m.x + ux * 8, m.y + uy * 8, m.top, false)
      if (fwd(m) > 0 && t > SNAP + 1.6 && m.ran > (READY[m.rname] ?? 6)) m.look = M[passer]
      return
    }
    const p = m.wps[m.wp]
    const nx = m.wps[m.wp + 1] ?? (m.ext ? { x: p.x + m.ext.ux * 5, y: p.y + m.ext.uy * 5 } : null)
    let spd = m.top * (m.role === 'rb' ? 0.92 : 0.96)
    if (nx) {
      const a1 = Math.atan2(p.y - m.y, p.x - m.x), a2 = Math.atan2(nx.y - p.y, nx.x - p.x)
      const turn = Math.abs(wrapA(a2 - a1))
      const vc = m.top * clip(1 - 0.85 * turn / Math.PI * (1.1 - 0.3 * m.rt), 0.12, 1)
      const d = hyp(p.x - m.x, p.y - m.y)
      spd = Math.min(spd, Math.sqrt(vc * vc + 2 * 9.5 * d))
    } else if (!m.ext) {
      // the end of a settling route: plant and come back to the ball
      spd = Math.min(spd, Math.sqrt(2 * 9 * hyp(p.x - m.x, p.y - m.y)))
    }
    // a corner pressed on him: the jam costs him a beat
    if (m.jam > t) spd = Math.min(spd, 2.6)
    go(m, p.x, p.y, spd, false)
    if (SETTLE.has(m.rname) && m.wp >= m.wps.length - 1) m.look = M[passer]
  }

  const qbMove = m => {
    const t = tNow
    m.look = { x: m.x, y: m.y + dir * 10 }
    if (passer !== QB && qbState !== 'scramble') {
      // the trick plays: he hands it off, or becomes a blocker, or gets it back
      if (plan === 'wrpass') { go(m, m.x - S * 1.5, fy(-6), 3); m.look = M[passer]; return }
    }
    if (isRun) {
      if (plan === 'direct') { go(m, m.x - S * 3, fy(-4), 4); m.look = M[RB]; return }
      if (carrierPlan === QB) return
      // the handoff, then the boot fake out the back side
      const c = M[plan === 'reverse' ? RB : carrierPlan]
      if (!handedOff && c) { go(m, (m.f.x0 + c.x) / 2, (fy(-5) + c.y) / 2, 3.5); m.look = c; m.faceLook = true; return }
      go(m, m.f.x0 - S * 3, fy(-6), 4); return
    }
    if (plan === 'rpo' && rpoPull !== true) {
      if (rpoPull == null) { const c = M[RB]; go(m, (m.f.x0 + c.x) / 2, (fy(-5) + c.y) / 2, 3.5); m.look = c; m.faceLook = true; return }
      if (rpoPull === false) { go(m, m.f.x0 - S * 2.5, fy(-6), 3.5); return }
    }
    if (qbState === 'scramble') return
    if (qbState === 'thrown') { go(m, m.x, m.y, 1.5); if (ball.st === 'air') m.look = { x: ball.x1, y: ball.y1 }; m.faceLook = true; return }
    // the fake on play-action (back to the defense, the ball in the back's belly), then the drop
    if ((pa || boot || plan === 'flea') && t < SNAP + 0.62) { go(m, m.f.x0 + S * 1.1, fy(-5.2), 4); m.look = M[RB >= 0 ? RB : QB]; m.faceLook = true; return }
    if (plan === 'flea' && !ballIs(QB) && ball.st !== 'air') { go(m, m.f.x0, fy(-7), 4); m.look = M[RB]; m.faceLook = true; return }
    if (boot) {
      const tx = clip(ballX + bootSide * 10, 3, W - 3)
      go(m, tx + bootSide * Math.max(0, t - SNAP - 2) * 2, fy(-6.5 + Math.max(0, t - SNAP - 2) * 1.2), m.top * 0.85, false)
    } else if (t < setAt) go(m, m.f.x0, fy(dropTo), 6)
    else {
      // in the pocket: hitch up into it; away from the man coming free
      let sx = m.f.x0, sy = fy(dropTo + Math.min(1.2, (t - setAt) * 0.8))
      const fr = nearestFree(m, [...rush])
      if (fr.i >= 0 && fr.d < 4.5 && fr.d > 0.8 && r() < 0.6 + 0.3 * Q.pp) {
        const dm = M[fr.i]
        const ux = (m.x - dm.x) / fr.d, uy = (m.y - dm.y) / fr.d
        // (an edge rush: step up; up the middle: slide)
        if (Math.abs(dm.x - m.x) > 2) { sx = m.x + ux * 1.5; sy = m.y + dir * 1.6 } else { sx = m.x + (ux >= 0 ? 1 : -1) * 3; sy = m.y + uy * 0.5 }
        go(m, clip(sx, 2, W - 2), sy, m.top * (0.55 + 0.25 * Q.pp)); m.shuffle = true
      } else go(m, sx, sy, 3)
    }
    if (readOrder[readK % Math.max(1, readOrder.length)] != null) m.look = M[readOrder[readK % readOrder.length]]
    if (!boot || hyp(m.vx, m.vy) < 3) m.faceLook = true
    else m.shuffle = true
  }

  const defense = m => {
    const t = tNow
    // the rush: through his man or around the edge, at the quarterback
    if (rush.has(m.i)) {
      const tgt = carrier >= 0 ? M[carrier] : ball.st === 'held' && ball.h >= 0 ? M[ball.h] : M[passer]
      if (isRun && t > SNAP + 0.3 && ball.h !== QB) { pursue(m, M[ball.h >= 0 ? ball.h : carrierPlan]); return }
      // a bootleg's backside end: he crashes on the fake first
      const edge = Math.abs(m.x - ballX) > 3.5
      let ax = tgt.x + tgt.vx * 0.25, ay = tgt.y + tgt.vy * 0.25
      if (edge && fwd(m) > fwd(tgt) + 2.5) ax += (m.x - ballX > 0 ? 1 : -1) * 2.2      // (around the corner)
      if (boot && t < SNAP + 0.75 && Math.sign(m.x - ballX) === Math.sign(bootSide)) { ax = ballX - bootSide * 1; ay = fy(-2) }
      go(m, ax, ay, m.top, false); m.look = tgt
      return
    }
    const runNow = (runAction && t > m.runRead && (isRun || plan === 'rpo' && rpoPull === false || t < fakeEnd + 0.25))
    if (runNow && !man.has(m.i) && (m.role !== 'cb' && !(zone.get(m.i)?.deep && t < m.runRead + 0.45))) {
      // the run fit: downhill to the ball, inside-out
      const c = carrier >= 0 ? M[carrier] : M[ball.h >= 0 ? ball.h : (carrierPlan >= 0 ? carrierPlan : QB)]
      const fx = c.x + c.vx * 0.5, fyy = Math.max(fwd(c) + 2.2, rush.has(m.i) ? 0.5 : 2.2)
      go(m, fx + (m.x < fx ? -0.6 : 0.6), fy(fyy), m.top * 0.95, false); m.look = c
      return
    }
    if (man.has(m.i)) return manCover(m, M[man.get(m.i)])
    const z = zone.get(m.i)
    if (z) return zoneCover(m, z)
    go(m, m.x, m.y, 0)
  }
  const manCover = (m, w) => {
    const t = tNow
    // he sees his man a beat late: where he was, going the way he was
    const lagF = Math.max(1, Math.round(m.react * 0.75 / DT))
    const hist = HIST[w.i], hp = hist[Math.max(0, hist.length - lagF)] ?? { x: w.x, y: w.y, vx: 0, vy: 0 }
    const tau = 0.35
    let px = hp.x + hp.vx * (tau + lagF * DT), py = hp.y + hp.vy * (tau + lagF * DT)
    // the ball's up: he plays it
    if (ball.st === 'air' && ball.kind === 'pass' && t > ball.t0 + m.react + (fwd(m) < fwd(w) ? 0.2 : 0)) {
      const ta = Math.max(0.05, ball.t1 - t), d = hyp(ball.x1 - m.x, ball.y1 - m.y)
      if (d / ta < m.top * 1.05) { go(m, ball.x1 + (m.x - ball.x1) * 0.15, ball.y1, m.top, false); m.look = { x: ball.x, y: ball.y }; return }
      go(m, w.x, w.y, m.top, false); m.look = w; return
    }
    // a blocker: he's in the run fit now
    if (w.job === 'pp' || w.job === 'stalk') { if (isRun || runAction) { go(m, w.x, w.y + dir * 1, m.top * 0.7) } else { go(m, w.x, fy(Math.max(3, fwd(w) + 4)), 4) } m.look = qbm; return }
    // leverage: inside of him; over the top by a cushion that closes as the route goes; once he breaks, squeeze
    // underneath it (a beat late: that's the separation a good break buys)
    const inside = (ballX - w.x) > 0 ? 1 : -1
    const keep = clip((m.f.y0 - losY) * dir - 0.5 - (t - SNAP) * 2.4, 0.6, 7)
    const broke = hp.vy * dir < 2.5 && w.ran > 3
    const pf = fwd({ y: py })
    const ty = broke ? fy(pf + 0.2) : fy(Math.max(pf + keep, fwd(m) - 0.3 * (t - SNAP)))
    const gap = fwd(m) - fwd(w)
    m.bp = gap > 2.6 && !broke && t < SNAP + 2.2
    go(m, px + inside * (broke ? 0.5 : 0.8), ty, m.top, false)
    m.look = m.bp ? qbm : w
  }
  const zoneCover = (m, z) => {
    const t = tNow
    const qb = M[passer]
    // the ball's up: break on it
    if (ball.st === 'air' && ball.kind === 'pass' && t > ball.t0 + m.react) {
      const ta = Math.max(0.05, ball.t1 - t), d = hyp(ball.x1 - m.x, ball.y1 - m.y)
      const tgt = M[ball.tgt]
      if (d / ta < m.top * 1.15 || d < 6) go(m, ball.x1 + (qb.x - ball.x1) * 0.04, ball.y1, m.top, false)
      else go(m, tgt.x + tgt.vx * 0.5, tgt.y + tgt.vy * 0.5, m.top, false)
      m.look = { x: ball.x, y: ball.y }
      return
    }
    m.look = qb; m.bp = true
    if (z.deep) {
      // stay deeper than the deepest man in his area; split two of them; never let one run by
      let deepest = null, dd = -9
      for (const k of routeRunners) { const w = M[k]; if (!w.wps) continue; const p = predict(k, 0.4); if (p.x < z.x0 - 1 || p.x > z.x1 + 1) continue; const f2 = fwd(p); if (f2 > dd) { dd = f2; deepest = p } }
      const lx = deepest && dd > 6 ? clip(deepest.x, z.x0 + 1, z.x1 - 1) : z.lx + (qb.x - z.lx) * 0.1
      const depth = Math.max(z.ld, deepest ? dd + 2.6 : 0)
      const want = clip(depth, 0, Math.max(z.ld, (yl - 0.5) + 6))
      const cur = fwd(m)
      go(m, lx, fy(Math.max(cur > want ? want : want, 0)), m.top, true)
      return
    }
    // underneath: drop to his spot, then wall off the man in his area from the quarterback
    const lm = { x: z.lx, y: fy(z.ld) }
    let thr = null, td = z.rad
    for (const k of routeRunners) {
      const w = M[k]; if (!w.wps) continue
      const p = predict(k, 0.45)
      const d = hyp(p.x - lm.x, (p.y - lm.y) * 0.8)
      if (d < td && fwd(p) > 0.5 && fwd(p) < z.ld + 7) { td = d; thr = p }
    }
    const tIn = t - SNAP
    if (thr && tIn > 0.6) {
      const ux = thr.x - qb.x, uy = thr.y - qb.y, L = hyp(ux, uy) || 1
      let gx = thr.x - (ux / L) * 1.5, gy = thr.y - (uy / L) * 1.3
      gx = clip(gx, lm.x - z.rad, lm.x + z.rad)
      if (z.flat) gy = fy(clip(fwd({ y: gy }), 3, z.ld + 5))
      go(m, gx, gy, m.top * 0.95, true)
    } else {
      // no one there: sink under the throw's line, shade to his eyes (a sharp reader's look-off moves him)
      const eye = readOrder[readK] != null ? M[readOrder[readK]] : null
      const sh = eye && Q.vi < 0.5 ? clip((eye.x - lm.x) * 0.25, -3, 3) : 0
      go(m, lm.x + sh, lm.y + dir * (z.flat ? Math.min(3, tIn) : 0), m.top * 0.85, true)
    }
  }

  // ── the quarterback's clock and his decisions ──
  const decide = () => {
    const t = tNow
    if (whistle >= 0) return
    // the snap and the exchanges
    if (ball.st === 'held' && ball.h === -1 && t >= SNAP) { if (plan === 'sneak') { ball.h = QB; ball.st = 'held' } else { toss(-1, snapTo, plan === 'direct' ? 0.36 : 0.22, 0.1) } }
    if (plan === 'sneak') return
    if (ball.st !== 'held') return
    const h = ball.h
    // handoffs and pitches
    if (h === QB && (isRun && carrierPlan !== QB && plan !== 'direct')) {
      const c = M[carrierPlan]
      if (runCls === 'outside' && plan === 'run' && t >= SNAP + 0.36 && !handedOff) { handedOff = true; toss(QB, carrierPlan, 0.33, 0.4); return }
      if (runCls !== 'outside' && (hyp(c.x - qbm.x, c.y - qbm.y) < 1.6 || (t > SNAP + 0.7 && hyp(c.x - qbm.x, c.y - qbm.y) < 2.2)) && t > SNAP + 0.3 && !handedOff) { handedOff = true; ball.h = carrierPlan; return }
      if (plan === 'reverse' && hyp(M[RB].x - qbm.x, M[RB].y - qbm.y) < 1.4 && t > SNAP + 0.35 && !handedOff) { handedOff = true; ball.h = RB; return }
      return
    }
    if (plan === 'reverse' && h === RB && handedOff) {
      const c = M[carrierPlan]
      if (hyp(c.x - M[RB].x, c.y - M[RB].y) < 1.6 || t > SNAP + 1.5) { ball.h = carrierPlan; carrier = carrierPlan; runAction = true; return }
      return
    }
    if (isRun && h === carrierPlan && carrier < 0) { carrier = h; return }
    if (plan === 'direct' && h === RB) { carrier = RB; return }
    if (plan === 'run' && carrierPlan === QB && h === QB && t > SNAP + 0.45) { carrier = QB; return }
    // the RPO: the read at the mesh
    if (plan === 'rpo' && rpoPull == null && h === QB && t > SNAP + 0.5) {
      const cands = [...LB, ...NB].filter(i => i >= 0)
      const cf = cands.sort((a, b) => hyp(M[a].x - M[rpoMan].x, M[a].y - M[rpoMan].y) - hyp(M[b].x - M[rpoMan].x, M[b].y - M[rpoMan].y))[0]
      const crash = cf != null ? -(M[cf].vy * dir) > 0.6 || rush.has(cf) : def === 'load'
      const right = r() < (q.read ?? 0.8)
      rpoPull = right ? crash : !crash
      if (!rpoPull) { ball.h = RB; carrier = RB; handedOff = true; return }
      runAction = false
      readOrder = [rpoMan]
      return
    }
    if (plan === 'rpo' && rpoPull === true && h === QB) {
      const w = windowOf(rpoMan)
      if (ready(rpoMan) || t > SNAP + 1.1 || w.m > 0.1) throwBall(rpoMan)
      return
    }
    // the flea flicker: the handoff, the pitch back
    if (plan === 'flea') {
      if (h === QB && !handedOff && t > SNAP + 0.55) { handedOff = true; ball.h = RB; return }
      if (h === RB && t > SNAP + 1.1) { toss(RB, QB, 0.32, 0.5); return }
      if (h === RB) return
    }
    // the receiver pass: the lateral out to him, then his throw
    if (plan === 'wrpass' && passer === QB) {
      const wr = ELIG.filter(i => M[i].role === 'wr').sort((a, b) => (M[b].x - M[a].x) * S)[0]
      if (h === QB && t > SNAP + 0.45) { passer = wr; M[wr].rname = null; M[wr].job = 'passer'; M[wr].wps = null; toss(QB, wr, 0.4, 0.3); readOrder = ELIG.filter(i => i !== wr && M[i].rname); return }
      return
    }
    if (plan === 'wrpass' && h !== passer) return
    // a dropback: his read, the clock in his head, the pressure
    const p = M[passer]
    if (h !== passer || carrier >= 0) return
    // how long until the nearest free rusher is on him
    pressT = 9
    for (const d of DEF) { const dm = M[d]; if (dm.eng || dm.stun > t || (!rush.has(d) && fwd(dm) > 3)) continue; const dd = hyp(dm.x - p.x, dm.y - p.y); if (dd < 8) pressT = Math.min(pressT, Math.max(0, dd - 1) / dm.top) }
    if (windup) { if (t >= windup.at) { if (windup.away) throwAway(); else throwBall(windup.j, windup.kind); windup = null } return }
    const startT = plan === 'flea' ? SNAP + 1.55 : plan === 'wrpass' ? SNAP + 1.0 : plan === 'screen' ? SNAP + 0.95 : boot ? SNAP + 1.45 : Math.max(setAt, SNAP + 0.85 + (pa ? 0.4 : 0))
    if (t < startT && pressT > 0.35) return
    const pressured = pressT < 0.55
    const el = t - SNAP
    const wind = j => { windup = { j, at: t + (DEPTH[M[j].rname] >= 15 ? 0.2 : 0.14) * (passer === QB ? 1 - 0.15 * Q.arm : 1.3), kind: 'pass' } }
    if (plan === 'hail') { if (el > 2.9 || pressured) { const j = ELIG.filter(i => M[i].rname === 'hail').sort((a, b) => fwd(M[b]) - fwd(M[a]))[0]; if (j != null) wind(j); else throwAway() } return }
    if (plan === 'screen') { const j = RB >= 0 ? RB : ELIG[0]; if (ready(j) || pressured) wind(j); return }
    // the man the player picked: when his route is there (or the rush makes it now)
    if (forced >= 0) {
      if (ready(forced) || (pressured && el > 1.2) || el > 3.6) wind(forced)
      else if (pressured && el <= 1.2 && pressT < 0.25 && Math.abs(p.x - ballX) > 4 && r() < 0.5 + 0.3 * Q.pp) windup = { away: true, at: t + 0.12 }
      else if (pressured) escape(p)
      return
    }
    // the progression
    if (!readOrder.length) readOrder = progression()
    if (readK === 0 && readT0 === 0) { readT0 = t; readNoise = gs() * 0.2 * (1 - 0.45 * Q.pr); readBlind = r() < 0.24 - 0.15 * Q.vi }
    const readDur = clip(0.52 - 0.16 * Q.pr, 0.3, 0.75)
    const j = readOrder[readK % readOrder.length]
    if (j == null) { if (pressured) escape(p); return }
    const late = Math.max(0, el - 2.2)
    const thr = WANT(DEPTH[M[j].rname] ?? 6) - 0.22 * late - (pressured ? 0.3 : 0) - (readK >= readOrder.length ? 0.15 : 0)
    if (ready(j) || predictReady(j, 0.2)) {
      const w = windowOf(j, readBlind)
      if (w.m + readNoise >= thr && w.d <= tooFar) { wind(j); return }
    }
    if (pressured) {
      // hot: anyone open right now, or get out of there
      let best = -1, bm = -0.08
      for (const k of readOrder) { if (!ready(k)) continue; const w = windowOf(k, readBlind); if (w.m + readNoise * 0.5 > bm) { bm = w.m; best = k } }
      if (best >= 0) { wind(best); return }
      escape(p)
      return
    }
    // on to the next read (a late one waits on its route a beat)
    if (t - readT0 > readDur && (ready(j) || t - readT0 > readDur + 0.45)) {
      readK++; readT0 = t; readNoise = gs() * 0.2 * (1 - 0.45 * Q.pr); readBlind = r() < 0.24 - 0.15 * Q.vi
    }
    // nothing there: hold it, run, or put it away
    if (el > 4.2) {
      if (Q.legs > -0.3 && openGrass(p) && r() < 0.1 + 0.25 * (Q.legs + 0.5)) startScramble(p)
      else if (r() < 0.07 + 0.08 * Q.pp) windup = { away: true, at: t + 0.12 }
    }
  }
  const predictReady = (j, tau) => { const m = M[j]; return m.ran + hyp(m.vx, m.vy) * tau >= (READY[m.rname] ?? 6) }
  const openGrass = p => { const nd = nearestFree({ x: p.x, y: p.y + dir * 3 }, DEF); return nd.d > 3 }
  const startScramble = p => { qbState = 'scramble'; carrier = passer; everEscaped = true; scrambleSide = p.x < MID ? 1 : -1 }
  // under pressure with nothing there: the escape, the scramble, the throwaway or the sack
  const escape = p => {
    const t = tNow
    const out = Math.abs(p.x - ballX) > 4.5
    if (out && r() < 0.12 + 0.06 * Q.pp + 0.03 * Q.pr) { windup = { away: true, at: t + 0.1 }; return }
    if (r() < (0.035 + 0.04 * Q.legs + 0.01 * Q.pm) * (openGrass(p) || out ? 2 : 1)) startScramble(p)
  }

  // ── contact: blocks fought, tackles tried, the ball caught or not ──
  const blocks = () => {
    const t = tNow
    for (const e of eng.slice()) {
      const o2 = M[e.o], d = M[e.d]
      const el = t - e.t0
      if (o2.dn > t) { if (globalThis.__LVDBG) console.log("down"); release(e); continue }
      // the pair: the fight's axis, the ground it gains
      let ux, uy, push
      if (e.kind === 'pass') {
        const tg = M[passer]
        const gx = tg.x - o2.x, gy = tg.y - o2.y, L = hyp(gx, gy) || 1
        ux = gx / L; uy = gy / L
        const dbl = OL.some(k => k !== e.o && blockOf.get(k)?.help === e.d && hyp(M[k].x - d.x, M[k].y - d.y) < 2.2)
        push = (dbl ? 0.05 : 0.32 + 0.3 * (d.rt - o2.rt) + 0.22 * Math.max(0, t - SNAP - 1.5)) * (o2.role === 'rb' || o2.role === 'te' ? 1.5 : 1)
        const lam = 0.1 * Math.exp(1.1 * (d.rt - o2.rt)) * (dbl ? 0.22 : 1) * (o2.role === 'rb' ? 2.3 : o2.role === 'te' ? 1.5 : 1) * (1 + 0.55 * Math.max(0, t - SNAP - 2.1)) * (def === 'blitz' ? 1.1 : def === 'soft' ? 0.92 : 1) * (pa || plan === 'flea' ? 1.15 : 1) * (plan === 'screen' && t > SNAP + 0.9 ? 30 : 1)
        e.clock -= lam * DT
        if (e.clock <= 0) { release(e, 0.25); d.vx = ux * 2.5; d.vy = uy * 2.5; continue }
        if (ball.st === 'air' || carrier >= 0) { if (r() < 1.2 * DT) { release(e); continue } }
      } else {
        // run blocks (and the downfield ones): his drive against the man's work to the ball
        const c = carrier >= 0 ? M[carrier] : M[ball.h >= 0 ? ball.h : QB]
        e.lev += gs() * 0.5 * DT * 3 - 0.08 * DT
        const tgx = c.x - d.x, tgy = c.y - d.y, L = hyp(tgx, tgy) || 1
        // the blocker drives him away from the ball; a man winning works through toward it
        ux = -tgx / L; uy = -tgy / L
        push = clip(e.lev, -1, 1) * 1.1
        const near = hyp(c.x - d.x, c.y - d.y)
        const lam = (e.kind === 'open' ? 1.6 : d.role === 'dl' ? 0.17 : 0.3) * Math.exp(-1.4 * e.lev) * (near < 2.3 ? 2.2 : 1) * (def === 'load' ? 1.2 : 1)
        e.clock -= lam * DT
        if (e.clock <= 0 || el > 4) { release(e, near < 2.3 ? 0 : 0.2); continue }
      }
      // move the two together (a man's step at most), chest to chest
      const sp = clip(push, -1.6, 1.8)
      const cx = (o2.x + d.x) / 2 + ux * sp * DT, cy = (o2.y + d.y) / 2 + uy * sp * DT
      // the axis turns slowly toward the line between the blocker and the ball/QB
      const ax = d.x - o2.x, ay = d.y - o2.y, AL = hyp(ax, ay) || 1
      const nx = ax / AL, ny = ay / AL
      const ox = cx - nx * 0.45, oy = cy - ny * 0.45, dx = cx + nx * 0.45, dy = cy + ny * 0.45
      const step = (m, x, y) => { const mx = x - m.x, my = y - m.y, L = hyp(mx, my), cap = 3.2 * DT; const k = L > cap ? cap / L : 1; m.vx = (mx * k) / DT; m.vy = (my * k) / DT; m.x += mx * k; m.y += my * k }
      step(o2, ox, oy); step(d, dx, dy)
    }
  }
  const tackles = () => {
    const holder = carrier >= 0 ? carrier : ball.st === 'held' && ball.h >= 0 ? ball.h : -1
    if (holder < 0 || whistle >= 0) return
    const c = M[holder]
    const inPocket = carrier < 0 && holder === passer
    const t = tNow
    const opp = c.side === 'o' ? DEF : OFF
    let near = 0
    for (const k of opp) if (hyp(M[k].x - c.x, M[k].y - c.y) < 2.2 && M[k].dn < t) near++
    for (const k of opp) {
      const m = M[k]
      if (m.dn > t || t - m.tried < 0.7) continue
      const d = hyp(m.x - c.x, m.y - c.y)
      if (d > (m.eng ? 0.85 : 1.25)) continue
      // a passer getting rid of it as he's hit
      if (inPocket && windup && windup.at - t < 0.12 && !windup.away) { throwBall(windup.j, 'duck'); windup = null; return }
      m.tried = t
      const cs = hyp(c.vx, c.vy) || 1
      const head = ((m.x - c.x) * c.vx + (m.y - c.y) * c.vy) / (d || 1) / cs     // 1: he's square in front of him
      let p = (m.eng ? 0.18 : 0.84) + 0.12 * head + (designedRun() ? 0 : 0.06) + 0.07 * (m.rt - c.rt) + 0.05 * Math.max(0, near - 1) + (m.role === 'dl' || m.role === 'lb' ? 0.03 : 0)
      if (inPocket) p = 0.84 - 0.13 * Q.legs - 0.07 * Q.pp - 0.06 * Q.sz + 0.04 * m.rt - (head < -0.3 ? -0.05 : 0)
      if (c.role === 'rb' || c.role === 'wr') p -= 0.03
      if (r() < clip(p, 0.2, 0.96)) {
        tackler = k; carrier = holder
        // forward progress: he falls forward unless he's met square
        const gdir = c.side === 'o' ? dir : -dir
        const vf = (c.vy * gdir)
        // (yards after contact: a back on a run keeps his legs going, a man met square goes down where he is)
        const legs = designedRun() && c.role !== 'qb' && fwd(c) > -1 ? clip(0.9 + gs() * 0.8 + 0.12 * vf, 0, 3.2) * (near > 2 ? 0.6 : 1) : clip(vf * 0.12, 0, 1.1)
        const fall = legs * (head > 0.5 ? 0.6 : 1)
        c.fall = { x: c.x + c.vx * 0.05, y: c.y + gdir * fall }
        c.dn = 99; m.dn = 99
        c.vx *= 0.2; c.vy *= 0.2
        blowDead('tackle')
        return
      }
      m.dn = t + 0.4; m.stun = t + 0.5; m.vx *= 0.3; m.vy *= 0.3
      c.vx *= 0.75; c.vy *= 0.75
    }
  }
  // the ball in the air: anybody under it on the way, then the catch point
  const flight = () => {
    if (ball.st !== 'air') return
    const t = tNow
    const f = clip((t - ball.t0) / (ball.t1 - ball.t0), 0, 1)
    const Tf = ball.t1 - ball.t0, tt = t - ball.t0
    ball.x = ball.x0 + (ball.x1 - ball.x0) * f
    ball.y = ball.y0 + (ball.y1 - ball.y0) * f
    ball.z = ball.z0 + (ball.z1 - ball.z0) * f + (G / 2) * tt * Math.max(0, Tf - tt) * (ball.arc ?? 1)
    if (ball.kind === 'toss') {
      if (f >= 1) {
        const to = M[ball.to]
        if (hyp(to.x - ball.x, to.y - ball.y) < 2.2) { ball.st = 'held'; ball.h = ball.to; if (isRun && ball.to === carrierPlan) carrier = ball.to }
        else { ball.st = 'held'; ball.h = ball.to }
      }
      return
    }
    if (ball.kind === 'away') { if (f >= 1) { ball.st = 'loose'; res.why = 'away'; blowDead('inc') } return }
    // in its flight: a hand up at the line, a backer under it
    if (f < 0.93) {
      for (const k of DEF) {
        if (ball.tried.has(k)) continue
        const m = M[k]
        if (m.dn > t) continue
        const d = hyp(m.x - ball.x, m.y - ball.y)
        const atLine = tt < 0.2
        const reach = atLine ? 2.75 : 2.95
        if (d > (atLine ? 0.6 : 0.8) || ball.z > reach) continue
        // (he has to be looking at it: a man with his back to the throw never sees it)
        const sees = Math.cos(wrapA(m.a - Math.atan2(ball.y0 - m.y, ball.x0 - m.x))) > 0.2
        ball.tried.add(k)
        if (!sees && !atLine) continue
        const u = r()
        const pInt = atLine ? 0.02 : m.role === 'lb' || m.role === 'dl' ? 0.08 : 0.12, pTip = atLine ? 0.14 : 0.32
        if (u < pInt) { intercept(k); return }
        if (u < pInt + pTip) { ball.st = 'loose'; ball.x1 = ball.x + (r() - 0.5) * 4; ball.y1 = ball.y + (r() - 0.5) * 4; res.why = atLine ? 'batted' : 'tipped'; res.by = m.name; blowDead('inc', t + 0.35); return }
      }
      return
    }
    if (f < 1) return
    // the catch point: who's there, how well
    const L = { x: ball.x1, y: ball.y1 }
    const tg = ball.tgt
    const cands = []
    for (const k of [...ELIG, ...DEF]) {
      if (k === passer) continue
      const m = M[k]
      if (m.dn > t || m.eng) continue
      const d = hyp(m.x - L.x, m.y - L.y)
      if (d < 1.7) cands.push({ k, d, o: m.side === 'o' })
    }
    const R = cands.filter(c => c.o).sort((a, b) => (a.k === tg ? -0.4 : 0) + a.d - ((b.k === tg ? -0.4 : 0) + b.d))[0]
    const D = cands.filter(c => !c.o).sort((a, b) => a.d - b.d)[0]
    const out = L.x < 0.15 || L.x > W - 0.15 || (L.y - goalY) * dir > 10
    const rq = R ? clip(1 - R.d / 1.7, 0, 1) : 0, dq = D ? clip(1 - D.d / 1.7, 0, 1) : 0
    if (out && !R) { ball.st = 'loose'; res.why = 'over'; blowDead('inc'); return }
    if (plan === 'hail') {
      // the jump ball: bodies and hands in the air, a tip anybody can come down with
      const nO = cands.filter(c => c.o).length, nD = cands.filter(c => !c.o).length
      const u = r()
      if (nO && u < 0.13 * nO / (nO + nD * 1.4) + 0.04) return catchBy(cands.filter(c => c.o).sort((a, b) => a.d - b.d)[0].k)
      if (nD && u > 0.88) return intercept(D.k)
      ball.st = 'loose'; ball.x1 += (r() - 0.5) * 3; ball.y1 += (r() - 0.5) * 3; res.why = 'batted'; res.by = D ? M[D.k].name : null; blowDead('inc', t + 0.3); return
    }
    if (!R && !D) { ball.st = 'loose'; res.why = 'over'; const tm = M[tg]; res.missBy = tm ? +hyp(tm.x - L.x, tm.y - L.y).toFixed(1) : null; res.missF = tm ? +((L.y - tm.y) * dir).toFixed(1) : null; blowDead('inc'); return }
    const hands = 0.95 + 0.02 * (R ? M[R.k].rt : 0)
    if (!D || dq < 0.05) {
      const p = R ? hands * (0.62 + 0.38 * rq) : 0
      if (r() < p) return catchBy(R.k)
      ball.st = 'loose'; res.why = rq > 0.55 ? 'drop' : 'over'; res.by = R ? M[R.k].name : null; blowDead('inc'); return
    }
    // contested: the better position wins it more often; a man undercutting the throw can take it the other way
    const dm = M[D.k]
    const qbp = M[passer]
    const front = R ? hyp(dm.x - qbp.x, dm.y - qbp.y) < hyp(M[R.k].x - qbp.x, M[R.k].y - qbp.y) - 0.3 : true
    const sd = dq ** 1.4 / (dq ** 1.4 + rq ** 1.4 + 0.04)
    const u = r()
    const pInt = sd * (front ? 0.22 : 0.08) * (dm.role === 'lb' ? 0.7 : 1)
    const pBreak = sd * (front ? 0.5 : 0.7)
    if (u < pInt) return intercept(D.k)
    if (u < pInt + pBreak || !R) { ball.st = 'loose'; ball.x1 += (r() - 0.5) * 3; res.why = 'pbu'; res.by = dm.name; blowDead('inc'); return }
    if (r() < hands * (0.55 + 0.4 * rq)) return catchBy(R.k)
    ball.st = 'loose'; res.why = 'drop'; res.by = M[R.k].name; blowDead('inc')
  }
  const catchBy = k => {
    const m = M[k]
    ball.st = 'held'; ball.h = k; carrier = k
    res.kind = 'pass'; res.comp = true; res.air = Math.round(fwd(m)); res.to = m.name; res.rt = m.rname ?? null
    m.vx *= 0.7; m.vy *= 0.7
    m.job = 'carry'
  }
  const intercept = k => {
    const m = M[k]
    ball.st = 'held'; ball.h = k; carrier = k
    res.kind = 'int'; res.air = Math.round(fwd(m)); res.by = m.name; res.to = ball.tgt >= 0 ? M[ball.tgt].name : null; res.pickAt = { x: m.x, y: m.y }
    tag = 'INTERCEPTED'
    // a pick deep in his own end zone: he takes a knee
    if ((m.y - goalY) * dir > 1.5 && r() < 0.8) { m.dn = 99; blowDead('tb') }
  }
  // the edges of the field: a carrier out of bounds, over the goal line, down in his own end zone
  const lines = () => {
    if (carrier < 0 || whistle >= 0) return
    const c = M[carrier]
    if (c.side === 'o') {
      if ((c.y - goalY) * dir >= 0) { blowDead('td'); return }
    } else if ((c.y - ownGoalY) * -dir >= 0) { blowDead('td'); return }
    if (c.x < 0 || c.x > W) { blowDead('oob'); return }
    if (c.i === QB && fwd(c) > 0) everCrossed = true
    // a quarterback past the line gives himself up when he's about to be hit
    if (c.role === 'qb' && c.side === 'o' && fwd(c) > 1 && (qbState === 'scramble' || plan === 'run')) {
      const nd = nearestFree(c, DEF)
      if (nd.d < 1.8 && (fwd(c) >= (o.ytg ?? 10) || fwd(c) > 6 || qbState === 'scramble' && r() < 0.5)) { c.slide = true; c.dn = 99; blowDead('slide') }
    }
  }

  // ── the clock: thirty frames a second until the whistle and a second after it ──
  const frames = [], balls = []
  const HIST = M.map(() => [])
  const sepPairs = []
  let pileFront = 0, lastHeld = null, handT = null
  for (let step = 0; step < 14 / DT; step++) {
    tNow = step * DT
    const t = tNow
    if (whistle >= 0 && t > whistle + 1.1) break
    if (whistle < 0) {
      decide()
      if (plan === 'sneak' && t > SNAP) {
        // the sneak: the pile surges (or doesn't) and he goes in behind his center
        const k = clip((t - SNAP) / 0.9, 0, 1)
        pileFront = pile.gain * k
        if (t > SNAP + 1.15) { carrier = QB; blowDead('pile') }
      }
      // presses at the line: a beat lost off the ball
      if (step === Math.round(SNAP / DT)) for (const [d, w] of man) { const dm = M[d]; if (fwd(dm) < 2.6 && M[w].role === 'wr') M[w].jam = SNAP + 0.15 + clip(0.25 + 0.2 * (dm.rt - M[w].rt) + gs() * 0.1, 0, 0.45) }
    }
    think()
    if (plan === 'sneak' && whistle < 0 && t > SNAP) {
      // (the fronts move as one; he's tucked in behind it)
      for (const b of OL) { const m = M[b]; if (Math.abs(m.x - ballX) < 5) go(m, m.x, fy(pileFront - 0.4), 2.5) }
      for (const d of DL) { const m = M[d]; if (Math.abs(m.x - ballX) < 5) { go(m, m.x, fy(pileFront + 0.5), 2.5); m.look = qbm; m.faceLook = true } }
      go(qbm, ballX, fy(pileFront - 0.2 + (t > SNAP + 0.9 ? 0.5 : 0)), 4)
    }
    for (const m of M) { if (!m.eng) move(m) }
    blocks()
    // routes: how far each man has run
    for (const i of ELIG) { const m = M[i]; if (t > m.rel) m.ran += hyp(m.vx, m.vy) * DT }
    // bodies don't pass through bodies (a man locked in a block, and the tackle, excepted)
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const A = M[a], B = M[b]
      if ((A.eng && A.eng === B.eng) || (whistle >= 0 && ((a === carrier && b === tackler) || (b === carrier && a === tackler)))) continue
      const dx = B.x - A.x, dy = B.y - A.y, d = hyp(dx, dy), min = 0.85
      if (d >= min || d < 1e-6) continue
      const push = Math.min(0.07, (min - d) / 2), ux = dx / d, uy = dy / d
      const wa = A.eng ? 0.2 : 1, wb = B.eng ? 0.2 : 1
      A.x -= ux * push * wa; A.y -= uy * push * wa; B.x += ux * push * wb; B.y += uy * push * wb
    }
    if (whistle < 0) {
      flight()
      tackles()
      lines()
      if (ball.st === 'held' && ball.h >= 0 && carrier < 0 && (qbState === 'scramble')) carrier = ball.h
    } else if (ball.st === 'air') flight()
    for (const m of M) face(m)
    for (let i = 0; i < n; i++) { const m = M[i]; HIST[i].push({ x: m.x, y: m.y, vx: m.vx, vy: m.vy }); if (HIST[i].length > 30) HIST[i].shift() }
    // the frame
    frames.push(M.map(m => ({ x: m.x, y: m.y, vx: m.vx, vy: m.vy, i: m.i, a: m.a, dn: m.dn > t ? 1 : 0, e: m.eng ? 1 : 0 })))
    let bx = ball.x, by = ball.y, bz = ball.z, held = null, air = false, loose = false
    if (ball.st !== 'held') lastHeld = null
    if (ball.st === 'held') {
      if (ball.h >= 0) {
        held = ball.h; bx = M[ball.h].x; by = M[ball.h].y; bz = 1
        // a handoff: the ball goes from one man's hands to the other's over a few frames, never jumps
        if (lastHeld != null && lastHeld !== ball.h && lastHeld >= 0) handT = { p: { x: M[lastHeld].x, y: M[lastHeld].y }, t0: t }
        else if (lastHeld == null && balls.length && balls[balls.length - 1].air) handT = { p: { x: balls[balls.length - 1].x, y: balls[balls.length - 1].y }, t0: t }
        if (handT && t - handT.t0 < 0.15) { const k = (t - handT.t0) / 0.15, a = handT.p; bx = a.x + (bx - a.x) * k; by = a.y + (by - a.y) * k }
        lastHeld = ball.h
      } else { bx = ballX; by = losY; bz = 0 }
    }
    else if (ball.st === 'air') air = true
    else if (ball.st === 'loose') {
      // the incompletion falls and rolls a yard or two
      ball.lx ??= ball.x; ball.ly ??= ball.y; ball.lt ??= t
      const k = clip((t - ball.lt) / 0.5, 0, 1)
      bx = ball.lx + (ball.x1 - ball.lx) * k * 0.3; by = ball.ly + (ball.y1 - ball.ly) * k * 0.3; bz = Math.max(0, (ball.z ?? 1) * (1 - k)); loose = true
    }
    balls.push({ x: bx, y: by, h: bz, held, air, loose })
    if (whistle < 0 && step === Math.round(13.5 / DT) - 1) { blowDead('time') }
  }

  // ── the result, in the engine's terms ──
  const T = whistle >= 0 ? whistle : frames.length * DT
  const c = carrier >= 0 ? M[carrier] : null
  const fumP = (base) => r() < base
  const locOf = x => (Math.abs(x - ballX) < 6.5 ? 'middle' : (x - ballX) * dir > 0 ? 'right' : 'left')
  const clsOf = a => (a < 0 ? 'screen' : a <= 9 ? 'quick' : a <= 19 ? 'mid' : 'deep')
  const yardsOf = m => {
    if (!m) return 0
    if (m.fall && outcome === 'tackle') { const f = (m.fall.y - losY) * dir; if (m.side === 'o' && f >= yl) return yl - 1; return Math.round(f) }
    if (outcome === 'td' && m.side === 'o') return yl
    const f = fwd(m)
    if (m.side === 'o' && f <= -(100 - yl)) return -(100 - yl)
    return Math.round(f)
  }
  res.dur = Math.max(2.5, T - SNAP + 0.5)
  res.call = callId
  res.cls = res.cls ?? cls
  res.cov = cov
  if (plan === 'rpo') res.rpo = rpoPull ? 'pass' : 'run'
  if (C.fam === 'trick') res.trick = true
  if (outcome === 'inc' || (outcome === 'time' && !c)) {
    res.kind = 'pass'; res.comp = false; res.y = 0
    const tg = ball.tgt >= 0 ? M[ball.tgt] : null
    res.to = res.to ?? tg?.name ?? null; res.rt = tg?.rname ?? null
    if (catchSpot) { res.loc = locOf(catchSpot.x); res.cls = clsOf(fwd(catchSpot)) }
    tag = res.why === 'away' ? 'THROWN AWAY' : res.why === 'pbu' ? 'BROKEN UP' : res.why === 'batted' ? 'BATTED DOWN' : res.why === 'drop' ? 'DROPPED' : 'INCOMPLETE'
  } else if (res.kind === 'int') {
    const m = c
    const air = Math.max(-2, res.air ?? 0)
    const endF = outcome === 'td' ? -(100 - yl) - 1 : fwd(m)
    res.air = air
    res.ret = outcome === 'tb' ? 0 : Math.max(0, Math.round(air - endF))
    if (outcome === 'td') res.ret = Math.max(res.ret, air + (100 - yl))
    res.y = 0
    res.loc = locOf(res.pickAt.x); res.cls = clsOf(air)
  } else if (c && c.side === 'o') {
    const y = yardsOf(c)
    if (c.role === 'qb' && passer === QB && !designedRun() && !res.comp) {
      if (!everCrossed && fwd(c) < 0 && outcome !== 'oob') { res.kind = 'sack'; res.y = Math.min(0, y); res.fum = fumP((CALIB.drop.sackFum ?? 0.06) * (q.fum ?? 1)); res.by = tackler >= 0 ? M[tackler].name : null; tag = res.fum ? 'FUMBLE' : 'SACKED' }
      else { res.kind = 'scramble'; res.y = y; res.oob = outcome === 'oob'; res.fum = outcome === 'tackle' && fumP(0.008 * (q.fum ?? 1)) }
    } else if (res.comp) {
      res.y = y; res.oob = outcome === 'oob'
      res.loc = locOf(catchSpot?.x ?? c.x); res.cls = clsOf(res.air)
      const T2 = CALIB.pass[`${res.cls}:${res.loc}`] ?? CALIB.pass['quick:middle']
      res.fum = outcome === 'tackle' && fumP(T2.fum * 1.1)
    } else {
      res.kind = 'run'; res.y = y; res.oob = outcome === 'oob'
      res.cls = plan === 'sneak' ? 'sneak' : plan === 'run' ? runCls : 'inside'
      const RT = CALIB.run[res.cls] ?? CALIB.run.inside
      res.fum = outcome === 'tackle' && fumP(RT.fum * (c.role === 'qb' ? (q.fum ?? 1) * 1.5 : 1) * 1.15)
    }
    res.by = res.by ?? (tackler >= 0 ? M[tackler].name : null)
  }
  if (res.y >= yl && res.kind !== 'int') res.td = true
  if (!tag) tag = outcome === 'td' ? 'TOUCHDOWN' : outcome === 'oob' ? 'OUT OF BOUNDS' : outcome === 'slide' ? 'DOWN' : (res.kind === 'run' || res.comp || res.kind === 'scramble') ? 'TACKLED' : null
  if (res.fum) tag = 'FUMBLE'
  if (res.kind === 'int' && outcome === 'td') tag = 'PICK SIX'
  if (res.kind !== 'int' && res.y <= -(100 - yl) && c) tag = 'SAFETY'
  const fi = Math.min(frames.length - 1, Math.round(T / DT))
  const endX = c ? frames[fi][carrier].x : ballX
  const anim = { frames, ball: balls, T, tag, endX: clip(endX, 0, W), carrier, tackler, dir, list, td: outcome === 'td', tBall: thrownAt >= 0 ? thrownAt : SNAP, live: true }
  return { res, anim }
}

// the engine's live hook for a game: each scrimmage snap lined up (formOf) and played by all 22; the last snap's
// picture is kept for the field (last.anim). act: the engine's act (call, oob, route, to, tid); s: the state at the
// snap; def: the defense's call; q: the offense's quarterback.
export function liveRoller({ formOf, seedOf, last = {} }) {
  const fn = (act, s, def, q) => {
    const F = formOf(act, s)
    const mine = F.offTeam === 0
    const routeOf = mine ? Object.fromEntries(F.list.filter(m => m.side === 'o' && m.id && m.route).map(m => [m.id, m.route])) : null
    const action = act.route ? (act.route.roll ? 'boot' : act.route.pa ? 'pa' : null) : null
    const { res, anim } = livePlay(F, {
      call: act.call, def, q, yl: s.yl, ytg: s.ytg, down: s.down, oob: !!act.oob, mine, routeOf,
      tid: mine ? act.tid ?? null : null, target: mine && act.tid == null ? act.to ?? null : null,
      action, actionLoc: act.route?.loc ?? null, seed: seedOf(act, s, def),
    })
    last.anim = anim; last.res = res; last.F = F
    return res
  }
  fn.last = last
  return fn
}
