// Career's deadline cards: how often a true superstar (the league's top 10 in basketball, the top 3 at a group in
// football, that season) is on the table, across today's league and the 60s and 90s. Prints the rate per season and
// every superstar card's text.
//   node scripts/moments/superstar-deadline-check.mjs [seasons=6] [seeds=2]
import { boot, play, POS } from '../eras/qa/drive.mjs'
const N = Number(process.argv[2] ?? 6), SEEDS = Number(process.argv[3] ?? 2)
const B = await boot(), { C } = B
const topOf = S => {
  const key = `${S.era?.season ?? 'today'}`
  S.__top ??= new Map()
  if (S.__top.has(key)) return S.__top.get(key)
  const set = new Set()
  if (S.isBucket) {
    const all = new Map()
    for (const g of S.groups) for (const p of S.pool[g] ?? []) { const o = S.realOvr(g, p); if (!(all.get(p.name) >= o)) all.set(p.name, o) }
    ;[...all].sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([n]) => set.add(n))
  } else for (const g of S.groups) [...(S.pool[g] ?? [])].map(p => [p.name, S.realOvr(g, p)]).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([n]) => set.add(n))
  S.__top.set(key, set)
  return set
}
const tot = {}
for (const [sport, era] of [['bucket', null], ['bucket', '60s'], ['bucket', '90s'], ['nfl', null], ['nfl', '60s'], ['nfl', '90s']]) {
  const T = (tot[`${sport} ${era ?? 'today'}`] = { seasons: 0, cards: 0, offers: 0, stars: 0, examples: [] })
  for (const pos of sport === 'bucket' ? POS.bucket : ['qb', 'wr', 'db', 'dl', 'ol', 'lb']) for (let i = 0; i < SEEDS; i++) {
    let lastK = null
    play(B, sport, era, pos, 900 + i, { floor: 6, maxSeasons: N }, {
      stop: (c, where) => {
        if (where !== 'moment') return
        const m = c.active.moment
        if (m?.kicker !== 'TRADE DEADLINE' || lastK === `${c.season}|${c.active.k}`) return
        lastK = `${c.season}|${c.active.k}`
        T.cards++
        const top = topOf(C.sportOf(c))
        for (const op of m.options) {
          const t = op.effect?.trade
          if (!t) continue
          T.offers++
          if (top.has(t.name)) { T.stars++; if (T.examples.length < 4) T.examples.push(`${c.season} ${pos}: ${t.name} | ${m.body}`) }
        }
      },
      season: () => { T.seasons++ },
      crash: (e, c, w) => console.log('CRASH', sport, era, pos, w, e.stack.split('\n').slice(0, 3).join(' | ')),
    })
  }
}
for (const [k, T] of Object.entries(tot)) {
  console.log(`${k.padEnd(12)} seasons ${T.seasons}, deadline cards ${T.cards}, players offered ${T.offers}, superstars offered ${T.stars} (${(T.stars / Math.max(1, T.seasons)).toFixed(3)} a season, 1 in ${T.stars ? Math.round(T.seasons / T.stars) : '-'} seasons)`)
  for (const x of T.examples) console.log('   ', x)
}
await B.server.close(); process.exit(0)
