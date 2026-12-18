// The phone app's icon, drawn from the icon designer's vectors (owner 12-17: assets/brand-src/icon-designer/
// BuildAPlayer.icon, Icon Composer; only ever read, see scripts/brand/designer.mjs) with the owner's two changes to his
// version: the hexagons in the Build-A-Player blue (#0057c4, his red's shading kept) and the yard-lines field under them
// (owner 12-17, "change to yard lines blue"). Every piece stands where icon.json puts it. The field keeps THE SHADING
// (shading.mjs, measured from the owner's art assets/brand-src/goat-icon-source-v2.jpeg, which is only ever read).
//   node scripts/brand/app-icon/gen.mjs [previewDir]
// writes, for `npm run assets:app` (@capacitor/assets):
//   assets/icon-only.png        1024 full bleed, RGB, no alpha: iOS (which rounds it) and Android's legacy icons
//   assets/icon-source.png      the same picture, the master
//   assets/icon-background.png  Android adaptive background: the shaded field alone
//   assets/icon-foreground.png  Android adaptive foreground (transparent): goat, hexagons, name, tagline, scaled into the safe zone
//   assets/icon-dark.png        1024, the iPhone's dark-mode icon (iOS 18): the designer's dark field and dark goat, the
//                               same blue hexagons and lettering; scripts/brand/app-icon/ios-dark.mjs adds it to the
//                               AppIcon set after @capacitor/assets (npm run assets:app runs both)
// @capacitor/assets sets both adaptive layers with android:inset="16.7%", so each 1024 picture fills exactly the 72dp
// the launcher's mask shows; the 66dp safe zone is then the circle of 66/72 of the picture's width round its middle.
// With previewDir: the 512 Play Store icon, home-screen sizes on dark and light, and the adaptive icon under three masks.
// (The raster version, from the cut pieces in public/brand/goat/, is in git history before 12-17.)
import { createRequire } from 'module'; import fs from 'fs'
import { getShading, makeShade, ROOT } from './shading.mjs'
import { readSvg, recolour, iconLayout, placed, BLUE, fingerFix } from '../designer.mjs'
const sharp = createRequire(ROOT + 'package.json')('sharp')
const R = ROOT, S = 1024, PREV = process.argv[2]
if (PREV) fs.mkdirSync(PREV, { recursive: true })
const sh = await getShading(); console.log('SHADING FROM:', sh.source.replace(ROOT, ''))
const hexc = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const L = hexc(sh.light), D = hexc(sh.dark), ST = sh.stripes
// the stripes, flat (the shading layer lights them), and the dark stripe as the "dark" the layer closes toward
const STRIPES = `<rect width="${S}" height="${S}" fill="${D}"/>${[0, 2, 4].map(i => `<rect x="${ST[i] * S}" width="${(ST[i + 1] - ST[i]) * S}" height="${S}" fill="${L}"/>`).join('')}`
// (owner 12-17, "change to yard lines blue": the sheet's YARD LINES field under the blue hexagons) the turf in bands,
// the yard lines across and two columns of hash marks, exactly as on the test sheet
const YARD = `<rect width="${S}" height="${S}" fill="#149a3c"/>${[0, 2, 4, 6].map(i => `<rect y="${i * S / 7}" width="${S}" height="${S / 7}" fill="#1cb048"/>`).join('')}${[1, 2, 3, 4, 5, 6].map(i => `<rect y="${i * S / 7 - 4}" width="${S}" height="8" fill="#fff" fill-opacity=".85"/>`).join('')}${Array.from({ length: 28 }, (_, k) => [0.36, 0.64].map(f => `<rect x="${S * f - 16}" y="${(k + 0.5) * S / 28 - 3}" width="32" height="6" fill="#fff" fill-opacity=".8"/>`).join('')).join('')}`
// (owner 12-18, "lets try the night game one": the sheet's NIGHT GAME field, navy with two banks of lights coming
// down from the corners and the turf along the foot, scripts/brand/icon-green-brown.mjs BGS.lights)
const LIGHTS = `<defs><linearGradient id="nv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a4fb5"/><stop offset=".72" stop-color="#16307a"/></linearGradient></defs><rect width="${S}" height="${S}" fill="url(#nv)"/><path d="M${S * 0.02} 0L${S * 0.3} 0L${S * 0.95} ${S}L${S * 0.35} ${S}Z" fill="#fff" fill-opacity=".13"/><path d="M${S * 0.98} 0L${S * 0.7} 0L${S * 0.05} ${S}L${S * 0.65} ${S}Z" fill="#fff" fill-opacity=".13"/><rect y="${S * 0.72}" width="${S}" height="${S * 0.28}" fill="#159a42"/><rect y="${S * 0.72 - 4}" width="${S}" height="8" fill="#fff" fill-opacity=".75"/>`   // (brighter, owner 12-18: the sheet's blue, not near-black)
// (owner 12-18: "lets go back to the green striped background")
const FIELD = 'stripes'   // 'stripes' | 'yard' | 'lights'
const BG = FIELD === 'lights' ? LIGHTS : FIELD === 'yard' ? YARD : STRIPES
const FLAT = `<rect width="${S}" height="${S}" fill="${D}"/>`
// the flat copy the shading layer closes toward: the stripes' dark stripe, or the turf smoothed (as on the sheet)
const flatRaw = () => (FIELD === 'lights' ? svgRaw(LIGHTS, 36) : FIELD === 'yard' ? svgRaw(YARD, 36) : svgRaw(FLAT))
const svgRaw = async (inner, blur) => { let s = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${inner}</svg>`)).removeAlpha(); if (blur) s = s.blur(blur); return Float32Array.from(await s.raw().toBuffer()) }
const raw = async (input, w, h) => { let s = sharp(input).ensureAlpha(); if (w) s = h ? s.resize(Math.round(w), Math.round(h), { kernel: 'lanczos3', fit: 'fill' }) : s.resize(Math.round(w), null, { kernel: 'lanczos3' }); return s.raw().toBuffer({ resolveWithObject: true }) }
// ---- the designer's layers, each rasterised at its icon.json place on the 1024 canvas
const LAY = Object.fromEntries(iconLayout().map(l => [l.name, l]))
const layer = async (name, txt) => { const p = placed(LAY[name], txt ?? readSvg(LAY[name].file), S); return { ...(await raw(Buffer.from(p.svg))), box: p.box } }
const hexes = {}; for (const [b, n] of [['arm', 'mark 01'], ['brain', 'mark 02'], ['bolt', 'mark 03']]) hexes[b] = await layer(n, recolour(readSvg(LAY[n].file), BLUE))
// (owner 12-18: "try removing the make the goat text and make build-a-player larger to fill that bottom space") the
// title's last path is MAKE THE GOAT: it comes off, the frame closes to the name's own height (83), and the name is set
// larger, its foot about where the tagline's was
const NAME_ONLY = true
const titleTxt = NAME_ONLY ? readSvg(LAY.title.file).replace(/<path d="M116 141\.375[^>]*\/>/, '').replace('width="855" height="142" viewBox="0 0 855 142"', 'width="855" height="83" viewBox="0 0 855 83"') : undefined
if (NAME_ONLY) { LAY.title = { ...LAY.title, scale: 1.08 }; LAY.title.t = [LAY.title.t[0], 806 - (1024 - 83 * 1.08) / 2] }
const title = await layer('title', titleTxt)
const mascots = { light: await layer('mascot', fingerFix(readSvg(LAY.mascot.file))), dark: await layer('mascot dark mode') }
for (const [b, im] of Object.entries(hexes)) console.log('hexagon', b, 'at', im.box.map(v => Math.round(v)).join(' '))
console.log('goat at', mascots.light.box.map(v => Math.round(v)).join(' '), '; name at', title.box.map(v => Math.round(v)).join(' '))
const shadow = async (src, blur, op) => { const w = src.info.width, h = src.info.height, pad = Math.ceil(blur * 3); const a = Buffer.alloc(w * h); for (let i = 0; i < w * h; i++) a[i] = src.data[i * 4 + 3] > 200 ? 255 : 0; const b = await sharp(a, { raw: { width: w, height: h, channels: 1 } }).extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#000' }).blur(blur).toColourspace('b-w').raw().toBuffer(); const W2 = w + pad * 2, H2 = h + pad * 2, out = Buffer.alloc(W2 * H2 * 4); for (let i = 0; i < W2 * H2; i++) out[i * 4 + 3] = Math.round(b[i] * op); return { data: out, info: { width: W2, height: H2 }, pad } }
// (the hexagons' and the name's soft shadows, as before: the hexagons' wide and faint, a little low; the name's close)
const titleSh = await shadow(title, 5, 0.4), hexSh = {}
for (const b of Object.keys(hexes)) hexSh[b] = await shadow(hexes[b], 9, 0.1)
// ---- the foreground, in the full-bleed icon's own places: a premultiplied RGBA layer (P colour, A alpha) built in
// the order the icon is drawn, so field * (1 - A) + P is exactly the icon. `main` marks what must stay in the safe zone
// (everything but his lower body below the waist, which may run off the edge as it does on the full-bleed icon)
const WAIST = Math.round(676 * S / 1024)
function foreground(goat, figure) {
  const P = new Float32Array(S * S * 3), A = new Float32Array(S * S), main = new Uint8Array(S * S)
  const put = (src, ox, oy, f, isMain = true) => { const w = src.info.width, h = src.info.height, d = src.data; for (let y = 0; y < h; y++) { const Y = y + oy; if (Y < 0 || Y >= S) continue; const m = f ? f(Y) : 1; for (let x = 0; x < w; x++) { const X = x + ox; if (X < 0 || X >= S) continue; const i = (y * w + x) * 4, a = d[i + 3] / 255; if (!a) continue; const o = Y * S + X; for (let k = 0; k < 3; k++) P[o * 3 + k] = P[o * 3 + k] * (1 - a) + d[i + k] * m * a; A[o] = A[o] * (1 - a) + a; if (isMain === true ? a > 0.25 : isMain && isMain(Y) && a > 0.25) main[o] = 1 } } }
  // icon.json's order, bottom up: the arm's and the bolt's hexagons behind him, the brain's in front, the name on top
  for (const b of Object.keys(hexes)) put(hexSh[b], -hexSh[b].pad, -hexSh[b].pad + 7, null, false)
  put(hexes.bolt, 0, 0); put(hexes.arm, 0, 0)
  put(goat, 0, 0, figure, Y => Y < WAIST)
  put(hexes.brain, 0, 0)
  put(titleSh, -titleSh.pad, -titleSh.pad + 5, null, false); put(title, 0, 0)
  return { P, A, main }
}
const shade = makeShade(sh, S, false)
const { P, A, main } = foreground(mascots.light, shade.figure)
// ---- the field alone (Android's adaptive background), lit by the shading layer, stripes to every edge
const field = await svgRaw(BG); shade.field(field, await flatRaw())
const toBuf = (f, ch) => { const out = Buffer.alloc(S * S * ch); for (let i = 0; i < S * S; i++) { for (let k = 0; k < 3; k++) out[i * ch + k] = Math.max(0, Math.min(255, Math.round(f(i, k)))); if (ch === 4) out[i * 4 + 3] = 255 } return out }
// (owner 12-16: "that doesn't really match the one from the preview": the preview's lit tile had a rim of light round
// its rounded edge and an edge that darkens toward it. The iOS / legacy icon carries both now, drawn to the iPhone's own
// icon shape (a superellipse of about n = 5, which iOS cuts the square to), so on a home screen it reads as the preview's
// tile. The corners outside that shape keep the field, since iOS cuts them off itself. Android's adaptive layers are
// left without a rim: the launcher's shape there varies)
const IOS_N = 5
const shadeIOS = makeShade({ ...sh, n: IOS_N }, S, true)
const fieldIOS = await svgRaw(BG); shadeIOS.field(fieldIOS, await flatRaw())
// (owner 12-18: "maybe increase contrast like a icon wide light filter") more contrast over the whole icon, and a broad
// light falling from the top centre, fading out by the name
const CONTRAST = 1.16, LIFT = 46
const lightAt = i => { const x = i % S, y = (i / S) | 0, dx = (x - S * 0.5) / (S * 0.62), dy = (y + S * 0.08) / (S * 0.78); return LIFT * Math.exp(-(dx * dx + dy * dy) * 1.6) }
const grade = (v, i) => (v - 118) * CONTRAST + 118 + lightAt(i)
const iconRGB = toBuf((i, k) => grade(fieldIOS[i * 3 + k] * (1 - A[i]) + P[i * 3 + k], i), 3)
shadeIOS.rim(iconRGB)
const png = (buf, ch, w = S, h = S) => sharp(buf, { raw: { width: w, height: h, channels: ch } }).png({ compressionLevel: 9 })
await png(iconRGB, 3).toFile(R + 'assets/icon-only.png')
await png(iconRGB, 3).toFile(R + 'assets/icon-source.png')
await png(toBuf((i, k) => grade(field[i * 3 + k], i), 3), 3).toFile(R + 'assets/icon-background.png')
// ---- the dark-mode icon: the designer's dark field (black stripes) and his dark goat, the same blue hexagons and
// name, with the iPhone tile's rim of light. (DARK_GOAT=light puts the brown-headed goat on it, as his Dark mode.png has.)
{ const darkField = Float32Array.from(await sharp(Buffer.from(placed(LAY['dark mode bg'], readSvg(LAY['dark mode bg'].file), S).svg)).removeAlpha().raw().toBuffer())
  const D2 = foreground(process.env.DARK_GOAT === 'light' ? mascots.light : mascots.dark, null)
  const darkRGB = toBuf((i, k) => darkField[i * 3 + k] * (1 - D2.A[i]) + D2.P[i * 3 + k], 3); shadeIOS.rim(darkRGB)
  await png(darkRGB, 3).toFile(R + 'assets/icon-dark.png') }
// ---- the foreground scaled into the safe zone. The largest scale (and its height) that keeps every `main` pixel
// within SAFE of the middle; the lower body is then carried on down to the bottom edge from its last row
const SAFE = 0.5 * S * (66 / 72) * 0.985, pts = []
for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) if (main[y * S + x]) pts.push(x + 0.5, y + 0.5)
const fits = (s, oy) => { const ox = (S - S * s) / 2; for (let i = 0; i < pts.length; i += 2) if (Math.hypot(ox + pts[i] * s - S / 2, oy + pts[i + 1] * s - S / 2) > SAFE) return false; return true }
let best = { s: 0, oy: 0 }
for (let oy = 0; oy <= S * 0.3; oy += 2) { let lo = 0.4, hi = 1; for (let it = 0; it < 18; it++) { const m = (lo + hi) / 2; if (fits(m, oy)) lo = m; else hi = m } if (lo > best.s + 1e-4) best = { s: lo, oy } }
const FW = Math.round(S * best.s), FX = Math.round((S - FW) / 2), FY = Math.round(best.oy)
console.log('foreground: scale', best.s.toFixed(3), FW + 'px at', FX, FY, '(safe radius', Math.round(SAFE) + 'px)')
const fgStraight = Buffer.alloc(S * S * 4); for (let i = 0; i < S * S; i++) { const a = A[i]; fgStraight[i * 4 + 3] = Math.round(a * 255); for (let k = 0; k < 3; k++) fgStraight[i * 4 + k] = a > 0.002 ? Math.max(0, Math.min(255, Math.round(grade(P[i * 3 + k] / a, i)))) : 0 }
const small = await sharp(fgStraight, { raw: { width: S, height: S, channels: 4 } }).resize(FW, FW, { kernel: 'lanczos3' }).raw().toBuffer()
const fg = Buffer.alloc(S * S * 4)
for (let y = 0; y < Math.min(S, FY + FW); y++) { const sy = y - FY; if (sy < 0) continue; small.copy(fg, (y * S + FX) * 4, sy * FW * 4, (sy + 1) * FW * 4) }
// (below it, his body goes on to the edge: the last rows averaged and smoothed across, so no streaks, closing a
// little darker toward the bottom as the field does)
if (FY + FW < S) { const n = 6, last = new Float32Array(FW * 4), sm = new Float32Array(FW * 4), RAD = 10
  for (let r = 1; r <= n; r++) for (let x = 0; x < FW; x++) { const i = ((FW - r) * FW + x) * 4, a = small[i + 3] / 255; for (let k = 0; k < 3; k++) last[x * 4 + k] += small[i + k] * a / n; last[x * 4 + 3] += a / n }
  for (let x = 0; x < FW; x++) { let c = 0; for (let dx = -RAD; dx <= RAD; dx++) { const X = x + dx; if (X < 0 || X >= FW) continue; for (let k = 0; k < 4; k++) sm[x * 4 + k] += last[X * 4 + k]; c++ } for (let k = 0; k < 4; k++) sm[x * 4 + k] /= c }
  for (let y = FY + FW; y < S; y++) { const t = (y - FY - FW + 1) / (S - FY - FW), u = Math.min(1, t * 1.5), m = 1 - 0.3 * t; for (let x = 0; x < FW; x++) { const i = (y * S + FX + x) * 4, sx = (FY + FW - 1 - FY) * FW + x, a0 = small[sx * 4 + 3] / 255, a = a0 + (sm[x * 4 + 3] - a0) * u; fg[i + 3] = Math.round(a * 255); if (a > 0.002) for (let k = 0; k < 3; k++) { const c0 = small[sx * 4 + k] * a0, c = (c0 + (sm[x * 4 + k] - c0) * u) * m; fg[i + k] = Math.min(255, Math.round(c / a)) } } } }
await png(fg, 4).toFile(R + 'assets/icon-foreground.png')
console.log("wrote assets/icon-only.png, icon-source.png, icon-background.png, icon-foreground.png, icon-dark.png")
// ---- previews and the store icon
if (PREV) {
  await sharp(R + 'assets/icon-only.png').resize(512, 512, { kernel: 'lanczos3' }).ensureAlpha().png({ compressionLevel: 9 }).toFile(PREV + '/store-512.png')
  const adaptive = await sharp(R + 'assets/icon-background.png').composite([{ input: R + 'assets/icon-foreground.png' }]).png().toBuffer()
  const MASKS = { circle: z => `<circle cx="${z / 2}" cy="${z / 2}" r="${z / 2}"/>`, squircle: z => { let d = ''; for (let i = 0; i <= 360; i++) { const t = i * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); d += (i ? 'L' : 'M') + (z / 2 + z / 2 * Math.sign(c) * Math.pow(Math.abs(c), 0.5)).toFixed(2) + ' ' + (z / 2 + z / 2 * Math.sign(s) * Math.pow(Math.abs(s), 0.5)).toFixed(2) } return `<path d="${d}Z"/>` }, roundsq: z => `<rect width="${z}" height="${z}" rx="${z * 0.2}"/>`, ios: z => `<rect width="${z}" height="${z}" rx="${z * 0.2237}"/>` }
  const masked = (input, m, z) => sharp(input).resize(z, z, { kernel: 'lanczos3' }).ensureAlpha().composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${z}" height="${z}">${MASKS[m](z)}</svg>`), blend: 'dest-in' }]).png().toBuffer()
  const ring = z => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${z}" height="${z}"><circle cx="${z / 2}" cy="${z / 2}" r="${z / 2 * 66 / 72}" fill="none" stroke="#ff3df5" stroke-width="3" stroke-dasharray="10 8"/></svg>`)
  const tiles = []
  for (const [i, m] of ['circle', 'squircle', 'roundsq'].entries()) { const b = await masked(adaptive, m, 1024); await sharp(b).png().toFile(`${PREV}/android-${m}.png`); tiles.push({ input: await sharp(b).resize(480).png().toBuffer(), left: 20 + i * 500, top: 20 }) }
  tiles.push({ input: await sharp(adaptive).resize(480).composite([{ input: ring(480) }]).png().toBuffer(), left: 1520, top: 20 })
  await sharp({ create: { width: 2020, height: 520, channels: 3, background: '#1c1c1e' } }).composite(tiles).png().toFile(PREV + '/android-masks.png')
  const row = [], SIZES = [180, 120, 60]
  for (const [r, bg] of ['#000000', '#f2f2f7'].entries()) for (const [c, [m, src]] of [['ios', R + 'assets/icon-only.png'], ['circle', adaptive], ['squircle', adaptive]].entries()) { let x = 20 + c * 420; for (const z of SIZES) { row.push({ input: await masked(src, m, z), left: x, top: 20 + r * 220 + (180 - z) / 2 }); x += z + 20 } }
  await sharp({ create: { width: 1260, height: 440, channels: 3, background: '#000' } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1260" height="440"><rect y="220" width="1260" height="220" fill="#f2f2f7"/></svg>`), left: 0, top: 0 }, ...row]).png().toFile(PREV + '/home-sizes.png')
  console.log('previews in', PREV)
}
