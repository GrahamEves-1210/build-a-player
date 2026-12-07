// QA: print the honors of every season in the four era files, for a read against history.
//   node scripts/eras/qa/data-honors.mjs [file]
import fs from 'node:fs'
const only = process.argv[2]
for (const f of ['nfl-60s', 'nfl-90s', 'nba-60s', 'nba-90s']) {
  if (only && only !== f) continue
  const D = JSON.parse(fs.readFileSync(`src/data/eras/${f}.json`, 'utf8'))
  const n = i => (i == null ? '-' : D.players[i]?.n ?? `?${i}`)
  const clubOf = (y, i) => (D.seasons[y].find(r => r[0] === i)?.[1] ?? '--')
  console.log(`\n=== ${f} honors keys:`, Object.keys(D.honors[D.first]).join(','))
  for (let y = D.first; y <= D.last; y++) {
    const h = D.honors[y]; if (!h) { console.log(y, 'NO HONORS'); continue }
    const w = k => `${n(h[k])}(${h[k] == null ? '' : clubOf(y, h[k])})`
    if (f.startsWith('nfl')) console.log(y, 'MVP', w('mvp'), '| OPOY', w('opoy'), '| DPOY', w('dpoy'), '| OROY', w('oroy'), '| DROY', w('droy'), '| SBMVP', w('sbMvp'), '| champ', h.champ ?? '', '| AP1', h.allPro1?.length, 'AP2', h.allPro2?.length, 'PB', h.proBowl?.length, Object.keys(h).filter(k => !['mvp', 'opoy', 'dpoy', 'oroy', 'droy', 'sbMvp', 'allPro1', 'allPro2', 'proBowl', 'champ'].includes(k)).join(','))
    else console.log(y, 'MVP', w('mvp'), '| ROY', w('roy'), '| DPOY', w('dpoy'), '| 6MOY', w('smoy'), '| champ', h.champ, '| FMVP', w('finalsMvp'), '| scoring', w('scoring'), '| 1st', (h.allNba?.[0] ?? []).map(n).join(', '), '| AS', h.allStar?.length, Object.keys(h).filter(k => !['mvp', 'roy', 'dpoy', 'smoy', 'allNba', 'allDef', 'allStar', 'champ', 'finalsMvp', 'scoring'].includes(k)).join(','))
  }
}
