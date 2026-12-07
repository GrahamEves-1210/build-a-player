// QA (item: same-named men): every season of every era file, as the engine reads it. Inside one season's table a name
// is the only key the engine has (rosters, casts, deal pools, ballots, dealt/gone lists), so the proof is that there
// a shown name is ONE man: no two player indices share a name, no man has two names, every room's man is the row's.
// Across seasons the plain name can pass from one man to another (the 2001 Steve Smith and a later one): counted, and
// the per-season state an old era carries by name (dealt, gone, kept) is reset every season (career.js nextSeason).
//   node scripts/eras/qa/names-check.mjs
import { boot } from './drive.mjs'
const B = await boot(), { C, E } = B
let bad = 0
const WATCH = /^(Larry Brown|Steve Smith|Adrian Peterson|Mike Williams|Chris Johnson|Roy Williams|Zach Miller|Marcus Williams|Mark Williams|Charles Smith|Eddie Johnson|Chris Harris)\b/
for (const [sport, era] of [['nfl', '60s'], ['nfl', '90s'], ['bucket', '60s'], ['bucket', '90s']]) {
  await C.ensureEra(sport, era)
  const D = E.eraData(sport, era)
  let seasons = 0, men = 0, tagged = 0, twoClubs = 0, switches = 0, prev = null
  const seen = []
  for (let y = D.first; y <= D.last; y++) {
    const T = E.eraTable(sport, era, y)
    const byName = new Map(), byIdx = new Map()
    for (const g of Object.keys(T.pool)) for (const p of T.pool[g]) {
      if (p.i == null) { bad++; console.log(`FAIL ${sport} ${era} ${y}: ${p.name} has no player index`); continue }
      if (!byName.has(p.name)) byName.set(p.name, new Set()); byName.get(p.name).add(p.i)
      if (!byIdx.has(p.i)) byIdx.set(p.i, new Set()); byIdx.get(p.i).add(p.name)
      // the row the table keeps under his name is his own
      const row = T.era.rows.get(p.name)
      if (!row || row.i !== p.i) { bad++; console.log(`FAIL ${sport} ${era} ${y}: rows.get("${p.name}") is index ${row?.i}, the room's man is ${p.i}`) }
      // his real name in the file (or his name then: aka) is the shown name without its club tag
      const real = D.nameIn(p.i, y), shown = p.name.replace(/ \([A-Z]{2,3}\)$/, '')
      if (real !== shown) { bad++; console.log(`FAIL ${sport} ${era} ${y}: index ${p.i} is "${real}" in the file, shown "${p.name}"`) }
      if (p.name !== shown) tagged++
    }
    for (const [n, set] of byName) { if (set.size > 1) { bad++; console.log(`FAIL ${sport} ${era} ${y}: "${n}" is ${set.size} men (${[...set].join(', ')})`) } if (WATCH.test(n) && [...byName.keys()].filter(k => k.replace(/ \([A-Z]{2,3}\)$/, '') === n.replace(/ \([A-Z]{2,3}\)$/, '')).length > 1) seen.push(`${y} ${n} [${T.era.rows.get(n)?.team}]`) }
    for (const [i, set] of byIdx) if (set.size > 1) { bad++; console.log(`FAIL ${sport} ${era} ${y}: index ${i} has ${set.size} names (${[...set].join(' / ')})`) }
    // a deal pool, a roster and a cast for every club: each man in them is the table's man of that name, on that club
    for (const t of T.teams) {
      const ro = C.makeRoster(t.short, T.key)
      for (const g of T.groups) for (const p of ro[g] ?? []) { const q = T.era.rows.get(p.name); if (!q) { bad++; console.log(`FAIL ${sport} ${era} ${y} ${t.short}: roster man "${p.name}" is not in the season's table`) } else if (!T.pool[g].some(x => x.name === p.name && x.team === t.short)) { bad++; console.log(`FAIL ${sport} ${era} ${y} ${t.short}: roster man "${p.name}" (${g}) is another club's`) } }
    }
    // (the same man on two clubs' rows in one season: he is in the pool once)
    const rowsOf = new Map(); for (const r of D.seasons[y] ?? []) { if (!rowsOf.has(r[0])) rowsOf.set(r[0], new Set()); rowsOf.get(r[0]).add(r[1]) }
    for (const [, set] of rowsOf) if (set.size > 1) twoClubs++
    if (prev) for (const [n, set] of byName) { const was = prev.get(n); if (was && ![...set].some(i => was.has(i))) switches++ }
    prev = byName; seasons++; men += byIdx.size
  }
  console.log(`${sport} ${era}: ${seasons} seasons, ${men} man-seasons; ${tagged} shown with a club tag; ${twoClubs} men with rows at two clubs in a season (each in the pool once); ${switches} times a plain name passed to another man between seasons`)
  console.log(`   the watched names, a season both men were in the league: ${[...new Set(seen)].slice(0, 14).join(' · ') || 'none'}`)
}
console.log(bad ? `\n${bad} FAILURES` : '\nNAMES OK: inside every season a shown name is one man, and every roster man is his club\'s own')
await B.server.close(); process.exit(bad ? 1 : 0)
