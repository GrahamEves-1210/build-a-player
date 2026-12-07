// QA: read scripts/eras/qa/out/numbers-<sport>-<era>.json: a starter's full season by position and period (mean, best), pay by year, playoffs by wins.
import fs from 'node:fs'
const [sport, era] = process.argv.slice(2)
const rows = JSON.parse(fs.readFileSync(`scripts/eras/qa/out/numbers-${sport}-${era}.json`, 'utf8'))
const nfl = sport === 'nfl'
const period = y => (nfl ? (y <= 1969 ? '1966-69' : y <= 1977 ? '1970-77' : y <= 1985 ? '1978-85' : y <= 1990 ? '1986-90' : y <= 2003 ? '1995-03' : y <= 2010 ? '2004-10' : '2011-19') : (y <= 1969 ? '1965-69' : y <= 1978 ? '1970-78' : y <= 1989 ? '1979-89' : y <= 2003 ? '1995-03' : y <= 2012 ? '2004-12' : '2013-19'))
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), r1 = x => Math.round(x * 10) / 10
const by = new Map()
for (const r of rows) { if (r.role !== 'Starter' || r.missed > (nfl ? 2 : 12)) continue; const k = `${r.pos} ${period(r.y)}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r) }
for (const [k, list] of [...by].sort()) {
  const keys = [...new Set(list.flatMap(r => Object.keys(r.stats ?? {}).filter(x => typeof r.stats[x] === 'number')))]
  const adv = [...new Set(list.flatMap(r => Object.keys(r.adv ?? {}).filter(x => typeof r.adv[x] === 'number')))].filter(x => /Pct|tpm|tpa|spg|bpg|mpg|long|fga|fgm|att|cmp|carr|ypc|ypr|targets|sacks/i.test(x))
  console.log(`${k} (${list.length} seasons, ovr ${Math.round(avg(list.map(r => r.ovr)))}): ` + keys.map(x => `${x} ${r1(avg(list.map(r => r.stats[x] ?? 0)))} (max ${Math.max(...list.map(r => r.stats[x] ?? 0))}${Math.min(...list.map(r => r.stats[x] ?? 0)) < 0 ? ` min ${Math.min(...list.map(r => r.stats[x] ?? 0))}` : ''})`).join(' · ') + (adv.length ? ' || ' + adv.map(x => `${x} ${r1(avg(list.map(r => r.adv[x] ?? 0)))} (max ${Math.max(...list.map(r => r.adv[x] ?? 0))})`).join(' · ') : ''))
}
// pay by year: the best paid, and a rookie's
console.log('\npay by year (highest / median among careers that season):')
const ys = [...new Set(rows.map(r => r.y))].sort()
for (const y of ys) { if ((y - ys[0]) % 3) continue; const l = rows.filter(r => r.y === y).sort((a, b) => (b.pay ?? 0) - (a.pay ?? 0)); console.log(`  ${y}: top ${l[0]?.payText} (${l[0]?.pos} ovr ${l[0]?.ovr}) · median ${l[Math.floor(l.length / 2)]?.payText} · low ${l[l.length - 1]?.payText}`) }
// wins and the playoffs
console.log('\nplayoffs by record (seasons made / seasons at that record):')
const rec = new Map(); for (const r of rows) { const k = `${r.G}g ${String(r.w).padStart(2)}-${r.l}`; const b = rec.get(k) ?? [0, 0]; b[1]++; if (r.po) b[0]++; rec.set(k, b) }
console.log('  ' + [...rec].sort().map(([k, [a, b]]) => `${k}: ${a}/${b}`).join(' | '))
const weird = rows.filter(r => (r.po && r.w / r.G < 0.45 && r.G !== 9) || (!r.po && r.w / r.G >= 0.8))
console.log('\nodd: in the playoffs under .450, or out at .800+:', weird.length); weird.slice(0, 12).forEach(r => console.log(`  ${r.tag} ${r.y} ${r.team} ${r.w}-${r.l} po ${r.po} rounds ${r.rounds.join('>')}`))
const titles = rows.filter(r => r.champ); console.log(`titles: ${titles.length} in ${rows.length} seasons; rounds seen: ${[...new Set(rows.flatMap(r => r.rounds.map(x => `${period(r.y)}:${x}`)))].sort().join(', ')}`)
console.log('records set:', JSON.stringify(Object.entries(rows.flatMap(r => r.records).reduce((m, x) => (m[x] = (m[x] ?? 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).slice(0, 30)))
console.log('awards:', JSON.stringify(Object.entries(rows.filter(r => r.award).map(r => `${r.awardName}`).reduce((m, x) => (m[x] = (m[x] ?? 0) + 1, m), {}))), 'first award season by name:', JSON.stringify(Object.entries(rows.filter(r => r.award).reduce((m, r) => (m[r.awardName] = Math.min(m[r.awardName] ?? 9999, r.y), m), {}))))
