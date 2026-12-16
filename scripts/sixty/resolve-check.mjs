// SIXTY FEET resolve check (was engine-check): determinism (the same state, calls, swing and secret give the same
// result), legal states (the count, outs, bases, the extras runner, the walk-off, the wall-clock cap), fairness, every
// trait swept F to S moving its outcome the right way, MLB-like rates, the guess payoff, the match length, the seeded
// cards and the wire's validation.
//   bash scripts/franchise2/run.sh scripts/sixty/resolve-check.mjs [--quick]
// (bundled with esbuild: core.js reads the baseball rosters through extensionless imports)
import {
  simGame, newMatch, applyResult, playPitch, illegal, boxScore, capIfDue, forfeit, callWindow, batSeat, pitSeat,
  rollsFor, throwPitch, resolvePitch, legalPitCall, legalBatCall, swingEl, cpuPitch, cpuBat, cpuSwing, catcherSign,
  targetAt, arsenalOf5, basesAfter, idealEl,
} from '../../src/lib/sixty/engine.js'
import { botCards, cleanSixty, cardOf, legalSlotsOrdered, dealSpin, sixtySeed, sixtyKit, ovrOf } from '../../src/lib/sixty/core.js'
import { cleanClient, parse, resultWire, PROTO_V } from '../../src/lib/sixty/proto.js'
import { T, CELLS, CELL_X, CELL_Y, INNINGS, XTRA_TWO_FROM } from '../../src/lib/sixty/tune.js'
import { seeded } from '../../src/lib/rng.js'
import { inZone } from '../../src/lib/mg/baseballModel.js'

