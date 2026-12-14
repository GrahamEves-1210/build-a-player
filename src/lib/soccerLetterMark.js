// Soccer's letter marks: a club's code as its mark, the football marks' format (lib/letterMark.js, STYLE.md) with one
// difference for the sport (owner, 12-13: "same process, slight difference"): the letters stand upright, as a club
// crest does, and the bar under the word is broken once at its centre, like the halfway line. Everything else is the
// family's: our own block letters, the club's colour, a white keyline and a dark edge round the whole word, the bar in
// the club's second colour. Nations keep their flags (lib/flagArt.js). No crest, symbol or wordmark of any club.
//   soccerMarkSvg(code, colors)   colors: the club's [home, second] (data/jersey-index.json teams.soc); null without
// Written to public/logos/letters/soccer/<CODE>.svg by scripts/logos/build-soccer.mjs.
import { glyph, pathOf, move, SIZE } from './letterMark.js'
import { lum, contrast, dist, norm } from './artColor.js'

const r1 = v => Math.round(v * 10) / 10
const inner = (c, s) => Math.max(0, c - 0.586 * s)
// the glyphs the football codes never needed: Z, and the digits in three Bundesliga codes (04, 05)
const EXTRA = {
  Z: ({ w, h, s }) => { const d = s * 1.15
    return [[[0, 0], [w, 0], [w, s], [d, h - s], [w, h - s], [w, h], [0, h], [0, h - s], [w - d, s], [0, s]]] },
  0: ({ w, h, s, c }) => glyph('O', { w, h, s, c }),
  4: ({ w, h, s }) => { const x1 = w - s * 0.35, x0 = x1 - s, b0 = h * 0.58, b1 = b0 + s * 0.8
    return [[[0, 0], [s, 0], [s, b0], [x0, b0], [x0, 0], [x1, 0], [x1, b0], [w, b0], [w, b1], [x1, b1], [x1, h], [x0, h], [x0, b1], [0, b1]]] },
  5: ({ w, h, s, c }) => { const ci = inner(c, s), m0 = h * 0.42 - s / 2, m1 = m0 + s
    return [[[0, 0], [w, 0], [w, s], [s, s], [s, m0], [w - c, m0], [w, m0 + c], [w, h - c], [w - c, h], [0, h], [0, h - s],
      [w - s - ci, h - s], [w - s, h - s - ci], [w - s, m1 + ci], [w - s - ci, m1], [0, m1]]] },
}
const glyphOf = (ch, o) => (EXTRA[ch] ?? (() => glyph(ch, o)))(o)
const WIDE = { M: 1.4, W: 1.4, X: 1.1, I: 0.6, L: 0.9, E: 0.92, F: 0.9, J: 0.9, 0: 0.86, 4: 1.04 }
const MAXW = 430   // a wider code (an M in it) is condensed to this, letter widths only: weight and corners stay the family's

function word(code) {
  const o = SIZE[3]
  const ws = [...code].map(ch => Math.round(o.w * (WIDE[ch] ?? 1)))
  const room = MAXW - o.gap * (code.length - 1), sum = ws.reduce((a, b) => a + b, 0)
  const k = sum > room ? room / sum : 1
  let x = 0
  const letters = [...code].map((ch, i) => {
    const w = Math.round(ws[i] * k), L = { ch, x, w, contours: move(glyphOf(ch, { ...o, w }), x) }
    x += w + o.gap
    return L
  })
  return { d: letters.map(l => pathOf(l.contours)).join(''), width: x - o.gap, height: o.h, letters, o }
}
// the half-closed insides take the keyline, as in the football marks (no dark square in a C)
function bays(l, { h, s, c: W_C }) {
  const { w, x } = l, m0 = (h - s) / 2, m1 = (h + s) / 2, b1 = h * 0.56 + s * 0.8
  const R = (x0, y0, x1, y1) => [[x + x0, y0], [x + x1, y0], [x + x1, y1], [x + x0, y1]]
  switch (l.ch) {
    case 'C': case 'G': return [R(s, s, w, h - s)]
    case 'S': return [R(s, s, w, m0), R(0, m1, w - s, h - s)]
    case 'E': return [R(s, s, w, m0), R(s, m1, w, h - s)]
    case 'F': return [R(s, s, w, m0)]
    case 'A': return [R(s, b1, w - s, h)]
    case 'H': return [R(s, 0, w - s, m0), R(s, m1, w - s, h)]
    case 'U': return [R(s, 0, w - s, h - s)]
    case '5': { const a = h * 0.42 - s / 2; return [R(s, s, w, a), R(0, a + s, w - s, h - s)] }
    // (the R's outside notch between bowl and leg, so its right side runs straight down)
    case 'R': { const m = h * 0.58, c = W_C; return [[[x + w, m - c], [x + w - c, m], [x + w, h]]] }
    case '4': return [R(s, 0, w - s * 1.35, h * 0.58)]
    default: return []
  }
}

