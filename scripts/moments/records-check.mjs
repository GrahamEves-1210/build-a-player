// The defensive record book by spot (lib/seasonFacts.js RECORDS, `spot` marks): a tackle chases the league's sack
// marks and the tackles' own, an edge rusher the league's; a safety the league's interceptions and the safeties', a
// corner the corners' career mark. Checks the book itself, the season director calling a spot's mark the week he
// passes it (and never another spot's), the Career's record book (seasonRecordsFor, careerRecordsFor), and a played
// Career season booking only its own spot's marks. Run from the repo root:  node scripts/moments/records-check.mjs
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const F = await server.ssrLoadModule('/src/lib/seasonFacts.js')
const { createDirector } = await server.ssrLoadModule('/src/lib/seasonDirector.js')
const C = await server.ssrLoadModule('/src/lib/career.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
let bad = 0
const fail = m => { bad++; console.log('FAIL', m) }
const ids = (pos, spot) => F.recordsFor('nfl', pos, spot).map(x => x.id)

// 1. the book: each spot sees the league's marks and its own, never another spot's; a spot's mark is under the league's
const WANT = { dt: ['sacks', 'dtsacks', 'c-sacks', 'c-dtsacks'], edge: ['sacks', 'c-sacks'], s: ['ints', 's-ints', 'c-ints'], cb: ['ints', 'c-ints', 'c-cbints'] }
const NOT = { edge: ['dtsacks', 'c-dtsacks'], cb: ['s-ints'], s: ['c-cbints'] }
for (const [spot, want] of Object.entries(WANT)) {
  const pos = spot === 'dt' || spot === 'edge' ? 'dl' : 'db', have = ids(pos, spot)
  for (const id of want) if (!have.includes(id)) fail(`${spot} is missing ${id}`)
  for (const id of NOT[spot] ?? []) if (have.includes(id)) fail(`${spot} sees ${id}`)
}
const R = F.RECORDS.nfl
const under = (pos, a, b) => { const x = R[pos].find(r => r.id === a), y = R[pos].find(r => r.id === b); if (!(x.value < y.value)) fail(`${a} ${x.value} is not under ${b} ${y.value}`) }
under('dl', 'dtsacks', 'sacks'); under('dl', 'c-dtsacks', 'c-sacks'); under('db', 's-ints', 'ints'); under('db', 'c-cbints', 'c-ints')
for (const pos of ['dl', 'db', 'lb']) for (const r of R[pos]) if (!r.holder || !(r.value > 0) || !r.label) fail(`${pos} ${r.id} has no holder, value or label`)
if (F.recSpot('dl', { size: { subpos: 'dt' } }) !== 'dt' || F.recSpot('dl', {}) !== 'edge' || F.recSpot('db', { size: { subpos: 's' } }) !== 's' || F.recSpot('db', {}) !== 'cb' || F.recSpot('qb', {}) !== null) fail('recSpot')

// 2. the season director: a 21.5-sack season passes the DT mark (20.5) and not the league's (23); 13 picks the safeties' (12)
function season(pos, subpos, line) {
  const games = Array.from({ length: 17 }, (_, i) => ({ wk: i + 1, opponent: 'Bears', home: i % 2 === 0, mySc: 24, oppSc: 17, won: true, ...line(i) }))
  const base = { team: { name: 'Packers' }, wins: 17, losses: 0, games, playoffs: true }
  const D = createDirector({ sport: 'nfl', pos, build: { size: { val: 7, subpos } }, team: base.team, simFn: () => base, base, seed: 'rec', locked: true })
  for (let k = 0; k < 17; k++) D.observe(k)
  return D.records.map(r => r.id)
}
const dtFired = season('dl', 'dt', i => ({ sacks: i < 15 ? 1.3 : 1, tfl: 1, tackles: 3 }))   // 21.5
const edgeFired = season('dl', 'edge', i => ({ sacks: i < 15 ? 1.3 : 1, tfl: 1, tackles: 3 }))
if (!dtFired.includes('dtsacks')) fail(`a DT's 21.5 sacks didn't call the DT record (${dtFired})`)
if (dtFired.includes('sacks')) fail('21.5 sacks called the league record (23)')
if (edgeFired.includes('dtsacks')) fail("an edge rusher was handed the DT's record")
const sFired = season('db', 's', i => ({ ints: i < 13 ? 1 : 0, pbus: 1, tackles: 4 }))
const cbFired = season('db', 'cb', i => ({ ints: i < 13 ? 1 : 0, pbus: 1, tackles: 4 }))
if (!sFired.includes('s-ints')) fail(`a safety's 13 picks didn't call the safeties' record (${sFired})`)
if (sFired.includes('ints') || cbFired.includes('ints')) fail('13 picks called the league record (14)')
if (cbFired.includes('s-ints')) fail("a corner was handed the safeties' record")
console.log('director  DT', dtFired.join(','), '| edge', edgeFired.join(',') || '-', '| S', sFired.join(','), '| CB', cbFired.join(',') || '-')

// 3. the Career's record book: the rows a DT, an edge, a safety and a corner see, and his best year read off his seasons
const mk = (pos, subpos, seasons) => ({ sport: 'nfl', pos, name: 'Guest', build: { size: { val: 7, subpos } }, seasons })
const yr = (season, stats) => ({ season, year: season - 2025, stats, wins: 10, losses: 7, records: [] })
const dt = mk('dl', 'dt', [yr(2026, { sacks: 9.5, tfl: 14, ff: 2, tackles: 40 }), yr(2027, { sacks: 21, tfl: 18, ff: 3, tackles: 44 })])
const sr = C.seasonRecordsFor(dt)
const dts = sr.find(x => x.id === 'dtsacks'), all = sr.find(x => x.id === 'sacks')
if (!dts || dts.mine !== 21 || !dts.broke || dts.season !== 2027) fail(`DT season book: ${JSON.stringify(dts)}`)
if (!all || all.broke) fail('21 sacks broke the league mark in the book')
if (!C.careerRecordsFor(dt).some(x => x.id === 'c-dtsacks')) fail('DT career book has no DT career sacks')
const edge = mk('dl', 'edge', dt.seasons)
if (C.seasonRecordsFor(edge).some(x => x.id === 'dtsacks') || C.careerRecordsFor(edge).some(x => x.id === 'c-dtsacks')) fail("edge book shows the DT's marks")
const saf = mk('db', 's', [yr(2026, { ints: 5, pbus: 12, pickSixes: 1 })]), cb = mk('db', 'cb', saf.seasons)
if (!C.seasonRecordsFor(saf).some(x => x.id === 's-ints') || C.seasonRecordsFor(cb).some(x => x.id === 's-ints')) fail('safety season book')
if (!C.careerRecordsFor(cb).some(x => x.id === 'c-cbints') || C.careerRecordsFor(saf).some(x => x.id === 'c-cbints')) fail('corner career book')
const lb = mk('lb', null, [yr(2026, { tackles: 150, sacks: 3, ints: 2 })])
if (C.seasonRecordsFor(lb).map(x => x.id).join() !== 'lbtkl') fail(`LB season book: ${C.seasonRecordsFor(lb).map(x => x.id)}`)
// (2026-12-03: the offense has a season book too, a player: "only two records to chase". A QB's passing marks and a
// rookie's, read off the booked seasons; a rookie mark only from the first season)
const qbBook = C.seasonRecordsFor(mk('qb', null, [yr(2026, { passYds: 4500, tds: 33 }), yr(2027, { passYds: 4600, tds: 35 })])).map(x => `${x.id}:${x.mine}`)
if (!qbBook.includes('passyds:4600') || !qbBook.includes('r-passyds:4500') || !qbBook.includes('r-passtd:33')) fail(`QB season book: ${qbBook}`)
if (C.careerRecordsFor(mk('qb', null, [])).length < 6) fail('QB career book: the resume marks (wins, Pro Bowls, MVPs, titles)')
for (const [n, c] of [['DT', dt], ['EDGE', edge], ['S', saf], ['CB', cb], ['LB', lb]]) console.log('book', n.padEnd(4), 'season:', C.seasonRecordsFor(c).map(x => `${x.label} ${x.mine}/${x.value}`).join(' · '), '| career:', C.careerRecordsFor(c).map(x => x.label).join(' · '))

// 4. a played Career season, each defensive spot: whatever records it books are its own spot's or the league's
const buildFor = (S, pos, subpos, r) => {
  const pool = S.pool[pos].filter(p => p.attrs), b = {}
  for (const t of S.types[pos]) { const p = pool[Math.floor(r() * pool.length)]; b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } }
  if (b.size) b.size = { ...b.size, subpos }
  return b
}
const S = C.SPORT.nfl
for (const [pos, subpos] of [['dl', 'dt'], ['dl', 'edge'], ['db', 's'], ['db', 'cb'], ['lb', null]]) {
  const allowed = new Set(F.recordsFor('nfl', pos, subpos).map(x => x.label)), foreign = (F.RECORDS.nfl[pos] ?? []).filter(x => !allowed.has(x.label)).map(x => x.label)
  let c, D
  try {
    c = C.newCareer({ sport: 'nfl', pos, build: buildFor(S, pos, subpos, seeded(`rec-${pos}-${subpos}`)), name: 'Guest', owner: 'Guest', games: 'advanced', slot: 0 })
    c = C.runDraft(C.skipCombine(c));
    [c, D] = C.startSeason(c)
    let guard = 0
    while (c.active.k < D.total && guard++ < 900) {
      if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
      if (c.active.injury) { const [n] = C.resolveInjury(c, D, false, false); c = n; continue }
      if (c.active.moment) { const [n] = C.chooseMoment(c, D, c.active.moment.options[0]); c = n; continue }
      const [n] = C.advanceWeek(c, D); c = n
    }
    c = C.finishRegular(c, D)
    for (let g = 0; g < 8 && c.active?.po && c.active.po.stage !== 'done'; g++) c = C.playoffRound(c, null)
    if (c.active?.po) c = C.bookSeason(c)
  } catch (e) { fail(`${pos}/${subpos} career: ${e.stack}`); continue }
  const s = c.seasons?.at(-1)
  if (!s) { fail(`${pos}/${subpos}: no season booked`); continue }
  const wrong = (s.records ?? []).filter(l => foreign.includes(l))
  if (wrong.length) fail(`${pos}/${subpos} booked another spot's record: ${wrong}`)
  const rows = C.seasonRecordsFor(c)
  if (!rows.length || rows.some(x => x.mine !== Math.max(0, ...c.seasons.map(z => (F.RECORDS.nfl[pos].find(r => r.id === x.id).season(z.stats) ?? 0))))) fail(`${pos}/${subpos}: the book's best year doesn't match the seasons`)
  console.log('career', `${pos}/${subpos ?? '-'}`.padEnd(8), 'records', (s.records ?? []).join(', ') || '-', '| book', rows.map(x => `${x.label} ${x.mine}`).join(' · '))
}

await server.close()
console.log(bad ? `${bad} FAILED` : 'records-check: all good')
process.exit(bad ? 1 : 0)
