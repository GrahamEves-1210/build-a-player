// College moments (Career: START IN COLLEGE, lib/collegeMoments.js, components/cfb/CollegeMoment.jsx; players,
// 2026-12-06: "add college moments"). Whole college seasons of a Career, football (QB, RB, WR, TE, DL, DB, LB) and
// basketball (guard, big), played the way the screens play them (CareerCollege.jsx / CareerCollegeHoops.jsx
// playSeason, the season's `mom` on the save), every moment dealt and played at his build's own rate:
//   1  ADVANCED and SIMPLE: every starter's season has moments (the regular season's one, then the postseason he's
//      in); SIMPLE only deals plays that have a quick game; NONE: none, and the season is the engine's own, to the box score
//   2  the moment is a real play in that game: the game's final in the season is the final the play came to (never
//      behind the score it came up at), the result follows the score, what he did in the play is in his line, his
//      season totals add up from his games, the team's record counts the game
//   3  nothing else moves: every game before it is the game it was, to the line; the season plays back the same from the save
//   4  a last play decides the game: landed, they win it; missed, they lose it
//   5  no win-odds boost: over every moment game, played at his build's own rate, the games are won about as often
//      as the engine's own chance for them
//   6  a backup's football season has none (he isn't in the game)
// Run from the repo root:  node scripts/moments/college-moment-check.mjs [seasons a position]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const load = p => server.ssrLoadModule(p)
const CM = await load('/src/lib/collegeMoments.js')
const { SIMPLE_GAMES } = await load('/src/lib/minigamesSimple.js')
const { momentsOf, simRate, traitValue } = await load('/src/lib/minigames.js')
const { seeded } = await load('/src/lib/rng.js')
const FB = await load('/src/components/cfb/CareerCollege.jsx'), BK = await load('/src/components/cbb/CareerCollegeHoops.jsx')
const cfb = await (await load('/src/lib/cfbLoad.js')).loadCFB(), cbb = await (await load('/src/lib/cbbLoad.js')).loadCBB()
const C = await load('/src/lib/career.js')
await C.ensureSport?.('bucket')
const N = Number(process.argv[2] ?? 6)
let bad = 0
const fail = (...m) => { bad++; if (bad < 40) console.log('FAIL', ...m) }
const ok = (cond, ...m) => { if (!cond) fail(...m) }
const J = x => JSON.stringify(x)
const strip = g => { const { winP, rival, ...x } = g; return x }

const SPORTS = [
  { id: 'nfl', S: C.SPORT.nfl, data: cfb, play: FB.playSeason, pos: ['qb', 'rb', 'wr', 'te', 'dl', 'db', 'lb'], tag: 'cfb', bench: 'backup' },
  { id: 'bucket', S: C.SPORT.bucket, data: cbb, play: BK.playSeason, pos: ['guard', 'big'], tag: 'cbb', bench: 'bench' },
]
const buildFor = (S, pos, r) => {
  const pool = S.pool[pos].filter(p => p.attrs), b = {}
  for (const t of S.types[pos]) { const p = pool[Math.floor(r() * pool.length)]; b[t] = { type: t, val: Math.max(3, Math.min(9, p.attrs?.[t] ?? 5)), qb: p.short || p.name, qbFull: p.name, team: p.team, subpos: p.subpos ?? null, pos: p.pos } }
  return b
}
const TD_KEY = { qb: 'tds', rb: 'rushTDs', wr: 'recTDs', te: 'recTDs' }
const sumOf = (games, k) => games.reduce((n, g) => n + (g[k] ?? 0), 0)
const stats = { by: {}, seasons: 0, moments: 0, byKind: {}, games: {}, wonP: 0, won: 0, last: 0, lastOk: 0, post: 0 }

