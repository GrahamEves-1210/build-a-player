// Blacktop contest probe: how much the man guarding the shot matters (simStreetball, src/lib/hoops.js).
// Controlled builds, every rating a 6 (a B) except the ones named. Grades are the rating's place in
// GRADES (C 3, B 6, B+ 7, A 9, S 11). A three here is the 2 from the arc, a rim shot a layup, drive,
// dunk or post. Player reports 12-11: "S tier Ausar Thompson defense and people are hitting fadeaway deep
// 3s with a B+ jumpshot"; "buff contest, rim running is too OP".
// Run: node scripts/blacktop-contest-probe.mjs [--n=600]
import { createServer } from 'vite'

const N = Number(process.argv.find(a => a.startsWith('--n='))?.slice(4) || 600)
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
const { simStreetball } = await vite.ssrLoadModule('/src/lib/hoops.js')
await vite.close()

const G = { C: 3, 'B-': 5, B: 6, 'B+': 7, A: 9, S: 11 }
const GUARD = ['jumpShot', 'finishing', 'handles', 'perimeterDefense', 'speed', 'bounce', 'size', 'basketballIQ']
const BIG = ['jumpShot', 'finishing', 'playmaking', 'interiorDefense', 'speed', 'bounce', 'size', 'basketballIQ']
const mk = (id, pos, over = {}) => {
  const build = {}
  for (const t of pos === 'big' ? BIG : GUARD) build[t] = { type: t, val: over[t] ?? 6 }
  return { id, name: id, pos, role: 'balanced', build }
}
const pc = (m, a) => (a ? `${(100 * m / a).toFixed(1)}%` : '  -  ')
const pad = (s, n) => String(s).padStart(n)

// plays out n games; tallies team 0's shots and possessions
function run(mkTeams, { n = N, goal = 11, cap = 15, offCall = null, defCall = null, tag = 'p' } = {}) {
  const t = { arcM: 0, arcA: 0, midM: 0, midA: 0, rimM: 0, rimA: 0, pts: 0, poss: 0, wins: 0, plays: 0, total: 0, games: 0 }
  const calls = offCall || defCall ? Array.from({ length: 400 }, () => ({ 0: offCall, 1: defCall })) : null
  for (let g = 0; g < n; g++) {
    const game = simStreetball({ teams: mkTeams(), seed: `${tag}-${g}`, goal, winBy: 2, cap, calls })
    t.games++; t.wins += game.winner === 0 ? 1 : 0; t.plays += game.plays.length; t.total += game.score[0] + game.score[1]
    for (const p of game.plays) {
      if (p.type === 'check' && p.team === 0) t.poss++
      if (p.poss !== 0 || !['score', 'miss', 'block'].includes(p.type)) continue
      const made = p.type === 'score'
      const k = p.shot === 'arc' ? 'arc' : p.shot === 'mid' ? 'mid' : 'rim'
      t[`${k}A`]++; if (made) t[`${k}M`]++
    }
    t.pts += game.score[0]
  }
  return t
}
const line = t => `${pad(pc(t.arcM, t.arcA), 7)} ${pad(pc(t.midM, t.midA), 7)} ${pad(pc(t.rimM, t.rimA), 7)} ${pad((t.pts / t.poss).toFixed(3), 6)} ${pad(pc(t.wins, t.games), 7)}`
const head = `${'3P%'.padStart(7)} ${'mid%'.padStart(7)} ${'rim%'.padStart(7)} ${'PPP'.padStart(6)} ${'win%'.padStart(7)}`

// 1. 1v1, no calls: the shooter's jump shot against his man's perimeter defense
console.log(`\n1. 1v1, no calls. Guard shooter (Jump Shot) v guard defender (Perimeter D), all else B. ${N} games each`)
console.log(`   ${'shooter JS'.padEnd(10)} ${'def PD'.padEnd(7)} ${head}`)
for (const js of ['B', 'B+', 'A', 'S']) for (const pd of ['C', 'B', 'A', 'S']) {
  const t = run(() => [[mk('a', 'guard', { jumpShot: G[js] })], [mk('b', 'guard', { perimeterDefense: G[pd] })]], { tag: `js${js}${pd}` })
  console.log(`   ${js.padEnd(10)} ${pd.padEnd(7)} ${line(t)}`)
}

