// Trait Auction: team chemistry and DOUBLE lots (lib/auctionCore.js), no server.
//   bash scripts/auction/run.sh scripts/auction/chem-check.mjs
import {
  AUCTION_POS, auctionCoreKit, freshLedger, pickLot, takeLot, sellLot, ledgerOk, rankAuction, openSlots,
  chemOf, withChem, GRADE_TOP, DOUBLE_ODDS, lotSlots, topTwo, lotOpen, maxBidLot, canBidLot, canTopLot, minNext,
  auctionOver, finishedEarly, markCloser, drawFor, applyDraw, BUDGET,
} from '../../src/lib/auctionCore.js'
import '../../src/lib/soccerAuction.js'
import '../../src/lib/baseballAuction.js'
import '../../src/lib/collegeAuction.js'
import { seeded } from '../../src/lib/rng.js'
import { valToGrade } from '../../src/utils/simulation.js'

let fails = 0
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg) } }
const card = (kit, pl, t, price = 1) => ({ ...kit.lotOf(pl, t), price })
const stats = {}

// ── chemistry ──
for (const [sport, list] of Object.entries(AUCTION_POS)) for (const pos of list) {
  const kit = auctionCoreKit(sport, pos), [t1, t2, t3] = kit.types
  const byTeam = {}
  for (const pl of kit.pool) (byTeam[pl.team] ??= []).push(pl)
  const team = Object.values(byTeam).find(x => x.length >= 2)
  const other = kit.pool.find(p => p.team !== team[0].team)
  ok(!!team && !!other, `${sport} ${pos}: a team with two players`)
  const [a, b] = team
  const won = { [t1]: card(kit, a, t1), [t2]: card(kit, b, t2), [t3]: card(kit, other, t3) }
  const chem = chemOf(won)
  ok(chem[t1] === a.team && chem[t2] === a.team && !chem[t3], `${sport} ${pos}: teammates have chemistry, the third man doesn't`)
  const lifted = withChem(won)
  for (const t of [t1, t2]) {
    const want = Math.min(GRADE_TOP, won[t].val + 1)
    ok(Math.abs(lifted[t].val - want) < 1e-9 && lifted[t].base === won[t].val && lifted[t].chem, `${sport} ${pos}: ${t} lifted one grade`)
    ok(valToGrade(want) === valToGrade(Math.min(GRADE_TOP, Math.round(won[t].val) + 1)) || won[t].val % 1 === 0.5, `${sport} ${pos}: one grade step`)
    ok(Object.values(lifted[t].vals).every(v => v <= GRADE_TOP), 'never past S')
  }
  ok(lifted[t3] === won[t3], 'the third slot untouched')
  ok(withChem(won) !== won && won[t1].val === kit.lotOf(a, t1).val, 'the ledger keeps the real numbers')
  // one player in two slots alone: not chemistry
  ok(!Object.keys(chemOf({ [t1]: card(kit, a, t1), [t2]: card(kit, a, t2), [t3]: card(kit, other, t3) })).length, 'one man twice is not chemistry')
  ok(Object.keys(chemOf({ [t1]: card(kit, a, t1), [t2]: card(kit, a, t2), [t3]: card(kit, b, t3) })).length === 3, 'a double plus a teammate: all three')
  // the ranking uses it: same cards, the chemistry build scores at least as high as the same grades without
  const players = [{ vid: 'x' }, { vid: 'y' }]
  const m = { code: 'C', seed: 'c', players, types: kit.types }
  const L = { ...freshLedger(players), won: { x: won, y: { [t1]: card(kit, a, t1), [t2]: { ...card(kit, b, t2), team: 'ZZZ' }, [t3]: card(kit, other, t3) } } }
  const r = rankAuction(m, L, kit)
  const x = r.find(p => p.vid === 'x'), y = r.find(p => p.vid === 'y')
  ok(x.ovr >= y.ovr, `${sport} ${pos}: chemistry lifts the OVR (${x.ovr} vs ${y.ovr})`)
  ok(x.slots[t1].chem && !y.slots[t1].chem, 'ranked slots carry chem')
  ok(x.ovr === kit.calcOvr(kit.buildOf(withChem(won))), 'rankAuction OVR is the chemistry build')
  // cap: an S stays S
  const best = [...kit.pool].sort((p, q) => kit.lotOf(q, t1).val - kit.lotOf(p, t1).val)[0]
  const mate = kit.pool.find(p => p.team === best.team && p.name !== best.name)
  if (mate) { const l = withChem({ [t1]: card(kit, best, t1), [t2]: card(kit, mate, t2) }); ok(l[t1].val <= GRADE_TOP, 'capped at S') }
}

