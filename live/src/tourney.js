// THE DAILY TRAIT AUCTION TOURNAMENT on the live server (the rules: src/lib/tourneyCore.js).
//
//   TourneyHub (one a day, 'tourney-YYYY-MM-DD')   the field, the bracket, the clock, the prize. It never runs an
//              auction itself: each room is an ordinary AuctionRoom (auction.js) made with a tournament tag and its
//              seat list (tourneyRoom.js), so 50 or 500 players are spread over that many small rooms and the hub
//              only keeps score. Its sockets carry the banner's numbers and each entrant's own seat and room.
//
// Safety, as built:
//   - Everything the hub knows is in its storage (meta, one key an entrant, one a room); a restart or a deploy
//     reloads it and the alarm carries on. Rooms a deploy wiped are found (their status says lost) and made again,
//     with the same players, at most TN_MAX_REMAKE times.
//   - Results come only from the rooms themselves (an internal call, never a public path), checked against the
//     room's code, round and seat list. A round moves on once, when its last room is in: a repeat or a late result
//     finds the room already done and is dropped.
//   - The prize is paid once: coin_purchases ref 'tourney:<day>' is unique, and meta.paid is saved after.
//   - Discord posts (TOURNEY_DISCORD_WEBHOOK, else LEADERBOARD_DISCORD_WEBHOOK) are tried a few times with a short
//     timeout and never hold anything up.
//   - Work that calls out (room inits, status checks, the prize, Discord) is done a batch at a time from the alarm,
//     so no single run goes past the platform's subrequest limit, however big the field.
//   - Kill switch: TOURNEY_LIVE = "0" in wrangler.toml [vars] (then deploy): no registration, nothing starts, and a
//     tournament under way is called off (its rooms finish as ordinary auctions).

import {
  tnPlan, tnId, nyDay, planRound, roomWinner, prizeFor, roundsFor, roomSizes, TN_SPORT_NAME,
  TN_JOIN_MS, TN_ROOM_MS, TN_MAX_ENTRANTS, TN_MAX_REMAKE,
} from '../../src/lib/tourneyCore.js'
import { whoIs } from './auth.js'
import { str, parse, code6 } from './queue.js'

// a local server's test switch (wrangler dev --var TOURNEY_TEST:1): its own tournaments, players without a session
const testOn = env => env.TOURNEY_TEST === '1'
export const tourneyOn = env => !['0', 'false', 'off'].includes(String(env.TOURNEY_LIVE ?? '1').toLowerCase())

const BATCH = 25              // calls out a run, at most (room inits and checks)
const POLL_MS = 30 * 1000     // a live room's status is asked for this often (its own report is the fast path)
const TICK_MS = 5 * 1000      // the alarm while a tournament is running
const MAX_SOCKETS = 6000
const MSG_LIMIT = 30          // messages a socket may send in MSG_WINDOW
const MSG_WINDOW = 10 * 1000
const FINAL = s => s === 'done' || s === 'cancelled'
const BR_WHOLE = 240          // the bracket comes whole up to this many rooms in all (about 600 players)
const BR_PAGE = 60            // past that, a round of more rooms than this comes a page at a time

const svc = env => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' })
const canBook = env => !!(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY)
const sendWs = (ws, msg) => { try { ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)) } catch {} }
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
const roomKey = (r, i) => `room:${String(r).padStart(2, '0')}:${String(i).padStart(5, '0')}`
const timeout = ms => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined)
const cleanCos = c => (c && typeof c === 'object' && JSON.stringify(c).length < 600 ? c : null)

