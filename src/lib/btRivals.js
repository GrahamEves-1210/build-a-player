// BLACKTOP HEAD TO HEAD: his record against another player, for the tip-off card (app/BlacktopIntro.jsx).
// The live server books a Blacktop game as one row a man in vs_results (user_id, username, result, ovr, position,
// match_type, created_at: checked live 12-15), with nobody on the other side of it, so a series can't be read from
// there. It's read from his own games instead: every finished ONLINE game (lib/btHistory.js saveBtGame hands it
// here), kept small (who was where, the score, who won), the last KEEP of them, on this device and, signed in, on his
// account (Career's table, row 'bt:h2h', the same way btHistory.js keeps 'bt:recent'). The hub's RECENT GAMES list
// (btHistory.js, its last 10) counts too, so the games from before this ledger aren't lost. A player is matched by
// his username (unique); a Guest or a CPU is never a series. Every failure is silent: no series, no line.
import { supabase, storedUid } from './supabase'

const KEY = 'bap_bt_h2h'
const RECENT = 'bap_bt_recent'   // btHistory.js's list
const ROW = 'bt:h2h'
const KEEP = 300

const read = k => { try { const a = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
const write = list => { try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* full or blocked */ } }
const tidy = list => {
  const seen = new Set(), out = []
  for (const g of [...list].sort((a, b) => (b.at ?? 0) - (a.at ?? 0))) {
    const k = `${g?.uid ?? ''}|${g?.id}`
    if (!g?.id || seen.has(k)) continue
    seen.add(k); out.push(g)
    if (out.length >= KEEP) break
  }
  return out
}
// a name that can be a series: a real username (not Guest, Guest 2, CPU)
export const rivalKey = n => {
  const s = String(n ?? '').trim().toLowerCase()
  return !s || s === 'cpu' || /^guest( \d+)?$/.test(s) ? null : s
}

// a finished game (btHistory.js recordOf), kept: online only
export function noteH2H(g) {
  if (!g?.online || !g.id) return
  const lite = { id: g.id, at: g.at, uid: g.uid ?? null, mode: g.mode, me: g.me, teamOf: g.teamOf, labels: g.labels, winner: g.winner, won: !!g.won, score: g.score }
  write(tidy([lite, ...read(KEY)]))
  if (g.uid) push(g.uid)
}
async function push(uid) {
  if (!supabase) return
  try {
    const mine = read(KEY).filter(g => g.uid === uid)
    const { data } = await supabase.from('careers').select('data').eq('user_id', uid).eq('sport', ROW).maybeSingle()
    const all = tidy([...mine, ...((data?.data?.games ?? []).map(g => ({ ...g, uid })))])
    await supabase.from('careers').upsert({ user_id: uid, sport: ROW, data: { games: all.map(({ uid: _u, ...g }) => g) }, updated_at: new Date().toISOString() }, { onConflict: 'user_id,sport' })
  } catch { /* */ }
}
// his account's games onto this device (the tip-off card asks once); resolves when it's done either way
export async function pullH2H() {
  const uid = storedUid()
  if (!uid || !supabase) return
  try {
    const { data, error } = await supabase.from('careers').select('data').eq('user_id', uid).eq('sport', ROW).maybeSingle()
    const games = !error && Array.isArray(data?.data?.games) ? data.data.games : []
    if (games.length) write(tidy([...read(KEY), ...games.map(g => ({ ...g, uid }))]))
  } catch { /* */ }
}

// his series with another man, by username: { w, l, last: { won, mine, theirs, mode, at } } or null if they've never met
export function seriesVs(name) {
  const key = rivalKey(name)
  if (!key) return null
  const uid = storedUid() ?? null
  const games = tidy([...read(KEY), ...read(RECENT).filter(g => g?.online)]).filter(g => (g.uid ?? null) === uid)
  let w = 0, l = 0, last = null
  for (const g of games) {   // (newest first)
    const teamOf = g.teamOf ?? [], me = g.me ?? 0, mine = teamOf[me] ?? 0
    const i = (g.labels ?? []).findIndex((x, j) => j !== me && rivalKey(x) === key && teamOf[j] !== mine)
    if (i < 0) continue
    const theirs = teamOf[i]
    // (King of the Hill: a win is a win over both; a loss only to the man who won it)
    const result = g.won ? 'W' : g.mode !== 'koth' || g.winner === theirs ? 'L' : null
    if (!result) continue
    if (result === 'W') w++; else l++
    if (!last) last = { won: result === 'W', mine: g.score?.[mine] ?? 0, theirs: g.score?.[theirs] ?? 0, mode: g.mode, at: g.at }
  }
  return w + l ? { w, l, last } : null
}
