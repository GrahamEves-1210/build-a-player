// QA copy of scripts/eras/today-digest.mjs that also WRITES the career after a chosen season, to find what differs between two trees.
//   node scripts/eras/qa/today-dump.mjs <root> <seeds> <seasons> <tag e.g. nfl/k#0> <season> <out.json>
// TODAY'S CAREERS, UNCHANGED: plays today's careers (every position, football and basketball) from fixed seeds and
// prints one digest line a season. Run it on two trees and diff the output: the era work must not move a byte of a
// present-day career. Math.random is seeded for the whole run, so a career's own seed is the same in both trees.
//   node scripts/eras/today-digest.mjs [root] [seeds] [seasons] > out.txt
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import path from 'node:path'
import fs from 'node:fs'
const [WANT, WANT_Y, OUT] = process.argv.slice(5)

const root = path.resolve(process.argv[2] ?? '.'), SEEDS = Number(process.argv[3] ?? 2), SEASONS = Number(process.argv[4] ?? 5)
globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
if (C.loadDraftClass) await C.loadDraftClass()
const hash = x => createHash('sha1').update(JSON.stringify(x, (k, v) => (k === 'updatedAt' ? 0 : v))).digest('hex').slice(0, 12)
const buildFor = (S, pos, r) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 0; j < 4; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
const CASES = [['nfl', 'qb'], ['nfl', 'rb'], ['nfl', 'wr'], ['nfl', 'te'], ['nfl', 'ol'], ['nfl', 'dl'], ['nfl', 'lb'], ['nfl', 'db'], ['nfl', 'k'], ['bucket', 'guard'], ['bucket', 'big']]
const real = Math.random
for (const [sport, pos] of CASES) for (let i = 0; i < SEEDS; i++) {
  const tag = `${sport}/${pos}#${i}`
  if (WANT && tag !== WANT) continue
  Math.random = seeded(`digest-${tag}`)
  try {
    const S = C.SPORT[sport]
    let c = C.newCareer({ sport, pos, build: buildFor(S, pos, seeded(`digest-build-${tag}`)), name: 'Cole Norwood', owner: 'Guest', games: 'off' })
    c = C.setupInterviews(C.skipCombine(c))
    c.draft.interviews.forEach((x, k) => { c = C.answerInterview(c, k, k % 3) })
    c = C.runDraft(c)
    console.log(tag, 'draft', hash(c), C.stockText(c), '|', C.draftCall(c))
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
      const race = C.raceNow?.(c, D.games.slice(0, c.active.k))
      c = C.finishRegular(c, D)
      let g = 0
      while (c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done' && g++ < 12) c = C.playoffRound(c, 0.7, C.playoffGame(c, c.active.po), g % 2 === 0, null)
      if (c.phase === 'season') c = C.bookSeason(c)
      const s = c.seasons[c.seasons.length - 1]
      if (WANT && String(s.season) === WANT_Y) fs.writeFileSync(OUT, JSON.stringify(c, (k, v) => (k === 'updatedAt' ? 0 : v), 1))
      console.log(tag, s.season, hash(c), hash(race ?? 0), s.team, `${s.wins}-${s.losses}`, JSON.stringify(s.stats).slice(0, 90), s.award ? 'AWARD' : '', (c.off?.moves ?? []).length, C.legacyOf(c).score)
      if (C.mustRetire(c)) break
      if (c.offers?.length) c = C.signOffer(c, c.offers[y % c.offers.length])
      if (c.contract.left <= 0) break
      c = C.nextSeason(c)
    }
    console.log(tag, 'end', hash(C.careerTotals(c)), hash(C.depthChart(c)), C.jerseyOf(c), hash(C.gameCast?.(c) ?? 0))
  } catch (e) { console.log(tag, 'FAILED', e.message) }
}
Math.random = real
await server.close()
