// Player and team art for the app (the owner, 2026-11-17/18): the iOS/Android app shows no player photos and no
// team logos, the way the big fantasy apps stay clear of licensing. A player is his jersey shot like a team store's
// product photo (the team's real kit: colours, collar, sleeve trim, the number in athletic block), on a dark rounded
// tile washed with the team's colour; his team and position are small condensed type, his tier a hairline. A team is
// its abbreviation on a small flat chip. Only colours, stripes and numbers: no logos, no wordmarks, no helmets.
//
// Plain SVG strings, so the same art works as an <img> and on a share card's canvas. The website never loads this
// (lib/appArt.js decides). Every letter and number is drawn as a path (an <img> can't load the app's fonts), so the
// art looks the same on every phone.
//
// One picture fills every slot a photo used to: media queries inside the SVG pick the card, the square card or the
// small tile by the slot's own size.
import { NFL_KITS, nbaKit } from './kitData.js'
import { NBA_LOOKS, SOC_KITS } from './teamLooks.js'
import { word } from './artType.js'
import GLYPHS from './artGlyphs.js'
import { badgeBody } from './teamBadge.js'
import { dieCutJersey, dieCutBoth } from './jerseyStyles.js'

const hex = c => {
  let s = String(c || '').trim().replace('#', '')
  if (s.length === 3) s = s.split('').map(x => x + x).join('')
  return /^[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : null
}
const rgb = c => { const h = hex(c); return h ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) : [128, 128, 128] }
const lum = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const dist = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const shade = (c, k) => toHex(rgb(c).map(v => v * k))
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)) }
const f1 = n => (Math.round(n * 10) / 10).toString()

// ── Block letters ───────────────────────────────────────────────────────────────────────────────────────────────
// Each glyph is the centre line of a heavy stroke on a 6 × 10 cell (M and W are 7 wide). Stroked with bevelled
// joins it gives the squared, clipped-corner block of a jersey number; stroked wider underneath, its outline.
// Digits are an athletic block on a 7 × 10 cell, every corner clipped, the counters open enough to read small;
// letters a condensed gothic on 6 × 10 (M and W 7), the round letters clipped the same way.
const GLYPH = {
  0: 'M1.1 2.3L2.3 1.1H4.7L5.9 2.3V7.7L4.7 8.9H2.3L1.1 7.7Z', 1: 'M1 2.5L2.6 1.1V8.9',
  2: 'M1.1 2.3L2.3 1.1H4.7L5.9 2.3V3.9L1.1 8.9H5.9', 3: 'M1.1 1.1H5.9L3.3 4.6H4.7L5.9 5.8V7.7L4.7 8.9H1.1',
  4: 'M4.5 8.9V1.1L1.1 6.3H5.9', 5: 'M5.9 1.1H1.3L1.1 4.7H4.7L5.9 5.9V7.7L4.7 8.9H1.1',
  6: 'M5.9 1.1H2.3L1.1 2.3V7.7L2.3 8.9H4.7L5.9 7.7V5.9L4.7 4.7H1.1', 7: 'M1.1 1.1H5.9V2.4L2.9 8.9',
  8: 'M2.3 4.8L1.1 3.6V2.3L2.3 1.1H4.7L5.9 2.3V3.6L4.7 4.8H2.3L1.1 6V7.7L2.3 8.9H4.7L5.9 7.7V6L4.7 4.8',
  9: 'M5.9 4.9H2.3L1.1 3.7V2.3L2.3 1.1H4.7L5.9 2.3V7.7L4.7 8.9H1.1',
  A: 'M1.15 8.85V2.05L2.05 1.15H3.95L4.85 2.05V8.85M1.15 5.2H4.85', B: 'M1.15 1.15H3.9L4.85 2.1V4.1L3.9 5H1.15ZM3.9 5L4.85 5.9V7.9L3.9 8.85H1.15V5',
  C: 'M4.85 2.05L3.95 1.15H2.05L1.15 2.05V7.95L2.05 8.85H3.95L4.85 7.95', D: 'M1.15 1.15H3.5L4.85 2.5V7.5L3.5 8.85H1.15Z', E: 'M4.85 1.15H1.15V8.85H4.85M1.15 5H4',
  F: 'M4.85 1.15H1.15V8.85M1.15 5H4', G: 'M4.85 2.05L3.95 1.15H2.05L1.15 2.05V7.95L2.05 8.85H3.95L4.85 7.95V5.6H3.4', H: 'M1.15 1.15V8.85M4.85 1.15V8.85M1.15 5H4.85',
  I: 'M1.6 1.15V8.85', J: 'M4.85 1.15V7.95L3.95 8.85H2.05L1.15 7.95V6.6', K: 'M1.15 1.15V8.85M1.15 5H2.5L4.85 1.4M2.5 5L4.85 8.6',
  L: 'M1.15 1.15V8.85H4.85', M: 'M1.15 8.85V1.15L3.5 4.7L5.85 1.15V8.85', N: 'M1.15 8.85V1.15L4.85 8.85V1.15',
  O: 'M1.15 2.05L2.05 1.15H3.95L4.85 2.05V7.95L3.95 8.85H2.05L1.15 7.95Z', P: 'M1.15 8.85V1.15H3.95L4.85 2.05V4.3L3.95 5.2H1.15',
  Q: 'M1.15 2.05L2.05 1.15H3.95L4.85 2.05V7.95L3.95 8.85H2.05L1.15 7.95ZM3.3 6.9L5 9.2',
  R: 'M1.15 8.85V1.15H3.95L4.85 2.05V4.1L3.95 5H1.15M3.1 5L4.85 8.6', S: 'M4.85 2.05L3.95 1.15H2.05L1.15 2.05V4.1L2.05 5H3.95L4.85 5.9V7.95L3.95 8.85H2.05L1.15 7.95', T: 'M0.9 1.15H5.1M3 1.15V8.85',
  U: 'M1.15 1.15V7.95L2.05 8.85H3.95L4.85 7.95V1.15', V: 'M1.15 1.15V5.6L3 8.7L4.85 5.6V1.15', W: 'M1.15 1.15V8.85L3.5 5.3L5.85 8.85V1.15',
  X: 'M1.3 1.4L4.7 8.6M4.7 1.4L1.3 8.6', Y: 'M1.15 1.15V4.3L3 5.7L4.85 4.3V1.15M3 5.7V8.85', Z: 'M1.15 1.15H4.85L1.2 8.85H4.85',
  '&': 'M4.85 8.85L1.5 3.4V1.15H3.6V3.2L1.15 6.1V8.85H3.5L4.85 6.8', '-': 'M1.6 5H4.4', '.': 'M2.2 8.85H3.8', "'": 'M3 1.15V3.2',
}
const WIDE = { I: 3.2, M: 7, W: 7, 0: 7, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 7, 8: 7, 9: 7, 1: 3.7 }
const GAP = 0.85
const STEM = 2.3

// a word in block letters, centred on (cx, cy), h tall, made smaller (never squeezed) to fit maxW: { fill, line
// (outline colour), lw (outline width in cell units), drop (a soft shadow under it), stem (stroke weight in cell
// units: 2.3 the heavy athletic block of a jersey number, about 1.3 a condensed label), round (rounded joins) }
function block(text, cx, cy, h, maxW, { fill, line = null, lw = 0.55, drop = 0, wide = 1, stem = STEM, round = false, opacity = 1 }) {
  const chars = [...String(text ?? '').toUpperCase()]
  let x = 0
  const d = []
  for (const ch of chars) {
    const w = WIDE[ch] ?? 6
    if (GLYPH[ch]) d.push(GLYPH[ch].replace(/([MLHVZ])([^MLHVZ]*)/g, (m, cmd, args) => {
      if (cmd === 'Z') return 'Z'
      const n = args.trim().split(/[\s,]+/).map(Number)
      if (cmd === 'H') return 'H' + f1(n[0] + x)
      if (cmd === 'V') return 'V' + n[0]
      return cmd + f1(n[0] + x) + ' ' + n[1]
    }))
    x += (ch === ' ' ? 3.5 : w) + GAP
  }
  const W = Math.max(1, x - GAP)
  // one scale both ways, so every stroke is the same weight
  const k = Math.min(h / 10, maxW / W)
  const sy = k
  const path = d.join('')
  const tf = `translate(${f1(cx - (W * k) / 2)} ${f1(cy - (10 * sy) / 2)}) scale(${k.toFixed(3)} ${sy.toFixed(3)})`
  const st = w => `fill="none" stroke-width="${f1(w * 100) / 100}" stroke-linejoin="${round ? 'round' : 'miter'}" stroke-miterlimit="2" stroke-linecap="${round ? 'round' : 'square'}"`
  return `<g transform="${tf}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>` +
    (drop ? `<path d="${path}" ${st(stem + 2 * (line ? lw : 0) + 0.4)} stroke="#000" opacity="${drop}" transform="translate(0.25 0.45)"/>` : '') +
    (line ? `<path d="${path}" ${st(stem + 2 * lw)} stroke="${line}"/>` : '') +
    `<path d="${path}" ${st(stem)} stroke="${fill}"/></g>`
}

// the block letters for other art (lib/appArt.js gearDecal: a team's letters on a drawn helmet or sleeve)
export const blockWord = (text, cx, cy, h, maxW, opts) => block(text, cx, cy, h, maxW, opts)

