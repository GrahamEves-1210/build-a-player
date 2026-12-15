// BLACKTOP RECENT GAMES: every finished Blacktop Live game (practice against the CPU, or online), kept for the hub's
// RECENT GAMES list (app/BlacktopRecent.jsx). One record a game: the mode, the score, who played where, every man's
// line, and enough of the setup to draw the full box score again (btlive/BtBox.jsx).
//   device:  localStorage, newest first, the last KEEP games. Each record carries the account it was played on (null
//            signed out), so a shared device shows each player his own games.
//   account: a signed-in player's ONLINE games also go to his account, in Career's table (careers: one row per
//            user + key, supabase/careers.sql; the same way franchise2/cloud.js and squadCloud.js keep theirs), row
//            'bt:recent'. The hub merges them with the device's, so they follow him to another device. Every failure
//            is silent: signed out, offline or no table just means the device's list carries on alone.
import { useEffect, useSyncExternalStore } from 'react'
import { supabase, storedUid } from './supabase'
import { noteH2H } from './btRivals'

const KEY = 'bap_bt_recent'
const ROW = 'bt:recent'
export const KEEP = 10
const EVT = 'bap:bt-recent'

const readAll = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
const writeAll = list => { try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* full or blocked: the list just doesn't grow */ } }
// newest first, one record a game, the last KEEP (per account: another account's games on this device stay apart)
const tidy = list => {
  const seen = new Set(), out = [], per = new Map()
  for (const g of [...list].sort((a, b) => (b.at ?? 0) - (a.at ?? 0))) {
    const k = `${g.uid ?? ''}|${g.id}`
    if (!g?.id || seen.has(k)) continue
    const n = per.get(g.uid ?? '') ?? 0
    if (n >= KEEP) continue
    seen.add(k); per.set(g.uid ?? '', n + 1); out.push(g)
  }
  return out
}

async function uidNow() {
  if (!supabase) return null
  try { const { data } = await supabase.auth.getSession(); return data?.session?.user?.id ?? null } catch { return null }
}

// a finished game, as the hub keeps it. setup: the game's setup (BtLive.jsx Game), res: engine.js's final
export function recordOf(setup, res, uid = null) {
  const teamOf = setup.teams.flatMap((list, t) => list.map(() => t))
  const me = setup.me ?? 0
  const koth = setup.mode === 'koth'
  const myTeam = teamOf[me] ?? 0
  const pick = x => (x ? { pts: x.pts | 0, fgm: x.fgm | 0, fga: x.fga | 0, tpm: x.tpm | 0, tpa: x.tpa | 0, ast: x.ast | 0, reb: x.reb | 0, stl: x.stl | 0, blk: x.blk | 0, tov: x.tov | 0 } : null)
  return {
    id: `${setup.seed}:${me}`,
    at: Date.now(),
    uid,
    online: !!setup.online,
    mode: setup.mode,
    level: setup.online ? null : (setup.level ?? null),
    won: koth ? res.winner === me : res.winner === myTeam,
    winner: res.winner,
    score: [...(res.score ?? [])],
    me,
    teamOf,
    names: [...(setup.names ?? [])],
    labels: (setup.looks ?? []).map((l, i) => l?.label || (i === me ? 'Guest' : 'CPU')),
    stats: (res.stats ?? []).map(pick),
  }
}
// the record back as a setup BtBox can draw
export function boxSetupOf(g) {
  const nTeams = Math.max(0, ...g.teamOf) + 1
  const teams = [...Array(nTeams).keys()].map(t => g.teamOf.filter(x => x === t).map((_, i) => ({ id: `t${t}p${i}` })))
  return { mode: g.mode, size: g.mode === 'koth' ? 1 : (teams[0]?.length ?? 1), me: g.me, teams, names: g.names, looks: g.labels.map(label => ({ label })) }
}

// at the final, once a game (BtLive.jsx Game)
export async function saveBtGame(setup, res) {
  if (!setup || !res) return
  const uid = storedUid()
  const g = recordOf(setup, res, uid)
  writeAll(tidy([g, ...readAll()]))
  noteH2H(g)   // (and to his head-to-head ledger, the tip-off card's series: lib/btRivals.js)
  window.dispatchEvent(new Event(EVT))
  if (uid && g.online && (await uidNow()) === uid) push(uid)
}
async function push(uid) {
  const games = readAll().filter(g => g.uid === uid && g.online).slice(0, KEEP)
  try {
    const { data } = await supabase.from('careers').select('data').eq('user_id', uid).eq('sport', ROW).maybeSingle()
    const all = tidy([...games, ...((data?.data?.games ?? []).map(g => ({ ...g, uid })))]).filter(g => g.uid === uid)
    await supabase.from('careers').upsert({ user_id: uid, sport: ROW, data: { games: all.map(({ uid: _u, ...g }) => g) }, updated_at: new Date().toISOString() }, { onConflict: 'user_id,sport' })
  } catch { /* */ }
}
// the account's online games, onto this device (the hub asks once when it opens)
async function pull() {
  const uid = await uidNow()
  if (!uid || uid !== storedUid()) return
  try {
    const { data, error } = await supabase.from('careers').select('data').eq('user_id', uid).eq('sport', ROW).maybeSingle()
    const games = !error && Array.isArray(data?.data?.games) ? data.data.games : []
    if (!games.length) return
    const before = readAll()
    const next = tidy([...before, ...games.map(g => ({ ...g, uid, online: true }))])
    if (JSON.stringify(next) !== JSON.stringify(before)) { writeAll(next); window.dispatchEvent(new Event(EVT)) }
  } catch { /* */ }
}

// ── the hub's list: this account's games, newest first ──
let cache = null, cacheFor
const sub = fn => { const f = () => { cache = null; fn() }; window.addEventListener(EVT, f); window.addEventListener('storage', f); return () => { window.removeEventListener(EVT, f); window.removeEventListener('storage', f) } }
export function useBtRecent() {
  const uid = storedUid()
  useEffect(() => { pull() }, [uid])
  return useSyncExternalStore(sub, () => {
    if (!cache || cacheFor !== uid) { cacheFor = uid; cache = readAll().filter(g => (g.uid ?? null) === (uid ?? null)).slice(0, KEEP) }
    return cache
  })
}
