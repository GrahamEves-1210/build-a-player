// SIXTY FEET: the wire between a device and the room (live/src/sixtyRoom.js; the lobby is live/src/sixty.js). Pure:
// runs in the browser, in Node (the checks) and on the Worker. Messages are JSON, { t: type, ... }.
//
// VERSIONING  Every hello carries v (PROTO_V). The room turns away a device older than PROTO_MIN with
//   { t: 'err', code: 'old' } (the client asks for a reload). From Phase 0 on, messages and fields are only ADDED: a new
//   field is optional, a reader ignores fields it doesn't know, and a breaking change bumps PROTO_V and PROTO_MIN.
//
// device → room
//   hello  { v, vid, key, token?, dev? }           take the seat (or take it back: the same key restores it, with the full
//                                                   `room` snapshot and the open window, if any). key: the lobby's seat key
//   card   { side: 'bat'|'pit', build, done }      build progress (the chips placed so far) and the final card; build is
//                                                   { trait: { qbFull, team, spin: { i, how, d } } } (core.js), the room
//                                                   re-reads every slot with cleanSixty at the start
//   call   { pn, pit: PitCall } | { pn, bat: BatCall }   the secret pick for turn pn (PROTO_V 2, resolve.js typedefs):
//            pit { pitch: 'FB'|'SL'|'CB'|'CH'|'CT', cell: CELLS|BORDER, max: bool, hold?: bool, ibb?: bool }
//            bat { swing: 'take'|'guess'|'away', sit?: pitch (guess), look?: CELLS (guess), power: bool, steal?: bool }
//            a second pick for the same pn replaces the first until both sides are locked
//   swing  { pn, el, sw? }                         (PROTO_V 1 only: the turn-based room ignores it)
//   ping   { c, r?, q? }                           c: the device's clock; r: its smoothed RTT; q: 'weak'|'good'|'excellent'
//   spr    { c }                                   the answer to the room's `sp` probe
//   emote  { e }                                   one of Blacktop's EMOTES (1 every 2 s a seat)
//   chat   { q }                                   a quick-chat line's index (lib/chat QUICK), between plate appearances
//   again  {}                                      a rematch (back through the lobby, new builds)
//   quit   {}                                      leave (a forfeit while the game is on)
//   watch  {}                                      a spectator's hello (game phase only); everything else he sends is ignored
//   back   {}                                      (added) back at the controls after AWAY for timeouts: the CPU hands his
//                                                   calls back from the next window (any call or swing does the same)
//
// room → device
//   room     { phase, code, seats: [{ name, uid?, tier?, streak?, away, cards? }], you: seat|'watch', state?, build?,
//              open?, clock: { now, cap } }        the snapshot (viewer-specific: the other side's build hidden in the
//                                                   build phase; no calls before `result` for anyone)
//   build    { seat, side, n, of }                 build progress only ("7/18")
//   open     { pn, until, role: 'pit'|'bat'|'watch', win, state }   a turn: until = server ms the pick clock ends,
//                                                   win = rules callWindow (count, outs, bases, arsenal, stock, qc: the
//                                                   count this plate appearance opened at, canHold, canSteal, used);
//                                                   state = the game as it stands (its count is the quick count)
//   locked   { pn, side: 'pit'|'bat' }             that side has locked (never what he picked)
//   result   { pn, call: { pit, bat }, res, state } both picks revealed; res = resultWire (verdict, read, note, path,
//                                                   the play); state = the new state. Sent at once when both have locked
//   (pitch { pn, go, path }: PROTO_V 1 only, never sent by the turn-based room)
//   half     { inning, half, score }               a half-inning break (T.HALF_BREAK)
//   final    { ended, winner, box, secret }        the game's over; secret: the room's roll secret, so a replay can be
//                                                   checked (never sent before this)
//   rated    { [seat]: { delta, rating, tier } }   rating change (after booking)
//   streaks  { [seat]: n }
//   away     { seat }  back { seat }  net { seat, q }  watchers { n }
//   pong     { c, now }                            c echoed; now = server ms (the clock offset)
//   sp       { c }                                 the room's RTT probe (answered with `spr`)
//   emote    { seat, e }   chat { seat, name, q }
//   err      { code: 'old'|'full'|'nokey'|'off'|'gone'|'cooldown', until? }
//   again    { have, need }                        (added) rematch asks so far
//   requeue  { held, table?, practice? }           (added) back to the lobby: held, both spots of a table are kept a
//                                                   minute for the two of them (say hello to the lobby with the same key)
import { CELLS, BORDER, PITCHES } from './tune.js'
import { BAT_TYPES, PIT_TYPES } from '../../data/mlb-attrs.js'
import { pathOf } from './resolve.js'

