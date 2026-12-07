// TODAY'S CAREERS, WHAT MOVED: plays the same present-day careers as today-digest.mjs in two trees (the same seeds, the
// same Math.random stream) and, wherever a season's saved career differs, lists the PATHS that differ. The era work
// must not move a present-day career; the one intended change (a bye team is at home in every round before the final,
// career.js buildBracket) shows as `active.po.rounds[].home` / `seasons[].…` only where it applies.
//   node scripts/eras/today-diff.mjs <pristine root> [seeds=3] [seasons=6]
import { createServer } from 'vite'
import path from 'node:path'
const [headArg, seedsArg = '3', seasonsArg = '6'] = process.argv.slice(2)
const SEEDS = Number(seedsArg), SEASONS = Number(seasonsArg)
globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const CASES = [['nfl', 'qb'], ['nfl', 'rb'], ['nfl', 'wr'], ['nfl', 'te'], ['nfl', 'ol'], ['nfl', 'dl'], ['nfl', 'lb'], ['nfl', 'db'], ['nfl', 'k'], ['bucket', 'guard'], ['bucket', 'big']]
const buildFor = (S, pos, r) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 0; j < 4; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
async function run(root) {
  const server = await createServer({ root: path.resolve(root), server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
  const C = await server.ssrLoadModule('/src/lib/career.js'), { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
  if (C.loadDraftClass) await C.loadDraftClass()
  const out = new Map(), real = Math.random
  for (const [sport, pos] of CASES) for (let i = 0; i < SEEDS; i++) {
    const tag = `${sport}/${pos}#${i}`
    Math.random = seeded(`digest-${tag}`)
    const keep = (k, c, extra = null) => out.set(`${tag} ${k}`, JSON.parse(JSON.stringify({ c: { ...c, updatedAt: 0 }, extra })))
    try {
      let c = C.newCareer({ sport, pos, build: buildFor(C.SPORT[sport], pos, seeded(`digest-build-${tag}`)), name: 'Cole Norwood', owner: 'Guest', games: 'off' })
      c = C.setupInterviews(C.skipCombine(c)); c.draft.interviews.forEach((x, k) => { c = C.answerInterview(c, k, k % 3) }); c = C.runDraft(c)
      keep('draft', c)
      for (let y = 0; y < SEASONS; y++) {
        let D; [c, D] = C.startSeason(c)
        let guard = 0
        while (c.active.k < D.total && guard++ < 2000) {
          if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
          if (C.breakNow?.(c)) { c = C.breakRest(c, D); continue }
          if (c.active.asw && !c.active.asw.done) { c = C.allStarSkip ? C.allStarSkip(c) : c }
          if (c.active.injury) { const [n] = C.resolveInjury(c, D, false, false); c = n; continue }
          if (c.active.moment) { const [n] = C.chooseMoment(c, D, c.active.moment.options[0]); c = n; continue }
          const [n] = C.advanceWeek(c, D); c = n
        }
        c = C.finishRegular(c, D)
        keep(`${c.season} regular`, c, { hasBye: c.active?.final?.hasBye ?? null, rounds: c.active?.po?.rounds?.map(r => [r.name, r.opp, r.home]) ?? null })
        let g = 0
        while (c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done' && g++ < 12) c = C.playoffRound(c, 0.7, C.playoffGame(c, c.active.po), g % 2 === 0, null)
        if (c.phase === 'season') c = C.bookSeason(c)
        keep(`${c.season} booked`, c)
        if (C.mustRetire(c)) break
        if (c.offers?.length) c = C.signOffer(c, c.offers[y % c.offers.length])
        if (c.contract.left <= 0) break
        c = C.nextSeason(c)
      }
    } catch (e) { out.set(`${tag} CRASH`, { c: String(e.stack).slice(0, 300) }) }
  }
  Math.random = real
  await server.close()
  return out
}
const paths = (a, b, p, acc) => { if (a === b) return; if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') { acc.push(p); return } const ks = new Set([...Object.keys(a), ...Object.keys(b)]); for (const k of ks) paths(a[k], b[k], `${p}.${Array.isArray(a) ? '[]' : k}`, acc) }
const A = await run(headArg), B = await run('.')
const kinds = new Map(); let same = 0, moved = 0, firsts = []
const seenTag = new Set()
for (const [k, a] of A) {
  const b = B.get(k)
  if (!b) { console.log('MISSING in the working tree:', k); continue }
  const acc = []; paths(a.c, b.c, 'c', acc)
  if (!acc.length) { same++; continue }
  moved++
  const tag = k.split(' ')[0]
  if (!seenTag.has(tag)) { seenTag.add(tag); firsts.push(`${k}: bye ${JSON.stringify(a.extra?.hasBye)} | rounds before ${JSON.stringify(a.extra?.rounds)} | after ${JSON.stringify(b.extra?.rounds)} | first paths: ${[...new Set(acc)].slice(0, 5).join(', ')}`) }
  for (const p of new Set(acc)) kinds.set(p, (kinds.get(p) ?? 0) + 1)
}
for (const k of B.keys()) if (!A.has(k)) console.log('EXTRA in the working tree:', k)
console.log(`${A.size} career stops compared: ${same} identical, ${moved} differ`)
console.log('\nthe first stop each differing career moved at:'); firsts.forEach(f => console.log('  ' + f))
console.log('\nevery path that differs anywhere (count of stops):'); for (const [p, n] of [...kinds].sort((x, y) => y[1] - x[1]).slice(0, 60)) console.log(`  ${String(n).padStart(4)}  ${p}`)
process.exit(0)
