// QA: a career on a club that moves, is renamed, or folds: he is put on the club after the draft and re-signs every
// time; the club he is with each season must exist that season and be the right successor, with the move in the news.
//   node scripts/eras/qa/relocate.mjs <sport> <era> <CLUB,CLUB,...> [pos]
import { boot, buildFor, ME } from './drive.mjs'
const [sport, era, clubs, posArg] = process.argv.slice(2)
const B = await boot(), { C, E, AS, seeded } = B
await C.ensureEra(sport, era)
for (const club of clubs.split(',')) {
  const pos = posArg ?? (sport === 'nfl' ? 'k' : 'guard'), real = Math.random; Math.random = seeded(`rel-${club}`)
  const line = [], notes = []
  try {
    let c = C.newCareer({ sport, pos, build: buildFor(C.SPORT[sport], pos, seeded(`relb-${club}`), 9), name: ME, owner: 'Guest', games: 'off', era, start: 'draft' })
    c = C.runDraft(C.setupInterviews(C.skipCombine(c)))
    const key = C.sportKey(c), roster = C.makeRoster(club, key)
    c = { ...c, team: club, roster, fit: C.teamFit(club, c.pos, { roster, name: c.name, sport: key }) }
    for (let y = 0; y < 30; y++) {
      const S = C.sportOf(c), t = S.teams.find(x => x.short === c.team)
      if (!t) notes.push(`${c.season}: HIS CLUB ${c.team} IS NOT A CLUB THIS SEASON (teamOf says ${S.teamOf(c.team).name})`)
      if (c.fit?.name && t && c.fit.name !== t.name) notes.push(`${c.season}: fit.name "${c.fit.name}" but the club is "${t.name}"`)
      const mates = S.groups.flatMap(g => (c.roster?.[g] ?? []).map(p => p.name)).filter(n => n !== ME)
      const realMates = new Set(S.groups.flatMap(g => S.pool[g].filter(p => p.team === c.team).map(p => p.name)))
      const strangers = mates.filter(n => !realMates.has(n))
      if (strangers.length) notes.push(`${c.season} ${c.team}: ${strangers.length} of ${mates.length} roster men are not on this club this season (e.g. ${strangers.slice(0, 3).join(', ')})`)
      const tag = `${c.season}:${c.team}`; if (!line.length || line[line.length - 1].split(':')[1] !== c.team) line.push(tag)
      let D; [c, D] = C.startSeason(c)
      let steps = 0
      while (c.active.k < D.total && steps++ < 4000) {
        if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
        if (C.breakNow?.(c)) { c = C.breakRest(c, D); continue }
        if (c.active.asw && !c.active.asw.done) { c = AS.allStarSkip(c); continue }
        if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
        if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
        c = C.advanceWeek(c, D)[0]
      }
      c = C.finishRegular(c, D)
      let g = 0
      while (c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done' && g++ < 14) c = C.playoffRound(c, 0.7, C.playoffGame(c, c.active.po), true, null)
      if (c.phase === 'season') c = C.bookSeason(c)
      if (C.mustRetire(c)) break
      if (c.offers?.length) c = C.signOffer(c, c.offers.find(o => o.team === c.team) ?? c.offers[0])
      if (c.contract.left <= 0) break
      const was = c.team
      c = C.nextSeason(c)
      if (c.team !== was) notes.push(`${c.season}: ${was} -> ${c.team} | news: ${(c.off?.news ?? []).filter(n => /move|name|become|no more|adds/.test(n)).join(' / ') || '(no line)'} | events: ${c.events.filter(e => e.year === c.year || e.year === c.year + 1).map(e => e.text).filter(t => /move|name|become|no more/.test(t)).join(' / ') || '(none)'}`)
    }
  } catch (e) { notes.push(`CRASH ${e.message} ${e.stack.split('\n')[1]}`) }
  Math.random = real
  console.log(`${club}: ${line.join(' > ')}`); notes.forEach(n => console.log('    ', n))
}
await B.server.close(); process.exit(0)
