// THE LEAGUE'S OWN HISTORY, season by season, for a Career that starts in another era ('60s' / '90s', lib/era.js).
// What really happened around him as the years pass: the rules that changed and when, the clubs the league added,
// moved and renamed, the commissioners, the cap of the day, the legends who arrived and the ones who played their last
// season, the season marks that fell, and each season's champion and MVP: the real ones, unless his own career says
// otherwise (he won it, he beat them, or the ballot he saw named someone else). Facts only; nothing here is made up.
//
// Copy rule (owner, 12-08): plain words for the leagues and their events ("the league", "the title game", "the rival
// league"); no event marks, no famous plays' or eras' nicknames, no quoted calls. Clubs are named only through the era
// files (eraTable(...).teamOf / eraMoveLine), so the clean build's place names apply.
//
// The screens: the preseason's LEAGUE card (eraBriefing), the season feed's league notes (eraInSeason), the
// offseason recap's year in review (eraLeagueYear) and the Career tab's LEAGUE HISTORY (eraHistory). Today's careers
// and imported rosters get null from every one of them.
import { eraTable, eraData, eraNextClub, eraMoveLine, eraPlayoffFormat, leagueOf, eraRecordLog, eraRetireAge } from './era.js'

const OLD = new Set(['60s', '90s'])
const oldCareer = c => !!c && OLD.has(c.era) && (c.sport === 'nfl' || c.sport === 'bucket') && !!eraData(c.sport, c.era)
// a career's season (football: the year; basketball: the year it starts) → the file's (basketball: the year it ends)
const fileYear = (c, season) => season + (c.sport === 'bucket' ? 1 : 0)
export const eraYearLabel = (c, y) => (c.sport === 'bucket' ? `${y - 1}-${String(y % 100).padStart(2, '0')}` : String(y))
const listText = a => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] ?? '')
const num = v => (typeof v === 'number' ? (Number.isInteger(v) ? v.toLocaleString('en-US') : String(v)) : String(v))

