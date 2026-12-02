// The draft lottery, 10,000 times: the 14 teams out of the playoffs, the top four drawn on 14/14/14/12.5/10.5/9/7.5/6/
// 4.5/3/2/1.5/1/0.5, the rest by record. Prints each pre-lottery spot's chance at No. 1, at the top four, and its
// lowest landing; fails if a spot falls more than four places or the No. 1 odds are off.
//   bash scripts/franchise2/run.sh scripts/franchise2/lottery-check.mjs [n=10000]
import { runLottery, ODDS, slotOdds, lotteryLines } from '../../src/lib/franchise2/nba/draft'
import * as NB from '../../src/lib/franchise2/nba/index'
import { SHORTS } from '../../src/lib/franchise2/nba/league'
const N = Number(process.argv[2] ?? 10000)
// a league with every record different: SHORTS[k] wins k games (one game against each other team)
const sched = []
for (let i = 0; i < SHORTS.length; i++) for (let j = i + 1; j < SHORTS.length; j++) sched.push({ h: SHORTS[i], a: SHORTS[j], hs: 90, as: 100 })
const worst = SHORTS.slice()   // SHORTS[0] has the worst record
const playoff = worst.slice(14)
const first = Array(14).fill(0), top4 = Array(14).fill(0), low = Array(14).fill(0), sum = Array(14).fill(0), bad = []
const land = Array.from({ length: 14 }, () => Array(14).fill(0))
for (let n = 0; n < N; n++) {
  const F = { seed: `lot-${n}`, year: 2030 + (n % 40), sched, po: { final: { all: playoff } }, picks: [] }
  runLottery(F)
  const order = F.lot.order
  if (F.lot.sys !== '2019') bad.push(`system ${F.lot.sys}`)
  for (let k = 0; k < 14; k++) {
    const to = order.indexOf(worst[k]) + 1
    if (to === 1) first[k]++
    if (to <= 4) top4[k]++
    low[k] = Math.max(low[k], to); sum[k] += to; land[k][to - 1]++
    if (to > Math.max(k + 1 + 4, 0) && to > 4) bad.push(`spot ${k + 1} fell to ${to}`)
  }
  if (order.slice(14).some((s, i) => s !== worst[14 + i])) bad.push('picks 15-30 not by record')
}
// the exact table (every order of the four drawings) beside the league's published one
const EX = slotOdds({ sys: '2019', drawn: 4, lottery: ODDS.map((o, k) => ({ from: k + 1, odds: o / 10 })) })
const TOP4 = [52.1, 52.1, 52.1, 48.1, 42.1, 37.2, 31.9, 26.3, 20.3, 13.9, 9.4, 7.1, 4.8, 2.4]
console.log('spot  odds  No.1 (drawn)  top 4 (exact, league)  avg pick (exact)  lowest')
for (let k = 0; k < 14; k++) {
  const p1 = first[k] / N, want = ODDS[k] / 1000
  const ex4 = EX[k].slice(0, 4).reduce((a, b) => a + b, 0), exAvg = EX[k].reduce((a, v, j) => a + v * (j + 1), 0)
  console.log(`${String(k + 1).padStart(4)}  ${(want * 100).toFixed(1).padStart(4)}  ${(p1 * 100).toFixed(1).padStart(4)}          ${(top4[k] / N * 100).toFixed(1).padStart(5)} (${(ex4 * 100).toFixed(1)}, ${TOP4[k]})      ${(sum[k] / N).toFixed(2)} (${exAvg.toFixed(2)})      ${String(low[k]).padStart(3)}`)
  if (Math.abs(p1 - want) > 0.012) bad.push(`spot ${k + 1}: No. 1 at ${(p1 * 100).toFixed(1)}%, want ${(want * 100).toFixed(1)}%`)
  if (Math.abs(EX[k][0] - want) > 1e-9) bad.push(`exact table spot ${k + 1} No. 1 ${EX[k][0]}`)
  if (Math.abs(ex4 * 100 - TOP4[k]) > 0.06) bad.push(`exact top 4 spot ${k + 1}: ${(ex4 * 100).toFixed(2)} vs the league's ${TOP4[k]}`)
  if (Math.abs(sum[k] / N - exAvg) > 0.08) bad.push(`spot ${k + 1}: average pick ${(sum[k] / N).toFixed(2)}, exact ${exAvg.toFixed(2)}`)
  for (let j = 0; j < 14; j++) if (Math.abs(land[k][j] / N - EX[k][j]) > 0.012) bad.push(`spot ${k + 1} to ${j + 1}: ${(land[k][j] / N * 100).toFixed(1)}% vs exact ${(EX[k][j] * 100).toFixed(1)}%`)
}
if (low[1] > 6) bad.push(`No. 2 fell to ${low[1]}`)

