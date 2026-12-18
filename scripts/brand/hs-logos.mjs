// High school logos (owner 12-18): his generated blue / white / black art on green, turned into recolourable masks.
// Each pixel is split exactly into green, blue, white and black (r = white, g - r = green, b - r = blue, the rest black):
// out R = blue share, G = white share, A = everything but green. HSLogo.jsx paints R with the school's colour and G
// with white (or its second colour when that's light). Trimmed to the art, centred on a square, 256px.
//   node scripts/brand/hs-logos.mjs "<file.png>=name" ...
import sharp from 'sharp'
for (const arg of process.argv.slice(2)) {
  const [src, name] = arg.split('=')
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H } = info, out = Buffer.alloc(W * H * 4)
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (let i = 0, p = 0; p < W * H; p++, i += 3) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255
    const w = Math.max(0, Math.min(r, g, b)), gr = Math.max(0, g - w), bl = Math.max(0, b - w)
    let a = 1 - gr
    if (a < 0.06) a = 0
    const o = p * 4
    out[o] = a ? Math.round(Math.min(1, bl / a) * 255) : 0
    out[o + 1] = a ? Math.round(Math.min(1, w / a) * 255) : 0
    out[o + 2] = 0
    out[o + 3] = Math.round(a * 255)
    if (a > 0.5) { const x = p % W, y = (p / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  const side = Math.max(x1 - x0, y1 - y0) + 1, pad = Math.round(side * 0.04)
  const sq = await sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .extend({ top: Math.floor((side - (y1 - y0 + 1)) / 2) + pad, bottom: Math.ceil((side - (y1 - y0 + 1)) / 2) + pad, left: Math.floor((side - (x1 - x0 + 1)) / 2) + pad, right: Math.ceil((side - (x1 - x0 + 1)) / 2) + pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png().toBuffer()
  // (resized on its own step: sharp resizes before it extends, and a 'cover' resize of the uncentred crop cut its sides)
  await sharp(sq).resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toFile(`public/hs-logos/${name}.png`)
  console.log(name, `${x1 - x0 + 1}x${y1 - y0 + 1}`)
}
