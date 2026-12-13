// NO: the Crescent City. The O's left stroke is stretched until the ring is a crescent, heavy behind and thinning to
// two horns that wrap a black moon. Old gold on black.
//   node scripts/logos/marks/NO.mjs   → public/logos/letters/NO.svg
import { writeFileSync } from 'node:fs'
import { glyph, pathOf, move, SIZE, SLANT } from '../kit.mjs'

const GOLD = '#D4B982', BLACK = '#0B0D10'
const { h: H, s: S, c: C } = SIZE[2]
const KEY = 14, GAP = 18, TAN = Math.tan(SLANT * Math.PI / 180)
const WN = 156, WO = 204

const n = glyph('N', { w: WN, h: H, s: S, c: C })

// O: the kit's outer octagon. The counter (the moon) is pushed hard to the right and runs nearly the full height, with
// long 45-degree corners on its left: so the gold is 104 thick at the back, tapers along those corners and comes round
// the top, the front and the bottom as a 30 stroke, the lightest the family allows.
const BACK = 104, THIN = 30, CL = 50, CR = 18
const x0 = BACK, x1 = WO - THIN, y0 = THIN, y1 = H - THIN
const o = [
  [[C, 0], [WO - C, 0], [WO, C], [WO, H - C], [WO - C, H], [C, H], [0, H - C], [0, C]],
  [[x0 + CL, y0], [x1 - CR, y0], [x1, y0 + CR], [x1, y1 - CR], [x1 - CR, y1], [x0 + CL, y1], [x0, y1 - CL], [x0, y0 + CL]],
]

const letters = [n, move(o, WN + GAP)]
const all = letters.flat()
const d = pathOf(all)
const outer = pathOf(letters.map(cs => cs[0]))

const sk = ([x, y]) => [x + (H - y) * TAN, y]
const xs = all.flat().map(p => sk(p)[0])
const minX = Math.min(...xs), maxX = Math.max(...xs)
const r1 = v => Math.round(v * 10) / 10
const txo = r1(256 - (minX + maxX) / 2), tyo = 256 - H / 2
const box = { l: txo + minX - KEY, r: txo + maxX + KEY, t: tyo - KEY, b: tyo + H + KEY }
if (box.l < 16 || box.r > 496 || box.t < 16 || box.b > 496) throw new Error('NO outside the 16-496 box ' + JSON.stringify(box))

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
  `<g transform="translate(${txo} ${tyo}) translate(0 ${H}) skewX(-${SLANT}) translate(0 ${-H})">` +
  `<path d="${outer}" fill="${BLACK}" stroke="${BLACK}" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${d}" fill="${GOLD}" fill-rule="evenodd"/>` +
  `</g></svg>\n`
writeFileSync(new URL('../../../public/logos/letters/NO.svg', import.meta.url), svg)
console.log('NO.svg', svg.length, 'bytes', JSON.stringify(box))
