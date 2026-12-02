// A queue for a live mode (live/src/auction.js, live/src/compete.js): who's waiting,
// oldest first. Full starts it at once; two or more start when the countdown
// (back to the full count with every join) runs out, or when anyone asks.

export const code6 = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 32]).join('')
export const str = (v, n = 40) => (typeof v === 'string' ? v.slice(0, n) : '')
export const send = (ws, msg) => { try { ws.send(JSON.stringify(msg)) } catch {} }
export const parse = data => { try { const m = JSON.parse(data); return m && typeof m === 'object' ? m : null } catch { return null } }
// (streak: his win streak in the mode he's queued for, streak.js: an account's from the server, set at his hello)
export const pub = h => ({ vid: str(h.vid), name: str(h.name, 24) || 'Guest', uid: str(h.uid, 64) || null, cos: h.cos && typeof h.cos === 'object' ? h.cos : null, streak: cleanStreak(h.streak) })
// A seat's key: a secret only the device holding the seat knows (src/lib/blacktopServer.js
// liveSocket sends it with every hello). Seat ids (vids) are shown to everyone, so without it
// anyone could say hello as you, push you out of your seat and quit for you. A seat taken
// without a key (an older app) has none to check.
export const key = m => str(m?.key, 64) || null
export const keyOk = (keys, vid, k) => !keys?.[vid] || keys[vid] === k
export const reject = (ws, why = 'seat') => { send(ws, { t: 'taken', why }); try { ws.close(1000, 'seat taken') } catch {} }
import { whoIs } from './auth.js'
import { competeMode } from '../../src/lib/competeCore.js'
import { cleanStreak, seatStreak } from './streak.js'
export const accept = (self, geo = null) => {
  const [client, server] = Object.values(new WebSocketPair())
  server.accept()
  server.geo = geo              // (where the line came in from: place.js, for a queue that places its rooms)
  server.addEventListener('message', e => self.onMessage(server, e.data))
  const bye = () => self.onClose(server)
  server.addEventListener('close', bye); server.addEventListener('error', bye)
  return new Response(null, { status: 101, webSocket: client })
}
// one seat a device (and one an account): a second tab or an alt on the same phone can't
// fill a pool to farm it (src/lib/live.js liveElsewhere does the same on the device)
export const ONE_PER_DEVICE = true

// How many are waiting here, for the menus' "3 searching" (live/src/games.js keeps them).
// Only the number goes, and only when it changes (or once a minute while it's above zero,
// so one a redeploy cut off goes stale there instead of standing for ever).
export function countPoster(env, key) {
  let last = -1, timer = null
  const post = n => {
    if (!env.GAMES) return
    const ns = env.GAMES
    ns.get(ns.idFromName('blacktop')).fetch('https://games/count', { method: 'POST', body: JSON.stringify({ key, n }) }).catch(() => {})
  }
  return n => {
    if (n !== last) { last = n; post(n) }
    if (n > 0 && !timer) timer = setInterval(() => post(last), 60000)
    if (n === 0 && timer) { clearInterval(timer); timer = null }
  }
}

// cfg: { size, min, fillSecs, room: env binding name of the room class, kind: 'cp' / 'au' for the counts,
//        streak: 'auction' / 'blacktop', the win streak each seat shows (streak.js); none: no streak shown }
export class BaseQueue {
  constructor(state, env, cfg) {
    this.env = env; this.cfg = cfg
    this.conns = new Map()      // ws → { ...pub, dev, ts }
    this.sport = null; this.pos = null; this.mode = null
    this.timer = null; this.startsAt = null
  }
  async fetch(req) {
    const url = new URL(req.url)
    this.sport ??= url.searchParams.get('sport'); this.pos ??= url.searchParams.get('pos')
    // a sport with pools of its own (soccer's TOP DIVISIONS / WORLD CUP: competeCore COMPETE_MODES); null for the others
    this.mode ??= competeMode(this.sport, url.searchParams.get('mode'))
    if (this.cfg.kind && !this.count) this.count = countPoster(this.env, `${this.cfg.kind}:${this.sport}-${this.pos}${this.mode ? `-${this.mode}` : ''}`)
    return accept(this)
  }
  waiting() {
    const seen = new Set()
    return [...this.conns.values()].sort((a, b) => a.ts - b.ts).filter(p => {
      const keys = [p.uid && `u:${p.uid}`, ONE_PER_DEVICE && p.dev && `d:${p.dev}`].filter(Boolean)
      if (keys.some(k => seen.has(k))) return false
      keys.forEach(k => seen.add(k)); return true
    })
  }
  state() { return { t: 'queue', list: this.waiting().map(pub), startsIn: this.startsAt ? Math.max(0, this.startsAt - Date.now()) : null, size: this.cfg.size } }
  broadcast() { const s = this.state(); for (const ws of this.conns.keys()) send(ws, s); this.count?.(s.list.length) }
  rearm(joined) {
    const n = this.waiting().length
    if (n < this.cfg.min) { clearTimeout(this.timer); this.timer = null; this.startsAt = null; return }
    if (joined || !this.timer) {
      clearTimeout(this.timer)
      this.startsAt = Date.now() + this.cfg.fillSecs * 1000
      this.timer = setTimeout(() => this.makeMatch(), this.cfg.fillSecs * 1000)
    }
  }
  async onMessage(ws, data) {
    const m = parse(data); if (!m) return
    if (m.t === 'hello') {
      // the name and account come from the player's session, not from what the phone says
      const who = await whoIs(m.token, this.env)
      const p = { ...pub(m), uid: who.uid, name: who.name, streak: await seatStreak(this.env, this.cfg.streak, who.uid, m.streak), dev: str(m.dev, 64), key: key(m), ts: Date.now() }
      if (!p.vid) return
      // a reconnect replaces the old connection, but only with the same key
      for (const [w, q] of this.conns) if (q.vid === p.vid && w !== ws && q.key && q.key !== p.key) return reject(ws)
      for (const [w, q] of this.conns) if (q.vid === p.vid && w !== ws) { p.ts = q.ts; this.conns.delete(w); try { w.close(1000, 'replaced') } catch {} }
      this.conns.set(ws, p)
      if (this.waiting().length >= this.cfg.size) return this.makeMatch()
      this.rearm(true); this.broadcast()
      return
    }
    if (m.t === 'fill' && this.conns.has(ws) && this.waiting().length >= this.cfg.min) return this.makeMatch()
  }
  async makeMatch() {
    clearTimeout(this.timer); this.timer = null; this.startsAt = null
    const list = this.waiting().slice(0, this.cfg.size)
    if (list.length < this.cfg.min) return this.broadcast()
    const code = code6()
    const players = list.map(pub)
    const keys = Object.fromEntries(list.map(p => [p.vid, p.key || null]))
    const ns = this.env[this.cfg.room]
    await ns.get(ns.idFromName(code)).fetch('https://live/init', { method: 'POST', body: JSON.stringify({ code, sport: this.sport, pos: this.pos, ...(this.mode ? { mode: this.mode } : {}), players, keys }) })
    const vids = new Set(players.map(p => p.vid))
    for (const [ws, p] of this.conns) if (vids.has(p.vid)) { send(ws, { t: 'match', code, players }); this.conns.delete(ws); try { ws.close(1000, 'matched') } catch {} }
    this.rearm(false); this.broadcast()
  }
  onClose(ws) {
    if (!this.conns.delete(ws)) return
    this.rearm(false); this.broadcast()
  }
}