// ── what changed, and when ───────────────────────────────────────────────────
// [season (football: the year; basketball: the year the season ends), 'pre' (in force from the start: the preseason
// card), a fraction of the way through the season it happened at or, 1 and up, the game it came after (the feed and the
// year in review), the line]
const EVENTS = {
  nfl: [
    [1966, 'pre', 'Atlanta joins the older league and Miami the younger one: 24 clubs between them.'],
    [1966, 'pre', 'The two pro football leagues agree to merge. Their champions meet in a world championship game after this season, one common draft starts next year, and they play as one league from 1970.'],
    [1967, 'pre', 'The first common draft: both leagues pick off one board.'],
    [1967, 'pre', 'Each conference splits into two divisions of four, and the playoffs add a round.'],
    [1969, 'pre', 'The last season of two leagues. Next year they play as one.'],
    [1970, 'pre', 'One league of 26 clubs in two conferences of 13. Baltimore, Cleveland and Pittsburgh cross over to join the ten clubs from the younger league.'],
    [1970, 'pre', 'A weekly game goes out in prime time on Monday nights, on network television.'],
    [1972, 'pre', 'The hash marks move in to line up with the goal posts, 18 feet, 6 inches apart: more room to the wide side.'],
    [1974, 'pre', 'Sudden-death overtime comes to the regular season: one 15-minute period, and a tie only if nobody scores.'],
    [1974, 'pre', 'The goal posts move from the goal line to the end line. Kickoffs move back to the 35, and a missed field goal from beyond the 20 comes back to the line of scrimmage.'],
    [1977, 'pre', 'The head slap is outlawed.'],
    [1978, 'pre', 'Sixteen games, and a second wild card in each conference.'],
    [1978, 'pre', 'Defenders can make contact with a receiver only in the first five yards. Blockers may extend their arms and open their hands in pass protection.'],
    [1982, 2, 'The players strike after the second week. It lasts 57 days: nine games are played, and sixteen clubs go into an eight-a-conference playoff tournament.'],
    [1986, 'pre', 'Instant replay comes in: an official in the booth can review a play.'],
    [1987, 2, 'The players strike after the second week. One weekend is cancelled and three are played with replacement players: 15 games.'],
    [1989, 0.6, 'Pete Rozelle retires after three decades as commissioner. Paul Tagliabue succeeds him.'],
    [1990, 'pre', 'A third wild card in each conference: twelve clubs make the playoffs. Every club gets a bye week.'],
    [1992, 'pre', 'Instant replay is voted out.'],
    [1993, 'pre', 'Free agency arrives: a veteran whose contract is up can sign with any club.'],
    [1994, 'pre', 'A salary cap, at $34.6 million a club.'],
    [1994, 'pre', 'The two-point conversion: after a touchdown, a play from the 2-yard line for two. Kickoffs move back to the 30.'],
    [1995, 'pre', 'Carolina and Jacksonville join, stocked through an expansion draft. Los Angeles loses both its clubs: one moves to St. Louis, the other goes back to Oakland.'],
    [1996, 'pre', 'Cleveland keeps its club\'s name, colors and records for a new club to come.'],
    [1999, 'pre', 'Instant replay returns, with a coach\'s challenge.'],
    [2002, 'pre', 'The league realigns into eight divisions of four.'],
    [2004, 'pre', 'Officials are told to call illegal contact downfield to the letter: five yards and an automatic first down.'],
    [2006, 'pre', 'Paul Tagliabue retires. Roger Goodell is the new commissioner.'],
    [2010, 'pre', 'Playoff overtime changes: a field goal on the first possession no longer ends it.'],
    [2011, 'pre', 'A lockout through the spring and summer ends in a ten-year labor deal: a rookie wage scale, and fewer padded practices. Kickoffs move up to the 35.'],
    [2012, 'pre', 'The playoff overtime rule now covers every game.'],
    [2015, 'pre', 'The extra point is snapped from the 15: a 33-yard kick. The defense can return a blocked try or a turnover for two points.'],
    [2016, 'pre', 'A touchback on a kickoff comes out to the 25.'],
    [2017, 'pre', 'Regular-season overtime is cut to ten minutes.'],
    [2018, 'pre', 'The catch rule is rewritten, and lowering the helmet to start contact is a foul.'],
    [2019, 'pre', 'Pass interference, called or not, can be challenged.'],
  ],
  bucket: [
    [1968, 'pre', 'An 82-game schedule.'],
    [1968, 'pre', 'A rival league starts play this season, with eleven clubs.'],
    [1969, 'pre', 'A most valuable player of the finals will be named for the first time.'],
    [1971, 'pre', 'The league splits into two conferences of two divisions each.'],
    [1974, 'pre', 'Steals and blocked shots are counted for the first time.'],
    [1976, 'pre', 'Walter Kennedy retires. Lawrence O\'Brien is the new commissioner.'],
    [1977, 'pre', 'The merger: four clubs from the rival league come in, 22 in all. A dispersal draft sends out the players of the clubs that folded.'],
    [1980, 'pre', 'The three-point line: 23 feet, 9 inches at the top of the key, 22 feet in the corners.'],
    [1984, 0.4, 'David Stern succeeds Lawrence O\'Brien as commissioner.'],
    [1984, 0.55, 'All-Star weekend adds a slam dunk contest.'],
    [1985, 'pre', 'A salary cap, at $3.6 million a club. A club may go over it to keep its own players.'],
    [1986, 'pre', 'The first draft lottery: the seven clubs that missed the playoffs drew for the top picks.'],
    [1986, 0.55, 'All-Star weekend adds a three-point shootout.'],
    [1989, 'pre', 'Unrestricted free agency: a veteran whose contract is up can sign with any club.'],
    [1996, 'pre', 'Toronto and Vancouver join, stocked through an expansion draft: 29 clubs in all.'],
    [1996, 'pre', 'A rookie salary scale: a first-round pick\'s deal is set by where he went.'],
    [1997, 0.55, 'The league turns fifty and names the 50 greatest players in its history.'],
    [1999, 'pre', 'A lockout wipes out the first three months: 50 games, no All-Star Game.'],
    [2002, 'pre', 'Zone defenses are legal. A defender can\'t stand in the lane for more than three seconds without guarding a man.'],
    [2005, 'pre', 'Hand-checking is out: no hand on a ball-handler out on the floor. The league goes to six divisions of five.'],
    [2006, 'pre', 'A dress code for players to and from games. From the next draft, a player must be 19 and a year out of high school.'],
    [2012, 'pre', 'A lockout cuts the season to 66 games, starting on Christmas Day.'],
    [2014, 0.4, 'Adam Silver succeeds David Stern as commissioner.'],
    [2018, 'pre', 'Two-way contracts: a club can carry two players between its roster and its minor-league affiliate.'],
    [2020, 0.8, 'The season stops on March 11. It finishes in the summer, 22 clubs at a single site in Florida.'],
  ],
}
// the league's commissioner at the start of a season (the changes mid-season are in EVENTS)
const BOSS = {
  nfl: y => (y <= 1989 ? 'Pete Rozelle' : y <= 2005 ? 'Paul Tagliabue' : 'Roger Goodell'),
  bucket: y => (y <= 1975 ? 'Walter Kennedy' : y <= 1984 ? 'Lawrence O\'Brien' : y <= 2014 ? 'David Stern' : 'Adam Silver'),
}
// the salary cap a club ($M; football: the year; basketball: the year the season ends). 0: no cap that year (2010)
const CAP = {
  nfl: { 1994: 34.6, 1995: 37.1, 1996: 40.753, 1997: 41.454, 1998: 52.388, 1999: 57.288, 2000: 62.172, 2001: 67.405, 2002: 71.101, 2003: 75.007, 2004: 80.582, 2005: 85.5, 2006: 102, 2007: 109, 2008: 116, 2009: 123, 2010: 0, 2011: 120.375, 2012: 120.6, 2013: 123, 2014: 133, 2015: 143.28, 2016: 155.27, 2017: 167, 2018: 177.2, 2019: 188.2 },
  bucket: { 1985: 3.6, 1986: 4.233, 1987: 4.945, 1988: 6.164, 1989: 7.232, 1990: 9.802, 1996: 23, 1997: 24.363, 1998: 26.9, 1999: 30, 2000: 34, 2001: 35.5, 2002: 42.5, 2003: 40.271, 2004: 43.84, 2005: 43.87, 2006: 49.5, 2007: 53.135, 2008: 55.63, 2009: 58.68, 2010: 57.7, 2011: 58.044, 2012: 58.044, 2013: 58.044, 2014: 58.679, 2015: 63.065, 2016: 70, 2017: 94.143, 2018: 99.093, 2019: 101.869, 2020: 109.14 },
}
// (a new club that came in by merger, not an expansion draft)
const MERGED = { nfl: new Set(), bucket: new Set([1977]) }

