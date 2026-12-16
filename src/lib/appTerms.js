// The app's copy without the leagues' trademarks (the owner, 2026-11-17). Team nicknames are trademarks, so the app
// names a team by its place ("Kansas City", "Alabama"), and league marks give way to plain words (Super Bowl →
// Championship, Pro Bowl → All-Star, the NFL → the league, Heisman → Player of the Year...). MVP, All-Pro and Rookie
// of the Year are generic and stay.
//
// Like the jerseys (lib/appArt.js) it happens in one place: every piece of text React (or anything else) puts on
// the page goes through appSafe() on its way in, so no string in the game needs its own app version and the
// website, which never runs this, keeps every word. What it can't reach: text inside an <input>. Text drawn on a
// canvas goes through it too (below).
import INDEX from '../data/jersey-index.json'

// ── league marks: lib/termMap.js (shared with the clean build's HTML, scripts/clean-dist.mjs)
import { TERM_MAP as ALL_TERMS, DISCLAIMER, LEAGUE_NAME } from './termMap'
import { CLEAN, IS_APP } from './platform'
import { plain } from './plainText'
// (the clean build's extra rules only in the clean build: the app's own copy stays as it was; the leagues' names
// themselves only change in the app: the website may name the NFL and the NBA for information, owner 12-01)
export const TERM_MAP = (CLEAN ? ALL_TERMS : ALL_TERMS.filter(r => !r[2])).filter(r => IS_APP || r[2] !== LEAGUE_NAME)

