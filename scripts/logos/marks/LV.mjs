// LV: one clean cut. A single stroke goes through both letters on a falling line and the top half slips forward along
// it, the way a raid goes: in, through and gone. Silver steel, black edge; the L's foot and the V are ground to points.
//   node scripts/logos/marks/LV.mjs   → public/logos/letters/LV.svg
import { writeFileSync } from 'node:fs'
import { pathOf, move, SIZE, SLANT } from '../kit.mjs'

const SILVER = '#A5ACAF', BLACK = '#000000', WHITE = '#FFFFFF'
const { h, s } = SIZE[2]
const WL = 172                 // the L, to the tip of its foot
const XV = 130, WV = 196       // the V stands over the L's foot
const NOSE = 15                // half the V's width at its point
const ARM = s * 1.15           // a V arm's width along the cap line
const TIP = 34                 // the bevel that grinds the L's foot to a point

// the cut: y = A + M * x, GAP high, and how far the top half slips along it
const A = 64, M = 0.22, GAP = 14, SLIP = 28
const FACE = 12                // the bright face the cut leaves on the lower half
const cutY = (x, lower) => A + M * x + (lower ? GAP : 0)
// where the edge p→q crosses the cut
const cross = (p, q, lower) => {
  const dx = q[0] - p[0], dy = q[1] - p[1], k = (A + (lower ? GAP : 0) + M * p[0] - p[1]) / (dy - M * dx)
  return [p[0] + k * dx, p[1] + k * dy]
}

// the V's edges, top to bottom
const mid = XV + WV / 2
const oL = [[XV, 0], [mid - NOSE, h]], iL = [[XV + ARM, 0], [mid, h * 0.7]]
const iR = [[XV + WV - ARM, 0], [mid, h * 0.7]], oR = [[XV + WV, 0], [mid + NOSE, h]]

const top = [
  [[0, 0], [s, 0], [s, cutY(s)], [0, cutY(0)]],                                  // the L's stem, above the cut
  [oL[0], iL[0], cross(...iL), cross(...oL)],                                    // the V's two arms, above it
  [iR[0], oR[0], cross(...oR), cross(...iR)],
]
const bottom = [
  [[0, cutY(0, 1)], [s, cutY(s, 1)], [s, h - s], [WL - TIP, h - s], [WL, h - s + TIP], [WL, h], [0, h]],
  [cross(...oL, 1), cross(...iL, 1), iL[1], cross(...iR, 1), cross(...oR, 1), oR[1], oL[1]],
]
const tops = move(top, SLIP, SLIP * M)
// the cut faces: a band along the top of each lower piece
const face = (p, q) => [p, q, [q[0], q[1] + FACE], [p[0], p[1] + FACE]]
const faces = [face(bottom[0][0], bottom[0][1]), face(bottom[1][0], bottom[1][1]), face(bottom[1][3], bottom[1][4])]

// centre the slanted mark on the canvas and check it stays in the 16-496 box
const tan = Math.tan(SLANT * Math.PI / 180), all = [...tops, ...bottom].flat()
const xs = all.map(([px, py]) => px + (h - py) * tan), ys = all.map(p => p[1])
const r1 = v => Math.round(v * 10) / 10
const tx = r1(256 - (Math.min(...xs) + Math.max(...xs)) / 2), ty = r1(256 - (Math.min(...ys) + Math.max(...ys)) / 2)
const box = [Math.min(...xs) + tx - 13, Math.max(...xs) + tx + 13, Math.min(...ys) + ty - 13, Math.max(...ys) + ty + 13].map(r1)
if (box[0] < 16 || box[1] > 496 || box[2] < 16 || box[3] > 496) throw new Error('outside the box: ' + box)

const d = pathOf([...tops, ...bottom])
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<g transform="translate(${tx} ${ty}) translate(0 ${h}) skewX(-${SLANT}) translate(0 ${-h})">
<path d="${d}" fill="${BLACK}" stroke="${BLACK}" stroke-width="24" stroke-linejoin="miter" stroke-miterlimit="4"/>
<path d="${d}" fill="${SILVER}"/>
<path d="${pathOf(faces)}" fill="${WHITE}"/>
</g>
</svg>
`
writeFileSync(new URL('../../../public/logos/letters/LV.svg', import.meta.url), svg)
console.log('LV', svg.length, 'bytes', 'box', box.join(' '))
