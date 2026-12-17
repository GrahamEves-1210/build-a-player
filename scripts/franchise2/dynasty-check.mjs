// Is football Franchise too easy? (players' report 2026-12-16: "franchise is too easy, draft is a cake walk, so by
// year 10 you are winning everything"). Drives whole franchises headlessly for many seasons, the GM's seat played the
// way players play it, and compares his team with the league's.
//   bash scripts/franchise2/run.sh scripts/franchise2/dynasty-check.mjs <how> [seasons=12] [seeds=2] [teams=CLE,NYG,...] [out.json]
//   bash scripts/franchise2/run.sh scripts/franchise2/dynasty-check.mjs sum <a.json> [b.json ...]   (the tables)
// how:
//   passive   the team's own head coach kept, no builds; every call automatic (sim to the end, the department scouts
//             on its own, SKIP THE DRAFT, the re-sign screen's own sensible calls (light.js resignCalls), no free
//             agents)
//   strong    what a sharp player does with what the screens show him: a coach spun for the best line on every spin
//             (a Developer), the event cards answered for the edge, a college game and film every week (the board's
//             men first, then the middle rounds' men for the flashes nobody else sees), every visit and pro day,
//             his draft off the scouts' grade (a man only we have graded high waits for a later pick if the board has
//             him far down), re-signs every starter worth it (the option on the good first-rounders), free agency at
//             the ask for every man who'd start, the trade calls the gauge says he wins
//   builds    strong, with two rookie builds spun the way a good player spins (QB and WR, the best trait each spin)
//   builds6   strong, with six builds (QB, WR, DL, DB, OL, LB), each the best of three spins; kept at every re-sign
//   (+flags: see below)
// Prints per-year wins and the title / playoff shares, the draft (his picks' true grades and OVRs four years on
// against the league's at the same round), the roster's OVR against the league's.
import * as FR from '../../src/lib/franchise2/index'
import { realPool, TEAMS } from '../../src/lib/franchise2/league'
import { botBuild } from '../../src/lib/competeCore'
import { TYPES_OF, ovrOf } from '../../src/lib/squadSeason'
import { rngOf } from '../../src/lib/franchise2/rng'
import CONTRACTS from '../../src/data/nfl-contracts.json'
import { readFileSync, writeFileSync } from 'fs'

FR.useContracts(CONTRACTS)
const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN)
const f1 = v => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toFixed(1) : '-')
const pc = v => (Number.isFinite(v) ? `${Math.round(v * 1000) / 10}%` : '-')

if (process.argv[2] === 'sum') { summary(process.argv.slice(3)); process.exit(0) }

const HOW = process.argv[2] ?? 'passive', N = +(process.argv[3] ?? 12), SEEDS = +(process.argv[4] ?? 2)
const TEAMS_RUN = (process.argv[5] ?? 'CLE,NYG,TEN,LV,NO,CHI,DAL,MIA,DEN,KC,PHI,DET').split(',')
const OUT = process.argv[6] ?? null
// (variants: the base, then +flags: m75 the moments played and won 75% of the time · coach a spun coach · kept the
// team's own coach · nofa no free agents · auto SKIP THE DRAFT · notrade no trade calls taken · noscout no scouting)
const [BASE, ...FLAGS] = HOW.split('+')
const has = f => FLAGS.includes(f)
const strong = BASE !== 'passive'
const MOM = +(FLAGS.find(f => /^m\d+$/.test(f))?.slice(1) ?? 0) / 100

