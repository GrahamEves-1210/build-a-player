// FRANCHISE: the league rules a player can set (2026-11-19, a player: "no salary cap, injuries off, like in Madden").
// Picked when the franchise is made (Setup's last screen) and changed any time after (the hub, beside Key moments).
//   F.noCap  NO SALARY CAP: the whole league plays without one (owner 11-25): every team signs and keeps whoever it
//            likes; cap room reads as none to worry about (contracts.js capSheet), and no team is over the cap.
//   F.noInj  INJURIES OFF: nobody in the league gets hurt in a game (injury.js rollInjuries); turned off mid-season,
//            the men out now are back.
// A save without them plays with the cap and injuries on, as every save did before.
import { SHORTS } from './league'

//   F.sandbox SANDBOX (2026-11-23: a player couldn't turn it on from Franchise; it only followed the build page's own
//            switch): a build can go into the draft class (Draft.jsx). Set at setup with the rest, changed on the hub.
//   F.jobSafe JOB SECURITY (2026-12-02): on, the head coach is never fired or hired away (carousel.js coachFate). Off,
//            the default, the real league's way.
export const rulesOf = F => ({ cap: !F?.noCap, inj: !F?.noInj, sandbox: !!F?.sandbox, job: !F?.jobRisk })   // (owner 12-02: Job security on by default; F.jobRisk turns firing on)
export function setRules(F, { cap, inj, sandbox, job } = {}) {
  if (cap != null) { if (cap) delete F.noCap; else F.noCap = 1 }
  if (job != null) { if (job) delete F.jobRisk; else F.jobRisk = 1 }
  if (sandbox != null) F.sandbox = !!sandbox
  if (inj != null) {
    if (inj) delete F.noInj
    else {
      F.noInj = 1
      for (const s of SHORTS) for (const p of F.teams?.[s]?.r ?? []) { delete p.in; delete p.ij }
    }
  }
  return rulesOf(F)
}
