// The draft lottery, 10,000 times: the 14 teams out of the playoffs, the top four drawn on 14/14/14/12.5/10.5/9/7.5/6/
// 4.5/3/2/1.5/1/0.5, the rest by record. Prints each pre-lottery spot's chance at No. 1, at the top four, and its
// lowest landing; fails if a spot falls more than four places or the No. 1 odds are off.
//   bash scripts/franchise2/run.sh scripts/franchise2/lottery-check.mjs [n=10000]
import { runLottery, ODDS } from '../../src/lib/franchise2/nba/draft'
import { SHORTS } from '../../src/lib/franchise2/nba/league'
const N = Number(process.argv[2] ?? 10000)
// a league with every record different: SHORTS[k] wins k games (one game against each other team)
const sched = []
for (let i = 0; i < SHORTS.length; i++) for (let j = i + 1; j < SHORTS.length; j++) sched.push({ h: SHORTS[i], a: SHORTS[j], hs: 90, as: 100 })
const worst = SHORTS.slice()   // SHORTS[0] has the worst record
const playoff = worst.slice(14)
const first = Array(14).fill(0), top4 = Array(14).fill(0), low = Array(14).fill(0), bad = []
for (let n = 0; n < N; n++) {
  const F = { seed: `lot-${n}`, year: 2030 + (n % 40), sched, po: { final: { all: playoff } }, picks: [] }
  runLottery(F)
  const order = F.lot.order
  if (F.lot.sys !== '2019') bad.push(`system ${F.lot.sys}`)
  for (let k = 0; k < 14; k++) {
    const to = order.indexOf(worst[k]) + 1
    if (to === 1) first[k]++
    if (to <= 4) top4[k]++
    low[k] = Math.max(low[k], to)
    if (to > Math.max(k + 1 + 4, 0) && to > 4) bad.push(`spot ${k + 1} fell to ${to}`)
  }
  if (order.slice(14).some((s, i) => s !== worst[14 + i])) bad.push('picks 15-30 not by record')
}
console.log('spot  odds  No.1   top 4  lowest')
for (let k = 0; k < 14; k++) {
  const p1 = first[k] / N, want = ODDS[k] / 1000
  console.log(`${String(k + 1).padStart(4)}  ${(want * 100).toFixed(1).padStart(4)}  ${(p1 * 100).toFixed(1).padStart(4)}  ${(top4[k] / N * 100).toFixed(1).padStart(5)}  ${String(low[k]).padStart(5)}`)
  if (Math.abs(p1 - want) > 0.012) bad.push(`spot ${k + 1}: No. 1 at ${(p1 * 100).toFixed(1)}%, want ${(want * 100).toFixed(1)}%`)
}
if (low[1] > 6) bad.push(`No. 2 fell to ${low[1]}`)
console.log(bad.length ? `FAIL ${bad.length}: ${[...new Set(bad)].slice(0, 8).join(' · ')}` : `ok: ${N} lotteries`)
process.exit(bad.length ? 1 : 0)
