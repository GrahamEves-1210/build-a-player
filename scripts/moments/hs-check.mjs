// HIGH SCHOOL football (lib/hs/football.js on lib/hs/recruit.js), many careers through the whole calendar for a realism
// read: random NFL-builder builds at every position (each trait drawn from a band, so every star level turns up), each
// one's sophomore offers, junior season, summer camps, senior season and Signing Day, then the hand-off to college.
// Printed by position and the stars he started with: his per-game and season numbers, his team's record, how often it
// wins the state title or misses the playoffs, the honors; then the recruiting: where his stars and national ranking
// ended up, the offers by stretch (sophomore film, junior season, summer, senior season, Signing Day) and in all, and
// the level of the school he signs with. Also checks: the score agrees with the winner, no ties, the same seed plays the
// same season, stars never move more than one, the offer count sits in its range, the college hand-off is complete.
// Run from the repo root:  node scripts/moments/hs-check.mjs [careers per position] [-v]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const load = p => server.ssrLoadModule(p)
const A = (await load('/src/lib/hs/football.js')).hsFootball
const R = await load('/src/lib/hs/recruit.js')
const { SPORT } = await load('/src/lib/career.js')
const { seeded } = await load('/src/lib/rng.js')
const { newSchool } = await load('/src/lib/hsSchool.js')
const data = await A.loadColleges()
const S = SPORT.nfl
const TW = (await load('/src/lib/twoWay.js')).TW_TYPES
const N = Number(process.argv.find(a => /^\d+$/.test(a)) ?? 60)
const VERBOSE = process.argv.includes('-v')
const teamsBy = Object.fromEntries(data.teams.map(t => [t.short, t]))

