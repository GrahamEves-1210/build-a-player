// QA: with him IN the race: a quarterback's great year (modern scale) and a monster one, each season of an era. How often
// does he still win the MVP past the real winner's voters' notice? (He should: a season past the real one's on the numbers.)
//   node scripts/eras/qa/real-awards-me.mjs
import { boot, buildFor } from './drive.mjs'
const B = await boot(), { C, E, seeded } = B
const lines = { great: { passYds: 4700, tds: 40, ints: 9, rushYds: 150, rushTDs: 2 }, monster: { passYds: 5200, tds: 48, ints: 8, rushYds: 200, rushTDs: 3 }, good: { passYds: 4200, tds: 32, ints: 10, rushYds: 100, rushTDs: 1 } }
for (const era of ['60s', '90s']) {
  await C.ensureEra('nfl', era)
  const D = E.eraData('nfl', era)
  let c = C.newCareer({ sport: 'nfl', pos: 'qb', build: buildFor(C.SPORT.nfl, 'qb', seeded('ram'), 0, 11), name: 'Cole Norwood', owner: 'Guest', games: 'off', era })
  c = C.setupInterviews(C.skipCombine(c)); c = C.runDraft(c)
  const won = { great: 0, monster: 0, good: 0 }; let n = 0
  for (let y = D.first; y <= D.last; y++) {
    const T = E.eraTable('nfl', era, y), team = T.era.find(c.team)?.short ?? T.teams[0].short
    const c2 = { ...c, season: y, team, phase: 'season', roster: null, league: null, seasons: [], year: y - D.first }
    n++
    for (const [k, st] of Object.entries(lines)) { const v = C.__race.vote(c2, st, 13, 1); if (v.MVP.place === 1) won[k]++ }
  }
  console.log(`nfl/${era}: he won the MVP with a good year ${won.good}/${n}, a great one ${won.great}/${n}, a monster ${won.monster}/${n}`)
}
// basketball: the MVP and the scoring title against the real winners
const hl = { good: { ppg: 24, rpg: 5, apg: 5, gp: 78 }, great: { ppg: 29, rpg: 6, apg: 7, gp: 80 }, monster: { ppg: 34, rpg: 7, apg: 8, gp: 80 } }
for (const era of ['60s', '90s']) {
  await C.ensureEra('bucket', era)
  const D = E.eraData('bucket', era)
  let c = C.newCareer({ sport: 'bucket', pos: 'guard', build: buildFor(C.SPORT.bucket, 'guard', seeded('ramb'), 0, 11), name: 'Cole Norwood', owner: 'Guest', games: 'off', era })
  c = C.setupInterviews(C.skipCombine(c)); c = C.runDraft(c)
  const won = { good: 0, great: 0, monster: 0 }, sc = { good: 0, great: 0, monster: 0 }; let n = 0
  for (let y = D.first; y <= D.last; y++) {
    const T = E.eraTable('bucket', era, y), team = T.era.find(c.team)?.short ?? T.teams[0].short
    const c2 = { ...c, season: y - 1, team, phase: 'season', year: y - D.first }
    const S = C.sportOf(c2); n++
    for (const [k, st] of Object.entries(hl)) { if (S.award(c2, { wins: 58 }, st)) won[k]++; if (S.scoringTitle(c2, { season: y - 1, year: y - D.first, stats: st })) sc[k]++ }
  }
  console.log(`bucket/${era}: MVP ${JSON.stringify(won)} scoring ${JSON.stringify(sc)} of ${n}`)
}
await B.server.close(); process.exit(0)
