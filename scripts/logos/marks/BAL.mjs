// BAL: the B's three bars run back past its stem and lift into three feathers, the highest on top: a raven's wing
// swept back at full stretch. White letters, gold wing, purple edge.
//   node scripts/logos/marks/BAL.mjs   → public/logos/letters/BAL.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const PURPLE = '#241773', GOLD = '#9E7C0C', WHITE = '#FFFFFF'
const wd = word('BAL', { widths: { 0: 118, 1: 118, 2: 82 }, gap: 10 })
const H = wd.height, S = wd.o.s
const letters = wd.letters.flatMap(l => l.contours)

// the wing: one feather behind each of the B's bars (top, waist, foot). Each leaves the stem at the bar's height, a
// touch heavier than the bar so the purple edge closes solid between them, rises back at 45 degrees for its run, and
// ends level on top in a point that trails behind. [where it leaves the stem, run]
const T = S + 4
const FEATHERS = [[0, 64], [(H - T) / 2, 34], [H - T, 4]]
const LAP = 3   // tucked under the stem so no seam shows
const feathers = FEATHERS.map(([y, r]) => [[LAP, y], [0, y], [-r, y - r], [-r - T, y - r], [0, y + T], [LAP, y + T]])
// the B and its wing as one outline, for the edge: up the stem from the foot, out and back round each feather
const B = wd.letters[0].contours[0]
const winged = [...B.slice(0, -1), ...[...FEATHERS].reverse().flatMap(([y, r]) => [[0, y + T], [-r - T, y - r], [-r, y - r], ...(y ? [[0, y]] : [])])]
const outer = [winged, wd.letters[1].contours[0], wd.letters[2].contours[0]]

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
const all = reach(outer), xs = all.map(p => p[0]), ys = all.map(p => p[1])
const bb = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
const tx = r1(256 - (bb.x0 + bb.x1) / 2), ty = r1(256 - (bb.y0 + bb.y1) / 2)
const edge = { l: r1(tx + bb.x0), r: r1(tx + bb.x1), t: r1(ty + bb.y0), b: r1(ty + bb.y1) }
if (edge.l < 16 || edge.r > 496 || edge.t < 16 || edge.b > 496) throw new Error('BAL outside the 16-496 box ' + JSON.stringify(edge))
const GROUP = `<g transform="translate(${tx} ${ty}) translate(0 ${H}) skewX(-${SLANT}) translate(0 ${-H})">`
const KEYLINE = `stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"`

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${GROUP}` +
  `<path d="${pathOf(outer)}" fill="${PURPLE}" stroke="${PURPLE}" ${KEYLINE}/>` +
  `<path d="${pathOf(feathers)}" fill="${GOLD}"/>` +
  `<path d="${pathOf(letters)}" fill="${WHITE}" fill-rule="evenodd"/>` +
  `</g></svg>\n`
if (svg.length > 6000) throw new Error('BAL over 6 KB')
writeFileSync(new URL('../../../public/logos/letters/BAL.svg', import.meta.url), svg)
console.log('BAL.svg', svg.length, 'bytes', JSON.stringify(edge))
