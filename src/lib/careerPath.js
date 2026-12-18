// CAREER'S PATH (owner, 2026-12-15): the career as his road, not a league sim with him in it. Two zoom levels, both
// pure builders the hub draws (components/app/CareerPath.jsx):
//   seasonPath(c)    this season: one stop per game (basketball's 82 and baseball's 162 in stops of a few games), the
//                    week off, the deadline, the breaks, then the playoff rounds; each played stop with his result and
//                    his stars (lib/careerGrade.js), the next one his, the rest locked
//   careerRoad(c)    the whole career: a stop per season from college (or his rookie year) to the retirement line, in
//                    chapters, with the legacy tiers as gates, the milestones he's chasing as flags and the Hall of
//                    Fame at the top
// Read-only: nothing here changes a save, a sim, a rating or an award.
import { sportOf, weekOfGame, deadlineGame, canDeadlineTrade, byeNow, breakNow, januaryNow, januaryOffers, legacyOf, legacyTiers, HOF_LEGACY, careerRecordsFor, careerTotals, retireAge, maxSeasons, clubCode, seasonRecord } from './career.js'
import { allStarGame, aswOpen, invitesFor } from './allStarBreak.js'
import { eraSkipped } from './era.js'   // (the 1998-99 lockout: no All-Star weekend)
import { gameNorm, gameStars, readLog } from './careerGrade.js'

const pad2 = n => String(n).padStart(2, '0')
// the size of a stop: football's and soccer's single games; basketball's 82 in fives, baseball's 162 in tens
export const pathBlock = total => (total > 45 ? Math.max(2, Math.round(total / 17)) : 1)
// a round's short name on its badge
const ROUND_SHORT = { 'Wild Card': 'WC', Divisional: 'DIV', 'Conference Championship': 'CONF', 'Super Bowl': 'SB', 'First Round': 'R1', 'Conference Semifinals': 'R2', 'Conference Finals': 'CF', 'NBA Finals': 'FIN', 'Play-In': 'PI', Final: 'FIN', 'Semi-final': 'SF', 'Semi-finals': 'SF', 'Quarter-final': 'QF', 'Quarter-finals': 'QF', 'Round of 16': 'R16', 'Round of 32': 'R32', 'Wild Card Series': 'WC', 'Division Series': 'DS', 'Championship Series': 'CS', 'World Series': 'WS' }
export const roundShort = name => ROUND_SHORT[name] ?? String(name ?? '').split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase()
const avgStars = list => { const v = list.filter(x => x != null); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null }
const resultOf = (w, l) => (w > l ? 'W' : l > w ? 'L' : 'D')
// a round's stars: the moment in it (its score 0-1), else the result
const roundStars = x => (x?.sat ? null : x?.auto ? (x.won ? 2 : 1) : typeof x?.score === 'number' ? (x.score >= 0.75 ? 3 : x.score >= 0.5 ? 2 : x.score >= 0.25 ? 1 : 0) : x?.won ? 2 : 1)
// the club on a game's line, its code ('GB', 'GSW', 'ROM')
const oppCode = (c, S, g) => { const t = S.teams?.find(x => x.short === g?.opponent || x.name === g?.opponent); return clubCode(c, t?.short ?? g?.opponent) }

