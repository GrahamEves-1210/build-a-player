// THE DAILY TRAIT AUCTION TOURNAMENT: the rules both sides share (the live server's hub, live/src/tourney.js, and the
// game's banner and screens, lib/tourney.js). Pure: no network, no clocks of its own (every time is passed in).
//
//   When   once a day, on the hour, at an hour between 10 AM and 5 PM New York time (owner 12-16: the hours most
//          players are on; it was 12 PM to 11 PM through 2026-12-16; a random hour, not a random minute), picked from the date (the same for
//          everyone, worked out on any machine); summer and winter time are both handled (nyToUtc).
//   Sport  turns over every day: football, basketball, soccer, football...
//   Entry  sign-in only (the prize goes to an account), one entry an account and one a device. Registration opens
//          60 minutes before the start and closes at the start.
//   Rounds Trait Auction rooms of three. A field that doesn't split into threes gets a room or two of two (never a
//          bye: everyone who goes through won a room). Each room's winner goes on; the rooms of a round run at the
//          same time, and the next round starts when the last one is in. Down to one: the champion.
//   Fields one entrant: called off (nobody to play). Two: one room of two, for a smaller prize.

export const TN_SPORTS = ['nfl', 'bucket', 'soccer']       // the rotation (keys as the auction knows them)
// (baseball has its auction (lib/baseballAuction.js) but isn't in the rotation while it's unreleased: BASEBALL_LIVE is
// off on the site, and a fourth sport re-draws every day's sport from here on. When baseball ships, add 'baseball'
// here and make tnSport's % 3 a % 4 (set so the day it starts lands where the owner wants), with the worker redeployed
// on the same day as the site. Its name, the hub's test sport and the tournament screen already know it)
export const TN_SPORT_NAME = { nfl: 'Football', bucket: 'Basketball', soccer: 'Soccer', baseball: 'Baseball' }
export const TN_OPEN_MIN = 60            // registration opens this long before the start
export const TN_ANNOUNCE_MIN = 10        // the "starts in 10 minutes" post on Discord
export const TN_JOIN_MS = 60 * 1000      // a room waits this long for its players (starts at once when they're all in)
export const TN_ROOM_MS = 12 * 60 * 1000 // a room's hard limit, from its start: then it's called on the builds as they are
export const TN_MAX_ENTRANTS = 3000      // a safety cap (the field is otherwise open)
export const TN_MAX_REMAKE = 2           // a room lost to a server restart is made again this many times at most
// the champion's prize (coins, paid once: coin_purchases ref 'tourney:<day>'); a field too small to be a real
// tournament pays less, so two friends can't farm it
export const prizeFor = n => (n >= 9 ? 10000 : n >= 4 ? 5000 : 2000)

// ── New York time ────────────────────────────────────────────────────────────
const nyFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
function nyParts(t) {
  const p = Object.fromEntries(nyFmt.formatToParts(new Date(t)).map(x => [x.type, x.value]))
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second }
}
export function nyDay(t) { const p = nyParts(t); return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}` }
// minutes New York is behind UTC at the moment t (240 in summer time, 300 in winter)
export function nyOffsetMin(t) {
  const p = nyParts(t)
  return Math.round((t - Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s)) / 60000)
}
// a wall-clock time in New York on a day → the instant (UTC ms). Midday is never inside a clock change (those are at 2 AM)
export function nyToUtc(day, hh, mm) {
  const [y, m, d] = day.split('-').map(Number)
  const asUtc = Date.UTC(y, m - 1, d, hh, mm)
  return asUtc + nyOffsetMin(asUtc + 5 * 3600 * 1000) * 60000
}
export const addDay = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const dayNum = day => { const [y, m, d] = day.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000) }
const hash = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

// football, then basketball, then soccer, and round again: set so 2026-12-05, the first day out, is football (owner 12-05)
export const tnSport = day => TN_SPORTS[(((dayNum(day) + 1) % 3) + 3) % 3]
export const TN_HOURS = [10, 17]   // the first and last start hour, New York time (10 AM to 5 PM: owner 12-16, peak hours)
// (days up to 2026-12-16 keep the hours they were drawn with, 12 PM to 11 PM, so a day already played or already
// announced doesn't move when the new window ships)
const TN_HOURS_OLD = [12, 23], TN_HOURS_FROM = '2026-12-17'
export const tnHour = day => { const [a, b] = day >= TN_HOURS_FROM ? TN_HOURS : TN_HOURS_OLD; return a + hash(`bap-tourney:${day}`) % (b - a + 1) }
export const tnMinute = () => 0
// the day's tournament: { day, sport, startAt, openAt, announceAt } (UTC ms)
export function tnPlan(day) {
  const startAt = nyToUtc(day, tnHour(day), 0)
  return { day, sport: tnSport(day), startAt, openAt: startAt - TN_OPEN_MIN * 60000, announceAt: startAt - TN_ANNOUNCE_MIN * 60000 }
}
export const tnId = day => `tourney-${day}`

// ── The bracket ──────────────────────────────────────────────────────────────
// how many play in each room of a round of n: as many threes as fit, the rest twos (n = 4: two rooms of two; 5: a
// three and a two; 7: a three and two twos). Under two: no room (one left is the champion, none is nobody)
export function roomSizes(n) {
  if (n < 2) return []
  const k = Math.ceil(n / 3), twos = 3 * k - n
  return [...Array(k - twos).fill(3), ...Array(twos).fill(2)]
}
function seededShuffle(arr, seed) {
  let a = hash(seed) || 1
  const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}
// a round's rooms: the players (ids) drawn into rooms, the same draw for the same field and seed
export function planRound(ids, seed) {
  const order = seededShuffle([...ids].sort(), seed)
  const rooms = []
  let i = 0
  for (const n of roomSizes(order.length)) { rooms.push(order.slice(i, i + n)); i += n }
  return rooms
}
// how many rounds a field of n plays (for "ROUND 2 OF 4")
export function roundsFor(n) { let r = 0; while (n > 1) { n = roomSizes(n).length; r++ } return r }
// a room's winner from its ranking (the auction's own: lib/auctionCore rankAuction, no ties: OVR, money left, filled
// first, seat). A room where everyone left or never showed has none
export function roomWinner(ranked) {
  const top = Array.isArray(ranked) ? ranked.find(p => p?.place === 1) : null
  return top && !top.forfeit ? top.vid : null
}
