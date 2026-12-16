// SIXTY FEET: the device's line to a duel. Two sources that speak the same wire (proto.js), so the game screen
// (components/sixty/SixtyGame.jsx) never knows which one it's on:
//   onlineRoom({ code, hello })   the worker's SixtyRoom (live/src/sixtyRoom.js) over liveSocket (seat key + token),
//                                 the clock offset from the pong, the line's quality (WEAK / GOOD / EXCELLENT) from the
//                                 pings, the room's `sp` probes answered at once
//   practiceRoom({ seed, cards }) the same room run on the device against the CPU (engine.js playTurn + cpu.js), the
//                                 way Blacktop Live practice runs its referee locally. Books nothing
// A source: { on(fn) → off, send(msg), now() (the room's clock, ms), toLocal(roomMs) (performance.now() ms),
//             rtt(), quality(), state() ('live'|'connecting'), close(), practice }
// Every time on the device side is performance.now().
import { liveSocket } from '../blacktopServer.js'
import { seeded } from '../rng.js'
import { T, REVEAL, PACE, LOCK_BEAT } from './tune.js'
import { S, PROTO_V, cleanPitCall, cleanBatCall } from './proto.js'
import { newMatch, callWindow, capIfDue, boxScore, forfeit, openPA } from './rules.js'
import { legalBatCall } from './resolve.js'
import { cpuPitch, cpuBat, catcherSign } from './cpu.js'
import { playTurn } from './engine.js'

const CPU_SKILL = 0.75   // the CPU in practice and on an AWAY seat (live/src/sixtyRoom.js)

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

// how long the result of a pitch holds the screen (tune T), and its stamp when it ended the plate appearance
export function resultBeat(res, before, after) {
  if (!res) return T.RES_BALL
  let ms = res.kind === 'play' ? (res.play?.kind === 'HR' ? T.RES_HR : res.play?.out ? T.RES_OUT : T.RES_HIT)
    : res.kind === 'ball' || res.kind === 'strike' ? T.RES_BALL : res.kind === 'ibb' ? T.RES_BALL : T.RES_WHIFF
  if (before && after && after.pa > before.pa && res.kind !== 'play') ms += T.RES_STAMP
  if (res.steal && !res.steal.hitAndRun) ms = Math.max(ms, T.RES_WHIFF + 400)
  return ms
}

// ── Online ───────────────────────────────────────────────────────────────────
// The quality tags are Blacktop's (components/btlive/net.js): WEAK over 200 ms there and back, jitter over 60, pings
// lost over 15 %, or the line stopping dead over 600 ms; EXCELLENT under 90, jitter under 20, nothing lost or stalled.
export function onlineRoom({ code, hello = {}, path = null }) {
  const subs = new Set()
  let off = 0, rtt = 0, status = 'connecting', heard = nowMs(), dead = false
  const PQ = [], QUIET = []
  const emit = m => { for (const f of subs) { try { f(m) } catch (e) { if (import.meta.env?.DEV) setTimeout(() => { throw e }) } } }
  const sock = liveSocket(path ?? `/sixty/room/${code}`, () => ({ t: 'hello', v: PROTO_V, ...hello }), m => {
    const t = nowMs()
    if (t - heard > 250) QUIET.push([t, t - heard])
    heard = t
    if (!m || typeof m.t !== 'string') return
    if (m.t === 'sp') { sock.send({ t: 'spr', c: m.c }); return }
    if (m.t === 'pong') {
      const sent = Number(m.c)
      if (Number.isFinite(sent)) {
        const r = t - sent
        rtt = rtt ? rtt * 0.7 + r * 0.3 : r
        const x = PQ.find(o => o.c === sent); if (x) x.rtt = r
        // the room's clock at the moment the pong left it, against ours half a round trip earlier
        if (Number.isFinite(m.now)) { const o = m.now - (sent + r / 2); off = off ? off * 0.8 + o * 0.2 : o }
      }
    }
    if (m.t === 'room' && Number.isFinite(m.clock?.now) && !off) off = m.clock.now - t
    emit(m)
  }, st => { status = st === 'live' ? 'live' : 'connecting'; emit({ t: 'line', status }) })
  const quality = () => {
    if (status !== 'live') return 'weak'
    const now = nowMs()
    const done = PQ.filter(o => o.rtt != null || now - o.c > 1500)
    if (done.length < 2) return rtt && rtt < 200 ? 'good' : 'weak'
    const r = done.filter(o => o.rtt != null).map(o => o.rtt), lost = (done.length - r.length) / done.length
    const mean = r.reduce((a, v) => a + v, 0) / (r.length || 1)
    let jit = 0; for (let i = 1; i < r.length; i++) jit += Math.abs(r[i] - r[i - 1]); jit /= Math.max(1, r.length - 1)
    const gap = Math.max(0, now - heard, ...QUIET.map(q => q[1]))
    if (!r.length || mean > 200 || jit > 60 || lost > 0.15 || gap > 600) return 'weak'
    if (mean < 90 && jit < 20 && lost === 0 && gap < 250) return 'excellent'
    return 'good'
  }
  const ping = setInterval(() => {
    if (dead) return
    const c = nowMs()
    PQ.push({ c, rtt: null }); while (PQ.length && c - PQ[0].c > 6000) PQ.shift()
    while (QUIET.length && c - QUIET[0][0] > 6000) QUIET.shift()
    sock.send({ t: 'ping', c, r: rtt ? Math.round(rtt) : undefined, q: quality() })
  }, T.PING_EVERY)
  return {
    practice: false,
    on(f) { subs.add(f); return () => subs.delete(f) },
    send: m => sock.send(m),
    now: () => nowMs() + off,
    toLocal: ms => ms - off,
    rtt: () => Math.round(rtt),
    quality,
    state: () => status,
    close() { dead = true; clearInterval(ping); sock.close() },
  }
}

