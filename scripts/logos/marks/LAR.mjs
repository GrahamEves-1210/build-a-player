// LAR: the L's foot is driven on under the A and the R as one long ram with a chevron head: the charge. Sol yellow ram,
// white letters, royal edge.
//   node scripts/logos/marks/LAR.mjs   → public/logos/letters/LAR.svg
import { writeFileSync } from 'node:fs'
import { glyph, pathOf, move, place, SIZE, SLANT } from '../kit.mjs'

const ROYAL = '#003594', SOL = '#FFA300', WHITE = '#FFFFFF'
const { h, s, c } = SIZE[3]
const W = 126, GAP = 14, DROP = 16          // letter width, tracking, the air between the letters' feet and the ram
const H = h + DROP + s                      // the L stands this tall: cap height plus the ram under the baseline

// A and R at the family's cap height, standing in the L's corner
const ax = s + GAP, rx = ax + W + GAP, end = rx + W
const A = move(glyph('A', { w: W, h, s, c }), ax)
// the R's leg redrawn for this width: a full-weight stroke from the bowl to the baseline, meeting the stem at the bowl
const m = h * 0.58, LEG = 48
const R = move(glyph('R', { w: W, h, s, c }), rx)
R[0] = [[0, 0], [W - c, 0], [W, c], [W, m - c], [W - c, m], [W, h], [W - LEG, h], [W - LEG - c, m], [s, m], [s, h], [0, h]].map(([x, y]) => [x + rx, y])

// the L: its stem runs down past the baseline and its foot becomes the ram, out past the R to a 90-degree head
const y0 = h + DROP, head = end + 6
const L = [[[0, 0], [s, 0], [s, y0], [head, y0], [head + s / 2, y0 + s / 2], [head, H], [0, H]]]

// the impact: two chevron cuts behind the head (gaps: the royal shows through)
const chev = x => [[x, y0], [x + 16, y0], [x + 16 + s / 2, y0 + s / 2], [x + 16, H], [x, H], [x + s / 2, y0 + s / 2]]
const cuts = [chev(head - 64), chev(head - 118)]

// the keyline's shape: the three letters, plus the two slots too narrow to stay open at small sizes (between the A's
// legs, between the R's stem and leg), closed down to the ram
const b1 = A[0][5][1]
const plugs = [[[ax + s, b1], [ax + W - s, b1], [ax + W - s, y0], [ax + s, y0]], [[rx + s, m], [rx + W - LEG, h], [rx + W - LEG, y0], [rx + s, y0]]]
const outer = [L[0], A[0], R[0]]
const TAN = Math.tan(SLANT * Math.PI / 180), KEY = 14
function bbox(cs) {
  let x0 = 1e9, x1 = -1e9, t = 1e9, b = -1e9
  for (const p of cs.flat()) { const x = p[0] + (H - p[1]) * TAN; x0 = Math.min(x0, x); x1 = Math.max(x1, x); t = Math.min(t, p[1]); b = Math.max(b, p[1]) }
  return { x0, x1, y0: t, y1: b }
}
const bb = bbox(outer)
// centre what is drawn (not the bare word box) on the canvas
const P = place(0, H, { cx: 256 - (bb.x0 + bb.x1) / 2 + (H * TAN) / 2, cy: 256 - (bb.y0 + bb.y1) / 2 + H / 2 })
const edge = { l: P.tx + bb.x0 - KEY, r: P.tx + bb.x1 + KEY * 1.5, t: P.ty + bb.y0 - KEY, b: P.ty + bb.y1 + KEY }
if (edge.l < 16 || edge.r > 496 || edge.t < 16 || edge.b > 496) throw new Error('LAR outside the 16-496 box ' + JSON.stringify(edge))

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${P.transform}">` +
  `<path d="${pathOf([...outer, ...plugs])}" fill="${ROYAL}" stroke="${ROYAL}" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${pathOf([...A, ...R])}" fill="${WHITE}" fill-rule="evenodd"/>` +
  `<path d="${pathOf(L)}" fill="${SOL}"/>` +
  `<path d="${pathOf(cuts)}" fill="${ROYAL}"/>` +
  `</g></svg>\n`
if (svg.length > 6000) throw new Error('LAR over 6 KB')
writeFileSync(new URL('../../../public/logos/letters/LAR.svg', import.meta.url), svg)
console.log('LAR.svg', svg.length, 'bytes', JSON.stringify(edge))
