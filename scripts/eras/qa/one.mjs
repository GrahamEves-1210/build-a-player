// QA: one career, printed season by season. node scripts/eras/qa/one.mjs <sport> <era> <pos> [seed=0] [floor=8] [wild=0] [dumpSeasonIndex]
import { boot, play } from './drive.mjs'
const [sport, era, pos, seed = '0', floor = '8', wild = '0', dump] = process.argv.slice(2)
const B = await boot(), { C, E } = B
await C.ensureEra(sport, era)
const res = play(B, sport, era, pos, Number(seed), { floor: Number(floor), wild: wild === '1' }, {
  season: (c, s, D) => {
    const S = C.sportOf({ ...c, season: s.season, phase: 'season' })
    const st = Object.entries(s.stats ?? {}).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${k} ${v}`).join(' ')
    console.log(`${s.season} ${s.team} age ${s.age} ovr ${s.ovr} ${s.role} ${s.wins}-${s.losses} of ${D.total}${s.playoffs ? ' PO' : ''}${s.champion ? ' CHAMP' : ''} rounds ${JSON.stringify((s.rounds ?? []).map(x => `${x.round}:${x.won ? 'W' : 'L'}`))} pay ${C.moneyText(c, s.pay ?? 0, s.season)} | ${st} | award ${s.awardName ?? s.award ?? '-'} pb ${s.proBowl} ap ${s.allPro} recs ${JSON.stringify(s.records ?? [])}`)
    if (dump != null && c.seasons.length - 1 === Number(dump)) console.log(JSON.stringify(s, null, 1).slice(0, 6000))
  },
  crash: (e, c, w) => console.log('CRASH', w, c?.season, e.stack.split('\n').slice(0, 5).join(' | ')),
})
const c = res.c
if (c) { console.log('ended', res.ended, '| legacy', JSON.stringify(C.legacyOf(c)).slice(0, 300), '| hof', JSON.stringify(c.hof), '| earned', C.earningsText(c)); console.log('totals', JSON.stringify(C.careerTotals(c)).slice(0, 900)) }
await B.server.close(); process.exit(0)
