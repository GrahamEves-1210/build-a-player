// His line has to fit on the scoreboard (player report 11-29: "53 points ... and we lost 64-48").
// Sims many seasons per mode and checks every game the build plays:
//   basketball  his points never more than 62% of his team's (the record nights are 55-65%), and the points he
//               created (his points + 2.3 a assist) never more than 75% of the team's
//   football    six for each of his own touchdowns (passing, rushing, receiving, returns, pick-sixes) on the board;
//               a kicker's points never more than the team's
//   soccer      his goals plus his assists never more than his side's goals
// Run from the repo root:  node scripts/score-share-check.mjs [seasons=60] [modes=cbb,bucket,career,nfl,cfb,soccer,nbafr]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const load = p => server.ssrLoadModule(p)
const N = Number(process.argv[2] ?? 60)
const MODES = new Set((process.argv[3] ?? 'cbb,bucket,career,nfl,cfb,soccer,nbafr').split(','))
const PTS_SHARE = 0.62, MADE_SHARE = 0.75, AST_PTS = 2.3

let total = 0
const report = {}
const tally = (mode, bad, games, worst, sample) => {
  const r = (report[mode] ??= { games: 0, bad: 0, worst: 0, sample: null })
  r.games += games; r.bad += bad
  if (worst > r.worst) { r.worst = worst; r.sample = sample }
}
// one basketball game: { pts, ast, mySc }
function hoops(mode, games, tag) {
  let bad = 0, worst = 0, sample = null
  for (const g of games) {
    if (g?.pts == null || g.mySc == null || g.min === 0) continue
    const share = g.pts / Math.max(1, g.mySc), made = (g.pts + AST_PTS * (g.ast ?? 0)) / Math.max(1, g.mySc)
    const over = Math.max(share / PTS_SHARE, made / MADE_SHARE)
    if (over > 1) { bad++; if (process.env.SSC_DEBUG) console.log(JSON.stringify(g)) }
    if (over > worst) { worst = over; sample = `${tag}: ${g.pts} pts ${g.ast ?? 0} ast, ${g.won ? 'won' : 'lost'} ${g.mySc}-${g.oppSc}` }
  }
  tally(mode, bad, games.length, worst, sample)
}
const TD_KEYS = ['tds', 'rushTDs', 'recTDs', 'retTDs', 'pickSixes', 'fumbleTDs', 'defTDs']
function football(mode, games, tag) {
  let bad = 0, worst = 0, sample = null
  for (const g of games) {
    if (g?.mySc == null) continue
    const tds = TD_KEYS.reduce((s, k) => s + (typeof g[k] === 'number' ? g[k] : 0), 0)
    const own = Math.max(6 * tds, g.fgm != null ? 3 * g.fgm + (g.xpm ?? 0) : 0)
    const over = own / Math.max(1, g.mySc)
    if (over > 1) bad++
    if (over > worst) { worst = over; sample = `${tag}: ${tds} TD${g.fgm != null ? ` ${g.fgm} FG ${g.xpm ?? 0} XP` : ''}, ${g.won ? 'won' : 'lost'} ${g.mySc}-${g.oppSc}` }
  }
  tally(mode, bad, games.length, worst, sample)
}
function soccer(mode, games, tag) {
  let bad = 0, worst = 0, sample = null
  for (const g of games) {
    if (g?.mySc == null || g.goals == null) continue
    const o = g.goals + (g.assists ?? 0) > g.mySc ? 2 : (g.goals + (g.assists ?? 0)) / Math.max(1, g.mySc)
    if (o > 1) bad++
    if (o > worst) { worst = o; sample = `${tag}: ${g.goals} G ${g.assists ?? 0} A, ${g.mySc}-${g.oppSc}` }
  }
  tally(mode, bad, games.length, worst, sample)
}

// builds: every trait at one grade (the top ones are what break a scoreboard), or a spread
const flat = (types, v, extra = {}) => Object.fromEntries(types.map(t => [t, { type: t, val: typeof v === 'function' ? v(t) : v, qbFull: 'Test', team: 'X', ...extra }]))
const GRADES = [11, 10, 9, 7, 5]
const rng = (s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32))(20261129)

if (MODES.has('cbb')) {
  const C = await load('/src/utils/cbbSimulation.js')
  const { CBB_TEAMS } = await load('/src/data/cbb-teams.js')
  // weak teams too: a big night on a team that scores 60 is the report's game
  const teams = [...CBB_TEAMS].sort((a, b) => a.bpi - b.bpi)
  const pick = [...teams.slice(0, 6), ...teams.slice(-4), ...teams.filter((_, i) => i % 15 === 0)]
  for (let i = 0; i < N; i++) {
    const pos = i % 2 ? 'big' : 'guard', v = GRADES[i % GRADES.length], T = pick[i % pick.length]
    const b = flat(C.CBB_TYPES_BY_POS[pos], t => (v >= 10 && rng() < 0.3 ? 11 : v))
    const r = C.runCBBSimulation(b, null, T.short, pos, `ssc-${i}`, 'classic', null, { name: 'Guest', role: i % 9 === 8 ? 'bench' : 'starter' })
    hoops('cbb', [...r.games, ...r.cbb.postseason], `${T.short} ${pos} ${v}`)
    // the team's games in the brackets agree with his box (the same game, the same final)
    for (const g of r.cbb.postseason) {
      if (g.event !== 'NCAA Tournament') continue
      const ng = r.cbb.ncaa.games.find(x => x.round === g.round && (x.hi === T.short || x.lo === T.short))
      if (ng) { const mine = ng.hi === T.short ? ng.hiSc : ng.loSc; if (mine !== g.mySc) { report.cbbBracket = (report.cbbBracket ?? 0) + 1 } }
    }
  }
}

