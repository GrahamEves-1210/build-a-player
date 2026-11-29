// Career: the made-up men on his team (draft picks, fill-ins) over the years. A name never repeats on a roster (all
// its rooms), and the names spread (no handful of first names over and over). A player report (11-29): "every rookie was the same name".
// Run from the repo root:  node scripts/moments/rookie-names-check.mjs [seasons=8]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const SX = { soccer: await server.ssrLoadModule('/src/lib/careerSoccer.js') }
const YRS = Number(process.argv[2] ?? 8)
const ONLY = process.argv[3] ?? null, REPS = Number(process.argv[4] ?? 1)
let bad = 0
const fail = (...m) => { bad++; console.log('FAIL', ...m) }

const buildFor = (S, pos, r) => {
  const pool = S.pool[pos].filter(p => p.attrs), b = {}
  for (const t of S.types[pos]) { const p = pool[Math.floor(r() * pool.length)]; b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } }
  return b
}
const made = c => Object.values(c.roster ?? {}).filter(Array.isArray).flat().filter(p => p.rookie && !p.photo)
function play(sport, pos, tag) {
  const S = C.SPORT[sport]
  let c = C.newCareer({ sport, pos, build: buildFor(S, pos, seeded(`rn-${tag}`)), name: 'Cole Norwood', owner: 'Guest', games: 'advanced', slot: 0 })
  c = C.skipCombine(c); c = C.runDraft(c)
  if (!c.team && c.draft?.offers?.length && SX[sport]?.signAcademy) c = SX[sport].signAcademy(c, c.draft.offers[0])
  const seen = []
  for (let yr = 0; yr < YRS; yr++) {
    let D; [c, D] = C.startSeason(c)
    for (let g = 0; g < 1500 && c.phase === 'season' && c.active.k < D.total; g++) {
      if (C.byeNow(c)) { c = C.byeRest(c, D); continue }
      if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
      if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
      c = C.advanceWeek(c, D)[0]
    }
    if (c.phase === 'season') c = C.finishRegular(c, D)
    for (let g = 0; g < 12 && c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done'; g++) { const po = c.active.po, game = C.playoffGame(c, po); c = C.playoffRound(c, 0.5, game, false, null) }
    if (c.phase === 'season') c = C.bookSeason(c)
    if (C.mustRetire(c)) break
    if (Array.isArray(c.offers)) { if (!c.offers.length) break; c = C.signOffer(c, c.offers.find(o => o.kind === 'stay') ?? c.offers[0]) }
    if (C.mustRetire(c) || c.contract.left <= 0) break
    c = C.nextSeason(c)
    const all = Object.values(c.roster ?? {}).filter(Array.isArray).flat().map(p => p.name)
    const dup = all.filter((n, i) => all.indexOf(n) !== i)
    if (dup.length) fail(sport, pos, tag, 'year', c.year, 'roster repeats', [...new Set(dup)].map(n => `${n} (${Object.entries(c.roster).filter(([, l]) => Array.isArray(l)).flatMap(([g, l]) => l.filter(p => p.name === n).map(p => `${g} ${p.rookie ? 'made-up' : 'real'} ${p.ovr}`)).join(' / ')})`).join(', '))
    seen.push(...made(c).map(p => p.name))
  }
  return [...new Set(seen)]
}
for (const [sport, pos] of [['nfl', 'qb'], ['nfl', 'db'], ['bucket', 'guard'], ['bucket', 'big']].filter(([s, p]) => !ONLY || ONLY === `${s}-${p}`)) for (let rep = 0; rep < REPS; rep++) {
  if (C.ensureSport) await C.ensureSport(sport)
  const a = play(sport, pos, `${sport}-${pos}-a`), b = play(sport, pos, `${sport}-${pos}-b`)
  const firsts = new Set(a.map(n => n.split(' ')[0]))
  const shared = a.filter(n => b.includes(n)).length
  console.log(`${sport} ${pos}: ${a.length} made-up men, ${firsts.size} first names (${a.slice(0, 6).join(', ')}); shared with a second career: ${shared}`)
  if (a.length >= 6 && firsts.size < a.length / 3) fail(sport, pos, 'first names pile up', a.join(', '))
  // (two careers on the same team share the league's made-up men: other teams' rosters are seeded by team. Reported only)
}
console.log(bad ? `${bad} FAIL` : 'all ok')
await server.close()