// ── The chest wordmark (owner 11-30: "use the city names on the jerseys in place of team name") ───────────────
// The team's city, school or club town arched over the number, sewn in the number's colours ("BUFFALO" over 17).
// The same block letters as the labels, laid one by one along an arc. Large drawings only: it's left off the slot
// card drawings (60px or under) and the name tags, and the picture hides it itself when it's drawn small
// (.bapcwN: N px tall or under, where the letters would be a smudge).
export const chestPlace = place => String(place ?? '').replace(/\s*\([^)]*\)\s*/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toUpperCase().replace(/[^A-Z0-9&.' -]/g, '').replace(/\s+/g, ' ').trim()
// cx, cy: the top of the arch (the word's middle); h: cap height; maxW: the chest's width; arc: the arch's radius
// (0 for a straight word); fill, line: the number's colours; min: hidden at this many px or under
export function chestWord(place, cx, cy, h, maxW, { fill, line = null, arc = 150, min = 48, stem = 2.6, lw = 0.75 } = {}) {
  const t = chestPlace(place)
  if (!t || !fill) return ''
  const chars = [...t]
  const adv = chars.map(ch => (ch === ' ' ? 3.2 : WIDE[ch] ?? 6) + GAP)
  const W = adv.reduce((a, b) => a + b, 0) - GAP
  const k = Math.min(h / 10, maxW / W)
  if (k * 10 < h * 0.55) return ''   // (too long to read on a chest: Mississippi Valley State goes without)
  const st = w => `fill="none" stroke-width="${f1(w * 100) / 100}" stroke-linejoin="miter" stroke-miterlimit="2" stroke-linecap="square"`
  let x = -W / 2, under = '', face = ''
  chars.forEach((ch, i) => {
    const w = WIDE[ch] ?? 6, mid = x + w / 2
    x += adv[i]
    if (!GLYPH[ch]) return
    const s = mid * k, th = arc ? s / arc : 0
    const px = cx + (arc ? arc * Math.sin(th) : s), py = cy + (arc ? arc * (1 - Math.cos(th)) : 0)
    const tf = `translate(${f1(px)} ${f1(py)}) rotate(${f1(th * 180 / Math.PI)}) scale(${k.toFixed(3)}) translate(${f1(-w / 2)} -5)`
    if (line) under += `<path transform="${tf}" d="${GLYPH[ch]}" ${st(stem + 2 * lw)} stroke="${line}"/>`
    face += `<path transform="${tf}" d="${GLYPH[ch]}" ${st(stem)} stroke="${fill}"/>`
  })
  return `<style>@media (max-width:${min}px),(max-height:${min}px){.bapcw${min}{display:none}}</style><g class="bapcw${min}">${under}${face}</g>`
}
// where it sits on each cut (the 200 × 200 drawing): [cx, cy, cap height, chest width, arc radius, how far the
// number steps down under it]
export const CHEST = { tee: [100, 80, 11.5, 76, 150, 5], tank: [100, 81, 10.5, 60, 120, 5], soc: [100, 70, 10, 64, 160, 5], ball: [100, 76, 10, 64, 160, 5] }
// the 3D jersey's (owner 12-01: up with the number, clear of the collar)
// (owner 12-01: the city over the number like PrizePicks has it, on the cards too: the word a size up, shown down to 48px)
// (PrizePicks' way, owner 12-01: a small straight line of plain letters just under the collar, a gap, then the number)
// (a tank's, owner 12-01: the NBA's own way, the city big across the chest and arched over the number)
export const CHEST3 = { tee: [100, 71, 12.6, 76, 0, 5], tank: [100, 59, 13, 76, 95, 6], soc: [100, 65, 11.7, 70, 0, 4], ball: [100, 70, 11.2, 70, 0, 4] }   // (lower and bigger, the number a touch higher, owner 12-01)
export const chestOn = (kit, cut, opts, at = CHEST[cut]) =>
  (kit.place && at ? chestWord(kit.place, at[0], at[1], at[2], at[3], { arc: at[4], ...opts, min: kit.wordMin ?? 48 }) : '')

// ── Kits ────────────────────────────────────────────────────────────────────────────────────────────────────────
// the two colours as they read on the kit: the body, the trim (collar, sleeve stripes) and the number
export function kitColors(c1, c2) {
  const body = '#' + (hex(c1) ?? '5a6270')
  let trim = '#' + (hex(c2) ?? 'ffffff')
  if (dist(body, trim) < 60) trim = lum(body) > 0.4 ? '#111111' : '#ffffff'
  const num = contrast('#ffffff', body) >= 2.2 ? '#ffffff' : contrast(trim, body) >= 2.5 ? trim : '#111111'
  const tagText = contrast(trim, body) >= 2.2 ? trim : num
  return { body, trim, num, tagText }
}

// a team's kit: the NFL's from kitData, everyone else's from their two colours
function kitFor(league, team, colors) {
  if (league === 'nfl' && NFL_KITS[team]) {
    const k = NFL_KITS[team]
    return { ...k, badge: k.badge ?? [k.body, contrast(k.num, k.body) >= 2 ? k.num : '#ffffff'] }
  }
  // the NBA's from the same hand-set colours as its badges (lib/teamLooks.js): the body, the number, its outline,
  // the neck and armhole trim
  if (league === 'nba' && NBA_LOOKS[team]) return nbaKit(team)
  if (!colors || !colors[0]) return { body: '#5d6573', num: '#ffffff', line: null, collar: '#c4cad3', sleeve: ['stripes', '#c4cad3'], badge: null }
  const c = kitColors(colors[0], colors[1])
  const line = c.num === '#ffffff' && c.trim !== '#ffffff' && contrast(c.trim, c.body) >= 1.6 ? c.trim : null
  return { body: c.body, num: c.num, line, collar: c.trim, sleeve: ['stripes', c.trim, c.trim], badge: [c.body, c.tagText] }
}

// a team's kit colours alone (lib/appArt.js appTile: a tile too small for a jersey, the number on the body colour)
export const kitOf = (league, team, colors) => kitFor(league, team, colors)

// ── Tiers (lib/progress.js RARITIES: Common, Rare, Epic, Legend) ─────────────────────────────────────────────────
// A tier is a hairline across the top of the tile and a small word, never a coloured frame.
const TIERS = [
  { name: '', line: '#ffffff', a: 0.14 },
  { name: 'RARE', line: '#9fc9e6', a: 0.7 },
  { name: 'EPIC', line: '#b9a2f2', a: 0.8 },
  { name: 'LEGEND', line: '#e2bd63', a: 0.95 },
]
const TILE = '#0d1110', TILE_LO = '#080b0a'

// ── Sleeve trim ─────────────────────────────────────────────────────────────────────────────────────────────────
// Drawn inside a sleeve's clip. Bands run parallel to the cuff [[ax, ay], [bx, by]]: o is the distance up the
// sleeve from the cuff, t the distance along it; bow curves a band round the arm.
function sleeveTrim(kit, cuff, bowK = 2) {
  const [kind, ...cols] = kit.sleeve ?? ['none']
  if (kind === 'none') return ''
  const [[ax, ay], [bx, by]] = cuff
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy)
  const ux = dx / len, uy = dy / len, nx = uy, ny = -ux     // along the cuff, and up the sleeve
  const p = (t, o) => `${f1(ax + ux * t + nx * o)} ${f1(ay + uy * t + ny * o)}`
  const band = (s, w, col, bow = bowK) =>
    `<path d="M${p(-14, s)}Q${p(len / 2, s - bow)} ${p(len + 14, s)}L${p(len + 14, s + w)}Q${p(len / 2, s + w - bow)} ${p(-14, s + w)}Z" fill="${col}"/>`
  const c = cols[0] ?? '#ffffff', c2 = cols[1]
  const k = len / 30
  if (kind === 'stripes') {
    let s = 4.5 * k, out = ''
    const w = (cols.length >= 3 ? 3 : 4) * k
    for (const col of cols) { out += band(s, w, col); s += w + (cols.length >= 3 ? 0.1 : 2.6) * k }
    return out
  }
  if (kind === 'tiger') {
    let out = ''
    ;[[6, 0, 0.8, 6.5], [17, 1, 0.74, 6], [28, 0, 0.7, 6], [39, 1, 0.6, 5.5]].forEach(([o, side, reach, w]) => {
      o *= k; w *= k
      const T = t => (side ? len - t : t)
      const tip = len * reach
      out += `<path d="M${p(T(-8), o - w / 2)}Q${p(T(tip * 0.5), o - w * 0.75 - 1.5)} ${p(T(tip), o + 1.2)}Q${p(T(tip * 0.45), o + w * 0.35)} ${p(T(-8), o + w / 2)}Z"/>`
    })
    return `<g fill="${c}">${out}</g>`
  }
  if (kind === 'loops') return band(29 * k, 3.6 * k, c, 4) + band(36 * k, 3.6 * k, c, 4)
  if (kind === 'horn') return (c2 ? band(29 * k, 9 * k, c2, 7) : '') + band(30 * k, 6.5 * k, c, 7)
  if (kind === 'bolt') {
    const z = [[-14, 16], [len * 0.42, 21], [len * 0.36, 17], [len + 14, 25], [len + 14, 31], [len * 0.6, 25], [len * 0.66, 29], [-14, 22]]
    return `<path d="M${z.map(([t, o]) => p(t, o * k)).join('L')}Z" fill="${c}"/>`
  }
  return ''
}

// a football club's shirt pattern (lib/teamLooks.js SOC_KITS), over the body, under the number
function shirtPattern(pat) {
  if (!pat) return ''
  const [p, a, b] = pat
  if (p === 'stripes') { let o = `<rect width="200" height="200" fill="${a}"/>`; for (let x = 15; x < 200; x += 30) o += `<rect x="${x}" y="0" width="15" height="200" fill="${b}"/>`; return o }
  if (p === 'hoops') { let o = `<rect width="200" height="200" fill="${a}"/>`; for (let y = 40; y < 200; y += 32) o += `<rect x="0" y="${y}" width="200" height="16" fill="${b}"/>`; return o }
  if (p === 'halves') return `<rect width="100" height="200" fill="${a}"/><rect x="100" width="100" height="200" fill="${b}"/>`
  if (p === 'sash') return `<rect width="200" height="200" fill="${a}"/><path d="M30 20L62 20L190 170L190 200L160 200L30 50Z" fill="${b}"/>`
  if (p === 'diag') return `<path d="M0 0H200L0 200Z" fill="${a}"/><path d="M200 0V200H0Z" fill="${b}"/>`
  if (p === 'band') return `<rect width="200" height="200" fill="${a}"/><rect x="0" y="62" width="200" height="26" fill="${b}"/>`
  if (p === 'centre') return `<rect width="200" height="200" fill="${a}"/><rect x="78" y="0" width="44" height="200" fill="#ffffff"/><rect x="85" y="0" width="30" height="200" fill="${b}"/>`
  return ''
}

// ── The jersey: a product shot ───────────────────────────────────────────────────────────────────────────────────
// Front on, the way a team store photographs it, with the cloth's form: light falling on the chest and the
// shoulders, the sides turning away into shade, the hem a touch darker, side panels set in with stitched seams, a
// collar and cuffs (or a tank's bindings) with real thickness, and a fine knit or mesh drawn at large sizes only.
// Three cuts: a football jersey over pads ('tee'), a slim basketball tank ('tank'), a football club's shirt
// ('soc'). 200 × 200, the shadow included.
const TEE = {
  // (owner 12-01: the sleeves a little bigger, still set over the pads)
  body: 'M76 21C68 23 56 27 43 33C29 39 20 50 14 65L4 108C16 114 28 118 40 119L49 92C50 123 50 160 50 187C80 193 120 193 150 187C150 160 150 123 151 92L160 119C172 118 184 114 196 108L186 65C180 50 171 39 157 33C146 27 132 23 124 21L108 39Q100 50 92 39Z',
  sleeves: ['M43 33C29 39 20 50 14 65L4 108C16 114 28 118 40 119L49 92C49 69 52 48 59 29Z', 'M157 33C171 39 180 50 186 65L196 108C184 114 172 118 160 119L151 92C151 69 148 48 141 29Z'],
  seams: ['M59 29C52 48 49 69 49 92', 'M141 29C148 48 151 69 151 92'],
  cuffs: [[[4, 108], [40, 119]], [[160, 119], [196, 108]]],
  panels: ['M49 92C50 123 50 160 50 187L63 189C63 160 62 126 59 96Z', 'M151 92C150 123 150 160 150 187L137 189C137 160 138 126 141 96Z'],
  panelSeams: ['M59 96C62 126 63 160 63 189', 'M141 96C138 126 137 160 137 189'],
  yoke: 'M58 30Q100 50 142 30',
  back: 'M76 21Q100 10 124 21L108 39Q100 50 92 39Z',
  collar: 'M75 20L92.8 40Q100 51 107.2 40L125 20',
  backCollar: 'M77 20Q100 10 123 20',
  hem: 'M50 187C80 193 120 193 150 187',
  // where the light gathers: the chest, and each shoulder over its pad
  vol: [[100, 92, 64], [66, 44, 34], [134, 44, 34]],
  sides: [40, 160],
  num: [100, 122, 50, 84],
  // the 3D jersey's number (owner 12-01: taller, and up where a real one sits, its top a hand under the collar)
  num3: [100, 106, 55, 86],
  collarW: 8,
  // the 3D jersey's neck (owner 12-01: "make sure the back of neck part of jersey matches the right curvature"): the
  // back of the collar one even arc from neck point to neck point, its ends at the front band's outer corners on the
  // shoulder line, so the front band's top is cut along the same arc and runs on into the back band with no step.
  // The front band reaches up to it (collar3). scripts/jerseys-3d/jersey.py builds the same back and bands.
  // (owner 12-02: the back of the neck sat too high: its arc lowered 4.5)
  back3: 'M72 22C78 19.5 88 17 100 17C112 17 122 19.5 128 22L108 39Q100 50 92 39Z',
  backTop3: 'M72 22C78 19.5 88 17 100 17C112 17 122 19.5 128 22',
  collar3: 'M73.5 18.3L92.8 40Q100 51 107.2 40L126.5 18.3',
  // (the back band between v9's 6.5 and v10's 4.8: the collar reduced, not flat, owner 12-01)
  backW: 5.6,
}
// a basketball tank, drawn the way the league's own flat kit art draws it (owner 12-01, his reference sheet of NBA
// tanks, measured off it): wide straps with a sloped shoulder, the armhole a short scoop off the strap's near-straight
// outer edge, a wide body with straight sides, a hem rounded up into the sides. The V or round neck is open (no back
// showing through it). scripts/jerseys-3d/jersey.py renders the same outline.
const TANK_NECK_V = 'Q84 32 100 48Q116 32 126 10', TANK_NECK_R = 'C76 30 86 40.5 100 40.5C114 40.5 124 30 126 10'
const TANK_SIDE = 'L130 10C140 11 147 15 149 19C148 26 146 38 146 50L146 64C146 72 150 79 158 81L158 174C158 184 126 190 100 190C74 190 42 184 42 174L42 81C50 79 54 72 54 64L54 50C54 38 52 26 51 19C53 15 60 11 70 10Z'
const TANK = {
  body: 'M74 10' + TANK_NECK_V + TANK_SIDE,
  bodyRound: 'M74 10' + TANK_NECK_R + TANK_SIDE,
  // the edges the bindings run along (each carried a little past the jersey, the band clipped to it): the neckline,
  // the armholes up over the strap tops, and the side seams for the piping
  neckEdge: 'M73.6 4L74 10' + TANK_NECK_V + 'L126.4 4',
  neckEdgeRound: 'M73.6 4L74 10' + TANK_NECK_R + 'L126.4 4',
  arms: ['M36 81.6L42 81C50 79 54 72 54 64L54 50C54 38 52 26 51 19L49 12', 'M164 81.6L158 81C150 79 146 72 146 64L146 50C146 38 148 26 149 19L151 12'],
  pipes: ['M42 196L42 81C50 79 54 72 54 64L54 50C54 38 52 26 51 19L49 12', 'M158 196L158 81C150 79 146 72 146 64L146 50C146 38 148 26 149 19L151 12'],
  hem: 'M42 174C42 184 74 190 100 190C126 190 158 184 158 174',
  sleeves: [],
}
// a football club's shirt: no pads, the sleeves set in and angled down, a crew collar
const SOC = {
  body: 'M80 20Q100 14 120 20L148 28C160 32 170 40 178 52L190 78C182 84 172 88 162 90L152 74C151 110 151 150 152 186Q100 193 48 186C49 150 49 110 48 74L38 90C28 88 18 84 10 78L22 52C30 40 40 32 52 28Z',
  sleeves: ['M52 28C40 32 30 40 22 52L10 78C18 84 28 88 38 90L48 74C47 58 50 42 58 27Z', 'M148 28C160 32 170 40 178 52L190 78C182 84 172 88 162 90L152 74C153 58 150 42 142 27Z'],
  seams: ['M58 27C50 42 47 58 48 74', 'M142 27C150 42 153 58 152 74'],
  cuffs: [[[10, 78], [38, 90]], [[162, 90], [190, 78]]],
  panels: ['M48 74C49 110 49 150 48 186L58 187C58 150 58 112 56 80Z', 'M152 74C151 110 151 150 152 186L142 187C142 150 142 112 144 80Z'],
  panelSeams: ['M56 80C58 112 58 150 58 187', 'M144 80C142 112 142 150 142 187'],
  back: 'M80 20Q100 14 120 20Q100 36 80 20Z',
  collar: 'M79 20Q100 37 121 20',
  backCollar: 'M80 20Q100 13 120 20',
  hem: 'M48 186Q100 193 152 186',
  vol: [[100, 92, 58], [64, 40, 26], [136, 40, 26]],
  sides: [48, 152],
  num: [100, 114, 44, 70],
  num3: [100, 105, 47, 72],
  collarW: 5,
}
// a baseball jersey, drawn off the real ones (owner 12-16: "do those really look like mlb jerseys"): a boxy body, short
// set-in sleeves that flare to a wide banded cuff, a shallow round neck with the undershirt showing in it, a button
// placket (no stripe down it), a shirt-tail hem; the city arched big across the chest and the number small, low on
// the wearer's left. scripts/jerseys-3d/jersey.py renders the same outline ('ball').
const BALL = {
  // (traced off the league's own flat uniform art: wider than it is tall, square shoulders, the sleeves hanging down
  // and out to a flat banded cuff, the body straight and a little narrower at the waist)
  // (the cuff runs straight into the body's side; only a short crease rises from the armpit, owner 12-16)
  body: 'M78 22L34 34Q26 37 23 45L9 90L10.5 100L48 118C49 138 53 160 56 182Q100 188 144 182C147 160 151 138 152 118L189.5 100L191 90L177 45Q174 37 166 34L122 22Q100 46 78 22Z',
  sleeves: ['M34 34Q26 37 23 45L9 90L10.5 100L48 118L48 64C47 53 49 42 52 31Z', 'M166 34Q174 37 177 45L191 90L189.5 100L152 118L152 64C153 53 151 42 148 31Z'],
  seams: [], armholes: ['M48 72V118', 'M152 72V118'], armTops: ['M52 31C49 42 47 53 48 72', 'M148 31C151 42 153 53 152 72'],
  cuffs: [[[10.5, 100], [48, 118]], [[152, 118], [189.5, 100]]],
  panels: [], panelSeams: [],
  back: 'M78 22Q100 16 122 22Q100 46 78 22Z',
  collar: 'M77.5 21.5Q100 47 122.5 21.5',
  backCollar: 'M78 22Q100 15.5 122 22',
  hem: 'M56 182Q100 188 144 182',
  vol: [[100, 96, 48], [32, 70, 26], [168, 70, 26]],
  sides: [48, 152],
  num: [100, 112, 50, 76],
  num3: [100, 111, 45, 70],
  collarW: 1.8,
  // the placket: a band down the front between two folds, the buttons on it; the yoke seams running from the neck
  // into it; the undershirt in the neck
  placket: ['M96.4 45V186', 'M103.6 45V186'], yokes: ['M81 25C84 37 89 44 96.4 48', 'M119 25C116 37 111 44 103.6 48'], buttons: [53, 77.5, 102, 126.5, 151, 175], under: 'M84 24.5Q100 41 116 24.5Q100 19.5 84 24.5Z',
}
// a baseball jersey's front: the undershirt in the neck, the lapped placket, the buttons
function placketArt(kit, S, small) {
  if (!S.placket) return ''
  const dark = lum(kit.body) < 0.04
  const ln = (d, k = 1) => `<path d="${d}" fill="none" stroke="#000" stroke-width="${small ? 1.2 : 0.8}" opacity="${(dark ? 0.6 : 0.3) * k}"/>`
  let o = `<path d="${S.under}" fill="${contrast(kit.collar, kit.body) > 1.25 ? mix(kit.collar, '#ffffff', 0.25) : shade(kit.body, 0.55)}"/>`
  o += S.placket.map(d => ln(d)).join('') + (small ? '' : S.yokes.map(d => ln(d, 0.8)).join(''))
  // the sleeves as their own pieces, set behind the body: a tone darker, the body's edge drawn hard down the armhole
  // with its shadow falling on the sleeve, the armhole's curve carried on up to the shoulder (owner 12-16)
  o += S.sleeves.map(d => `<path d="${d}" fill="#000" opacity="${dark ? 0.14 : 0.06}"/>`).join('')
  // the braid at each sleeve's end: two fine lines in the trim's colour, kept to the sleeve
  const braid = contrast(kit.collar, kit.body) > 1.25 ? kit.collar : mix(kit.body, dark ? '#ffffff' : '#000000', 0.3)
  o += S.cuffs.map(([[ax, ay], [bx, by]], i) => { const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = uy, ny = -ux, t0 = i ? 0 : -8, t1 = i ? len + 8 : len
    return [2.6, 5.6].map(off => `<path d="M${f1(ax + ux * t0 + nx * off)} ${f1(ay + uy * t0 + ny * off)}L${f1(ax + ux * t1 + nx * off)} ${f1(ay + uy * t1 + ny * off)}" fill="none" stroke="${braid}" stroke-width="${small ? 2 : 1.6}"/>`).join('') }).join('')
  o += S.armTops.map(d => ln(d, 0.45)).join('')
  o += S.armholes.map((d, i) => `<path d="${d}" fill="none" stroke="#000" stroke-width="5" opacity="${dark ? 0.3 : 0.14}" transform="translate(${i ? 2.6 : -2.6} 0)"/><path d="${d}" fill="none" stroke="#000" stroke-width="${small ? 1.6 : 1.3}" opacity="${dark ? 0.8 : 0.5}"/><path d="${d}" fill="none" stroke="#fff" stroke-width=".7" opacity="${dark ? 0.16 : 0.22}" transform="translate(${i ? -1 : 1} 0)"/>`).join('')
  if (!small) o += S.buttons.map(y => `<circle cx="100" cy="${y}" r="1.9" fill="${mix(kit.body, '#ffffff', dark ? 0.4 : 0.6)}" stroke="#000" stroke-opacity=".4" stroke-width=".5"/><circle cx="99.35" cy="${y}" r=".33" fill="#000" opacity=".5"/><circle cx="100.65" cy="${y}" r=".33" fill="#000" opacity=".5"/>`).join('')
  return o
}
// its lettering, the way the road jerseys carry it: the city arched across the chest, split by nothing, and the number
// small under it on the wearer's left
function ballFront(kit, n, u, line, part) {
  const P = kit.place ? chestPlace(kit.place) : ''
  return (P && part !== 'num' ? archWord('mono', P, 100, 74, P.length <= 6 ? 27 : 23, 95, 210, { fill: kit.num, line, lw: 3, track: 4 }) : '') +
    (n && part !== 'city' ? word(kit.face ?? 'num', n, 130, 118, 27, 34, { fill: kit.num, bold: 2, line, lw: 3, track: 1.5, shadow: 0.12, id: u + 'bn' + (part ?? '') }) : '')
}
const SHIRT = cut => cut === 'soc' || cut === 'ball'   // the cuts drawn as a product shot when flat (no die-cut of their own)
const CUTS = { tee: TEE, tank: TANK, soc: SOC, ball: BALL }

// a hem or a cuff turned over: a dark line where it folds, a lit edge under it
const fold = (d, dark) => `<path d="${d}" fill="none" stroke="#000" stroke-width="1" opacity="${dark ? 0.4 : 0.16}"/><path d="${d}" fill="none" stroke="#fff" stroke-width=".7" opacity="${dark ? 0.1 : 0.18}" transform="translate(0 1.2)"/>`
// a seam: the join, and its stitches beside it
const seam = (d, dark, stitch) => `<path d="${d}" fill="none" stroke="#000" stroke-width="1" opacity="${dark ? 0.55 : 0.26}"/>` +
  (stitch ? `<path d="${d}" fill="none" stroke="#fff" stroke-width=".55" stroke-dasharray="1.6 1.5" opacity="${dark ? 0.16 : 0.26}" transform="translate(1.6 0)"/>` : '')

// u: this picture's id prefix; cut: 'tee' | 'tank' | 'soc'; small: drawn 44px or under (flat light, no knit, no
// folds, no stitches, a bigger number)
function jersey(kit, number, cut, u, { small = false, flat = false } = {}) {
  // the 3D jersey where its render is loaded and the picture is more than a name tag (owner 11-30)
  const j3 = flat ? null : jersey3d(kit, number, cut, u, small ? 'S' : 'L')
  if (j3) return j3
  // a football jersey or a tank is the die-cut sticker now (lib/jerseyStyles.js 'diecut-clean', owner 11-29: "I like
  // A"); a club shirt keeps the product shot below
  if (!SHIRT(cut)) return dieCutJersey(kit, number, cut === 'tank', u, small)
  const S = CUTS[cut] ?? TEE
  const round = cut === 'tank' && kit.neck === 'round'
  const bodyD = round ? S.bodyRound : S.body
  const L = lum(kit.body), dark = L < 0.04, pale = L > 0.6
  const n = String(number ?? '').slice(0, 2)
  const [nx, ny, nh, nw] = S.num
  // light and shade, kept light (owner 11-27: the team's colour first, bright and true, only a hint of form): a
  // black kit gets a little more light to show its shape, a white one a little more shade
  const hi = dark ? 0.2 : pale ? 0.3 : 0.17, lo = (dark ? 0.2 : pale ? 0.1 : 0.15) * (small ? 0.6 : 1)
  const trim = kit.line ?? (contrast(kit.collar, kit.body) > 1.4 ? kit.collar : null)
  const collarHi = mix(kit.collar, '#fff', 0.25), collarLo = shade(kit.collar, pale ? 0.8 : 0.66)
  const [sx0, sx1] = S.sides, mid = (sx0 + sx1) / 2, half = (sx1 - sx0) / 2
  const defs = [
    `<clipPath id="${u}b"><path d="${bodyD}"/></clipPath>`,
    `<filter id="${u}sh" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="5"/></filter>`,
    // the sides turning away from the light (the far side deeper), the hem a touch darker, the top lit
    `<linearGradient id="${u}sd" gradientUnits="userSpaceOnUse" x1="${sx0 - 6}" y1="0" x2="${sx1 + 6}" y2="0"><stop offset="0" stop-color="#000" stop-opacity="${lo * 0.8}"/><stop offset=".16" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${lo}"/></linearGradient>`,
    `<linearGradient id="${u}ly" gradientUnits="userSpaceOnUse" x1="0" y1="14" x2="0" y2="194"><stop offset="0" stop-color="#fff" stop-opacity="${hi * 0.35}"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${lo * 0.35}"/></linearGradient>`,
    // the volumes: the chest and the shoulders catch the light, a little up and to the left
    ...S.vol.map(([cx, cy, r], i) => `<radialGradient id="${u}v${i}" gradientUnits="userSpaceOnUse" cx="${cx - r * 0.12}" cy="${cy - r * 0.1}" r="${r}"><stop offset="0" stop-color="#fff" stop-opacity="${hi * (i ? 0.75 : 0.85)}"/><stop offset=".55" stop-color="#fff" stop-opacity="${hi * (i ? 0.25 : 0.3)}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`),
    // under the collar, where the neck sits
    `<radialGradient id="${u}ao" gradientUnits="userSpaceOnUse" cx="100" cy="${cut === 'tank' ? 22 : 28}" r="${cut === 'tank' ? 34 : 40}"><stop offset="0" stop-color="#000" stop-opacity="${dark ? 0.3 : 0.16}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="${u}cl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${collarHi}"/><stop offset=".5" stop-color="${kit.collar}"/><stop offset="1" stop-color="${collarLo}"/></linearGradient>`,
  ]
  if (!small) defs.push(
    // a tank's mesh, faint (a football or club shirt is left smooth: the knit dulled the colour, owner 11-27)
    cut === 'tank' ? `<pattern id="${u}kn" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".5" fill="#fff" opacity="${dark ? 0.06 : 0.07}"/></pattern>` : '',
  )
  const out = [
    `<defs>${defs.join('')}</defs>`,
    // where it meets the tile
    `<ellipse cx="100" cy="190" rx="${half + 12}" ry="6" fill="#000" opacity=".4" filter="url(#${u}sh)"/>`,
    `<path d="${bodyD}" fill="${kit.body}"/>`,
    `<g clip-path="url(#${u}b)">`,
    shirtPattern(kit.pat),
    // (the side panels a shade deeper, over a club's pattern too)
    ...(S.panels ?? []).map(pn => `<path d="${pn}" fill="#000" opacity="${pale ? 0.05 : 0.08}"/>`),
  ]
  // a tank's side piping in the trim
  if (cut === 'tank' && kit.collar && !small) S.panelSeams.forEach(d => out.push(`<path d="${d}" fill="none" stroke="${kit.collar}" stroke-width="2.2"/>`))
  S.sleeves.forEach((sl, i) => out.push(`<clipPath id="${u}c${i}"><path d="${sl}"/></clipPath><g clip-path="url(#${u}c${i})">${sleeveTrim(kit, S.cuffs[i])}</g>`))
  out.push(placketArt(kit, S, small))
  // the number, sewn on: a collegiate block (a club's rounder face), outlined in the trim, lit from above
  const wl = !small && kit.place && CHEST[cut] ? CHEST[cut][5] : 0
  // (owner 12-02: the place straight across in clean condensed caps, not the curved cartoon lettering)
  if (cut === 'ball' && !small) out.push(ballFront(kit, n, u, trim && dist(trim, kit.num) > 40 ? trim : shade(kit.body, 0.5)))
  else {
  if (wl) { const [ccx, ccy, ch, cmw] = CHEST[cut]; out.push(word('varsity', chestPlace(kit.place).replace(/[^A-Z& ]/g, ''), ccx, ccy + 3, ch * 1.3, cmw * 1.02, { fill: kit.num, line: kit.pat || kit.face === 'soc' ? (lum(kit.num) > 0.5 ? '#111111' : '#ffffff') : trim && dist(trim, kit.num) > 40 ? trim : shade(kit.body, 0.5), lw: kit.face === 'soc' ? 10 : 4, bold: 2, track: 4, id: u + 'cw' })) }
  if (n) out.push(word(kit.face ?? 'num', n, nx, ny + (small ? 3 : wl), small ? nh * 1.25 : nh * (wl ? 0.98 : 1.06) * 1.08, small ? nw * 1.2 : nw * 1.1,
    { fill: kit.num, bold: kit.face === 'soc' ? 1 : small ? 2.6 : 1.2, line: kit.pat ? (lum(kit.num) > 0.5 ? '#111111' : '#ffffff') : trim && dist(trim, kit.num) > 40 ? trim : shade(kit.body, 0.5),
      lw: kit.face === 'soc' ? 7 : small || kit.pat ? 5 : 3.6,   /* (soccer: a thick outline so it reads on any shirt, owner 12-01) */ line2: kit.pat ? null : kit.line2 ?? null, lw2: small ? 3.4 : 2.6, track: kit.face === 'soc' ? 3 : 4, shadow: small ? 0 : 0.28, bevel: !small, id: u + 'n' }))
  }
  if (!small && cut === 'tank') out.push(`<rect width="200" height="200" fill="url(#${u}kn)"/>`)
  // the form, over everything sewn on, so the number follows the cloth
  out.push(
    ...S.vol.map((_, i) => `<rect width="200" height="200" fill="url(#${u}v${i})"/>`),
    `<rect width="200" height="200" fill="url(#${u}sd)"/>`,
    `<rect width="200" height="200" fill="url(#${u}ly)"/>`,
    `<rect width="200" height="200" fill="url(#${u}ao)"/>`,
  )
  if (!small) {
    // (no folds from the armpits to the waist, owner 12-01: the body hangs smooth)
    ;(S.panelSeams ?? []).forEach(d => out.push(seam(d, dark, true)))
    ;(S.seams ?? []).forEach(d => out.push(seam(d, dark, true)))
    if (S.yoke) out.push(`<path d="${S.yoke}" fill="none" stroke="#000" stroke-width="1" opacity="${dark ? 0.4 : 0.14}"/>`)
    // the cuffs turned over
    ;(S.cuffs ?? []).forEach(([[ax0, ay0], [bx, by]]) => {
      const dx = bx - ax0, dy = by - ay0, len = Math.hypot(dx, dy), ox = (dy / len) * 4.5, oy = (-dx / len) * 4.5
      out.push(fold(`M${f1(ax0 + ox - dx * 0.1)} ${f1(ay0 + oy - dy * 0.1)}L${f1(bx + ox + dx * 0.1)} ${f1(by + oy + dy * 0.1)}`, dark))
    })
  } else (S.seams ?? []).forEach(d => out.push(seam(d, dark, false)))
  // the collar: the inside of the back, the back band, then the front band with its thickness, the shadow it casts
  // on the chest and the lit edge along its top; a tank's armholes bound the same way
  const band = (d, w, cast = true) => (small || !cast ? '' : `<path d="${d}" fill="none" stroke="#000" stroke-width="${w}" opacity=".15" stroke-linejoin="round" transform="translate(0 2.2)"/>`) +
    `<path d="${d}" fill="none" stroke="url(#${u}cl)" stroke-width="${w}" stroke-linejoin="round"/>` +
    (small ? '' : `<path d="${d}" fill="none" stroke="#fff" stroke-width=".8" opacity="${pale ? 0.5 : 0.35}" stroke-linejoin="round" transform="translate(0 -${f1(w * 0.32)})"/><path d="${d}" fill="none" stroke="#000" stroke-width=".7" opacity=".18" stroke-linejoin="round" transform="translate(0 ${f1(w * 0.36)})"/>`)
  out.push(
    `<path d="${round ? S.backRound : S.back}" fill="${dark ? '#030404' : shade(kit.body, 0.34)}"/>`,
    `<path d="${S.backCollar}" fill="none" stroke="${collarLo}" stroke-width="3.2" stroke-linecap="round"/>`,
  )
  // (a tank's armholes: the binding only, no cast shadow, which read as a dark outline round the tank)
  ;(S.arms ?? []).forEach(d => out.push(band(d, small ? 5 : 4, false)))
  out.push(band(round ? S.collarRound : S.collar, small ? S.collarW + 1 : S.collarW))
  out.push('</g>')
  return out.join('')
}

// ── The 3D jersey (owner 11-30: "as native as possible ... 3d ones in blender like the ones in the prizepicks
// screenshot", shot straight on) ────────────────────────────────────────────────────────────────────────────────
// A fabric jersey rendered front on in soft studio light (scripts/jerseys-3d: Blender builds each cut from the
// outlines in CUTS above, so they line up exactly). Only the light is rendered, once per cut: the team's colours,
// stripes, collar and number are drawn flat here as before, then the render's two layers go over them, the shade
// (black: the folds, the sides turning away, the inside of the neck) and the light (white: the satin sheen). So one
// render dresses every team, the number sits on the front panel under the same light, and nothing is a photo or a
// mark. The layers are loaded by lib/appArt.js (lib/jersey3dData.js, the app only); until then, and for a name tag
// (24px or under), the flat drawing stands in.
let LAYERS = null
export const setJersey3d = layers => { LAYERS = layers }
export const has3d = () => !!LAYERS && !SIMPLE
// the layers a picture uses, put once in its outermost <defs> (jerseySvg), whatever nests them
let NEED = null
const LAYER_ID = (key, part) => `j3${key}${part}`
function useLayer(key, part) {
  NEED?.add(key)
  return `<use href="#${LAYER_ID(key, part)}"/>`
}
function layerDefs() {
  if (!NEED?.size) return ''
  let d = ''
  for (const key of NEED) for (const part of ['s', 'l']) d += `<image id="${LAYER_ID(key, part)}" width="200" height="200" href="${LAYERS[key][part === 's' ? 'shade' : 'light']}"/>`
  return `<defs>${d}</defs>`
}
// the seams and stitches over the flat colours, under the render's light: a join (a fine dark line) with its stitch
// rows beside it, the hem and the cuffs turned up and twin-needle stitched. Hidden at 150px and under.
function stitching(kit, S, u) {
  const pale = lum(kit.body) > 0.6, dk = lum(kit.body) < 0.04
  const jo = pale ? 0.14 : dk ? 0.32 : 0.18, so = pale ? 0.09 : dk ? 0.09 : 0.11   // (calmer, owner 12-02)
  const sc = pale ? '#000' : '#fff'
  const join = d => `<path d="${d}" fill="none" stroke="#000" stroke-width=".7" opacity="${jo}"/>`
  const st = (d, dx = 0, dy = 0, k = 1) => `<path d="${d}" fill="none" stroke="${sc}" stroke-width=".42" stroke-dasharray="1.2 1" opacity="${+(so * k).toFixed(3)}"${dx || dy ? ` transform="translate(${dx} ${dy})"` : ''}/>`
  let o = ''
  ;(S.panelSeams ?? []).forEach((d, i) => { const s = i ? -1.3 : 1.3; o += join(d) + st(d, -s) + st(d, s) })
  ;(S.seams ?? []).forEach((d, i) => { o += join(d) + st(d, i ? -1.4 : 1.4) })
  if (S.yoke) o += st(S.yoke, 0, 1.2)
  // the hem turned up: one faint stitch row a little above it (owner 12-02, "make the hems more subtle")
  if (S.hem) o += st(S.hem, 0, -4.6, 0.6)
  ;(S.cuffs ?? []).forEach(([[ax, ay], [bx, by]]) => {
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), nx = dy / len, ny = -dx / len
    const ln = k => `M${f1(ax + nx * k - dx * 0.15)} ${f1(ay + ny * k - dy * 0.15)}L${f1(bx + nx * k + dx * 0.15)} ${f1(by + ny * k + dy * 0.15)}`
    o += st(ln(3.2), 0, 0, 0.6)
  })
  ;(S.arms ?? []).forEach((d, i) => { const k = (S.armW3 ?? 2.1) + 0.9; o += st(d, (i ? -k : k) * 0.8, k * 0.6) })
  return `<g class="${u}st"><style>@media (max-width:150px),(max-height:150px){.${u}st{display:none}}</style>${o}</g>`
}

