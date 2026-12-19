// THE DAILY TRAIT AUCTION TOURNAMENT, the game's side (the rules: lib/tourneyCore.js; the server: live/src/tourney.js).
// One store for the whole page: the panel in the Trait Auction card and lobby (TourneyEvent.jsx) and the overlay that
// plays an entrant's rooms (TourneyHost.jsx, mounted once by main.jsx) read the same numbers.
//   - Anyone: the day's numbers from GET /tourney/info, asked for now and then (more often near the start and while
//     it runs). Nobody's socket is held open just to watch the banner.
//   - An entrant (or someone tapping JOIN): a socket to the hub, which pushes the numbers, his seat and his rooms.
// Times are the server's: every answer carries its clock, and the countdowns run on it (a phone set five minutes
// fast still sees the right start).

import { useSyncExternalStore, useState, useEffect } from 'react'
import { LIVE_URL, LIVE_HTTP } from './liveUrl'
import { currentToken, freshToken, onToken } from './supabase'
import { myDevice } from './live'
import { tnPlan, nyDay, addDay } from './tourneyCore'

// The game's switch (the server has its own: TOURNEY_LIVE in live/wrangler.toml). false: no banner, no overlay
export const TOURNEY_LIVE = true

// (dev server only: ?tntest=<id> follows a local server's test tournament, ?tnuid=<id> plays it as that test account)
const DEV_Q = (() => {
  if (!import.meta.env.DEV || typeof location === 'undefined') return {}
  const q = new URLSearchParams(location.search)
  return { test: q.get('tntest'), uid: q.get('tnuid'), pp: q.get('tnpp') }   // (tnpp: the bracket's page size, to see the paging)
})()
export const TN_DEV_UID = DEV_Q.uid ?? null
const testQ = DEV_Q.test ? `?test=${encodeURIComponent(DEV_Q.test)}` : ''

const ENTERED_KEY = 'bap_tn_in'   // the day this device entered (the socket opens by itself on a reload)
const readEntered = () => { try { return localStorage.getItem(ENTERED_KEY) } catch { return null } }
const writeEntered = day => { try { if (day) localStorage.setItem(ENTERED_KEY, day); else localStorage.removeItem(ENTERED_KEY) } catch {} }

let S = { info: null, skew: 0, me: null, signedIn: false, link: 'off', busy: false, why: null, open: false, seen: null, bracket: false }
const subs = new Set()
const set = patch => { S = { ...S, ...patch }; subs.forEach(f => f()) }
export const tnServerNow = () => Date.now() + S.skew
const takeClock = now => { if (Number.isFinite(now)) set({ skew: now - Date.now() }) }

// ── the numbers anyone can see ──
let pollTimer = null, inflight = false
async function fetchInfo() {
  if (inflight || !TOURNEY_LIVE) return
  inflight = true
  try {
    const t0 = Date.now()
    const r = await fetch(`${LIVE_HTTP}/tourney/info${testQ}`, { cache: 'no-store' })
    if (r.ok) {
      const j = await r.json()
      // (half the round trip: the server's clock as it was when its answer left)
      if (Number.isFinite(j.now)) set({ skew: j.now + (Date.now() - t0) / 2 - Date.now() })
      onInfo(j)
    }
  } catch {} finally { inflight = false }
  schedulePoll()
}
function onInfo(j) {
  if (!j || j.t !== 'tn' || !j.day) return
  const { me, signedIn, t, ...info } = j
  set({ info })
  // a device that entered today: its line to the hub, by itself
  // (over, and his seat not known on this page yet: the line once, for his path in the bracket and his title; it
  // closes again by itself, onState)
  if (readEntered() === info.day && !sock && (!final(info.status) || !S.me)) connect()
}
const final = s => s === 'done' || s === 'cancelled' || s === 'off'
function schedulePoll() {
  clearTimeout(pollTimer)
  if (!subs.size || sock) return
  const i = S.info, now = tnServerNow()
  let ms = 5 * 60 * 1000
  if (i?.status === 'running') ms = 15000
  else if (i && !final(i.status)) {
    const to = i.startAt - now
    ms = to < 0 ? 5000 : to < 75 * 60000 ? 30000 : Math.min(ms, Math.max(5000, i.openAt - now + 500))
  }
  // (a tab in the background asks less often)
  if (typeof document !== 'undefined' && document.hidden) ms = Math.max(ms, 60000)
  pollTimer = setTimeout(fetchInfo, ms)
}

