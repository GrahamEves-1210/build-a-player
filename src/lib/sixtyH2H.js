// SIXTY FEET's records: the series between two players (the intro's HEAD TO HEAD), the games played on this device
// (the hub's RECENT GAMES) and his record in the mode.
//   Series: the server's, from sixty_games (supabase/sixty_feet.sql sixty_h2h(a, b)), when both players are signed
//   in; otherwise, and until the .sql is run, this device's own ledger (the way lib/btRivals.js keeps Blacktop's).
//   Recent games: kept on the device as they end (practice included, marked), the last 10. Signed in, the hub also
//   reads his booked games from sixty_games (fetchSixtyGames) and lays the two together by the room code.
//   Record: sixty_stats (games, wins) for a signed-in player; this device's online games otherwise.
// Nothing here writes to the server: the worker books every game with the service key.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const LEDGER = 'bap_sixty_h2h'       // { [opp key]: { w, l, t, last: { won, tie, mine, theirs, at } } }
const RECENT = 'bap_sixty_recent'    // [game], newest first
const KEEP = 10
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d } catch { return d } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* */ } }
const keyOf = opp => (opp?.uid ? `u:${opp.uid}` : opp?.name && opp.name !== 'Guest' ? `n:${String(opp.name).trim().toLowerCase()}` : null)

// ── The series ───────────────────────────────────────────────────────────────
// this device's: { w, l, t, last } or null (never met)
export function localSeries(opp) {
  const k = keyOf(opp)
  return k ? read(LEDGER, {})[k] ?? null : null
}
const serverCache = new Map()
// the series as the intro shows it: { w, l, t, last } from his side, or null (FIRST MEETING). me / opp: { uid, name }
export async function seriesWith(me, opp) {
  const local = localSeries(opp)
  if (!supabase || !me?.uid || !opp?.uid) return local
  const k = `${me.uid}|${opp.uid}`
  if (!serverCache.has(k)) serverCache.set(k, (async () => {
    try {
      const { data, error } = await supabase.rpc('sixty_h2h', { a: me.uid, b: opp.uid })
      const r = Array.isArray(data) ? data[0] : data
      if (error || !r) return undefined
      return { w: Number(r.a_wins) || 0, l: Number(r.b_wins) || 0, t: Math.max(0, (Number(r.games) || 0) - (Number(r.a_wins) || 0) - (Number(r.b_wins) || 0)) }
    } catch { return undefined }
  })())
  const srv = await serverCache.get(k)
  if (srv === undefined) { serverCache.delete(k); return local }
  if (!srv.w && !srv.l && !srv.t) return null
  return { ...srv, last: local?.last ?? null }
}

// ── A game, kept as it ends ──────────────────────────────────────────────────
// g: { code, practice, opp: { name, uid, cos }, mySeat, box (rules boxScore), names: [seat0, seat1], ended }
export function keepGame(g) {
  if (!g?.box) return
  const b = g.box, me = g.mySeat, them = 1 - me
  const won = b.winner === me, tie = b.winner == null && g.ended !== 'forfeit'
  const mine = b.score[me], theirs = b.score[them]
  const row = {
    id: `${g.code}:${me}`, code: g.code, at: Date.now(), practice: !!g.practice, online: !g.practice,
    opp: { name: g.opp?.name || (g.practice ? 'CPU' : 'Guest'), uid: g.opp?.uid ?? null }, me, names: g.names,
    won, tie, ended: b.ended, score: [...b.score], hits: [...b.hits], line: b.line, home: b.home, innings: b.innings,
    bat: b.lines?.[me]?.bat ?? null, pit: b.lines?.[me]?.pit ?? null, lines: b.lines,
  }
  const all = read(RECENT, []).filter(x => x.id !== row.id)
  write(RECENT, [row, ...all].slice(0, KEEP))
  // the series: only against a real opponent
  const k = !g.practice && keyOf(g.opp)
  if (k) {
    const L = read(LEDGER, {})
    const s = L[k] ?? { w: 0, l: 0, t: 0 }
    if (tie) s.t++; else if (won) s.w++; else s.l++
    s.last = { won, tie, mine, theirs, at: row.at }
    L[k] = s
    write(LEDGER, L)
  }
  window.dispatchEvent(new CustomEvent('bap:sixty-recent'))
}
export const readRecent = () => read(RECENT, [])

// his booked games from the server (the hub's RECENT GAMES, signed in): null when it can't be read
export async function fetchSixtyGames(uid, limit = KEEP) {
  if (!supabase || !uid) return null
  try {
    const { data, error } = await supabase.from('sixty_games')
      .select('code,home_uid,away_uid,home_name,away_name,home_runs,away_runs,innings,winner_uid,ended,created_at')
      .or(`home_uid.eq.${uid},away_uid.eq.${uid}`).order('created_at', { ascending: false }).limit(limit)
    if (error) return null
    return (data ?? []).map(r => {
      const home = r.home_uid === uid
      const mine = home ? r.home_runs : r.away_runs, theirs = home ? r.away_runs : r.home_runs
      return {
        id: `srv:${r.code}`, code: r.code, at: Date.parse(r.created_at) || 0, online: true, practice: false,
        opp: { name: (home ? r.away_name : r.home_name) || 'Guest', uid: home ? r.away_uid : r.home_uid },
        won: r.winner_uid === uid, tie: !r.winner_uid && r.ended !== 'forfeit', ended: r.ended,
        // (the line score stays with the device's own copy: the row's seat order is the room's, not his)
        mineFirst: [mine, theirs], line: null, innings: r.innings,
      }
    })
  } catch { return null }
}

// the games for the hub: this device's, with his booked ones laid in (by room code), newest first
export function useSixtyRecent(uid) {
  const [local, setLocal] = useState(readRecent)
  const [srv, setSrv] = useState(null)
  useEffect(() => {
    const on = () => setLocal(readRecent())
    window.addEventListener('bap:sixty-recent', on)
    return () => window.removeEventListener('bap:sixty-recent', on)
  }, [])
  useEffect(() => {
    let live = true
    fetchSixtyGames(uid).then(r => { if (live) setSrv(r) })
    return () => { live = false }
  }, [uid, local.length])
  const have = new Set(local.map(g => g.code))
  const extra = (srv ?? []).filter(g => !have.has(g.code))
  return [...local, ...extra].sort((a, b) => b.at - a.at).slice(0, KEEP)
}

// ── His record ───────────────────────────────────────────────────────────────
// { games, wins, losses, hr, k } from sixty_stats (signed in), else this device's online games
export function useSixtyRecord(uid) {
  const fromDevice = () => {
    const on = readRecent().filter(g => g.online)
    const wins = on.filter(g => g.won).length, ties = on.filter(g => g.tie).length
    return { games: on.length, wins, losses: on.length - wins - ties, hr: on.reduce((n, g) => n + (g.bat?.hr ?? 0), 0), k: on.reduce((n, g) => n + (g.pit?.k ?? 0), 0), server: false }
  }
  const [rec, setRec] = useState(fromDevice)
  useEffect(() => {
    if (!supabase || !uid) return
    let live = true
    supabase.from('sixty_stats').select('games,wins,hr,k_p').eq('user_id', uid).maybeSingle().then(({ data, error }) => {
      if (!live || error || !data) return
      const g = Number(data.games) || 0, w = Number(data.wins) || 0
      setRec({ games: g, wins: w, losses: Math.max(0, g - w), hr: Number(data.hr) || 0, k: Number(data.k_p) || 0, server: true })
    }, () => {})
    return () => { live = false }
  }, [uid])
  return rec
}
