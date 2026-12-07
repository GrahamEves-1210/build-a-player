// QA: the deadline deal path: his season after an in-season trade (the club's record, the standings, in or out).
//   node scripts/eras/qa/deadline-debug.mjs <sport> <era> <pos> <seed> <floor> [season]
import { boot, play } from './drive.mjs'
const [sport, era, pos, seed, floor, only] = process.argv.slice(2)
const B = await boot(), { C, E } = B
await C.ensureEra(sport, era)
play(B, sport, era, pos, Number(seed), { floor: Number(floor), wild: true }, {
  deadline: (c, D, was) => console.log(`${c.season} DEADLINE: ${was.team} -> ${c.team} at game ${c.active.k} | deadline ${JSON.stringify(c.active.deadline)} | leagues ${E.leagueOf(C.sportOf(c), was.team)} -> ${E.leagueOf(C.sportOf(c), c.team)} | feed: ${(c.active.feed ?? []).slice(-1).map(f => f.note).join(' ')}`),
  regular: (c, D) => { if (only && String(c.season) !== only) return; const S = C.sportOf(c), g = D.games.slice(0, c.active.k), rec = C.teamRecord(c, g); const wins = g.filter(x => x.won).length; const st = E.eraStandings(S, c, rec?.wins ?? wins); console.log(`${c.season} ${c.team}: his games ${wins}-${g.length - wins}, teamRecord ${JSON.stringify(rec)}, deadline ${JSON.stringify(c.active.deadline ?? null)} | standings with the club's wins: made ${st.made} seed ${st.seed} P ${st.fmt.P} byes ${st.fmt.byes} | top of his field: ${st.rows.slice(0, 8).map(x => `${x.short} ${x.w}${x.me ? '*' : ''}`).join(', ')} | seeds ${st.seeds.map(x => x.short).join(',')}`) },
  season: (c, s) => { if (only && String(s.season) !== only) return; console.log(`   booked ${s.season} ${s.team} ${s.wins}-${s.losses} playoffs ${s.playoffs} rounds ${JSON.stringify((s.rounds ?? []).map(x => x.round))} from ${JSON.stringify(s.from ?? null)}`) },
  crash: (e, c, w) => console.log('CRASH', w, e.stack.split('\n').slice(0, 4).join(' | ')),
})
await B.server.close(); process.exit(0)