// ── the season marks as they fell (lib/era.js eraRecordLog) ──────────────────
// [the mark's id, what he did, the career's stat it is checked against: [his groups, his stat key]]
const MARKS = [
  // (football's; basketball's last)
  ['passyds', v => `throws for ${num(v)} yards, a season record`, [['qb'], 'passYds']],
  ['passtd', v => `throws ${v} touchdown passes, a season record`, [['qb'], 'tds']],
  ['rating', v => `posts a ${v} passer rating, a season record`, null],
  ['qbrush', v => `runs for ${num(v)} yards, the most ever by a quarterback`, [['qb'], 'rushYds']],
  ['rushyds', v => `runs for ${num(v)} yards, a season record`, [['rb'], 'rushYds']],
  ['scrim', v => `gains ${num(v)} yards from scrimmage, a season record`, null],
  ['tottd', v => `scores ${v} touchdowns, a season record`, null],
  ['rushtd', v => `runs for ${v} touchdowns, a season record`, [['rb'], 'rushTDs']],
  ['recs', v => `makes ${v} catches, a season record`, [['wr', 'te'], 'recs']],
  ['recyds', v => `has ${num(v)} receiving yards, a season record`, [['wr', 'te'], 'recYds']],
  ['rectd', v => `catches ${v} touchdown passes, a season record`, [['wr', 'te'], 'tds']],
  ['sacks', v => `makes ${v} sacks, a season record`, [['dl', 'lb'], 'sacks']],
  ['dtsacks', v => `makes ${v} sacks, the most ever by an interior lineman`, null],
  ['kfg', v => `kicks ${v} field goals, a season record`, [['k'], 'fgm']],
  ['g-rush', v => `runs for ${v} yards in one game, a record`, null],
  ['g-rec', v => `has ${v} receiving yards in one game, a record`, null],
  ['g-kfg', v => `kicks ${v} field goals in one game, a record`, null],
  ['g-klong', v => `kicks a ${v}-yard field goal, the longest ever`, [['k'], 'long']],
  ['apg', v => `averages ${v} assists a game, a season record`, [['guard', 'big'], 'apg']],
]

