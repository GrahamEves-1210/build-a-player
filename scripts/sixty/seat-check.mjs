// SIXTY FEET seat check: the build screen's seeded deals and the room's replay of them (core.js) stay in step.
// A scripted player builds both cards the way the screen lets him (each spin dealt by dealSpin from his own seed and
// his card's open slots, placed in a slot that player fits, a player respin and a team respin a card now and then),
// and the room's legalSlotsOrdered must accept every chip. Then the forgeries: a chip never dealt plays as a free
// agent (C, 3), a forged pitch is dropped, a respin used twice, a spin index used twice and a chip on another seat's
// spins all fail.
//   bash scripts/franchise2/run.sh scripts/sixty/seat-check.mjs [--quick]
import { dealSpin, legalSlotsOrdered, cleanSixty, cleanSide, sixtySeed, sixtyKit, cardOf, FREE_AGENT_VAL, SEED_SLACK, practiceCards } from '../../src/lib/sixty/core.js'
import { hasTrait, isPitchType, PIT_TYPES, BAT_TYPES } from '../../src/data/mlb-attrs.js'
import { MLB_PITCHERS } from '../../src/data/mlb-pitchers.js'
import { MLB_BATTERS } from '../../src/data/mlb-batters.js'
import { arsenalOf5 } from '../../src/lib/sixty/arsenal.js'
import { seeded } from '../../src/lib/rng.js'

