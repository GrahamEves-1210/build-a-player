// The phone app's launch: the app icon itself (scripts/brand/app-icon/gen.mjs, FIELD 'stripes' + NAME_ONLY; owner 12-18:
// "lets go back to the green striped background", MAKE THE GOAT off and BUILD-A-PLAYER larger). The icon's green
// stripes carried out to the screen's edges, falling off to near-black toward the foot as the icon does, with the goat,
// the blue hexagons and the name from the icon designer's vectors (scripts/brand/designer.mjs) in the middle.
//   node scripts/brand/splash.mjs [previewDir]
// writes
//   assets/splash.png, assets/splash-dark.png   2732 square, RGB: the DIM frame (the field with its light down, the logo
//                                               in silhouette), what iOS shows before the app's code runs
//                                               (@capacitor/assets; its storyboard fills the screen with it,
//                                               scaleAspectFill, so a phone sees the middle strip: everything that matters
//                                               sits in x 0.29-0.71)
//   public/launch/field-dark.webp  the dim field (the splash without the logo), 2048 square
//   public/launch/field-lit.webp   the lit field: the icon's stripes and its broad light from the top, 2048 square
//   public/launch/logo-dim.webp, logo-lit.webp   the goat, hexagons and name, dim and lit (alpha), cut to BOX.logo
// index.html's loader (#bap-loader) lays every layer on one square that covers the screen the way the storyboard does,
// so its first frame is the splash; then the light comes up over it. Its CSS places the logo with BOX below (as % of the
// square): change one, change the other.
import { createRequire } from 'module'; import fs from 'fs'
import { readSvg, recolour, iconLayout, placed, BLUE, fingerFix, ROOT } from './designer.mjs'
import { getShading } from './app-icon/shading.mjs'
const sharp = createRequire(ROOT + 'package.json')('sharp')
const PREV = process.argv[2]; if (PREV) fs.mkdirSync(PREV, { recursive: true })
const OUT = ROOT + 'public/launch/'; fs.mkdirSync(OUT, { recursive: true })
for (const f of ['bank-l.webp', 'bank-r.webp']) fs.rmSync(OUT + f, { force: true })   // (the night stadium's lights, gone)
// ---- the layout, as fractions of the square
export const BOX = { logo: [0.29, 0.29, 0.42, 0.42] }   // x, y, w, h: the icon's 1024 frame
// ---- the field: the icon's stripes (its measured colours and places, shading.mjs), repeated at the logo's scale so
// the middle of the screen is the icon, the light falling off toward the foot
const sh = await getShading()
const hexc = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const LC = hexc(sh.light), DC = hexc(sh.dark), ST = sh.stripes
function field(S, lit) {
  const f = v => (v * S).toFixed(2), [bx, , bw] = BOX.logo
  const per = bw * (ST[4] - ST[0]) / 2, sw = bw * (ST[1] - ST[0])
  let stripes = ''
  for (let x = bx + bw * ST[0] - per * 4; x < 1; x += per) stripes += `<rect x="${f(x)}" width="${f(sw)}" height="${S}" fill="${LC}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><defs>
    <linearGradient id="fo" x1="0" y1="0" x2="0" y2="1"><stop offset=".27" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity=".35"/><stop offset=".73" stop-color="#000" stop-opacity=".78"/><stop offset="1" stop-color="#000" stop-opacity=".93"/></linearGradient>
    <radialGradient id="tl" cx=".5" cy="-.04" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <rect width="${S}" height="${S}" fill="${DC}"/>${stripes}
    <rect width="${S}" height="${S}" fill="url(#fo)"/>
    ${lit ? '<rect width="100%" height="100%" fill="url(#tl)"/>' : `<rect width="${S}" height="${S}" fill="#020604" fill-opacity=".8"/>`}</svg>`
}
// ---- the logo: the icon's foreground in its icon.json places, at L px; the goat's body fades out below the name
const LAY = Object.fromEntries(iconLayout().map(l => [l.name, l]))
// the name alone, larger, its foot about where the tagline's was (the icon's NAME_ONLY, app-icon/gen.mjs)
const TITLE = readSvg(LAY.title.file).replace(/<path d="M116 141\.375[^>]*\/>/, '').replace('width="855" height="142" viewBox="0 0 855 142"', 'width="855" height="83" viewBox="0 0 855 83"')
LAY.title = { ...LAY.title, scale: 1.08 }; LAY.title.t = [LAY.title.t[0], 806 - (1024 - 83 * 1.08) / 2]
async function logo(L) {
  const lay = async (name, txt) => sharp(Buffer.from(placed(LAY[name], txt ?? readSvg(LAY[name].file), L).svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const hex = {}; for (const [b, n] of [['arm', 'mark 01'], ['brain', 'mark 02'], ['bolt', 'mark 03']]) hex[b] = await lay(n, recolour(readSvg(LAY[n].file), BLUE))
  const goat = await lay('mascot', fingerFix(readSvg(LAY.mascot.file))), title = await lay('title', TITLE)
  // the body below the name, faded out into the field
  for (let y = Math.floor(L * 0.86); y < L; y++) { const m = Math.max(0, 1 - (y / L - 0.86) / 0.13); for (let x = 0; x < L; x++) goat.data[(y * L + x) * 4 + 3] *= m * m }
  const png = im => sharp(im.data, { raw: { width: L, height: L, channels: 4 } }).png().toBuffer()
  const shadow = async (im, blur, op, dy) => { const a = Buffer.alloc(L * L * 4); for (let i = 0; i < L * L; i++) a[i * 4 + 3] = im.data[i * 4 + 3] > 200 ? Math.round(255 * op) : 0; return { input: await sharp(a, { raw: { width: L, height: L, channels: 4 } }).blur(blur).png().toBuffer(), top: Math.round(dy), left: 0 } }
  const k = L / 1024
  const layers = [
    ...(await Promise.all(Object.values(hex).map(h => shadow(h, 9 * k, 0.12, 7 * k)))),
    { input: await png(hex.bolt) }, { input: await png(hex.arm) }, { input: await png(goat) }, { input: await png(hex.brain) },
    await shadow(title, 5 * k, 0.45, 5 * k), { input: await png(title) },
  ].map(l => ({ top: 0, left: 0, ...l }))
  const lit = await sharp({ create: { width: L, height: L, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).raw().toBuffer()
  // with the light down: the same shapes, the field's dark green on them, the name a little brighter than the rest
  const dim = Buffer.from(lit)
  const tA = title.data
  for (let i = 0; i < L * L; i++) { const t = tA[i * 4 + 3] / 255 * 0.8, g = 0.16 + 0.1 * t; dim[i * 4] = Math.round(dim[i * 4] * g + 3); dim[i * 4 + 1] = Math.round(dim[i * 4 + 1] * (g + 0.03) + 12); dim[i * 4 + 2] = Math.round(dim[i * 4 + 2] * g + 5) }
  return { lit, dim, L }
}
const raw = (b, w, h = w) => sharp(b, { raw: { width: w, height: h, channels: 4 } })
const webp = (s, q = 82) => s.webp({ quality: q, alphaQuality: 90, effort: 6, smartSubsample: true })
// ---- the web layers
const W = 2048
await webp(sharp(Buffer.from(field(W, false)))).toFile(OUT + 'field-dark.webp')
await webp(sharp(Buffer.from(field(W, true)))).toFile(OUT + 'field-lit.webp')
const LW = 1152, lg = await logo(LW)
await webp(raw(lg.lit, LW), 86).toFile(OUT + 'logo-lit.webp')
await webp(raw(lg.dim, LW), 86).toFile(OUT + 'logo-dim.webp')
// ---- the native splash: the dim field and the logo in silhouette, at 2732
const SP = 2732, lb = BOX.logo.map(v => Math.round(v * SP)), big = await logo(lb[2])
const splash = await sharp(Buffer.from(field(SP, false))).composite([{ input: await raw(big.dim, lb[2]).png().toBuffer(), left: lb[0], top: lb[1] }]).removeAlpha().png({ compressionLevel: 9 }).toBuffer()
fs.writeFileSync(ROOT + 'assets/splash.png', splash); fs.writeFileSync(ROOT + 'assets/splash-dark.png', splash)
for (const f of fs.readdirSync(OUT)) console.log(f, (fs.statSync(OUT + f).size / 1024).toFixed(0) + ' KB')
console.log('wrote assets/splash.png, splash-dark.png')
// ---- previews: the lit frame, and the splash cut to a phone's screen
if (PREV) {
  const P = 1366, pl = BOX.logo.map(v => Math.round(v * P)), pg = await logo(pl[2])
  const comp = [{ input: await raw(pg.lit, pl[2]).png().toBuffer(), left: pl[0], top: pl[1] }].map(c => ({ top: 0, left: 0, ...c }))
  await sharp(Buffer.from(field(P, true))).composite(comp).png().toFile(PREV + '/lit.png')
  const phone = async (src, ar) => { const w = Math.round(P * ar); return sharp(src).resize(P, P).extract({ left: Math.round((P - w) / 2), top: 0, width: w, height: P }).png().toBuffer() }
  const lit = fs.readFileSync(PREV + '/lit.png')
  const tiles = [await phone(splash, 390 / 844), await phone(lit, 390 / 844), await phone(lit, 360 / 800), await phone(lit, 375 / 667)]
  let x = 0; const comps = []; for (const t of tiles) { const m = await sharp(t).metadata(); comps.push({ input: t, left: x, top: 0 }); x += m.width + 20 }
  await sharp({ create: { width: x, height: P, channels: 3, background: '#222' } }).composite(comps).png().toFile(PREV + '/phones.png')
  console.log('previews in', PREV)
}
