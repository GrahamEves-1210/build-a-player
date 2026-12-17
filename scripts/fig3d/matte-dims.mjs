// node scripts/fig3d/matte-dims.mjs [k=0.2]: the bare (unpainted) figure reads matte, not glossy (owner 12-17: "the players'
// uncoloured silhouettes of their helmets/faces are too shiny and reflective").
// Each dim-*.webp was flat black shown at .52 opacity (index.css .qb3d-dim), so a part with no colour yet kept half its
// gloss. This bakes the .52 into the layer's own alpha (shown at full opacity: .qb3d-dim--matte) and, where the gloss
// (shine.webp, a screen layer under the dims) lifts the lit figure, darkens further so only `k` of that gloss is left.
// A filled slot drops its dim layer, so painted parts keep their look exactly. No new layers.
// Reads the dims as they were before this bake (git REV), so it can be run again with another k.
import { createRequire } from 'module'
import { execSync } from 'child_process'
import fs from 'fs'
const ROOT = new URL('../../', import.meta.url).pathname
const sharp = createRequire(ROOT + 'package.json')('sharp')
const REV = '1df029db'   // the last commit with the plain black dims
const K = +(process.argv[2] ?? 0.2)
const OUT = process.env.OUT   // (a folder to write to instead, for a look first)
const DIM = 0.52, BALL = 0.62   // the old CSS opacities
const FIGS = ['qb3d', 'fig3d/rb', 'fig3d/wr', 'fig3d/te', 'fig3d/ol', 'fig3d/dl', 'fig3d/lb', 'fig3d/db', 'fig3d/k']
const git = p => execSync(`git -C "${ROOT}" show ${REV}:${p}`, { maxBuffer: 1 << 28 })
const raw = async (buf, w, h) => (await sharp(buf).resize(w, h, { kernel: 'cubic', fit: 'fill' }).ensureAlpha().raw().toBuffer())
for (const f of FIGS) {
  const dir = `public/${f}/`
  const dims = fs.readdirSync(ROOT + dir).filter(n => /^dim-.*\.webp$/.test(n))
  const m = await sharp(git(dir + dims[0])).metadata(), W = m.width, H = m.height
  // the lit, unpainted figure at the dims' size: base x shade, colour-dodged by lift; then the gloss screened over it
  const [base, shade, lift, shine] = await Promise.all(['base', 'shade', 'lift', 'shine'].map(n => raw(git(dir + n + '.webp'), W, H)))
  const hard = fs.existsSync(ROOT + dir + 'hard.webp') ? await raw(git(dir + 'hard.webp'), W, H) : null   // (QB: parts drawn over the gloss)
  const left = new Float32Array(W * H)   // the share of the lit figure left after the bake, before the old .48
  for (let p = 0; p < W * H; p++) {
    const i = p * 4
    let b = 0, s = 0
    for (let c = 0; c < 3; c++) {
      const b1 = (base[i + c] / 255) * (shade[i + c] / 255 * shade[i + 3] / 255 + 1 - shade[i + 3] / 255)
      const l = lift[i + c] / 255 * lift[i + 3] / 255
      const b2 = Math.min(1, l >= 1 ? 1 : b1 / (1 - l))
      const g = shine[i + c] / 255 * shine[i + 3] / 255 * (hard ? 1 - hard[i + 3] / 255 : 1)
      b += b2; s += 1 - (1 - b2) * (1 - g)
    }
    left[p] = s > 0.003 ? Math.min(1, (b + K * (s - b)) / s) : 1
  }
  for (const n of dims) {
    const src = git(dir + n), { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const op = n === 'dim-ball.webp' ? BALL : DIM
    const out = Buffer.alloc(data.length)
    for (let p = 0; p < W * H; p++) {
      const a = data[p * 4 + 3] / 255
      // full coverage: 1 - .48 x left; a soft edge keeps its share
      out[p * 4 + 3] = Math.round(255 * a * (1 - (1 - op) * left[p]))
    }
    await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ lossless: true }).toFile(OUT ? (fs.mkdirSync(`${OUT}/${f}`, { recursive: true }), `${OUT}/${f}/${n}`) : ROOT + dir + n)
  }
  console.log(f, dims.length, 'dims')
}
