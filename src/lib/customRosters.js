// CUSTOM ROSTERS: a league a player wrote himself, as a .json file, and passed to a friend (Career's IMPORT ROSTERS:
// components/app/EraPick.jsx; a career started on one is era 'custom:<id>', lib/eraMeta.js). No server and no accounts:
// the file is the whole thing, kept on this device.
//
// The file:
//   { "format": "bap-roster", "v": 1, "sport": "nfl" | "nba", "name": "1985 Bears and friends", "author": "optional",
//     "teams":   [ { "id": "CHI", "city": "Chicago", "name": "Bears", "conf": "NFC", "div": "Central", "color": "#0b162a", "color2": "#c83803" } ],
//     "players": [ { "name": "Walter Payton", "team": "CHI", "pos": "rb", "sub": "", "age": 31, "height": 70, "weight": 200, "number": 34,
//                    "attrs": { "speed": "A", "burst": 10 } } ] }
//
// This game is played by 12 to 16 year olds and these files come from other players, so validateRoster is the safety
// boundary: JSON.parse only, every field type-checked and length-capped, every name through the word filter, nothing
// copied that isn't named here (unknown fields are dropped), and what's saved is the cleaned copy, never the file.
import { TYPES as QB_TYPES, QBS, QB_PHYSICALS } from '../data/qbs'
import { RB_TYPES, RBS } from '../data/rbs'
import { WR_TYPES, WRS } from '../data/wrs'
import { TE_TYPES, TES } from '../data/tes'
import { OL_TYPES, OLS } from '../data/ols'
import { DL_TYPES, DLS } from '../data/dls'
import { LB_TYPES, LBS } from '../data/lbs'
import { DB_TYPES, DBS } from '../data/dbs'
import { K_TYPES, KS } from '../data/ks'
import { GUARD_TYPES, NBA_GUARD_PLAYERS } from '../data/nba-guards'
import { BIG_TYPES, NBA_BIG_PLAYERS } from '../data/nba-bigs'
import { NFL_TEAMS } from '../data/nfl-teams'
import { NBA_TEAMS } from '../data/nba-teams'
import { BIRTH_NFL, BIRTH_NBA } from '../data/player-ages'

export const ROSTER_FORMAT = 'bap-roster'
export const ROSTER_V = 1
export const MAX_BYTES = 1.5 * 1024 * 1024   // a file over this is turned away unread
export const MAX_SAVED = 8
const INDEX_KEY = 'bap_rosters_v1'
const keyOf = id => `bap_roster_v1_${id}`
const MAX_ERRORS = 200                       // (a file that's wrong everywhere: enough to fix, not a wall)
const MAX_PER_TEAM = 75