const QUICK = process.argv.includes('--quick')
const N = QUICK ? 600 : 3000            // games per sample
let fails = 0
const ok = (cond, label, info = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}${info ? `  ${info}` : ''}`); if (!cond) fails++ }
const pct = x => `${(x * 100).toFixed(1)}%`

// a card with every grade v (the pitcher throws FB, SL, CH), with overrides
const card = (v = 6, o = {}) => ({
  name: o.name ?? 'Guest', bats: o.bats ?? 'R', throws: o.throws ?? 'R',
  bat: { contact: v, power: v, eye: v, avoidK: v, speed: v, baserunning: v, fielding: v, arm: v, clutch: v, ...(o.bat ?? {}) },
  pit: { velocity: v, fastball: v, slider: v, curveball: null, changeup: v, cutter: null, control: v, stamina: v, composure: v, ...(o.pit ?? {}) },
})

// ── stats over many games, split by batting seat ──
function stats(cardsOf, n, o = {}) {
  const st = [0, 1].map(() => ({ pa: 0, ab: 0, h: 0, b2: 0, b3: 0, hr: 0, bb: 0, k: 0, sf: 0, runs: 0, sb: 0, cs: 0, wins: 0, halves: 0, levPa: 0, levW: 0, on2: 0, on2in: 0, prPa: 0, prBB: 0, rispPa: 0, rispW: 0, lateW: 0, latePa: 0 }))
  let ties = 0, caps = 0, ms = [], regMs = [], homeWins = 0, extras = 0, pitches = 0, bad = []
  for (let g = 0; g < n; g++) {
    const seed = `${o.tag ?? 'g'}${g}`
    const cards = cardsOf(g)
    const { state: s } = simGame({
      cards, seed, home: o.home, bots: o.bots, swingSd: o.swingSd,
      onPitch: (b, res, a) => {
        const P = illegal(a)
        if (P.length && bad.length < 5) bad.push(`${seed}#${a.pn}: ${P.join(', ')}`)
        const B = batSeat(b), x = st[B]
        // the man on second on a single: does he score (his Baserunning, against the defence's Arm)?
        if (res.kind === 'play' && res.play.kind === '1B' && b.bases[1] && b.outs + res.play.outs < 3) { x.on2++; if (res.play.runs - (b.bases[2] ? 1 : 0) > 0) x.on2in++ }
        if (a.pa === b.pa && a.phase === 'play') return
        const w = paValue(res, b)
        if (w == null) return
        const lev = b.bases[1] || b.bases[2] || (b.inning >= 2 && Math.abs(b.score[0] - b.score[1]) <= 1)
        if (lev) { x.levPa++; x.levW += w }
        if (b.bases[1] || b.bases[2]) { x.rispPa++; x.rispW += w }
        if (b.bases[1] || b.bases[2] || b.inning > INNINGS) { x.prPa++; if (res.kind === 'ball' || res.kind === 'ibb') x.prBB++ }
        if (b.pitches[pitSeat(b)] >= 22) { x.latePa++; x.lateW += w }
      },
    })
    for (const seat of [0, 1]) {
      const b = s.box.bat[seat], x = st[seat]
      x.pa += b.pa; x.ab += b.ab; x.h += b.h; x.b2 += b.b2; x.b3 += b.b3; x.hr += b.hr; x.bb += b.bb; x.k += b.k; x.sb += b.sb; x.cs += b.cs
      x.runs += s.score[seat]; x.halves += s.line[seat].length - (seat === s.home && s.half === 0 && s.ended !== 'walkoff' ? 1 : 0)
    }
    if (s.winner == null) ties++; else st[s.winner].wins++
    if (s.winner === s.home) homeWins++
    if (s.ended === 'cap') caps++
    if (s.inning > INNINGS) extras++
    ms.push(s.ms / 60000); if (s.inning <= INNINGS) regMs.push(s.ms / 60000)
    pitches += s.pn
  }
  const all = st.reduce((a, x) => { for (const k in x) a[k] = (a[k] ?? 0) + x[k]; return a }, {})
  return { st, all, ties, caps, ms, regMs, homeWins, extras, pitches, n, bad }
}
// a plate appearance's wOBA weight, from the pitch that ended it
function paValue(res, before) {
  if (res.kind === 'ibb') return 0.69
  if (res.kind === 'ball') return before.count.b === 3 ? 0.69 : null
  if (res.kind === 'strike' || res.kind === 'whiff') return before.count.s === 2 ? 0 : null
  if (res.kind === 'play') return ({ '1B': 0.89, '2B': 1.27, '3B': 1.62, HR: 2.1 })[res.play.kind] ?? 0
  return null
}
const rates = x => ({
  K: x.k / x.pa, BB: x.bb / x.pa, HR: x.hr / x.pa, AVG: x.h / x.ab,
  BABIP: (x.h - x.hr) / Math.max(1, x.ab - x.k - x.hr), RH: x.runs / Math.max(1, x.halves),
  wOBA: (0.69 * x.bb + 0.89 * (x.h - x.b2 - x.b3 - x.hr) + 1.27 * x.b2 + 1.62 * x.b3 + 2.1 * x.hr) / x.pa,
  SBp: x.sb / Math.max(1, x.sb + x.cs),
})
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(p * (b.length - 1))] }
const mean = a => a.reduce((x, y) => x + y, 0) / a.length

// ════ 1. Determinism ═════════════════════════════════════════════════════════
console.log('\n── determinism')
{
  const a = simGame({ cards: [card(6), card(7)], seed: 'det1', log: true })
  const b = simGame({ cards: [card(6), card(7)], seed: 'det1', log: true })
  ok(JSON.stringify(a) === JSON.stringify(b), 'same seed + inputs → the same game, pitch for pitch', `${a.log.length} pitches`)
  const c = simGame({ cards: [card(6), card(7)], seed: 'det1', secret: 'other', log: true })
  ok(JSON.stringify(a.state) !== JSON.stringify(c.state), 'a different room secret → a different game')
  // replay: the same calls and swings through playPitch, from a JSON round trip of the state each pitch (as the room
  // saves and wakes), give the same game
  let s = newMatch({ seed: 'det1', cards: [card(6), card(7)] })
  for (const res of a.log) {
    s = JSON.parse(JSON.stringify(s))
    s = playPitch(s, res.reveal.pit, res.reveal.bat, () => (res.el == null ? null : { el: res.el }), 'det1:secret').state
    s = capIfDue(s, s.ms)
  }
  ok(JSON.stringify(s) === JSON.stringify(a.state), 'a saved-and-woken replay of the calls and swings → the same final state')
  // the two streams for a pitch are independent of each other and stable
  const r1 = rollsFor('x', 5), r2 = rollsFor('x', 5)
  ok(r1.pitch() === r2.pitch() && r1.play() === r2.play(), 'rollsFor(secret, pn) is stable')
}

