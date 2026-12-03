// Two-way WR/DB careers (lib/twoWay.js, lib/career.js twoWaySim): careers played the way the Career screen plays them,
// side by side with one-way receivers on the same receiver builds. Prints each season's line on both sides, the
// development points (14/9 of a receiver's), the draft and the money, and checks nothing breaks.
// Run from the repo root:  node scripts/moments/twoway-check.mjs [careers] [seasons]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const T = await server.ssrLoadModule('/src/lib/twoWay.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const N = Number(process.argv[2] ?? 4), YRS = Number(process.argv[3] ?? 6)
const S = C.SPORT.nfl
const pick = (pos, t, r) => {
  const pool = S.pool[pos].filter(p => p.attrs)
  let p = pool[Math.floor(r() * pool.length)]
  for (let j = 0; j < 4; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q }
  return { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos }
}
function play(c, r) {
  for (let yr = 0; yr < YRS; yr++) {
    let D; [c, D] = C.startSeason(c)
    for (let g = 0; g < 1500 && c.phase === 'season' && c.active.k < D.total; g++) {
      if (C.byeNow(c)) { c = C.byeRest(c, D); continue }
      if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
      if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
      c = C.advanceWeek(c, D)[0]
    }
    if (c.phase === 'season') c = C.finishRegular(c, D)
    for (let g = 0; g < 12 && c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done'; g++) {
      const po = c.active.po, game = C.playoffGame(c, po)
      c = C.playoffRound(c, 0.6, game, r() < 0.5, null)
    }
    if (c.phase === 'season') c = C.bookSeason(c)
    c = C.campDrill(c, 0.8, null, true)
    if (Array.isArray(c.offers)) { if (!c.offers.length) break; c = C.signOffer(c, c.offers.find(o => o.kind === 'stay') ?? c.offers[0]) }
    if (C.mustRetire(c) || c.contract.left <= 0) break
    c = C.nextSeason(c)
  }
  return c
}
let bad = 0
for (let i = 0; i < N; i++) {
  const r = seeded(`tw-${i}`)
  const wr = Object.fromEntries(T.TW_TYPES.slice(0, 9).map(t => [t, pick('wr', t, r)]))
  const db = T.carriedDbBuild(wr)
  for (const t of T.TW_DB_ONLY) db[t] = pick('db', t, r)
  const build = T.unionBuild(wr, db)
  for (const two of [true, false]) {
    let c = C.newCareer({ sport: 'nfl', pos: 'wr', build: two ? build : wr, name: 'Cole Norwood', owner: 'Guest', twoWay: two })
    const stock = C.stockOf(c)
    c = C.skipCombine(c); c = C.runDraft(c)
    try { c = play(c, seeded(`tw-play-${i}`)) } catch (e) { bad++; console.log('FAILED', two, e.stack); continue }
    console.log(`\n${two ? 'TWO-WAY' : 'WR ONLY'} #${i} types ${c.types.length} ovr ${c.ovr}${two ? ` db ${C.dbOvrOf(c)} value ${C.twoWayValue(c).toFixed(1)}` : ''} stock ${JSON.stringify(stock)} dev earned ${c.dev.points + c.dev.spent} carry ${c.dev.carry ?? 0} legacy ${C.legacyOf(c).score}`)
    for (const s of c.seasons) {
      console.log(`  ${s.season} ${s.team} ${s.wins}-${s.losses} ovr ${s.ovr}${s.dbOvr ? '/' + s.dbOvr : ''}  ${s.stats.recs} rec ${s.stats.recYds} yds ${s.stats.tds} td${s.def ? `  | ${s.def.tackles} tkl ${s.def.ints} int ${s.def.pbus} pd rtgA ${s.def.rtgA}` : ''}${s.proBowl ? ' PB' : ''}${s.allPro ? ' AP' : ''}${s.award ? ` ${s.awardName}` : ''}${s.race ? `  vote: ${['MVP', 'OPOY', 'DPOY'].map(A => `${A} ${s.race[A]?.place ?? '-'}`).join(' ')}` : ''}${s.records?.length ? `  records: ${s.records.join(', ')}` : ''}`)
      // (2026-12-03: a two-way man is on all three ballots, the defense's on his corner's year)
      if (two && s.race && (!s.race.DPOY || !s.race.MVP || !s.race.OPOY)) { bad++; console.log('  MISSING A BALLOT') }
      if (two && !s.def) { bad++; console.log('  NO DEF LINE') }
    }
    console.log(`  contract $${c.contract?.perYear}M x${c.contract?.years}`)
  }
}
console.log(bad ? `\n${bad} problems` : '\nall good')
await server.close()
