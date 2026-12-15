// Baseball's letter marks: the football family (lib/letterMark.js, scripts/logos/STYLE.md) with one baseball touch.
// Same block letters leaning 10 degrees in the club's colour, same white keyline and dark edge. The bar under the word
// is stitched: a row of red seam stitches (the baseball's) runs along it, each a small V in the keyline's white, and the
// bar is broken once near its front end like the football bar. No logo, mascot or symbol of any club or league.
//   mlbLetterMarkSvg(code)   the SVG, or null for a code that isn't an MLB club's (data/mlb-teams.js short)
import { word, pathOf, SLANT, KEY, EDGE, BAR, INK, bays } from './letterMark.js'
import { MLB_TEAMS } from '../data/mlb-teams.js'

const r1 = v => Math.round(v * 10) / 10
// a pale second colour (silver, sand, powder blue) would vanish on the white keyline: the bar takes the club's colour
const lum = h => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
export const MLB_LETTER_TEAMS = Object.fromEntries(MLB_TEAMS.map(t => [t.short, [t.color, lum(t.color2) > 0.45 ? t.color : t.color2]]))

const H = 30                                 // the stitched bar, a little taller than football's so the stitches read
const ST = { pitch: 32, w: 9, h: 10, line: 5 }   // the stitches: one every 32 units, each a V 9 deep, drawn 5 wide
const STITCH = '#E8192C'                     // the seam's red, on a white bed so it reads on any club colour

const MADE = new Map()
export function mlbLetterMarkSvg(code) {
  const team = MLB_LETTER_TEAMS[code]
  if (!team) return null
  if (MADE.has(code)) return MADE.get(code)
  const [fill, pop, edge = INK] = team
  const W = word(code)
  const outer = pathOf([...W.letters.map(l => l.contours[0]), ...W.letters.flatMap(l => bays(l, W.o))])
  const y0 = W.height + BAR.gap, y1 = y0 + H, xc = W.width * BAR.cut
  const bar = pathOf([[[0, y0], [xc - BAR.slit, y0], [xc - BAR.slit, y1], [0, y1]], [[xc, y0], [W.width, y0], [W.width, y1], [xc, y1]]])
  const sil = outer + pathOf([[[0, y0], [W.width, y0], [W.width, y1], [0, y1]]])
  // the seam: a white bed down the bar's middle and red Vs on it, pointing to the front, kept off the break
  const cy = (y0 + y1) / 2, bed = 17
  const runs = [[10, xc - BAR.slit - 10], [xc + 10, W.width - 10]]
  let st = '', beds = ''
  for (const [a, b] of runs) {
    if (b - a < ST.pitch) continue
    beds += pathOf([[[a, cy - bed / 2], [b, cy - bed / 2], [b, cy + bed / 2], [a, cy + bed / 2]]])
    const n = Math.floor((b - a) / ST.pitch), pad = (b - a - (n - 1) * ST.pitch - ST.w) / 2
    for (let i = 0; i < n; i++) { const x = a + pad + i * ST.pitch; st += `M${r1(x)} ${r1(cy - ST.h / 2)}L${r1(x + ST.w)} ${r1(cy)}L${r1(x)} ${r1(cy + ST.h / 2)}` }
  }
  const lean = Math.tan(SLANT * Math.PI / 180)
  const left = Math.min(0, -(y1 - W.height) * lean), right = W.width + W.height * lean
  const k = Math.min(1, 510 / (right - left + (KEY + EDGE) * 2)), fit = k < 1 ? `translate(256 256) scale(${k.toFixed(4)}) translate(-256 -256) ` : ''
  const T = `${fit}translate(${r1(256 - (left + right) / 2)} ${r1(256 - y1 / 2)}) translate(0 ${W.height}) skewX(-${SLANT}) translate(0 ${-W.height})`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${T}">` +
    `<path d="${sil}" fill="${edge}" stroke="${edge}" stroke-width="${(KEY + EDGE) * 2}" stroke-linejoin="miter" stroke-miterlimit="2"/>` +
    `<path d="${sil}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="2"/>` +
    `<path d="${W.d}" fill="${fill}" fill-rule="evenodd"/><path d="${bar}" fill="${pop}"/>` +
    `<path d="${beds}" fill="#FFFFFF"/><path d="${st}" fill="none" stroke="${STITCH}" stroke-width="${ST.line}" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`
  MADE.set(code, svg)
  return svg
}
