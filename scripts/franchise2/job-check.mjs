// The head coach's job (carousel.js coachFate / takeJob, nba/coach.js the same): how often the GM's coach is fired or
// asked for, and a save that moves keeps going (the offseason, the next season, his old team's new coach).
//   bash scripts/franchise2/run.sh scripts/franchise2/job-check.mjs
import * as FR from '../../src/lib/franchise2/index'
import * as NB from '../../src/lib/franchise2/nba/index'

const coach = { name: 'Coach Reyes', style: 'developer', r: { talentDev: 6, offPlaycalling: 6, defPlaycalling: 6, culture: 5, situational: 6 }, ovr: 76 }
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
let fired = 0, asked = 0, moved = 0, seasons = 0
for (const [k, team] of [['a', 'TEN'], ['b', 'CLE'], ['c', 'NYG'], ['d', 'KC'], ['e', 'PHI'], ['f', 'LV']]) {
  const F = FR.createFranchise({ seed: `job-${k}`, team, slot: 0, owner: 'Guest', builds: [], coach })
  for (let y = 0; y < 5; y++) {
    fbSeason(F); FR.closeSeason(F); seasons++
    if (F.job) {
      const J = F.job, was = F.team
      if (J.k === 'fired') fired++; else asked++
      const to = J.offers[0]
      if (!FR.takeJob(F, to)) throw new Error('takeJob failed')
      moved++
      const T = FR.staffOf(F, F.team)
      if (!T.hc?.mine || FR.staffOf(F, was).hc?.mine) throw new Error('staff not moved')
      console.log(`${F.year} ${J.k.toUpperCase()} ${was} ${J.rec} -> ${F.team} (offers ${J.offers.join(' ')})`)
    }
    fbOff(F)
    if (!FR.staffOf(F, Object.keys(F.teams).find(s => s !== F.team)).hc) throw new Error('a team without a head coach')
  }
}
console.log(`football: ${seasons} seasons · fired ${fired} · asked ${asked} · moved ${moved}`)
// Job security on: never
{
  const F = FR.createFranchise({ seed: 'job-safe', team: 'TEN', slot: 0, owner: 'Guest', builds: [], coach })
  FR.setRules(F, { job: true })
  let any = 0
  for (let y = 0; y < 4; y++) { fbSeason(F); FR.closeSeason(F); if (F.job) any++; fbOff(F) }
  console.log(`football, job security on: ${any} calls in 4 seasons`)
}

// basketball: the summer's carousel (closeSeason runs it)
let nf = 0, na = 0, ns = 0
for (const [k, team] of [['a', 'WAS'], ['b', 'UTA'], ['c', 'BOS'], ['d', 'OKC'], ['e', 'POR'], ['f', 'CHA']]) {
  const F = NB.createNbaFranchise({ seed: `nbjob-${k}`, team, slot: 0, owner: 'Guest', builds: [], coach: { name: 'Coach Reyes', r: { dev: 5, off: 5, def: 5, cul: 5, late: 5 }, style: 'players' } })
  for (let y = 0; y < 4; y++) {
    NB.simTo(F, F.days); NB.startPostseason(F); NB.simPostseason(F); NB.closeSeason(F); ns++
    if (F.job) {
      const J = F.job, was = F.team
      if (J.k === 'fired') nf++; else na++
      if (!NB.NC.takeJob(F, J.offers[0])) throw new Error('nba takeJob failed')
      console.log(`${F.year} NBA ${J.k.toUpperCase()} ${was} ${J.rec} -> ${F.team}`)
      for (const s of NB.SHORTS) if (!F.staff[s].hc) throw new Error(`nba ${s} without a head coach`)
    }
    while (F.phase === 'off') NB.nextStep(F)
  }
}
console.log(`basketball: ${ns} seasons · fired ${nf} · asked ${na}`)
