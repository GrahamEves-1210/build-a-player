// TEN: Tennessee's three Grand Divisions (the tri-star of the state) as three bars: the E drops its stem and stands as
// three stacked white bars between a Titans-blue T and N.
import fs from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const NAVY = '#0C2340', BLUE = '#4B92DB', WHITE = '#FFFFFF'
const r1 = v => Math.round(v * 10) / 10
const W = word('TEN', { widths: { 0: 130, 1: 118, 2: 130 }, gap: 16 })
const { width, height: h, o: { s } } = W
const [T, E, N] = W.letters

// the E: three bars, no stem
const bar = y => [[E.x, y], [E.x + E.w, y], [E.x + E.w, y + s], [E.x, y + s]]
const bars = [bar(0), bar((h - s) / 2), bar(h - s)]
const dTN = pathOf([...T.contours, ...N.contours]), dE = pathOf(bars)

const tan = Math.tan(SLANT * Math.PI / 180)
// centred on what is drawn: the T's bar is the left edge, not the foot of its stem
const xs = [...T.contours, ...N.contours, ...bars].flat().map(([x, y]) => x + (h - y) * tan)
const left = Math.min(...xs), right = Math.max(...xs)
const tx = r1(256 - (left + right) / 2), ty = r1(256 - h / 2)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${dTN}${dE}" fill="${NAVY}" stroke="${NAVY}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${dTN}" fill="${BLUE}" fill-rule="evenodd"/>
<path d="${dE}" fill="${WHITE}"/>
</g>
</svg>
`
fs.writeFileSync(new URL('../../../public/logos/letters/TEN.svg', import.meta.url), svg)
console.log('TEN', svg.length, 'bytes; x', r1(tx + left - 13), r1(tx + right + 13), 'y', ty - 13, ty + h + 13)
