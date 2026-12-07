// QA: which man of a shared name gets the "(b. year)" tag (lib/era.js prepare: every one but the man with the most
// season rows), with each man's best season: a famous player tagged while a journeyman keeps the plain name is a finding.
import fs from 'node:fs'
for (const f of ['nfl-60s', 'nfl-90s', 'nba-60s', 'nba-90s']) {
  const D = JSON.parse(fs.readFileSync(`src/data/eras/${f}.json`, 'utf8')), nfl = f.startsWith('nfl'), off = nfl ? 7 : 6
  const count = new Map(), best = new Map(), span = new Map(), pos = new Map(), hon = new Map()
  for (const y of Object.keys(D.seasons)) for (const r of D.seasons[y]) { count.set(r[0], (count.get(r[0]) ?? 0) + 1); const m = r.slice(off).reduce((s, x) => s + x, 0) / (r.length - off); if (m > (best.get(r[0]) ?? 0)) best.set(r[0], m); span.set(r[0], [Math.min(span.get(r[0])?.[0] ?? 9999, y), y]); pos.set(r[0], r[2]) }
  for (const y of Object.keys(D.honors)) for (const k of ['allPro1', 'proBowl', 'allStar']) for (const i of (D.honors[y][k] ?? [])) hon.set(i, (hon.get(i) ?? 0) + 1)
  const by = new Map(); D.players.forEach((p, i) => { if (!by.has(p.n)) by.set(p.n, []); by.get(p.n).push(i) })
  let groups = 0, tagged = 0, bad = []
  for (const [n, list] of by) {
    if (list.length < 2) continue
    groups++
    const top = [...list].sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0) || a - b)[0]
    for (const i of list) if (i !== top) { tagged++; if ((best.get(i) ?? 0) > (best.get(top) ?? 0) + 0.5 || (hon.get(i) ?? 0) > (hon.get(top) ?? 0)) bad.push(`${n}: TAGGED "(b. ${D.players[i].by})" ${pos.get(i)} ${span.get(i)?.join('-')} best ${best.get(i)?.toFixed(1)} honors ${hon.get(i) ?? 0}  |  plain name: ${pos.get(top)} ${span.get(top)?.join('-')} best ${best.get(top)?.toFixed(1)} honors ${hon.get(top) ?? 0}`) }
  }
  console.log(`\n=== ${f}: ${groups} shared names, ${tagged} men shown with "(b. year)"; the better/more honored man is the tagged one in ${bad.length}:`)
  bad.forEach(b => console.log('  ', b))
}
