// SIXTY FEET balance: does the batter card outweigh the pitcher card? Both players build both, so a player who puts
// his best grades into one card and his worst into the other should win about as often whichever card he favoured.
//   bash scripts/franchise2/run.sh scripts/sixty/balance.mjs [--quick] [--n=4000]
// Reports (and checks):
//   the mirrored split    bat A-/arm C+ against bat C+/arm A- (and B+/C against C/B+), played from both seats: the
//                         bat-heavy card's share. Target: 45 to 55 % (the duel shouldn't have a "right" card to load)
//   the weight of a card  every trait swept F to S on one side, the rest B: the sum of the win swing on each card
//   the MLB bands         K, BB, HR, BABIP and runs a half at B against B (the spec's bands; resolve-check holds them too)
import { simGame } from '../../src/lib/sixty/engine.js'

const args = process.argv.slice(2)
const QUICK = args.includes('--quick')
const N = Number(args.find(a => a.startsWith('--n='))?.slice(4)) || (QUICK ? 1200 : 4000)
let fails = 0
const ok = (c, label, info = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${label}${info ? `  ${info}` : ''}`); if (!c) fails++ }
const pct = x => `${(x * 100).toFixed(1)}%`

const card = (v = 6, o = {}) => ({
  name: 'Guest', bats: 'R', throws: 'R',
  bat: { contact: v, power: v, eye: v, avoidK: v, speed: v, baserunning: v, fielding: v, arm: v, clutch: v, ...(o.bat ?? {}) },
  pit: { velocity: v, fastball: v, slider: v, curveball: null, changeup: v, cutter: null, control: v, stamina: v, composure: v, ...(o.pit ?? {}) },
})
const split = (bv, pv, pitches = ['slider', 'changeup']) => {
  const c = card(bv)
  c.pit = { ...card(pv).pit, slider: null, curveball: null, changeup: null, cutter: null }
  for (const p of pitches) c.pit[p] = pv
  return c
}

// seat 0's share of the decided games, each pairing played from both seats (and both homes)
function share(a, b, n, tag) {
  let w = 0, d = 0
  for (let g = 0; g < n; g++) {
    const flip = g % 2 === 1
    const { state: s } = simGame({ cards: flip ? [b, a] : [a, b], seed: `${tag}${g}` })
    if (s.winner == null) continue
    d++
    if (s.winner === (flip ? 1 : 0)) w++
  }
  return w / Math.max(1, d)
}

console.log(`── the mirrored split (${N} games each)`)
const s1 = share(split(8, 4), split(4, 8), N, 'sp1')
ok(s1 >= 0.45 && s1 <= 0.55, `bat A-/arm C+ against bat C+/arm A-: the bat-heavy card wins ${pct(s1)}`, 'target 45 to 55%')
const s2 = share(split(7, 5), split(5, 7), N, 'sp2')
ok(s2 >= 0.45 && s2 <= 0.55, `bat B+/arm C against bat C/arm B+: the bat-heavy card wins ${pct(s2)}`, 'target 45 to 55%')
// a pitcher with three pitches against one with two (the same grades): more pitches is an edge, not a lock
const s3 = share(split(4, 8, ['slider', 'changeup', 'curveball']), split(8, 4), N, 'sp3')
console.log(`     info: an arm-heavy card with three pitches against the bat-heavy one: the arm wins ${pct(s3)}`)

if (!args.includes('--split')) {
console.log(`\n── the weight of each card (seat 0's win share, one trait F to S, the rest B; ${Math.round(N / 2)} games a point)`)
{
  const n = Math.round(N / 2)
  const sweep = (side, t) => {
    const lo = share(card(6, { [side]: { [t]: 1 } }), card(6), n, `${t}L`), hi = share(card(6, { [side]: { [t]: 10 } }), card(6), n, `${t}H`)
    return hi - lo
  }
  const sum = { bat: 0, pit: 0 }
  for (const [side, traits] of [['bat', ['contact', 'power', 'eye', 'avoidK', 'speed', 'baserunning', 'fielding', 'arm', 'clutch']], ['pit', ['velocity', 'fastball', 'slider', 'changeup', 'control', 'stamina', 'composure']]]) {
    for (const t of traits) { const d = sweep(side, t); sum[side] += d; console.log(`     ${side} ${t.padEnd(12)} ${(d * 100).toFixed(1).padStart(5)} pts`) }
  }
  console.log(`     the batter card in all ${(sum.bat * 100).toFixed(0)} pts, the pitcher card ${(sum.pit * 100).toFixed(0)} pts`)
}

}
console.log(`\n── the MLB bands (B against B, ${N} games)`)
{
  const x = { pa: 0, ab: 0, h: 0, hr: 0, bb: 0, k: 0, runs: 0, halves: 0 }
  for (let g = 0; g < N; g++) {
    const { state: s } = simGame({ cards: [card(6), card(6)], seed: `mlb${g}` })
    for (const seat of [0, 1]) {
      const b = s.box.bat[seat]
      x.pa += b.pa; x.ab += b.ab; x.h += b.h; x.hr += b.hr; x.bb += b.bb; x.k += b.k
      x.runs += s.score[seat]; x.halves += s.line[seat].length - (seat === s.home && s.half === 0 && s.ended !== 'walkoff' ? 1 : 0)
    }
  }
  const sl = QUICK ? 1 : 0
  const band = (v, lo, hi, label, f = pct, slack = 0) => ok(v >= lo - slack * sl && v <= hi + slack * sl, `${label} ${f(v)}`, `band ${f(lo)} to ${f(hi)}`)
  band(x.k / x.pa, 0.21, 0.24, 'K%', pct, 0.006)
  band(x.bb / x.pa, 0.08, 0.09, 'BB%', pct, 0.006)
  band(x.hr / x.pa, 0.03, 0.04, 'HR%', pct, 0.004)
  band((x.h - x.hr) / Math.max(1, x.ab - x.k - x.hr), 0.28, 0.3, 'BABIP', v => v.toFixed(3), 0.01)
  band(x.runs / x.halves, 0.4, 0.65, 'runs a half', v => v.toFixed(2))
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'}`)
process.exit(fails ? 1 : 0)
