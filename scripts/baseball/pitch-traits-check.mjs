// Baseball's nine traits a position (the owner, 2026-11-28): node scripts/baseball/pitch-traits-check.mjs [seasons=6]
//   1. the data: every pitcher has the nine PIT_TYPES keys, ints 0-11 (a pitch he doesn't throw: null), at least one
//      pitch; every batter the nine BAT_TYPES as ints
//   2. the wheel: every trait has a non-empty spin pool in both pools, a spin for a pitch never lands on a pitcher who
//      doesn't throw it (BaseballApp's spinPool + SpinScreen's chips, replayed over thousands of random builds), every
//      card stays spinnable for the traits he has, every club stays on the wheel
//   3. the sim: every real pitcher's own card played as a build at his own club: ERA, K/9, BB/9 and HR/9 by role,
//      checked against the ranges the ten-trait engine gave (CAL below: its numbers, 2026-11-28, with slack)
//   4. old saves: a ten-trait build, career list and squad array read with today's keys
// OLD=1: only part 3 (run against the old engine to get its numbers).
import { load } from './bundle.mjs'
import { pathToFileURL } from 'url'
import { join } from 'path'

const N = Number(process.argv[2] ?? 6)
const OLD = !!process.env.OLD
const { S, used, ROOT } = await load().then(x => ({ ...x, ROOT: process.cwd() }))
const errs = []
const bad = m => { errs.push(m); if (errs.length < 40) console.log('  FAIL', m) }
const imp = f => import(pathToFileURL(join(ROOT, 'src', 'data', f)).href)
const { MLB_PITCHERS } = await imp('mlb-pitchers.js')
const { MLB_LEGEND_PITCHERS } = await imp('mlb-legend-pitchers.js')
const { MLB_BATTERS } = await imp('mlb-batters.js')
const { MLB_LEGEND_BATTERS } = await imp('mlb-legend-batters.js')
const A = await imp('mlb-attrs.js')
console.log('data:', JSON.stringify(used))
const PT = S.PIT_TRAITS, BT = S.BAT_TRAITS
const POOLS = { pit: { current: MLB_PITCHERS, alltime: MLB_LEGEND_PITCHERS }, bat: { current: MLB_BATTERS, alltime: MLB_LEGEND_BATTERS } }

