// QA driver: boots the engine through Vite SSR (as scripts/eras/era-career-check.mjs does) and plays one career with
// hooks, so each probe only says what it looks at.
import { createServer } from 'vite'
globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
export async function boot() {
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
  const C = await server.ssrLoadModule('/src/lib/career.js')
  const E = await server.ssrLoadModule('/src/lib/era.js')
  await server.ssrLoadModule('/src/lib/mg/index.js')
  const AS = await server.ssrLoadModule('/src/lib/allStar.js')
  const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
  const load = p => server.ssrLoadModule(p)
  // (the era files, in hand before any career is played: without them an era career stands on today's clubs, the
  // pending table, and is drafted by Toronto in 1965)
  for (const sport of ['nfl', 'bucket']) for (const era of ['60s', '90s']) if (E.hasEraFile(sport, era)) await C.ensureEra(sport, era)
  return { server, C, E, AS, seeded, load }
}
export const POS = { nfl: ['qb', 'rb', 'wr', 'te', 'ol', 'dl', 'lb', 'db', 'k'], bucket: ['guard', 'big'] }
export const buildFor = (S, pos, r, floor = 0, cap = 11) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 0; j < 6; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: Math.min(cap, Math.max(floor, p.attrs?.[t] ?? 5)), qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
export const ME = 'Cole Norwood'
// one career. opts: { floor, cap (build grades), saves, maxSeasons, wild (random choices: other clubs' offers, trade demands, deadline deals, playing hurt) }
// hooks: stop(c, where, D), season(c, s, D), crash(e, c)
export function play(B, sport, era, pos, i, opts = {}, hooks = {}) {
  const { C, E, AS, seeded } = B
  const tag = `${sport}/${era}/${pos}#${i}`
  const r = seeded(`qa-${tag}`), realRandom = Math.random
  Math.random = seeded(`qa-rand-${tag}`)
  const stop = (c, where, D) => { try { hooks.stop?.(c, where, D) } catch (e) { hooks.crash?.(e, c, `hook ${where}`) } }
  let c = null
  const out = { tag, seasons: 0, ended: null }
  try {
    const S0 = C.SPORT[sport]
    c = C.newCareer({ sport, pos, build: opts.build ?? buildFor(S0, pos, r, opts.floor ?? 0, opts.cap ?? 11), name: ME, owner: 'Guest', games: 'off', era, start: 'draft' })
    stop(c, 'new')
    c = C.setupInterviews(C.skipCombine(c)); stop(c, 'interviews')
    c.draft.interviews.forEach((x, k) => { c = C.answerInterview(c, k, Math.floor(r() * 3)) })
    c = C.runDraft(c); stop(c, 'draft')
    let guard = 0
    while (guard++ < 40 && c.seasons.length < (opts.maxSeasons ?? 99)) {
      stop(c, 'preseason')
      if (C.pressFor(c)) { c = C.answerPress(c, Math.floor(r() * 3)); stop(c, 'press') }
      let D; [c, D] = C.startSeason(c); stop(c, 'start', D)
      let steps = 0
      while (c.active.k < D.total && steps++ < 4000) {
        if (opts.saves) { const back = JSON.parse(JSON.stringify(c)); const D2 = C.resumeSeason(back); c = back; D = D2 }
        if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
        if (C.breakNow?.(c)) { c = C.breakRest(c, D); continue }
        if (c.active.asw && !c.active.asw.done) { stop(c, 'asw', D); c = AS.allStarSkip(c); continue }
        if (c.active.injury) { stop(c, 'injury', D); const [n] = C.resolveInjury(c, D, !!opts.wild && r() < 0.5, false); c = n; continue }
        if (c.active.moment) { stop(c, 'moment', D); const o = c.active.moment.options; const [n] = C.chooseMoment(c, D, o[opts.wild ? Math.floor(r() * o.length) : 0]); c = n; continue }
        if (opts.wild && C.canDeadlineTrade(c) && r() < 0.5) { const [n, D2] = C.deadlineTrade(c, D, r() < 0.5 ? 'contender' : 'role'); if (n !== c) { const was = c; c = n; if (D2) D = D2; stop(c, 'deadline', D); hooks.deadline?.(c, D, was); continue } }
        const [n] = C.advanceWeek(c, D); c = n
        stop(c, 'week', D)
      }
      hooks.regular?.(c, D)
      c = C.finishRegular(c, D); stop(c, 'regular-done', D)
      let g = 0
      while (c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done' && g++ < 14) {
        if (opts.saves) c = JSON.parse(JSON.stringify(c))
        hooks.round?.(c)
        c = C.playoffRound(c, opts.win ?? 0.7, C.playoffGame(c, c.active.po), g % 2 === 1, null); stop(c, 'playoff')
      }
      if (c.phase === 'season') c = C.bookSeason(c)
      stop(c, 'booked', D)
      out.seasons = c.seasons.length
      hooks.season?.(c, c.seasons[c.seasons.length - 1], D)
      if (C.mustRetire(c)) { out.ended = `must retire: ${C.retireReason(c)}`; break }
      if (c.offers?.length) { const o = opts.wild ? c.offers[Math.floor(r() * c.offers.length)] : c.offers[0]; c = C.signOffer(c, o); stop(c, 'signed') }
      if (c.contract.left <= 0) { out.ended = 'no contract'; break }
      if (opts.wild && !c.tradeAsked && r() < 0.18) { c = C.demandTrade(c, r() < 0.5 ? 'contender' : 'role'); stop(c, 'trade-demand') }
      const before = c
      c = C.nextSeason(c); stop(c, 'next')
      hooks.next?.(c, before)
    }
    c = C.retire?.(c) ?? c; stop(c, 'retired')
    out.c = c
  } catch (e) { hooks.crash?.(e, c, 'play'); out.crash = e }
  Math.random = realRandom
  return out
}
// every string under a value, with a short path
export function strings(v, path, visit, depth = 0, seen = new Set()) {
  if (v == null || depth > 14) return
  if (typeof v === 'string') { visit(v, path); return }
  if (typeof v !== 'object' || seen.has(v)) return
  seen.add(v)
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) strings(v[i], `${path}[]`, visit, depth + 1, seen); return }
  for (const k of Object.keys(v)) strings(v[k], `${path}.${k}`, visit, depth + 1, seen)
}
