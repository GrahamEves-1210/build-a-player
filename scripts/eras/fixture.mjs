// A small era file in the real schema (src/data/eras/*.json), made from today's pools, for building and testing
// lib/era.js before (or without) the real files. NOT history: today's men under fake season numbers.
//   node scripts/eras/fixture.mjs <out dir>      writes nfl-60s.json and nba-60s.json there
// The checks read it with ERA_FIXTURE=<dir> (scripts/eras/era-career-check.mjs).
import { createServer } from 'vite'
import { writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const out = path.resolve(process.argv[2] ?? 'scripts/eras/work/fixture'); mkdirSync(out, { recursive: true })
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const { BIRTH } = await server.ssrLoadModule('/src/data/player-ages.js')

function make(sport, first, clubs, groupsOf) {
  const S = C.SPORT[sport], r = seeded(`fixture-${sport}`)
  const attrs = Object.fromEntries(S.groups.map(g => [g, [...S.types[g]]]))
  const players = [], idx = new Map()
  const pid = p => { if (!idx.has(p.name)) { idx.set(p.name, players.length); players.push({ id: `fx${players.length}`, n: p.name, ht: p.height ?? 74, wt: p.weight ?? 210, by: (BIRTH[sport === 'bucket' ? 'bucket' : 'nfl'][p.name] ?? 2000) - (2026 - first), hof: 0, col: 'State', d: null }) } return idx.get(p.name) }
  const teams = {}, seasons = {}, format = {}, env = {}, draft = {}, honors = {}, lines = {}
  const years = [first, first + 1, first + 2]
  for (const [yi, y] of years.entries()) {
    // (the third season: the first club moves, a new id on the same franchise)
    teams[y] = clubs.map(([short, conf, div], i) => { const t = S.teams.find(x => x.short === short), words = t.name.split(' '), moved = yi === 2 && i === 0
      return { id: moved ? `${short}2` : short, fr: short, city: moved ? 'Springfield' : words.slice(0, -1).join(' '), name: words.slice(-1)[0], conf, div, w: 2 + Math.floor(r() * 11), l: 0, color: t.color, color2: t.color2 } })
    for (const t of teams[y]) { if (sport === 'bucket') t.w *= 5; t.l = (sport === 'bucket' ? 80 : 14) - t.w }
    format[y] = sport === 'bucket'
      ? { games: 80, playoffTeams: 4, rounds: [{ name: 'Division Finals', bestOf: 7 }, { name: 'NBA Finals', bestOf: 7 }], threePoint: false, notes: '' }
      : { games: 14, seeds: 2, rounds: ['Conference Championship', 'Super Bowl'], byes: 0, notes: '' }
    env[y] = sport === 'bucket' ? { ppg: 115.5, pace: 124, fgPct: 0.433, ftPct: 0.727, tpa: 0, tpPct: 0, rpg: 68, apg: 23 } : { ppg: 21.7, passYpg: 178, rushYpg: 121, cmpPct: 51.5, passAttPg: 27.5, rushAttPg: 31, intPct: 5.4, sackPg: 2.4, fgPct: 55, ypc: 3.9 }
    seasons[y] = []
    for (const [short] of clubs) {
      const id = teams[y].find(t => t.fr === short).id
      for (const g of S.groups) for (const p of S.pool[g].filter(x => x.team === short && x.attrs)) {
        if (sport === 'bucket' && groupsOf(p) !== g) continue
        const a = attrs[g].map(k => Math.max(0, Math.min(11, (p.attrs[k] ?? 5) + (yi ? Math.round((r() - 0.4) * 2) : 0))))
        const i = pid(p), age = first + yi - players[i].by
        seasons[y].push(sport === 'bucket' ? [i, id, p.position ?? (g === 'big' ? 'C' : 'SG'), p.starter ? 1 : 0, p.number ?? -1, age, ...a]
          : [i, id, g, g === 'ol' ? p.pos : g === 'dl' ? (p.subpos === 'dt' ? 'dt' : 'edge') : g === 'db' ? (p.subpos === 's' ? 's' : 'cb') : '', p.starter ? 1 : 0, p.number ?? -1, age, ...a])
      }
    }
    lines[y] = {}; honors[y] = { champion: teams[y][1].id }
    const N = clubs.length, rounds = sport === 'bucket' ? 3 : 6, others = S.groups.flatMap(g => S.pool[g].filter(p => !clubs.some(([s]) => s === p.team))).slice(yi * 60, yi * 60 + N * rounds)
    draft[y] = others.map((p, k) => { const row = [k + 1, Math.floor(k / N) + 1, teams[y][k % N].id, -1, p.name]; return sport === 'bucket' ? [...row, 'State'] : [...row, 'QB', 'State'] })
  }
  return { v: 1, sport: sport === 'bucket' ? 'nba' : 'nfl', era: '60s', first, last: first + 2, attrs, teams, format, env, players, seasons, draft, honors, lines, fixture: true }
}
const nfl = make('nfl', 1966, [['BUF', 'AFL', 'Eastern'], ['MIA', 'AFL', 'Eastern'], ['KC', 'AFL', 'Western'], ['DEN', 'AFL', 'Western'], ['DAL', 'NFL', 'Eastern'], ['PHI', 'NFL', 'Eastern'], ['GB', 'NFL', 'Western'], ['CHI', 'NFL', 'Western']])
const hoopGroup = p => (/^(PF|C)$/.test(p.position ?? '') ? 'big' : 'guard')
const nba = make('bucket', 1966, [['BOS', 'East', 'Eastern'], ['NYK', 'East', 'Eastern'], ['PHI', 'East', 'Eastern'], ['LAL', 'West', 'Western'], ['GSW', 'West', 'Western'], ['DEN', 'West', 'Western']], hoopGroup)
writeFileSync(path.join(out, 'nfl-60s.json'), JSON.stringify(nfl)); writeFileSync(path.join(out, 'nba-60s.json'), JSON.stringify(nba))
console.log(`fixture: nfl ${nfl.players.length} players, nba ${nba.players.length} players → ${out}`)
await server.close()
