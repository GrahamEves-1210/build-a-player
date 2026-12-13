// SEA: the tide climbs the word: in each letter a 45-degree swell face, and each face higher than the last, off the
// Sound. White letters standing in action-green water, navy edge.
//   node scripts/logos/marks/SEA.mjs   → public/logos/letters/SEA.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, place, SIZE, SLANT } from '../kit.mjs'

const NAVY = '#002244', GREEN = '#69BE28', WHITE = '#FFFFFF'
const { h, s, c } = SIZE[3]
const SW = 120, EW = 110, AW = 120
const wd = word('SEA', { widths: { 0: SW, 1: EW, 2: AW }, gap: 14 })
const H = wd.height, Wd = wd.width
const [S, E, A] = wd.letters.map(l => l.contours)

// the S on the kit's grid without its two end ticks: open enough to stay an S inside the keyline
const w = SW, m0 = (h - s) / 2, m1 = (h + s) / 2, ci = Math.max(0, c - 0.586 * s)
S[0] = [[c, 0], [w - c, 0], [w, c], [w, s], [s + ci, s], [s, s + ci], [s, m0 - ci], [s + ci, m0], [w - c, m0], [w, m0 + c],
  [w, h - c], [w - c, h], [c, h], [0, h - c], [0, h - s], [w - s - ci, h - s], [w - s, h - s - ci], [w - s, m1 + ci], [w - s - ci, m1], [c, m1], [0, m1 - c], [0, c]]
// the E's middle arm ends where its swell face leaves it, so the face runs corner to corner
const ex = wd.letters[1].x, ARM = 92
E[0][5][0] = E[0][6][0] = ex + ARM

// the waterline: one 45-degree face per letter, set so it crosses whole strokes and meets their corners. `at` is the
// height where the face would meet the letter's left edge
const faces = [{ l: wd.letters[0], at: 246 }, { l: wd.letters[1], at: m0 + ARM }, { l: wd.letters[2], at: s + AW - s }]
const water = faces.map(({ l, at }) => [[l.x + Math.max(0, at - H), Math.min(at, H)], [l.x + l.w, at - l.w], [l.x + l.w, H], [l.x, H]])

const letters = [...S, ...E, ...A]
const d = pathOf(letters)
const TAN = Math.tan(SLANT * Math.PI / 180), KEY = 14
const P = place(Wd, H)
const edge = { l: P.tx - KEY, r: P.tx + Wd + H * TAN + KEY, t: P.ty - KEY, b: P.ty + H + KEY }
if (edge.l < 16 || edge.r > 496 || edge.t < 16 || edge.b > 496) throw new Error('SEA outside the 16-496 box ' + JSON.stringify(edge))

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><clipPath id="sea-l"><path d="${d}" clip-rule="evenodd"/></clipPath></defs>` +
  `<g transform="${P.transform}">` +
  `<path d="${pathOf([S[0], E[0], A[0]])}" fill="${NAVY}" stroke="${NAVY}" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${d}" fill="${WHITE}" fill-rule="evenodd"/>` +
  `<path d="${pathOf(water)}" fill="${GREEN}" clip-path="url(#sea-l)"/>` +
  `</g></svg>\n`
if (svg.length > 6000) throw new Error('SEA over 6 KB')
writeFileSync(new URL('../../../public/logos/letters/SEA.svg', import.meta.url), svg)
console.log('SEA.svg', svg.length, 'bytes', JSON.stringify(edge))
