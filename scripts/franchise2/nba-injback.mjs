// NBA Franchise: a man back from an injury walks back into the rotation where he belongs, with the GM's own order
// set (Team.rot), without the GM pressing AUTO (player report 12-02: "after a player comes off injury, they don't show
// up on the lineup until you press auto")
//   bash scripts/franchise2/run.sh scripts/franchise2/nba-injback.mjs
import * as N from '../../src/lib/franchise2/nba/index'
import { rotOrder, swapRot } from '../../src/components/franchise2/nba/rotOrder'
const opts = { playoff: false }
let bad = 0
const fresh = (seed, team) => { const F = N.createNbaFranchise({ seed, team, owner: 'G' }); N.simTo(F, 6); for (const p of F.teams[team].r) delete p.inj; return F }
const mins = F => Object.fromEntries(N.CAP_SIM.rotationOf(F, F.team, opts).map(x => [x.i, x.min]))
const line = (F, tag) => { const m = mins(F); console.log(`  ${tag}: ` + rotOrder(F, opts).map((p, k) => `${k + 1}.${p.n.split(' ').pop()} ${Math.round(m[p.i] ?? 0)}`).join(' | ')) }
const heal = (F, p) => { p.inj.g = 1; p.inj.m = 1; N.CAP_SIM.tickInjuries(F, F.team) }
const t = (name, ok, why) => { console.log(`${ok ? 'ok  ' : 'BAD '} ${name}${ok ? '' : '  ' + why}`); if (!ok) bad++ }
for (const [seed, team] of [['ib1', 'GSW'], ['ib2', 'BOS'], ['ib3', 'DEN'], ['ib4', 'OKC']]) {
  console.log(`${team}`)
  // 1. the report: a starter hurt, the GM moves two bench men while he's out (his first order), the starter heals
  {
    const F = fresh(seed, team), T = F.teams[team]
    const o0 = rotOrder(F, opts).map(p => p.i), m0 = mins(F), star = o0[0]
    const p = T.r.find(x => x.i === star); p.inj = { g: 5, k: 'sprained ankle' }
    const o1 = rotOrder(F, opts).map(x => x.i); swapRot(F, o1[7], o1[8], opts)
    line(F, 'star out, GM swapped 8/9')
    heal(F, p)
    line(F, 'star back')
    const m1 = mins(F)
    t('starter back starts', rotOrder(F, opts).slice(0, 5).some(x => x.i === star) && N.CAP_SIM.rotationOf(F, team, opts).find(x => x.i === star)?.st, 'not in the five')
    t('starter back plays his minutes', Math.abs((m1[star] ?? 0) - m0[star]) < 3, `${m1[star]} vs ${m0[star]}`)
  }
  // 2. an old save: the hurt man stored at the end of the GM's order
  {
    const F = fresh(seed, team), T = F.teams[team]
    const o0 = rotOrder(F, opts).map(p => p.i), m0 = mins(F), six = o0[5]
    T.rot = [...o0.filter(i => i !== six), six]
    const p = T.r.find(x => x.i === six); p.inj = { g: 2, k: 'illness' }
    heal(F, p)
    line(F, 'sixth man back (old save)')
    t('sixth man back in the rotation', (mins(F)[six] ?? 0) > m0[six] - 4, `${mins(F)[six]} vs ${m0[six]}`)
  }
  // 3. the GM's own starter, placed by him: hurt and back, the same place
  {
    const F = fresh(seed, team), T = F.teams[team]
    let o = rotOrder(F, opts).map(p => p.i); swapRot(F, o[4], o[6], opts)
    o = rotOrder(F, opts).map(p => p.i)
    const mine = o[4], p = T.r.find(x => x.i === mine); p.inj = { g: 3, k: 'sore shoulder' }
    heal(F, p)
    t('GM-placed starter back in his place', rotOrder(F, opts).map(x => x.i).join() === o.join(), 'order changed')
  }
  // 4. a man the GM put higher than the coach keeps the GM's place
  {
    const F = fresh(seed, team), T = F.teams[team]
    let o = rotOrder(F, opts).map(p => p.i); swapRot(F, o[0], o[10], opts)
    o = rotOrder(F, opts).map(p => p.i)
    const lift = o[0], p = T.r.find(x => x.i === lift); p.inj = { g: 2, k: 'illness' }
    heal(F, p)
    t('GM-lifted man keeps his place', rotOrder(F, opts)[0].i === lift, 'moved')
  }
  // 5. the sim agrees: a played game starts the man back
  {
    const F = fresh(seed, team), T = F.teams[team]
    const o0 = rotOrder(F, opts).map(p => p.i), star = o0[1]
    const p = T.r.find(x => x.i === star); p.inj = { g: 3, k: 'sprained wrist' }
    const o1 = rotOrder(F, opts).map(x => x.i); swapRot(F, o1[6], o1[7], opts)
    heal(F, p)
    const g = F.sched.find(x => x.hs == null && (x.h === team || x.a === team))
    const r = N.CAP_SIM.simGame(F, g.h, g.a, { seed: 'ib' })
    const l = r.box[team].find(x => x.i === star)
    t('the game starts him', !!l?.st && l.min > 20, JSON.stringify(l && { st: l.st, min: l.min }))
  }
}
// a season played night by night with the GM's order set: every rotation man back from an injury plays his minutes
// again the first night he's healthy (within 6 of what he played before he was hurt, or of the coach's minutes tonight)
{
  const F = N.createNbaFranchise({ seed: 'ibs', team: 'LAL', owner: 'G' }), T = F.teams.LAL
  const o = rotOrder(F, opts).map(p => p.i); swapRot(F, o[8], o[9], opts)
  let stuck = 0, back = 0
  const before = {}, out = new Set()
  let m = mins(F)
  for (let d = 0; d < F.days; d++) {
    N.simTo(F, d + 1)
    const now = mins(F), rot = T.rot, bk = T.bk; T.rot = null; const c = mins(F); T.rot = rot; if (bk) T.bk = bk
    for (const p of T.r) {
      if (p.tw) continue
      if (p.inj?.g > 0) { if (!out.has(p.i)) { out.add(p.i); before[p.i] = m[p.i] ?? 0 } continue }
      if (!out.has(p.i)) continue
      out.delete(p.i)
      if (before[p.i] < 12) continue
      back++
      const ok = (now[p.i] ?? 0) >= Math.min(before[p.i], c[p.i] ?? 0) - 6
      if (!ok) { stuck++; console.log(`  day ${d}: ${p.n} back, played ${before[p.i]} before, ${now[p.i] ?? 0} now (coach ${c[p.i] ?? 0})`) }
    }
    m = now
  }
  t(`season: rotation men back from an injury, at their minutes again (${back - stuck} of ${back})`, back > 0 && stuck === 0, 'some')
}
console.log(bad ? `${bad} BAD` : 'all ok')
process.exit(bad ? 1 : 0)
