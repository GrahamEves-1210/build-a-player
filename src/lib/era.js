// ERAS: a Career that starts in another time. '60s' and '90s' play the real league of the day forward, season by
// season: the real clubs, the real rosters with their ratings that year, the real draft classes, the real playoff
// formats (data/eras/*.json, loaded only when a career needs one). 'custom:<id>' is a league a player imported
// (lib/customRosters.js): one snapshot, then today's rules. Football ('nfl') and basketball ('bucket') only.
//
// HOW THE ENGINE REACHES IT. lib/career.js keeps everything sport-specific in its SPORT table and asks sportOf(c) for
// it. For an era career sportOf(c) returns eraTable(sport, era, season): the base table with that ONE season's teams,
// pool, formats and money laid over it, cached by its key ('nfl@60s@1971'). Call sites that pick a table by sport id
// take that key instead (career.js tableOf / sportKey / rosterKey), and every module-level cache keyed by sport id is
// keyed by `S.key ?? S.id`, so no era ever shares a cached result with today or with another season.
//
// THE STAT BOUNDARY (one place each way).
//   modern → era:  the table's `sim`. Every simulated season (and every re-run the director makes) goes through
//                  toEra() before anything else sees it: each game line, then the season fields re-added from them.
//                  So what is stored on the career, shown on the screens and summed into totals is in ERA units.
//   era → modern:  the table's judges (goals, proBowl, allPro, allProNear, award, seasonScore, legacyProd,
//                  scoringTitle, minGames) are the base table's, each handed toModern(line): the bars (tuned to
//                  today's 17 and 82 games and today's league) stay where they are. career.js reads a line for the
//                  award races, record chases and the legacy the same way (S.modern / S.modernTotals).
//   Other players' lines made from modern constants (lib/careerAwards.js fields) are shown through S.shown(line).
//   Money is kept in today's dollars inside the engine (contracts, market, earnings, the legacy's earnings term) and
//   turned into the year's dollars only where it is printed: eraMoney / moneyText.
import { seeded } from './rng'
import { installPlainText } from './plainText'
import { loadRoster } from './customRosters'
import { calcBucketOVR, OVR_WEIGHTS } from '../utils/bucketSimulation'
import { hoopSeasons, hoopAllNba } from './careerAwards'

// ── the data ─────────────────────────────────────────────────────────────────
// (import.meta.glob: only the files that exist are offered, each its own chunk, fetched on first use)
const FILES = import.meta.glob('../data/eras/*.json')
const fileOf = (sport, era) => `../data/eras/${sport === 'bucket' ? 'nba' : 'nfl'}-${era}.json`
const DATA = {}, LOADING = {}
const dk = (sport, era) => `${sport}@${era}`
const isCustom = era => typeof era === 'string' && era.startsWith('custom:')
const isOld = era => era === '60s' || era === '90s'
let H = null   // what lib/career.js hands over (eraSetup): its SPORT table and the few helpers a table is built with
export const eraSetup = h => { H = h }
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const r10 = x => Math.round(x * 10) / 10
const hashN = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) }
const lastName = n => { const w = String(n).replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, '').split(' '); return w[w.length - 1] }

// a file made ready: rows by season and club, names made unique (two men of one name: the lesser one carries his birth year)
function prepare(sport, era, raw) {
  const D = raw.default ?? raw
  // (peak: a man's best season by his ratings: of two men of one name, the better player keeps the plain name)
  const count = new Map(), peak = new Map(), off = sport === 'bucket' ? 6 : 7
  for (const y of Object.keys(D.seasons)) for (const row of D.seasons[y]) { count.set(row[0], (count.get(row[0]) ?? 0) + 1); const n = row.length - off, m = n > 0 ? row.slice(off).reduce((a, b) => a + (Number(b) || 0), 0) / n : 0; if (m > (peak.get(row[0]) ?? 0)) peak.set(row[0], m) }
  const byName = new Map()
  D.players.forEach((p, i) => { if (!byName.has(p.n)) byName.set(p.n, []); byName.get(p.n).push(i) })
  const names = D.players.map(p => p.n)
  void byName
  const frOf = {}, lastAs = {}
  const lastIn = {}
  for (const y of Object.keys(D.teams)) for (const t of D.teams[y]) { frOf[t.id] ??= t.fr ?? null; lastAs[t.id] = t; lastIn[t.id] = Math.max(lastIn[t.id] ?? 0, Number(y)) }
  // the name a man had in a season (the file's aka: Lew Alcindor to 1971): the same man, by his index, throughout
  const nameIn = (i, y) => { const a = D.aka?.[i] ?? D.aka?.[String(i)]; if (a) for (const [from, to, n] of a) if (y >= from && y <= to) return n; return names[i] }
  return { ...D, sport, eraId: era, names, nameIn, rowCount: count, peak, frOf, lastAs, lastIn, nameSet: null, tables: new Map(), cache: new Map() }
}
// (the checks, and a fixture: hand a file straight in)
export function registerEraData(sport, era, raw) { DATA[dk(sport, era)] = prepare(sport, era, raw); noteClubs(sport, DATA[dk(sport, era)]); return DATA[dk(sport, era)] }
// THE CLEAN BUILD'S TERM MAP (lib/appTerms.js) turns a club's name into its place, and a bare nickname into TODAY's
// place: "Warriors" is Golden State, "Colts" Indianapolis. An era's clubs are handed to it by their full names and
// their city then (globalThis.__eraClubs, read by appTerms.js teamRules), and the engine and the screens print an era
// club by its FULL name in that build (isEraClub: lib/career.js nick, AppCareer.jsx nick), so the place is the era's.
const CLUB_NAMES = new Set()
export const isEraClub = name => CLUB_NAMES.has(name)
// Two clubs of one city in a season (the Giants and the Jets, the Rams and the Raiders or the Chargers, the Lakers and
// the Clippers, the Knicks and the Nets in 1976-77) would both read "New York": the club that was there first keeps
// the city, the other takes what the clean build already uses for a second club of a city (the Clippers' "LA", the
// soccer clubs' colour: "Manchester (Red)"), or where it really played (the New York Nets on Long Island).
// Only an era's own tables name the club this way: its full name carries a word joiner (U+2060, nothing on screen)
// after the city, so the term map (lib/appTerms.js) knows it's the era's club. Today's "New York Jets" is today's
// text, whatever was loaded before it.
const SAME_CITY = {
  nfl: { 'New York Jets': 'New York (Green)', 'Los Angeles Raiders': 'Los Angeles (Black)', 'Los Angeles Chargers': 'LA' },
  nba: { 'Los Angeles Clippers': 'LA', 'New York Nets': 'Long Island' },
}
const JOIN = '\u2060'
const clubFull = (sport, city, name) => (SAME_CITY[sport === 'bucket' || sport === 'nba' ? 'nba' : 'nfl'][`${city} ${name}`] ? `${city}${JOIN} ${name}` : `${city} ${name}`)
function noteClubs(sport, D) {
  const lg = sport === 'bucket' ? 'nba' : 'nfl', G = (globalThis.__eraClubs ??= { nfl: [], nba: [] })
  for (const y of Object.keys(D.teams)) for (const t of D.teams[y]) { const full = clubFull(sport, t.city, t.name); if (CLUB_NAMES.has(full)) continue; CLUB_NAMES.add(full); const place = SAME_CITY[lg][`${t.city} ${t.name}`]; G[lg].push(place ? [`${t.city}${JOIN}`, t.name, place] : [t.city, t.name]) }
  globalThis.__eraClubsChanged?.()
  // (the website: the joiner never reaches the page, lib/plainText.js)
  if (CLUB_NAMES.size) installPlainText()
}
export const eraData = (sport, era) => DATA[dk(sport, era)] ?? null
export const hasEraFile = (sport, era) => !!FILES[fileOf(sport, era)] || !!DATA[dk(sport, era)]
// ready: nothing to load (today, or a custom roster: it's on the device or it isn't), or the file is in
export const eraReady = (sport, era) => !isOld(era) || !!DATA[dk(sport, era)]
export function ensureEra(sport, era) {
  if (eraReady(sport, era)) return Promise.resolve(DATA[dk(sport, era)] ?? null)
  const load = FILES[fileOf(sport, era)]
  if (!load) return Promise.resolve(null)
  return (LOADING[dk(sport, era)] ??= load().then(m => registerEraData(sport, era, m), () => { delete LOADING[dk(sport, era)]; return null }))
}
export const eraOfCareer = c => (c?.era && c.era !== 'now' && (c.sport === 'nfl' || c.sport === 'bucket') ? c.era : null)
export const careerEraReady = c => { const e = eraOfCareer(c); return !e || eraReady(c.sport, e) }
export const ensureCareerEra = c => { const e = eraOfCareer(c); return e ? ensureEra(c.sport, e) : Promise.resolve(null) }
// a custom-roster career opened on a device that doesn't have the roster file (a cloud save from elsewhere)
export const eraMissing = c => { const e = eraOfCareer(c); return !!e && isCustom(e) && !customData(c.sport, e) }

// ── the calendar ─────────────────────────────────────────────────────────────
// A career keeps `season` the way today's do: football the year, basketball the year the season STARTS. The files
// key basketball by the year it ENDS.
const dataSeason = (sport, season) => season + (sport === 'bucket' ? 1 : 0)
export const eraFirstSeason = (sport, era) => { const D = DATA[dk(sport, era)]; return D ? D.first - (sport === 'bucket' ? 1 : 0) : null }
export const eraSeasonLabel = (sport, season) => (sport === 'bucket' ? `${season}-${String((season + 1) % 100).padStart(2, '0')}` : String(season))

// ── today's league, for the ratings spread and the logos ─────────────────────
const SHAPE = {}
function baseShape(sport) {
  if (SHAPE[sport]) return SHAPE[sport]
  const B = H.SPORT[sport], ts = B.teams.map(t => B.teamOf(t.short))
  const side = k => { const v = ts.map(t => t[k]), m = v.reduce((a, b) => a + b, 0) / v.length; return { m, sd: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1 } }
  return (SHAPE[sport] = { off: side('off'), def: side('def'), names: Object.fromEntries(B.teams.map(t => [t.short, t.name])) })
}
// today's players and the legends files by name: the skin tone and the photo of the SAME man, never a namesake's
let KNOWN = null
function known() {
  if (KNOWN) return KNOWN
  KNOWN = { nfl: new Map(), bucket: new Map() }
  for (const sport of ['nfl', 'bucket']) {
    const B = H.SPORT[sport], birth = H.BIRTH[sport] ?? {}
    for (const g of Object.keys(B.pool)) for (const p of B.pool[g] ?? []) if (!KNOWN[sport].has(p.name)) KNOWN[sport].set(p.name, { skin: p.skin ?? null, by: birth[p.name] ?? null, now: true, headshot: p.headshot ?? null })
    for (const p of H.legends[sport] ?? []) {
      const m = /(\d{4})\s*[–-]\s*(\d{2,4})?/.exec(String(p.years ?? ''))
      const from = m ? Number(m[1]) : null
      if (!KNOWN[sport].has(p.name)) KNOWN[sport].set(p.name, { skin: p.skin ?? null, from, legend: true, headshot: p.headshot ?? null })
    }
  }
  return KNOWN
}
// the same man: a current player born the same year, or a legend whose career began when this one was 19 to 27
function sameMan(sport, name, by) {
  const k = known()[sport].get(name)
  if (!k) return null
  if (k.now) return k.by != null && by != null && Math.abs(k.by - by) <= 1 ? k : null
  if (k.from != null && by != null) return k.from - by >= 18 && k.from - by <= 28 ? k : null
  return null
}

// ── a season's table ─────────────────────────────────────────────────────────
const TABLES = new Map()
export function eraTableOf(key) {
  if (TABLES.has(key)) return TABLES.get(key)
  const [sport, era, y] = String(key).split('@')
  return eraTable(sport, era, Number(y))
}
// season: the FILE's season (basketball: the year it ends). Past the file's last, the last season's league holds.
export function eraTable(sport, era, season) {
  if (!H?.SPORT?.[sport]) return null
  if (isCustom(era)) return customTable(sport, era)
  const D = DATA[dk(sport, era)]
  if (!D) return null
  const y = clamp(Number(season) || D.first, D.first, D.last), key = `${sport}@${era}@${y}`
  if (TABLES.has(key)) return TABLES.get(key)
  const T = buildTable(sport, era, D, y, key)
  TABLES.set(key, T)
  return T
}
export function eraTableFor(c) {
  const e = eraOfCareer(c)
  if (!e) return null
  if (isCustom(e)) return customTable(c.sport, e)
  const D = DATA[dk(c.sport, e)]
  if (!D) return null
  return eraTable(c.sport, e, dataSeason(c.sport, c.season ?? D.first))
}
// the table a roster is read from: the season coming up, once this one is over
export function eraRosterKey(c) {
  const e = eraOfCareer(c)
  if (!e) return c?.sport
  const T = isCustom(e) ? customTable(c.sport, e) : (() => { const D = DATA[dk(c.sport, e)]; return D ? eraTable(c.sport, e, dataSeason(c.sport, (c.season ?? D.first) + (c.phase === 'offseason' ? 1 : 0))) : null })()
  return T?.key ?? c.sport
}

const NFL_SUB = { ol: new Set(['LT', 'LG', 'C', 'RG', 'RT']) }
function poolMan(sport, D, row, team, shown = null) {
  const nfl = sport === 'nfl', i = row[0], P = D.players[i] ?? {}
  const pos = String(row[2] ?? ''), g = nfl ? pos.toLowerCase() : (/^(PF|C)$/i.test(pos) ? 'big' : 'guard')
  const keys = D.attrs[g]
  if (!keys) return null
  const off = nfl ? 7 : 6
  const attrs = {}
  keys.forEach((k, j) => { attrs[k] = clamp(Number(row[off + j]) || 0, 0, 11) })
  const name = shown ?? D.names[i], sub = nfl ? String(row[3] ?? '') : ''
  const num = nfl ? row[5] : row[4], age = nfl ? row[6] : row[5], starter = !!(nfl ? row[4] : row[3])
  const same = sameMan(sport, P.n, P.by)
  const p = { name, short: lastName(name), team, ...(num != null && num >= 0 ? { number: num } : {}), height: P.ht, weight: P.wt, attrs, age: Number(age) || 25, starter, i, ...(same?.skin ? { skin: same.skin } : {}) }
  if (!nfl) p.position = pos.toUpperCase()
  else if (g === 'ol') { const s = sub.toUpperCase(); if (NFL_SUB.ol.has(s)) p.pos = s }
  else if (g === 'dl') { const dt = sub.toLowerCase() === 'dt'; p.pos = dt ? 'DT' : 'EDGE'; p.subpos = dt ? 'dt' : 'edge' }
  else if (g === 'db') p.subpos = sub.toLowerCase() === 's' ? 's' : 'cb'
  else if (g === 'lb') { p.pos = 'LB'; p.subpos = 'lb' }
  else if (g === 'k') { p.pos = 'K'; p.subpos = 'k' }
  return { g, p, same }
}
// JERSEY NUMBERS. Where the file has a man's real number he wears it. Where it has none (most rows before 1999), he
// gets one that is his (seeded by his id, so the same every time the season is read), inside the range his position
// wore THAT year, and no two men on one club share one. Football to 1972: quarterbacks and kickers 10-19, backs 20-49,
// centers 50-59, linebackers 50-69, guards and tackles 60-79, the defensive line 60-89, ends 80-89 (flankers in the
// 20s to 40s too); from 1973 the league's ranges (linebackers in the 90s from 1984, the defensive line from 1979,
// receivers 10-19 from 2004). Basketball: 3 to 55, the low numbers most.
function numberRanges(sport, g, p, y) {
  if (sport === 'bucket') return [[3, 35], [40, 45], [50, 55]]
  const slot = String(p.pos ?? p.subpos ?? '').toUpperCase()
  if (y <= 1972) return ({ qb: [[10, 19]], k: [[10, 19], [1, 9]], rb: [[20, 49]], db: [[20, 49]], lb: [[50, 69]], ol: slot === 'C' ? [[50, 59]] : [[60, 79]], dl: [[70, 89], [60, 69]], wr: [[80, 89], [20, 29], [40, 49]], te: [[80, 89]] })[g] ?? [[1, 99]]
  return ({ qb: [[7, 19]], k: [[1, 19]], rb: [[20, 49]], db: [[20, 49]], lb: y >= 1984 ? [[50, 59], [90, 99]] : [[50, 59], [60, 69]], ol: slot === 'C' ? [[50, 69]] : [[60, 79]], dl: y >= 1979 ? [[70, 79], [90, 99], [60, 69]] : [[70, 79], [60, 69], [80, 89]], wr: y >= 2004 ? [[80, 89], [10, 19]] : [[80, 89]], te: [[80, 89], [40, 49]] })[g] ?? [[1, 99]]
}
function numberPool(sport, pool, y) {
  const taken = new Map()   // club -> Set of numbers worn
  const men = []
  for (const g of Object.keys(pool)) for (const p of pool[g]) { if (!taken.has(p.team)) taken.set(p.team, new Set()); if (p.number != null) taken.get(p.team).add(p.number); else men.push([g, p]) }
  const mine = new Map()    // (a man in two rooms, a quarterback who also kicked: one number)
  men.sort((a, b) => (a[1].i ?? 0) - (b[1].i ?? 0))
  for (const [g, p] of men) {
    const id = `${p.team}|${p.i}`
    if (mine.has(id)) { p.number = mine.get(id); continue }
    const worn = taken.get(p.team), list = numberRanges(sport, g, p, y).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, k) => a + k))
    // (his own number first: the same hash every season; the first range is where most of them land)
    const first = numberRanges(sport, g, p, y)[0], n0 = first[1] - first[0] + 1, start = (Math.imul(hashN(`num|${p.i}`) + 0x9e3779b9, 2654435761) >>> 8) % n0
    let n = null
    for (let k = 0; k < list.length && n == null; k++) { const v = k < n0 ? first[0] + (start + k) % n0 : list[k]; if (!worn.has(v)) n = v }
    if (n == null) for (let v = 1; v <= 99 && n == null; v++) if (!worn.has(v)) n = v
    if (n != null) { p.number = n; worn.add(n); mine.set(id, n) }
  }
}
// A club's rating that season (1-10, the scale the sims read) from its REAL record, spread around the league's
// middle as wide as today's hand-set ratings are: the 1996 Bulls and the 1966 Packers are contenders.
function ratedTeams(sport, list) {
  const sh = baseShape(sport)
  const pct = t => { const g = (t.w ?? 0) + (t.l ?? 0) + (t.t ?? 0); return g ? ((t.w ?? 0) + (t.t ?? 0) / 2) / g : 0.5 }
  const v = list.map(pct), m = v.reduce((a, b) => a + b, 0) / (v.length || 1), sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length || 1)) || 1
  return list.map((t, i) => { const z = clamp((v[i] - m) / sd, -2.4, 2.4); return { off: clamp(r10(sh.off.m + z * sh.off.sd), 1, 10), def: clamp(r10(sh.def.m + z * sh.def.sd), 1, 10), pct: v[i] } })
}
// A club's code as a scoreboard of that year showed it. The files key basketball's clubs by a reference site's ids
// (NOJ, KCO, SDR, NYN, WSB): fine as keys, never printed. Everything else is already the code of the day.
const CODE = { bucket: { SFW: 'SF', NOJ: 'NO', KCO: 'KC', KCK: 'KC', SDR: 'SD', SDC: 'SD', NYN: 'NY', WSB: 'WAS', NOH: 'NO', NOK: 'NO', BRK: 'BKN', CHO: 'CHA', CHH: 'CHA' }, nfl: { RAI: 'LA', RAM: 'LA' } }
export const eraCode = (S, short) => (S?.era && !S.era.custom ? CODE[S.id]?.[short] ?? short : short)
// ...and by its name, for a sentence ("the Bullets"): the club of that season, never today's club with that code
export const eraClubName = (S, short) => (S?.era ? S.teams.find(t => t.short === short)?.name ?? S.era.find?.(short)?.name ?? null : null)
function teamsOf(sport, raw, rated) {
  const B = H.SPORT[sport], sh = baseShape(sport)
  const teams = raw.map((t, i) => ({ short: t.id, code: CODE[sport]?.[t.id] ?? t.id, name: clubFull(sport, t.city, t.name), city: t.city, nick: t.name, color: t.color ?? '#333333', color2: t.color2 ?? '#ffffff', conf: t.conf ?? null, div: t.div ?? null, fr: t.fr ?? null, w: t.w ?? null, l: t.l ?? null, t: t.t ?? 0, off: rated[i].off, def: rated[i].def }))
  if (sport === 'bucket' && teams.every(t => t.div && String(t.div).slice(0, 4) === String(t.conf).slice(0, 4))) for (const t of teams) { t.conf = /division/i.test(t.div) ? t.div : `${t.div} Division`; t.div = null }
  const by = new Map(teams.map(t => [t.short, t]))
  // today's mark only on a club whose city and name are still today's (the 1966 Packers; never the Baltimore Colts')
  // Every other club gets a lettermark in its own colors (an image, so every <img> a screen already has shows it):
  // never a later club's mark. logoReal: the real mark or null, for a screen that draws its own fallback.
  const logoReal = short => { const t = by.get(short); return t?.fr && sh.names[t.fr] === `${t.city} ${t.nick}` ? B.logo(t.fr) : null }
  const logo = short => logoReal(short) ?? letterMark(by.get(short)?.code ?? short, by.get(short)?.color, by.get(short)?.color2)
  return { teams, by, logo, logoReal }
}

