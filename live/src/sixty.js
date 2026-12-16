// SIXTY FEET: the lobby (one, shared: idFromName('sixty')). Modelled on index.js Lobby, two spots a table (A and B):
// a full table counts down MATCH FOUND (GO_MS), then makes a SixtyRoom (sixtyRoom.js) near its two players (place.js
// hintFor) and sends both there with their seat keys. One spot a player, an account and a device (clash); the name and
// the account come from the session (whoIs), the streak from the server (seatStreak 'sixty'); a man who's left too
// many live games today sits out first (games.js /cooldown, shared with Blacktop). PRACTICE: a room against the CPU at
// once, booking nothing. The kill switch: env SIXTY_LIVE "0" turns every hello away ({ t: 'err', code: 'off' }).
//
// device → lobby
//   hello    { vid, key, token?, dev?, streak?, cos? }    who he is (the name and account from token, never the phone)
//   seat     { table, spot: 'a'|'b'|null }                 take a spot (null: stand up; `slot` is read too)
//   chat     { text }                                      a line to his table (to everyone when he has no spot)
//   practice {}                                            against the CPU, now
// lobby → device
//   lobby    { tables: [{ id, spots: { a, b }, go? }], here: [pub] }    (go: ms left of MATCH FOUND)
//   match    { code, seat, key, players, table, practice? } go to /sixty/room/<code>, seat: his index in players (the
//                                                          room's seat), key: his own seat key back (hello with it)
//   bumped   { why?: 'account'|'device'|'cooldown', mins? } that spot isn't his
//   chat     { from, name, uid, cos, text, ts, table }
//   taken    { why: 'seat' }                               another device holds this seat with another key
//   err      { code: 'off' }
import { whoIs } from './auth.js'
import { seatStreak } from './streak.js'
import { countPoster, ONE_PER_DEVICE, code6, str, send, parse, pub, key, reject } from './queue.js'
import { geoOf, hintFor } from './place.js'

const SLOTS = ['a', 'b']
const MAX_TABLES = 4
const GO_MS = 3000
const HOLD_MS = 60000
export const sixtyOn = env => String(env?.SIXTY_LIVE ?? '1') !== '0'

