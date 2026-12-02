// NBA Franchise: the draft lottery is the league's (the 2019 system through the 2026 draft, the 3-2-1 from 2027) and a
// pick already made on draft night is off the trade market (a player's report 11-30: "you trade for a pick that is
// already picked and just lose all you gave up").
//   FR_TMP=<tmp> bash scripts/franchise2/run.sh scripts/franchise2/nba-lottery.mjs [trials]
// 1. the 2019 system (the 2026 draft): the 14 teams out of the playoffs (the play-in's losers with them), worst record
//    first, picks 15-30 by record, the odds 140/140/140/125/105/90/75/60/45/30/20/15/10/5 (a tie splits its seeds'
//    combinations); 20,000 drawings: each seed's No. 1 odds within half a point, nobody down more than four spots
// 2. the 3-2-1 (the 2027 draft): 16 teams, 37 balls (the three worst records 2, the other seven out of the play-in 3,
//    the 9-10 seeds 2, the 7-8 losers 1), every pick drawn; 20,000 drawings: each team's No. 1 odds its balls / 37
//    within half a point, a relegated team no lower than 12. Both: every pick numbered by its original team's slot
// 3. the trade market on draft night: a made pick isn't offered, can't be traded, drops a standing offer; a pick still
//    to come trades as normal; an old save's made-and-traded pick hands its man to the team holding it
import * as N from '../../src/lib/franchise2/nba/index'
import * as T from '../../src/lib/franchise2/nba/trades'
import * as FD from '../../src/lib/franchise2/nba/finder'
const L = (...a) => console.log(...a)
let bad = 0
const ok = (c, m) => { L(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++ }
const TRIALS = +(process.argv[2] ?? 20000)
const clone = F => N.unpackNba(N.packNba(F))

const F0 = N.createNbaFranchise({ seed: 'lot-check', team: 'BOS', owner: 'G' })
N.simTo(F0, F0.days); N.startPostseason(F0); N.simPostseason(F0); N.closeSeason(F0)
const R = N.records(F0), pct = N.pct
const playoffOf = F => new Set(Object.values(F.po.final).flat())

// TRIALS drawings of one league's lottery; each(Lt) sees every drawing. The No. 1 odds are checked per team against
// the odds the screen showed for it
function drawings(F, label, each) {
  const y = F.year + 1
  const picks0 = JSON.stringify(F.picks), lotH0 = JSON.stringify(F.lotH ?? {}), news0 = F.news
  const R1 = N.records(F), worst0 = N.SHORTS.slice().sort((a, b) => pct(R1[a]) - pct(R1[b]))[0]
  const hits = {}, exp = {}
  let numbered = true, all30 = true, first = null
  for (let t = 0; t < TRIALS; t++) {
    F.seed = `lot-${t}`
    F.picks = JSON.parse(picks0); F.lotH = JSON.parse(lotH0); F.news = news0
    // (the worst team's first traded away: its number follows the original team's slot)
    const traded = F.picks.find(p => p.y === y && p.r === 1 && p.o === worst0)
    if (traded) traded.t = traded.o === 'BOS' ? 'NYK' : 'BOS'
    const Lt = N.runLottery(F)
    first ??= Lt
    for (const x of Lt.lottery) { exp[x.s] = (exp[x.s] ?? 0) + x.odds; if (x.to === 1) hits[x.s] = (hits[x.s] ?? 0) + 1 }
    each(Lt)
    if (new Set(Lt.order).size !== 30) all30 = false
    for (const p of F.picks.filter(p => p.y === y)) {
      const want = p.r === 1 ? Lt.order.indexOf(p.o) + 1 : 30 + Lt.r2.indexOf(p.o) + 1
      if (p.n !== want) numbered = false
    }
  }
  ok(all30, `${label}: all 30 teams in every order`)
  ok(numbered, `${label}: every pick numbered by its original team's slot (a traded pick too)`)
  L(`   ${label}: ${TRIALS} drawings, No. 1 by team (drawn vs the odds):`)
  for (const x of first.lottery.slice().sort((a, b) => a.from - b.from)) {
    const got = (hits[x.s] ?? 0) / TRIALS * 100, want = exp[x.s] / TRIALS
    ok(Math.abs(got - want) <= 0.5, `${label} ${x.from}. ${x.s}${x.balls ? ` (${x.balls} ${x.balls === 1 ? 'ball' : 'balls'}${x.rel ? ', relegated' : ''})` : ''}: ${got.toFixed(2)}% (odds ${want.toFixed(2)}%)`)
  }
  return first
}

// ── 1. the 2019 system: the 2026 draft (the same league a year earlier, its picks moved back a year) ──
{
  const F = clone(F0)
  F.year -= 1
  for (const p of F.picks) p.y -= 1
  const playoff = playoffOf(F)
  const pi = ['E', 'W'].flatMap(c => F.po.seeds[c].slice(6, 10)).filter(s => !playoff.has(s))
  let maxDrop = 0, seedOrder = true, top4 = true
  const Lt = drawings(F, '2019', Lt => {
    for (const x of Lt.lottery) maxDrop = Math.max(maxDrop, x.to - x.from)
    const after = Lt.lottery.filter(x => x.to > 4).sort((a, b) => a.to - b.to)
    if (!after.every((x, k) => k === 0 || after[k - 1].from < x.from)) seedOrder = false
    if (Lt.lottery.filter(x => x.to <= 4).length !== 4 || Lt.lottery.some(x => x.to > 4 && x.to < x.from)) top4 = false
  })
  const lot = Lt.lottery.slice().sort((a, b) => a.from - b.from)
  ok(Lt.sys === '2019' && Lt.y === 2026, `the 2026 draft is the 2019 system (${Lt.y} ${Lt.sys})`)
  ok(lot.length === 14 && lot.every(x => !playoff.has(x.s)), '14 lottery teams, none of them in the playoffs')
  ok(pi.every(s => lot.some(x => x.s === s)), `the play-in's losers are in it (${pi.join(', ')})`)
  ok(lot.every((x, k) => k === 0 || pct(R[lot[k - 1].s]) <= pct(R[x.s])), 'seeded worst record first')
  const tied = new Set()
  lot.forEach((x, k) => { if (lot.some((y, j) => j !== k && pct(R[y.s]) === pct(R[x.s]))) tied.add(k) })
  ok(lot.every((x, k) => tied.has(k) || Math.abs(x.odds - N.ODDS[k] / 10) < 1e-9), `the odds table: ${lot.map(x => x.odds.toFixed(1)).join(' / ')}${tied.size ? ` (seeds ${[...tied].map(k => k + 1).join(', ')} tied: they split)` : ''}`)
  ok(Math.abs(lot.reduce((a, x) => a + x.odds, 0) - 100) < 1e-6, 'the odds add up to 100%')
  const rest = Lt.order.slice(14)
  ok(rest.every(s => playoff.has(s)) && rest.every((s, k) => k === 0 || pct(R[rest[k - 1]]) <= pct(R[s])), 'picks 15-30: the playoff teams, worst record first')
  ok(maxDrop <= 4, `no team falls more than four spots (most: ${maxDrop})`)
  ok(top4, 'only the top four picks are drawn: nobody below 4 moves up')
  ok(seedOrder, 'picks 5-14 in seed order')
}

// ── 2. the 3-2-1: the 2027 draft ──
// (owner 12-02: the 2019 system every year, the 3-2-1 written but never run: draft.js LOT321_FROM. Checked again if it's switched back on)
if (N.LOT321_FROM === Infinity) console.log('skip the 3-2-1: off (the 2019 system every year, draft.js LOT321_FROM)')
else {
  const F = clone(F0)
  const P = F.po
  const top6 = new Set(['E', 'W'].flatMap(c => P.seeds[c].slice(0, 6)))
  const w78 = new Set(['E', 'W'].map(c => P.pi[c].w78)), l78 = new Set(['E', 'W'].map(c => P.pi[c].l78))
  const pi910 = new Set(['E', 'W'].flatMap(c => P.seeds[c].slice(8, 10)))
  const out = N.SHORTS.filter(s => !top6.has(s) && !w78.has(s) && !l78.has(s) && !pi910.has(s)).sort((a, b) => pct(R[a]) - pct(R[b]))
  let relLow = 0
  const Lt = drawings(F, '3-2-1', Lt => { for (const x of Lt.lottery) if (x.rel) relLow = Math.max(relLow, x.to) })
  const lot = Lt.lottery.slice().sort((a, b) => a.from - b.from)
  ok(Lt.sys === '321' && Lt.y === 2027, `the 2027 draft is the 3-2-1 (${Lt.y} ${Lt.sys})`)
  ok(lot.length === 16 && Lt.balls === 37 && lot.reduce((a, x) => a + x.balls, 0) === 37, `16 teams, 37 balls (${lot.length}, ${Lt.balls})`)
  ok(Lt.drawn === 16 && Lt.order.slice(16).every(s => top6.has(s) || w78.has(s)), 'all 16 picks drawn; 17-30 the playoff teams')
  const rel = lot.filter(x => x.rel)
  ok(rel.length === 3 && rel.every(x => x.balls === 2 && pct(R[x.s]) <= pct(R[out[2]])), `the three worst records relegated to 2 balls (${rel.map(x => x.s).join(', ')})`)
  const rest = lot.filter(x => out.includes(x.s) && !x.rel)
  ok(rest.length === 7 && rest.every(x => x.balls === 3), 'the other seven out of the play-in: 3 balls each (8.1%)')
  ok([...pi910].every(s => lot.find(x => x.s === s)?.balls === 2), `the 9-10 seeds: 2 balls each (${[...pi910].join(', ')})`)
  ok([...l78].every(s => lot.find(x => x.s === s)?.balls === 1), `the 7-8 losers: 1 ball each (${[...l78].join(', ')})`)
  ok(lot.every(x => Math.abs(x.odds - Math.round(x.balls / 37 * 1000) / 10) < 1e-9), `the screen's odds are balls / 37: ${lot.map(x => `${x.s} ${x.odds.toFixed(1)}`).join(' ')}`)
  ok(relLow <= 12, `a relegated team falls no lower than No. 12 (lowest: ${relLow})`)
}

// ── 3. draft night and the trade market ──
{
  const F = clone(F0)
  N.nextStep(F); N.nextStep(F)   // the lottery, then draft night open
  ok(F.off.step === 'draft' && N.onClock(F), 'draft night is open')
  const y = F.year + 1
  // the picks made up to No. 6
  while (F.dn.at < 6) N.makePick(F, N.onClock(F).t === F.team ? N.available(F)[0].i : null)
  const used = F.picks.find(p => p.y === y && p.n === 1)
  const next = F.picks.find(p => p.y === y && p.n === 20 && p.t !== F.team)
  const holder = used.t === F.team ? (F.picks.find(p => p.y === y && p.n === 2 && p.t !== F.team)) : used
  const k = F.picks.indexOf(holder)
  ok(T.usedPick(F, holder), `the No. ${holder.n} pick (${holder.t}) is made`)
  ok(!T.picksOf(F, holder.t).some(x => x.i === k), 'a made pick isn\'t listed on its team\'s trade picks')
  const c = T.checkTrade(F, { a: F.team, b: holder.t, ga: [], gb: [], pa: [], pb: [k] })
  ok(!c.ok && /already been made/.test(c.why ?? ''), `trading for it is refused: ${c.why}`)
  const k2 = F.picks.indexOf(next)
  ok(!T.usedPick(F, next) && T.picksOf(F, next.t).some(x => x.i === k2), `the No. 20 pick (${next.t}), still to come, is on the market`)
  const c2 = T.checkTrade(F, { a: F.team, b: next.t, ga: [], gb: [], pa: [], pb: [k2] })
  ok(c2.ok || c2.k !== 'pick', `trading for the No. 20 pick isn't blocked as a pick (${c2.ok ? 'ok' : c2.why})`)
  // a standing offer with a made pick in it is off the table
  F.tof = { s: holder.t, deal: { a: F.team, b: holder.t, ga: [F.teams[F.team].r[0].i], gb: [], pa: [], pb: [k] }, d: 0, y: F.year, st: 'draft' }
  ok(T.offerNow(F) == null && !F.tof, 'a standing offer with a made pick in it drops')
  // the league's calls through the rest of the night never carry a made pick
  let offered = 0, dead = 0
  for (let g = 0; g < 400 && N.onClock(F); g++) {
    F.seed = `call-${g}`; delete F.tof; F.tofx = []
    const call = T.cpuOffer(F)
    if (call && F.tof) { offered++; if ((F.tof.deal.pb ?? []).some(e => T.usedPick(F, F.picks[typeof e === 'number' ? e : e.i]))) dead++ }
    if (g % 8 === 7) N.makePick(F, N.onClock(F).t === F.team ? N.available(F)[0].i : null)
  }
  delete F.tof
  // the trade finder and the shop (the league's teams pricing deals for him) never put a made pick in one
  const deadIn = x => { let n = 0; const walk = o => { if (!o || typeof o !== 'object') return; for (const key of ['pa', 'pb']) if (Array.isArray(o[key])) n += o[key].filter(e => e?.swap == null && T.usedPick(F, F.picks[typeof e === 'number' ? e : e?.i])).length; for (const v of Object.values(o)) walk(v) }; walk(x); return n }
  const fd = FD.findDeals(F, {}), sh = FD.shopOffers(F, { ga: [F.teams[F.team].r.slice().sort((a, b) => b.o - a.o)[0].i], pa: [] })
  ok(deadIn(fd) === 0 && deadIn(sh) === 0, `the finder (${fd.list?.length ?? 0} deals) and the shop (${sh.list?.length ?? 0} offers) carry no made pick`)
  ok(dead === 0, `the league's offers on draft night never carry a made pick (${offered} offers)`)
  // an old save: a made pick already traded to the GM; his man goes to the GM's team at the close
  while (N.onClock(F)) N.makePick(F, N.onClock(F).t === F.team ? N.available(F)[0].i : null)
  const m = F.dn.made.find(x => x.t !== F.team && x.r === 1)
  const pk = F.picks.find(p => p.y === y && p.n === m.n)
  pk.t = F.team
  const id = m.i
  N.closeDraft(F)
  ok(F.teams[F.team].r.some(p => p.i === id), `an old save's traded made pick (No. ${m.n}) brings its man to the ${F.team}`)
}

L(bad ? `\n${bad} FAILED` : '\nall ok')
process.exit(bad ? 1 : 0)