function buildTable(sport, era, D, y, key) {
  const B = H.SPORT[sport]
  const raw = D.teams[y] ?? D.teams[D.last]
  const { teams, by, logo, logoReal } = teamsOf(sport, raw, ratedTeams(sport, raw))
  // a club id from another season: the same franchise's club this season, else the first club (never a crash)
  // (...or, a club that is gone, the one its men went to: eraNextClub)
  const find = short => {
    if (by.has(short)) return by.get(short)
    const fr = teams.find(t => t.fr && t.fr === (D.frOf[short] ?? '-'))
    if (fr) return fr
    const was = D.lastIn[short]
    if (was && was < y) { const nx = eraNextClub(eraTable(sport, era, was), short).short; if (nx !== short) return eraTable(sport, era, was + 1).era.find(nx).short === nx && by.has(nx) ? by.get(nx) : (D.lastIn[nx] > was ? find2(nx, was + 1) : teams[0]) }
    return teams[0]
  }
  const find2 = (id, from) => { let cur = id; for (let k = from; k < y; k++) cur = eraNextClub(eraTable(sport, era, k), cur).short; return by.get(cur) ?? teams[0] }
  const pool = Object.fromEntries(B.groups.map(g => [g, []])), photos = new Map(), ages = new Map(), rows = new Map()
  // Two men of one name in the league that season: the lesser one carries his club ("Larry Brown (WAS)"), that season
  // only. Nobody carries a tag otherwise.
  const shownOf = new Map(), holders = new Map()
  for (const row of D.seasons[y] ?? []) { if (!by.has(row[1]) || shownOf.has(row[0])) continue; const n = D.nameIn(row[0], y); shownOf.set(row[0], n); if (!holders.has(n)) holders.set(n, []); holders.get(n).push(row) }
  for (const [n, list] of holders) { if (list.length < 2) continue; const top = [...list].sort((a, b) => (D.peak.get(b[0]) ?? 0) - (D.peak.get(a[0]) ?? 0) || (D.rowCount.get(b[0]) ?? 0) - (D.rowCount.get(a[0]) ?? 0) || a[0] - b[0])[0]; for (const r of list) if (r !== top) shownOf.set(r[0], `${n} (${by.get(r[1])?.code ?? r[1]})`) }
  for (const row of D.seasons[y] ?? []) {
    if (!by.has(row[1])) continue
    const m = poolMan(sport, D, row, row[1], shownOf.get(row[0]))
    // (a man listed twice in a season, a quarterback who also kicked: once in each room, his first row's age)
    if (!m || !pool[m.g] || pool[m.g].some(x => x.name === m.p.name)) continue
    // (gp: the games he really played that season, where it was under three quarters of the schedule: a year mostly lost
    // to an injury, or a man signed late. The file's gp; career.js depthChart and the bench read it)
    const gp = D.gp?.[y]?.[row[0]]
    if (gp != null) m.p.gp = gp
    if (ages.has(m.p.name)) { m.p.era = true; pool[m.g].push(m.p); continue }
    m.p.era = true
    pool[m.g].push(m.p); ages.set(m.p.name, m.p.age); rows.set(m.p.name, m.p)
    if (m.same) { const ph = m.same.headshot ? H.headshot(m.same.headshot) : B.photo(D.players[row[0]].n); if (ph) photos.set(m.p.name, ph) }
  }
  numberPool(sport, pool, y)
  const format = D.format?.[y] ?? {}, env = D.env?.[y] ?? {}
  const T = {
    ...B, key, teams, logo, logoReal,
    teamOf: short => { const t = find(short); return { short: t.short, code: t.code, name: t.name, nick: t.nick, color: t.color, color2: t.color2, off: t.off, def: t.def, conf: t.conf, div: t.div } },
    pool, photo: name => photos.get(name) ?? null,
    // (the engine reads an age as FIRST_SEASON minus a birth year: the row's own age that season, turned round)
    born: name => (ages.has(name) ? H.FIRST_SEASON - ages.get(name) : null),
    era: { id: era, season: y, year: y - (sport === 'bucket' ? 1 : 0), first: D.first, last: D.last, data: D, format, env, custom: false, rows, find },
    // no made-up veterans, ever (career.js makeRoster takes the real room as it is)
    vets: false,
  }
  T.draft = eraDraftRules(B, T)
  layEra(B, T)
  return T
}

// ── a custom roster's league (one snapshot, then today's rules) ──────────────
const CUSTOM = new Map()
const customData = (sport, era) => { const id = String(era).slice(7); try { const r = loadRoster(id); return r && (r.sport === (sport === 'bucket' ? 'nba' : 'nfl')) ? r : null } catch { return null } }
function customTable(sport, era) {
  if (!H?.SPORT?.[sport]) return null
  const key = `${sport}@${era}@0`
  if (CUSTOM.has(key)) return CUSTOM.get(key)
  const R = customData(sport, era)
  if (!R) return null
  const B = H.SPORT[sport], nfl = sport === 'nfl'
  // (no records: each club is rated off its own roster below, customRatings, and the standings read that)
  const raw = R.teams.map(t => ({ id: t.id, fr: null, city: t.city, name: t.name, conf: t.conf, div: t.div, color: t.color, color2: t.color2, w: null, l: null }))
  const { teams, by, logo, logoReal } = teamsOf(sport, raw, ratedTeams(sport, raw))
  const pool = Object.fromEntries(B.groups.map(g => [g, []])), ages = new Map(), rows = new Map()
  for (const q of R.players ?? []) {
    if (!by.has(q.team) || ages.has(q.name)) continue
    const pos = String(q.pos ?? ''), g = nfl ? pos.toLowerCase() : (/^(PF|C)$/i.test(pos) ? 'big' : 'guard')
    if (!pool[g]) continue
    const sub = String(q.sub ?? '')
    const p = { name: q.name, short: lastName(q.name), team: q.team, ...(q.number != null && q.number >= 0 ? { number: q.number } : {}), height: q.height, weight: q.weight, attrs: { ...(q.attrs ?? {}) }, age: Number(q.age) || 25, starter: false }
    if (!nfl) p.position = pos.toUpperCase()
    else if (g === 'ol') { if (NFL_SUB.ol.has(sub.toUpperCase())) p.pos = sub.toUpperCase() }
    else if (g === 'dl') { const dt = sub.toLowerCase() === 'dt'; p.pos = dt ? 'DT' : 'EDGE'; p.subpos = dt ? 'dt' : 'edge' }
    else if (g === 'db') p.subpos = sub.toLowerCase() === 's' ? 's' : 'cb'
    else if (g === 'lb') { p.pos = 'LB'; p.subpos = 'lb' }
    else if (g === 'k') { p.pos = 'K'; p.subpos = 'k' }
    p.era = true
    pool[g].push(p); ages.set(p.name, p.age); rows.set(p.name, p)
  }
  const find = short => by.get(short) ?? teams[0]
  const T = {
    ...B, key, teams, logo, logoReal,
    teamOf: short => { const t = find(short); return { short: t.short, code: t.code, name: t.name, nick: t.nick, color: t.color, color2: t.color2, off: t.off, def: t.def, conf: t.conf, div: t.div } },
    pool, photo: () => null,
    born: name => (ages.has(name) ? H.FIRST_SEASON - ages.get(name) : null),
    era: { id: era, custom: true, name: R.name ?? 'Custom league', rows, find, format: {}, env: {} },
  }
  Object.defineProperties(T, { rounds: { get: () => eraPlayoffFormat(T, T.teams[0].short).names, enumerable: true }, final: { get: () => eraPlayoffFormat(T, T.teams[0].short).final, enumerable: true } })
  if (T.isBucket) for (const g of ['guard', 'big']) for (const p of pool[g]) p.ovr = T.realOvr(g, p)
  customRatings(T)
  if (T.isBucket) T.era.hoop = customHoopEnv(T)
  CUSTOM.set(key, T)
  return T
}

// ── an imported league read off its ratings ──────────────────────────────────
// (Until 2026-12-15 every club of an imported league was rated the league's middle, its file having no records, and a
// basketball league played today's shooting whatever its men could do: a league of F jumpers took 37 threes a night.)
// A club's offense and defense: its rotation's ratings against this league's middle, on today's scale (a club as far
// above this league's middle as today's best club is above today's sits where today's best club does; four clubs
// that read alike stay alike).
const sumW = (list, f, w) => { let a = 0, b = 0; list.forEach((p, i) => { const k = w(i); a += f(p) * k; b += k }); return b ? a / b : 0 }
const hoopSides = (p, big) => {
  const v = k => p.attrs?.[k] ?? 3
  const js = v('jumpShot'), fin = v('finishing'), pm = v('playmaking'), hnd = v('handles'), pas = v('passing'), iq = v('basketballIQ'), clt = v('clutch'), spd = v('speed'), sz = v('size'), bnc = v('bounce')
  // (the blends the season sim reads a man with: his scoring and his passing; his defense at the rim or on the ball)
  const score = big ? fin * 0.5 + js * 0.25 + pm * 0.15 + clt * 0.1 : js * 0.32 + fin * 0.24 + spd * 0.18 + sz * 0.12 + hnd * 0.08 + clt * 0.06
  const pass = big ? pm * 0.5 + iq * 0.35 + pas * 0.15 : pas * 0.5 + iq * 0.35 + hnd * 0.15
  const def = big ? v('interiorDefense') * 0.45 + v('rebounding') * 0.3 + sz * 0.15 + bnc * 0.1 : v('perimeterDefense') * 0.55 + iq * 0.15 + spd * 0.15 + sz * 0.15
  return { off: score + 0.35 * pass, def }
}
// football: the starters by their overalls (the quarterback counts most, as he does in the sims)
const FB_SIDE = { off: [['qb', 1, 3], ['rb', 1, 1], ['wr', 3, 1], ['te', 1, 0.8], ['ol', 5, 0.8]], def: [['dl', 4, 1], ['lb', 3, 0.9], ['db', 4, 1]] }
function sideRows(T) {
  return T.teams.map(t => {
    const room = g => (T.pool[g] ?? []).filter(p => p.team === t.short && p.attrs).map(p => ({ p, o: T.realOvr(g, p) })).sort((a, b) => b.o - a.o)
    if (T.isBucket) {
      // (the five who start and the four off the bench, a bench man at half a starter's minutes)
      const g = room('guard'), b = room('big'), five = [...g.slice(0, 3).map(x => [x, false]), ...b.slice(0, 2).map(x => [x, true])]
      const bench = [...g.slice(3).map(x => [x, false]), ...b.slice(2).map(x => [x, true])].sort((x, y) => y[0].o - x[0].o).slice(0, 4)
      const all = [...five, ...bench], w = i => (i < five.length ? 1 : 0.5)
      return { off: sumW(all, ([x, big]) => hoopSides(x.p, big).off, w), def: sumW(all, ([x, big]) => hoopSides(x.p, big).def, w) }
    }
    const side = list => { const all = list.flatMap(([g, n, k]) => room(g).slice(0, n).map(x => [x.o, k])); return sumW(all, x => x[0], i => all[i][1]) }
    return { off: side(FB_SIDE.off), def: side(FB_SIDE.def) }
  })
}
// (how far apart today's clubs' rosters read, by the same measure: one of today's spreads is one of today's rating spreads)
const SIDE_SD = {}
const sideSpread = sport => {
  if (SIDE_SD[sport]) return SIDE_SD[sport]
  const rows = sideRows(H.SPORT[sport]), sd = k => { const v = rows.map(r => r[k]), m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1 }
  return (SIDE_SD[sport] = { off: sd('off'), def: sd('def') })
}
function customRatings(T) {
  const sh = baseShape(T.id), rows = sideRows(T), now = sideSpread(T.id)
  for (const k of ['off', 'def']) {
    const v = rows.map(r => r[k]), m = v.reduce((a, b) => a + b, 0) / (v.length || 1)
    T.teams.forEach((t, i) => { t[k] = clamp(r10(sh[k].m + clamp((v[i] - m) / now[k], -2.6, 2.6) * sh[k].sd), 1, 10) })
  }
}
// THE LEAGUE'S SHOOTING (basketball). How many threes this league's men take and make against today's, read the way
// the box-score engine reads a man (lib/teamSeason.js bkSkills: a jumper's share of his shots and his make rate; an F
// jumper still lets one fly at the end of the clock now and then): each club's rotation by its minutes, by its shots.
// What it moves: the nightly scores (pts: a team's points a night against today's, the threes gone or added less the
// long twos taken in their place), the late-game possessions in the moments (k3: threes made a night against today's)
// and the 3-point bars on his analytics page (tp: the league's 3P% against today's). His own line is his own ratings'.
const NOW_FGA = 88.5, LONG_TWO = 0.42
function leagueShooting(pool, teamIds) {
  let use = 0, att = 0, made = 0
  for (const short of teamIds) for (const [g, n] of [['guard', 5], ['big', 4]]) {
    const big = g === 'big'
    for (const p of (pool[g] ?? []).filter(x => x.team === short && x.attrs).sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0)).slice(0, n)) {
      const v = k => p.attrs?.[k] ?? 3, js = v('jumpShot')
      const scoring = big ? v('finishing') * 0.5 + js * 0.25 + v('playmaking') * 0.15 + v('clutch') * 0.1 : js * 0.32 + v('finishing') * 0.24 + v('speed') * 0.18 + v('size') * 0.12 + v('handles') * 0.08 + v('clutch') * 0.06
      const u = Math.max(big ? 5 : 4, (big ? -2 : -3.5) + scoring * (big ? 3.5 : 4))
      const ts = js <= 0 ? 0.015 : Math.min(0.68, big ? 0.08 + js * 0.035 : 0.24 + js * 0.035)
      const p3 = js <= 0 ? 0.15 : clamp((big ? 12 : 15) + js * 2.25 + (js >= 2 ? 3 : 0) + v('basketballIQ') * 0.25 + v('speed') * 0.15 + v('size') * 0.1, 0, big ? 41 : 45) / 100
      use += u; att += u * ts; made += u * ts * p3
    }
  }
  return { share: use ? att / use : 0, tp: att ? made / att : 0 }
}
// THE BARS A SEASON IS HELD TO (basketball). Today's MVP, scoring-title and All-Star bars are set against today's league
// (lib/career.js SPORT.bucket: a ~54 MVP case, a ~28.5 scoring title, 29 for an All-Star). An imported league's are moved
// by how its starters' seasons read against today's, the same way (lib/careerAwards.js hoopSeasons on each league's
// three best guards and two best bigs a club): its best MVP case, its scoring leader, its 24th-best All-Star case. A
// league of F jumpers scores less up and down the floor, so its bars come down with it; a league of A+ shooters, up.
// { mvp, ppg, vote }: points to add to each bar (0 for today's)
const BARS = new Map()
function barsOf(T) {
  const field = []
  for (const t of T.teams) {
    const tm = T.teamOf(t.short), str = (tm.off ?? 5.5) + (tm.def ?? 5.5)
    const top = (g, n) => (T.pool[g] ?? []).filter(p => p.team === t.short && p.attrs).map(p => ({ p, g, o: T.realOvr(g, p) })).sort((a, b) => b.o - a.o).slice(0, n)
    const five = [...top('guard', 3), ...top('big', 2)], ranks = five.map(x => x.o).sort((a, b) => b - a)
    for (const x of five) field.push({ name: x.p.name, team: t.short, g: x.g, ovr: x.o, attrs: x.p.attrs, lead: ranks.indexOf(x.o), str })
  }
  const acc = { mvp: 0, ppg: 0, vote: 0 }, N = 8
  for (let i = 0; i < N; i++) {
    const ss = hoopSeasons(field, `bars-${i}`)
    acc.mvp += Math.max(...ss.map(x => x.ppg + x.apg * 1.5 + x.rpg * 0.75 + (x.w - 55) * 0.25)) / N
    acc.ppg += Math.max(...ss.filter(x => x.gp >= 58).map(x => x.ppg)) / N
    acc.vote += (ss.map(hoopAllNba).sort((a, b) => b - a)[23] ?? 0) / N
  }
  return acc
}
export function customHoopBars(T) {
  if (!T?.isBucket || !T.era?.custom) return null
  if (BARS.has(T.key)) return BARS.get(T.key)
  if (!BARS.has('now')) BARS.set('now', barsOf(H.SPORT.bucket))
  const now = BARS.get('now'), me = barsOf(T), r1 = x => Math.round(x * 10) / 10
  const out = { mvp: r1(clamp(me.mvp - now.mvp, -18, 18)), ppg: r1(clamp(me.ppg - now.ppg, -12, 12)), vote: r1(clamp(me.vote - now.vote, -14, 14)) }
  BARS.set(T.key, out)
  return out
}
let NOW_SHOT = null
export function customHoopEnv(T) {
  if (!T?.isBucket || !T.era?.custom) return null
  if (T.era.hoop) return T.era.hoop
  const B = H.SPORT.bucket
  if (!NOW_SHOT) { const pool = { guard: B.pool.guard.map(p => ({ ...p, ovr: B.realOvr('guard', p) })), big: B.pool.big.map(p => ({ ...p, ovr: B.realOvr('big', p) })) }; NOW_SHOT = leagueShooting(pool, B.teams.map(t => t.short)) }
  const me = leagueShooting(T.pool, T.teams.map(t => t.short)), now = NOW_SHOT
  // (a night's points: the threes and the long twos that take their place; never more than about a dozen either way)
  const night = x => NOW_FGA * (x.share * 3 * x.tp + (1 - x.share) * 2 * LONG_TWO)
  const pts = Math.round(clamp(night(me) - night(now), -14, 12))
  const k3 = clamp((me.share * me.tp) / Math.max(0.01, now.share * now.tp), 0, 1.5)
  return {
    custom: true, three: true, jump: 1, tpaK: 1, pts, k3: Math.round(k3 * 100) / 100, tp: Math.round((me.tp / Math.max(0.01, now.tp)) * 100) / 100,
    // (the shown numbers: threes a club takes a night, at what percentage; today's beside them)
    tpa: r10(NOW_FGA * me.share), nowTpa: r10(NOW_FGA * now.share), tpPct: me.tp, nowTp: now.tp,
  }
}
// (a roster file changed or removed on this device: its league is read again)
export const forgetCustom = () => { CUSTOM.clear(); for (const k of [...BARS.keys()]) if (k !== 'now') BARS.delete(k) }

// ── a real club's roster that season ─────────────────────────────────────────
// Every man is a real one off that season's rows: the best `keep` of each room (the line by its five spots, two ends
// and two tackles always), nobody made up. A room the file leaves short stays short.
export function eraRoster(S, short, gone, man, key) {
  const t = S.era.find(short), ro = { team: t.short, sport: key }
  const out = new Set(gone ?? [])
  for (const g of S.groups) {
    const flag = new Map(), byRank = (a, b) => (flag.get(b.name) ?? 0) - (flag.get(a.name) ?? 0) || b.ovr - a.ovr
    const list = (S.pool[g] ?? []).filter(p => p.team === t.short && !out.has(p.name)).map(p => { flag.set(p.name, p.starter ? 1 : 0); return man(S, g, p) }).sort(byRank)
    // (every man the file lists for the club: it is already cut to the real rotation, so the sixth guard and the nickel
    // back are there. The lineup, the fit and the depth chart read the top of each room, as they do today)
    const keep = list.length, slots = S.slots?.[g]
    if (slots) {
      // each spot's best man; a spot nobody is listed at goes to the best lineman left (he moves over)
      const left = [...list], line = slots.map(sl => { const i = left.findIndex(p => p.slot === sl); return i >= 0 ? left.splice(i, 1)[0] : null })
      ro[g] = line.map((p, i) => p ?? (left.length ? { ...left.shift(), slot: slots[i] } : null)).filter(Boolean).concat(left.map(p => ({ ...p, slot: null }))).slice(0, Math.max(keep, slots.length))
    } else if (g === 'dl') {
      const spot = p => (String(p.slot ?? '').toLowerCase() === 'dt' ? 'dt' : 'edge')
      const sure = new Set(['edge', 'dt'].flatMap(sp => list.filter(p => spot(p) === sp).slice(0, 2)))
      ro[g] = list.filter(p => sure.has(p)).concat(list.filter(p => !sure.has(p))).slice(0, keep).sort(byRank)
    } else if (g === 'db') {
      const spot = p => (p.slot === 's' ? 's' : 'cb')
      const sure = new Set(['cb', 's'].flatMap(sp => list.filter(p => spot(p) === sp).slice(0, 2)))
      ro[g] = list.filter(p => sure.has(p)).concat(list.filter(p => !sure.has(p))).slice(0, keep).sort(byRank)
    } else ro[g] = list.slice(0, keep)
  }
  return ro
}

