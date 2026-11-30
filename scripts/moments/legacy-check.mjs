// Career legacy and the award ballots (owner, 2026-11-30: two player reports).
//   1  a tie on the ballot is shared: two cases level on points are co-winners, both place 1, the award booked on the
//      season (s.award) and counted in the totals and the legacy; the badge reads CO-. Football (MVP / OPOY / DPOY,
//      the Comeback) and basketball (the Sixth Man): lib/careerAwards.js tally / finish
//   2  the race and the vote agree: the man first in the race at the end (racesAt, k = 17) wins the vote, alone or shared
//   3  basketball's all-time list passes the realism test: Jordan, Kareem and LeBron the top three, Jordan first or
//      second, Russell next, Magic, Duncan, Kobe and Wilt in the top ten; a played career's 7 MVPs with the rings rank
//      at or near the top; a plain career doesn't
//   4  football's lists are untouched: Brady, Rice, Emmitt Smith / Jim Brown, Reggie White / Lawrence Taylor first
// Run from the repo root:  node scripts/moments/legacy-check.mjs [race-seasons]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const A = await server.ssrLoadModule('/src/lib/careerAwards.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
await C.ensureSport?.('bucket')
const NR = Number(process.argv[2] ?? 400)
let bad = 0
const ok = (cond, what, ...info) => { if (!cond) bad++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${info.length ? `  (${info.join(' · ')})` : ''}`) }

// ── 1. ties ──
console.log('1. a tie is shared')
const S = C.SPORT.nfl
const buildFor = (pos, r, best = 6) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 1; j < best; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
let c0 = C.newCareer({ sport: 'nfl', pos: 'dl', build: buildFor('dl', seeded('lc-dl'), 6), name: 'Cole Norwood', owner: 'Guest', games: 'advanced', slot: 0, seed: 'legacy-check' })
c0 = C.runDraft(C.skipCombine(c0))
const field = C.__race.field(c0)
const big = { sacks: 24, tfl: 28, ff: 6, qbHits: 40, tackles: 58 }
const me = { name: 'Cole Norwood', team: 'LAR', g: 'edge', ovr: 92, t: A.caseKeys('dl', big), k: 17, w: 12, share: 1, gate: {}, lock: {} }
{
  // a rival with exactly his season: the same line, the same team record, the same grade
  const seasons = [...A.leagueSeasons(field, 'lc-tie'), { name: 'Myles Rival', team: 'ZZZ', g: 'edge', ovr: 92, t: { ...me.t }, gp: 17, w: 12, wob: Array(17).fill(1), back: false }]
  const v = A.seasonVote(seasons, me, 'lc-tie').DPOY
  const [a, b] = v.rows
  ok(v.place === 1 && v.co && a.co && b.co && a.pts === b.pts && [a.name, b.name].sort().join() === 'Cole Norwood,Myles Rival', 'DPOY: level on points, both first, both co-winners', `${a.name} ${a.pts}`, `${b.name} ${b.pts}`, `his place ${v.place}`)
  ok(A.voteWinners(v).length === 2, 'voteWinners names both')
  ok(v.rows.slice(2).every(x => !x.co && x.pts < a.pts), 'nobody else is a co-winner')
  // without the twin: he wins it alone
  const solo = A.seasonVote(seasons.slice(0, -1), me, 'lc-tie').DPOY
  ok(solo.place === 1 && !solo.co && !solo.rows[1].co, 'without the twin he wins it alone', `${solo.rows[0].pts} to ${solo.rows[1].pts}`)
  // a gate (a season short of the owner's bar) is never first, not even level
  const g = A.seasonVote(seasons, { ...me, gate: { DPOY: false } }, 'lc-tie').DPOY
  ok(g.place === 2 && !g.co, 'a gated season level with the top is second, not shared', `place ${g.place}`)
}
{
  // the Sixth Man: two identical bench seasons share it
  const line = { g: 'guard', ppg: 19, rpg: 4, apg: 5, spg: 1, bpg: 0.3, w: 50, gp: 78, starts: 0 }
  const seasons = [{ name: 'Bench Twin', team: 'ZZZ', ...line }, { name: 'Other Guy', team: 'YYY', ...line, ppg: 14 }]
  const v = A.sixthVote(seasons, { name: 'Cole Norwood', team: 'LAL', ...line }, 'lc-smoy')
  ok(v.place === 1 && v.co && v.rows[0].co && v.rows[1].co && !v.rows[2]?.co, 'Sixth Man: level, shared', v.rows.map(x => `${x.name} ${x.pts}`).join(', '))
}
{
  // booked: a shared award is an award (s.award), counted in the totals and the legacy, and reads CO- on the badge
  const season = (o = {}) => ({ year: 1, season: 2026, team: 'LAR', wins: 12, losses: 5, playoffs: true, champion: false, stats: { sacks: 20, tfl: 22, tackles: 50, gp: 17 }, award: false, proBowl: true, allPro: true, ...o })
  const base = { ...c0, seasons: [season()] }
  const won = { ...c0, seasons: [season({ award: true, awardName: 'DPOY', shared: ['DPOY'] })] }
  ok(C.careerTotals(won).awards === 1, 'the totals count a shared award')
  ok(C.legacyOf(won).score - C.legacyOf(base).score === C.awardPoints(S, 'dl', 1), 'the legacy counts it in full', C.legacyOf(base).score, C.legacyOf(won).score)
  ok(C.awardTitle(won.seasons[0]) === 'CO-DPOY' && C.awardTitle({ awardName: 'MVP + DPOY', shared: ['DPOY'] }) === 'MVP + CO-DPOY' && C.awardTitle({ awardName: 'DPOY' }) === 'DPOY', 'the badge reads CO-')
}

// ── 2. the race and the vote agree ──
console.log(`\n2. the race at the end and the vote, ${NR} seasons`)
{
  let leads = 0, lost = 0, shared = 0, worst = 0
  for (let i = 0; i < NR; i++) {
    const seasons = A.leagueSeasons(field, `lc-race-${i}`)
    const sacks = 11 + (i % 13), m = { ...me, ovr: 86 + (i % 8), w: 7 + (i % 7), t: A.caseKeys('dl', { sacks, tfl: sacks + 3, ff: 2 + (i % 3), qbHits: 2 * sacks, tackles: 50 }) }
    const R = A.racesAt(seasons, m, 17)
    for (const K of A.RACE_AWARDS) {
      const at = R[K].findIndex(x => x.me)
      if (at !== 0) continue
      leads++
      const v = A.seasonVote(seasons, m, `lc-race-${i}`)[K]
      if (v.place !== 1) { lost++; worst = Math.max(worst, v.rows[0].pts - v.pts) }
      if (v.co) shared++
    }
  }
  ok(leads > 20 && lost / Math.max(1, leads) <= 0.01 && worst <= 10, 'the race leader wins the vote (alone or shared)', `${leads} leads`, `${lost} lost`, `worst by ${worst} pts`, `${shared} shared`)
}

// ── 3. basketball's all-time list ──
console.log('\n3. basketball: the all-time list')
const NBA = C.ALL_TIME.guard
console.log('   ' + NBA.slice(0, 15).map(x => `${x.rank}. ${x.name} ${x.score}`).join(' | '))
const rank = n => NBA.find(x => x.name === n)?.rank ?? 99
ok(rank('Michael Jordan') <= 2, 'Jordan first or second', rank('Michael Jordan'))
ok(['Michael Jordan', 'Kareem Abdul-Jabbar', 'LeBron James'].every(n => rank(n) <= 3), 'Jordan, Kareem, LeBron the top three')
ok(rank('Bill Russell') <= 5, 'Russell top five', rank('Bill Russell'))
ok(['Magic Johnson', 'Tim Duncan', 'Kobe Bryant', 'Wilt Chamberlain'].every(n => rank(n) <= 10), 'Magic, Duncan, Kobe, Wilt top ten', ['Magic Johnson', 'Tim Duncan', 'Kobe Bryant', 'Wilt Chamberlain'].map(n => `${n.split(' ').pop()} ${rank(n)}`).join(', '))
ok(rank('Larry Bird') <= 14 && rank('Stephen Curry') <= 15, 'Bird and Curry in the top fifteen', rank('Larry Bird'), rank('Stephen Curry'))
// played careers, booked season by season
const B = C.SPORT.bucket
const hoops = (n, f) => {
  const seasons = Array.from({ length: n }, (_, i) => { const s = f(i); return { year: i + 1, season: 2026 + i, team: 'CHI', wins: s.wins ?? 55, losses: 82 - (s.wins ?? 55), playoffs: s.po ?? true, champion: !!s.ring, award: !!s.mvp, awardName: 'MVP', fmvp: !!s.fmvp, proBowl: s.as ?? true, allPro: s.nba ?? true, scoring: !!s.st, stats: { ppg: s.ppg, rpg: 6, apg: 6, pts: Math.round(s.ppg * 76), reb: 456, ast: 456, gp: 76 } } })
  return { sport: 'bucket', pos: 'guard', name: 'Cole Norwood', seed: 'lc-bk', earnings: 0, legacyBonus: 0, legacyCamp: 0, seasons, draft: { pick: 1 }, events: [] }
}
const CASES = [
  ['7 MVPs, 4 rings, 3 Finals MVPs, 5 scoring titles, 15 years', hoops(15, i => ({ ppg: i < 2 || i > 12 ? 24 : 30, mvp: i >= 2 && i <= 8, ring: [5, 6, 9, 10].includes(i), fmvp: [5, 6, 9].includes(i), st: i >= 3 && i <= 7, as: i > 0, nba: i > 1 })), r => r <= 3],
  ['7 MVPs, 2 rings, 1 Finals MVP, 3 scoring titles, 13 years', hoops(13, i => ({ ppg: i < 2 ? 23 : 28, mvp: i >= 2 && i <= 8, ring: [7, 8].includes(i), fmvp: i === 8, st: i >= 3 && i <= 5, as: i > 0, nba: i > 1 })), r => r <= 5],
  ['7 MVPs, no ring, 15 years', hoops(15, i => ({ ppg: i < 2 ? 23 : 28, mvp: i >= 2 && i <= 8, wins: 52, as: i > 0, nba: i > 1 })), r => r <= 8],
  ['2 MVPs, 1 ring, 16 years', hoops(16, i => ({ ppg: 25, mvp: i === 5 || i === 7, ring: i === 9, fmvp: i === 9, as: i > 1, nba: i > 3 && i < 13 })), r => r > 5 && r <= 25],
  ['a starter: 12 years, 3 All-Stars', hoops(12, i => ({ ppg: 15, wins: 44, as: i >= 4 && i <= 6, nba: false, po: i % 2 === 0 })), r => r > 25],
]
for (const [what, c, want] of CASES) { const L = C.legacyOf(c); ok(want(L.rank), what, `legacy ${L.score}`, L.ranked ? `No. ${L.rank}` : `outside the top ${L.of}`, `${L.tier}`) }

// ── 4. football ──
console.log('\n4. football: the lists')
const top = pos => C.ALL_TIME[pos].slice(0, 3).map(x => x.name)
for (const [pos, want] of [['qb', ['Tom Brady']], ['wr', ['Jerry Rice']], ['rb', ['Emmitt Smith', 'Jim Brown']], ['dl', ['Reggie White', 'Lawrence Taylor']], ['te', null], ['db', null], ['lb', null]]) {
  console.log(`   ${pos}: ${C.ALL_TIME[pos].slice(0, 5).map(x => `${x.rank}. ${x.name} ${x.score}`).join(' | ')}`)
  if (want) ok(want.every(n => top(pos).slice(0, want.length).includes(n)), `${pos}: ${want.join(' / ')} on top`)
}

console.log(bad ? `\n${bad} FAILED` : '\nall ok')
await server.close()
process.exit(bad ? 1 : 0)
