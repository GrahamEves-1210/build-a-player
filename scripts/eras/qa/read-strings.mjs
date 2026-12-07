// QA: the prose of a harvest file for a human read: digits and club names folded, one line per distinct sentence shape.
//   node scripts/eras/qa/read-strings.mjs <file> <path regex> [maxSeason]
import fs from 'node:fs'
const [file, pre, maxS] = process.argv.slice(2)
const rows = JSON.parse(fs.readFileSync(`scripts/eras/qa/out/strings-${file}.json`, 'utf8'))
const P = new RegExp(pre), seen = new Map()
for (const r of rows) {
  if (!P.test(r.path) || (maxS && r.lo > Number(maxS))) continue
  const k = r.text.replace(/\d+([.,]\d+)?/g, '#')
  const b = seen.get(k); if (b) { b.n += r.n; b.lo = Math.min(b.lo, r.lo); b.hi = Math.max(b.hi, r.hi) } else seen.set(k, { n: r.n, lo: r.lo, hi: r.hi, text: r.text, path: r.path })
}
for (const b of [...seen.values()].sort((a, b) => a.path.localeCompare(b.path) || a.text.localeCompare(b.text))) console.log(`[${b.lo}-${b.hi}] ${b.path.replace(/^c\.active\./, '')} :: ${b.text}`)