// The pockets: any space inside the word, row by row between its first and last letter (under a T's or F's arm, beside
// an L's foot, between two letters), takes the keyline, so the word sits on one clean white outline with no dark notch
// inside it (the owner would read those as broken letters). The fill is drawn under the letters, so where a row's
// edge runs into a letter it never shows; the letters' own counters keep the keyline, as in the football marks.
const STEP = 2, NOTCH = { span: 60, depth: 40 }
function spans(polys, y) {
  const out = []
  for (const c of polys) {
    const xs = []
    for (let i = 0; i < c.length; i++) { const [ax, ay] = c[i], [bx, by] = c[(i + 1) % c.length]
      if ((ay <= y) !== (by <= y)) xs.push(ax + (y - ay) * (bx - ax) / (by - ay)) }
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]])
  }
  out.sort((a, b) => a[0] - b[0])
  const m = []
  for (const sp of out) { const l = m[m.length - 1]; if (l && sp[0] <= l[1]) l[1] = Math.max(l[1], sp[1]); else m.push([...sp]) }
  return m
}
function pockets(polys, h) {
  const out = []
  for (let y = 0; y < h; y += STEP) {
    const a = spans(polys, y + 0.01), b = spans(polys, Math.min(h, y + STEP) - 0.01)
    if (a.length < 2 && b.length < 2) continue
    // the row's inside: from the first letter's right edge to the last letter's left edge, at both ends of the step
    const ends = [a, b].filter(r => r.length >= 2)
    const x0 = Math.min(...ends.map(r => r[0][1])), x1 = Math.max(...ends.map(r => r[r.length - 1][0]))
    if (x1 > x0) out.push([[x0 - 1, y], [x1 + 1, y], [x1 + 1, y + STEP], [x0 - 1, y + STEP]])
  }
  // and the shallow notches in the word's two outside edges (beside an E's short middle arm, an S's spine, an R's leg):
  // a row whose edge sits in from rows both above and below it (within NOTCH.span) is filled out to the nearer of them,
  // up to NOTCH.depth deep. Chamfers, the underside of an end T's arm and a V's slope stay as drawn.
  const L = [], R = []
  for (let y = 0; y < h; y += STEP) { const a = spans(polys, y + STEP / 2); L.push(a.length ? a[0][0] : Infinity); R.push(a.length ? a[a.length - 1][1] : -Infinity) }
  const k = Math.round(NOTCH.span / STEP)
  for (let i = 0; i < L.length; i++) {
    const up = L.slice(Math.max(0, i - k), i), dn = L.slice(i + 1, i + 1 + k)
    const l = up.length && dn.length ? Math.max(Math.min(...up), Math.min(...dn)) : L[i]
    if (l < L[i] - 0.5 && L[i] - l <= NOTCH.depth) out.push([[l, i * STEP], [L[i] + 2, i * STEP], [L[i] + 2, (i + 1) * STEP], [l, (i + 1) * STEP]])
    const ru = R.slice(Math.max(0, i - k), i), rd = R.slice(i + 1, i + 1 + k)
    const r = ru.length && rd.length ? Math.min(Math.max(...ru), Math.max(...rd)) : R[i]
    if (r > R[i] + 0.5 && r - R[i] <= NOTCH.depth) out.push([[R[i] - 2, i * STEP], [r, i * STEP], [r, (i + 1) * STEP], [R[i] - 2, (i + 1) * STEP]])
  }
  out.sort((p, q) => p[0][1] - q[0][1] || p[0][0] - q[0][0])
  // runs of rows with the same ends become one shape
  const merged = []
  for (const r of out) { const l = merged.find(m => Math.abs(m[0][0] - r[0][0]) < 0.5 && Math.abs(m[1][0] - r[1][0]) < 0.5 && Math.abs(m[2][1] - r[0][1]) < 0.01)
    if (l) { l[2][1] = r[2][1]; l[3][1] = r[3][1] } else merged.push(r.map(p => [...p])) }
  return merged
}

