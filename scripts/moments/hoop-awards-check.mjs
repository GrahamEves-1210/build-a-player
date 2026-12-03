// Basketball Career's full trophy set (owner, 2026-11-30: "MVP, Finals MVP, champion and the two contests: are there no
// other trophies? Most wins in a season, scoring title, All-NBA too"). lib/careerAwards.js hoopSeasons / hoopVotes,
// lib/career.js bookSeason / careerTotals / legacy.
//   1  the league alone: every ballot has a winner; the Defensive Player of the Year is mostly a big (about three in four,
//      the way the last twenty years went), Clutch mostly a guard, Most Improved a real jump by a man who wasn't a star;
//      the All-NBA case's fifteenth man sits near the All-NBA bar (35)
//   2  eligibility: 64 games is off every ballot and team (the 65-game rule); a man All-NBA last season, or with no last
//      season, isn't on the Most Improved ballot
//   3  a tie is shared: two identical defensive seasons are co-Defensive Players of the Year
//   4  whole careers (a strong guard and a strong big, several seasons): every booked season carries the new fields; an
//      All-NBA season has a tier, an MVP's is the First Team; a DPOY is on the All-Defensive First Team; the totals add
//      up; the legacy counts a DPOY 8 and the small awards their few points
//   5  an old save (seasons booked before any of this): the totals, the resume and the legacy read it without a crash,
//      no tiers, the 60-win seasons read off the record
// Run from the repo root:  node scripts/moments/hoop-awards-check.mjs [league-seasons] [careers]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const A = await server.ssrLoadModule('/src/lib/careerAwards.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
await C.ensureSport('bucket')
const S = C.SPORT.bucket
const NL = Number(process.argv[2] ?? 300), NC = Number(process.argv[3] ?? 6)
let bad = 0
const ok = (cond, what, ...info) => { if (!cond) bad++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${info.length ? `  (${info.join(' · ')})` : ''}`) }
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0 }
const bfor = (pos, r, best) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 1; j < best; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
let c0 = C.newCareer({ sport: 'bucket', pos: 'guard', build: bfor('guard', seeded('ha-0'), 6), name: 'Cole Norwood', owner: 'Guest', games: 'off', slot: 0, seed: 'hoop-awards' })
c0 = C.runDraft(C.skipCombine(c0))
const field = C.__race.hoopField(c0, 48)

// ── 1. the league alone ──
console.log(`1. the league alone, ${NL} seasons`)
{
  const by = { DPOY: {}, MIP: {}, CLUTCH: {} }, mip = [], cut = []
  let none = 0
  for (let i = 0; i < NL; i++) {
    const ss = A.hoopSeasons(field, `hl-${i}`), v = A.hoopVotes(ss, null, `hl-${i}`)
    for (const K of A.HOOP_RACES) { const w = v[K]?.rows?.[0]; if (!w) { none++; continue } by[K][w.g] = (by[K][w.g] ?? 0) + 1; if (K === 'MIP') mip.push(ss.find(x => x.name === w.name)) }
    cut.push(ss.filter(x => x.gp >= 65).map(A.hoopAllNba).sort((a, b) => b - a)[14])
    if (v.allNba.rows.length !== 15 || v.allDef.rows.length !== 10) none++
  }
  const share = (K, g) => (by[K][g] ?? 0) / NL
  ok(none === 0, 'every ballot has a winner, fifteen All-NBA and ten All-Defensive')
  ok(share('DPOY', 'big') >= 0.6 && share('DPOY', 'big') <= 0.88, 'DPOY: mostly bigs, now and then a perimeter stopper', `bigs ${(share('DPOY', 'big') * 100).toFixed(0)}%`)
  ok(share('CLUTCH', 'guard') >= 0.6, 'Clutch: mostly guards', `guards ${(share('CLUTCH', 'guard') * 100).toFixed(0)}%`)
  ok(mip.every(x => x.ppg - x.prev.ppg >= 3 && x.prev.ppg < 23 && !x.prev.allNba), 'Most Improved: a real jump by a man who wasn\'t a star', `median jump +${med(mip.map(x => x.ppg - x.prev.ppg)).toFixed(1)}, median now ${med(mip.map(x => x.ppg)).toFixed(1)} PPG`)
  ok(Math.abs(med(cut) - 35) <= 2.5, 'the All-NBA fifteenth man sits near the All-NBA bar (35)', med(cut).toFixed(1))
}

// ── 2. eligibility ──
console.log('2. eligibility')
{
  const ss = A.hoopSeasons(field, 'he-1')
  const best = [...ss].sort((a, b) => A.hoopCase.DPOY(b) - A.hoopCase.DPOY(a))[0]
  const star = { name: 'Cole Norwood', team: 'ZZZ', g: 'big', ppg: 34, rpg: 14, apg: 8, spg: 2.2, bpg: 3.6, w: 64, gp: 80, d: 11, clutch: 11, close: 8, prev: { ppg: 22, rpg: 10, apg: 5, allNba: false }, ok: true }
  const v = A.hoopVotes(ss, star, 'he-1')
  ok(v.DPOY.place === 1 && v.allNba.tier === 1 && v.allDef.tier === 1, 'a monster season wins the DPOY, First Team All-NBA and All-Defensive', `DPOY #${v.DPOY.place}, All-NBA ${v.allNba.tier}, All-Defensive ${v.allDef.tier}`, `best rival ${best.name}`)
  ok(v.MIP.place != null, 'and a +12 jump is on the Most Improved ballot', `#${v.MIP.place}`)
  const short = A.hoopVotes(ss, { ...star, gp: 64, ok: false }, 'he-1')
  ok(['DPOY', 'MIP', 'CLUTCH'].every(K => short[K]?.place == null) && !short.allNba.tier && !short.allDef.tier, '64 games: off every ballot and team (the 65-game rule)')
  const wasStar = A.hoopVotes(ss, { ...star, prev: { ...star.prev, allNba: true } }, 'he-1')
  ok(wasStar.MIP?.place == null, 'All-NBA last season: not on the Most Improved ballot')
  const rookie = A.hoopVotes(ss, { ...star, prev: null }, 'he-1')
  ok(rookie.MIP?.place == null, 'no last season: not on the Most Improved ballot')
}