// ── each man's first and last season in the file ─────────────────────────────
const SPANS = new WeakMap()
function spans(D, sport) {
  if (SPANS.has(D)) return SPANS.get(D)
  const ageAt = sport === 'bucket' ? 5 : 6, first = new Map(), last = new Map()
  for (let y = D.first; y <= D.last; y++) for (const row of D.seasons[y] ?? []) {
    const i = row[0]
    if (!first.has(i)) first.set(i, { y, team: row[1] })
    last.set(i, { y, team: row[1], age: row[ageAt] })
  }
  // (a Hall of Famer who was a great player, not one who went in as a coach: his best season in the file's top 15%)
  const peaks = [...D.peak.values()].sort((a, b) => a - b), bar = peaks[Math.floor(peaks.length * 0.85)] ?? 0
  const out = { first, last, great: i => !!D.players[i]?.hof && (D.peak.get(i) ?? 0) >= bar }
  SPANS.set(D, out)
  return out
}
const tableAt = (c, y) => { const D = eraData(c.sport, c.era); return D && y >= D.first && y <= D.last ? eraTable(c.sport, c.era, y) : null }
const clubName = (T, short) => (T?.teams.find(t => t.short === short)?.name ?? null)
const shortOf = (T, name) => (T?.teams.find(t => t.name === name || t.short === name)?.short ?? null)

// the clubs that came, went and changed their names going into season y
function clubLines(c, y) {
  const D = eraData(c.sport, c.era), T = tableAt(c, y), P = tableAt(c, y - 1)
  if (!T || !P || y <= D.first) return []
  const out = [], heirs = new Set()
  for (const t of P.teams) { const nx = eraNextClub(P, t.short); heirs.add(nx.short); if (nx.moved) out.push(eraMoveLine(nx.moved)) }
  const fresh0 = T.teams.filter(t => !heirs.has(t.short)), fresh = fresh0.map(t => `the ${t.name}`)
  if (fresh.length) {
    const who = listText(fresh)
    // (the two-league seasons: which of the two they joined, and the clubs between them: Cincinnati went into the younger one in 1968)
    const lgs = [...new Set(fresh0.map(t => leagueOf(T, t.short)))], two = lgs[0] != null
    const into = two && lgs.length === 1 ? `the ${lgs[0] === 'AFL' ? 'younger' : 'older'} league` : 'the league'
    // (no verb after the clubs' names: "the Charlotte Bobcats join" reads "Charlotte join" where clubs go by their cities)
    out.unshift(`New in ${into} this season${MERGED[c.sport].has(y) ? '' : ', stocked through an expansion draft'}: ${who}. ${T.teams.length} clubs ${two ? 'between the two' : 'in all'}.`)
  }
  return out
}
// the greats who arrive in season y (in the Hall of Fame now), as rookies
function arrivals(c, y, T) {
  const D = eraData(c.sport, c.era), sp = spans(D, c.sport), draftY = c.sport === 'bucket' ? y - 1 : y
  if (y <= D.first) return []
  const out = []
  for (const [i, f] of sp.first) {
    const p = D.players[i]
    if (f.y !== y || !sp.great(i) || p.d?.[0] !== draftY) continue
    const name = D.nameIn(i, y), club = clubName(T, f.team)
    if (!club || name === c.name) continue
    // (the file keeps a man's last club of the season: a rookie dealt in his first year (Billups, drafted by Boston in
    // 1997, a Raptor by February) or before it (Bryant, drafted by Charlotte) is told by both)
    const drafted = p.d?.[2] && p.d[2] !== f.team ? clubName(T, p.d[2]) : null
    out.push({ name, club, drafted, peak: D.peak.get(i) ?? 0 })
  }
  return out.sort((a, b) => b.peak - a.peak).slice(0, 3).map(x => (x.drafted ? `${x.name} begins his career: drafted by the ${x.drafted}, he finishes his rookie year with the ${x.club}.` : `${x.name} begins his career with the ${x.club}.`))
}
// the greats whose last season was y (not the file's last: it can't say who played on)
function farewells(c, y) {
  const D = eraData(c.sport, c.era), sp = spans(D, c.sport)
  if (y >= D.last) return []
  const out = []
  for (const [i, l] of sp.last) {
    if (l.y !== y || !sp.great(i)) continue
    const name = D.nameIn(i, y)
    if (name === c.name) continue
    out.push({ name, age: eraRetireAge(D, i, l.y, l.age), peak: D.peak.get(i) ?? 0 })
  }
  return out.sort((a, b) => b.peak - a.peak).slice(0, 4).map(x => (x.age >= 30 ? `${x.name} retires at ${x.age}.` : `${x.name} has played his last season in the league.`))
}

