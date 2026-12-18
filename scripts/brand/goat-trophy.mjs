// The GOAT trophy: the brand goat's head (public/brand/goat/goat-head-brown.webp; owner 12-18: the head, not the bust
// holding the football) cast in polished gold and stood on a plinth, for
// the GOAT counter (lib/progress.js goats; the Profile showcase and the season / career celebrations, GoatTrophy.jsx).
// The goat's own shading is read as a height map and gradient-mapped onto gold, with a key light from the top left and
// an embossed rim off its silhouette; the plinth is drawn here. The source art is only read.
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

// the plinth: a gold collar, a black lacquered block with gold edges and a gold plate, a gold foot
const CW = 840, GW = 540, GH = Math.round(H * GW / W), TOP = 18, PY = TOP + GH - 34, CH = PY + 250
const plinth = `<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${CH}">
  <defs>
    <linearGradient id="g" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#6b4510"/><stop offset=".18" stop-color="#c99a3c"/><stop offset=".34" stop-color="#fbe7a4"/>
      <stop offset=".5" stop-color="#d9ab4c"/><stop offset=".74" stop-color="#8a5c17"/><stop offset=".9" stop-color="#d6a84a"/><stop offset="1" stop-color="#5a3a0c"/>
    </linearGradient>
    <linearGradient id="gv" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff3c8" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a1804" stop-opacity=".45"/></linearGradient>
    <linearGradient id="blk" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#060606"/><stop offset=".22" stop-color="#2a2a2c"/><stop offset=".36" stop-color="#3a3a3d"/><stop offset=".55" stop-color="#141415"/><stop offset="1" stop-color="#050505"/>
    </linearGradient>
    <linearGradient id="blkv" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
  </defs>
  <!-- the collar the statue stands in -->
  <rect x="${CW / 2 - 250}" y="${PY}" width="500" height="34" rx="6" fill="url(#g)"/>
  <rect x="${CW / 2 - 250}" y="${PY}" width="500" height="34" rx="6" fill="url(#gv)"/>
  <!-- the block -->
  <path d="M${CW / 2 - 232} ${PY + 34} H${CW / 2 + 232} L${CW / 2 + 262} ${PY + 196} H${CW / 2 - 262} Z" fill="url(#blk)"/>
  <path d="M${CW / 2 - 232} ${PY + 34} H${CW / 2 + 232} L${CW / 2 + 262} ${PY + 196} H${CW / 2 - 262} Z" fill="url(#blkv)"/>
  <rect x="${CW / 2 - 232}" y="${PY + 34}" width="464" height="3" fill="#d9ab4c" opacity=".7"/>
  <!-- the plate -->
  <rect x="${CW / 2 - 130}" y="${PY + 84}" width="260" height="64" rx="4" fill="url(#g)"/>
  <rect x="${CW / 2 - 130}" y="${PY + 84}" width="260" height="64" rx="4" fill="url(#gv)"/>
  <rect x="${CW / 2 - 122}" y="${PY + 92}" width="244" height="48" rx="2" fill="none" stroke="#5a3a0c" stroke-opacity=".55" stroke-width="2"/>
  <!-- the foot -->
  <rect x="${CW / 2 - 280}" y="${PY + 196}" width="560" height="30" rx="5" fill="url(#g)"/>
  <rect x="${CW / 2 - 280}" y="${PY + 196}" width="560" height="30" rx="5" fill="url(#gv)"/>
</svg>`

const goatSized = await sharp(goat).resize({ width: GW, kernel: 'lanczos3' }).png().toBuffer()
const full = await sharp({ create: { width: CW, height: CH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: Buffer.from(plinth), top: 0, left: 0 }, { input: goatSized, top: TOP, left: Math.round((CW - GW) / 2) - 10 }])
  .png().toBuffer()
const trimmed = await sharp(full).trim({ threshold: 1 }).png().toBuffer()
const { width: tw, height: th } = await sharp(trimmed).metadata()
await sharp(trimmed).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(path.join(OUT, 'goat-trophy.webp'))
for (const w of [420, 210, 64]) await sharp(trimmed).resize({ width: w, kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(path.join(OUT, `goat-trophy-${w}.webp`))
console.log(`goat-trophy.webp ${tw}x${th}, -420, -210, -64`)
