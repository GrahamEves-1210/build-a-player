// THE THREE-POINT PROBE: a basketball Career on today's league, on "All F three pointers" (scripts/rosters/
// build-f-threes.mjs) and on the same league with every jumper an A+, side by side. For each: the league's shooting as
// the engine reads it (lib/era.js customHoopEnv), the All-Star Saturday 3-Point Contest's rival rounds, and Career
// seasons played out (his line, his team's scores, the league's bars). Run from the repo root:
//   node scripts/rosters/f-threes-probe.mjs [careers=6] [seasons=4]
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const [nArg = '6', yArg = '4'] = process.argv.slice(2)
const CAREERS = Number(nArg), SEASONS = Number(yArg)
globalThis.localStorage = { _m: new Map(), getItem(k) { return this._m.has(k) ? this._m.get(k) : null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key(i) { return [...this._m.keys()][i] ?? null }, get length() { return this._m.size } }
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const E = await server.ssrLoadModule('/src/lib/era.js')
await server.ssrLoadModule('/src/lib/mg/index.js')   // (the engines in the order the app loads them)
const A = await server.ssrLoadModule('/src/lib/allStar.js')
const R = await server.ssrLoadModule('/src/lib/customRosters.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
if (C.loadDraftClass) await C.loadDraftClass()

const fFile = JSON.parse(readFileSync(path.join(ROOT, 'scripts/rosters/all-f-three-pointers.bap-roster.json'), 'utf8'))
const aFile = { ...fFile, name: 'All A plus three pointers', players: fFile.players.map(p => ({ ...p, attrs: { ...p.attrs, jumpShot: 10 } })) }
const LEAGUES = [['TODAY', null], ['ALL F', `custom:${R.saveRoster(fFile)}`], ['ALL A+', `custom:${R.saveRoster(aFile)}`]]
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0)
const f1 = x => (Math.round(x * 10) / 10).toFixed(1)

// a build spun from the league's own men, the way the builder spins it (each trait the best of five draws)
const buildFor = (S, pos, r) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 0; j < 4; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: p.attrs?.[t] ?? 5, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, pos: p.pos } } return b }

