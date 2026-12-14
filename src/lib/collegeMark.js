// The college letter marks: a school's code (its short in the College Football and college basketball tables, every
// school in data/jersey-index.json's cfb and cbb) as its mark, in the NFL letter marks' family (lib/letterMark.js,
// scripts/logos/STYLE.md): our block letters in the school's colour, a white keyline and a dark edge round the word.
// The college idea is the tackle-twill letter of a college jersey or letter jacket (owner, 12-14: "get a little more
// creative in how the football, college, soccer differ"): the letters stand upright, and each one is stitched on with
// an outline ring in the school's second colour, between the letter and the white keyline (inner rings too, round
// the counters). Under the word, in place of the pros' broken bar, twin sleeve stripes in the same second colour.
// Four-letter codes (most schools) get a smaller, slightly condensed size of their own so they fill the same width.
// Colours: letters in the first, ring and stripes in the second. A first colour too light to read (a bright gold)
// swaps with a dark second; a school with no usable second colour (white, near-white, or the same as the first) gets
// a dark ring, or a silver one where the letters are already near-black. A pale grey first colour is darkened.
// No logo, mascot or symbol of any school.
//   collegeMarkSvg(code, colors)   the SVG (viewBox 0 0 512 512), or null without a usable code and colour
// scripts/logos/build-college.mjs writes them to public/logos/letters/college/<CODE>.svg.
import { glyph, pathOf, move, SIZE } from './letterMark.js'

const r1 = v => Math.round(v * 10) / 10
const inner = (c, s) => Math.max(0, c - 0.586 * s)
// two letters the pro alphabet didn't need (Missouri, Gonzaga, Marquette, Duquesne, Quinnipiac): the same build
const EXTRA = {
  Q: ({ w, h, s, c }) => { const ci = inner(c, s)
    return [[[c, 0], [w - c, 0], [w, c], [w, h - s * 1.1], [w + s * 0.42, h], [c, h], [0, h - c], [0, c]],
      // (the counter an O's: a cut corner there pinched to a sliver once the twill ring ran round it)
      [[s + ci, s], [w - s - ci, s], [w - s, s + ci], [w - s, h - s - ci], [w - s - ci, h - s], [s + ci, h - s], [s, h - s - ci], [s, s + ci]]] },
  Z: ({ w, h, s }) => { const d = s * 1.3
    return [[[0, 0], [w, 0], [w, s], [d, h - s], [w, h - s], [w, h], [0, h], [0, h - s], [w - d, s], [0, s]]] },
}
const glyphOf = (ch, o) => { try { return glyph(ch, o) } catch { if (EXTRA[ch]) return EXTRA[ch](o); throw new Error(`no glyph for ${ch}`) } }

const WIDE = { M: 1.4, W: 1.4, X: 1.1, I: 0.6, L: 0.9, E: 0.92, F: 0.9, J: 0.9, Q: 1.04 }
// the family's sizes: two and three letters as the pros', four a size of their own (same weight to height)
const WIDE4 = { M: 1.26, W: 1.26 }   // (in a four-letter word, M and W a little narrower)
const SIZES = { ...SIZE, 4: { w: 100, h: 196, s: 38, c: 24, gap: 12 } }
const MAXW = 440   // the widest a word may run, ring included, before its letters condense (keyline and edge then still clear 512)
// the twill ring: a share of the stroke weight, so it holds its look at every size. The letters' strokes give up the
// ring's width on their inside, so with the ring the counters, slots and bays stay exactly as open as the pros' (no
// white slivers in an A or an H); the spacing opens by the rings, so neighbours never touch (each its own piece)
const RING = 0.15, AIR = 4

function word(code) {
  let o = { ...SIZES[Math.min(4, Math.max(2, code.length))] }
  const lay = k => {
    const ring = o.s * k * RING, gap = Math.max(o.gap * k, 2 * ring + AIR)
    let x = 0
    const letters = [...code].map(ch => {
      const w = Math.round(o.w * k * (WIDE4[ch] && code.length > 3 ? WIDE4[ch] : WIDE[ch] ?? 1))
      // (condensed, the strokes thin with the letters, so the N's and M's insides stay open)
      const L = { ch, x, w, contours: move(glyphOf(ch, { ...o, s: o.s * k * (1 - RING), c: o.c * k, w }), x) }
      x += w + gap
      return L
    })
    return { letters, width: x - gap, k, ring }
  }
  let W = lay(1)
  // (condensed: narrower letters, the same height)
  for (let i = 0; i < 4 && W.width + 2 * W.ring > MAXW + 0.5; i++) W = lay(W.k * MAXW / (W.width + 2 * W.ring))
  return { ...W, height: o.h, o: { ...o, s: o.s * W.k * (1 - RING) }, d: W.letters.map(l => pathOf(l.contours)).join('') }
}

// The keyline's shape: each letter's outline drawn tight round it (its convex hull, so the chamfered corners stay and
// every open side, under a T's arms, beside an F or an L, between a K's arms, inside an M's V, takes the keyline like
// the counters do), joined to its neighbour across the gap. All of it wound the same way round, so nothing that
// overlaps cancels into a dark hole. (The keyline stroke alone left dark slivers wherever an open side ran wider
// than the stroke: the owner, 12-14.)
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo = [], up = []
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
  for (const q of p.reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
  return lo.slice(0, -1).concat(up.slice(0, -1))   // (one direction for every piece)
}
// (square to the letter's box, except at the corners the letter itself cuts: those keep its chamfer)
const CUT = { A: 'ab', B: 'bd', C: 'abcd', D: 'bd', G: 'abcd', J: 'cd', O: 'abcd', P: 'b', Q: 'abc', R: 'b', S: 'abcd', U: 'cd' }
function silhouette(W) {
  const { h, c } = W.o, k = W.k ?? 1, cc = c * k
  const box = l => [['a', l.x, 0], ['b', l.x + l.w, 0], ['c', l.x, h], ['d', l.x + l.w, h]].filter(([q]) => !(CUT[l.ch] ?? '').includes(q)).map(([, x, y]) => [x, y])
  const parts = W.letters.map(l => hull([...l.contours.flat(), ...box(l)]))
  // (the gap filled full height: two chamfers side by side left a dark nick)
  W.letters.forEach((l, i) => { const n = W.letters[i + 1]; if (n) parts.push(hull([[l.x + l.w - cc, 0], [n.x + cc, 0], [n.x + cc, h], [l.x + l.w - cc, h]])) })
  return parts
}