// The stops the season stops at besides its games: { at: the games played before it, kind, label, short, state }
function specialsOf(c, S, total, k, a, booked) {
  const out = []
  // (a run of games can carry him past a stop's game: it's his stop while it's still waiting on him)
  const st = (at, pending, settled) => (pending && k >= at ? 'now' : k > at || (k === at && settled) ? 'done' : 'ahead')
  // the bye week (football)
  const bye = a?.bye ?? (booked?.bye?.wk ? { wk: booked.bye.wk, done: true } : null)
  if (bye?.wk) out.push({ at: bye.wk - 1, kind: 'bye', label: `WEEK ${bye.wk}, THE BYE`, short: 'BYE', state: booked ? 'done' : st(bye.wk - 1, byeNow(c), !!bye.done) })
  if (!booked && a) {
    // the trade deadline (football and basketball): open the stop before it, settled once asked or no longer open
    const dk = deadlineGame(c)
    if (dk != null && dk < total) out.push({ at: dk, kind: 'deadline', label: 'THE TRADE DEADLINE', short: 'DEADLINE', state: st(dk, canDeadlineTrade(c), !canDeadlineTrade(c)) })
    // All-Star weekend (basketball)
    if (S.isBucket && !S.x && !eraSkipped(S, 'asg')) { const at = allStarGame(c); if (at > 0 && at < total) out.push({ at, kind: 'allstar', label: 'ALL-STAR WEEKEND', short: 'ALL-STAR', state: st(at, aswOpen(c), !aswOpen(c)) }) }
  } else if (booked && S.isBucket && !S.x && !eraSkipped(sportOf({ ...c, season: booked.season, phase: 'season' }), 'asg')) {
    const at = allStarGame({ season: booked.season, active: { base: { games: { length: total } } } })
    if (at > 0 && at < total) out.push({ at, kind: 'allstar', label: 'ALL-STAR WEEKEND', short: 'ALL-STAR', state: 'done' })
  }
  // soccer: the November international break and the January window (lib/careerSoccer.js breakAt, janAt)
  if (S.isSoccer && total >= 20) {
    const bk = a?.brk?.k ?? Math.round(total * 12 / 38), jk = a?.jan?.k ?? Math.round(total * 21 / 38)
    const janOpen = !booked && januaryNow(c) && (januaryOffers(c).length > 0 || !!c.talks)
    out.push({ at: bk, kind: 'break', label: 'THE INTERNATIONAL BREAK', short: 'BREAK', state: booked ? 'done' : st(bk, breakNow(c) && !a?.brk?.called, !breakNow(c) || !!a?.brk?.called) })
    out.push({ at: jk, kind: 'window', label: 'THE JANUARY WINDOW', short: 'JANUARY', state: booked ? 'done' : st(jk, janOpen, !janOpen) })
  }
  // (two at the same game: the one that comes first in the week. Football's deadline is the Tuesday after Week 9, so a
  // bye in Week 9 or before comes ahead of it and a later one after it. Only the first one waiting on him is current:
  // a Week 9 bye and the deadline both sat at game 8 and both read as now, two stops lit at once)
  const ord = x => (x.kind === 'bye' ? (bye.wk <= 9 ? 0 : 2) : x.kind === 'deadline' ? 1 : x.kind === 'allstar' ? 1.5 : 1)
  out.sort((x, y) => x.at - y.at || ord(x) - ord(y))
  let lit = false
  return out.map(x => { if (x.state !== 'now') return x; if (!lit) { lit = true; return x } return { ...x, state: 'ahead' } })
}

// The last game the next press of the button plays (a sport played in runs): S.step games, or up to the All-Star
// break when basketball's Saturday night has asked for him. The button's words and the path's next stop both read it.
export function runEnd(c) {
  const S = sportOf(c), a = c?.active
  const total = a?.base?.games?.length ?? 0, k = a?.k ?? 0
  let to = Math.min(total, k + (S.step ?? 1))
  if (S.isBucket && !S.x && a && !a.asw && !a.po) {
    try { const at = allStarGame(c), inv = invitesFor(c); if ((inv.three || inv.dunk) && at > k && at < to) to = at } catch { /* (no invitation to read: the full run) */ }
  }
  return to
}

