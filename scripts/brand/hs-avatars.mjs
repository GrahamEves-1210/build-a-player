// The high school logos as shop avatars (owner 12-18: "add these to shop as avatars too, all in the same tier"): each
// logo in one fixed school's colours, the same recolour as components/hs/HSLogo.jsx, on a dark field of its own colour,
// 256px WebP in public/avatars/hs-<art>.webp. Re-run after a logo changes:  node scripts/brand/hs-avatars.mjs
import sharp from 'sharp'
const SETS = { manatee: ['#00777a', '#ffffff'], wildcat: ['#4b2683', '#f1c232'], bolt: ['#1f4fbf', '#f2c232'], arrowhead: ['#6e1423', '#ffffff'], wave: ['#6fa8dc', '#0c2340'], owl: ['#154734', '#e5b528'], tornado: ['#c4161c', '#ffffff'], pirate: ['#141414', '#f47a1f'], stallion: ['#9e1b32', '#c7c9cc'], tiger: ['#e8661c', '#141414'] }
const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
for (const [art, [c1, c2]] of Object.entries(SETS)) {
  let main = rgb(c1), hi = rgb(c2)
  if (lum(main) < 0.09) main = hi, hi = [255, 255, 255]
  else if (lum(hi) < 0.45) hi = [255, 255, 255]
  const S = 186, { data } = await sharp(`public/hs-logos/${art}.png`).resize(S, S).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const out = Buffer.alloc(S * S * 4)
  for (let p = 0; p < S * S; p++) {
    const o = p * 4, a = data[o] / 255, w = data[o + 1] / 255
    for (let k = 0; k < 3; k++) out[o + k] = Math.round(Math.min(255, main[k] * a + hi[k] * w))
    out[o + 3] = data[o + 3]
  }
  const bg = main.map(v => Math.round(v * 0.2 + 10))
  await sharp({ create: { width: 256, height: 256, channels: 3, background: { r: bg[0], g: bg[1], b: bg[2] } } })
    .composite([{ input: await sharp(out, { raw: { width: S, height: S, channels: 4 } }).png().toBuffer(), left: 35, top: 35 }])
    .webp({ quality: 88 }).toFile(`public/avatars/hs-${art}.webp`)
}
console.log('ok')