// ── colour ──
const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c ?? '').trim()); return m ? '#' + m[1].toUpperCase() : null }
const lum = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(u => (u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
const onWhite = h => 1.05 / (lum(h) + 0.05)
const INK = '#0B0D10'
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const grey = h => { const v = rgb(h); return Math.max(...v) - Math.min(...v) < 24 }
// darker in steps until it reads on white at the given contrast
const shadeTo = (h, want) => { let v = rgb(h), out = h; for (let i = 0; i < 40 && onWhite(out) < want; i++) { v = v.map(u => Math.round(u * 0.95)); out = '#' + v.map(u => u.toString(16).padStart(2, '0')).join('').toUpperCase() } return out }
const nearWhite = h => Math.min(...rgb(h)) > 222
const dist = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
const SILVER = '#A2AAB2'
export function collegeColors(colors) {
  let fill = hex(colors?.[0]), pop = hex(colors?.[1])
  if (!fill) return null
  // a bright gold first colour with a dark second (Arizona State, Wichita State, Southern Miss): the dark one on the letters
  if (onWhite(fill) < 1.7 && pop && onWhite(pop) > 4) [fill, pop] = [pop, fill]
  // a pale grey first colour (Central Arkansas's grey on grey): the letters a darker grey of the same tone, to read
  if (onWhite(fill) < 3 && grey(fill)) fill = shadeTo(fill, 4.5)
  // the ring: the second colour, unless it would vanish on the keyline (white, near-white) or into the letters (the
  // same colour again); then a dark ring, or silver on letters already near-black
  if (!pop || nearWhite(pop) || dist(pop, fill) < 70) pop = lum(fill) < 0.025 ? SILVER : INK
  return { fill, pop, edge: INK }
}

// (a narrower keyline than the pros' 16: the ring already parts the letters from it)
const KEY = 12, EDGE = 8
// the twin sleeve stripes: under the word, as wide as the ringed letters, two thin stripes with keyline between
const STRIPES = { gap: 24, h: 13, between: 9 }
const MADE = new Map()
// codes that spell a school's whole name (and so read as its own wordmark) are drawn as a short score-bug code
// instead (owner 12-14: "is DUKE allowed with all 4 of those letters?")
const SHORT = { DUKE: 'DUK', ARMY: 'ARM', NAVY: 'NAV', IOWA: 'IOW', YALE: 'YAL', UTAH: 'UTA', OHIO: 'OHI', RICE: 'RIC', TROY: 'TRO', ELON: 'ELO', KENT: 'KEN', IONA: 'ION', PITT: 'PIT', PENN: 'PEN' }
export function collegeMarkSvg(code, colors) {
  const c0 = String(code ?? '').toUpperCase()
  const t = SHORT[c0] ?? c0
  const col = collegeColors(colors)
  if (!/^[A-Z]{2,5}$/.test(t) || !col) return null
  const key = t + col.fill + col.pop
  if (MADE.has(key)) return MADE.get(key)
  const W = word(t), R = W.ring
  // (Q's tail runs a little past its letter: centre on what is drawn)
  const right = Math.max(W.width, ...W.letters.map(l => l.ch === 'Q' ? l.x + l.w + W.o.s * 0.42 : 0))
  const x0 = -R, x1 = W.width + R, y0 = W.height + R + STRIPES.gap, y1 = y0 + STRIPES.h, y2 = y1 + STRIPES.between, y3 = y2 + STRIPES.h
  const seg = (a, b) => [[x0, a], [x1, a], [x1, b], [x0, b]]
  const stripes = pathOf([seg(y0, y1), seg(y2, y3)])
  // (the keyline under the stripes drawn from the letters' own width, so the plate runs straight down its sides)
  // (and from the baseline down, so the end letters' chamfered feet leave no notch beside the stripes)
  const sil = pathOf([...silhouette(W), hull([[0, W.height - W.o.c * W.k], [W.width, W.height - W.o.c * W.k], [W.width, y3], [0, y3]])])
  const T = `translate(${r1(256 - right / 2)} ${r1(256 - (y3 - R) / 2)})`
  const line = (w, c) => `stroke="${c}" stroke-width="${r1(w * 2)}" stroke-linejoin="miter" stroke-miterlimit="2"`
  // dark edge, white keyline (both outside the ring), the ring (the letters stroked, outside and round each counter),
  // the stripes, the letters
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${T}">` +
    `<path d="${sil}" fill="${col.edge}" ${line(KEY + EDGE + R, col.edge)}/>` +
    `<path d="${sil}" fill="#FFFFFF" ${line(KEY + R, '#FFFFFF')}/>` +
    `<path d="${W.d}" fill="${col.pop}" fill-rule="evenodd" ${line(R, col.pop)}/>` +
    `<path d="${stripes}" fill="${col.pop}"/><path d="${W.d}" fill="${col.fill}" fill-rule="evenodd"/></g></svg>`
  if (MADE.size > 600) MADE.delete(MADE.keys().next().value)
  MADE.set(key, svg)
  return svg
}
