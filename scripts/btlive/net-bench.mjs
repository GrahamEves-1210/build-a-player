// BLACKTOP LIVE online, the line measured end to end: the real referee (wrangler dev, workerd) behind a real bad line
// (lagproxy.mjs: TCP, so late bytes hold up the rest, a lost one is sent again), and scripted devices that do what a
// phone does (engine.js's online path): each one moves its own man at once with its own steps (moveLocal) off the CPU's
// brain on its copy of the state, sends its stick, its spot and every press, reads the snapshots and the relays, and
// draws the others with the screen's own code (src/lib/btlive/netview.js) 60 times a second. Every device is in this
// one process, on one clock, so where a man really is on his own device is known exactly at every moment, and this
// reports, for each line:
//   ack      input to acknowledged: from a device sending an input to the first snapshot that has the referee's tick
//            on it (there and back, plus the wait for the referee's next tick)
//   own      his own man: how far the referee has him from where his own device said (ft), and how often more than a
//            foot off (the referee holds a device's word to what a man can run)
//   relay    how old another man's device's word is when it lands here (ms: his line up, the referee, this line down)
//   drawn    the other man as drawn against where he really is now: the error (ft, mean / p95), how old he looks (the
//            best-fit age, ms, while he's moving), and snaps (frames where the drawing jumps more than 0.6 ft past what
//            he really did in that frame), and the frames drawn off the snapshots instead of his device's word
//   ball     the snapshots' beat (the jitter buffer, ms), how often it ran dry (frames past the newest snapshot)
//   bytes    snapshots and relays a second, down, and inputs up
// ...and, in this process, the referee's own cost: a tick (the step and every device's snapshot) in microseconds.
//   cd live && npx wrangler dev --port 8796                    (then, from the repo root)
//   node scripts/btlive/net-bench.mjs --server=127.0.0.1:8796 [--profiles=rtt20,rtt60,rtt120,rtt200] [--secs=40]
//        [--mode=1v1|2v2] [--view=extrap:200,pct:0.8] [--json=FILE] [--tick-only]
import { createGame, cpuInput, moveLocal, HZ, MODES, modeKey } from '../../src/lib/btlive/index.js'
import { snapIn, applySnap, cosOf, relMsg, WIRE3 } from '../../src/lib/btlive/proto.js'
import { viewNew, viewSnap, viewRelay, viewFrame, ownShotBall, VIEW_OLD } from '../../src/lib/btlive/netview.js'
import { startProxy, PROFILES } from './lagproxy.mjs'
import { writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const arg = (k, d) => args.find(x => x.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d
const [SH, SP] = arg('server', '127.0.0.1:8796').replace(/^wss?:\/\//, '').split(':')
const PROF = arg('profiles', 'rtt20,rtt60,rtt120,rtt200').split(',')
const SECS = +arg('secs', 40), MODE = modeKey(arg('mode', '1v1'))
// --views=A;B;...: several ways of drawing, each one fed the same line (the first one's tick goes to the referee as vk)
const optOf = str => Object.fromEntries((str || '').split(',').filter(Boolean).map(kv => { const [k, v] = kv.split(':'); return [k, Number.isNaN(+v) ? v : +v] }))
// ('old': as the screen drew before 12-15; 'new': netview.js's own knobs; else knobs over the new ones)
const VIEWS = (arg('views', '') || arg('view', '') || 'old;new').split(';').map(v => ({ name: v, opt: v === 'old' ? VIEW_OLD : v === 'new' ? {} : optOf(v) }))
const STEP = 1000 / HZ, FRAME = 1000 / 60
const r2 = v => Math.round(v * 100) / 100
const clock = () => performance.now()

const pct = (a, p) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))] }
const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN)

