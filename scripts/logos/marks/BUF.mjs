// BUF: a downhill charge. One cut runs head-down from the B's shoulder to the F's heel: blue above it, and under
// it the red piles up behind the word and thins to nothing at the front, the weight and dust behind a stampede.
//   node scripts/logos/marks/BUF.mjs  → public/logos/letters/BUF.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const BLUE = '#00338D', RED = '#C60C30', EDGE = '#FFFFFF'
const W = word('BUF', { widths: { 0: 120, 1: 120, 2: 110 } })
const h = W.height, x0 = -4, x1 = W.width + 4
const CUT = [100, 216]        // the cut's height where it enters the B and where it leaves the F
const SLIT = 12               // the white line that opens along it
// the B's waist notch moves down to where the cut leaves the letter, so the cut runs out through its point; it is
// also a little shallower than the kit's (12, not 18), so the keyline closes it instead of leaving a speck
const B = W.letters[0], NOTCH = 12, lineAt = x => CUT[0] + (CUT[1] - CUT[0]) * (x - x0) / (x1 - x0) - SLIT / 2
const yn = lineAt(B.w - NOTCH), bc = B.contours[0]
bc[3] = [B.w, yn - NOTCH]; bc[4] = [B.w - NOTCH, yn]; bc[5] = [B.w, yn + NOTCH]
W.d = W.letters.map(l => pathOf(l.contours)).join('')

// centre the slanted word on the canvas and keep it in the 16-496 box
const tan = Math.tan(SLANT * Math.PI / 180), all = W.letters.flatMap(l => l.contours).flat()
const xs = all.map(([px, py]) => px + (h - py) * tan), ys = all.map(p => p[1])
const r1 = v => Math.round(v * 10) / 10
const tx = r1(256 - (Math.min(...xs) + Math.max(...xs)) / 2), ty = r1(256 - (Math.min(...ys) + Math.max(...ys)) / 2)
const box = [Math.min(...xs) + tx - 14, Math.max(...xs) + tx + 14, Math.min(...ys) + ty - 14, Math.max(...ys) + ty + 14].map(r1)
if (box[0] < 16 || box[1] > 496 || box[2] < 16 || box[3] > 496) throw new Error('outside the box: ' + box)

const P = pts => 'M' + pts.map(p => p.map(r1).join(' ')).join('L') + 'Z'
// the two colours are cut apart rather than laid over each other, so the slit is the keyline showing through
const blue = P([[x0, -4], [x1, -4], [x1, CUT[1] - SLIT], [x0, CUT[0] - SLIT]])
const red = P([[x0, CUT[0]], [x1, CUT[1]], [x1, h + 4], [x0, h + 4]])
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><clipPath id="buf-l"><path d="${W.d}" clip-rule="evenodd"/></clipPath></defs>
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${W.d}" fill="${EDGE}" stroke="${EDGE}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<g clip-path="url(#buf-l)"><path d="${blue}" fill="${BLUE}"/><path d="${red}" fill="${RED}"/></g>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/BUF.svg', import.meta.url), svg)
console.log('BUF', svg.length, 'bytes', 'box', box.join(' '))