export class SixtyLobby {
  static GO_MS = GO_MS
  constructor(state, env) {
    this.env = env
    this.conns = new Map()      // ws → player { ...pub, key, dev, geo }
    this.tables = {}            // n → { spots: { a|b → player & { at } }, held: { a|b → { ...pub, key, until } }, go, making }
  }
  T(n) { return (this.tables[n] ??= { spots: {}, held: {}, go: null, making: false }) }
  ids() { return Object.keys(this.tables).map(Number).sort((a, b) => a - b) }
  holds(n = null) { const now = Date.now(); return (n == null ? this.ids() : [n]).flatMap(t => Object.entries(this.T(t).held).filter(([, h]) => h.until > now).map(([id, h]) => [id, h, t])) }
  allSpots() { return this.ids().flatMap(t => Object.entries(this.T(t).spots).map(([id, s]) => [id, s, t])) }
  placeOf(vid) { const s = this.allSpots().find(([, p]) => p.vid === vid) ?? this.holds().find(([, h]) => h.vid === vid); return s ? { t: s[2], id: s[0] } : null }
  clash(p) {
    const others = [...this.allSpots().map(([, s]) => s), ...this.holds().map(([, h]) => h)].filter(q => q.vid !== p.vid)
    if (p.uid && others.some(q => q.uid === p.uid)) return 'account'
    if (ONE_PER_DEVICE && p.dev && others.some(q => q.dev === p.dev)) return 'device'
    return null
  }
  drop(vid) { for (const t of this.ids()) { const T = this.T(t); for (const id of SLOTS) { if (T.spots[id]?.vid === vid) delete T.spots[id]; if (T.held[id]?.vid === vid) delete T.held[id] } } }
  taken(t) { return Object.keys(this.T(t).spots).length + this.holds(t).length }
  full(t) { return SLOTS.every(id => this.T(t).spots[id]) }
  visible() {
    const busy = this.ids().filter(t => this.taken(t) > 0)
    const free = [...Array(MAX_TABLES).keys()].map(i => i + 1).find(t => !busy.includes(t))
    return free ? [...busy, free] : busy
  }
  shown(t) {
    const now = Date.now(), T = this.T(t)
    return Object.fromEntries(SLOTS.map(id => { const h = T.spots[id] ?? (T.held[id]?.until > now ? T.held[id] : null); return [id, h ? pub(h) : null] }))
  }
  state() {
    return { t: 'lobby', tables: this.visible().map(id => ({ id, spots: this.shown(id), ...(this.T(id).go ? { go: Math.max(0, this.T(id).go.ends - Date.now()) } : {}) })), here: [...this.conns.values()].map(pub) }
  }
  broadcast(msg) {
    for (const ws of this.conns.keys()) send(ws, msg)
    if (msg?.t === 'lobby') { this.count ??= countPoster(this.env, 'sx:1'); this.count(msg.tables.reduce((n, x) => n + Object.values(x.spots).filter(Boolean).length, 0)) }
  }
  // a full table without a countdown starts one; one no longer full loses it (GO_MS 0: due now)
  settle() {
    const now = []
    for (const t of this.ids()) {
      const T = this.T(t)
      if (T.making) continue
      if (this.full(t)) {
        if (T.go) continue
        if (SixtyLobby.GO_MS <= 0) { now.push(t); continue }
        const go = T.go = { ends: Date.now() + SixtyLobby.GO_MS, who: SLOTS.map(id => T.spots[id].vid).join() }
        go.timer = setTimeout(() => this.tipOff(t, go), SixtyLobby.GO_MS)
      } else if (T.go) { clearTimeout(T.go.timer); T.go = null }
    }
    return now
  }
  async tipOff(t, go) {
    const T = this.T(t)
    if (T.go !== go) return
    T.go = null
    if (!this.full(t) || SLOTS.map(id => T.spots[id].vid).join() !== go.who) { this.settle(); this.broadcast(this.state()); return }
    try { await this.makeMatch(t) } catch { this.settle(); this.broadcast(this.state()) }
  }
  async changed() {
    const now = this.settle()
    this.broadcast(this.state())
    for (const t of now) if (this.full(t)) await this.makeMatch(t)
  }
  room(code, hint) { const ns = this.env.SIXTY_ROOM; return ns.get(ns.idFromName(code), hint ? { locationHint: hint } : undefined) }
  async fetch(req) {
    const url = new URL(req.url)
    // a rematch (sixtyRoom.js): both spots of a table held for the two of them for a minute
    if (url.pathname === '/hold' && req.method === 'POST') {
      const b = await req.json().catch(() => null)
      const players = Array.isArray(b?.players) ? b.players.slice(0, 2) : []
      if (players.length !== 2 || players.some(p => this.placeOf(str(p.vid)) || this.clash(pub(p)))) return Response.json({ ok: false })
      const want = Number.isInteger(b.table) && b.table >= 1 && b.table <= MAX_TABLES ? b.table : 1
      const now = Date.now()
      for (const t of [want, ...[...Array(MAX_TABLES).keys()].map(i => i + 1).filter(x => x !== want)]) {
        if (this.taken(t) > 0) continue
        const T = this.T(t)
        players.forEach((p, i) => { T.held[SLOTS[i]] = { ...pub(p), dev: str(p.dev, 64) || null, key: b.keys?.[p.vid] ?? null, until: now + HOLD_MS } })
        this.broadcast(this.state())
        return Response.json({ ok: true, table: t })
      }
      return Response.json({ ok: false })
    }
    const [client, server] = Object.values(new WebSocketPair())
    server.accept()
    server.geo = geoOf(req)
    server.addEventListener('message', e => this.onMessage(server, e.data))
    const bye = () => this.onClose(server)
    server.addEventListener('close', bye); server.addEventListener('error', bye)
    return new Response(null, { status: 101, webSocket: client })
  }
  async onMessage(ws, data) {
    const m = parse(data); if (!m) return
    if (m.t === 'hello') {
      if (!sixtyOn(this.env)) { send(ws, { t: 'err', code: 'off' }); try { ws.close(1000, 'off') } catch {} return }
      const who = await whoIs(m.token, this.env)
      const p = { ...pub(m), uid: who.uid, name: who.name, streak: await seatStreak(this.env, 'sixty', who.uid, m.streak), key: key(m), dev: str(m.dev, 64) || null, geo: ws.geo ?? null }
      if (!p.vid) return
      // one connection a player: a reconnect replaces the old one, with the same key only
      for (const [w, q] of this.conns) if (q.vid === p.vid && w !== ws && q.key && q.key !== p.key) return reject(ws)
      if (this.allSpots().some(([, s]) => s.vid === p.vid && s.key && s.key !== p.key)) return reject(ws)
      for (const [w, q] of this.conns) if (q.vid === p.vid && w !== ws) { this.conns.delete(w); try { w.close(1000, 'replaced') } catch {} }
      this.conns.set(ws, p)
      // back for a rematch: into the spot held for him
      const mine = this.holds().find(([, h]) => h.vid === p.vid && (!h.key || h.key === p.key))
      if (mine) {
        const [id, , t] = mine
        delete this.T(t).held[id]
        if (!this.allSpots().some(([, s]) => s.vid === p.vid)) this.T(t).spots[id] = { ...p, at: Date.now() }
        return this.changed()
      }
      // (a reconnect while seated: his spot carries the new line's geo)
      for (const [, s] of this.allSpots()) if (s.vid === p.vid) s.geo = p.geo
      this.broadcast(this.state())
      return
    }
    const me = this.conns.get(ws); if (!me) return
    if (m.t === 'seat') {
      const t = Number.isInteger(m.table) && m.table >= 1 && m.table <= MAX_TABLES ? m.table : 1
      const T = this.T(t)
      const asked = m.spot !== undefined ? m.spot : m.slot
      const want = SLOTS.includes(asked) ? asked : null
      if (want) {
        const heldFor = T.held[want]?.until > Date.now() ? T.held[want].vid : null
        if ((T.spots[want] && T.spots[want].vid !== me.vid) || (heldFor && heldFor !== me.vid)) return send(ws, { t: 'bumped' })
        const why = this.clash(me)
        if (why) return send(ws, { t: 'bumped', why })
        if (this.env.GAMES) {
          const keys = [me.uid && `u:${me.uid}`, `v:${me.vid}`].filter(Boolean)
          const until = await this.env.GAMES.get(this.env.GAMES.idFromName('blacktop')).fetch('https://games/cooldown', { method: 'POST', body: JSON.stringify({ keys }) }).then(r => r.json()).then(j => +j.until || 0).catch(() => 0)
          if (until > Date.now()) return send(ws, { t: 'bumped', why: 'cooldown', mins: Math.max(1, Math.ceil((until - Date.now()) / 60000)), until })
        }
      }
      this.drop(me.vid)
      if (want) T.spots[want] = { ...me, at: Date.now() }
      return this.changed()
    }
    if (m.t === 'chat') {
      const text = str(m.text, 120).trim(); if (!text) return
      const now = Date.now()
      if (now - (me.chatAt ?? 0) < 1000) return
      me.chatAt = now
      const at = this.placeOf(me.vid)?.t ?? null
      const line = { t: 'chat', from: me.vid, name: me.name, uid: me.uid, cos: me.cos, text, ts: now, table: at }
      for (const [w, q] of this.conns) if (at == null || this.placeOf(q.vid)?.t === at || q.vid === me.vid) send(w, line)
      return
    }
    if (m.t === 'practice') {
      const code = code6()
      const players = [{ ...pub(me) }, { vid: `cpu-${code}`, name: 'CPU', uid: null, cos: null, streak: 0, cpu: true }]
      await this.room(code, hintFor([me.geo])).fetch('https://sixty/init', { method: 'POST', body: JSON.stringify({ code, players, keys: { [me.vid]: me.key ?? null }, practice: true, at: Date.now() }) })
      this.drop(me.vid)
      send(ws, { t: 'match', code, seat: 0, key: me.key ?? null, players, practice: true })
      this.settle(); this.broadcast(this.state())
    }
  }
  async makeMatch(t) {
    const T = this.T(t)
    // never a game against yourself: the same account or device in both spots keeps the first, the other opens
    const [a, b] = SLOTS.map(id => T.spots[id])
    if ((a.uid && a.uid === b.uid) || (ONE_PER_DEVICE && a.dev && a.dev === b.dev) || a.vid === b.vid) { delete T.spots[(a.at ?? 0) <= (b.at ?? 0) ? 'b' : 'a']; this.settle(); this.broadcast(this.state()); return }
    const code = code6()
    const players = [a, b].map(p => ({ ...pub(p), dev: p.dev ?? null }))
    const keys = Object.fromEntries([a, b].map(p => [p.vid, p.key ?? null]))
    const geos = [a, b].map(p => [...this.conns.values()].find(q => q.vid === p.vid)?.geo ?? p.geo ?? null)
    const hint = hintFor(geos)
    T.making = true
    try {
      const r = await this.room(code, hint).fetch('https://sixty/init', { method: 'POST', body: JSON.stringify({ code, players, keys, hint, table: t, at: Date.now() }) })
      if (!r.ok) throw new Error('init')
    } finally { T.making = false }
    const vids = new Set(players.map(p => p.vid))
    T.spots = {}
    const shown = players.map(({ dev, ...p }) => p)
    for (const [ws, p] of this.conns) if (vids.has(p.vid)) send(ws, { t: 'match', code, seat: shown.findIndex(x => x.vid === p.vid), key: p.key ?? null, players: shown, table: t })
    this.settle()
    this.broadcast(this.state())
  }
  onClose(ws) {
    const me = this.conns.get(ws); this.conns.delete(ws)
    if (!me) return
    if ([...this.conns.values()].some(p => p.vid === me.vid)) return
    for (const t of this.ids()) for (const id of SLOTS) if (this.T(t).spots[id]?.vid === me.vid) delete this.T(t).spots[id]
    this.settle()
    this.broadcast(this.state())
  }
}
