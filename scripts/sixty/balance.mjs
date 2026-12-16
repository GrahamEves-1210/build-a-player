// SIXTY FEET balance (RULES_V 2, the turn-based duel), with the CPU's mixed-strategy bots:
//   bash scripts/franchise2/run.sh scripts/sixty/balance.mjs [--quick] [--n=3000]
// Reports and checks:
//   the MLB bands   K, BB, HR, BABIP and runs a half at B against B
//   the length      picks a plate appearance (target about 2), a game's minutes at a 4 s pick and the reveal beats
//                   (median 5.5-7, never over 10)
//   the guess       a hitter who always reads it right (pitch and spot) against SWING AWAY against a wrong read:
//                   the right read worth a lot, SWING AWAY clearly between the two
//   the stocks      a player who spends MAX EFFORT and POWER against one who never does: spending must pay, a little
//   the skill       a sharp CPU (0.95) against a careless one (0.2): the better reader wins more, not always
//   fairness        a bat-heavy build against an arm-heavy one (the same grades in all), both seats: 45-55%
import { simGame } from '../../src/lib/sixty/engine.js'
import { CELLS } from '../../src/lib/sixty/tune.js'
import { targetAt, lookAt } from '../../src/lib/sixty/resolve.js'
import { arsenalFor, handOf } from '../../src/lib/sixty/rules.js'
import { cpuPitch as cpuP, cpuBat as cpuB } from '../../src/lib/sixty/cpu.js'

const args = process.argv.slice(2)
const QUICK = args.includes('--quick')
const N = Number(args.find(a => a.startsWith('--n='))?.slice(4)) || (QUICK ? 1200 : 3000)
let fails = 0
const ok = (c, label, info = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${label}${info ? `  ${info}` : ''}`); if (!c) fails++ }
const pct = x => `${(x * 100).toFixed(1)}%`
export const card = (v = 6, o = {}) => ({
  name: 'Guest', bats: 'R', throws: 'R',
  bat: { contact: v, power: v, eye: v, avoidK: v, speed: v, baserunning: v, fielding: v, arm: v, clutch: v, ...(o.bat ?? {}) },
  pit: { velocity: v, fastball: v, slider: v, curveball: null, changeup: v, cutter: null, control: v, stamina: v, composure: v, ...(o.pit ?? {}) },
})
const split = (bv, pv) => { const c = card(bv); c.pit = { ...card(pv).pit }; return c }
const wOBA = b => (0.69 * b.bb + 0.89 * (b.h - b.b2 - b.b3 - b.hr) + 1.27 * b.b2 + 1.62 * b.b3 + 2.1 * b.hr) / Math.max(1, b.pa)
const add = (x, b) => { for (const k of Object.keys(b)) x[k] = (x[k] ?? 0) + b[k]; return x }

// many games: seat 0's batting line, the length, the wins
function run(n, o = {}) {
  const bat = [{}, {}], mins = [], turns = { n: 0, pa: 0 }
  let w0 = 0, dec = 0, extras = 0, capped = 0, halves = 0, runs = 0
  for (let g = 0; g < n; g++) {
    const flip = o.flip && g % 2 === 1
    const cards = o.cards ? o.cards(g) : [card(), card()]
    const { state: s, log } = simGame({ cards: flip ? [cards[1], cards[0]] : cards, seed: `${o.tag ?? 'g'}${g}`, bots: flip ? [o.bots?.[1] ?? {}, o.bots?.[0] ?? {}] : o.bots ?? [{}, {}], skill: flip ? [...(o.skill ?? [0.8, 0.8])].reverse() : o.skill ?? [0.8, 0.8], log: true })
    const me = flip ? 1 : 0
    add(bat[0], s.box.bat[me]); add(bat[1], s.box.bat[1 - me])
    mins.push(s.ms / 60000)
    turns.n += log.length; turns.pa += s.box.bat[0].pa + s.box.bat[1].pa
    if (s.winner != null) { dec++; if (s.winner === me) w0++ }
    if (s.inning > 3) extras++
    if (s.ended === 'cap') capped++
    runs += s.score[0] + s.score[1]; halves += s.line[0].length + s.line[1].length - (s.half === 0 && s.ended !== 'walkoff' ? 1 : 0)
  }
  mins.sort((a, b) => a - b)
  const q = p => mins[Math.min(mins.length - 1, Math.floor(p * mins.length))]
  return { bat, win: w0 / Math.max(1, dec), med: q(0.5), p90: q(0.9), p99: q(0.99), max: mins[mins.length - 1], perPa: turns.n / turns.pa, extras: extras / n, capped: capped / n, rph: runs / halves }
}

console.log(`── the MLB bands and the length (B against B, ${N} games)`)
const B = run(N, { tag: 'mlb' })
{
  const x = add(add({}, B.bat[0]), B.bat[1])
  const sl = QUICK ? 1 : 0
  const band = (v, lo, hi, label, f = pct, slack = 0) => ok(v >= lo - slack * sl && v <= hi + slack * sl, `${label} ${f(v)}`, `band ${f(lo)} to ${f(hi)}`)
  band(x.k / x.pa, 0.21, 0.24, 'K%', pct, 0.006)
  band(x.bb / x.pa, 0.08, 0.09, 'BB%', pct, 0.006)
  band(x.hr / x.pa, 0.03, 0.04, 'HR%', pct, 0.004)
  band((x.h - x.hr) / Math.max(1, x.ab - x.k - x.hr), 0.28, 0.3, 'BABIP', v => v.toFixed(3), 0.01)
  band(B.rph, 0.4, 0.65, 'runs a half', v => v.toFixed(2))
  console.log(`     wOBA ${wOBA(x).toFixed(3)}  AVG ${(x.h / x.ab).toFixed(3)}  SB ${x.sb} CS ${x.cs}`)
  ok(B.perPa >= 1.7 && B.perPa <= 2.4, `picks a plate appearance ${B.perPa.toFixed(2)}`, 'target about 2')
  // (12-16: the shorter reveal beats took the median from 6.8 to about 5.8; the band follows them)
  ok(B.med >= 5.5 && B.med <= 7, `a game's median ${B.med.toFixed(1)} min`, `p90 ${B.p90.toFixed(1)}, p99 ${B.p99.toFixed(1)}, longest ${B.max.toFixed(1)}; extras ${pct(B.extras)}, ended by the clock ${pct(B.capped)}`)
  ok(B.max <= 10, `never over 10 minutes (longest ${B.max.toFixed(1)})`)
}