// ── The coach ────────────────────────────────────────────────────────────────
function spunCoach(seed, team) {
  let cb = FR.newCoachBuild(seed, team)
  while (!FR.linesDone(cb)) {
    cb = { ...cb, cur: FR.dealSpin(cb), n: cb.n + 1 }
    const open = FR.CTYPES.filter(t => !cb.lines[t])
    const best = c => { const x = FR.coachByName(c.t, c.c); return open.map(t => [t, x?.attrs?.[t] ?? 0]).sort((a, b) => b[1] - a[1])[0] }
    let b = best(cb.cur)
    if (b[1] < 8 && cb.rs < FR.RESPINS) { cb = { ...cb, cur: FR.dealRespin(cb), rs: cb.rs + 1 }; b = best(cb.cur) }
    cb = FR.takeLine(cb, b[0])
  }
  return FR.finishCoach(cb, { name: 'Test Coach', face: null, style: 'developer' })
}
// a sharp player's build: the best of three tries (he respins and knows the pool)
const best3 = (seed, pos) => [0, 1, 2].map(k => spunBuild(`${seed}-${k}`, pos)).sort((a, b) => b.ovr - a.ovr)[0]
function spunBuild(seed, pos) {
  const pool = realPool()[pos].map(r => ({ ...r, name: r.name, team: r.team, attrs: r.attrs }))
  const { build, ovr } = botBuild({ seed, idx: 0, skill: 1, teams: TEAMS, pool, types: TYPES_OF[pos], calcOvr: b => ovrOf(pos, b) })
  const NUM = { qb: 12, rb: 28, wr: 81, te: 88, ol: 72, dl: 94, lb: 54, db: 24, k: 3 }
  return { pos, build, name: `${pos.toUpperCase()} Build ${seed.slice(-3)}`, num: NUM[pos], ovr }
}

// ── The season ───────────────────────────────────────────────────────────────
const EV_PICK = { targets: 1, limited: 1, young: 0, extend: 0, trade: 0, plan: 0, scout: 0, street: 0 }
function scoutWeek(F) {
  if (!FR.canScout(F)) return
  FR.syncScouts(F)
  const sl = FR.slateOf(F)
  const rank = FR.rankMap(F)
  if (sl && !sl.went && FR.scoutsLeft(F) >= 3) {
    // the game with the most of the top 100 in it
    const sc = g => g.xs.reduce((a, id) => a + ((rank.get(id) ?? 999) <= 100 ? 1 : 0.2), 0)
    const gi = sl.games.map((g, i) => [i, sc(g)]).sort((a, b) => b[1] - a[1])[0]?.[0]
    if (gi != null) FR.attend(F, gi)
  }
  // film: a flash seen on tape first (a second look), then the top of the board, then the middle rounds (the gems)
  const flashed = F.dc.filter(x => x.b == null && x.hb && (x.sv & 1) && !FR.filmDone(x))
  const top = F.dc.filter(x => x.b == null && !FR.filmDone(x) && (rank.get(x.i) ?? 999) <= 64).sort((a, b) => rank.get(a.i) - rank.get(b.i))
  const mid = F.dc.filter(x => x.b == null && !(x.sv & 1) && (rank.get(x.i) ?? 999) > 64 && (rank.get(x.i) ?? 999) <= 230).sort((a, b) => rank.get(a.i) - rank.get(b.i))
  for (const x of [...flashed, ...top.slice(0, 4), ...mid]) { if (FR.scoutsLeft(F) < 1) break; FR.film(F, x.i) }
}
// a moment played by the GM: won MOM of the time (his offense moves the chains or scores, his defense holds)
let momR = null
function week(F) {
  const r = FR.playWeek(F, { moments: MOM > 0 })
  if (!r?.pending) return
  let out = { pending: true }
  while (out?.pending) {
    const v = FR.momentView(F)
    if (!v) break
    const win = momR.u() < MOM, toGoal = 100 - v.y
    const o = v.ball === 'us' ? (win ? (v.goal ? { yards: toGoal, td: true } : { yards: Math.min(toGoal, v.d + Math.floor(momR.u() * 12)) }) : { yards: 0, inc: true })
      : (win ? { yards: Math.max(0, v.d - 1) } : { yards: v.d + Math.floor(momR.u() * 6) })
    out = FR.finishMoment(F, { ...o, call: v.ball === 'us' ? 'pass' : 'run' })
  }
}
function playSeason(F) {
  if (!strong && !MOM) { FR.simWeeks(F); FR.intoPlayoffs(F); FR.simPlayoffs(F); return }
  let guard = 0
  while (F.phase === 'season' && guard++ < 60) {
    if (F.ev) { if (strong) FR.chooseEvent(F, EV_PICK[F.ev.id] ?? 1); else F.ev = null }
    if (strong && !has('noscout')) scoutWeek(F)
    if (strong && !has('notrade')) takeCalls(F)
    if (F.wk === 1 || F.wk === 8) tradeFor(F, 1)
    week(F)
  }
  FR.intoPlayoffs(F)
  while (F.phase === 'playoffs') { if (strong && !has('noscout')) scoutWeek(F); week(F) }
}
// THE TRADE FINDER (+trade): at every window, the weakest starting rooms first, the best man the finder can price
// (a deal his team takes, made up of picks and the men behind the starters), two deals a window at most
const TRADE_GROUPS = ['qb', 'edge', 'cb', 'wr', 'ol', 'dt', 's', 'lb', 'te', 'rb']
function tradeFor(F, max = 2) {
  if (!has('trade') || !FR.tradeWindow(F).open) return
  let made = 0
  const C = FR.depthChart(F, F.team)
  const rooms = TRADE_GROUPS.map(g => { const r = (C[g] ?? []).filter(x => !x.fl); return { g, worst: r[FR.GROUP[g].n - 1]?.o ?? 60 } }).sort((a, b) => a.worst - b.worst)
  for (const { g, worst } of rooms) {
    if (made >= max) break
    const D = FR.findDeals(F, { g, minO: worst + 4, ageMax: 30 }, 10)
    const d = D.list[0]
    if (d && FR.acceptDeal(F, d.s, d.give, d.get).ok) { made++; tradeLog.push([F.year, F.phase, g, d.p.o, worst]) }
  }
}
let tradeLog = []
// the trade calls that come in: taken when the gauge says the GM comes out ahead
function takeCalls(F) {
  for (const o of FR.tradeOffers(F) ?? []) {
    try {
      const g = FR.gauge(F, o.s, o.give, o.get)
      FR.answerOffer(F, o.id, g.give <= g.get * 0.97)
    } catch { /* (an offer gone stale) */ }
  }
}

