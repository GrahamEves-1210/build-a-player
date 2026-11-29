// Where a draft class comes from, and which college games the scouts can go to, across a few seeds.
//   FR_TMP=/tmp/fr2-sc bash scripts/franchise2/run.sh scripts/franchise2/school-spread.mjs [seeds=5]
// Class: schools used, the most from one school, the top two schools' share, small schools (Group of Five) in the
// class and in the first round, the SEC and Big Ten share overall and in the top 32. Slate: across the 18 weeks of
// a season, how many different schools are on the board, the most weeks one school is on it, how many weeks in a row.
// Checks (a real draft: 100+ schools for 257 picks, the most from one school about 13-15, the first round about a
// third SEC and a quarter Big Ten): 70+ schools in the class · no school over 5% · top two under 9% · G5 10-30% of the
// class · the slate shows 25+ schools a season · no school on it more than 6 of 18 weeks or 2 weeks running.
import * as FR from '../../src/lib/franchise2/index'
import { CFB_TEAM_BY_SHORT } from '../../src/data/cfb-teams'

const N = Number(process.argv[2] ?? 5)
const G5 = new Set(['aac', 'mwc', 'sunbelt', 'mac', 'cusa'])
const conf = c => CFB_TEAM_BY_SHORT[c]?.conf ?? '?'
const problems = []
const bad = m => { problems.push(m); console.log('  !! ' + m) }
const pc = (a, b) => Math.round((100 * a) / Math.max(1, b))
for (let s = 0; s < N; s++) {
  const F = FR.createFranchise({ seed: 'spread-' + s, team: ['DEN', 'NYG', 'KC', 'SEA', 'MIA'][s % 5], owner: 'Graham', builds: [], coach: { name: 'Coach', scheme: 'balanced', style: 'developer' } })
  const cls = F.dc.filter(x => x.b == null)
  const by = {}; for (const x of cls) by[x.col] = (by[x.col] ?? 0) + 1
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])
  const top32 = [...cls].sort((a, b) => b.pk - a.pk).slice(0, 32)
  const g5 = cls.filter(x => G5.has(conf(x.col))).length, g5r1 = top32.filter(x => G5.has(conf(x.col))).length
  const sec = cls.filter(x => conf(x.col) === 'sec').length, b10 = cls.filter(x => conf(x.col) === 'bigten').length
  const sec1 = top32.filter(x => conf(x.col) === 'sec').length, b101 = top32.filter(x => conf(x.col) === 'bigten').length
  console.log(`seed ${s}: ${cls.length} men, ${top.length} schools · top ${top.slice(0, 5).map(([k, v]) => `${k} ${v}`).join(', ')} · top two ${pc(top[0][1] + top[1][1], cls.length)}%`)
  console.log(`   SEC ${pc(sec, cls.length)}% · Big Ten ${pc(b10, cls.length)}% · G5 ${pc(g5, cls.length)}% · top 32: SEC ${sec1}, Big Ten ${b101}, G5 ${g5r1}`)
  if (top.length < 70) bad(`seed ${s}: only ${top.length} schools`)
  if (top[0][1] > cls.length * 0.05) bad(`seed ${s}: ${top[0][0]} has ${top[0][1]}`)
  if (top[0][1] + top[1][1] > cls.length * 0.09) bad(`seed ${s}: top two ${top[0][1] + top[1][1]}`)
  if (g5 < cls.length * 0.1 || g5 > cls.length * 0.3) bad(`seed ${s}: G5 ${g5}`)
  // the slate, week by week through the season
  const seen = {}, run = {}, best = {}
  let prev = new Set()
  for (let w = 0; w < 18 && F.phase === 'season'; w++) {
    const sl = FR.slateOf ? FR.slateOf(F) : null
    const now = new Set((sl?.games ?? []).flatMap(g => [g.h, g.a]).filter(Boolean))
    for (const c of now) { seen[c] = (seen[c] ?? 0) + 1; run[c] = prev.has(c) ? run[c] + 1 : 1; best[c] = Math.max(best[c] ?? 0, run[c]) }
    if (w < 3 || w === 13) console.log(`   ${sl?.label}: ${(sl?.games ?? []).map(g => `${g.a} at ${g.h} (${g.xs.length})`).join(' · ')}`)
    prev = now
    FR.playWeek(F, { moments: false }); if (F.ev) FR.chooseEvent(F, 0)
  }
  const sw = Object.entries(seen).sort((a, b) => b[1] - a[1])
  const mr = Math.max(...Object.values(best))
  console.log(`   slate: ${sw.length} schools in the season · most weeks ${sw.slice(0, 4).map(([k, v]) => `${k} ${v}`).join(', ')} · longest run ${mr}`)
  if (sw.length < 25) bad(`seed ${s}: slate only ${sw.length} schools`)
  if (sw[0][1] > 6) bad(`seed ${s}: ${sw[0][0]} on the slate ${sw[0][1]} weeks`)
  if (mr > 2) bad(`seed ${s}: a school ${mr} weeks running`)
}
console.log(problems.length ? `\n${problems.length} problems` : '\nall good')