const PLAIN = new Set(['green', 'white', 'red', 'blue', 'black', 'gold', 'orange', 'brown', 'gray', 'grey', 'wave', 'tide', 'storm', 'state', 'big', 'young', 'king', 'hill', 'wood', 'woods', 'rice', 'love', 'hunter', 'price', 'bell'])
// ── team nicknames ──────────────────────────────────────────────────────────────────────────────────────────
// football's screens read NFL first, then college; basketball's NBA, then college; baseball MLB
const SPORT_LEAGUES = { football: ['nfl', 'cfb'], basketball: ['nba', 'cbb'], baseball: ['mlb'], soccer: [] }
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const built = new Map()
// what the writers call a team besides its nickname, and the names a franchise played under before (the lore's "won
// the 1978 championship as the Washington Bullets"): by the place, like the rest. Read before the index, so "Wolves"
// on a basketball screen is Minnesota's, not a college's.
const EXTRA = {
  nba: {
    nick: { Sixers: 'Philadelphia', Cavs: 'Cleveland', Mavs: 'Dallas', Wolves: 'Minnesota', 'T-Wolves': 'Minnesota', Pels: 'New Orleans',
      SuperSonics: 'Seattle', Sonics: 'Seattle', Bullets: 'Washington' },
    full: [['Seattle', 'SuperSonics'], ['Seattle', 'Supersonics'], ['Vancouver', 'Grizzlies'], ['New Jersey', 'Nets'], ['New York', 'Nets'],
      ['Charlotte', 'Bobcats'], ['New Orleans', 'Hornets'], ['New Orleans/Oklahoma City', 'Hornets'], ['New Orleans', 'Jazz'], ['Washington', 'Bullets'],
      ['Baltimore', 'Bullets'], ['Capital', 'Bullets'], ['Buffalo', 'Braves'], ['San Diego', 'Clippers'], ['Kansas City', 'Kings'],
      ['Kansas City-Omaha', 'Kings'], ['Cincinnati', 'Royals'], ['Rochester', 'Royals'], ['Minneapolis', 'Lakers'], ['Philadelphia', 'Warriors'],
      ['San Francisco', 'Warriors'], ['Syracuse', 'Nationals'], ['St. Louis', 'Hawks'], ['Milwaukee', 'Hawks'], ['Fort Wayne', 'Pistons'],
      ['Chicago', 'Zephyrs'], ['San Diego', 'Rockets'], ['OKC', 'Thunder'], ['LA', 'Lakers'], ['L.A.', 'Lakers'], ['L.A.', 'Clippers'], ['GS', 'Warriors']],
  },
}
if (typeof globalThis !== 'undefined') globalThis.__eraClubsChanged = () => built.clear()
function teamRules(sport) {
  if (built.has(sport)) return built.get(sport)
  const full = new Map(), nick = new Map(), clash = new Set()
  for (const lg of SPORT_LEAGUES[sport] ?? []) {
    for (const [name, place] of Object.entries(EXTRA[lg]?.nick ?? {})) if (!nick.has(name)) nick.set(name, place)
    for (const [place, name] of EXTRA[lg]?.full ?? []) full.set(`${place} ${name}`, place)
    // (a Career in another era, lib/era.js noteClubs: that league's clubs by their full names, each at its city then:
    // the Baltimore Colts are Baltimore, the San Francisco Warriors San Francisco)
    // (an era's second club of a city, lib/era.js SAME_CITY: its own place, "New York (Green)", on its era-only name)
    for (const [place, name, own] of globalThis.__eraClubs?.[lg] ?? []) if (!full.has(`${place} ${name}`)) full.set(`${place} ${name}`, own ?? place)
    const seenHere = new Map()
    for (const t of Object.values(INDEX.teams[lg] ?? {})) {
      const [, , place, name] = t
      if (!place || !name) continue
      full.set(`${place} ${name}`, place)
      // a nickname two teams of this league share (Tigers, Bulldogs) can't say which; the full name still can
      if (seenHere.has(name) && seenHere.get(name) !== place) clash.add(lg + name)
      seenHere.set(name, place)
    }
    for (const [name, place] of seenHere) if (!clash.has(lg + name) && !nick.has(name)) nick.set(name, place)
    // a two-word nickname is often shortened to its last word (Blazers, Sox): that's the pro team's, not a college's
    const lastOf = n => n.split(' ').at(-1), lasts = [...seenHere.keys()].map(lastOf)
    for (const [name, place] of seenHere) {
      const w = lastOf(name)
      // (never a plain word that's also a surname or a colour: "Mean Green" made Taylen Green "Taylen North Texas", owner 11-30)
      if (w !== name && !PLAIN.has(w.toLowerCase()) && lasts.filter(x => x === w).length === 1 && !nick.has(w)) nick.set(w, place)
    }
    // and in capitals, the way a header or a jersey sets it
    for (const [name, place] of [...nick]) if (/[a-z]/.test(name) && !nick.has(name.toUpperCase())) nick.set(name.toUpperCase(), place.toUpperCase())
    for (const [name, place] of [...full]) if (/[a-z]/.test(name)) full.set(name.toUpperCase(), place.toUpperCase())
  }
  // ("the Boston Celtics win" → "Boston wins", "the Boston Celtics' coach" → "Boston's coach", "won it as the Washington
  // Bullets" → "won it in Washington")
  const fullRe = full.size ? new RegExp(`(?:\\b(as|AS) (?=(?:[Tt]he|THE) ))?(?:\\b([Tt]he|THE) )?\\b(${[...full.keys()].sort((a, b) => b.length - a.length).map(escRe).join('|')})\\b(['’](?!s))?${VERB_RE}`, 'g') : null
  // "the Chiefs are on the clock" → "Kansas City is on the clock"; "the Chiefs'" → "Kansas City's"
  // (not inside a person's name: Magic Johnson stays Magic Johnson)
  // (a capitalised word before it is the start of a name, "Santa Cruz Warriors", unless it's one of the words a
  // sentence or a header puts there: "Former Celtics guard", "WEEK 10 · AT JAGUARS", "VS CHIEFS")
  const nickRe = nick.size ? new RegExp(`(?:(\\b(?:[Tt]he|THE) )|(?<!\\b(?!(?:${BEFORE})\\b)[A-Z][a-zA-Z]+ ))\\b(${[...nick.keys()].sort((a, b) => b.length - a.length).map(escRe).join('|')})\\b(?! [A-Z][a-z])(['’](?!s))?${VERB_RE}`, 'g') : null
  // the clean build: a nickname in the singular too ("two MVP awards as a Rocket" → "two MVP awards in Houston")
  const one = new Map()
  if (CLEAN) for (const [name, place] of nick) if (/[a-z]s$/.test(name) && !/ss$/.test(name)) one.set(name.replace(/ies$/, 'y').replace(/ves$/, 'f').replace(/s$/, ''), place)
  const oneRe = one.size ? new RegExp(`\\bas an? (${[...one.keys()].sort((a, b) => b.length - a.length).map(escRe).join('|')})\\b(?![\\w'’-]| [A-Z][a-z])`, 'g') : null
  const r = { full, nick, fullRe, nickRe, one, oneRe }
  built.set(sport, r)
  return r
}
// A nickname is plural and a place is not: "the Chiefs win" becomes "Kansas City wins", "the CHIEFS WIN" "KANSAS CITY
// WINS". Only the verbs the game's lines use, and not after will / can / to and the like ("will the Chiefs win" stays bare).
const BEFORE_W = ['Former', 'Longtime', 'Ex', 'Then', 'Rival', 'Veteran', 'Both', 'Two', 'Three', 'Four', 'Five', 'Defending', 'Reigning', 'Current',
  'Future', 'Struggling', 'Surging', 'Visiting', 'Host', 'Beat', 'Beats', 'Against', 'Versus', 'Over', 'Unlike', 'At', 'In', 'With', 'For', 'From',
  'To', 'Of', 'And', 'But', 'Or', 'As', 'By', 'Like', 'Than', 'When', 'While', 'After', 'Before', 'Since', 'If', 'So', 'Every', 'Many', 'Most',
  'All', 'Some', 'No', 'Not', 'Even', 'Only', 'Also', 'Join', 'Joins', 'Joined', 'Leave', 'Leaves', 'Left', 'Signs', 'Signed', 'Traded', 'Trade',
  'Waived', 'Drafted', 'Draft', 'Released', 'Acquired', 'Claimed', 'Today', 'Tonight', 'Next', 'Last', 'Final', 'Game', 'Week', 'Home', 'Road', 'Upset', 'Stunned', 'Vs', 'V', 'Past', 'On', 'Week']
