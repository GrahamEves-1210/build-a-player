// PLAY in the Build-A-Player lettering (owner 12-16: "make play button like buildaplayer text logo"): the letters P L A Y
// cut straight out of the one-line wordmark's PLAYER (public/brand/wordmark/build-a-player-line.webp), its own face,
// edge and shadow, nothing redrawn. Writes public/brand/wordmark/play*.webp (lossless).
// And the same letters in black for the silver key (owner 12-16: "make play button white silvery like text and play
// black"): the face of each letter (its light pixels, the shadow and the dark edge dropped), filled near-black, with the
// face's own anti-aliased edge. Writes public/brand/wordmark/play-black*.webp.
// Run from the repo root: node scripts/brand/play-word.mjs
import { createRequire } from 'module'
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const SRC = 'public/brand/wordmark/build-a-player-line.webp'
const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const W = info.width, H = info.height
// the columns the lettering (with its shadow) uses: BU, ILD, A, then PLAYER as P+L+A (joined by the shadow), Y, E, R
const runs = []; let s = -1
for (let x = 0; x <= W; x++) {
  let a = 0; if (x < W) for (let y = 0; y < H; y++) a = Math.max(a, data[(y * W + x) * 4 + 3])
  if (a > 24 && s < 0) s = x
  if (!(a > 24) && s >= 0) { runs.push([s, x]); s = -1 }
}
if (runs.length !== 7) throw new Error(`expected 7 runs in the wordmark, found ${runs.length}`)
const [pla, y] = runs.slice(3)              // PLA, Y (then E, R)
const left = pla[0] - 2, right = y[1] + 1   // up to the gap after Y: E's shadow starts past it
const buf = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left, top: 0, width: right - left, height: H }).png().toBuffer()
await sharp(buf).webp({ lossless: true, effort: 6 }).toFile('public/brand/wordmark/play.webp')
for (const w of [120, 240, 360]) await sharp(buf).resize(w, null, { kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }).toFile(`public/brand/wordmark/play-${w}.webp`)
// black: coverage read off the face's lightness (the face is 202-243 grey, its edge and shadow under 60)
const cut = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const k = Buffer.alloc(cut.data.length)
for (let i = 0; i < cut.data.length; i += 4) {
  const lum = (cut.data[i] + cut.data[i + 1] + cut.data[i + 2]) / 3
  const cov = Math.max(0, Math.min(1, (lum - 70) / 120)) * cut.data[i + 3] / 255
  k[i] = 11; k[i + 1] = 13; k[i + 2] = 16; k[i + 3] = Math.round(cov * 255)
}
const black = await sharp(k, { raw: { width: cut.info.width, height: cut.info.height, channels: 4 } }).png().toBuffer()
await sharp(black).webp({ lossless: true, effort: 6 }).toFile('public/brand/wordmark/play-black.webp')
for (const w of [120, 240, 360]) await sharp(black).resize(w, null, { kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }).toFile(`public/brand/wordmark/play-black-${w}.webp`)
console.log('play', right - left, H)