// ════ 2. Legal states ════════════════════════════════════════════════════════
console.log('\n── legal states')
const base = stats(() => [card(6), card(6)], N, { tag: 'b' })
ok(base.bad.length === 0, 'no illegal state after any pitch', base.bad.slice(0, 3).join(' | '))
{
  // extras: the automatic runner on second; from the 5th, on first and second
  let seen3 = 0, seen5 = 0, wrong = 0, walkoffs = 0, bottomSkipped = 0, finals = 0
  for (let g = 0; g < N; g++) {
    const { state: s } = simGame({ cards: [card(6), card(6)], seed: `x${g}`, capMs: Infinity, hardMs: Infinity, onPitch: (b) => {
      if (b.halfPn === b.pn && b.inning > INNINGS && b.outs === 0 && b.count.b === 0 && b.count.s === 0) {
        const want = b.inning >= XTRA_TWO_FROM ? [true, true, false] : [false, true, false]
        if (b.inning === 3) seen3++
        if (b.inning >= XTRA_TWO_FROM) seen5++
        if (JSON.stringify(b.bases) !== JSON.stringify(want)) wrong++
      }
    } })
    if (s.ended === 'walkoff') { walkoffs++; if (!(s.half === 1 && s.inning >= INNINGS && s.score[s.home] > s.score[1 - s.home])) wrong++ }
    if (s.ended === 'final') { finals++; if (s.half === 0 && s.score[s.home] > s.score[1 - s.home]) bottomSkipped++ }
  }
  ok(wrong === 0 && seen3 > 0 && seen5 > 0, 'extras start with the runner on second (first and second from the 5th)', `${seen3} 3rd-inning starts, ${seen5} from the 5th`)
  ok(walkoffs > 0 && bottomSkipped > 0, 'walk-offs end it at once; the bottom half is skipped when home leads', `${walkoffs} walk-offs, ${bottomSkipped} skipped bottoms of ${finals} finals`)
}
{
  // counts: a walk on ball four, a strikeout on strike three, a foul with two strikes stays at two
  let s = newMatch({ seed: 'cnt', cards: [card(), card()], home: 1 })
  const R = (kind, extra = {}) => ({ pn: s.pn + 1, kind, effort: 'normal', pitch: { type: 'FB', mph: 94, to: { x: 0, y: 0.8 } }, ms: 0, ...extra })
  for (let i = 0; i < 4; i++) s = applyResult(s, R('ball'))
  ok(s.bases[0] && s.box.bat[0].bb === 1 && s.count.b === 0, 'four balls: a walk')
  s = applyResult(s, R('strike')); s = applyResult(s, R('whiff')); s = applyResult(s, R('foul')); s = applyResult(s, R('foul'))
  ok(s.count.s === 2, 'a foul with two strikes stays at two')
  s = applyResult(s, R('strike'))
  ok(s.outs === 1 && s.box.bat[0].k === 1 && s.count.s === 0, 'strike three: an out and a strikeout')
  // a steal: caught for the third out ends the half; a strike-'em-out, throw-'em-out
  s = { ...s, outs: 1, bases: [true, false, false], count: { b: 0, s: 2 } }
  s = applyResult(s, R('whiff', { steal: { from: 0, safe: false, double: false, hitAndRun: false } }))
  ok(s.half === 1 && s.outs === 0 && s.box.bat[0].k === 2 && s.box.bat[0].cs === 1, "strike three and caught stealing: two outs, the side's retired")
  // forfeit and walkout
  const f = forfeit(newMatch({ seed: 'f', cards: [card(), card()] }), 0)
  ok(f.phase === 'over' && f.ended === 'forfeit' && f.winner === 1, 'a forfeit: the other seat wins')
  const wo = forfeit(newMatch({ seed: 'f', cards: [card(), card()] }), 0, 'walkout')
  ok(wo.ended === 'walkout' && wo.winner === null, 'a walkout: no winner')
  // the cap: due at the next fresh inning; at once past the hard wall
  let c = newMatch({ seed: 'cap', cards: [card(), card()], home: 1 })
  c = { ...c, inning: 3, half: 0, outs: 0, halfPn: 10, pn: 10, hits: [3, 2] }
  const c1 = capIfDue(c, T.CAP)
  ok(c1.ended === 'cap' && c1.winner === 0, 'past the cap at a fresh inning: decided on hits')
  const c2 = capIfDue({ ...c, pn: 12 }, T.CAP)
  ok(c2.phase === 'play', 'past the cap mid-inning: the inning goes on')
  const c3 = capIfDue({ ...c, pn: 12, hits: [2, 2], box: { ...c.box, bat: [{ ...c.box.bat[0], k: 3 }, { ...c.box.bat[1], k: 3 }] } }, T.CAP_HARD)
  ok(c3.ended === 'cap' && c3.winner === null, 'past the hard wall, level on runs, hits and strikeouts: a tie')
  // runners after a ball in play mirror baseballModel settle's calls
  const B = (on, kind, runs, outs = 0, outs0 = 0) => basesAfter(on, { kind, runs, outs }, outs0).map(Number).join('')
  ok(B([1, 0, 0], '1B', 0) === '110' && B([0, 1, 0], '1B', 1) === '100' && B([1, 1, 1], '2B', 2) === '011' && B([1, 0, 1], 'DP', 1, 2) === '000' && B([1, 1, 1], 'FC', 0, 1) === '111' && B([0, 1, 1], 'GO', 1, 1) === '001' && B([0, 1, 1], 'GO', 0, 1) === '011' && B([0, 0, 1], 'SF', 1, 1) === '000',
    'the runners after a single, a double, a double play, a force at home, a grounder and a sac fly')
}

