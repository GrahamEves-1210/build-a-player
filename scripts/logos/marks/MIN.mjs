// MIN: a longship's keel. The M's first stem drops through the baseline, turns and runs under the whole word, and
// ends in a raked bow.
//   node scripts/logos/marks/MIN.mjs  → public/logos/letters/MIN.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const PURPLE = '#4F2683', GOLD = '#FFC62F', KEY = 26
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

// a wider slab I, so the slits either side of its stem stay open
const W = word('MIN', { widths: { 0: 150, 1: 100, 2: 120 }, gap: 16 })
const H = W.height, s = W.o.s, c = W.o.c
const sm = s * 0.82                       // the kit's M stem
const DROP = 16, KEEL = 40                // the gap under the baseline (the keyline closes it), and the keel's weight
const k0 = H + DROP, k1 = k0 + KEEL, bow = W.width - 6

// the M: the foot of its first stem (the contour's last two points) becomes the keel
const M = W.letters[0].contours[0].slice(0, -2)
M.push([sm, k0], [bow, k0], [bow - KEEL, k1], [c, k1], [0, k1 - c])
const contours = [M, ...W.letters[1].contours, ...W.letters[2].contours]
const d = pathOf(contours)
// With the keel under them, the two notches at the M's foot would be left as slivers too small to stay open, so
// the keyline colour closes them (the N's close the same way on their own).
const wM = W.letters[0].w
const foot = pathOf([[[sm, H - 44], [wM - sm, H - 44], [wM - sm, k0], [sm, k0]]])

const { box, transform } = seat(contours, H)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="${transform}">
<path d="${d}" fill="none" stroke="${PURPLE}" stroke-width="${KEY}" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${foot}" fill="${PURPLE}"/>
<path d="${d}" fill="${GOLD}" fill-rule="evenodd"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/MIN.svg', import.meta.url), svg)
console.log('MIN.svg', svg.length, 'bytes, box', box.join(' '))