// ── a franchise from one season to the next ──────────────────────────────────
// The club next season: the same id if it is still there, else the same franchise under its new id (the Colts in
// Indianapolis), else where the club's men really went (the 1995 Browns: Baltimore), read off the rosters.
export function eraNextClub(S, short) {
  const E = S.era
  if (!E || E.custom) return { short, moved: null }
  const D = E.data, y = E.season
  if (y >= D.last) return { short, moved: null }
  const now = (D.teams[y] ?? []).find(t => t.id === short), next = D.teams[y + 1] ?? []
  if (!now) return { short, moved: null }
  const line = (to, gone = false) => ({ short: to.id, moved: to.city !== now.city || to.name !== now.name ? { from: clubFull(S.id, now.city, now.name), to: clubFull(S.id, to.city, to.name), city: to.city, nick: to.name, was: now.name, sameCity: to.city === now.city, gone } : null })
  const same = next.find(t => t.id === short)
  if (same) return line(same)
  const fr = now.fr && next.find(t => t.fr === now.fr)
  if (fr) return line(fr)
  // gone: the club most of its men are with next season
  const mine = new Set((D.seasons[y] ?? []).filter(r => r[1] === short).map(r => r[0])), tally = new Map()
  for (const r of D.seasons[y + 1] ?? []) if (mine.has(r[0])) tally.set(r[1], (tally.get(r[1]) ?? 0) + 1)
  const to = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0], club = next.find(t => t.id === to) ?? next[0]
  return line(club, true)
}
// (a club whose "city" is a name, the Capital Bullets, reads right this way too: "become the Capital Bullets")
// (the same nickname in a new city is a move, "move to Atlanta"; a new name for a region, Golden State, New England, is not)
const REGION = /^(New England|Golden State|Capital|Kansas City-Omaha|Tennessee|Carolina|Minnesota|Arizona|Utah|Indiana|Texas|Florida|Tampa Bay)$/
// (the clean build names a club by its place: a bare nickname there read as today's club, "as LA")
export const eraMoveLine = m => (!m ? null : m.sameCity ? (globalThis.__appSafe ? `The ${m.from} take a new name.` : `The ${m.from} take a new name: the ${m.to}.`) : m.gone || m.was !== m.nick ? (globalThis.__appSafe || m.was === m.nick ? `The ${m.from} move to ${m.city}.` : `The ${m.from} move to ${m.city} as the ${m.nick}.`) : REGION.test(m.city) || REGION.test(m.from.slice(0, -m.was.length - 1)) ? `The ${m.from} become the ${m.to}.` : `The ${m.from} move to ${m.city}.`)

// (a man arriving from basketball's other league: the file's aba, his ABA seasons by the year each ended. He played
// in it the season before he arrives, or he is back in the NBA after his years there)
const fromABA = (D, i, y) => { const a = D.aba?.[i]; return a && y - 1 >= a[0] && y - 1 <= a[1] }
const hadRow = (D, i, y) => { for (let s = D.first; s <= y; s++) if ((D.seasons[s] ?? []).some(r => r[0] === i)) return true; return false }
// What really changed on a club between two seasons, for the offseason's MOVES cards: who came (drafted, or from
// which club) and who left (to which club, or out of the league).
// A man's age when he retired: from his birthday where the file has it (bd, MM-DD), on the first of July after his
// last season (football's season of y: 1 July y+1; basketball's, which the file keys by the year it ends: 1 July y).
// The season's own age is his age as the season began, a year short for a man who had a birthday in it: "George
// Blanda retires at 47" (he was 48 when he retired in August 1976). No birthday: the season's age.
export function eraRetireAge(D, i, y, fallback) {
  const p = D?.players?.[i]
  if (!p?.by || !p.bd) return fallback
  return (D.sport === 'bucket' || D.sport === 'nba' ? y : y + 1) - p.by - (p.bd > '07-01' ? 1 : 0)
}
export function eraMoves(S, short, nextShort, roster, old, label, me = null) {
  const E = S.era, D = E.data, y = E.season
  if (y >= D.last) return []
  const N = eraTable(D.sport, D.eraId, y + 1)
  const was = new Map((D.seasons[y] ?? []).map(r => [r[0], r[1]])), will = new Map((D.seasons[y + 1] ?? []).map(r => [r[0], r[1]]))
  const drafted = new Map((D.draft?.[y + 1] ?? []).filter(r => r[3] >= 0).map(r => [r[3], r]))
  const nameOfClub = (T, id) => { const t = T.teams.find(x => x.short === id); return t ? (H.fullNames() ? t.name : t.nick) : null }
  const moves = []
  // arrivals: the men in next season's room who weren't with the club this season
  for (const g of N.groups) for (const p of roster[g] ?? []) {
    const i = N.era.rows.get(p.name)?.i, from = was.get(i)
    if (i == null || from === short || p.name === me) continue
    const d = drafted.get(i), lbl = label(g, p)
    if (from == null && d) moves.push({ kind: 'draft', pos: g, label: lbl, text: `Drafted ${lbl} ${p.name} in round ${d[1]}${D.players[i]?.col ? ` out of ${schoolName(D.players[i].col)}` : ''}`.replace(/\.?$/, '.'), p })
    // (basketball's other league, 1967-68 to 1975-76: Rick Barry back in 1972-73, Julius Erving and Moses Malone after the
    // merger of 1976)
    else if (from == null && fromABA(D, i, y + 1)) moves.push({ kind: 'sign', pos: g, label: lbl, text: `${lbl} ${p.name} ${hadRow(D, i, y) ? 'is back in the NBA after his years in the rival league' : 'comes over from the rival league'}.`, p })
    // (back after a year or more off every roster: hurt, or away; Tiny Archibald to Boston in 1978)
    else if (from == null && hadRow(D, i, y - 1)) { let k = 1; while (y - k >= D.first && !(D.seasons[y - k] ?? []).some(r => r[0] === i)) k++; moves.push({ kind: 'sign', pos: g, label: lbl, text: `${lbl} ${p.name} joins the team after ${k === 1 ? 'a season' : `${k} seasons`} away.`, p }) }
    else if (from == null) moves.push({ kind: 'sign', pos: g, label: lbl, text: `${lbl} ${p.name} joins the team${p.age <= 24 ? ' as a rookie' : ''}.`, p })
    else moves.push({ kind: 'sign', pos: g, label: lbl, text: `${lbl} ${p.name} arrives from the ${nameOfClub(S, from) ?? 'league'}.`, p })
  }
  // departures: the men he played with who are elsewhere next season, or out of the league
  for (const g of S.groups) for (const p of old?.[g] ?? []) {
    const i = S.era.rows.get(p.name)?.i
    if (i == null || p.name === me) continue
    const to = will.get(i)
    if (to === nextShort) continue
    const lbl = label(g, p)
    // (a man missing from next season who plays again later was hurt or away for a year, not retired: Grant Hill's
    // lost 2003-04, a lineman's season on injured reserve)
    const back = to == null && [y + 2, y + 3].some(s => (D.seasons[s] ?? []).some(r => r[0] === i))
    const aba = D.aba?.[i], rival = to == null && aba && aba[0] <= y + 2 && y + 1 <= aba[1]   // (Barry sat out a season in court before he played in it)
    if (rival) moves.push({ kind: 'leave', pos: g, label: lbl, text: `${p.name} jumps to the rival league.`, p })
    else if (back) moves.push({ kind: 'leave', pos: g, label: lbl, text: `${p.name} will miss next season.`, p })
    else if (to == null) { const at = eraRetireAge(D, i, y, p.age); moves.push({ kind: 'retire', pos: g, label: lbl, text: at >= 30 ? `${p.name} retires at ${at}.` : `${p.name} is out of the league.`, p }) }
    // (a man the front office dealt for in the season: the league's own history takes him back where he really played)
    else moves.push({ kind: 'leave', pos: g, label: lbl, text: `${p.name} ${was.has(i) && was.get(i) !== short && was.get(i) === to ? 'goes back to' : 'goes to'} the ${nameOfClub(N, to) ?? 'league'}.`, p })
  }
  return moves
}

// every real name in a file (the checks: no made-up man anywhere)
export function eraNames(sport, era) {
  const D = DATA[dk(sport, era)]
  if (!D) return new Set()
  return (D.nameSet ??= new Set([...D.names, ...Object.values(D.aka ?? {}).flat().map(a => a[2]), ...[...Object.values(D.draft ?? {}), ...Object.values(D.draftAFL ?? {})].flat().map(r => r[4]).filter(Boolean)]))
}
export const eraSeeded = seeded
export const eraHash = hashN

// ── the schedule ─────────────────────────────────────────────────────────────
// Any league, any year: N clubs in conferences and divisions, G games. Football: the division rivals home and away
// first, then the rest of the conference, then (where the two played each other) the other conference, about a
// quarter of the games; in 1966-69 the NFL and the AFL never met in the regular season. Basketball: every club, the
// division rivals most. Home and away balanced. One pure function of the season and the club (seeded), so every
// re-run of the season plays the same games in the same order, as lib/leagueSchedule.js promises today.
// Returns what nflSchedule / nbaSchedule return: football { opponent: name, short, home, kind }, basketball
// { opponent: short, home }.
const SCHED = new Map()
const keepSched = (id, v) => { if (SCHED.size > 96) SCHED.delete(SCHED.keys().next().value); SCHED.set(id, v); return v }
export const eraGames = S => S?.era?.format?.games ?? (S?.isBucket ? 82 : 17)
// football's two leagues before the merger: the club's league, 'AFL' or 'NFL' (null once there is one league)
export function leagueOf(S, short) {
  if (!S?.era || S.era.custom || S.isBucket || S.era.season > 1969) return null
  const t = S.teams.find(x => x.short === short) ?? S.era.find(short)
  return /AFL|American Football League/i.test(`${t.conf ?? ''} ${t.div ?? ''}`) ? 'AFL' : 'NFL'
}
export function eraSchedule(S, short) {
  const me = S.teams.find(t => t.short === short)
  if (!me) return null
  const id = `${S.key}|${short}`
  if (SCHED.has(id)) return SCHED.get(id).map(g => ({ ...g }))
  const G = eraGames(S), r = seeded(`era-sched-${id}`)
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const others = S.teams.filter(t => t.short !== short)
  const lg = leagueOf(S, short)
  const inLeague = lg ? others.filter(t => leagueOf(S, t.short) === lg) : others
  const div = inLeague.filter(t => t.conf === me.conf && t.div && t.div === me.div)
  const conf = inLeague.filter(t => !div.includes(t) && t.conf === me.conf)
  const cross = inLeague.filter(t => t.conf !== me.conf)
  const games = []
  const add = (t, home, kind) => games.push({ short: t.short, home, kind })
  if (!inLeague.length) return null
  if (S.isBucket) {
    // every club: the division rivals count half again, the rest of the conference a quarter more
    const w = t => (div.includes(t) ? 1.5 : conf.includes(t) ? 1.25 : 1), total = inLeague.reduce((s, t) => s + w(t), 0)
    const n = new Map(inLeague.map(t => [t, Math.floor(G * w(t) / total)]))
    let left = G - [...n.values()].reduce((a, b) => a + b, 0)
    for (const t of shuffle([...inLeague]).sort((a, b) => w(b) - w(a))) { if (left <= 0) break; n.set(t, n.get(t) + 1); left-- }
    let flip = r() < 0.5
    for (const [t, k] of n) { for (let i = 0; i < k; i++) add(t, k % 2 && i === k - 1 ? flip : i % 2 === 0, 'lg'); if (k % 2) flip = !flip }
  } else {
    let left = G
    for (const t of div) if (left >= 2) { add(t, true, 'div'); add(t, false, 'div'); left -= 2 }
    const nx = cross.length ? (conf.length ? Math.min(left, Math.round(G / 4)) : left) : 0
    const fill = (list, k, kind) => { if (!list.length) return k; const order = shuffle([...list]); for (let i = 0; i < k; i++) games.push({ short: order[i % order.length].short, home: null, kind }); return 0 }
    let short1 = fill(conf, left - nx, 'conf')
    short1 += fill(cross, nx, 'cross')
    if (short1) fill(div.length ? div : inLeague, short1, 'div')
    // the games with no site yet: so half the season is at home
    const open = shuffle(games.filter(g => g.home == null)), homeNow = games.filter(g => g.home === true).length
    const want = (r() < 0.5 ? Math.ceil(G / 2) : Math.floor(G / 2)) - homeNow
    open.forEach((g, i) => { g.home = i < want })
  }
  // the order: no rematch within three games where that can be had, no four straight at home or away, football's
  // last game in the division
  let best = null
  const tight = S.isBucket ? 1 : 3
  for (let tries = 0; tries < 300 && !best; tries++) {
    const g = shuffle([...games])
    if (!S.isBucket) { const li = g.map((x, i) => [x, i]).filter(([x]) => x.kind === 'div').map(([, i]) => i); if (li.length) { const k = li[Math.floor(r() * li.length)]; [g[k], g[g.length - 1]] = [g[g.length - 1], g[k]] } }
    const gap = tries < 200 ? tight : tries < 280 ? 1 : 0
    let ok = true
    for (let i = 0; i < g.length && ok; i++) {
      for (let j = Math.max(0, i - gap); j < i; j++) if (g[j].short === g[i].short) ok = false
      if (!S.isBucket && i >= 3 && g[i].home === g[i - 1].home && g[i].home === g[i - 2].home && g[i].home === g[i - 3].home) ok = false
    }
    if (ok || tries === 299) best = g
  }
  const name = x => S.teams.find(t => t.short === x)?.name ?? x
  const out = S.isBucket ? best.map(x => ({ opponent: x.short, home: !!x.home })) : best.map(x => ({ opponent: name(x.short), short: x.short, home: !!x.home, kind: x.kind }))
  return keepSched(id, out).map(g => ({ ...g }))
}
// What the football sims read about the other clubs that season (utils/simulation.js looks an opponent up by NAME in
// today's table: an era season hands its own on the team, so "Los Angeles Rams" is the 1966 club here and today's
// everywhere else), and the weather: the era's own domes and cold-weather cities.
const DOMES = [['Houston', 1968, 1996], ['New Orleans', 1975, 2100], ['Detroit', 1975, 2100], ['Seattle', 1976, 1999], ['Minnesota', 1982, 2013], ['Indianapolis', 1984, 2100], ['Atlanta', 1992, 2100], ['St. Louis', 1995, 2015], ['Arizona', 2006, 2100], ['Phoenix', 2006, 2100], ['Dallas', 2009, 2100], ['Houston', 2002, 2100], ['Minnesota', 2016, 2100]]
const COLD = ['Baltimore', 'Boston', 'Buffalo', 'Chicago', 'Cincinnati', 'Cleveland', 'Denver', 'Green Bay', 'Kansas City', 'New England', 'New York', 'Philadelphia', 'Pittsburgh', 'Washington', 'Minnesota', 'Detroit', 'St. Louis', 'Seattle']
export function eraSimLay(S) {
  const E = S?.era
  if (!E) return null
  if (E.lay) return E.lay
  // (an imported league: today's game, the league's own shooting, customHoopEnv)
  if (S.isBucket) return (E.lay = E.custom ? { eraEnv: customHoopEnv(S) } : { eraGames: eraGames(S), eraEnv: hoopEnv(S), eraOld: true, eraYear: E.season })
  const opps = Object.fromEntries(S.teams.map(t => [t.name, { short: t.short, name: t.name, off: t.off, def: t.def }]))
  const y = E.custom ? 2026 : E.season
  const dome = S.teams.filter(t => DOMES.some(([c, a, b]) => t.city === c && y >= a && y <= b)).map(t => t.short)
  const cold = S.teams.filter(t => !dome.includes(t.short) && COLD.includes(t.city)).map(t => t.short)
  // (the town a cold-weather club played its home games in that season, for a card's dateline)
  const town = t => (t.city === 'New England' ? 'Foxborough' : t.city === 'Minnesota' ? 'Bloomington' : t.city === 'Buffalo' && y >= 1973 ? 'Orchard Park' : t.city === 'Washington' && y >= 1997 ? 'Landover' : t.city === 'New York' && ((t.nick === 'Giants' && y >= 1976) || (t.nick === 'Jets' && y >= 1984)) ? 'East Rutherford' : t.city)
  const towns = E.custom ? null : Object.fromEntries(S.teams.filter(t => cold.includes(t.short)).map(t => [t.short, town(t)]))
  // (conf: the sims draw their own playoff field from today's two conferences; a Career in an era never reads it, it
  // builds its own bracket from that season's format, so any one of the two will do)
  // (noOT: before 1974 a regular-season game level at the gun was a tie; no card or note plays an overtime, lib/gameMoments.js)
  return (E.lay = { opps, wx: { dome, cold }, conf: 'AFC', ...(E.custom ? null : { eraOld: true, eraYear: E.season, kFar: kRange(ratios(S)) + 7, towns, ...(E.season < 1974 ? { noOT: true } : {}) }) })
}
// how much the jump shot is worth that season, against today (1): no three-point line, about a third; with the line,
// by how many threes the league took a night
export function hoopEnv(S) {
  const E = S?.era
  if (!E || E.custom || !S.isBucket) return null
  const three = E.format.threePoint !== false && (E.env.tpa ?? 0) > 0
  const tpaK = three ? clamp((E.env.tpa ?? 0) / NOW.bucket.tpa, 0, 1.1) : 0
  // (from a third with no line, rising with the threes the league took: 0.45 in 1979-80's 2.8 a night, 0.55 by 1990, 0.72
  // in 1996, 0.96 in 2020. It used to step from 0.3 to 0.6 the night the line came in, every shooter's overall with it)
  const jump = three ? Math.round((0.3 + 0.7 * Math.min(1, tpaK) ** 0.6) * 100) / 100 : 0.3
  // (maxWP: a club's best nights. 70 wins happened once before 1996: the cap on a game's odds sits a little under today's)
  return { jump, tpaK: Math.round(tpaK * 100) / 100, three, ovrW: hoopWeights(jump), maxWP: 0.77 }
}
// today's league averages, per club per game: what the engine's numbers are tuned to (2024 NFL, 2024-25 NBA)
export const NOW = {
  // (football's passing yards are gross, as the files count them: 251.6 a game in 2019)
  nfl: { games: 17, ppg: 22.9, passYpg: 233, rushYpg: 119.8, cmpPct: 65.3, passAttPg: 32.9, rushAttPg: 27.2, intPct: 2.2, sackPg: 2.5, fgPct: 84.5, ypc: 4.4 },
  bucket: { games: 82, ppg: 113.8, pace: 98.8, fgPct: 0.467, ftPct: 0.78, tpa: 37.6, tpPct: 0.36, rpg: 44.1, apg: 26.5 },
}

