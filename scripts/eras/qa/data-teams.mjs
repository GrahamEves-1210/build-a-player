// QA: every club by season: the first season in full, then only what changed (new, gone, renamed, moved division), and W-L sanity.
import fs from 'node:fs'
for (const f of (process.argv[2] ? [process.argv[2]] : ['nfl-60s', 'nfl-90s', 'nba-60s', 'nba-90s'])) {
  const D = JSON.parse(fs.readFileSync(`src/data/eras/${f}.json`, 'utf8'))
  console.log(`\n=== ${f}`)
  let prev = null
  for (let y = D.first; y <= D.last; y++) {
    const T = D.teams[y], G = D.format[y].games
    const sig = t => `${t.id}/${t.fr}: ${t.city} ${t.name} [${t.conf} | ${t.div}] ${t.color}/${t.color2}`
    if (!prev) { console.log(y, `${T.length} clubs, ${G} games`); T.forEach(t => console.log('   ', sig(t), `${t.w}-${t.l}${t.t ? '-' + t.t : ''}`)) }
    else {
      const was = new Map(prev.map(t => [t.id, t]))
      const diff = []
      for (const t of T) { const o = was.get(t.id); if (!o) diff.push(`NEW ${sig(t)}`); else if (sig(o) !== sig(t)) diff.push(`CHG ${sig(o)}  =>  ${sig(t)}`) }
      for (const o of prev) if (!T.some(t => t.id === o.id)) diff.push(`GONE ${sig(o)}`)
      console.log(y, `${T.length} clubs, ${G} games${diff.length ? '' : ' (same clubs)'}`); diff.forEach(d => console.log('   ', d))
    }
    for (const t of T) { const g = (t.w ?? 0) + (t.l ?? 0) + (t.t ?? 0); if (g !== G) console.log('    GAMES', t.id, `${t.w}-${t.l}-${t.t ?? 0}`, 'of', G) }
    const W = T.reduce((s, t) => s + t.w, 0), L = T.reduce((s, t) => s + t.l, 0); if (W !== L) console.log('    W != L', W, L)
    const best = [...T].sort((a, b) => b.w - a.w)[0], champ = D.honors[y]?.champ
    console.log('    best', best.id, `${best.w}-${best.l}`, '| champ', champ, T.find(t => t.id === champ) ? `${T.find(t => t.id === champ).w}-${T.find(t => t.id === champ).l}` : 'NOT A CLUB THIS SEASON')
    prev = T
  }
}
