// Career's playoff odds against the results (2026-12-11, players: "every time I sim a QB season it says over 80% chance to
// win just to lose in the Super Bowl, 3 years in a row"). Careers at every strength, football and basketball, played the
// way the Career screen plays them (moments at the build's usual rate). For each playoff round: the card's chance
// (cardOdds, what the screen shows) against how often it was won, in bands; the final's card on its own; and the title
// rate a season by how good the build is. The best NFL teams win the Super Bowl about 25-35% of the time at the start of a
// season, and a heavy favourite in the game itself about 55-70%.
// Run from the repo root:  node scripts/moments/title-rate-check.mjs [careers-per-sport] [seasons]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const NC = Number(process.argv[2] ?? 30), NS = Number(process.argv[3] ?? 6)
const SPORTS = (process.env.SPORTS ?? 'nfl,bucket').split(',')
let bad = 0
const ok = (cond, what, ...info) => { if (!cond) bad++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${info.length ? `  (${info.join(' · ')})` : ''}`) }
const buildFor = (S, pos, r, best) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 1; j < best; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
const pc = x => `${(x * 100).toFixed(1)}%`
for (const sport of SPORTS) {
  await C.ensureSport(sport)
  const S = C.SPORT[sport], poses = process.env.POS ? process.env.POS.split(',') : sport === 'nfl' ? ['qb', 'qb', 'wr', 'rb', 'dl'] : ['guard', 'big']
  const bands = {}, fin = {}, tiers = {}
  const put = (B, shown, won) => { const b = Math.min(95, Math.floor(shown * 20) * 5); const x = (B[b] ??= { n: 0, s: 0, w: 0 }); x.n++; x.s += shown; x.w += won ? 1 : 0 }
  for (let i = 0; i < NC; i++) {
    const pos = poses[i % poses.length], r = seeded(`tr-${sport}-${i}`), best = process.env.BEST ? +process.env.BEST : [2, 4, 8, 14][i % 4]
    let c = C.newCareer({ sport, pos, build: buildFor(S, pos, seeded(`tr-b-${sport}-${i}`), best), name: 'Cole Norwood', owner: 'Guest', games: 'advanced', slot: 0, seed: `tr-${sport}-${i}` })
    c = C.runDraft(C.skipCombine(c))
    for (let y = 0; y < NS && c.team; y++) {
      let D; [c, D] = C.startSeason(c)
      for (let g = 0; g < 1500 && c.phase === 'season' && c.active.k < D.total; g++) {
        if (C.byeNow(c)) { c = C.byeRest(c, D); continue }
        if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
        if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
        c = C.advanceWeek(c, D)[0]
      }
      if (c.phase === 'season') c = C.finishRegular(c, D)
      const ovr = c.ovr, tier = ovr >= 95 ? '95+' : ovr >= 90 ? '90-94' : ovr >= 85 ? '85-89' : '<85'
      const fw = c.active?.final?.wins ?? 0, top = sport === 'nfl' ? (c.active?.final?.hasBye ? 'NO. 1 SEED' : fw >= 12 ? '12+ WINS' : null) : (fw >= 60 ? '60+ WINS' : fw >= 55 ? '55-59 WINS' : null)
      const T = (tiers[tier] ??= { n: 0, po: 0, t: 0, fin: 0 }); T.n++
      const T2 = top ? (tiers[top] ??= { n: 0, po: 0, t: 0, fin: 0 }) : { n: 0, po: 0, t: 0, fin: 0 }; T2.n++
      if (c.active?.po && c.active.po.stage !== 'done') { T.po++; T2.po++ }
      for (let g = 0; g < 12 && c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done'; g++) {
        const po = c.active.po, rd = po.rounds[po.idx], game = C.playoffGame(c, po)
        const shown = C.cardOdds(c, po)
        if (process.env.DBG && c.active.final.hasBye && po.idx === 0) console.log('DBG', c.ovr, JSON.stringify(c.simTeam && { o: c.simTeam.off, d: c.simTeam.def }), po.rounds.map(x => `${x.name.split(' ')[0]} ${x.opp} ${x.home} p${x.p}`).join(' | '), 'card', shown.toFixed(2))
        const hit = r() < C.momentHitRate(c, game)
        c = C.playoffRound(c, hit ? 0.7 : 0.35, game, hit, null)
        const won = c.active.po.rounds[po.idx].won
        put(bands, shown, won)
        if (rd.name === S.final) { put(fin, shown, won); T.fin++; T2.fin++ }
      }
      if (c.active?.po?.won) { T.t++; T2.t++ }
      if (c.phase === 'season') c = C.bookSeason(c)
      if (Array.isArray(c.offers)) { if (!c.offers.length) break; c = C.signOffer(c, c.offers.find(o => o.kind === 'stay') ?? c.offers[0]) }
      if (C.mustRetire(c) || c.contract.left <= 0) break
      c = C.nextSeason(c)
    }
  }
  const show = (title, B) => { console.log(`${sport} ${title}\n  band     rounds  shown    won`); for (const [b, x] of Object.entries(B).sort((a, b) => a[0] - b[0])) console.log(`  ${String(b).padStart(2)}-${String(+b + 5).padStart(3)}%  ${String(x.n).padStart(6)}  ${pc(x.s / x.n).padStart(6)}  ${pc(x.w / x.n).padStart(6)}`) }
  show('EVERY ROUND (the card)', bands)
  show('THE FINAL (the card)', fin)
  console.log(`${sport} titles by the build's overall (a season)`)
  for (const [k, T] of Object.entries(tiers)) console.log(`  ${k.padEnd(11)} seasons ${String(T.n).padStart(4)}  playoffs ${pc(T.po / T.n).padStart(6)}  final ${pc(T.fin / T.n).padStart(6)}  title ${pc(T.t / T.n).padStart(6)}`)
  const all = Object.values(bands).reduce((a, x) => ({ n: a.n + x.n, s: a.s + x.s, w: a.w + x.w }), { n: 0, s: 0, w: 0 })
  ok(Math.abs(all.w - all.s) / all.n < 0.03, `${sport}: the cards win about as often as they say`, `shown ${pc(all.s / all.n)}, won ${pc(all.w / all.n)}, ${all.n} rounds`)
  const hiF = Object.entries(fin).filter(([b]) => +b >= 75).reduce((a, [, x]) => a + x.n, 0), nF = Object.values(fin).reduce((a, x) => a + x.n, 0)
  if (sport === 'nfl') ok(hiF <= nF * 0.05, 'nfl: a Super Bowl card is rarely past 75%', `${hiF} of ${nF}`)
}
console.log(bad ? `${bad} FAILED` : 'all ok')
await server.close()
process.exit(bad ? 1 : 0)
