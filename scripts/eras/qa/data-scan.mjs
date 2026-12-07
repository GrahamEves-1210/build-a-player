// QA: read the four era files directly (no engine) for structure and plausibility.
//   node scripts/eras/qa/data-scan.mjs <file> <what> [args]
//   what: teams <year> | top <year> <pos> [n] | club <year> <ID> | who <name> | dups | ages | short | honors-namesakes | draft <year> [n]
import fs from 'node:fs'
const [f, what, a1, a2, a3] = process.argv.slice(2)
const D = JSON.parse(fs.readFileSync(`src/data/eras/${f}.json`, 'utf8'))
const nfl = f.startsWith('nfl'), off = nfl ? 7 : 6
const grp = r => (nfl ? r[2] : /^(PF|C)$/.test(r[2]) ? 'big' : 'guard')
const mean = r => { const v = r.slice(off); return v.reduce((s, x) => s + x, 0) / v.length }
const age = r => (nfl ? r[6] : r[5]), st = r => (nfl ? r[4] : r[3]), sub = r => (nfl ? r[3] : r[2]), num = r => (nfl ? r[5] : r[4])
const P = i => D.players[i]
const show = r => `${P(r[0]).n.padEnd(24)} ${r[1].padEnd(4)} ${String(r[2]).padEnd(3)} ${String(sub(r)).padEnd(4)} st${st(r)} #${String(num(r)).padEnd(3)} age ${age(r)} avg ${mean(r).toFixed(2)} [${r.slice(off).join(' ')}] ${P(r[0]).ht}in ${P(r[0]).wt}lb b${P(r[0]).by} ${P(r[0]).col ?? ''}`
if (what === 'teams') { for (const y of (a1 ? [a1] : Object.keys(D.teams))) console.log(y, D.format[y]?.games, D.teams[y].length, D.teams[y].map(t => `${t.id}/${t.fr}:${t.city} ${t.name}[${t.conf}|${t.div}] ${t.w}-${t.l}${t.t ? '-' + t.t : ''} ${t.color}`).join('\n   ')) }
if (what === 'formats') for (const y of Object.keys(D.format)) console.log(y, JSON.stringify({ ...D.format[y], notes: undefined }), JSON.stringify(D.env[y]))
if (what === 'top') { const rows = D.seasons[a1].filter(r => (nfl ? r[2] === a2 || `${r[2]}:${String(r[3]).toLowerCase()}` === a2 : a2 === 'all' || grp(r) === a2 || r[2] === a2)).sort((x, y) => mean(y) - mean(x)).slice(0, Number(a3 ?? 12)); rows.forEach(r => console.log(show(r))) }
if (what === 'club') D.seasons[a1].filter(r => r[1] === a2).sort((x, y) => String(x[2]).localeCompare(String(y[2])) || mean(y) - mean(x)).forEach(r => console.log(show(r)))
if (what === 'who') for (const y of Object.keys(D.seasons)) for (const r of D.seasons[y]) if (P(r[0]).n.toLowerCase().includes(a1.toLowerCase())) console.log(y, show(r), JSON.stringify(D.lines?.[y]?.[r[0]] ?? null))
if (what === 'dups') {
  const by = new Map(); D.players.forEach((p, i) => { if (!by.has(p.n)) by.set(p.n, []); by.get(p.n).push(i) })
  for (const [n, l] of by) if (l.length > 1) console.log(n, l.map(i => `#${i} b${P(i).by} ${P(i).col} d${JSON.stringify(P(i).d ?? null)} seasons ${Object.keys(D.seasons).filter(y => D.seasons[y].some(r => r[0] === i)).join(',').replace(/(\d{4})(,\d{4})*,(\d{4})/, '$1..$3')}`).join(' || '))
  for (const y of Object.keys(D.seasons)) { const seen = new Map(); for (const r of D.seasons[y]) { const k = `${r[0]}`; if (seen.has(k)) console.log('SAME MAN TWICE', y, P(r[0]).n, seen.get(k)[1], seen.get(k)[2], '/', r[1], r[2]); else seen.set(k, r) } }
}
if (what === 'ages') for (const y of Object.keys(D.seasons)) for (const r of D.seasons[y]) { const a = age(r), by = P(r[0]).by, ys = Number(y) - (nfl ? 0 : 1); if (a < 19 || a > 44 || (by && Math.abs((ys - by) - a) > 1)) console.log(y, show(r)); if (!P(r[0]).ht || P(r[0]).ht < (nfl ? 65 : 63) || P(r[0]).ht > (nfl ? 82 : 91) || !P(r[0]).wt || P(r[0]).wt < (nfl ? 150 : 130) || P(r[0]).wt > (nfl ? 380 : 340)) console.log('SIZE', y, show(r)) }
if (what === 'short') for (const y of Object.keys(D.seasons)) for (const t of D.teams[y]) { const rows = D.seasons[y].filter(r => r[1] === t.id), n = {}; for (const r of rows) { const k = nfl ? (r[2] === 'dl' || r[2] === 'db' ? `${r[2]}:${String(r[3]).toLowerCase()}` : r[2]) : grp(r); n[k] = (n[k] ?? 0) + 1 } const need = nfl ? { qb: 2, rb: 2, wr: 3, te: 1, ol: 5, 'dl:edge': 2, 'dl:dt': 1, lb: 3, 'db:cb': 2, 'db:s': 2, k: 1 } : { guard: 5, big: 4 }; const lack = Object.entries(need).filter(([k, v]) => (n[k] ?? 0) < v).map(([k, v]) => `${k} ${n[k] ?? 0}/${v}`); if (lack.length || !rows.length) console.log(y, t.id, rows.length, lack.join(', ')); if (nfl) { const ol = rows.filter(r => r[2] === 'ol' && r[4]).map(r => r[3]).sort().join(','); if (ol && ol !== 'C,LG,LT,RG,RT') console.log(y, t.id, 'starting line', ol) } }
if (what === 'honors-namesakes') {
  const by = new Map(); D.players.forEach((p, i) => { if (!by.has(p.n)) by.set(p.n, []); by.get(p.n).push(i) })
  for (const y of Object.keys(D.honors)) for (const [k, v] of Object.entries(D.honors[y])) { const ids = (Array.isArray(v) ? v.flat(3) : [v]).filter(x => typeof x === 'number'); for (const i of ids) { const p = P(i); if (!p) { console.log(y, k, 'NO SUCH PLAYER', i); continue } const row = D.seasons[y].find(r => r[0] === i); const twins = by.get(p.n).filter(j => j !== i && D.seasons[y].some(r => r[0] === j)); if (!row) console.log(y, k, p.n, 'HONORED BUT NOT ON A ROSTER THAT SEASON'); if (twins.length) console.log(y, k, p.n, 'namesake in the league: honored =', row ? show(row) : '(no row)', '|| other =', twins.map(j => show(D.seasons[y].find(r => r[0] === j))).join(' ; ')) } }
}
if (what === 'draft') { const rows = (a3 === 'afl' ? D.draftAFL : D.draft)[a1] ?? []; rows.slice(0, Number(a2 ?? 30)).forEach(r => console.log(r[0], 'r' + r[1], r[2], r[3] >= 0 ? P(r[3]).n : `(${r[4]})`, r.slice(5).join(' '), r[3] >= 0 ? `first season ${Object.keys(D.seasons).find(y => D.seasons[y].some(x => x[0] === r[3]))} with ${D.seasons[Object.keys(D.seasons).find(y => D.seasons[y].some(x => x[0] === r[3]))]?.find(x => x[0] === r[3])?.[1]}` : '')) }