const BEFORE = [...BEFORE_W, ...BEFORE_W.map(w => w.toUpperCase())].join('|')
const VERB = { are: 'is', were: 'was', have: 'has', do: 'does', go: 'goes' }
const VERBS = ['are', 'were', 'have', 'win', 'lose', 'beat', 'keep', 'take', 'make', 'move', 'host', 'face', 'need', 'hold', 'lead',
  'go', 'do', 'look', 'play', 'come', 'get', 'open', 'close', 'visit', 'head', 'fall', 'rally', 'pull', 'edge', 'clinch', 'finish',
  'enter', 'trail', 'sit', 'stay', 'want', 'add', 'own', 'improve', 'drop', 'reach', 'miss', 'climb', 'slip', 'sweep', 'advance',
  'stun', 'hang', 'cruise', 'try', 'send', 'sign', 'give', 'reload', 'bring', 'redesign', 'build', 'rebuild', 'bottle', 'shut', 'hire', 'search', 'become', 'spend', 'put',
  // (the front office's: "the Magic offer Carter for Robinson" → "Orlando offers ...")
  'offer', 'ask', 'agree', 'call', 'trade', 'draft', 'deal', 'buy', 'sell', 'acquire', 'waive', 'release', 'claim', 'hire', 'fire', 'decline', 'accept', 'match', 'select', 'extend', 'turn', 'shoot', 'run', 'start', 'end', 'split', 'snap']
