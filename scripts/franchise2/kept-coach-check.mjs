// KEEP THE COACH (the setup's other way, coach.js / nba/coach.js keptCoach): the team's real head coach stays on as
// the GM's coach. Checks every team in both leagues: he is the staff's head coach (mine), his own ratings, not also out
// of work in the pool, and a save that keeps him plays seasons and offseasons through (fired, hired away, the carousel).
//   bash scripts/franchise2/run.sh scripts/franchise2/kept-coach-check.mjs
import * as FR from '../../src/lib/franchise2/index'
import * as NB from '../../src/lib/franchise2/nba/index'

const fail = m => { throw new Error(m) }
// every team: who he is on day one
for (const team of FR.STAFF_TEAMS) {
  const real = FR.realHC(team), coach = FR.keptCoach(team, FR.FIRST_YEAR)
  if (!coach || coach.name !== real.name) fail(`football ${team}: no kept coach`)
  const F = FR.createFranchise({ seed: `kept-${team}`, team, slot: 0, owner: 'Guest', builds: [], coach })
  const M = FR.staffMen(F, team)
  if (!M.hc?.mine || M.hc.n !== real.name || !M.hc.real) fail(`football ${team}: head coach is ${M.hc?.n}`)
  if (F.cpool.some(c => c.n === real.name)) fail(`football ${team}: ${real.name} also in the pool`)
  if (FR.coachOf(F, team).r.offPlaycalling !== real.attrs.offPlaycalling) fail(`football ${team}: ratings`)
}
for (const team of NB.NC.STAFF_TEAMS) {
  const real = NB.NC.realHC(team), coach = NB.NC.keptCoach(team, NB.FIRST_YEAR)
  if (!coach || coach.name !== real.name) fail(`nba ${team}: no kept coach`)
  const F = NB.createNbaFranchise({ seed: `kept-${team}`, team, slot: 0, owner: 'Guest', builds: [], coach })
  const M = NB.NC.staffMen(F, team)
  if (!M.hc?.mine || M.hc.n !== real.name || !M.hc.real) fail(`nba ${team}: head coach is ${M.hc?.n}`)
  if (real.shot && !M.hc.shot) fail(`nba ${team}: his headshot is lost`)
  if (F.cpool.some(c => c.n === real.name)) fail(`nba ${team}: ${real.name} also in the pool`)
}
console.log(`day one: ${FR.STAFF_TEAMS.length} football and ${NB.NC.STAFF_TEAMS.length} NBA teams keep their head coach`)

// a few seasons with him (job security off, so he can be fired or hired away)
function fbSeason(F) {
  while (F.phase === 'season') { FR.playWeek(F, { moments: false }); if (F.ev) FR.chooseEvent(F, 0) }
  FR.intoPlayoffs(F)
  while (F.phase === 'playoffs') { if (FR.userAlive(F)) FR.playWeek(F, { moments: false }); else FR.simPlayoffs(F) }
}
function fbOff(F) {
  FR.closeCarousel(F); FR.ageLeague(F); FR.openResign(F)
  for (const id of [...F.rs]) { const p = F.teams[F.team].r.find(x => x.i === id); FR.resignOne(F, id, FR.optionDue(p) ? 'decline' : p.b != null || p.o >= 76) }
  FR.openFA(F); while (F.fad) FR.nextFADay(F)
  FR.openDraft(F); FR.startNight(F); FR.simRest(F); FR.closeDraft(F); FR.newSeason(F)
}
for (const team of ['KC', 'NYG']) {
  const F = FR.createFranchise({ seed: `kept-run-${team}`, team, slot: 0, owner: 'Guest', builds: [], coach: FR.keptCoach(team, FR.FIRST_YEAR) })
  FR.setRules(F, { job: false })
  for (let y = 0; y < 3; y++) {
    fbSeason(F); FR.closeSeason(F)
    if (F.job && !FR.takeJob(F, F.job.offers[0])) fail('football takeJob failed')
    fbOff(F)
  }
  const M = FR.staffMen(F, F.team)
  console.log(`football ${team}: ${F.year}, ${F.team}, HC ${M.hc.n} age ${M.hc.ag}`)
}
for (const team of ['BOS', 'BKN']) {
  const F = NB.createNbaFranchise({ seed: `kept-run-${team}`, team, slot: 0, owner: 'Guest', builds: [], coach: NB.NC.keptCoach(team, NB.FIRST_YEAR) })
  F.jobRisk = 1
  for (let y = 0; y < 3; y++) {
    NB.simTo(F, F.days); NB.startPostseason(F); NB.simPostseason(F); NB.closeSeason(F)
    if (F.job && !NB.NC.takeJob(F, F.job.offers[0])) fail('nba takeJob failed')
    while (F.phase === 'off') NB.nextStep(F)
    for (const s of NB.SHORTS) if (!F.staff[s].hc) fail(`nba ${s} without a head coach`)
  }
  const M = NB.NC.staffMen(F, F.team)
  console.log(`nba ${team}: ${F.year}, ${F.team}, HC ${M.hc.n} age ${M.hc.ag}`)
}
console.log('ok')