// ── one scripted device ──
function device(id, port, room, all) {
  const D = { id, ws: null, me: -1, s: null, V: null, seat: null, k: 0, n: [0, 0, 0, 0, 0], d: [], rel: null, relAt: 0, ackK: -1, lastK: -1, hist: new Map(), wasLive: false, rtt: 0,
    sentAt: new Map(), claim: new Map(), ackDone: 0, hist0: [],   // (hist0: his own man on his own device: [t, x, y])
    m: { ack: [], own: [], ownOff: 0, ownN: 0, relay: [], bS: 0, bP: 0, bUp: 0, nS: 0, nP: 0, wDown: 0, wUp: 0, rew: [] },
    vks: new Map(),
    vm: VIEWS.map(() => ({ err: [], age: [], snaps: 0, frames: 0, snapF: 0, lag: [], dry: 0, pd: null, pt: null, ball: [], out: [], oi: 0, mf: 0 })),
    rels: [], own: null,   // (his own shots let go: when and from where; own: the one in the air here before the referee has it)
    // the referee's own clock (C: the moment it sent tick 0, on this process's clock, read off the proxy) and the ball
    // as it really was at each tick, for the ball as drawn against where it really was
    C: Infinity, bh: new Map(), on: false }
  const send = m => { if (D.ws?.readyState === 1) { const j = JSON.stringify(m); D.ws.send(j); if (D.s?.phase === 'live') D.m.bUp += j.length } }
  D.ws = new WebSocket(`ws://127.0.0.1:${port}/btlive/room/${room}`, { headers: { Origin: 'http://localhost:5199' } })
  D.ws.onopen = () => send({ t: 'hello', v: WIRE3, vid: id, name: id, pos: 'guard', build: {}, look: {}, mode: MODE, humans: MODES[MODE].seats })
  D.ws.onmessage = e => {
    const now = clock(), m = JSON.parse(e.data)
    if (m.t === 'sp') return send({ t: 'spr', c: m.c })
    if (m.t === 'pong') { D.rtt = now - m.c; return }
    if (m.t === 'seat') {
      D.seat = m; D.me = m.i
      const byTeam = [...Array(MODES[MODE].teams).keys()].map(t => m.seats.filter(x => x.team === t))
      D.s = createGame({ teams: byTeam.map((l, t) => l.map((x, slot) => ({ id: `t${t}p${slot}`, name: x.name, pos: x.pos, build: x.build }))), seed: m.seed, mode: MODE })
      D.Vs = VIEWS.map(v => viewNew(D.s.players.length, v.opt)); D.V = D.Vs[0]
      return
    }
    if (m.t === 'p' && D.V) {
      const other = all.find(o => o.me === m.i)
      const sent = other?.sentAt.get(m.k)
      if (D.s.phase === 'live' && sent != null) D.m.relay.push(now - sent)
      D.m.bP += e.data.length; D.m.nP++
      for (const V of D.Vs) viewRelay(V, m, now, D.me)
      return
    }
    if (m.t !== 's' || !D.s) return
    if (m.k <= D.lastK) return
    const live0 = D.s.phase === 'live'
    if (live0) { D.m.bS += e.data.length; D.m.nS++ }
    const x = snapIn(m, D.hist)
    if (!x) { D.ackK = -1; return }
    if (m.v === 2) D.ackK = m.k
    const gap = D.lastK >= 0 ? x.k - D.lastK : 0
    D.lastK = x.k
    // input to acknowledged: the newest input of his the referee had by this tick (ik)
    if (Number.isInteger(m.ik) && m.ik > D.ackDone) {
      for (let k = D.ackDone + 1; k <= m.ik; k++) { const t = D.sentAt.get(k); if (t != null && live0) D.m.ack.push(now - t) }
      // the rewind his inputs need: how far behind the referee's tick that stepped them his screen had the others (vk)
      const vk = D.vks.get(m.ik)
      if (vk != null && live0 && D.wasLive) D.m.rew.push((x.k - vk) * STEP)
      D.ackDone = m.ik
      // his own man: where the referee has him against where his device said, in the same input
      const c = D.claim.get(m.ik)
      if (c && x.ph === 'live' && D.wasLive) { const d = Math.hypot(x.p[D.me][0] - c[0], x.p[D.me][1] - c[1]); D.m.own.push(d); D.m.ownN++; if (d > 1) D.m.ownOff++ }
    }
    const mine = x.ph === 'live' && D.wasLive
    applySnap(D.s, x, mine ? D.me : -1)
    // his own shot in the air before the referee has it (as engine.js keeps it)
    const O = D.own
    if (O && mine && x.b.st === 'held' && x.b.holder === D.me && D.s.possN === O.pn && now - O.at < 1200 + Math.min(1500, D.rtt)) Object.assign(D.s.ball, O.b)
    else if (O) { D.own = null; D.s.ball.loc = undefined }
    D.wasLive = x.ph === 'live'
    D.bh.set(x.k, [x.b.x, x.b.y, x.b.z, x.b.st])
    // (it came in the chunk the proxy just let through, or one before it: the earliest of these is the referee's clock)
    if (D.lastEnq != null) D.C = Math.min(D.C, D.lastEnq - x.k * STEP)
    const pos = new Float32Array(D.s.players.length * 2)
    x.p.forEach((a, i) => { pos[i * 2] = a[0]; pos[i * 2 + 1] = a[1] })
    for (const V of D.Vs) viewSnap(V, x.k, gap, pos.slice(), [x.b.x, x.b.y, x.b.z], now)
    if (x.ph === 'over') send({ t: 'again' })
  }
  // his device's tick: the CPU's brain on his copy of the state picks the stick and the presses; his own man moves here
  let held = 0, lastShoot = false
  D.tick = now => {
    const s = D.s
    if (!s || D.me < 0) return
    const p = s.players[D.me], live = s.phase === 'live' && D.wasLive
    let inp = { mx: 0, my: 0 }
    try { inp = cpuInput(s, D.me, 'pro') } catch {}
    if (live) moveLocal(s, D.me, { mx: inp.mx || 0, my: inp.my || 0 }, 0.2)
    D.hist0.push([now, p.x, p.y]); if (D.hist0.length > 400) D.hist0.splice(0, 100)
    if (inp.shoot && !lastShoot) { D.n[0]++; D.rel = null; D.relAt = now + 450 + Math.random() * 250; D.relSn = D.n[0] }
    lastShoot = !!inp.shoot
    if (D.relAt && now >= D.relAt) {
      D.rel = relMsg(D.relSn, Math.random() < 0.45 ? 1 : 0.7); D.relAt = 0
      // (the ball leaves his hands here and now: engine.js letGo)
      const ob = p.act === 'gather' && live ? ownShotBall(p, p.shot, now) : null
      if (ob) { D.own = { b: ob, pn: s.possN, at: now }; Object.assign(s.ball, ob); if (D.on) D.rels.push([now, p.x, p.y]) }
    }
    if (inp.pass) D.n[1]++
    if (inp.steal) D.n[3]++
    if (inp.jump) D.n[4]++
    if (inp.dx || inp.dy) { D.n[2]++; D.d.push([r2(inp.dx), r2(inp.dy), inp.sp || 0]); if (D.d.length > 3) D.d.shift() }
    held = inp.shoot ? 1 : 0
    const k = ++D.k
    const msg = { t: 'in', k, mx: r2(inp.mx || 0), my: r2(inp.my || 0), x: r2(p.x), y: r2(p.y), vx: r2(p.vx), vy: r2(p.vy), h: held, n: [...D.n], sk: D.ackK, c: cosOf(p, 0), d: D.d }
    if (D.rel) msg.rel = D.rel
    const vk = D.V?.vkx ?? D.V?.rk
    // (the rewind is only ever for a man guarding the ball: kept for the inputs sent while another man had it)
    if (vk != null) { msg.vk = Math.floor(vk); if (s.ball.st === 'held' && s.ball.holder !== D.me) D.vks.set(k, msg.vk); if (k > 400) D.vks.delete(k - 400) }
    D.sentAt.set(k, now); D.claim.set(k, [msg.x, msg.y])
    if (k > 400) { D.sentAt.delete(k - 400); D.claim.delete(k - 400) }
    send(msg)
  }
  // his screen's frame: the others as drawn (each way of drawing), against where each really is on his own device now
  D.frame = now => {
    const s = D.s
    if (!s || !D.V) return
    const live = s.phase === 'live' && D.wasLive
    D.Vs.forEach((V, vi) => {
      const m = D.vm[vi]
      if (!viewFrame(V, s, D.me, now, live, D.rtt)) return
      if (!live) { m.pd = null; return }
      m.frames++; m.lag.push(V.lag); if (V.starve > 0) m.dry++
      if (D.on) m.ball.push([now, V.DB[0], V.DB[1], V.DB[2]])
      // his own shot: from letting go to the ball drawn out of his hands (up over 9 ft, or 2.5 ft away from him)
      while (m.oi < D.rels.length) {
        const [t, x, y] = D.rels[m.oi]
        if (V.DB[2] > 9 || Math.hypot(V.DB[0] - x, V.DB[1] - y) > 2.5) { m.out.push(now - t); m.oi++ } else if (now - t > 1500) { m.oi++ } else break
      }
      for (const o of all) {
        if (o === D || o.me < 0) continue
        const j = o.me, tr = truthAt(o, now)
        if (!tr || !o.wasLive) continue
        const dx = V.DX[j], dy = V.DY[j]
        m.err.push(Math.hypot(dx - tr[0], dy - tr[1])); m.mf++
        if (!V.mode[j]) m.snapF++
        // how old he looks: the moment on his own device he's drawn nearest to (while he's moving)
        const tb = truthAt(o, now - 50)
        if (tb && Math.hypot(tr[0] - tb[0], tr[1] - tb[1]) > 0.2) {
          let best = Infinity, at = 0
          for (let a = 0; a <= 800; a += 5) { const t = truthAt(o, now - a); if (!t) break; const e = Math.hypot(dx - t[0], dy - t[1]); if (e < best - 1e-6) { best = e; at = a } }
          m.age.push(at)
        }
        if (m.pd?.[j] && m.pt?.[j]) {
          const dd = Math.hypot(dx - m.pd[j][0], dy - m.pd[j][1]), dt = Math.hypot(tr[0] - m.pt[j][0], tr[1] - m.pt[j][1])
          if (dd - dt > 0.6 && dd < 8) m.snaps++
        }
        ;(m.pd ??= [])[j] = [dx, dy]; (m.pt ??= [])[j] = tr
      }
    })
  }
  return D
}
// where device o has its own man at time t (between its ticks, straight)
function truthAt(o, t) {
  const h = o.hist0
  if (!h.length || t < h[0][0]) return null
  for (let i = h.length - 1; i >= 0; i--) {
    if (h[i][0] <= t) {
      const a = h[i], b = h[i + 1]
      if (!b) return [a[1], a[2]]
      if (Math.hypot(b[1] - a[1], b[2] - a[2]) > 4) return [a[1], a[2]]
      const f = (t - a[0]) / (b[0] - a[0])
      return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
    }
  }
  return null
}