function season(sp, pos, i, mode) {
  const r = seeded(`cmc-${sp.id}-${pos}-${i}`)
  const build = buildFor(sp.S, pos, r)
  const team = sp.data.teams[Math.floor(r() * sp.data.teams.length)]
  const c = { sport: sp.id, pos, name: 'Cole Norwood', seed: `cmc-${pos}-${i}`, build, games: mode, college: { seasons: [] } }
  const s = { school: team.short, schoolName: team.school, seed: `${c.seed}-${sp.tag}-0-${team.short}`, cls: 'JR', simYear: 'JR', role: 'starter', dev: {}, view: 0, mo: 1, adv: true }
  c.college.seasons = [s]
  const run = () => sp.play(sp.data, c, s)
  const base = sp.play(sp.data, c, { ...s, mom: undefined })
  let res = run(), dealt = 0
  ok(res.games.every(g => g.winP != null) || res.games.some(g => g.fcs), 'his games carry the engine\'s chance', pos, team.short)
  // (the college build: what the mini game is played with)
  const cb = Object.fromEntries(Object.entries(build).map(([t, ch]) => [t, { ...ch, val: Math.min(11, ch.val + (t === 'size' ? 0 : 2)) }]))
  for (let guard = 0; guard < 20; guard++) {
    const slot = CM.pendingSlot(res, s.mom ?? {}, mode)
    if (!slot) break
    const o = { pos, build: cb, seed: s.seed, slot, us: team.short, them: slot.g.oppShort, mode, used: Object.values(s.mom ?? {}).map(m => m.game) }
    const pl = CM.collegePlan(o)
    ok(momentsOf(pos).includes(pl.game), 'a play his position has', pos, pl.game)
    if (mode === 'simple' && momentsOf(pos).some(g => SIMPLE_GAMES[g])) ok(!!SIMPLE_GAMES[pl.game], 'Simple deals a play with a quick game', pos, pl.game)
    ok(pl.sit && pl.sit.us === team.short && pl.sit.them === slot.g.oppShort && Number.isFinite(pl.sit.mine) && Number.isFinite(pl.sit.opp), 'the situation names the two schools and the score', J(pl.sit))
    if (sp.id === 'bucket') ok(pl.sit.period === '2ND' && /second half/.test(pl.sit.line), 'a college game is two halves', pl.sit.line)
    const hit = r() < simRate(pl.game, traitValue(pl.game, cb))
    const before = CM.collegeGames(res).map(strip)
    const e = CM.collegeResolve(o, pl.game, hit ? 0.8 : 0.2, hit, null)
    s.mom = { ...(s.mom ?? {}), [slot.n]: e }
    res = run()
    const all = CM.collegeGames(res), g = all[slot.n]
    dealt++; stats.moments++; stats.byKind[slot.kind] = (stats.byKind[slot.kind] ?? 0) + 1; stats.games[pl.game] = (stats.games[pl.game] ?? 0) + 1
    if (slot.post) stats.post++
    stats.wonP += slot.g.winP; if (g.won) stats.won++
    { const b = (stats.by[sp.id] ??= { n: 0, p: 0, w: 0, a: 0 }); b.n++; b.p += slot.g.winP; b.a += pl.all; if (g.won) b.w++ }
    // 2. the game is the game the play was in
    ok(g.oppShort === slot.g.oppShort, 'the same opponent', pos, slot.name)
    ok(g.mySc === e.mySc && g.oppSc === e.oppSc && (g.ot ?? 0) === (e.ot ?? 0), 'the final is the one the play came to', pos, slot.name, `${g.mySc}-${g.oppSc}`, `${e.mySc}-${e.oppSc}`)
    ok(g.won === (g.mySc > g.oppSc) && g.won === e.won && g.mySc !== g.oppSc, 'the result follows the score', pos, slot.name)
    ok(e.mySc >= pl.plan.mine && e.oppSc >= pl.plan.opp, 'the final is never behind the score the play came up at', pos, pl.sit.line, `${e.mySc}-${e.oppSc}`)
    if (sp.id === 'nfl') ok(![1, 4, 5].includes(g.mySc) && ![1, 4, 5].includes(g.oppSc), 'a football score', g.mySc, g.oppSc)
    else ok(g.mySc >= 38 && g.oppSc >= 38 && g.mySc <= 130 && g.oppSc <= 130, 'a college basketball score', g.mySc, g.oppSc)
    for (const [k, v] of Object.entries(e.up ?? {})) ok((g[k] ?? -1) >= v, 'what he did in the play is in his line', pos, pl.game, k, v, g[k])
    if (sp.id === 'bucket') ok(g.pts <= g.mySc * 0.6 + 0.001, 'his points fit the final', g.pts, g.mySc)
    else if (TD_KEY[pos]) ok((g[TD_KEY[pos]] ?? 0) * 6 <= g.mySc, 'his touchdowns fit the final', pos, g[TD_KEY[pos]], g.mySc)
    // 3. nothing before it moved
    for (let k = 0; k < slot.n; k++) ok(J(strip(all[k])) === J(before[k]), 'a game before the moment is the game it was', pos, slot.name, k)
    // 4. a last play decides it
    if (pl.hit >= 0.995 && hit) { stats.last++; if (g.won) stats.lastOk++; ok(g.won, 'a last play landed wins the game', pos, pl.game, pl.sit.line) }
    if (pl.miss <= 0.005 && !hit) { stats.last++; if (!g.won) stats.lastOk++; ok(!g.won, 'a last play missed loses the game', pos, pl.game, pl.sit.line) }
  }
  // the season as it ended
  const all = CM.collegeGames(res), reg = res.games
  if (mode === 'off') {
    ok(dealt === 0, 'None: no moments', pos)
    ok(J(res.games.map(strip)) === J(base.games.map(strip)) && J((res.cfb ?? res.cbb).postseason.map(strip)) === J((base.cfb ?? base.cbb).postseason.map(strip)) && J((res.cfb ?? res.cbb).awards) === J((base.cfb ?? base.cbb).awards), 'None: the season is the engine\'s own', pos, team.short)
  } else {
    ok(dealt >= 1, `${mode}: a starter's season has a moment`, pos, team.short)
    ok(CM.collegeSlots(res, s.mom).every(x => x.done), 'every moment of the season was played', pos)
    ok(J(run()) === J(res), 'the season plays back the same from the save', pos)
  }
  ok(res.wins === reg.filter(g => g.won).length && res.losses === reg.filter(g => !g.won).length, 'the record counts his games', pos)
  if (sp.id === 'bucket') { const t = res.cbb.totals.full; ok(t.pts === sumOf(all.filter(g => g.min != null), 'pts'), 'his points add up from his games', t.pts, sumOf(all, 'pts')) }
  else if (pos === 'qb') ok(res.cfb.totals.full.seasonTDs === sumOf(all, 'tds'), 'his touchdowns add up from his games', res.cfb.totals.full.seasonTDs, sumOf(all, 'tds'))
  else if (pos === 'rb') ok(res.cfb.totals.full.seasonRushTDs === sumOf(all, 'rushTDs'), 'his touchdowns add up from his games')
  else if (pos === 'wr' || pos === 'te') ok(res.cfb.totals.full.seasonRecTDs === sumOf(all, 'recTDs'), 'his touchdowns add up from his games')
  else ok(Math.abs(res.cfb.totals.full.seasonSacks - sumOf(all, 'sck')) < 0.01 && res.cfb.totals.full.seasonINTs === sumOf(all, 'int'), 'his sacks and interceptions add up from his games')
  stats.seasons++
  // 6. a backup, and a season from before moments
  if (i === 0) {
    const sb = { ...s, mom: undefined, role: sp.bench }
    const rb = sp.play(sp.data, { ...c, college: { seasons: [sb] } }, sb)
    if (sp.id === 'nfl') ok(CM.pendingSlot(rb, {}, 'advanced') == null, 'a backup\'s season has no moment', pos)
  }
  return dealt
}