const buildFor = (pos, r) => {
  const lo = 3 + Math.floor(r() * 6), hi = lo + 3
  const pool = S.pool[pos].filter(p => p.attrs), b = {}
  for (const t of (pos === 'wr' && TW ? TW : S.types[pos])) {
    const p = pool[Math.floor(r() * pool.length)]
    b[t] = { type: t, val: Math.max(lo, Math.min(hi, Math.round(lo + r() * (hi - lo)))), qbFull: p.name, team: p.team, ...(pos === 'dl' ? { subpos: r() < 0.5 ? 'edge' : 'dt' } : pos === 'db' ? { subpos: r() < 0.5 ? 'cb' : 's' } : {}) }
  }
  return b
}
const KEYS = { tw: ['RecYds', 'Recs', 'RecTDs'], qb: ['PassYds', 'TDs', 'INTs', 'RushYds'], rb: ['RushYds', 'RushTDs', 'Carries', 'RecYds'], wr: ['Recs', 'RecYds', 'RecTDs'], te: ['Recs', 'RecYds', 'RecTDs'], dl: ['Sacks', 'TFL', 'Tackles'], lb: ['Tackles', 'TFL', 'Sacks', 'INTs'], db: ['INTs', 'PD', 'Tackles'] }
const STRETCH = ['soph', 'jr', 'summer', 'sr', 'signing']
// THE TAILS (owner 12-18: "no 5-star DB is getting 20 picks"): every season and single-game number, p50/p95/p99/max by
// position and stars, and the ceilings a real top high school recruit's season (10-14 games) stays under: [key, label, p99, max]
const SEASON_CAP = {
  qb: [['seasonPassYds', 'pass yds', 5200, 6000], ['seasonTDs', 'pass TD', 60, 68], ['seasonINTs', 'INT', 22, 30], ['seasonRushYds', 'rush yds', 1800, 2300]],
  rb: [['seasonRushYds', 'rush yds', 2800, 3300], ['seasonRushTDs', 'rush TD', 40, 46], ['seasonCarries', 'carries', 340, 400]],
  wr: [['seasonRecYds', 'rec yds', 2000, 2400], ['seasonRecs', 'catches', 110, 125], ['seasonRecTDs', 'rec TD', 26, 30]],
  te: [['seasonRecYds', 'rec yds', 1500, 1800], ['seasonRecs', 'catches', 90, 105], ['seasonRecTDs', 'rec TD', 20, 24]],
  dl: [['seasonSacks', 'sacks', 24, 28], ['seasonTFL', 'TFL', 35, 40], ['seasonTackles', 'tackles', 110, 130]],
  lb: [['seasonTackles', 'tackles', 185, 205], ['seasonSacks', 'sacks', 12, 15], ['seasonTFL', 'TFL', 30, 36], ['seasonINTs', 'INT', 7, 9]],
  db: [['seasonINTs', 'INT', 11, 13], ['seasonPD', 'PD', 25, 30], ['seasonTackles', 'tackles', 110, 130], ['seasonDefTDs', 'pick-6/TD', 3, 4]],
}
SEASON_CAP.tw = [...SEASON_CAP.wr, ...SEASON_CAP.db.map(([k, l, a, b]) => [`def.${k}`, `def ${l}`, a, b])]
const GAME_CAP = {
  qb: [['passYds', 'pass yds', 480, 550], ['tds', 'pass TD', 6, 7]],
  rb: [['rushYds', 'rush yds', 330, 400], ['rushTDs', 'rush TD', 5, 6]],
  wr: [['recYds', 'rec yds', 260, 320], ['rec', 'catches', 14, 17], ['recTDs', 'rec TD', 4, 5]],
  te: [['recYds', 'rec yds', 200, 250], ['rec', 'catches', 12, 14], ['recTDs', 'rec TD', 3, 4]],
  dl: [['sck', 'sacks', 4, 5.5], ['tfl', 'TFL', 5, 6.5]],
  lb: [['tk', 'tackles', 22, 26], ['sck', 'sacks', 3, 4]],
  db: [['int', 'INT', 3, 3], ['pd', 'PD', 5, 6]],
}
GAME_CAP.tw = [...GAME_CAP.wr, ...GAME_CAP.db.map(([k, l, a, b]) => [`def.${k}`, `def ${l}`, a, b])]
const get = (o, k) => k.split('.').reduce((x, y) => x?.[y], o) ?? 0
const pct = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))] }
const tails = {}   // pos → { all: { season: {k: []}, game: {k: []} }, [stars]: … }
const tailAdd = (pos, stars, kind, k, v) => { for (const at of ['all', stars]) { const t = ((tails[pos] ??= {})[at] ??= { season: {}, game: {} }); (t[kind][k] ??= []).push(v) } }
const bad = []
const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
const f1 = v => v.toFixed(1)