const VERB_RE = `( (?:${VERBS.join('|')}|${VERBS.join('|').toUpperCase()})\\b(?! (?:coach|coaches|COACH|COACHES|office|OFFICE)\\b))?`
// a nickname said in front of a part of the team ("the Steelers offense", "the Eagles coaching staff"): a place takes the
// possessive there ("Pittsburgh's offense"), never the bare name ("Pittsburgh offense")
const UNIT = /^ (?:offense|defense|offensive|defensive|coaching|coach|coaches|staff|front office|front seven|locker room|playbook|secondary|pass rush|run game|running game|passing game|sideline|fans|crowd|bench|backfield|receivers|linebackers|quarterback|beat writers|faithful|OFFENSE|DEFENSE)\b/
const MODAL = /\b(will|would|can|could|to|did|does|do|should|might|may|must|let|lets|help|helps|watch|see|saw|made|make|makes)\s+(?:the\s+)?$/i
function singular(verb, str, at) {
  if (!verb) return ''
  if (MODAL.test(str.slice(Math.max(0, at - 16), at))) return verb
  // (the second of two teams: "Falcons and Saints have been rivals" is two places and stays plural, "Atlanta and New
  // Orleans have"; the verb was made singular for the nearer one and read "has been rivals", audit 12-15)
  if (/\b(?:and|AND)\s+(?:the\s+|THE\s+)?$/.test(str.slice(Math.max(0, at - 12), at))) return verb
  const w = verb.slice(1), up = w === w.toUpperCase(), l = w.toLowerCase()
  const one = VERB[l] ?? (/(s|sh|ch|x|z)$/.test(l) ? l + 'es' : /[^aeiou]y$/.test(l) ? l.slice(0, -1) + 'ies' : l + 's')
  return ' ' + (up ? one.toUpperCase() : one)
}

// (the game on screen first: its root marks <html> (lib/sportSwitch.js theme: is-bucket, is-soccer, is-baseball), so a
// basketball screen is read with the NBA's names whatever the address says. Owner 12-02: an NBA Franchise final in the
// app read "Toledo 157, Hawai'i 152", the Rockets and the Warriors taken as the college football teams of those names)
const sportOfRoot = () => {
  try {
    const c = document.documentElement.classList
    return c.contains('is-bucket') ? 'basketball' : c.contains('is-soccer') ? 'soccer' : c.contains('is-baseball') ? 'baseball' : null
  } catch { return null }
}
export function sportOfPath(path) {
  if (path == null) { const r = typeof document !== 'undefined' ? sportOfRoot() : null; if (r) return r }
  const p = path ?? (typeof location !== 'undefined' ? location.pathname : '/')
  return p.startsWith('/bucket') ? 'basketball' : p.startsWith('/baseball') ? 'baseball' : p.startsWith('/soccer') ? 'soccer' : 'football'
}

const QUICK = /[A-Z]|\ders\b/
const cache = new Map()
// (an era's second club of a city: its word joiner read for the place, then gone from the words, lib/plainText.js)
export const appSafe = (text, sport = sportOfPath()) => plain(appSafe0(text, sport))
function appSafe0(text, sport) {
  if (typeof text !== 'string' || text.length < 2 || !QUICK.test(text)) return text
  const ck = sport + '\u0001' + text
  const hit = cache.get(ck)
  if (hit !== undefined) return hit
  // (a disclaimer names the leagues to say who we're not: it keeps every name)
  if (DISCLAIMER.test(text)) { cache.set(ck, text); return text }
  let s = text
  const T = teamRules(sport)
  if (T.fullRe) s = s.replace(T.fullRe, (m, as, the, name, apos, verb, at, str) => {
    const place = T.full.get(name), up = !/[a-z]/.test(name)
    const lead = as ? (up ? 'IN ' : 'in ') : ''
    return lead + place + (apos || (the && !verb && UNIT.test(str.slice(at + m.length))) ? (up ? "'S" : "'s") + (verb ?? '') : singular(verb, str, at + (as ? as.length + 1 : 0) + (the ? the.length + 1 : 0)))
  })
  if (T.oneRe) s = s.replace(T.oneRe, (m, name) => `in ${T.one.get(name)}`)
  if (T.nickRe) s = s.replace(T.nickRe, (m, the, name, apos, verb, at, str) => T.nick.get(name) + (apos || (the && !verb && UNIT.test(str.slice(at + m.length))) ? (/[a-z]/.test(name) ? "'s" : "'S") + (verb ?? '') : singular(verb, str, at)))
  // (a second verb for the same team: "the Warriors lose but lead the series" → "Golden State loses but leads the series")
  if (s !== text) s = s.replace(/(\b(?:loses|wins|falls|improves|ties|takes) [^.]*?\b(?:but|and) )(lead|trail|tie|take|win|sweep|improve|fall)\b(?= (?:the|to)\b)/g, (m, a, v) => a + singular(' ' + v, '', 0).slice(1))
  for (const [re, to] of TERM_MAP) s = s.replace(re, to)
  if (cache.size > 6000) cache.clear()
  cache.set(ck, s)
  return s
}