// the grade ladder (utils/simulation.js valToGrade): F is 0, S is 11
export const GRADES = ['F', 'D', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S']
const GRADE_VAL = new Map(GRADES.map((g, i) => [g, i]))
const DEFAULT_ATTR = 3   // a rating left out: a C

// the game's own id for the sport ('bucket') or the file's ('nba'): the file's word
const sportKey = s => (s === 'bucket' || s === 'nba' ? 'nba' : s === 'nfl' ? 'nfl' : null)

// POSITIONS and what a career needs of each on every team
const FB_POS = ['qb', 'rb', 'wr', 'te', 'ol', 'dl', 'lb', 'db', 'k']
const FB_SUB = { ol: ['LT', 'LG', 'C', 'RG', 'RT'], dl: ['edge', 'dt'], db: ['cb', 's'] }
const FB_NEED = { qb: 2, rb: 2, wr: 4, te: 2, ol: 5, dl: 5, lb: 4, db: 5, k: 1 }
const FB_SUB_NEED = { ol: { LT: 1, LG: 1, C: 1, RG: 1, RT: 1 }, dl: { edge: 2, dt: 2 }, db: { cb: 2, s: 2 } }
const FB_TYPES = { qb: QB_TYPES, rb: RB_TYPES, wr: WR_TYPES, te: TE_TYPES, ol: OL_TYPES, dl: DL_TYPES, lb: LB_TYPES, db: DB_TYPES, k: K_TYPES }
const FB_WORD = { qb: 'quarterbacks', rb: 'running backs', wr: 'receivers', te: 'tight ends', ol: 'offensive linemen', dl: 'defensive linemen', lb: 'linebackers', db: 'defensive backs', k: 'kicker' }
const SUB_WORD = { LT: 'left tackle', LG: 'left guard', C: 'center', RG: 'right guard', RT: 'right tackle', edge: 'edge rushers', dt: 'defensive tackles', cb: 'cornerbacks', s: 'safeties' }
const BK_POS = ['PG', 'SG', 'SF', 'PF', 'C']
const BK_GUARD = new Set(['PG', 'SG', 'SF'])
// the ratings a position is written with (the format guide reads this too)
export const attrKeys = (sport, pos) => (sportKey(sport) === 'nba' ? (BK_GUARD.has(String(pos).toUpperCase()) ? GUARD_TYPES : BK_POS.includes(String(pos).toUpperCase()) ? BIG_TYPES : null) : FB_TYPES[String(pos).toLowerCase()] ?? null)
export const ROSTER_GUIDE = {
  nfl: { positions: FB_POS, subs: FB_SUB, need: 'Every team: 2 qb, 2 rb, 4 wr, 2 te, 5 ol (one each of LT, LG, C, RG, RT), 5 dl (2 edge and 2 dt at least), 4 lb, 5 db (2 cb and 2 s at least), 1 k.', attrs: FB_POS.map(p => [p, FB_TYPES[p]]) },
  nba: { positions: BK_POS, subs: {}, need: 'Every team: 5 or more from PG, SG and SF, and 4 or more from PF and C.', attrs: [['PG / SG / SF', GUARD_TYPES], ['PF / C', BIG_TYPES]] },
}

// ── THE WORD FILTER ───────────────────────────────────────────────────
// (The game had no word list of its own: usernames are Discord's. This one is for roster files only.) A name is read
// with its accents off, its look-alike digits turned back into letters (5H1T) and letters spelled out one at a time put
// back together (F U C K). Then: a list of words that fail anywhere inside a word, stretched or not (SHIIIT); the worst
// few across a space as well; and the ones that are also part of real names (Dick Butkus, Hancock, Fukuda, Nigel) only
// when they stand alone as a word.
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' }
const plain = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[0134578@$!]/g, c => LEET[c] ?? c)
const squeeze = s => s.replace(/(.)\1+/g, '$1')
const W_ACROSS = ['fuck', 'cunt', 'nigger', 'nigga', 'faggot']
const W_INSIDE = ['fuck', 'shit', 'bitch', 'cunt', 'nigg', 'faggot', 'whore', 'slut', 'pussy', 'penis', 'vagina', 'porn', 'hitler', 'retard', 'asshole', 'dickhead', 'cocksuck', 'jizz', 'dildo', 'molest', 'bastard', 'blowjob', 'handjob', 'rapist', 'pedoph', 'wanker', 'bollock', 'dumbass', 'jackass', 'douche']
const W_STRETCH = W_INSIDE.filter(w => w !== 'nigg').map(squeeze)   // (stretched letters; "nig" would catch Nigel and Knight)
const W_ALONE = ['ass', 'asses', 'arse', 'cock', 'cocks', 'dicks', 'fag', 'fags', 'fuk', 'fuc', 'fuq', 'fck', 'fuker', 'rape', 'raped', 'nazi', 'nazis', 'kkk', 'cum', 'tit', 'tits', 'boob', 'boobs', 'sex', 'sexy', 'anus', 'anal', 'twat', 'piss', 'kike', 'spic', 'chink', 'pedo', 'kys', 'suicide', 'porno', 'hoe', 'hoes', 'thot', 'milf', 'wank', 'crap', 'damn', 'stfu', 'wtf', 'nig', 'niga']
const W_ALONE_STRETCH = W_ALONE.map(squeeze)
const SAFE_INSIDE = ['matsushita', 'shitara', 'yoshitake']   // (real names that only look like one)
export function cleanWords(text) {
  let p = plain(text)
  for (const ok of SAFE_INSIDE) p = p.split(ok).join(' ')
  // (letters spelled out one at a time are one word)
  const words = []
  let run = ''
  for (const w of p.split(/[^a-z]+/).filter(Boolean)) {
    if (w.length === 1) { run += w; continue }
    if (run) { words.push(run); run = '' }
    words.push(w)
  }
  if (run) words.push(run)
  // (broken into short pieces, FA G G OT: the worst few are looked for with the spaces out)
  if (/(^|[^a-z])[a-z]{1,2}([^a-z]|$)/.test(p)) {
    const all = p.replace(/[^a-z]/g, ''), sq = squeeze(all)
    if (W_ACROSS.some(b => all.includes(b) || (!b.startsWith('nigg') && sq.includes(squeeze(b))))) return false
  }
  for (let i = 0; i < words.length; i++) {
    const w = words[i], s = squeeze(w)
    if (W_INSIDE.some(b => w.includes(b)) || W_STRETCH.some(b => s.includes(b))) return false
    if (W_ALONE.includes(w) || (s !== w && W_ALONE_STRETCH.includes(s))) return false
    if (i && W_ACROSS.some(b => (words[i - 1] + w).includes(b))) return false
  }
  return true
}

