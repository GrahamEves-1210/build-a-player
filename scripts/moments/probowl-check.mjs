// A football Career says Pro Bowl, never All-Star (a player, 2026-12-06: "that career pro bowl glitch, it keeps saying
// all star"). Whole football careers (every position, a few seasons each, an honors season forced on each) and every
// string they carry are read for "All-Star": the sport's own words (SPORT.nfl honor / honors), the feed's notes and
// headlines, the decision cards dealt, the playoff lines, the booked seasons, the career card (the share card's and
// the legacy page's source), the squad honors' names. Basketball is read the other way: it says All-Star, never Pro Bowl.
// Then the same words through the page's own filter, lib/appTerms.js appSafe (the clean build, on for every build
// since 11-30: lib/termMap.js): that is where a football page's "Pro Bowl" becomes "All-Star". Reported, not failed:
// the term map is the owner's IP call (11-17, 11-30, 12-01).
// Run from the repo root:  node scripts/moments/probowl-check.mjs [careers a position] [seasons]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { HONOR_NAME } = await server.ssrLoadModule('/src/lib/teamSeason.js')
const { TERM_MAP } = await server.ssrLoadModule('/src/lib/termMap.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
await C.ensureSport?.('bucket')
const N = Number(process.argv[2] ?? 2), YEARS = Number(process.argv[3] ?? 3)
let bad = 0
const ok = (cond, what, ...info) => { if (!cond) { bad++; console.log(`FAIL ${what}${info.length ? `  (${info.join(' · ')})` : ''}`) } }
const ALLSTAR = /\ball[- ]?stars?\b/i, PROBOWL = /\bpro bowl/i
// every string a value carries (keys are code, not copy)
const texts = (v, out = [], seen = new Set()) => {
  if (typeof v === 'string') out.push(v)
  else if (v && typeof v === 'object' && !seen.has(v)) { seen.add(v); for (const x of Array.isArray(v) ? v : Object.values(v)) texts(x, out, seen) }
  return out
}
const buildFor = (S, pos, r) => {
  const pool = S.pool[pos].filter(p => p.attrs), b = {}
  for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 0; j < 5; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } }
  return b
}
// a career, season by season, every string it shows gathered on the way
function career(sport, pos, i) {
  const S = C.SPORT[sport], said = []
  let c = C.newCareer({ sport, pos, build: buildFor(S, pos, seeded(`pbc-${sport}-${pos}-${i}`)), name: 'Cole Norwood', owner: 'Guest', games: 'off', slot: 0, seed: `pbc-${sport}-${pos}-${i}` })
  c = C.runDraft(C.skipCombine(c))
  for (let y = 0; y < YEARS && c && !c.retired; y++) {
    let D; [c, D] = C.startSeason(c)
    for (let g = 0; g < 1500 && c.phase === 'season' && c.active.k < D.total; g++) {
      if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
      if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
      if (c.active.moment) { texts(c.active.moment, said); c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
      c = C.advanceWeek(c, D)[0]
    }
    if (c.phase === 'season') c = C.finishRegular(c, D)
    for (let g = 0; g < 12 && c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done'; g++) c = C.playoffRound(c, null)
    texts(c.active, said)
    if (c.phase === 'season') c = C.bookSeason(c)
    // (an honors season, whatever he did: the honor's own name is what's under test)
    c = { ...c, seasons: c.seasons.map((s, k) => (k === c.seasons.length - 1 ? { ...s, proBowl: true } : s)) }
    texts(c.seasons, said); texts(c.events, said)
    c = C.campDrill(c, 0.7, null, true)
    if (C.mustRetire(c)) break
    if (Array.isArray(c.offers)) { if (!c.offers.length) break; c = C.signOffer(c, c.offers.find(o => o.kind === 'stay') ?? c.offers[0]) }
    if (C.mustRetire(c) || c.contract.left <= 0) break
    c = C.nextSeason(c)
  }
  texts(C.careerCard(c), said); texts(C.resumeOf(c), said)
  said.push(S.honor, S.honors, S.first, `${S.honor}s`)
  return said
}
const FOOTBALL = ['qb', 'rb', 'wr', 'te', 'db', 'dl', 'lb', 'ol', 'k'], HOOPS = ['guard', 'big']
let nFb = 0, nStr = 0, pb = 0
const fbSaid = new Set()
for (const pos of FOOTBALL) for (let i = 0; i < N; i++) {
  let said
  try { said = career('nfl', pos, i) } catch (e) { ok(false, 'football career ran', pos, e.message.slice(0, 120)); continue }
  nFb++; nStr += said.length
  for (const t of said) { if (ALLSTAR.test(t)) ok(false, 'a football career says All-Star', pos, t.slice(0, 140)); if (PROBOWL.test(t)) { pb++; fbSaid.add(t) } }
}
ok(C.SPORT.nfl.honor === 'Pro Bowl' && C.SPORT.nfl.honors === 'PRO BOWLS', 'football\'s honor is the Pro Bowl', C.SPORT.nfl.honor, C.SPORT.nfl.honors)
ok(HONOR_NAME.PB === 'PRO BOWL' && HONOR_NAME.AP === 'ALL-PRO', 'the squad honors: PRO BOWL, ALL-PRO')
ok(pb > 0, 'football careers do name the Pro Bowl')
console.log(`football: ${nFb} careers, ${nStr} strings read, "Pro Bowl" in ${pb}, "All-Star" in none of them${bad ? ' (see above)' : ''}`)
let hb = 0
for (const pos of HOOPS) for (let i = 0; i < N; i++) {
  let said
  try { said = career('bucket', pos, i) } catch (e) { ok(false, 'basketball career ran', pos, e.message.slice(0, 120)); continue }
  for (const t of said) { if (PROBOWL.test(t)) ok(false, 'a basketball career says Pro Bowl', pos, t.slice(0, 140)); if (ALLSTAR.test(t)) hb++ }
}
ok(C.SPORT.bucket.honor === 'All-Star' && hb > 0, 'basketball\'s honor is the All-Star Game', C.SPORT.bucket.honor)
console.log(`basketball: "All-Star" in ${hb} strings, "Pro Bowl" in none`)
// the page's filter (the clean build): what the same football words read as on the site today
const clean = s => TERM_MAP.reduce((t, [re, to]) => t.replace(re, to), s)
const shown = ['Pro Bowl', 'PRO BOWLS', 'PRO BOWL', 'Pro Bowls', 'a Pro Bowl ceiling', ...[...fbSaid].slice(0, 2)].map(s => [s, clean(s)])
const turned = shown.filter(([a, b]) => a !== b && ALLSTAR.test(b))
console.log(`\nthe clean build's term map (lib/termMap.js, on for every build since 11-30) on a football page:`)
for (const [a, b] of shown) console.log(`  ${JSON.stringify(a.slice(0, 90))} → ${JSON.stringify(b.slice(0, 90))}`)
console.log(turned.length ? `OPEN (owner's call): ${turned.length} of ${shown.length} football strings read "All-Star" once the page's filter has run. The Career code is right; the rule is lib/termMap.js "Pro Bowl → All-Star".` : 'the term map leaves football\'s Pro Bowl alone')
console.log(`${bad} problems`)
await server.close()
process.exit(bad ? 1 : 0)
