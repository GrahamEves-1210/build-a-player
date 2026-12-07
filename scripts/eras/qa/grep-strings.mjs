// QA: search a harvest file. node scripts/eras/qa/grep-strings.mjs <file> <regex> [maxSeason] [minSeason] [limit]
//   paths: node scripts/eras/qa/grep-strings.mjs <file> --paths
import fs from 'node:fs'
const [file, re, maxS, minS, lim] = process.argv.slice(2)
const rows = JSON.parse(fs.readFileSync(file.includes('/') ? file : `scripts/eras/qa/out/strings-${file}.json`, 'utf8'))
if (re === '--paths') { const by = new Map(); for (const r of rows) { const b = by.get(r.path) ?? { n: 0, ex: r.text }; b.n++; by.set(r.path, b) } for (const [p, b] of [...by].sort((a, b) => b[1].n - a[1].n)) console.log(String(b.n).padStart(6), p, '  e.g.', JSON.stringify(b.ex.slice(0, 110))); process.exit(0) }
const R = new RegExp(re, 'i'); let k = 0
for (const r of rows) { if (!R.test(r.text)) continue; if (maxS && r.lo > Number(maxS)) continue; if (minS && r.hi < Number(minS)) continue; if (k++ >= Number(lim ?? 60)) break; console.log(`[${r.lo}-${r.hi} x${r.n}] ${r.path} :: ${r.text.slice(0, 420)}  {${r.tag}}`) }
console.log(`-- ${k} shown`)
