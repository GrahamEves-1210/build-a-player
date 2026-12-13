// DEN: the climb to a mile high. Each letter stands one step above the last, and the stair they stand on is cut in
// white under them: a step for every letter, the way the city counts its altitude. Orange letters, navy edge.
//   node scripts/logos/marks/DEN.mjs   → public/logos/letters/DEN.svg
import { writeFileSync } from 'node:fs'
import { glyph, pathOf, move, SIZE, SLANT } from '../kit.mjs'

const ORANGE = '#FB4F14', NAVY = '#002244', WHITE = '#FFFFFF'
const { h, s, c } = SIZE[3]
const W = { D: 120, E: 108, N: 128 }, GAP = 14
const STEP = 30               // how far each letter stands above the one before
const AIR = 15, TREAD = 26    // the gap under a letter's feet, and the stair's weight

// the letters, from the kit, each lifted a step: the D on the ground, the N two steps up
const letters = []; const at = {}
let x = 0
;[...'DEN'].forEach((ch, i) => {
  const dy = (2 - i) * STEP
  at[ch] = { x, dy, w: W[ch] }
  letters.push(...move(glyph(ch, { w: W[ch], h, s, c }), x, dy))
  x += W[ch] + GAP
})
const width = x - GAP

// the stair: one band under all three, level under each letter, climbing at 45 degrees in the space between them
const top = ch => at[ch].dy + h + AIR
const riser = (a, b) => { const mid = at[b].x - GAP / 2 - 4; return [[mid - STEP / 2, top(a)], [mid + STEP / 2, top(b)]] }
const line = [[0, top('D')], ...riser('D', 'E'), ...riser('E', 'N'), [width, top('N')]]
const k = TREAD * Math.tan(Math.PI / 8)   // keeps the band the same weight round a 45-degree bend
const under = [[0, top('D') + TREAD], [line[1][0] + k, line[1][1] + TREAD], [line[2][0] + k, line[2][1] + TREAD],
  [line[3][0] + k, line[3][1] + TREAD], [line[4][0] + k, line[4][1] + TREAD], [width, top('N') + TREAD]]
const stair = [[...line, ...under.reverse()]]

// centre the slanted mark on the canvas and check it stays in the 16-496 box
const H = top('D') + TREAD
const tan = Math.tan(SLANT * Math.PI / 180), all = [...letters, ...stair].flat()
const xs = all.map(([px, py]) => px + (H - py) * tan), ys = all.map(p => p[1])
const r1 = v => Math.round(v * 10) / 10
const tx = r1(256 - (Math.min(...xs) + Math.max(...xs)) / 2), ty = r1(256 - (Math.min(...ys) + Math.max(...ys)) / 2)
const box = [Math.min(...xs) + tx - 14, Math.max(...xs) + tx + 14, Math.min(...ys) + ty - 14, Math.max(...ys) + ty + 14].map(r1)
if (box[0] < 16 || box[1] > 496 || box[2] < 16 || box[3] > 496) throw new Error('outside the box: ' + box)

const dL = pathOf(letters), dS = pathOf(stair)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="translate(${tx} ${ty}) translate(0 ${r1(H)}) skewX(-${SLANT}) translate(0 ${r1(-H)})">
<path d="${dL}${dS}" fill="${NAVY}" stroke="${NAVY}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${dS}" fill="${WHITE}"/>
<path d="${dL}" fill="${ORANGE}" fill-rule="evenodd"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/DEN.svg', import.meta.url), svg)
console.log('DEN', svg.length, 'bytes', 'box', box.join(' '))
