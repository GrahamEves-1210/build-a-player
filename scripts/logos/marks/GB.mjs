// GB: the frozen tundra. A hard frost line runs level across both letters and everything under it is iced white,
// gold standing on frozen ground.
//   node scripts/logos/marks/GB.mjs  → public/logos/letters/GB.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const GOLD = '#FFB612', GREEN = '#203731', WHITE = '#FFFFFF', KEY = 26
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


const W = word('GB', { widths: { 0: 184, 1: 176 }, gap: 18 })
const H = W.height, s = W.o.s

// The frost line sits above the letters' bottom strokes (so each foot is white right through) and crosses the B's
// lower counter and the G's lower stroke well clear of the G's bar.
const FROST = H - s - 24
const ice = [[0, FROST], [W.width, FROST], [W.width, H], [0, H]]

const { box, transform } = seat(W.letters.flatMap(l => l.contours), H)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><clipPath id="gb-letters"><path d="${W.d}" clip-rule="evenodd"/></clipPath></defs>
<g transform="${transform}">
<path d="${W.d}" fill="none" stroke="${GREEN}" stroke-width="${KEY}" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${W.d}" fill="${GOLD}" fill-rule="evenodd"/>
<g clip-path="url(#gb-letters)"><path d="${pathOf([ice])}" fill="${WHITE}"/></g>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/GB.svg', import.meta.url), svg)
console.log('GB.svg', svg.length, 'bytes, box', box.join(' '))
