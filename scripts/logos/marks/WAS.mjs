// WAS: a commander's stripes. The A is drawn as rank chevrons: a peaked roof at 45 degrees and, under it, the
// crossbar bent into a chevron on the same angle, with a gold stripe between them, like the stripes on a sleeve.
// Burgundy on gold.
//   node scripts/logos/marks/WAS.mjs   → public/logos/letters/WAS.svg
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { word, pathOf, place, move, SIZE } from '../kit.mjs'

const BURGUNDY = '#773242', GOLD = '#FFB612'
const { h, s } = SIZE[3]
const AW = 156
const w = word('WAS', { widths: { 0: 134, 1: AW, 2: 100 }, gap: 10 })
const [Wl, Al, Sl] = w.letters

// the A: a peak, two legs, and a chevron between the legs
const m = AW / 2, TIP = 10                           // half the width, and half the flat left on the peak
const ROOF = 56, RISE = m - s                        // the roof's weight (measured straight down), and a chevron's rise across the gap
const CH = 44, OPEN = 38                             // the chevron's weight, and the gold stripe above it
const outer = [[m - TIP, 0], [m + TIP, 0], [AW, m - TIP], [AW, h], [AW - s, h], [AW - s, ROOF + RISE], [m, ROOF], [s, ROOF + RISE], [s, h], [0, h], [0, m - TIP]]
const y1 = ROOF + OPEN
const chev = [[s - 1, y1 + RISE], [m, y1], [AW - s + 1, y1 + RISE], [AW - s + 1, y1 + RISE + CH], [m, y1 + CH], [s - 1, y1 + RISE + CH]]
const stripe = move([[[s, ROOF + RISE], [m, ROOF], [AW - s, ROOF + RISE], [AW - s, y1 + RISE], [s, y1 + RISE]]], Al.x)

const d = pathOf([...Wl.contours, ...move([outer, chev], Al.x), ...Sl.contours])
const p = place(w.width, h, { cx: 260 })
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${p.transform}">` +
  `<path d="${d}" fill="${GOLD}" stroke="${GOLD}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${pathOf(stripe)}" fill="${GOLD}"/>` +
  `<path d="${d}" fill="${BURGUNDY}" fill-rule="evenodd"/>` +
  `</g></svg>\n`
writeFileSync(fileURLToPath(new URL('../../../public/logos/letters/WAS.svg', import.meta.url)), svg)
console.log('WAS', svg.length, 'bytes')
