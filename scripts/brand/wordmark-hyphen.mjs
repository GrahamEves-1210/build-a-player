// BUILD-A-PLAYER on one line with small hyphens (owner 12-16: "one line with small hyphens, equally sized text"):
// the three words of the one-line cut (public/brand/wordmark/build-a-player-line.webp, already one height), set a
// little apart, with a short bar in the letters' own silver between them. Writes public/brand/goat/line*.webp.
// Run from the repo root: node scripts/brand/wordmark-hyphen.mjs
import { createRequire } from 'module'
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const { data, info } = await sharp('public/brand/wordmark/build-a-player-line.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const W = info.width, H = info.height
const used = x => { for (let y = 0; y < H; y++) if (data[(y * W + x) * 4 + 3] > 24) return true; return false }
// the words: runs of used columns split by the two widest gaps
const runs = []; let s = -1
for (let x = 0; x <= W; x++) { const u = x < W && used(x); if (u && s < 0) s = x; if (!u && s >= 0) { runs.push([s, x]); s = -1 } }
const gaps = runs.slice(1).map((r, i) => ({ i, w: r[0] - runs[i][1] })).sort((a, b) => b.w - a.w).slice(0, 2).map(g => g.i).sort((a, b) => a - b)
const words = [[runs[0][0], runs[gaps[0]][1]], [runs[gaps[0] + 1][0], runs[gaps[1]][1]], [runs[gaps[1] + 1][0], runs.at(-1)[1]]]
// the letters' face and edge colours, read off the middle of a stroke and its outline
const px = (x, y) => Array.from(data.subarray((y * W + x) * 4, (y * W + x) * 4 + 4))
console.log('words', words, 'gaps', words[1][0] - words[0][1], words[2][0] - words[1][1], 'face', px(words[0][0] + 14, 20), px(words[0][0] + 14, H - 30), 'edge', px(words[0][0] + 1, 70))
const GAP = 56, HW = 40, HH = 24, PAD = 4   // the space between words, the hyphen's width and height
const OW = PAD * 2 + words.reduce((n, w) => n + w[1] - w[0], 0) + GAP * 2
const parts = []; let x = PAD; const hy = []
for (let i = 0; i < 3; i++) { const [a, b] = words[i]; parts.push({ input: await sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left: a, top: 0, width: b - a, height: H }).png().toBuffer(), left: x, top: 0 }); x += b - a; if (i < 2) { hy.push(x + (GAP - HW) / 2); x += GAP } }
const cy = Math.round(H * 0.5 - HH / 2)
const bars = hy.map(hx => `<rect x="${hx}" y="${cy}" width="${HW}" height="${HH}" rx="6" fill="url(#f)" stroke="#8d8f92" stroke-width="2.5"/><rect x="${hx + 3.5}" y="${cy + 3.5}" width="${HW - 7}" height="${HH - 7}" rx="3.5" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.5"/>`).join('')
const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${OW}" height="${H}"><defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ececec"/><stop offset="1" stop-color="#d6d6d6"/></linearGradient></defs>${bars}</svg>`)
const out = sharp({ create: { width: OW, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([...parts, { input: svg, left: 0, top: 0 }])
const buf = await out.png().toBuffer()
await sharp(buf).webp({ lossless: true, effort: 6 }).toFile('public/brand/goat/line.webp')
for (const w of [380, 760]) await sharp(buf).resize(w, null, { kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }).toFile(`public/brand/goat/line-${w}.webp`)
console.log('line', OW, H)
