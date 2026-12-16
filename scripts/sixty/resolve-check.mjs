// SIXTY FEET resolve check (RULES_V 2, the turn-based duel): determinism (the same state, picks and secret give the
// same result, and a booked game replays from its secret), legal states (the count, outs, bases, the extras runner, the
// walk-off, the wall-clock cap), the picks' legality (the stocks, the hold and the steal only with a runner who can go),
// the quick counts (a realistic spread, replayable, pushed by the cards), a pitch getting easier to hit as it's thrown
// again, the verdict words, every trait swept F to S moving its outcome the right way, and the wire.
//   bash scripts/franchise2/run.sh scripts/sixty/resolve-check.mjs [--quick]
// (the MLB bands, the guess payoff, the length and fairness are balance.mjs's)
import {
  simGame, newMatch, applyResult, playTurn, illegal, boxScore, capIfDue, forfeit, callWindow, batSeat, pitSeat, openPA,
  rollsFor, throwPitch, resolvePitch, legalPitCall, legalBatCall, cpuPitch, cpuBat, catcherSign, basesAfter, familiarity, VERDICTS, batRates, pitRates, fmt3,
} from '../../src/lib/sixty/engine.js'
import { cleanClient, parse, resultWire, PROTO_V, PROTO_MIN } from '../../src/lib/sixty/proto.js'
import { T, CELLS, BORDER, INNINGS, XTRA_TWO_FROM, STOCK, RULES_V } from '../../src/lib/sixty/tune.js'
import { seeded } from '../../src/lib/rng.js'

