// CHI: a bear's claw rake. Three parallel gashes torn across the word, each entering wide and trailing off thin,
// the navy under the orange showing through. The lines are placed so every cut crosses a stem cleanly: none touches the H's bar,
// the I's slabs or the C's arms, and every piece left between cuts keeps 30 units or more.
//   node scripts/logos/marks/CHI.mjs  → public/logos/letters/CHI.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const ORANGE = '#C83803', NAVY = '#0B162A', KEY = 26
const r1 = v => Math.round(v * 10) / 10
// How far the keyline reaches: each corner's miter point (a bevel past the miter limit of 4), then the slant.
// The mark is centred on that, and has to sit inside the 16-496 box.
const TAN = Math.tan(SLANT * Math.PI / 180)
function seat(contours, H) {
  const out = [], unit = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l] }
  for (const p of contours) p.forEach((v, i) => {
    const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]
    const u = unit(v[0] - a[0], v[1] - a[1]), w = unit(b[0] - v[0], b[1] - v[1])
    const n1 = [u[1], -u[0]], n2 = [w[1], -w[0]], dot = n1[0] * n2[0] + n1[1] * n2[1]
    for (const k of [KEY / 2, -KEY / 2]) {
      if (Math.sqrt(2 / (1 + dot)) <= 4) out.push([v[0] + k * (n1[0] + n2[0]) / (1 + dot), v[1] + k * (n1[1] + n2[1]) / (1 + dot)])
      else out.push([v[0] + k * n1[0], v[1] + k * n1[1]], [v[0] + k * n2[0], v[1] + k * n2[1]])
    }
  })
  const xs = out.map(([x, y]) => x + (H - y) * TAN), ys = out.map(p => p[1])
  const tx = r1(256 - (Math.min(...xs) + Math.max(...xs)) / 2), ty = r1(256 - (Math.min(...ys) + Math.max(...ys)) / 2)
  const box = [tx + Math.min(...xs), ty + Math.min(...ys), tx + Math.max(...xs), ty + Math.max(...ys)].map(r1)
  if (box[0] < 16 || box[1] < 16 || box[2] > 496 || box[3] > 496) throw new Error('outside the 16-496 box: ' + box)
  return { box, transform: `translate(${tx} ${ty}) translate(0 ${H}) skewX(-${SLANT}) translate(0 ${-H})` }
}

// Wider letters than the kit's default: the C's and the H's inner channels and the slits beside the I's stem keep
// 16 or more of clear space inside the keyline. The C-H gap is closed by the keyline, the H-I gap stays open.
const W = word('CHI', { widths: { 0: 138, 1: 138, 2: 104 }, gap: 15 })
const H = W.height

// One gash: it lies on the line y = b - RISE * x, with its head (right) at xHead, full width from xFull back to
// xBody, then a long taper to the tail's point at xTail.
const RISE = 0.6, HALF = 13
const gash = (b, xHead, xFull, xBody, xTail) => {
  const L = Math.hypot(1, RISE), nx = RISE / L * HALF, ny = 1 / L * HALF, at = x => [x, b - RISE * x]
  const [hx, hy] = at(xHead), [fx, fy] = at(xFull), [bx, by] = at(xBody), [tx, ty] = at(xTail)
  return [[hx, hy], [fx + nx, fy + ny], [bx + nx, by + ny], [tx, ty], [bx - nx, by - ny], [fx - nx, fy - ny]]
}
// trimmed to the word's own box, so no coordinate in the file falls outside the letters' extent
const trim = (poly, inside, cross) => poly.flatMap((p, i) => { const q = poly[(i + 1) % poly.length]
  return inside(p) === inside(q) ? (inside(p) ? [p] : []) : (inside(p) ? [p, cross(p, q)] : [cross(p, q)]) })
const atX = x => (p, q) => [x, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])]
const atY = y => (p, q) => [p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]), y]
const boxed = poly => [[p => p[0] >= 0, atX(0)], [p => p[0] <= W.width, atX(W.width)], [p => p[1] >= 0, atY(0)], [p => p[1] <= H, atY(H)]]
  .reduce((acc, [inside, cross]) => trim(acc, inside, cross), poly)
const gashes = [
  gash(97, 80, 52, 30, -70),        // across the C's spine, high
  gash(191, 241, 203, 130, -90),    // the H's left stem above the bar, then the C's spine, low
  gash(301, 409, 385, 328, 206),    // the I's stem, then the H's right stem below the bar
].map(boxed)

// The orange is drawn everywhere in the word's box except inside the gashes (an even-odd clip: the box, then the
// gashes as holes), over a navy silhouette that is also the keyline.
const rake = pathOf([[[0, 0], [W.width, 0], [W.width, H], [0, H]], ...gashes])

const { box, transform } = seat(W.letters.flatMap(l => l.contours), H)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><clipPath id="chi-rake"><path d="${rake}" clip-rule="evenodd"/></clipPath></defs>
<g transform="${transform}">
<path d="${W.d}" fill="${NAVY}" stroke="${NAVY}" stroke-width="${KEY}" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${W.d}" fill="${ORANGE}" fill-rule="evenodd" clip-path="url(#chi-rake)"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/CHI.svg', import.meta.url), svg)
console.log('CHI.svg', svg.length, 'bytes, box', box.join(' '))
