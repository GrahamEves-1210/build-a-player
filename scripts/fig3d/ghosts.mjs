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
  if (!CLAY) {
    // a ghost is one solid shape: the cage's slits and the pinholes round a helmet are closed (owner 12-16: "little gaps
    // around helmet" on the DL). Slits open to the outside are bridged (grow 5px, shrink 5px), then any hole left that
    // is small (not the room between an arm and the body) is filled
    const R = 5, N = W * H, al = new Uint8Array(N); for (let i = 0; i < N; i++) al[i] = out[i * 4 + 3]
    const pass = (src, pick) => { const t = new Uint8Array(N), d = new Uint8Array(N)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = src[y * W + x]; for (let k = Math.max(0, x - R); k <= Math.min(W - 1, x + R); k++) v = pick(v, src[y * W + k]); t[y * W + x] = v }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = t[y * W + x]; for (let k = Math.max(0, y - R); k <= Math.min(H - 1, y + R); k++) v = pick(v, t[k * W + x]); d[y * W + x] = v }
      return d }
    const closed = pass(pass(al, Math.max), Math.min)
    // (not within reach of the picture's edge: the shrink can't see past it, and would leave a nub where the figure touches it)
    const inner = i => { const x = i % W, y = (i - x) / W; return x >= R && y >= R && x < W - R && y < H - R }
    for (let i = 0; i < N; i++) if (closed[i] > al[i] && inner(i)) al[i] = closed[i]
    // holes: clear pixels the outside can't reach
    const seen = new Uint8Array(N), stack = []
    const push = i => { if (!seen[i] && al[i] < 128) { seen[i] = 1; stack.push(i) } }
    for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x) } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1) }
    while (stack.length) { const i = stack.pop(), x = i % W; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < N - W) push(i + W) }
    const MAX = N * 0.0012
    for (let s0 = 0; s0 < N; s0++) { if (seen[s0] || al[s0] >= 128) continue
      const comp = [s0]; seen[s0] = 2; for (let q = 0; q < comp.length; q++) { const i = comp[q], x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && al[j] < 128) { seen[j] = 2; comp.push(j) } }
      if (comp.length <= MAX) for (const i of comp) al[i] = 255 }
    // (and the soft rim a filled hole leaves behind)
    const again = pass(pass(al, Math.max), Math.min); for (let i = 0; i < N; i++) if (again[i] > al[i] && inner(i)) al[i] = again[i]
    for (let i = 0; i < N; i++) if (al[i] !== out[i * 4 + 3]) { out[i * 4] = FLAT[0]; out[i * 4 + 1] = FLAT[1]; out[i * 4 + 2] = FLAT[2]; out[i * 4 + 3] = al[i] }
  }
  const box = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }
  const cut = sharp(out, { raw: { width: W, height: H, channels: 4 } }).extract(box)
  const big = Math.min(960, box.height)
  await cut.clone().resize({ height: big, kernel: 'lanczos3' }).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(`public/ghost/${name}.webp`)
  await cut.clone().resize({ height: 480, kernel: 'lanczos3' }).webp({ quality: 86, alphaQuality: 100, effort: 6 }).toFile(`public/ghost/${name}-480.webp`)
  console.log(name, W, H, 'cut', box.width, box.height, 'ratio', (box.width / box.height).toFixed(3))
}