// ── Discord ──────────────────────────────────────────────────────────────────
const GREEN = 0x00c28a
const esc = s => String(s).replace(/([*_~`|>\\])/g, '\\$1')
const etTime = t => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })
export async function postDiscord(env, embed) {
  const hook = env.TOURNEY_DISCORD_WEBHOOK || env.LEADERBOARD_DISCORD_WEBHOOK
  if (!hook) return true    // nothing set up: nothing to post (counts as done)
  try {
    const r = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: timeout(5000), body: JSON.stringify({ username: 'Build-A-Player', embeds: [embed], allowed_mentions: { parse: [] } }) })
    if (!r.ok) console.error('[tourney] discord', r.status)
    return r.ok
  } catch (e) { console.error('[tourney] discord', e?.message); return false }
}
export const announceEmbed = m => ({
  color: GREEN,
  title: `DAILY TOURNAMENT · ${TN_SPORT_NAME[m.sport].toUpperCase()} · STARTS IN 10 MINUTES`,
  description: `Today's Trait Auction tournament starts at **<t:${Math.floor(m.startAt / 1000)}:t>** your time (${etTime(m.startAt)} ET). Rooms of three, the winner of each room goes through, and the last one standing takes **${prizeFor(9).toLocaleString('en-US')} coins**.\n\nJoin from the tournament banner on Home at build-a-player.com before the start. Sign in to enter.`,
})
export const winnerEmbed = m => ({
  color: GREEN,
  title: `DAILY TOURNAMENT · ${TN_SPORT_NAME[m.sport].toUpperCase()} · CHAMPION`,
  description: `**${esc(m.championName || 'Player')}** won today's Trait Auction tournament: ${m.entrants} players, ${m.round} round${m.round === 1 ? '' : 's'}. ${Number(m.prize).toLocaleString('en-US')} coins.`,
  footer: { text: 'A new tournament every day, at a different hour between 10 AM and 5 PM ET, at build-a-player.com' },
})

// ── The hub ──────────────────────────────────────────────────────────────────
export class TourneyHub {
  constructor(state, env) {
    this.state = state; this.env = env
    this.meta = null
    this.entrants = new Map()    // uid → { uid, name, vid, key, dev, cos, at, alive, outRound }
    this.byVid = new Map()       // vid → uid
    this.rooms = new Map()       // roomKey → { r, i, code, vids, status: pending|live|done, at, deadline, poll, ranked, winner, remakes, tries }
    this.rate = new Map()        // ws → { n, t }
    this.lastJoin = new Map()    // uid → ms
    this.pushTimer = null
    this.ver = 0                 // bumped on every change: the bracket's cached answers go stale with it
    this.brCache = new Map()     // bracket query → { ver, body }
    state.blockConcurrencyWhile(() => this.load())
  }
  async load() {
    const s = this.state.storage
    this.meta = (await s.get('meta')) ?? null
    for (const [, e] of await s.list({ prefix: 'e:' })) { this.entrants.set(e.uid, e); this.byVid.set(e.vid, e.uid) }
    for (const [k, r] of await s.list({ prefix: 'room:' })) this.rooms.set(k, r)
    // (back after a restart or a deploy: every live room is asked about at once; a deploy may have wiped them)
    for (const r of this.rooms.values()) if (r.status === 'live') r.poll = 0
  }
  async saveMeta() { await this.state.storage.put('meta', this.meta) }
  async saveRooms(list) { for (let i = 0; i < list.length; i += 100) await this.state.storage.put(Object.fromEntries(list.slice(i, i + 100).map(r => [roomKey(r.r, r.i), r]))) }
  async saveEntrants(list) { for (let i = 0; i < list.length; i += 100) await this.state.storage.put(Object.fromEntries(list.slice(i, i + 100).map(e => [`e:${e.uid}`, e]))) }

  // the day's tournament, made the first time anything asks for it
  // (test: a local server's own tournament, its start given: TOURNEY_TEST only, never set on the real one)
  async ensure(day, test = null) {
    if (!this.meta) {
      const p = test ? { day, sport: test.sport, startAt: test.startAt, openAt: test.startAt - test.openMs, announceAt: test.startAt - 10 * 60000 } : /^\d{4}-\d{2}-\d{2}$/.test(day || '') ? tnPlan(day) : null
      if (!p) return false
      this.meta = { ...p, status: 'scheduled', reason: null, round: 0, rounds: 0, entrants: 0, prize: 0, champion: null, championName: null, paid: false, payTries: 0, announced: false, annTries: 0, winPosted: false, winTries: 0, logged: false, startedAt: null, endedAt: null }
      await this.saveMeta()
    } else if (!test && this.meta.status === 'scheduled' && !this.meta.announced && !this.entrants.size && /^\d{4}-\d{2}-\d{2}$/.test(this.meta.day || '') && Date.now() < this.meta.openAt) {
      // a day whose doors haven't opened follows the plan as it stands now: the rotation was re-drawn on 12-05 with that
      // day's hub already made (it had soccer down). Nobody is in and nothing is announced, so it takes the plan's sport and times
      const p = tnPlan(this.meta.day)
      if (p.sport !== this.meta.sport || p.startAt !== this.meta.startAt) { Object.assign(this.meta, p); this.ver++; await this.saveMeta() }
    }
    await this.arm()
    return true
  }
  // the next time the alarm has something to do
  async arm() {
    const m = this.meta; if (!m) return
    const now = Date.now()
    let at = null
    if (!FINAL(m.status)) {
      if (m.status === 'running') at = now + TICK_MS
      else at = Math.min(...[m.openAt, m.announced ? Infinity : m.announceAt, m.startAt].filter(t => t > now), now + 6 * 3600 * 1000)
      if (m.status !== 'running' && now >= m.startAt) at = now
      // the heads-up didn't go: again in a minute, up to the start
      if (m.status !== 'running' && !m.announced && m.annTries < 4 && now >= m.announceAt && now < m.startAt) at = Math.min(at, now + 60 * 1000)
    } else if ((!m.paid && m.champion && m.payTries < 30) || (!m.winPosted && m.champion && m.winTries < 5) || (!m.logged && m.champion)) at = now + 60 * 1000
    if (at == null) return this.state.storage.deleteAlarm()
    const cur = await this.state.storage.getAlarm()
    if (cur == null || cur > at || cur < now - 1000) await this.state.storage.setAlarm(Math.max(at, now))
  }

  // ── what everyone sees, and what each entrant sees of his own ──
  remaining() {
    const m = this.meta
    if (!m) return 0
    if (m.status === 'running' || m.status === 'done') { let n = 0; for (const e of this.entrants.values()) if (e.alive) n++; return n }
    return this.entrants.size
  }
  pub() {
    const m = this.meta
    if (!m) return { t: 'tn', status: 'none', now: Date.now() }
    const rr = [...this.rooms.values()].filter(r => r.r === m.round)
    return {
      t: 'tn', day: m.day, sport: m.sport, status: !tourneyOn(this.env) && !FINAL(m.status) ? 'off' : m.status === 'scheduled' && Date.now() >= m.openAt && Date.now() < m.startAt ? 'open' : m.status, reason: m.reason,
      startAt: m.startAt, openAt: m.openAt, now: Date.now(),
      entrants: m.status === 'running' || FINAL(m.status) ? m.entrants || this.entrants.size : this.entrants.size,
      remaining: this.remaining(), round: m.round, rounds: m.rounds,
      roomsLeft: rr.filter(r => r.status !== 'done').length, rooms: rr.length,
      champion: m.championName, prize: m.status === 'running' || FINAL(m.status) ? m.prize : prizeFor(this.entrants.size), prizeMax: prizeFor(Infinity),
    }
  }
  // this round's room for every seat in it (worked out once a push, not once a socket)
  roomIndex() {
    const idx = new Map(), round = this.meta?.round
    for (const r of this.rooms.values()) if (r.r === round) for (const v of r.vids) idx.set(v, r)
    return idx
  }
  mine(uid, idx = this.roomIndex()) {
    const e = uid && this.entrants.get(uid)
    if (!e) return { entered: false }
    const m = this.meta, r = idx.get(e.vid)
    const room = r ? { code: r.status === 'live' || r.status === 'done' ? r.code : null, r: r.r, status: r.status, won: r.status === 'done' ? r.winner === e.vid : null,
      players: r.vids.map(v => this.pubOf(this.entrants.get(this.byVid.get(v)))) } : null
    return { entered: true, alive: !!e.alive, outRound: e.outRound ?? null, champion: m.champion === uid, seat: { vid: e.vid, key: e.key }, room }
  }
  pubOf(e) { return e ? { vid: e.vid, name: e.name, uid: e.uid, cos: e.cos ?? null, streak: 0 } : null }
  stateFor(ws) { const a = ws.deserializeAttachment?.() ?? {}; return { ...this.pub(), me: this.mine(a.uid), signedIn: !!a.uid } }
  // pushed to every socket a moment after a change (a burst of results is one push)
  push() {
    this.ver++
    if (this.pushTimer) return
    this.pushTimer = setTimeout(() => {
      this.pushTimer = null
      const pub = this.pub(), idx = this.roomIndex()
      for (const ws of this.state.getWebSockets()) { const a = ws.deserializeAttachment?.() ?? {}; sendWs(ws, { ...pub, me: this.mine(a.uid, idx), signedIn: !!a.uid }) }
    }, 700)
  }

  // ── the bracket (GET /tourney/bracket, no sign-in): every round's rooms, who's in each, how each stands ──
  // Usernames only: no account ids, seat ids, keys or room codes leave here. A big field comes a page of rooms at a
  // time (BR_PAGE a round, the round and page asked for); a small one comes whole. `me` (the asker's own seat id,
  // which only he has) marks his rooms, so his path can be lit; it reveals nothing about anyone else.
  bracket(q) {
    const m = this.meta
    if (!m) return { t: 'tnb', status: 'none' }
    const askR = Math.max(0, q.get('r') | 0), askPage = Math.max(0, q.get('page') | 0)
    const meVid = /^t[0-9a-f]{15}$/.test(q.get('me') || '') ? q.get('me') : null
    // (a local test server only: a smaller page, so a test field of a few dozen shows the paging)
    const per = testOn(this.env) && +q.get('pp') > 0 ? Math.min(BR_PAGE, +q.get('pp') | 0) : BR_PAGE
    const ck = `${askR}:${askPage}:${per}`
    let c = this.brCache.get(ck)
    if (!c || c.ver !== this.ver) {
      c = { ver: this.ver, body: this.bracketBody(askR, askPage, per) }
      if (this.brCache.size > 64) this.brCache.clear()
      this.brCache.set(ck, c)
    }
    // his rooms, round by round: { round: [room, seat] } (worked out per asker; the rest is shared)
    let mine = null
    if (meVid && this.byVid.has(meVid)) {
      mine = {}
      for (const r of this.rooms.values()) { const k = r.vids.indexOf(meVid); if (k >= 0) mine[r.r] = [r.i, k] }
    }
    return { ...c.body, now: Date.now(), mine }
  }
  bracketBody(askR, askPage, per = BR_PAGE) {
    const m = this.meta
    const byRound = new Map()
    for (const r of this.rooms.values()) { if (!byRound.has(r.r)) byRound.set(r.r, []); byRound.get(r.r).push(r) }
    for (const list of byRound.values()) list.sort((a, b) => a.i - b.i)
    const drawn = [...byRound.keys()].sort((a, b) => a - b)
    const total = drawn.reduce((n, r) => n + byRound.get(r).length, 0)
    const whole = per === BR_PAGE && total <= BR_WHOLE
    const entOf = v => this.entrants.get(this.byVid.get(v))
    const nameOf = v => entOf(v)?.name ?? 'Player'
    // where each room's winner went: the next round's room he was drawn into (the hub draws every round afresh, so
    // the lines of the bracket are the draw's, matched by player). Seat id → its room, a round at a time
    const seatRoom = new Map()
    for (const r of drawn) for (const room of byRound.get(r)) room.vids.forEach((v, k) => seatRoom.set(`${r}:${v}`, [room.i, k]))
    const roomOut = room => {
      const place = new Map((room.ranked ?? []).map(p => [p.vid, p]))
      const nx = room.status === 'done' && room.winner ? seatRoom.get(`${room.r + 1}:${room.winner}`) : undefined
      return {
        i: room.i, s: room.status === 'done' ? 'done' : room.status === 'live' ? 'live' : 'pending',
        at: room.status === 'live' ? room.at : null,
        nx: nx ? nx[0] : null, nk: nx ? nx[1] : null,    // (the next round's room his winner is in, and his seat there; null: not drawn yet, or no winner)
        p: room.vids.map(v => {
          const x = place.get(v)
          // (a seat that left a live room is out already: the hub was told when he went)
          const gone = room.status !== 'done' && entOf(v)?.alive === false
          return { n: nameOf(v), w: room.status === 'done' && room.winner === v, out: (room.status === 'done' && room.winner !== v) || gone,
            pl: x?.place ?? null, o: x && x.ovr >= 0 && !x.forfeit ? x.ovr : null, f: !!x?.forfeit || gone }
        }),
      }
    }
    const cols = [], detail = {}
    for (const r of drawn) {
      const list = byRound.get(r)
      const done = list.filter(x => x.status === 'done').length, live = list.filter(x => x.status === 'live').length
      cols.push({ r, rooms: list.length, done, live, players: list.reduce((n, x) => n + x.vids.length, 0), drawn: true })
      const pages = Math.ceil(list.length / per)
      if (whole || list.length <= per) detail[r] = { page: 0, pages: 1, list: list.map(roomOut) }
      else if (r === askR) { const pg = Math.min(askPage, pages - 1); detail[r] = { page: pg, pages, list: list.slice(pg * per, (pg + 1) * per).map(roomOut) } }
      else detail[r] = { page: null, pages, list: [] }
    }
    // the rounds still to come: how many rooms each will have (the field halves by three)
    if (m.status === 'running' && drawn.length) {
      let n = byRound.get(drawn[drawn.length - 1]).length
      for (let r = drawn[drawn.length - 1] + 1; n > 1; r++) { const k = roomSizes(n).length; cols.push({ r, rooms: k, done: 0, live: 0, players: n, drawn: false }); n = k }
    }
    return {
      t: 'tnb', day: m.day, sport: m.sport, status: m.status, reason: m.reason, round: m.round, rounds: Math.max(m.rounds, cols.length),
      entrants: m.status === 'running' || FINAL(m.status) ? m.entrants || this.entrants.size : this.entrants.size, remaining: this.remaining(),
      champion: m.championName, cols, rooms: detail, page: per,
    }
  }

  // ── requests: the banner's numbers, a socket, the cron, a room's result ──
  async fetch(req) {
    const url = new URL(req.url)
    const day = url.searchParams.get('day')
    const test = testOn(this.env) && /^test-[a-z0-9]{1,16}$/.test(day || '') && url.searchParams.get('startAt')
      ? { startAt: +url.searchParams.get('startAt'), openMs: +(url.searchParams.get('openMs') || 3600000), sport: ['nfl', 'bucket', 'soccer', 'baseball'].includes(url.searchParams.get('sport')) ? url.searchParams.get('sport') : 'nfl' } : null
    if (test) await this.ensure(day, test)
    // (a local test server: the whole state, for the checks)
    if (url.pathname === '/info' && testOn(this.env) && url.searchParams.get('debug')) return Response.json({ meta: this.meta, rooms: [...this.rooms.values()], alarm: await this.state.storage.getAlarm(), now: Date.now() })
    if (url.pathname === '/info') { await this.ensure(day); return Response.json(this.pub()) }
    if (url.pathname === '/bracket') { await this.ensure(day); return Response.json(this.bracket(url.searchParams)) }
    if (url.pathname === '/ensure') { await this.ensure(day); await this.step(); await this.arm(); return Response.json(this.pub()) }
    if (url.pathname === '/room-result' && req.method === 'POST') {
      const b = await req.json().catch(() => null)
      const ok = await this.roomResult(b)
      return new Response(ok ? 'ok' : 'stale')
    }
    if (url.pathname === '/room-quit' && req.method === 'POST') return new Response((await this.roomQuit(await req.json().catch(() => null))) ? 'ok' : 'stale')
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 })
      if (!(await this.ensure(day))) return new Response('bad', { status: 400 })
      if (this.state.getWebSockets().length >= MAX_SOCKETS) return new Response('busy', { status: 503 })
      const [client, server] = Object.values(new WebSocketPair())
      this.state.acceptWebSocket(server)
      server.serializeAttachment({ uid: null })
      return new Response(null, { status: 101, webSocket: client })
    }
    return new Response('not found', { status: 404 })
  }
  limited(ws) {
    const now = Date.now(), r = this.rate.get(ws) ?? { n: 0, t: now }
    if (now - r.t > MSG_WINDOW) { r.n = 0; r.t = now }
    r.n++; this.rate.set(ws, r)
    return r.n > MSG_LIMIT
  }
  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 4000) return
    if (this.limited(ws)) { try { ws.close(1008, 'slow down') } catch {} return }
    const msg = parse(data); if (!msg) return
    if (msg.t === 'hello') {
      // who it is comes from the session token, never from anything the phone says
      const who = testOn(this.env) && msg.testUid ? { uid: str(msg.testUid, 40), name: str(msg.testName, 24) || 'Bot' } : await whoIs(msg.token, this.env)
      ws.serializeAttachment({ uid: who.uid, name: who.name })
      return sendWs(ws, this.stateFor(ws))
    }
    if (msg.t === 'ping') return sendWs(ws, { t: 'pong', now: Date.now() })
    const a = ws.deserializeAttachment?.() ?? {}
    if (msg.t === 'join') { const r = await this.join(a, msg); return sendWs(ws, { ...this.stateFor(ws), t: 'joined', ...r }) }
    if (msg.t === 'leave') { const r = await this.leave(a); return sendWs(ws, { ...this.stateFor(ws), t: 'left', ...r }) }
  }
  webSocketClose(ws) { this.rate.delete(ws) }
  webSocketError(ws) { this.rate.delete(ws) }

  async join(a, msg) {
    const m = this.meta, now = Date.now()
    if (!m) return { ok: false, why: 'none' }
    if (!tourneyOn(this.env)) return { ok: false, why: 'off' }
    if (!a.uid) return { ok: false, why: 'signin' }
    if (this.entrants.has(a.uid)) return { ok: true }     // a second tap, a second tab: the same entry
    if (m.status === 'scheduled' && now >= m.openAt && now < m.startAt) { m.status = 'open'; await this.saveMeta() }
    if (m.status !== 'open' || now >= m.startAt) return { ok: false, why: now < m.openAt ? 'early' : 'closed' }
    if (now - (this.lastJoin.get(a.uid) ?? 0) < 1500) return { ok: false, why: 'slow' }
    this.lastJoin.set(a.uid, now)
    if (this.entrants.size >= TN_MAX_ENTRANTS) return { ok: false, why: 'full' }
    // one entry a device (a second account on the same phone can't take a second seat in the bracket)
    const dev = str(msg.dev, 64) || null
    if (dev) for (const e of this.entrants.values()) if (e.dev === dev) return { ok: false, why: 'device' }
    const e = { uid: a.uid, name: str(a.name, 24) || 'Player', vid: `t${rid().slice(0, 15)}`, key: rid(), dev, cos: cleanCos(msg.cos), at: now, alive: true, outRound: null }
    this.entrants.set(e.uid, e); this.byVid.set(e.vid, e.uid)
    await this.state.storage.put(`e:${e.uid}`, e)
    this.push()
    return { ok: true }
  }
  async leave(a) {
    const m = this.meta
    const e = a.uid && this.entrants.get(a.uid)
    if (!e) return { ok: true }
    if (!m || m.status === 'running' || FINAL(m.status) || Date.now() >= m.startAt) return { ok: false, why: 'started' }
    this.entrants.delete(e.uid); this.byVid.delete(e.vid)
    await this.state.storage.delete(`e:${e.uid}`)
    this.push()
    return { ok: true }
  }

  // ── the clock ──
  async alarm() {
    try { await this.step() } catch (e) { console.error('[tourney] step', e?.stack || e) }
    await this.arm()
  }
  async step() {
    const m = this.meta; if (!m) return
    const now = Date.now()
    if (!tourneyOn(this.env) && !FINAL(m.status)) {
      Object.assign(m, { status: 'cancelled', reason: 'off', endedAt: now }); await this.saveMeta(); this.push(); return
    }
    if (m.status === 'scheduled' && now >= m.openAt && now < m.startAt) { m.status = 'open'; await this.saveMeta(); this.push() }
    // the Discord heads-up: ten minutes out, never after the start (a failed post is tried again on the next runs)
    if (!FINAL(m.status) && m.status !== 'running' && !m.announced && now >= m.announceAt && now < m.startAt && m.annTries < 4) {
      m.annTries++
      m.announced = await postDiscord(this.env, announceEmbed(m))
      await this.saveMeta()
    }
    if ((m.status === 'scheduled' || m.status === 'open') && now >= m.startAt) await this.begin(now)
    if (m.status === 'running') await this.work(now)
    if (FINAL(m.status) && m.champion) await this.after()
  }
  async begin(now) {
    const m = this.meta
    const list = [...this.entrants.values()]
    m.entrants = list.length; m.prize = prizeFor(list.length); m.startedAt = now
    if (list.length < 2) {
      Object.assign(m, { status: 'cancelled', reason: 'few', endedAt: now })
      await this.saveMeta(); this.push(); return
    }
    m.status = 'running'; m.rounds = roundsFor(list.length)
    await this.makeRound(1, list.map(e => e.vid))
  }
  // a round's rooms, saved before any is made: whatever happens after, the round is on record and the alarm makes
  // the ones still pending
  async makeRound(r, vids) {
    const m = this.meta
    const groups = planRound(vids, `${m.day}:r${r}`)
    m.round = r
    m.rounds = Math.max(m.rounds, r - 1 + roundsFor(vids.length))
    const fresh = groups.map((g, i) => ({ r, i, code: code6(), vids: g, status: 'pending', at: null, deadline: null, poll: 0, ranked: null, winner: null, remakes: 0, tries: 0 }))
    for (const x of fresh) this.rooms.set(roomKey(r, x.i), x)
    await this.saveMeta(); await this.saveRooms(fresh)
    this.push()
    await this.state.storage.setAlarm(Date.now())
  }
  // a run's share of the calls out: rooms to make, rooms past their limit, rooms not heard from in a while
  async work(now) {
    const m = this.meta
    const cur = [...this.rooms.values()].filter(r => r.r === m.round && r.status !== 'done')
    const todo = [
      ...cur.filter(r => r.status === 'pending'),
      ...cur.filter(r => r.status === 'live' && now >= r.deadline),
      ...cur.filter(r => r.status === 'live' && now < r.deadline && now - (r.poll ?? 0) >= POLL_MS).sort((a, b) => (a.poll ?? 0) - (b.poll ?? 0)),
    ].slice(0, BATCH)
    await Promise.all(todo.map(r => (r.status === 'pending' ? this.initRoom(r) : this.checkRoom(r, now >= r.deadline))))
    if (this.meta.status === 'running' && this.meta.round === m.round) await this.advance()
    // more of them waiting: the next run straight after this one
    if (cur.filter(r => r.status === 'pending').length > BATCH) await this.state.storage.setAlarm(Date.now() + 50)
  }
  async initRoom(room) {
    const m = this.meta
    const players = room.vids.map(v => this.pubOf(this.entrants.get(this.byVid.get(v)))).filter(Boolean)
    const keys = Object.fromEntries(room.vids.map(v => [v, this.entrants.get(this.byVid.get(v))?.key ?? null]))
    let ok = false
    try {
      const ns = this.env.AUCTION_ROOM
      const r = await ns.get(ns.idFromName(room.code)).fetch('https://live/init', {
        method: 'POST', body: JSON.stringify({ code: room.code, sport: m.sport, pos: 'any', players, keys, tourney: { hub: tnId(m.day), day: m.day, r: room.r, i: room.i, joinMs: TN_JOIN_MS } }),
      })
      ok = r.ok
    } catch (e) { console.error('[tourney] init', room.code, e?.message) }
    if (room.status !== 'pending') return            // (its result came in while it was being made)
    const now = Date.now()
    if (ok) Object.assign(room, { status: 'live', at: now, deadline: now + TN_JOIN_MS + TN_ROOM_MS, poll: now })
    else if (++room.tries >= 8) return this.resolve(room, null)   // it can't be made: nobody comes through it
    await this.saveRooms([room])
    this.push()
  }
  // a live room: done (its ranking), still going, or lost (a deploy wiped it). Past its limit: called now, on the
  // builds as they stand
  async checkRoom(room, end) {
    let j = null
    try {
      const ns = this.env.AUCTION_ROOM
      const r = await ns.get(ns.idFromName(room.code)).fetch(end ? 'https://live/t-end' : 'https://live/t-status', { method: end ? 'POST' : 'GET' })
      j = r.ok ? await r.json().catch(() => null) : null
    } catch (e) { console.error('[tourney] check', room.code, e?.message) }
    if (room.status !== 'live') return
    room.poll = Date.now()
    if (j?.ranked) return this.resolve(room, j.ranked)
    if (j?.lost) {
      if (room.remakes >= TN_MAX_REMAKE) return this.resolve(room, null)
      // made again, the same players, a new code (the phones are sent it)
      Object.assign(room, { code: code6(), status: 'pending', remakes: room.remakes + 1, tries: 0 })
      await this.saveRooms([room]); this.push()
      return
    }
    if (end && !j) room.deadline = Date.now() + 30 * 1000   // couldn't reach it: try again shortly
    await this.saveRooms([room])
  }
  async roomResult(b) {
    const m = this.meta
    if (!m || m.status !== 'running' || !b || typeof b !== 'object') return false
    const room = this.rooms.get(roomKey(b.r, b.i))
    if (!room || room.r !== m.round || room.code !== b.code || room.status === 'done') return false
    if (!Array.isArray(b.ranked) || b.ranked.some(p => !room.vids.includes(p?.vid))) return false
    await this.resolve(room, b.ranked)
    await this.advance()
    return true
  }
  // a seat left his room mid-way (tourneyRoom.js tourneyQuit): he's out now; the room's result says the same later
  async roomQuit(b) {
    const m = this.meta
    if (!m || m.status !== 'running' || !b || typeof b !== 'object') return false
    const room = this.rooms.get(roomKey(b.r, b.i))
    if (!room || room.r !== m.round || room.code !== b.code || room.status === 'done' || !room.vids.includes(b.vid)) return false
    const e = this.entrants.get(this.byVid.get(b.vid))
    if (!e || !e.alive) return false
    e.alive = false; e.outRound = room.r
    await this.saveEntrants([e])
    this.push()
    return true
  }
  // a room is in: its winner goes on, the rest are out (a room with no winner puts everyone out)
  async resolve(room, ranked) {
    if (room.status === 'done') return
    const slim = Array.isArray(ranked) ? ranked.map(p => ({ vid: p.vid, place: p.place, ovr: p.ovr, forfeit: !!p.forfeit })) : null
    Object.assign(room, { status: 'done', ranked: slim, winner: roomWinner(slim) })
    const out = []
    for (const v of room.vids) {
      const e = this.entrants.get(this.byVid.get(v))
      if (e && v !== room.winner && e.alive) { e.alive = false; e.outRound = room.r; out.push(e) }
    }
    await this.saveRooms([room]); await this.saveEntrants(out)
    this.push()
  }
  // every room of the round in: the next round, the champion, or nobody left. Once only: the round number moves
  // before anything else can run, so a second call finds a round that isn't finished
  async advance() {
    const m = this.meta
    if (m.status !== 'running') return
    const rr = [...this.rooms.values()].filter(r => r.r === m.round)
    if (!rr.length || rr.some(r => r.status !== 'done')) return
    const winners = rr.map(r => r.winner).filter(Boolean)
    if (winners.length === 1) return this.crown(winners[0])
    if (!winners.length) {
      Object.assign(m, { status: 'done', reason: 'nobody', endedAt: Date.now() })
      await this.saveMeta(); this.push(); return
    }
    await this.makeRound(m.round + 1, winners)
  }
  async crown(vid) {
    const m = this.meta
    const e = this.entrants.get(this.byVid.get(vid))
    Object.assign(m, { status: 'done', champion: e?.uid ?? null, championName: e?.name ?? 'Player', endedAt: Date.now() })
    await this.saveMeta(); this.push()
    await this.state.storage.setAlarm(Date.now() + 100)   // the prize and the post: the next run (never in the way)
  }
  // after the final: the prize (once), the Discord post, the record. Each tried again on later runs if it fails
  async after() {
    const m = this.meta
    if (!m.paid && m.payTries < 30) { m.payTries++; m.paid = await this.pay(); await this.saveMeta(); if (m.paid) this.push() }
    if (!m.winPosted && m.winTries < 5) { m.winTries++; m.winPosted = await postDiscord(this.env, winnerEmbed(m)); await this.saveMeta() }
    if (!m.logged) { m.logged = await this.log(); await this.saveMeta() }
  }
  async pay() {
    const m = this.meta
    if (!m.champion || !m.prize || !canBook(this.env)) return false
    // the same path as a coin pack: a coin_purchases row the game collects (claim_coin_purchases). ref is unique,
    // so however many times this runs, one row goes in
    const row = { user_id: m.champion, coins: m.prize, source: 'tourney', pack: `tourney-${m.day}`, ref: `tourney:${m.day}` }
    const put = async body => fetch(`${this.env.SUPABASE_URL}/rest/v1/coin_purchases`, { method: 'POST', headers: { ...svc(this.env), Prefer: 'return=minimal' }, body: JSON.stringify(body), signal: timeout(8000) })
    try {
      let r = await put(row)
      if (r.ok || r.status === 409) return true
      const e = await r.json().catch(() => ({}))
      if (e.code === '23505') return true
      // a database without source / pack (supabase/tourney.sql not run): the row without them
      if (e.code === 'PGRST204' || e.code === '42703') { r = await put({ user_id: row.user_id, coins: row.coins, ref: row.ref }); if (r.ok || r.status === 409) return true }
      console.error('[tourney] pay', r.status, e.code, e.message)
    } catch (err) { console.error('[tourney] pay', err?.message) }
    return false
  }
  // the day's line in tourney_results (supabase/tourney.sql): a record only, nothing reads it to pay
  async log() {
    const m = this.meta
    if (!canBook(this.env)) return true
    try {
      const r = await fetch(`${this.env.SUPABASE_URL}/rest/v1/tourney_results`, { method: 'POST', headers: { ...svc(this.env), Prefer: 'return=minimal,resolution=ignore-duplicates' }, signal: timeout(8000),
        body: JSON.stringify({ day: m.day, sport: m.sport, start_at: new Date(m.startAt).toISOString(), entrants: m.entrants, rounds: m.round, champion_id: m.champion, champion_name: m.championName, prize: m.prize, status: m.status }) })
      return r.ok || r.status === 409 || r.status === 404 || r.status === 400
    } catch { return false }
  }
}

