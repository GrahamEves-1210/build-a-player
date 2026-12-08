// QA: how often an era career's player takes the season's honors (MVP / his award, Rookie of the Year, All-Pro or
// All-NBA, the scoring title), careers of every position at a good build and a great one. Run it in two trees to
// compare: node scripts/eras/qa/honors-rate.mjs [n=6] [seasons=8]
import { boot, play, POS } from './drive.mjs'
const B = await boot()
const n = Number(process.argv[2] ?? 6), maxSeasons = Number(process.argv[3] ?? 8)
for (const sport of ['nfl', 'bucket']) for (const era of ['60s', '90s']) {
  const T = { seasons: 0, award: 0, roy: 0, rookies: 0, allPro: 0, scoring: 0, mvp: 0 }
  for (const pos of POS[sport].filter(p => p !== 'k' && p !== 'ol')) for (let i = 0; i < n; i++) {
    play(B, sport, era, pos, i, { floor: i % 2 ? 6 : 3, maxSeasons }, { season: (c, s) => {
      T.seasons++; if (s.award) T.award++; if (s.mvp || (s.award && /MVP/.test(s.awardName ?? ''))) T.mvp++
      if (c.seasons.length === 1) { T.rookies++; if (s.roy) T.roy++ }
      if (s.allPro) T.allPro++; if (s.scoring) T.scoring++
    } })
  }
  console.log(`${sport}/${era}: ${T.seasons} seasons · award ${T.award} (MVP ${T.mvp}) · All-Pro/All-NBA ${T.allPro} · scoring titles ${T.scoring} · ROY ${T.roy} of ${T.rookies} rookies`)
}
await B.server.close(); process.exit(0)
