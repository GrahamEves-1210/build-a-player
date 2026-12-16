// SIXTY FEET: one duel's room (a Durable Object a game, made by the lobby, sixty.js). The room is the referee: both
// sides' calls come here and only here, the pitch is thrown here, the swing is judged here (the lag check), and every
// roll comes from the room's secret, which nobody sees until the game is booked (it goes out in `final`, so a replay
// can be checked). The wire is src/lib/sixty/proto.js; the rules are src/lib/sixty (rules, resolve, cpu, core).
//
//   build  both cards from each seat's own seeded spins (the other seat's progress only, "7/18"); T.BUILD, or both done
//   intro  the cards (cleaned: only what each seat's spins dealt, at real ratings) and the coin flip, T.INTRO_MAX
//   game   pitch by pitch: open → both lock (or the clock) → T.LOCK_BEAT → pitch {go} → the swing → result → ...
//   over   final, booked once (rating, vs_results 'sixty', streaks, book_sixty_game, leavers), rematch through the lobby
//
// A seat whose line goes quiet (T.AWAY_QUIET) or who lets the clock run out TIMEOUTS_AWAY times in a row is AWAY: the
// CPU plays his calls and his swing (cpu.js) until he's back. Quiet for T.AWAY_FORFEIT in one stretch: he has left
// (a forfeit; a stall that comes back inside the window never counts). Both lines gone T.WALK_MS: a walkout. The state
// is saved after every pitch, so a room put to sleep picks the game up at the next window. Once booked it never
// plays again (keep('done'): btlive.js's Nov 27 lesson).
//
// env.SIXTY_BEAT (checks only, 0.05-1): the result beats, the intro and the half-inning breaks × this. The pitch's
// own flight and the swing window are never scaled.
import { newMatch, callWindow, applyResult, capIfDue, forfeit, boxScore, batSeat, pitSeat } from '../../src/lib/sixty/rules.js'
import { rollsFor, throwPitch, pathOf, swingEl, resolvePitch, legalPitCall, legalBatCall } from '../../src/lib/sixty/resolve.js'
import { cpuPitch, cpuBat, cpuSwing, catcherSign } from '../../src/lib/sixty/cpu.js'
import { cleanSixty, cardOf, ovrOf, botCards } from '../../src/lib/sixty/core.js'
import { T, TIMEOUTS_AWAY, CPU_SWING_SD, SWING_LAG_CAP_MS, FLAGS, RULES_V, FARM_CAP } from '../../src/lib/sixty/tune.js'
import { PROTO_V, PROTO_MIN, parse, cleanClient, S } from '../../src/lib/sixty/proto.js'
import { seeded } from '../../src/lib/rng.js'
import { EMOTES } from '../../src/lib/blacktopCore.js'
import { sixtyDelta } from '../../src/lib/rating.js'
import { bookRatings, bookVs, canBook } from './rating.js'
import { bookStreaks, blacktopResults, cleanStreak } from './streak.js'
import { keyOk, str, send } from './queue.js'

const MAX_WATCHERS = 50
const STALE_MS = 30 * 60 * 1000
const PRACTICE_BUILD = 600000
const EMOTE_MS = 2000, CHAT_MS = 2000
const QUICK_N = 16                       // quick-chat lines (the client's list; the room relays the index)
const svc = env => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' })
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('')
const sideCount = b => (b && typeof b === 'object' ? Object.keys(b).length : 0)