// ── The offseason ────────────────────────────────────────────────────────────
function resign(F) {
  FR.openResign(F)
  // (a passive GM takes the re-sign screen's own sensible calls: LIGHT's, light.js resignCalls)
  const calls = strong ? null : FR.resignCalls(F)
  for (const id of [...(F.rs ?? [])]) {
    const p = F.teams[F.team].r.find(x => x.i === id)
    if (!p) continue
    if (strong && FR.optionDue(p)) { FR.resignOne(F, id, p.o >= 80 ? 'option' : 'decline'); continue }
    if (!strong) { FR.resignOne(F, id, calls[id] ?? false); continue }
    const ask = FR.resignAsk(p, F)
    const starts = FR.startsFor(F, p)
    // (his builds he keeps, whatever the room: the re-sign screen lets him, and the cut-down makes the room)
    if (p.b != null) { FR.resignOne(F, id, true); continue }
    const want = p.ag <= 31 && (starts || p.o >= 80) && p.o >= 76
    if (want && FR.canSign(F, ask.$)) FR.resignOne(F, id, true)
    else if (want && p.o >= 86 && FR.canTag(F) && FR.canSign(F, FR.tagAsk(p, F))) FR.resignOne(F, id, 'tag')
    else FR.resignOne(F, id, false)
  }
}
function freeAgency(F) {
  FR.openFA(F)
  if (strong && !has('nofa')) {
    // every man who'd start for him, the best fits first, at the ask (a star a little over it), while the room lasts
    const V = FR.teamView(F)
    const list = [...F.fa].filter(p => !p.fl && p.ag <= 30 && p.o >= 78).map(p => ({ p, fit: FR.fitOf(F, p, V) })).filter(e => e.fit.k !== 'depth').sort((a, b) => b.fit.v - a.fit.v)
    const took = new Set()
    for (const { p } of list) {
      const g = FR.groupOf(p)
      if (took.has(g)) continue
      const o = { $: FR.offerOf(p, p.o >= 85 ? 'OVER' : 'ASK'), y: p.y, b: 0 }
      if (FR.setOffer(F, p.i, o)) took.add(g)
    }
  }
  while (F.fad) FR.nextFADay(F)
}
function spring(F) {
  if (!strong || has('noscout')) return
  FR.runCombine(F)
  // the visits: the flashes first, then the best of our grades the board has in its first three rounds
  const rank = FR.rankMap(F)
  const cand = F.dc.filter(x => x.b == null && !x.kc)
  const flashed = cand.filter(x => x.hb && (x.sv & 1))
  const rest = cand.filter(x => !flashed.includes(x) && (rank.get(x.i) ?? 999) <= 110).sort((a, b) => FR.viewOf(F, b).my - FR.viewOf(F, a).my)
  for (const x of [...flashed, ...rest]) { if (FR.visitsLeft(F) < 1) break; FR.interview(F, x.i) }
  // the pro days: the schools with the most men in our range
  const cols = {}
  for (const x of F.dc) if ((rank.get(x.i) ?? 999) <= 120) cols[x.col] = (cols[x.col] ?? 0) + 1
  for (const [c] of Object.entries(cols).sort((a, b) => b[1] - a[1])) { if (FR.scoutsLeft(F) < 2) break; FR.proDay(F, c) }
  const flashed2 = F.dc.filter(x => x.b == null && x.hb && (x.sv & 1) && !FR.filmDone(x))
  for (const x of flashed2) { if (FR.scoutsLeft(F) < 1) break; FR.film(F, x.i) }
  for (const x of FR.consensus(F).filter(x => !FR.filmDone(x)).slice(0, 80)) { if (FR.scoutsLeft(F) < 1) break; FR.film(F, x.i) }
}
// his pick: the scouts' grade, a little for the spot and the need; a man only we have high (a gem we found) waits
// for a later pick of ours if the board has him far below it
function strongPick(F) {
  const need = FR.needsOf(F, F.team), rank = FR.boardRank(F)
  const mine = FR.myPicks(F), next = mine[1]
  const POSV = FR.POS_V
  const gk = x => (x.p === 'ol' ? (x.s === 'LT' || x.s === 'RT' ? 'ot' : x.s === 'C' ? 'c' : 'og') : FR.groupOf(x))
  const sc = F.dc.filter(x => x.b == null || !x.od).map(x => { const v = FR.viewOf(F, x); return { x, v, s: v.my + (need[FR.groupOf(x)] ?? 0) * 0.8 + (POSV[gk(x)] ?? 0) * 0.3 } }).sort((a, b) => b.s - a.s)
  const wait = e => next != null && e.v.sleeper && (rank.get(e.x.i) ?? 999) > next + 30
  const e = sc.find(e => !wait(e)) ?? sc[0]
  return e ? FR.userPick(F, e.x.i) : null
}
function draft(F, rec) {
  FR.openDraft(F)
  spring(F)
  FR.startNight(F)
  while (!FR.draftDone(F)) { FR.cpuPicks(F); if (!FR.draftDone(F)) (strong && !has('auto') ? strongPick(F) : FR.autoPick(F)) }
  for (const p of F.dr.picks) rec.picks.push({ y: F.year + 1, s: p.s, at: p.at, pk: p.pk, bz: p.bz, pid: p.pid, tag: p.tag, me: p.s === F.team ? 1 : 0, ...(p.my != null && { my: p.my }), hb: F.teams[p.s].r.find(m => m.i === p.pid)?.hb ?? 0 })
  FR.closeDraft(F)
}

