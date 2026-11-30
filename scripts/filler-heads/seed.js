// Dev only: puts a finished basketball build on the device and opens its build screen (scripts/filler-heads/shoot.mjs).
//   /scripts/filler-heads/seed.html?pos=guard|big&skin=dark|light&team=NYK
import { NBA_GUARD_PLAYERS, GUARD_TYPES } from '../../src/data/nba-guards'
import { NBA_BIG_PLAYERS, BIG_TYPES } from '../../src/data/nba-bigs'
import { NBA_TEAMS } from '../../src/data/nba-teams'
import NBA_HEADSHOTS from '../../src/data/nba-headshots.json'

const q = new URLSearchParams(location.search)
const pos = q.get('pos') === 'big' ? 'big' : 'guard'
const skin = q.get('skin') === 'light' ? 'light' : 'dark'
const team = q.get('team') || 'NYK'
const web = q.get('clean') === '0'   // the website's look: real photos, no clean build
const pool = pos === 'big' ? NBA_BIG_PLAYERS : NBA_GUARD_PLAYERS
const types = pos === 'big' ? BIG_TYPES : GUARD_TYPES
const lum = h => { const n = parseInt(String(h || '').slice(1, 7), 16); return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) }
const T = Object.fromEntries(NBA_TEAMS.map(t => [t.short, t]))
const chip = (p, type) => ({
  type, val: 9, qb: p.short, qbFull: p.name, teamColor: T[p.team]?.color, teamColor2: T[p.team]?.color2,
  skinColor: p.skin, number: p.number, team: p.team, captain: false, photo: web && NBA_HEADSHOTS[p.name] ? `/headshots/nba/${NBA_HEADSHOTS[p.name]}.webp` : `/headshots/nba/x.webp`,
  height: p.height, weight: p.weight, attrs: null, subpos: null,
})
const onTeam = pool.filter(p => p.team === team)
const build = {}
types.forEach((t, i) => { const p = onTeam[i % onTeam.length] ?? pool[i]; build[t] = chip(p, t) })
const face = pool.find(p => p.team === team && (skin === 'light' ? lum(p.skin) > 170 : lum(p.skin) < 110)) ?? pool.find(p => (skin === 'light' ? lum(p.skin) > 170 : lum(p.skin) < 110))
build.basketballIQ = chip(face, 'basketballIQ')
build.clutch = { ...build.clutch, team, teamColor: T[team].color, teamColor2: T[team].color2 }
localStorage.clear(); sessionStorage.clear()   // (a season left from the case before would come back instead)
localStorage.setItem('bab_progress', JSON.stringify({ gameMode: 'classic', position: pos, build, tk: null, daily: null, sandbox: false }))
localStorage.setItem('bucketPosition', pos)
sessionStorage.setItem('bap_build_at', JSON.stringify({ sport: 'bucket', page: 'game' }))
sessionStorage.setItem('bap_clean', web ? '' : '1')
location.replace('/bucket')
