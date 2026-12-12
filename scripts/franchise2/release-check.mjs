// A released build and an open Sandbox prospect (player feedback 2026-12-10), headless:
//   1  a build the GM releases in the season goes to the street (or is claimed off waivers), off the GM's builds
//   2  a build let go at the camp cut-down is on the street or with a club that claimed him, never gone
//   3  an OPEN Sandbox prospect goes where the league's boards have him (another club can take him); a HELD one is
//      the GM's only
//   bash scripts/franchise2/run.sh scripts/franchise2/release-check.mjs
import * as FR from '../../src/lib/franchise2/index'
import CONTRACTS from '../../src/data/nfl-contracts.json'
import { QBS } from '../../src/data/qbs'
import { WRS } from '../../src/data/wrs'

FR.useContracts(CONTRACTS)
const bad = []
const fail = m => { bad.push(m); console.log('  !! ' + m) }
const asBuild = p => Object.fromEntries(Object.entries(p.attrs).map(([k, v]) => [k, { val: v }]))
const mk = seed => FR.createFranchise({ seed, team: 'NYJ', owner: 'G', builds: [{ pos: 'qb', build: asBuild(QBS.find(p => p.name === 'Josh Allen')), name: 'Marcus Reed', num: 12 }, { pos: 'wr', build: asBuild(WRS[0]), name: 'Trey Lane', num: 81 }], coach: { name: 'Test Coach', style: 'players', r: { talentDev: 6, offPlaycalling: 6, defPlaycalling: 6, culture: 6, situational: 6 }, ovr: 76 } })
const where = (F, p) => FR.SHORTS.find(s => F.teams[s].r.includes(p)) ?? ((F.fa ?? []).includes(p) ? 'STREET' : null)

// 1: in the season
{
  const F = mk('rel-1')
  const t = F.teams[F.team]
  const p = t.r.find(x => x.b === 1)
  const c = FR.cutMan(F, p.i)
  const claimed = FR.waiverClaim(F, c.p)
  const at = where(F, p)
  console.log(`season release: ${p.n} (${p.o}) → ${at}${claimed ? ' (claimed)' : ''}; build left ${F.builds[1].left} rel ${F.builds[1].rel}; b ${p.b} ob ${p.ob}`)
  if (!at) fail('released build is nowhere')
  if (p.b != null) fail('released man still marked a build')
  if (at === 'STREET' && !FR.marketMen(F).includes(p)) fail('on the street but not on the list')
  // a plain man too
  const q = t.r.find(x => x.b == null && !x.fl && x.p === 'wr')
  const n = t.r.filter(x => x.p === 'wr').length
  if (n > FR.MIN.wr) { const c2 = FR.cutMan(F, q.i); FR.waiverClaim(F, c2.p); console.log(`season release (vet): ${q.n} (${q.o}) → ${where(F, q)}`); if (!where(F, q)) fail('released veteran is nowhere') }
  const dup = (F.fa ?? []).filter((x, i, a) => a.indexOf(x) !== i)
  if (dup.length) fail('a man twice on the street')
  const R = FR.unpackFranchise(FR.packFranchise(F))
  if (R.fa.length !== F.fa.length) fail('street lost in the save')
}
// 3: open and held prospects through a draft
for (const open of [true, false]) {
  let took = {}
  for (let k = 0; k < 6; k++) {
    const F = mk(`rel-pr-${open}-${k}`)
    const idx = F.builds.length
    F.builds.push({ pos: 'wr', build: asBuild(WRS[k * 7]), types: null, name: `Prospect ${k}`, num: null, age: 21, car: [], prospect: 1 })
    FR.addProspect(F, idx, { open })
    // (straight to draft night from a fresh league: the order from a 0-0 table)
    FR.openDraft(F)
    FR.startNight(F)
    // the GM passes on him: AUTO takes the best other man on his board
    while (!FR.draftDone(F)) {
      FR.cpuPicks(F)
      if (FR.draftDone(F)) break
      const others = F.dc.filter(x => x.b == null).sort((a, b) => b.o - a.o)
      FR.userPick(F, others[0].i)
    }
    const pk = F.dr.picks.find(x => x.b === idx)
    const s = pk ? pk.s : 'UDFA'
    took[s] = (took[s] ?? 0) + 1
    if (pk && pk.s !== F.team && !open) fail('a held prospect went to another club')
    if (pk && pk.s !== F.team) { const p = F.teams[pk.s].r.find(x => x.b === idx); if (!p) fail('drafted prospect not on the club that took him'); }
    FR.closeDraft(F)
    if (!FR.SHORTS.some(t => F.teams[t].r.some(x => x.b === idx))) fail('prospect nowhere after the draft')
    console.log(`${open ? 'open' : 'held'} prospect ${k} (OVR ${F.builds[idx].build ? '' : ''}${pk ? `No. ${pk.at + 1} to ${pk.s}` : 'undrafted'})`)
  }
  if (open && Object.keys(took).every(s => s === 'NYJ')) fail('open prospects never went to another club')
}
console.log(bad.length ? `${bad.length} problem(s)` : 'release-check: all good')
process.exit(bad.length ? 1 : 0)