// ── The Worker's side ────────────────────────────────────────────────────────
const hubOf = (env, day) => env.TOURNEY.get(env.TOURNEY.idFromName(tnId(day)))
// the banner's numbers (GET /tourney/info, no sign-in) and the entrants' socket (/tourney): today's hub, New York
export async function handleTourney(req, env, url, cors) {
  if (!env.TOURNEY) return new Response('not found', { status: 404 })
  // (a test tournament on a local server: ?test=<id>, made by ?startAt=<ms>)
  const t = testOn(env) && /^[a-z0-9]{1,16}$/.test(url.searchParams.get('test') || '') ? url.searchParams.get('test') : null
  const day = t ? `test-${t}` : nyDay(Date.now())
  const extra = t ? ['startAt', 'openMs', 'sport', 'debug'].filter(k => url.searchParams.get(k)).map(k => `&${k}=${encodeURIComponent(url.searchParams.get(k))}`).join('') : ''
  if (url.pathname === '/tourney/info') {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const r = await hubOf(env, day).fetch(`https://tourney/info?day=${day}${extra}`)
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors } })
  }
  if (url.pathname === '/tourney/bracket') {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const q = ['r', 'page', 'me', ...(t ? ['pp'] : [])].filter(k => url.searchParams.get(k)).map(k => `&${k}=${encodeURIComponent(String(url.searchParams.get(k)).slice(0, 24))}`).join('')
    const r = await hubOf(env, day).fetch(`https://tourney/bracket?day=${day}${extra}${q}`)
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors } })
  }
  if (url.pathname === '/tourney') return hubOf(env, day).fetch(new Request(`https://tourney/ws?day=${day}`, req))
  return new Response('not found', { status: 404 })
}
// the cron: today's hub is woken, so its alarm is set even on a day nobody opened the game before noon
export async function tourneyCron(env) {
  if (!env.TOURNEY || !tourneyOn(env)) return
  const day = nyDay(Date.now())
  try { await hubOf(env, day).fetch(`https://tourney/ensure?day=${day}`, { method: 'POST' }) } catch (e) { console.error('[tourney] cron', e?.message) }
}
