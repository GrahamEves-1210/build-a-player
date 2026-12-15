// BLACKTOP LIVE online, the device's line to the referee (live/src/btlive.js): a WebSocket, with a lag harness for
// testing (it holds every message 150-400 ms each way, with jitter, and drops some), pings for the round trip, and
// the snapshots handed to the engine as they arrive. DEV only: nothing reaches a real game or queue.
//   ?btserver=ws://localhost:8787   the referee (wrangler dev); never the deployed worker from here
//   &btroom=TEST01                  the room code
//   &btlag=150-400&btjit=60&btdrop=0.05   the harness (one way, each direction)
//   &bttcp=1&btloss=0.04&btstall=500&btevery=5000   ...as a WebSocket really goes on bad wifi (TCP): nothing is ever lost
//        or out of order; a lost packet is sent again, so it and everything behind it wait (btloss: how often, a
//        retransmit of 200-450 ms); btstall: the whole line stops dead this long, about every btevery ms, then
//        everything held comes at once (each direction its own queue, base lag btlag ± btjit)
import { WIRE3 } from '../../lib/btlive/proto.js'

export function openNet({ server, room, hello, lag = null, onMsg, onState }) {
  const L = lag || { lo: 0, hi: 0, jit: 0, drop: 0 }
  const delay0 = () => (L.hi > 0 ? L.lo + Math.random() * (L.hi - L.lo) + (Math.random() - 0.5) * 2 * L.jit : 0)
  // (TCP-like: each direction in order, a loss holds the line up; a stall holds both)
  const TQ = { up: 0, down: 0, stallTo: 0, nextStall: L.stall ? performance.now() + L.every * (0.5 + Math.random()) : Infinity }
  const delay = (dir = 'down') => {
    if (!L.tcp) return delay0()
    const now = performance.now()
    if (now >= TQ.nextStall) { TQ.stallTo = now + L.stall; TQ.nextStall = TQ.stallTo + L.every * (0.5 + Math.random()) }
    let at = now + Math.max(0, delay0())
    if (L.loss && Math.random() < L.loss) at += 200 + Math.random() * 250
    if (at < TQ.stallTo) at = TQ.stallTo + Math.max(0, delay0()) * 0.25
    at = Math.max(at, TQ[dir])
    TQ[dir] = at
    return at - now
  }
  let ws = null, dead = false, tries = 0, timer = 0, hold = 0, heard = 0
  const stats = { sent: 0, got: 0, dropped: 0, rtt: 0, open: false, bin: 0, bout: 0, down: Infinity }   // (bin, bout: bytes heard and sent; down: how long the line was down before it came back, ms)
  const net = { stats, send, close, hello }
  // how good the line is, from the last few seconds: each ping's round trip (null: never answered inside 1.5 s), and
  // the longest the line went quiet. quality(): 'WEAK' | 'GOOD' | 'EXCELLENT'
  const PQ = [], QUIET = []
  let downAt = 0
  // a message only gets dropped if it can be: inputs and snapshots carry everything since the last one; a hello can't
  const droppable = t => t === 'in' || t === 's' || t === 'p'
  function connect() {
    if (dead) return
    const me = ws = new WebSocket(`${server.replace(/\/$/, '')}/btlive/room/${room}`)
    me.onopen = () => { if (ws !== me) return; tries = 0; heard = performance.now(); stats.down = downAt ? heard - downAt : Infinity; downAt = 0; stats.open = true; onState?.('open'); raw({ t: 'hello', v: WIRE3, ...net.hello }) }
    me.onmessage = e => {
      if (ws !== me) return
      { const t = performance.now(); if (t - heard > 250) QUIET.push([t, t - heard]); heard = t } stats.bin += e.data.length || 0
      let m; try { m = JSON.parse(e.data) } catch { return }
      if (!L.tcp && droppable(m.t) && L.drop && Math.random() < L.drop) { stats.dropped++; return }
      const d = delay('down')
      // the room timing the line (lag compensation, live/src/btlive.js): answered at once, never queued behind the
      // game (through the harness's hold like any message, so a dev line's lag is measured as the lag it is)
      const take = () => { if (dead) return; stats.got++; if (m.t === 'sp') { send({ t: 'spr', c: m.c }); return } onMsg(m) }
      if (d > 0) setTimeout(take, d); else take()
    }
    me.onclose = () => { if (ws === me) lost() }
    me.onerror = () => {}
  }
  // the line is gone (closed, or silent): drop this socket without waiting for its goodbye, and dial again
  function lost() {
    const old = ws; ws = null
    if (old) { old.onopen = old.onmessage = old.onclose = null; try { old.close() } catch {} }
    if (stats.open) downAt = performance.now()
    stats.open = false; onState?.('closed')
    clearTimeout(timer)
    if (!dead) { timer = setTimeout(connect, hold || Math.min(4000, 400 * 2 ** tries++)); hold = 0 }
  }
  function raw(m) { try { if (ws?.readyState === 1) { const j = JSON.stringify(m); ws.send(j); stats.sent++; stats.bout += j.length } } catch {} }
  function send(m) {
    if (!L.tcp && droppable(m.t) && L.drop && Math.random() < L.drop) { stats.dropped++; return }
    const d = delay('up')
    if (d > 0) setTimeout(() => raw(m), d); else raw(m)
  }
  function close() { dead = true; clearTimeout(timer); const old = ws; ws = null; if (old) { old.onclose = null; try { old.close(1000, 'bye') } catch {} } }
  // the round trip, every 2 s (the referee answers at once)
  // ...and a socket that has said nothing for 3 s is taken for dead (a phone's line can die without closing)
  const ping = setInterval(() => {
    const c = performance.now()
    PQ.push({ c, rtt: null }); while (PQ.length && c - PQ[0].c > 6000) PQ.shift()
    while (QUIET.length && c - QUIET[0][0] > 6000) QUIET.shift()
    send({ t: 'ping', c, r: stats.rtt || undefined, q: QN[net.quality()] })
    if (ws && stats.open && performance.now() - heard > 3000) lost()
  }, 1000)
  const stop = net.close
  net.close = () => { clearInterval(ping); stop() }
  net.pong = m => { stats.rtt = Math.round(performance.now() - m.c); const x = PQ.find(o => o.c === m.c); if (x) x.rtt = stats.rtt }
  // WEAK: slow (over 200 ms there and back), uneven (jitter over 60 ms), pings lost, or the line stopping dead (a gap
  // over 600 ms); EXCELLENT: quick and steady (under 90 ms, jitter under 20 ms, nothing lost or stalled); GOOD between
  net.quality = () => {
    if (!stats.open) return 'WEAK'
    const now = performance.now()
    const done = PQ.filter(o => o.rtt != null || now - o.c > 1500)
    if (done.length < 2) return stats.rtt && stats.rtt < 200 ? 'GOOD' : 'WEAK'
    const r = done.filter(o => o.rtt != null).map(o => o.rtt), lost = (done.length - r.length) / done.length
    const mean = r.reduce((a, v) => a + v, 0) / (r.length || 1)
    let jit = 0; for (let i = 1; i < r.length; i++) jit += Math.abs(r[i] - r[i - 1]); jit /= Math.max(1, r.length - 1)
    const gap = Math.max(0, now - heard, ...QUIET.map(q => q[1]))
    if (!r.length || mean > 200 || jit > 60 || lost > 0.15 || gap > 600) return 'WEAK'
    if (mean < 90 && jit < 20 && lost === 0 && gap < 250) return 'EXCELLENT'
    return 'GOOD'
  }
  // DEV: the line goes down (as a phone losing signal would) and comes back after ms
  net.drop = (ms = 0) => { hold = ms; lost() }
  connect()
  return net
}

const QN = { WEAK: 0, GOOD: 1, EXCELLENT: 2 }
export const NET_Q = ['WEAK', 'GOOD', 'EXCELLENT']

// the harness and the server from the address (dev server only)
export function netFromUrl(q) {
  if (!import.meta.env.DEV) return null
  const server = q.get('btserver'), room = (q.get('btroom') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  if (!server || !/^wss?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\/?$/.test(server) || room.length !== 6) return null
  const [lo, hi] = (q.get('btlag') || '0-0').split('-').map(Number)
  return { server, room, lag: { lo: lo || 0, hi: hi || lo || 0, jit: Number(q.get('btjit')) || 0, drop: Math.min(0.5, Number(q.get('btdrop')) || 0),
    tcp: q.get('bttcp') === '1', loss: Math.min(0.5, Number(q.get('btloss')) || 0), stall: Number(q.get('btstall')) || 0, every: Math.max(500, Number(q.get('btevery')) || 5000) } }
}
