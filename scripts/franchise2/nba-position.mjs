// NBA Franchise: a position change (position.js). The GM lists a man at another spot; he's re-rated there, the
// rotation and the sim play him there, a reload keeps it, a move back undoes it, his price doesn't move, the summer
// grows him on it, and a man who leaves the roster goes back to his own spot.
//   FR_TMP=/tmp/fr2-pos bash scripts/franchise2/run.sh scripts/franchise2/nba-position.mjs
import * as N from '../../src/lib/franchise2/nba/index'
import { posMoves, movePos, homePos } from '../../src/lib/franchise2/nba/position'
import { baseOvrOf, posAdj, ovrOf } from '../../src/lib/franchise2/nba/skills'
import { scoreOf } from '../../src/lib/franchise2/nba/contracts'
import { ageMan } from '../../src/lib/franchise2/nba/aging'
import { planRotation, dressed, setOf } from '../../src/lib/franchise2/nba/rotation'
import { rngOf } from '../../src/lib/franchise2/rng'

let bad = 0
const fail = m => { bad++; console.log('  FAIL: ' + m) }
const F = N.createNbaFranchise({ seed: 'pos-check', team: 'CHA', owner: 'G' })
const SP = ['PG', 'SG', 'SF', 'PF', 'C']

// 1. an old save (no p.ns anywhere): every man's OVR is his own spot's, nothing moved
{
  let off = 0
  for (const s in F.teams) for (const p of F.teams[s].r) if (posAdj(p) !== 0 || ovrOf(p) !== baseOvrOf(p)) off++
  if (off) fail(`${off} men with an adjustment before any move`)
}

// 2. what the moves cost across the league (every man, every spot one and two over)
{
  const by = {}
  for (const s in F.teams) for (const p of F.teams[s].r) {
    const k0 = SP.indexOf(p.p)
    for (const to of SP) {
      const st = Math.abs(SP.indexOf(to) - k0)
      if (!st || st > 2) continue
      const key = `${p.p}>${to}`;
      (by[key] ??= []).push(posAdj(p, to))
    }
  }
  console.log('move    n    mean  min  max  (OVR change at the new spot)')
  for (const [k, v] of Object.entries(by).sort()) {
    const m = v.reduce((a, x) => a + x, 0) / v.length
    console.log(`${k.padEnd(6)} ${String(v.length).padStart(4)} ${m.toFixed(1).padStart(6)} ${String(Math.min(...v)).padStart(4)} ${String(Math.max(...v)).padStart(4)}`)
    const one = Math.abs(SP.indexOf(k.split('>')[1]) - SP.indexOf(k.split('>')[0])) === 1
    if (one && (m < -7 || m > 1)) fail(`${k}: an adjacent move averages ${m.toFixed(1)}`)
    if (Math.max(...v) > 2) fail(`${k}: a gain over 2`)
  }
}

// 3. the move: a guard on the GM's team listed at another spot
const T = F.teams[F.team]
const g = T.r.filter(p => p.p === 'PG' && !p.tw).sort((a, b) => a.ag - b.ag)[0] ?? T.r.find(p => p.p === 'SG')
console.log(`\n${g.n}: ${g.p} ${g.o} OVR, ${g.ht} in, age ${g.ag}`)
const moves = posMoves(F, g.i)
console.log('  can move to: ' + moves.map(m => `${m.spot} ${m.o} (${m.d >= 0 ? '+' : ''}${m.d})`).join(', '))
if (moves.some(m => Math.abs(SP.indexOf(m.spot) - SP.indexOf(g.p)) > 2)) fail('a three-spot move offered')
const to = g.p === 'PG' ? 'SG' : 'SF'
const nat = g.p, base = g.o, score0 = scoreOf(g)
const want = moves.find(m => m.spot === to)
if (!want) fail(`no ${to} offered`)
const r = movePos(F, g.i, to)
console.log(`  moved: ${JSON.stringify(r)}`)
if (!r.ok || g.p !== to || g.ns !== nat) fail('the move did not list him there')
if (g.o !== want.o) fail(`OVR after the move ${g.o}, the preview said ${want.o}`)
if (g.o !== base + posAdj(g)) fail('OVR is not his own spot\'s plus the adjustment')
if (scoreOf(g) !== score0) fail(`his market score moved: ${score0} -> ${scoreOf(g)}`)
if (movePos(F, g.i, to).ok) fail('a move to the spot he is at went through')
// a three-spot move is refused, another team's man is refused
const far = SP[(SP.indexOf(nat) + 3) % 5]
if (Math.abs(SP.indexOf(far) - SP.indexOf(nat)) >= 3 && movePos(F, g.i, far).ok) fail('a three-spot move went through')
const other = F.teams.BOS.r[0]
if (movePos(F, other.i, SP[(SP.indexOf(other.p) + 1) % 5]).ok) fail('another team\'s man was moved')