const QUICK = process.argv.includes('--quick')
const N = QUICK ? 600 : 2000
let fails = 0
const ok = (cond, label, info = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}${info ? `  ${info}` : ''}`); if (!cond) fails++ }
const pct = x => `${(x * 100).toFixed(1)}%`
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
      cards, seed, home: o.home, bots: o.bots, skill: o.skill,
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
        if (b.pitches[pitSeat(b)] >= 30) { x.latePa++; x.lateW += w }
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

// ════ 1. Determinism ═════════════════════════════════════════════════════════
console.log('── determinism')
{
  const a = simGame({ cards: [card(6), card(7)], seed: 'det1', log: true })
  const b = simGame({ cards: [card(6), card(7)], seed: 'det1', log: true })
  ok(JSON.stringify(a) === JSON.stringify(b), 'the same seed and picks → the same game, turn for turn', `${a.log.length} turns`)
  const c = simGame({ cards: [card(6), card(7)], seed: 'det1', secret: 'other', log: true })
  ok(JSON.stringify(a.state) !== JSON.stringify(c.state), 'a different room secret → a different game')
  // a booked game replays from its secret: the picks as `result` revealed them, through a JSON round trip each turn
  // (the room saves and wakes), give the same final state
  let s = newMatch({ seed: 'det1', cards: [card(6), card(7)] })
  for (const res of a.log) {
    s = JSON.parse(JSON.stringify(openPA(s, 'det1:secret')))
    s = playTurn(s, res.reveal.pit, res.reveal.bat, 'det1:secret').state
    s = capIfDue(s, s.ms)
  }
  ok(JSON.stringify(s) === JSON.stringify(a.state), 'replaying the revealed picks with the secret → the same final state')
  const r1 = rollsFor('x', 5), r2 = rollsFor('x', 5)
  ok(r1.pitch() === r2.pitch() && r1.play() === r2.play(), 'rollsFor(secret, pn) is stable')
}

// ════ 2. Legal states and picks ══════════════════════════════════════════════
console.log('\n── legal states and picks')
const base = stats(() => [card(6), card(6)], N, { tag: 'b' })
ok(base.bad.length === 0, 'no illegal state after any turn', base.bad.slice(0, 3).join(' | '))
{
  let neg = 0, badPick = 0, verdicts = new Map(), maxOn = 0, powOn = 0
  for (let g = 0; g < Math.round(N / 4); g++) {
    simGame({ cards: [card(), card()], seed: `lp${g}`, onPitch: (b, res, a) => {
      if (a.stock.max.some(x => x < 0) || a.stock.power.some(x => x < 0)) neg++
      const pc = res.reveal.pit, bc = res.reveal.bat
      if (pc.max && b.stock.max[pitSeat(b)] <= 0) badPick++
      if (bc.power && (bc.swing === 'take' || b.stock.power[batSeat(b)] <= 0)) badPick++
      if ((pc.hold || bc.steal) && !callWindow(b).canSteal) badPick++
      if (bc.swing === 'guess' && (!bc.sit || !CELLS.includes(bc.look))) badPick++
      verdicts.set(res.verdict, (verdicts.get(res.verdict) ?? 0) + 1)
      if (pc.max) maxOn++
      if (bc.power) powOn++
    } })
  }
  ok(neg === 0, 'the stocks never go under zero')
  ok(badPick === 0, 'every pick played was legal: MAX and POWER only with stock (POWER never on a take), the hold and the steal only with a runner who can go, a guess always names a pitch and a cell')
  ok([...verdicts.keys()].every(v => VERDICTS.includes(v)), `every verdict is one of the broadcast words (${verdicts.size} seen)`, [...verdicts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, n]) => `${k} ${n}`).join(', '))
  ok(maxOn > 0 && powOn > 0, `the CPU spends its stocks (${maxOn} MAX, ${powOn} POWER)`)
  const s0 = { ...newMatch({ seed: 'leg', cards: [card(), card()], home: 1 }) }
  const s1 = { ...s0, stock: { max: [0, 0], power: [0, 0] } }
  ok(!legalPitCall(s1, { pitch: 'SL', cell: 'c8', max: true }).max && !legalBatCall(s1, { swing: 'away', power: true }).power, 'no MAX or POWER with the stock spent')
  ok(!legalBatCall(s0, { swing: 'take', power: true }).power, 'no POWER on a take')
  ok(!legalPitCall(s0, { pitch: 'FB', cell: 'c4', hold: true }).hold && !legalBatCall(s0, { swing: 'take', steal: true }).steal, 'no hold and no steal with the bases empty')
  const on1 = { ...s0, bases: [true, false, false] }
  ok(legalPitCall(on1, { pitch: 'FB', cell: 'c4', hold: true }).hold && legalBatCall(on1, { swing: 'take', steal: true }).steal, '...and both with a runner on first, second open')
  ok(legalBatCall(s0, { swing: 'guess', look: 'c2' }).swing === 'away' && legalPitCall(s0, { pitch: 'CB', cell: 'c0' }).pitch === 'FB', 'a guess with no pitch is SWING AWAY; a pitch he doesn\'t throw is his fastball')
  ok(legalPitCall(s0, { pitch: 'SL', cell: 'downaway' }).cell === 'downaway' && BORDER.length === 8, 'the eight border spots are legal targets')
  const a0 = applyResult(s0, { pn: 1, kind: 'ball', reveal: { pit: { pitch: 'FB', cell: 'c4', max: true }, bat: { swing: 'away', power: true } }, swung: true, pitch: { type: 'FB', mph: 95, to: { x: 0, y: 0.8 } }, ms: 0 })
  ok(a0.stock.max[pitSeat(s0)] === STOCK.max - 1 && a0.stock.power[batSeat(s0)] === STOCK.power - 1 && a0.used[pitSeat(s0)].FB === 1, 'a MAX pitch and a POWER swing each spend one; the pitch is counted')
}
{
  // extras: the automatic runner on second; from the 5th, on first and second
  let seen3 = 0, seen5 = 0, wrong = 0, walkoffs = 0, bottomSkipped = 0, finals = 0
  for (let g = 0; g < N; g++) {
    const { state: s } = simGame({ cards: [card(6), card(6)], seed: `x${g}`, capMs: Infinity, hardMs: Infinity, onPitch: (b) => {
      if (b.halfPn === b.pn && b.inning > INNINGS && b.outs === 0 && b.count.b === 0 && b.count.s === 0) {
        const want = b.inning >= XTRA_TWO_FROM ? [true, true, false] : [false, true, false]
        if (b.inning === INNINGS + 1) seen3++
        if (b.inning >= XTRA_TWO_FROM) seen5++
        if (JSON.stringify(b.bases) !== JSON.stringify(want)) wrong++
      }
    } })
    if (s.ended === 'walkoff') { walkoffs++; if (!(s.half === 1 && s.inning >= INNINGS && s.score[s.home] > s.score[1 - s.home])) wrong++ }
    if (s.ended === 'final') { finals++; if (s.half === 0 && s.score[s.home] > s.score[1 - s.home]) bottomSkipped++ }
  }
  ok(wrong === 0 && seen3 > 0 && seen5 > 0, 'extras start with the runner on second (first and second from the 5th)', `${seen3} first extra innings, ${seen5} from the 5th`)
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


// ════ 3. Quick counts ════════════════════════════════════════════════════════
console.log('\n── quick counts')
{
  const dist = (cards, n = 3000) => {
    const d = {}; let balls = 0, k = 0
    for (let i = 0; i < n; i++) {
      const s = openPA({ ...newMatch({ seed: 'qc', cards, home: 1 }), pa: i }, `qc-secret`)
      const key = `${s.count.b}-${s.count.s}`; d[key] = (d[key] ?? 0) + 1; balls += s.count.b; k += s.count.s
    }
    return { d, balls: balls / n, k: k / n }
  }
  const B = dist([card(), card()])
  const keys = Object.keys(B.d)
  ok(keys.length >= 10 && (B.d['0-0'] ?? 0) > 0 && keys.every(x => /^[0-3]-[0-2]$/.test(x)), `a realistic spread of counts, sometimes 0-0, never ball four or strike three`, keys.sort().map(x => `${x} ${pct(B.d[x] / 3000)}`).join(' '))
  const a = openPA(newMatch({ seed: 'qc', cards: [card(), card()], home: 1 }), 'sec'), b = openPA(newMatch({ seed: 'qc', cards: [card(), card()], home: 1 }), 'sec')
  ok(JSON.stringify(a) === JSON.stringify(b) && openPA(a, 'sec') === a, 'replayable from the secret, and set once a plate appearance')
  ok(a.pitches[pitSeat(a)] === a.qc.n, 'the skipped pitches count on his pitch count')
  const eye = dist([card(6, { bat: { eye: 11, avoidK: 11 } }), card(6)]), ctl = dist([card(6), card(6, { pit: { control: 11 } })])
  ok(eye.balls > B.balls && ctl.balls < B.balls, `Discipline and Vision work counts toward the hitter, Control toward the pitcher (balls ${B.balls.toFixed(2)}: eye ${eye.balls.toFixed(2)}, control ${ctl.balls.toFixed(2)})`)
}

// ════ 4. The same pitch again and again ═════════════════════════════════════
console.log('\n── a pitch thrown again and again')
{
  const s = newMatch({ seed: 'fam', cards: [card(), card()], home: 1 })
  const P = pitSeat(s)
  const f = n => familiarity({ ...s, used: P ? [{}, { FB: n }] : [{ FB: n }, {}] }, 'FB')
  ok(f(0) === 1 && f(5) === 1 && f(10) < f(6) && f(40) >= 0.69, `its stuff wears down past 5 thrown (× ${f(10).toFixed(2)} at 10, ${f(20).toFixed(2)} at 20)`)
  // a pitcher who throws only his fastball gets hit harder late in his outing than one who mixes
  const one = { pitch: (s0, r) => ({ ...cpuPitch(s0, r), pitch: 'FB' }) }
  const x = stats(() => [card(), card()], Math.round(N / 2), { tag: 'one', bots: [one, one] }), y = stats(() => [card(), card()], Math.round(N / 2), { tag: 'mix' })
  ok(rates(x.all).wOBA > rates(y.all).wOBA, `a fastball every pitch gets hit harder than a mix (wOBA ${rates(x.all).wOBA.toFixed(3)} against ${rates(y.all).wOBA.toFixed(3)})`)
}

// ════ 5. Every rating moves its outcome the right way ══════════════════════
console.log('\n── ratings (seat 0 low vs high on one trait; the rest B)')
{
  const LO = 1, HI = 10, n = QUICK ? 800 : 2500
  const cases = [
    ['bat', 'contact', x => -rates(x.st[0]).K, 'K% down'],
    ['bat', 'contact', x => rates(x.st[0]).AVG, 'AVG up'],
    ['bat', 'power', x => rates(x.st[0]).HR, 'HR% up'],
    ['bat', 'eye', x => rates(x.st[0]).BB, 'BB% up'],
    ['bat', 'avoidK', x => -rates(x.st[0]).K, 'K% down'],
    ['bat', 'speed', x => rates(x.st[0]).SBp, 'SB% up'],
    ['bat', 'baserunning', x => x.st[0].on2in / x.st[0].on2, 'scores from second on a single more'],
    ['bat', 'fielding', x => -rates(x.st[1]).BABIP, "opponent's BABIP down"],
    ['bat', 'arm', x => -rates(x.st[1]).SBp, "opponent's SB% down"],
    ['bat', 'clutch', x => x.st[0].levW / x.st[0].levPa, 'wOBA in leverage up'],
    ['pit', 'velocity', x => rates(x.st[1]).K, "hitters' K% up"],
    ['pit', 'fastball', x => -rates(x.st[1]).wOBA, "hitters' wOBA down"],
    ['pit', 'slider', x => -rates(x.st[1]).wOBA, "hitters' wOBA down"],
    ['pit', 'changeup', x => -rates(x.st[1]).wOBA, "hitters' wOBA down"],
    ['pit', 'control', x => -rates(x.st[1]).BB, "hitters' BB% down"],
    ['pit', 'stamina', x => -(x.st[1].lateW / x.st[1].latePa), "hitters' wOBA late in his outing down"],
    ['pit', 'composure', x => -(x.st[1].prBB / x.st[1].prPa), "hitters' walks under pressure down"],
  ]
  for (const [side, t, f, what] of cases) {
    const mk = v => card(6, { [side]: { [t]: v } })
    const lo = stats(() => [mk(LO), card(6)], n, { tag: `${t}L` }), hi = stats(() => [mk(HI), card(6)], n, { tag: `${t}H` })
    const a = f(lo), b = f(hi)
    ok(b > a, `${side} ${t.padEnd(11)} ${what}`, `${Math.abs(a).toFixed(3)} → ${Math.abs(b).toFixed(3)}   seat 0 wins ${pct(lo.st[0].wins / n)} → ${pct(hi.st[0].wins / n)}`)
  }
  const sF = stats(() => [card(11), card(1)], n, { tag: 'SF' })
  ok(sF.st[0].wins / n > 0.9, `S build vs F build: ${pct(sF.st[0].wins / n)}`)
}

// ════ 5b. The box: the reads, earned runs, the numbers shown ════════════════
console.log('\n── the box')
{
  let bad = 0, games = 0, extrasGames = 0, unearned = 0, reads = { g: 0, gp: 0, gs: 0, gb: 0 }
  for (let g = 0; g < Math.round(N / 2); g++) {
    const cnt = [{ g: 0, gp: 0, gs: 0, gb: 0 }, { g: 0, gp: 0, gs: 0, gb: 0 }]
    const { state: s } = simGame({ cards: [card(), card(7)], seed: `box${g}`, onPitch: (b, res) => {
      if (res.ibb || res.reveal.bat.swing !== 'guess') return
      const x = cnt[batSeat(b)]
      x.g++; if (res.read.type) x.gp++; if (res.read.spot) x.gs++; if (res.read.type && res.read.spot) x.gb++
    } })
    games++
    const box = boxScore(s)
    for (const seat of [0, 1]) {
      const bt = box.lines[seat].bat, pt = box.lines[1 - seat].pit
      for (const k of ['g', 'gp', 'gs', 'gb']) { if (bt[k] !== cnt[seat][k] || pt[k] !== cnt[seat][k]) bad++; reads[k] += bt[k] }
      if (bt.gb > Math.min(bt.gp, bt.gs)) bad++
      const p = box.lines[seat].pit
      if (p.er > p.r || p.er < 0) bad++
      if (s.inning <= INNINGS && p.er !== p.r) bad++
      if (p.er < p.r) unearned++
    }
    if (s.inning > INNINGS) extrasGames++
  }
  ok(bad === 0, `each guess counted on his batting line and on the pitcher's line against, both the same; both-right never more than either; earned runs never more than runs, and all of them in regulation`)
  ok(unearned > 0 && unearned < extrasGames * 2, `an extra inning's automatic runner scores unearned (${unearned} pitching lines with unearned runs in ${extrasGames} extra-inning games)`)
  console.log(`     the reads across ${games} games: READ (pitch right) ${pct(reads.gp / reads.g)}, the spot ${pct(reads.gs / reads.g)}, both ${pct(reads.gb / reads.g)} of ${reads.g} guesses`)
  const { state: s } = simGame({ cards: [card(), card()], seed: 'rates' })
  const L = boxScore(s).lines[0], b = batRates(L.bat), p = pitRates(L.pit)
  ok(typeof L.won === 'boolean' && typeof L.lost === 'boolean' && /^\d+\.[012]$/.test(p.ip) && (p.era == null || Number.isFinite(p.era)) && (b.read == null || (b.read >= 0 && b.read <= 1)) && fmt3(0.3125) === '.313' && fmt3(null) === '---',
    `batRates / pitRates: AB ${b.ab} H ${b.h} HR ${b.hr} AVG ${fmt3(b.avg)} READ ${fmt3(b.read)}; IP ${p.ip} K ${p.k} ER ${p.er} ERA ${p.era?.toFixed(2)} FOOLED ${fmt3(p.fooled)}`)
  // an older saved state (no read fields) still boxes with every field
  const old = JSON.parse(JSON.stringify(newMatch({ seed: 'old', cards: [card(), card()] })))
  for (const l of [...old.box.bat, ...old.box.pit]) for (const k of ['g', 'gp', 'gs', 'gb', 'er']) delete l[k]
  ok(boxScore(old).lines.every(l => l.bat.g === 0 && l.pit.er === 0 && l.pit.gb === 0), 'a state saved before the reads boxes with them at 0')
}

