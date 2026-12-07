// QA: the record book a career chases, by season: every mark, holder and year shown, for a fact-check.
//   node scripts/eras/qa/records.mjs <sport> <era> [years comma list]
import { boot, buildFor, POS, ME } from './drive.mjs'
const [sport, era, ys] = process.argv.slice(2)
const B = await boot(), { C, E, seeded } = B
await C.ensureEra(sport, era)
const D = E.eraData(sport, era), first = E.eraFirstSeason(sport, era)
const years = ys ? ys.split(',').map(Number) : [first, first + 2, first + 5, first + 8, first + 12, first + 16, first + 20]
const seen = new Map()
for (const pos of POS[sport]) {
  let c = C.newCareer({ sport, pos, build: buildFor(C.SPORT[sport], pos, seeded(`rec-${pos}`), 8), name: ME, owner: 'Guest', games: 'off', era, start: 'draft' })
  c = C.runDraft(C.setupInterviews(C.skipCombine(c)))
  for (const y of years) {
    const cc = { ...c, season: y, year: y - first }
    let rows = []
    try { rows = [...C.seasonRecordsFor(cc).map(x => ({ ...x, kind: 'season' })), ...C.careerRecordsFor(cc).map(x => ({ ...x, kind: 'career' }))] } catch (e) { console.log('THREW', pos, y, e.message); continue }
    for (const x of rows) { const k = `${pos} | ${x.kind} | ${x.label} | ${x.value} | ${x.holder}`; const b = seen.get(k) ?? []; b.push(y); seen.set(k, b) }
  }
}
for (const [k, v] of [...seen].sort()) console.log(`${k}   << shown in ${v.join(',')}`)
await B.server.close(); process.exit(0)
