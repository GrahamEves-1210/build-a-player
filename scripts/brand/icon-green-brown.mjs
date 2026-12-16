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
// a drawn background in place of the striped field (ICON_BG=turf|burst|lights|hex|slash): each pixel's share of
// field (its green over its red and blue, against the field's own green nearby) is taken out and the same share of
// the new picture put in, so the goat's, the badges' and the letters' soft edges carry over. The squircle's shape is
// the art's: outside it nothing is field
const BGS = {
  // a real field from above: mown bands, yard lines, hash marks
  turf: (x0, y0, w, h) => `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#17853a"/>${[0, 2, 4, 6].map(i => `<rect x="${x0}" y="${y0 + i * h / 7}" width="${w}" height="${h / 7}" fill="#1c9442"/>`).join('')}${[1, 2, 3, 4, 5, 6].map(i => `<rect x="${x0}" y="${y0 + i * h / 7 - 4}" width="${w}" height="8" fill="#fff" fill-opacity=".8"/>`).join('')}${Array.from({ length: 28 }, (_, k) => [0.36, 0.64].map(f => `<rect x="${x0 + w * f - 16}" y="${y0 + (k + 0.5) * h / 28 - 3}" width="32" height="6" fill="#fff" fill-opacity=".75"/>`).join('')).join('')}`,
  // rays from behind him, two greens
  burst: (x0, y0, w, h) => { const cx = x0 + w / 2, cy = y0 + h * 0.46, R = w; let p = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#0e7a2c"/>`; for (let k = 0; k < 16; k++) { const a0 = (k * 2) * Math.PI / 16, a1 = (k * 2 + 1) * Math.PI / 16; p += `<path d="M${cx} ${cy}L${cx + R * Math.cos(a0)} ${cy + R * Math.sin(a0)}L${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)}Z" fill="#19a23f"/>` } return p },
  // night game: navy, two banks of lights coming down from the corners
  lights: (x0, y0, w, h) => `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#0a1634"/><path d="M${x0 + w * 0.02} ${y0}L${x0 + w * 0.3} ${y0}L${x0 + w * 0.95} ${y0 + h}L${x0 + w * 0.35} ${y0 + h}Z" fill="#fff" fill-opacity=".08"/><path d="M${x0 + w * 0.98} ${y0}L${x0 + w * 0.7} ${y0}L${x0 + w * 0.05} ${y0 + h}L${x0 + w * 0.65} ${y0 + h}Z" fill="#fff" fill-opacity=".08"/><rect x="${x0}" y="${y0 + h * 0.72}" width="${w}" height="${h * 0.28}" fill="#0f7a34" fill-opacity=".9"/><rect x="${x0}" y="${y0 + h * 0.72 - 4}" width="${w}" height="8" fill="#fff" fill-opacity=".7"/>`,
  // the badges' own shape, as a quiet pattern on navy
  hex: (x0, y0, w, h) => { const r = w / 11, dx = r * Math.sqrt(3), dy = r * 1.5; let p = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#101c3d"/>`; for (let row = -1; row * dy < h + r; row++) for (let col = -1; col * dx < w + dx; col++) { const cx = x0 + col * dx + (row % 2 ? dx / 2 : 0), cy = y0 + row * dy, pts = Array.from({ length: 6 }, (_, k) => `${cx + r * 0.93 * Math.sin(k * Math.PI / 3)},${cy - r * 0.93 * Math.cos(k * Math.PI / 3)}`).join(' '); p += `<polygon points="${pts}" fill="${(row + col * 2) % 5 === 0 ? '#1b2c5c' : '#152349'}"/>` } return p },
  // charcoal with green slashes
  slash: (x0, y0, w, h) => `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#1b1e24"/>${[-0.25, 0.05, 0.35, 0.65, 0.95].map((f, k) => `<path d="M${x0 + w * f} ${y0 + h}L${x0 + w * (f + 0.14)} ${y0 + h}L${x0 + w * (f + 0.54)} ${y0}L${x0 + w * (f + 0.4)} ${y0}Z" fill="${k % 2 ? '#00C28A' : '#0d8f68'}"/>`).join('')}`,
}
const src0 = Buffer.from(d)   // (the goat is matched against the art as drawn)
if (BGS[process.env.ICON_BG]) {
  // the field's own green, block by block (8px): the greenest pixel of each block, spread over the blocks with none
  const B = 8, bw = Math.ceil(W / B), bh = Math.ceil(H / B), fe = new Float32Array(bw * bh), fc = new Float32Array(bw * bh * 3)
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 3, e = d[o + 1] - Math.max(d[o], d[o + 2]); if (e < 30) continue; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; const k = (y >> 3) * bw + (x >> 3); if (e > fe[k]) { fe[k] = e; fc[k * 3] = d[o]; fc[k * 3 + 1] = d[o + 1]; fc[k * 3 + 2] = d[o + 2] } }
  for (let pass = 0; pass < 40; pass++) { const e2 = Float32Array.from(fe), c2 = Float32Array.from(fc); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const k = y * bw + x; if (fe[k] >= 60) continue; let be = fe[k], bk = -1; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue; const q = Y * bw + X; if (fe[q] > be) { be = fe[q]; bk = q } } if (bk >= 0) { e2[k] = be; c2[k * 3] = fc[bk * 3]; c2[k * 3 + 1] = fc[bk * 3 + 1]; c2[k * 3 + 2] = fc[bk * 3 + 2] } } fe.set(e2); fc.set(c2) }
  const w = x1 - x0 + 1, h = y1 - y0 + 1
  const pic = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs>${BGS[process.env.ICON_BG](x0, y0, w, h)}<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#v)"/></svg>`)).removeAlpha().raw().toBuffer()
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 3, e = d[o + 1] - Math.max(d[o], d[o + 2]); if (e < 4) continue
    const k = (y >> 3) * bw + (x >> 3); if (fe[k] < 30) continue
    // (a pixel that is green and nothing else is all field, whichever stripe it stood on: the new picture, whole)
    if (d[o] < 46 && d[o + 2] < 46 && e > 55) { d[o] = pic[o]; d[o + 1] = pic[o + 1]; d[o + 2] = pic[o + 2]; continue }
    const a = Math.min(1, e / fe[k])
    for (let c = 0; c < 3; c++) d[o + c] = Math.max(0, Math.min(255, Math.round(d[o + c] - a * fc[k * 3 + c] + a * pic[o + c])))
  }
} else if (process.env.ICON_BG && process.env.ICON_BG !== 'green') {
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
