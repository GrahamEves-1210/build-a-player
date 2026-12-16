// SIXTY FEET's records: the series between two players (the intro's HEAD TO HEAD, the menu's found state and LAST
// GAMES), the games played on this device (LAST GAMES, each with its whole box score) and his career line (the
// menu's back-of-the-card table: AT THE PLATE and ON THE MOUND).
//   Series: the server's, from sixty_games (supabase/sixty_feet.sql sixty_h2h(a, b)), when both players are signed
//   in; otherwise, and until the .sql is run, this device's own ledger (the way lib/btRivals.js keeps Blacktop's).
//   Games: kept on the device as they end (practice included, marked), the last 10, each with its line score, both
//   players' batting and pitching lines and the reads (rules.js boxScore). Signed in, his booked games from
//   sixty_games are laid in by the room code.
//   Career: every finished online game on this device adds its lines to a running total (practice stays out of it);
//   signed in, sixty_stats when it has more games than the device.
// Nothing here writes to the server: the worker books every game with the service key.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const LEDGER = 'bap_sixty_h2h'       // { [opp key]: { w, l, t, last: { won, tie, mine, theirs, at } } }
const RECENT = 'bap_sixty_recent'    // [game], newest first
const CAREER = 'bap_sixty_line'      // { games, w, l, t, streak, bat: {..sums}, pit: {..sums} }: online games only
const PLAYED = 'bap_sixty_played'    // 1 once he's finished any game here, practice included
const KEEP = 10
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d } catch { return d } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* */ } }
const keyOf = opp => (opp?.uid ? `u:${opp.uid}` : opp?.name && opp.name !== 'Guest' ? `n:${String(opp.name).trim().toLowerCase()}` : null)
const changed = () => { try { window.dispatchEvent(new CustomEvent('bap:sixty-recent')) } catch { /* */ } }

// ── The series ───────────────────────────────────────────────────────────────
// this device's: { w, l, t, last } or null (never met)
export function localSeries(opp) {
  const k = keyOf(opp)
  return k ? read(LEDGER, {})[k] ?? null : null
}
const serverCache = new Map()
// the series as the screens show it: { w, l, t, last } from his side, or null (FIRST MEETING). me / opp: { uid, name }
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
// "SERIES 2-1" from his side (his wins first), "SERIES TIED 1-1", or null
export const seriesWords = s => (!s || !(s.w + s.l) ? null : s.w === s.l ? `SERIES TIED ${s.w}-${s.l}` : `SERIES ${Math.max(s.w, s.l)}-${Math.min(s.w, s.l)} ${s.w > s.l ? 'UP' : 'DOWN'}`)

// ── A game, kept as it ends ──────────────────────────────────────────────────
// g: { code, practice, opp: { name, uid, cos }, mySeat, box (rules boxScore), names: [seat0, seat1], ended, delta }
const BAT_KEYS = ['pa', 'ab', 'h', 'b2', 'b3', 'hr', 'bb', 'k', 'rbi', 'r', 'sb', 'cs', 'g', 'gp', 'gs', 'gb']
const PIT_KEYS = ['bf', 'outs', 'h', 'r', 'er', 'bb', 'k', 'hr', 'pitches', 'g', 'gp', 'gs', 'gb']
// (a line from before the engine kept earned runs counts all its runs as earned)
const add = (sum = {}, line = {}, keys) => {
  const o = { ...sum }
  for (const k of keys) o[k] = (Number(o[k]) || 0) + (Number(k === 'er' && line.er == null ? line.r : line[k]) || 0)
  return o
}
export function keepGame(g) {
  if (!g?.box) return
  const b = g.box, me = g.mySeat, them = 1 - me
  const won = b.winner === me, tie = b.winner == null && g.ended !== 'forfeit'
  const mine = b.score[me], theirs = b.score[them]
  const row = {
    id: `${g.code}:${me}`, code: g.code, at: Date.now(), practice: !!g.practice, online: !g.practice,
    opp: { name: g.opp?.name || (g.practice ? 'CPU' : 'Guest'), uid: g.opp?.uid ?? null, cos: g.opp?.cos ?? null }, me, names: g.names,
    won, tie, ended: b.ended, score: [...b.score], hits: [...b.hits], line: b.line, home: b.home, innings: b.innings,
    bat: b.lines?.[me]?.bat ?? null, pit: b.lines?.[me]?.pit ?? null, lines: b.lines, delta: Number.isFinite(g.delta) ? g.delta : null,
  }
  // the series: only against a real opponent (the row keeps it as it stood after this game)
  const k = !g.practice && keyOf(g.opp)
  if (k) {
    const L = read(LEDGER, {})
    const s = L[k] ?? { w: 0, l: 0, t: 0 }
    if (tie) s.t++; else if (won) s.w++; else s.l++
    s.last = { won, tie, mine, theirs, at: row.at }
    L[k] = s
    write(LEDGER, L)
    row.series = { w: s.w, l: s.l, t: s.t }
  }
  const all = read(RECENT, []).filter(x => x.id !== row.id)
  write(RECENT, [row, ...all].slice(0, KEEP))
  // he has played (practice too): the menu's keys swap and HOW IT PLAYS folds to its row
  write(PLAYED, 1)
  // the career line: real games only, once a game (a game kept twice, by code, counts once). Practice stays out of
  // the W-L and the stat lines
  const c = read(CAREER, null) ?? { games: 0, w: 0, l: 0, t: 0, streak: 0, bat: {}, pit: {}, codes: [] }
  if (!g.practice && !c.codes?.includes(row.id)) {
    c.games++; if (tie) c.t++; else if (won) c.w++; else c.l++
    c.streak = won ? Math.max(0, c.streak) + 1 : tie ? 0 : Math.min(0, c.streak) - 1
    c.bat = add(c.bat, row.bat ?? {}, BAT_KEYS); c.pit = add(c.pit, row.pit ?? {}, PIT_KEYS)
    c.codes = [row.id, ...(c.codes ?? [])].slice(0, 40)
    write(CAREER, c)
  }
  changed()
}
// a game he played to the end (practice or online): the menu's keys swap once there's one
export const hasFinished = () => !!read(PLAYED, 0) || (read(CAREER, null)?.games ?? 0) > 0
export function useHasPlayed() {
  const [v, setV] = useState(hasFinished)
  useEffect(() => { const on = () => setV(hasFinished()); window.addEventListener('bap:sixty-recent', on); return () => window.removeEventListener('bap:sixty-recent', on) }, [])
  return v
}
export const readRecent = () => read(RECENT, [])
export const readCareer = () => read(CAREER, null)

