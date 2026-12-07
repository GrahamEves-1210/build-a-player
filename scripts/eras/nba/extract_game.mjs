// Step 0 of the eras pipeline: dump the game's own hand-made NBA ratings (today's players + legends) to JSON
// so the Python model can read them. Reads src/data/*.js as text (they import without extensions, so no `import`).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../..')
function load(file, names) {
  let src = fs.readFileSync(path.join(root, 'src/data', file), 'utf8')
  src = src.replace(/^import .*$/gm, '').replace(/^export (const|let|var|function)/gm, '$1').replace(/^export default /gm, 'const __default = ')
  const fn = new Function(file === 'nba-teams.js' ? '_unused' : 'NBA_TEAMS', `${src}\n;return { ${names.join(', ')} }`)
  return fn([])
}
const teams = load('nba-teams.js', ['NBA_TEAMS']).NBA_TEAMS
const g = load('nba-guards.js', ['NBA_GUARD_PLAYERS', 'GUARD_TYPES'])
const b = load('nba-bigs.js', ['NBA_BIG_PLAYERS', 'BIG_TYPES'])
const gl = load('nba-guard-legends.js', ['NBA_ALLTIME_GUARD_PLAYERS'])
const bl = load('nba-big-legends.js', ['NBA_ALLTIME_BIG_PLAYERS'])
const slim = (p, group) => ({ name: p.name, team: p.team, pos: p.position, group, starter: !!p.starter, number: p.number ?? null, height: p.height ?? null, weight: p.weight ?? null, years: p.years ?? null, ovr: p.ovr ?? null, attrs: p.attrs })
const out = {
  teams, types: { guard: g.GUARD_TYPES, big: b.BIG_TYPES },
  today: [...g.NBA_GUARD_PLAYERS.map(p => slim(p, 'guard')), ...b.NBA_BIG_PLAYERS.map(p => slim(p, 'big'))],
  legends: [...gl.NBA_ALLTIME_GUARD_PLAYERS.map(p => slim(p, 'guard')), ...bl.NBA_ALLTIME_BIG_PLAYERS.map(p => slim(p, 'big'))],
}
fs.mkdirSync(path.join(here, 'work'), { recursive: true })
fs.writeFileSync(path.join(here, 'work/game_ratings.json'), JSON.stringify(out))
console.log(`game ratings: ${out.today.length} today, ${out.legends.length} legends`)