// ── the draft ────────────────────────────────────────────────────────────────
// The real draft of the season's year: every pick in its real order by the real clubs (a man who never made a
// roster is in the row by name). Before the common draft (1967) the AFL and the NFL each held their own: two boards.
// { boards: { NFL|AFL|'': [row] }, main, n1 (picks in the first round), scale / unscale (today's pick ↔ that draft's) }
// row: { o, round, slot, n (picks in that round), team (the club's id this season, or null), player, pos, col, lg }
export function eraDraftInfo(S) {
  const E = S?.era
  if (!E || E.custom) return null
  if (E.draftInfo !== undefined) return E.draftInfo
  // (keyed by the season the class first plays in: basketball's "1997" is the 1996 draft)
  const D = E.data, raw = D.draft?.[E.season] ?? null
  if (!raw?.length) return (E.draftInfo = null)
  const nfl = !S.isBucket, ids = new Set(S.teams.map(t => t.short))
  const posOf = new Map()
  if (!nfl) for (const y of [E.season, E.season + 1, E.season + 2]) for (const r of D.seasons[y] ?? []) if (!posOf.has(r[0])) posOf.set(r[0], r[2])
  const clubOf = id => (ids.has(id) ? id : S.teams.find(t => t.fr && t.fr === D.frOf[id])?.short ?? null)
  // two boards only when the overall numbers really run twice (1966 and before)
  const seen = new Set(), twice = raw.some(r => { const k = `${r[0]}`; if (seen.has(k)) return true; seen.add(k); return false })
  const boards = {}
  // (the AFL held its own draft through 1966: the file's draftAFL. Then both boards are his: each league's clubs pick off its own)
  const afl = nfl ? D.draftAFL?.[E.season] ?? null : null
  for (const [src, r] of [...raw.map(r => ['', r]), ...(afl ?? []).map(r => ['AFL', r])]) {
    const team = clubOf(r[2]), lg = src || (afl ? 'NFL' : twice ? (team ? leagueOf(S, team) : null) ?? 'NFL' : '')
    // (a territorial pick, basketball through 1965: before the first round, no number)
    const row = { o: r[0], round: r[1], ...(r[0] === 0 ? { terr: true, label: 'Territorial pick' } : {}), team, player: r[3] >= 0 ? D.nameIn(r[3], E.season) : r[4], pos: nfl ? String(r[5] ?? '').toUpperCase() : String(posOf.get(r[3]) ?? ''), col: schoolName((nfl ? r[6] : r[5]) ?? null), lg }
    if (row.player) (boards[lg] ??= []).push(row)
  }
  for (const list of Object.values(boards)) {
    list.sort((a, b) => a.o - b.o)
    const inRound = new Map()
    for (const x of list) { inRound.set(x.round, (inRound.get(x.round) ?? 0) + 1); x.slot = inRound.get(x.round) }
    for (const x of list) x.n = inRound.get(x.round)
  }
  const main = boards.NFL ?? boards[''] ?? Object.values(boards)[0]
  const n1 = Math.max(1, main.filter(x => x.round === 1).length), nNow = H.SPORT[S.id].teams.length
  const max = main[main.length - 1].o
  const info = {
    boards, main, n1, max, rounds: Math.max(...main.map(x => x.round)),
    scale: o => clamp(Math.round(o * n1 / nNow), 1, max), unscale: o => Math.max(1, Math.round(o * nNow / n1)),
    label: o => { const x = main.find(y => y.o >= o) ?? main[main.length - 1]; return { round: x.round, slot: x.slot, n: x.n } },
  }
  return (E.draftInfo = info)
}
// the era table's own draft rules, laid over the base table's (career.js: stockOf, pickLabel, band, maxPick, rookie deals)
function eraDraftRules(B, T) {
  const info = () => eraDraftInfo(T)
  const year = T.era.year, optionFrom = T.isBucket ? 1998 : 2011
  return {
    ...B.draft,
    info,
    get rounds() { return info()?.rounds ?? B.draft.rounds },
    get maxPick() { return info()?.max ?? null },
    label: o => info()?.label(o) ?? null,
    // today's window for his overall, moved onto that draft's size (a 14-club first round is 14 picks long)
    stock: (ovr, pos, c) => { const I = info(), w = B.draft.stock(ovr, pos, c); return I ? [I.scale(w[0]), Math.max(I.scale(w[0]), I.scale(w[1]))] : w },
    // (money stays in today's dollars inside the engine; no team option on a rookie deal before there was one)
    // (and as long as the deals of the day ran: eraRookieYears)
    rookie: o => { const I = info(), k = B.draft.rookie(I ? I.unscale(o) : o), pay = T.isBucket ? hoopRookiePay(T, o, I?.n1 ?? 14, year) : null, yrs = eraRookieYears(T, o, I?.n1 ?? (T.isBucket ? 14 : 26), year); return { ...k, ...(pay != null ? { perYear: pay } : {}), ...(yrs ? { years: yrs, left: yrs } : {}), option: !!k.option && year >= optionFrom } },
  }
}
// HOW LONG A ROOKIE SIGNED FOR. Football before free agency's first rules (1977): a one-year deal with the club's option
// year behind it for most, two years for the early rounds; four-year rookie deals came with the eighties. Basketball
// before the rival league (1967): one or two years, the first round two; the bidding war's multi-year deals after it
// (Hayes four, Abdul-Jabbar five) are the table's own. null: the table's own length.
function eraRookieYears(T, o, n1, year) {
  // (o 0: a territorial pick, basketball through 1965, a first-rounder's deal)
  if (T.era?.custom || !(o >= 0)) return null
  if (!T.isBucket && year <= 1976) return o <= 2 * n1 ? 2 : 1
  if (T.isBucket && year <= 1966) return o <= n1 ? 2 : 1
  return null
}
// A basketball rookie's deal before 1985, in the dollars of his draft: today's scale moved onto the old money put a
// first pick at $17,000 in 1965 and a second-rounder at $5,300, under the league's own floor. What they drew: the
// top pick about one and a half times the average man (1965-66: $25-30,000), then the rival league's bidding war (Hayes
// $440,000 over four years in 1968, Abdul-Jabbar $1.4M over five in 1969, Lanier and Maravich in 1970), the merger's
// easing (1977), Bird's $650,000 a year in 1979, Olajuwon's and Jordan's near a million in 1984. The rest of the first
// round by its place in it; later rounds at about the league's minimum ($7,000 in the sixties, $65,000 by 1984).
// [year, the first pick's pay a year] and [year, the minimum]; held in today's money inside the engine (eraToday).
const HOOP_ROOKIE_TOP = [[1960, 20000], [1965, 28000], [1967, 60000], [1968, 110000], [1969, 250000], [1975, 350000], [1977, 250000], [1979, 500000], [1982, 650000], [1984, 1000000]]
const HOOP_MIN = [[1960, 6000], [1965, 7000], [1970, 13500], [1976, 30000], [1980, 40000], [1984, 65000]]
const lerpYear = (L, y) => { if (y <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (y <= L[i][0]) { const [y0, v0] = L[i - 1], [y1, v1] = L[i]; return v0 + (v1 - v0) * (y - y0) / (y1 - y0) } return L[L.length - 1][1] }
function hoopRookiePay(T, o, n1, year) {
  if (T.era?.custom || year >= 1985 || !(o >= 1)) return null
  const top = lerpYear(HOOP_ROOKIE_TOP, year), floor = lerpYear(HOOP_MIN, year)
  const share = o === 1 ? 1 : o <= n1 ? 0.75 - 0.4 * (o - 2) / Math.max(1, n1 - 2) : o <= 2 * n1 ? 0.28 : 0
  return Math.round(eraToday(T.id, Math.max(floor, top * share), year) * 100) / 100
}
// that season's dollars → $M in today's money (eraDollars turned round)
export function eraToday(sport, d, year) {
  const v = d / 1e6 / moneyFactor(sport, year), P = PIVOT[sport]
  if (!P || !(v > 0)) return v
  const k = spreadOf(sport, year, v < P)
  return k === 1 ? v : P * Math.pow(v / P, 1 / k)
}

// ── the standings and the playoffs ───────────────────────────────────────────
// Who gets in and the bracket follow the season's own format: so many clubs a conference (or a league, before the
// merger), the division winners seeded first, byes for the top seeds, the rounds by their names that year, and
// basketball's series as long as each round was (no play-in). The other clubs finish about where they really did
// (their real records, a seeded win or two either way), so the strong real clubs are the ones in his way.
const AFL_NFL = {   // 1966-69: [clubs in, rounds before the Super Bowl]
  NFL: y => (y <= 1966 ? [2, ['NFL Championship']] : [4, ['Conference Championship', 'NFL Championship']]),
  AFL: y => (y <= 1968 ? [2, ['AFL Championship']] : [4, ['Divisional Playoff', 'AFL Championship']]),
}
const NOW_ROUNDS = { nfl: ['Wild Card', 'Divisional', 'Conference Championship'], bucket: ['First Round', 'Conference Semifinals', 'Conference Finals'] }
export function eraPlayoffFormat(S, short) {
  const E = S.era, F = E.format ?? {}, hoops = !!S.isBucket
  const me = S.teams.find(t => t.short === short) ?? S.teams[0]
  const lg = leagueOf(S, me.short)
  const pool = lg ? S.teams.filter(t => leagueOf(S, t.short) === lg) : S.teams.filter(t => t.conf === me.conf)
  const rest = S.teams.filter(t => !pool.includes(t))
  const confs = lg ? 2 : new Set(S.teams.map(t => t.conf)).size
  let P, names, lens
  const finalName = hoops ? 'NBA Finals' : 'Super Bowl'
  if (E.custom) {
    // an imported league: today's shape, cut to its size (about seven clubs in sixteen; eight in fifteen)
    P = clamp(Math.round(pool.length * (hoops ? 8 / 15 : 7 / 16)), 1, hoops ? 8 : 7)
    if (rest.length && P < 1) P = 1
    const R = Math.max(rest.length ? 0 : 1, Math.ceil(Math.log2(Math.max(1, P))))
    names = [...NOW_ROUNDS[S.id].slice(NOW_ROUNDS[S.id].length - Math.min(R, 3)), finalName]
    if (!rest.length) names = names.slice(1).length ? names.slice(1) : [finalName]
    lens = names.map(() => 7)
  } else if (lg) {
    // (the file's own count and round names for each league when it has them: seedsBy / roundsBy)
    const [n, before] = AFL_NFL[lg](E.season), fin = (F.rounds ?? []).slice(-1)[0] ?? finalName
    P = Number(F.seedsBy?.[lg]) || n; names = Array.isArray(F.roundsBy?.[lg]) && F.roundsBy[lg].length ? [...F.roundsBy[lg]] : [...before, typeof fin === 'string' ? fin : fin?.name ?? finalName]; lens = names.map(() => 1)
    // (the title game between the two leagues went by its own name then, the AFL-NFL World Championship Game; the clean
    // build turns "Super Bowl" into "Championship", which read as a second league title right after the AFL or NFL one)
    names = names.map(x => (x === 'Super Bowl' ? 'World Championship Game' : x))
  } else {
    const rs = (F.rounds ?? []).map(r => (typeof r === 'string' ? { name: r, bestOf: 7 } : { name: r.name, bestOf: r.bestOf ?? 7 }))
    names = rs.length ? rs.map(r => r.name) : [...NOW_ROUNDS[S.id], finalName]; lens = rs.length ? rs.map(r => r.bestOf) : names.map(() => 7)
    P = Number(hoops ? F.playoffTeams : F.seeds) || (hoops ? 8 : 6)
    // (a count for the whole league: split between its conferences)
    if (confs > 1 && (P > pool.length || P * confs > S.teams.length)) P = Math.round(P / confs)
    // (counted by division, the file says: every division of the conference sends that many)
    else if (F.by === 'division') P *= Math.max(1, new Set(pool.map(t => t.div)).size)
  }
  const R = rest.length ? names.length - 1 : names.length       // rounds inside the conference (a one-conference league: all of them)
  P = clamp(P, 1, Math.min(pool.length, 2 ** R))
  const byes = !E.custom && !lg && Number.isFinite(F.byes) && F.byes <= P && (P - F.byes) % 2 === 0 ? F.byes : Math.max(0, 2 ** R - P)
  return { P, byes, names, lens, R, pool: pool.map(t => t.short), rest: rest.map(t => t.short), final: names[names.length - 1], lg }
}
// the season's table as his club finished it: every club's wins, and the playoff field in seed order
export function eraStandings(S, c, wins, G = eraGames(S)) {
  const fmt = eraPlayoffFormat(S, c.team)
  const pct = t => { const g = (t.w ?? 0) + (t.l ?? 0) + (t.t ?? 0); return g ? ((t.w ?? 0) + (t.t ?? 0) / 2) / g : null }
  const row = t => {
    const r = seeded(`${c.seed}-stand-${c.year}-${t.short}`), noise = (r() + r() - 1) * 0.09, tie = r()
    if (t.short === c.team) return { short: t.short, conf: t.conf, div: t.div, w: wins, tie, me: true }
    // (an imported league has no records: each club by its roster's rating, 1-10)
    const p = pct(t) ?? clamp(0.5 + ((t.off + t.def) / 2 - 5.5) * 0.09, 0.1, 0.9)
    return { short: t.short, conf: t.conf, div: t.div, w: clamp(Math.round(G * clamp(p + noise, 0.02, 0.98)), 0, G), tie }
  }
  const order = (a, b) => b.w - a.w || b.tie - a.tie
  // (his wins are other clubs' losses: a division rival, who met him twice in football, can't have won the games he
  // lost to him, and nobody finishes ahead of a club that lost one game or none)
  const mine0 = S.teams.find(t => t.short === c.team), share = wins / Math.max(1, G)
  const fit = x => { if (x.me) return x; const twice = !S.isBucket && mine0 && x.conf === mine0.conf && x.div && x.div === mine0.div; let cap = G - Math.round((twice ? 2 : 0) * share); if (share >= 0.9 && shorts0.includes(x.short)) cap = Math.min(cap, wins - (share >= 0.999 ? 1 : 0)); return x.w > cap ? { ...x, w: Math.max(0, cap) } : x }
  const shorts0 = fmt.pool
  const field = shorts => {
    const rows = S.teams.filter(t => shorts.includes(t.short)).map(row).map(fit).map(x => (x.me && share >= 0.9 ? { ...x, tie: 2 } : x)).sort(order)
    const P = clamp(shorts === fmt.pool ? fmt.P : Math.min(fmt.P, rows.length), 1, rows.length)
    const divs = [...new Set(rows.map(x => `${x.conf}|${x.div}`))]
    const winners = divs.length > 1 ? divs.map(d => rows.find(x => `${x.conf}|${x.div}` === d)).sort(order).slice(0, P) : []
    const wild = rows.filter(x => !winners.includes(x)).slice(0, P - winners.length)
    return { rows, seeds: [...winners, ...wild] }
  }
  const mine = field(fmt.pool), other = fmt.rest.length ? field(fmt.rest) : null
  const seed = mine.seeds.findIndex(x => x.me) + 1
  return { fmt, rows: mine.rows, seeds: mine.seeds, other: other?.seeds ?? [], seed: seed || null, made: seed > 0, hasBye: seed > 0 && seed <= fmt.byes }
}
// the fewest wins that put his club in this season (the table is fixed by the season's seed, so it only rises with wins)
const CUT = new Map()
export function eraMade(S, c, wins, G = eraGames(S)) {
  const id = `${S.key}|${c.seed}|${c.year}|${c.team}|${G}`
  if (!CUT.has(id)) { let cut = G + 1; for (let w = 0; w <= G; w++) if (eraStandings(S, c, w, G).made) { cut = w; break } if (CUT.size > 200) CUT.clear(); CUT.set(id, cut) }
  return wins >= CUT.get(id)
}
// His road: [{ name, bestOf, opp (the club's id), home, fin }], from his first game on. The rest of the bracket is
// played out seeded (the better seed about three times in five), re-seeded each round as the leagues did.
export function eraPlayoffPlan(S, c, wins, G = eraGames(S)) {
  const st = eraStandings(S, c, wins, G), { fmt } = st
  if (!st.made) return null
  const r = seeded(`${c.seed}-eraplan-${c.year}`), me = st.seed
  let alive = st.seeds.map((_, i) => i + 1)
  const plan = []
  for (let ri = 0; ri < fmt.R; ri++) {
    const sit = ri === 0 ? alive.filter(s => s <= fmt.byes) : []
    let play = alive.filter(s => !sit.includes(s)).sort((a, b) => a - b)
    const extra = play.length % 2 ? [play.shift()] : []   // (an odd field: the best seed left sits this round)
    const next = [...sit, ...extra]
    for (let k = 0; k < play.length / 2; k++) {
      const a = play[k], b = play[play.length - 1 - k]
      if (a === me || b === me) { const o = a === me ? b : a; plan.push({ name: fmt.names[ri], bestOf: fmt.lens[ri], opp: st.seeds[o - 1].short, home: me < o, seed: o }); next.push(me) }
      else next.push(r() < 0.62 ? a : b)
    }
    alive = next
  }
  const fin = fmt.names[fmt.names.length - 1], last = fmt.lens[fmt.lens.length - 1]
  if (fmt.rest.length) {
    const o = st.other[Math.min(st.other.length - 1, Math.floor(r() * Math.min(3, st.other.length)))]
    // (football's title game is on a neutral field; basketball's Finals open at the club with the better record)
    if (o) plan.push({ name: fin, bestOf: last, opp: o.short, home: S.isBucket ? wins >= o.w : null, fin: true })
  } else if (plan.length) plan[plan.length - 1].fin = true
  return { plan, seed: me, hasBye: st.hasBye, fmt }
}

// ── the stat environment ─────────────────────────────────────────────────────
// How that season's league played against today's, per club per game (see THE STAT BOUNDARY at the top). K: the
// multiplier for each kind of number, era over today.
function ratios(S) {
  const E = S?.era
  if (!E || E.custom) return null
  if (E.K !== undefined) return E.K
  const e = E.env ?? {}, n = NOW[S.id], q = (a, b, d = 1) => (Number.isFinite(a) && a > 0 && b > 0 ? a / b : d)
  const G = eraGames(S)
  if (S.isBucket) {
    // (a star's scoring moves less than the league's: half the league's swing. The boards: a guard's with the league's, a
    // big man's by nearly its square: the missed shots of the day went to a few centers, 22 and 24 a night at the top)
    const lg = q(e.ppg, n.ppg)
    return (E.K = { G, gk: n.games / G, pts: Math.sqrt(lg), reb: q(e.rpg, n.rpg), rebBig: q(e.rpg, n.rpg) ** 1.9, ast: q(e.apg, n.apg), fg: q(e.fgPct, n.fgPct), ft: q(e.ftPct, n.ftPct), score: lg, three: E.format.threePoint !== false && (e.tpa ?? 0) > 0, tp: q(e.tpPct, n.tpPct), steals: E.season >= SINCE.bucket.steals })
  }
  const P = q(e.passYpg, n.passYpg), C = q(e.cmpPct, n.cmpPct), A = q(e.passAttPg, n.passAttPg), T = q(e.ppg, n.ppg)
  const I = q(e.intPct, n.intPct) * A, R = q(e.rushYpg, n.rushYpg), RA = q(e.rushAttPg, n.rushAttPg), SK = q(e.sackPg, n.sackPg)
  const inc = clamp((100 - (e.cmpPct ?? n.cmpPct)) / (100 - n.cmpPct), 0.5, 2) * A
  // (ID: a defender's interceptions. The league threw twice as many, but the best ball hawks of the day took nine or ten,
  // not twice today's leaders' count: most of the swing, not all of it)
  // (QR: quarterbacks ran far less: Bobby Douglass's 968 yards in 1972 stood 34 years. The top runners at the spot
  // made 300 to 450 a year in the late sixties and 450 to 650 in the late nineties (Cunningham, Young, McNair), where
  // today's make 800 to 1,200: under half of today's then, about three fifths by 2000, all of it from Vick's years on)
  return (E.K = { G, gk: n.games / G, P, C, A, T, I, ID: I ** 0.7, QR: lerpQR(E.season), season: E.season, noOT: E.season < SINCE.nfl.overtime, R, RA, SK, AC: A * C, PB: inc, FG: q(e.fgPct, n.fgPct), Y: q(e.ypc, n.ypc), one: 1 })
}
const QR_AT = [[1966, 0.42], [1985, 0.5], [2000, 0.58], [2010, 0.75], [2018, 1]]
const lerpQR = y => { let k = 0; while (k < QR_AT.length - 2 && QR_AT[k + 1][0] <= y) k++; const [a, va] = QR_AT[k], [b, vb] = QR_AT[k + 1]; return va + (vb - va) * clamp((y - a) / (b - a), 0, 1) }
// which multiplier a number takes, by its name: a game line's, a season line's (lib/career.js seasonStats) and the
// award ballots' short keys (lib/careerAwards.js)
const FB_KEY = {
  passYds: 'P', recYds: 'P', ydsA: 'P', py: 'P', ryd: 'P',
  tds: 'T', rushTDs: 'T', recTDs: 'T', tdA: 'T', ptd: 'T', rtd: 'T', rctd: 'T',
  ints: 'I', int: 'I', dint: 'I',
  rushYds: 'R', ry: 'R', carries: 'RA',
  rec: 'AC', recs: 'AC', cmpA: 'AC', rc: 'AC', targets: 'A', tgtA: 'A', qbHits: 'A', qbh: 'A', prs: 'A', pressures: 'A',
  sacks: 'SK', sacksA: 'SK', sck: 'SK', pbus: 'PB', pds: 'PB', pbu: 'PB',
}
const HOOP_KEY = { pts: 'pts', ppg: 'pts', reb: 'reb', rpg: 'reb', ast: 'ast', apg: 'ast' }
const FB_RATE = new Set(['rating', 'compPct', 'ypc', 'ypr', 'rtgA', 'grade', 'passGrade', 'runGrade', 'fgPct', 'long', 'snaps'])
const HOOP_RATE = new Set(['ppg', 'rpg', 'apg', 'spg', 'bpg'])
// a defender's picks take their own multiplier
const hoopKey = (k, pos) => { const key = HOOP_KEY[k]; return key === 'reb' && pos === 'big' ? 'rebBig' : key }
const keyFor = (k, pos) => { const key = FB_KEY[k]; return key === 'I' && (pos === 'db' || pos === 'lb' || k === 'dint') ? 'ID' : key }
const frac = (seedText, v) => { const lo = Math.floor(v), f = v - lo; return f > 1e-9 && (hashN(seedText) % 1000) / 1000 < f ? lo + 1 : lo }
const passerRating = (cmp, att, yds, td, int) => { if (!att) return 0; const a = clamp(((cmp / att) - 0.3) * 5, 0, 2.375), b = clamp((yds / att - 3) * 0.25, 0, 2.375), c2 = clamp((td / att) * 20, 0, 2.375), d = clamp(2.375 - (int / att) * 25, 0, 2.375); return Math.round(((a + b + c2 + d) / 6) * 1000) / 10 }
// THE CEILINGS OF THE DAY. A strong build's season can run past anything the era saw (2,200 rushing yards in 14 games,
// 22 interceptions). Where a season total passes nine tenths of the mark that stood that year, the part above it counts
// a quarter: the record can still fall, by a little, in a great year. [game key, the mark's id in LOG, a floor mark]
// [game key, the mark's id in LOG, a floor mark, where the squeeze starts (of the mark), what a unit past it counts]
const CAPS = {
  qb: [['passYds', 'passyds'], ['tds', 'passtd'], ['rushYds', 'qbrush', 760]],
  rb: [['carries', null, 370, 0.88, 0.2], ['rushYds', 'rushyds'], ['rushTDs', 'rushtd'], ['recs', null, 70]],
  wr: [['recYds', 'recyds'], ['rec', 'recs'], ['recTDs', 'rectd', null, 0.8, 0.25]],
  te: [['recYds', 'te:recyds'], ['rec', 'terec', 75], ['recTDs', 'te:rectd', null, 0.75, 0.2]],
  db: [['ints', null, 14, 0.66, 0.2]], lb: [['ints', null, 9, 0.7, 0.25], ['sacks', null, 16, 0.75, 0.25]], dl: [['sacks', 'sacks', 22, 0.72, 0.2]],
}
const markAt = (id, y, floor = null) => { const log = id ? LOG[id] : null, hit = log ? [...log].reverse().find(([yr]) => yr < y) : null; return hit ? hit[1] : floor }
// the squeeze over a set of games: `fixed` (played, or decided by a moment) stand as they are and count toward the
// total; the rest are scaled so the season lands where the ceiling puts it
function squeeze(K, pos, games, open) {
  for (const [gk, id, floor, atK = 0.9, slope = 0.25] of CAPS[pos] ?? []) {
    const mark = markAt(id, K.season, floor)
    if (!mark) continue
    const live = games.map((g, i) => i).filter(i => games[i] && !games[i].sat && (games[i][gk] ?? 0) > 0)
    const F = live.filter(i => !open(i)).reduce((s, i) => s + games[i][gk], 0), U = live.filter(open).reduce((s, i) => s + games[i][gk], 0)
    const total = F + U, at = mark * atK
    if (total <= at || U <= 0) continue
    const k = Math.max(0, at + (total - at) * slope - F) / U
    if (k >= 1) continue
    for (const i of live.filter(open)) {
      const g = games[i], v = g[gk] * k
      const out = { ...g, [gk]: gk === 'sacks' ? Math.round(v * 2) / 2 : Math.abs(g[gk]) >= 20 ? Math.round(v) : frac(`cap|${gk}|${g.wk}|${g[gk]}|${g.opponent}`, v) }
      // (fewer carries are fewer yards: the same yards a carry; fewer yards alone are the same carries, a worse average)
      if (gk === 'carries' && g.rushYds) out.rushYds = Math.round(g.rushYds * k)
      if (gk === 'carries') out.carries = Math.max(1, out.carries)
      games[i] = out
    }
  }
}
function softCaps(K, pos, games) { squeeze(K, pos, games, () => true) }
// THE SEASON AS THE DIRECTOR BUILDS IT (lib/seasonDirector.js resplice). A season is not one draw: hot and cold
// stretches and the cards re-draw its games, each a real game, and the best of several draws can add up to a year
// nobody had (27 sacks, 22 interceptions). So the ceiling is held on the season the director holds, every time it
// re-draws: the games already played stand, the ones to come are squeezed. A kicker: his season's percentage held
// under what the best legs of the day made (the league's, and about 20 points).
// THE CAREERS OF THE DAY. A great build kept at the top for fifteen or twenty seasons piled up more than anyone of
// the era ever had (62,000 passing yards by 1985, when Tarkenton's 47,003 was the record; 60 interceptions by a
// linebacker, whose record is Shinnick's 37; 38,000 points by 1984, Chamberlain's 31,419 the most). So a career is
// held near the best of the day the way a season is: once his total passes nine tenths of the most any man of that
// time had, what he adds counts about a third. The record can still fall, by a little, at the end of a great career.
// [game key, his career total's key, the mark] by position; the marks: [from season, the most any man had then]
// (the record holder's final total, the level that was there to chase). Basketball's by the year the season ended.
const CAREER_CAPS = {
  qb: [['passYds', 'passYds', 'passyds'], ['tds', 'tds', 'passtd'], ['rushYds', 'rushYds', 'qb-rush', true]],
  rb: [['rushYds', 'rushYds', 'rushyds'], ['rushTDs', 'tds', 'rbtd']],
  wr: [['recYds', 'recYds', 'recyds'], ['rec', 'recs', 'recs'], ['recTDs', 'tds', 'rectd']],
  te: [['recYds', 'recYds', 'te-recyds'], ['rec', 'recs', 'te-recs'], ['recTDs', 'tds', 'te-rectd']],
  db: [['ints', 'ints', 'ints']], lb: [['ints', 'ints', 'lb-ints'], ['sacks', 'sacks', 'lb-sacks']], dl: [['sacks', 'sacks', 'sacks']],
  guard: [['pts', 'pts', 'pts'], ['reb', 'reb', 'g-reb'], ['ast', 'ast', 'ast']], big: [['pts', 'pts', 'pts'], ['reb', 'reb', 'reb'], ['ast', 'ast', 'b-ast']],
}
const CAREER_MARK = {
  passyds: [[1950, 40239], [1975, 47003], [1995, 61361], [2007, 71838], [2015, 71940], [2018, 80358], [2021, 89214]],   // (Unitas, Tarkenton, Marino, Favre, Manning, Brees, Brady)
  passtd: [[1950, 290], [1975, 342], [1995, 420], [2007, 508], [2015, 539], [2018, 571], [2021, 649]],
  rushyds: [[1950, 12312], [1984, 16726], [2002, 18355]], rbtd: [[1950, 126], [1997, 145], [2002, 175]],   // (Brown, Payton, Allen, Smith)
  recyds: [[1950, 11834], [1986, 12146], [1987, 13089], [1991, 14004], [1995, 22895]], recs: [[1950, 649], [1987, 819], [1992, 940], [1995, 1549]], rectd: [[1950, 100], [1992, 197]],   // (Maynard, Joiner, Largent, Lofton, Rice; Charley Taylor, Monk)
  'te-recyds': [[1950, 7980], [2001, 10060], [2006, 15127]], 'te-recs': [[1950, 662], [2001, 815], [2006, 1325]], 'te-rectd': [[1950, 47], [2001, 62], [2006, 111]],   // (Newsome, Sharpe, Gonzalez)
  ints: [[1950, 79], [1979, 81]], 'lb-ints': [[1950, 37]], 'lb-sacks': [[1950, 132.5], [1999, 160]], sacks: [[1950, 173.5], [1999, 198], [2003, 200]],   // (Tunnell, Krause; Shinnick; Taylor, Greene; Jones, White, Smith)
  pts: [[1950, 31419], [1984, 38387], [2023, 42184]], reb: [[1950, 23924]], ast: [[1950, 9887], [1991, 10141], [1995, 15806]],   // (Chamberlain, Abdul-Jabbar, James; Robertson, Johnson, Stockton)
  'qb-rush': [[1950, 3128], [1972, 3674], [1992, 4928], [2011, 6109]],   // (a quarterback's rushing yards: Rote, Tarkenton, Cunningham, Vick)
  fgm: [[1950, 335], [1983, 373], [1995, 383], [2000, 538], [2006, 565], [2018, 599]],   // (Blanda, Stenerud, Lowery, G. Anderson, M. Andersen, Vinatieri)
  'g-reb': [[1950, 7804], [2008, 8725]], 'b-ast': [[1950, 5660]],   // (a guard's boards: Robertson's, Kidd's, Westbrook's; a big man's assists: Abdul-Jabbar's)
}
// (owner 12-19, a player's report: "60s stats drop sharply after 30 with no real ratings change; points fall about 20
// after the first key moment". The old hold cut every game still to come to a third once he passed nine tenths of the
// mark, and only on a re-draw, so a season fell off a cliff at its first moment.) Now it is one gentle factor a season,
// set from his total before the season and the same for every game of it, opening games included: nothing below
// CAREER_FROM of the mark, then easing, CAREER_EASE off for every share of the mark past it, never under CAREER_MIN.
const CAREER_FROM = 0.85, CAREER_EASE = 0.8, CAREER_MIN = 0.6, CAREER_AT = 0.9   // (CAREER_AT: a kicker's, below)
const careerMark = (id, y) => { const L = CAREER_MARK[id]; let v = null; for (const [yr, n] of L ?? []) if (yr <= y) v = n; return v }
export const careerEase = (share, slope = 1) => (share <= CAREER_FROM ? 1 : Math.max(1 - (1 - CAREER_MIN) * slope, 1 - (share - CAREER_FROM) * CAREER_EASE * slope))
function careerSqueeze(pos, games, open, before, y) {
  // (a quarterback's running eases twice as fast: the legs go before the arm)
  for (const [gk, ck, id, legs] of CAREER_CAPS[pos] ?? []) {
    const mark = careerMark(id, y)
    if (!mark) continue
    const k = careerEase((before?.[ck] ?? 0) / mark, legs ? 2 : 1)
    if (k >= 1) continue
    for (const i of games.map((g, i) => i).filter(i => games[i] && !games[i].sat && (games[i][gk] ?? 0) > 0 && open(i))) {
      const g = games[i], v = g[gk] * k
      games[i] = { ...g, [gk]: gk === 'sacks' ? Math.round(v * 2) / 2 : Math.abs(g[gk]) >= 20 ? Math.round(v) : frac(`ccap|${gk}|${g.wk}|${g[gk]}|${g.opponent}`, v) }
    }
  }
}
// A KICKER (the same holds, on his field goals): past nine tenths of the most any kicker of the day made in a season
// (Turner's 34 in 1968, Akers's 44 in 2011), or had in a career (Stenerud's 373, Vinatieri's 599), the kicks still to
// come go away, made and missed alike (the drive ended another way: his percentage holds). Never a kick that won or
// tied a game, or one a moment decided.
function dropKicks(games, open, room, slope, tag) {
  const live = games.map((g, i) => i).filter(i => games[i] && !games[i].sat && Array.isArray(games[i].kicks) && (games[i].fgm ?? 0) > 0)
  const F = live.filter(i => !open(i)).reduce((s, i) => s + games[i].fgm, 0), U = live.filter(open).reduce((s, i) => s + games[i].fgm, 0)
  const left = Math.max(0, room - F)
  if (U <= left || U <= 0) return
  const drop = 1 - (left + (U - left) * slope) / U
  for (const i of live.filter(open)) {
    const g = games[i], last = g.gw ? g.kicks.map(k => !!k.good).lastIndexOf(true) : -1
    const kicks = g.kicks.filter((k, j) => k.why || j === last || (hashN(`${tag}|${g.wk}|${j}|${k.d}|${g.opponent}`) % 1000) / 1000 >= drop)
    if (kicks.length === g.kicks.length) continue
    const fgm = kicks.filter(k => k.good).length, lost = (g.fgm ?? 0) - fgm
    games[i] = { ...g, kicks, fgm, fga: Math.max(fgm, (g.fga ?? 0) - (g.kicks.length - kicks.length)), pts: Math.max(0, (g.pts ?? 0) - 3 * lost), long: Math.max(0, ...kicks.filter(k => k.good).map(k => k.d)) }
  }
}
const K_SLOPE = 0.2
function kSqueeze(games, open, before, y) {
  const season = markAt('kfg', y, 30)
  dropKicks(games, open, season * 0.9, 0.25, 'kcap')
  const mark = before ? careerMark('fgm', y) : null
  if (mark) dropKicks(games, open, mark * CAREER_AT - (before.fgm ?? 0), K_SLOPE, 'kccap')
}
// before: his career totals before this season (lib/career.js careerTotals stats)
export function eraShape(S, pos, before = null) {
  const K = ratios(S)
  if (!K) return null
  if (S.isBucket) return before ? (games, from = 0, locked = []) => careerSqueeze(pos, games, i => i >= from && !locked.includes(i), before, S.era.season) : null
  return (games, from = 0, locked = []) => {
    const open = i => i >= from && !locked.includes(i)
    if (pos !== 'k') { squeeze(K, pos, games, open); if (before) careerSqueeze(pos, games, open, before, K.season); return }
    kSqueeze(games, open, before, K.season)
    const lg = (S.era.env?.fgPct ?? NOW.nfl.fgPct), top = Math.min(96, lg + 20)
    const tot = () => games.reduce((a, g) => (g && !g.sat ? [a[0] + (g.fgm ?? 0), a[1] + (g.fga ?? 0)] : a), [0, 0])
    let [m, a] = tot()
    if (a < 12 || m / a * 100 <= top) return
    // (the longest makes still to come turn into misses, never a kick that won a game)
    const cands = []
    games.forEach((g, i) => { if (!g || g.sat || !open(i) || !Array.isArray(g.kicks)) return; const last = g.gw ? g.kicks.map(k => !!k.good).lastIndexOf(true) : -1; g.kicks.forEach((k, j) => { if (k.good && j !== last && !k.why) cands.push({ i, j, d: k.d }) }) })
    cands.sort((x, y) => y.d - x.d || x.i - y.i)
    for (const c of cands) {
      if (m / a * 100 <= top) break
      const g = games[c.i], kicks = g.kicks.map((k, j) => (j === c.j ? { ...k, good: false } : k))
      games[c.i] = { ...g, kicks, fgm: Math.max(0, (g.fgm ?? 0) - 1), pts: Math.max(0, (g.pts ?? 0) - 3), long: Math.max(0, ...kicks.filter(k => k.good).map(k => k.d)) }
      m--
    }
  }
}
// the season fields that are sums of game fields (lib/seasonDirector.js COUNTS, the football ones the conversion moves)
const FB_SUMS = {
  qb: { seasonPassYds: 'passYds', seasonTDs: 'tds', seasonINTs: 'ints', seasonRushYds: 'rushYds', seasonRushTDs: 'rushTDs', seasonSacks: 'sacks' },
  rb: { seasonRushYds: 'rushYds', seasonRushTDs: 'rushTDs', seasonCarries: 'carries', seasonRecYds: 'recYds', seasonRecTDs: 'recTDs', seasonRecs: 'recs' },
  wr: { seasonRecs: 'rec', seasonRecYds: 'recYds', seasonRecTDs: 'recTDs', seasonTargets: 'targets' },
  db: { seasonINTs: 'ints', seasonPBUs: 'pbus', seasonTgtA: 'tgtA', seasonCmpA: 'cmpA', seasonYdsA: 'ydsA', seasonTdA: 'tdA' },
  dl: { seasonSacks: 'sacks', seasonQBHits: 'qbHits', seasonPBUs: 'pbus' },
  lb: { seasonSacks: 'sacks', seasonQBHits: 'qbHits', seasonPDs: 'pds', seasonINTs: 'ints' },
  ol: { seasonPressures: 'pressures', seasonSacksAllowed: 'sacks' },
}
FB_SUMS.te = FB_SUMS.wr
// A FINAL SCORE AT THE SCORING OF THE DAY (football). The sims score at today's rate (22.9 a club a game); 1977's league
// scored 17.2. The loser's points move with the league's, the margin holds when it was one score (a field goal game
// stays one) and moves with the league's when it wasn't, and both land on football scores (touchdowns and field goals:
// no 1, 2, 4, 5, 8 or 11). Who won never changes. mine: his club's own floor (his touchdowns are on the board).
// (only where the league's scoring was really another game's: the seventies' 17 to 19 a club. Within an eighth of
// today's, 1966-69 and everything from 1978 on, the sims' finals stand as they are)
export const SCORE_GAP = 0.12
const okFB = n => { if (n === 0) return true; if (n < 3) return false; for (let a = Math.floor(n / 7); a >= 0; a--) if ((n - 7 * a) % 3 === 0) return true; return false }
const upFB = n => { let v = Math.max(0, Math.ceil(n)); while (!okFB(v)) v++; return v }
function fbScore(my, opp, T, won, floor = 0) {
  if (!(Math.abs(T - 1) >= SCORE_GAP)) return [my, opp]
  const W = Math.max(my, opp), L = Math.min(my, opp), m0 = Math.max(1, W - L)
  const L1 = Math.max(0, Math.round(L * T)), m1 = m0 <= 8 ? m0 : Math.max(9, Math.round(m0 * T))
  let lo = null, hi = null
  search: for (const dm of [0, 1, -1, 2, -2, 3]) { const m = m1 + dm; if (m < 1 || (m0 <= 8) !== (m <= 8)) continue; for (let d = 0; d <= 6; d++) for (const v of [L1 - d, L1 + d]) if (v >= 0 && okFB(v) && okFB(v + m)) { lo = v; hi = v + m; break search } }
  if (lo == null) { lo = upFB(L1); hi = upFB(lo + m1) }
  let a = won ? hi : lo, b = won ? lo : hi
  if (a < floor) { const d = upFB(floor) - a; a += d; if (!won) { b = upFB(b + d); if (b <= a) b = upFB(a + 1) } }
  if (won && a <= b) a = upFB(b + 1)
  return [a, b]
}
// a simulated season, today's numbers → that season's (football)
function fbToEra(K, pos, f) {
  if (!f?.games) return f
  if (pos === 'k') return kToEra(K, f)
  const sums = FB_SUMS[pos] ?? {}
  const games = f.games.map((g, i) => {
    const out = { ...g }
    for (const k of Object.keys(g)) {
      const key = keyFor(k, pos)
      if (!key || typeof g[k] !== 'number' || !g[k]) continue
      if (pos === 'ol' && k === 'sacks') { out[k] = frac(`${i}|${k}|${g[k]}|${g.opponent}`, g[k] * K.SK); continue }
      const v = g[k] * K[key]
      out[k] = Math.abs(g[k]) >= 20 ? Math.round(v) : k === 'sacks' ? Math.round(v * 2) / 2 : frac(`${i}|${k}|${g[k]}|${g.opponent}|${g.mySc}`, v)
    }
    // (a back's or a receiver's yards never without the carries or the catches to make them)
    if (out.recYds > 0 && out.rec === 0) out.rec = 1
    if (out.recYds > 0 && out.recs === 0) out.recs = 1
    if (typeof g.mySc === 'number' && typeof g.oppSc === 'number' && g.mySc !== g.oppSc) {
      const tds = (out.tds ?? 0) + (out.rushTDs ?? 0) + (out.recTDs ?? 0) + (out.pickSixes ?? 0) + (out.retTDs ?? 0)
      ;[out.mySc, out.oppSc] = fbScore(g.mySc, g.oppSc, K.T, g.mySc > g.oppSc, tds ? (g.mySc * K.T >= 6 * tds ? 0 : 7 * tds) : 0)
    }
    return out
  })
  if (pos === 'qb') for (const g of games) { if (g.rushYds) g.rushYds = Math.round(g.rushYds * K.QR); if (g.rushTDs) g.rushTDs = frac(`qr|${g.wk}|${g.rushTDs}|${g.opponent}`, g.rushTDs * K.QR) }
  softCaps(K, pos, games)
  const out = { ...f, games }
  for (const [sk, gk] of Object.entries(sums)) if (f[sk] != null) out[sk] = games.reduce((s, g) => s + (g.sat ? 0 : g[gk] ?? 0), 0)
  if (pos === 'qb') {
    const att = Math.round((f.seasonAttempts ?? 0) * K.A), cmp = Math.min(att, Math.round((f.seasonCompletions ?? 0) * K.AC))
    out.seasonAttempts = att; out.seasonCompletions = cmp
    out.seasonCompPct = att ? Math.round(cmp / att * 1000) / 10 : f.seasonCompPct
    const was = f.seasonRating || 1
    out.seasonRating = att ? passerRating(cmp, att, out.seasonPassYds, out.seasonTDs, out.seasonINTs) : f.seasonRating
    for (const g of games) if (typeof g.rating === 'number') g.rating = Math.round(clamp(g.rating * out.seasonRating / was, 0, 158.3))
  }
  if (pos === 'rb') { if (out.seasonCarries) out.seasonYPC = Math.round(out.seasonRushYds / out.seasonCarries * 10) / 10; out.hundredYardGames = games.filter(g => (g.rushYds ?? 0) >= 100).length }
  if (pos === 'wr' || pos === 'te') { if (out.seasonRecs) out.seasonYPR = Math.round(out.seasonRecYds / out.seasonRecs * 10) / 10; out.hundredYardGames = games.filter(g => (g.recYds ?? 0) >= 100).length; if (typeof f.catchRate === 'number') out.catchRate = Math.round(f.catchRate * K.C * 10) / 10 }
  if (f.bestGame) out.bestGame = games.find(g => g.wk === f.bestGame.wk) ?? f.bestGame
  if (Array.isArray(f.highlights)) out.highlights = games.filter(g => f.highlights.some(h => h.wk === g.wk))
  return out
}
// A kicker: the kicks the sim made, some of them missed at the accuracy of the day, the long ones most (a chip shot
// still goes in; from 50 about one in four of today's makes). A kick that won the game stays good: the result stands.
// (how far out a kicker was sent: about 44 yards when the league made half its kicks, 55 in the mid-nineties, 60 today)
const kRange = K => Math.round(44 + 16 * clamp(((K?.FG ?? 1) - 0.6) / 0.4, 0, 1) ** 2)
// (the league's extra-point rate that season: the kick from the 2-yard line, about 96% in the sixties, 99% by the
// late nineties, all but automatic by 2014; from 2015 the 33-yarder of today, about 94%: the sim's own)
const PAT = [[1966, 0.965], [1974, 0.97], [1980, 0.975], [1985, 0.985], [1995, 0.99], [2005, 0.993], [2014, 0.996]]
const patRate = y => { if (y >= 2015) return 0.94; let k = 0; while (k < PAT.length - 2 && PAT[k + 1][0] <= y) k++; const [a, va] = PAT[k], [b, vb] = PAT[k + 1]; return va + (vb - va) * clamp((y - a) / (b - a), 0, 1) }
function kToEra(K, f) {
  if (K.FG >= 0.995 && Math.abs(K.T - 1) < SCORE_GAP && !K.noOT && K.season >= 2015) return f
  // (the extra points move with the league's touchdowns, and the final with both: his club's score is never under his own points)
  // (the extra point of the day: from the 2-yard line until 2015, a kick of about 20 yards, made at that season's
  // rate, PAT_RATE. The touchdowns, and so the tries, move with the league's scoring. A game his kick decided by a
  // point keeps the sim's tries as they were: the result never moves)
  const xp = (g, i) => {
    if (typeof g.mySc !== 'number' || g.xpa == null) return g
    const scale = Math.abs(K.T - 1) >= SCORE_GAP && g.mySc !== g.oppSc
    const xpa = scale ? frac(`${i}|xpa|${g.xpa}|${g.opponent}`, (g.xpa ?? 0) * K.T) : g.xpa
    const rate = patRate(K.season)
    let xpm = 0
    for (let j = 0; j < xpa; j++) if ((hashN(`${i}|pat|${j}|${g.opponent}|${xpa}`) % 1000) / 1000 < rate) xpm++
    const out = { ...g, xpa, xpm }
    if (scale) {
      if (g.pts != null) out.pts = 3 * (g.fgm ?? 0) + xpm
      ;[out.mySc, out.oppSc] = fbScore(g.mySc, g.oppSc, K.T, g.mySc > g.oppSc, 3 * (g.fgm ?? 0) + 7 * xpm)
      return out
    }
    const d = xpm - (g.xpm ?? 0), my = g.mySc + d
    if (!d) return g
    if (Math.sign(my - g.oppSc) !== Math.sign(g.mySc - g.oppSc)) return g
    return { ...out, mySc: my, ...(g.pts != null ? { pts: g.pts + d } : {}) }
  }
  // (before 1974 there was no overtime in the regular season. The sim's overtime games keep their results, said the way
  // they could have gone: his overtime winner is the kick at the gun, a game lost after his tying kick is a late loss)
  const noOT = g => {
    if (!K.noOT || !g.overtime) return g
    const tags = (g.tags ?? []).map(t => (t === 'OVERTIME WINNER' ? 'GAME-WINNER' : t === 'SENT IT TO OVERTIME' ? (g.won ? 'GAME-WINNER' : 'TIED IT LATE') : t))
    return { ...g, overtime: false, ...(g.tags ? { tags: [...new Set(tags)] } : {}), ...(Array.isArray(g.kicks) ? { kicks: g.kicks.map(k => (k.why === 'ot' ? { ...k, why: 'win' } : k)) } : {}) }
  }
  const games = f.games.map((g00, i) => {
    const g0 = noOT(g00)
    const g = xp(g0, i)
    if (K.FG >= 0.995 || !Array.isArray(g.kicks) || !g.kicks.length) return g
    const lastGood = g.gw ? g.kicks.map(k => !!k.good).lastIndexOf(true) : -1
    let lost = 0, gone = 0
    // (his range: nobody was sent out from 55 when the league made one kick in two. Past it, the club punts)
    const range = kRange(K)
    // (the kick that won it stands, from no farther than a leg of the day was sent out: a 62-yard winner in 1966 is from 52)
    const far = range + 7
    const kicks = g.kicks.filter((k, j) => { if (k.d <= range || j === lastGood) return true; gone++; if (k.good) lost++; return false }).map((k, j, all) => {
      if (k.d > far) k = { ...k, d: far - (hashN(`${i}|far|${k.d}|${g.opponent}`) % 5) }
      if (!k.good || (g.gw && j === all.map(x => !!x.good).lastIndexOf(true))) return k
      const keep = clamp(K.FG ** (0.1 + Math.max(0, (k.d - 12) / 24) ** 1.8), 0.08, 1)
      if ((hashN(`${i}|${j}|${k.d}|${g.opponent}|${g.mySc}`) % 1000) / 1000 < keep) return k
      lost++
      return { ...k, good: false }
    })
    const long = Math.max(0, ...kicks.filter(k => k.good).map(k => k.d))
    if (!lost && !gone && long === (g.long ?? long)) return g
    return { ...g, kicks, fgm: Math.max(0, (g.fgm ?? 0) - lost), fga: Math.max(0, (g.fga ?? 0) - gone), pts: Math.max(0, (g.pts ?? 0) - 3 * lost), long }
  })
  const sum = k => games.reduce((s, g) => s + (g[k] ?? 0), 0), fgm = sum('fgm'), fga = sum('fga')
  const r50 = games.flatMap(g => g.kicks ?? []).filter(k => k.d >= 50)
  const out = { ...f, games, seasonFGM: fgm, seasonFGA: fga, ...(f.seasonXPA != null ? { seasonXPM: sum('xpm'), seasonXPA: sum('xpa') } : {}), seasonFGPct: fga ? +(fgm / fga * 100).toFixed(1) : 0, seasonLong: Math.max(0, ...games.map(g => g.long ?? 0)), seasonPoints: sum('pts'), season50M: r50.filter(k => k.good).length, season50A: r50.length }
  if (f.bestGame) out.bestGame = games.find(g => g.wk === f.bestGame.wk) ?? f.bestGame
  return out
}
// ...and basketball: his points, boards and assists a night, the percentages, the final scores at the pace of the day
function hoopToEra(K, f, pos = null) {
  const RB = pos === 'big' ? K.rebBig : K.reb
  if (!f?.games) return f
  const games = f.games.map((g, i) => {
    const out = { ...g }
    if (typeof g.pts === 'number') out.pts = Math.round(g.pts * K.pts)
    if (typeof g.reb === 'number') out.reb = frac(`${i}|reb|${g.reb}|${g.opponent}|${g.mySc}`, g.reb * RB)
    if (typeof g.ast === 'number') out.ast = frac(`${i}|ast|${g.ast}|${g.opponent}|${g.mySc}`, g.ast * K.ast)
    if (!K.steals) for (const k of ['stl', 'blk', 'tov', 'orb', 'to']) if (k in out) delete out[k]
    if (!K.three) for (const k of ['tpm', 'tpa', 'threes', 'fg3', 'fg3a']) if (k in out) delete out[k]
    if (typeof g.mySc === 'number' && typeof g.oppSc === 'number') {
      let a = Math.round(g.mySc * K.score), b = Math.round(g.oppSc * K.score)
      if (g.won && a <= b) a = b + 1
      if (!g.won && b <= a) b = a + 1
      out.mySc = Math.max(a, out.pts + 20); out.oppSc = g.won ? Math.min(b, out.mySc - 1) : Math.max(b, out.mySc + 1)
    }
    return out
  })
  const r1 = x => Math.round(x * 10) / 10
  // (what nobody counted yet is not on his line: steals, blocks and turnovers before 1973-74, threes before the line.
  // kept: the sim's own, for the voters and the bars that read a season on today's scale, modernF / T.modern)
  const out = { ...f, games, ppg: r1((f.ppg ?? 0) * K.pts), rpg: r1((f.rpg ?? 0) * RB), apg: r1((f.apg ?? 0) * K.ast), fgPct: Math.round((f.fgPct ?? 0) * K.fg), ftPct: Math.min(99, Math.round((f.ftPct ?? 0) * K.ft)), threePct: K.three ? Math.round((f.threePct ?? 0) * clamp(K.tp, 0.7, 1.1)) : null, ...(K.three ? {} : { tpm: null, tpa: null }), ...(K.steals ? {} : { spg: null, bpg: null, tov: null, kept: { spg: f.spg, bpg: f.bpg } }) }
  if (f.bestGame) out.bestGame = games.find(g => g.g === f.bestGame.g) ?? f.bestGame
  return out
}
export const eraSim = (S, base) => pos => { const sim = base.sim(pos), K = ratios(S); return !K ? sim : (b, t, ...rest) => { const f = sim(b, t, ...rest); return S.isBucket ? hoopToEra(K, f, pos) : fbToEra(K, pos, f) } }
// A line in that season's numbers → what it is worth on today's scale (17 or 82 games, today's league): what every
// bar in the engine reads. Works on a season line, a running total or a ballot line (the short keys); a rate
// (completion %, points a game) keeps its games.
export function toModern(S, st, { games = true, pos = null } = {}) {
  const K = ratios(S)
  if (!K || !st) return st
  const out = { ...st }, hoop = !!S.isBucket, rate = hoop ? HOOP_RATE : FB_RATE
  for (const [k, v] of Object.entries(st)) {
    if (typeof v !== 'number') continue
    const key = hoop ? hoopKey(k, pos) : keyFor(k, pos), per = rate.has(k) ? 1 : games ? K.gk : 1
    if (key) out[k] = v / (K[key] || 1) * per
    else if (!rate.has(k) && k !== 'wk' && k !== 'g') out[k] = v * per
  }
  if (!hoop) {
    if (typeof st.compPct === 'number') out.compPct = st.compPct / K.C
    if (typeof st.ypc === 'number') out.ypc = st.ypc / K.Y
    if (typeof st.fgPct === 'number') out.fgPct = Math.min(100, st.fgPct / K.FG)
    // (the passer rating on today's scale: the same season's line read back through the formula's four parts)
    if (typeof st.rating === 'number') out.rating = st.rating + (NOW_RATING - eraLeagueRating(S))
  }
  return out
}
// the league's passer rating that season, from its averages (and today's)
const NOW_RATING = 92
function eraLeagueRating(S) {
  const e = S.era.env ?? {}, att = e.passAttPg || NOW.nfl.passAttPg, cmp = att * (e.cmpPct ?? NOW.nfl.cmpPct) / 100
  const td = att * 0.045 * ((e.ppg ?? NOW.nfl.ppg) / NOW.nfl.ppg) * (NOW.nfl.passAttPg / att)
  return clamp(passerRating(cmp, att, e.passYpg ?? NOW.nfl.passYpg, td, att * (e.intPct ?? NOW.nfl.intPct) / 100), 45, NOW_RATING)
}
// today's number → that season's (a goal's bar, another man's line on a ballot)
export function toEraNum(S, key, v, { games = true, pos = null } = {}) {
  const K = ratios(S)
  if (!K || typeof v !== 'number') return v
  const hoop = !!S.isBucket, k = hoop ? hoopKey(key, pos) : keyFor(key, pos), rate = (hoop ? HOOP_RATE : FB_RATE).has(key)
  if (key === 'compPct') return v * K.C
  if (key === 'fgPct' && !hoop) return v * K.FG
  return v * (k ? K[k] : 1) * (rate || !games ? 1 : 1 / K.gk)
}
// a ballot line as the broadcast reads it ("4,210 YDS · 34 TD · 9 INT", "27.1 PPG · 6.2 RPG · 5.0 APG"), made from
// today's numbers: the same line in that season's
const LINE_KEY = { qb: { YDS: 'P', TD: 'T', INT: 'I' }, rb: { 'RUSH YDS': 'R', TD: 'T' }, wr: { REC: 'AC', YDS: 'P', TD: 'T' }, te: { REC: 'AC', YDS: 'P', TD: 'T' }, edge: { SACKS: 'SK' }, dt: { SACKS: 'SK' }, lb: { SACKS: 'SK', INT: 'ID' }, cb: { INT: 'ID', PD: 'PB' }, s: { INT: 'ID', PD: 'PB' }, guard: { PPG: 'pts', RPG: 'reb', APG: 'ast' }, big: { PPG: 'pts', RPG: 'rebBig', APG: 'ast' } }
export function shownLine(S, g, line) {
  const K = ratios(S), map = LINE_KEY[g]
  if (!K || !map || typeof line !== 'string') return line
  const hoop = !!S.isBucket
  return line.replace(/([+-]?[\d,]+(?:\.\d+)?) ((?:RUSH )?[A-Z]+)/g, (m, num, unit) => {
    const key = map[unit]
    if (!key) return hoop || unit === 'PPG' ? m : `${fmtN(Number(num.replace(/,/g, '')) / K.gk, num)} ${unit}`
    const v = Number(num.replace(/,/g, '')) * K[key] / (hoop ? 1 : K.gk)
    return `${num.startsWith('+') ? '+' : ''}${fmtN(v, num, unit === 'SACKS')} ${unit}`
  })
}
const fmtN = (v, like, half = false) => (like.includes('.') || half ? (half ? String(Math.round(v * 2) / 2) : v.toFixed(1)) : Math.round(v).toLocaleString('en-US'))
// the award ballots as a season keeps and shows them ({ rows: [{ g, line, ... }] } by award): every line in that season's numbers
export function shownVote(S, vote) {
  if (!ratios(S) || !vote) return vote
  const rows = list => (Array.isArray(list) ? list.map(x => (x?.line ? { ...x, line: shownLine(S, x.g, x.line) } : x)) : list)
  const out = {}
  for (const [A, v] of Object.entries(vote)) out[A] = Array.isArray(v) ? rows(v) : v && typeof v === 'object' && Array.isArray(v.rows) ? { ...v, rows: rows(v.rows) } : v
  return out
}

// ── the league's seasons on the ballots ─────────────────────────────────────
// The award races and the teams (lib/careerAwards.js leagueSeasons, hoopSeasons) draw every other man's season from his
// rating. In an old era a man with a real line that season brings it instead, read onto today's scale the way his own
// is (THE STAT BOUNDARY): Marino's 5,084 yards in 1984, Simpson's 2,003 in 1973, Jordan's 37.1 a night in 1986-87, and
// his club's real record. So the voters see the season the league really saw, and the man who really won it is the
// one in his way (the races still vote; nothing is handed out). Men without a line (linemen, defenders, a back who
// barely played) keep the drawn one. mine: his club (its wins are his season's, not the file's).
export function eraRealSeasons(S, seasons, { mine = null, hoop = false } = {}) {
  const E = S?.era
  if (!E || E.custom || !Array.isArray(seasons)) return seasons
  const D = E.data, L = D.lines?.[E.season], K = ratios(S)
  if (!L || !K) return seasons
  const idx = new Map()
  for (const g of S.groups) for (const p of S.pool[g] ?? []) if (p.i != null && !idx.has(p.name)) idx.set(p.name, p.i)
  const G = eraGames(S), N = hoop ? NOW.bucket.games : NOW.nfl.games
  const pct = short => { const t = S.teams.find(x => x.short === short), g = t ? (t.w ?? 0) + (t.l ?? 0) + (t.t ?? 0) : 0; return g ? ((t.w ?? 0) + (t.t ?? 0) / 2) / g : null }
  const r1 = x => Math.round(x * 10) / 10
  const H0 = D.honors?.[E.season - 1] ?? {}, L0 = D.lines?.[E.season - 1] ?? {}
  // (and the honors he really won that season: the voters of the day weigh in for the man who really won, lib/careerAwards.js REAL_EDGE)
  const H1 = D.honors?.[E.season] ?? {}
  const isI = (v, i) => (Array.isArray(v) ? v.includes(i) : v === i)
  const tierIn = (teams, i) => { const k = (teams ?? []).findIndex(t => t?.includes(i)); return k < 0 ? 0 : k + 1 }
  const realOf = (i, team) => {
    if (i == null) return null
    const out = hoop
      ? { MVP: isI(H1.mvp, i), DPOY: isI(H1.dpoy, i), SMOY: isI(H1.smoy, i), allNba: tierIn(H1.allNba, i), allDef: tierIn(H1.allDef, i) }
      : { MVP: isI(leagueOf(S, team) === 'AFL' ? H1.aflMvp : H1.mvp, i), OPOY: isI(H1.opoy, i), DPOY: isI(H1.dpoy, i), ROY: isI(leagueOf(S, team) === 'AFL' ? H1.aflRoy : H1.oroy, i) || isI(H1.droy, i) }
    return Object.values(out).some(Boolean) ? out : null
  }
  return seasons.map(x0 => {
    const i = idx.get(x0.name), rv = realOf(i, x0.team), x = rv ? { ...x0, real: rv } : x0
    const l = i != null ? L[i] : null, p = x.team !== mine ? pct(x.team) : null
    const w = p != null ? Math.round(N * p) : x.w
    if (!l) return w === x.w ? x : { ...x, w }
    const gp = clamp(Math.round((l[0] ?? 0) * N / G), 0, N)
    if (hoop) {
      const rb = x.g === 'big' ? K.rebBig : K.reb, was = L0[i]
      const prev = was ? { ppg: r1(was[2] / K.pts), rpg: r1(was[3] / rb), apg: r1(was[4] / K.ast), allNba: (H0.allNba ?? []).some(t => t?.includes(i)) } : x.prev
      return { ...x, ppg: r1(l[2] / K.pts), rpg: r1(l[3] / rb), apg: r1(l[4] / K.ast), gp, w, prev }
    }
    const m = (v, k) => Math.round((v ?? 0) / (K[k] || 1) * K.gk)
    const t = x.g === 'qb' ? { py: m(l[2], 'P'), ptd: m(l[3], 'T'), int: m(l[4], 'I'), ry: m(l[5], 'R'), rtd: m(l[6], 'T') }
      : x.g === 'rb' ? { ry: m(l[5], 'R'), ryd: m(l[8], 'P'), rtd: m(l[6], 'T'), rctd: m(l[9], 'T'), rc: m(l[7], 'AC') }
      : x.g === 'wr' || x.g === 'te' ? { rc: m(l[7], 'AC'), ryd: m(l[8], 'P'), rctd: m(l[9], 'T') } : null
    if (!t) return { ...x, w }
    return { ...x, t: { ...x.t, ...t }, gp, w }
  })
}

// the line of the man who really won a basketball honor that season (key: 'mvp', 'scoring'), on today's scale the way
// the player's own is read, with his club's real record: { name, ppg, rpg, apg, gp, w }, or null (today, an import, no line)
export function eraRealLine(S, key) {
  const E = S?.era
  if (!E || E.custom || !S.isBucket) return null
  const D = E.data, K = ratios(S), H = D.honors?.[E.season] ?? {}
  const i = Array.isArray(H[key]) ? H[key][0] : H[key], l = i != null ? D.lines?.[E.season]?.[i] : null
  if (!l || !K) return null
  let p = null
  for (const g of S.groups) { p = (S.pool[g] ?? []).find(x => x.i === i); if (p) break }
  const t = p ? S.teams.find(x => x.short === p.team) : null, g = t ? (t.w ?? 0) + (t.l ?? 0) : 0
  const r1 = x => Math.round(x * 10) / 10, big = !!p && (S.pool.big ?? []).includes(p)
  return { name: D.nameIn(i, E.season), y: E.season, big, ppg: r1(l[2] / K.pts), rpg: r1(l[3] / (big ? K.rebBig : K.reb)), apg: r1(l[4] / K.ast), gp: clamp(Math.round((l[0] ?? 0) * NOW.bucket.games / eraGames(S)), 0, NOW.bucket.games), w: g ? Math.round(NOW.bucket.games * (t.w ?? 0) / g) : 41 }
}

// ── what existed when ────────────────────────────────────────────────────────
// The awards, teams and nights that were not there yet are not given or shown that season. (Football: the year.
// Basketball: the year the season ended.)
const SINCE = {
  nfl: { OPOY: 1972, DPOY: 1971, CPOY: 1972, PROTECTOR: 2025, freeAgency: 1993, rookieScale: 2011, combine: 1982, shoe: 1985, overtime: 1974 },
  bucket: { DPOY: 1983, SMOY: 1983, MIP: 1986, CLUTCH: 2023, allNba3: 1989, allDef: 1969, fmvp: 1969, cfmvp: 2022, three: 1986, dunk: 1984, freeAgency: 1989, rookieScale: 1996, minGames: 2024, combine: 2000, shoe: 1973, steals: 1974, turnovers: 1978, fivePos: 1980 },
}
// ...and the ones not held one season after they began (basketball: the 1998-99 lockout took the All-Star Game, and
// with it the All-Star teams; the year is the one the season ended)
const SKIPPED = { bucket: { asg: [1999] } }
export const eraSkipped = (S, what) => { const E = S?.era; return !!E && !E.custom && !!SKIPPED[S.id]?.[what]?.includes(E.season) }
export const eraHas = (S, what) => { const E = S?.era; if (!E || E.custom) return true; const y = SINCE[S.id]?.[what]; return y == null || E.season >= y }

// ── money ────────────────────────────────────────────────────────────────────
// The engine keeps every deal in today's dollars (millions). What a season's dollars were against today's: football
// by the salary cap from 1994 and the league's average salary before it, basketball the same from 1985 (its year:
// the one the season starts in). Printed only: eraMoney / moneyText.
const CAP_NOW = { nfl: 300, bucket: 165 }
const LEVEL = {   // [year, the cap that year, or the average salary of the day on the cap's scale] ($M)
  nfl: [[1960, 0.9], [1966, 1.4], [1970, 1.9], [1977, 3.0], [1982, 5.5], [1987, 11], [1990, 19], [1994, 34.6], [1995, 37.1], [1998, 52.4], [2000, 62.2], [2003, 75], [2006, 102], [2009, 123], [2011, 120.4], [2013, 123], [2015, 143.3], [2017, 167], [2019, 188.2], [2022, 208.2], [2024, 255.4], [2026, 300]],
  bucket: [[1960, 0.15], [1965, 0.22], [1970, 0.5], [1976, 1.4], [1980, 2.3], [1984, 3.6], [1988, 7.2], [1991, 12.5], [1995, 23], [1998, 30], [2001, 42.5], [2005, 49.5], [2008, 58.7], [2012, 58], [2015, 70], [2016, 94.1], [2019, 109.1], [2022, 123.7], [2024, 140.6], [2026, 165]],
}
export function moneyFactor(sport, year) {
  const L = LEVEL[sport]; if (!L) return 1
  const y = clamp(year, L[0][0], L[L.length - 1][0])
  let i = 0; while (i < L.length - 2 && L[i + 1][0] < y) i++
  const [y0, v0] = L[i], [y1, v1] = L[i + 1], t = (y - y0) / (y1 - y0 || 1)
  return Math.exp(Math.log(v0) + (Math.log(v1) - Math.log(v0)) * t) / CAP_NOW[sport]
}
// How far a star's pay stood from the average man's, against today's. The levels above set the average; the top of the
// scale moved on its own. Football before free agency (1993) was flat: the reserve clause and the Rozelle rule held a
// star to four to six times the average (1970: about $25,000 the average, $100-150,000 a top quarterback, Namath's
// $427,000 over three years in 1965 and his $250,000 a year from 1972 the outliers; 1980: $79,000 and about $500,000),
// where today's top deal is ten to fifteen times it. Basketball the other way: the rival league's bidding (1967-76)
// paid its stars eight to ten times the average (1970: about $35,000 the average; Abdul-Jabbar's $1.4M over five
// years in 1969, Maravich's $1.9M over five in 1970), easing back to today's spread by the cap of 1984. As a power on
// a deal's multiple of today's average (PIVOT, $M): 1 is today's spread; football's floor rises with it (the
// minimum was $9-12,000 in 1970, not a sixth of the average), and basketball's floor too (a rookie or a twelfth man
// drew $7-10,000 in the 1960s, about half the average, never a few thousand). Below the average: LOW.
const PIVOT = { nfl: 5, bucket: 12 }
const SPREAD = { nfl: [[1976, 0.7], [1993, 1]], bucket: [[1976, 1.35], [1985, 1]] }
const LOW = { nfl: SPREAD.nfl, bucket: [[1976, 0.6], [1985, 1]] }
function spreadOf(sport, year, low = false) {
  const L = (low ? LOW : SPREAD)[sport]; if (!L) return 1
  if (year <= L[0][0]) return L[0][1]
  if (year >= L[1][0]) return L[1][1]
  return L[0][1] + (L[1][1] - L[0][1]) * (year - L[0][0]) / (L[1][0] - L[0][0])
}
const spread = (sport, m, year) => {
  const P = PIVOT[sport]
  if (!P || !(m > 0)) return m
  const x = m / P, k = spreadOf(sport, year, x < 1)
  return k === 1 ? m : P * Math.pow(x, k)
}
// $M in today's money → that season's dollars, as a number
export const eraDollars = (S, m, year = S?.era?.year) => (S?.era && !S.era.custom ? spread(S.id, m ?? 0, year) * 1e6 * moneyFactor(S.id, year) : (m ?? 0) * 1e6)
// ...and as it's said: "$45,000", "$1.2M"
export function dollarText(d) {
  const a = Math.abs(d)
  if (a >= 995000) { const m = Math.round(d / 1e5) / 10; return `$${m >= 20 || Number.isInteger(m) ? Math.round(m) : m}M` }
  const step = a >= 100000 ? 5000 : a >= 20000 ? 1000 : 500
  return `$${(Math.round(d / step) * step).toLocaleString('en-US')}`
}
export const eraMoney = (S, m, year) => (S?.era && !S.era.custom ? dollarText(eraDollars(S, m, year)) : `$${m}M`)

// basketball's OVR weights that season: the jump shot at `jump` of today's weight, what it gives up to finishing, size
// and passing (a guard) or the glass and finishing (a big)
const WEIGHTS = new Map()
function hoopWeights(jump) {
  if (WEIGHTS.has(jump)) return WEIGHTS.get(jump)
  const g = { ...OVR_WEIGHTS.guard }, b = { ...OVR_WEIGHTS.big }
  const dg = g.jumpShot * (1 - jump), db = b.jumpShot * (1 - jump)
  g.jumpShot -= dg; g.finishing += dg * 0.5; g.size += dg * 0.25; g.passing += dg * 0.25
  b.jumpShot -= db; b.rebounding += db * 0.5; b.finishing += db * 0.5
  const W = { guard: g, big: b }
  WEIGHTS.set(jump, W)
  return W
}
// a goal's bar in that season's numbers, rounded the way a coach would say it
function niceGoal(S, k, n, low, pos = null) {
  const K = ratios(S)
  let v = k === 'wins' ? n / K.gk * (S.era.winsK ?? 1) : k === 'grade' ? n : toEraNum(S, k, n, { pos })
  if (low) return Math.max(1, Math.ceil(v))
  if (S.isBucket && k !== 'wins') return Math.max(1, Math.round(v * 2) / 2)
  return v >= 500 ? Math.round(v / 50) * 50 : v >= 100 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v))
}
const SEASON_KEY = Object.assign({}, ...Object.values(FB_SUMS))
// the sim's season object on today's scale, for the judges that read it (the award's own bars, the voters' pick)
function modernF(S, f, pos = null) {
  const K = ratios(S)
  if (!K || !f) return f
  const out = { ...f, wins: Math.round((f.wins ?? 0) * K.gk), losses: Math.round((f.losses ?? 0) * K.gk) }
  if (S.isBucket) { for (const k of ['ppg', 'rpg', 'apg']) if (typeof f[k] === 'number') out[k] = Math.round(f[k] / K[hoopKey(k, pos)] * 10) / 10; if (f.kept) Object.assign(out, f.kept); return out }
  for (const [k, v] of Object.entries(f)) {
    if (!k.startsWith('season') || typeof v !== 'number') continue
    if (k === 'seasonCompPct') out[k] = v / K.C
    else if (k === 'seasonRating') out[k] = v + (NOW_RATING - eraLeagueRating(S))
    else if (k === 'seasonYPC') out[k] = v / K.Y
    else if (/Grade|PBWR|RBWR|YPR|Long|Snaps/.test(k)) continue
    else out[k] = v / (K[keyFor(SEASON_KEY[k], pos)] || 1) * K.gk
  }
  return out
}
// What an old era's table lays over the base one for its numbers: the sim at the boundary, the judges reading back
// through it, the season's own playoff names, and (basketball) that season's OVR weights.
function layEra(B, T) {
  if (!ratios(T)) return
  T.sim = eraSim(T, B)
  T.modern = (stats, f, pos = null) => ({ stats: { ...toModern(T, stats, { pos }), ...(f?.kept ?? null) }, f: modernF(T, f, pos) })
  T.shown = line => line
  // (the wins asked of him: seven parts the club's real record that season, three parts what his rating asks today.
  // The 1966 Falcons, 3-11, don't ask a rookie for nine wins)
  const winGoal = (n, c) => { const t = T.teams.find(x => x.short === c?.team), g = t ? (t.w ?? 0) + (t.l ?? 0) + (t.t ?? 0) : 0, G = eraGames(T), now = n / NOW[T.id].games; return Math.max(1, Math.round(G * (g ? 0.7 * ((t.w + (t.t ?? 0) / 2) / g) + 0.3 * now : now))) }
  T.goals = Object.fromEntries(Object.entries(B.goals).map(([pos, fn]) => [pos, (ovr, c) => fn(ovr, c).map(([k, verb, n, unit, low]) => [k, verb, k === 'wins' ? winGoal(n, c) : niceGoal(T, k, n, low, pos), unit, low])]))
  Object.defineProperties(T, { rounds: { get: () => eraPlayoffFormat(T, T.teams[0].short).names, enumerable: true }, final: { get: () => eraPlayoffFormat(T, T.teams[0].short).final, enumerable: true } })
  if (T.isBucket) {
    const W = hoopEnv(T).ovrW, types = pos => B.types[pos]
    T.ovr = (pos, b) => calcBucketOVR(b, types(pos), pos, false, W)
    T.realOvr = (pos, p) => Math.round(p.ovr ?? calcBucketOVR(Object.fromEntries(types(pos).map(t => [t, { val: p.attrs?.[t] ?? 5 }])), types(pos), pos, false, W))
    // The team card's grades (BACKCOURT, FRONTCOURT, BENCH) are read against today's league (a median backcourt 83, a
    // frontcourt 80.5, a bench 75.5). That season's rooms are graded against that season's: each room's overalls moved by
    // how far its league's median sits from today's, so a "Rebuilding" club never shows three A+ rooms.
    let shift = null
    const shifts = () => {
      if (shift) return shift
      const med = a => { const v = [...a].sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null }, avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null)
      const rooms = T.teams.map(t => { const o = g => T.pool[g].filter(p => p.team === t.short).map(p => p.ovr).sort((a, b) => b - a), G2 = o('guard'), B2 = o('big'); return { g: avg(G2.slice(0, 3)), b: avg(B2.slice(0, 2)), n: avg([...G2.slice(3), ...B2.slice(2)].sort((a, b) => b - a).slice(0, 4)) } })
      const d = (k, now) => { const m = med(rooms.map(r => r[k]).filter(x => x != null)); return m == null ? 0 : now - m }
      return (shift = { g: d('g', 83), b: d('b', 80.5), n: d('n', 75.5) })
    }
    T.fit = (ro, pos, notMe, spot = null) => {
      const sh = shifts(), top = (list, n) => new Set([...list].filter(notMe).sort((a, b) => b.ovr - a.ovr).slice(0, n).map(p => p.name))
      const sg = top(ro.guard ?? [], 3), sb = top(ro.big ?? [], 2)
      const lift = (list, set, d) => (list ?? []).map(p => ({ ...p, ovr: p.ovr + (set.has(p.name) ? d : sh.n) }))
      return B.fit({ ...ro, guard: lift(ro.guard, sg, sh.g), big: lift(ro.big, sb, sh.b) }, pos, notMe, spot)
    }
    // (the 65-game rule is today's: before it a man needed most of a season, about six games in ten)
    if (!eraHas(T, 'minGames')) T.minGames = { ...B.minGames, award: 0.6, first: 0.6 }
    // (each man's overall that season, on that season's weights: the All-Star fields read it off him)
    for (const g of ['guard', 'big']) for (const p of T.pool[g]) p.ovr = T.realOvr(g, p)
  }
}