// ════ 3. MLB-like rates (equal B builds, the mixed-strategy bots) ═══════════
console.log('\n── rates: B against B (bands from the spec)')
const R = rates(base.all)
// (the spec's bands; --quick's smaller sample gets a little slack)
const slack = QUICK ? 1 : 0
const band = (v, lo, hi, label, f = pct, sl = 0) => ok(v >= lo - sl * slack && v <= hi + sl * slack, `${label} ${f(v)}`, `band ${f(lo)} to ${f(hi)}`)
band(R.K, 0.21, 0.24, 'K%', pct, 0.006)
band(R.BB, 0.08, 0.09, 'BB%', pct, 0.006)
band(R.HR, 0.03, 0.04, 'HR%', pct, 0.004)
band(R.BABIP, 0.28, 0.3, 'BABIP', v => v.toFixed(3), 0.01)
band(R.RH, 0.4, 0.65, 'runs a half (about 0.5)', v => v.toFixed(2))
console.log(`     AVG ${R.AVG.toFixed(3)}  wOBA ${R.wOBA.toFixed(3)}  SB% ${pct(R.SBp)} (${base.all.sb + base.all.cs} attempts in ${N} games)  P/PA ${(base.pitches / base.all.pa).toFixed(2)}`)

// ════ 4. Fairness ════════════════════════════════════════════════════════════
console.log('\n── fairness')
{
  const w0 = base.st[0].wins / N
  ok(Math.abs(w0 - 0.5) < (QUICK ? 0.06 : 0.025), `equal builds: seat 0 wins ${pct(w0)}`, `ties ${base.ties}`)
  ok(base.homeWins / N > (QUICK ? 0.44 : 0.46) && base.homeWins / N < 0.56, `home wins ${pct(base.homeWins / N)} (batting last is the only edge: no crowd in a duel)`)
  const pa0 = base.st[0].pa, pa1 = base.st[1].pa
  ok(Math.abs(pa0 - pa1) / (pa0 + pa1) < 0.02, 'each seat bats about as often (roles swap each half)', `${pa0} / ${pa1} PAs`)
  // the same two real-roster builds, seats swapped: the stronger card wins about as often from either seat
  let aWin = 0, games = 0
  for (let g = 0; g < (QUICK ? 150 : 600); g++) {
    const A = cardOf(cleanSixty(botCards(`fair${g}`, 'a', 0.6), `fair${g}`, 'a'))
    const Bc = cardOf(cleanSixty(botCards(`fair${g}`, 'b', 0.6), `fair${g}`, 'b'))
    for (const flip of [false, true]) {
      const { state: s } = simGame({ cards: flip ? [Bc, A] : [A, Bc], seed: `fair${g}:${flip}` })
      if (s.winner != null) { games++; if (s.winner === (flip ? 1 : 0)) aWin++ }
    }
  }
  ok(Math.abs(aWin / games - 0.5) < (QUICK ? 0.06 : 0.035), `real-roster builds, every pair played from both seats: A wins ${pct(aWin / games)}`)
}

