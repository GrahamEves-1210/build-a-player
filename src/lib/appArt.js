// The app swaps every player photo for his jersey art and every team logo for its tag (lib/jerseyArt.js).
// It's done once, where a picture gets its address: any <img> (or SVG <image>, or new Image()) given a headshot
// or a /logos/ address is handed the jersey or the tag instead, so the hundreds of places that show a photo or a
// logo need no change of their own and the website (which never runs this) stays exactly as it is.
//
// Who wears what comes from data/jersey-index.json (scripts/build-jersey-index.mjs, run by npm run build:app):
// headshot file → league, team, number, position, and every team's two colours. A photo the index doesn't know
// still turns into a plain grey jersey: no photo ever shows in the app.
//
// Drawn faces (Franchise's generated players, the generic silhouettes) aren't photos and are left alone.
import { letterMarkSvg } from './letterMark'
import { soccerMarkSvg } from './soccerLetterMark'
import { nbaLetterMarkSvg } from './letterMarkNba'
import { mlbLetterMarkSvg } from './letterMarkMlb'
import { collegeMarkSvg } from './collegeMark'
import INDEX from '../data/jersey-index.json'
import { jerseySvg, svgUri, kitOf, setJersey3d, simpleJerseys } from './jerseyArt'
import { teamBadgeSvg, confTagSvg, badgeLetters } from './teamBadge.js'
import { hasFlag } from './flagArt.js'
import { numberFor } from './jerseyNumber'
import { CLEAN } from './platform'
import { trophySvg } from './trophyArt'

