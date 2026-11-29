// The franchise's one-season records by spot (awards.js SPOT_RECS, History's FRANCHISE RECORDS): sacks by a DT and
// by a linebacker, interceptions by a corner and by a safety, beside the team's overall marks. Plays a few seasons and
// checks each spot's record is held by a man at that spot on the team, is the best season at that spot, and is
// never above the overall mark for the stat.
//   FR_TMP=/tmp/fr2-rec bash scripts/franchise2/run.sh scripts/franchise2/spot-records-check.mjs [seasons=3]
import * as FR from '../../src/lib/franchise2/index'
import CONTRACTS from '../../src/data/nfl-contracts.json'

const NS = Number(process.argv[2] ?? 3)
FR.useContracts(CONTRACTS)
let bad = 0
const fail = m => { bad++; console.log('FAIL ' + m) }
const F = FR.createFranchise({ seed: 'records-1', team: 'PIT', owner: 'Guest', builds: [] })
const team = F.team
const best = {}   // the best season at each spot, kept from the league's season lines before they roll over
for (let y = 0; y < NS; y++) {
  while (F.phase === 'season') { FR.playWeek(F, { moments: false }); if (F.ev) FR.chooseEvent(F, 0) }
  FR.intoPlayoffs(F)
  while (F.phase === 'playoffs') FR.playWeek(F, { moments: false })
  const tot = FR.leagueStats(F)
  for (const [k, stat, spot] of FR.SPOT_RECS) for (const p of F.teams[team].r) {
    if (FR.groupOf(p) !== spot) continue
    const v = tot[String(p.i)]?.[stat] ?? 0
    if (v > (best[k]?.[0] ?? 0)) best[k] = [v, p.n, F.year, spot]
  }
  FR.closeSeason(F)
  console.log(`${F.year} ` + [['sck', 'SACKS'], ...FR.SPOT_RECS.map(([k]) => [k, k.toUpperCase()]), ['dint', 'INT']].map(([k, l]) => `${l} ${F.frec?.[k] ? `${F.frec[k][0]} ${F.frec[k][1]} ${F.frec[k][2]}` : '-'}`).join(' · '))
  if (y === NS - 1) break
  FR.closeCarousel(F)
  FR.ageLeague(F); FR.openResign(F)
  for (const id of [...F.rs]) { const p = F.teams[team].r.find(x => x.i === id); FR.resignOne(F, id, FR.optionDue(p) ? (p.o >= 80 ? 'option' : 'decline') : p.o >= 76) }
  FR.openFA(F); while (F.fad) FR.nextFADay(F)
  FR.openDraft(F); FR.startNight(F)
  while (!FR.draftDone(F)) { FR.cpuPicks(F); if (!FR.draftDone(F)) FR.autoPick(F) }
  FR.closeDraft(F); FR.autoCamp(F); FR.newSeason(F)
}
for (const [k, stat] of FR.SPOT_RECS) {
  const r = F.frec?.[k], b = best[k]
  if (!b) { console.log(`${k}: no season at the spot (skipped)`); continue }
  if (!r) { fail(`${k} not kept (best was ${b})`); continue }
  if (r[0] !== b[0] || r[1] !== b[1]) fail(`${k} is ${r} but the best season at the spot was ${b}`)
  if (r[0] > (F.frec[stat]?.[0] ?? 0)) fail(`${k} ${r[0]} is above the overall ${stat} mark ${F.frec[stat]?.[0]}`)
}
console.log(bad ? `${bad} FAILED` : 'franchise records-check: all good')
process.exit(bad ? 1 : 0)