const SIDES_TRAITS = { bat: BAT_TYPES, pit: PIT_TYPES }

export const PROTO_V = 2                          // 2: the turn-based duel (no swing timing)
export const PROTO_MIN = 2
export const CLIENT_TYPES = ['hello', 'card', 'call', 'swing', 'ping', 'spr', 'emote', 'chat', 'again', 'quit', 'watch', 'back']
export const SERVER_TYPES = ['room', 'build', 'open', 'locked', 'pitch', 'result', 'half', 'final', 'rated', 'streaks', 'away', 'back', 'net', 'watchers', 'pong', 'sp', 'emote', 'chat', 'err', 'again', 'requeue']
export const MAX_MSG = 8192                       // bytes: anything longer is dropped unread
export const NET_Q = ['weak', 'good', 'excellent']

const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null)
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null)
const str = (v, max) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null)
const oneOf = (v, list) => (list.includes(v) ? v : null)

/** JSON text → a message object, or null (too long, not JSON, no known type). */
export function parse(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_MSG) return null
  let m
  try { m = JSON.parse(raw) } catch { return null }
  return m && typeof m === 'object' && !Array.isArray(m) && typeof m.t === 'string' ? m : null
}

/** A pitcher's call, its shape checked (resolve.legalPitCall applies the game's rules on top). */
export function cleanPitCall(c) {
  if (!c || typeof c !== 'object') return null
  const pitch = oneOf(c.pitch, PITCHES), cell = oneOf(c.cell, [...CELLS, ...BORDER])
  if (!pitch || !cell) return c.ibb === true ? { pitch: 'FB', cell: 'c4', max: false, hold: false, ibb: true } : null
  return { pitch, cell, max: c.max === true, hold: c.hold === true, ibb: c.ibb === true }
}
/** A batter's call, its shape checked (resolve.legalBatCall applies the game's rules on top). */
export function cleanBatCall(c) {
  if (!c || typeof c !== 'object') return null
  const swing = oneOf(c.swing, ['take', 'guess', 'away'])
  if (!swing) return null
  return {
    swing, sit: swing === 'guess' ? oneOf(c.sit, PITCHES) : null, look: swing === 'guess' ? oneOf(c.look, CELLS) : null,
    power: c.power === true, steal: c.steal === true,
  }
}
// a card in progress: only the trait keys of that side, each chip's name, club and spin (the room re-reads the rest)
function cleanBuild(side, b) {
  if (!b || typeof b !== 'object') return {}
  const out = {}
  for (const t of SIDES_TRAITS[side]) {
    const c = b[t]
    if (!c || typeof c !== 'object') continue
    const name = str(c.qbFull ?? c.name, 60), team = str(c.team, 6)
    const i = int(c.spin?.i, 0, 63), d = int(c.spin?.d ?? 0, 0, 1), how = oneOf(c.spin?.how ?? 'spin', ['spin', 'pr', 'tr'])
    if (!name || i == null || d == null || !how) continue
    out[t] = { qbFull: name, team, spin: { i, how, d } }
  }
  return out
}

/**
 * A device's message, every field checked and clamped: the cleaned message, or null to drop it.
 * Numbers a device sends are never trusted past their range; the room still checks pn against the open window and
 * el against the lag window (resolve.swingEl).
 */
