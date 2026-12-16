// The icon, a try (owner 12-16: "final icon, try making it the green hexagons and brown goat head"): his icon art
// (assets/brand-src/goat-icon-source.png, untouched) with the three red hexagons taken to the game's green, #00C28A,
// and the goat's head in the brown of the lockup's BROWN HEAD figure (public/brand/goat/goat-brown.webp, the same cut
// laid back over the art). Writes assets/brand-src/goat-icon-green-brown.png (the art's own size).
// Run from the repo root: node scripts/brand/icon-green-brown.mjs
// (other mixes, for a comparison sheet: ICON_HEAD=goat|goat-gray|goat-brown ICON_HEX=red|<rrggbb> ICON_BG=green|<rrggbb> ICON_OUT=<file>)
import { createRequire } from 'module'
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const src = await sharp('assets/brand-src/goat-icon-source.png').removeAlpha().raw().toBuffer({ resolveWithObject: true })
const W = src.info.width, H = src.info.height, d = src.data
const goat = await sharp('public/brand/goat/goat.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const HEAD = process.env.ICON_HEAD || 'goat-brown', HEX = (process.env.ICON_HEX && process.env.ICON_HEX !== 'red' ? process.env.ICON_HEX : '00C28A').match(/../g).map(h => parseInt(h, 16)), OUT = process.env.ICON_OUT || 'assets/brand-src/goat-icon-green-brown.png'
const brown = await sharp(`public/brand/goat/${HEAD}.webp`).ensureAlpha().raw().toBuffer()
const GW = goat.info.width, GH = goat.info.height
// another field (ICON_BG=<rrggbb>, the colour its lighter stripe takes): the art's field is the only pure green in
// it, so each pixel's green over its red and blue is the field showing through, and that part takes the new colour
// at the same depth (the stripes, the shading and the soft edges round the goat all carry over)
const src0 = Buffer.from(d)   // (the goat is matched against the art as drawn)
if (process.env.ICON_BG && process.env.ICON_BG !== 'green') {
  const C = process.env.ICON_BG.match(/../g).map(h => parseInt(h, 16))
  for (let i = 0; i < W * H; i++) { const o = i * 3, r = d[o], g = d[o + 1], b = d[o + 2], m = Math.max(r, b), e = g - m; if (e < 6) continue; const f = e / 165; d[o] = Math.min(255, Math.round(m + C[0] * f)); d[o + 1] = Math.min(255, Math.round(m + C[1] * f)); d[o + 2] = Math.min(255, Math.round(m + C[2] * f)) }
}
// where the cut sits in the art: the place its solid pixels match best (searched round where it was cut from)
let best = [0, 0, Infinity]
const cost = (ox, oy, step) => { let s = 0, n = 0; for (let y = 20; y < 380; y += step) for (let x = 60; x < GW - 60; x += step) { const g = (y * GW + x) * 4; if (goat.data[g + 3] < 250) continue; const i = ((y + oy) * W + x + ox) * 3; s += Math.abs(src0[i] - goat.data[g]) + Math.abs(src0[i + 1] - goat.data[g + 1]) + Math.abs(src0[i + 2] - goat.data[g + 2]); n++ } return s / n }
for (let oy = 560; oy <= 640; oy += 4) for (let ox = 580; ox <= 660; ox += 4) { const c = cost(ox, oy, 9); if (c < best[2]) best = [ox, oy, c] }
const [bx, by] = best; best = [bx, by, Infinity]
for (let oy = by - 5; oy <= by + 5; oy++) for (let ox = bx - 5; ox <= bx + 5; ox++) { const c = cost(ox, oy, 3); if (c < best[2]) best = [ox, oy, c] }
const [OX, OY] = best
console.log('goat cut at', OX, OY, 'mean diff', best[2].toFixed(2))
// the brown head: the changed pixels of the brown figure, above the lettering, laid over the art
let n = 0
for (let y = 0; y < 400; y++) for (let x = 0; x < GW; x++) {
  const g = (y * GW + x) * 4; if (goat.data[g + 3] < 128) continue
  if (goat.data[g] === brown[g] && goat.data[g + 1] === brown[g + 1] && goat.data[g + 2] === brown[g + 2]) continue
  const i = ((y + OY) * W + x + OX) * 3, a = goat.data[g + 3] / 255
  for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] + (brown[g + k] - goat.data[g + k]) * a)
  n++
}
// the hexagons: every red pixel of the art is a badge's (the ball is brown, not red); white marks and edges kept
const TO = HEX; let m = 0
const done = new Uint8Array(W * H)
for (let i = 0; i < W * H; i++) {
  const o = i * 3, r = d[o], g = d[o + 1], b = d[o + 2]
  if (process.env.ICON_HEX === 'red') break
  if (!(r > 150 && r - Math.max(g, b) > 60 && Math.abs(g - b) < 40)) continue
  const a = Math.min(g, b) / 255, s = a >= 0.999 ? 1 : Math.max(0, Math.min(1.15, (r - a * 255) / ((1 - a) * 252)))
  for (let k = 0; k < 3; k++) d[o + k] = Math.round(Math.max(0, Math.min(255, a * 255 + (1 - a) * TO[k] * s)))
  done[i] = 1; m++
}
// (the hexagons' soft edges: a red that is half field or half shadow missed the test above and stood as a thin red
// rim. Within 4px of a badge, anything still leaning red takes the green at its own depth)
const near = i => { const x = i % W, y = (i - x) / W; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && done[Y * W + X] === 1) return true } return false }
let e = 0
for (let i = 0; i < W * H && process.env.ICON_HEX !== 'red'; i++) {
  if (done[i]) continue
  const o = i * 3, r = d[o], g = d[o + 1], b = d[o + 2]
  if (!(r - g > 12 && r - b > 12 && r > 40) || !near(i)) continue
  const red = Math.min(1, (r - Math.max(g, b)) / 200), s = r / 252   // how much of the pixel is the badge's red, and how lit
  for (let k = 0; k < 3; k++) d[o + k] = Math.round(d[o + k] * (1 - red) + TO[k] * s * red)
  d[o] = Math.min(d[o], Math.round(Math.max(d[o + 1], d[o + 2]) * 0.6))   // (no red left over)
  done[i] = 2; e++
}
console.log('edge pixels', e)
console.log('head pixels', n, 'badge pixels', m)
await sharp(d, { raw: { width: W, height: H, channels: 3 } }).png({ compressionLevel: process.env.ICON_OUT ? 3 : 9 }).toFile(OUT)
if (process.argv[2]) await sharp(d, { raw: { width: W, height: H, channels: 3 } }).extract({ left: 440, top: 440, width: 1140, height: 1140 }).resize(900).png().toFile(process.argv[2])
