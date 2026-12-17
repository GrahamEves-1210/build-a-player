// The goat's head alone, for the talking portrait (components/app/GoatSays.jsx): lossless webp made from the two
// head cuts in assets/brand-src (closed mouth, and the open-mouth frame once it exists). The cuts are only read.
//   node scripts/brand/goat-head.mjs
//   -> public/brand/goat/goat-head-brown.webp (+ -236), goat-head-brown-talk.webp (+ -236)
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const sharp = createRequire(path.join(root, 'package.json'))('sharp')
const SRC = path.join(root, 'assets/brand-src'), OUT = path.join(root, 'public/brand/goat')

for (const [cut, name] of [['goat-head-brown-cut.png', 'goat-head-brown'], ['goat-head-brown-talk-cut.png', 'goat-head-brown-talk']]) {
  const src = path.join(SRC, cut)
  if (!existsSync(src)) { console.log('skip (no source yet):', cut); continue }
  const { width, height } = await sharp(src).metadata()
  await sharp(src).webp({ lossless: true, effort: 6 }).toFile(path.join(OUT, `${name}.webp`))
  const w = Math.round(width / 2)
  await sharp(src).resize({ width: w, kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }).toFile(path.join(OUT, `${name}-${w}.webp`))
  console.log(`${name}.webp ${width}x${height}, ${name}-${w}.webp`)
}
