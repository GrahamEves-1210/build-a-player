// NBA Franchise: a save at the summer's lottery stop (the season played, the lottery drawn), its class with a
// generational prospect, and a few men on the board scouted once and in full. For the browser checks of the lottery
// screen and the scouting report: paste the JSON it writes into localStorage bap_frnba_slot_<slot>.
//   bash scripts/franchise2/run.sh scripts/franchise2/nba-lotfixture.mjs <out.json> [team=UTA]
import { writeFileSync } from 'node:fs'
import * as N from '../../src/lib/franchise2/nba/index'
const OUT = process.argv[2], TEAMX = process.argv[3] ?? 'UTA'
let F = null
for (let k = 0; k < 60 && !F; k++) {
  const X = N.createNbaFranchise({ seed: `lotfx-${k}`, team: TEAMX, owner: 'QA' })
  if (X.dc[0]?.gen) F = X
}
N.simTo(F, F.days); N.startPostseason(F); N.simPostseason(F); N.closeSeason(F)
while (F.off.step !== 'lottery') N.nextStep(F)
F.dc[1].sc = 1; F.dc[2].sc = 2; F.dc[3].sc = 2; F.dc[0].sc = 2
F.sp = 6
console.log(`seed ${F.seed}: ${F.dc[0].n} (${F.dc[0].p}, OVR ${F.dc[0].o}) · lottery ${F.lot.order.slice(0, 4).join(' ')} · ${N.lotteryText(F.lot).join(' · ')}`)
writeFileSync(OUT, N.packNba(F))
