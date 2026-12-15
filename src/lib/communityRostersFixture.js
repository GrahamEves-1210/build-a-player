// DEV ONLY (lib/communityRosters.js loads this behind import.meta.env.DEV and localStorage bap_crfix = 1): a filled community list and a
// signed-in owner, for screenshots before supabase/community_rosters.sql is run. Production never imports it.
import { rosterTemplate } from './customRosters'

export const ME = { id: 'fx-me', name: 'blitzcount' }
const day = n => new Date(Date.now() - n * 86400000).toISOString()
const SEED = {
  nfl: [
    ['1985 Season Rebuilt', 'gridironhistory', 41, 4182], ['Expansion Era League', 'coachkeller', 12, 2930],
    ['All Rookies League', 'blitzcount', 6, 1544], ['Small Market Four', 'redzonerick', 30, 988],
    ['Dynasty Teams Only', 'tdmachine22', 3, 640], ['Fantasy Draft 2026', 'pocketpasser', 18, 377],
    ['Iron Man Football', 'Guest', 55, 120], ['Rivalry Weekend', 'audiblejay', 1, 14],
  ],
  nba: [
    ['Nineties Rewind', 'courtvision', 22, 3611], ['Twelve Team Super League', 'blitzcount', 9, 2208],
    ['Eurostep Legends', 'pickandroll', 40, 1290], ['Bigs Only League', 'glassman', 5, 811],
    ['Rookie Scale Draft', 'fullcourtpress', 14, 402], ['Small Ball Era', 'cornerthree', 2, 65],
  ],
}
const state = {}
const list = sport => (state[sport] ??= SEED[sport].map(([name, by, d, n], i) => ({ id: `fx-${sport}-${i}`, sport, name, owner: by === ME.name ? ME.id : `fx-u${i}`, owner_name: by, created_at: day(d), updated_at: day(Math.max(0, d - 2)), downloads: n, teams: 4, players: sport === 'nba' ? 36 : 128 })))
export const rows = sport => list(sport).slice().sort((a, b) => b.downloads - a.downloads)
export const file = row => JSON.parse(rosterTemplate(row.sport))
export const count = row => { row.downloads += 1; return row.downloads }
export const add = (roster, name) => { const r = { id: `fx-${roster.sport}-${Date.now()}`, sport: roster.sport, name, owner: ME.id, owner_name: ME.name, created_at: day(0), updated_at: day(0), downloads: 0, teams: roster.teams.length, players: roster.players.length }; list(roster.sport).push(r); return r }
export const edit = (row, patch) => { const r = list(row.sport).find(x => x.id === row.id); if (patch.name) r.name = patch.name; if (patch.roster) { r.teams = patch.roster.teams.length; r.players = patch.roster.players.length } r.updated_at = day(0); return { ...r } }
export const remove = row => { state[row.sport] = list(row.sport).filter(x => x.id !== row.id); return true }
