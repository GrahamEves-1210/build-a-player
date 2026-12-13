// HOU: Space City lift-off. The letters leave the pad on one rising line: below it they burn battle red, above it they
// are clear white, and the gap between climbs from the H's feet to the U's shoulders.
import fs from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const NAVY = '#002244', RED = '#A71930', WHITE = '#FFFFFF'
const r1 = v => Math.round(v * 10) / 10
const W = word('HOU', { widths: { 0: 122, 1: 122, 2: 122 }, gap: 14 })
const { width, height: h } = W
const d = W.d

// the ascent line, in the letters' own (unslanted) space: y at the left edge and at the right edge, and the gap's half height
const Y0 = 191, Y1 = 97, G = 9
const f = x => Y0 + (Y1 - Y0) * x / width
const P = 40
const above = [[-P, -P], [width + P, -P], [width + P, f(width + P) - G], [-P, f(-P) - G]]
const below = [[-P, f(-P) + G], [width + P, f(width + P) + G], [width + P, h + P], [-P, h + P]]
const pts = a => a.map(p => `${r1(p[0])},${r1(p[1])}`).join(' ')

// centre the slanted word on the canvas
const tan = Math.tan(SLANT * Math.PI / 180)
const tx = r1(256 - (width + tan * h) / 2), ty = r1(256 - h / 2)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><clipPath id="a"><polygon points="${pts(above)}"/></clipPath><clipPath id="b"><polygon points="${pts(below)}"/></clipPath></defs>
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${d}" fill="${NAVY}" stroke="${NAVY}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${d}" fill="${WHITE}" fill-rule="evenodd" clip-path="url(#a)"/>
<path d="${d}" fill="${RED}" fill-rule="evenodd" clip-path="url(#b)"/>
</g>
</svg>
`
const out = new URL('../../../public/logos/letters/HOU.svg', import.meta.url)
fs.writeFileSync(out, svg)
const x0 = tx - 13, x1 = tx + width + tan * h + 13
console.log('HOU', svg.length, 'bytes; x', r1(x0), r1(x1), 'y', ty - 13, ty + h + 13)