// ── the preseason: the league going into the season ──────────────────────────
// { y, label, mast: ['24 CLUBS', '14 GAMES', ...], items: [text] } for the season he's about to play
export function eraBriefing(c, season = c?.season) {
  if (!oldCareer(c)) return null
  const y = fileYear(c, season), T = tableAt(c, y)
  if (!T) return null
  const games = T.era.format?.games ?? null, cap = CAP[c.sport][y]
  const mast = [`${T.teams.length} CLUBS`, games ? `${games} GAMES` : null, cap ? `CAP $${Math.round(cap * 10) / 10}M` : cap === 0 ? 'NO CAP THIS YEAR' : null, `COMMISSIONER ${BOSS[c.sport](y).toUpperCase()}`].filter(Boolean)
  const news = [...clubLines(c, y), ...EVENTS[c.sport].filter(e => e[0] === y && e[1] === 'pre').map(e => e[2])], rookies = arrivals(c, y, T)
  return { y, label: eraYearLabel(c, y), mast, items: [...news, ...rookies], news, rookies }
}

// ── the season: what happened in the league while he played ─────────────────
// feed notes ({ k, note, noteKind }) for the events of this season that have happened by game k of total
export function eraInSeason(c, k, total) {
  if (!oldCareer(c) || !(total > 0)) return []
  const y = fileYear(c, c.season)
  return EVENTS[c.sport].filter(e => e[0] === y && typeof e[1] === 'number').map(e => ({ k: e[1] >= 1 ? e[1] : Math.max(1, Math.round(e[1] * total)), note: e[2], noteKind: 'AROUND THE LEAGUE', league: true })).filter(e => e.k <= k)
}

// ── a season he played, in the league's book ─────────────────────────────────
// The champion and the MVP are the real ones unless his season says otherwise; null where it can't be known (his club
// won it in real life but not in his, the champion was a club he beat, or one that lost to the club that beat him in
// the last round of his side of the bracket).
function champOf(c, s, T, H) {
  if (s.champion) return { short: s.team, name: s.teamName ?? clubName(T, s.team), me: true }
  const rounds = s.rounds ?? [], opps = rounds.map(r => shortOf(T, r.opponent))
  if (s.sb && !s.sb.won) { const o = opps[opps.length - 1]; return o ? { short: o, name: clubName(T, o), beatMe: true } : null }
  const real = H?.champ
  if (!real || !clubName(T, real)) return null
  if (real === s.team || T.era.data.frOf?.[real] && T.era.data.frOf[real] === T.era.data.frOf?.[s.team]) return null
  if (rounds.some((r, i) => r.won && opps[i] === real)) return null
  const lost = rounds.findIndex(r => !r.won)
  if (lost >= 0) {
    const fmt = eraPlayoffFormat(T, s.team), z = opps[lost]
    const sideFinal = fmt.rest.length ? fmt.names[fmt.R - 1] : null
    if (sideFinal && rounds[lost].name === sideFinal && fmt.pool.includes(real) && z !== real) return null
  }
  return { short: real, name: clubName(T, real) }
}
const ballotTop = v => { const rows = Array.isArray(v) ? v : v?.rows; if (!rows?.length) return null; const top = rows.filter(x => x.pts != null && x.pts === rows[0].pts); return (top.length ? top : [rows[0]]).map(x => x.name) }
const isMvp = s => !!s.award && /\bMVP\b/.test(String(s.awardName ?? s.award))
const on = (D, y, name, team) => { const sp = D.seasons[y] ?? []; return sp.some(r => r[1] === team && D.nameIn(r[0], y) === name) }