// 4. the rotation plays him at the new spot; a game runs; the sim's box has him
{
  const L = planRotation(dressed(T, { year: F.year }), setOf(T))
  const spotTxt = L.st.map(i => { const p = T.r.find(x => x.i === i); return `${SP[L.spot[i]]} ${p.n.split(' ').pop()} (${p.p})` })
  console.log('  starters: ' + spotTxt.join(' · '))
  if (L.st.includes(g.i) && SP[L.spot[g.i]] !== to && Math.abs(SP.indexOf(SP[L.spot[g.i]]) - SP.indexOf(to)) > 1) fail('starting far from his listed spot')
  N.simTo(F, 6)
  const line = Object.values(F.box?.[F.box.length - 1]?.box ?? {}).flat().find(l => l.i === g.i)
  console.log(`  after 6 days: ${g.p} ${g.o} OVR, last box line ${line ? `${line.min} min` : 'none'}`)
  if (g.p !== to) fail('the season moved him back')
}

// 5. a reload keeps it
{
  const G = N.upgradeNba(N.unpackNba(N.packNba(F)))
  const q = G.teams[G.team].r.find(x => x.i === g.i)
  if (q.p !== to || q.ns !== nat || q.o !== g.o) fail(`reload: ${q.p} ${q.ns} ${q.o}`)
}

// 6. the summer grows him on it: his OVR stays his own spot's plus the move's
{
  const q = JSON.parse(JSON.stringify(g)), R = rngOf('pos-age')
  ageMan(q, R, { mpg: 24 })
  if (q.o !== Math.min(99, Math.max(40, baseOvrOf(q) + posAdj(q)))) fail(`aged: ${q.o} vs ${baseOvrOf(q)} + ${posAdj(q)}`)
  if (q.pk < baseOvrOf(q) && q.ag >= 28) fail('aged: ceiling under his own spot\'s OVR')
  console.log(`  a year on: ${q.o} OVR at ${q.p} (${baseOvrOf(q)} at ${q.ns})`)
}

// 7. a move back undoes it
{
  const r2 = movePos(F, g.i, nat)
  if (!r2.ok || g.p !== nat || g.ns != null || g.o !== baseOvrOf(g)) fail('the move back did not undo it')
}

// 8. a moved man who leaves the roster: his new team lists him at his own spot
{
  movePos(F, g.i, to)
  T.r = T.r.filter(x => x !== g); F.teams.BOS.r.push(g)
  homePos(F)
  if (g.p !== nat || g.ns != null || g.o !== baseOvrOf(g)) fail('traded away: still at the GM\'s spot')
  F.teams.BOS.r = F.teams.BOS.r.filter(x => x !== g); T.r.push(g)
}

// 9. every man on the GM's roster: each offered move goes through and comes back
{
  let n = 0
  for (const p of [...T.r]) for (const m of posMoves(F, p.i)) {
    const o0 = p.o, p0 = p.p
    const a = movePos(F, p.i, m.spot)
    if (!a.ok || p.o !== m.o) fail(`${p.n} ${p0}>${m.spot}: ${JSON.stringify(a)} preview ${m.o}`)
    const b = movePos(F, p.i, p0)
    if (!b.ok || p.p !== p0 || p.o !== o0 || p.ns != null) fail(`${p.n} back to ${p0}: ${p.p} ${p.o}`)
    n++
  }
  console.log(`\n${n} moves on the roster tried and undone`)
}

// 10. a whole season and summer with the move on: he stays where the GM put him, his OVR is still his own spot's plus
// the move's, his box lines are there, and every other man in the league is at his own spot
{
  const p = T.r.filter(x => !x.tw && x.y > 2 && posMoves(F, x.i).some(m => !m.back)).sort((a, b) => b.o - a.o)[0]
  if (p) {
    const m = posMoves(F, p.i).find(x => !x.back)
    movePos(F, p.i, m.spot)
    const nat2 = p.ns
    N.simTo(F, F.days); N.startPostseason(F); N.simPostseason(F); N.closeSeason(F)
    const gp = F.hist?.at(-1) ? (p.car ?? []).find(c => c.y === F.year)?.gp ?? 0 : 0
    while (F.phase === 'off') {
      if (F.off.step === 'resign') for (const i of [...(F.off.mine ?? [])]) N.resignMine(F, i, true)
      if (F.off.step === 'camp') { while (T.r.filter(x => !x.tw).length > 15) N.CAP_SIM.cutMan(F, F.team, T.r.filter(x => !x.tw && x !== p).sort((a, b) => a.o - b.o)[0].i); for (const q of N.minPool(F)) { if (T.r.filter(x => !x.tw).length >= 14) break; N.signMin(F, q.i) } }
      N.nextStep(F)
    }
    const q = F.teams[F.team].r.find(x => x.i === p.i)
    console.log(`\n${p.n}: moved ${nat2}>${m.spot}, a season on: ${q ? `${q.p} ${q.o} OVR (${baseOvrOf(q)} at ${q.ns}), ${gp} games` : 'gone'}`)
    if (!q || q.p !== m.spot || q.ns !== nat2) fail('the summer moved him back')
    else if (q.o !== Math.min(99, Math.max(40, baseOvrOf(q) + posAdj(q)))) fail('a season on: OVR is not his own spot\'s plus the move\'s')
    let away = 0
    for (const s in F.teams) if (s !== F.team) for (const x of F.teams[s].r) if (x.ns) away++
    if (away) fail(`${away} men on other teams listed away from their own spot`)
  }
}

console.log(bad ? `\n${bad} FAILED` : '\nposition change: all good')
process.exit(bad ? 1 : 0)