// 2. rim running: a B+ finisher calling DRIVE every time, against a guard's Perimeter D or a big's Interior D
console.log(`\n2. 1v1, offense calls DRIVE every time. Guard (Finishing B+, Speed B+) v guard (Perimeter D) or big (Interior D)`)
console.log(`   ${'defender'.padEnd(18)} ${head}`)
for (const [lab, def] of [['guard PD C', mk('b', 'guard', { perimeterDefense: G.C })], ['guard PD B', mk('b', 'guard')], ['guard PD S', mk('b', 'guard', { perimeterDefense: G.S })],
  ['big ID C', mk('b', 'big', { interiorDefense: G.C })], ['big ID B', mk('b', 'big')], ['big ID S', mk('b', 'big', { interiorDefense: G.S })]]) {
  const t = run(() => [[mk('a', 'guard', { finishing: G['B+'], speed: G['B+'] })], [def]], { offCall: 'drive', tag: `dr${lab}` })
  console.log(`   ${lab.padEnd(18)} ${line(t)}`)
}

// 3. 2v2 (guard + big a side), every rating B: the offense's call against the defense's call (team 0's PPP)
console.log(`\n3. 2v2 all B, PPP by offense call (rows) v defense call (cols). ${N} games each`)
const offs = [null, 'drive', 'pullup', 'post', 'pass'], defs = [null, 'press', 'sag', 'help']
console.log(`   ${'off \\ def'.padEnd(10)}${defs.map(d => pad(d ?? 'none', 8)).join('')}`)
let sum2 = 0
for (const o of offs) {
  const row = defs.map(d => (t => t.pts / t.poss)(run(() => [[mk('a', 'guard'), mk('b', 'big')], [mk('c', 'guard'), mk('d', 'big')]], { offCall: o, defCall: d, tag: `c${o}${d}` })))
  sum2 += row.reduce((a, b) => a + b, 0)
  console.log(`   ${(o ?? 'none').padEnd(10)}${row.map(x => pad(x.toFixed(3), 8)).join('')}`)
}
console.log(`   mean of every pairing ${(sum2 / offs.length / defs.length).toFixed(3)}`)

// 4. defensive call against a B+ shooter calling PULL-UP, by his man's grade (1v1)
console.log(`\n4. 1v1, guard (Jump Shot B+) calls PULL-UP; defender's Perimeter D and call`)
console.log(`   ${'def PD'.padEnd(7)} ${'call'.padEnd(6)} ${head}`)
for (const pd of ['C', 'B', 'S']) for (const d of [null, 'press', 'sag']) {
  const t = run(() => [[mk('a', 'guard', { jumpShot: G['B+'] })], [mk('b', 'guard', { perimeterDefense: G[pd] })]], { offCall: 'pullup', defCall: d, tag: `pu${pd}${d}` })
  console.log(`   ${pd.padEnd(7)} ${(d ?? 'none').padEnd(6)} ${line(t)}`)
}

// 5. game length, all B
for (const [lab, teams] of [['1v1', () => [[mk('a', 'guard')], [mk('b', 'guard')]]], ['2v2', () => [[mk('a', 'guard'), mk('b', 'big')], [mk('c', 'guard'), mk('d', 'big')]]]]) {
  const t = run(teams, { tag: `len${lab}` })
  console.log(`\n5. ${lab} all B, no calls: ${head}\n   ${''.padEnd(26)}${line(t)}   plays/game ${(t.plays / t.games).toFixed(1)}, points/game ${(t.total / t.games).toFixed(1)}`)
}

// 6. 1v1 all B: the offense's call against the defense's call (no pass, no help in a 1v1)
console.log(`\n6. 1v1 all B, PPP by offense call (rows) v defense call (cols)`)
console.log(`   ${'off \\ def'.padEnd(10)}${[null, 'press', 'sag'].map(d => pad(d ?? 'none', 8)).join('')}`)
let sum1 = 0
for (const o of [null, 'drive', 'pullup', 'post']) {
  const row = [null, 'press', 'sag'].map(d => (t => t.pts / t.poss)(run(() => [[mk('a', 'guard')], [mk('b', 'guard')]], { offCall: o, defCall: d, tag: `k${o}${d}` })))
  sum1 += row.reduce((a, b) => a + b, 0)
  console.log(`   ${(o ?? 'none').padEnd(10)}${row.map(x => pad(x.toFixed(3), 8)).join('')}`)
}
console.log(`   mean of every pairing ${(sum1 / 12).toFixed(3)}`)