if (MODES.has('bucket')) {
  const B = await load('/src/utils/bucketSimulation.js')
  const TY = { guard: (await load('/src/data/nba-guards.js')).GUARD_TYPES, big: (await load('/src/data/nba-bigs.js')).BIG_TYPES }
  const shorts = Object.keys(B.TEAM_RATINGS)
  for (let i = 0; i < N * 2; i++) {
    const pos = i % 2 ? 'big' : 'guard', v = GRADES[i % GRADES.length], short = shorts[i % shorts.length]
    const r = B.runBucketSimulation(flat(TY[pos], v), TY[pos], { short, name: short }, pos, `ssb-${i}`, i % 3 === 2 ? 'all-time' : 'classic')
    hoops('bucket', r.games, `${short} ${pos} ${v}`)
    for (const rd of r.playoffRounds ?? []) if (Array.isArray(rd.games)) hoops('bucket', rd.games, `${short} ${pos} ${v} ${rd.name}`)
  }
}

if (MODES.has('career')) {
  const C = await load('/src/lib/career.js')
  await load('/src/lib/mg/index.js')
  for (const sport of ['bucket', 'nfl']) {
    const S = C.SPORT[sport]
    const positions = sport === 'bucket' ? ['guard', 'big'] : ['qb', 'rb', 'wr', 'te', 'db', 'k']
    const runs = Math.max(4, Math.round(N / (sport === 'bucket' ? 4 : 8)))
    for (let i = 0; i < runs; i++) {
      const pos = positions[i % positions.length], v = [11, 10, 9, 8][i % 4]
      const pool = S.pool[pos]?.filter(p => p.attrs) ?? []
      const p0 = pool[0] ?? {}
      const build = Object.fromEntries(S.types[pos].map(t => [t, { type: t, val: v, qb: p0.short || p0.name, qbFull: p0.name, team: p0.team, number: p0.number, pos: p0.pos }]))
      let c = C.newCareer({ sport, pos, build, name: `Check Player${i}`, owner: 'Guest', games: 'advanced', slot: 0 })
      c = C.skipCombine(c); c = C.runDraft(c)
      for (let year = 0; year < 2 && c && c.phase !== 'retired'; year++) {
        let D; [c, D] = C.startSeason(c)
        for (let s = 0; s < 900 && c.active.k < D.total; s++) {
          if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
          if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
          if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
          c = C.advanceWeek(c, D)[0]
        }
        const games = D.games.filter(g => g && !g.sat && g.min !== 0)
        if (sport === 'bucket') hoops('career', games, `career ${pos} ${v} y${year}`)
        else football('career', games, `career ${pos} ${v} y${year}`)
        c = C.finishRegular(c, D)
        // the playoffs: sim rounds (no moment) and moment rounds, the way the Career screen plays them
        for (let g = 0; g < 8 && c.active?.po && c.active.po.stage !== 'done' && !c.active.out; g++) {
          const po = c.active.po, auto = (g + i) % 2 === 0
          let game = null, hit = false
          if (!auto) { game = C.playoffGame(c, po); hit = (i + g) % 3 !== 0 }
          c = auto ? C.playoffRound(c, null) : C.playoffRound(c, hit ? 0.7 : 0.3, game, hit, null)
          const e = c.active.po.line.at(-1)
          if (e && !e.series) (sport === 'bucket' ? hoops : football)('career-po', [e], `career po ${pos} ${v} ${e.name ?? ''} ${auto ? 'sim' : game}`)
        }
        try { if (c.active) c = C.bookSeason(c); c = C.nextSeason(c) } catch (e) { report.careerNote ??= `next season: ${e.message}`; break }
      }
    }
  }
}

