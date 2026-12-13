// IND: Indy's racing stripes. The twin stripe of the Colts' shoulder runs through the letters like a livery line down
// the front straight, and trails off the back of the I.
import fs from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const BLUE = '#002C5F', GREY = '#A2AAAD', WHITE = '#FFFFFF'
const r1 = v => Math.round(v * 10) / 10
const W = word('IND', { widths: { 0: 76, 1: 122, 2: 122 }, gap: 14 })
const { width, height: h } = W
const d = W.d
// (the I's stem and the N stand 28 apart: the keyline closes that, and this fills the hairline it would leave)
const I = W.letters[0], N = W.letters[1]
const fill = pathOf([[[I.x + I.w / 2, 30], [N.x + 10, 30], [N.x + 10, h - 30], [I.x + I.w / 2, h - 30]]])

// the twin stripe: two bands across the letters (gaps in the white), and the same two bands as bars behind the I
const ST = 22, Y = [74, 118]            // stripe height, the two tops
const TRAIL = 62, LEAD = 0             // how far the bars run behind the I, and the gap to it
const P = 40
// what is left of the letters: three horizontal slabs of the canvas
const keep = Y.map(y => `<rect x="${-P}" y="${y}" width="${width + 2 * P}" height="${ST}"/>`).join('')
const tail = (y, len) => [[-LEAD - len + ST, y], [-LEAD, y], [-LEAD, y + ST], [-LEAD - len, y + ST]]
const tails = pathOf([tail(Y[0], TRAIL), tail(Y[1], TRAIL - 26)])

const tan = Math.tan(SLANT * Math.PI / 180)
// the mark's box, slanted: from the far end of the upper bar to the D's top right
const left = -LEAD - TRAIL + (h - Y[0] - ST) * tan, right = width + h * tan
// (+12: the keyline's mitre at the bars' points runs 24 past them, measured on the raster)
const tx = r1(256 - (left + right) / 2 + 12), ty = r1(256 - h / 2)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><clipPath id="a">${keep}</clipPath></defs>
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${d}${tails}${fill}" fill="${BLUE}" stroke="${BLUE}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${d}" fill="${WHITE}" fill-rule="evenodd"/>
<path d="${d}" fill="${GREY}" fill-rule="evenodd" clip-path="url(#a)"/>
<path d="${tails}" fill="${GREY}"/>
</g>
</svg>
`
fs.writeFileSync(new URL('../../../public/logos/letters/IND.svg', import.meta.url), svg)
console.log('IND', svg.length, 'bytes; x', r1(tx + left - 13), r1(tx + right + 13), 'y', ty - 13, ty + h + 13)