// ════ 5. Every rating moves its outcome the right way ══════════════════════
console.log('\n── ratings (seat 0 low vs high on one trait; the rest B)')
{
  const LO = 1, HI = 10, n = QUICK ? 800 : 3000
  // f: the stat (bigger means the trait is doing its job), from seat 0's own batting (bat) or the hitters facing him (pit)
  const cases = [
    ['bat', 'contact', x => -rates(x.st[0]).K, 'K% down'],
    ['bat', 'contact', x => rates(x.st[0]).AVG, 'AVG up'],
    ['bat', 'power', x => rates(x.st[0]).HR, 'HR% up'],
    ['bat', 'eye', x => rates(x.st[0]).BB, 'BB% up'],
    ['bat', 'avoidK', x => -rates(x.st[0]).K, 'K% down'],
    ['bat', 'speed', x => rates(x.st[0]).SBp, 'SB% up'],
    ['bat', 'baserunning', x => rates(x.st[0]).SBp, 'SB% up'],
    ['bat', 'baserunning', x => x.st[0].on2in / x.st[0].on2, 'scores from second on a single more'],
    ['bat', 'arm', x => -(x.st[1].on2in / x.st[1].on2), 'holds the runner on second on a single more'],
    ['bat', 'fielding', x => -rates(x.st[1]).BABIP, "opponent's BABIP down"],
    ['bat', 'arm', x => -rates(x.st[1]).SBp, "opponent's SB% down"],
    ['bat', 'clutch', x => x.st[0].levW / x.st[0].levPa, 'wOBA in leverage up'],
    ['pit', 'velocity', x => rates(x.st[1]).K, "hitters' K% up"],
    ['pit', 'fastball', x => -rates(x.st[1]).wOBA, "hitters' wOBA down"],
    ['pit', 'slider', x => -rates(x.st[1]).wOBA, "hitters' wOBA down"],
    ['pit', 'curveball', x => -rates(x.st[1]).wOBA, "hitters' wOBA down"],
    ['pit', 'changeup', x => -rates(x.st[1]).wOBA, "hitters' wOBA down"],
    ['pit', 'cutter', x => -rates(x.st[1]).wOBA, "hitters' wOBA down"],
    ['pit', 'control', x => -rates(x.st[1]).BB, "hitters' BB% down"],
    ['pit', 'stamina', x => -(x.st[1].lateW / x.st[1].latePa), "hitters' wOBA late in his outing down"],
    ['pit', 'composure', x => -(x.st[1].prBB / x.st[1].prPa), "hitters' walks under pressure (runners in scoring position, extras) down"],
  ]
  for (const [side, t, f, what] of cases) {
    const mk = v => card(6, { [side]: { [t]: v } })
    const lo = stats(() => [mk(LO), card(6)], n, { tag: `${t}L` }), hi = stats(() => [mk(HI), card(6)], n, { tag: `${t}H` })
    const a = f(lo), b = f(hi)
    const wl = lo.st[0].wins / n, wh = hi.st[0].wins / n
    ok(b > a, `${side} ${t.padEnd(11)} ${what}`, `${Math.abs(a).toFixed(3)} → ${Math.abs(b).toFixed(3)}   seat 0 wins ${pct(wl)} → ${pct(wh)}`)
  }
  // everything at once: an S build against an F build, and a B build against a C build
  const sF = stats(() => [card(11), card(1)], n, { tag: 'SF' }), bc = stats(() => [card(7), card(4)], n, { tag: 'BC' })
  ok(sF.st[0].wins / n > 0.9, `S build vs F build: ${pct(sF.st[0].wins / n)}`)
  ok(bc.st[0].wins / n > 0.6 && bc.st[0].wins / n < 0.9, `B+ build vs C+ build: ${pct(bc.st[0].wins / n)} (strength shows, the game's still a game)`)
  // (information for the balance work: a bat-heavy player against an arm-heavy one, the same grades in all)
  const split = (bv, pv) => ({ ...card(bv), pit: card(pv).pit })
  const bp = stats(() => [split(8, 4), split(4, 8)], n, { tag: 'BP' })
  console.log(`     info: bat A-/arm C+ against bat C+/arm A-: the bat-heavy card wins ${pct(bp.st[0].wins / n)}`)
}