// mode: 'L' (the sewn number), 'S' (a heavier, bigger one: drawn 40px or under; owner 12-01: phones get the same drawing as desktop), 'both' (picked by the picture's size)
// Settings → Simple jerseys (owner 12-01): the earlier flat 2D drawing, no render over it (read once: the setting reloads)
export const SIMPLE_JERSEYS_KEY = 'bap_simple_jerseys'
// (owner 12-01: 2D jerseys by default; the 3D ones only when the setting is turned off, '0')
// (owner 12-02: the 3D jerseys the default again, made calmer; 2D in Settings)
const SIMPLE = (() => { try { return localStorage.getItem(SIMPLE_JERSEYS_KEY) === '1' } catch { return false } })()
export const simpleJerseys = () => SIMPLE
function jersey3d(kit, number, cut, u, mode = 'L') {
  if (!LAYERS || SIMPLE) return null
  if (cut === 'tank') return tank3d(kit, number, u, mode)
  const key = cut === 'tank' ? (kit.neck === 'round' ? 'tankr' : 'tankv') : cut
  if (!LAYERS[key]) return null
  const S = CUTS[cut]
  const round = cut === 'tank' && kit.neck === 'round'
  const bodyD = round ? S.bodyRound : S.body
  const backD = round ? S.backRound : S.back3 ?? S.back
  const dark = lum(kit.body) < 0.03
  const n = String(number ?? '').slice(0, 2)
  const [nx, ny, nh, nw] = S.num3 ?? S.num
  const trim = kit.line ?? (contrast(kit.collar, kit.body) > 1.4 ? kit.collar : null)
  const wl = kit.place && CHEST3[cut] ? CHEST3[cut][5] : 0
  const numLine = kit.pat ? (lum(kit.num) > 0.5 ? '#111111' : '#ffffff') : trim && dist(trim, kit.num) > 40 ? trim : shade(kit.body, 0.5)
  // (the city over the number, large only: the number steps down a little under it)
  // (part: 'city' the wordmark alone, 'num' the number alone, else both)
  // (football's numbers 5% larger, a single digit 10%: owner 12-02)
  const nk = cut === 'tee' ? (String(n).length === 1 ? 1.1 : 1.05) : 1
  const num = cut === 'ball' ? (small, cls = '', part) => (small ? num0(small, cls, part) : `<g${cls ? ` class="${cls}"` : ''}>${ballFront(kit, n, u + cls, numLine, part)}</g>`) : (...a) => num0(...a)
  const num0 = (small, cls = '', part) => n || (!small && wl) ? `<g${cls ? ` class="${cls}"` : ''}>` + (small || part === 'num' ? '' : (() => { const C = CHEST3[cut]; return C && kit.place ? (() => { const P = chestPlace(kit.place), L = P.length, sq = L > 11 ? Math.max(0.62, 11 / L) : 1, tk = cut === 'tee' ? 1.25 : 1.05, lowC = cut === 'tee' && (Math.max(lum(kit.num), lum(kit.body)) + 0.05) / (Math.min(lum(kit.num), lum(kit.body)) + 0.05) < 4.5; if (cut === 'soc') return word('mono', P, C[0], C[1] + 1, C[2] * 1.45, 92, { fill: kit.num, line: lum(kit.num) > 0.3 || (lum(kit.body) > 0.45 && lum(kit.num) > 0.05) ? '#0b0b0d' : '#ffffff', lw: 5, track: 5, stretch: L > 9 ? Math.max(0.7, 9.5 / L) : 1.05, id: u + (cls || 'c') + 'w' });   /* (soccer like the tanks, owner 12-02: bigger, a solid black or white outline, wider, less condensed) */
      return word('mono', P, C[0], C[1] + (cut === 'tee' ? 1 : 0), C[2] * tk, cut === 'tee' ? 112 : C[3] * 0.9, { fill: kit.num, line: kit.pat || kit.face === 'soc' || lowC ? (lum(kit.num) > 0.5 ? '#111111' : '#ffffff') : trim && dist(trim, kit.num) > 40 ? trim : null, lw: kit.face === 'soc' ? 6 : 3, track: 5, stretch: sq, id: u + (cls || 'c') + 'w' }) })() : '' })()) + (!n || part === 'city' ? '' : word(kit.face ?? 'num', n, nx, ny + (small ? 10 : 1 + wl) + (nk - 1) * nh * 0.5 + (cut === 'tee' && !small ? 4.5 : 0), (small ? nh * 1.5 : nh * (wl ? 0.98 : 1.06)) * nk, (small ? nw * 1.24 : nw * 1.04) * nk,
    { fill: kit.num, bold: kit.face === 'soc' ? 1 : small ? 2.6 : 2.2, line: kit.pat ? (lum(kit.num) > 0.5 ? '#111111' : '#ffffff') : trim && dist(trim, kit.num) > 40 ? trim : shade(kit.body, 0.5),
      lw: kit.face === 'soc' ? 7 : small || kit.pat ? 5 : 3.6,   /* (soccer: a thick outline so it reads on any shirt, owner 12-01) */ line2: null, lw2: 0, track: kit.face === 'soc' ? 1.5 : 1.5, shadow: small ? 0.12 : 0.12, id: u + (small ? 'ns' : 'nl') }))   /* (one clean outline, no second ring: owner 12-02) */ + '</g>' : ''
  const out = [
    mode === 'both' ? `<style>.${u}S{display:none}@media (max-width:40px),(max-height:40px){.${u}L{display:none}.${u}S{display:inline}}</style>` : '',
    `<defs><clipPath id="${u}b"><path d="${bodyD}"/></clipPath><clipPath id="${u}nk"><path d="${bodyD}"/><path d="${backD}"/></clipPath><clipPath id="${u}bk"><path d="${backD}"/></clipPath><filter id="${u}sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>`,
    // its shadow, soft, a little below
    `<path d="${bodyD}" fill="#000" opacity=".4" filter="url(#${u}sh)" transform="translate(0 5)"/>`,
    `<path d="${bodyD}" fill="${kit.body}"/>`,
    `<g clip-path="url(#${u}b)">`, shirtPattern(kit.pat),
  ]
  ;(S.sleeves ?? []).forEach((sl, i) => out.push(`<clipPath id="${u}c${i}"><path d="${sl}"/></clipPath><g clip-path="url(#${u}c${i})">${sleeveTrim(kit, S.cuffs[i], 3.6)}</g>`))
  // the side panels, a shade deeper (a different knit), set in under the arms
  ;(S.panels ?? []).forEach(d => out.push(`<path d="${d}" fill="#000" opacity="${lum(kit.body) > 0.6 ? 0.025 : 0.04}"/>`))
  // the sewing, large only (haze under 150px)
  if (mode !== 'S') out.push(stitching(kit, S, u))
  out.push(placketArt(kit, S, mode === 'S'))
  // (a football jersey's number sits over the render's shade, in its true colours: owner 12-01, "make number immune
  // to the shadow on fb jerseys"; the city stays in the cloth)
  const numUp = cut === 'tee' || SHIRT(cut)   // (soccer's city and number over the shade too, owner 12-02)
  const nums = (up) => mode === 'both' ? num(false, u + 'L', up) + num(true, u + 'S', up) : num(mode === 'S', '', up)
  out.push(SHIRT(cut) ? '' : numUp ? nums('city') : nums(), '</g>')
  // a thin edge round the whole jersey (owner 11-30): the body's own colour deepened, or lifted on a near-black one;
  // drawn before the neck so the collar covers it there (no line through the collar)
  out.push(`<path d="${bodyD}" fill="none" stroke="${lum(kit.body) < 0.04 ? mix(kit.body, '#ffffff', 0.3) : shade(kit.body, 0.42)}" stroke-width="2.2" stroke-linejoin="round"/>`)
  // (a tank's armhole binding: the stroke clipped to the body, so its inner half is the band; over the edge line, so
  // the band runs right out to the jersey's outline with no line or gap outside it, owner 12-01)
  // (a tank's bands lie flat, the NBA's own flat kit art, owner 12-01: an even band with a thin darker line along its
  // inner edge, where it's sewn to the body)
  const seamLine = cut === 'tank' ? (lum(kit.body) < 0.04 ? shade(kit.collar, 0.5) : shade(kit.body, 0.55)) : null
  // (the neck band's line first, so the armhole band covers it where the two meet at the strap tops)
  if (seamLine) out.push(`<path d="${round ? S.collarRound3 : S.collar3}" fill="none" stroke="${seamLine}" stroke-width="${S.collarW3 + 1.6}" stroke-linejoin="round" clip-path="url(#${u}b)"/>`)
  if (S.arms?.length) out.push(`<g clip-path="url(#${u}b)">`, ...(seamLine ? S.arms.map(d => `<path d="${d}" fill="none" stroke="${seamLine}" stroke-width="${2 * (S.armW3 ?? 2.1) + 1.6}"/>`) : []),
    ...S.arms.map(d => `<path d="${d}" fill="none" stroke="${kit.collar}" stroke-width="${2 * (S.armW3 ?? 2.1)}"/>`), ...(S.armTop3 ?? []).map(d => `<path d="${d}" fill="${kit.collar}"/>`), '</g>')
  // the neck: the inside of the back, its band, the collar (the bands kept inside the jersey's outline: a tank's thick
  // neck band ran off the straps' tops, and a football collar's corners stood up off the shoulders, owner 12-01;
  // scripts/jerseys-3d/jersey.py clips its bands the same way)
  // (a football back band: the back's top arc stroked twice its width, kept to the back, so it lies along the arc)
  // (a baseball jersey's neck shows the undershirt, in the trim's colour: owner 12-16 realism check)
  out.push(`<path d="${backD}" fill="${cut === 'ball' ? (contrast(kit.collar, kit.body) > 1.25 ? kit.collar : mix(kit.body, '#ffffff', 0.28)) : dark ? '#0a0a0a' : shade(kit.body, 0.55)}"/>`,
    `<g${cut !== 'soc' ? ` clip-path="url(#${u}nk)"` : ''}>` + (S.backTop3
      ? `<path d="${S.backTop3}" fill="none" stroke="${shade(kit.collar, 0.8)}" stroke-width="${2 * S.backW}" clip-path="url(#${u}bk)"/>`
      : cut === 'ball' ? '' : `<path d="${S.backCollar}" fill="none" stroke="${shade(kit.collar, 0.8)}" stroke-width="${S.backW ?? 3.4}" stroke-linecap="round"/>`),
    `<path d="${round ? S.collarRound3 ?? S.collarRound : S.collar3 ?? S.collar}" fill="none" stroke="${kit.collar}" stroke-width="${S.collarW3 ?? S.collarW}" stroke-linejoin="round"/></g>`)
  // the light: the render's shade and sheen over everything sewn on (a football number over the shade, under the sheen)
  // (the render's layers kept to the jersey and its back: the render's own back of the neck stood above the lowered
  // one, owner 12-02)
  out.push(`<g clip-path="url(#${u}nk)">`, useLayer(key, 's'), '</g>')
  if (numUp) out.push(`<g clip-path="url(#${u}b)">`, SHIRT(cut) ? nums() : nums('num'), '</g>')
  // (a baseball jersey is a matte knit: half the sheen)
  out.push(`<g clip-path="url(#${u}nk)"${cut === 'ball' ? ' opacity=".45"' : ''}>`, useLayer(key, 'l'), '</g>')
  return out.join('')
}