// ════ 6. The wire ════════════════════════════════════════════════════════════
console.log('\n── the wire')
{
  const r = seeded('fuzz')
  let threw = 0, leaked = 0
  const junk = () => { const v = r(); return v < 0.2 ? null : v < 0.4 ? r() * 1e9 - 5e8 : v < 0.6 ? 'x'.repeat(Math.floor(r() * 200)) : v < 0.8 ? { a: [1, 2] } : [r()] }
  for (let i = 0; i < 20000; i++) {
    const t = ['hello', 'card', 'call', 'swing', 'ping', 'spr', 'emote', 'chat', 'again', 'quit', 'watch', 'back', 'nope'][i % 13]
    const m = { t, vid: junk(), key: junk(), pn: junk(), el: junk(), pit: junk(), bat: junk(), side: junk(), build: junk(), c: junk(), e: junk(), q: junk() }
    try { const c = cleanClient(m); if (c?.pit && (!CELLS.concat(BORDER).includes(c.pit.cell))) leaked++ } catch { threw++ }
  }
  ok(threw === 0 && leaked === 0, 'cleanClient: 20000 junk messages, nothing throws, nothing out of range gets through')
  ok(parse('{"t":"call","pn":3}')?.t === 'call' && parse('nope') === null && parse('x'.repeat(9000)) === null, 'parse: JSON with a type, nothing else')
  const call = cleanClient({ t: 'call', pn: 4, pit: { pitch: 'SL', cell: 'downaway', max: true } })
  ok(call?.pit?.pitch === 'SL' && call.pit.cell === 'downaway' && call.pit.max === true, 'a pitcher\'s pick comes through clean')
  const bcall = cleanClient({ t: 'call', pn: 4, bat: { swing: 'guess', sit: 'CH', look: 'c6', power: true, steal: true } })
  ok(bcall?.bat?.sit === 'CH' && bcall.bat.look === 'c6' && bcall.bat.power && bcall.bat.steal, 'a batter\'s pick comes through clean')
  ok(cleanClient({ t: 'call', pn: 4, bat: { swing: 'contact' } }) === null, 'a PROTO_V 1 batter call (CONTACT / POWER) is dropped')
  ok(PROTO_V === 2 && PROTO_MIN === 2 && RULES_V === 2, `PROTO_V ${PROTO_V}, PROTO_MIN ${PROTO_MIN}, RULES_V ${RULES_V}`)
  const { log } = simGame({ cards: [card(), card()], seed: 'wire', log: true })
  ok(log.every(res => { const w = resultWire(res); const j = JSON.stringify(w); return !j.includes('secret') && j.length < 1500 && VERDICTS.includes(w.verdict) && (w.ibb || w.path) }), 'resultWire: small, no secret, a verdict and the flight on every one')
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'}`)
process.exit(fails ? 1 : 0)
