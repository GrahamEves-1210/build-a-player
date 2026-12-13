// KC: two Kansas Cities, one team. The K's leg does not stop at the baseline: it runs on along it and becomes the
// foot of the C, so the pair is forged in one piece across the line between them. Red letters, gold edge.
//   node scripts/logos/marks/KC.mjs   → public/logos/letters/KC.svg
import { writeFileSync } from 'node:fs'
import { pathOf, SIZE, SLANT } from '../kit.mjs'

const RED = '#E31837', GOLD = '#FFB81C'
const { h, s, c } = SIZE[2]
const ci = Math.max(0, c - 0.586 * s), t = h * 0.13
const WK = 158                 // the K's width, to the tip of its arm
const X0 = 180, WC = 164       // where the C's back stands, and the C's width
const VX = s * 1.75            // the K's vertex
const ARM = s * 1.25           // an arm's width along the cap line
const FOOT = 98                // where the leg's underside meets the baseline

// the K's leg, inner edge: from the vertex down to the top of the C's foot
const legX = y => VX + (WK - VX) * (y - h / 2) / (h / 2)
const R = X0 + WC
const mark = [[
  // the K: stem, upper arm (free), vertex
  [0, 0], [s, 0], [s, h * 0.4], [WK - ARM, 0], [WK, 0], [VX, h / 2],
  // the leg runs down to the C's foot and the C stands up out of it
  [legX(h - s), h - s], [X0, h - s], [X0, c], [X0 + c, 0], [R - c, 0], [R, c], [R, s + t], [R - s, s + t], [R - s, s + ci], [R - s - ci, s],
  [X0 + s + ci, s], [X0 + s, s + ci], [X0 + s, h - s - ci], [X0 + s + ci, h - s], [R - s - ci, h - s], [R - s, h - s - ci], [R - s, h - s - t], [R, h - s - t],
  [R, h - c], [R - c, h],
  // one baseline, from the C's foot back to the K's leg
  [FOOT, h], [s, h * 0.6], [s, h], [0, h],
]]

// centre the slanted mark on the canvas and check it stays in the 16-496 box
const tan = Math.tan(SLANT * Math.PI / 180), all = mark.flat()
const xs = all.map(([px, py]) => px + (h - py) * tan), ys = all.map(p => p[1])
const r1 = v => Math.round(v * 10) / 10
const tx = r1(256 - (Math.min(...xs) + Math.max(...xs)) / 2), ty = r1(256 - (Math.min(...ys) + Math.max(...ys)) / 2)
const box = [Math.min(...xs) + tx - 14, Math.max(...xs) + tx + 14, Math.min(...ys) + ty - 14, Math.max(...ys) + ty + 14].map(r1)
if (box[0] < 16 || box[1] > 496 || box[2] < 16 || box[3] > 496) throw new Error('outside the box: ' + box)

const d = pathOf(mark)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${d}" fill="${GOLD}" stroke="${GOLD}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${d}" fill="${RED}" fill-rule="evenodd"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/KC.svg', import.meta.url), svg)
console.log('KC', svg.length, 'bytes', 'box', box.join(' '))
