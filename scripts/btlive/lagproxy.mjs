// BLACKTOP LIVE online: a bad line, for real. A TCP proxy between a device (a browser tab, or net-bench's scripted
// clients) and the referee (wrangler dev) that holds every byte the way a real line does: a WebSocket is TCP, so
// nothing is ever lost or out of order; a late packet holds up everything behind it (head-of-line), and a lost one is
// sent again (about a round trip and a bit later, now and then the full retransmit timeout: 200 ms+).
//   rtt     the round trip (ms; half each way)
//   jit     jitter, one way: each chunk's extra delay is exponential with this mean (ms), capped at 4x
//   loss    the chance a chunk is lost and sent again (0-1)
//   seed    the rolls (the same seed, the same line)
// As a module: startProxy({ port, target: { host, port }, rtt, jit, loss, seed }) -> { port, close() }
// As a command (a tab through a bad line, the other straight):
//   node scripts/btlive/lagproxy.mjs --port=8797 --target=8796 --rtt=200 --jit=30 --loss=0.01
//   ...then ?btserver=ws://localhost:8797 on that tab
import net from 'node:net'
import { pathToFileURL } from 'node:url'

function rng(seed) {
  let a = 0
  for (const ch of String(seed)) a = (Math.imul(a ^ ch.charCodeAt(0), 2654435761) >>> 0)
  a ||= 1
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// the line profiles the bench runs (jitter grows with distance, as it does on real lines)
export const PROFILES = {
  'rtt20': { rtt: 20, jit: 3, loss: 0.01 },
  'rtt60': { rtt: 60, jit: 8, loss: 0.01 },
  'rtt120': { rtt: 120, jit: 15, loss: 0.01 },
  'rtt200': { rtt: 200, jit: 25, loss: 0.01 },
}

// (tap(dir, buf, t, out): each chunk as it comes into the proxy (out false), 'up' from the device, 'down' from the
// referee, and again as it goes on (out true, t still the moment it came in): the bench reads the referee's own clock
// and the bytes on the wire off it. The line itself may be compressed, permessage-deflate, as a browser's is)
export function startProxy({ port = 0, target, rtt = 0, jit = 0, loss = 0, seed = 'line', tap = null }) {
  const R = rng(seed)
  const oneWay = () => rtt / 2 + (jit > 0 ? Math.min(4 * jit, -Math.log(1 - R()) * jit) : 0)
  const socks = new Set()
  // one direction: chunks out in order, each no sooner than its own delay, never before the one ahead of it
  function pipe(from, to, dir) {
    // (one queue and one timer a direction: timers set for nearly the same moment can fire out of order)
    let at = 0, timer = null, ended = false
    const q = []
    const drain = () => {
      timer = null
      const now = performance.now()
      while (q.length && q[0][0] <= now + 0.5) { const [, buf, t0] = q.shift(); tap?.(dir, buf, t0, true); if (!to.destroyed) to.write(buf) }
      if (q.length) timer = setTimeout(drain, Math.max(0, q[0][0] - performance.now()))
      else if (ended) to.end()
    }
    from.on('data', buf => {
      const now = performance.now()
      tap?.(dir, buf, now, false)
      let t = now + oneWay()
      // lost: sent again after the sender hears of it (three later packets, about a round trip on), or, now and then
      // with nothing behind it to tell, after the retransmit timeout
      if (loss > 0 && R() < loss) t += R() < 0.75 ? rtt + 20 + R() * 40 : Math.max(200, rtt * 1.5 + 50)
      t = Math.max(t, at); at = t
      q.push([t, buf, now])
      if (!timer) timer = setTimeout(drain, Math.max(0, q[0][0] - now))
    })
    from.on('end', () => { ended = true; if (!timer && !q.length) to.end() })
  }
  const server = net.createServer(c => {
    c.setNoDelay(true)
    const u = net.connect(target.port, target.host || '127.0.0.1')
    u.setNoDelay(true)
    socks.add(c); socks.add(u)
    pipe(c, u, 'up'); pipe(u, c, 'down')
    const kill = () => { c.destroy(); u.destroy(); socks.delete(c); socks.delete(u) }
    c.on('error', kill); u.on('error', kill); c.on('close', kill); u.on('close', kill)
  })
  return new Promise(res => server.listen(port, '127.0.0.1', () => res({
    port: server.address().port,
    close: () => new Promise(r => { for (const s of socks) s.destroy(); server.close(() => r()) }),
  })))
}

if (/lagproxy\.mjs$/.test(process.argv[1] || '') && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k, d) => process.argv.find(x => x.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d
  const p = PROFILES[arg('profile', '')] ?? {}
  const o = { port: +arg('port', 8797), target: { host: '127.0.0.1', port: +arg('target', 8796) }, rtt: +arg('rtt', p.rtt ?? 200), jit: +arg('jit', p.jit ?? 25), loss: +arg('loss', p.loss ?? 0.01), seed: arg('seed', 'line') }
  const px = await startProxy(o)
  console.log(`lag proxy on :${px.port} -> :${o.target.port}  rtt ${o.rtt} ms, jitter ${o.jit} ms, loss ${o.loss * 100}%`)
}
