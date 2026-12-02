// SANDBOX RATING EDITS (owner 12-02): any man's rating set from his page, football and NBA; his OVR follows.
//   FR_TMP=<tmp> bash scripts/franchise2/run.sh scripts/franchise2/rating-edit-check.mjs
import * as FR from '../../src/lib/franchise2/index'
import CONTRACTS from '../../src/data/nfl-contracts.json'
import * as N from '../../src/lib/franchise2/nba/index'
FR.useContracts(CONTRACTS)
let bad = 0
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) bad++ }
{
  const F = FR.createFranchise({ seed: 'edit-fb', team: 'NYJ', owner: 'G', builds: [] })
  const p = [...F.teams.KC.r].sort((a, b) => b.o - a.o)[0]
  const T = Object.keys(FR.ratingsOf(p))
  const was = p.o
  for (const t of T) FR.setRating(F, p.i, t, 0)
  ok(p.o < was - 20, `football: ${p.n} (${p.p}) all F: OVR ${was} -> ${p.o}`)
  ok(T.every(t => FR.ratingsOf(p)[t].val === 0), 'football: every rating reads F')
  for (const t of T) FR.setRating(F, p.i, t, 11)
  ok(p.o >= 95, `football: all S: OVR ${p.o}`)
  ok(T.every(t => FR.ratingsOf(p)[t].val === 11), 'football: every rating reads S')
}
{
  const F = N.createNbaFranchise({ seed: 'edit-nba', team: 'NYK', owner: 'G', builds: [] })
  const p = [...F.teams.BOS.r].sort((a, b) => b.o - a.o)[0]
  const was = p.o, T = Object.keys(p.a)
  for (const k of T) N.setManRating(F, p.i, k, 0)
  ok(p.o < was - 20, `nba: ${p.n} all F: OVR ${was} -> ${p.o}`)
  for (const k of T) N.setManRating(F, p.i, k, 11)
  ok(p.o >= 95, `nba: all S: OVR ${p.o}`)
}
console.log(bad ? `${bad} FAILED` : 'all good')
