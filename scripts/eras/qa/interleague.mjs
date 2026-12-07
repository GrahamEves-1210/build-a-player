// QA: 1966-69, two leagues: every way a man changes clubs (deadline deal, trade demand, a new contract) checked for a
// move between the NFL and the AFL, and every game on his schedule / every playoff opponent for the other league.
//   node scripts/eras/qa/interleague.mjs [seeds=12]
import { boot, play, POS } from './drive.mjs'
const B = await boot(), { C, E } = B
await C.ensureEra('nfl', '60s')
const moves = [], cross = { games: 0, sched: 0, po: 0 }, kinds = {}
for (const pos of POS.nfl) for (let i = 0; i < Number(process.argv[2] ?? 12); i++) {
  let lastTeam = null, lastSeason = null
  play(B, 'nfl', '60s', pos, 100 + i, { floor: i % 2 ? 9 : 6, wild: true, maxSeasons: 4 }, {
    stop: (c, where, D) => {
      if (!c.team || c.season > 1969) return
      const S = C.sportOf(c), lg = E.leagueOf(S, c.team)
      if (lastTeam && lastTeam !== c.team) { const was = E.leagueOf(C.sportOf({ ...c, season: lastSeason }), lastTeam); const k = `${where}: ${was}->${lg}`; kinds[k] = (kinds[k] ?? 0) + 1; if (was && lg && was !== lg) moves.push(`${pos}#${100 + i} ${c.season} ${where}: ${lastTeam} (${was}) -> ${c.team} (${lg}) | ${c.events.slice(-1)[0]?.text ?? ''}`) }
      lastTeam = c.team; lastSeason = c.season
      if (where === 'start' && D) { cross.sched += D.games.length; for (const g of D.games) { const o = g.short ?? g.opponent, ol = S.teams.some(t => t.short === o) ? E.leagueOf(S, o) : null; if (ol && ol !== lg) cross.games++ } }
      if (where === 'regular-done' && c.active?.po) for (const rd of c.active.po.rounds ?? []) if (!/Super Bowl/.test(rd.name) && E.leagueOf(S, rd.opp) !== lg) cross.po++
    },
    crash: (e, c, w) => console.log('CRASH', pos, i, w, e.message),
  })
}
console.log('club changes 1966-69 by kind:', JSON.stringify(kinds))
console.log(`regular-season games against the other league: ${cross.games} of ${cross.sched}; playoff rounds before the Super Bowl against the other league: ${cross.po}`)
console.log(`moves between the leagues: ${moves.length}`); moves.slice(0, 12).forEach(m => console.log('  ', m))
await B.server.close(); process.exit(0)
