// The receiver's and tight end's football read wet (owner 12-16): the unlit picture (base) has white streaks of
// reflection baked across the top of the ball, where the running back's ball is matte leather. Takes the streaks back
// to the leather's own brown inside the ball's outline (dim-ball), above the laces; a trace of sheen stays. Nothing
// else in the picture changes.
// Run once from the repo root: node scripts/fig3d/matte-ball.mjs
import { createRequire } from 'module'
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const SHEEN = 0.12   // how much of a streak stays
for (const f of ['wr', 'te']) {
  const dir = `public/fig3d/${f}`
  const { data, info } = await sharp(`${dir}/base.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const ball = await sharp(`${dir}/dim-ball.webp`).ensureAlpha().resize(W, H, { kernel: 'cubic' }).extractChannel(3).raw().toBuffer()
  // the ball's box, and its leather: the median of its saturated pixels
  let y0 = H, y1 = 0; const rs = [], gs = [], bs = []
  for (let i = 0; i < W * H; i++) if (ball[i] > 200) { const y = Math.floor(i / W); y0 = Math.min(y0, y); y1 = Math.max(y1, y); const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; if (r - b > 40 && b < 50) { rs.push(r); gs.push(g); bs.push(b) } }
  const med = a => a.sort((p, q) => p - q)[a.length >> 1], L = [med(rs), med(gs), med(bs)]
  const laces = y0 + (y1 - y0) * 0.52; let n = 0
  for (let i = 0; i < W * H; i++) {
    const m = ball[i] / 255, y = Math.floor(i / W); if (!m || y > laces) continue
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]
    const w = Math.max(0, Math.min(1, (b - L[2] - 6) / 50)) * (1 - SHEEN) * m * Math.min(1, (laces - y) / 12)   // (white shows in the blue first)
    if (!w) continue
    data[i * 4] = Math.round(r + (L[0] - r) * w); data[i * 4 + 1] = Math.round(g + (L[1] - g) * w); data[i * 4 + 2] = Math.round(b + (L[2] - b) * w); n++
  }
  await sharp(data, { raw: { width: W, height: H, channels: 4 } }).webp({ lossless: true, effort: 6 }).toFile(`${dir}/base.webp`)
  console.log(f, 'leather', L, 'pixels', n)
}