async function runProfile(name) {
  const P = PROFILES[name] ?? { rtt: 0, jit: 0, loss: 0 }
  const seats = MODES[MODE].seats
  const taps = [], proxies = await Promise.all([...Array(seats)].map((_, i) => startProxy({ target: { host: SH, port: +SP }, ...P, seed: `${name}-${i}`, tap: (...a) => taps[i]?.(...a) })))
  const room = 'N' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z0-9]/g, 'X').padEnd(5, 'X')
  const all = []
  for (let i = 0; i < seats; i++) { all.push(device(`bench${i}`, proxies[i].port, room, all)); await new Promise(r => setTimeout(r, 150)) }
  // (the referee's clock: each snapshot's tick against the moment the referee wrote it, the earliest of them)
  proxies.forEach((px, i) => { taps[i] = (dir, buf, t, out) => { const D = all[i]; if (!out) { if (D.on) D.m[dir === 'down' ? 'wDown' : 'wUp'] += buf.length } else if (dir === 'down') D.lastEnq = t } })
  // each device's own clock: a tick at HZ (drift-free), a frame at 60, a ping a second
  const t0 = clock()
  let tk = 0, fr = 0
  const loop = setInterval(() => {
    const now = clock()
    while (t0 + (tk + 1) * STEP <= now) { tk++; for (const D of all) D.tick(now) }
    while (t0 + (fr + 1) * FRAME <= now) { fr++; for (const D of all) D.frame(now) }
  }, 2)
  const ping = setInterval(() => { for (const D of all) if (D.ws.readyState === 1) D.ws.send(JSON.stringify({ t: 'ping', c: clock(), r: Math.round(D.rtt) || undefined })) }, 1000)
  // (a few seconds to settle, then measured)
  await new Promise(r => setTimeout(r, 3000))
  for (const D of all) { D.on = true; for (const k of Object.keys(D.m)) D.m[k] = Array.isArray(D.m[k]) ? [] : 0; for (const m of D.vm) for (const k of Object.keys(m)) m[k] = Array.isArray(m[k]) ? [] : typeof m[k] === 'number' ? 0 : null }
  const tm = clock()
  await new Promise(r => setTimeout(r, SECS * 1000))
  const secs = (clock() - tm) / 1000
  clearInterval(loop); clearInterval(ping)
  for (const D of all) try { D.ws.close() } catch {}
  await Promise.all(proxies.map(p => p.close()))
  const M = k => all.flatMap(D => D.m[k]), S = k => all.reduce((a, D) => a + D.m[k], 0)
  const liveS = Math.max(1, S('nS') / all.length / HZ)
  const out = {
    line: name, rtt: P.rtt, jit: P.jit, loss: P.loss, secs: +secs.toFixed(1), liveSecs: +liveS.toFixed(1),
    ackMs: { mean: +mean(M('ack')).toFixed(1), p50: +pct(M('ack'), 0.5).toFixed(1), p95: +pct(M('ack'), 0.95).toFixed(1) },
    ownFt: { mean: +mean(M('own')).toFixed(3), p95: +pct(M('own'), 0.95).toFixed(2), overFoot: +(S('ownOff') / Math.max(1, S('ownN')) * 100).toFixed(2) },
    rewindMs: { p50: pct(M('rew'), 0.5), p95: pct(M('rew'), 0.95), overCap: +(M('rew').filter(v => v > 250).length / Math.max(1, M('rew').length) * 100).toFixed(1) },
    relayMs: { mean: +mean(M('relay')).toFixed(1), p95: +pct(M('relay'), 0.95).toFixed(1) },
    views: VIEWS.map((v, vi) => {
      const VM = k => all.flatMap(D => D.vm[vi][k]), VS = k => all.reduce((a, D) => a + D.vm[vi][k], 0)
      const be = [], ba = []
      for (const D of all) {
        const at = kt => { const k0 = Math.floor(kt), A = D.bh.get(k0), B = D.bh.get(k0 + 1); if (!A || !B || A[3] === 'held' || B[3] === 'held') return null; const f = kt - k0; return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f] }
        for (const [t, x, y, z] of D.vm[vi].ball) {
          const kt = (t - D.C) / STEP, tr = at(kt)
          if (!tr) continue
          be.push(Math.hypot(x - tr[0], y - tr[1], z - tr[2]))
          let best = Infinity, ag = 0
          for (let a = 0; a <= 600; a += 5) { const u = at(kt - a / STEP); if (!u) break; const e = Math.hypot(x - u[0], y - u[1], z - u[2]); if (e < best - 1e-6) { best = e; ag = a } }
          ba.push(ag)
        }
      }
      return { view: v.name, shotOutMs: { p50: pct(VM('out'), 0.5), p95: pct(VM('out'), 0.95), n: VM('out').length }, ballFt: { mean: +mean(be).toFixed(2), p95: +pct(be, 0.95).toFixed(2) }, ballAgeMs: { p50: pct(ba, 0.5), p95: pct(ba, 0.95) }, drawnFt: { mean: +mean(VM('err')).toFixed(2), p95: +pct(VM('err'), 0.95).toFixed(2) }, drawnAgeMs: { p50: pct(VM('age'), 0.5), p95: pct(VM('age'), 0.95) },
        // (each other man on each screen: snaps a minute of him drawn, the share of his frames drawn off the snapshots)
        snapsPerMin: +(VS('snaps') / (VS('mf') / 60 / 60 || 1)).toFixed(1), offRelayPct: +(VS('snapF') / Math.max(1, VS('mf')) * 100).toFixed(1),
        bufMs: { mean: +mean(VM('lag')).toFixed(1), p95: +pct(VM('lag'), 0.95).toFixed(1) }, dryPct: +(VS('dry') / Math.max(1, VS('frames')) * 100).toFixed(2) }
    }),
    downBps: Math.round((S('bS') + S('bP')) / all.length / liveS), wireDownBps: Math.round(S('wDown') / all.length / secs), wireUpBps: Math.round(S('wUp') / all.length / secs), snapB: Math.round(S('bS') / Math.max(1, S('nS'))), snapHz: +(S('nS') / all.length / liveS).toFixed(1), relayHz: +(S('nP') / all.length / liveS).toFixed(1), upBps: Math.round(S('bUp') / all.length / liveS),
  }
  return out
}