if (!OLD) {
  // ── 1. the data ──
  const isGrade = v => Number.isInteger(v) && v >= 0 && v <= 11
  for (const [pool, list] of Object.entries(POOLS.pit)) for (const p of list) {
    for (const t of PT) {
      if (!(t in p.attrs)) bad(`${pool} ${p.name}: no ${t}`)
      else if (A.isPitchType(t) ? !(p.attrs[t] === null || isGrade(p.attrs[t])) : !isGrade(p.attrs[t])) bad(`${pool} ${p.name}: ${t} = ${p.attrs[t]}`)
    }
    if (!A.PITCH_TYPES.some(t => p.attrs[t] != null)) bad(`${pool} ${p.name}: throws no pitch`)
  }
  for (const [pool, list] of Object.entries(POOLS.bat)) for (const p of list) for (const t of BT) if (!isGrade(p.attrs?.[t])) bad(`${pool} batter ${p.name}: ${t} = ${p.attrs?.[t]}`)
  if (PT.length !== 9 || BT.length !== 9) bad(`trait counts ${BT.length} / ${PT.length}`)
  if (A.PIT_TYPES.join() !== PT.join() || A.BAT_TYPES.join() !== BT.join()) bad('mlb-attrs and the sim list different traits')
  const two = MLB_PITCHERS.filter(p => p.name === 'Shohei Ohtani').length + MLB_BATTERS.filter(p => p.name === 'Shohei Ohtani').length
  if (two !== 2) bad('Shohei Ohtani is not in both current files')
  for (const pool of ['current', 'alltime']) for (const t of A.PITCH_TYPES) {
    const h = Array(12).fill(0); let none = 0
    for (const p of POOLS.pit[pool]) { const v = p.attrs[t]; if (v == null) none++; else h[v]++ }
    console.log(`  ${pool.padEnd(7)} ${t.padEnd(9)} F..S ${h.join(' ')}  (no ${t}: ${none})`)
  }
  console.log(`1. data: ${MLB_PITCHERS.length} + ${MLB_LEGEND_PITCHERS.length} pitchers, ${MLB_BATTERS.length} + ${MLB_LEGEND_BATTERS.length} batters`)

  // ── 2. the wheel ──
  let rnd = 12345
  const r = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647 }
  let spins = 0, builds = 0
  for (const pos of ['pit', 'bat']) for (const pool of ['current', 'alltime']) {
    const list = POOLS[pos][pool], types = pos === 'pit' ? PT : BT
    for (const t of types) if (!list.some(p => A.hasTrait(p, t))) bad(`${pos} ${pool}: no one can give ${t}`)
    for (const p of list) if (!types.some(t => A.hasTrait(p, t))) bad(`${pos} ${pool}: ${p.name}'s card can give nothing`)
    const clubs = new Set(list.map(p => p.team))
    for (let b = 0; b < 1500; b++) {
      builds++
      const build = {}
      for (let guard = 0; guard < 40 && types.some(t => !build[t]); guard++) {
        // BaseballApp spinPool: the players with an open trait they can give
        const open = types.filter(t => !build[t])
        const wheel = list.filter(p => open.some(t => A.hasTrait(p, t)))
        if (!wheel.length) { bad(`${pos} ${pool}: empty wheel with ${open} open`); break }
        const teams = [...new Set(wheel.map(p => p.team))]
        const team = teams[Math.floor(r() * teams.length)]
        const men = wheel.filter(p => p.team === team)
        const q = men[Math.floor(r() * men.length)]
        // SpinScreen: the chips he offers (open, and not null)
        const chips = open.filter(t => q.attrs?.[t] != null)
        spins++
        if (!chips.length) { bad(`${pos} ${pool}: ${q.name} landed with nothing to give (${open})`); break }
        for (const t of open) if (A.isPitchType(t) && q.attrs[t] == null && chips.includes(t)) bad(`${q.name} offered ${t}`)
        const t = chips[Math.floor(r() * chips.length)]
        if (q.attrs[t] == null) bad(`${q.name}: ${t} picked off a null`)
        build[t] = { val: q.attrs[t], qbFull: q.name, team: q.team }
      }
      if (types.some(t => !build[t])) bad(`${pos} ${pool}: a build never finished`)
    }
    // every club on the wheel while every trait is open
    const full = list.filter(p => types.some(t => A.hasTrait(p, t)))
    if (new Set(full.map(p => p.team)).size !== clubs.size) bad(`${pos} ${pool}: a club fell off the wheel`)
  }
  console.log(`2. wheel: ${builds} random builds, ${spins} spins, no pitch dealt off a pitcher who doesn't throw it`)

  // ── 4. old saves ──
  const oldPit = { velocity: { type: 'velocity', val: 9 }, movement: { type: 'movement', val: 8 }, breaking: { type: 'breaking', val: 10 }, changeup: { type: 'changeup', val: 6 }, control: { type: 'control', val: 7 }, command: { type: 'command', val: 7 }, stamina: { type: 'stamina', val: 8 }, groundball: { type: 'groundball', val: 5 }, composure: { type: 'composure', val: 7 }, pitchIQ: { type: 'pitchIQ', val: 6 } }
  const m = A.migrateBaseballKeys({ sport: 'baseball', pos: 'pit', build: oldPit, types: ['velocity', 'movement', 'breaking', 'changeup', 'control', 'command', 'stamina', 'groundball', 'composure', 'pitchIQ'] })
  if (m.types.join() !== PT.join()) bad(`old career types read as ${m.types}`)
  for (const t of PT) if (!m.build[t] || m.build[t].type !== t || typeof m.build[t].val !== 'number') bad(`old pitcher build: ${t} = ${JSON.stringify(m.build[t])}`)
  if (m.build.fastball.val !== 8 || m.build.slider.val !== 10 || m.build.changeup.val !== 6) bad('old pitcher build: movement/breaking/changeup not carried')
  if (['movement', 'breaking', 'command', 'groundball', 'pitchIQ'].some(k => k in m.build)) bad('old pitcher build kept an old key')
  const ob = A.migrateBaseballKeys({ contact: { type: 'contact', val: 7 }, power: { type: 'power', val: 8 }, gap: { type: 'gap', val: 9 }, eye: { type: 'eye', val: 6 } })
  if ('gap' in ob || ob.power.val !== 8) bad('old batter build: gap not dropped')
  const arr = A.migrateBaseballArray('pit', [9, 8, 10, 6, 7, 7, 8, 5, 7, 6])
  if (arr.length !== 9 || arr[1] !== 8 || arr[2] !== 10 || arr[4] !== 6) bad(`old squad array read as ${arr}`)
  if (A.hasOldBaseballKeys(m) || A.migrateBaseballKeys(m) !== m) bad('migration is not settled after one pass')
  const ovr = S.calcBaseballOVR(m.build, PT, 'pit')
  if (!(ovr > 60 && ovr < 99)) bad(`old pitcher build OVR ${ovr}`)
  console.log(`4. old saves: OK (an old ace build reads OVR ${ovr})`)
}

