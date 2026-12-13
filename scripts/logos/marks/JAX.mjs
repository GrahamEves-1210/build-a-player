// JAX: the X is the strike. Its forward stroke stays teal; the stroke across it is three gold claw lines that rake
// down through the letter and on past the baseline.
import fs from 'node:fs'
import { word, pathOf, SLANT } from '../kit.mjs'

const TEAL = '#006778', GOLD = '#D7A22A', INK = '#0B0D10'
const r1 = v => Math.round(v * 10) / 10
const W = word('JAX', { widths: { 0: 112, 1: 112, 2: 148 }, gap: 12 })
const { width, height: h, o: { s } } = W
const [J, A, X] = W.letters

// the X, rebuilt: one solid forward stroke, and three rakes on the other diagonal
const a = s * 1.1, x0 = X.x, w = X.w
const fwd = [[x0 + w - a, 0], [x0 + w, 0], [x0 + a, h], [x0, h]]
// a rake: a thin blade along the back diagonal (top left to bottom right), pointed at both ends
const R = 25, STEP = 35                      // blade width and spacing, measured along x
const cx = t => x0 + a / 2 + (w - a) * t     // the diagonal's centre line at height t*h
// (it lands heavy at the top and thins to a point where it leaves)
const rake = (off, t0, t1) => { const ta = t0 + 0.08, tb = t0 + (t1 - t0) * 0.45
  return [[cx(t0) + off - R * 0.2, t0 * h], [cx(ta) + off + R / 2, ta * h], [cx(tb) + off + R / 2, tb * h], [cx(t1) + off, t1 * h],
    [cx(tb) + off - R / 2, tb * h], [cx(ta) + off - R / 2, ta * h]] }
const rakes = [rake(-STEP, -0.06, 1.0), rake(0, -0.14, 1.1), rake(STEP, 0.0, 1.16)]

const dJA = pathOf([...J.contours, ...A.contours]), dF = pathOf([fwd]), dR = pathOf(rakes)
const tan = Math.tan(SLANT * Math.PI / 180)
const all = [...J.contours, fwd, ...rakes].flat().map(([x, y]) => [x + (h - y) * tan, y])
const bx = [Math.min(...all.map(p => p[0])), Math.max(...all.map(p => p[0]))], by = [Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[1]))]
// (-4 and +10: the keyline's mitres at the X's top right and the rakes' heads run past the points, measured on the raster)
const tx = r1(256 - (bx[0] + bx[1]) / 2 - 4), ty = r1(256 - (by[0] + by[1]) / 2 + 10)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${dJA}${dF}${dR}" fill="${INK}" stroke="${INK}" stroke-width="26" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${dJA}${dF}" fill="${TEAL}" fill-rule="evenodd"/>
<path d="${dR}" fill="${INK}" stroke="${INK}" stroke-width="9" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${dR}" fill="${GOLD}"/>
</g>
</svg>
`
fs.writeFileSync(new URL('../../../public/logos/letters/JAX.svg', import.meta.url), svg)
console.log('JAX', svg.length, 'bytes; x', r1(tx + bx[0] - 13), r1(tx + bx[1] + 13), 'y', r1(ty + by[0] - 13), r1(ty + by[1] + 13))
