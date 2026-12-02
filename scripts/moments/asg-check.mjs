// The All-Star teams at the break and the All-Star Game (lib/allStarGame.js): named at the break off the season so
// far, the game played that Sunday with a box score that adds up, the booked season agreeing with the break.
//   node scripts/moments/asg-check.mjs [careers]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const NC = Number(process.argv[2] ?? 6)
let bad = 0
const ok = (cond, ...m) => { if (!cond) { bad++; console.log('FAIL', ...m) } }
const S = C.SPORT.bucket
const bfor = (pos, r, best) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 1; j < best; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
let seasons = 0, named = 0, starters = 0, hurt = 0, mvp = 0, withGame = 0
const scores = []
for (let i = 0; i < NC; i++) {
  const pos = i % 2 ? 'big' : 'guard'
  let c = C.newCareer({ sport: 'bucket', pos, build: bfor(pos, seeded(`asg-${i}`), i % 3 === 0 ? 3 : 9), name: 'Cole Norwood', owner: 'Guest', games: 'off', slot: 0, seed: `asg-career-${i}` }); c = C.skipCombine(c); c = C.runDraft(c)
  for (let y = 0; y < 5; y++) {
    let D; [c, D] = C.startSeason(c)
    for (let g = 0; g < 900 && c.active.k < D.total; g++) { if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue } if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue } c = C.advanceWeek(c, D)[0] }
    const A = c.active.asg
    ok(!!A, 'an All-Star break with the teams named', i, y)
    if (A) {
      withGame++
      const note = c.active.feed.find(e => e.asg)
      ok(!!note && note.k === A.at, 'the game in the feed at the break', note?.k, A.at)
      ok(A.at >= 53 && A.at <= 55, 'the break at game 53-55', A.at)
      for (const k of ['E', 'W']) ok(A.box[k].reduce((s, x) => s + x.pts, 0) === (k === 'E' ? A.box.e : A.box.w), 'a side adds up to its score', k)
      ok(A.box.E.length === 12 && A.box.W.length === 12, 'twelve a side', A.box.E.length, A.box.W.length)
      ok(A.box.e !== A.box.w, 'no tie')
      scores.push(A.box.e, A.box.w)
      const mine = [...A.box.E, ...A.box.W].some(x => x.me)
      ok(mine === (A.sel && !A.hurt), 'he plays when he was named and fit', A.sel, A.hurt)
      if (A.sel) named++; if (A.starter) starters++; if (A.hurt) hurt++
    }
    c = C.finishRegular(c, D)
    for (let k = 0; k < 8 && c.active?.po && c.active.po.stage !== 'done'; k++) c = C.playoffRound(c, null)
    const sel = A?.sel
    if (c.phase !== 'offseason') c = C.bookSeason(c)
    const s = c.seasons.at(-1); seasons++
    if (A) ok(!!s.proBowl === (!!sel || !!s.award), 'the booked All-Star is the one named at the break', sel, s.proBowl)
    if (s.asgMvp) mvp++
    if (c.offers?.length) c = C.signOffer(c, c.offers[0])
    c = C.nextSeason(c)
    if (c.phase === 'retired') break
  }
}
console.log(`${seasons} seasons · a game ${withGame} · All-Star ${named} (starter ${starters}, hurt ${hurt}) · ASG MVP ${mvp} · scores ${Math.min(...scores)}-${Math.max(...scores)}`)
console.log(bad ? `${bad} FAILED` : 'all good')
await server.close()
process.exit(bad ? 1 : 0)