// the league's men for the All-Star fields (lib/allStarGame.js, lib/allStar.js): one list, each with his age and overall
export function eraHoopPool(T) {
  if (!T?.era) return []
  return (T.era.hoopPool ??= [...(T.pool.guard ?? []), ...(T.pool.big ?? [])].filter(p => p.attrs))
}

// ── the record book as of that year ──────────────────────────────────────────
// A mark a career chases is the one that stood THAT season. LOG: how each mark moved, [the year it was set, the
// number, who]; the one in force is the last set before the season. A mark of today's with no line here stays only if
// its holder's year is already past; anything else (a mark nobody can date to that season) is left out, never shown
// as today's. The file's own season lines raise a mark where they show a bigger year than the log has.
const LOG = {
  passyds: [[1961, 3723, 'Sonny Jurgensen'], [1967, 4007, 'Joe Namath'], [1979, 4082, 'Dan Fouts'], [1980, 4715, 'Dan Fouts'], [1981, 4802, 'Dan Fouts'], [1984, 5084, 'Dan Marino'], [2011, 5476, 'Drew Brees'], [2013, 5477, 'Peyton Manning']],
  passtd: [[1961, 36, 'George Blanda'], [1984, 48, 'Dan Marino'], [2004, 49, 'Peyton Manning'], [2007, 50, 'Tom Brady'], [2013, 55, 'Peyton Manning']],
  rushyds: [[1963, 1863, 'Jim Brown'], [1973, 2003, 'O.J. Simpson'], [1984, 2105, 'Eric Dickerson']],
  rushtd: [[1962, 19, 'Jim Taylor'], [1983, 24, 'John Riggins'], [1995, 25, 'Emmitt Smith'], [2003, 27, 'Priest Holmes'], [2006, 28, 'LaDainian Tomlinson']],
  tottd: [[1965, 22, 'Gale Sayers'], [1975, 23, 'O.J. Simpson'], [1983, 24, 'John Riggins'], [1995, 25, 'Emmitt Smith'], [2000, 26, 'Marshall Faulk'], [2003, 27, 'Priest Holmes'], [2005, 28, 'Shaun Alexander'], [2006, 31, 'LaDainian Tomlinson']],
  scrim: [[1963, 2131, 'Jim Brown'], [1975, 2243, 'O.J. Simpson'], [1984, 2244, 'Eric Dickerson'], [1985, 2314, 'Marcus Allen'], [1997, 2358, 'Barry Sanders'], [1999, 2429, 'Marshall Faulk'], [2009, 2509, 'Chris Johnson']],
  recyds: [[1961, 1746, 'Charley Hennigan'], [1995, 1848, 'Jerry Rice'], [2012, 1964, 'Calvin Johnson']],
  recs: [[1964, 101, 'Charley Hennigan'], [1984, 106, 'Art Monk'], [1992, 108, 'Sterling Sharpe'], [1993, 112, 'Sterling Sharpe'], [1994, 122, 'Cris Carter'], [1995, 123, 'Herman Moore'], [2002, 143, 'Marvin Harrison'], [2019, 149, 'Michael Thomas']],
  rectd: [[1942, 17, 'Don Hutson'], [1984, 18, 'Mark Clayton'], [1987, 22, 'Jerry Rice'], [2007, 23, 'Randy Moss']],
  qbrush: [[1972, 968, 'Bobby Douglass'], [2006, 1039, 'Michael Vick'], [2019, 1206, 'Lamar Jackson']],
  rating: [[1960, 110.4, 'Milt Plum'], [1989, 112.4, 'Joe Montana'], [1994, 112.8, 'Steve Young'], [2004, 121.1, 'Peyton Manning'], [2011, 122.5, 'Aaron Rodgers']],
  sacks: [[1984, 22, 'Mark Gastineau'], [2001, 22.5, 'Michael Strahan']],
  dtsacks: [[1989, 18, 'Keith Millard'], [2018, 20.5, 'Aaron Donald']],
  'te:recyds': [[1961, 1076, 'Mike Ditka'], [1965, 1190, 'Pete Retzlaff'], [1967, 1205, 'Jackie Smith'], [1980, 1290, 'Kellen Winslow'], [2011, 1327, 'Rob Gronkowski'], [2018, 1377, 'George Kittle']],
  'te:rectd': [[1961, 12, 'Mike Ditka'], [2004, 13, 'Antonio Gates'], [2011, 17, 'Rob Gronkowski']],
  terec: [[1980, 89, 'Kellen Winslow'], [1983, 92, 'Todd Christensen'], [1986, 95, 'Todd Christensen'], [1994, 96, 'Ben Coates'], [2004, 102, 'Tony Gonzalez'], [2012, 110, 'Jason Witten'], [2018, 116, 'Zach Ertz']],
  kfg: [[1968, 34, 'Jim Turner'], [1983, 35, 'Ali Haji-Sheikh'], [1996, 37, 'John Kasay'], [1999, 39, 'Olindo Mare'], [2005, 40, 'Neil Rackers'], [2011, 44, 'David Akers']],
  'g-klong': [[1953, 56, 'Bert Rechichar'], [1970, 63, 'Tom Dempsey'], [2013, 64, 'Matt Prater']],
  'g-kfg': [[1967, 7, 'Jim Bakken'], [2007, 8, 'Rob Bironas']],
  'g-rush': [[1957, 237, 'Jim Brown'], [1963, 243, 'Cookie Gilchrist'], [1971, 247, 'Willie Ellison'], [1973, 250, 'O.J. Simpson'], [1976, 273, 'O.J. Simpson'], [1977, 275, 'Walter Payton'], [2000, 278, 'Corey Dillon'], [2003, 295, 'Jamal Lewis'], [2007, 296, 'Adrian Peterson']],
  'g-rec': [[1945, 303, 'Jim Benton'], [1985, 309, 'Stephone Paige'], [1989, 336, 'Flipper Anderson']],
  'r-rushyds': [[1983, 1808, 'Eric Dickerson']],
  'r-recyds': [[1960, 1473, 'Bill Groman'], [2023, 1486, 'Puka Nacua']],
  'r-rectd': [[1952, 13, 'Billy Howton'], [1998, 17, 'Randy Moss']],
  'r-passtd': [[1948, 22, 'Charlie Conerly'], [1998, 26, 'Peyton Manning'], [2018, 27, 'Baker Mayfield'], [2020, 31, 'Justin Herbert']],
  'r-passyds': [[1998, 3739, 'Peyton Manning'], [2011, 4051, 'Cam Newton'], [2012, 4374, 'Andrew Luck']],
  // (career marks that stood still for a stretch: [from season, through season, the number, who]; outside it, no chase)
  'c-rushyds': [[1966, 1983, 12312, 'Jim Brown, 1957-1965'], [1988, 2001, 16726, 'Walter Payton, 1975-1987'], [2005, 2100, 18355, 'Emmitt Smith, 1990-2004']],
  'c-rbtd': [[1966, 1993, 126, 'Jim Brown, 1957-1965'], [2005, 2100, 175, 'Emmitt Smith, 1990-2004']],
  'c-passyds': [[1979, 1994, 47003, 'Fran Tarkenton, 1961-1978'], [2000, 2006, 61361, 'Dan Marino, 1983-1999'], [2011, 2014, 71838, 'Brett Favre, 1991-2010']],
  'c-passtd': [[1979, 1994, 342, 'Fran Tarkenton, 1961-1978'], [2000, 2006, 420, 'Dan Marino, 1983-1999'], [2011, 2013, 508, 'Brett Favre, 1991-2010']],
  'c-rectd': [[1966, 1988, 99, 'Don Hutson, 1935-1945'], [2005, 2100, 197, 'Jerry Rice, 1985-2004']],
  'c-recyds': [[2005, 2100, 22895, 'Jerry Rice, 1985-2004']], 'c-recs': [[2005, 2100, 1549, 'Jerry Rice, 1985-2004']],
  'c-ints': [[1966, 1978, 79, 'Emlen Tunnell, 1948-1961'], [1980, 2100, 81, 'Paul Krause, 1964-1979']],
  'c-sacks': [[2004, 2100, 200, 'Bruce Smith, 1985-2003']],
  // basketball (the year the season ended)
  apg: [[1965, 11.5, 'Oscar Robertson'], [1979, 13.4, 'Kevin Porter'], [1985, 13.9, 'Isiah Thomas'], [1990, 14.5, 'John Stockton']],
}
const LINE_COL = { nfl: { passyds: 2, passtd: 3, rushyds: 5, rushtd: 6, recyds: 8, recs: 7, rectd: 9 }, bucket: { ppg: 2, rpg: 3, apg: 4 } }
// (lib/eraTimeline.js: the marks as they fell, for the league's year in review)
export const eraRecordLog = () => LOG
// every year a holder line names, a span by its LAST year ("1960-69" is 1969, "1983-2001" is 2001)
const yearsIn = text => { const out = [], t = String(text ?? ''); for (const m of t.matchAll(/\b(1[89]\d\d|20\d\d)(?:\s*[-–]\s*(\d{2,4}))?/g)) { out.push(Number(m[1])); if (m[2]) out.push(m[2].length === 2 ? Number(m[1].slice(0, 2) + m[2]) : Number(m[2])) } return out }
export function eraRecords(S, list, pos) {
  const E = S?.era
  if (!E || E.custom) return list
  const y = E.season, D = E.data, cols = LINE_COL[S.id] ?? {}
  // (the file's own lines before this season: the biggest year at a stat, with the man's name)
  const fromLines = id => {
    const col = cols[id]; if (col == null || (pos === 'te')) return null
    let best = null
    for (let s = D.first; s < y; s++) for (const [i, line] of Object.entries(D.lines?.[s] ?? {})) { const v = line?.[col], gmax = D.format?.[s]?.games ?? 99; if (typeof v === 'number' && (line[0] ?? 0) <= gmax && (S.isBucket ? (line[0] ?? 0) >= 58 : true) && (!best || v > best.v)) best = { v, who: `${D.nameIn(Number(i), s)}, ${s}` } }   // (a line with more games than the season had carries playoff games: not a season mark)
    return best
  }
  const out = []
  for (const x of list) {
    const log = LOG[`${pos}:${x.id}`] ?? LOG[x.id]
    let mark = null
    if (log && x.career) { const hit = log.find(([a, b]) => y >= a && y <= b); if (hit) mark = { value: hit[2], holder: hit[3] } }
    else if (log) { const hit = [...log].reverse().find(([yr]) => yr < y); if (hit) mark = { value: hit[1], holder: `${hit[2]}, ${hit[0]}` } }
    else { const ys = yearsIn(x.holder); if (ys.length && Math.max(...ys) < y) mark = { value: x.value, holder: x.holder } }
    if (!mark) continue
    const seen = x.career ? null : fromLines(x.id)
    if (seen && seen.v > mark.value) mark = { value: seen.v, holder: seen.who }
    out.push({ ...x, ...mark })
  }
  return out
}
// the team marks that season: the most wins (basketball), an unbeaten regular season (football)
export function eraTeamRecords(S) {
  const E = S?.era
  if (!E || E.custom) return null
  const y = E.season, G = eraGames(S)
  if (S.isBucket) { const hit = [...[[1950, 59, '1950 Syracuse Nationals (51-13)'], [1967, 68, '1967 76ers (68-13)'], [1972, 69, '1972 Lakers (69-13)'], [1996, 72, '1996 Bulls (72-10)'], [2016, 73, '2016 Warriors (73-9)']]].reverse().find(([yr]) => yr < y); return hit && hit[0] >= 1967 ? [{ id: 'wins', label: 'Most wins in a season', statFn: r => r.wins > hit[1], holder: hit[2] }] : [] }
  const holder = y > 2007 ? '2007 Patriots (16-0)' : y > 1972 ? '1972 Dolphins (14-0)' : '1942 Bears (11-0)'
  return [{ id: 'wins', label: 'Perfect regular season', statFn: r => r.losses === 0 && r.wins >= G, holder }]
}

