// CAREER ERAS, end to end through lib/career.js (loaded the way the app loads it, through Vite): careers in the 60s
// and the 90s (and on an imported roster) played from the draft to retirement, every position, several seeds.
// Checks: no crash; no made-up name anywhere a name can surface (rosters, the draft ticker, award ballots, All-Star
// fields, offseason cards); season lengths, playoff fields and round names by that season's format; the clubs right
// in the spot years; legends arriving when they did and growing; the numbers of the day; awards only once they
// existed; money at the size of the day; saves that round-trip at every stop.
//   node scripts/eras/era-career-check.mjs [seeds] [sport] [era] [pos]
//   ERA_FIXTURE=<dir>  reads <dir>/nfl-60s.json etc. in place of a file not yet in src/data/eras (scripts/eras/fixture.mjs)
import { createServer } from 'vite'
import fs from 'node:fs'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const E = await server.ssrLoadModule('/src/lib/era.js')
await server.ssrLoadModule('/src/lib/mg/index.js')   // (the engines in the order the app loads them)
const AS = await server.ssrLoadModule('/src/lib/allStar.js')
const R = await server.ssrLoadModule('/src/lib/customRosters.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const SEEDS = Number(process.argv[2] ?? 2), ONLY = { sport: process.argv[3] ?? null, era: process.argv[4] ?? null, pos: process.argv[5] ?? null }
const FX = process.env.ERA_FIXTURE
let bad = 0
const fail = (...a) => { bad++; if (bad < 80) console.log('  FAIL', ...a) }
const ok = (cond, ...a) => { if (!cond) fail(...a); return cond }

const buildFor = (S, pos, r, floor = 0) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { let p = pool[Math.floor(r() * pool.length)]; for (let j = 0; j < 6; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q } b[t] = { type: t, val: Math.max(floor, p.attrs?.[t] ?? 5), qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
const ME = 'Cole Norwood'
const fileOf = (sport, era) => `${sport === 'bucket' ? 'nba' : 'nfl'}-${era}.json`
async function load(sport, era) {
  if (fs.existsSync(`src/data/eras/${fileOf(sport, era)}`)) { await C.ensureEra(sport, era); return 'real' }
  if (FX && fs.existsSync(`${FX}/${fileOf(sport, era)}`)) { E.registerEraData(sport, era, JSON.parse(fs.readFileSync(`${FX}/${fileOf(sport, era)}`, 'utf8'))); return 'fixture' }
  return null
}
const AWARD_FROM = { nfl: { OPOY: 1972, DPOY: 1971, CPOY: 1972 }, bucket: { DPOY: 1983, SMOY: 1983, MIP: 1986, CLUTCH: 2023 } }

// one career, draft to retirement. Returns what the stat checks read.
function play(sport, era, pos, i, { saves = false, build = null, maxSeasons = 99 } = {}) {
  const tag = `${sport}/${era}/${pos}#${i}`
  const S0 = C.SPORT[sport], real = era.startsWith('custom') ? null : E.eraNames(sport, era), D0 = E.eraData(sport, era)
  // (two men of one name in a season: the lesser one carries his club, "George Johnson (MIL)"; never a birth year)
  const named = (n, where) => { if (/\(b\. /.test(n ?? '')) fail(tag, 'a birth-year tag', n, where); const plain = String(n ?? '').replace(/ \([A-Z0-9]{2,4}\)$/, ''); if (real && n && n !== ME && !real.has(plain)) fail(tag, 'made-up name', JSON.stringify(n), where) }
  const out = { seasons: [], tag }
  const r = seeded(`era-check-${tag}`)
  const realRandom = Math.random; Math.random = seeded(`era-check-rand-${tag}`)
  try {
    let c = C.newCareer({ sport, pos, build: build ?? buildFor(S0, pos, r), name: ME, owner: 'Guest', games: 'off', era, start: 'college' })
    ok(c.era === era && c.phase === 'draft' && !c.college, tag, 'newCareer: era kept, no college', c.era, c.phase)
    const S1 = C.sportOf(c)
    if (!era.startsWith('custom')) ok(c.season === D0.first - (sport === 'bucket' ? 1 : 0), tag, 'first season', c.season)
    c = C.setupInterviews(C.skipCombine(c))
    c.draft.interviews.forEach((x, k) => { ok(S1.teams.some(t => t.short === x.team), tag, 'interview room is a club of the day', x.team); c = C.answerInterview(c, k, k % 3) })
    c = C.runDraft(c)
    for (const p of c.draft.picks) if (!p.you) { named(p.player, 'draft ticker'); ok(!real || p.real, tag, 'ticker pick is a real one', p.player) }
    ok(S1.teams.some(t => t.short === c.team), tag, 'drafted by a club of the day', c.team)
    const call = C.draftCall(c)
    if (call && !era.startsWith('custom') && c.draft.pick.round === 1) ok(call.includes(String(c.season)), tag, 'draft call has the year', call)
    out.rookie = { money: C.moneyText(c, c.contract.perYear), per: c.contract.perYear, pick: c.draft.pick.o }
    let guard = 0
    while (guard++ < 30 && c.seasons.length < maxSeasons) {
      const S = C.sportOf(c), Er = S.era, fmt = Er?.format ?? {}
      // every club's roster this season: real men only
      for (const t of S.teams) { const ro = C.CAREER_X.rosterOf(c, t.short); for (const g of S.groups) for (const p of ro[g] ?? []) named(p.name, `roster ${t.short} ${c.season}`) }
      for (const g of S.groups) for (const p of c.roster?.[g] ?? []) named(p.name, `his roster ${c.season}`)
      for (const p of C.depthChart(c).all) named(p.name, 'depth chart')
      let D; [c, D] = C.startSeason(c)
      if (Er && !Er.custom) ok(D.total === (fmt.games ?? D.total), tag, c.season, 'season length', D.total, 'format', fmt.games)
      if (Er && !Er.custom && sport === 'nfl') ok(!!c.active.bye === (Er.season >= 1990), tag, c.season, 'bye week only from 1990', !!c.active.bye)
      let steps = 0
      while (c.active.k < D.total && steps++ < 3000) {
        if (saves) { const back = JSON.parse(JSON.stringify(c)); const D2 = C.resumeSeason(back); ok(D2 && D2.total === D.total, tag, 'resume after a reload'); c = back; D = D2 }
        if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
        if (C.breakNow?.(c)) { c = C.breakRest(c, D); continue }
        if (c.active.asw && !c.active.asw.done) {
          if (Er && !Er.custom) { ok(!c.active.asw.inv?.three || Er.season >= 1986, tag, c.season, '3-point contest before 1986'); ok(!c.active.asw.inv?.dunk || Er.season >= 1984, tag, c.season, 'dunk contest before 1984') }
          for (const x of [...(c.active.asw.inv?.three ? AS.threeField(c) : []), ...(c.active.asw.inv?.dunk ? AS.dunkField(c) : [])]) named(x.name, 'All-Star Saturday field')
          c = AS.allStarSkip(c); continue
        }
        if (c.active.injury) { const [n] = C.resolveInjury(c, D, false, false); c = n; continue }
        if (c.active.moment) { const [n] = C.chooseMoment(c, D, c.active.moment.options[0]); c = n; continue }
        const [n] = C.advanceWeek(c, D); c = n
        if (c.active.asg?.box) for (const x of [...c.active.asg.box.E, ...c.active.asg.box.W]) named(x.name, 'All-Star Game')
      }
      const race = C.raceNow?.(c, D.games.slice(0, c.active.k))
      for (const [A, rows] of Object.entries(race?.races ?? {})) { for (const x of rows ?? []) named(x.name, `race ${A}`); if (Er && !Er.custom && AWARD_FROM[sport][A]) ok(Er.season >= AWARD_FROM[sport][A], tag, c.season, 'race for an award not yet given', A) }
      c = C.finishRegular(c, D)
      const names = (c.active?.po?.rounds ?? []).map(x => x.name)
      if (Er && !Er.custom && names.length) {
        const allowed = new Set([...(fmt.rounds ?? []).map(x => (typeof x === 'string' ? x : x.name)), ...Object.values(fmt.roundsBy ?? {}).flat(), ...(fmt.roundsBy ? ['World Championship Game'] : [])])   // (1966-69: the title game between the leagues by its name then)
        for (const n of names) ok(allowed.has(n), tag, c.season, 'round name not in that season\'s format', n)
        ok(!names.includes('Play-In'), tag, c.season, 'a play-in')
        for (const rd of c.active.po.rounds) ok(S.teams.some(t => t.short === rd.opp), tag, c.season, 'playoff opponent is a club of the day', rd.opp)
        if (sport === 'bucket') c.active.po.rounds.forEach((rd, k) => { const want = (fmt.rounds ?? []).find(x => x.name === rd.name)?.bestOf ?? 7; ok((rd.bestOf ?? 7) === want, tag, c.season, 'series length', rd.name, rd.bestOf ?? 7, want) })
      }
      let g = 0
      while (c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done' && g++ < 12) {
        if (saves) c = JSON.parse(JSON.stringify(c))
        c = C.playoffRound(c, 0.7, C.playoffGame(c, c.active.po), g % 2 === 1, null)
      }
      if (c.phase === 'season') c = C.bookSeason(c)
      if (saves) {
        // (through the real save and the real open: nothing in lib/career.js opened() may touch an era career)
        C.saveCareer({ ...c, slot: 3 }); const back = C.loadCareer(sport, c.uid, 3), flat = x => JSON.stringify({ ...x, updatedAt: 0 })
        ok(back && flat(back) === flat({ ...c, slot: 3 }), tag, c.season, 'a save opened again is not the career that was saved')
        c = JSON.parse(JSON.stringify(c))
      }
      const s = c.seasons[c.seasons.length - 1]
      // the ballots: real men; nothing given before it existed
      for (const [A, v] of Object.entries(s.race ?? {})) { for (const x of v?.rows ?? []) named(x.name, `ballot ${A}`); if (Er && !Er.custom && AWARD_FROM[sport][A]) ok(Er.season >= AWARD_FROM[sport][A], tag, s.season, 'ballot for an award not yet given', A) }
      if (Er && !Er.custom) {
        const y = Er.season
        if (sport === 'bucket') { ok(!s.dpoy || y >= 1983, tag, y, 'DPOY before 1983'); ok(!s.smoy || y >= 1983, tag, y, 'Sixth Man before 1983'); ok(!s.mip || y >= 1986, tag, y, 'MIP before 1986'); ok(!s.clutch || y >= 2023, tag, y, 'Clutch before 2023'); ok(!s.allDef || y >= 1969, tag, y, 'All-Defense before 1969'); ok(s.allNbaTier !== 3 || y >= 1989, tag, y, 'All-NBA third team before 1989'); ok(!s.cfmvp, tag, y, 'Conference Finals MVP'); ok(!s.fmvp || y >= 1969, tag, y, 'Finals MVP before 1969') }
        else if (s.award && !s.mvp && pos !== 'qb') ok(y >= (['db', 'dl', 'lb'].includes(pos) ? 1971 : pos === 'ol' || pos === 'k' ? 0 : 1972), tag, y, 'OPOY/DPOY before it existed', s.awardName)
      }
      for (const m of c.off?.moves ?? []) named(m.p?.name, `offseason card: ${m.text}`)
      out.seasons.push({ y: Er?.season ?? s.season, season: s.season, team: s.team, teamName: s.teamName, ovr: s.ovr, age: s.age, stats: s.stats, adv: s.adv, wins: s.wins, losses: s.losses, games: D.total, role: s.role, missed: s.missed, pay: C.moneyText({ ...c, phase: 'season', season: s.season }, s.pay ?? 0, s.season), award: s.award, proBowl: s.proBowl, allPro: s.allPro, records: s.records, rounds: s.rounds?.map(x => x.round), events: c.events.filter(e => e.year === s.year).map(e => e.text), news: c.off?.news ?? [] })
      if (C.mustRetire(c)) break
      if (c.offers?.length) { if (Er && !Er.custom && ((sport === 'nfl' && Er.season < 1993) || (sport === 'bucket' && Er.season < 1989))) ok(c.offers.every(o => o.team === c.team), tag, s.season, 'an offer from another club before free agency'); c = C.signOffer(c, c.offers[0]) }
      if (c.contract.left <= 0) break
      c = C.nextSeason(c)
      ok(C.sportOf(c).teams.some(t => t.short === c.team), tag, c.season, 'his club exists this season', c.team)
    }
    c = C.retire?.(c) ?? c
    out.legacy = C.legacyOf(c).score; out.totals = C.careerTotals(c); out.earned = C.earningsText(c)
    const arch = C.archiveOf(c); ok(arch.era === era, tag, 'the archive keeps the era')
  } catch (e) { fail(tag, 'CRASH', e.stack.split('\n').slice(0, 4).join(' | ')) }
  Math.random = realRandom
  return out
}

const POS = { nfl: ['qb', 'rb', 'wr', 'te', 'ol', 'dl', 'lb', 'db', 'k'], bucket: ['guard', 'big'] }
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), r1 = x => Math.round(x * 10) / 10
for (const sport of ['nfl', 'bucket']) for (const era of ['60s', '90s']) {
  if ((ONLY.sport && ONLY.sport !== sport) || (ONLY.era && ONLY.era !== era)) continue
  const src = await load(sport, era)
  if (!src) { console.log(`${sport} ${era}: no data file (and no fixture)`); continue }
  const D = E.eraData(sport, era)
  console.log(`\n== ${sport} ${era} (${src}: ${D.first}-${D.last}, ${D.players.length} players)`)
  // the clubs in the spot years
  const club = (y, re) => (D.teams[y] ?? []).some(t => re.test(`${t.city} ${t.name}`))
  const SPOTS = sport === 'nfl'
    ? [[1984, /Indianapolis Colts/], [1983, /Baltimore Colts/], [1996, /Baltimore Ravens/], [1968, /Cincinnati Bengals/], [1976, /Seattle Seahawks/], [1976, /Tampa Bay Buccaneers/], [2002, /Houston Texans/], [1997, /Tennessee Oilers/], [1999, /Tennessee Titans/], [1995, /St\. Louis Rams/], [1982, /Los Angeles Raiders/]]
    : [[1968, /Seattle SuperSonics/], [1968, /San Diego Rockets/], [1981, /Dallas Mavericks/], [1996, /Toronto Raptors/], [1996, /Vancouver Grizzlies/], [2005, /Charlotte Bobcats/], [2009, /Oklahoma City Thunder/], [1969, /Atlanta Hawks/], [1967, /Chicago Bulls/]]
  if (src === 'real') for (const [y, re] of SPOTS) if (y >= D.first && y <= D.last) ok(club(y, re), sport, era, 'club missing in', y, String(re))
  // logos: today's mark only on a club that is still that club
  for (const y of [D.first, Math.min(D.last, D.first + 18)]) { const T = E.eraTable(sport, era, y); for (const t of T.teams) { const real = T.logoReal(t.short), today = C.SPORT[sport].teams.find(x => x.short === t.fr); ok(!real || today?.name === t.name.replace('\u2060', ''), sport, y, 'a later club\'s mark on', t.name, real); ok(typeof T.logo(t.short) === 'string', sport, y, 'no logo or lettermark for', t.name) } }
  // legends arrive when they did, and grow
  // (by the man, not the name: Lew Alcindor in 1970 is Kareem Abdul-Jabbar)
  const ovrIn = (name, y) => { const T = E.eraTable(sport, era, y), i = D.names.indexOf(name); for (const g of T.groups) { const p = T.pool[g].find(x => x.i === i); if (p) return T.realOvr(g, p) } return null }
  const GROW = sport === 'nfl' ? [['Peyton Manning', 1998, 2004], ['Brett Favre', 1992, 1996], ['Walter Payton', 1975, 1977], ['Joe Montana', 1979, 1984], ['Terry Bradshaw', 1970, 1978]] : [['Kareem Abdul-Jabbar', 1970, 1972], ['Kobe Bryant', 1997, 2006], ['Michael Jordan', 1985, 1988], ['LeBron James', 2004, 2009], ['Magic Johnson', 1980, 1987]]
  if (src === 'real') for (const [n, a, b] of GROW) { if (a < D.first || b > D.last) continue; const x = ovrIn(n, a), z = ovrIn(n, b), before = ovrIn(n, a - 1); console.log(`  ${n}: ${a} ${x} -> ${b} ${z}${before != null ? ` (already there in ${a - 1}: ${before})` : ''}`); ok(x != null && z != null && z > x, sport, era, 'legend does not arrive and grow', n, x, z); if (a - 1 >= D.first) ok(before == null, sport, era, 'legend in the league before his rookie year', n) }
  // the careers
  const all = []
  for (const pos of POS[sport]) { if (ONLY.pos && ONLY.pos !== pos) continue; for (let i = 0; i < SEEDS; i++) all.push({ pos, ...play(sport, era, pos, i, { saves: i === 0 }) }) }
  for (const pos of POS[sport]) {
    const runs = all.filter(x => x.pos === pos && x.seasons.length); if (!runs.length) continue
    const ss = runs.flatMap(x => x.seasons).filter(s => s.role === 'Starter' && !s.missed)
    const key = k => r1(avg(ss.map(s => s.stats[k] ?? 0)))
    const head = (C.HEADLINE_STATS[pos] ?? []).map(k => `${k} ${key(k)}`).join(' · ')
    console.log(`  ${pos}: ${runs.length} careers, ${r1(avg(runs.map(x => x.seasons.length)))} seasons, legacy ${Math.round(avg(runs.map(x => x.legacy ?? 0)))} | a starter's full season: ${head}${pos === 'qb' ? ` · cmp% ${key('compPct')}` : ''} | rookie deal ${runs[0].rookie.money} (pick ${runs[0].rookie.pick}) · best year's pay ${runs[0].seasons.map(s => s.pay).slice(-1)[0]} · earned ${runs[0].earned}`)
  }
  // the numbers of the day (the 60s; real data only)
  if (src === 'real' && era === '60s') {
    const star = (pos, n = 3) => { const out = []; for (let i = 0; i < n; i++) { const S0 = C.SPORT[sport], b = buildFor(S0, pos, seeded(`star-${pos}-${i}`), 9); out.push(play(sport, era, pos, 100 + i, { build: b, maxSeasons: 6 })) } return out.flatMap(x => x.seasons).filter(s => s.role === "Starter" && (s.stats.gp ?? 99) >= 55) }
    if (sport === 'nfl' && (!ONLY.pos || ONLY.pos === 'qb')) { const ss = star('qb'), yds = avg(ss.map(s => s.stats.passYds)), cmp = avg(ss.map(s => s.stats.compPct)); console.log(`  a star QB in the 60s: ${Math.round(yds)} yards, ${r1(cmp)}% (${ss.length} seasons)`); ok(yds >= 2300 && yds <= 3700, 'star QB yards out of the day\'s range', yds); ok(cmp >= 48 && cmp <= 61, 'star QB completion rate out of the day\'s range', cmp) }
    if (sport === 'bucket') {
      const gs = (!ONLY.pos || ONLY.pos === 'guard') ? star('guard') : [], bs = (!ONLY.pos || ONLY.pos === 'big') ? star('big') : []
      if (gs.length) { console.log(`  a star guard in the 60s: ${r1(avg(gs.map(s => s.stats.ppg)))} ppg, 3P% ${r1(avg(gs.map(s => s.adv?.threePct ?? 0)))}`); ok(gs.every(s => !(s.adv?.threePct > 0)), 'a three made before the line'); ok(avg(gs.map(s => s.stats.ppg)) >= 18, 'star guard does not score') }
      if (bs.length) { const top = Math.max(...bs.map(s => s.stats.rpg)); console.log(`  a star center in the 60s: ${r1(avg(bs.map(s => s.stats.rpg)))} rpg (best ${top})`); ok(top >= 20, 'no 20-rebound season from a star center', top) }
    }
  }
  if (src === 'real' && era === '90s' && sport === 'bucket' && (!ONLY.pos || ONLY.pos === 'guard')) { const gs = []; for (let i = 0; i < 2; i++) gs.push(...play(sport, era, 'guard', 200 + i, { build: buildFor(C.SPORT.bucket, 'guard', seeded(`s90-${i}`), 9), maxSeasons: 4 }).seasons); console.log(`  a star guard in the 90s: 3P% ${r1(avg(gs.map(s => s.adv?.threePct ?? 0)))}`); ok(gs.some(s => (s.adv?.threePct ?? 0) > 25), 'no threes in the 90s') }
  // the jump shot: A against D, everything else equal, in the era and today
  if (sport === 'bucket') {
    const base = buildFor(C.SPORT.bucket, 'guard', seeded('js-pair'), 7), withJS = v => ({ ...base, jumpShot: { ...base.jumpShot, val: v } })
    const T = E.eraTable('bucket', era, D.first), now = C.SPORT.bucket
    const team = S => ({ ...S.teamOf(S.teams[0].short), career: true, usage: 0.6, ...(S.era ? E.eraSimLay(S) : {}) })
    const ppg = (S, b) => { const real = Math.random; let s = 0; for (let k = 0; k < 20; k++) { Math.random = seeded(`js-${k}`); s += S.sim('guard')(b, team(S)).ppg } Math.random = real; return s / 20 }
    const dO = S => S.ovr('guard', withJS(9)) - S.ovr('guard', withJS(2)), dP = S => ppg(S, withJS(9)) - ppg(S, withJS(2))
    console.log(`  jump shot A vs D, a guard: OVR +${dO(T)} in ${D.first} (today +${dO(now)}) · ppg +${r1(dP(T))} (today +${r1(dP(now))})`)
    if (era === '60s') { ok(dO(T) <= dO(now) * 0.5, 'the 60s jump shot moves the OVR as much as today\'s'); ok(dP(T) <= dP(now) * 0.5, 'the 60s jump shot moves the scoring as much as today\'s') }
    else ok(dO(T) <= dO(now) && dP(T) < dP(now), 'the 90s jump shot is worth today\'s')
  }
  // money at the size of the day
  const first = E.eraTable(sport, era, D.first)
  const top = E.eraDollars(first, C.SPORT[sport].money[sport === 'nfl' ? 'qb' : 'guard'][1])
  console.log(`  the top of the market in ${first.era.year}: ${E.dollarText(top)}`)
  ok(era === '60s' ? top > 40000 && top < 500000 : top > 3e6 && top < 2.5e7, sport, era, 'top salary out of the day\'s range', top)
}
// an imported roster: one snapshot, then today's rules
if (!ONLY.era || ONLY.era === 'custom') for (const sport of ['nfl', 'bucket']) {
  if (ONLY.sport && ONLY.sport !== sport) continue
  const t0 = R.rosterTemplate(sport), t = typeof t0 === 'string' ? JSON.parse(t0) : t0
  const id = R.saveRoster(t), era = `custom:${id}`
  const pos = sport === 'nfl' ? 'wr' : 'guard', run = play(sport, era, pos, 0, { saves: true, maxSeasons: 5 })
  console.log(`\n== ${sport} imported roster (${t.teams.length} clubs): ${run.seasons.length} seasons, clubs ${[...new Set(run.seasons.map(s => s.team))].join(' ')}, rounds ${JSON.stringify(run.seasons.find(s => s.rounds?.length)?.rounds ?? [])}`)
  ok(run.seasons.length >= 3, sport, 'imported roster career stopped early')
  const gone = { sport, era: 'custom:nope0000', team: 'KC', seasons: [], pos }
  ok(C.eraMissing(gone) === true && typeof C.sportOf(gone).logo('KC') === 'string', sport, 'a roster missing on this device is not flagged')
}
console.log(`\n${bad ? `${bad} PROBLEMS` : 'ALL OK'}`)
await server.close()
process.exit(bad ? 1 : 0)
