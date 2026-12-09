// QA: the rookie deal's length by era: the pick, the years, the pay, at draft day.
//   node scripts/eras/qa/rookie-deals.mjs [n=6]
import { boot, play } from './drive.mjs'
const n = Number(process.argv[2] ?? 6)
const B = await boot()
for (const [sport, era, pos] of [['nfl', '60s', 'qb'], ['nfl', '60s', 'wr'], ['nfl', '90s', 'qb'], ['bucket', '60s', 'guard'], ['bucket', '60s', 'big'], ['bucket', '90s', 'guard']]) {
  const rows = []
  for (let i = 0; i < n; i++) for (const floor of [9, 5, 2]) {
    let got = null
    play(B, sport, era, pos, 300 + i * 7 + floor, { floor, cap: floor + 2, maxSeasons: 1 }, { stop: (c, where) => { if (where === 'draft' && !got) got = `${c.draft?.pick?.o ?? c.draft?.mine?.o ?? '?'}:${c.contract?.years}y${c.contract?.udfa ? '(udfa)' : ''}` } })
    rows.push(got)
  }
  console.log(`${sport}/${era} ${pos}: ${rows.join(' ')}`)
}
await B.server.close(); process.exit(0)
