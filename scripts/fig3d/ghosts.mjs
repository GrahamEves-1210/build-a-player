// Home's ghost figures, remade from the new figures (owner 12-16): each position's lit-model figure cut to its
// outline and trimmed to its edges, as a flat grey ghost (or, `clay`, a pale mannequin shaped by the model's own
// light: its shade, key light and gloss layers). One picture a figure, so Home shows
// it at once and the built site has it too (the lit build figures themselves are dev-only, lib/fig3d.js).
// Run from the repo root: node scripts/fig3d/ghosts.mjs   -> public/ghost/<figure>.webp (+ -480 for phones)
import { createRequire } from 'module'
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const FIGS = { qb: 'public/qb3d', rb: 'public/fig3d/rb', wr: 'public/fig3d/wr', te: 'public/fig3d/te', ol: 'public/fig3d/ol', dl: 'public/fig3d/dl', lb: 'public/fig3d/lb', db: 'public/fig3d/db', k: 'public/fig3d/k', bkt: 'public/fig3d/bkt', st: 'public/fig3d/st' }
const DARK = [34, 40, 52], LIGHT = [236, 240, 246]   // the mannequin's shadow and its lit side: cool greys
// flat (the default, owner 12-16: "just make ghosts with the new silhouettes", the shaded mannequin's detail read
// weird): the new figure's outline in one grey, like the ghosts before it. `node scripts/fig3d/ghosts.mjs clay` bakes
// the shaded mannequin instead
const CLAY = process.argv[2] === 'clay', FLAT = [196, 202, 209]
const only = CLAY ? process.argv[3] : process.argv[2]
for (const [name, dir] of Object.entries(FIGS)) {
  if (only && only !== name) continue
  const base = await sharp(`${dir}/base.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = base.info.width, H = base.info.height
  const lay = async n => (await sharp(`${dir}/${n}.webp`).ensureAlpha().resize(W, H, { fit: 'fill' }).raw().toBuffer())
  const shade = await lay('shade'), lift = await lay('lift'), shine = await lay('shine')
  const out = Buffer.alloc(W * H * 4)
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (let i = 0; i < W * H; i++) {
    const a = base.data[i * 4 + 3]; if (a < 6) continue
    const lum = (d, wA = true) => { const al = wA ? d[i * 4 + 3] / 255 : 1; return (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255 * al }
    // the light on the form, the key light's extra and the gloss on top; the unlit picture's own darks (seams, cage
    // bars, laces, gloves) keep their lines
    const s = lum(shade), l = lum(lift), g = lum(shine), b = lum(base.data, false)
    let v = 0.06 + 0.8 * Math.pow(s, 2.6)
    v = Math.min(1, v / Math.max(0.35, 1 - 0.8 * l))
    v = 1 - (1 - v) * (1 - 0.7 * g)
    v *= 0.78 + 0.22 * Math.min(1, b / 0.12)
    const o = i * 4
    if (!CLAY) { out[o] = FLAT[0]; out[o + 1] = FLAT[1]; out[o + 2] = FLAT[2]; out[o + 3] = a } else {
    out[o] = Math.round(DARK[0] + (LIGHT[0] - DARK[0]) * v); out[o + 1] = Math.round(DARK[1] + (LIGHT[1] - DARK[1]) * v); out[o + 2] = Math.round(DARK[2] + (LIGHT[2] - DARK[2]) * v); out[o + 3] = a }
    if (a > 40) { const x = i % W, y = (i - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  const box = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }
  const cut = sharp(out, { raw: { width: W, height: H, channels: 4 } }).extract(box)
  const big = Math.min(960, box.height)
  await cut.clone().resize({ height: big, kernel: 'lanczos3' }).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(`public/ghost/${name}.webp`)
  await cut.clone().resize({ height: 480, kernel: 'lanczos3' }).webp({ quality: 86, alphaQuality: 100, effort: 6 }).toFile(`public/ghost/${name}-480.webp`)
  console.log(name, W, H, 'cut', box.width, box.height, 'ratio', (box.width / box.height).toFixed(3))
}