// A word in one of the drawn type's glyph sets (lib/artGlyphs.js) laid letter by letter along an arch: cx, cy the
// middle letter's centre, h the cap height (made smaller, never squeezed, to fit maxW), arc the arch's radius
function archWord(set, text, cx, cy, h, maxW, arc, { fill, line = null, lw = 0, track = 6, sx = 1 }) {
  const G = GLYPHS[set], chars = [...text]
  const gl = chars.map(ch => G.g[ch] ?? null)
  const adv = gl.map(g => (g ? g[2] - g[1] : 22))
  const W = (adv.reduce((a, b) => a + b, 0) + track * (chars.length - 1)) * sx
  const pad = line ? lw : 0
  const k = Math.min(h / (G.cap + 2 * pad), maxW / (W + 2 * pad))
  if (k * G.cap < h * 0.4) return ''   // (Oklahoma City fits, smaller: owner 12-01)
  let x = -W / 2, under = '', face = ''
  chars.forEach((ch, i) => {
    const g = gl[i], mid = x + adv[i] * sx / 2
    x += (adv[i] + track) * sx
    if (!g) return
    const s = mid * k, th = arc ? s / arc : 0
    const px = cx + (arc ? arc * Math.sin(th) : s), py = cy + (arc ? arc * (1 - Math.cos(th)) : 0)
    const tf = `translate(${f1(px)} ${f1(py)}) rotate(${f1(th * 180 / Math.PI)}) scale(${(k * sx).toFixed(4)} ${k.toFixed(4)}) translate(${f1(-(g[1] + g[2]) / 2)} ${f1(G.cap / 2)})`
    if (line) under += `<path transform="${tf}" d="${g[3]}" fill="${line}" stroke="${line}" stroke-width="${f1(2 * lw)}" stroke-linejoin="round"/>`
    face += `<path transform="${tf}" d="${g[3]}" fill="${fill}"/>`
  })
  return under + face
}