// { y, label, champ: { name, me } | null, mvp: [{ name, lg?, me? }], fmvp, scoring, marks: [text], farewells: [text],
//   events: [text] } for one of his booked seasons (s: c.seasons[i])
export function eraLeagueYear(c, s) {
  if (!oldCareer(c) || !s) return null
  const y = fileYear(c, s.season), T = tableAt(c, y)
  if (!T) return null
  const D = T.era.data, H = D.honors?.[y] ?? {}, nm = i => (i == null || i < 0 ? null : D.nameIn(i, y))
  const champ0 = champOf(c, s, T, H), champ = champ0 ? { ...champ0, logo: T.logo(champ0.short) } : null   // (that season's mark: a lettermark unless the club is still today's)
  // the MVP: in his league, his own ballot's winner (what the screens showed him), else the real one; the other league's
  // (1966-69) the real one
  const two = !!H.aflChamp, myLg = two ? leagueOf(T, s.team) : null
  const mine = isMvp(s) ? [c.name] : ballotTop(s.race?.MVP)
  const realMine = two && myLg === 'AFL' ? nm(H.aflMvp) : nm(H.mvp)
  const mvp = [{ names: mine ?? (realMine ? [realMine] : []), lg: myLg, me: isMvp(s) }]
  // (the other league's by the file's own name for it: the clubs' leagues that season; 'AFL' below is the file's key)
  if (two) { const other = myLg === 'AFL' ? nm(H.mvp) : nm(H.aflMvp), lg = [...new Set(T.teams.map(t => leagueOf(T, t.short)))].find(x => x && x !== myLg); if (other && lg) mvp.push({ names: [other], lg }) }
  // the title game's (the finals') MVP: his, or the real one when the real champion is the champion
  const fmvpReal = nm(c.sport === 'bucket' ? H.finalsMvp : H.sbMvp)
  const fmvp = s.fmvp ? { name: c.name, me: true } : champ && !champ.me && champ.short === H.champ && fmvpReal && on(D, y, fmvpReal, H.champ) ? { name: fmvpReal } : null   // (only a man on the champion's roster)
  // basketball's scoring title
  const scoring = c.sport === 'bucket' ? (s.scoring ? { name: c.name, me: true } : nm(H.scoring) ? { name: nm(H.scoring) } : null) : null
  // the marks that fell that year (not one of his ballot's men's: the ballot showed that man's own line; not a man at his
  // spot on his own club: that job was his; second to his own mark when he'd already gone past it)
  const LOG = eraRecordLog(), ballot = new Set(Object.values(s.race ?? {}).flatMap(v => (Array.isArray(v) ? v : v?.rows ?? []).map(x => x.name)))
  const seen = new Set(), marks = []
  for (const [id, say, vs] of MARKS.filter(m => (m[0] === 'apg') === (c.sport === 'bucket'))) {
    const hit = (LOG[id] ?? []).find(e => e.length === 3 && e[0] === y)
    if (!hit) continue
    const [, v, who] = hit
    if (seen.has(who) || ballot.has(who) || on(D, y, who, s.team)) continue
    seen.add(who)
    let line = `${who} ${say(v)}`
    if (vs && vs[0].includes(c.pos)) {
      const best = (c.seasons ?? []).filter(x => x.season <= s.season && typeof x.stats?.[vs[1]] === 'number').sort((a, b) => b.stats[vs[1]] - a.stats[vs[1]])[0]
      if (best && best.stats[vs[1]] >= v) line = `${who} ${say(v).replace(/, (?:a season record|a record|the most ever.*|the longest ever)$/, '')}: only ${c.name}'s ${num(best.stats[vs[1]])} in ${eraYearLabel(c, fileYear(c, best.season))} is more`
    }
    marks.push(`${line}.`)
  }
  const events = EVENTS[c.sport].filter(e => e[0] === y && typeof e[1] === 'number').map(e => e[2])
  return { y, label: eraYearLabel(c, y), champ, mvp, fmvp, scoring, marks, farewells: farewells(c, y), events, leaders: leadersOf(c, s, T, y) }
}