// ════ 6. The guess is the headline skill ═══════════════════════════════════
console.log('\n── the guess')
{
  const n = QUICK ? 800 : 3000
  // an oracle hitter: he always sits on the right pitch and looks in the right cell (the pitcher's target)
  const cellOf = (pc, s) => {
    const a = targetAt(pc.target, 1)
    let best = 'c4', d = 9
    for (const [i, c] of CELLS.entries()) { const e = Math.hypot(CELL_X[i % 3] - a.x, CELL_Y[Math.floor(i / 3)] - a.y); if (e < d) { d = e; best = c } }
    return best
  }
  let lastPc = null
  const spyPitch = (s, r) => (lastPc = cpuPitch(s, r))
  const oracleBat = (s, r) => { const b = cpuBat(s, r); return { ...b, sit: lastPc.type, look: cellOf(lastPc, s) } }
  const wrongBat = (s, r) => {
    const b = cpuBat(s, r), A = arsenalOf5(s.cards[pitSeat(s)].pit, s.cards[pitSeat(s)].throws)
    const right = cellOf(lastPc, s), ri = CELLS.indexOf(right)
    const far = CELLS[8 - ri] === right ? 'c0' : CELLS[8 - ri]
    return { ...b, sit: A.keys.find(k => k !== lastPc.type) ?? 'ANY', look: far }
  }
  const bots = bat => [{ bat }, { pitch: spyPitch }]
  const plain = stats(() => [card(6), card(6)], n, { tag: 'gs', bots: [{}, { pitch: spyPitch }] })
  const orc = stats(() => [card(6), card(6)], n, { tag: 'gs', bots: bots(oracleBat) })
  const wrongSharp = stats(() => [card(6), card(6)], n, { tag: 'gs', bots: bots(wrongBat), swingSd: [0, 45] })
  const orcSlow = stats(() => [card(6), card(6)], n, { tag: 'gs', bots: bots(oracleBat), swingSd: [70, 45] })
  const wP = rates(plain.st[0]).wOBA, wO = rates(orc.st[0]).wOBA, wWS = rates(wrongSharp.st[0]).wOBA, wOS = rates(orcSlow.st[0]).wOBA
  ok(wO - wP > 0.12 && wO - wP < 0.3, `a right guess (pitch and cell) every pitch: wOBA ${wP.toFixed(3)} → ${wO.toFixed(3)} (+${(wO - wP).toFixed(3)}, spec: about +0.200)`)
  ok(wOS > wWS, `timing alone can't beat the guess: perfect timing, wrong guess ${wWS.toFixed(3)} < right guess, loose timing (±70 ms) ${wOS.toFixed(3)}`)
}

// ════ 7. Match length (the timing constants, a 2.5 s average call) ═════════
console.log('\n── match length')
{
  const all = base.ms, reg = base.regMs
  console.log(`     regulation: median ${q(reg, 0.5).toFixed(1)} min, p90 ${q(reg, 0.9).toFixed(1)}; every game: mean ${mean(all).toFixed(1)}, median ${q(all, 0.5).toFixed(1)}, p90 ${q(all, 0.9).toFixed(1)}, p99 ${q(all, 0.99).toFixed(1)}`)
  console.log(`     extra innings ${pct(base.extras / N)}, ended by the wall clock ${pct(base.caps / N)}, ties ${pct(base.ties / N)}, pitches a game ${(base.pitches / N).toFixed(0)}`)
  ok(q(reg, 0.5) >= 4 && q(reg, 0.5) <= 7, 'a regulation game runs 4 to 7 minutes (median)')
  ok(q(all, 0.5) >= 4 && q(all, 0.5) <= 7.5, 'every game, extras included: median under 7.5 minutes')
  ok(base.ties / N < 0.01, 'ties (level on runs, hits and strikeouts at the wall) under 1%')
}

