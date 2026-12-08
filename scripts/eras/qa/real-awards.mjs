// QA: the league's award races each season of an era, with him out of them (a bench player with no line): does the
// voters' winner match the real one? MVP (and NFL OPOY/DPOY, NBA DPOY) by season, the real winner beside it.
//   node scripts/eras/qa/real-awards.mjs [sport] [era]
import { boot, buildFor } from './drive.mjs'
const B = await boot(), { C, E, seeded } = B
const args = process.argv.slice(2)
let hit = 0, all = 0
const tally = {}
const out = []
for (const [sport, era] of [['nfl', '60s'], ['nfl', '90s'], ['bucket', '60s'], ['bucket', '90s']]) {
  if (args[0] && args[0] !== sport) continue
  if (args[1] && args[1] !== era) continue
  await C.ensureEra(sport, era)
  const D = E.eraData(sport, era), pos = sport === 'nfl' ? 'ol' : 'guard'
  let c = C.newCareer({ sport, pos, build: buildFor(C.SPORT[sport], pos, seeded('ra'), 0, 3), name: 'Cole Norwood', owner: 'Guest', games: 'off', era })
  c = C.setupInterviews(C.skipCombine(c)); c = C.runDraft(c)
  let h = 0, n = 0
  for (let y = D.first; y <= D.last; y++) {
    const season = y - (sport === 'bucket' ? 1 : 0)
    const T = E.eraTable(sport, era, y)
    const team = E.eraNextClub ? T.era.find(c.team)?.short ?? T.teams[0].short : c.team
    const c2 = { ...c, season, team, phase: 'season', roster: null, league: null, seasons: [], year: y - D.first }
    c2.roster = C.rosterOf ? C.rosterOf(c2, team) : null
    const H = D.honors?.[y] ?? {}, nm = i => (i == null ? '-' : Array.isArray(i) ? i.map(j => D.nameIn(j, y)).join('/') : D.nameIn(i, y))
    let line
    try {
      if (sport === 'nfl') {
        const v = C.__race.vote(c2, {}, 0, 0)
        const w = A => v[A]?.rows?.find(r => !r.me)?.name ?? '-'
        const real = E.leagueOf(T, team) === 'AFL' ? H.aflMvp : H.mvp, ok = w('MVP') === nm(real)
        n++; if (ok) h++
        for (const [A, k] of [['OPOY', 'opoy'], ['DPOY', 'dpoy']]) if (H[k] != null && E.eraHas(T, A)) { tally[A] ??= [0, 0]; tally[A][1]++; if (w(A) === nm(H[k])) tally[A][0]++ }
        line = `${y} MVP ${w('MVP')}${ok ? '' : `  (real: ${nm(real)})`} | OPOY ${w('OPOY')} (${nm(H.opoy)}) | DPOY ${w('DPOY')} (${nm(H.dpoy)})`
      } else {
        const v = C.__race.hoopAwards(c2, { gp: 0, ppg: 0, rpg: 0, apg: 0 }, { wins: 0 }, [], false)
        const w = A => (v?.[A]?.rows ?? v?.[A])?.find?.(r => !r.me)?.name ?? '-'
        // (basketball's MVP isn't a ballot here: the league's is the real one unless he wins it. The teams and the DPOY are)
        const ok = H.dpoy == null || w('DPOY') === nm(H.dpoy)
        if (H.dpoy != null) { n++; if (ok) h++ }
        const first = (v.allNba?.rows ?? []).slice(0, 5).map(r => r.name), real1 = (H.allNba?.[0] ?? []).map(i => nm(i))
        const all = (v.allNba?.rows ?? []).slice(0, 5 * (H.allNba?.length ?? 0)).map(r => r.name), realAll = (H.allNba ?? []).flat().map(i => nm(i))
        tally.nba1 ??= [0, 0]; tally.nba1[0] += first.filter(x => real1.includes(x)).length; tally.nba1[1] += real1.length
        tally.nbaAll ??= [0, 0]; tally.nbaAll[0] += all.filter(x => realAll.includes(x)).length; tally.nbaAll[1] += realAll.length
        line = `${y} DPOY ${w('DPOY')}${ok ? '' : `  (real: ${nm(H.dpoy)})`} | All-NBA 1st ${first.filter(x => real1.includes(x)).length}/${real1.length}: ${first.join(', ')}`
      }
    } catch (e) { line = `${y} ERR ${e.message}` }
    out.push(`${sport}/${era} ${line}`); console.log(`${sport}/${era} ${line}`)
  }
  console.log(`${sport}/${era}: the real MVP won ${h} of ${n}`); hit += h; all += n
}
console.log(`ALL: ${hit}/${all}`, JSON.stringify(tally))
await B.server.close(); process.exit(0)
