// A WR1's looks in Career (2026-12-11, a player: "I made a 99 overall WR/DB in the league but I can't get more than 5
// targets a game"). Top receiver builds (one-way and two-way WR/DB) through a season of Career's sim: targets a game.
// An NFL WR1 sees about 8-11 a game. Run from the repo root:  node scripts/moments/wr-targets-check.mjs [careers]
import { createServer } from 'vite'
globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { TW_TYPES } = await server.ssrLoadModule('/src/lib/twoWay.js')
await C.ensureSport('nfl')
const S = C.SPORT.nfl, N = Number(process.argv[2] ?? 12)
let bad = 0
const top = (types, val) => Object.fromEntries(types.map(t => [t, { type: t, val, qb: 'X', qbFull: 'X', team: 'KC', ...(t === 'size' ? { subpos: 'cb' } : {}) }]))
for (const tw of [false, true]) for (const val of [11, 9]) {
  const per = []; let ovr = 0
  for (let i = 0; i < N; i++) {
    let c = C.newCareer({ sport: 'nfl', pos: 'wr', build: top(tw ? TW_TYPES : S.types.wr, val), name: 'Cole Norwood', owner: 'Guest', games: 'off', twoWay: tw, seed: `tg-${tw}-${val}-${i}` })
    c = C.runDraft(C.skipCombine(c)); ovr = c.ovr
    let D; [c, D] = C.startSeason(c)
    for (let g = 0; g < 1500 && c.phase === 'season' && c.active.k < D.total; g++) {
      if (C.byeNow(c)) { c = C.byeRest(c, D); continue }
      if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
      if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
      c = C.advanceWeek(c, D)[0]
    }
    const gs = (D.finalize().games ?? []).filter(g => !g.sat)
    per.push(gs.reduce((s, g) => s + (g.targets ?? 0), 0) / Math.max(1, gs.length))
  }
  const m = per.reduce((a, b) => a + b, 0) / per.length
  const want = val === 11
  const pass = !want || (m >= 7.8 && m <= 11.5)
  if (!pass) bad++
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${tw ? 'WR/DB' : 'WR   '} every rating ${val} (ovr ${ovr}): ${m.toFixed(1)} targets a game${want ? ' (8-11 wanted)' : ''}`)
}
console.log(bad ? `${bad} FAILED` : 'all ok')
await server.close(); process.exit(bad ? 1 : 0)