// ── Colour: from the club's two kit colours ──
// letters: the home colour, or the second where the home shirt is white; the bar: the other colour (white gives way to
// the letters' own). A pale letter colour (yellow, sky blue) can't hold the white keyline: the keyline goes dark there.
// FIX: a club whose kit colours don't give a good mark: [letters, bar, keyline?]
const INK = '#0B0D10'
const FIX = {
  JUV: ['#16181B', '#9AA0A6'], UDI: ['#16181B', '#9AA0A6'], SVE: ['#16181B', '#9AA0A6'], LSK: ['#16181B', '#9AA0A6'], ANG: ['#16181B', '#9AA0A6'],
  FUL: ['#16181B', '#9AA0A6'], VAL: ['#16181B', '#F18A00'], NEW: ['#16181B', '#9AA0A6'],
}
const pale = c => contrast(c, '#FFFFFF') < 2.1
export function soccerColors(code, colors) {
  if (FIX[code]) return FIX[code]
  if (!colors?.[0]) return null
  const a = norm(colors[0]).toUpperCase(), b = norm(colors[1] ?? '#FFFFFF').toUpperCase()
  let fill = a, pop = b
  if (lum(a) > 0.8 && lum(b) <= 0.8) { fill = b; pop = a }
  if (lum(pop) > 0.8 || dist(pop, fill) < 60) pop = fill
  if (pop === '#000000') pop = INK
  // (a dark keyline: the second colour when it's a dark one, and the bar takes the letters' colour so it shows)
  return pale(fill) ? [fill, fill, lum(pop) < 0.12 ? pop : INK] : [fill, pop]
}

const KEY = 16, EDGE = 8
const BAR = { gap: 30, h: 18, slit: 16 }
const MADE = new Map()
export function soccerMarkSvg(code, colors) {
  code = String(code ?? '').toUpperCase()
  if (!/^[A-Z0-9]{2,4}$/.test(code)) return null
  const col = soccerColors(code, colors)
  if (!col) return null
  const key = code + col.join('')
  if (MADE.has(key)) return MADE.get(key)
  const [fill, pop, keyline = '#FFFFFF'] = col
  const W = word(code)
  const shapes = [...W.letters.map(l => l.contours[0]), ...W.letters.flatMap(l => bays(l, W.o))]
  const outer = pathOf([...shapes, ...pockets(shapes, W.height)])
  const y0 = W.height + BAR.gap, y1 = y0 + BAR.h, xc = W.width / 2
  const bar = pathOf([[[0, y0], [xc - BAR.slit / 2, y0], [xc - BAR.slit / 2, y1], [0, y1]], [[xc + BAR.slit / 2, y0], [W.width, y0], [W.width, y1], [xc + BAR.slit / 2, y1]]])
  const sil = outer + pathOf([[[0, y0], [W.width, y0], [W.width, y1], [0, y1]]])
  const T = `translate(${r1(256 - W.width / 2)} ${r1(256 - y1 / 2)})`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${T}">` +
    `<path d="${sil}" fill="${INK}" stroke="${INK}" stroke-width="${(KEY + EDGE) * 2}" stroke-linejoin="miter" stroke-miterlimit="2"/>` +
    `<path d="${sil}" fill="${keyline}" stroke="${keyline}" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="2"/>` +
    `<path d="${W.d}" fill="${fill}" fill-rule="evenodd"/><path d="${bar}" fill="${pop}"/></g></svg>`
  MADE.set(key, svg)
  return svg
}
