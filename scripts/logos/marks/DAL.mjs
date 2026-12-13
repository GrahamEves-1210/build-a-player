// DAL: chrome. One level horizon line struck across all three letters, bright sky above it and silver ground below,
// the way the flat Texas plain shows up in polished metal; the D is drawn wide, for Big D. White and silver on navy.
//   node scripts/logos/marks/DAL.mjs   → public/logos/letters/DAL.svg
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { word, pathOf, place, SIZE } from '../kit.mjs'

const SILVER = '#869397', NAVY = '#003594', WHITE = '#FFFFFF'
const { h } = SIZE[3]
const w = word('DAL', { widths: { 0: 142, 1: 128, 2: 106 }, gap: 14 })

// the horizon: its top edge and its thickness. It lands on the top of the A's crossbar (0.56 h), so the bar starts the ground.
const Y = 112, T = 18
const box = (y0, y1) => [[-2, y0], [w.width + 2, y0], [w.width + 2, y1], [-2, y1]]

// (the L leaves the top right empty, so the word sits 14 right of the slanted box's centre to look centred)
const p = place(w.width, h, { cx: 270 })
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><clipPath id="l"><path d="${w.d}" clip-rule="evenodd"/></clipPath></defs>` +
  `<g transform="${p.transform}">` +
  `<path d="${w.d}" fill="${NAVY}" stroke="${NAVY}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${w.d}" fill="${SILVER}" fill-rule="evenodd"/>` +
  `<g clip-path="url(#l)"><path d="${pathOf([box(-2, Y)])}" fill="${WHITE}"/><path d="${pathOf([box(Y, Y + T)])}" fill="${NAVY}"/></g>` +
  `</g></svg>\n`
writeFileSync(fileURLToPath(new URL('../../../public/logos/letters/DAL.svg', import.meta.url)), svg)
console.log('DAL', svg.length, 'bytes')
