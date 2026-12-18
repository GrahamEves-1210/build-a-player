// BLACKTOP LIVE online: one room per
// game, and the room is the referee. Every device sends its stick, its buttons, the dribble moves its small stick
// flicked (and which way), where it has its own player and, for a shot, the release quality its own meter timed; the room runs the one simulation (src/lib/btlive, the same code the
// practice screen runs on a phone) at 30 ticks a second with those inputs and sends everyone the state about 15 times
// a second. Every discrete thing (a make, a block, a steal, a pick, a board, the score, the shot clock) is decided
// here with the game's seeded rolls, so nobody's phone decides its own makes. A seat whose device goes quiet is played
// by the CPU until it comes back. The wire is src/lib/btlive/proto.js. Today's Blacktop rooms (index.js Room) are
// not touched.
//
// Two kinds of room. KING OF THE HILL online (since 2026-11-26): the queue (koth.js) makes the room with its three
// seats (who, his seat key, the real player he picked); only those three can say hello, each with his own key, and
// every build is read here from the rosters. It starts when all three are in (or after SHOW_MS without the missing
// one: the CPU plays his seat), and the result is booked here when it's over (book). A DEV room (a ?btserver link):
// what's below, and only for a page on this machine.
//
// The games (src/lib/btlive/modes.js): 1v1 (2 seats), 2v2 (4 seats: four people, each on his own man for the whole
// game) and King of the Hill (3 seats, every man for himself). The first one in sets the game; it starts when every
// seat has a person in it, or at once with CPUs in the empty seats when someone asks (practice: start). A rematch
// (again) keeps every seat as it is (the same people, the same CPUs with the same builds) with a new seed, and starts
// when every person still in has asked for it.
//
//   wss://…/btlive/room/<CODE>   (index.js routes it here)
//
// Lag compensation (src/lib/btlive/lagcomp.js has the rule): steals, blocks and contests are judged against the man
// with the ball where the defender's screen had him, up to 150 ms back, by the defender's round trip. The room learns
// it two ways, both optional (an older app sends neither and plays as before, no rewind):
//   referee -> device  sp  { c }      every 2 s: echo it back at once
//   device -> referee  spr { c }      the echo: the room times the round trip itself (this one wins)
//                      ping { c, r }  r: the round trip the device last measured (ms), until it answers sp
// Where the room is made: place.js (the queue's /init names a locationHint near its players).
import { createGame, step, cpuInput, kothLeave, setLag, HZ, GUARD_KEYS, BIG_KEYS, MODES, modeKey } from '../../src/lib/btlive/index.js'
import { lagNew, lagRtt, lagRecord } from '../../src/lib/btlive/lagcomp.js'
import { seatNew, seatMsg, seatInput, snapOf, snapOf2, snapRows, relayOf, SEND_EVERY, EVENT_KEEP, AWAY_MS, WIRE, WIRE3, SNAP_KEEP } from '../../src/lib/btlive/proto.js'
import { NBA_GUARD_PLAYERS } from '../../src/data/nba-guards.js'
import { NBA_BIG_PLAYERS } from '../../src/data/nba-bigs.js'
import { blacktopDelta } from '../../src/lib/rating.js'
import { bookRatings, bookVs } from './rating.js'
import { bookStreaks, blacktopResults, cleanStreak } from './streak.js'
import { key, keyOk, reject } from './queue.js'