// The 3D NBA tank (owner 12-01: "not close to the reference i sent you"): drawn like the league's own flat kit art,
// measured off his reference sheet, then lit like the football tee (owner 12-01: "keep this basketball silhouette but
// make it 3D like football jersey"): cloth over a body under the tee's lamps, the bands kept flat. Thin
// crisp bindings (two-tone where the team's are), side piping where the real tank has it, pinstripes where it's
// pinstriped, the city huge and strongly arched across the chest under the neck, outlined, the number under it in the
// same condensed block, and a crisp dark outline round the whole jersey. The trim comes from lib/kitData.js nbaKit.
function tank3d(kit, number, u, mode) {
  const T = kit.tank ?? { neck: kit.neck, band: [[kit.collar, 2.6]], pipe: null, pin: false }
  const round = T.neck === 'round'
  const key = round ? 'tankr' : 'tankv'
  if (!LAYERS[key]) return null
  const S = TANK, bodyD = round ? S.bodyRound : S.body
  const n = String(number ?? '').slice(0, 2)
  const trim = kit.line ?? (contrast(kit.collar, kit.body) > 1.4 ? kit.collar : null)
  const numLine = trim && dist(trim, kit.num) > 40 ? trim : shade(kit.body, 0.5)
  const place = kit.place ? chestPlace(kit.place) : ''
  // (the city's middle under the neck, the number under it; a tank with no city carries the number up the chest)
  const wy = round ? 69 : 75, ny = place ? wy + 41 : 100
  const min = kit.wordMin ?? 48
  // the bands: stripes from the edge in, each a stroke centred on the edge and clipped to the jersey (so its inner
  // half shows), the widest first; the first starts under the outline
  const OL = 1.2
  const stripes = (ds, spec) => {
    let o = ''
    for (let i = spec.length - 1; i >= 0; i--) {
      const w = OL + spec.slice(0, i + 1).reduce((a, s) => a + s[1], 0)
      for (const d of ds) o += `<path d="${d}" fill="none" stroke="${spec[i][0]}" stroke-width="${f1(2 * w)}" stroke-linejoin="round"/>`
    }
    return o
  }
  // (owner 12-02: the 3D jerseys calmer: the city straight across, not the big arch)
  // (a long city keeps its height, set condensed: San Antonio was hard to read small, owner 12-02)
  // (owner 12-02: hard to read: a solid outline in black or white against the letters, wider room, less condensed,
  // and printed over the cloth's shade like the number, not under it)
  const city = place ? archWord('mono', place, 100, wy + (place.length <= 4 ? 1 : 4), place.length <= 4 ? 25 : 17.5, 92, 0, { fill: kit.num, line: lum(kit.num) > 0.3 || (lum(kit.body) > 0.45 && lum(kit.num) > 0.05) ? '#0b0b0d' : '#ffffff', lw: 5, track: 5, sx: place.length > 9 ? Math.max(0.7, 9.5 / place.length) : 1.05 }) : ''
  const numW = (h, cy, maxW, lw, id) => n ? word('mono', n, 100, cy, h, maxW, { fill: kit.num, line: numLine, lw, line2: kit.line2 ?? null, lw2: 3, track: 5, stretch: 1.2, id: u + id }) : ''
  // (large: the city and the number; at the city's cut-off and under, the number alone, bigger, up the chest)
  const big = numW(round ? 58 : 54, round ? 104 : 108, 100, 6, 'nb')
  // (the city printed in the cloth, under the render's shade; the number over the shade, under the sheen, the way the
  // football tee's sits, so it stays clear and readable: owner 12-01, "make it 3D like football jersey")
  const sw = `<style>.${u}N{display:none}@media (max-width:${min}px),(max-height:${min}px){.${u}W{display:none}.${u}N{display:inline}}</style>`
  const cityCloth = mode === 'S' ? '' : `<g class="${u}W">${city}</g>`
  const numUp = mode === 'S' ? big : `<g class="${u}W">${numW(place ? 41 : 46, ny, 70, 4.5, 'nl')}</g><g class="${u}N">${big}</g>`
  const dark = lum(kit.body) < 0.04
  const edge = dark ? mix(kit.body, '#ffffff', 0.3) : mix(shade(kit.body, 0.3), '#000000', 0.55)
  return [
    `<defs><clipPath id="${u}b"><path d="${bodyD}"/></clipPath><filter id="${u}sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>`,
    // its shadow, soft, a little below
    `<path d="${bodyD}" fill="#000" opacity=".3" filter="url(#${u}sh)" transform="translate(0 4)"/>`,
    // the inside of the back through the neck, and the back's collar band across it (owner 12-01: the tank is 3D, you
    // should see the back of it): drawn under the front, so only the neck opening shows it
    `<path d="M74 13Q100 ${round ? 33 : 36} 126 13L126 80L74 80Z" fill="${dark ? '#0b0b0d' : shade(kit.body, 0.42)}"/>`,
    `<path d="M74 13Q100 ${round ? 33 : 36} 126 13" fill="none" stroke="${shade((T.band?.[0]?.[0]) ?? kit.collar, 0.72)}" stroke-width="5.5" stroke-linecap="round"/>`,
    // the back's armholes through the front's (owner 12-02: "see the back of the sleeve holes just like the back of
    // neck hole ... actually layered"): the back panel's scoop is shallower, so its inside and its own binding show
    // as a strip just outside the front's armhole, the front's edge casting a soft shadow onto it
    ...[1, -1].map(sx => { const X = x => f1(sx > 0 ? x : 200 - x), bk = `M${X(50.6)} 17C${X(49.6)} 29 ${X(48.6)} 40 ${X(48.6)} 51L${X(48.6)} 62C${X(48.6)} 71 ${X(46)} 77.4 ${X(41)} 79.6`, fa = sx > 0 ? S.arms[0] : S.arms[1]
      return `<clipPath id="${u}k${sx > 0 ? 'l' : 'r'}"><path d="${bk}L${X(64)} 80L${X(64)} 17Z"/></clipPath>` +
        `<path d="${bk}L${X(64)} 80L${X(64)} 17Z" fill="${dark ? '#0b0b0d' : shade(kit.body, 0.42)}"/>` +
        `<g clip-path="url(#${u}k${sx > 0 ? 'l' : 'r'})"><path d="${fa}" fill="none" stroke="#000" stroke-width="5" opacity=".38"/>` +
        `<path d="${bk}" fill="none" stroke="${shade((T.band?.[0]?.[0]) ?? kit.collar, 0.72)}" stroke-width="4.4"/></g>` +
        `<path d="${bk}" fill="none" stroke="${edge}" stroke-width="1.1" opacity=".8"/>` }),
    `<path d="${bodyD}" fill="${kit.body}"/>`,
    `<g clip-path="url(#${u}b)">`,
    T.pin ? `<path d="${[...Array(9)].map((_, i) => `M${55 + i * 11.25} 0V200`).join('')}" stroke="${mix(kit.body, '#ffffff', 0.22)}" stroke-width="1.1"/>` : '',
    T.pipe ? stripes(['M42 196L42 80', 'M158 196L158 80'], T.pipe) : '',
    stripes([round ? S.neckEdgeRound : S.neckEdge, ...S.arms], T.band),
    mode === 'S' ? '' : sw,
    // the light: the render's shade (the sides turning away, the hollows, the folds) and its satin sheen, kept to the
    // jersey (no back shows in the open neck); the number between them
    useLayer(key, 's'), cityCloth, numUp, useLayer(key, 'l'), '</g>',
    // the outline over it all, crisp, the way the flat kit art draws it
    `<path d="${bodyD}" fill="none" stroke="${edge}" stroke-width="${2 * OL + 0.4}" stroke-linejoin="round"/>`,
  ].join('')
}