// ── 3. the sim ──
// the ten-trait engine's numbers for the same run (OLD=1 against the tree before the nine, N = 6): SP ERA 4.33, K/9 8.26,
// BB/9 3.05, HR/9 1.22; RP 3.75, 9.67, 3.27, 1.03. The ranges: those, with slack
const CAL = { SP: { era: [4.0, 4.65], k9: [7.8, 8.8], bb9: [2.75, 3.4], hr9: [1.05, 1.4] }, RP: { era: [3.35, 4.15], k9: [9.2, 10.2], bb9: [2.9, 3.65], hr9: [0.85, 1.2] } }
const T = PT
const res = { SP: [], RP: [] }
for (const p of MLB_PITCHERS) {
  const role = p.role === 'SP' ? 'SP' : 'RP'
  const build = Object.fromEntries(T.map(k => [k, { type: k, val: p.attrs[k] === null ? null : p.attrs[k] ?? 5 }]))
  for (let i = 0; i < N; i++) {
    const x = S.runBaseballSimulation(build, T, { short: p.team, role: p.role === 'SP' ? 'SP' : p.role, replaces: p.name }, 'pit', 'current', `cal-${p.name}-${i}`)
    const ip = (x.ipOuts ?? x.outs ?? 0) / 3
    if (ip > 0) res[role].push({ era: x.era, k9: (x.k / ip) * 9, bb9: (x.bb / ip) * 9, hr9: ((x.hr ?? 0) / ip) * 9, ip })
  }
}
const wm = (a, k) => a.reduce((s, x) => s + x[k] * x.ip, 0) / a.reduce((s, x) => s + x.ip, 0)
const sd = (a, k) => { const m = a.reduce((s, x) => s + x[k], 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x[k] - m) ** 2, 0) / a.length) }
for (const role of ['SP', 'RP']) {
  const a = res[role]
  const line = ['era', 'k9', 'bb9', 'hr9'].map(k => `${k} ${wm(a, k).toFixed(2)} (sd ${sd(a, k).toFixed(2)})`).join(' · ')
  console.log(`3. sim ${role} (${a.length / N} men x ${N}): ${line}`)
  if (!OLD) for (const k of ['era', 'k9', 'bb9', 'hr9']) { const v = wm(a, k), [lo, hi] = CAL[role][k]; if (!(v >= lo && v <= hi)) bad(`${role} ${k} ${v.toFixed(2)} outside ${lo}-${hi}`) }
}
console.log(errs.length ? `\n${errs.length} FAILED` : '\npitch traits: OK')
process.exit(errs.length ? 1 : 0)
