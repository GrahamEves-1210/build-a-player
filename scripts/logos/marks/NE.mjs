// NE: two letters, one spine. The N's last stem is the E's first, so the pair stands as a single piece (united,
// shoulder to shoulder, the way the name asks), and the stroke they share is the red one.
//   node scripts/logos/marks/NE.mjs  → public/logos/letters/NE.svg
import { writeFileSync } from 'node:fs'
import { pathOf, SIZE, SLANT } from '../kit.mjs'

const NAVY = '#002244', RED = '#C60C30', WHITE = '#FFFFFF'
const { h, s } = SIZE[2]
const WN = 196, ARM = 132      // the N's width (spine included) and how far the E's arms reach past the spine

const m0 = (h - s) / 2, m1 = (h + s) / 2
const nLeft = [[0, 0], [s * 1.1, 0], [WN - s, h * 0.62], [WN - s, h], [WN - s * 1.1, h], [s, h * 0.38], [s, h], [0, h]]
const spine = [[WN - s, 0], [WN, 0], [WN, h], [WN - s, h]]
const arms = [
  [[WN, 0], [WN + ARM, 0], [WN + ARM, s], [WN, s]],
  [[WN, m0], [WN + ARM * 0.86, m0], [WN + ARM * 0.86, m1], [WN, m1]],
  [[WN, h - s], [WN + ARM, h - s], [WN + ARM, h], [WN, h]],
]
const white = [nLeft, ...arms]

const tan = Math.tan(SLANT * Math.PI / 180), all = [...white, spine].flat()
const xs = all.map(([px, py]) => px + (h - py) * tan), ys = all.map(p => p[1])
const r1 = v => Math.round(v * 10) / 10
const tx = r1(256 - (Math.min(...xs) + Math.max(...xs)) / 2), ty = r1(256 - (Math.min(...ys) + Math.max(...ys)) / 2)
const box = [Math.min(...xs) + tx - 14, Math.max(...xs) + tx + 14, Math.min(...ys) + ty - 14, Math.max(...ys) + ty + 14].map(r1)
if (box[0] < 16 || box[1] > 496 || box[2] < 16 || box[3] > 496) throw new Error('outside the box: ' + box)

const dAll = pathOf([...white, spine])
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${dAll}" fill="${NAVY}" stroke="${NAVY}" stroke-width="28" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${pathOf(white)}" fill="${WHITE}"/>
<path d="${pathOf([spine])}" fill="${RED}"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/NE.svg', import.meta.url), svg)
console.log('NE', svg.length, 'bytes', 'box', box.join(' '))