// ── the league leaders that season, with him among them ──────────────────────
// The real leaders in the number his position is judged on (scoring for basketball; passing, rushing or receiving
// yards for football), from the file's own lines, and his booked line ranked among them where it falls (he played
// that season; the men below him are moved down one). Basketball by points a game among the men who played enough
// games for the title (58 of 82 on that season's schedule, as the scoring title is judged); football by the season's
// totals. null for a position the file keeps no line for (the line, the defense, the kicker).
const LEAD = {
  bucket: { k: 2, mine: 'ppg', title: 'SCORING', unit: 'PPG', dec: true },
  qb: { k: 2, mine: 'passYds', title: 'PASSING YARDS', unit: 'YDS' },
  rb: { k: 5, mine: 'rushYds', title: 'RUSHING YARDS', unit: 'YDS' },
  wr: { k: 8, mine: 'recYds', title: 'RECEIVING YARDS', unit: 'YDS' },
  te: { k: 8, mine: 'recYds', title: 'RECEIVING YARDS', unit: 'YDS' },
}
// (basketball to 1968-69: the scoring title went to the man with the most points, not the best average: Dave Bing's
// 2,142 in 1967-68 over Oscar Robertson's 29.2 a game in 65. Those seasons rank by points, games beside the average)
const MOST_POINTS_TO = 1969
function leadersOf(c, s, T, y, top = 5) {
  const L00 = LEAD[c.sport === 'bucket' ? 'bucket' : c.pos], D = T.era.data, lines = D.lines?.[y]
  if (!L00 || !lines) return null
  const tot = c.sport === 'bucket' && y <= MOST_POINTS_TO
  const L0 = tot ? { ...L00, title: 'SCORING, MOST POINTS', unit: '' } : L00
  const G = T.era.format?.games ?? (c.sport === 'bucket' ? 82 : 14), minG = c.sport === 'bucket' && !tot ? Math.ceil(58 * G / 82) : 0
  const teamOf = new Map((D.seasons[y] ?? []).map(r => [r[0], r[1]]))
  // (1966-69: his own league's leaders; a quarterback's own club's real passer was the job he had)
  const lg = leagueOf(T, s.team), inLg = i => !lg || leagueOf(T, teamOf.get(i)) === lg
  const ownQb = i => c.pos === 'qb' && teamOf.get(i) === s.team
  const rows = Object.entries(lines).filter(([i, l]) => (l?.[0] ?? 0) >= minG && typeof l[L0.k] === 'number' && l[L0.k] > 0 && inLg(Number(i)) && !ownQb(Number(i)))
    .map(([i, l]) => ({ name: D.nameIn(Number(i), y), team: teamOf.get(Number(i)) ?? null, v: l[L0.k], gp: l[0] ?? 0 }))
    .map(x => (tot ? { ...x, by: x.v * x.gp } : { ...x, by: x.v }))
    .sort((a, b) => b.by - a.by)
  const v = s.stats?.[L0.mine], gp = c.sport === 'bucket' ? s.stats?.gp ?? 0 : 99
  if (!rows.length) return null
  const fmt = x => (L0.dec ? (Math.round(x * 10) / 10).toFixed(1) : Math.round(x).toLocaleString('en-US'))
  const said = (x, g) => (tot ? `${fmt(x)} PPG, ${g} G` : fmt(x))
  const code = t => (t ? T.teamOf(t)?.code ?? t : null)
  const out = rows.map(x => ({ name: x.name, team: code(x.team), val: said(x.v, x.gp), v: x.by }))
  let me = null
  if (typeof v === 'number' && v > 0 && gp >= minG) {
    const by = tot ? (s.stats?.pts ?? v * gp) : v
    const at = out.findIndex(x => x.v < by), rank = at < 0 ? out.length + 1 : at + 1
    me = { name: c.name, team: code(s.team), val: said(v, gp), rank, me: true }
    out.splice(rank - 1, 0, me)
  }
  const ranked = out.map((x, i) => ({ rank: i + 1, name: x.name, team: x.team, val: x.val, ...(x.me ? { me: true } : {}) }))
  const shown = ranked.slice(0, top)
  if (me && me.rank > top) shown.push(ranked[me.rank - 1])
  return { title: L0.title, unit: L0.unit, rows: shown }
}

// ── the Career tab: every season he lived through, the league's and his ──────
// [{ s, y, label, brief (eraBriefing's items), year (eraLeagueYear) }], his first season first
export function eraHistory(c) {
  if (!oldCareer(c)) return null
  return (c.seasons ?? []).map(s => { const b = eraBriefing(c, s.season); return { s, y: fileYear(c, s.season), label: eraYearLabel(c, fileYear(c, s.season)), mast: b?.mast ?? [], brief: [...(b?.news ?? []), ...(b?.rookies ?? []).slice(0, 2)], year: eraLeagueYear(c, s) } })   // (the history keeps it short: two of the rookies, two of the farewells)
}
export const hasEraTimeline = oldCareer
