// Career's path (lib/careerPath.js, 2026-12-15): the season path and the career road for every sport, played the way
// the hub plays them. Checks a stop for every game, stars 0-3 (null only for a game he didn't play), one current stop,
// the season's log booked with the season (season.path), an old save with no log, a retired career, a college start.
// Run from the repo root:  node scripts/moments/path-check.mjs
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const P = await server.ssrLoadModule('/src/lib/careerPath.js')
const G = await server.ssrLoadModule('/src/lib/careerGrade.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const SX = { soccer: await server.ssrLoadModule('/src/lib/careerSoccer.js') }
let bad = 0
const fail = (...m) => { bad++; console.log('FAIL', ...m) }
const buildFor = (S, pos, r) => {
  const pool = S.pool[pos].filter(p => p.attrs), b = {}
  for (const t of S.types[pos]) {
    let p = pool[Math.floor(r() * pool.length)]
    for (let j = 0; j < 5; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q }
    b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos }
  }
  return b
}
function checkSeason(tag, c, P0) {
  const sp = P0 ?? P.seasonPath(c)
  if (sp.none) return fail(tag, 'no path')
  const games = sp.stops.filter(x => x.kind === 'game')
  const covered = games.reduce((n, x) => n + (x.to - x.from + 1), 0)
  if (covered !== sp.total) fail(tag, 'games covered', covered, 'of', sp.total)
  for (const x of sp.stops) {
    if (x.stars != null && !(x.stars >= 0 && x.stars <= 3 && Number.isInteger(x.stars))) fail(tag, 'stars', x.stars)
    if (x.kind === 'game' && x.state === 'done' && x.stars == null && !x.dnp) fail(tag, 'played stop without stars', x.label)
  }
  const now = sp.stops.filter(x => x.state === 'now').length
  if (now > 1) fail(tag, 'two current stops')
  if (games.length > 40) fail(tag, 'too many stops', games.length)
  return sp
}
function play(c, D, upTo = Infinity) {
  let guard = 0
  while (c.active.k < Math.min(D.total, upTo) && guard++ < 900) {
    if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
    if (c.active.injury) { const [n] = C.resolveInjury(c, D, false, false); c = n; continue }
    if (c.active.moment) { const [n] = C.chooseMoment(c, D, c.active.moment.options[0]); c = n; continue }
    if (C.breakNow?.(c) && SX.soccer?.default) { /* soccer's break settles itself by playing on */ }
    const [n] = C.advanceWeek(c, D); if (n === c) break; c = n
  }
  return c
}
const dist = [0, 0, 0, 0, 0]
const CASES = [['nfl', 'qb'], ['nfl', 'wr'], ['nfl', 'dl'], ['nfl', 'k'], ['bucket', 'guard'], ['bucket', 'big'], ['soccer', 'st'], ['baseball', 'bat']]
for (const [sport, pos] of CASES) {
  if (C.ensureSport) await C.ensureSport(sport)
  const S = C.SPORT[sport]
  if (!S?.pool?.[pos]) { console.log(sport, pos, 'not in this build'); continue }
  const tag = `${sport}/${pos}`
  try {
    let c = C.newCareer({ sport, pos, build: buildFor(S, pos, seeded(`path-${sport}-${pos}`)), name: 'Cole Norwood', owner: 'Guest', games: 'advanced', slot: 0 })
    c = C.skipCombine(c); c = C.runDraft(c)
    if (!c.team && c.draft?.offers?.length && SX[sport]?.signAcademy) c = SX[sport].signAcademy(c, c.draft.offers[0])
    if (c.phase === 'draft' && c.team) c = { ...c, phase: 'preseason' }
    // the road before a ball is played
    const r0 = P.careerRoad(c)
    if (r0.cur < 0) fail(tag, 'no current season on the road')
    let D; [c, D] = C.startSeason(c)
    checkSeason(`${tag} start`, c)
    c = play(c, D, Math.floor(D.total / 2))
    const mid = checkSeason(`${tag} mid`, c)
    const cur = mid.stops[mid.cur]
    if (!cur) fail(tag, 'no current stop mid-season')
    c = play(c, D)
    const end = checkSeason(`${tag} end`, c)
    for (const x of end.stops) if (x.kind === 'game') for (const g of x.games) if (g.stars != null) dist[g.stars]++; else dist[4]++
    // the regular season done: the bracket, or the offseason
    if (!C.mustRetire?.(c) && c.active.k >= D.total) {
      c = C.finishRegular(c, D)
      let guard = 0
      while (c.active?.po && c.active.po.stage !== 'done' && guard++ < 10) {
        checkSeason(`${tag} playoffs`, c)
        const po = c.active.po
        const game = C.playoffGame(c, po)
        c = C.playoffRound(c, 0.7, game, true, null)
      }
      if (c.active?.po) { checkSeason(`${tag} bracket done`, c); c = C.bookSeason(c) }
    }
    if (c.phase !== 'offseason') { fail(tag, 'not in the offseason:', c.phase); continue }
    const s = c.seasons[c.seasons.length - 1]
    if (!s.path) fail(tag, 'season booked without its path')
    else {
      const lg = G.readLog(s.path)
      if (lg.length !== D.total) fail(tag, 'log length', lg.length, D.total)
      checkSeason(`${tag} booked`, c, P.seasonPath(c, s))
    }
    const road = P.careerRoad(c)
    const done = road.stops.filter(x => x.kind === 'season' && x.state === 'done')
    if (done.length !== 1) fail(tag, 'road seasons done', done.length)
    if (road.stops[road.cur]?.id !== 'now' || !road.stops[road.cur].upcoming) fail(tag, 'offseason: the next season is not current')
    if (!road.stops.some(x => x.kind === 'gate')) fail(tag, 'no gates')
    if (done[0].stars != null && done[0].stars > 3) fail(tag, 'season stars')
    // into the second season
    const n2 = C.nextSeason(c)
    if (n2 !== c) {
      let D2; let c2 = n2
      if (c2.phase === 'preseason') { [c2, D2] = C.startSeason(c2); c2 = play(c2, D2, 4); checkSeason(`${tag} year 2`, c2); const r2 = P.careerRoad(c2); if (r2.stops[r2.cur]?.state !== 'now') fail(tag, 'year 2 road current') }
    }
    // an old save: a season booked before the path (no log): no stops, no crash, the road still draws
    const old = { ...c, seasons: c.seasons.map(x => { const { path, ...rest } = x; return rest }) }
    if (!P.seasonPath(old, old.seasons[0]).none) fail(tag, 'old save: expected no season path')
    P.careerRoad(old)
    // retired
    const ret = C.retire(c)
    const rr = P.careerRoad(ret)
    if (rr.cur !== -1 || rr.stops[rr.stops.length - 1].kind !== 'retired') fail(tag, 'retired road')
    console.log(`${tag}: ${end.stops.length} stops (${end.stops.filter(x => x.kind === 'game').length} game stops, block ${end.block}), road ${road.stops.length} stops, gates ${road.stops.filter(x => x.kind === 'gate').map(x => x.name).join('/')}, flags ${road.stops.filter(x => x.flag).map(x => x.flag).join(' | ') || '-'}`)
  } catch (e) { fail(tag, e.stack.split('\n').slice(0, 4).join(' | ')) }
}
// the bye and the deadline at the same game (12-17: a Week 9 bye and the deadline both sat at game 8 and both read as
// now): one current stop, the one that comes first in the week (a Week 9 bye before the deadline, a Week 10 one after it)
{
  const S = C.SPORT.nfl, seen = new Set()
  for (let t = 0; t < 80 && seen.size < 2; t++) {
    let c = C.newCareer({ sport: 'nfl', pos: 'wr', build: buildFor(S, 'wr', seeded(`path-bye-${t}`)), name: 'Cole Norwood', owner: 'Guest', games: 'advanced', slot: 0 })
    c = C.skipCombine(c); c = C.runDraft(c)
    if (c.phase === 'draft' && c.team) c = { ...c, phase: 'preseason' }
    let D; [c, D] = C.startSeason(c)
    const wk = c.active.bye?.wk
    if ((wk !== 9 && wk !== 10) || seen.has(wk)) continue
    c = play(c, D, wk - 1)
    if (c.active.k !== wk - 1 || !C.byeNow(c) || !C.canDeadlineTrade(c)) continue
    seen.add(wk)
    const sp = checkSeason(`bye week ${wk}`, c)
    const now = sp.stops.filter(x => x.state === 'now')
    const want = wk === 9 ? 'bye' : 'deadline'
    if (now.length !== 1 || now[0].kind !== want) fail(`bye week ${wk}`, 'current', now.map(x => x.kind).join(','), 'want', want)
    if (wk === 9) {
      // the bye taken: the deadline is the stop now
      const c2 = C.byeRest(c, D), sp2 = checkSeason('bye week 9, rested', c2)
      if (sp2.stops[sp2.cur]?.kind !== 'deadline') fail('bye week 9, rested: current', sp2.stops[sp2.cur]?.kind)
    }
  }
  console.log(`bye and deadline together: weeks ${[...seen].join(', ') || 'none found'}`)
}
// a college start: his college seasons first on the road, in their own chapter
{
  const S = C.SPORT.nfl
  let c = C.newCareer({ sport: 'nfl', pos: 'qb', build: buildFor(S, 'qb', seeded('path-col')), name: 'Cole Norwood', owner: 'Guest' })
  c = { ...c, college: { done: true, school: 'BAMA', schoolName: 'Alabama', seasons: [{ cls: 'FR', schoolName: 'Alabama', record: '11-2' }, { cls: 'SO', schoolName: 'Alabama', record: '12-1', champion: true }, { cls: 'JR', schoolName: 'Alabama', record: '10-3', heisman: true }] } }
  c = C.skipCombine(c); c = C.runDraft(c)
  const road = P.careerRoad(c)
  const col = road.stops.filter(x => x.kind === 'college')
  if (col.length !== 3 || col.some(x => x.chapter !== 'college')) fail('college', col.length)
  if (road.stops[0].kind !== 'college') fail('college first')
  console.log(`college: ${col.map(x => x.label).join(' ')}, then ${road.stops.filter(x => x.kind === 'season').length} pro stops`)
}
const tot = dist.reduce((a, b) => a + b, 0)
console.log(`game stars: 0★ ${Math.round(dist[0] / tot * 100)}%, 1★ ${Math.round(dist[1] / tot * 100)}%, 2★ ${Math.round(dist[2] / tot * 100)}%, 3★ ${Math.round(dist[3] / tot * 100)}%, did not play ${Math.round(dist[4] / tot * 100)}%`)
console.log(bad ? `${bad} problems` : 'path: all good')
await server.close()
process.exit(bad ? 1 : 0)