// ── This season ─────────────────────────────────────────────────────────────────────────────────────────────────────
// seasonPath(c): the season being played (c.active), or the one before it booked (pass the season: its path log)
// → { stops: [...], cur, total, k, over, none } (stops bottom to top: stop 0 is the first game)
export function seasonPath(c, booked = null) {
  const S = sportOf(c)
  const a = booked ? null : c?.active ?? null
  let total = 0, k = 0, log = null, base = []
  if (a) { base = a.base?.games ?? []; total = base.length; k = a.k ?? 0 }
  else if (booked) { log = readLog(booked.path); if (!log) return { stops: [], cur: -1, total: 0, k: 0, over: true, none: true }; total = log.length; k = total }
  else return { stops: [], cur: -1, total: 0, k: 0, over: false, none: true }
  // what the feed knows of each game: the game, the milestones and the headline it brought, the moments and the notes
  const byK = {}, moments = {}, notes = {}
  for (const e of a?.feed ?? []) {
    if (e.g) byK[e.k] = { g: e.g, hits: e.hits ?? [], headline: e.headline ?? [] }
    else if (e.chunk) (e.games ?? []).forEach((g, j) => { const kk = (e.k0 ?? 1) + j; byK[kk] = { g, hits: j === e.games.length - 1 ? e.hits ?? [] : [], headline: j === e.games.length - 1 ? e.headline ?? [] : [] } })
    else if (e.moment) { const at = Math.max(1, Math.min(total, e.k + (e.moment.inGame ? 1 : 0))); (moments[at] ??= []).push({ title: e.moment.title, kicker: e.moment.kicker ?? null, pick: e.option?.label ?? null, line: e.outcome?.line ?? null }) }
    else if (e.note && e.k > 0) (notes[Math.min(total, e.k)] ??= []).push({ kind: e.noteKind, text: e.note })
    else if (e.injuryText && e.k > 0) (notes[Math.min(total, e.k)] ??= []).push({ kind: 'INJURY', text: e.injuryText })
  }
  const norm = a ? gameNorm(c.pos, base) : null
  // the stops: games in blocks, cut where a special stop sits
  const specials = specialsOf(c, S, total, k, a, booked)
  const cuts = new Set(specials.map(x => x.at))
  // a stop is what one press of the button plays (owner's rule for the path: the button fills the stop it names):
  // basketball's and baseball's runs of S.step games. In the season being played the stops behind him are the runs as
  // they went (one a key moment or an injury cut short is its own stop), the next is the run the button names, and
  // the rest follow in the same step. A booked season, and a sport played a game at a time, is cut on the grid.
  const B = pathBlock(total) > 1 && S.step > 1 ? S.step : pathBlock(total)
  const ranges = []
  if (B > 1 && a) {
    let from = 1
    for (const e of a.feed ?? []) {
      if (!e.chunk || !e.games?.length) continue
      const k0 = Math.max(from, e.k0 ?? from), k1 = (e.k0 ?? from) + e.games.length - 1
      if (k1 < from) continue
      if (k0 > from) ranges.push([from, k0 - 1])
      ranges.push([k0, k1]); from = k1 + 1
    }
    if (from <= k) { ranges.push([from, k]); from = k + 1 }
    // (the run the button names: it stops at the All-Star break when he's invited, lib/allStarBreak.js allStarBeat)
    if (from <= total) { const to = runEnd(c); ranges.push([from, to]); from = to + 1 }
    for (; from <= total; from += B) ranges.push([from, Math.min(total, from + B - 1)])
  } else {
    for (let from = 1; from <= total;) {
      let to = Math.min(total, from + B - 1)
      for (let x = from; x < to; x++) if (cuts.has(x)) { to = x; break }
      ranges.push([from, to]); from = to + 1
    }
  }
  const stops = []
  let n = 0, prevTo = 0
  for (const [from, to] of ranges) {
    n++
    const games = []
    for (let i = from; i <= to; i++) {
      if (log) { const L = log[i - 1]; games.push({ i, res: L.r, stars: L.stars, dnp: L.stars == null }); continue }
      const f = i <= k ? byK[i] : null, g = f?.g ?? null
      const stars = g ? gameStars(g, c.pos, norm) : null
      games.push({ i, g, res: g ? (g.won ? 'W' : g.drawn ? 'D' : 'L') : null, stars, dnp: !!g && stars == null, hits: f?.hits ?? [], headline: f?.headline ?? [], next: base[i - 1] ?? null })
    }
    const done = to <= k
    const on = games.filter(x => x.res)
    const w = on.filter(x => x.res === 'W').length, l = on.filter(x => x.res === 'L').length, d = on.length - w - l
    const mo = []; for (let i = from; i <= to; i++) mo.push(...(moments[i] ?? []))
    const nt = []; for (let i = from; i <= to; i++) nt.push(...(notes[i] ?? []))
    const first = base[from - 1]
    // (football: the stop carries its week's number, so the week after the bye is 07 on the map and WEEK 7 in the words)
    const week = !S.isBucket && !S.isSoccer && !S.isBaseball && from === to && a ? weekOfGame(c, from) : null
    stops.push({
      kind: 'game', id: `g${from}`, n, label: pad2(week ?? n), from, to, state: done ? 'done' : 'ahead',
      res: done && on.length ? (to === from ? on[0].res : resultOf(w, l)) : null, rec: on.length ? (S.isSoccer || d ? `${w}–${d}–${l}` : `${w}–${l}`) : null,
      stars: done ? avgStars(games.map(x => x.stars)) : null, dnp: done && games.every(x => x.dnp),
      games, moments: mo, notes: nt, played: on.length,
      // (a single game ahead: who it's against, where)
      opp: first ? { code: oppCode(c, S, first), name: first.oppName ?? first.opponent, home: !!first.home } : null,
      week,
    })
    // (the stops off the field that fall in this run: after it, or before it when one is waiting on him now)
    for (const sp of specials.filter(x => x.at > prevTo - (prevTo === 0 ? 1 : 0) && x.at <= to)) {
      const item = { ...sp, id: `s${sp.kind}` }
      if (sp.state === 'now' && !done) stops.splice(stops.length - 1, 0, item); else stops.push(item)
    }
    prevTo = to
  }
  // the playoffs: the bracket as it goes, or the rounds still to earn (locked)
  const po = a?.po ?? null
  if (po?.rounds?.length) {
    let out = false
    po.rounds.forEach((rd, i) => {
      const x = po.line?.[i] ?? null
      const played = !!x && (x.played !== false) && x.won != null
      const state = played ? 'done' : out ? 'gone' : i === po.idx && po.stage !== 'done' ? 'now' : po.stage === 'done' ? 'gone' : 'ahead'
      stops.push({ kind: 'round', id: `r${i}`, label: rd.name, short: roundShort(rd.name), state, res: played ? (x.won ? 'W' : 'L') : null, stars: played ? roundStars(x) : null, score: played && x.mySc != null ? `${x.mySc}–${x.oppSc}` : null, series: !!rd.series, opp: rd.oppName ?? rd.opp ?? null, final: rd.name === S.final, swing: x?.swing ?? null })
      if (played && !x.won) out = true
    })
  } else if (booked?.rounds?.length) {
    booked.rounds.forEach((x, i) => stops.push({ kind: 'round', id: `r${i}`, label: x.round, short: roundShort(x.round), state: 'done', res: x.won ? 'W' : 'L', stars: x.won ? 2 : 1, score: x.mySc != null ? `${x.mySc}–${x.oppSc}` : null, series: !!x.series, opp: x.opponent ?? null, final: x.round === S.final }))
  } else if (!booked && Array.isArray(S.rounds) && S.rounds.length && !a?.final) {
    // (before the bracket: the road to the final, locked. The play-in and the byes are the bracket's to say)
    S.rounds.forEach((name, i) => stops.push({ kind: 'round', id: `r${i}`, label: name, short: roundShort(name), state: 'ahead', res: null, stars: null, score: null, final: name === S.final, locked: true }))
  }
  // where he is: a stop waiting on him (a special, a round), else the next game; the season done and nothing left: the end
  let cur = stops.findIndex(x => x.state === 'now')
  const over = !booked && k >= total
  // (the regular season done and no bracket yet: he's still on the last game; the rounds stay locked until he's in)
  if (cur < 0 && over && !po) { for (let i = stops.length - 1; i >= 0; i--) if (stops[i].kind === 'game') { cur = i; break } }
  else if (cur < 0) cur = stops.findIndex(x => x.state === 'ahead')
  if (cur >= 0 && stops[cur].state === 'ahead') stops[cur] = { ...stops[cur], state: 'now' }
  // (a block he's partway through: the games played in it so far)
  if (cur >= 0 && stops[cur].kind === 'game' && stops[cur].played && stops[cur].played < stops[cur].to - stops[cur].from + 1) stops[cur] = { ...stops[cur], partial: true }
  return { stops, cur, total, k, over, none: false, block: B }
}

