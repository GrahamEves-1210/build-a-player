// NYG: the giant in the line. The Y stands in front, head and shoulders over the N and the G, its arms thrown wide
// across their shoulders so the three lock into one wall: the tall tower in the middle of the skyline. Big Blue,
// white edge, the giant trimmed in red.
//   node scripts/logos/marks/NYG.mjs   → public/logos/letters/NYG.svg
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { glyph, pathOf, place, move, SIZE } from '../kit.mjs'

const BLUE = '#0B2265', RED = '#A71930', WHITE = '#FFFFFF'
const { h, s, c } = SIZE[3]
// the letters' widths, how far the Y's arms reach over each neighbour, and how far the Y stands above the cap line
// (the one stretched stroke of this mark: the N and the G keep the family's cap height, and all three share the baseline)
const NW = 130, YW = 176, GW = 130, OV = 26, UP = 32
const N = glyph('N', { w: NW, h, s, c })
const Y = move(glyph('Y', { w: YW, h: h + UP, s, c }), NW - OV, -UP)
const G = move(glyph('G', { w: GW, h, s, c }), NW - OV + YW - OV)
const width = NW + YW + GW - 2 * OV
const edge = (d, col, sw) => `<path d="${d}" fill="${col}" stroke="${col}" stroke-width="${sw}" stroke-linejoin="miter" stroke-miterlimit="4"/>`
const fill = d => `<path d="${d}" fill="${BLUE}" fill-rule="evenodd"/>`
const back = pathOf([...N, ...G]), front = pathOf(Y)

const p = place(width, h, { cx: 259, cy: 256 + UP / 2 })
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${p.transform}">` +
  edge(back + front, WHITE, 28) + fill(back) +          // the keyline round all three, then the N and the G
  edge(front, WHITE, 28) + edge(front, RED, 18) + fill(front) +   // the Y over them: its own white edge, the red trim inside it
  `</g></svg>\n`
writeFileSync(fileURLToPath(new URL('../../../public/logos/letters/NYG.svg', import.meta.url)), svg)
console.log('NYG', svg.length, 'bytes')
