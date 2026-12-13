// PIT: the Steel Curtain. One steel rail runs across the top and the P, the I and the T hang from it, their top strokes
// rolled into that single bar. Gold letters, steel-white rail, black edge.
//   node scripts/logos/marks/PIT.mjs   → public/logos/letters/PIT.svg
import { writeFileSync } from 'node:fs'
import { glyph, pathOf, SIZE, SLANT } from '../kit.mjs'

const GOLD = '#FFB612', BLACK = '#101820', WHITE = '#FFFFFF'
const { h: H, s: S, c: C } = SIZE[3]
const PW = 146, BOWL = 0.62, foot = S * 0.78   // the P's bowl a touch deeper than the kit's (0.6), to keep its counter open; the kit's slab foot
const m = H * BOWL
const ix0 = PW + 46, ix1 = ix0 + S, FOOT = 20  // the I's stem, and how far its foot stands out each side
const tx0 = ix1 + 46, tx1 = tx0 + S            // the T's stem
const END = tx1 + 40                           // the rail past the T's stem: the T's own arm

// one outline from `y` down: along the rail, then down and round each letter in turn (T, I, P)
const hang = y => [[0, y], [END, y], [END, S], [tx1, S], [tx1, H], [tx0, H], [tx0, S],
  [ix1, S], [ix1, H - foot], [ix1 + FOOT, H - foot], [ix1 + FOOT, H], [ix0 - FOOT, H], [ix0 - FOOT, H - foot], [ix0, H - foot], [ix0, S],
  [PW, S], [PW, m - C], [PW - C, m], [S, m], [S, H], [0, H]]
const counter = glyph('P', { w: PW, h: m / 0.6, s: S, c: C })[1]
const span = hang(0), rail = [[0, 0], [END, 0], [END, S], [0, S]]

// centre the slanted mark and check the box, mitred corners of the edge included
const TAN = Math.tan(SLANT * Math.PI / 180), KEY = 14, r1 = v => Math.round(v * 10) / 10
const sk = ([x, y]) => [x + (H - y) * TAN, y]
function reach(contours) {   // every point the stroked edge can get to
  const out = []
  for (const c of contours) { const p = c.map(sk), n = p.length
    for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], d = p[(i + 1) % n]
      const u = v => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l] }
      const e1 = u([b[0] - a[0], b[1] - a[1]]), e2 = u([d[0] - b[0], d[1] - b[1]]), n1 = [e1[1], -e1[0]], n2 = [e2[1], -e2[0]]
      const k = 1 + n1[0] * n2[0] + n1[1] * n2[1], mx = (n1[0] + n2[0]) / k, my = (n1[1] + n2[1]) / k
      const ends = Math.hypot(mx, my) <= 4 ? [[mx, my]] : [n1, n2]
      for (const [vx, vy] of ends) for (const sgn of [1, -1]) out.push([b[0] + sgn * vx * KEY, b[1] + sgn * vy * KEY]) } }
  return out
}
const all = reach([span]), xs = all.map(p => p[0]), ys = all.map(p => p[1])
const bb = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
const tx = r1(256 - (bb.x0 + bb.x1) / 2), ty = r1(256 - (bb.y0 + bb.y1) / 2)
const edge = { l: r1(tx + bb.x0), r: r1(tx + bb.x1), t: r1(ty + bb.y0), b: r1(ty + bb.y1) }
if (edge.l < 16 || edge.r > 496 || edge.t < 16 || edge.b > 496) throw new Error('PIT outside the 16-496 box ' + JSON.stringify(edge))
const GROUP = `<g transform="translate(${tx} ${ty}) translate(0 ${H}) skewX(-${SLANT}) translate(0 ${-H})">`
const KEYLINE = `stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"`

// the gold starts just under the rail (a 3-unit lap), so no gold shows round the white
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${GROUP}` +
  `<path d="${pathOf([span, counter])}" fill="${BLACK}" fill-rule="evenodd" stroke="${BLACK}" ${KEYLINE}/>` +
  `<path d="${pathOf([hang(S - 3), counter])}" fill="${GOLD}" fill-rule="evenodd"/>` +
  `<path d="${pathOf([rail])}" fill="${WHITE}"/>` +
  `</g></svg>\n`
if (svg.length > 6000) throw new Error('PIT over 6 KB')
writeFileSync(new URL('../../../public/logos/letters/PIT.svg', import.meta.url), svg)
console.log('PIT.svg', svg.length, 'bytes', JSON.stringify(edge))