// ── One franchise ────────────────────────────────────────────────────────────
function runOne(team, seed) {
  const builds = BASE === 'builds6' ? ['qb', 'wr', 'dl', 'db', 'ol', 'lb'].map((pos, k) => best3(`${seed}-b${k}`, pos))
    : BASE === 'builds' ? [spunBuild(`${seed}-b1`, 'qb'), spunBuild(`${seed}-b2`, 'wr')] : []
  const coach = (strong && !has('kept')) || has('coach') ? spunCoach(seed, team) : FR.keptCoach(team, 2026)
  const F = FR.createFranchise({ seed, team, owner: 'G', builds, coach })
  momR = rngOf(`${seed}-mom`)
  const rec = { team, seed, how: HOW, coach: coach.r, builds: builds.map(b => b.ovr), years: [], picks: [], later: [] }
  for (let y = 0; y < N; y++) {
    playSeason(F)
    const R = FR.records(F), S = FR.SHORTS
    const st = S.map(s => FR.strength(F, s).ovr)
    const myOvr = FR.strength(F, F.team).ovr
    rec.years.push({
      y: F.year, w: R[F.team].w, fin: FR.finishOf(F, F.team), champ: F.po.champ === F.team ? 1 : 0,
      ovr: myOvr, rank: 1 + st.filter(v => v > myOvr).length, lgOvr: avg(st), lgW: avg(S.filter(s => s !== F.team).map(s => R[s].w)),
      top: Math.max(...S.filter(s => s !== F.team).map(s => R[s].w)),
      // (every league team's finish: the AI's title spread)
      champs: F.po.champ,
      age: avg(Object.values(FR.lineup(F.teams[F.team])).map(p => p.ag)),
      cap: FR.capRoom(F, F.team),
    })
    FR.closeSeason(F); FR.closeCarousel(F)
    FR.ageLeague(F)
    // the men drafted four years ago, where they are now
    const byId = new Map(S.flatMap(s => F.teams[s].r.map(p => [p.i, p])))
    for (const p of rec.picks.filter(p => p.y === F.year - 3)) { const m = byId.get(p.pid); rec.later.push({ y: p.y, at: p.at, me: p.me, o: m ? m.o : null, pk: p.pk }) }
    resign(F)
    freeAgency(F)
    tradeFor(F)
    draft(F, rec)
    FR.autoCamp(F)
    // (over the cap at the cut-down: the releases that clear the most, the way the cut-down screen asks)
    for (let k = 0; k < 12 && FR.capOver(F) > 0; k++) { const c = FR.capCuts(F, 1)[0]; if (!c) break; FR.capCut(F, c.p.i) }
    FR.newSeason(F)
  }
  rec.trades = tradeLog; tradeLog = []
  return rec
}

