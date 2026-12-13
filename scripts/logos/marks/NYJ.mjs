// NYJ: a vapour trail on the climb. The J rises above the other two and its top bar streaks back over the Y and
// the N, stepping down and thinning as it goes, the way a jet's trail hangs in the sky behind it after take-off.
//   node scripts/logos/marks/NYJ.mjs  → public/logos/letters/NYJ.svg
import { writeFileSync } from 'node:fs'
import { glyph, pathOf, move, SIZE, SLANT } from '../kit.mjs'

const GREEN = '#125740', EDGE = '#FFFFFF'
const { h, s, c } = SIZE[3]
const o = { h, s, c }, ci = Math.max(0, c - 0.586 * s), t = h * 0.13
const WN = 116, WY = 116, WJ = 120, GAP = 14
const LIFT = 14 + s            // how far the J rises above the cap line: a gap, then the trail's own weight
const THIN = 30                // the trail's weight once it starts to fade
const BLUNT = 8                // the trail's far end is cut at 45 degrees, with the needle point taken off

const N = glyph('N', { ...o, w: WN }), Y = move(glyph('Y', { ...o, w: WY }), WN + GAP)
const xj = WN + GAP + WY + GAP, w = WJ, top = -LIFT
const step = WN + GAP + 40 - xj             // where the trail thins (over the Y), in the J's own x
const end = -xj                             // where it ends (over the N's first stem)
const drop = s - THIN                        // the thin part keeps the trail's underside and gives up its top
const J = move([[[w - c, top], [w, top + c], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, h - s - t], [s, h - s - t], [s, h - s - ci], [s + ci, h - s],
  [w - s - ci, h - s], [w - s, h - s - ci], [w - s, top + s], [end + THIN, top + s], [end + BLUNT, top + drop + BLUNT], [end + BLUNT, top + drop],
  [step, top + drop], [step + drop, top]]], xj)
const letters = [...N, ...Y, ...J]

const tan = Math.tan(SLANT * Math.PI / 180), all = letters.flat()
const xs = all.map(([px, py]) => px + (h - py) * tan), ys = all.map(p => p[1])
const r1 = v => Math.round(v * 10) / 10
const tx = r1(256 - (Math.min(...xs) + Math.max(...xs)) / 2), ty = r1(256 - (Math.min(...ys) + Math.max(...ys)) / 2)
const box = [Math.min(...xs) + tx - 14, Math.max(...xs) + tx + 14, Math.min(...ys) + ty - 14, Math.max(...ys) + ty + 14].map(r1)
if (box[0] < 16 || box[1] > 496 || box[2] < 16 || box[3] > 496) throw new Error('outside the box: ' + box)

const d = pathOf(letters)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${d}" fill="${EDGE}" stroke="${EDGE}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${d}" fill="${GREEN}" fill-rule="evenodd"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/NYJ.svg', import.meta.url), svg)
console.log('NYJ', svg.length, 'bytes', 'box', box.join(' '))
