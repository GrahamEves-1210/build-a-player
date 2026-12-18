// The day's Salary Cap board is the frozen one and only that one (lib/verifyCore.js checkSalaryCap,
// live/src/salaryBoard.js): a board frozen, then a re-rate that changes the board today's ratings would
// deal, then plays checked against the frozen board. Every sport with a daily board.
//   bash scripts/franchise2/run.sh scripts/salary/board-lock-check.mjs
import { checkSalaryCap, makeDailyBoard, salaryBoardCheck } from '../../src/lib/verifyCore.js'
import '../../src/lib/soccerKits.js'
import '../../src/lib/baseballKits.js'
import { QB_SAL_POOL } from '../../src/data/qb-salary.js'
import { BUCKET_SAL_POOL } from '../../src/data/nba-salary.js'
import { SOCCER_SAL_POOL } from '../../src/data/soccer-salary.js'
import { MLB_SAL_POOL } from '../../src/data/mlb-salary.js'

const DATE = '2026-12-17'
const SPORTS = [
  { sport: 'nfl', pos: 'qb', pool: QB_SAL_POOL },
  { sport: 'bucket', pos: 'guard', pool: BUCKET_SAL_POOL },
  { sport: 'soccer', pos: 'st', pool: SOCCER_SAL_POOL },
  { sport: 'baseball', pos: 'bat', pool: MLB_SAL_POOL },
]
let fails = 0
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) fails++ }
const pickOf = (cell, price = cell.price) => ({ name: cell.name, team: cell.team, price })
const check = (s, picks, frozen) => checkSalaryCap({ sport: s.sport, date: DATE, infinite: false, picks, pos: s.pos, frozen })

for (const s of SPORTS) {
  console.log(`-- ${s.sport}`)
  // the board as the server freezes it (JSON round trip, as it sits in the table)
  const frozen = JSON.parse(JSON.stringify(makeDailyBoard(s.sport, DATE, s.pos)))
  ok(salaryBoardCheck(s.sport, frozen, s.pos), 'the frozen board passes the shape check')
  const cheap = frozen.map(col => pickOf(col[4]))   // every column's $10 card: inside any budget
  const before = check(s, cheap, frozen)
  ok(!before.error, `picks off the frozen board accepted (${before.error ?? before.row.overall_score})`)

  // a re-rate: every player on the frozen board's cheap tier becomes a star, every star a scrub
  const saved = new Map()
  const rerate = (name, v) => { const p = s.pool.find(x => x.name === name); if (!p || p.legend) return; saved.set(p, p.attrs); p.attrs = Object.fromEntries(Object.keys(p.attrs).map(k => [k, v])) }
  frozen.forEach(col => { rerate(col[4].name, 10); rerate(col[0].name, 1) })
  const regen = makeDailyBoard(s.sport, DATE, s.pos)
  const frozenNames = new Set(frozen.flat().map(c => c.name))
  const moved = regen.flat().filter(c => !frozenNames.has(c.name)).length
  ok(moved > 0, `the re-rate changes the board today's ratings deal (${moved} new players)`)

  const after = check(s, cheap, frozen)
  ok(!after.error, `same picks still accepted after the re-rate (${after.error ?? 'accepted'})`)
  ok(after.row && before.row && after.row.overall_score === before.row.overall_score, `scored at the frozen ratings (${before.row?.overall_score} → ${after.row?.overall_score})`)

  // a play off the regenerated board: a player who isn't on the frozen one
  let ci = regen.findIndex(col => !frozenNames.has(col[4].name)), ti = 4
  if (ci < 0) { for (let c = 0; c < regen.length && ci < 0; c++) for (let t = 4; t >= 0; t--) if (!frozenNames.has(regen[c][t].name)) { ci = c; ti = t; break } }
  if (ci >= 0) {
    const bad = cheap.map((p, c) => (c === ci ? pickOf(regen[ci][ti], 10) : p))
    const r = check(s, bad, frozen)
    ok(!!r.error, `a player from the regenerated board only (${regen[ci][ti].name}) rejected (${r.error ?? 'ACCEPTED'})`)
  } else ok(false, 'found a regenerated-only player to try')
  // the same play with no frozen board: never checked against a board made from today's ratings
  ok(!!check(s, cheap, null).error, 'no frozen board: turned away (the server freezes one first)')

  // one shuffle: column 0's $50 card picked at $10 (the column reordered) → accepted
  const colShuffle = cheap.map((p, c) => (c === 0 ? pickOf(frozen[0][0], 10) : p))
  const r1 = check(s, colShuffle, frozen)
  ok(!r1.error, `one-column shuffle accepted (${r1.error ?? 'accepted'})`)
  // one row shuffle: column 1's $10 card in column 0 and column 0's in column 1 → accepted
  const rowShuffle = cheap.map((p, c) => (c === 0 ? pickOf(frozen[1][4]) : c === 1 ? pickOf(frozen[0][4]) : p))
  const r2 = check(s, rowShuffle, frozen)
  ok(!r2.error, `one-tier shuffle accepted (${r2.error ?? 'accepted'})`)
  // two shuffles at once (a column and a tier) → rejected
  const both = cheap.map((p, c) => (c === 0 ? pickOf(frozen[0][0], 10) : c === 2 ? pickOf(frozen[3][4]) : c === 3 ? pickOf(frozen[2][4]) : p))
  ok(!!check(s, both, frozen).error, 'two shuffles at once rejected')

  for (const [p, a] of saved) p.attrs = a
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed')
process.exit(fails ? 1 : 0)
