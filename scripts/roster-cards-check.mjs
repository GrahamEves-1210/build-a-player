// Every card the binder shows (AppCards.jsx: one per player in each current and All-Time pool) must be one a spin can
// land on: his team is on the team wheel and he has a rating for every trait of his position. Also: every NFL team
// keeps a starting QB in the current pool, and every headshot a current player points at is on disk.
//   bash scripts/franchise2/run.sh scripts/roster-cards-check.mjs
import { existsSync } from 'node:fs'
import { seasonKit } from '../src/lib/verifyCore'
import { QBS } from '../src/data/qbs'
import { TEAMS } from '../src/data/nfl-teams'
import { NBA_TEAMS } from '../src/data/nba-teams'
import HS from '../src/data/headshots.json'
import NBA_HS from '../src/data/nba-headshots.json'

let bad = 0, cards = 0
const fail = m => { bad++; console.log('  !! ' + m) }
const nflTeams = new Set(TEAMS.map(t => t.short)), nbaTeams = new Set(NBA_TEAMS.map(t => t.short))
const sets = [
  ...['qb', 'rb', 'wr', 'te', 'db', 'dl', 'lb', 'ol', 'k'].flatMap(p => ['classic', 'all-time'].map(m => ['nfl', p, m])),
  ...['guard', 'big'].flatMap(p => ['classic', 'all-time'].map(m => ['bucket', p, m])),
]
for (const [sport, pos, mode] of sets) {
  const kit = seasonKit(sport, pos, mode)
  if (!kit?.pool) continue
  const seen = new Set()
  for (const p of kit.pool) {
    cards++
    const key = `${p.name}|${p.team}`
    if (seen.has(key)) fail(`${sport} ${pos} ${mode}: ${key} twice (one card for two rows)`)
    seen.add(key)
    if (mode === 'classic' && !(sport === 'nfl' ? nflTeams : nbaTeams).has(p.team)) fail(`${sport} ${pos}: ${p.name} on ${p.team}, not a team on the wheel`)
    const missing = kit.types.filter(t => typeof p.attrs?.[t] !== 'number')
    if (missing.length) fail(`${sport} ${pos} ${mode}: ${p.name} (${p.team}) has no ${missing.join(', ')}`)
    if (mode === 'classic') {
      const f = sport === 'nfl' ? HS[p.name] : NBA_HS[p.name]
      const dir = sport === 'nfl' ? 'public/headshots/' : 'public/headshots/nba/'
      if (f && !existsSync(`${dir}${String(f).replace(/\.(webp|png|jpe?g)$/i, '')}.webp`)) fail(`${p.name}: headshot ${f} not on disk`)
    }
  }
}
for (const t of nflTeams) {
  const qbs = QBS.filter(q => q.team === t)
  if (!qbs.length) fail(`${t} has no QB in the current pool`)
  else if (!qbs.some(q => q.starter)) fail(`${t} has no starting QB`)
}
console.log(`${cards} cards checked, ${bad} problem(s)`)
process.exit(bad ? 1 : 0)
