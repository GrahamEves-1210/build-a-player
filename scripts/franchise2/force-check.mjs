// SANDBOX FORCE TRADES (owner 12-02), headless: a lopsided deal the other team turns down is forced through in
// Sandbox only, with the league's rules (cap, roster) still holding. Football and NBA.
//   FR_TMP=<tmp> bash scripts/franchise2/run.sh scripts/franchise2/force-check.mjs
import * as FR from '../../src/lib/franchise2/index'
import { forceTrade as fbForce } from '../../src/lib/franchise2/trades'
import CONTRACTS from '../../src/data/nfl-contracts.json'
import * as N from '../../src/lib/franchise2/nba/index'
import { forceTrade as nbaForce } from '../../src/lib/franchise2/nba/trades'
FR.useContracts(CONTRACTS)
let bad = 0
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) bad++ }

// football: a backup for their best player
{
  const F = FR.createFranchise({ seed: 'force-fb', team: 'NYJ', owner: 'G', builds: [] })
  const s = 'KC'
  const star = [...F.teams[s].r].filter(p => !FR.tradeable(F, s, p)).sort((a, b) => b.o - a.o)[0]
  const mine = [...F.teams[F.team].r].filter(p => p.b == null && !FR.tradeable(F, F.team, p) && p.p === star.p).sort((a, b) => a.o - b.o)[0]
    ?? [...F.teams[F.team].r].filter(p => p.b == null && !FR.tradeable(F, F.team, p)).sort((a, b) => a.o - b.o)[0]
  const give = { pl: [mine.i], pk: [] }, get = { pl: [star.i], pk: [] }
  const r = FR.proposeTrade(F, s, give, get)
  ok(!r.ok, `football: ${s} turn down ${mine.n} for ${star.n} (${r.say})`)
  ok(!fbForce(F, s, give, get).ok, 'football: no force outside Sandbox')
  F.sandbox = true
  let f = fbForce(F, s, give, get)
  // (the cap still holds in Sandbox: dead money on his deal can stop it; with no cap it goes)
  if (!f.ok) { console.log(`     cap on: ${f.text}`); F.noCap = 1; f = fbForce(F, s, give, get) }
  ok(f.ok && F.teams[F.team].r.some(p => p.i === star.i) && F.teams[s].r.some(p => p.i === mine.i), `football: forced in Sandbox (${f.line ?? f.text})`)
}
// NBA: a bench man for their best player
{
  const F = N.createNbaFranchise({ seed: 'force-nba', team: 'WAS', owner: 'G' })
  const C = N.CAP_SIM, b = 'DEN'
  const star = [...F.teams[b].r].filter(p => !C.whyNot(F, b, p) && !p.tw).sort((x, y) => y.o - x.o)[0]
  // (salary that matches: the GM's men, cheapest first, until the deal is legal)
  const pool = [...F.teams[F.team].r].filter(p => !p.tw && !C.whyNot(F, F.team, p)).sort((x, y) => x.o - y.o)
  let deal = null
  for (let k = 1; k <= 4 && !deal; k++) for (let i = 0; i + k <= pool.length && !deal; i++) {
    const d = { a: F.team, b, ga: pool.slice(i, i + k).map(p => p.i), gb: [star.i], pa: [], pb: [] }
    if (C.checkTrade(F, d).ok) deal = d
  }
  ok(!!deal, `nba: a legal deal for ${star.n}`)
  if (deal) {
    const r = C.proposeTrade(F, deal)
    ok(!r.ok, `nba: ${b} turn it down (${r.say})`)
    ok(!nbaForce(F, deal).ok, 'nba: no force outside Sandbox')
    F.sandbox = true
    const f = nbaForce(F, deal)
    ok(f.ok && F.teams[F.team].r.some(p => p.i === star.i), `nba: forced in Sandbox (${f.line ?? f.text})`)
    const illegal = { a: F.team, b, ga: [], gb: [F.teams[b].r.filter(p => !p.tw).sort((x, y) => y.$ - x.$)[0].i], pa: [], pb: [] }
    ok(!nbaForce(F, illegal).ok, `nba: an illegal deal (salary in, nothing out) still blocked: ${nbaForce(F, illegal).text}`)
  }
}
console.log(bad ? `${bad} FAILED` : 'all ok')
process.exit(bad ? 1 : 0)