// ── doubles: the deck ──
for (const [sport, list] of Object.entries(AUCTION_POS)) for (const pos of list) {
  const kit = auctionCoreKit(sport, pos), players = [{ vid: 'a' }, { vid: 'b' }, { vid: 'c' }]
  let dbl = 0, N = 2000
  for (let g = 0; g < N; g++) {
    const m = { seed: `dbl-${sport}-${pos}-${g}`, players, types: kit.types }
    const L = freshLedger(players)
    const lot = pickLot(m, L, kit, 1), again = pickLot(m, L, kit, 1)
    ok(JSON.stringify(lot) === JSON.stringify(again), 'the deck is seeded')
    if (lot.pair) {
      dbl++
      const pl = kit.pool.find(p => p.name === lot.name)
      const [x, y] = topTwo(kit, pl)
      ok(lot.trait === x.trait && lot.pair.trait === y.trait && lot.val === x.val && lot.pair.val === y.val && lot.val >= lot.pair.val, `${sport} ${pos}: a double is his two best slots`)
      ok(lot.trait !== lot.pair.trait, 'two different slots')
    }
  }
  stats[`${sport}-${pos}`] = `${(dbl / N * 100).toFixed(1)}% doubles`
  ok(Math.abs(dbl / N - DOUBLE_ODDS) < 0.025, `${sport} ${pos}: ${dbl / N} doubles, not about ${DOUBLE_ODDS}`)
}

// ── doubles: the sale ──
{
  const kit = auctionCoreKit('nfl', 'qb'), T = kit.types
  const players = [{ vid: 'a' }, { vid: 'b' }]
  const m = { code: 'D', seed: 'dsale', players, types: T }
  const pl = [...kit.pool].sort((p, q) => topTwo(kit, q)[1].val - topTwo(kit, p)[1].val)[0]
  const [x, y] = topTwo(kit, pl)
  const lot = { n: 1, ...x, pair: { trait: y.trait, val: y.val, vals: y.vals, extra: y.extra } }
  const low = [...kit.pool].sort((p, q) => kit.lotOf(p, y.trait).val - kit.lotOf(q, y.trait).val)[0]
  const high = kit.pool.find(p => p.name !== pl.name && kit.lotOf(p, y.trait).val > y.val + 0.5)
  ok(lotSlots(lot).length === 2, 'two slots')
  // both open
  let L = freshLedger(players)
  ok(maxBidLot(L, 'a', T, lot) === BUDGET - (T.length - 2), 'a double keeps $1 for the other three open slots')
  let L2 = sellLot(L, lot, 'a', 5)
  ok(L2.won.a[x.trait].name === pl.name && L2.won.a[y.trait].name === pl.name && L2.wallets.a === BUDGET - 5, 'both open: both filled')
  ok(L2.won.a[x.trait].price === 5 && L2.won.a[y.trait].price === 0, 'the price on the first half')
  ok(ledgerOk(L, L2, m, kit), 'both open: ledger ok')
  // one open, the held card lower: replaced, its money sunk
  L = sellLot(freshLedger(players), { n: 0, ...kit.lotOf(low, y.trait) }, 'a', 3)
  L2 = sellLot(L, lot, 'a', 4)
  ok(L2.won.a[y.trait].name === pl.name && L2.won.a[y.trait].sunk === 3 && L2.won.a[y.trait].replaced === low.name, 'one open: the lower card replaced')
  ok(L2.wallets.a === BUDGET - 7 && ledgerOk(L, L2, m, kit), 'one open, replace: ledger ok, wallet adds up')
  // a forged replacement (no sunk, or a lower grade) is caught
  const forged = { ...L2, won: { ...L2.won, a: { ...L2.won.a, [y.trait]: { ...L2.won.a[y.trait], sunk: 0 } } } }
  ok(!ledgerOk(L, forged, m, kit), 'a replacement with its money dropped fails')
  // one open, the held card higher: kept
  if (high) {
    L = sellLot(freshLedger(players), { n: 0, ...kit.lotOf(high, y.trait) }, 'a', 3)
    L2 = sellLot(L, lot, 'a', 4)
    ok(L2.won.a[y.trait].name === high.name && L2.won.a[x.trait].name === pl.name && ledgerOk(L, L2, m, kit), 'one open, the held card better: kept')
    const swap = { ...L2, won: { ...L2.won, a: { ...L2.won.a, [y.trait]: { ...kit.lotOf(pl, y.trait), price: 0, dbl: true, sunk: 3 } } } }
    ok(!ledgerOk(L, swap, m, kit), 'replacing a better card fails the check')
  }
  // neither open: can't bid
  L = freshLedger(players)
  L = sellLot(L, { n: 0, ...kit.lotOf(low, x.trait) }, 'a', 1)
  L = sellLot(L, { n: 0, ...kit.lotOf(low, y.trait) }, 'a', 1)
  ok(lotOpen(L, 'a', lot).length === 0 && !canBidLot(L, 'a', T, lot) && !canTopLot(L, 'a', T, lot, null), 'neither open: no bid')
  ok(canBidLot(L, 'b', T, lot) && canTopLot(L, 'b', T, lot, { vid: 'a', amount: 3 }), 'the other bidder can')
  // only one open and it's his last slot: the double finishes his build
  L = freshLedger(players)
  for (const t of T.filter(t => t !== x.trait)) L = sellLot(L, { n: 0, ...kit.lotOf(low, t) }, 'a', 1)
  ok(maxBidLot(L, 'a', T, lot) === L.wallets.a, 'last slot: everything he has')
  L2 = markCloser(sellLot(L, lot, 'a', 2), m, 'a')
  ok(openSlots(L2, 'a', T).length === 0 && L2.closer === 'a' && finishedEarly(L2, m, 'a'), 'a double filling the last slot ends his build (and the auction with two in)')
}