const cache = new Map()
const HEADSHOT = /\/headshots\/(.+?)\.(?:webp|png|jpe?g)(?:[?#&].*)?$/i
// (national flags in /logos/nations: the nation's badge, its stylized flag in the badges' frame, owner 12-02 "for world
// cup country logos just make it their stylized country flag"; every FIFA code has one, lib/flagArt.js)
const LOGO = /\/logos\/(?:(nba|cfb|cbb|mlb|soccer|nations)\/)?(?:dark\/|light\/|sm\/)?(conf-)?([A-Za-z0-9&_-]{2,8})\.(?:png|webp|svg)(?:[?#].*)?$/i
// which tables a logo folder's abbreviation is looked up in, first match wins
const LOGO_LEAGUES = { '': ['nfl'], nba: ['nba'], cfb: ['cfb', 'cbb'], cbb: ['cbb', 'cfb'], mlb: ['mlb'], soccer: ['soc', 'nat'], nations: ['nat', 'soc'] }

// a photo the index doesn't know: its league from its folder (a soccer face gets a soccer shirt, not a football jersey)
const folderOf = (key, hint) => (hint === 'nba' || /^cbb_/.test(key) ? 'nba' : hint === 'soccer' || /^soccer\//.test(key) ? 'soc' : hint === 'mlb' || /^mlb\//.test(key) ? 'mlb' : 'nfl')
const colorsOf = (lg, team) => INDEX.teams[lg]?.[team] ?? null
// a screen's team for him (lib/teamHint.js) in his row's league, or in its pro/college twin (a college legend's photo
// shown on his NFL team in Depth Chart: the Raiders' jersey, not Fresno State's): [league, team]
// (a soccer man's club or his country: an all-time striker is spun off his national side)
const TWIN = { nfl: 'cfb', cfb: 'nfl', nba: 'cbb', cbb: 'nba', soc: 'nat', nat: 'soc' }
// (only the pro modes hint, Depth Chart, Salary Cap, Trait Auction: so the pro league first, CIN is the Bengals, not the Bearcats)
const PRO = { nfl: 'nfl', cfb: 'nfl', nba: 'nba', cbb: 'nba' }
// (a college screen names the league too, team=cfb.CIN: the Bearcats, where a bare CIN would be the Bengals)
// (the hint can carry his number on that team too, team=OKC&num=35: a build's trait chip, lib/teamHint.js. It rides
// on the team as OKC#35, so every drawing made for that team and number is kept as one, ART below)
const hintOf = src => {
  const s = String(src), m = /[?#&]team=(?:(nfl|cfb|nba|cbb)\.)?([A-Za-z0-9]{2,4})\b/i.exec(s)
  if (!m) return null
  const n = /[?#&]num=(\d{1,2})\b/.exec(s)
  return (m[1] ? m[1].toLowerCase() + '.' : '') + m[2].toUpperCase() + (n ? '#' + n[1] : '')
}
const hintTeam = h => (h ? String(h).split('#')[0] : h)
const hinted = (lg, team0, teamAs) => {
  teamAs = hintTeam(teamAs)
  if (!teamAs) return [lg, team0]
  const [hl, t] = String(teamAs).includes('.') ? String(teamAs).split('.') : [null, teamAs]
  for (const l of [hl, PRO[lg], lg, TWIN[lg]]) if (l && colorsOf(l, t)) return [l, t]
  return [lg, team0]
}
// the number to draw: the hint's, when the jersey drawn is the hinted team's (never another team's number on the
// index's jersey); otherwise the index's own
const hintedNumber = (teamAs, team, number) => {
  const [h, n] = String(teamAs ?? '').split('#')
  return n && h.split('.').pop() === team ? n : number
}
// a man with no photo (lib/noPhoto.js): his league, team, number, position and his record's colours, from the key
const XKEY = /^x\/(nfl|nba|cfb|cbb)\/([A-Za-z0-9]{1,6})\/(\d{0,2})(?:\/([A-Z]{0,4}))?(?:\/([0-9a-f]{6})-([0-9a-f]{6}))?$/i
// (or by his name, x/<league>/@/<name>, where the screen has only that: data/jersey-index.json's x, the men with no
// photo by league and name, from scripts/build-jersey-index.mjs; a name it doesn't know gets a plain jersey)
const XNAME = /^x\/(nfl|nba|cfb|cbb)\/@\/(.+)$/i
export function xRow(key, teamAs = null) {
  teamAs = hintTeam(teamAs)   // (a man with no photo carries his own number in his key)
  if (teamAs && String(teamAs).includes('.')) teamAs = String(teamAs).split('.')[1]
  let m = XKEY.exec(String(key ?? ''))
  const nm = !m && XNAME.exec(String(key ?? ''))
  if (nm) {
    let name = nm[2]
    try { name = decodeURIComponent(name) } catch {}
    const lg = nm[1].toLowerCase(), row = (teamAs && INDEX.x?.[lg + '|' + name + '|' + teamAs]) || INDEX.x?.[lg + '|' + name]
    const [, t = '', num = '', pos = '', cc = ''] = row ? row.split('|') : []
    m = [null, lg, teamAs && colorsOf(lg, teamAs) ? teamAs : t || teamAs || 'FA', num, pos, ...(cc ? cc.split('-') : [])]
  }
  if (!m) return null
  const [, lg0, t, num, pos = '', c1, c2] = m, lg = lg0.toLowerCase()
  // (the league's own kit table first; a college the table lacks wears his record's colours)
  const team = colorsOf(lg, t) ? t : colorsOf(lg, t.toUpperCase()) ? t.toUpperCase() : t
  const colors = colorsOf(lg, team) ?? (c1 ? ['#' + c1, '#' + c2] : null)
  return { league: lg, team: colors ? team : '', colors, number: numberFor(key, pos, num, lg), pos }
}

export function playerArt(key, folderHint, variant = 'auto', teamAs = null) {
  // a man with no photo (lib/noPhoto.js): x/<league>/<TEAM>/<number>[/<POS>][/<c1>-<c2>], his team's jersey
  const x = xRow(key, teamAs)
  if (x) return svgUri(jerseySvg({ ...x, variant }))
  const row = INDEX.p[key]
  // a coach's photo the index doesn't list (the NBA's coaches, any in the coaches folders): his team's mark with HC on
  // the plate, never a jersey (owner 11-30: coaches don't wear one)
  if (!row && /^(nba-)?coaches\//.test(key)) {
    const lg = key.startsWith('nba-') ? 'nba' : 'nfl', t = teamAs && colorsOf(lg, hintTeam(teamAs)) ? hintTeam(teamAs) : ''
    return svgUri(teamMark({ league: lg, team: t || 'HC', colors: t ? colorsOf(lg, t) : null, badge: t ? 'HC' : '' }))
  }
  if (!row) { const lg = folderOf(key, folderHint); return svgUri(jerseySvg({ league: lg, number: numberFor(key, '', '', lg), variant })) }
  const [lg0, team0, number, pos, rank] = row.split('|')
  // (a screen showing him under another team: lib/teamHint.js. That team's jersey, if the league or its twin knows it)
  const [lg, team] = pos === 'HC' ? [lg0, teamAs && colorsOf(lg0, hintTeam(teamAs)) ? hintTeam(teamAs) : team0] : hinted(lg0, team0, teamAs)
  if (pos === 'HC') return svgUri(teamMark({ league: lg, team: team || 'HC', colors: colorsOf(lg, team), badge: team ? 'HC' : '' }))
  // (every jersey carries a number: lib/jerseyNumber.js picks one for his position when the index has none)
  return svgUri(jerseySvg({ league: lg, team, colors: colorsOf(lg, team), number: numberFor(key, pos, hintedNumber(teamAs, team, number), lg), pos, rank: +rank || 0, variant }))
}
// A slot too small for a jersey (Blacktop's name tags, ~20px): his number on his team's colour, the jersey's own
// body and number colours. { bg, fg, line, text } for a headshot's address, null for anything else.
export function appTile(src) {
  const m = HEADSHOT.exec(String(src ?? ''))
  if (!m) return null
  const key = m[1].replace(/^.*?public\/headshots\//, ''), row = INDEX.p[key], x = xRow(key)
  if (x) { const kit = kitOf(x.league, x.team, x.colors); return { bg: kit.body, fg: kit.num, line: kit.line ?? null, text: x.number } }
  const [lg0, team0, number, pos] = row ? row.split('|') : [folderOf(key, key.split('/')[0]), '', '', '']
  // (the team and number the picture's address names, when it does: lib/teamHint.js)
  const h = hintOf(src), [lg, team] = hinted(lg0, team0, h)
  const kit = kitOf(lg, team, colorsOf(lg, team))
  return { bg: kit.body, fg: kit.num, line: kit.line ?? null, text: numberFor(key, pos, hintedNumber(h, team, number), lg) }
}
// a team's mark: its badge (lib/teamBadge.js: an original crest per league in the team's colours and uniform stripes,
// its abbreviation as the monogram; owner 11-27). A coach's carries HC on a plate.
// Over 60px it carries its place on a ribbon (owner 11-30: more than "MIN"): the city, the school, the club's town.
// (an NFL team's is its letter mark, lib/letterMark.js: the owner, 12-13, on the letter-logos branch; an NBA team's too, lib/letterMarkNba.js. A coach's keeps
// the badge, which carries his HC plate; a college's is its letter mark too, lib/collegeMark.js)
const teamMark = ({ league, team, colors, badge }) => (league === 'nfl' && !badge && letterMarkSvg(team)) || (league === 'nba' && !badge && nbaLetterMarkSvg(team)) || (league === 'mlb' && !badge && mlbLetterMarkSvg(team)) || ((league === 'cfb' || league === 'cbb') && !badge && collegeMarkSvg(team, colors)) || (league === 'soc' && !badge && soccerMarkSvg(team, colors)) || teamBadgeSvg({ league, team, colors, chip: badge, place: colors?.[2] ?? '' })

// the build figure's red attribute cards: the die-cut jersey on its own (owner 11-29: "I like A"; before, the art from
// before the redesign, lib/jerseyArtClassic.js), its slot-card drawing at the card's 40px
// (a coach's photo with no row in the index keeps the team the screen named: his team's mark, not a grey one)
const COACH_KEY = /^(nba-)?coaches\//
const CLASSIC = '.cz-card'
// One drawing per player, kind and team, kept (owner 12-02, "the game gets slower the longer you play"): every call
// draws with fresh ids, so the same jersey came out as a new address each time a row was made, and the browser kept
// each one as a picture of its own (the SVG, its layers decoded) for as long as the page lived: about 100 MB more
// on every trip round the modes. The same address again is the same picture. (Bounded: the oldest goes first.)
const ART = new Map()
const artOnce = (kind, fn) => (key, teamAs) => {
  const k = kind + '|' + key + '|' + (teamAs ?? '')
  if (ART.has(k)) return ART.get(k)
  const out = fn(key, teamAs)
  if (ART.size >= 800) ART.delete(ART.keys().next().value)
  ART.set(k, out)
  return out
}
const classicArt = artOnce('bare', (key, teamAs) => (INDEX.p[key]?.split('|')[3] === 'HC' ? null : playerArt(key, key.split('/')[0], 'bare', teamAs)))
// where the jersey breaks out of its box (owner 11-19: "these don't need to be bound to anything"): drawn bare, no
// tile, and the screen's own CSS (app-game.css, App art) sets it loose: angled behind the spin card's name, over a
// row's edge, fanned on Home's pool cards, cut off by a Franchise slab, standing on the depth chart's field
// (.apx-faces: the three jerseys on the app Home's caption plate, whole and side by side; as tiles they were cropped
// to the plate, their tags sliced off and each sleeve cut by the next tile)
const BARE = '.sc-card .sc-card-headshot, .qb-reveal-hero, .simp-attr-row .qb-avatar, .cr-trait-av, .crl-man .crl-face, .ag-mode-faces, .fk-l3-slab, .crl-face--sm, .apx-faces'
const bareArt = artOnce('bare', (key, teamAs) => (INDEX.p[key]?.split('|')[3] === 'HC' ? null : playerArt(key, key.split('/')[0], 'bare', teamAs)))   // (a coach stays his team's mark)
let nativeSet = null

// A 3D jersey as a small WebP (owner 12-01: "render jerseys in a webp or smaller type format to make loading easier"):
// the SVG carries the render's two layers as data inside every copy (40-60 KB each, decoded per picture), so once a
// jersey is on screen at a card's size it's drawn once into a canvas and swapped for a WebP of it, cached by drawing
// and size. Slots under 48px keep the SVG (its small drawing switches in by size), and where the browser can't (an
// SVG canvas it won't export, no WebP) the SVG stays.
const RASTER = new Map()   // svg uri + size → blob URL | Promise
// (bounded, owner 12-02 memory: each WebP is up to 1024px; the oldest is let go, its blob URL freed. A picture already
// showing it keeps its decoded image)
const RASTER_MAX = 60
function rasterKeep(key, url) {
  RASTER.set(key, url)
  while (RASTER.size > RASTER_MAX) {
    const [k, v] = RASTER.entries().next().value
    if (v && typeof v.then === 'function') break   // (still drawing)
    RASTER.delete(k)
    if (typeof v === 'string') URL.revokeObjectURL(v)
  }
}
// A screen's WebPs go when it's left (owner 12-02, "the game gets slower the longer you play"): once a page change has
// settled, every WebP no picture in the page still shows is let go and its blob URL freed. The ones still on screen
// (the dock, a page kept under a sheet) stay; a screen opened again draws its own afresh.
let releaseTimer = 0
function releaseRasters() {
  releaseTimer = 0
  const shown = new Set()
  for (const im of document.images) { const s = im.getAttribute('src'); if (s && s.startsWith('blob:')) shown.add(s) }
  for (const [k, v] of [...RASTER]) if (typeof v === 'string' && !shown.has(v)) { RASTER.delete(k); URL.revokeObjectURL(v) }
}
const releaseSoon = () => { clearTimeout(releaseTimer); releaseTimer = setTimeout(releaseRasters, 1500) }

// ── Near the screen first (owner 12-02 memory) ─────────────────────────────────────────────────────────────────
// A long list (a Franchise roster, Career's seasons, the Cards binder, Salary Cap's board, a leaderboard) had every
// row's jersey and badge built, decoded and drawn into a WebP the moment the row was made. Now a picture that isn't
// within a screen of the window holds an empty drawing of the same size (so nothing moves) and gets its art as it
// comes near. A picture on screen as it's made gets its art in the same turn, before anything paints.
const NEAR = 600
const nearView = r => (r.width > 0 || r.height > 0) && r.bottom > -NEAR && r.top < innerHeight + NEAR && r.right > -NEAR / 2 && r.left < innerWidth + NEAR / 2
const onNear = new WeakMap()   // img → what to do when it comes near
const waiting = new Set()
let waitQueued = false, nearIO = null
const fireNear = im => { const f = onNear.get(im); onNear.delete(im); f?.() }
function whenNear(img, fn) {
  onNear.set(img, fn)
  waiting.add(img)
  if (waitQueued) return
  waitQueued = true
  // (two turns on: after every picture of the same render has been placed and swapped, swapAlt)
  queueMicrotask(() => queueMicrotask(flushNear))
}
function flushNear() {
  waitQueued = false
  const list = [...waiting]
  waiting.clear()
  // (every box read first, then every picture set: one layout)
  const now = [], later = []
  for (const im of list) {
    if (!onNear.has(im)) continue
    // (not in the page: a picture for a canvas, or a render not placed yet: as before, at once)
    if (!im.isConnected) { now.push(im); continue }
    ;(nearView(im.getBoundingClientRect()) ? now : later).push(im)
  }
  for (const im of now) fireNear(im)
  if (!later.length || typeof IntersectionObserver === 'undefined') { later.forEach(fireNear); return }
  nearIO ??= new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { nearIO.unobserve(e.target); watched.delete(e.target); fireNear(e.target) } }, { rootMargin: `${NEAR}px ${NEAR / 2}px` })
  dropDetachedArt()
  for (const im of later) { nearIO.observe(im); watched.add(im) }
}
// Pictures still waiting to come near when their page went away: no longer watched. A watch with a picture that's left
// the page still costs the browser a pass of the watch every frame (a Blacktop game, 12-15: twice a frame on a phone,
// for the menu's jerseys it had replaced). BtLive's Game calls it as a game starts
const watched = new Set()
export function dropDetachedArt() {
  if (!nearIO) return
  for (const im of watched) if (!im.isConnected) { nearIO.unobserve(im); watched.delete(im); onNear.delete(im) }
}
// the empty stand-in: the art's own <svg> tag, closed (same size and proportions, nothing in it)
const HOLD = new Map()
function holder(out) {
  const j = out.indexOf(','), i = out.indexOf('%3E')
  if (j < 0 || i < j) return null
  const tag = out.slice(j + 1, i + 3)
  let h = HOLD.get(tag)
  if (!h) { h = out.slice(0, j + 1) + tag + '%3C%2Fsvg%3E'; if (HOLD.size < 300) HOLD.set(tag, h) }
  return h
}
// (a jersey or a badge: the drawings worth waiting for; a conference's blank and the board's pictures aren't)
const heavyArt = out => typeof out === 'string' && out.length > 3000 && out.startsWith('data:image/svg')
function showArt(img) {
  const out = img.__artLater
  if (out == null) return
  img.__artLater = null
  nativeSet.call(img, 'src', out)
  rasterJersey(img, out)
}

// (twice the screen's pixels, so it stays sharp: owner 12-01, "use larger webps, they lost quality")
const rasterSize = w => Math.min(1024, Math.max(256, Math.ceil(w * Math.max(2, window.devicePixelRatio || 1) * 2 / 64) * 64))
function rasterJersey(img, out) {
  if (typeof out !== 'string' || !out.startsWith('data:image/svg') || !out.includes('j3')) return
  const run = () => {
    if (!img.isConnected || img.getAttribute('src') !== out) return
    const rect = img.getBoundingClientRect(), w = rect.width
    if (w < 48) return
    // (off screen: drawn when it comes near)
    if (!nearView(rect)) return void whenNear(img, () => rasterJersey(img, out))
    const px = rasterSize(w), key = out.length + ':' + px + ':' + out.slice(-180)
    const done = url => { if (url && img.getAttribute('src') === out) nativeSet.call(img, 'src', url) }
    const hit = RASTER.get(key)
    if (typeof hit === 'string') return done(hit)
    if (hit) return void hit.then(done)
    const p = new Promise(resolve => {
      const im = new Image()
      im.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = px
          c.getContext('2d').drawImage(im, 0, 0, px, px)
          c.toBlob(b => { const url = b && b.type === 'image/webp' ? URL.createObjectURL(b) : null; c.width = c.height = 0; rasterKeep(key, url); resolve(url) }, 'image/webp', 0.95)
        } catch { RASTER.set(key, null); resolve(null) }
      }
      im.onerror = () => { RASTER.set(key, null); resolve(null) }
      im.src = out
    })
    RASTER.set(key, p); p.then(done)
  }
  ;(window.requestIdleCallback ?? (f => setTimeout(f, 60)))(run, { timeout: 600 })
}

// A team's decal on drawn gear (a helmet's side, a shoulder pad, a belt): our badge's small drawing (the crest in the
// team's colours and its letters, no ribbon, no sheen), which reads at 20px. null for a conference or an unknown mark.
const decals = new Map()
export function gearDecal(src) {
  const m = LOGO.exec(String(src ?? ''))
  if (!m || m[2] || m[1]?.toLowerCase() === 'nations' || !/^[A-Z0-9&]{2,6}$/i.test(m[3])) return null
  const key = (m[1] ?? '') + '/' + m[3].toUpperCase()
  if (decals.has(key)) return decals.get(key)
  let out = null
  for (const lg of LOGO_LEAGUES[(m[1] ?? '').toLowerCase()] ?? ['nfl']) {
    const T = m[3].toUpperCase(), c = colorsOf(lg, T)
    if (!c) continue
    // (an NFL team or a school: its letter mark, as on the website's helmets, lib/helmetMark.js: owner 12-17 "make all
    // the helmet logos the 3 letter logos we have for the team"; others just the team's own badge letters, owner 12-01)
    const lm = lg === 'nfl' ? letterMarkSvg(T) : lg === 'cfb' || lg === 'cbb' ? collegeMarkSvg(T, c) : null
    out = svgUri(lm ?? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">${badgeLetters({ league: lg, team: T, colors: c })}</svg>`)
    break
  }
  decals.set(key, out)
  return out
}

export function teamArt(folder, team) {
  // (a nation's flag: always the nation, never a club that shares its code, ANG Angola not Angers)
  if (folder === 'nations') return svgUri(teamMark({ league: 'nat', team, colors: colorsOf('nat', team) }))
  for (const lg of LOGO_LEAGUES[folder ?? ''] ?? ['nfl']) { const c = colorsOf(lg, team); if (c) return svgUri(teamMark({ league: lg, team, colors: c })) }
  // (a soccer code no club or pool nation has: a nation's flag if it's one, Bulgaria's, not a football badge)
  if (folder === 'soccer' && hasFlag(team)) return svgUri(teamMark({ league: 'nat', team }))
  return svgUri(teamMark({ team }))
}

// Salary Cap's Home card shows a screenshot of the board (public/modes/*-salary.webp), real photos and all: the app
// draws the board instead, five rows of five jerseys under the column heads, one of each row picked
// Home's painted figures wear real teams' helmets and sleeves: the clean build shows them with the marks painted out
const FIG = /\/modes\/fig-(qb|qb2|wr)\.webp$/
// the leagues' own trophies (renders of the Lombardi and the Larry O'Brien): the clean build's own cup (lib/trophyArt.js)
const TROPHY = /^(?:https?:\/\/[^/]+)?\/trophy(basketball)?\.webp(?:[?#].*)?$/
const SALARY = /\/modes\/(nfl|bucket|soccer|baseball)-salary\.webp$/
function salaryArt(sport) {
  const lg = sport === 'bucket' ? 'nba' : sport === 'baseball' ? 'mlb' : sport === 'soccer' ? 'soc' : 'nfl'
  const teams = Object.entries(INDEX.teams[lg] ?? {})
  const W = 480, H = 726, cw = 86, ch = 112, x0 = 32, y0 = 92
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="22" fill="#0d1117"/>`
  for (let c = 0; c < 5; c++) s += `<rect x="${x0 + c * cw + 8}" y="56" width="${cw - 16}" height="10" rx="5" fill="#ffffff" opacity=".18"/>`
  let n = 7
  for (let r = 0; r < 5; r++) {
    s += `<rect x="6" y="${y0 + r * ch + 46}" width="18" height="12" rx="3" fill="#ffffff" opacity=".22"/>`
    const pick = (r * 3 + 1) % 5
    for (let c = 0; c < 5; c++) {
      n = (n * 37 + 11) % 997
      const [, col] = teams[n % Math.max(1, teams.length)] ?? ['', null]
      const x = x0 + c * cw, y = y0 + r * ch
      s += `<rect x="${x + 3}" y="${y + 3}" width="${cw - 6}" height="${ch - 6}" rx="10" fill="#1a212b" stroke="${c === pick ? '#f2c94c' : '#2a3340'}" stroke-width="${c === pick ? 3 : 1.5}"/>`
      s += jerseySvg({ league: lg, colors: col, number: (n % 98) + 1, variant: 'small' }).replace(/^<svg ([^>]*?)width="\d+" height="\d+">/, `<svg $1x="${x + 8}" y="${y + 6}" width="${cw - 16}" height="${cw - 16}">`)
      s += `<rect x="${x + 14}" y="${y + ch - 26}" width="${cw - 28}" height="8" rx="4" fill="#ffffff" opacity="${c === pick ? 0.55 : 0.2}"/>`
    }
  }
  return svgUri(s + '</svg>')
}

// the address the app shows in place of a photo or a logo, or the address itself when it's neither
const CONF3 = { sec: 'SEC', acc: 'ACC', bigten: 'B10', big10: 'B10', big12: 'B12', pac12: 'P12', mwc: 'MWC', mountainwest: 'MWC', sunbelt: 'SBC',
  american: 'AAC', aac: 'AAC', cusa: 'CUS', mac: 'MAC', ind: 'IND', independents: 'IND', bigeast: 'BEC', wcc: 'WCC', a10: 'A10', mvc: 'MVC' }
export function appImage(src) {
  if (typeof src !== 'string' || src.startsWith('data:') || src.length > 600) return src
  let out = cache.get(src)
  if (out !== undefined) return out
  let m
  if ((m = FOREIGN_LOGO.exec(src))) {
    // an old save's or board row's address straight to a league's own site: its team logo becomes the team's tag,
    out = teamArt(m[1].toLowerCase() === 'nfl' ? '' : m[1].toLowerCase() === 'nba' ? 'nba' : m[1].toLowerCase() === 'soccer' ? 'soccer' : 'cfb', m[2].toUpperCase())
  } else if (FOREIGN.test(src) && !HEADSHOT.test(src)) {
    // and any other picture from there (a player's photo) a plain jersey: no photo shows, whatever the address
    out = playerArt('?', /nba|basketball/i.test(src) ? 'nba' : '')
  } else if ((m = HEADSHOT.exec(src))) {
    const key = m[1].replace(/^.*?public\/headshots\//, '')
    out = playerArt(key, key.split('/')[0], 'auto', hintOf(src))
  } else if ((m = LOGO.exec(src)) && m[2]) {
    // a conference's mark: its three-letter abbreviation on a plain tag (owner 11-25: three letters, neater)
    const k = m[3].toLowerCase().replace(/[-_ ]/g, '')
    // (the slanted tag, not a badge: a conference shouldn't read as a team, owner 11-27)
    // (owner 12-01: no made-up conference marks at all: the picture goes, mark() hides its <img>)
    void k; out = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221%22 height=%221%22/%3E'
  } else if (m && /^[A-Z0-9&]{2,6}$/i.test(m[3])) {
    out = teamArt((m[1] ?? '').toLowerCase(), m[3].toUpperCase())
  } else if (CLEAN && (m = TROPHY.exec(src))) {
    out = svgUri(trophySvg(m[1] ? 'basketball' : 'football'))
  } else if (CLEAN && (m = FIG.exec(src))) {
    // the clean build's Home figures: the same art with the teams' marks painted out (scripts/clean-art)
    out = `/modes/clean/fig-${m[1]}.webp`
  } else if ((m = SALARY.exec(src))) {
    // (football and basketball: a real shot of the app's own board, jerseys and five picked, owner 11-19)
    // (baseball too, 12-16: a shot of its own board in the new baseball jerseys, five picked)
    out = m[1] === 'nfl' || m[1] === 'bucket' || m[1] === 'soccer' || m[1] === 'baseball' ? `/modes/app-${m[1]}-salary.webp` : salaryArt(m[1])
  } else out = src
  // (bounded: each entry can be a whole drawing, 5-60 KB; the oldest goes first, owner 12-02 memory)
  if (cache.size >= 1200) cache.delete(cache.keys().next().value)
  cache.set(src, out)
  return out
}

// the leagues' and photo sites' own image hosts (an address saved before the game kept its pictures itself)
const FOREIGN = /^(?:https?:)?\/\/[^/]*\b(?:espncdn\.com|espn\.com|fotmob\.com|nfl\.com|nba\.com|ncaa\.com|mlbstatic\.com|wikimedia\.org|wikipedia\.org)\//i
const FOREIGN_LOGO = /^(?:https?:)?\/\/[^/]*\bespncdn\.com\/.*?teamlogos\/(nfl|nba|ncaa|soccer)\/\d+\/(?:scoreboard\/)?([A-Za-z0-9]{2,5})\.png/i
// what an address became: 'p' a player's art, 't' a team's tag, '' neither
const kindOf = (src, out) => (out === src || SALARY.test(src) || FIG.test(src) || TROPHY.test(src) ? '' : HEADSHOT.test(src) || (FOREIGN.test(src) && !FOREIGN_LOGO.test(src)) ? 'p' : 't')   // (the board's picture is no logo: its card keeps its frame)

// ── Fitting the slot ───────────────────────────────────────────────────────────────────────────────────────────
// The places a photo used to sit were made for a face: a circle crop, a ring in the team's colour, the team's logo
// behind the head, the photo pushed down and enlarged so the chin sits on the rim. The art needs none of it: it
// picks its own shape for the slot (lib/jerseyArt.js), so the slot only has to stop cutting it. Each swapped picture
// is marked (data-art) and, once laid out, the frame that was built round it (a small round or clipped box about its
// size) is marked too (data-art-frame); the CSS below takes the circle, ring, backdrop and offsets away from both.
const FRAME_CSS = [
  // (:not(#_) outranks the game's own !important rules for these slots)
  // the picture itself: no circle, no ring, no backdrop; a player's art keeps a photo's proportions when the slot
  // gives only one side
  'html.app-art:not(#_) img[data-art]{border-radius:0!important;border-color:transparent!important;box-shadow:none!important;background:none!important;clip-path:none!important;-webkit-mask:none!important;mask:none!important}',
  'html.app-art:not(#_) img[data-art=p]{aspect-ratio:auto 276/200}',
  // the frame round it
  'html.app-art:not(#_) [data-art-frame]{border-radius:0!important;background:none!important;box-shadow:none!important;border-color:transparent!important;outline:none!important;overflow:visible!important;clip-path:none!important;-webkit-mask:none!important;mask:none!important}',
  'html.app-art:not(#_) [data-art-frame]::before,html.app-art:not(#_) [data-art-frame]::after{display:none!important}',
  // a photo placed off-centre to frame a face fills its frame instead
  'html.app-art:not(#_) img[data-art-fill]{position:absolute!important;inset:0!important;left:0!important;top:0!important;width:100%!important;height:100%!important;transform:none!important;margin:0!important;max-width:none!important;max-height:none!important}',
  // the team's logo a photo stood in front of
  'html.app-art:not(#_) [data-art-frame]:has(img[data-art=p]) img[data-art=t]{display:none!important}',
  'html.app-art:not(#_) .qb-avatar:has(img[data-art=p]) .qb-avatar-logo{display:none}',
  // (where his picture is the badge and his jersey, the logo it stood on goes: the badge is in his picture)
  'html.app-art:not(#_) img[data-art-under]{display:none!important}',
  'html.app-art:not(#_) img[data-art-conf]{display:none!important}',
  // (the badge and jersey are drawn square: a slot cropped for a face shows them whole)
  'html.app-art:not(#_) img[data-art-duo]{object-fit:contain!important;object-position:50% 50%!important}',
  // where the jersey goes bare, a player's picture waits, unseen, until its bare art is set: never the tile
  `html.app-art:not(#_) :is(${BARE}) img[data-art=p]:not([data-art-set]),html.app-art:not(#_) img:is(${BARE})[data-art=p]:not([data-art-set]){visibility:hidden!important}`,
].join('')

// the classic art on the build figure's red cards, the bare jersey where it breaks out of its box. Tried the moment
// the picture is in the page (a microtask after its src is set: React has put it there by then, before anything
// paints), so the tiled jersey it starts as never shows (owner 11-27: Home's mode cards flashed a dark block for a
// second on each toggle while the tile stood in for the bare jersey); fitSlot tries again for a picture placed later
function swapAlt(img) {
  if (!img.__artKey || img.__classic || !nativeSet || !img.isConnected) return
  // (a photo standing in front of his team's logo first: the badge with his jersey over it, owner 11-29)
  const under = logoUnder(img), duo = under && duoArt(img.__artKey, img.__artTeam)
  const alt = duo ? null : img.closest(CLASSIC) ? classicArt : img.closest(BARE) ? bareArt : null
  const out = duo || alt?.(img.__artKey, img.__artTeam)
  img.__classic = true
  if (duo) { nativeSet.call(under, 'data-art-under', ''); nativeSet.call(img, 'data-art-duo', '') }
  if (out) {
    // (a picture still waiting to come near waits with its new art)
    if (img.__artLater != null) img.__artLater = out
    else { nativeSet.call(img, 'src', out); rasterJersey(img, out) }
    if (alt === bareArt) nativeSet.call(img, 'data-art-bare', '')
  }
  // (shown once the new picture is decoded, not the moment its address is set: until then the browser keeps painting
  // the one before, the tiled jersey, and showing it early flashed a dark block behind each jersey on a sport toggle,
  // owner 12-16. A picture whose address changes again while it decodes, the sharper raster, waits for that one)
  const show = () => { if (img.isConnected) nativeSet.call(img, 'data-art-set', '') }
  if (!out || img.__artLater != null || typeof img.decode !== 'function') return show()
  let tries = 0
  const wait = () => img.decode().then(show, () => (++tries < 3 && img.isConnected ? wait() : show()))
  wait()
}

// ── Badge and jersey (owner 11-29: "the game asset's logo with the player jersey over top of it") ──────────────
// Wherever the website stands a player's photo in front of his team's logo (the build's slot cards, the spin card,
// the sim's rows, Salary Cap's and the auction's cards, the leaderboards: QBAvatar and the like), the app draws one
// picture: the team's badge up behind, his die-cut jersey over it (lib/jerseyArt.js 'duo'). The logo the photo stood
// on is that backdrop: a team picture beside his, laid over the same spot (or, not laid out yet, placed absolutely
// in the same box, about its size: a backdrop, not a team mark in a corner or further along a row). It is hidden;
// the badge is in his picture.
function logoUnder(img) {
  const box = img.parentElement
  if (!box) return null
  // (no team picture beside it: nothing to find, and no box read. Reading a box makes the browser lay the whole page
  // out on the spot, and Home's jersey cards did that once a picture on every position tap: "the picker feels very
  // laggy", owner 12-16)
  let any = false
  for (const k of box.children) if (k !== img && k.tagName === 'IMG' && k.getAttribute('data-art') === 't') { any = true; break }
  if (!any) return null
  const r = img.getBoundingClientRect()
  for (const k of box.children) {
    if (k === img || k.tagName !== 'IMG' || k.getAttribute('data-art') !== 't') continue
    const q = k.getBoundingClientRect()
    if (r.width > 1 && q.width > 1) {
      const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left), iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top)
      if (q.width >= 0.6 * r.width && ix > 0 && iy > 0 && ix * iy >= 0.3 * Math.min(r.width * r.height, q.width * q.height)) return k
    } else if (getComputedStyle(k).position === 'absolute') return k
  }
  return null
}
const duoArt = artOnce('duo', (key, teamAs) => {
  // (a man with no photo, x/<league>/<TEAM>/<number>…: his team's jersey with his number)
  const x = xRow(key, teamAs)
  if (x) return x.colors ? svgUri(jerseySvg({ ...x, variant: 'duo' })) : null
  const row = INDEX.p[key]
  if (!row) return null
  const [lg0, team0, number, pos] = row.split('|')
  if (pos === 'HC' || (lg0 !== 'nfl' && lg0 !== 'nba' && lg0 !== 'cfb' && lg0 !== 'cbb')) return null
  const [lg, team] = hinted(lg0, team0, teamAs)
  return svgUri(jerseySvg({ league: lg, team, colors: colorsOf(lg, team), number: numberFor(key, pos, hintedNumber(teamAs, team, number), lg), pos, variant: 'duo' }))
})

const pending = new Set()
let queued = false
function fitLater(img) {
  pending.add(img)
  if (queued) return
  queued = true
  requestAnimationFrame(() => requestAnimationFrame(() => {
    queued = false
    const list = [...pending]
    pending.clear()
    for (const im of list) fitSlot(im)
  }))
}
const px = v => parseFloat(v) || 0
let sizer = null
function waitForSize(img) {
  if (typeof ResizeObserver === 'undefined' || img.__artWait) return
  sizer ??= new ResizeObserver(list => {
    for (const e of list) {
      if (e.contentRect.width < 2 || e.contentRect.height < 2) continue
      sizer.unobserve(e.target); e.target.__artWait = false; fitLater(e.target)
    }
  })
  img.__artWait = true
  sizer.observe(img)
}
// (a grade or a badge pinned to the frame's corner doesn't make it more than a frame)
const pinned = k => { const p = getComputedStyle(k).position; return p === 'absolute' || p === 'fixed' }
function fitSlot(img) {
  if (!img.isConnected) return
  swapAlt(img)
  const r = img.getBoundingClientRect()
  // not laid out yet (a closed tab, a sheet still off screen): fitted the moment it gets a size
  if (r.width < 2 || r.height < 2) { waitForSize(img); return }
  const ic = getComputedStyle(img)
  let e = img.parentElement
  for (let depth = 0; e && depth < 2; depth++, e = e.parentElement) {
    const b = e.getBoundingClientRect()
    // a frame is about the picture's size: no bigger than half again, no smaller than two thirds
    if (b.width > Math.max(r.width, 24) * 1.5 + 8 || b.height > Math.max(r.height, 24) * 1.5 + 8) break
    if (b.width < r.width * 0.66 && b.height < r.height * 0.66) break
    const c = getComputedStyle(e)
    const round = px(c.borderTopLeftRadius) >= Math.min(b.width, b.height) * 0.3
    const clips = c.overflow !== 'visible' || c.clipPath !== 'none'
    const others = [...e.children].some(k => k.tagName !== 'IMG' && k.getBoundingClientRect().width > 0 && !k.contains(img) && !pinned(k))
    if (others) break
    if (round || clips) {
      e.setAttribute('data-art-frame', '')
      if (ic.position === 'absolute' && (Math.abs(r.width - b.width) > 2 || Math.abs(r.height - b.height) > 2 || ic.transform !== 'none')) img.setAttribute('data-art-fill', '')
    }
  }
}

let installed = false
export function installAppArt() {
  if (installed || typeof window === 'undefined') return
  installed = true
  document.documentElement.classList.add('app-art')
  // the 3D jersey's light (lib/jersey3dData.js), before the first picture is drawn; the flat jersey if it can't load
  // (?j3d=0 on the dev server: the flat jersey, to compare)
  // (2D jerseys, the default, never use the layers: their 240 KB of picture data isn't loaded at all, owner 12-02 memory)
  const layers = (simpleJerseys() || (import.meta.env.DEV && /[?&]j3d=0/.test(location.search)) ? Promise.reject() : import('./jersey3dData.js')).then(m => { setJersey3d(m.default); cache.clear(); ART.clear() }).catch(() => {})
  // a canvas can't pick its picture by the slot's size: it asks for the one it wants ('small', 'square', 'card')
  // a team's jersey with a given number, for a canvas (the share card's backdrop)
  globalThis.__appTeamJersey = (league, team, number) => svgUri(jerseySvg({ league, team, colors: colorsOf(league, team), number: String(number ?? ''), variant: 'bare', size: 800 }))
  globalThis.__appTile = appTile
  // (a team's logo as the game's own badge, for gear drawn where the website wears the league's logo: the basketball
  // figure's belt, BucketFigureOverlay.jsx)
  globalThis.__appImage = appImage
  globalThis.__appGear = gearDecal   // (a logo worn on drawn gear: the team's badge letters alone)
  globalThis.__appArtVariant = (src, variant) => { const m = HEADSHOT.exec(String(src)); if (!m) return null; const key = m[1].replace(/^.*?public\/headshots\//, ''); return playerArt(key, key.split('/')[0], variant) }
  // (a page change, from the game or Back/Forward: the screen left lets its WebPs go)
  window.addEventListener('bap:page', releaseSoon)
  window.addEventListener('popstate', releaseSoon)
  const st = document.createElement('style')
  st.textContent = FRAME_CSS
  document.head.appendChild(st)
  const setAttr = Element.prototype.setAttribute
  nativeSet = setAttr
  const setAttrNS = Element.prototype.setAttributeNS
  const mark = (img, src, out) => {
    if (out === src && src.startsWith('data:image/svg')) return   // already swapped, set again
    const k = kindOf(src, out)
    img.__classic = false
    if (img.hasAttribute('data-art-bare')) img.removeAttribute('data-art-bare')
    const hm = k === 'p' && HEADSHOT.exec(src); img.__artKey = hm ? hm[1].replace(/^.*?public\/headshots\//, '') : null
    img.__artTeam = hm ? hintOf(src) : null
    if (img.hasAttribute('data-art-duo')) img.removeAttribute('data-art-duo')
    const cm = LOGO.exec(src); if (cm && cm[2]) setAttr.call(img, 'data-art-conf', ''); else if (img.hasAttribute('data-art-conf')) img.removeAttribute('data-art-conf')
    // (a picture with no headshot key keeps the art it has: it counts as set at once)
    if (img.__artKey) { if (img.hasAttribute('data-art-set')) img.removeAttribute('data-art-set') } else if (k === 'p') setAttr.call(img, 'data-art-set', '')
    if (k) { setAttr.call(img, 'data-art', k); fitLater(img); if (img.__artKey) queueMicrotask(() => swapAlt(img)) } else if (img.hasAttribute('data-art')) img.removeAttribute('data-art')
  }
  // <img src> (React sets it as an attribute) and img.src = … (new Image() for canvases and preloads)
  HTMLImageElement.prototype.setAttribute = function (name, value) {
    if (name !== 'src' && name !== 'srcset') return setAttr.call(this, name, value)
    const v = String(value), out = appImage(v)
    if (name === 'src') {
      mark(this, v, out)
      // (a jersey or a badge off screen: its empty stand-in until it comes near)
      const hold = out !== v && heavyArt(out) && holder(out)
      this.__artLater = hold ? out : null
      if (hold) { const r = setAttr.call(this, 'src', hold); whenNear(this, () => showArt(this)); return r }
    }
    const r = setAttr.call(this, name, out)
    if (name === 'src') rasterJersey(this, out)
    return r
  }
  const srcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  if (srcDesc?.set) Object.defineProperty(HTMLImageElement.prototype, 'src', { ...srcDesc, set(v) { const s = String(v), out = appImage(s); mark(this, s, out); this.__artLater = null; srcDesc.set.call(this, out); if (this.isConnected) rasterJersey(this, out) } })
  // SVG <image href>: a team's logo there is a decal on a helmet, a shoulder or a belt: our badge's small drawing
  // takes its place (owner 11-30: "try using our logos on helmets"), the crest and letters that read at a decal's
  // size; a conference's mark goes plain; anything else (a photo) is swapped as usual
  const BLANK = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')
  const svgHref = v => (LOGO.test(v) ? gearDecal(v) ?? BLANK : appImage(v))
  SVGImageElement.prototype.setAttribute = function (name, value) {
    return setAttr.call(this, name, (name === 'href' || name === 'xlink:href') ? svgHref(String(value)) : value)
  }
  SVGImageElement.prototype.setAttributeNS = function (ns, name, value) {
    return setAttrNS.call(this, ns, name, (name === 'href' || name === 'xlink:href') ? svgHref(String(value)) : value)
  }
  return layers
}
