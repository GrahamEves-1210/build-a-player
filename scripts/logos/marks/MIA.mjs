// MIA: a Miami sunset going down into the water. The letters are orange at the top and break into thinner and
// thinner orange bars on the way down until they are all aqua: sun, reflection, sea.
//   node scripts/logos/marks/MIA.mjs  → public/logos/letters/MIA.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const AQUA = '#008E97', ORANGE = '#F26A24', EDGE = '#FFFFFF'
// the I is a bare stem here (the kit's slab I left two white boxes beside it once the keyline went on)
const W = word('MIA', { widths: { 0: 176, 1: 48, 2: 120 }, gap: 16 })
W.letters[1].contours = [[[0, 0], [48, 0], [48, W.height], [0, W.height]]].map(c => c.map(([x, y]) => [x + W.letters[1].x, y]))
const h = W.height
// the kit's M comes to a needle point on the baseline, which the keyline turns into a spike: blunt it to a flat
const M = W.letters[0].contours[0], FLAT = 9, k = FLAT / (M[7][0] - M[8][0])
const yb = M[8][1] + (M[7][1] - M[8][1]) * k
M.splice(8, 1, [M[8][0] + FLAT, yb], [M[8][0] - FLAT, yb])
W.d = W.letters.map(l => pathOf(l.contours)).join('')
// the sun's bars, top to bottom: [y0, y1]. Bars thin out, the water between them widens.
const BARS = [[0, 78], [92, 120], [136, 154], [172, 182]]

const tan = Math.tan(SLANT * Math.PI / 180), all = W.letters.flatMap(l => l.contours).flat()
const xs = all.map(([px, py]) => px + (h - py) * tan), ys = all.map(p => p[1])
const r1 = v => Math.round(v * 10) / 10
const tx = r1(256 - (Math.min(...xs) + Math.max(...xs)) / 2), ty = r1(256 - (Math.min(...ys) + Math.max(...ys)) / 2)
const box = [Math.min(...xs) + tx - 14, Math.max(...xs) + tx + 14, Math.min(...ys) + ty - 14, Math.max(...ys) + ty + 14].map(r1)
if (box[0] < 16 || box[1] > 496 || box[2] < 16 || box[3] > 496) throw new Error('outside the box: ' + box)

const bars = BARS.map(([a, b]) => `M0 ${a}L${W.width} ${a}L${W.width} ${b}L0 ${b}Z`).join('')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><clipPath id="mia-l"><path d="${W.d}" clip-rule="evenodd"/></clipPath></defs>
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${W.d}" fill="${EDGE}" stroke="${EDGE}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${W.d}" fill="${AQUA}" fill-rule="evenodd"/>
<path d="${bars}" fill="${ORANGE}" clip-path="url(#mia-l)"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/MIA.svg', import.meta.url), svg)
console.log('MIA', svg.length, 'bytes', 'box', box.join(' '))