// ── Tiles ────────────────────────────────────────────────────────────────────────────────────────────────────────
// The app's dark surface, a 1px hairline, the team's colour as a low wash of light behind the jersey and nothing
// else. Type is the app's condensed caps, drawn as paths.
function tile(w, h, r, wash, T, u, at) {
  const [cx, cy, rr] = at
  return `<defs><radialGradient id="${u}w" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${rr}"><stop offset="0" stop-color="${wash}" stop-opacity=".9"/><stop offset=".6" stop-color="${wash}" stop-opacity=".42"/><stop offset="1" stop-color="${wash}" stop-opacity=".12"/></radialGradient>` +
    `<linearGradient id="${u}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TILE}"/><stop offset="1" stop-color="${TILE_LO}"/></linearGradient>` +
    `<clipPath id="${u}k"><rect width="${w}" height="${h}" rx="${r}"/></clipPath></defs>` +
    `<rect width="${w}" height="${h}" rx="${r}" fill="url(#${u}t)"/>` +
    `<g clip-path="url(#${u}k)"><rect width="${w}" height="${h}" fill="url(#${u}w)"/>` +
    (T.name ? `<rect x="${r}" y="1" width="${w - 2 * r}" height="1.5" fill="${T.line}" opacity="${T.a}"/>` : '') + '</g>' +
    `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r - 0.5}" fill="none" stroke="#fff" stroke-opacity=".08"/>`
}
// the colour the tile's light takes: the kit's, lifted off black so a black kit still glows a little
const washOf = kit => (lum(kit.body) < 0.03 ? mix(kit.collar, '#5a6068', 0.45) : lum(kit.body) > 0.6 ? mix(kit.collar, '#ffffff', 0.25) : kit.body)
const label = (t, x, y, h, maxW, fill, opacity = 1) => block(t, x, y, h, maxW, { fill, stem: 1.35, opacity })
// left-aligned: block centres its text, so measure it first
function labelL(t, x, y, h, fill, opacity = 1) {
  const chars = [...String(t ?? '').toUpperCase()]
  const W = chars.reduce((a, ch) => a + (ch === ' ' ? 3.5 : WIDE[ch] ?? 6) + GAP, -GAP)
  return label(t, x + (W * h / 10) / 2, y, h, 999, fill, opacity)
}