export function cleanClient(m) {
  if (!m || typeof m !== 'object') return null
  switch (m.t) {
    case 'hello': {
      const vid = str(m.vid, 64), key = str(m.key, 128)
      if (!vid) return null
      return { t: 'hello', v: int(m.v, 0, 1000) ?? 0, vid, key, token: str(m.token, 4096), dev: str(m.dev, 128) }
    }
    case 'card': {
      const side = oneOf(m.side, ['bat', 'pit'])
      return side ? { t: 'card', side, build: cleanBuild(side, m.build), done: m.done === true } : null
    }
    case 'call': {
      const pn = int(m.pn, 1, 100000)
      if (pn == null) return null
      if (m.pit) { const pit = cleanPitCall(m.pit); return pit ? { t: 'call', pn, pit } : null }
      if (m.bat) { const bat = cleanBatCall(m.bat); return bat ? { t: 'call', pn, bat } : null }
      return null
    }
    case 'swing': {
      const pn = int(m.pn, 1, 100000), el = num(m.el, -5000, 10000)
      // sw (optional, additive): the swing he chose with the press itself, CONTACT or POWER (the call's own otherwise)
      return pn != null && el != null ? { t: 'swing', pn, el, sw: oneOf(m.sw, ['contact', 'power']) } : null
    }
    case 'ping': return num(m.c, 0, 1e15) != null ? { t: 'ping', c: m.c, r: num(m.r, 0, 10000), q: oneOf(m.q, NET_Q) } : null
    case 'spr': return num(m.c, 0, 1e15) != null ? { t: 'spr', c: m.c } : null
    case 'emote': { const e = str(m.e, 16); return e ? { t: 'emote', e } : null }
    case 'chat': { const q = int(m.q, 0, 63); return q != null ? { t: 'chat', q } : null }
    case 'again': case 'quit': case 'watch': case 'back': return { t: m.t }
    default: return null
  }
}

/** The wire form of a pitch result (resolve.js PitchResult): everything the result beat draws, nothing internal. */
export function resultWire(res) {
  if (!res) return null
  const c = res.contact, p = res.play
  return {
    pn: res.pn, kind: res.kind, ibb: !!res.ibb, swung: res.swung, edge: !!res.edge,
    e: res.e == null ? null : Math.round(res.e),
    to: res.pitch ? { x: +res.pitch.to.x.toFixed(3), y: +res.pitch.to.y.toFixed(3) } : null,
    aim: res.pitch ? res.pitch.aim : null,
    contact: c ? { kind: c.kind, tip: !!c.tip, ev: c.ev == null ? null : Math.round(c.ev * 10) / 10, la: c.la == null ? null : Math.round(c.la), phi: c.phi == null ? null : Math.round(c.phi) } : null,
    play: p ? { kind: p.kind, runs: p.runs, outs: p.outs, out: p.out, word: p.word, call: p.call, dist: Math.round(p.dist ?? 0), at: p.at, hang: p.hang } : null,
    steal: res.steal ? { from: res.steal.from, safe: res.steal.safe, double: res.steal.double, hitAndRun: res.steal.hitAndRun, call: res.steal.call } : null,
    // (PROTO_V 2) the reveal: the word, the read (the pitch right, the spot right), the rating that showed, the flight
    verdict: res.verdict ?? null, read: res.read ?? null, note: res.note ?? null,
    path: res.pitch ? pathOf(res.pitch) : null,
  }
}

// server messages: small builders, so both ends spell them the same way
export const S = {
  open: (pn, until, role, win, state) => ({ t: 'open', pn, until, role, win, ...(state ? { state } : {}) }),
  locked: (pn, side) => ({ t: 'locked', pn, side }),
  pitch: (pn, go, path) => ({ t: 'pitch', pn, go, path }),
  result: (res, state) => ({ t: 'result', pn: res.pn, call: res.reveal, res: resultWire(res), state }),
  half: s => ({ t: 'half', inning: s.inning, half: s.half, score: [...s.score] }),
  final: (s, box, secret) => ({ t: 'final', ended: s.ended, winner: s.winner, box, secret }),
  pong: (c, now) => ({ t: 'pong', c, now }),
  err: (code, extra = {}) => ({ t: 'err', code, ...extra }),
}
