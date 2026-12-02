// Basketball Career's playoff series: does the card's chance come true? (a player, 2026-12-02: "lost six straight years
// to teams I had a ~90% chance of beating"). Careers are played to their playoffs, then each round is replayed under
// thousands of seeds: the moment landed at the build's own rate (momentHitRate) and the series played on through
// playoffRound, exactly as the hub does. Wins are binned by the chance the card showed (cardOdds), and with the moments
// off against rd.p. Run from the repo root:  node scripts/moments/series-odds-check.mjs [seeds-per-round=1500] [careers=3]
import { createServer } from 'vite'
globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const N = Number(process.argv[2] ?? 1500), NC = Number(process.argv[3] ?? 3)
if (C.ensureSport) await C.ensureSport('bucket')
const S = C.SPORT.bucket
const buildFor = (pos, r, top) => {
  const pool = S.pool[pos].filter(p => p.attrs), b = {}
  for (const t of S.types[pos]) {
    let p = pool[Math.floor(r() * pool.length)]
    for (let j = 0; j < top; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q }
    b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos }
  }
  return b
}
function toPlayoffs(c0) {
  let c = C.skipCombine(c0); c = C.runDraft(c)
  let D; [c, D] = C.startSeason(c)
  for (let g = 0; c.active.k < D.total && g < 900; g++) {
    if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
    if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
    if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
    c = C.advanceWeek(c, D)[0]
  }
  c = C.finishRegular(c, D)
  return c.active?.po && c.active.po.stage !== 'done' && !c.active.out ? c : null
}
const bins = {}, binsOff = {}, binsHit = {}, binsMiss = {}
const add = (B, p, w) => { const k = Math.min(9, Math.floor(p * 10)); (B[k] ??= { n: 0, w: 0, p: 0 }); B[k].n++; B[k].w += w ? 1 : 0; B[k].p += p }
let careers = 0
for (let i = 0; careers < NC && i < 60; i++) {
  const pos = i % 2 ? 'big' : 'guard'
  let c = null
  try { c = toPlayoffs(C.newCareer({ sport: 'bucket', pos, build: buildFor(pos, seeded(`soc-${i}`), 12), name: 'Cole Norwood', owner: 'Guest', games: 'advanced', slot: 0 })) } catch (e) { continue }
  if (!c) continue
  careers++
  // every round he could reach: the rounds of this bracket, each replayed under N seeds
  const rounds = c.active.po.rounds.length
  for (let idx = 0; idx < rounds; idx++) {
    if (!c.active.po.rounds[idx].series) continue
    for (let k = 0; k < N; k++) {
      // (the bracket's own odds, and the same round set to a favourite's: 70, 80, 90, 95%)
      const P = [null, 0.7, 0.8, 0.9, 0.95][k % 5]
      const po0 = { ...c.active.po, idx, rounds: c.active.po.rounds.map((r, j) => (j === idx && P ? { ...r, p: P } : r)) }
      const rd = po0.rounds[idx]
      const x = { ...c, seed: `${c.seed}~${k}`, active: { ...c.active, po: po0 } }
      const game = C.playoffGame(x, po0), card = C.cardOdds(x, po0)
      const hit = seeded(`hr-${x.seed}-${idx}`)() < C.momentHitRate(x, game)
      const y = C.playoffRound(x, hit ? 0.7 : 0.3, game, hit, null)
      add(bins, card, y.active.po.line.at(-1).won)
      // the stakes line ("Land it: about X% to take the series. Miss it: about Y%"), both ways
      const o = C.roundOdds(x, rd, game, false, idx)
      add(binsHit, o.hit, C.playoffRound(x, 0.7, game, true, null).active.po.line.at(-1).won)
      add(binsMiss, o.miss, C.playoffRound(x, 0.3, game, false, null).active.po.line.at(-1).won)
      const z = C.playoffRound(x, null)
      add(binsOff, rd.p, z.active.po.line.at(-1).won)
    }
  }
}
const show = (name, B) => {
  console.log(name)
  for (const k of Object.keys(B).sort((a, b) => a - b)) { const b = B[k]; console.log(`  card ${(b.p / b.n * 100).toFixed(1).padStart(5)}%  won ${(b.w / b.n * 100).toFixed(1).padStart(5)}%  (${b.n} series)`) }
}
console.log(`${careers} careers`)
show('moments on (card = cardOdds)', bins)
show('moments off (card = rd.p)', binsOff)
show('landed (card = the stakes line\'s hit)', binsHit)
show('missed (card = the stakes line\'s miss)', binsMiss)
await server.close()
