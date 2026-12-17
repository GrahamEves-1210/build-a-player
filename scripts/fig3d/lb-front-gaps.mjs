// node scripts/fig3d/lb-front-gaps.mjs: the LB's drawn helmet front (public/fig3d/lb/front.webp) had thin flaps at its
// outer edges, beside the face, split from the facemask by 2-6 px gaps; through them the backdrop and the model's
// lit slab showed as little white slivers (owner 12-17). Each gap in those four edge zones is closed with the dark of
// the pieces either side of it, and the flaps' light grey (they caught the reference's rim light) taken down to the
// facemask's own near-black. Reads the file as it was before (git REV), writes it in place.
import { createRequire } from 'module'
import { execSync } from 'child_process'
const ROOT = new URL('../../', import.meta.url).pathname
const sharp = createRequire(ROOT + 'package.json')('sharp')
const REV = '1df029db', FILE = 'public/fig3d/lb/front.webp'
const ZONES = [[0, 40, 22, 100], [12, 196, 52, 292], [636, 8, 663, 96], [596, 186, 640, 292]]   // x0, y0, x1, y1 in the picture's px
const { data, info } = await sharp(execSync(`git -C "${ROOT}" show ${REV}:${FILE}`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const W = info.width, A = (x, y) => data[(y * W + x) * 4 + 3]
let filled = 0
for (const [x0, y0, x1, y1] of ZONES) for (let y = y0; y < y1; y++) {
  // runs of see-through pixels with solid pixels (alpha > 128) on both sides, no wider than 9 px
  let last = -1
  for (let x = x0; x < x1; x++) {
    if (A(x, y) <= 128) continue
    if (last >= 0 && x - last > 1 && x - last <= 10) {
      const a = (last + y * W) * 4, b = (x + y * W) * 4
      for (let g = last + 1; g < x; g++) {
        const i = (y * W + g) * 4, t = (g - last) / (x - last)
        for (let c = 0; c < 3; c++) data[i + c] = Math.round(data[a + c] * (1 - t) + data[b + c] * t)
        data[i + 3] = 255; filled++
      }
    }
    last = x
  }
  for (let x = x0; x < x1; x++) {
    const i = (y * W + x) * 4, l = (data[i] + data[i + 1] + data[i + 2]) / 3
    if (data[i + 3] && l > 34) for (let c = 0; c < 3; c++) data[i + c] = Math.round(data[i + c] * 34 / l)
  }
}
await sharp(data, { raw: { width: W, height: info.height, channels: 4 } }).webp({ quality: 92, alphaQuality: 100 }).toFile(ROOT + FILE)
console.log('filled', filled, 'px')
