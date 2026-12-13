// PHI: a wing at full stretch. The P's top stroke runs back off the stem into three feather tips, each shorter than
// the one above and cut on the same sweep, so the word trails a wing as it leans forward. Midnight green, silver edge.
//   node scripts/logos/marks/PHI.mjs   → public/logos/letters/PHI.svg
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { word, pathOf, place, move, SIZE } from '../kit.mjs'

const GREEN = '#004C54', SILVER = '#A5ACAF'
const { h } = SIZE[3]
const REACH = 78, T = 32, STEP = 46, DROP = 26       // the top feather's length, a feather's thickness, the pitch, and how much shorter each one is
const w0 = word('PHI', { widths: { 0: 124, 1: 116, 2: 68 }, gap: 14 })
const letters = move(w0.letters.flatMap(l => l.contours), REACH)
// feather i: from the P's stem back to its tip, the end cut at 45 degrees with the long edge on top
const feather = i => { const y = i * STEP, x = i * DROP; return [[x, y], [REACH + 1, y], [REACH + 1, y + T], [x + T, y + T]] }
const d = pathOf([...[0, 1, 2].map(feather), ...letters]), width = w0.width + REACH

// (the wing's tip is a point, so the word sits 13 left of the slanted box's centre to look centred)
const p = place(width, h, { cx: 243 })
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${p.transform}">` +
  `<path d="${d}" fill="${SILVER}" stroke="${SILVER}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${d}" fill="${GREEN}" fill-rule="evenodd"/>` +
  `</g></svg>\n`
writeFileSync(fileURLToPath(new URL('../../../public/logos/letters/PHI.svg', import.meta.url)), svg)
console.log('PHI', svg.length, 'bytes')