// ── THE CHECKS ────────────────────────────────────────────────────────
const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v)
const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const tidy = (v, max) => String(v).replace(/\s+/g, ' ').trim().slice(0, max)
const NAME_RE = /^[A-Za-zÀ-ſ][A-Za-zÀ-ſ' .-]*$/        // a man's name: letters, spaces, . ' -
const TITLE_RE = /^[A-Za-z0-9À-ſ][A-Za-z0-9À-ſ' .&-]*$/  // a team, a city, a file's name: digits too (49ers, 1985)
const COLOR_RE = /^#[0-9a-fA-F]{6}$/
const shown = v => { const s = typeof v === 'string' ? v : JSON.stringify(v) ?? String(v); return s.length > 24 ? `${s.slice(0, 24)}...` : s }

// a rating: a number 0 to 11 or a letter grade F to S. Returns the number, or null when it's neither
function ratingOf(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 && v <= 11 ? Math.round(v * 10) / 10 : null
  if (typeof v === 'string') { const g = GRADE_VAL.get(v.trim().toUpperCase()); return g ?? null }
  return null
}
const intIn = (v, lo, hi) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null)

// validateRoster(json): json is the file's text or what it parsed to.
// → { ok, errors, warnings, roster (the cleaned copy, or null), summary: { sport, name, author, teams, players } | null }
export function validateRoster(json) {
  const errors = [], warnings = []
  let more = 0
  const err = m => { if (errors.length < MAX_ERRORS) errors.push(m); else more++ }
  const done = (roster = null) => {
    if (more) errors.push(`and ${more} more like these.`)
    const ok = !errors.length && !!roster
    return { ok, errors, warnings, roster: ok ? roster : null, summary: roster ? { sport: roster.sport, name: roster.name, author: roster.author, teams: roster.teams.length, players: roster.players.length } : null }
  }
  let d = json
  if (typeof json === 'string') {
    if (json.length > MAX_BYTES) { err('This file is over 1.5 MB. A roster file has to be smaller than that.'); return done() }
    if (!json.trim()) { err('There is nothing here. Choose a roster file or paste its text.'); return done() }
    try { d = JSON.parse(json) } catch { err('This is not a roster file: the text is not valid JSON. Check for a missing comma, quote or bracket.'); return done() }
  } else {
    let size = 0
    try { size = JSON.stringify(json)?.length ?? 0 } catch { err('This is not a roster file.'); return done() }
    if (size > MAX_BYTES) { err('This file is over 1.5 MB. A roster file has to be smaller than that.'); return done() }
  }
  if (!isObj(d)) { err('This is not a roster file: it has to be one object with "format", "sport", "name", "teams" and "players".'); return done() }
  if (own(d, 'format') !== ROSTER_FORMAT) { err(`This is not a roster file: "format" has to be "${ROSTER_FORMAT}".`); return done() }
  if (own(d, 'v') !== ROSTER_V) { err(`This roster file is version ${shown(own(d, 'v'))}. This game reads version ${ROSTER_V}.`); return done() }
  const sport = own(d, 'sport') === 'nfl' || own(d, 'sport') === 'nba' ? d.sport : null
  if (!sport) { err('"sport" has to be "nfl" or "nba".'); return done() }

  // the file's own name, and who made it
  let name = ''
  const rawName = own(d, 'name')
  if (typeof rawName !== 'string' || tidy(rawName, 60).length < 2) err('The roster needs a "name" of 2 to 40 characters.')
  else {
    name = tidy(rawName, 60)
    if (name.length > 40) err('The roster\'s name is too long: 40 characters at most.')
    else if (!TITLE_RE.test(name)) err('The roster\'s name can only use letters, numbers, spaces and . \' - &')
    else if (!cleanWords(name)) err('The roster\'s name has a word this game does not allow.')
  }
  let author = ''
  const rawAuthor = own(d, 'author')
  if (rawAuthor != null && rawAuthor !== '') {
    if (typeof rawAuthor !== 'string') err('"author" has to be text.')
    else {
      author = tidy(rawAuthor, 40)
      if (author.length > 24) err('The author\'s name is too long: 24 characters at most.')
      else if (!TITLE_RE.test(author)) err('The author\'s name can only use letters, numbers, spaces and . \' - &')
      else if (!cleanWords(author)) err('The author\'s name has a word this game does not allow.')
    }
  }

  // TEAMS
  const rawTeams = own(d, 'teams'), rawPlayers = own(d, 'players')
  if (!Array.isArray(rawTeams)) { err('"teams" has to be a list of teams.'); return done() }
  if (!Array.isArray(rawPlayers)) { err('"players" has to be a list of players.'); return done() }
  if (rawTeams.length < 4 || rawTeams.length > 40) { err(`A roster has 4 to 40 teams. This one has ${rawTeams.length}.`); if (rawTeams.length > 40) return done() }
  if (rawPlayers.length > 40 * MAX_PER_TEAM) { err(`This file has ${rawPlayers.length} players. ${40 * MAX_PER_TEAM} is the most a roster can hold.`); return done() }
  const teams = [], byId = new Map()
  const text = (t, key, who, { need = false, max = 24, min = 2 } = {}) => {
    const v = own(t, key)
    if (v == null || v === '') { if (need) err(`${who} needs a "${key}".`); return '' }
    if (typeof v !== 'string') { err(`${who}: "${key}" has to be text.`); return '' }
    const s = tidy(v, max + 8)
    if (s.length < min || s.length > max) { err(`${who}: "${key}" has to be ${min} to ${max} characters.`); return '' }
    if (!TITLE_RE.test(s)) { err(`${who}: "${key}" can only use letters, numbers, spaces and . ' - &`); return '' }
    if (!cleanWords(s)) { err(`${who}: "${key}" has a word this game does not allow.`); return '' }
    return s
  }
  rawTeams.forEach((t, i) => {
    const n = `Team ${i + 1}`
    if (!isObj(t)) { err(`${n} is not a team: it has to be an object with "id", "name" and "conf".`); return }
    const rawId = own(t, 'id')
    const id = typeof rawId === 'string' && /^[A-Za-z]{2,4}$/.test(rawId.trim()) ? rawId.trim().toUpperCase() : null
    if (!id) { err(`${n}: "id" has to be 2 to 4 letters, like CHI. It is ${shown(rawId)}.`); return }
    if (byId.has(id)) { err(`Two teams have the id ${id}. Every team needs its own.`); return }
    const who = `Team ${id}`
    const team = { id, city: text(t, 'city', who), name: text(t, 'name', who, { need: true }), conf: text(t, 'conf', who, { need: true, max: 16, min: 1 }), div: text(t, 'div', who, { max: 16, min: 1 }), color: '#3a4048', color2: '#ffffff' }
    for (const key of ['color', 'color2']) {
      const c = own(t, key)
      if (c == null || c === '') { if (key === 'color') warnings.push(`${who} has no "color": it plays in grey.`); continue }
      if (typeof c !== 'string' || !COLOR_RE.test(c.trim())) err(`${who}: "${key}" has to be a colour like #0b162a. It is ${shown(c)}.`)
      else team[key] = c.trim().toLowerCase()
    }
    byId.set(id, team); teams.push(team)
  })
  const confs = [...new Set(teams.map(t => t.conf.toUpperCase()).filter(Boolean))]
  if (confs.length > 2) err(`A roster has 1 or 2 conferences. This one has ${confs.length}: ${confs.slice(0, 6).join(', ')}.`)

  // PLAYERS
  const players = [], seen = new Map(), count = new Map()   // seen: team → names; count: team → { pos / sub: n }
  let defaulted = 0
  const posOf = raw => { if (typeof raw !== 'string') return null; const p = raw.trim(); return sport === 'nba' ? (BK_POS.includes(p.toUpperCase()) ? p.toUpperCase() : null) : (FB_POS.includes(p.toLowerCase()) ? p.toLowerCase() : null) }
  rawPlayers.forEach((p, i) => {
    const n = `Player ${i + 1}`
    if (!isObj(p)) { err(`${n} is not a player: it has to be an object with "name", "team", "pos" and "attrs".`); return }
    const rawN = own(p, 'name')
    if (typeof rawN !== 'string' || !rawN.trim()) { err(`${n} needs a "name".`); return }
    const nm = tidy(rawN, 40), who = `${shown(nm)}`
    if (nm.length < 2 || nm.length > 28) { err(`${n} (${who}): a name is 2 to 28 characters.`); return }
    if (!NAME_RE.test(nm)) { err(`${n} (${who}): a name can only use letters, spaces and . ' -`); return }
    if (!cleanWords(nm)) { err(`${n}: his name has a word this game does not allow.`); return }
    const rawT = own(p, 'team'), tid = typeof rawT === 'string' ? rawT.trim().toUpperCase() : null
    if (!tid || !byId.has(tid)) { err(`${nm}: his "team" is ${shown(rawT)}, which is not one of this roster's team ids.`); return }
    const pos = posOf(own(p, 'pos'))
    if (!pos) { err(`${nm} (${tid}): "pos" is ${shown(own(p, 'pos'))}. It has to be one of ${(sport === 'nba' ? BK_POS : FB_POS).join(', ')}.`); return }
    let sub = ''
    if (sport === 'nfl' && FB_SUB[pos]) {
      const rawS = own(p, 'sub'), s = typeof rawS === 'string' ? rawS.trim() : ''
      sub = FB_SUB[pos].find(x => x.toLowerCase() === s.toLowerCase()) ?? ''
      if (!sub) { err(`${nm} (${tid}): a ${pos} needs a "sub" of ${FB_SUB[pos].join(', ')}. It is ${shown(rawS ?? '')}.`); return }
    }
    const names = seen.get(tid) ?? seen.set(tid, new Set()).get(tid)
    if (names.has(nm.toLowerCase())) { err(`${nm} is on ${tid} twice.`); return }
    if (names.size >= MAX_PER_TEAM) { if (names.size === MAX_PER_TEAM) { err(`Team ${tid} has more than ${MAX_PER_TEAM} players.`); names.add(`\u0000${i}`) } return }
    const out = { name: nm, team: tid, pos, sub, age: null, height: null, weight: null, number: null, attrs: {} }
    let bad = false
    for (const [key, lo, hi, what] of [['age', 18, 45, 'an age from 18 to 45'], ['height', 60, 96, 'a height from 60 to 96 inches'], ['weight', 140, 400, 'a weight from 140 to 400 pounds'], ['number', 0, 99, 'a number from 0 to 99']]) {
      const v = own(p, key)
      if (v == null || v === '') continue
      const x = intIn(v, lo, hi)
      if (x == null) { err(`${nm} (${tid}): "${key}" has to be ${what}, a whole number. It is ${shown(v)}.`); bad = true } else out[key] = x
    }
    const keys = attrKeys(sport, pos), rawA = own(p, 'attrs')
    if (rawA != null && !isObj(rawA)) { err(`${nm} (${tid}): "attrs" has to be an object of ratings.`); return }
    const wrong = rawA ? Object.keys(rawA).filter(k => !keys.includes(k)) : []
    if (wrong.length) { err(`${nm} (${tid}): ${wrong.length === 1 ? `"${shown(wrong[0])}" is not a rating` : `${wrong.slice(0, 3).map(k => `"${shown(k)}"`).join(', ')}${wrong.length > 3 ? ` and ${wrong.length - 3} more are not ratings` : ' are not ratings'}`} for a ${pos}. A ${pos}'s are ${keys.join(', ')}.`); bad = true }
    for (const k of keys) {
      const v = rawA ? own(rawA, k) : undefined
      if (v == null) { out.attrs[k] = DEFAULT_ATTR; defaulted++; continue }
      const x = ratingOf(v)
      if (x == null) { err(`${nm} (${tid}): "${k}" is ${shown(v)}. A rating is a number 0 to 11 or a grade ${GRADES.join(' ')}.`); bad = true } else out.attrs[k] = x
    }
    if (bad) return
    names.add(nm.toLowerCase())
    const c = count.get(tid) ?? count.set(tid, {}).get(tid)
    c[pos] = (c[pos] ?? 0) + 1
    if (sub) c[`${pos}:${sub}`] = (c[`${pos}:${sub}`] ?? 0) + 1
    players.push(out)
  })
  if (defaulted) warnings.push(`${defaulted} ${defaulted === 1 ? 'rating was' : 'ratings were'} left out and set to a C.`)

  // DEPTH: every team has to be able to field a side (only once the players themselves read cleanly: a man turned away
  // above would show up here a second time as a hole)
  if (!errors.length) for (const t of teams) {
    const c = count.get(t.id) ?? {}, short = []
    if (sport === 'nba') {
      const g = (c.PG ?? 0) + (c.SG ?? 0) + (c.SF ?? 0), b = (c.PF ?? 0) + (c.C ?? 0)
      if (g < 5) short.push(`${g} of the 5 it needs from PG, SG and SF`)
      if (b < 4) short.push(`${b} of the 4 it needs from PF and C`)
    } else for (const pos of FB_POS) {
      const have = c[pos] ?? 0
      if (have < FB_NEED[pos]) short.push(`${have} of ${FB_NEED[pos]} ${FB_WORD[pos]}`)
      else for (const [s, need] of Object.entries(FB_SUB_NEED[pos] ?? {})) if ((c[`${pos}:${s}`] ?? 0) < need) short.push(need === 1 ? `no ${SUB_WORD[s]}` : `${c[`${pos}:${s}`] ?? 0} of ${need} ${SUB_WORD[s]}`)
    }
    if (short.length) err(`Team ${t.id} is short: ${short.join(', ')}.`)
  }
  return done({ format: ROSTER_FORMAT, v: ROSTER_V, sport, name, author, teams, players })
}

// ── THE FILE'S TEXT ───────────────────────────────────────────────────
// one team and one player to a line, so a file can be read and edited by hand. grades: ratings as letters (the template)
function rosterText(r, { grades = false } = {}) {
  const j = JSON.stringify
  const team = t => `    { "id": ${j(t.id)}, "city": ${j(t.city)}, "name": ${j(t.name)}, "conf": ${j(t.conf)}, "div": ${j(t.div)}, "color": ${j(t.color)}, "color2": ${j(t.color2)} }`
  const attrs = a => `{ ${Object.entries(a).map(([k, v]) => `${j(k)}: ${grades && Number.isInteger(v) ? j(GRADES[v]) : v}`).join(', ')} }`
  const player = p => `    { "name": ${j(p.name)}, "team": ${j(p.team)}, "pos": ${j(p.pos)}, "sub": ${j(p.sub)}${['age', 'height', 'weight', 'number'].map(k => (p[k] != null ? `, "${k}": ${p[k]}` : '')).join('')}, "attrs": ${attrs(p.attrs)} }`
  return `{\n  "format": ${j(r.format)}, "v": ${r.v}, "sport": ${j(r.sport)},\n  "name": ${j(r.name)}, "author": ${j(r.author)},\n  "teams": [\n${r.teams.map(team).join(',\n')}\n  ],\n  "players": [\n${r.players.map(player).join(',\n')}\n  ]\n}\n`
}

// ── SAVED ON THIS DEVICE ──────────────────────────────────────────────
const store = () => { try { return globalThis.localStorage ?? null } catch { return null } }
const idOf = v => { const s = String(v ?? ''); const id = s.startsWith('custom:') ? s.slice(7) : s; return /^[a-z0-9]{6,12}$/.test(id) ? id : null }
function readIndex() {
  try {
    const l = JSON.parse(store()?.getItem(INDEX_KEY) ?? '[]')
    return Array.isArray(l) ? l.filter(x => isObj(x) && idOf(x.id) && (x.sport === 'nfl' || x.sport === 'nba')).map(x => ({ id: x.id, sport: x.sport, name: tidy(x.name ?? '', 40), author: tidy(x.author ?? '', 24), teams: x.teams | 0, players: x.players | 0, at: Number(x.at) || 0 })) : []
  } catch { return [] }
}
// the rosters saved for a sport ('nfl'; 'nba' or the game's 'bucket'; none: all of them), newest first
export function listRosters(sport = null) {
  const s = sport == null ? null : sportKey(sport)
  return readIndex().filter(x => !s || x.sport === s).sort((a, b) => b.at - a.at)
}
// a saved roster, checked again on the way out (what's in storage is no more trusted than a file). null: gone or spoiled
export function loadRoster(id) {
  const k = idOf(id)
  if (!k) return null
  let text = null
  try { text = store()?.getItem(keyOf(k)) ?? null } catch {}
  if (!text) return null
  const v = validateRoster(text)
  return v.ok ? { ...v.roster, id: k } : null
}
// saves the cleaned copy and returns its id. A roster of the same sport and name is replaced (a file brought in again
// after an edit). Throws an Error whose message says why, in plain words
export function saveRoster(roster) {
  const v = validateRoster(roster)
  if (!v.ok) throw new Error(v.errors[0] ?? 'This roster did not pass its checks.')
  const st = store()
  if (!st) throw new Error('This browser is not letting the game save anything, so the roster was not kept.')
  const r = v.roster, index = readIndex()
  const was = index.find(x => x.sport === r.sport && x.name.toLowerCase() === r.name.toLowerCase())
  if (!was && index.length >= MAX_SAVED) throw new Error(`${MAX_SAVED} rosters are saved already. Delete one to make room.`)
  let id = was?.id
  while (!id || (!was && index.some(x => x.id === id))) id = Math.random().toString(36).slice(2, 10).padEnd(8, '0')
  const text = JSON.stringify(r)
  try {
    st.setItem(keyOf(id), text)
    st.setItem(INDEX_KEY, JSON.stringify([...index.filter(x => x.id !== id), { id, sport: r.sport, name: r.name, author: r.author, teams: r.teams.length, players: r.players.length, at: Date.now() }]))
  } catch {
    if (!was) { try { st.removeItem(keyOf(id)) } catch {} }
    throw new Error('This device is out of room for another roster. Delete a saved roster and try again.')
  }
  return id
}
export function removeRoster(id) {
  const k = idOf(id), st = store()
  if (!k || !st) return false
  try { st.removeItem(keyOf(k)); st.setItem(INDEX_KEY, JSON.stringify(readIndex().filter(x => x.id !== k))) } catch { return false }
  return true
}
// a saved roster as the text of its .json file (null: no such roster)
export function exportRoster(id) {
  const r = loadRoster(id)
  if (!r) return null
  const { id: _id, ...file } = r
  return rosterText(file)
}
// the name a roster's file is saved under
export const rosterFileName = name => `${String(name || 'roster').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'roster'}.bap-roster.json`

// ── THE TEMPLATE ──────────────────────────────────────────────────────
// A small file that passes: four of today's real teams with the depth a career needs. Where the game's own pool has
// fewer men at a spot than a team needs, the rest are named as reserves, rated a C, for the writer to replace.
const TPL = {
  nfl: { name: 'Four Team League', teams: ['KC', 'BUF', 'PHI', 'DET'] },
  nba: { name: 'Four Team League', teams: ['BOS', 'NYK', 'OKC', 'DEN'] },
}
const NBA_EAST = new Set(['ATL', 'BOS', 'BKN', 'CHA', 'CHI', 'CLE', 'DET', 'IND', 'MIA', 'MIL', 'NYK', 'ORL', 'PHI', 'TOR', 'WAS'])
const RES_WORD = { qb: 'Quarterback', rb: 'Back', wr: 'Wideout', te: 'Tight End', k: 'Kicker', lb: 'Linebacker', LT: 'Left Tackle', LG: 'Left Guard', C: 'Center', RG: 'Right Guard', RT: 'Right Tackle', edge: 'Edge', dt: 'Tackle', cb: 'Corner', s: 'Safety', G: 'Guard', B: 'Big' }
const ROMAN = ['', ' II', ' III', ' IV', ' V']
const cleanPlayerName = n => tidy(String(n).replace(/[^A-Za-zÀ-ſ' .-]/g, ''), 28)
export function rosterTemplate(sport) {
  const s = sportKey(sport) ?? 'nfl', year = new Date().getFullYear()
  const born = s === 'nba' ? BIRTH_NBA : BIRTH_NFL
  const teams = [], players = []
  const man = (p, tid, pos, sub, keys) => {
    const age = born[p.name] ? Math.max(18, Math.min(45, year - born[p.name])) : null
    const h = p.height ?? QB_PHYSICALS[p.name]?.height, w = p.weight ?? QB_PHYSICALS[p.name]?.weight
    players.push({ name: cleanPlayerName(p.name), team: tid, pos, sub, age, height: intIn(h, 60, 96), weight: intIn(w, 140, 400), number: intIn(Number(p.number), 0, 99), attrs: Object.fromEntries(keys.map(k => [k, Math.max(0, Math.min(11, Math.round(p.attrs?.[k] ?? DEFAULT_ATTR)))])) })
  }
  const reserve = (t, tid, pos, sub, word, keys, n) => players.push({ name: `${t} Reserve ${word}${ROMAN[n] ?? ''}`.slice(0, 28).trim(), team: tid, pos, sub, age: null, height: null, weight: null, number: null, attrs: Object.fromEntries(keys.map(k => [k, DEFAULT_ATTR])) })
  // n men for a spot: the pool's best first, then reserves
  const fill = (t, tid, pos, sub, word, pool, n) => {
    const keys = attrKeys(s, pos), sum = p => keys.reduce((a, k) => a + (p.attrs?.[k] ?? 0), 0)
    const have = pool.filter(p => p.team === tid).sort((a, b) => sum(b) - sum(a)).slice(0, n)
    have.forEach(p => man(p, tid, pos, sub, keys))
    for (let i = have.length; i < n; i++) reserve(t, tid, pos, sub, word, keys, i - have.length)
  }
  for (const tid of TPL[s].teams) {
    if (s === 'nba') {
      const T = NBA_TEAMS.find(x => x.short === tid), nick = T.name.split(' ').pop(), city = T.name.slice(0, -nick.length).trim()
      teams.push({ id: tid, city, name: nick, conf: NBA_EAST.has(tid) ? 'East' : 'West', div: '', color: T.color.toLowerCase(), color2: T.color2.toLowerCase() })
      const sum = (p, keys) => keys.reduce((a, k) => a + (p.attrs?.[k] ?? 0), 0)
      const g = NBA_GUARD_PLAYERS.filter(p => p.team === tid && BK_GUARD.has(p.position)).sort((a, b) => sum(b, GUARD_TYPES) - sum(a, GUARD_TYPES)).slice(0, 5)
      g.forEach(p => man(p, tid, p.position, '', GUARD_TYPES))
      for (let i = g.length; i < 5; i++) reserve(nick, tid, 'SG', '', RES_WORD.G, GUARD_TYPES, i - g.length)
      const b = NBA_BIG_PLAYERS.filter(p => p.team === tid && (p.position === 'PF' || p.position === 'C')).sort((a, c) => sum(c, BIG_TYPES) - sum(a, BIG_TYPES)).slice(0, 4)
      b.forEach(p => man(p, tid, p.position, '', BIG_TYPES))
      for (let i = b.length; i < 4; i++) reserve(nick, tid, i % 2 ? 'C' : 'PF', '', RES_WORD.B, BIG_TYPES, i - b.length)
      continue
    }
    const T = NFL_TEAMS.find(x => x.short === tid), nick = T.name.split(' ').pop(), city = T.name.slice(0, -nick.length).trim()
    teams.push({ id: tid, city, name: nick, conf: T.conf, div: String(T.div ?? '').replace(/^(AFC|NFC)\s+/, ''), color: T.color.toLowerCase(), color2: T.color2.toLowerCase() })
    fill(nick, tid, 'qb', '', RES_WORD.qb, QBS, 2)
    fill(nick, tid, 'rb', '', RES_WORD.rb, RBS, 2)
    fill(nick, tid, 'wr', '', RES_WORD.wr, WRS, 4)
    fill(nick, tid, 'te', '', RES_WORD.te, TES, 2)
    for (const sub of FB_SUB.ol) fill(nick, tid, 'ol', sub, RES_WORD[sub], OLS.filter(p => (p.subpos ?? p.pos) === sub), 1)
    fill(nick, tid, 'dl', 'edge', RES_WORD.edge, DLS.filter(p => p.subpos === 'edge'), 3)
    fill(nick, tid, 'dl', 'dt', RES_WORD.dt, DLS.filter(p => p.subpos === 'dt'), 2)
    fill(nick, tid, 'lb', '', RES_WORD.lb, LBS, 4)
    fill(nick, tid, 'db', 'cb', RES_WORD.cb, DBS.filter(p => p.subpos === 'cb'), 3)
    fill(nick, tid, 'db', 's', RES_WORD.s, DBS.filter(p => p.subpos === 's'), 2)
    fill(nick, tid, 'k', '', RES_WORD.k, KS, 1)
  }
  return rosterText({ format: ROSTER_FORMAT, v: ROSTER_V, sport: s, name: TPL[s].name, author: 'Build-A-Player', teams, players }, { grades: true })
}
