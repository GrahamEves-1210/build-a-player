// COMMUNITY ROSTERS: Career's roster files, shared in the game (supabase/community_rosters.sql; the list is
// components/app/CommunityRosters.jsx). Anyone reads; a signed-in player shares, renames, replaces and deletes his own.
// Every file goes through validateRoster before it's shared and again before it's played (lib/customRosters.js):
// what comes back from the table is no more trusted than a file.
import { supabase, storedUid } from './supabase'
import { validateRoster, cleanWords } from './customRosters'

export const MAX_SHARED = 20
const COLS = 'id, sport, name, owner, owner_name, created_at, updated_at, downloads, teams, players'
const sportKey = s => (s === 'bucket' || s === 'nba' ? 'nba' : 'nfl')
const TITLE_RE = /^[A-Za-z0-9À-ſ][A-Za-z0-9À-ſ' .&-]*$/

// (dev only: localStorage bap_crfix = 1 shows a filled list with a signed-in owner, for screenshots before the SQL is
// run. Production never loads it: import.meta.env.DEV is false there and the import is dropped)
const fixture = () => {
  if (!import.meta.env.DEV) return null
  try { return localStorage.getItem('bap_crfix') === '1' ? import('./communityRostersFixture.js') : null } catch { return null }
}

// a table that isn't there yet (the SQL not run): PostgREST's "not in the schema cache", or Postgres' "no such table"
const missing = e => e && (e.code === 'PGRST205' || e.code === '42P01' || /community_rosters/.test(e.message ?? '') && /schema cache|does not exist/.test(e.message ?? ''))
const say = (e, fallback) => {
  if (!e) return fallback
  if (e.code === '23505') return 'One of your shared rosters already has this name. Pick another.'
  if (e.code === 'P0001' && e.message) return e.message
  return fallback
}

// the roster's name, checked as the file's own name is
export function checkName(raw) {
  const nm = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (nm.length < 2 || nm.length > 40) return { ok: false, error: 'A name is 2 to 40 characters.' }
  if (!TITLE_RE.test(nm)) return { ok: false, error: 'A name can only use letters, numbers, spaces and . \' - &' }
  if (!cleanWords(nm)) return { ok: false, error: 'That name has a word this game does not allow.' }
  return { ok: true, name: nm }
}

// who's signed in here: { id, name } or null
export async function whoAmI() {
  const f = await fixture()
  if (f) return f.ME
  if (!supabase) return null
  try {
    const { data } = await supabase.auth.getSession()
    const id = data?.session?.user?.id ?? storedUid()
    return id ? { id } : null
  } catch { return null }
}

// the list for a sport, most downloads first → { state: 'ok', rows } | { state: 'missing' } | { state: 'error' }
export async function listCommunity(sport) {
  const f = await fixture()
  if (f) return { state: 'ok', rows: f.rows(sportKey(sport)) }
  if (!supabase) return { state: 'missing' }
  try {
    const { data, error } = await supabase.from('community_rosters').select(COLS).eq('sport', sportKey(sport))
      .order('downloads', { ascending: false }).order('created_at', { ascending: true }).limit(100)
    if (error) return { state: missing(error) ? 'missing' : 'error' }
    return { state: 'ok', rows: data ?? [] }
  } catch { return { state: 'error' } }
}

// one roster's file, checked → { ok, roster, summary, errors, warnings }
export async function fetchCommunity(row) {
  const f = await fixture()
  let file = null
  if (f) file = f.file(row)
  else {
    if (!supabase) return { ok: false, errors: ['Community rosters aren\'t available yet.'], warnings: [] }
    try {
      const { data, error } = await supabase.from('community_rosters').select('roster').eq('id', row.id).maybeSingle()
      if (error || !data) return { ok: false, errors: [error ? 'This roster could not be loaded. Try again.' : 'This roster was deleted.'], warnings: [] }
      file = data.roster
    } catch { return { ok: false, errors: ['This roster could not be loaded. Try again.'], warnings: [] } }
  }
  // (played under the name it's listed as, and credited to the player who shared it when his name reads as one)
  const base = file && typeof file === 'object' && !Array.isArray(file) ? file : {}
  const tries = [{ ...base, name: row.name, author: row.owner_name }, { ...base, name: row.name }, base]
  let v = null
  for (const t of tries) { v = validateRoster(t); if (v.ok) break }
  if (v.ok && v.roster.sport !== row.sport) return { ok: false, errors: ['This roster is for another sport.'], warnings: [] }
  return v
}

// a download, counted once per account or device (and once per device here, so a second USE doesn't ask again)
const COUNTED = 'bap_cr_counted_v1'
const devId = () => { try { return localStorage.getItem('bap_dev_id') } catch { return null } }
export async function countDownload(row) {
  let seen = []
  try { seen = JSON.parse(localStorage.getItem(COUNTED) ?? '[]'); if (!Array.isArray(seen)) seen = [] } catch {}
  if (seen.includes(row.id)) return null
  const f = await fixture()
  if (f) return f.count(row)
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('increment_roster_download', { rid: row.id, device: devId() })
    if (error) return null
    try { localStorage.setItem(COUNTED, JSON.stringify([row.id, ...seen].slice(0, 300))) } catch {}
    return typeof data === 'number' ? data : null
  } catch { return null }
}

// share a roster (the cleaned copy validateRoster gives back) → the new row; throws with a plain-words message
export async function shareRoster(sport, name, roster) {
  const n = checkName(name)
  if (!n.ok) throw new Error(n.error)
  const v = validateRoster({ ...roster, name: n.name })
  if (!v.ok) throw new Error(v.errors[0] ?? 'This roster did not pass its checks.')
  if (v.roster.sport !== sportKey(sport)) throw new Error('This roster is for another sport.')
  const f = await fixture()
  if (f) return f.add(v.roster, n.name)
  if (!supabase) throw new Error('Community rosters aren\'t available yet.')
  const { data, error } = await supabase.from('community_rosters').insert({ sport: v.roster.sport, name: n.name, roster: v.roster }).select(COLS).single()
  if (error) throw new Error(missing(error) ? 'Community rosters aren\'t available yet.' : say(error, 'The roster was not shared. Try again.'))
  return data
}

// rename and/or replace the file of one of his own → the row as it is now
export async function editRoster(row, { name, roster } = {}) {
  const patch = {}
  if (name != null) { const n = checkName(name); if (!n.ok) throw new Error(n.error); patch.name = n.name }
  if (roster != null) {
    const v = validateRoster({ ...roster, name: patch.name ?? row.name })
    if (!v.ok) throw new Error(v.errors[0] ?? 'This roster did not pass its checks.')
    if (v.roster.sport !== row.sport) throw new Error(`This is a ${v.roster.sport === 'nba' ? 'basketball' : 'football'} roster. This one is ${row.sport === 'nba' ? 'basketball' : 'football'}.`)
    patch.roster = v.roster
  }
  if (!Object.keys(patch).length) return row
  const f = await fixture()
  if (f) return f.edit(row, patch)
  const { data, error } = await supabase.from('community_rosters').update(patch).eq('id', row.id).select(COLS).maybeSingle()
  if (error || !data) throw new Error(say(error, 'The change was not saved. Try again.'))
  return data
}

export async function deleteRoster(row) {
  const f = await fixture()
  if (f) return f.remove(row)
  const { error } = await supabase.from('community_rosters').delete().eq('id', row.id)
  if (error) throw new Error('The roster was not deleted. Try again.')
  return true
}
