// Blacktop games anyone can watch: the Blacktop menu lists them under each mode
// (1v1, 2v2, 3v3). Only games between real players, once they've tipped off, and
// only ones where every seat is locked to its own phone (index.js Room.watchable);
// a practice run against CPUs is never listed. Each Room posts its game here at the
// tip-off and at every check-up (the score its players see, how many are watching),
// and takes it down when it's over or everyone in it has gone.
//
// The menu keeps a socket open here and gets the whole list whenever it changes.
// The sockets hibernate (a menu left open costs nothing while nothing happens), so
// the list lives in storage too, for when this wakes back up.
//
// The counts: how many are waiting in each Compete and Trait Auction queue and each
// Blacktop lobby, so the menus can show "3 searching" without anyone joining. Each
// queue posts its own number here when it changes (and every minute while it's above
// zero); the menus listen on /counts and get only the numbers, never who.

import { send, str } from './queue.js'

const LEAVE_DAY = 24 * 60 * 60 * 1000, LEAVE_FREE = 2, LEAVE_MS = 5 * 60 * 1000, LEAVE_MAX = 30 * 60 * 1000   // (the leavers' cooldown)
const STALE_MS = 2 * 60 * 1000     // a game that hasn't checked in for two minutes is gone
const PER_SIZE = 12                // the most one mode lists
const MAX_GAMES = 120
const COUNT_STALE_MS = 3 * 60 * 1000   // a queue that hasn't posted for three minutes is empty (a redeploy drops them)
const COUNT_EVERY_MS = 3000            // the menus hear the counts at most this often
const COUNT_KEY = /^(cp|au):[a-z]{2,8}-[a-z]{2,8}(-[a-z]{2,8})?$|^bt:([123]|koth)$|^sx:1$/   // (sx:1: Sixty Feet's lobby)   // (soccer's: cp:soccer-st-current / -alltime; baseball's: cp:baseball-bat-current … cp:baseball-pit-alltime)

const sizeOf = v => (v === 1 || v === 2 ? v : 3)
const scoreOf = s => (Array.isArray(s) && s.length === 2 && s.every(n => Number.isInteger(n) && n >= 0 && n <= 99) ? [s[0], s[1]] : null)
const cosOf = c => (c && typeof c === 'object' ? Object.fromEntries(['avatar', 'nameColor', 'nameFx', 'plate'].filter(k => typeof c[k] === 'string').map(k => [k, c[k].slice(0, 40)])) : null)