// ── an entrant's line to the hub ──
let reHelloAt = 0
let sock = null, sockTries = 0, sockTimer = null, wantSock = false
function connect() {
  if (sock || !TOURNEY_LIVE) return
  wantSock = true
  clearTimeout(pollTimer)
  set({ link: 'connecting' })
  let ws
  try { ws = new WebSocket(`${LIVE_URL}/tourney${testQ}`) } catch { return retrySock() }
  sock = ws
  ws.onopen = async () => {
    // (a fresh token: a phone woken past the token's hour reconnected with the stale one, the hub read him as signed
    //  out, his tournament screen closed and he lost the room he was in: owner 12-19 "tournaments kick you out")
    const token = await freshToken().catch(() => currentToken())
    if (sock !== ws || ws.readyState !== 1) return
    sockTries = 0; set({ link: 'live' })
    hello(ws, token)
  }
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data) } catch { return }
    if (!m || typeof m !== 'object') return
    takeClock(m.now)
    if (m.t === 'tn' || m.t === 'joined' || m.t === 'left') onState(m)
  }
  ws.onclose = () => { if (sock === ws) sock = null; set({ link: 'off' }); if (wantSock) retrySock(); else schedulePoll() }
  ws.onerror = () => { try { ws.close() } catch {} }
}
function hello(ws, token = currentToken()) {
  try { ws.send(JSON.stringify({ t: 'hello', token, dev: myDevice(), ...(DEV_Q.uid ? { testUid: DEV_Q.uid, testName: DEV_Q.uid.toUpperCase() } : {}) })) } catch {}
}
// the token refreshed (or signed in): the hub hears it, so a line that said hello as signed out is his again
onToken(t => { if (t && sock?.readyState === 1 && S.link === 'live') hello(sock, t) })
function retrySock() { clearTimeout(sockTimer); sockTimer = setTimeout(connect, Math.min(10000, 600 * 2 ** sockTries++)) }
function disconnect() { wantSock = false; clearTimeout(sockTimer); const w = sock; sock = null; try { w?.close(1000, 'bye') } catch {} set({ link: 'off' }); schedulePoll() }
function onState(m) {
  const { me, signedIn, t, ok, why, ...info } = m
  // read as signed out on a device that entered today (a token that ran out): a fresh one, and hello again
  if (!signedIn && readEntered() === info.day && sock?.readyState === 1 && Date.now() - reHelloAt > 10000) {
    reHelloAt = Date.now(); const w = sock
    freshToken().then(tk => { if (tk && sock === w && w.readyState === 1) hello(w, tk) }).catch(() => {})
  }
  const patch = { info, me: me ?? null, signedIn: !!signedIn }
  if (t === 'joined' || t === 'left') { patch.busy = false; patch.why = ok ? null : why ?? null }
  if (me?.entered) writeEntered(info.day)
  else if (readEntered() === info.day && signedIn) writeEntered(null)
  // the overlay comes up by itself when there's a room to play (a new one each round)
  const code = me?.room?.code
  if (me?.entered && info.status === 'running' && code && code !== S.seen) { patch.open = true; patch.seen = code }
  set(patch)
  // over and nothing left to show: the line can go
  if (final(info.status) && !S.open) setTimeout(() => { if (final(S.info?.status) && !S.open) disconnect() }, 2000)
}

// ── what the screens call ──
export function tnJoin(cos = null) {
  if (!S.info) return
  set({ busy: true, why: null })
  const go = () => { try { sock?.send(JSON.stringify({ t: 'join', dev: myDevice(), cos })) } catch {} }
  if (sock?.readyState === 1) return go()
  connect()
  // sent once the hello's gone (the socket answers the hello with the state first)
  const wait = setInterval(() => { if (sock?.readyState === 1 && S.link === 'live') { clearInterval(wait); setTimeout(go, 150) } }, 100)
  setTimeout(() => { clearInterval(wait); if (S.busy) set({ busy: false, why: 'offline' }) }, 10000)
}
// (the line may be down or still saying hello when LEAVE is tapped, a reconnect after a sleep or a bad signal: sent
// once it's up, as JOIN is; before, a tap with no line just stuck the key, busy for good, and nothing went)
export function tnLeave() {
  set({ busy: true, why: null })
  const go = () => { try { sock.send(JSON.stringify({ t: 'leave' })) } catch { set({ busy: false, why: 'offline' }) } }
  if (sock?.readyState === 1 && S.link === 'live') return go()
  connect()
  const wait = setInterval(() => { if (sock?.readyState === 1 && S.link === 'live') { clearInterval(wait); setTimeout(go, 150) } }, 100)
  setTimeout(() => { clearInterval(wait); if (S.busy) set({ busy: false, why: 'offline' }) }, 10000)
}
export const tnOpen = (on = true) => set({ open: !!on })
// the bracket sheet (TourneyBracket.jsx, mounted once with the tournament's screen)
export const tnBracket = (on = true) => set({ bracket: !!on })
// signed in or out: say hello again, as the new account
export function tnReconnect() { if (sock) { const w = sock; sock = null; try { w.close(1000, 'account') } catch {} connect() } }

