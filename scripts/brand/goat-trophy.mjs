// The GOAT trophy: the brand goat's head (public/brand/goat/goat-head-brown.webp; owner 12-18: the head, not the bust
// holding the football) cast in polished gold (the head alone, no plinth: owner 12-18), for
// the GOAT counter (lib/progress.js goats; the Profile showcase and the season / career celebrations, GoatTrophy.jsx).
// The goat's own shading is read as a height map and gradient-mapped onto gold, with a key light from the top left and
// an embossed rim off its silhouette. The source art is only read.
//   node scripts/brand/goat-trophy.mjs
//   -> public/brand/goat/goat-trophy.webp (840 wide) + goat-trophy-420.webp + goat-trophy-210.webp + goat-trophy-64.webp (the row badge)
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const sharp = createRequire(path.join(root, 'package.json'))('sharp')
const SRC = path.join(root, 'public/brand/goat/goat-head-brown.webp'), OUT = path.join(root, 'public/brand/goat')

// gold, dark to light (a gradient map: luminance in, metal out)
const STOPS = [[0, [34, 19, 4]], [0.16, [74, 45, 10]], [0.34, [128, 86, 22]], [0.52, [190, 140, 44]], [0.68, [226, 182, 80]], [0.82, [245, 214, 128]], [0.93, [253, 238, 186]], [1, [255, 251, 236]]]
const gold = v => {
  v = Math.max(0, Math.min(1, v))
  for (let i = 1; i < STOPS.length; i++) {
    const [b, cb] = STOPS[i]
    if (v <= b) { const [a, ca] = STOPS[i - 1], t = (v - a) / (b - a); return ca.map((x, k) => x + (cb[k] - x) * t) }
  }
  return STOPS[STOPS.length - 1][1]
}

const src = sharp(SRC).ensureAlpha()
const { width: W, height: H } = await src.metadata()
const rgba = await src.clone().raw().toBuffer()
const lum = Buffer.alloc(W * H), alpha = Buffer.alloc(W * H)
for (let i = 0; i < W * H; i++) {
  const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2]
  lum[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b); alpha[i] = rgba[i * 4 + 3]
}
const blur = async (buf, sigma) => sharp(buf, { raw: { width: W, height: H, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer()
const aSoft = await blur(alpha, 9), aTight = await blur(alpha, 2.4), lSoft = await blur(lum, 1.6), lWide = await blur(lum, 14)
const at = (buf, x, y) => buf[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))] / 255

const out = Buffer.alloc(W * H * 4)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x
  if (!alpha[i]) continue
  const l = lum[i] / 255
  // detail: the art's own shading, local contrast lifted so the dark jersey still reads as modelled metal
  const local = l - at(lWide, x, y)
  const base = Math.min(1, l / 0.5)
  // a rounded body: the silhouette's soft alpha as height, lit from the top left; the art's lines as engraving
  const d = 5, rim = (at(aSoft, x - d, y - d) - at(aSoft, x + d, y + d)) + 0.6 * (at(aTight, x - 2, y - 2) - at(aTight, x + 2, y + 2))
  const eng = at(lSoft, x - 2, y - 2) - at(lSoft, x + 2, y + 2)
  const key = 0.5 - (x / W) * 0.34 - (y / H) * 0.36            // the key light falls off down and to the right
  const v0 = 0.3 + 0.34 * base + 1.25 * local + 1.15 * rim + 1.4 * eng + key * 0.8
  const v = 0.52 + (v0 - 0.55) * 1.35   // (more contrast: polished metal runs deep shadow to near-white)
  // a specular band across the body (a polished statue catches one)
  const band = Math.exp(-(((x - W * 0.62) * 0.55 + (y - H * 0.42)) ** 2) / (2 * 70 ** 2)) * 0.12
  const [r, g, b] = gold(v + band)
  out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = alpha[i]
}
const goat = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer()

// (no plinth since 12-18, owner: "just get rid of the platform, the goats will be the gold goat head")
const full = await sharp(goat).resize({ width: 840, kernel: 'lanczos3' }).png().toBuffer()
const trimmed = await sharp(full).trim({ threshold: 1 }).png().toBuffer()
const { width: tw, height: th } = await sharp(trimmed).metadata()
await sharp(trimmed).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(path.join(OUT, 'goat-trophy.webp'))
for (const w of [420, 210, 64]) await sharp(trimmed).resize({ width: w, kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(path.join(OUT, `goat-trophy-${w}.webp`))
console.log(`goat-trophy.webp ${tw}x${th}, -420, -210, -64`)
