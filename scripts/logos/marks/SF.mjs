// SF: one gold span runs from the S's waist straight through the F's arm, joining the two letters like the deck of the
// bridge over the Golden Gate. Red letters, gold span, white edge.
//   node scripts/logos/marks/SF.mjs   → public/logos/letters/SF.svg
import { writeFileSync } from 'node:fs'
import { pathOf, place, SIZE, SLANT } from '../kit.mjs'

const RED = '#AA0000', GOLD = '#B3995D', WHITE = '#FFFFFF'
const { h, s, c } = SIZE[2]
const SW = 160, FW = 150, GAP = 18, fx = SW + GAP, w = SW
const m0 = (h - s) / 2, m1 = (h + s) / 2, ci = Math.max(0, c - 0.586 * s)   // (the kit's inside corner)

// the F, its arm run out as far as its top stroke and cut at the lower corner: the end of the span
const tip = fx + FW
const F = [[fx, m0], [fx, 0], [fx + FW, 0], [fx + FW, s], [fx + s, s], [fx + s, m0], [tip, m0], [tip, m1 - c], [tip - c, m1], [fx + s, m1], [fx + s, h], [fx, h], [fx, m1]]
// the S, drawn on the kit's grid without its two end ticks (they would close on the span), its waist running on across
// the gap into the F: one shape
const mark = [[[c, 0], [w - c, 0], [w, c], [w, s], [s + ci, s], [s, s + ci], [s, m0 - ci], [s + ci, m0], ...F,
  [w, m1], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, h - s], [w - s - ci, h - s], [w - s, h - s - ci], [w - s, m1 + ci], [w - s - ci, m1], [c, m1], [0, m1 - c], [0, c]]]
// the span: the waist band, starting on the S's own 45 and ending on the arm's
const span = [[[s - c, m0], [tip, m0], [tip, m1 - c], [tip - c, m1], [s - c + s, m1]]]

const Wd = fx + FW, TAN = Math.tan(SLANT * Math.PI / 180), KEY = 14
const P = place(Wd, h)
const edge = { l: P.tx - KEY, r: P.tx + Wd + h * TAN + KEY, t: P.ty - KEY, b: P.ty + h + KEY }
if (edge.l < 16 || edge.r > 496 || edge.t < 16 || edge.b > 496) throw new Error('SF outside the 16-496 box ' + JSON.stringify(edge))

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${P.transform}">` +
  `<path d="${pathOf(mark)}" fill="${WHITE}" stroke="${WHITE}" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${pathOf(mark)}" fill="${RED}"/>` +
  `<path d="${pathOf(span)}" fill="${GOLD}"/>` +
  `</g></svg>\n`
if (svg.length > 6000) throw new Error('SF over 6 KB')
writeFileSync(new URL('../../../public/logos/letters/SF.svg', import.meta.url), svg)
console.log('SF.svg', svg.length, 'bytes', JSON.stringify(edge))