// ── the referee's own cost, in this process: a tick (the step, the lag history, every device's snapshot) ──
async function tickCost() {
  const { BtLiveRoom } = await import('../../live/src/btlive.js')
  const res = {}
  for (const mode of ['1v1', '2v2']) {
    const r = new BtLiveRoom(null, {})
    const n = MODES[mode].seats
    const ws = [...Array(n)].map(() => ({ got: 0, send(d) { this.got += d.length }, close() {} }))
    ws.forEach((w, i) => r.onMessage(w, JSON.stringify({ t: 'hello', v: WIRE3, vid: `c${i}`, name: `C${i}`, pos: i % 2 ? 'big' : 'guard', build: {}, look: {}, mode, humans: n })))
    r.stop()
    const times = []
    let now = Date.now()
    for (let t = 0; t < HZ * 120; t++) {
      // (the devices quiet: the CPU plays every seat, as the referee's worst case: it runs the CPU's brain too)
      now += STEP
      const a = performance.now(); r.tickOnce(now); times.push((performance.now() - a) * 1000)
      if (r.g.phase === 'over') r.begin(), r.stop()
    }
    res[mode] = { meanUs: Math.round(mean(times)), p99Us: Math.round(pct(times, 0.99)), maxUs: Math.round(Math.max(...times)), budgetPct: +(mean(times) / (STEP * 1000) * 100).toFixed(2) }
  }
  return res
}

