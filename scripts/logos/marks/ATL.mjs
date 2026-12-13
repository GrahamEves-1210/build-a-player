// ATL: the word is in a stoop. The A's shoulder trails back in three feather steps, high and behind, and the L's foot
// drives forward to a point, low and ahead: a falcon's dive from top left to bottom right. Red on a white edge.
//   node scripts/logos/marks/ATL.mjs   → public/logos/letters/ATL.svg
import { writeFileSync } from 'node:fs'
import { glyph, pathOf, move, SIZE, SLANT } from '../kit.mjs'

const RED = '#A71930', WHITE = '#FFFFFF'
const { h: H, s: S, c: C } = SIZE[3]
const KEY = 13, GAP = 14, TAN = Math.tan(SLANT * Math.PI / 180)
const WA = 122, WT = 112, WL = 92

// A: the top-left corner becomes the wing's trailing edge: three feathers, each a bar of depth T cut to a point at its
// lower left, the top one longest and each one under it shorter, with a deep notch between. The stem runs clean below.
const T = 30
const tips = [-86, -58, -30]                  // x of each feather's point, top to bottom
const a = glyph('A', { w: WA, h: H, s: S, c: C })
const wing = [[0, 3 * T]]
for (let k = 2; k >= 0; k--) wing.push([tips[k], (k + 1) * T], [tips[k] + T, k * T])   // traced upward: the point, then the top of its bevel
a[0] = [...a[0].slice(1, -1), ...wing]        // drop the kit's chamfer ([c,0] first, [0,c] last) for the feathers

// T: the kit's, with both ends of the bar undercut at 45 degrees (the feathers' bevel), leaving 30 at the tips
const tx = WA + GAP
const U = 18
const t = [[[0, 0], [WT, 0], [WT, S - U], [WT - U, S], [(WT + S) / 2, S], [(WT + S) / 2, H], [(WT - S) / 2, H], [(WT - S) / 2, S], [U, S], [0, S - U]]]

// L: the foot runs on past the letter and is cut to a point on the baseline
const lx = tx + WT + GAP, FOOT = 34
const l = [[[0, 0], [S, 0], [S, H - S], [WL + FOOT - S, H - S], [WL + FOOT, H], [0, H]]]

const letters = [a, move(t, tx), move(l, lx)]
const all = letters.flat()
const d = pathOf(all)
const outer = pathOf(letters.map(cs => cs[0]))

// centre the slanted shape on the canvas
const sk = ([x, y]) => [x + (H - y) * TAN, y]
const xs = all.flat().map(p => sk(p)[0])
const minX = Math.min(...xs), maxX = Math.max(...xs)
const r1 = v => Math.round(v * 10) / 10
const txo = r1(256 - (minX + maxX) / 2), tyo = 256 - H / 2
const box = { l: txo + minX - KEY, r: txo + maxX + KEY, t: tyo - KEY, b: tyo + H + KEY }
if (box.l < 16 || box.r > 496 || box.t < 16 || box.b > 496) throw new Error('ATL outside the 16-496 box ' + JSON.stringify(box))

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
  `<g transform="translate(${txo} ${tyo}) translate(0 ${H}) skewX(-${SLANT}) translate(0 ${-H})">` +
  `<path d="${outer}" fill="${WHITE}" stroke="${WHITE}" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${d}" fill="${RED}" fill-rule="evenodd"/>` +
  `</g></svg>\n`
writeFileSync(new URL('../../../public/logos/letters/ATL.svg', import.meta.url), svg)
console.log('ATL.svg', svg.length, 'bytes', JSON.stringify(box))