const N = process.argv.includes('--quick') ? 300 : 1500
let fails = 0
const ok = (c, label, info = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${label}${info ? `  ${info}` : ''}`); if (!c) fails++ }

// one card built the way the screen deals it. Returns { build, stats }
function buildCard(code, vid, side, r) {
  const seed = sixtySeed(code, vid, side), kit = sixtyKit(side)
  const build = {}, st = { skipped: 0, pr: 0, tr: 0, spins: 0 }
  let pr = 0, tr = 0
  for (let i = 0; i < kit.types.length + SEED_SLACK; i++) {
    const open = kit.types.filter(t => !build[t])
    if (!open.length) break
    let deal = dealSpin({ seed, side, i, open, kit }), how = 'spin', d = 0
    if (!deal) break
    st.spins++
    if (deal.skipped) st.skipped++
    // now and then he doesn't like it: a player respin (same club), then maybe a team respin
    if (!pr && r() < 0.2) { const x = dealSpin({ seed, side, i, open, how: 'pr', d: 1, kit }); if (x) { deal = x; how = 'pr'; d = 1; pr++; st.pr++ } }
    if (!tr && r() < 0.15) { const x = dealSpin({ seed, side, i, open, how: 'tr', d: pr && how === 'pr' ? 1 : 0, kit }); if (x) { deal = x; d = how === 'pr' ? 1 : 0; how = 'tr'; tr++; st.tr++ } }
    const fits = open.filter(t => hasTrait(deal.player, t))
    if (!fits.length) { st.nofit = (st.nofit ?? 0) + 1; continue }
    const t = fits[Math.floor(r() * fits.length)]
    build[t] = { qbFull: deal.player.name, team: deal.player.team, spin: { i, how, d } }
  }
  return { build, st }
}

console.log('── honest builds')
let accepted = 0, chips = 0, skips = 0, prs = 0, trs = 0, pitchOk = true, nofit = 0
for (let g = 0; g < N; g++) {
  const r = seeded(`seat${g}`), code = `C${g}`, vid = `v${g}`
  for (const side of ['bat', 'pit']) {
    const { build, st } = buildCard(code, vid, side, r)
    const legal = legalSlotsOrdered({ seed: sixtySeed(code, vid, side), side, sent: build })
    chips += Object.keys(build).length; accepted += Object.keys(build).filter(t => legal.has(t)).length
    skips += st.skipped; prs += st.pr; trs += st.tr; nofit += st.nofit ?? 0
    if (side === 'pit') for (const [t, c] of Object.entries(build)) if (isPitchType(t) && !hasTrait(MLB_PITCHERS.find(p => p.name === c.qbFull), t)) pitchOk = false
  }
}
ok(accepted === chips, `every chip the screen dealt is legal on the room's replay (${accepted}/${chips})`)
ok(skips > 0, `club skips happen and replay the same (${skips} spins skipped a club with nobody for an open slot)`)
ok(prs > 0 && trs > 0, `player respins (${prs}) and team respins (${trs}) replay the same`)
ok(pitchOk, 'a pitch slot only ever holds a pitcher who throws that pitch')
ok(nofit === 0, `every dealt player fits an open slot (${nofit} didn't)`)

console.log('\n── forgeries')
{
  const r = seeded('forge'), code = 'FORGE1', vid = 'vf'
  const bat = buildCard(code, vid, 'bat', r).build, pit = buildCard(code, vid, 'pit', r).build
  // a chip swapped for a better player he was never dealt
  const t0 = Object.keys(bat)[0]
  const star = [...MLB_BATTERS].sort((a, b) => (b.attrs[t0] ?? 0) - (a.attrs[t0] ?? 0)).find(p => p.name !== bat[t0].qbFull)
  const forged = { ...bat, [t0]: { ...bat[t0], qbFull: star.name, team: star.team } }
  const clean = cleanSide(forged, sixtySeed(code, vid, 'bat'), 'bat')
  ok(clean[t0].qbFull === 'Free agent' && clean[t0].val === FREE_AGENT_VAL, `a chip never dealt plays as a free agent (${t0}: ${clean[t0].qbFull}, ${clean[t0].val})`)
  ok(Object.keys(bat).filter(t => t !== t0).every(t => clean[t].qbFull === bat[t].qbFull), 'the rest of the card stands')
  // a forged pitch: a slider on a man who doesn't throw one, or a pitch slot nobody was dealt for
  const nonSl = MLB_PITCHERS.find(p => !hasTrait(p, 'slider'))
  const fp = { ...pit, slider: { qbFull: nonSl.name, team: nonSl.team, spin: { i: 0, how: 'spin', d: 0 } } }
  const cp = cleanSide(fp, sixtySeed(code, vid, 'pit'), 'pit')
  ok(cp.slider === null, 'a forged pitch is dropped (he does not throw it)')
  const card = cardOf({ bat: clean, pit: cp })
  const ars = arsenalOf5(card.pit, card.throws)
  ok(!ars.keys.includes('SL') || (pit.slider && cp.slider), `...and his arsenal has no slider (${ars.keys.join(' ')})`)
  // the same spin index on two chips: only one counts
  const k = Object.keys(bat), dup = { ...bat, [k[1]]: { ...bat[k[1]], spin: { ...bat[k[0]].spin } } }
  ok(legalSlotsOrdered({ seed: sixtySeed(code, vid, 'bat'), side: 'bat', sent: dup }).size <= k.length - 1, 'one spin on two chips: only one counts')
  // the whole card sent as another seat's: none of it counts
  const other = cleanSixty({ bat, pit }, code, 'someone-else')
  ok(BAT_TYPES.every(t => other.bat[t].qbFull === 'Free agent') && PIT_TYPES.filter(t => !isPitchType(t)).every(t => other.pit[t].qbFull === 'Free agent'), "a card dealt on another seat's spins is all free agents")
  // two player respins on one card: the second is thrown out
  let twice = 0, total = 0
  for (let g = 0; g < 200; g++) {
    const seed = sixtySeed(`P${g}`, 'v', 'bat'), kit = sixtyKit('bat'), b = {}
    for (let i = 0; i < 3; i++) {
      const open = kit.types.filter(t => !b[t]), d = dealSpin({ seed, side: 'bat', i, open, how: 'pr', d: 1, kit })
      const t = open.find(x => hasTrait(d.player, x)); if (t) b[t] = { qbFull: d.player.name, team: d.player.team, spin: { i, how: 'pr', d: 1 } }
    }
    total++
    if (legalSlotsOrdered({ seed, side: 'bat', sent: b }).size <= 1) twice++
  }
  ok(twice === total, `a player respin used more than once a card: only the first counts (${twice}/${total})`)
  // a spin index past the slack
  const far = { [k[0]]: { ...bat[k[0]], spin: { i: BAT_TYPES.length + SEED_SLACK, how: 'spin', d: 0 } } }
  ok(legalSlotsOrdered({ seed: sixtySeed(code, vid, 'bat'), side: 'bat', sent: far }).size === 0, 'a spin past the card\'s spins (9 + 2) is thrown out')
}

console.log('\n── practice at once (core.js practiceCards: both seats dealt by the engine, the human\'s too)')
{
  let chips = 0, legal = 0, full = 0, n = 0
  for (let g = 0; g < 200; g++) {
    const p = practiceCards({ code: `PR${g}`, vid: `human${g}`, name: 'Guest' })
    for (const [i, vid] of p.vids.entries()) for (const side of ['bat', 'pit']) {
      const L = legalSlotsOrdered({ seed: sixtySeed(p.code, vid, side), side, sent: p.chips[i][side] })
      chips += Object.keys(p.chips[i][side]).length; legal += L.size
    }
    n++
    if (p.cards.length === 2 && p.cards[0].name === 'Guest' && p.cards[1].name === 'CPU' && p.ovr.every(o => o.bat > 0 && o.pit > 0)) full++
  }
  ok(legal === chips, `every chip both seats were dealt is legal on the room's own replay (${legal}/${chips})`)
  ok(full === n, `each gives both engine cards, named (Guest, CPU), with BAT and PIT OVR (${full}/${n})`)
  const a = practiceCards({ code: 'SAME', vid: 'v1' }), b = practiceCards({ code: 'SAME', vid: 'v1' })
  ok(JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(a.chips[0]) !== JSON.stringify(practiceCards({ code: 'OTHER', vid: 'v1' }).chips[0]), 'the same code deals the same cards; another code, others')
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'}`)
process.exit(fails ? 1 : 0)