if (MODES.has('nfl')) {
  const F = await load('/src/utils/simulation.js')
  const { NFL_TEAMS } = await load('/src/data/nfl-teams.js')
  const ty = {
    qb: (await load('/src/data/qbs.js')).TYPES, rb: (await load('/src/data/rbs.js')).RB_TYPES, wr: (await load('/src/data/wrs.js')).WR_TYPES,
    te: (await load('/src/data/tes.js')).TE_TYPES, db: (await load('/src/data/dbs.js')).DB_TYPES, dl: (await load('/src/data/dls.js')).DL_TYPES,
    lb: (await load('/src/data/lbs.js')).LB_TYPES, k: (await load('/src/data/ks.js')).K_TYPES,
  }
  const runs = {
    qb: (b, t, at, s) => F.runSimulation(b, ty.qb, t, at, s), rb: (b, t, at, s) => F.runRBSimulation(b, ty.rb, t, at, s), wr: (b, t, at, s) => F.runWRSimulation(b, ty.wr, t, at, s),
    te: (b, t, at, s) => F.runTESimulation(b, ty.te, t, at, s), db: (b, t, at, s) => F.runDBSimulation(b, t, at, s), dl: (b, t, at, s) => F.runDLSimulation(b, t, at, s),
    lb: (b, t, at, s) => F.runLBSimulation(b, t, at, s), k: (b, t, at, s) => F.runKSimulation(b, t, at, s),
  }
  const ratedTeams = NFL_TEAMS.map(t => F.ratedTeam?.(t) ?? t)
  if (MODES.has('nfl')) for (let i = 0; i < N * 2; i++) {
    const pos = Object.keys(runs)[i % 8], v = GRADES[i % GRADES.length], T = ratedTeams[i % ratedTeams.length]
    let r
    try { r = runs[pos](flat(ty[pos], v), T, i % 4 === 3, null) } catch (e) { report.nflErr = `${pos}: ${e.message}`; continue }
    football('nfl', [...r.games, ...(r.playoffRounds ?? [])], `${T.short} ${pos} ${v}`)
  }
}

if (MODES.has('cfb')) {
  const C = await load('/src/utils/cfbSimulation.js')
  const { CFB_TEAMS } = await load('/src/data/cfb-teams.js')
  for (let i = 0; i < N; i++) {
    const pos = ['qb', 'rb', 'wr'][i % 3], T = CFB_TEAMS[i * 7 % CFB_TEAMS.length], v = GRADES[i % GRADES.length]
    const r = C.runCFBSimulation(flat(C.CFB_TYPES_BY_POS[pos], v), null, T.short, pos, `ssf-${i}`, 'classic')
    football('cfb', [...r.games, ...(r.cfb?.postseason ?? r.postseason ?? [])], `${T.short} ${pos} ${v}`)
  }
}

if (MODES.has('soccer')) {
  const S = await load('/src/utils/soccerSimulation.js')
  const { SOCCER_CLUBS } = await load('/src/data/soccer-clubs.js')
  const clubs = SOCCER_CLUBS.filter((_, i) => i % 6 === 0)
  for (let i = 0; i < Math.max(4, N / 3); i++) {
    const club = clubs[i % Math.max(1, clubs.length)]
    try {
      const r = S.runSoccerSimulation(flat(S.SOCCER_TRAITS, [11, 10, 8][i % 3]), S.SOCCER_TRAITS, club ? { ...club, domestic: true } : null, 'current', `sss-${i}`)
      soccer('soccer', [...(r.games ?? []), ...(Array.isArray(r.cups) ? r.cups : []), ...(Array.isArray(r.europe) ? r.europe : [])], `${club?.short ?? '?'}`)
    } catch (e) { report.soccerErr = e.message; break }
  }
}

if (MODES.has('nbafr')) {
  const NB = await load('/src/lib/franchise2/nba/index.js')
  const G = await load('/src/lib/franchise2/nba/game.js')
  let F = NB.createNbaFranchise({ seed: 'ssc-nba', team: 'BOS', owner: 'Guest' })
  const ids = new Set(F.teams.BOS.r.map(p => p.i))
  const shorts = Object.keys(F.teams)
  const games = []
  for (let i = 0; i < N * 3; i++) {
    const opp = shorts[(i % (shorts.length - 1)) + 1] === 'BOS' ? shorts[0] : shorts[(i % (shorts.length - 1)) + 1]
    const res = G.finish(G.run(G.startGame(F, 'BOS', opp, { seed: `ssc-${i}` })))
    for (const [id, b] of Object.entries(res.box)) if (ids.has(+id) && b.sec > 0) games.push({ pts: b.pts, ast: b.ast, mySc: res.hs, oppSc: res.as, won: res.hs > res.as })
  }
  hoops('nbafr', games, 'BOS')
}

console.log(`score share check, ${N} seasons a mode`)
for (const [m, r] of Object.entries(report)) {
  if (typeof r !== 'object') { console.log(`  ${m}: ${r}`); if (/Err$|Bracket/.test(m)) total++; continue }
  console.log(`  ${m.padEnd(11)} ${String(r.games).padStart(6)} games  ${r.bad ? `FAIL ${r.bad}` : 'ok'}  worst ${(r.worst * 100).toFixed(0)}% of the limit${r.sample ? `  (${r.sample})` : ''}`)
  total += r.bad
}
await server.close()
console.log(total ? `FAIL: ${total}` : 'PASS')
process.exit(total ? 1 : 0)
