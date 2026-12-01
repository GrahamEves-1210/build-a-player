// Final Drive's data files from extract.mjs's output (see extract.mjs for the steps)
//   node scripts/final-drive/build-data.mjs <folder with calib.json and sits.json>
import { readFileSync, writeFileSync } from 'node:fs'
const D = process.argv[2] || 'nflverse'
const calib = JSON.parse(readFileSync(`${D}/calib.json`, 'utf8'))
const sits = JSON.parse(readFileSync(`${D}/sits.json`, 'utf8'))
const TEAM = t => (t === 'LA' ? 'LAR' : t)
const ROUND = w => (w === 19 ? 'W' : w === 20 ? 'D' : w === 21 ? 'C' : w === 22 ? 'S' : 'R')

// ── the drives: trailing or tied (the two-minute drill), or ahead with the ball (protect the lead)
const keep = sits.filter(s => {
  const d = s.score[0] - s.score[1]
  if (s.yl < 5 || s.yl > 90) return false
  if (s.to.some(x => x == null)) return false
  if (d > 0 && s.clock < 100) return false   // a kneel-down, nothing to call
  if (d < -8 || d > 8) return false
  return s.rec.length >= 2 && !!s.rb
})
const rows = keep.map(s => [
  s.id.replace(/^(\d{4})_(\d\d)_/, '$1$2'), s.season, s.week, s.type === 'POST' ? ROUND(s.week) : 'R', s.date, TEAM(s.home), TEAM(s.away), TEAM(s.pos),
  s.score[0], s.score[1], s.clock, s.yl, s.to[0], s.to[1], s.coach, s.oppCoach, s.result, s.final[0], s.final[1], s.spread ?? 0,
  /dome|closed/.test(s.roof) ? 1 : 0, s.firstCall, s.rb, s.rec.slice(0, 4),
])
writeFileSync('src/data/final-drives.js', `// Final Drive's real late-game drives (scripts/final-drive/build-data.mjs): every drive in the 2021-2026 seasons,
// playoffs included, that starts in the fourth quarter with 5:00 or less left and the game within one score.
// Data: nflverse play-by-play (CC BY 4.0).
// Row: [id, season, week, round (R regular, W wild card, D divisional, C conference, S title game), date, home, away,
//   team with the ball, its score, the other's, game seconds left, yards to the goal, its timeouts, theirs, its head coach,
//   theirs, how the real drive ended, final home score, final away score, spread, indoor, its first call, its back,
//   its receivers [name, pos]]
export const DRIVES = ${JSON.stringify(rows)}
`)

// ── the outcome tables
const r4 = x => Math.round(x * 1e4) / 1e4
const out = {
  pass: calib.pass, run: calib.run,
  drop: { sack: calib.drop.sack, scr: calib.drop.scr, sackFum: calib.drop.sackFum, scrOob: calib.drop.scrOob, sackY: calib.drop.sackY, scrY: calib.drop.scrY },
  fg: calib.fg, xp: calib.xp, two: calib.two, punt: calib.punt.net, clock: Object.fromEntries(Object.entries(calib.clock).map(([k, v]) => [k, v.q])),
  // NFL play-callers late in close games: [n, pass, run, spike, kneel, fg, punt, deep share of passes, pass classes, run classes, pass locations]
  tend: Object.fromEntries(Object.entries(calib.tend).map(([k, o]) => [k, [o.n, o.pass, o.run, o.spike, o.kneel, o.fg, o.punt, r4(o.deep / Math.max(1, o.passes)), o.pcls, o.rcls, o.ploc]])),
  fourth: Object.fromEntries(Object.entries(calib.fourth).filter(([, o]) => o.n >= 3).map(([k, o]) => [k, [o.n, o.go, o.fg, o.punt]])),
  twoRate: calib.twoRate, spread: calib.spread,
  coaches: calib.coaches.map(c => [c.name, c.teams.map(TEAM), c.from, c.to, c.n, c.z.pass, c.z.deep, c.z.go, c.z.two]),
}
writeFileSync('src/lib/finalDrive/calib.js', `// Final Drive's outcome and tendency tables, from nflverse play-by-play 2021-2026 (scripts/final-drive/build-data.mjs)
//   pass['quick:left']: comp rate, int rate, out-of-bounds share of catches, fumbles after the catch, yards quantiles (catches)
//   run.outside: out of bounds, fumbles, short-yardage conversion, yards quantiles
//   drop: sack and scramble rates per dropback, their yards; fg: make rate by distance (3-yard bins); punt: net quantiles
//   clock: seconds snap to snap with the clock running (hurry-up, huddle, milking, before a spike), quantiles
//   tend: NFL play-callers' calls late in close games, by down|distance bin|trailing/even/leading|2:00 or less
//   coaches: [name, teams, from, to, late-game snaps, z pass, z deep, z go-for-it, z two-point] against the league in the same spots
export const CALIB = ${JSON.stringify(out)}
`)
console.log('drives', rows.length, 'coaches', out.coaches.length)