// ════ 8. Seeded cards ═══════════════════════════════════════════════════════
console.log('\n── seeded cards (core.js)')
{
  let allLegal = true, pitchOk = true, forgedOut = true, forgedPitch = true, reused = true, respin = true
  for (let g = 0; g < (QUICK ? 40 : 200); g++) {
    const code = `C${g}`, vid = `v${g}`
    const cards = botCards(code, vid, 0.7)
    for (const side of ['bat', 'pit']) {
      const L = legalSlotsOrdered({ seed: sixtySeed(code, vid, side), side, sent: cards[side] })
      if (L.size !== Object.keys(cards[side]).length) allLegal = false
    }
    // every pitch chip is a pitcher who throws it
    for (const t of ['slider', 'curveball', 'changeup', 'cutter']) {
      const c = cards.pit[t]
      if (c) { const p = sixtyKit('pit').pool.find(x => x.name === c.qbFull); if (p?.attrs?.[t] == null) pitchOk = false }
    }
    // a forged star: plays as a free agent; a forged pitch: dropped
    const forged = JSON.parse(JSON.stringify(cards))
    const star = sixtyKit('bat').pool.find(p => p.name !== forged.bat.power?.qbFull && p.attrs.power >= 10)
    forged.bat.power = { ...forged.bat.power, qbFull: star.name, team: star.team }
    const pitT = ['slider', 'curveball', 'changeup', 'cutter'].find(t => forged.pit[t])
    const ace = sixtyKit('pit').pool.find(p => p.attrs[pitT] >= 10 && p.name !== forged.pit[pitT].qbFull)
    if (pitT && ace) forged.pit[pitT] = { ...forged.pit[pitT], qbFull: ace.name, team: ace.team }
    const clean = cleanSixty(forged, code, vid)
    if (clean.bat.power.qbFull !== 'Free agent' || clean.bat.power.val !== 3) forgedOut = false
    if (pitT && ace && clean.pit[pitT] !== null) forgedPitch = false
    // two chips on one spin: the second is dropped
    const twice = JSON.parse(JSON.stringify(cards)), ks = Object.keys(twice.bat)
    twice.bat[ks[1]].spin = { ...twice.bat[ks[0]].spin }
    if (legalSlotsOrdered({ seed: sixtySeed(code, vid, 'bat'), side: 'bat', sent: twice.bat }).size >= ks.length) reused = false
    // a player respin on the last spin, played honestly, is legal
    const seed = sixtySeed(code, vid, 'bat'), last = Object.entries(cards.bat).sort((a, b) => b[1].spin.i - a[1].spin.i)[0]
    const open = [last[0]], deal = dealSpin({ seed, side: 'bat', i: last[1].spin.i, open, how: 'pr', d: 1 })
    if (deal) {
      const rp = JSON.parse(JSON.stringify(cards)); rp.bat[last[0]] = { type: last[0], qbFull: deal.player.name, team: deal.player.team, spin: { i: last[1].spin.i, how: 'pr', d: 1 } }
      if (!legalSlotsOrdered({ seed, side: 'bat', sent: rp.bat }).has(last[0])) respin = false
    }
  }
  ok(allLegal, "a bot's cards, dealt from its seeded spins, are legal slot for slot (the worker's replay agrees)")
  ok(pitchOk, 'a pitch slot only ever deals a pitcher who throws that pitch')
  ok(forgedOut, 'a forged chip plays as a free agent (C, 3)')
  ok(forgedPitch, 'a forged pitch is dropped (he does not throw it)')
  ok(reused, 'two chips on one spin: only one counts')
  ok(respin, 'an honest player respin is legal')
  const c = cardOf(cleanSixty(botCards('o', 'v'), 'o', 'v'), 'Guest')
  const A = arsenalOf5(c.pit, c.throws)
  ok(A.keys[0] === 'FB' && A.keys.length >= 2 && Number.isFinite(ovrOf(cleanSixty(botCards('o', 'v'), 'o', 'v'), 'bat')), `a card's arsenal: ${A.keys.join(' ')}; every pitcher throws a fastball and a second pitch`)
  const none = arsenalOf5({ velocity: 6, fastball: 6, slider: null, curveball: null, changeup: null, cutter: null, control: 6, stamina: 6, composure: 6 })
  ok(none.keys.join() === 'FB,CH' && none.CH.showMe && none.CH.grade === 2, 'no secondary pitch: a show-me changeup at C−')
  const five = arsenalOf5({ velocity: 6, fastball: 6, slider: 6, curveball: 6, changeup: 6, cutter: 6, control: 6, stamina: 6, composure: 6 })
  ok(five.FB.mph > five.CT.mph && five.CT.mph > five.SL.mph && five.SL.mph > five.CH.mph && five.CH.mph > five.CB.mph, 'five pitches, five speeds: FB > CT > SL > CH > CB')
}