const STEP_MS = 1000 / HZ
// THE CLOCK. One tick at a time, each timer set for the next tick's own moment on the room's clock (t0 + tick x
// STEP_MS: no drift). A timer that comes late runs the one tick it's due and sets the next for at once, so the ticks it
// owes are caught up one by one, each with the inputs that came in meanwhile read first and its snapshot sent after it.
// More than CATCH_UP owed (a stall of the isolate) and the rest is let go: the game runs on from now instead of
// playing the stall out in a burst.
const CATCH_UP = 3
const CPU_LEVEL = 'pro'
// a room the queue made (King of the Hill online, koth.js): how long the room waits for a seat's device to show up
// before the game starts without him (the CPU plays his seat, and it's a forfeit for him); and how long a man can be
// away in all (his line quiet, the CPU on his seat) before the game counts as one he left
const SHOW_MS = 20000
// (12-15: in one go, not in all. A line that stalls and comes back inside the window, however often, never counts as
// leaving; one gone for the whole window has left: his loss, booked here)
const AWAY_FORFEIT_TICKS = 20 * HZ
const STALE_MS = 30 * 60 * 1000   // a queue's room woken this long after it was made has no game left to play
const WALK_MS = 20000      // a queue's game with nobody's line left in it: this long for one of them to be back, then it's a walkout
// a room nobody made (a dev link: ?btserver=…&btroom=…) only opens for a page on this machine
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/
const str = (v, n = 40) => (typeof v === 'string' ? v.slice(0, n) : '')
const send = (ws, m) => { try { ws.send(JSON.stringify(m)) } catch {} }
const parse = d => { try { const m = JSON.parse(d); return m && typeof m === 'object' ? m : null } catch { return null } }
// a build as grades only, every one 0-11 (a device can't send a 20)
function cleanBuild(b, pos) {
  const out = {}
  for (const k of pos === 'big' ? BIG_KEYS : GUARD_KEYS) { const v = b?.[k]; const n = typeof v === 'number' ? v : v?.val; out[k] = { val: Number.isFinite(+n) ? Math.min(11, Math.max(0, +n)) : 5 } }
  return out
}
// a real player's build, from the rosters (King of the Hill online: the pick names him, the ratings are his own)
function realBuild(pick) {
  const pos = pick?.pos === 'big' ? 'big' : 'guard'
  const p = (pos === 'big' ? NBA_BIG_PLAYERS : NBA_GUARD_PLAYERS).find(x => x.name === pick?.name)
  if (!p) return null
  const build = Object.fromEntries((pos === 'big' ? BIG_KEYS : GUARD_KEYS).map(k => [k, { val: Math.min(11, Math.max(0, p.attrs?.[k] ?? 5)) }]))
  // (the photo is the device's to find, by the player's name: lib's headshots, never a link from a phone)
  return { pos, build, look: { photo: null, faceCenter: p.faceCenter ?? null, skin: p.skin ?? null, num: p.number != null ? String(p.number) : null, player: p.name } }
}
// (skin: his skin tone, num: his jersey number: what the screen draws his man with)
const cleanLook = l => ({ photo: /^(https:\/\/|\/)[\w\-./%?=&:]{1,300}$/.test(l?.photo ?? '') ? l.photo : null, faceCenter: Array.isArray(l?.faceCenter) ? l.faceCenter.slice(0, 2).map(v => Math.min(100, Math.max(0, +v || 50))) : null,
  skin: /^#[0-9a-f]{6}$/i.test(l?.skin ?? '') ? l.skin : null, num: /^\d{1,2}$/.test(String(l?.num ?? '')) ? String(l.num) : null })

export class BtLiveRoom {
  static WALK_MS = WALK_MS      // (the checks shorten it)
  constructor(state, env) {
    this.env = env; this.state = state
    this.conns = new Map()        // ws -> vid
    this.made = null              // a room the queue made (koth.js): { code, mode, players, keys }; null: a dev room
    this.booked = null            // the seed of the last game booked (once a game)
    this.closed = false           // a queue's room that's over for good: its game is booked and nobody's in it
    this.walkTimer = 0
    // (the queue's setup is kept, in case the room is put to sleep between the queue's call and the first hello.
    // done: a game of this room's has been booked. A room woken after that never plays another: a tab left open on a
    // finished game dials it again and again, and each call used to tip off, and book, a new game: Nov 27 to Dec 5 2026.
    // Nor does one woken long after it was made, whatever became of its game)
    state?.blockConcurrencyWhile(async () => {
      const m = await state.storage.get('made'); if (!m) return
      const done = await state.storage.get('done')
      if (done || Date.now() - (m.at ?? Date.now()) > STALE_MS) { this.closed = true; this.nostart = done === 'nostart'; return }
      this.setUp(m)
    })
    this.mode = null              // '1v1' | '2v2' | 'koth' (the first hello sets it)
    this.need = 2                 // people before it starts on its own (every seat, unless a dev link says fewer)
    this.seats = []               // { vid, name, pos, team, slot, build, look, cpu, seat (proto), ws }, in the game's order
    this.g = null                 // the game (sim state)
    this.votes = new Set()        // who has asked for a rematch (vids)
    this.loop = 0; this.t0 = 0; this.done = 0
    this.log = []; this.evq = 0   // what happened, numbered, for the snapshots
  }
  // the queue's three: their seats, in the order they came in, each with the real player he picked
  setUp(b) {
    if (this.made) return
    this.made = b
    this.mode = modeKey(b.mode, 'koth')
    this.keys = b.keys || {}
    const M = MODES[this.mode]
    this.need = M.seats
    this.seats = []
    b.players.slice(0, M.seats).forEach((p, i) => {
      // a 1v1 / 2v2 lobby's game (index.js Room goLive): each seat's own build, already checked against his seeded
      // spins there, on the team the lobby put him on. King of the Hill: the real player he picked
      if (p.build) {
        const pos = p.pos === 'big' ? 'big' : 'guard', team = M.teams === 2 ? (p.team === 1 ? 1 : 0) : i % M.teams
        const slot = this.seats.filter(x => x.team === team).length
        // (from the build room, index.js goLive: seen false, his device never reached the build (the match never got to
        // him); quit, he left the build himself; out, the build clock ran out on him)
        this.seats.push({ vid: str(p.vid, 64), uid: p.uid ?? null, name: str(p.name, 24) || 'Guest', streak: cleanStreak(p.streak), pos, team, slot, build: cleanBuild(p.build, pos), look: p.look ?? null, cpu: null, seat: seatNew(), ws: null, awayT: 0, out: !!p.out,
          afkB: !!p.out, noRoom: p.seen === false, quitB: !!p.quit })
        return
      }
      const r = realBuild(p.pick) ?? realBuild({ name: 'Stephen Curry', pos: 'guard' })
      this.seats.push({ vid: str(p.vid, 64), uid: p.uid ?? null, name: str(p.name, 24) || 'Guest', streak: cleanStreak(p.streak), pos: r.pos, team: i % M.teams, slot: Math.floor(i / M.teams), build: r.build, look: r.look, cpu: null, seat: seatNew(), ws: null, awayT: 0 })
    })
    // (a seat that's out from the start, a 1v1 / 2v2 build never finished, is the CPU's: nobody waits on it)
    this.need = this.seats.filter(x => !x.out).length || 1
    // nobody's device shows in time: the game goes on without him
    // (one man alone is no game: he goes back to the queue, and nothing is booked. The match never started: a device
    // that dials in after this is told so (nostart), never left waiting on TIPPING OFF for a game that won't come)
    this.showTimer = setTimeout(() => {
      if (this.g) return
      const here = this.seats.filter(x => x.ws)
      if (here.length >= Math.min(2, this.need)) return this.begin()
      this.nostart = true; this.closed = true; this.keep('done', 'nostart')
      for (const x of here) send(x.ws, { t: 'requeue', why: 'nostart' })
    }, Math.max(1000, (b.at ?? Date.now()) + SHOW_MS - Date.now()))
  }
  async fetch(req) {
    const url = new URL(req.url)
    if (url.pathname === '/init' && req.method === 'POST') {
      const b = await req.json().catch(() => null)
      if (!b || !Array.isArray(b.players)) return new Response('bad', { status: 400 })
      const made = { code: str(b.code, 8), mode: b.mode, players: b.players, keys: b.keys || {}, at: Date.now() }
      await this.state.storage.put('made', made)
      // (a room that was over, handed out again: a new game from nothing)
      if (this.closed) { this.closed = false; this.nostart = false; this.made = null; this.g = null; this.booked = null; this.votes.clear(); try { await this.state.storage.delete('done') } catch {} }
      this.setUp(made)
      return new Response('ok')
    }
    const local = LOCAL.test(req.headers.get('Origin') || '')
    const [client, server] = Object.values(new WebSocketPair())
    server.accept()
    server.local = local
    server.addEventListener('message', e => this.onMessage(server, e.data))
    const bye = () => this.onClose(server)
    server.addEventListener('close', bye); server.addEventListener('error', bye)
    return new Response(null, { status: 101, webSocket: client })
  }
  onClose(ws) {
    try { ws.close(1000, 'bye') } catch {}            // finish the close (else the device's socket hangs in CLOSING)
    const vid = this.conns.get(ws)
    this.conns.delete(ws)
    const st = this.seats.find(x => x.vid === vid)
    if (st && st.ws === ws) st.ws = null
    // nobody left: stop the clock (a room with no one in it costs nothing). A queue's game everyone walked out of
    // is over for all of them, each one left it: once none of them has been back for WALK_MS (a line that drops and
    // dials again, the last man's or all of them at once, is no walkout)
    if (!this.conns.size) {
      this.stop()
      clearTimeout(this.walkTimer); this.walkTimer = 0
      if (this.made && !this.closed && this.g && this.g.phase !== 'over') {
        const walk = () => { this.walkTimer = 0; if (!this.conns.size && this.g && this.g.phase !== 'over') this.later(this.book(true)) }
        if (BtLiveRoom.WALK_MS > 0) this.walkTimer = setTimeout(walk, BtLiveRoom.WALK_MS); else walk()
      }
    } else this.rematchCheck()
  }
  // (kept past a sleep; a room made in a check has no storage)
  keep(k, v) { try { const p = this.state?.storage?.put?.(k, v); if (p) this.later(p) } catch {} }
  stop() { if (this.loop) { clearTimeout(this.loop); this.loop = 0 } }
  // slow work (Supabase: the ratings, the record) never holds up a tick: it runs on its own, kept alive till it's done
  later(p) { p = Promise.resolve(p).catch(() => {}); try { this.state?.waitUntil?.(p) } catch {} return p }
  // a round trip for seat st (ms), smoothed (lagcomp.js lagRtt); kept on the seat for the rematch
  rtt(st, ms) {
    const i = this.seats.indexOf(st)
    if (this.lag) { lagRtt(this.lag, i, ms); st.rtt = this.lag.rtt[i] } else st.rtt = st.rtt ? st.rtt + 0.25 * (ms - st.rtt) : ms
  }
  // every 2 s from 2 s in, each person's line is asked for an echo (a new app answers spr { c }; an old one ignores it.
  // Not at the tip: a device whose screen isn't up yet keeps the first messages in a short queue, for the snapshots)
  probe(now) {
    for (const x of this.seats) if (x.ws && x.vid) send(x.ws, { t: 'sp', c: now })
    this.lines()
  }
  // each man's line as his device has it (nq), to every screen: before the tip each one shows them all
  lines(force = false) {
    const now = Date.now()
    if (!force && now - (this.nqAt ?? 0) < 900) return
    this.nqAt = now
    const q = this.seats.map(x => (x.vid && x.ws ? x.nq ?? null : null)), names = this.seats.map(x => (x.vid ? x.name : null))
    for (const [w, vid] of this.conns) send(w, { t: 'nq', q, names, i: this.seats.findIndex(x => x.vid === vid) })
  }
  setupFor(i) {
    const M = MODES[this.mode]
    return { t: 'seat', i, size: M.perTeam, mode: this.mode, seed: this.seed, seats: this.seats.map(x => ({ name: x.name, streak: x.streak || 0, pos: x.pos, team: x.team, cpu: !x.vid || !!x.out, look: x.look, build: x.build })) }
  }
  onMessage(ws, data) {
    const m = parse(data); if (!m) return
    const now = Date.now()
    if (m.t === 'hello') return this.hello(ws, m)
    const vid = this.conns.get(ws); if (!vid) return
    const st = this.seats.find(x => x.vid === vid)
    if (m.t === 'ping') {
      send(ws, { t: 'pong', c: m.c, k: this.g?.tick ?? 0 })
      // (r: the round trip his device last measured, ms, for the lag compensation; only until the room times its own)
      if (st && !st.rttOwn && Number.isFinite(m.r) && m.r > 0) this.rtt(st, m.r)
      // (q: how good his line is as his device measures it, 0 WEAK, 1 GOOD, 2 EXCELLENT: passed on to everyone)
      if (st && Number.isInteger(m.q) && m.q >= 0 && m.q <= 2 && st.nq !== m.q) { st.nq = m.q; this.lines() }
      return
    }
    // the answer to the room's own probe (sp, below): the round trip as the room times it, what the rewind goes by.
    // An older app answers neither (no r, no spr): no rewind, the game as it was
    if (m.t === 'spr' && st && Number.isFinite(m.c) && m.c > 0 && m.c <= now) { st.rttOwn = true; this.rtt(st, Math.max(1, now - m.c)); return }
    // (came: his device is playing this game, his first input in it: from here on, going is leaving it)
    if (m.t === 'in' && st) { if (seatMsg(st.seat, m, now)) { st.came = true; this.relay(ws, st, m, now) } return }
    if (m.t === 'start' && !this.made && !this.g && this.seats.some(x => x.vid)) return this.begin()
    // a queue's game: he quit (QUIT on his device): out of it at once, the others play on (1v1 / 2v2: the CPU takes his
    // man; a side with nobody left on it has lost)
    if (m.t === 'quit' && st && this.made && this.g && this.g.phase !== 'over') {
      st.quit = true
      this.leave(this.seats.indexOf(st))
      if (this.g.phase === 'over') { this.broadcast(); this.stop(); this.later(this.book()) } else this.broadcast()
      return
    }
    if (m.t === 'again' && st && this.g?.phase === 'over') {
      // a queue's game runs it back only with all three still here; short a man, back to the queue
      if (this.made && this.seats.some(x => !x.ws)) return send(ws, { t: 'requeue' })
      this.votes.add(vid); this.rematchCheck()
    }
  }
  // a rematch: when every person still in (a live line) has asked for it
  rematchCheck() {
    if (this.g?.phase !== 'over' || !this.votes.size) return
    const inRoom = this.seats.filter(x => x.vid && x.ws)
    // (a queue's game: someone has gone since the asks began, so the ones who asked go back to the queue)
    if (this.made && inRoom.length < this.seats.length) { for (const x of inRoom) if (this.votes.has(x.vid)) send(x.ws, { t: 'requeue' }); this.votes.clear(); return }
    const have = inRoom.filter(x => this.votes.has(x.vid)).length
    if (have >= inRoom.length) return this.begin()
    for (const x of inRoom) send(x.ws, { t: 'again', have, need: inRoom.length })
  }
  hello(ws, m) {
    const vid = str(m.vid, 64); if (!vid) return
    ws.wire = m.v === WIRE3 ? WIRE3 : m.v === WIRE ? WIRE : 1   // (wire 2: a snapshot every tick, each his own: broadcast; 3: and relay)
    // its game is booked and done with: nothing here to come back to (his device shows it's over and stops dialing)
    // (nostart: the game never tipped off, nobody's booked anything)
    if (this.closed) { send(ws, { t: 'gone', why: this.nostart ? 'nostart' : 'over' }); try { ws.close(1000, 'over') } catch {} return }
    if (this.made) {
      // a queue's room: only its three, each with the key he queued with; his build, name and look are already here
      const st = this.seats.find(x => x.vid === vid)
      if (!st) { send(ws, { t: 'gone', why: 'full' }); return }
      if (!keyOk(this.keys, vid, key(m))) return reject(ws)
    } else if (ws.local === false) { send(ws, { t: 'gone', why: 'none' }); return }   // (fetch marks every socket; a headless check's own sockets are let in)
    for (const [w, v] of this.conns) if (v === vid && w !== ws) { this.conns.delete(w); try { w.close(1000, 'replaced') } catch {} }
    this.conns.set(ws, vid)
    clearTimeout(this.walkTimer); this.walkTimer = 0
    let st = this.seats.find(x => x.vid === vid)
    if (!st) {
      if (this.g) { send(ws, { t: 'gone', why: 'started' }); return }
      if (!this.mode) {
        // (an old device that sends a size: 1 or 2; 3 was 3v3, gone: 1v1)
        this.mode = modeKey(m.mode ?? m.size)
        const M = MODES[this.mode]
        for (let t = 0; t < M.teams; t++) for (let slot = 0; slot < M.perTeam; slot++) this.seats.push({ vid: null, name: '', pos: null, team: t, slot, build: null, look: null, cpu: null, seat: seatNew(), ws: null })
        this.need = m.humans ? Math.min(M.seats, Math.max(1, m.humans | 0)) : M.seats
      }
      // a person plays his own build at his own position; the teams fill in turn (the second one in is on the other
      // side, the third back on the first), King of the Hill seat by seat
      const pos = m.pos === 'big' ? 'big' : 'guard'
      const open = this.seats.filter(x => !x.vid)
      const humans = this.seats.length - open.length
      const want = MODES[this.mode].teams === 2 ? humans % 2 : -1
      st = open.find(x => x.team === want) ?? open[0]
      if (!st) { send(ws, { t: 'gone', why: 'full' }); return }
      Object.assign(st, { vid, name: str(m.name, 24) || 'Guest', pos, build: cleanBuild(m.build, pos), look: cleanLook(m.look) })
      // the first one in brings the CPUs for the empty seats (a practice pick; on the real lobby the server picks)
      if (Array.isArray(m.cpus) && !this.cpus) this.cpus = m.cpus.slice(0, 6).map(c => ({ name: str(c.name, 24) || 'CPU', pos: c.pos === 'big' ? 'big' : 'guard', build: c.build, look: cleanLook(c.look) }))
    }
    st.ws = ws; st.seat.heard = Date.now()
    if (!this.g) {
      // (a queue's room has its three seats named from the start: who's in is whose device is here)
      const have = this.seats.filter(x => (this.made ? x.ws : x.vid)).length
      for (const [w] of this.conns) send(w, { t: 'wait', need: this.need, have, mode: this.mode })
      this.lines(true)
      if (have >= this.need) this.begin()
      return
    }
    send(ws, this.setupFor(this.seats.indexOf(st)))
    send(ws, snapOf(this.g, this.log, this.acks()))
    if (this.g.phase !== 'over' && !this.loop) this.run()
  }
  // the CPUs for the empty seats, once (a rematch keeps them): the ones the first device brought, else a plain build.
  // In 2v2 a CPU plays the other position from his teammate's; one on one (and King of the Hill) the first person's
  fillCpus() {
    const pool = [...(this.cpus ?? [])]
    const first = this.seats.find(x => x.vid)?.pos ?? 'guard'
    for (const x of this.seats) {
      if (x.vid || x.cpu) continue
      const mate = this.seats.find(o => o !== x && o.team === x.team && o.pos)
      const pos = MODES[this.mode].perTeam > 1 ? (mate ? (mate.pos === 'big' ? 'guard' : 'big') : x.slot ? 'big' : 'guard') : first
      const i = pool.findIndex(c => c.pos === pos)
      const c = i >= 0 ? pool.splice(i, 1)[0] : { name: 'CPU', pos, build: null, look: null }
      Object.assign(x, { name: c.name, pos, look: c.look ?? { photo: null, faceCenter: null, skin: null, num: null }, build: cleanBuild(c.build, pos), cpu: true })
    }
  }
  begin() {
    this.fillCpus()
    this.seed = `btl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    // the seats in the order the game numbers its players (team 0 first)
    this.seats.sort((a, b) => a.team - b.team || a.slot - b.slot)
    const M = MODES[this.mode]
    const teams = [...Array(M.teams).keys()].map(t => this.seats.filter(x => x.team === t).map(x => ({ id: `t${t}p${x.slot}`, name: x.name, pos: x.pos, build: x.build })))
    this.g = createGame({ teams, seed: this.seed, mode: this.mode })
    // the lag compensation (src/lib/btlive/lagcomp.js): each man's round trip carries over from before the tip
    this.lag = lagNew(this.seats.length)
    this.seats.forEach((x, i) => { if (x.rtt) this.lag.rtt[i] = x.rtt })
    setLag(this.g, this.lag)
    this.log = []; this.evq = 0; this.votes.clear()
    for (const x of this.seats) { x.seat = { ...seatNew(), heard: x.seat.heard }; x.awayT = 0; x.came = false; x.quit = false }
    // a queue's game that starts a man short (his device never came to the tip): never placed in it, so never booked
    // as leaving it (book). King of the Hill: out of it from the tip (sim.js kothLeave). 1v1 / 2v2: the CPU has his man
    // while he's away, as for a line that drops; in time, he takes him over, else he's out at AWAY_FORFEIT_TICKS
    if (this.made && this.mode === 'koth') this.seats.forEach((x, i) => { if (!x.ws) this.leave(i) })
    clearTimeout(this.showTimer)
    this.seats.forEach((x, i) => x.ws && send(x.ws, this.setupFor(i)))
    this.run()
  }
  acks() { return this.seats.map(x => x.seat.relDone) }
  // King of the Hill online: man i is out of the game for good (sim.js kothLeave: he can't win it, the other two play
  // on). log: put what it did in the snapshots' events now (a quit between ticks; a tick logs its own)
  leave(i, log = true) {
    const g = this.g
    if (!g || g.phase === 'over') return
    const n = g.events.length
    if (g.mode !== 'koth') {
      // 1v1 / 2v2: he's out for good (a forfeit); the CPU plays his man. A side with no one left on it loses it
      const x = this.seats[i]
      if (!x || x.out) return
      x.out = true
      if (this.seats.some(o => o.team === x.team && o.vid && !o.out)) return
      g.phase = 'over'; g.winner = 1 - x.team
      g.events.push({ e: 'final', winner: g.winner, score: [...g.score] })
    } else if (g.gone?.[i] || !kothLeave(g, i)) return
    if (!log) return
    // (between ticks: it goes out as a tick of its own. A device takes a snapshot only with a newer tick than the last
    // one it has, so the same tick again, the final most of all, would never reach a screen. The clock moves with it,
    // so the ticks still due stay the same)
    g.tick++; this.t0 -= STEP_MS
    for (const e of g.events.slice(n)) this.log.push({ ...e, sq: ++this.evq, k: g.tick })
  }
  run() {
    this.stop()
    this.t0 = Date.now() - (this.g.tick * STEP_MS)
    this.next()
  }
  // the timer for the next tick's moment (at once when one is owed)
  next() { this.loop = setTimeout(() => this.frame(), Math.max(0, Math.ceil(this.t0 + (this.g.tick + 1) * STEP_MS - Date.now()))) }
  // one tick: every seat's input (a person's own, or the CPU while his line is quiet or the seat has nobody in it)
  tickOnce(now = Date.now()) {
    const g = this.g
    const L = this.lag
    const inputs = this.seats.map((x, i) => {
      const live = x.vid && !x.out && now - x.seat.heard < AWAY_MS
      if (L) L.on[i] = live ? 1 : 0
      if (live) { x.awayT = 0; return seatInput(x.seat, g, i) }
      if (x.vid && !x.out) x.awayT = (x.awayT ?? 0) + 1
      return cpuInput(g, i, CPU_LEVEL)
    })
    // (wire 3: the rewind for a man is how far behind his screen had the man with the ball, as it said: lagcomp.js)
    if (L) this.seats.forEach((x, i) => { L.view[i] = x.ws?.wire === WIRE3 && x.seat.vk != null ? Math.max(0, g.tick - x.seat.vk) : -1 })
    step(g, inputs)
    if (L) lagRecord(L, g)
    // a queue's game: a man whose line has been gone 20 s in all has left it (the other two play it out)
    if (this.made) this.seats.forEach((x, i) => { if (x.vid && !x.out && (x.awayT ?? 0) > AWAY_FORFEIT_TICKS) this.leave(i, false) })
    for (const e of g.events) this.log.push({ ...e, sq: ++this.evq, k: g.tick })
    this.broadcast(g.tick % SEND_EVERY === 0 || g.phase === 'over')
    return inputs
  }
  frame() {
    this.loop = 0
    const g = this.g
    if (!g) return
    // the ticks owed by the clock: one now (a timer that came early runs none); past CATCH_UP the rest is let go
    const now = Date.now()
    let owed = Math.floor((now - this.t0) / STEP_MS) - g.tick
    if (owed > CATCH_UP) { this.t0 += (owed - CATCH_UP) * STEP_MS; owed = CATCH_UP }
    if (owed > 0 && g.phase !== 'over') { this.tickOnce(now); if (g.tick % (2 * HZ) === 1 && g.tick > 2 * HZ) this.probe(now) }
    while (this.log.length && this.log[0].k < g.tick - EVENT_KEEP) this.log.shift()
    if (g.phase === 'over') { this.broadcast(); if (this.made) this.later(this.book()); return }
    this.next()
  }
  // A queue's game is over (or everyone walked out of it): each man's rating (src/lib/rating.js, as in the lobbies:
  // the winner +20, the other one still in -12, a man who left -20) and the King of the Hill record (vs_results 'koth'),
  // once a game. A man who left (QUIT, his line away 20 s in all, or gone at the end) takes the forfeit, and since
  // kothLeave takes him out of it, his seat can never be the one that wins. The ones on an account
  // are told their new rating.
  async book(walked = false) {
    const g = this.g
    if (!g || this.booked === this.seed) return
    this.booked = this.seed
    // (kept: a room woken from a sleep after this never tips off again. A walkout: over here and now too, the game
    // isn't picked up by a man who comes back after it's been called)
    this.keep('done', this.seed)
    if (walked) this.closed = true
    // Never placed in it, through no doing of his own (owner 12-18: "it doesn't put me in the game, now I have to wait 30
    // minutes"): his device never reached the build (the match never got to him), or he built it and his device never
    // played a moment of the game (never dialled in before he was called out, or never sent a thing). No result, no
    // rating, no streak, and never booked as leaving: for him the match didn't start. The build clock running out on him
    // (afkB) is still his forfeit; a QUIT (in the game or the build) is still leaving
    const nofault = ({ x }) => !!x.vid && !x.cpu && !x.came && !x.quit && !x.quitB && (x.noRoom || !x.afkB)
    const people = this.seats.map((x, i) => ({ x, i })).filter(p => p.x.uid && !nofault(p))
    // (out: he left it, sim.js s.gone, so he could never win it; or his line was gone at the end for the whole
    // reconnect window. A line only stalled at the final, still inside its window, is no leaver: AWAY_FORFEIT_TICKS)
    const teams = g.mode !== 'koth'
    const left = ({ x, i }) => !!g.gone?.[i] || !!x.out || (!x.ws && (x.awayT ?? 0) > AWAY_FORFEIT_TICKS)
    const out = p => walked || left(p)
    const won = p => !walked && g.phase === 'over' && !out(p) && (teams ? g.winner === p.x.team : g.winner === p.i)
    // a man still in whose side was cut short by his own teammate leaving (2v2: the CPU had that man) loses no rating
    const cut = p => teams && !walked && !out(p) && !won(p) && this.seats.some((o, j) => o !== p.x && o.team === p.x.team && o.vid && left({ x: o, i: j }))
    const ratings = await bookRatings(this.env, people.map(p => ({ vid: p.x.vid, uid: p.x.uid, delta: cut(p) ? 0 : blacktopDelta({ won: won(p), forfeit: out(p) }) })), 'blacktop')
    // the leavers, for the lobby's cooldown (games.js: a few early exits in a day, a short wait before the next seat).
    // Not a walkout of everyone at once (the room's line or the server's), never a stall inside the window. Only a man
    // who really left: he quit (here or in the build), or he was playing it (came) and his line was gone for the whole
    // window. Never one who wasn't placed in it: the build clock ran out on him, or his device never got into the game
    if (!walked && this.env?.GAMES) {
      const keys = this.seats.map((x, i) => ({ x, i })).filter(p => p.x.vid && !p.x.cpu && left(p) && (p.x.quit || p.x.quitB || p.x.came)).flatMap(({ x }) => [x.uid && `u:${x.uid}`, `v:${x.vid}`].filter(Boolean))
      if (keys.length) { try { const ns = this.env.GAMES; await ns.get(ns.idFromName('blacktop')).fetch('https://games/leave', { method: 'POST', body: JSON.stringify({ keys }) }) } catch {} }
    }
    await bookVs(this.env, people.map(p => ({ uid: p.x.uid, result: out(p) ? 'forfeit' : won(p) ? 'win' : 'loss', position: p.x.pos, match_type: this.mode })))
    if (Object.keys(ratings).length) for (const [w] of this.conns) send(w, { t: 'rated', ratings })
    // the win streaks (streak.js), guests' too (worked out, never saved): King of the Hill's sides are the men
    const seated = this.seats.map((x, i) => ({ x, i })).filter(p => p.x.vid && !nofault(p))
    const winner = walked || g.phase !== 'over' ? -1 : g.winner
    const streaks = await bookStreaks(this.env, 'blacktop', blacktopResults(seated.map(p => ({ vid: p.x.vid, uid: p.x.uid, had: p.x.streak || 0, team: teams ? p.x.team : p.i, out: out(p) })), winner))
    for (const x of this.seats) if (streaks[x.vid] != null) x.streak = streaks[x.vid]
    if (Object.keys(streaks).length) for (const [w] of this.conns) send(w, { t: 'streaks', mode: 'blacktop', streaks })
  }
  // wire 3: a man's device just spoke; his spot and what it has him doing go straight on to the other screens (drawn
  // only: the game is the ticks'). r: the referee's clock now, u: about how long his message took
  relay(from, st, m, now) {
    const g = this.g
    if (!g || g.phase !== 'live') return
    let j = null
    for (const [w] of this.conns) {
      if (w === from || w.wire !== WIRE3) continue
      j ??= JSON.stringify(relayOf(this.seats.indexOf(st), m, (now - this.t0) / STEP_MS, (st.rtt || 0) / 2))
      if (j === 'null') return
      try { w.send(j) } catch {}
    }
  }
  // ── the snapshots (proto.js): wire 2 every tick, each device's own (written against the newest one his device has
  // said it has); wire 1 (an old app) every SEND_EVERY ticks, one for all (old: this tick is one of those)
  broadcast(old = true) {
    const g = this.g, acks = this.acks()
    if (this.histSeed !== this.seed) { this.hist = new Map(); this.histSeed = this.seed }
    let cur = this.hist.get(g.tick), one = null
    for (const [w, vid] of this.conns) {
      if (w.wire >= WIRE) {
        // (a tick's rows are kept as first sent: a device that has that tick has those)
        if (!cur) {
          cur = snapRows(g, this.evq); this.hist.set(g.tick, cur)
          for (const k of this.hist.keys()) if (k < g.tick - SNAP_KEEP || k > g.tick) this.hist.delete(k)
        }
        const st = this.seats.find(x => x.vid === vid)
        const base = st && st.seat.sk >= 0 ? this.hist.get(st.seat.sk) ?? null : null
        // (ik: the newest of his own inputs this tick was stepped with: how long a press takes to count, there and back)
        const o = snapOf2(g, cur, base, this.log, acks)
        if (st) o.ik = st.seat.k
        try { w.send(JSON.stringify(o)) } catch {}
      } else if (old) { one ??= JSON.stringify(snapOf(g, this.log, acks)); try { w.send(one) } catch {} }
    }
  }
}
