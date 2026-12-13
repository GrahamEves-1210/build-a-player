// TB: under full sail. The T's bar runs on as the yard and the B hangs from it, its two bowls bellied forward into
// wedge points like canvas with the wind in it. Red on pewter.
//   node scripts/logos/marks/TB.mjs   → public/logos/letters/TB.svg
import { writeFileSync } from 'node:fs'
import { pathOf, SIZE, SLANT } from '../kit.mjs'

const RED = '#D50A0A', PEWTER = '#34302B'
const { h: H, s: S } = SIZE[2]
const KEY = 14, TAN = Math.tan(SLANT * Math.PI / 180)

// one outline: the yard across the top, the T's stem under its left part, the B under its right
const ARM = 46                 // the T's arm either side of its stem
const TS0 = ARM, TS1 = ARM + S // the T's stem
const BX = TS1 + ARM + 22      // the B's stem starts here
const NOSE = 58                // how far each sail's point stands out
const BW = 124                 // the B's body before the points
const M = H / 2
const body = [
  [0, 0], [BX + BW, 0], [BX + BW + NOSE, NOSE], [BX + BW + 2 * NOSE - M, M],         // top sail: out to its point, back to the waist
  [BX + BW + NOSE, H - NOSE], [BX + BW, H], [BX, H],                                       // bottom sail, the foot, the B's stem
  [BX, S], [TS1, S], [TS1, H], [TS0, H], [TS0, S], [0, S],                                 // under the yard, the T's stem
]
// the sails' counters: the stroke kept at S under the yard, beside the stem and across the waist, and square to the
// sails' 45-degree edges (so S * root 2 measured along the level)
const R = BX + BW, X = BX + S, off = S * Math.SQRT2, W0 = M - S / 2
const upIn = y => R + y - off                  // inside the edge that runs out to the point
const dnIn = y => R + 2 * NOSE - y - off       // inside the edge that runs back to the waist
const yx = NOSE                                // where the two meet (level with the point)
const yStem = R + 2 * NOSE - off - X           // where the lower one reaches the stem
const c1 = [[X, S], [upIn(S), S], [upIn(yx), yx], ...(yStem < W0 ? [[X, yStem]] : [[dnIn(W0), W0], [X, W0]])]
const c2 = c1.map(([x, y]) => [x, H - y])
const all = [body, c1, c2]
const d = pathOf(all)
const outer = pathOf([body])

const sk = ([x, y]) => [x + (H - y) * TAN, y]
const xs = all.flat().map(p => sk(p)[0])
const minX = Math.min(...xs), maxX = Math.max(...xs)
const r1 = v => Math.round(v * 10) / 10
const txo = r1(256 - (minX + maxX) / 2), tyo = 256 - H / 2
const box = { l: txo + minX - KEY, r: txo + maxX + KEY, t: tyo - KEY, b: tyo + H + KEY }
if (box.l < 16 || box.r > 496 || box.t < 16 || box.b > 496) throw new Error('TB outside the 16-496 box ' + JSON.stringify(box))

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
  `<g transform="translate(${txo} ${tyo}) translate(0 ${H}) skewX(-${SLANT}) translate(0 ${-H})">` +
  `<path d="${outer}" fill="${PEWTER}" stroke="${PEWTER}" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${d}" fill="${RED}" fill-rule="evenodd"/>` +
  `</g></svg>\n`
writeFileSync(new URL('../../../public/logos/letters/TB.svg', import.meta.url), svg)
console.log('TB.svg', svg.length, 'bytes', JSON.stringify(box))