// a club's lettermark: its letters on its color, flat (an SVG image)
const MARKS = new Map()
export function letterMark(short, color = '#2b2f36', color2 = '#ffffff') {
  const id = `${short}|${color}|${color2}`
  if (MARKS.has(id)) return MARKS.get(id)
  const txt = String(short ?? '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || '?'
  const hex = h => (/^#[0-9a-f]{6}$/i.test(h ?? '') ? h : '#2b2f36')
  const bg = hex(color), lum = c => { const n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 }
  const fg = Math.abs(lum(hex(color2)) - lum(bg)) > 0.35 ? hex(color2) : lum(bg) > 0.55 ? '#111111' : '#ffffff'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="${bg}"/><text x="50" y="${txt.length > 2 ? 62 : 64}" text-anchor="middle" font-family="Impact,'Arial Narrow Bold','Arial Narrow',sans-serif" font-weight="700" font-size="${txt.length > 2 ? 36 : 44}" fill="${fg}">${txt}</text></svg>`
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
  MARKS.set(id, url)
  return url
}
// a career whose era isn't in hand (its file still loading, or its roster not on this device): today's table to stand
// on, with lettermarks for logos, so no screen shows today's club for a code that meant another one then
const PENDING = {}
export const eraPending = sport => (H?.SPORT?.[sport] ? (PENDING[sport] ??= { ...H.SPORT[sport], logo: short => letterMark(short), eraPending: true }) : null)

// ── the analytics page's middles ─────────────────────────────────────────────
// lib/careerStats.js grades a season's rates against today's league (a starter's average, an elite mark). An old era's
// season is graded against its own: each middle through the same multipliers the stat boundary uses. of(key, pos): a
// multiplier, { add }, null (no fair conversion: the number stands without a bar) or false (nobody kept it yet: no row).
const LENS_SAYS = [
  [/ Jokic had 34 in 2025-26\./g, ''], [/ The record is \d+\./g, ''], [/ The league makes about 85 in 100\./g, ''], [/: the league drops about 1 in 30/g, ''],
  [/A 33-yard kick after every touchdown\. /g, 'The kick after every touchdown. '], [/, PFF style/g, ''], [/ Nobody keeps an official count; these are charted\./g, ' Nobody keeps an official count.'],
  [/ at the end of regulation or in overtime/g, ' at the end'],
]
export function eraLens(S) {
  const K = ratios(S), E = S?.era
  if (!K) return null
  if (E.lens) return E.lens
  const y = E.season, g = 1 / K.gk, has = k => eraHas(S, k)
  const T = S.isBucket ? {
    per: 1, fg: K.fg, ft: K.ft, three: K.three ? clamp(K.tp, 0.7, 1.1) : false, astTov: has('turnovers') ? null : false, tov: has('turnovers') ? 1 : false,   // (turnovers were first kept in 1977-78)
    stocks: has('steals') ? null : false,   // (steals and blocks from 1973-74: before it, no row, never a 0.0 graded below average)
  } : {
    rating: { add: -(NOW_RATING - eraLeagueRating(S)) }, sackPct: K.SK / K.A, ya: K.P / K.A, cmp: K.C, tdPct: K.T / K.A, intPct: K.I / K.A,
    scrimG: K.R, touchG: K.RA, ypTouch: K.Y, recG: K.AC, ypc: K.Y, fp: y >= 1990 ? null : false,
    // (targets were not counted before 1992: nothing per target is shown)
    tgtG: y >= 1992 ? K.A : false, ydsG: K.P, ypt: y >= 1992 ? K.P / K.A : false, catch: y >= 1992 ? K.C : false, dropRate: y >= 1992 ? null : false, tdRate: !S.isBucket && y < 1992 ? false : 1,
    tackles: g, tfl: g, pd: K.PB * g, sacks: K.SK * g, hits: K.A * g, ints: K.ID * g,
    fgPct: K.FG, m50: K.FG >= 0.9 ? g : null, long: K.FG >= 0.9 ? 1 : null, xpPct: y >= 2015 ? 1 : null, points: (K.T + K.FG) / 2 * g, gw: null,
    grade: 1, sacksA: K.SK * g, prsRate: 1, pen: g, pancakes: g,
  }
  const say = text => { let t = eraSay(S, text); for (const [re, to] of LENS_SAYS) t = t.replace(re, to); return t }
  return (E.lens = { of: key => (key in T ? T[key] : 1), say })
}
// ── an award by its name that season ─────────────────────────────────────────
// 1966-69: two leagues, two ballots. The NFL's was its MVP; the AFL's writers named a Player of the Year.
export function eraAward(S, team, A) {
  if (A !== 'MVP') return null
  const lg = leagueOf(S, team)
  return lg === 'AFL' ? 'AFL PLAYER OF THE YEAR' : lg === 'NFL' ? 'NFL MVP' : null
}

// a school as the files spell it, said the way it's known (the football file puts "University of" in front of colleges
// that never took it, and has the Pacific twice over)
const SCHOOL = { 'University of U. of Pacific': 'Pacific', 'U. of Pacific': 'Pacific', 'University of Cheyney': 'Cheyney State', 'University of Millersville': 'Millersville',
  'University of Shippensburg': 'Shippensburg', 'University of Clarion': 'Clarion', 'University of Sonoma State': 'Sonoma State', 'University of Ottawa (Kans.)': 'Ottawa (Kan.)', 'Ohio U.': 'Ohio', 'Southern U.': 'Southern',
  'Maryland Univ. (Eastern Shore)': 'Maryland-Eastern Shore', 'Boston Univ.': 'Boston University', 'New Mexico Highlands Univ.': 'New Mexico Highlands', 'Elizabeth City State Univ': 'Elizabeth City State',
  'Illinois (never played college football, was a basketball player)': 'Illinois', 'University of the Pacific (United States)': 'Pacific', 'Central State University, Oh': 'Central State (Ohio)',
  'Oklahoma State University–Stillwater': 'Oklahoma State', 'Concordia (QB)': 'Concordia (Que.)' }
// (two schools in the file, "Delta State University; Mississippi Gulf Coast CC": the first, the one he is listed from)
// (and the long forms as the box scores print them: "University of Akron" is Akron, "Grambling State University" Grambling State)
export const schoolName = col => (col ? SCHOOL[col] ?? String(col).split(';')[0].trim().replace(/^University of (?:the )?(?!(?:Tampa|New Haven|St\. Thomas|Detroit Mercy|Maine|Rochester|Bridgeport|Baltimore|the District of Columbia)\b)/, '').replace(/ State University$/, ' State') : col)
// ── the deadline: who can come ───────────────────────────────────────────────
// The trade cards' candidates (lib/scenarios.js) are today's men. In an era they are that season's: every other club's
// real players (his own league's, before the merger), each as the cards read one: { name, team, group, role, ovr, attrs, ... }.
const ROLE = { qb: 'quarterback', rb: 'running back', wr: 'receiver', te: 'tight end', ol: 'lineman', dl: 'defensive end', lb: 'linebacker', db: 'corner', k: 'kicker', guard: 'guard', big: 'big man' }
export function eraDealPool(S, team) {
  const E = S?.era
  if (!E) return null
  const lg = leagueOf(S, team)
  const key = `deal|${team}`
  E.dealPools ??= new Map()
  if (E.dealPools.has(key)) return E.dealPools.get(key)
  const out = {}
  for (const g of S.groups) out[g] = (S.pool[g] ?? []).filter(p => p.team !== team && (!lg || leagueOf(S, p.team) === lg)).map(p => ({ ...p, group: g, role: g === 'dl' ? (p.subpos === 'dt' ? 'defensive tackle' : 'defensive end') : g === 'db' ? (p.subpos === 's' ? 'safety' : 'corner') : ROLE[g], ovr: S.realOvr(g, p) })).sort((a, b) => b.ovr - a.ovr)
  E.dealPools.set(key, out)
  return out
}
// the same league, before the merger (1966-69: nobody moved between the NFL and the AFL)
export const sameLeague = (S, a, b) => { const x = leagueOf(S, a); return !x || x === leagueOf(S, b) }

// ── the words of the day ─────────────────────────────────────────────────────
// The cards, the feed and the questions are written in today's football and basketball. An old era's career reads
// them through this: a phrase that names something not there yet is said the way it was said then. [the first year
// the phrase is right (football: the year; basketball: the year the season ends), what to find, what to say]
const WORDS = {
  bucket: [
    [1980, /Too many long twos[^.]*\./g, 'Too many jumpers off the dribble. The coaches want the ball inside.'],
    [1980, /Pop out to the line/g, 'Pop out to the elbow'], [1980, /Step back behind the line/g, 'Step back for the jumper'],
    [1980, /Pull up from three/g, 'Pull up from the top of the key'], [1980, /three-pointers?/gi, 'jumper'], [1980, /\ba three\b/g, 'a jumper'], [1980, /\bthe three\b/g, 'the jumper'],
    [1980, /\bthrees\b/g, 'jumpers'], [1980, /from three\b/g, 'from outside'], [1980, /behind the (?:three-point )?line/g, 'from the top of the key'], [1980, /\bfrom deep\b/g, 'from outside'],
    [2012, /sit him on back-to-backs/gi, 'give him a night off'], [2012, /sit one of the five/gi, 'rest one of the starters'], [2012, /Switch everything/g, 'Fight over every screen'], [2012, /We switch everything[^?]*\?/g, 'We ask every man to guard his own. Can you?'],
    [2012, /DROP COVERAGE/g, 'SAGGING DEFENSE'], [2012, /STRETCH BIG/g, 'SHOOTING BIG MAN'], [2005, /RIM PROTECTOR/g, 'SHOT BLOCKER'], [2005, /Rim protector/g, 'Shot blocker'], [2005, /rim protector/g, 'shot blocker'], [2005, /rim protection/g, 'shot blocking'],
    [2000, /Player development coach/g, 'Assistant coach'], [2005, /A new performance staff/g, 'A new trainer'], [2005, /performance staff/g, 'trainers'], [1981, /Triple-double/g, '10-10-10 night'], [1981, /triple-double/g, '10-10-10 night'], [1981, /TRIPLE-DOUBLES/g, '10-10-10 NIGHTS'], [1981, /DOUBLE-DOUBLES/g, '10-10 NIGHTS'],
    [1980, /step out to the line/g, 'pop out to the elbow'], [1980, /hit a three at the buzzer/g, 'scored on a three-point play at the buzzer'], [1975, /The agent wants the extension done now\./g, 'He wants a new contract before camp.'],
    [1985, /torn ACL/g, 'torn knee ligaments'], [1985, /TORN ACL/g, 'TORN KNEE LIGAMENTS'], [1985, /MCL sprain/g, 'sprained knee'], [1985, /MCL SPRAIN/g, 'SPRAINED KNEE'], [1985, /torn meniscus/g, 'torn knee cartilage'], [1985, /TORN MENISCUS/g, 'TORN KNEE CARTILAGE'], [1990, /plantar fasciitis/g, 'bruised heel'], [1990, /PLANTAR FASCIITIS/g, 'BRUISED HEEL'], [1990, /Plantar fasciitis/g, 'Bruised heel'],
    [1980, /\b[PS]G(\d)?\b/g, 'G$1'], [1980, /\b[SP]F(\d)?\b/g, 'F$1'], [1980, /\b(?:point|shooting) guard\b/g, 'guard'], [1980, /\b(?:small|power) forward\b/g, 'forward'],
    [1989, /in free agency/g, 'in trades'], [1989, /two stars signed in a week/g, 'two trades in a week'], [1989, /spend big/g, 'deal for help'],
  ],
  nfl: [
    [1994, /every call goes through the middle linebacker's helmet/gi, 'every call comes in from the sideline by hand'], 
    [2009, /concussion protocol/gi, 'the doctors'], [2009, /cleared the first tests/g, 'seen the team doctor'],
    [1987, /SUNDAY NIGHT/g, 'SUNDAY'], [1987, /Sunday night/g, 'Sunday'], [2006, /THURSDAY NIGHT/g, 'SUNDAY'], [1970, /PRIME TIME/g, 'NATIONAL TV'], [2006, /Flexed/g, 'Moved'], [2006, /flexed/g, 'moved'],
    [2024, /The onside kick has been declared/g, 'They line up for the onside kick'], [1995, /\bOTAs\b/g, 'spring workouts'],
    [1975, /in the shotgun/g, 'under center'], [1975, /from the shotgun/g, 'from under center'], [1995, /wide-zone/g, 'sweep'], [1990, /veteran schedule: Wednesdays off/g, 'veteran\'s schedule: a lighter Wednesday'],
    [1973, /on the JUGS machine after practice/g, 'catching balls after practice'], [1973, /on the JUGS machine/g, 'catching extra balls'], [1973, /JUGS machine/g, 'extra work'], [1976, /turf toe/g, 'sprained toe'], [1976, /TURF TOE/g, 'SPRAINED TOE'], [1976, /Turf toe/g, 'Sprained toe'], [1990, /high ankle sprain/g, 'sprained ankle'], [1990, /HIGH ANKLE SPRAIN/g, 'SPRAINED ANKLE'], [1990, /High ankle sprain/g, 'Sprained ankle'],
    [1985, /TORN ACL/g, 'TORN KNEE LIGAMENTS'], [1985, /Torn ACL/g, 'Torn knee ligaments'], [1985, /MCL SPRAIN/g, 'SPRAINED KNEE'], [1985, /TORN MENISCUS/g, 'TORN KNEE CARTILAGE'], [1985, /Torn meniscus/g, 'Torn knee cartilage'], [1995, /LISFRANC FRACTURE/g, 'BROKEN FOOT'], [1990, /PLANTAR FASCIITIS/g, 'BRUISED HEEL'], [1990, /Plantar fasciitis/g, 'Bruised heel'],
    [2006, /FLEXED OUT/g, 'SPLIT OUT'], [1995, /The run fits get loose/g, 'The run defense gets loose'], [1990, /a three-technique/g, 'a tackle'], [1970, /Offensive coordinator/g, 'Offensive coach'], [1970, /Defensive coordinator/g, 'Defensive coach'],
    [1992, /TARGET SHARE/g, 'PASSES HIS WAY'], [1992, /TARGETS \/ GAME/g, 'PASSES HIS WAY / GAME'], [1992, /YARDS \/ TARGET/g, 'YARDS / PASS HIS WAY'], [1992, /\btargets\b/g, 'passes thrown his way'], [1985, /long snapper/g, 'center'], [1985, /A new strength staff/g, 'A new trainer'], [1985, /The strength staff wants/g, 'The trainer wants'], [1985, /strength staff/g, 'trainers'], [1990, /goes to a silent count/g, 'has to go on the ball'], [1985, /\bon tape\b/g, 'on film'], [1985, /watches tape/g, 'watches film'],
    [1970, /special teams coach\b/g, 'kicking coach'], [1985, /special teams coordinator/g, 'kicking coach'], [1970, /offensive coordinator/g, 'offensive coach'], [1970, /defensive coordinator/g, 'defensive coach'], [1970, /\bThe coordinator\b/g, 'The offensive coach'], [1970, /\bthe coordinator\b/g, 'the offensive coach'], [1990, /spends the spring with a private kicking coach/g, 'spends the spring kicking on his own'], [2010, /on the third day/g, 'in the late rounds'],
    [1975, /The agent wants an extension now\./g, 'He wants a new contract before camp.'], [1985, /torn ACL/g, 'torn knee ligaments'], [1985, /MCL sprain/g, 'sprained knee'], [1985, /torn meniscus/g, 'torn knee cartilage'], [1995, /Lisfranc fracture/g, 'broken foot'], [1990, /plantar fasciitis/g, 'bruised heel'], [1985, /Special teams coordinator/g, 'Kicking coach'],
    [1980, /He works the slot\./g, 'He lines up on the other side.'], [1980, /can move him inside, away from the matchup/g, 'can flip him to the other side, away from the matchup'], [1980, /Move inside, away from him/g, 'Flip to the other side'],
    [2005, /edge rushers/g, 'defensive ends'], [2005, /edge rusher/g, 'defensive end'], [2005, /\bEDGE(\d)?\b/g, 'DE$1'],
    [1993, /in free agency/g, 'in trades'], [1993, /two stars signed in a week/g, 'two trades in a week'], [1993, /spend big/g, 'deal for help'],
    [1982, /Sat out the combine and worked out at his pro day/g, 'Sat out the scouts\' workouts'], [1982, /^Pro day$/g, 'Sat out'], [1982, /his (?:college )?tape and his pro day/g, 'his college film'],
    [1982, /SKIP THE COMBINE/g, 'SKIP THE WORKOUT'], [1982, /THE COMBINE/g, 'SCOUTS\' WORKOUT'], [1982, /\bthe combine\b/g, 'the scouts\' workouts'], [1982, /\bcombine\b/g, 'workout'],
    [1990, /3-cone drill/g, 'Agility run'], [1982, /Gauntlet drill/g, 'Catching drill'], [1975, /Throwing velocity/g, 'Arm strength'],
  ],
}
const SAID = new Map()
export function eraSay(S, text) {
  const E = S?.era
  if (!E || E.custom || typeof text !== 'string' || text.length < 2) return text
  const id = `${S.id}|${E.season}|${text}`
  if (SAID.has(id)) return SAID.get(id)
  let s = text
  for (const [from, re, to] of WORDS[S.id] ?? []) if (E.season < from) s = s.replace(re, to)
  // (basketball had no combine before 2000: the Chicago pre-draft camp from 1982, and before it a club's own workouts)
  if (S.isBucket && E.season < 2000) {
    const camp = E.season >= 1983
    s = s.replace(/Sat out the combine and worked out at his pro day/g, camp ? 'Sat out the pre-draft camp in Chicago' : 'Sat out the pre-draft workouts')
      .replace(/skip the drills at the NBA combine/g, camp ? 'skip the drills at the pre-draft camp in Chicago' : 'skip the workouts')
      .replace(/SKIP THE COMBINE/g, camp ? 'SKIP THE CAMP' : 'SKIP THE WORKOUTS').replace(/THE COMBINE/g, camp ? 'PRE-DRAFT CAMP' : 'PRE-DRAFT WORKOUTS')
      .replace(/\b(?:the|NBA) combine\b/g, camp ? 'the pre-draft camp' : 'the pre-draft workouts').replace(/\bcombine\b/g, camp ? 'pre-draft camp' : 'pre-draft workouts')
      .replace(/his pro day/g, 'his private workouts')
  }
  if (SAID.size > 4000) SAID.clear()
  SAID.set(id, s)
  return s
}
// every string in a card, a feed entry or a list of questions (plain data), said the way of the day
export function eraSayAll(S, x, depth = 0) {
  if (!S?.era || S.era.custom || x == null || depth > 14) return x
  if (typeof x === 'string') return eraSay(S, x)
  if (Array.isArray(x)) { let same = true; const out = x.map(v => { const n = eraSayAll(S, v, depth + 1); if (n !== v) same = false; return n }); return same ? x : out }
  if (typeof x === 'object') { let out = null; for (const [k, v] of Object.entries(x)) { if (typeof v === 'function') continue; const n = eraSayAll(S, v, depth + 1); if (n !== v) (out ??= { ...x })[k] = n } return out ?? x }
  return x
}