export class SixtyRoom {
  static WALK_MS = T.WALK_MS
  constructor(state, env) {
    this.state = state; this.env = env
    this.k = Math.min(1, Math.max(0.05, Number(env?.SIXTY_BEAT) || 1))
    this.made = null; this.closed = false
    this.seats = []; this.watchers = new Set()
    this.phase = null; this.s = null; this.secret = null; this.clean = [null, null]; this.ovr = [null, null]
    this.win = null; this.flight = null
    this.timers = new Set(); this.dog = 0; this.walkTimer = 0
    this.booked = false; this.votes = new Set()
    state?.blockConcurrencyWhile?.(async () => {
      const m = await state.storage.get('made'); if (!m) return
      if (await state.storage.get('done') || Date.now() - (m.at ?? Date.now()) > STALE_MS) { this.closed = true; return }
      this.setUp(m)
      const c = await state.storage.get('cards')
      if (Array.isArray(c)) c.forEach((y, i) => { if (this.seats[i] && !this.seats[i].cpu) Object.assign(this.seats[i], { cards: y.cards, done: y.done }) })
      const g = await state.storage.get('g')
      if (g) this.restore(g)
    })
  }
  // ── the room's clocks ──
  later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); fn() }, Math.max(0, ms)); this.timers.add(id); return id }
  clearAll() { for (const id of this.timers) clearTimeout(id); this.timers.clear(); if (this.dog) { clearInterval(this.dog); this.dog = 0 } }
  bg(p) { p = Promise.resolve(p).catch(() => {}); try { this.state?.waitUntil?.(p) } catch {} return p }
  keep(k, v) { try { const p = this.state?.storage?.put?.(k, v); if (p) this.bg(p) } catch {} }
  save() {
    if (!this.s) return
    this.keep('g', { phase: this.phase, s: this.s, secret: this.secret, clean: this.clean, ovr: this.ovr, start: this.start0, intro: this.introEnds,
      seats: this.seats.map(x => ({ timeouts: x.timeouts, quit: !!x.quit, stats: x.stats, lastBat: x.lastBat ?? null })) })
  }
  restore(g) {
    Object.assign(this, { phase: g.phase, s: g.s, secret: g.secret, clean: g.clean, ovr: g.ovr, start0: g.start, introEnds: g.intro })
    g.seats?.forEach((y, i) => { if (this.seats[i]) Object.assign(this.seats[i], { timeouts: y.timeouts ?? 0, quit: !!y.quit, stats: y.stats ?? this.seats[i].stats, lastBat: y.lastBat }) })
    this.woke = true
  }
  // ── set up from the lobby's /init ──
  setUp(m) {
    this.made = m
    this.keys = m.keys || {}
    this.practice = !!m.practice
    this.seats = (m.players || []).slice(0, 2).map(p => ({
      vid: str(p.vid, 64), uid: p.cpu ? null : str(p.uid, 64) || null, name: str(p.name, 24) || 'Guest', streak: cleanStreak(p.streak),
      cos: p.cos && typeof p.cos === 'object' ? p.cos : null, dev: str(p.dev, 64) || null, cpu: !!p.cpu,
      ws: null, heard: 0, rtt: 0, rttOwn: false, nq: null, away: null, awayAt: 0, timeouts: 0, quit: false,
      cards: { bat: {}, pit: {} }, done: { bat: false, pit: false }, emoteAt: 0, chatAt: 0, stats: { e: [], rel: 0, perfect: 0 },
    }))
    for (const x of this.seats) if (x.cpu) { x.cards = botCards(m.code, x.vid); x.done = { bat: true, pit: true } }
    if (!this.phase) {
      this.phase = 'build'
      this.buildEnds = (m.at ?? Date.now()) + (this.practice ? PRACTICE_BUILD : T.BUILD)
      this.buildTimer = this.later(() => this.begin(), this.buildEnds - Date.now())
    }
  }
  async fetch(req) {
    const url = new URL(req.url)
    if (url.pathname === '/init' && req.method === 'POST') {
      const b = await req.json().catch(() => null)
      if (!b || !Array.isArray(b.players) || b.players.length !== 2 || !b.code) return new Response('bad', { status: 400 })
      const made = { code: str(b.code, 8), players: b.players, keys: b.keys || {}, practice: !!b.practice, table: Number.isInteger(b.table) ? b.table : 1, hint: b.hint ?? null, at: Date.now() }
      this.clearAll()
      Object.assign(this, { made: null, closed: false, phase: null, s: null, win: null, flight: null, booked: false, woke: false })
      this.votes.clear()
      try { await this.state.storage.delete(['done', 'g', 'cards']) } catch {}
      await this.state.storage.put('made', made)
      this.setUp(made)
      return new Response('ok')
    }
    const [client, server] = Object.values(new WebSocketPair())
    server.accept()
    server.addEventListener('message', e => this.onMessage(server, e.data))
    const bye = () => this.onClose(server)
    server.addEventListener('close', bye); server.addEventListener('error', bye)
    return new Response(null, { status: 101, webSocket: client })
  }
  // ── sending ──
  toSeats(m) { for (const x of this.seats) if (x.ws) send(x.ws, m) }
  toAll(m) { this.toSeats(m); for (const w of this.watchers) send(w, m) }
  seatOf(ws) { return this.seats.findIndex(x => x.ws === ws) }
  snapshot(you) {
    const seat = Number.isInteger(you) ? you : null, open = this.win && !this.win.both ? this.win : null
    const shown = this.phase !== 'build'
    return {
      t: 'room', v: PROTO_V, rules: RULES_V, phase: this.phase, code: this.made?.code, practice: this.practice, you: seat ?? 'watch',
      seats: this.seats.map((x, i) => ({
        name: x.name, uid: x.uid, streak: x.streak, cos: x.cos, cpu: x.cpu, away: !!x.away, q: x.nq,
        n: { bat: sideCount(x.cards.bat), pit: sideCount(x.cards.pit) }, done: { ...x.done },
        ...(shown && this.clean[i] ? { cards: this.clean[i], ovr: this.ovr[i] } : {}),
      })),
      buildEnds: this.buildEnds ?? null,
      ...(this.phase === 'build' ? { ends: this.buildEnds, ...(seat != null ? { build: this.seats[seat].cards } : {}) } : {}),
      ...(this.phase === 'intro' ? { intro: this.introEnds } : {}),
      ...(this.s ? { state: this.s, home: this.s.home } : {}),
      ...(open && this.phase === 'game' ? { open: {
        pn: open.pn, until: open.until, win: open.w, locked: { pit: !!open.calls.pit, bat: !!open.calls.bat },
        role: seat == null ? 'watch' : seat === open.w.pit ? 'pit' : 'bat',
        mine: seat == null ? null : (seat === open.w.pit ? open.calls.pit : open.calls.bat) ?? null,
      } } : {}),
      ...(this.flight && !this.flight.done ? { pitch: { pn: this.flight.pn, go: this.flight.go, path: pathOf(this.flight.path) } } : {}),
      clock: { now: Date.now(), buildEnds: this.buildEnds ?? null, start: this.start0 ?? null, cap: this.start0 ? this.start0 + T.CAP : null },
      watchers: this.watchers.size,
    }
  }
  // ── messages ──
  async onMessage(ws, data) {
    const raw = parse(data)
    if (!raw) return
    if (this.watchers.has(ws)) return
    const m = cleanClient(raw)
    if (!m) return
    const now = Date.now()
    if (m.t === 'hello') return this.hello(ws, m)
    if (m.t === 'watch') return this.watch(ws)
    const i = this.seatOf(ws); if (i < 0) return
    const x = this.seats[i]
    x.heard = now
    if (x.away === 'quiet') this.back(i)
    switch (m.t) {
      case 'ping':
        send(ws, S.pong(m.c, now))
        if (!x.rttOwn && m.r > 0) this.rtt(x, m.r)
        if (m.q && m.q !== x.nq) { x.nq = m.q; this.toAll({ t: 'net', seat: i, q: m.q }) }
        return
      case 'spr': if (m.c > 0 && m.c <= now) { x.rttOwn = true; this.rtt(x, Math.max(1, now - m.c)) } return
      case 'card': return this.card(i, m)
      case 'call': return this.call(i, m)
      case 'swing': return this.swing(i, m, now)
      case 'back': if (x.away) this.back(i); return
      case 'quit': return this.quit(i)
      case 'again': return this.again(i)
      case 'emote':
        if (!EMOTES.includes(m.e) || now - x.emoteAt < EMOTE_MS) return
        x.emoteAt = now; this.toAll({ t: 'emote', seat: i, e: m.e }); return
      case 'chat': {
        // between plate appearances only (no pitch in the air, a fresh count), or before and after the game
        if (m.q >= QUICK_N || now - x.chatAt < CHAT_MS) return
        if (this.phase === 'game' && ((this.flight && !this.flight.done) || this.s.count.b || this.s.count.s)) return
        x.chatAt = now; this.toAll({ t: 'chat', seat: i, name: x.name, q: m.q }); return
      }
    }
  }
  hello(ws, m) {
    if (m.v < PROTO_MIN) { send(ws, S.err('old')); try { ws.close(1000, 'old') } catch {} return }
    if (this.closed || !this.made) { send(ws, S.err('gone')); try { ws.close(1000, 'over') } catch {} return }
    const i = this.seats.findIndex(x => x.vid === m.vid && !x.cpu)
    if (i < 0) { send(ws, S.err('full')); try { ws.close(1000, 'not a seat') } catch {} return }
    if (!keyOk(this.keys, m.vid, m.key)) { send(ws, S.err('nokey')); try { ws.close(1000, 'seat taken') } catch {} return }
    const x = this.seats[i]
    if (x.ws && x.ws !== ws) { const old = x.ws; x.ws = null; try { old.close(1000, 'replaced') } catch {} }
    x.ws = ws; x.heard = Date.now()
    clearTimeout(this.walkTimer); this.walkTimer = 0
    if (x.away === 'quiet') this.back(i)
    send(ws, this.snapshot(i))
    // a room woken from a sleep mid-game: the game picks up at the next window
    if (this.woke && this.phase === 'game' && this.s?.phase === 'play' && !this.win) { this.woke = false; this.watchdog(); this.openWindow() }
    else if (this.woke && this.phase === 'intro') { this.woke = false; this.watchdog(); this.later(() => this.playBall(), Math.max(0, (this.introEnds ?? 0) - Date.now())) }
    if (this.phase === 'build') this.maybeBegin()
  }
  watch(ws) {
    const why = !this.made || this.practice ? 'gone' : this.phase === 'build' ? 'early' : this.watchers.size >= MAX_WATCHERS ? 'full' : null
    if (why) { send(ws, { t: 'nowatch', why }); try { ws.close(1000, 'no watching') } catch {} return }
    this.watchers.add(ws)
    send(ws, this.snapshot('watch'))
    this.toAll({ t: 'watchers', n: this.watchers.size })
  }
  onClose(ws) {
    try { ws.close(1000, 'bye') } catch {}
    if (this.watchers.delete(ws)) { this.toAll({ t: 'watchers', n: this.watchers.size }); return }
    const i = this.seatOf(ws); if (i < 0) return
    this.seats[i].ws = null
    if (this.phase === 'build') { this.later(() => this.maybeBegin(), 20500); return }
    // a rematch asked for, and now one of them has gone: the other goes back to the lobby on his own
    if (this.phase === 'over' && this.votes.size) this.again(-1)
    const humans = this.seats.filter(x => !x.cpu)
    if (humans.every(x => !x.ws) && (this.phase === 'game' || this.phase === 'intro') && !this.walkTimer) {
      this.walkTimer = setTimeout(() => { this.walkTimer = 0; if (this.seats.filter(x => !x.cpu).every(x => !x.ws) && this.s?.phase === 'play') this.end(forfeit(this.s, null, 'walkout')) }, SixtyRoom.WALK_MS)
    }
  }
  rtt(x, ms) { if (!(ms > 0) || ms > 5000) return; x.rtt = x.rtt ? x.rtt + 0.25 * (Math.min(ms, x.rtt * 3 + 100) - x.rtt) : ms }
  // ── the build ──
  card(i, m) {
    if (this.phase !== 'build') return
    const x = this.seats[i]
    x.cards[m.side] = m.build; x.done[m.side] = m.done
    // (kept: a room put to sleep in the build still has every chip placed so far)
    this.keep('cards', this.seats.map(y => ({ cards: y.cards, done: y.done })))
    this.toAll({ t: 'build', seat: i, side: m.side, n: sideCount(m.build), of: 9, done: m.done })
    this.maybeBegin()
  }
  maybeBegin() {
    if (this.phase !== 'build') return
    const now = Date.now()
    // everyone here is done, and anyone not here is done or has been gone 20 s (he's not coming back)
    const ready = this.seats.every(x => x.cpu || x.quit || (x.done.bat && x.done.pit) || (!x.ws && now - (x.heard || this.made.at) > 20000))
    if (ready && this.seats.some(x => !x.cpu && x.ws)) this.begin()
  }
  // the cards are read back from the rosters: only what each seat's spins dealt counts, at real ratings
  begin() {
    if (this.phase !== 'build') return
    const code = this.made.code
    this.clearAll()
    this.clean = this.seats.map(x => cleanSixty(x.cards, code, x.vid))
    this.ovr = this.clean.map(c => ({ bat: ovrOf(c, 'bat'), pit: ovrOf(c, 'pit') }))
    this.secret = hex(16)
    this.s = newMatch({ seed: code, cards: this.seats.map((x, i) => cardOf(this.clean[i], x.name)) })
    this.phase = 'intro'
    this.introEnds = Date.now() + T.INTRO_MAX * this.k
    // a seat with nobody here at the start: the CPU's from the first pitch, and the clock on his forfeit runs (SHOW_MS)
    const now = Date.now()
    this.seats.forEach((x, i) => { if (!x.cpu && !x.ws) { x.away = 'quiet'; x.awayAt = now; x.heard = 0 } })
    for (let i = 0; i < 2; i++) if (this.seats[i].ws) send(this.seats[i].ws, this.snapshot(i))
    this.save()
    const quitter = this.seats.findIndex(x => x.quit)
    if (quitter >= 0) return this.end(forfeit(this.s, quitter))
    this.watchdog()
    this.later(() => this.playBall(), this.introEnds - now)
  }
  playBall() {
    if (this.phase !== 'intro') return
    this.phase = 'game'
    this.start0 = Date.now()
    this.post()
    this.openWindow()
  }
  // ── AWAY, the probes, the forfeit window: once a second while the game is on ──
  watchdog() {
    if (this.dog) return
    let n = 0
    this.dog = setInterval(() => {
      const now = Date.now()
      if (++n % Math.round(T.PING_EVERY / 1000) === 0) for (const x of this.seats) if (x.ws) send(x.ws, { t: 'sp', c: now })
      if (this.phase !== 'game' && this.phase !== 'intro') return
      this.seats.forEach((x, i) => {
        if (x.cpu) return
        if (!x.away && (!x.ws || now - x.heard > T.AWAY_QUIET)) this.goAway(i, 'quiet')
        if (x.away === 'quiet' && x.ws && now - x.heard <= T.AWAY_QUIET) this.back(i)
      })
      // gone in one stretch for the whole window: he has left (both gone is the walkout's, onClose)
      const humans = this.seats.filter(x => !x.cpu)
      if (humans.every(x => !x.ws)) return
      const left = this.seats.findIndex(x => !x.cpu && x.away === 'quiet' && now - x.awayAt > T.AWAY_FORFEIT)
      if (left >= 0 && this.s?.phase === 'play') this.end(forfeit(this.s, left))
    }, 1000)
  }
  goAway(i, why) {
    const x = this.seats[i]
    if (x.away) return
    x.away = why; x.awayAt = Date.now()
    this.toAll({ t: 'away', seat: i, why })
    // the window that's open now: the CPU calls for him
    if (this.win && !this.win.both) this.autoCall(i)
  }
  back(i) {
    const x = this.seats[i]
    if (!x.away) return
    x.away = null; x.timeouts = 0
    this.toAll({ t: 'back', seat: i })
  }
  ctl(i) { const x = this.seats[i]; return x.cpu || !!x.away }
  // ── one pitch ──
  openWindow() {
    if (this.phase !== 'game') return
    if (this.s.phase !== 'play') return this.end(this.s)
    const now = Date.now(), w = callWindow(this.s)
    this.flight = null
    this.win = { pn: w.pn, w, until: now + T.CALL_MS, calls: {}, both: false }
    this.seats.forEach((x, i) => { if (x.ws) send(x.ws, S.open(w.pn, this.win.until, i === w.pit ? 'pit' : 'bat', w)) })
    for (const ws of this.watchers) send(ws, S.open(w.pn, this.win.until, 'watch', w))
    this.win.timer = this.later(() => this.clockOut(w.pn), T.CALL_MS)
    for (const i of [w.pit, w.bat]) if (this.ctl(i)) this.autoCall(i)
  }
  cpuR(i, pn) { return seeded(`${this.secret}:${pn}:cpu${i}`) }
  autoCall(i) {
    const W = this.win, role = i === W.w.pit ? 'pit' : 'bat'
    if (W.calls[role]) return
    const r = this.cpuR(i, W.pn)
    W.calls[role] = role === 'pit' ? cpuPitch(this.s, r) : cpuBat(this.s, r)
    W.auto = { ...W.auto, [role]: true }
    this.toAll(S.locked(W.pn, role))
    this.checkLocks()
  }
  call(i, m) {
    const W = this.win, x = this.seats[i]
    // (a call is him back at the controls, even one too late for this pitch)
    if (x.away) this.back(i)
    if (this.phase !== 'game' || !W || W.both || m.pn !== W.pn) return
    const role = i === W.w.pit ? 'pit' : 'bat'
    if ((role === 'pit' && !m.pit) || (role === 'bat' && !m.bat)) return
    x.timeouts = 0
    W.calls[role] = role === 'pit' ? m.pit : m.bat
    if (W.auto) delete W.auto[role]
    this.toAll(S.locked(W.pn, role))
    this.checkLocks()
  }
  checkLocks() {
    const W = this.win
    if (W.both || !W.calls.pit || !W.calls.bat) return
    W.both = true
    if (W.timer) { clearTimeout(W.timer); this.timers.delete(W.timer) }
    this.later(() => this.pitchIt(W.pn), T.LOCK_BEAT * this.k)
  }
  // the pitch clock ran out: the pitcher throws the catcher's sign (an average release), the batter keeps his last call
  clockOut(pn) {
    const W = this.win
    if (!W || W.pn !== pn || W.both) return
    for (const role of ['pit', 'bat']) {
      if (W.calls[role]) continue
      const i = role === 'pit' ? W.w.pit : W.w.bat, x = this.seats[i]
      W.calls[role] = role === 'pit' ? catcherSign(this.s, this.cpuR(i, pn)) : (x.lastBat ?? { sit: 'ANY', look: 'ANY', swing: 'contact', send: false })
      if (!x.cpu && ++x.timeouts >= TIMEOUTS_AWAY) this.goAway(i, 'timeouts')
    }
    this.checkLocks()
  }
  pitchIt(pn) {
    const W = this.win, s = this.s
    if (!W || W.pn !== pn || this.phase !== 'game') return
    const P = W.w.pit, B = W.w.bat
    const pc = legalPitCall(s, W.calls.pit), bc = legalBatCall(s, W.calls.bat)
    if (!W.auto?.bat) this.seats[B].lastBat = { ...bc, send: false }
    if (!W.auto?.pit && !this.seats[P].cpu && !pc.ibb) { this.seats[P].stats.rel++; if (pc.release === 'perfect') this.seats[P].stats.perfect++ }
    const path = throwPitch(s, pc, rollsFor(this.secret, pn).pitch)
    const now = Date.now()
    const F = this.flight = { pn, pc, bc, path, swing: null, done: false, auto: !!W.auto?.bat || this.ctl(B) }
    if (!path) return this.resolveNow(pn)
    F.go = now + T.GO_LEAD
    F.plateMs = T.WINDUP + path.T
    F.plateAt = F.go + F.plateMs
    const lag = Math.min(this.seats[B].rtt || 0, SWING_LAG_CAP_MS)
    this.toAll(S.pitch(pn, F.go, pathOf(path)))
    if (F.auto) {
      const sw = cpuSwing(s, bc, path, this.cpuR(B, `${pn}:sw`), { sd: CPU_SWING_SD })
      F.swing = sw ? { el: sw.el } : null
      F.timer = this.later(() => this.resolveNow(pn), F.plateAt - now + 60)
    } else F.timer = this.later(() => this.resolveNow(pn), F.plateAt + lag + T.RESOLVE_PAD - now)
  }
  swing(i, m, now) {
    const F = this.flight, x = this.seats[i]
    if (x.away === 'timeouts') this.back(i)
    if (!F || F.done || F.pn !== m.pn || F.swing || F.auto || i !== batSeat(this.s) || !F.path) return
    const el = swingEl({ el: m.el, recvAt: now, goAt: F.go, rtt: x.rtt, plateMs: F.plateMs })
    if (el == null) return
    F.swing = { el }
    // (the swing he chose with the press: the button he hit, CONTACT or POWER; the call's own when he didn't say)
    if (m.sw === 'contact' || m.sw === 'power') F.bc = { ...F.bc, swing: m.sw }
    if (F.timer) { clearTimeout(F.timer); this.timers.delete(F.timer) }
    F.timer = this.later(() => this.resolveNow(F.pn), F.plateAt - now)
  }
  resolveNow(pn) {
    const F = this.flight
    if (!F || F.pn !== pn || F.done) return
    F.done = true
    const before = this.s
    const res = resolvePitch(before, F.pc, F.bc, F.path, F.swing, rollsFor(this.secret, pn).play)
    let s = applyResult(before, res)
    s = capIfDue(s, Date.now() - this.start0)
    this.s = s
    this.win = null
    const B = batSeat(before)
    if (res.swung && !F.auto && Number.isFinite(res.e)) { const st = this.seats[B].stats; st.e.push(Math.round(res.e)); if (st.e.length > 80) st.e.shift() }
    this.toAll(S.result(res, s))
    this.save()
    if (s.phase === 'over') return this.end(s)
    const pa = s.pa !== before.pa
    const beat = (res.kind === 'play' ? (res.play.kind === 'HR' ? T.RES_HR : res.play.out ? T.RES_OUT : T.RES_HIT) : res.kind === 'ball' || res.kind === 'strike' ? T.RES_BALL : res.kind === 'ibb' ? T.RES_BALL : T.RES_WHIFF) + (pa && res.kind !== 'play' ? T.RES_STAMP : 0)
    const half = s.half !== before.half || s.inning !== before.inning
    if (half || pa) this.post()
    if (half) {
      this.later(() => { if (this.phase === 'game') this.toAll(S.half(this.s)) }, beat * this.k)
      this.later(() => this.openWindow(), (beat + T.HALF_BREAK) * this.k)
    } else this.later(() => this.openWindow(), Math.max(300, beat * this.k - T.OVERLAP * this.k))
  }
  quit(i) {
    if (this.phase === 'build') { this.seats[i].quit = true; return this.begin() }
    if ((this.phase === 'game' || this.phase === 'intro') && this.s?.phase === 'play') this.end(forfeit(this.s, i))
  }
  // ── the end ──
  end(s) {
    if (this.phase === 'over') return
    this.s = s
    this.phase = 'over'
    this.clearAll()
    this.win = null
    if (this.flight) this.flight.done = true
    const box = boxScore(s)
    this.toAll(S.final(s, box, this.secret))
    this.save()
    this.post(true)
    return this.bg(this.book(box))
  }
  async book(box) {
    if (this.booked) return
    this.booked = true
    this.keep('done', 1)
    const s = this.s, env = this.env
    if (this.practice) return
    const walked = s.ended === 'walkout', tie = s.winner == null && !walked
    const left = i => walked || s.leavers.includes(i)
    const resultOf = i => (left(i) ? 'forfeit' : tie ? 'tie' : s.winner === i ? 'win' : 'loss')
    const humans = this.seats.map((x, i) => ({ x, i })).filter(({ x }) => !x.cpu)
    // the same two accounts, a 4th ranked game in a day: it counts on the record, never on the rating
    const [a, b] = this.seats.map(x => x.uid)
    const farm = a && b ? (await this.pairGames(a, b)) >= FARM_CAP : false
    const deltas = humans.map(({ x, i }) => ({ vid: x.vid, uid: x.uid, i, delta: sixtyDelta({ won: resultOf(i) === 'win', forfeit: left(i), shutout: box.shutout && s.winner === i, tie, farm }) }))
    const ratings = await bookRatings(env, deltas, 'sixty')
    // the leavers, for the shared cooldown (games.js): never a walkout of both at once
    if (!walked && env.GAMES) {
      const keys = humans.filter(({ i }) => left(i)).flatMap(({ x }) => [x.uid && `u:${x.uid}`, `v:${x.vid}`].filter(Boolean))
      if (keys.length) { try { await env.GAMES.get(env.GAMES.idFromName('blacktop')).fetch('https://games/leave', { method: 'POST', body: JSON.stringify({ keys }) }) } catch {} }
    }
    if (!tie) await bookVs(env, humans.map(({ x, i }) => ({ uid: x.uid, result: resultOf(i), position: 'duel', match_type: 'sixty' })))
    await this.bookGame(box, farm)
    await this.flag()
    const rated = Object.fromEntries(deltas.map(d => [d.i, { delta: Math.round(d.delta), rating: ratings[d.vid]?.rating ?? null }]))
    // (each seat's at the top level as proto.js has it, { t, 0: {...}, 1: {...} }, and again under ratings)
    this.toAll({ t: 'rated', ...rated, ratings: rated, farm })
    if (!tie) {
      const streaks = await bookStreaks(env, 'sixty', blacktopResults(humans.map(({ x, i }) => ({ vid: x.vid, uid: x.uid, had: x.streak, team: i, out: left(i) })), walked ? -1 : s.winner))
      const bySeat = {}
      this.seats.forEach((x, i) => { if (streaks[x.vid] != null) { x.streak = streaks[x.vid]; bySeat[i] = streaks[x.vid] } })
      if (Object.keys(bySeat).length) this.toAll({ t: 'streaks', mode: 'sixty', ...bySeat, streaks: bySeat })
    }
  }
  async pairGames(a, b) {
    if (!canBook(this.env)) return 0
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    try {
      const r = await fetch(`${this.env.SUPABASE_URL}/rest/v1/sixty_games?select=id&created_at=gte.${encodeURIComponent(since)}&or=(and(home_uid.eq.${a},away_uid.eq.${b}),and(home_uid.eq.${b},away_uid.eq.${a}))&limit=20`, { headers: svc(this.env) })
      const j = r.ok ? await r.json().catch(() => []) : []
      return Array.isArray(j) ? j.length : 0
    } catch { return 0 }
  }
  // the game row and both players' stat lines (supabase/sixty_feet.sql book_sixty_game: code unique, so it books once)
  async bookGame(box, farm) {
    const s = this.s, env = this.env
    if (!canBook(env) || !this.seats.some(x => x.uid)) return
    const H = s.home, A = 1 - H, uid = i => this.seats[i].uid ?? null
    const p = {
      code: this.made.code, rules_v: RULES_V, ended: s.ended, farm,
      home_uid: uid(H), away_uid: uid(A), home_name: this.seats[H].name, away_name: this.seats[A].name,
      home_runs: s.score[H], away_runs: s.score[A], innings: box.innings,
      winner_uid: s.winner == null ? null : uid(s.winner),
      line: { home: box.line[H], away: box.line[A], hits: { home: box.hits[H], away: box.hits[A] } },
      box: { home: box.lines[H], away: box.lines[A] },
      cards: { home: this.clean[H], away: this.clean[A] },
      plays: s.plays.slice(-40), secret: this.secret,
      lines: box.lines.map(l => ({ uid: uid(l.seat), won: l.won, bat: l.bat, pit: l.pit })).filter(l => l.uid),
    }
    try {
      const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/book_sixty_game`, { method: 'POST', headers: svc(env), body: JSON.stringify({ p }) })
      if (!r.ok && r.status !== 404) console.error('[sixty] book', r.status, (await r.text().catch(() => '')).slice(0, 200))
    } catch (e) { console.error('[sixty] book', e?.message) }
  }
  // the timing-bot and perfect-meter flags (tune FLAGS): a row for a person to look at, nothing automatic
  async flag() {
    const env = this.env
    if (!canBook(env)) return
    const rows = []
    for (const x of this.seats) {
      if (!x.uid) continue
      const e = x.stats.e
      if (e.length >= FLAGS.swings) {
        const mu = e.reduce((a, b) => a + b, 0) / e.length, sd = Math.sqrt(e.reduce((a, b) => a + (b - mu) ** 2, 0) / e.length)
        if (sd < FLAGS.eSdMs) rows.push({ user_id: x.uid, kind: 'timing', detail: { code: this.made.code, swings: e.length, sd: Math.round(sd * 10) / 10, mean: Math.round(mu) } })
      }
      if (x.stats.rel >= FLAGS.swings && x.stats.perfect / x.stats.rel >= FLAGS.perfectShare) rows.push({ user_id: x.uid, kind: 'meter', detail: { code: this.made.code, pitches: x.stats.rel, perfect: x.stats.perfect } })
    }
    if (!rows.length) return
    try { await fetch(`${env.SUPABASE_URL}/rest/v1/sixty_flags`, { method: 'POST', headers: { ...svc(env), Prefer: 'return=minimal' }, body: JSON.stringify(rows) }) } catch {}
  }
  // ── the rematch: both ask, the lobby holds a table for the two of them ──
  async again(i) {
    if (this.phase !== 'over') return
    if (this.practice) { if (i >= 0 && this.seats[i].ws) send(this.seats[i].ws, { t: 'requeue', held: false, practice: true }); return }
    if (i >= 0) this.votes.add(i)
    const here = this.seats.map((x, j) => j).filter(j => this.seats[j].ws)
    if (here.length < 2) { for (const j of here) if (this.votes.has(j)) send(this.seats[j].ws, { t: 'requeue', held: false }); this.votes.clear(); return }
    if (this.votes.size < 2) return this.toSeats({ t: 'again', have: this.votes.size, need: 2 })
    this.votes.clear()
    let held = false, table = null
    try {
      const ns = this.env.SIXTY_LOBBY
      const r = await ns.get(ns.idFromName('sixty')).fetch('https://sixty/hold', { method: 'POST', body: JSON.stringify({ table: this.made.table ?? 1, players: this.seats.map(x => ({ vid: x.vid, uid: x.uid, name: x.name, cos: x.cos, streak: x.streak, dev: x.dev })), keys: this.keys }) })
      const j = await r.json().catch(() => ({})); held = !!j.ok; table = j.table ?? null
    } catch {}
    this.toSeats({ t: 'requeue', held, table })
  }
  // ── the hub's LIVE NOW list (games.js, the one list at /games: kind 'sixty', no size, so Blacktop's menu passes it by) ──
  async post(over = false) {
    const ns = this.env.GAMES
    if (!ns || this.practice || !this.made) return
    if (over && !this.listed) return
    this.listed = !over
    const s = this.s
    const body = over ? { code: this.made.code, over: true } : {
      code: this.made.code, kind: 'sixty', started: this.start0 ?? Date.now(), score: s ? [...s.score] : [0, 0], inning: s?.inning ?? 1, half: s?.half ?? 0, outs: s?.outs ?? 0, home: s?.home ?? 0,
      watchers: this.watchers.size, players: this.seats.map(x => ({ name: x.name, uid: x.uid, cos: x.cos, cpu: x.cpu })),
    }
    this.bg(ns.get(ns.idFromName('blacktop')).fetch('https://games/update', { method: 'POST', body: JSON.stringify(body) }).catch(() => null))
  }
}