const t0 = performance.now()
const all = []
for (const team of TEAMS_RUN) for (let k = 0; k < SEEDS; k++) {
  const seed = `dyn-${team}-${k}`
  const r = runOne(team, seed)
  all.push(r)
  const ys = r.years
  console.log(`${HOW} ${team} ${seed}: ${ys.map(y => `${y.w}${y.champ ? '*' : y.fin !== 'out' ? '+' : ''}`).join(' ')} · titles ${ys.filter(y => y.champ).length} · OVR rank ${ys.map(y => y.rank).join(',')} · ${((performance.now() - t0) / 1000).toFixed(0)}s`)
}
if (OUT) writeFileSync(OUT, JSON.stringify(all))
summary(null, all)

// ── The tables ───────────────────────────────────────────────────────────────
function summary(files, runs = null) {
  runs = runs ?? files.flatMap(f => JSON.parse(readFileSync(f, 'utf8')))
  const by = {}
  for (const r of runs) (by[r.how] ??= []).push(r)
  for (const [how, rs] of Object.entries(by)) {
    const ys = rs.flatMap(r => r.years)
    const n = rs[0].years.length
    console.log(`\n== ${how}: ${rs.length} franchises x ${n} seasons`)
    console.log(`titles ${pc(avg(ys.map(y => y.champ)))} a season (the league's average club ${pc(1 / 32)}) · playoffs ${pc(avg(ys.map(y => (y.fin !== 'out' ? 1 : 0))))} (league 43.8%) · wins ${f1(avg(ys.map(y => y.w)))} (league ${f1(avg(ys.map(y => y.lgW)))})`)
    const span = [[0, 3], [3, 6], [6, 9], [9, 12], [12, 99]]
    for (const [a, b] of span) {
      const s = rs.flatMap(r => r.years.slice(a, b))
      if (!s.length) continue
      console.log(`  years ${a + 1}-${Math.min(b, n)}: wins ${f1(avg(s.map(y => y.w)))} · playoffs ${pc(avg(s.map(y => (y.fin !== 'out' ? 1 : 0))))} · titles ${pc(avg(s.map(y => y.champ)))} · team OVR ${f1(avg(s.map(y => y.ovr)))} vs league ${f1(avg(s.map(y => y.lgOvr)))} · OVR rank ${f1(avg(s.map(y => y.rank)))} · best AI wins ${f1(avg(s.map(y => y.top)))}`)
    }
    console.log(`  finder trades a season ${f1(avg(rs.map(r => (r.trades ?? []).length)) / n)} · rookie builds ${rs[0].builds?.length ? rs.map(r => r.builds.join('/')).slice(0, 4).join(' ') : 'none'}`)
    console.log('  wins by year: ' + Array.from({ length: n }, (_, k) => f1(avg(rs.map(r => r.years[k]?.w).filter(v => v != null)))).join(' '))
    console.log('  titles by year: ' + Array.from({ length: n }, (_, k) => pc(avg(rs.map(r => r.years[k]?.champ).filter(v => v != null)))).join(' '))
    const multi = rs.map(r => r.years.filter(y => y.champ).length)
    console.log(`  titles a franchise: ${multi.join(' ')} · 3+ titles ${pc(avg(multi.map(m => (m >= 3 ? 1 : 0))))} · 5+ ${pc(avg(multi.map(m => (m >= 5 ? 1 : 0))))}`)
    // the AI's spread of titles: the most by one league club in a run
    const aiMost = rs.map(r => { const c = {}; for (const y of r.years) if (y.champs && !y.champ) c[y.champs] = (c[y.champs] ?? 0) + 1; return Math.max(0, ...Object.values(c)) })
    console.log(`  the most titles by one league club in a run: ${f1(avg(aiMost))} (max ${Math.max(...aiMost)})`)
    // the draft
    const P = rs.flatMap(r => r.picks)
    const rd = at => Math.floor(at / 32) + 1
    const row = (lab, f) => console.log(`  ${lab}: ` + [1, 2, 3, 4, 5, 6, 7].map(k => { const m = P.filter(p => rd(p.at) === k && p.me === 1), a = P.filter(p => rd(p.at) === k && p.me === 0); return `R${k} ${f(m)}/${f(a)}` }).join(' · '))
    row('true grade (pk) of picks, GM/AI', l => f1(avg(l.map(p => p.pk))))
    row('pk 84+ (good starter) GM/AI', l => pc(avg(l.map(p => (p.pk >= 84 ? 1 : 0)))))
    row('pk 90+ (star) GM/AI', l => pc(avg(l.map(p => (p.pk >= 90 ? 1 : 0)))))
    row('gems (hidden extra) GM/AI', l => pc(avg(l.map(p => (p.hb > 0 ? 1 : 0)))))
    const L = rs.flatMap(r => r.later)
    const lrow = (lab, f) => console.log(`  ${lab}: ` + [1, 2, 3, 4, 5].map(k => { const m = L.filter(p => rd(p.at) === k && p.me === 1), a = L.filter(p => rd(p.at) === k && p.me === 0); return `R${k} ${f(m)}/${f(a)}` }).join(' · '))
    lrow('OVR 4 years on (in the league), GM/AI', l => f1(avg(l.filter(p => p.o != null).map(p => p.o))))
    lrow('85+ 4 years on, GM/AI', l => pc(avg(l.map(p => (p.o != null && p.o >= 85 ? 1 : 0)))))
    const myPk = P.filter(p => p.me), mePer = myPk.length / rs.length / n
    const mine = P.filter(p => p.me && p.my != null)
    console.log(`  his scouts' grade against the truth: off by ${f1(avg(mine.map(p => Math.abs(p.my - p.pk))))} on average · tagged GEM ${pc(avg(P.filter(p => p.me).map(p => (p.tag === 'G' ? 1 : 0))))} / BUST ${pc(avg(P.filter(p => p.me).map(p => (p.tag === 'B' ? 1 : 0))))} of his picks (the league's ${pc(avg(P.filter(p => !p.me).map(p => (p.tag === 'G' ? 1 : 0))))} / ${pc(avg(P.filter(p => !p.me).map(p => (p.tag === 'B' ? 1 : 0))))})`)
    console.log(`  picks a draft ${f1(mePer)} · his 90+ ceilings a draft ${f1(myPk.filter(p => p.pk >= 90).length / rs.length / n)} (a league club's ${f1(P.filter(p => !p.me && p.pk >= 90).length / rs.length / n / 31)})`)
  }
}