for (const [label, era] of LEAGUES) {
  const S = era ? E.eraTableFor({ sport: 'bucket', era }) : C.SPORT.bucket
  console.log(`\n══ ${label} ${era ? `(${S.era.name})` : ''}`)
  const env = era ? E.customHoopEnv?.(S) : null
  if (env) console.log(`  league shooting: ${f1(env.tpa)} threes a club a night at ${f1(env.tpPct * 100)}% (today, read the same way: ${f1(env.nowTpa)} at ${f1(env.nowTp * 100)}%); scoring ${env.pts >= 0 ? '+' : ''}${env.pts} a club a night; threes made ×${env.k3}`)
  const bars = era ? E.customHoopBars?.(S) : null
  if (bars) console.log(`  the bars against today's: MVP case ${bars.mvp >= 0 ? '+' : ''}${bars.mvp}, scoring title ${bars.ppg >= 0 ? '+' : ''}${bars.ppg} ppg, All-Star case ${bars.vote >= 0 ? '+' : ''}${bars.vote}`)
  const js = S.pool.guard.concat(S.pool.big).map(p => p.attrs.jumpShot)
  console.log(`  jumpers in the league: mean ${f1(mean(js))}, ${js.filter(x => x >= 9).length} at A or better`)
  if (era) { const ts = S.teams.map(t => [t.short, t.off, t.def]).sort((a, b) => b[1] + b[2] - a[1] - a[2]); console.log(`  team ratings (off+def): top ${ts.slice(0, 3).map(x => `${x[0]} ${f1(x[1] + x[2])}`).join(', ')} … bottom ${ts.slice(-3).map(x => `${x[0]} ${f1(x[1] + x[2])}`).join(', ')}`) }

  // ── the 3-Point Contest: the rivals' rounds (the player himself is any A shooter; he's left out of the numbers)
  const rounds = [], champs = []
  for (let i = 0; i < 40; i++) {
    const c = { seed: `probe3-${i}`, year: i % 5, season: 2026 + (i % 5), sport: 'bucket', name: 'Cole Norwood', team: S.teams[i % S.teams.length].short, build: { jumpShot: { val: 9 } }, roster: { guard: [], big: [] }, gone: [], ...(era ? { era } : {}) }
    const F = A.threeFormat(c)
    const field = A.threeField(c).filter(s => !s.me)
    const pts = field.map(s => A.simThreeIn(F, s.js, seeded(`probe3-${i}-${s.name}`)).points)
    rounds.push(...pts); champs.push(Math.max(...pts))
  }
  rounds.sort((a, b) => a - b)
  console.log(`  3-POINT CONTEST (rivals, 40 nights): a round ${f1(mean(rounds))} (low ${rounds[0]}, median ${rounds[rounds.length >> 1]}, high ${rounds[rounds.length - 1]}); the night's best ${f1(mean(champs))}`)

  // ── Career seasons: his line, his team's scores, the bars the league is held to
  for (const pos of ['guard', 'big']) {
    const lines = [], scores = [], mvps = [], scoring = [], as = []
    for (let i = 0; i < CAREERS; i++) {
      const real = Math.random
      Math.random = seeded(`probe-${label}-${pos}-${i}`)
      try {
        let c = C.newCareer({ sport: 'bucket', pos, build: buildFor(S, pos, seeded(`probe-build-${pos}-${i}`)), name: 'Cole Norwood', owner: 'Guest', games: 'off', ...(era ? { era } : {}) })
        c = C.setupInterviews(C.skipCombine(c)); c.draft.interviews.forEach((x, k) => { c = C.answerInterview(c, k, k % 3) }); c = C.runDraft(c)
        for (let y = 0; y < SEASONS; y++) {
          let D; [c, D] = C.startSeason(c)
          let guard = 0
          while (c.active.k < D.total && guard++ < 2000) {
            if (C.breakNow?.(c)) { c = C.breakRest(c, D); continue }
            if (c.active.asw && !c.active.asw.done) c = A.allStarSkip(c)
            if (c.active.injury) { const [n] = C.resolveInjury(c, D, false, false); c = n; continue }
            if (c.active.moment) { const [n] = C.chooseMoment(c, D, c.active.moment.options[0]); c = n; continue }
            const [n] = C.advanceWeek(c, D); c = n
          }
          const base = c.active.base
          lines.push({ ...base, build: c.build.jumpShot.val })
          for (const g of base.games ?? []) scores.push(g.mySc, g.oppSc)
          c = C.finishRegular(c, D)
          let g = 0
          while (c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done' && g++ < 12) c = C.playoffRound(c, 0.7, C.playoffGame(c, c.active.po), g % 2 === 0, null)
          if (c.phase === 'season') c = C.bookSeason(c)
          const s = c.seasons[c.seasons.length - 1]
          mvps.push(!!s?.award); scoring.push(!!s?.scoring); as.push(!!s?.proBowl)
          if (C.mustRetire(c)) break
          if (c.offers?.length) c = C.signOffer(c, c.offers[y % c.offers.length])
          if (c.contract.left <= 0) break
          c = C.nextSeason(c)
        }
      } catch (e) { console.log('  CRASH', String(e.stack).slice(0, 400)) }
      Math.random = real
    }
    const L = k => f1(mean(lines.map(l => l[k] ?? 0)))
    console.log(`  CAREER ${pos.toUpperCase()} (${lines.length} seasons): his jumper ${L('build')}, ${L('ppg')} ppg, 3P% ${L('threePct')}${lines.some(l => l.tpa != null) ? `, ${L('tpm')}/${L('tpa')} threes a night` : ''}, FG% ${L('fgPct')}; team scores ${f1(mean(scores))} a side; All-Star ${as.filter(Boolean).length}, MVP ${mvps.filter(Boolean).length}, scoring titles ${scoring.filter(Boolean).length}`)
  }
}
await server.close()
