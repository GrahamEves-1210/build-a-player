// QA: scripts/eras/qa/out/numbers-<sport>-<era>.json as one table: a starter's full seasons by position and build
// (strong: every trait an A or better; good: B+; ordinary: as spun), the MEDIAN and the TOP of each headline number
// over the run, and the club's wins.   node scripts/eras/qa/numbers-table.mjs <sport> <era> [period split year]
import fs from 'node:fs'
const [sport, era] = process.argv.slice(2)
const rows = JSON.parse(fs.readFileSync(`scripts/eras/qa/out/numbers-${sport}-${era}.json`, 'utf8')), nfl = sport === 'nfl'
const KEYS = { qb: ['passYds', 'tds', 'ints', 'rating', 'rushYds'], rb: ['rushYds', 'tds', 'recYds', 'ypc', 'a:carries'], wr: ['recs', 'recYds', 'tds'], te: ['recs', 'recYds', 'tds'], ol: ['grade', 'sacksA'], dl: ['sacks', 'tackles'], lb: ['tackles', 'sacks', 'ints'], db: ['ints', 'pbus', 'tackles'], k: ['fgm', 'fga', 'fgPct', 'long', 'points'], guard: ['ppg', 'rpg', 'apg'], big: ['ppg', 'rpg', 'apg'] }
const cls = r => { const i = Number(r.tag.split('#')[1]) % 3; return i === 0 ? 'strong' : i === 1 ? 'good' : 'ordinary' }
const per = y => (era === '60s' ? (y <= 1969 ? '1966-69' : y <= 1977 ? '1970-77' : '1978-90') : y <= 2003 ? '1995-03' : '2004-19')
const med = a => { const v = [...a].sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : 0 }
const by = new Map()
for (const r of rows) { if (r.role !== 'Starter' || r.missed > (nfl ? 1 : 8)) continue; const k = `${r.pos.padEnd(5)} ${cls(r).padEnd(8)} ${per(r.y)}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r) }
const val = (r, k) => (k.startsWith('a:') ? r.adv?.[k.slice(2)] : r.stats?.[k]) ?? 0
const f = v => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10)
for (const [k, list] of [...by].sort()) {
  const pos = k.split(' ')[0]
  console.log(`${k} n=${String(list.length).padStart(3)} ovr ${Math.round(med(list.map(r => r.ovr)))} | ` + KEYS[pos].map(x => `${x.replace('a:', '')} ${f(med(list.map(r => val(r, x))))} / ${f(Math.max(...list.map(r => val(r, x))))}`).join(' · ') + ` | W ${med(list.map(r => r.w))} / ${Math.max(...list.map(r => r.w))} of ${list[0].G}`)
}
if (!nfl) { const all = rows.filter(r => r.G >= 80); const w70 = all.filter(r => r.w >= 70), w65 = all.filter(r => r.w >= 65); console.log(`\nclub wins: ${all.length} seasons; 65+ wins ${w65.length}; 70+ wins ${w70.length} (${w70.slice(0, 8).map(r => `${r.y} ${r.team} ${r.w}-${r.l} ${r.tag} ovr ${r.ovr}`).join(', ')})`) }
else { const k = rows.filter(r => r.pos === 'k' && r.role === 'Starter'); for (const p of [...new Set(k.map(r => per(r.y)))].sort()) { const l = k.filter(r => per(r.y) === p && (r.stats?.fga ?? 0) >= 15); console.log(`kickers ${p}: seasons ${l.length} · FG% median ${f(med(l.map(r => r.stats.fgPct)))} top ${Math.max(...l.map(r => r.stats.fgPct))} · long median ${med(l.map(r => r.stats.long))} top ${Math.max(...l.map(r => r.stats.long))} · seasons with a long of 56+: ${l.filter(r => r.stats.long >= 56).length}`) } }
console.log('median / top')