// ── The room's line the lobby already holds (SixtyLobby useRoomLink: one socket for build, game and final) ──
// Wraps it as a source: the same clock offset, round trip and quality as onlineRoom, without a second socket on the
// same seat key. The snapshot that came before the game screen mounted is replayed first.
export function wrapNet(net) {
  const subs = new Set()
  let off = 0, rtt = 0, heard = nowMs(), dead = false
  const PQ = []
  const emit = m => { for (const f of subs) { try { f(m) } catch (e) { if (import.meta.env?.DEV) setTimeout(() => { throw e }) } } }
  const offNet = net.on(m => {
    if (dead || !m || typeof m.t !== 'string') return
    const t = nowMs(); heard = t
    // the room's round-trip probe: answered at once (its lag check for the swing)
    if (m.t === 'sp') { net.send({ t: 'spr', c: m.c }); return }
    if (m.t === 'pong') {
      const sent = Number(m.c)
      if (Number.isFinite(sent)) {
        const r = t - sent
        rtt = rtt ? rtt * 0.7 + r * 0.3 : r
        const x = PQ.find(o => o.c === sent); if (x) x.rtt = r
        if (Number.isFinite(m.now)) { const o = m.now - (sent + r / 2); off = off ? off * 0.8 + o * 0.2 : o }
      }
    }
    if (m.t === 'room' && Number.isFinite(m.clock?.now) && !off) off = m.clock.now - t
    emit(m)
  })
  const quality = () => {
    if (net.link && net.link !== 'live') return 'weak'
    const now = nowMs(), done = PQ.filter(o => o.rtt != null || now - o.c > 1500)
    if (done.length < 2) return rtt && rtt < 200 ? 'good' : 'weak'
    const r = done.filter(o => o.rtt != null).map(o => o.rtt), lost = (done.length - r.length) / done.length
    const mean = r.reduce((a, v) => a + v, 0) / (r.length || 1)
    let jit = 0; for (let i = 1; i < r.length; i++) jit += Math.abs(r[i] - r[i - 1]); jit /= Math.max(1, r.length - 1)
    if (!r.length || mean > 200 || jit > 60 || lost > 0.15 || now - heard > 2500) return 'weak'
    return mean < 90 && jit < 20 && lost === 0 ? 'excellent' : 'good'
  }
  const ping = setInterval(() => {
    if (dead) return
    const c = nowMs()
    PQ.push({ c, rtt: null }); while (PQ.length && c - PQ[0].c > 6000) PQ.shift()
    net.send({ t: 'ping', c, r: rtt ? Math.round(rtt) : undefined, q: quality() })
  }, T.PING_EVERY)
  // back from the background (the phone locked, another app): tell the room at once rather than waiting for a ping
  const vis = () => { if (!dead && typeof document !== 'undefined' && document.visibilityState === 'visible') { net.send({ t: 'back' }); net.send({ t: 'ping', c: nowMs(), r: rtt ? Math.round(rtt) : undefined, q: quality() }) } }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', vis)
  return {
    practice: false,
    on(f) { subs.add(f); return () => subs.delete(f) },
    send: m => net.send(m),
    now: () => nowMs() + off,
    toLocal: ms => ms - off,
    rtt: () => Math.round(rtt),
    quality,
    state: () => (net.link === 'live' || !net.link ? 'live' : 'connecting'),
    // the snapshot so far, as if it had just come (the screen mounts after the room's first messages)
    start() { const sn = net.snap?.(); if (sn) queueMicrotask(() => { if (!dead) { if (Number.isFinite(sn.clock?.now) && !off) off = sn.clock.now - nowMs(); emit(sn) } }) },
    close() { dead = true; clearInterval(ping); offNet?.(); subs.clear(); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', vis) },
  }
}

// ── Practice: the room on the device ─────────────────────────────────────────
// The same messages in the same order and on the same clock as SixtyRoom (RULES_V 2): open → locked → result (→ half)
// → ... → final. A turn: openPA (the quick count) → open → a pick from each side (the CPU's after a beat of thought; a
// clock run out: the catcher's sign, or the hitter's last pick) → LOCK_BEAT → result → the reveal beat → the next open.
//   cards: [Card, Card] by seat (rules.js Card); names; me: the device's seat; seats: extra seat fields (the clean
//   builds, for the cards overlay). o.fast: the dev harness's short beats (never in a real game); o.watch: the CPU on
//   both sides, this device a spectator
export function practiceRoom({ seed = `P${Math.floor(Math.random() * 1e6)}`, secret: secret0 = null, cards, names = ['Guest', 'CPU'], me = 0, home, seats = [], cpuSkill = CPU_SKILL, fast = false, watch = false }) {
  const subs = new Set()
  const secret = secret0 ?? `${seed}:practice`
  const cpu = watch ? -1 : 1 - me
  const isCpu = seat => watch || seat === cpu
  let chatAt = 0, emoteAt = 0
  let s = newMatch({ seed, cards, home })
  let w = null, until = 0, calls = null, lastBat = null, timers = new Set(), startedAt = nowMs(), closed = false, started = false
  const K = fast ? 0.35 : 1
  const emit = m => queueMicrotask(() => { if (closed) return; for (const f of subs) { try { f(m) } catch (e) { if (import.meta.env?.DEV) setTimeout(() => { throw e }) } } })
  const later = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); if (!closed) fn() }, Math.max(0, ms)); timers.add(id); return id }
  if (watch) me = 'watch'
  const roleOf = seat => (seat === 'watch' ? 'watch' : !w ? null : seat === w.pit ? 'pit' : 'bat')
  const snapshot = () => ({
    t: 'room', phase: s.phase === 'over' ? 'over' : 'game', code: seed, practice: true, you: me,
    seats: [0, 1].map(i => ({ name: names[i], away: false, cpu: isCpu(i), ...(seats[i] ?? {}) })),
    state: s, open: w && calls && !calls.both ? { pn: w.pn, until, role: roleOf(me), win: w, locked: { pit: !!calls.pit, bat: !!calls.bat } } : null,
    clock: { now: nowMs(), cap: T.CAP },
  })
  function openNext() {
    if (s.phase !== 'play') return
    s = openPA(s, secret)
    w = callWindow(s); until = nowMs() + T.CALL_MS; calls = { pit: null, bat: null, both: false }
    const pn = w.pn
    emit(S.open(pn, until, roleOf(me), w, s))
    // the CPU's pick, after a look in (a beat longer with men on, or two strikes)
    for (const side of ['pit', 'bat']) {
      const seat = side === 'pit' ? w.pit : w.bat
      if (!isCpu(seat)) continue
      const r = seeded(`${secret}:${pn}:cpu${seat}`)
      const think = (900 + r() * 1400 + (w.bases.some(Boolean) ? 400 : 0) + (w.count.s === 2 ? 300 : 0)) * K
      later(think, () => {
        if (!calls || w.pn !== pn || calls[side]) return
        calls[side] = side === 'pit' ? cpuPitch(s, r, { skill: cpuSkill }) : cpuBat(s, r, { skill: cpuSkill })
        emit(S.locked(pn, side)); maybeGo()
      })
    }
    // the pick clock: the pitcher throws the catcher's sign; the hitter's last pick stands (TAKE the first time)
    later(T.CALL_MS, () => {
      if (!calls || w.pn !== pn || calls.both) return
      for (const side of ['pit', 'bat']) {
        if (calls[side]) continue
        calls[side] = side === 'pit' ? catcherSign(s, seeded(`${secret}:${pn}:sign`)) : (lastBat ?? { swing: 'take', power: false })
        emit(S.locked(pn, side))
      }
      maybeGo()
    })
  }
  function maybeGo() {
    if (!calls || calls.both || !calls.pit || !calls.bat) return
    calls.both = true
    const pn = w.pn
    later(LOCK_BEAT, () => {
      if (w?.pn !== pn) return
      const before = s
      if (roleOf(me) === 'bat') { const bc = legalBatCall(s, calls.bat); lastBat = { swing: bc.swing, sit: bc.sit, look: bc.look, power: false, steal: false } }
      const { state, res } = playTurn(s, calls.pit, calls.bat, secret)
      s = capIfDue(state, nowMs() - startedAt)
      w = null; calls = null
      emit(S.result(res, s))
      if (s.phase === 'over') { later(REVEAL.hr * K, () => emit(S.final(s, boxScore(s), secret))); return }
      const pa = s.pa !== before.pa
      const beat = (res.ms - PACE.callAvg + (pa && res.kind !== 'play' ? REVEAL.stamp : 0)) * K
      const half = s.half !== before.half || s.inning !== before.inning
      if (half) {
        later(beat, () => emit(S.half(s)))
        later(beat + T.HALF_BREAK * K, openNext)
      } else later(Math.max(200, beat + (pa ? T.WALK_UP * K : 0)), openNext)
    })
  }
  const api = {
    practice: true,
    on(f) { subs.add(f); return () => subs.delete(f) },
    send(m) {
      if (closed || !m) return
      switch (m.t) {
        case 'hello': case 'watch': emit(snapshot()); break
        case 'ping': emit(S.pong(m.c, nowMs())); break
        case 'call': {
          if (!w || !calls || calls.both || m.pn !== w.pn) return
          const side = roleOf(me)
          if (side === 'pit' && m.pit) { const c = cleanPitCall(m.pit); if (c) { calls.pit = c; emit(S.locked(w.pn, 'pit')); maybeGo() } }
          if (side === 'bat' && m.bat) { const c = cleanBatCall(m.bat); if (c) { calls.bat = c; emit(S.locked(w.pn, 'bat')); maybeGo() } }
          break
        }
        // an emote (one every 2 s) and a quick-chat line (between plate appearances), back to this device
        case 'emote': { const t = nowMs(); if (watch || typeof m.e !== 'string' || t - emoteAt < 2000) return; emoteAt = t; emit({ t: 'emote', seat: me, e: m.e }); break }
        case 'chat': {
          const t = nowMs()
          if (watch || !Number.isInteger(m.q) || m.q < 0 || m.q > 15 || t - chatAt < 2000) return
          chatAt = t; emit({ t: 'chat', seat: me, name: names[me], q: m.q }); break
        }
        case 'quit': {
          if (s.phase !== 'play' || watch) return
          s = forfeit(s, me)
          for (const id of timers) clearTimeout(id); timers.clear()
          emit(S.final(s, boxScore(s), secret))
          break
        }
        default: break
      }
    },
    now: nowMs,
    toLocal: ms => ms,
    rtt: () => 0,
    quality: () => 'excellent',
    state: () => 'live',
    // (the clock the game is on, for the checks: how long it's been)
    elapsed: () => nowMs() - startedAt,
    start() { if (started) return; started = true; startedAt = nowMs(); emit(snapshot()); later(fast ? 300 : 600, openNext) },
    close() { closed = true; for (const id of timers) clearTimeout(id); timers.clear(); subs.clear() },
  }
  return api
}
