// CIN: a tiger's flank. Black stripes break into the orange from the top edge and the bottom edge in turn, each one a
// wedge narrowing to a point, all on one steep line. Orange letters, black edge and stripes.
//   node scripts/logos/marks/CIN.mjs   → public/logos/letters/CIN.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const ORANGE = '#FB4F14', BLACK = '#000000'
const wd = word('CIN', { widths: { 0: 146, 1: 68, 2: 140 }, gap: 14 })
const H = wd.height
const letters = wd.letters.flatMap(l => l.contours)

// a stripe: a wedge `base` wide where it enters at the edge, running in `len` deep and narrowing to a point. They
// all lie on one steep line: from the top a stripe runs down and back, from the bottom up and forward.
const OVER = 24, LEAN = 0.5   // starts outside the letters, so the edge is cut clean
const top = (x, len, base = 32) => [[x - base / 2 + OVER * LEAN, -OVER], [x + base / 2 + OVER * LEAN, -OVER], [x - LEAN * len, len]]
const bottom = (x, len, base = 32) => [[x + base / 2 - OVER * LEAN, H + OVER], [x - base / 2 - OVER * LEAN, H + OVER], [x + LEAN * len, H - len]]
const stripes = [
  top(88, 80), bottom(36, 92), bottom(-30, 156),   // C: one through each bar, and a long one across the stem
  top(206, 104), bottom(182, 104),                 // I: a pair, turned about its middle
  top(382, 96), bottom(248, 88),                   // N: the same pair, one to each stem
]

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
const all = reach(wd.letters.map(l => l.contours[0])), xs = all.map(p => p[0]), ys = all.map(p => p[1])
const bb = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
const tx = r1(256 - (bb.x0 + bb.x1) / 2), ty = r1(256 - (bb.y0 + bb.y1) / 2)
const edge = { l: r1(tx + bb.x0), r: r1(tx + bb.x1), t: r1(ty + bb.y0), b: r1(ty + bb.y1) }
if (edge.l < 16 || edge.r > 496 || edge.t < 16 || edge.b > 496) throw new Error('CIN outside the 16-496 box ' + JSON.stringify(edge))
const GROUP = `<g transform="translate(${tx} ${ty}) translate(0 ${H}) skewX(-${SLANT}) translate(0 ${-H})">`
const KEYLINE = `stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"`

// the stripes are left out of the orange (not painted over it), so the black edge shows through them with no fringe
const d = pathOf(letters)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><clipPath id="cin"><path d="M-80 -40H480V280H-80Z${pathOf(stripes)}" clip-rule="evenodd"/></clipPath></defs>${GROUP}` +
  `<path d="${d}" fill="${BLACK}" fill-rule="evenodd" stroke="${BLACK}" ${KEYLINE}/>` +
  `<path d="${d}" fill="${ORANGE}" fill-rule="evenodd" clip-path="url(#cin)"/>` +
  `</g></svg>\n`
if (svg.length > 6000) throw new Error('CIN over 6 KB')
writeFileSync(new URL('../../../public/logos/letters/CIN.svg', import.meta.url), svg)
console.log('CIN.svg', svg.length, 'bytes', JSON.stringify(edge))