// ties: the 3rd and 4th worst level (and the 9th to 11th): their combinations split evenly, the drawing's winner
// the odd one, and the tied teams next to each other in the order
{
  // (SHORTS[2] and SHORTS[3] both 3-27: an extra game each, the 3rd worst beating the best team, the 4th losing to the 2nd best)
  const tie = [...sched, { h: worst[2], a: worst[29], hs: 100, as: 90 }, { h: worst[3], a: worst[28], hs: 90, as: 100 }]
  const R0 = NB.records({ sched: tie })
  const recs = worst.slice(0, 14).map(s => NB.recText(R0[s]))
  const F = { seed: 'tie-1', year: 2040, sched: tie, po: { final: { all: playoff } }, picks: [] }
  runLottery(F)
  const od = F.lot.lottery.slice().sort((a, b) => a.from - b.from).map(x => Math.round(x.odds * 10))
  const W = F.lot.lottery.slice().sort((a, b) => a.from - b.from).map(x => NB.recText(R0[x.s]))
  const groups = {}
  W.forEach((w, k) => (groups[w] ??= []).push(k))
  let tieOk = Object.values(groups).some(ks => ks.length > 1)
  for (const ks of Object.values(groups)) if (ks.length > 1) {
    const tot = ks.reduce((a, k) => a + ODDS[k], 0), got = ks.map(k => od[k])
    if (got.reduce((a, b) => a + b, 0) !== tot || Math.max(...got) - Math.min(...got) > 1 || got[0] < got[got.length - 1]) tieOk = false
    console.log(`tie at ${W[ks[0]]} (spots ${ks.map(k => k + 1).join(', ')}): combinations ${got.join(' / ')} of ${tot}`)
  }
  if (!tieOk) bad.push(`ties not split: ${od.join(' ')} (wins ${recs.join(' ')})`)
  if (od.reduce((a, b) => a + b, 0) !== 1000) bad.push(`combinations add to ${od.reduce((a, b) => a + b, 0)}`)
}

// a real season: the 14 lottery teams are the ones out of the playoffs (the play-in's losers in, its winners out),
// worst record first, and the lines under the drawing read right
{
  const F = NB.createNbaFranchise({ seed: 'lot-season', team: 'UTA', owner: 'QA' })
  NB.simTo(F, F.days); NB.startPostseason(F); NB.simPostseason(F)
  const R = NB.records(F), P = F.po
  runLottery(F)
  const lot = F.lot.lottery.slice().sort((a, b) => a.from - b.from).map(x => x.s)
  const inPo = new Set(Object.values(P.final).flat())
  const piLosers = ['E', 'W'].flatMap(c => [P.pi[c].l910, P.pi[c].ll])
  const piWinners = ['E', 'W'].flatMap(c => [P.pi[c].w78, P.pi[c].wl])
  if (lot.length !== 14) bad.push(`season: ${lot.length} lottery teams`)
  if (lot.some(s => inPo.has(s))) bad.push('season: a playoff team in the lottery')
  if (!piLosers.every(s => lot.includes(s))) bad.push('season: a play-in loser missing from the lottery')
  if (piWinners.some(s => lot.includes(s))) bad.push('season: a play-in winner in the lottery')
  for (let k = 1; k < 14; k++) if (NB.pct(R[lot[k]]) < NB.pct(R[lot[k - 1]])) bad.push(`season: lottery spot ${k + 1} has a worse record than spot ${k}`)
  const rest = F.lot.order.slice(14)
  for (let k = 1; k < 16; k++) if (NB.pct(R[rest[k]]) < NB.pct(R[rest[k - 1]])) bad.push(`season: pick ${k + 15} has a worse record than pick ${k + 14}`)
  console.log(`season: lottery ${lot.map(s => `${s} ${NB.recText(R[s])}`).join(', ')}`)
  console.log(`  play-in losers ${piLosers.join(' ')} in; winners ${piWinners.join(' ')} out`)
  console.log(`  drawn: ${F.lot.order.slice(0, 4).join(' ')} · ${lotteryLines(F.lot).map(x => x.text).join(' · ')}`)
}
console.log(bad.length ? `FAIL ${bad.length}: ${[...new Set(bad)].slice(0, 8).join(' · ')}` : `ok: ${N} lotteries`)
process.exit(bad.length ? 1 : 0)