export function useTourney() {
  const s = useSyncExternalStore(fn => {
    subs.add(fn)
    if (subs.size === 1) { if (!S.info) fetchInfo(); else schedulePoll() }
    return () => { subs.delete(fn); if (!subs.size) clearTimeout(pollTimer) }
  }, () => S)
  return s
}
// ── the bracket: every round's rooms, from the hub (GET /tourney/bracket; usernames only) ──
// Asked for while the sheet is up: every few seconds while it runs, once when it's over. A big field's rounds come a
// page of rooms at a time: pages = { round: page } asks for those (his own room's page is the first ask for a round).
const BR_POLL = 4000
export function useBracket(on, pages = {}) {
  const [b, setB] = useState(null)
  const [err, setErr] = useState(false)
  const key = JSON.stringify(pages)
  useEffect(() => {
    if (!on || !TOURNEY_LIVE) return
    let dead = false, timer = null
    const vid = S.me?.seat?.vid
    const ask = async () => {
      try {
        // one call a round asked about (most fields: one call, everything in it)
        const asks = Object.entries(pages).filter(([, pg]) => pg != null)
        const base = `${LIVE_HTTP}/tourney/bracket${testQ}${testQ ? '&' : '?'}${vid ? `me=${encodeURIComponent(vid)}` : ''}${testQ && DEV_Q.pp ? `&pp=${encodeURIComponent(DEV_Q.pp)}` : ''}`
        const urls = asks.length ? asks.map(([r, pg]) => `${base}&r=${r}&page=${pg}`) : [base]
        const all = await Promise.all(urls.map(u => fetch(u, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null))))
        if (dead) return
        const first = all.find(Boolean)
        if (!first || first.t !== 'tnb') { setErr(true); return }
        // (the rounds' pages stitched together: each answer brings the round it was asked about)
        const rooms = { ...first.rooms }
        all.forEach((j, k) => { const r = asks[k]?.[0]; if (j && r && j.rooms?.[r]) rooms[r] = j.rooms[r] })
        setB({ ...first, rooms }); setErr(false)
      } catch { if (!dead) setErr(true) }
      if (!dead && (!S.info || S.info.status === 'running' || S.info.status === 'open')) timer = setTimeout(ask, document.hidden ? 15000 : BR_POLL)
    }
    ask()
    return () => { dead = true; clearTimeout(timer) }
  }, [on, key]) // eslint-disable-line react-hooks/exhaustive-deps
  return { b, err }
}

// the clock a countdown reads: once a second, only while the page is showing (and only while something's on screen)
let tickN = 0, tickTimer = null
const tickFns = new Set()
function tickSub(fn) {
  tickFns.add(fn)
  if (!tickTimer) tickTimer = setInterval(() => { if (typeof document !== 'undefined' && document.hidden) return; tickN++; tickFns.forEach(f => f()) }, 1000)
  return () => { tickFns.delete(fn); if (!tickFns.size) { clearInterval(tickTimer); tickTimer = null } }
}
export const useTick = () => useSyncExternalStore(tickSub, () => tickN)

// the next day's tournament (shown once the day's is over)
// (a dev test tournament's day is its test id, not a date: the next one is worked out from today)
export const tnNext = info => tnPlan(addDay(/^\d{4}-\d\d-\d\d$/.test(info?.day ?? '') ? info.day : nyDay(tnServerNow()), 1))
export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`
}
// a time on the viewer's own clock, with their zone's short name: "5:00 PM EST", "2:00 PM PST", "10:00 PM GMT" (owner 12-05:
// the times were New York's for everyone). The tournament starts at the same moment everywhere; only the label moves
export const tnTime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })
// the day a time falls on by the viewer's own calendar: TODAY, TOMORROW, or the weekday (11 PM in New York is already
// the next morning in Europe)
export const tnDayWord = (t, now = Date.now()) => {
  const day = x => { const d = new Date(x); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) }
  const n = day(t) - day(now)
  return n <= 0 ? 'TODAY' : n === 1 ? 'TOMORROW' : new Date(t).toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase()
}