for (const pos of Object.keys(KEYS)) {
  const by = {}
  for (let i = 0; i < N; i++) {
    const r = seeded(`hs-check-${pos}-${i}`)
    const tw = pos === 'tw', P0 = tw ? 'wr' : pos
    const build = buildFor(P0, r)
    const seed = `hsc${pos}${i}`
    let c = { sport: 'nfl', seed, pos: P0, ...(tw ? { twoWay: true } : {}), build, base: build, ovr: S.ovr(P0, build), types: tw ? TW : S.types[P0], name: 'Guest', age: 16, phase: 'hs', hs: { school: newSchool(seed), stage: 'jr', seasons: [] } }
    c = { ...c, hs: R.hsInit(c, A, data) }
    const b0 = c.hs.base
    const B = (by[b0.stars] ??= { n: 0, gp: 0, w: 0, l: 0, champ: 0, miss: 0, tot: {}, perGame: {}, honors: {}, ends: {}, rankFrom: [], rankTo: [], offers: Object.fromEntries(STRETCH.map(s => [s, []])), total: [], signTier: [], lines: [] })
    B.n++
    // the calendar, as the screen plays it
    for (let guard = 0; guard < 8; guard++) {
      const n = R.nextStage(c)
      const stage = c.hs.stage
      if (stage === 'jr' && !R.stageDone(c, 'jr')) { c = { ...c, hs: R.bookSeason(c, A, data, 0) }; continue }
      if (n === null) break
      if (n === 'summer') c = { ...c, age: 17, hs: R.bookSummer(c, A, data) }
      else if (n === 'sr') c = { ...c, hs: R.bookSeason(c, A, data, 1) }
      else if (n === 'signing') {
        c = { ...c, hs: R.bookSigning(c, A, data) }
        // he signs with the best school that offered (the top of the board)
        const best = [...c.hs.offers].sort((a, b) => (b.tier ?? 0) - (a.tier ?? 0) || (teamsBy[a.short]?.fpiRank ?? 999) - (teamsBy[b.short]?.fpiRank ?? 999))[0]
        if (!best) { bad.push(`${seed}: no offers at Signing Day`); break }
        c = { ...c, hs: R.sign(c.hs, best.short) }
      } else if (n === 'allstar') c = { ...c, hs: R.bookAllStar(c) }
    }
    const hs = c.hs
    for (const k of [0, 1]) {
      const s = A.playSeason(c, k)
      const again = A.playSeason(c, k)
      if (JSON.stringify(again.games.map(g => [g.us, g.them, g.line])) !== JSON.stringify(s.games.map(g => [g.us, g.them, g.line]))) bad.push(`${seed} k${k}: the same seed played a different season`)
      for (const g of s.games) {
        if (g.us === g.them) bad.push(`${seed} k${k} g${g.n}: a tie ${g.us}-${g.them}`)
        if ((g.us > g.them) !== g.won) bad.push(`${seed} k${k} g${g.n}: won ${g.won} on ${g.us}-${g.them}`)
      }
      B.gp += s.games.length; B.w += s.w; B.l += s.l; B.champ += s.champion ? 1 : 0; B.miss += /Missed/.test(s.finish) ? 1 : 0
      for (const [k] of SEASON_CAP[pos]) tailAdd(pos, b0.stars, 'season', k, k.startsWith('def.') ? get(s.totals, k) : s.totals[k] ?? 0)
      for (const g of s.games) for (const [k] of GAME_CAP[pos]) tailAdd(pos, b0.stars, 'game', k, get(g.stats, k))
      for (const key of KEYS[pos]) B.tot[key] = (B.tot[key] ?? 0) + (s.totals[`season${key}`] ?? 0)
      for (const h of s.honors) B.honors[h] = (B.honors[h] ?? 0) + 1
      if (B.lines.length < 3 || VERBOSE) B.lines.push(`${s.cls} ${s.w}-${s.l} ${s.finish}: ${s.line}`)
    }
    const st = hs.st
    if (Math.abs(st.stars - b0.stars) > 1) bad.push(`${seed}: stars moved ${b0.stars} to ${st.stars}`)
    B.ends[st.stars] = (B.ends[st.stars] ?? 0) + 1
    B.rankFrom.push(b0.rank.overall); B.rankTo.push(st.rank.overall)
    for (const s of STRETCH) B.offers[s].push(hs.offers.filter(o => o.at === s).length)
    B.total.push(hs.offers.length)
    // (a player who held another star level for a stretch keeps the offers it brought: the range runs from the lowest
    // level he held to the highest)
    const held = [b0.stars, st.stars, ...hs.log.flatMap(x => [x.from?.stars, x.to?.stars])].filter(Number.isFinite)
    const lo = R.OFFER_RANGE[Math.min(...held)]?.[0] ?? 0, hi = R.OFFER_RANGE[Math.max(...held)]?.[1] ?? 99
    if (hs.offers.length < Math.min(lo, 2) || hs.offers.length > hi + 4) bad.push(`${seed}: ${hs.offers.length} offers, ${b0.stars}-star to ${st.stars}-star`)
    if (new Set(hs.offers.map(o => o.short)).size !== hs.offers.length) bad.push(`${seed}: one school offered twice`)
    if (hs.committed) B.signTier.push(hs.offers.find(o => o.short === hs.committed)?.tier ?? 0)
    // on to college
    const col = R.toCollege(c)
    if (col.phase !== 'college' || !col.college?.fromHS || col.college.committed !== hs.committed || col.college.cls0 !== 0 || !col.hs?.done || col.hs.seasons.length !== 2 || col.college.bank !== 2) bad.push(`${seed}: the college hand-off is incomplete`)
    if (VERBOSE && i < 2) console.log(`  ${pos} ${seed}: ${R.hsLine(col.hs)}; signed ${teamsBy[hs.committed]?.school}`)
  }
  for (const [stars, B] of Object.entries(by).sort((a, b) => b[0] - a[0])) {
    const seasons = B.n * 2
    console.log(`\n${pos.toUpperCase()} ${stars}-star at the start (${B.n} careers)`)
    console.log(`  a game: ${KEYS[pos].map(k => `${f1(B.tot[k] / B.gp)} ${k}`).join(', ')}`)
    console.log(`  a season: ${KEYS[pos].map(k => `${Math.round(B.tot[k] / seasons)} ${k}`).join(', ')}; ${f1(B.gp / seasons)} games, ${f1(B.w / seasons)}-${f1(B.l / seasons)}, state titles ${Math.round(100 * B.champ / seasons)}%, missed the playoffs ${Math.round(100 * B.miss / seasons)}%`)
    console.log(`  honors: ${Object.entries(B.honors).sort((a, b) => b[1] - a[1]).map(([h, n]) => `${h} ${Math.round(100 * n / seasons)}%`).join(', ') || 'none'}`)
    console.log(`  ended as: ${Object.entries(B.ends).sort((a, b) => b[0] - a[0]).map(([s, n]) => `${s}-star ${Math.round(100 * n / B.n)}%`).join(', ')}; national rank ${Math.round(avg(B.rankFrom))} → ${Math.round(avg(B.rankTo))} (avg)`)
    console.log(`  offers: ${STRETCH.map(s => `${s} ${f1(avg(B.offers[s]))}`).join(', ')}; in all ${f1(avg(B.total))} (${Math.min(...B.total)}–${Math.max(...B.total)}); signs at a tier ${f1(avg(B.signTier))} school`)
    for (const l of B.lines.slice(0, VERBOSE ? 99 : 2)) console.log(`    ${l}`)
    const T = tails[pos][stars]
    for (const kind of ['season', 'game']) console.log(`  ${kind} p50/p95/p99/max: ${(kind === 'season' ? SEASON_CAP : GAME_CAP)[pos].map(([k, l]) => `${l} ${[0.5, 0.95, 0.99].map(q => Math.round(pct(T[kind][k], q) * 10) / 10).join('/')}/${Math.max(...T[kind][k])}`).join(', ')}`)
  }
  // the ceilings, every star level together
  const T = tails[pos].all
  for (const kind of ['season', 'game']) for (const [k, l, p99, max] of (kind === 'season' ? SEASON_CAP : GAME_CAP)[pos]) {
    const a = T[kind][k], v99 = pct(a, 0.99), vmax = Math.max(...a)
    if (v99 > p99) bad.push(`${pos} ${kind} ${l}: p99 ${v99} over ${p99}`)
    if (vmax > max) bad.push(`${pos} ${kind} ${l}: max ${vmax} over ${max}`)
  }
  // (a 2- or 3-star's season well under a 5-star's)
  const [k0] = SEASON_CAP[pos][0], m5 = tails[pos][5]?.season[k0], m3 = tails[pos][3]?.season[k0]
  if (m5 && m3 && pct(m3, 0.5) > 0.9 * pct(m5, 0.5)) bad.push(`${pos}: a 3-star's median ${k0} ${pct(m3, 0.5)} close to a 5-star's ${pct(m5, 0.5)}`)
}
console.log(bad.length ? `\n${bad.length} problems:\n${bad.slice(0, 120).join('\n')}` : '\nall checks pass')
await server.close()
process.exit(bad.length ? 1 : 0)
