// The phone app's launch: the night-game stadium of the app icon (scripts/brand/app-icon/gen.mjs, LIGHTS; owner 12-18
// picked "the night game" + "lights coming on"). The same navy field and the turf along the foot, the two banks of
// lights, the goat, the hexagons and BUILD-A-PLAYER from the icon designer's vectors (scripts/brand/designer.mjs), centred.
//   node scripts/brand/splash.mjs [previewDir]
// writes
//   assets/splash.png, assets/splash-dark.png   2732 square, RGB: the DARK frame (lights off, the logo in silhouette),
//                                               what iOS shows before the app's code runs (@capacitor/assets; its
//                                               storyboard fills the screen with it, scaleAspectFill, so a phone sees
//                                               the middle strip: everything that matters sits in x 0.29-0.71)
//   public/launch/field-dark.webp  the dark field (the splash without the logo), 2048 square
//   public/launch/field-lit.webp   the lit field: the icon's navy, the turf lit, 2048 square
//   public/launch/bank-l.webp, bank-r.webp   one bank of lights switched on, its glow and its beam (alpha), cut to BOX
//   public/launch/logo-dim.webp, logo-lit.webp   the goat, hexagons and name, dark and lit (alpha), cut to BOX.logo
// index.html's loader (#bap-loader) lays every layer on one square that covers the screen the way the storyboard does,
// so its first frame is the splash; the lights then come on over it. Its CSS places the layers with BOX below (as %
// of the square): change one, change the other.
import { createRequire } from 'module'; import fs from 'fs'
import { readSvg, recolour, iconLayout, placed, BLUE, fingerFix, ROOT } from './designer.mjs'
const sharp = createRequire(ROOT + 'package.json')('sharp')
const PREV = process.argv[2]; if (PREV) fs.mkdirSync(PREV, { recursive: true })
const OUT = ROOT + 'public/launch/'; fs.mkdirSync(OUT, { recursive: true })
// ---- the layout, as fractions of the square
const H = 0.635                                         // the turf line
const BANK = { l: { x: 0.335, rot: 9 }, r: { x: 0.665, rot: -9 }, y: 0.095, w: 0.074, h: 0.036 }
export const BOX = {
  logo: [0.29, 0.245, 0.42, 0.42],                      // x, y, w, h
  'bank-l': [0.21, 0, 0.67, H + 0.06],                  // (each bank's glow, beam and the pool it throws on the turf)
  'bank-r': [0.12, 0, 0.67, H + 0.06],
}
// ---- the field
function field(S, lit) {
  const f = v => (v * S).toFixed(2)
  const top = lit ? '#2a4fb5' : '#060b1d', mid = lit ? '#16307a' : '#0a1535'
  const turf = lit ? ['#159a42', '#0b5c28'] : ['#071f10', '#04130a'], band = lit ? '#1aa84a' : '#09261a'
  // the mowing bands, in perspective: narrow at the far side, wider toward the foot
  let bands = '', y = H + 0.006, w = 0.018
  for (let i = 0; y < 1; i++) { if (i % 2) bands += `<rect y="${f(y)}" width="${S}" height="${f(w)}" fill="${band}" fill-opacity="${lit ? 0.55 : 0.5}"/>`; y += w; w *= 1.32 }
  // the banks themselves, unlit: a frame and its lamps (the lit layers light the lamps)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><defs>
    <linearGradient id="nv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="${H}" stop-color="${mid}"/></linearGradient>
    <linearGradient id="tf" x1="0" y1="${f(H)}" x2="0" y2="${S}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${turf[0]}"/><stop offset="1" stop-color="${turf[1]}"/></linearGradient></defs>
    <rect width="${S}" height="${S}" fill="url(#nv)"/>
    <rect y="${f(H)}" width="${S}" height="${f(1 - H)}" fill="url(#tf)"/>
    ${bands}
    <rect y="${f(H - 0.0022)}" width="${S}" height="${f(0.0044)}" fill="#fff" fill-opacity="${lit ? 0.75 : 0.14}"/>
    ${['l', 'r'].map(s => bankSvg(S, s, false)).join('')}</svg>`
}
// one bank: the frame (tilted toward the middle) and its 5x3 lamps; lit, the lamps white-hot
function bankSvg(S, side, lit) {
  const b = BANK[side], cx = b.x * S, cy = BANK.y * S, w = BANK.w * S, h = BANK.h * S, cols = 5, rows = 3
  const gx = w / cols, gy = h / rows, r = Math.min(gx, gy) * 0.36
  let lamps = ''
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) lamps += `<circle cx="${(-w / 2 + gx * (i + 0.5)).toFixed(2)}" cy="${(-h / 2 + gy * (j + 0.5)).toFixed(2)}" r="${r.toFixed(2)}" fill="${lit ? '#fffdf2' : '#1d2742'}"${lit ? '' : ` stroke="#2c3a5e" stroke-width="${(r * 0.25).toFixed(2)}"`}/>`
  const frame = lit ? '' : `<rect x="${(-w / 2 - r * 0.7).toFixed(2)}" y="${(-h / 2 - r * 0.7).toFixed(2)}" width="${(w + r * 1.4).toFixed(2)}" height="${(h + r * 1.4).toFixed(2)}" rx="${(r * 0.5).toFixed(2)}" fill="#0c1226" stroke="#1f2a48" stroke-width="${(r * 0.3).toFixed(2)}"/><rect x="${(-r * 0.35).toFixed(2)}" y="${(-h / 2 - r * 0.7 - S).toFixed(2)}" width="${(r * 0.7).toFixed(2)}" height="${S}" fill="#0c1226"/>`
  return `<g transform="translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${b.rot})">${frame}${lamps}</g>`
}
// a bank switched on: its glow, its beam down across the field to the far side (as the icon's beams cross), its lamps
function bankLit(S, side) {
  const b = BANK[side], cx = b.x * S, cy = BANK.y * S, w = BANK.w * S, dir = side === 'l' ? 1 : -1
  const near = cx - dir * w * 0.45, far = cx + dir * w * 0.45
  const fy = H * S, x0 = 0.5 * S - dir * 0.04 * S, x1 = 0.5 * S + dir * 0.36 * S
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><defs>
    <linearGradient id="bm" x1="0" y1="${cy}" x2="0" y2="${fy}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".09"/></linearGradient>
    <radialGradient id="gl" cx="${cx}" cy="${cy}" r="${0.11 * S}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fffbe8" stop-opacity=".55"/><stop offset=".35" stop-color="#dfe8ff" stop-opacity=".18"/><stop offset="1" stop-color="#dfe8ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="pool" cx="${(x0 + x1) / 2}" cy="${fy}" r="${0.2 * S}" gradientTransform="translate(0 ${fy}) scale(1 .22) translate(0 ${-fy})" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <path d="M${near} ${cy}L${far} ${cy}L${x1} ${fy}L${x0} ${fy}Z" fill="url(#bm)"/>
    <rect x="0" y="${fy}" width="${S}" height="${S - fy}" fill="url(#pool)"/>
    <circle cx="${cx}" cy="${cy}" r="${0.11 * S}" fill="url(#gl)"/>
    ${bankSvg(S, side, true)}</svg>`
}
// ---- the logo: the icon's foreground in its icon.json places, at L px; the goat's body fades out below the name
const LAY = Object.fromEntries(iconLayout().map(l => [l.name, l]))
async function logo(L) {
  const lay = async (name, txt) => sharp(Buffer.from(placed(LAY[name], txt ?? readSvg(LAY[name].file), L).svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const hex = {}; for (const [b, n] of [['arm', 'mark 01'], ['brain', 'mark 02'], ['bolt', 'mark 03']]) hex[b] = await lay(n, recolour(readSvg(LAY[n].file), BLUE))
  const goat = await lay('mascot', fingerFix(readSvg(LAY.mascot.file))), title = await lay('title')
  // the body below the tagline, faded out into the field
  for (let y = Math.floor(L * 0.84); y < L; y++) { const m = Math.max(0, 1 - (y / L - 0.84) / 0.15); for (let x = 0; x < L; x++) goat.data[(y * L + x) * 4 + 3] *= m * m }
  const png = im => sharp(im.data, { raw: { width: L, height: L, channels: 4 } }).png().toBuffer()
  const shadow = async (im, blur, op, dy) => { const a = Buffer.alloc(L * L * 4); for (let i = 0; i < L * L; i++) a[i * 4 + 3] = im.data[i * 4 + 3] > 200 ? Math.round(255 * op) : 0; return { input: await sharp(a, { raw: { width: L, height: L, channels: 4 } }).blur(blur).png().toBuffer(), top: Math.round(dy), left: 0 } }
  const k = L / 1024
  const layers = [
    ...(await Promise.all(Object.values(hex).map(h => shadow(h, 9 * k, 0.12, 7 * k)))),
    { input: await png(hex.bolt) }, { input: await png(hex.arm) }, { input: await png(goat) }, { input: await png(hex.brain) },
    await shadow(title, 5 * k, 0.45, 5 * k), { input: await png(title) },
  ].map(l => ({ top: 0, left: 0, ...l }))
  const lit = await sharp({ create: { width: L, height: L, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).raw().toBuffer()
  // in the dark: the same shapes, the stadium's navy on them, the name a little brighter than the rest
  const dim = Buffer.from(lit)
  const tA = title.data
  for (let i = 0; i < L * L; i++) { const t = tA[i * 4 + 3] / 255 * 0.8, g = 0.16 + 0.1 * t; dim[i * 4] = Math.round(dim[i * 4] * g + 6); dim[i * 4 + 1] = Math.round(dim[i * 4 + 1] * g + 10); dim[i * 4 + 2] = Math.round(dim[i * 4 + 2] * (g + 0.04) + 24) }
  return { lit, dim, L }
}
const raw = (b, w, h = w) => sharp(b, { raw: { width: w, height: h, channels: 4 } })
const webp = (s, q = 82) => s.webp({ quality: q, alphaQuality: 90, effort: 6, smartSubsample: true })
// ---- the web layers
const W = 2048
await webp(sharp(Buffer.from(field(W, false)))).toFile(OUT + 'field-dark.webp')
await webp(sharp(Buffer.from(field(W, true)))).toFile(OUT + 'field-lit.webp')
const crop = (box, S) => ({ left: Math.round(box[0] * S), top: Math.round(box[1] * S), width: Math.round(box[2] * S), height: Math.round(box[3] * S) })
for (const s of ['l', 'r']) await webp(sharp(Buffer.from(bankLit(W, s))).extract(crop(BOX['bank-' + s], W))).toFile(OUT + `bank-${s}.webp`)
const LW = 1152, lg = await logo(LW)
await webp(raw(lg.lit, LW), 86).toFile(OUT + 'logo-lit.webp')
await webp(raw(lg.dim, LW), 86).toFile(OUT + 'logo-dim.webp')
// ---- the native splash: the dark field and the logo in silhouette, at 2732
const SP = 2732, lb = BOX.logo.map(v => Math.round(v * SP)), big = await logo(lb[2])
const splash = await sharp(Buffer.from(field(SP, false))).composite([{ input: await raw(big.dim, lb[2]).png().toBuffer(), left: lb[0], top: lb[1] }]).removeAlpha().png({ compressionLevel: 9 }).toBuffer()
fs.writeFileSync(ROOT + 'assets/splash.png', splash); fs.writeFileSync(ROOT + 'assets/splash-dark.png', splash)
for (const f of fs.readdirSync(OUT)) console.log(f, (fs.statSync(OUT + f).size / 1024).toFixed(0) + ' KB')
console.log('wrote assets/splash.png, splash-dark.png')
// ---- previews: the lit frame, and the splash cut to a phone's screen
if (PREV) {
  const P = 1366, pl = BOX.logo.map(v => Math.round(v * P)), pg = await logo(pl[2])
  const comp = [{ input: await sharp(Buffer.from(bankLit(P, 'l'))).png().toBuffer() }, { input: await sharp(Buffer.from(bankLit(P, 'r'))).png().toBuffer() }, { input: await raw(pg.lit, pl[2]).png().toBuffer(), left: pl[0], top: pl[1] }].map(c => ({ top: 0, left: 0, ...c }))
  await sharp(Buffer.from(field(P, true))).composite(comp).png().toFile(PREV + '/lit.png')
  const phone = async (src, ar) => { const w = Math.round(P * ar); return sharp(src).resize(P, P).extract({ left: Math.round((P - w) / 2), top: 0, width: w, height: P }).png().toBuffer() }
  const lit = fs.readFileSync(PREV + '/lit.png')
  const tiles = [await phone(splash, 390 / 844), await phone(lit, 390 / 844), await phone(lit, 360 / 800), await phone(lit, 375 / 667)]
  let x = 0; const comps = []; for (const t of tiles) { const m = await sharp(t).metadata(); comps.push({ input: t, left: x, top: 0 }); x += m.width + 20 }
  await sharp({ create: { width: x, height: P, channels: 3, background: '#222' } }).composite(comps).png().toFile(PREV + '/phones.png')
  console.log('previews in', PREV)
}
