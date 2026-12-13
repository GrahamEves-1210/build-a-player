// CLE: the team with no logo, only a helmet stripe. The E's middle arm is that stripe, brown-white-brown, and it runs
// straight back through the L and the C on the same line. Orange letters, brown edge.
//   node scripts/logos/marks/CLE.mjs   → public/logos/letters/CLE.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const ORANGE = '#FF3C00', BROWN = '#311D00', WHITE = '#FFFFFF'
const wd = word('CLE', { widths: { 0: 144, 1: 100, 2: 118 }, gap: 14 })
const H = wd.height, S = wd.o.s, Wd = wd.width
const [C, L, E] = wd.letters.map(l => l.contours)

// the E's middle arm runs the letter's full width, so the stripe ends flush with the other two arms
const ex = wd.letters[2].x, ew = wd.letters[2].w
E[0] = E[0].map(([x, y]) => (y > S && y < H - S && x > ex + S ? [ex + ew, y] : [x, y]))
const letters = [...C, ...L, ...E]

// the stripe: the middle arm's own band (same height, same weight), brown either side of white
const r1 = v => Math.round(v * 10) / 10
const Y0 = (H - S) / 2, EDGE = 12
const band = (y, t) => `M-40 ${r1(y)}H${Wd + 40}V${r1(y + t)}H-40Z`

// centre the slanted mark and check the box, mitred corners of the edge included
const TAN = Math.tan(SLANT * Math.PI / 180), KEY = 14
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
if (edge.l < 16 || edge.r > 496 || edge.t < 16 || edge.b > 496) throw new Error('CLE outside the 16-496 box ' + JSON.stringify(edge))
const GROUP = `<g transform="translate(${tx} ${ty}) translate(0 ${H}) skewX(-${SLANT}) translate(0 ${-H})">`
const KEYLINE = `stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"`

// the orange stops short of the band (so the brown edge shows as the stripe's two brown lines); the white is laid in it
const d = pathOf(letters)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>` +
  `<clipPath id="cle-o"><path d="${band(-40, Y0 + 40)}${band(Y0 + S, H)}"/></clipPath><clipPath id="cle-w"><path d="${band(Y0 + EDGE, S - EDGE * 2)}"/></clipPath></defs>${GROUP}` +
  `<path d="${d}" fill="${BROWN}" fill-rule="evenodd" stroke="${BROWN}" ${KEYLINE}/>` +
  `<path d="${d}" fill="${ORANGE}" fill-rule="evenodd" clip-path="url(#cle-o)"/>` +
  `<path d="${d}" fill="${WHITE}" fill-rule="evenodd" clip-path="url(#cle-w)"/>` +
  `</g></svg>\n`
if (svg.length > 6000) throw new Error('CLE over 6 KB')
writeFileSync(new URL('../../../public/logos/letters/CLE.svg', import.meta.url), svg)
console.log('CLE.svg', svg.length, 'bytes', JSON.stringify(edge))