for (const sp of SPORTS) for (const mode of ['advanced', 'simple', 'off']) {
  let dealt = 0, n = 0
  for (const pos of sp.pos) for (let i = 0; i < N; i++) { dealt += season(sp, pos, i, mode); n++ }
  console.log(`${sp.id === 'nfl' ? 'football  ' : 'basketball'} ${mode.padEnd(8)} ${n} seasons, ${dealt} moments (${(dealt / n).toFixed(1)} a season)`)
}
console.log(`moments by game: ${Object.entries(stats.byKind).map(([k, v]) => `${k} ${v}`).join(', ')}`)
console.log(`plays dealt: ${Object.entries(stats.games).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`)
console.log(`last plays: ${stats.lastOk} of ${stats.last} decided the game`)
// 5. no win-odds boost
const exp = stats.wonP / stats.moments, got = stats.won / stats.moments
console.log(`moment games won ${(got * 100).toFixed(1)}%, the engine's own chance for them ${(exp * 100).toFixed(1)}% (${stats.moments} games)`)
for (const [k, b] of Object.entries(stats.by)) console.log(`  ${k === 'nfl' ? 'football' : 'basketball'}: won ${(b.w / b.n * 100).toFixed(1)}%, the engine's chance ${(b.p / b.n * 100).toFixed(1)}%, the moment's own (lib/inGame.js, before the play) ${(b.a / b.n * 100).toFixed(1)}% (${b.n} games)`)
ok(Math.abs(got - exp) < 0.06, 'moment games are won about as often as the engine has them', got, exp)
console.log(`${bad} problems`)
await server.close()
process.exit(bad ? 1 : 0)
