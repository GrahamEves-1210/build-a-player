// CAR: three claw rakes torn down and back across the word, the first right through to the C and each one after it
// shorter, black showing through process blue.
//   node scripts/logos/marks/CAR.mjs   → public/logos/letters/CAR.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const BLUE = '#0085CA', BLACK = '#0B0D10'
const KEY = 13, TAN = Math.tan(SLANT * Math.PI / 180)
const wd = word('CAR', { widths: { 0: 122, 1: 124, 2: 126 }, gap: 14 })
const H = wd.height
const outer = pathOf(wd.letters.map(l => l.contours[0]))

// a rake: a long kite, pointed at both ends and widest just behind its head, running down and back across the word on a
// shallow line (the letters' stems are cut clean across, never along). xh, yh is the head at the right; xt is where the
// tail runs out. The top one goes right through to the C; the two under it stop shorter, like a paw pulling away.
const SLOPE = 0.26
const rake = (xh, yh, xt, wide, f = 0.28) => {
  const yt = yh + (xh - xt) * SLOPE, dx = xt - xh, dy = yt - yh, L = Math.hypot(dx, dy)
  const mx = xh + dx * f, my = yh + dy * f, nx = -dy / L * wide / 2, ny = dx / L * wide / 2
  return [[xh, yh], [mx + nx, my + ny], [xt, yt], [mx - nx, my - ny]]
}
const rakes = [rake(410, 48, -10, 26, 0.36), rake(410, 104, 126, 24), rake(400, 160, 200, 22)]   // 56 apart: 30 of letter left between them

const sk = ([x, y]) => [x + (H - y) * TAN, y]
const xs = wd.letters.flatMap(l => l.contours.flat()).map(p => sk(p)[0])
const minX = Math.min(...xs), maxX = Math.max(...xs)
const r1 = v => Math.round(v * 10) / 10
const txo = r1(256 - (minX + maxX) / 2), tyo = 256 - H / 2
const box = { l: txo + minX - KEY, r: txo + maxX + KEY, t: tyo - KEY, b: tyo + H + KEY }
if (box.l < 16 || box.r > 496 || box.t < 16 || box.b > 496) throw new Error('CAR outside the 16-496 box ' + JSON.stringify(box))

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
  `<defs><clipPath id="car-l"><path d="${wd.d}" clip-rule="evenodd"/></clipPath></defs>` +
  `<g transform="translate(${txo} ${tyo}) translate(0 ${H}) skewX(-${SLANT}) translate(0 ${-H})">` +
  `<path d="${outer}" fill="${BLACK}" stroke="${BLACK}" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${wd.d}" fill="${BLUE}" fill-rule="evenodd"/>` +
  `<g clip-path="url(#car-l)"><path d="${pathOf(rakes)}" fill="${BLACK}"/></g>` +
  `</g></svg>\n`
writeFileSync(new URL('../../../public/logos/letters/CAR.svg', import.meta.url), svg)
console.log('CAR.svg', svg.length, 'bytes', JSON.stringify(box))