// ── The career ──────────────────────────────────────────────────────────────────────────────────────────────────────
// the chapters of a career, by his age and his years in the league
export const CHAPTERS = { hs: 'HIGH SCHOOL', college: 'COLLEGE', rookie: 'ROOKIE YEARS', prime: 'PRIME', veteran: 'VETERAN', last: 'THE LAST RIDE' }
const chapterOf = (S, c, idx, age, horizon) => (age >= horizon - 1 && age >= S.declineAt(c.pos) ? 'last' : idx < 3 && age < S.declineAt(c.pos) ? 'rookie' : age < S.declineAt(c.pos) ? 'prime' : 'veteran')
// the counting number a career is measured by at his position, and the round numbers along the way
const MILE_KEY = { qb: 'passYds', rb: 'rushYds', wr: 'recYds', te: 'recYds', db: 'ints', dl: 'sacks', lb: 'tackles', k: 'points', guard: 'pts', big: 'pts', st: 'goals' }
const MILES = {
  passYds: [10000, 20000, 30000, 40000, 50000, 60000, 70000, 80000], rushYds: [2500, 5000, 7500, 10000, 12500, 15000, 17500], recYds: [2500, 5000, 7500, 10000, 12500, 15000, 17500, 20000],
  ints: [10, 25, 40, 50, 60, 75], sacks: [25, 50, 75, 100, 125, 150, 175, 200], tackles: [250, 500, 750, 1000, 1250, 1500, 1750, 2000], points: [500, 1000, 1500, 2000, 2500],
  pts: [5000, 10000, 15000, 20000, 25000, 30000, 35000, 40000], goals: [50, 100, 150, 200, 300, 400, 500, 600, 700, 800],
}
const MILE_WORD = { passYds: 'passing yards', rushYds: 'rushing yards', recYds: 'receiving yards', ints: 'interceptions', sacks: 'sacks', tackles: 'tackles', points: 'points', pts: 'points', goals: 'goals' }
// a season's number for it (basketball books averages: points a game times games)
const seasonCount = (s, key) => { const st = s?.stats ?? {}; if (st[key] != null) return st[key]; if (key === 'pts' && st.ppg != null) return Math.round(st.ppg * (st.gp ?? 0)); return 0 }
const fmtN = n => n.toLocaleString('en-US')
// a season's hardware, the biggest first: [kind, words]
export function seasonMarks(S, s) {
  const out = []
  if (s.champion) out.push(['ring', S.isSoccer ? 'League champions' : `${S.final} champions`])
  if (S.isSoccer && s.trophies?.length && !s.champion) out.push(['ring', s.trophies.join(', ')])
  if (s.wc?.champion) out.push(['ring', 'World Cup'])
  if (s.award) out.push(['award', s.awardName ?? 'MVP'])
  if (s.fmvp) out.push(['award', S.finalsAward ?? 'Finals MVP'])
  if (s.allPro) out.push(['first', S.first ?? 'All-Pro'])
  else if (s.proBowl) out.push(['honor', S.honor ?? 'Pro Bowl'])
  if (s.roy) out.push(['honor', 'Rookie of the Year'])
  if (s.records?.length) out.push(['record', s.records.length === 1 ? s.records[0] : `${s.records.length} records`])
  return out
}
// careerRoad(c) → { stops, cur, score, tier, hof, horizon } (stops bottom to top: kinds college, season, gate, retired)
export function careerRoad(c) {
  const S = sportOf(c)
  const seasons = c.seasons ?? []
  const tiers = legacyTiers(c)
  const L = legacyOf(c)
  const horizon = retireAge(c)
  const stops = []
  // high school (owner 12-18, lib/hs/recruit.js): a stop a season there, before college. Its honors are the state's and
  // the country's high school ones; none of it counts toward his legacy or his totals
  const hsMark = h => (h === 'State Player of the Year' ? ['award', h] : h === 'All-American' ? ['first', h] : ['honor', h])
  for (const [i, x] of (c.hs?.done ? c.hs.seasons ?? [] : []).entries()) {
    const honors = [...(x.honors ?? []), ...(x.k === 1 && (c.hs.honors ?? []).includes('National all-star game') ? ['National all-star game'] : [])]
    stops.push({ kind: 'college', id: `h${i}`, label: x.cls ?? (i ? 'SR' : 'JR'), school: c.hs.school ? `${c.hs.school.name} ${c.hs.school.mascot}` : 'High school', record: x.w != null ? `${x.w}–${x.l}` : null, line: [x.finish, x.line].filter(Boolean).join('. ') || null, chapter: 'hs', state: 'done', stars: null, marks: [x.champion && ['ring', 'State champions'], ...honors.map(hsMark)].filter(Boolean) })
  }
  // college (START IN COLLEGE): a stop a season there
  for (const [i, x] of (c.college?.done ? c.college.seasons ?? [] : []).entries()) {
    stops.push({ kind: 'college', id: `c${i}`, label: x.cls ?? `Y${i + 1}`, school: x.schoolName ?? x.school, record: x.record ?? null, chapter: 'college', state: 'done', stars: null, marks: [x.champion && ['ring', 'National champions'], x.heisman && ['award', S.isBucket ? 'Wooden Award' : 'Heisman Trophy'], x.allAmerica && ['first', `${x.allAmerica === 'first' ? 'First' : x.allAmerica === 'second' ? 'Second' : 'Third'}-team All-American`]].filter(Boolean) })
  }
  // the legacy after each season (the resume as it stood then)
  const cum = seasons.map((_, i) => { try { return legacyOf({ ...c, seasons: seasons.slice(0, i + 1) }).score } catch { return 0 } })
  // the round numbers crossed, season by season
  const key = MILE_KEY[c.pos], miles = MILES[key] ?? []
  let run = 0
  seasons.forEach((s, i) => {
    const was = run; run += key ? seasonCount(s, key) : 0
    const crossed = miles.filter(m => was < m && run >= m).pop()
    const met = (s.goals ?? []).filter(g => g.met).length
    stops.push({
      kind: 'season', id: `y${s.year}`, year: s.year, season: s.season, age: s.age, team: s.team, teamName: s.teamName, ovr: s.ovr, state: 'done',
      chapter: chapterOf(S, c, i, s.age, horizon), stars: s.goals?.length ? Math.min(3, met) : null, goals: s.goals?.length ?? 0, met,
      rec: S.isSoccer ? `${s.wins ?? 0}–${s.draws ?? 0}–${s.losses ?? 0}` : `${seasonRecord(s).wins}–${seasonRecord(s).losses}`,
      marks: seasonMarks(S, s), legacy: cum[i], flag: crossed ? `${fmtN(crossed)} ${MILE_WORD[key]}` : null, cb: !!(c.unretired && s.year >= c.unretired.year), s,
    })
  })
  // the season in play (or the one ahead, in the offseason), then the road to the retirement line
  const retired = c.phase === 'retired' || c.retired
  let cur = -1
  if (!retired) {
    const inSeason = c.phase === 'season' || c.phase === 'preseason'
    const age0 = inSeason ? c.age : c.age + 1, season0 = inSeason ? c.season : c.season + 1
    const a = c.active, prog = inSeason && a?.base?.games?.length ? Math.min(1, (a.k ?? 0) / a.base.games.length) : 0
    cur = stops.length
    stops.push({ kind: 'season', id: 'now', year: (c.year ?? 0) + 1 + (inSeason ? 0 : 1), season: season0, age: age0, team: c.team, teamName: c.fit?.name, ovr: c.ovr, state: 'now', chapter: chapterOf(S, c, seasons.length, age0, horizon), stars: null, marks: [], prog, upcoming: !inSeason })
    const left = Math.max(0, Math.min(horizon - age0, maxSeasons(c) - seasons.length - 1, 20))
    for (let j = 1; j <= left; j++) stops.push({ kind: 'season', id: `f${j}`, season: season0 + j, age: age0 + j, state: 'ahead', chapter: chapterOf(S, c, seasons.length + j, age0 + j, horizon), stars: null, marks: [] })
  }
  // milestones ahead: the next round number, and the career records within reach, at the season his pace gets him there
  const played = seasons.length, total = careerTotals(c)
  const have = key ? (total.stats?.[key] ?? seasons.reduce((n, s) => n + seasonCount(s, key), 0)) : 0
  const pace = played ? have / played : 0
  const ahead = stops.map((x, i) => [x, i]).filter(([x]) => x.state !== 'done' && x.kind === 'season')
  const placeAt = need => { if (!(pace > 0)) return null; const n = Math.ceil(need / pace); const hit = ahead[Math.max(0, n - 1)]; return n <= ahead.length && hit ? hit[1] : null }
  const flags = []
  if (!retired && key && pace > 0) { const next = miles.find(m => m > have); if (next) { const i = placeAt(next - have); if (i != null) flags.push({ i, label: `${fmtN(next)} ${MILE_WORD[key]}` }) } }
  if (!retired) {
    let recs = []
    try { recs = careerRecordsFor(c).filter(x => !x.broke && x.value > 0 && x.mine > 0) } catch { recs = [] }
    for (const x of recs.sort((p, q) => q.mine / q.value - p.mine / p.value).slice(0, 2)) {
      const per = played ? x.mine / played : 0
      if (!(per > 0)) continue
      const n = Math.ceil((x.value - x.mine) / per), hit = ahead[Math.max(0, n - 1)]
      if (hit && n <= ahead.length) flags.push({ i: hit[1], label: x.label.replace(/^Career /, '').replace(/^./, ch => ch.toUpperCase()), rec: true, holder: x.holder })
    }
  }
  for (const f of flags) { const x = stops[f.i]; if (x && !x.flag) stops[f.i] = { ...x, flag: f.label, flagAhead: true, flagRec: !!f.rec } }
  // the gates: each legacy tier past the first, where he went through it, or where his pace puts it
  const perSeason = played ? Math.max(4, L.score / played) : 12
  const gates = []
  for (const [min, name] of tiers.slice(1)) {
    const i = cum.findIndex(v => v >= min)
    if (i >= 0) { gates.push({ after: stops.findIndex(x => x.id === `y${seasons[i].year}`), name, at: min, passed: true }); continue }
    if (retired) { gates.push({ after: stops.length - 1, name, at: min, passed: false, short: min - L.score, out: true }); continue }
    const n = Math.ceil((min - L.score) / perSeason)
    const hit = ahead[Math.max(0, n - 1)]
    gates.push({ after: hit && n <= ahead.length ? hit[1] : stops.length - 1, name, at: min, passed: false, short: min - L.score, out: !(hit && n <= ahead.length) })
  }
  // put them in, top down so the places hold
  const withGates = [...stops]
  for (const g of [...gates].sort((x, y) => y.after - x.after || y.at - x.at)) withGates.splice(g.after + 1, 0, { kind: 'gate', id: `t${g.at}`, ...g })
  if (retired) withGates.push({ kind: 'retired', id: 'retired', age: c.age, label: `RETIRED AT ${c.age}` })
  const curAt = cur >= 0 ? withGates.findIndex(x => x.id === 'now') : -1
  const hofIn = !!c.hof?.in
  const hof = { name: S.isSoccer ? 'CLUB LEGEND' : 'HALL OF FAME', at: HOF_LEGACY, score: L.score, short: Math.max(0, HOF_LEGACY - L.score), in: hofIn, decided: !!c.hof, ballot: c.hof?.ballot ?? null, pct: Math.max(0, Math.min(100, Math.round(L.score / HOF_LEGACY * 100))) }
  return { stops: withGates, cur: curAt, score: L.score, tier: L.tier, hof, horizon, retired, tiers }
}