// ════ 9. The wire and the lag check ═════════════════════════════════════════
console.log('\n── proto and the lag check')
{
  const r = seeded('fuzz')
  let threw = 0, leaked = 0
  const junk = () => { const v = r(); return v < 0.2 ? null : v < 0.4 ? r() * 1e9 - 5e8 : v < 0.6 ? 'x'.repeat(Math.floor(r() * 200)) : v < 0.8 ? { a: [1, 2] } : [r()] }
  for (let i = 0; i < 20000; i++) {
    const t = ['hello', 'card', 'call', 'swing', 'ping', 'spr', 'emote', 'chat', 'again', 'quit', 'watch', 'nope'][i % 12]
    const m = { t, vid: junk(), key: junk(), pn: junk(), el: junk(), pit: junk(), bat: junk(), side: junk(), build: junk(), c: junk(), e: junk(), q: junk() }
    try { const c = cleanClient(m); if (c && c.t === 'swing' && (!Number.isFinite(c.el) || c.el < -5000 || c.el > 10000)) leaked++ } catch { threw++ }
  }
  ok(threw === 0 && leaked === 0, 'cleanClient: 20000 junk messages, nothing throws, nothing out of range gets through')
  ok(parse('{"t":"swing","pn":3,"el":812.5}')?.t === 'swing' && parse('nope') === null && parse('x'.repeat(9000)) === null, 'parse: JSON with a type, nothing else')
  const call = cleanClient({ t: 'call', pn: 4, pit: { type: 'SL', target: 'down', effort: 'max', release: 'perfect' } })
  ok(call?.pit?.type === 'SL' && call.pit.target === 'down' && call.pit.effort === 'max', 'a pitcher call comes through clean')
  const bcall = cleanClient({ t: 'call', pn: 4, bat: { sit: 'CH', look: 'c6', swing: 'power', send: true } })
  ok(bcall?.bat?.sit === 'CH' && bcall.bat.look === 'c6' && bcall.bat.send, 'a batter call comes through clean')
  ok(PROTO_V >= 1, `PROTO_V ${PROTO_V}`)
  // resultWire never carries the roll stream or anything internal
  const { log } = simGame({ cards: [card(), card()], seed: 'wire', log: true })
  ok(log.every(res => { const w = JSON.stringify(resultWire(res)); return !w.includes('secret') && w.length < 1200 }), 'resultWire: small, and no secret in it')
  // the lag check: an honest device under 200 ms RTT is never replaced; an early claim gets the server's view
  let honestReplaced = 0, early = 0
  for (let i = 0; i < 5000; i++) {
    const rtt = 30 + r() * 170, jitter = (r() - 0.5) * 40, el = 600 + r() * 900, goAt = 1e6
    const recvAt = goAt + el + (rtt / 2) + Math.max(-rtt / 2 + 1, jitter / 2)
    if (swingEl({ el, recvAt, goAt, rtt, plateMs: 3000 }) !== el) honestReplaced++
    const lie = swingEl({ el: el - 250, recvAt: goAt + el + rtt / 2, goAt, rtt, plateMs: 3000 })
    if (lie !== el - 250) early++
  }
  ok(honestReplaced === 0, 'an honest press under 200 ms RTT (±20 ms jitter) is always trusted')
  ok(early === 5000, 'a press claimed 250 ms early is replaced by the server view')
  ok(swingEl({ el: 900, recvAt: 1e6 + 2000, goAt: 1e6, rtt: 100, plateMs: 1500 }) === null, 'a swing after the resolve deadline is a take')
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'}`)
process.exit(fails ? 1 : 0)