// his booked games from the server (LAST GAMES, signed in): null when it can't be read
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

// the games for the menu: this device's, with his booked ones laid in (by room code), newest first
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

// ── His career line, the back of the card ────────────────────────────────────
const rate3 = (n, d) => (d ? (n / d).toFixed(3).replace(/^0/, '') : '–')
const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : '–')
export const ipOf = outs => `${Math.floor((outs || 0) / 3)}.${(outs || 0) % 3}`
const eraOf = (er, outs) => (outs ? ((er * 27) / outs).toFixed(2) : '–')
// a career's numbers as the table prints them. READ: how often his guess had the pitch right; FOOLED: how often the
// hitters' guesses had his pitch wrong (both only when the games kept their reads)
export function lineOf(c) {
  if (!c?.games) return null
  const b = c.bat ?? {}, p = c.pit ?? {}
  return {
    games: c.games, w: c.w ?? 0, l: c.l ?? 0, t: c.t ?? 0, streak: c.streak ?? 0,
    bat: { G: c.games, AB: b.ab ?? 0, H: b.h ?? 0, HR: b.hr ?? 0, AVG: rate3(b.h ?? 0, b.ab ?? 0), READ: b.g ? pct(b.gp ?? 0, b.g) : '–' },
    pit: { G: c.games, IP: ipOf(p.outs), K: p.k ?? 0, ER: p.er ?? p.r ?? 0, ERA: eraOf(p.er ?? p.r ?? 0, p.outs ?? 0), FOOLED: p.g ? pct((p.g ?? 0) - (p.gp ?? 0), p.g) : '–' },
  }
}
// { line, server } : his career, from sixty_stats when it holds more games than this device (signed in), else the device's
export function useSixtyCareer(uid) {
  const [dev, setDev] = useState(readCareer)
  const [srv, setSrv] = useState(null)
  useEffect(() => {
    const on = () => setDev(readCareer())
    window.addEventListener('bap:sixty-recent', on)
    return () => window.removeEventListener('bap:sixty-recent', on)
  }, [])
  useEffect(() => {
    if (!supabase || !uid) return
    let live = true
    supabase.from('sixty_stats').select('*').eq('user_id', uid).maybeSingle().then(({ data, error }) => {
      if (!live || error || !data || !(Number(data.games) > 0)) return
      const n = k => Number(data[k]) || 0
      setSrv({
        games: n('games'), w: n('wins'), l: Math.max(0, n('games') - n('wins') - n('ties')), t: n('ties'), streak: 0,
        bat: { ab: n('ab'), h: n('h'), hr: n('hr'), g: n('g'), gp: n('gp') },
        pit: { outs: n('outs'), k: n('k_p'), r: n('r_p'), er: data.er_p != null ? n('er_p') : n('r_p'), g: n('g_p'), gp: n('gp_p') },
      })
    }, () => {})
    return () => { live = false }
  }, [uid])
  const use = srv && srv.games > (dev?.games ?? 0) ? srv : dev
  return { line: lineOf(use), server: use === srv }
}