console.log(`\n── the guess (seat 0's hitters, every pick a swing; ${N} games each)`)
{
  // the right read: the pitch he's throwing, and the cell nearest where he's aiming; wrong: another pitch, the far cell
  const near = (s, pc) => { const t = targetAt(pc.cell, handOf(s)); return CELLS.slice().sort((a, b) => Math.hypot(lookAt(a).x - t.x, lookAt(a).y - t.y) - Math.hypot(lookAt(b).x - t.x, lookAt(b).y - t.y)) }
  const right = { bat: (s, r, o, pc) => ({ swing: 'guess', sit: pc.pitch, look: near(s, pc)[0], power: false }) }
  const away = { bat: () => ({ swing: 'away', power: false }) }
  const wrong = { bat: (s, r, o, pc) => { const ks = arsenalFor(s).keys.filter(k => k !== pc.pitch); return { swing: 'guess', sit: ks[Math.floor(r() * ks.length)] ?? pc.pitch, look: near(s, pc)[8], power: false } } }
  const typeOnly = { bat: (s, r, o, pc) => ({ swing: 'guess', sit: pc.pitch, look: near(s, pc)[8], power: false }) }
  const nextDoor = { bat: (s, r, o, pc) => ({ swing: 'guess', sit: pc.pitch, look: near(s, pc)[1], power: false }) }
  const n = Math.round(N / 2)
  const W = {}
  for (const [k, b] of Object.entries({ right, nextDoor, typeOnly, away, wrong })) { const x = run(n, { tag: `gs${k}`, bots: [b, {}] }); W[k] = { w: wOBA(x.bat[0]), k: x.bat[0].k / x.bat[0].pa, win: x.win } }
  for (const [k, v] of Object.entries(W)) console.log(`     ${k.padEnd(9)} wOBA ${v.w.toFixed(3)}  K% ${pct(v.k)}  wins ${pct(v.win)}`)
  ok(W.right.w - W.away.w >= 0.15, `a right read is worth a lot: +${(W.right.w - W.away.w).toFixed(3)} wOBA over SWING AWAY`)
  ok(W.away.w - W.wrong.w >= 0.06, `SWING AWAY beats a wrong read: +${(W.away.w - W.wrong.w).toFixed(3)}`)
  ok(W.nextDoor.w > W.away.w && W.nextDoor.w < W.right.w, `the right pitch, a spot off, sits between (${W.nextDoor.w.toFixed(3)}); the right pitch in the far corner ${W.typeOnly.w.toFixed(3)}`)
}

console.log(`\n── the stocks (${N} games, both seats)`)
{
  const never = { pitch: (s, r, o) => ({ ...cpuP(s, r, o), max: false }), bat: (s, r, o) => ({ ...cpuB(s, r, o), power: false }) }
  const x = run(N, { tag: 'stk', bots: [{}, never], flip: true })
  ok(x.win > 0.5 && x.win < 0.62, `spending MAX EFFORT and POWER pays a little: ${pct(x.win)} against a player who never does`)
}

console.log(`\n── skill (${N} games, both seats)`)
{
  const x = run(N, { tag: 'skl', skill: [0.95, 0.2], flip: true })
  ok(x.win > 0.55 && x.win < 0.8, `a sharp reader against a careless one wins ${pct(x.win)}`)
}

console.log(`\n── fairness (${N} games each, both seats)`)
{
  const a = run(N, { tag: 'f1', cards: () => [split(8, 4), split(4, 8)], flip: true })
  ok(a.win >= 0.45 && a.win <= 0.55, `bat A-/arm C+ against bat C+/arm A-: the bat-heavy card wins ${pct(a.win)}`)
  const b = run(N, { tag: 'f2', cards: () => [split(7, 5), split(5, 7)], flip: true })
  ok(b.win >= 0.45 && b.win <= 0.55, `bat B+/arm C against bat C/arm B+: the bat-heavy card wins ${pct(b.win)}`)
  const c = run(Math.round(N / 2), { tag: 'f3', cards: () => [card(7), card(4)], flip: true })
  ok(c.win > 0.6 && c.win < 0.92, `B+ build against C+ build: ${pct(c.win)} (strength shows, the game's still a game)`)
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'}`)
process.exit(fails ? 1 : 0)
