// One man, one team (2026-12-11, players: "Wemby is both on my team in Career and also still on the Spurs"; a Defensive
// Player ballot with Wembanyama at #1 for Brooklyn and #5 for San Antonio). Careers in football and basketball played
// season after season, every offseason's signings and trades on the record: each season, no real man is on two teams'
// rosters, and no ballot or field (the football races, basketball's awards and Sixth Man) lists a man twice.
// Run from the repo root:  node scripts/moments/dup-roster-check.mjs [careers-per-sport] [seasons]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const NC = Number(process.argv[2] ?? 4), NS = Number(process.argv[3] ?? 6)
let bad = 0
const ok = (cond, what, ...info) => { if (!cond) bad++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${info.length ? `  (${info.join(' · ')})` : ''}`) }
const buildFor = (S, pos, r) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 0; j < 5; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
function playSeason(c, r) {
  let D; [c, D] = C.startSeason(c)
  for (let g = 0; g < 1500 && c.phase === 'season' && c.active.k < D.total; g++) {
    if (C.byeNow(c)) { c = C.byeRest(c, D); continue }
    if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
    if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
    c = C.advanceWeek(c, D)[0]
  }
  if (c.phase === 'season') c = C.finishRegular(c, D)
  for (let g = 0; g < 12 && c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done'; g++) { const po = c.active.po, game = C.playoffGame(c, po); c = C.playoffRound(c, r() < 0.5 ? 0.7 : 0.35, game, false, null) }
  if (c.phase === 'season') c = C.bookSeason(c)
  return c
}
const dupsOf = names => { const seen = new Set(), d = new Set(); for (const n of names) (seen.has(n) ? d : seen).add(n); return [...d] }
let signed = 0
for (const [sport, poses] of [['bucket', ['guard', 'big']], ['nfl', ['qb', 'wr', 'dl', 'db']]]) {
  await C.ensureSport(sport)
  const S = C.SPORT[sport], real = new Set(S.groups.flatMap(g => (S.pool[g] ?? []).map(p => p.name)))
  let rosterDups = [], fieldDups = [], seasons = 0
  for (let i = 0; i < NC; i++) {
    const pos = poses[i % poses.length], r = seeded(`dup-${sport}-${i}`)
    let c = C.newCareer({ sport, pos, build: buildFor(S, pos, seeded(`dup-b-${sport}-${i}`)), name: 'Cole Norwood', owner: 'Guest', games: 'off', slot: 0, seed: `dup-${sport}-${i}` })
    c = C.runDraft(C.skipCombine(c))
    for (let y = 0; y < NS && c.team; y++) {
      c = playSeason(c, r)
      if (Array.isArray(c.offers)) { if (!c.offers.length) break; c = C.signOffer(c, c.offers.find(o => o.kind === 'stay') ?? c.offers[0]) }
      if (C.mustRetire(c) || c.contract.left <= 0) break
      c = C.nextSeason(c)
      seasons++
      const mine = C.CAREER_X.rosterFor(c)
      signed += Object.values(mine).filter(Array.isArray).flat().filter(p => real.has(p.name) && !(S.pool[S.groups.find(g => (S.pool[g] ?? []).some(x => x.name === p.name))] ?? []).some(x => x.name === p.name && x.team === c.team)).length
      const all = S.teams.flatMap(t => Object.values(C.CAREER_X.rosterFor(c, t.short) ?? {}).filter(Array.isArray).flat().map(p => p.name).filter(n => real.has(n)))
      const d = dupsOf(all); if (d.length) rosterDups.push(`${c.team} y${c.year}: ${d.slice(0, 3).join(', ')}`)
      const field = sport === 'bucket' ? [...C.__race.hoopField(c, 41), ...[]] : C.__race.field(c)
      const fd = dupsOf(field.map(x => x.name)); if (fd.length) fieldDups.push(`${c.team} y${c.year}: ${fd.slice(0, 3).join(', ')}`)
      if (sport === 'bucket') { const sf = dupsOf(C.__race.sixthField(c).map(x => x.name)); if (sf.length) fieldDups.push(`bench ${sf.join(', ')}`) }
    }
  }
  ok(!rosterDups.length, `${sport}: no real man on two teams' rosters`, `${seasons} seasons`, ...rosterDups.slice(0, 3))
  ok(!fieldDups.length, `${sport}: no man twice in an awards field`, ...fieldDups.slice(0, 3))
}
console.log(`(real men his teams signed or traded for, summed over the seasons: ${signed})`)
console.log(bad ? `${bad} FAILED` : 'all ok')
await server.close()
process.exit(bad ? 1 : 0)