// ── whole auctions with doubles: the ledger holds, the end rule works ──
{
  let auctions = 0, doubles = 0, replaced = 0, chemBuilds = 0, builds = 0
  for (const [sport, list] of Object.entries(AUCTION_POS)) for (const pos of list) for (const n of [2, 3]) for (let g = 0; g < 30; g++) {
    const kit = auctionCoreKit(sport, pos)
    const players = Array.from({ length: n }, (_, i) => ({ vid: `v${i}` }))
    const m = { code: 'W', seed: `dbl-auction-${sport}-${pos}-${n}-${g}`, players, types: kit.types }
    let L = freshLedger(players), k = 0
    const r = seeded(`${m.seed}:bots`)
    while (!auctionOver(L, m, k)) {
      const lot = pickLot(m, L, kit, k + 1); if (!lot) break
      k = lot.n; L = takeLot(L, lot)
      if (lot.pair) doubles++
      let high = null
      for (let i = 0; i < 12; i++) {
        const can = players.filter(p => canTopLot(L, p.vid, m.types, lot, high))
        if (!can.length || r() < 0.4) break
        const p = can[Math.floor(r() * can.length)]
        high = { vid: p.vid, amount: Math.min(maxBidLot(L, p.vid, m.types, lot), minNext(high) + Math.floor(r() * 3)) }
      }
      if (!high) continue
      const prev = L
      L = markCloser(sellLot(L, lot, high.vid, high.amount), m, high.vid)
      if (Object.values(L.won[high.vid]).some(w => w.replaced && !Object.values(prev.won[high.vid]).some(o => o.replaced === w.replaced && o.name === w.name))) replaced++
      ok(ledgerOk(prev, L, m, kit), `${sport} ${pos}: ledger after lot ${k}${lot.pair ? ' (double)' : ''}`)
      for (const p of players) ok(L.wallets[p.vid] >= openSlots(L, p.vid, m.types).length, 'always $1 for every open slot')
      if (finishedEarly(L, m, high.vid)) { const b = L; L = applyDraw(L, drawFor(m, L, kit), high.vid); ok(ledgerOk(b, L, m, kit), 'the draw'); break }
    }
    for (const p of players) {
      ok(BUDGET - L.wallets[p.vid] === Object.values(L.won[p.vid]).reduce((a, w) => a + (w.price || 0) + (w.sunk || 0), 0), 'wallets add up with sunk money')
      builds++; if (Object.keys(chemOf(L.won[p.vid])).length) chemBuilds++
    }
    const ranked = rankAuction(m, L, kit)
    ok(ranked.every(p => p.ovr > 0 && p.ovr <= 99), `${sport} ${pos}: OVRs ${ranked.map(p => p.ovr)}`)
    auctions++
  }
  Object.assign(stats, { auctions, doubles, replaced, chemistryBuilds: `${(chemBuilds / builds * 100).toFixed(0)}%` })
}
console.log(JSON.stringify(stats))
console.log(fails ? `${fails} FAILED` : 'all chemistry + double checks pass')
process.exit(fails ? 1 : 0)