// the card: the team and the position set small on the left, the jersey the picture
function card(kit, team, number, pos, tank, T, u) {
  const W = 276, H = 200
  return tile(W, H, 16, washOf(kit), T, u, [180, 104, 150]) +
    (kit.crest ? `<g transform="translate(12 14) scale(.56)">${kit.crest()}</g>` : team ? labelL(team, 20, 36, 26, '#ffffff', 0.95) : '') +
    (pos ? labelL(pos, 20, kit.crest ? 86 : 66, 13, '#c4ccc9') : '') +
    (T.name ? labelL(T.name, 20, kit.crest ? 106 : 86, 11, T.line, T.a) : '') +
    `<g transform="translate(80 6) scale(.97)">${jersey(kit, number, tank, u + 'j')}</g>`
}
function cardSquare(kit, team, number, pos, tank, T, u) {
  return tile(200, 200, 18, washOf(kit), T, u, [100, 86, 120]) +
    `<g transform="translate(26 8) scale(.74)">${jersey(kit, number, tank, u + 'j')}</g>` +
    (kit.crest ? `<g transform="translate(10 148) scale(.46)">${kit.crest()}</g>` : team ? labelL(team, 18, 176, 20, '#ffffff', 0.95) : '') +
    (pos ? label(pos, 200 - 18 - 12, 176, 13, 44, '#c4ccc9') : '')
}
// a row's picture: the jersey in a small rounded tile
function cardSmall(kit, number, tank, u, small, flat = false) {
  return tile(200, 200, 40, washOf(kit), TIERS[0], u, [100, 92, 130]) +
    `<g transform="${small ? 'translate(7 6) scale(.93)' : 'translate(14 12) scale(.86)'}">${jersey(kit, number, tank, u + 'j', { small, flat })}</g>`
}

// ── Badge and jersey ─────────────────────────────────────────────────────────────────────────────────────────────
// The website's headshot over the team's logo, in the game's own art: the team's badge (lib/teamBadge.js) up behind,
// the die-cut jersey in front of it, low and over to the right, so the badge's monogram still shows over his
// shoulder. 60px or under (a slot card, a list row) both take their small drawings. A team with no badge colours
// gets the jersey alone.
export const DUO = { badge: [0, 0, 1.12], jersey: [56, 54, 0.73] }
function duo(league, team, colors, kit, number, tank, u, size) {
  const hasBadge = team && (colors?.[0] || (league === 'nfl' && NFL_KITS[team]) || (league === 'nba' && NBA_LOOKS[team]))
  // (the 3D jersey where it's loaded, the die-cut as a name tag, 24px or under)
  const one = (small, flat = false) => {
    const [bx, by, bk] = DUO.badge, [jx, jy, jk] = DUO.jersey
    const id = u + (flat ? 'dt' : small ? 'ds' : 'dl')
    return (hasBadge ? `<g transform="translate(${bx} ${by}) scale(${bk})">${badgeBody({ league, team, colors, small })}</g>` : '') +
      `<g transform="translate(${hasBadge ? jx : 0} ${hasBadge ? jy : 0}) scale(${hasBadge ? jk : 1})">${(!flat && jersey3d(kit, number, tank ? 'tank' : 'tee', id, small ? 'S' : 'L')) || dieCutJersey(kit, number, tank, id, small)}</g>`
  }
  const tag = has3d()
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">` +
    `<style>.${u}S,.${u}T{display:none}@media (max-width:40px),(max-height:40px){.${u}L{display:none}.${u}S{display:inline}}` +
    (tag ? `@media (max-width:24px),(max-height:24px){.${u}S{display:none}.${u}T{display:inline}}` : '') + '</style>' +
    `<g class="${u}L">${one(false)}</g><g class="${u}S">${one(true)}</g>${tag ? `<g class="${u}T">${one(true, true)}</g>` : ''}</svg>`
}

