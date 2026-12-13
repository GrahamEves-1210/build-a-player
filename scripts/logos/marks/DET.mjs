// DET: Motor City's line. The T's bar runs back over the E and the D as one beam, so the three letters hang from a
// single stroke and the word is built as one piece; the beam's front end is raked forward.
//   node scripts/logos/marks/DET.mjs  → public/logos/letters/DET.svg
import { writeFileSync } from 'node:fs'
import { pathOf, SIZE, SLANT } from '../kit.mjs'

const BLUE = '#0076B6', SILVER = '#B0B7BC', KEY = 26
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

const { h, s, c } = SIZE[3]
const ci = Math.max(0, c - 0.586 * s)   // the kit's inside corner

// The kit's D, E and T, redrawn as one outline under the shared top stroke. The seams between the D, the E and
// the beam's letters are 14 wide, so the keyline closes them; the D's bowl and the space before the T's stem are
// wide enough to stay open at icon sizes.
const GAP = 14, wD = 150, wE = 100
const xE = wD + GAP
const t0 = xE + wE + 48, t1 = t0 + s                 // the T's stem
const m0 = (h - s) / 2, m1 = (h + s) / 2             // the E's middle arm
const blunt = 8, nose = t1 + (s - blunt) + 4         // the beam's front end: a 45-degree rake under a short flat
const outer = [
  [0, 0], [nose, 0], [nose, blunt], [nose - (s - blunt), s],                // the beam
  [t1, s], [t1, h], [t0, h], [t0, s],                                       // T
  [xE + s, s], [xE + s, m0], [xE + wE * 0.86, m0], [xE + wE * 0.86, m1], [xE + s, m1],
  [xE + s, h - s], [xE + wE, h - s], [xE + wE, h], [xE, h], [xE, s],        // E
  [wD, s], [wD, h - c], [wD - c, h], [0, h],                                // D
]
const bowl = [[s, s], [wD - s - ci, s], [wD - s, s + ci], [wD - s, h - s - ci], [wD - s - ci, h - s], [s, h - s]]
const d = pathOf([outer, bowl])

const { box, transform } = seat([outer], h)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="${transform}">
<path d="${d}" fill="none" stroke="${SILVER}" stroke-width="${KEY}" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${d}" fill="${BLUE}" fill-rule="evenodd"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/DET.svg', import.meta.url), svg)
console.log('DET.svg', svg.length, 'bytes, box', box.join(' '))
