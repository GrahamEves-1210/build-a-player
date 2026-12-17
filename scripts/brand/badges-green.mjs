// The lockup's three badges in football's green (owner 12-16: "back to the green and change hexagons to same color"):
// the art's red hexagons with the red taken to the game's jade, #00C28A, the shading on each face and the white marks
// inside kept as drawn. Writes public/brand/goat/badge-*-jade*.webp beside the red ones.
// Run from the repo root: node scripts/brand/badges-green.mjs
import { createRequire } from 'module'
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const RED = 252
// (blue, #0057c4 (cobalt, owner 12-16; it was #004bd4), is the lockup's colour: owner 12-16, "going with brown head, one line, blue"; the green ones stay beside them)
for (const [tag, TO] of [['jade', [0x00, 0xC2, 0x8A]], ['blue', [0x00, 0x57, 0xC4]]]) for (const [name, small] of [['badge-arm', [75, 150]], ['badge-bolt', [46, 92]], ['badge-brain', [75, 150]]]) {
  const { data, info } = await sharp(`public/brand/goat/${name}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < info.width * info.height; i++) {
    const o = i * 4, r = data[o], g = data[o + 1], b = data[o + 2]
    if (!data[o + 3]) continue
    // a pixel is white mixed with the shaded red: a = how white (its green and blue), s = the red's shade
    const a = Math.min(g, b) / 255, s = a >= 0.999 ? 1 : Math.max(0, Math.min(1.15, (r - a * 255) / ((1 - a) * RED)))
    if (r - Math.min(g, b) < 14 && a < 0.2) continue   // (the dark soft shadow under a badge: neither red nor white, left alone)
    for (let k = 0; k < 3; k++) data[o + k] = Math.round(Math.max(0, Math.min(255, a * 255 + (1 - a) * TO[k] * s)))
  }
  const im = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
  await im.clone().webp({ lossless: true, effort: 6 }).toFile(`public/brand/goat/${name}-${tag}.webp`)
  for (const w of small) await im.clone().resize(w, null, { kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }).toFile(`public/brand/goat/${name}-${tag}-${w}.webp`)
  console.log(tag, name, info.width, info.height)
}
