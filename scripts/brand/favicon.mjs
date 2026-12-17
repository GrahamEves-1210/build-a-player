// The site's favicon and home-screen icons with the goat (owner 12-16: "remake favicon with new goat mascot"): his
// head, cut from the icon art (assets/brand-src/goat-head-cut.png), large on the art's striped green field. No
// lettering: it can't be read at tab size. The tab icons are the head alone (below); the home-screen ones keep the
// field and fill the square (the phone rounds them itself).
// Run from the repo root: node scripts/brand/favicon.mjs
import { createRequire } from 'module'
import { writeFileSync } from 'fs'
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
// (the brown head, owner 12-16: the lockup's figure; made by scripts/brand/goat-variants.mjs. The black one, the
// art's own, is assets/brand-src/goat-head-cut.png)
const head = await sharp('assets/brand-src/goat-head-brown-cut.png').png().toBuffer({ resolveWithObject: true })
const S = 1024
const field = (round) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">
  <defs><clipPath id="c"><rect width="${S}" height="${S}" rx="${round}"/></clipPath>
  <linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient></defs>
  <g clip-path="url(#c)"><rect width="${S}" height="${S}" fill="#0a8f12"/>
  ${[0, 2, 4, 6].map(i => `<rect x="${Math.round(i * S / 7)}" width="${Math.ceil(S / 7)}" height="${S}" fill="#087310"/>`).join('')}
  <rect width="${S}" height="${S}" fill="url(#d)"/></g></svg>`)
const make = async (round, fill) => {
  // his head as wide as the tile allows, a hair of light around him so the dark head holds its edge on the green
  const w = Math.round(S * fill), hh = Math.round(w * head.info.height / head.info.width)
  const hd = await sharp(head.data).resize(w, hh, { kernel: 'lanczos3' }).modulate({ brightness: 1.12 }).png().toBuffer()
  const rim = await sharp(hd).extractChannel(3).blur(5).linear(1.6, 0).toBuffer()
  const rimImg = await sharp({ create: { width: w, height: hh, channels: 3, background: '#dfe6ec' } }).joinChannel(rim).png().toBuffer()
  const left = Math.round((S - w) / 2), top = Math.round((S - hh) / 2 + S * 0.02)
  return sharp(field(round)).composite([{ input: rimImg, left, top, blend: 'over' }, { input: hd, left, top }]).png().toBuffer()
}
const square = await make(0, 0.82)
// The tab icon is the head alone, no field (owner 12-16: "just the goat head cropped to the best you can to max
// size"): a square taken off the face so it fills the icon, the horns' sweep and the ear's tip running out of frame.
// The corners are rounded so the cut reads as a frame; a touch brighter with a hair of light so it holds on a dark tab.
const CROP = { left: 141, top: 57, width: 330, height: 330 }
const face = await sharp(head.data).extract(CROP).resize(S, S, { kernel: 'lanczos3' }).modulate({ brightness: 1.16 }).png().toBuffer()
const faceRim = await sharp({ create: { width: S, height: S, channels: 3, background: '#dfe6ec' } }).joinChannel(await sharp(face).extractChannel(3).blur(9).linear(1.5, 0).toBuffer()).png().toBuffer()
const frame = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" rx="${S * 0.2}"/></svg>`)
const tile = await sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: faceRim }, { input: face }, { input: frame, blend: 'dest-in' }]).png().toBuffer()
const png = (buf, n) => sharp(buf).resize(n, n, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer()
const out = { 'favicon-16x16.png': [tile, 16], 'favicon-32x32.png': [tile, 32], 'favicon-192x192.png': [tile, 192], 'apple-touch-icon.png': [square, 180], 'android-chrome-192x192.png': [square, 192], 'android-chrome-512x512.png': [square, 512] }
for (const [f, [b, n]] of Object.entries(out)) writeFileSync(`public/${f}`, await png(b, n))
// favicon.ico: 16, 32 and 48 as PNG entries
const ims = await Promise.all([16, 32, 48].map(n => png(tile, n)))
const hdr = Buffer.alloc(6 + 16 * ims.length); hdr.writeUInt16LE(0, 0); hdr.writeUInt16LE(1, 2); hdr.writeUInt16LE(ims.length, 4)
let off = hdr.length; [16, 32, 48].forEach((n, i) => { const o = 6 + 16 * i; hdr[o] = n; hdr[o + 1] = n; hdr.writeUInt16LE(1, o + 4); hdr.writeUInt16LE(32, o + 6); hdr.writeUInt32LE(ims[i].length, o + 8); hdr.writeUInt32LE(off, o + 12); off += ims[i].length })
writeFileSync('public/favicon.ico', Buffer.concat([hdr, ...ims]))
if (process.argv[2]) { const t = await Promise.all([[tile, 256], [tile, 64], [tile, 32], [tile, 16], [square, 180]].map(([b, n]) => png(b, n))); const xs = [10, 280, 360, 410, 440]; await sharp({ create: { width: 640, height: 276, channels: 3, background: '#20242c' } }).composite(t.map((input, i) => ({ input, left: xs[i], top: 10 }))).png().toFile(process.argv[2]) }
console.log('ok')