export class Games {
  constructor(state) {
    this.state = state
    this.games = new Map()          // code → { code, size, players, score, pn, started, watchers, ts }
    this.counts = {}                // 'cp:nfl-qb' | 'au:bucket-big' | 'bt:3' → { n, ts }
    this.countTimer = null; this.countSent = 0
    state.blockConcurrencyWhile(async () => {
      const rows = await state.storage.list({ prefix: 'g:' })
      for (const g of rows.values()) if (g?.code) this.games.set(g.code, g)
      this.counts = (await state.storage.get('counts')) || {}
    })
  }
  // Leaving games early (12-15, owner: "repeated quitting/leaving mid-game earns a short queue cooldown"). The third
  // early exit inside a day sits him out LEAVE_MS from that exit, each one after it LEAVE_MS more (at most LEAVE_MAX).
  // Keys: u:<account>, v:<device's seat id>
  async leaves(k) { const now = Date.now(); return ((await this.state.storage.get(`lv:${k}`)) || []).filter(t => now - t < LEAVE_DAY) }
  async leave(keys) {
    for (const k of keys.filter(k => typeof k === 'string' && /^[uv]:[\w-]{1,64}$/.test(k)).slice(0, 8)) {
      const list = [...(await this.leaves(k)), Date.now()].slice(-20)
      await this.state.storage.put(`lv:${k}`, list)
    }
  }
  async cooldown(keys) {
    let until = 0
    for (const k of keys.filter(k => typeof k === 'string' && /^[uv]:[\w-]{1,64}$/.test(k)).slice(0, 4)) {
      const list = await this.leaves(k)
      if (list.length >= LEAVE_FREE + 1) until = Math.max(until, list[list.length - 1] + Math.min(LEAVE_MAX, LEAVE_MS * (list.length - LEAVE_FREE)))
    }
    return until > Date.now() ? until : 0
  }
  async fetch(req) {
    const url = new URL(req.url)
    // a Room, about its game (only ever from inside: the Worker sends the public here as sockets)
    if (url.pathname === '/update' && req.method === 'POST') {
      const b = await req.json().catch(() => null)
      if (b && typeof b.code === 'string') await this.update(b)
      return new Response('ok')
    }
    // a queue or lobby, about how many are waiting in it (only from inside, too)
    if (url.pathname === '/count' && req.method === 'POST') {
      const b = await req.json().catch(() => null)
      if (b && typeof b.key === 'string' && COUNT_KEY.test(b.key)) await this.setCount(b.key, b.n)
      return new Response('ok')
    }
    // Blacktop Live's leavers (btlive.js book, only from inside): each early exit kept a day; and a lobby asking how
    // long a man still has to wait before he can take a seat (cooldown)
    if (url.pathname === '/leave' && req.method === 'POST') {
      const b = await req.json().catch(() => null)
      if (b && Array.isArray(b.keys)) await this.leave(b.keys)
      return new Response('ok')
    }
    if (url.pathname === '/cooldown' && req.method === 'POST') {
      const b = await req.json().catch(() => null)
      return Response.json({ until: b && Array.isArray(b.keys) ? await this.cooldown(b.keys) : 0 })
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('watch list', { status: 426 })
    const [client, server] = Object.values(new WebSocketPair())
    // the counts' listeners: just the numbers
    if (url.pathname === '/counts') {
      this.state.acceptWebSocket(server, ['counts'])
      send(server, this.countsMsg())
      return new Response(null, { status: 101, webSocket: client })
    }
    this.state.acceptWebSocket(server, ['games'])
    await this.prune()
    send(server, this.list())
    return new Response(null, { status: 101, webSocket: client })
  }
  // the menu only listens; anything it says is ignored
  webSocketMessage() {}
  webSocketClose(ws) { try { ws.close() } catch {} }
  webSocketError(ws) { try { ws.close() } catch {} }
  async update(b) {
    const code = str(b.code, 8)
    if (b.over) {
      if (!this.games.delete(code)) return
      await this.state.storage.delete(`g:${code}`)
    } else {
      if (!this.games.has(code) && this.games.size >= MAX_GAMES) return
      // (Sixty Feet's games: kind 'sixty' and no size (Blacktop's menu groups by size and passes them by), the inning
      // in place of a possession)
      const sixty = b.kind === 'sixty'
      const g = sixty ? {
        code, kind: 'sixty', started: Number(b.started) || Date.now(), score: scoreOf(b.score), inning: Math.max(1, Math.min(99, b.inning | 0)), half: b.half === 1 ? 1 : 0,
        outs: Math.max(0, Math.min(2, b.outs | 0)), home: b.home === 1 ? 1 : 0, watchers: Math.max(0, b.watchers | 0), ts: Date.now(),
        players: (Array.isArray(b.players) ? b.players : []).slice(0, 2).map(p => ({ name: str(p?.name, 24) || 'Guest', uid: str(p?.uid, 64) || null, cos: cosOf(p?.cos), cpu: !!p?.cpu })),
      } : {
        code, size: sizeOf(b.size), started: Number(b.started) || Date.now(), score: scoreOf(b.score), pn: Math.max(0, b.pn | 0),
        watchers: Math.max(0, b.watchers | 0), ts: Date.now(),
        players: (Array.isArray(b.players) ? b.players : []).slice(0, 6).map(p => ({
          name: str(p?.name, 24) || 'Guest', uid: str(p?.uid, 64) || null, cos: cosOf(p?.cos),
          team: p?.team === 1 ? 1 : 0, pos: p?.pos === 'big' ? 'big' : 'guard', cpu: !!p?.cpu,
        })),
      }
      this.games.set(code, g)
      await this.state.storage.put(`g:${code}`, g)
    }
    await this.prune()
    this.broadcast()
  }
  async prune() {
    const now = Date.now()
    const old = [...this.games.values()].filter(g => now - g.ts > STALE_MS).map(g => g.code)
    if (!old.length) return
    for (const code of old) this.games.delete(code)
    await this.state.storage.delete(old.map(code => `g:${code}`))
  }
  // newest first in each mode; ts (the last check-in) lets the menu drop one that goes quiet
  list() {
    const all = [...this.games.values()].sort((a, b) => b.started - a.started)
    const games = [...[1, 2, 3].flatMap(size => all.filter(g => !g.kind && g.size === size).slice(0, PER_SIZE)), ...all.filter(g => g.kind === 'sixty').slice(0, PER_SIZE)]
    return { t: 'games', now: Date.now(), games }
  }
  broadcast() {
    const msg = this.list()
    // a list socket from before the counts (no tag) still gets it
    for (const ws of this.state.getWebSockets()) if (!this.state.getTags(ws).includes('counts')) send(ws, msg)
  }
  async setCount(k, n) {
    n = Math.max(0, Math.min(99, n | 0))
    const was = this.counts[k]?.n ?? 0
    if (n) this.counts[k] = { n, ts: Date.now() }; else delete this.counts[k]
    await this.state.storage.put('counts', this.counts)
    if (n !== was) this.pushCounts()
  }
  // only the numbers above zero, and only the fresh ones
  countsMsg() {
    const now = Date.now(), counts = {}
    for (const [k, c] of Object.entries(this.counts)) if (c?.n > 0 && now - c.ts < COUNT_STALE_MS) counts[k] = c.n
    return { t: 'counts', counts }
  }
  // at most one push every few seconds: a busy queue's comings and goings ride together
  pushCounts() {
    if (this.countTimer) return
    const wait = Math.max(0, this.countSent + COUNT_EVERY_MS - Date.now())
    this.countTimer = setTimeout(() => {
      this.countTimer = null; this.countSent = Date.now()
      const msg = this.countsMsg()
      for (const ws of this.state.getWebSockets('counts')) send(ws, msg)
    }, wait)
  }
}
