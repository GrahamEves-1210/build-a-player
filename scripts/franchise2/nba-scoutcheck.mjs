// NBA Franchise: the scouting reports (scouting.js scoutReport) on a few classes: every prospect gets a comp, two or
// three strengths, a floor under his ceiling; a report adds names, never the truth before a full report; the comps
// are real men of his group; a generational prospect is flagged. Prints a class's top ten at each level of scouting.
//   bash scripts/franchise2/run.sh scripts/franchise2/nba-scoutcheck.mjs [classes=40]
import * as N from '../../src/lib/franchise2/nba/index'
const C = Number(process.argv[2] ?? 40)
const F = N.createNbaFranchise({ seed: 'sc0', team: 'UTA', owner: 'QA' })
const bad = []
let shown = false, gens = 0
const likes = new Map()
for (let n = 0; n < C; n++) {
  F.seed = `sc-${n}`; F.year = 2026 + n
  const dc = N.makeClass(F)
  for (const p of dc) {
    for (const sc of [0, 1, 2]) {
      const r = N.scoutReport(F, { ...p, sc })
      if (!r?.like?.n) bad.push(`${p.n}: no comp`)
      if (r.str.length < 2 || r.str.length > 3) bad.push(`${p.n}: ${r.str.length} strengths`)
      if (r.floor.v > r.ceil.v) bad.push(`${p.n} sc ${sc}: floor ${r.floor.v} over ceiling ${r.ceil.v}`)
      if (sc < 2 && (r.floor.comp || r.tag)) bad.push(`${p.n} sc ${sc}: the full report's floor shown early`)
      if (sc === 0 && r.ceil.comp) bad.push(`${p.n}: a ceiling comp before a report`)
      if (sc >= 1 && !r.ceil.comp) bad.push(`${p.n} sc ${sc}: no ceiling comp`)
      const names = [r.like?.n, r.ceil.comp?.n, r.floor.comp?.n].filter(Boolean)
      if (new Set(names).size !== names.length) bad.push(`${p.n}: the same man twice (${names.join(', ')})`)
      if (p.gen && !r.gen) bad.push(`${p.n}: generational, not flagged`)
      if (!p.gen && r.gen) bad.push(`${p.n}: flagged, not generational`)
    }
    if (p.rank <= 30) { const n = N.scoutReport(F, p).like.n; likes.set(n, (likes.get(n) ?? 0) + 1) }
  }
  if (dc.some(p => p.gen)) gens++
  if (!shown && dc[0].gen || (n === C - 1 && !shown)) {
    shown = true
    console.log(`── the ${F.year + 1} class, top ten`)
    for (const p of dc.slice(0, 10)) for (const sc of [0, 2]) {
      const r = N.scoutReport(F, { ...p, sc })
      console.log(`${String(p.rank).padStart(2)} ${p.n.padEnd(22)} ${p.p} OVR ${p.o} pk ${p.pk} ${N.SURE_TEXT[sc].padEnd(11)} like ${N.compText(r.like)}${r.also ? ` / ${r.also.n}` : ''} · ${r.str.join('; ')} · Floor: ${r.floor.role}${r.floor.comp ? ` (${r.floor.comp.n})` : ''} · Ceiling: ${r.ceil.role}${r.ceil.comp ? ` (${r.ceil.comp.n})` : ''}${r.tag ? ` · ${r.tag}` : ''}${r.gen ? ` · ${r.gen}` : ''}`)
    }
  }
}
const top = [...likes].sort((a, b) => b[1] - a[1])
console.log(`comps used: ${likes.size} different men for the top 30 of ${C} classes; most: ${top.slice(0, 6).map(([n, c]) => `${n} ${c}`).join(', ')}`)
console.log(`generational classes: ${gens} of ${C}`)
if (top[0][1] > C * 30 * 0.04) bad.push(`${top[0][0]} is ${top[0][1]} prospects' comp`)
console.log(bad.length ? `FAIL ${bad.length}: ${[...new Set(bad)].slice(0, 8).join(' · ')}` : 'ok')
process.exit(bad.length ? 1 : 0)