// ── 3. a tie is shared ──
console.log('3. ties')
{
  const ss = A.hoopSeasons(field, 'ht-1').map(x => ({ ...x, d: Math.min(x.d, 7) }))
  const line = { g: 'big', ppg: 18, rpg: 12, apg: 3, spg: 1.5, bpg: 3.2, w: 55, gp: 78, d: 10.5, clutch: 6, close: 0, prev: null }
  const v = A.hoopVotes([...ss, { name: 'Twin Tower', team: 'YYY', ...line }], { name: 'Cole Norwood', team: 'ZZZ', ...line, ok: true }, 'ht-1')
  ok(v.DPOY.place === 1 && v.DPOY.co && A.voteWinners(v.DPOY).length === 2, 'level on points: co-Defensive Players of the Year', v.DPOY.rows.slice(0, 3).map(x => `${x.name} ${x.pts}`).join(', '))
}

// ── 4. whole careers ──
console.log(`4. whole careers (${NC}, strong builds)`)
const played = []
{
  const won = { mvp: 0, dpoy: 0, mip: 0, clutch: 0, smoy: 0, roy: 0, scoring: 0, fmvp: 0, cfmvp: 0, asgMvp: 0, bestRecord: 0, allNba: [0, 0, 0, 0], allDef: [0, 0, 0], allStar: 0, w60: 0 }
  let seasons = 0, missing = 0, tierless = 0, mvpNotFirst = 0, dpoyNotFirst = 0, noGames = 0
  for (let i = 0; i < NC; i++) {
    const pos = i % 2 ? 'big' : 'guard'
    let c = C.newCareer({ sport: 'bucket', pos, build: bfor(pos, seeded(`hc-${i}`), 9), name: 'Cole Norwood', owner: 'Guest', games: 'off', slot: 0, seed: `hoop-career-${i}` }); c = C.skipCombine(c); c = C.runDraft(c)
    for (let y = 0; y < 6; y++) {
      let D; [c, D] = C.startSeason(c)
      for (let g = 0; g < 900 && c.active.k < D.total; g++) { if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue } if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue } c = C.advanceWeek(c, D)[0] }
      c = C.finishRegular(c, D)
      for (let k = 0; k < 8 && c.active?.po && c.active.po.stage !== 'done'; k++) c = C.playoffRound(c, null)
      if (c.phase !== 'offseason') c = C.bookSeason(c)
      const s = c.seasons.at(-1); seasons++
      if (!['dpoy', 'mip', 'clutch', 'asgMvp', 'cfmvp', 'bestRecord'].every(k => typeof s[k] === 'boolean')) missing++
      if (s.allPro && ![1, 2, 3].includes(s.allNbaTier)) tierless++
      // (2026-12-03: an MVP who wasn't booked All-NBA at all is a miss too: the key sat in a comment and no season had it)
      if (s.award && (!s.allPro || s.allNbaTier !== 1)) mvpNotFirst++
      if (s.dpoy && s.allDef !== 1) dpoyNotFirst++
      if ((s.stats.gp ?? 0) < 65 && (s.dpoy || s.mip || s.clutch || s.allDef)) noGames++
      for (const k of ['dpoy', 'mip', 'clutch', 'smoy', 'roy', 'scoring', 'fmvp', 'cfmvp', 'asgMvp', 'bestRecord']) if (s[k]) won[k]++
      if (s.award) won.mvp++
      if (s.proBowl) won.allStar++
      if (s.allPro) won.allNba[s.allNbaTier ?? 0]++
      if (s.allDef) won.allDef[s.allDef]++
      if (s.wins >= 60) won.w60++
      if (c.offers?.length) c = C.signOffer(c, c.offers[0])
      c = C.nextSeason(c)
      if (c.phase === 'retired') break
    }
    played.push(c)
  }
  ok(missing === 0, 'every booked season carries the new awards', `${seasons} seasons`)
  ok(tierless === 0, 'every All-NBA season has its team (First, Second, Third)')
  ok(mvpNotFirst === 0, 'an MVP is always First Team All-NBA')
  ok(won.allNba[1] + won.allNba[2] + won.allNba[3] > 0, 'strong careers make All-NBA teams', `${won.allNba[1]}/${won.allNba[2]}/${won.allNba[3]}`)
  ok(dpoyNotFirst === 0, 'a Defensive Player of the Year is always First Team All-Defensive')
  ok(noGames === 0, 'no ballot award or team under 65 games')
  console.log(`     ${seasons} seasons: MVP ${won.mvp}, DPOY ${won.dpoy}, MIP ${won.mip}, Clutch ${won.clutch}, Sixth Man ${won.smoy}, ROY ${won.roy}, scoring titles ${won.scoring}, Finals MVP ${won.fmvp}, Conf. Finals MVP ${won.cfmvp}, All-Star Game MVP ${won.asgMvp}, best record ${won.bestRecord}, 60 wins ${won.w60}`)
  console.log(`     All-Star ${won.allStar}; All-NBA 1st ${won.allNba[1]}, 2nd ${won.allNba[2]}, 3rd ${won.allNba[3]}; All-Defensive 1st ${won.allDef[1]}, 2nd ${won.allDef[2]}`)
  // the totals add up, and the legacy counts them
  let sums = true, legacyOk = true
  for (const c of played) {
    const t = C.careerTotals(c), Ss = c.seasons
    sums &&= t.dpoys === Ss.filter(s => s.dpoy).length && t.allNba1 + t.allNba2 + t.allNba3 === Ss.filter(s => s.allPro).length && t.allDef1 + t.allDef2 === Ss.filter(s => s.allDef).length && t.cfmvps === Ss.filter(s => s.cfmvp).length && t.bestRecords === Ss.filter(s => s.bestRecord).length
    const L = C.legacyOf(c).score
    const plain = { ...c, seasons: Ss.map(s => ({ ...s, dpoy: false, mip: false, clutch: false, allDef: undefined, asgMvp: false, cfmvp: false, bestRecord: false })) }
    const want = t.dpoys * C.SPORT.bucket.dpoyLegacy + Object.entries(C.HOOP_LEGACY).reduce((n, [k, w]) => n + (t[k] ?? 0) * w, 0)
    if (L - C.legacyOf(plain).score !== want) { legacyOk = false; console.log('     legacy', L, C.legacyOf(plain).score, want) }
  }
  ok(sums, 'the totals add up (DPOYs, All-NBA by tier, All-Defensive, Conference Finals MVPs, best records)')
  ok(legacyOk, 'the legacy counts a DPOY 8 and the small awards their few points')
}

// ── 5. an old save ──
console.log('5. an old save')
{
  const NEW = ['dpoy', 'mip', 'clutch', 'allNbaTier', 'allDef', 'asgMvp', 'cfmvp', 'bestRecord']
  let fine = true
  for (const c of played) {
    const old = { ...c, seasons: c.seasons.map(s => Object.fromEntries(Object.entries(s).filter(([k]) => !NEW.includes(k)))) }
    try {
      const t = C.careerTotals(old), L = C.legacyOf(old)
      fine &&= t.dpoys === 0 && t.allNba1 + t.allNba2 + t.allNba3 === 0 && t.allPros === c.seasons.filter(s => s.allPro).length && t.wins60 === c.seasons.filter(s => (s.from?.teamWins ?? s.wins) >= 60).length && Number.isFinite(L.score)
    } catch (e) { fine = false; console.log('    ', e.message) }
  }
  ok(fine, 'old seasons load: no tiers, All-NBA still counted, the 60-win seasons read off the record')
}
await server.close()
console.log(bad ? `${bad} problems` : 'all good')
process.exit(bad ? 1 : 0)