// Every text node on its way into the page: React makes text with document.createTextNode, changes it through
// nodeValue / data, and fills an element that holds only text with textContent.
let installed = false
export function installAppTerms() {
  if (installed || typeof window === 'undefined') return
  installed = true
  const create = Document.prototype.createTextNode
  Document.prototype.createTextNode = function (t) { return create.call(this, appSafe(String(t))) }
  const wrap = (proto, prop, ok) => {
    const d = Object.getOwnPropertyDescriptor(proto, prop)
    if (!d?.set) return
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, ok(this) && typeof v === 'string' ? appSafe(v) : v) } })
  }
  const notEditable = n => { const p = n.nodeType === 3 ? n.parentNode : n; return !(p && (p.nodeName === 'TEXTAREA' || p.nodeName === 'INPUT' || p.nodeName === 'STYLE' || p.nodeName === 'SCRIPT' || p.isContentEditable)) }
  wrap(Node.prototype, 'nodeValue', n => n.nodeType === 3 && notEditable(n))
  wrap(CharacterData.prototype, 'data', n => n.nodeType === 3 && notEditable(n))
  wrap(Node.prototype, 'textContent', n => n.nodeType === 1 && notEditable(n))
  // the tab title, and labels read aloud / shown on hover
  wrap(Document.prototype, 'title', () => true)
  const setAttr = Element.prototype.setAttribute
  const ATTRS = new Set(['title', 'aria-label', 'alt', 'placeholder'])
  const imgSet = HTMLImageElement.prototype.setAttribute   // lib/appArt.js may have wrapped it already: keep its swap
  const fix = (name, value, el) => ((ATTRS.has(name) || (name === 'content' && el?.nodeName === 'META')) && typeof value === 'string' ? appSafe(value) : value)   // (a page's description and share tags: Helmet)
  Element.prototype.setAttribute = function (name, value) { return setAttr.call(this, name, fix(name, value, this)) }
  if (imgSet !== setAttr) HTMLImageElement.prototype.setAttribute = function (name, value) { return imgSet.call(this, name, fix(name, value, this)) }
  // Text drawn on a canvas (share cards, the mini games' end zones and scoreboards, Blacktop's name tags): every
  // fillText, strokeText and the measureText that sizes it. Code that draws a word a letter at a time asks
  // globalThis.__appSafe for the whole word first (utils/seasonCard.js, lib/mg/kit.js).
  globalThis.__appSafe = appSafe
  globalThis.__appClean = CLEAN   // (code that names a team by a nickname two schools share asks it: lib/seasonDirector.js)
  for (const C of [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D]) {
    if (!C) continue
    for (const m of ['fillText', 'strokeText', 'measureText']) {
      const fn = C.prototype[m]
      if (fn) C.prototype[m] = function (text, ...rest) { return fn.call(this, typeof text === 'string' ? appSafe(text) : text, ...rest) }
    }
  }
  // The clean build only: words that leave the page (the share sheet's title and text, and the text a share link
  // carries to X, Facebook or Reddit) go through it too. The app's native share sheet: lib/platform.js shareNative
  if (!CLEAN) return
  const safe = v => (typeof v === 'string' ? appSafe(v) : v)
  if (typeof navigator !== 'undefined' && navigator.share) {
    const share = navigator.share.bind(navigator)
    try { navigator.share = data => share(data && typeof data === 'object' ? { ...data, title: safe(data.title), text: safe(data.text) } : data) } catch {}
  }
  const open = window.open
  const cleanUrl = u => {
    try {
      const x = new URL(String(u), location.href)
      if (x.origin === location.origin) return u
      let changed = false
      for (const k of ['text', 'quote', 'title']) { const v = x.searchParams.get(k); if (v && appSafe(v) !== v) { x.searchParams.set(k, appSafe(v)); changed = true } }
      return changed ? x.toString() : u
    } catch { return u }
  }
  window.open = function (u, ...rest) { return open.call(this, typeof u === 'string' ? cleanUrl(u) : u, ...rest) }
}