// ── Public ──────────────────────────────────────────────────────────────────────────────────────────────────────
let seq = 0
// (owner 12-02: ids from what's drawn, not a counter: the same picture comes out the same text, so the browser keeps one
// image for it instead of a new one each time it's drawn; the slowdown over a long session)
const hid = (...a) => { const s = JSON.stringify(a); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) }
// One picture for every slot a photo used to fill, chosen by the slot's own size (lib/appArt.js draws it to the
// slot's box): 72px or less, the jersey in a small tile (44px and under, simplified); a square-ish slot, the square
// card; a wide one, the card.
const STYLE = '<style>.sq,.sm,.xs{display:none}@media (max-aspect-ratio:6/5){.big{display:none}.sq{display:inline}}' +
  '@media (max-width:72px),(max-height:60px){.big,.sq{display:none}.sm{display:inline}}' +
  '@media (max-width:44px),(max-height:44px){.sm{display:none}.xs{display:inline}}' +
  // (a name tag, 24px or under: the flat drawing; the 3D one's folds are noise there)
  '.xxs{display:none}@media (max-width:24px),(max-height:24px){.xs{display:none}.xxs{display:inline}}</style>'

// A player. { league: 'nfl'|'nba'|'cfb'|'cbb'|'mlb'|'soc'|'nat', team: 'CIN', colors: [c1, c2], number: 9, pos: 'QB',
//   rank: 0-3 (Common, Rare, Epic, Legend), size (height in px), variant: 'auto' | 'card' | 'square' | 'small' }
export function jerseySvg(o = {}) {
  NEED = new Set()
  try {
    const svg = jerseySvg0(o)
    const defs = layerDefs()
    if (!defs) return svg
    const at = svg.indexOf('>') + 1
    return svg.slice(0, at) + defs + svg.slice(at)
  } finally { NEED = null }
}
function jerseySvg0({ league = 'nfl', team = '', colors, number = '', pos = '', rank = 0, size = 240, variant = 'auto', place } = {}) {
  const u = 'j' + hid(league, team, colors, number, pos, rank, size, variant, place) + '_'
  // the cut: a slim tank for basketball, a club shirt for football clubs and nations, else a football jersey
  const tank = cutOf(league)
  const kit = { ...kitFor(league, team, colors) }
  // a baseball jersey is the road grey (owner 12-16: the city is what a road jersey carries): the city, number, piping
  // and undershirt in the team's colour, outlined in its second colour where that reads on grey, else in white
  if (tank === 'ball') {
    const pri = lum(kit.body) > 0.6 ? kit.collar : kit.body, sec = pri === kit.body ? kit.collar : kit.body
    kit.sleeve = ['none']   // (its braid is drawn with the placket: two fine lines at the sleeve's end)
    kit.body = '#b9bcc1'; kit.num = pri; kit.collar = pri
    kit.line = dist(sec, pri) > 60 && dist(sec, kit.body) > 90 && lum(sec) < 0.5 ? sec : '#ffffff'
    kit.line2 = null; kit.pat = null
  }
  // the city, school or club town on the chest (data/jersey-index.json's third field, or given)
  const place0 = place ?? colors?.[2] ?? ''
  kit.place = place0 ? PLACE_AS[league + '.' + team] ?? place0 : ''
  if (league === 'soc' || league === 'nat') kit.face = 'soc'
  if (league === 'soc' && SOC_KITS[team]) kit.pat = SOC_KITS[team]
  // the team's badge in the card's corner (lib/teamBadge.js), where the team has colours to draw it in
  if (team && (colors?.[0] || (league === 'nfl' && NFL_KITS[team]) || (league === 'nba' && NBA_LOOKS[team]))) kit.crest = () => badgeBody({ league, team, colors })
  const T = TIERS[Math.max(0, Math.min(3, rank | 0))]
  const w = Math.round(size * 276 / 200)
  const svg = (cls, vb, body) => `<svg class="${cls}" viewBox="${vb}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${body}</svg>`
  // the jersey on its own, no tile, for the screens that set it loose (simplified drawn 44px or under)
  // his team's badge with his jersey over it, where the website stands his photo in front of his team's logo
  // (in front of the badge the jersey is drawn at three quarters: its city shows from 130px up)
  if (variant === 'duo') kit.wordMin = 56
  if (variant === 'duo' && !SHIRT(tank)) return duo(league, team, colors, kit, number, tank === 'tank', u, size)
  // (the die-cut switches to its slot-card drawing at 60px or under by itself)
  // the 3D jersey set loose: the sewn number, the bigger one at 60px or under, the flat drawing as a name tag
  if (variant === 'bare' && has3d()) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">` +
    `<style>.${u}T{display:none}@media (max-width:24px),(max-height:24px){.${u}D{display:none}.${u}T{display:inline}}</style>` +
    `<g class="${u}D">${jersey3d(kit, number, tank, u + 'd', 'both')}</g>` +
    `<g class="${u}T">${SHIRT(tank) ? jersey(kit, number, tank, u + 'x', { small: true, flat: true }) : dieCutJersey(kit, number, tank === 'tank', u + 't', true)}</g></svg>`
  if (variant === 'bare' && !SHIRT(tank)) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">${dieCutBoth(kit, number, tank === 'tank', u)}</svg>`
  if (variant === 'bare') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">` +
    '<style>.xs{display:none}@media (max-width:44px){.fu{display:none}.xs{display:inline}}</style>' +
    `<g class="fu">${jersey(kit, number, tank, u + 'f')}</g><g class="xs">${jersey(kit, number, tank, u + 'x', { small: true })}</g></svg>`
  if (variant === 'small') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">${cardSmall(kit, number, tank, u, size <= 44)}</svg>`
  if (variant === 'card') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 276 200" width="${w}" height="${size}">${card(kit, team, number, pos, tank, T, u)}</svg>`
  if (variant === 'square') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">${cardSquare(kit, team, number, pos, tank, T, u)}</svg>`
  // (no size of its own: the slot's box is its viewport, so the media queries above see the slot)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">${STYLE}` +
    svg('big', '0 0 276 200', card(kit, team, number, pos, tank, T, u + 'w')) +
    svg('sq', '0 0 200 200', cardSquare(kit, team, number, pos, tank, T, u + 'q')) +
    svg('sm', '0 0 200 200', cardSmall(kit, number, tank, u + 's', false)) +
    svg('xs', '0 0 200 200', cardSmall(kit, number, tank, u + 'x', true)) +
    (has3d() ? svg('xxs', '0 0 200 200', cardSmall(kit, number, tank, u + 'z', true, true)) : '') + '</svg>'
}

export const svgUri = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

// ── The drawn figures' jerseys (owner 12-01: "make the jerseys on the player models closer to the new jersey assets")
// The build figures and the sim screens' figures wear the cards' kit: the same colours (kitFor) and the same lettering,
// the city over the number laid out exactly as the 3D card lays it, then scaled onto the figure's chest. The caller
// gives where its jersey's neck point is (cx, neckY: the bottom of the V / the front of the crew neck) and how wide
// its chest is, in its own drawing units. FIG_REF: the same points on the cards' 200-unit drawings.
// a team whose place reads wrong on a chest: the Clippers' is "LA", the Lakers' "Los Angeles" (owner 12-01: "clippers should use LAC")
const PLACE_AS = { 'nba.LAC': 'LAC', 'nba.OKC': 'OKC' }   // (owner 12-02: a city too long for the chest goes by its letters)
const FIG_REF = { tee: { neck: 48, w: 102 }, tank: { neck: 48, neckR: 40.5, w: 92 }, soc: { neck: 28, w: 104 }, ball: { neck: 46, w: 104 } }
export const cutOf = league => (league === 'mlb' ? 'ball' : league === 'nba' || league === 'cbb' ? 'tank' : league === 'soc' || league === 'nat' ? 'soc' : 'tee')
export function figureKit(league, team, colors, place = '') {
  const kit = { ...kitFor(league, team, colors) }
  kit.place = place ? PLACE_AS[league + '.' + team] ?? place : ''
  if (league === 'soc' || league === 'nat') kit.face = 'soc'
  if (league === 'soc' && SOC_KITS[team]) kit.pat = SOC_KITS[team]
  if (league === 'mlb') kit.sleeve = ['stripes', kit.collar]
  return kit
}
export function figureMarks({ league = 'nfl', team = '', colors, number = '', place = '', cx, neckY, chestW, id = 'fm', city = true, bold = 0 }) {   // bold: the card's number weight is 2.2 (the 3D QB asks for it)
  const cut = cutOf(league)
  const kit = figureKit(league, team, colors, city ? place : '')
  const n = String(number ?? '').slice(0, 2)
  const u = id + (++seq).toString(36) + '_'
  const trim = kit.line ?? (contrast(kit.collar, kit.body) > 1.4 ? kit.collar : null)
  const numLine = kit.pat ? (lum(kit.num) > 0.5 ? '#111111' : '#ffffff') : trim && dist(trim, kit.num) > 40 ? trim : shade(kit.body, 0.5)
  let marks = ''
  if (cut === 'tank') {
    const round = (kit.tank?.neck ?? kit.neck) === 'round'
    const p = kit.place ? chestPlace(kit.place) : ''
    const wy = round ? 69 : 75, ny = p ? wy + 41 : 100
    // (cleaner than the card's at the figure's size, owner 12-01 "kinda looks cartoonish": thin outlines, no second ring)
    if (p) marks += archWord('mono', p, 100, wy, 22, 80, 100, { fill: kit.num, line: numLine, lw: 2.2, track: 7, sx: 1.12 })
    if (n) marks += word('mono', n, 100, ny, p ? 41 : 46, 70, { fill: kit.num, line: numLine, lw: 2.4, track: 5, stretch: 1.2, id: u + 'n' })
  } else {
    const S = CUTS[cut], [nx, ny, nh, nw] = S.num3 ?? S.num
    const wl = kit.place && CHEST3[cut] ? CHEST3[cut][5] : 0
    // (cleaner than the card's at the figure's size, owner 12-01 "kinda looks cartoonish": thin outline, no extra weight)
    if (wl) marks += chestWord(kit.place, CHEST3[cut][0], CHEST3[cut][1], CHEST3[cut][2], CHEST3[cut][3], { arc: CHEST3[cut][4], fill: kit.num, line: kit.pat || kit.face === 'soc' ? (lum(kit.num) > 0.5 ? '#111111' : '#ffffff') : null, lw: kit.face === 'soc' ? 1.4 : 0.9, stem: 1.7, min: 0 })
    if (n) marks += word(kit.face ?? 'num', n, nx, ny + 1 + wl, nh * (wl ? 0.98 : 1.06), nw * 1.04,
      { fill: kit.num, bold, line: numLine, lw: kit.face === 'soc' ? 6 : kit.pat ? 3 : 2.2, track: -4, id: u + 'n' })   // (the digits closer than the card's, owner 12-01: "jersey nums too far apart")
  }
  const R = FIG_REF[cut], neck = cut === 'tank' && (kit.tank?.neck ?? kit.neck) === 'round' ? R.neckR : R.neck
  const s = chestW / R.w
  return { kit, svg: marks ? `<g transform="translate(${f1(cx - 100 * s)} ${f1(neckY - neck * s)}) scale(${s.toFixed(4)})">${marks}</g>` : '' }
}
