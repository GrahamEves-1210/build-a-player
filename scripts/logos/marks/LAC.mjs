// LAC: a live wire. One white-hot conductor is run down the middle of every stroke and across the gaps between the
// letters, so the whole word is a single circuit with the charge on. Powder-blue letters, white wire, gold edge.
//   node scripts/logos/marks/LAC.mjs   → public/logos/letters/LAC.svg
import { writeFileSync } from 'node:fs'
import { word, SIZE, SLANT } from '../kit.mjs'

const BLUE = '#0080C6', GOLD = '#FFC20E', WHITE = '#FFFFFF'
const { h, s } = SIZE[3]
const WIRE = 14                // the conductor's weight
const END = 16                 // how far the wire stops short of a stroke's end
const m = s / 2                // the middle of a stroke
const K = 12                   // the wire's own corner cut, inside the letters' corners

const mark = word('LAC', { widths: { 0: 112, 1: 126, 2: 126 } })
const [L, A, C] = mark.letters
const base = h - m             // the wire's line along the baseline strokes
const bar = (h * 0.56 + h * 0.56 + s * 0.8) / 2   // the middle of the A's crossbar

// the wire, as open runs: stroked, square ended
const run = pts => 'M' + pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join('L')
const r1 = v => Math.round(v * 10) / 10
const aL = A.x + m, aR = A.x + A.w - m, cL = C.x + m, cR = C.x + C.w - m
const tEnd = s + h * 0.13      // where the C's terminals end
const wire = [
  // down the L, along its foot, over the gap, up and over the A, down, over the gap, along the C's foot to its terminal
  [[L.x + m, END], [L.x + m, base], [aL, base], [aL, m + K], [aL + K, m], [aR - K, m], [aR, m + K], [aR, base],
    [cR - K, base], [cR, base - K], [cR, h - tEnd + END]],
  // the A's crossbar
  [[aL, bar], [aR, bar]],
  // the rest of the C: up its back and over the top to the other terminal
  [[cL + K, base], [cL, base - K], [cL, m + K], [cL + K, m], [cR - K, m], [cR, m + K], [cR, tEnd - END]],
]

// centre the slanted mark on the canvas and check it stays in the 16-496 box
const tan = Math.tan(SLANT * Math.PI / 180), all = mark.letters.flatMap(l => l.contours).flat()
const xs = all.map(([px, py]) => px + (h - py) * tan), ys = all.map(p => p[1])
const tx = r1(256 - (Math.min(...xs) + Math.max(...xs)) / 2), ty = r1(256 - (Math.min(...ys) + Math.max(...ys)) / 2)
const box = [Math.min(...xs) + tx - 14, Math.max(...xs) + tx + 14, Math.min(...ys) + ty - 14, Math.max(...ys) + ty + 14].map(r1)
if (box[0] < 16 || box[1] > 496 || box[2] < 16 || box[3] > 496) throw new Error('outside the box: ' + box)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${mark.d}" fill="${GOLD}" stroke="${GOLD}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${mark.d}" fill="${BLUE}" fill-rule="evenodd"/>
<path d="${wire.map(run).join('')}" fill="none" stroke="${WHITE}" stroke-width="${WIRE}" stroke-linejoin="miter"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/LAC.svg', import.meta.url), svg)
console.log('LAC', svg.length, 'bytes', 'box', box.join(' '))