const results = { at: new Date().toISOString(), mode: MODE, views: VIEWS, tick: await tickCost(), lines: [] }
console.log(`referee tick cost (in Node): ${Object.entries(results.tick).map(([m, t]) => `${m} ${t.meanUs} us mean, p99 ${t.p99Us}, max ${t.maxUs} (${t.budgetPct}% of a ${STEP.toFixed(1)} ms tick)`).join('; ')}`)
if (!args.includes('--tick-only')) {
  for (const p of PROF) {
    const r = await runProfile(p)
    results.lines.push(r)
    console.log(`${p.padEnd(7)} ack ${r.ackMs.p50}/${r.ackMs.p95} ms | own ${r.ownFt.mean} ft (${r.ownFt.overFoot}% >1ft) | relay ${r.relayMs.mean}/${r.relayMs.p95} ms | rewind (${VIEWS[0].name}) ${Math.round(r.rewindMs.p50)}/${Math.round(r.rewindMs.p95)} ms, ${r.rewindMs.overCap}% past the 250 cap | down ${r.downBps} B/s JSON, ${r.wireDownBps} on the wire (${r.snapHz} snaps/s x ${r.snapB} B, ${r.relayHz} relays/s), up ${r.upBps} JSON, ${r.wireUpBps} wire | live ${r.liveSecs}s`)
    for (const v of r.views) console.log(`        ${v.view.padEnd(34)} drawn err ${v.drawnFt.mean}/${v.drawnFt.p95} ft, age ${v.drawnAgeMs.p50}/${v.drawnAgeMs.p95} ms, snaps ${v.snapsPerMin}/min, off-relay ${v.offRelayPct}% | ball err ${v.ballFt.mean}/${v.ballFt.p95} ft, age ${v.ballAgeMs.p50}/${v.ballAgeMs.p95} ms, own shot out ${Math.round(v.shotOutMs.p50)}/${Math.round(v.shotOutMs.p95)} ms (${v.shotOutMs.n}) | buf ${v.bufMs.mean} ms, dry ${v.dryPct}%`)
  }
}
if (arg('json', '')) writeFileSync(arg('json', ''), JSON.stringify(results, null, 2))
process.exit(0)
