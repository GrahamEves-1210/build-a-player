// The phone app's icon (owner 12-16, from the icon test sheet: "set blue hex stripes as app icon"): the striped
// field, THE SHADING (shading.mjs, measured from the owner's art assets/brand-src/goat-icon-source-v2.jpeg, which is
// only ever read), the brown-headed goat, the three hexagons in the Build-A-Player blue (public/brand/goat/badge-*-blue.webp),
// the one-line name and MAKE THE GOAT.
//   node scripts/brand/app-icon/gen.mjs [previewDir]
// writes, for `npm run assets:app` (@capacitor/assets):
//   assets/icon-only.png        1024 full bleed, RGB, no alpha: iOS (which rounds it) and Android's legacy icons
//   assets/icon-source.png      the same picture, the master
//   assets/icon-background.png  Android adaptive background: the shaded striped field alone
//   assets/icon-foreground.png  Android adaptive foreground (transparent): goat, hexagons, name, tagline, scaled into the safe zone
// @capacitor/assets sets both adaptive layers with android:inset="16.7%", so each 1024 picture fills exactly the 72dp
// the launcher's mask shows; the 66dp safe zone is then the circle of 66/72 of the picture's width round its middle.
// With previewDir: the 512 Play Store icon, home-screen sizes on dark and light, and the adaptive icon under three masks.
import { createRequire } from 'module'; import fs from 'fs'
import { getShading, makeShade, interp, ROOT } from './shading.mjs'
const sharp = createRequire(ROOT + 'package.json')('sharp')
const R = ROOT, S = 1024, K = S / 1028, PREV = process.argv[2]
if (PREV) fs.mkdirSync(PREV, { recursive: true })
const sh = await getShading(); console.log('SHADING FROM:', sh.source.replace(ROOT, ''))
const hexc = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const L = hexc(sh.light), D = hexc(sh.dark), ST = sh.stripes
// the stripes, flat (the shading layer lights them), and the dark stripe as the "dark" the layer closes toward
const STRIPES = `<rect width="${S}" height="${S}" fill="${D}"/>${[0, 2, 4].map(i => `<rect x="${ST[i] * S}" width="${(ST[i + 1] - ST[i]) * S}" height="${S}" fill="${L}"/>`).join('')}`
// (owner 12-17, "change to yard lines blue": the sheet's YARD LINES field under the blue hexagons) the turf in bands,
// the yard lines across and two columns of hash marks, exactly as on the test sheet
const YARD = `<rect width="${S}" height="${S}" fill="#149a3c"/>${[0, 2, 4, 6].map(i => `<rect y="${i * S / 7}" width="${S}" height="${S / 7}" fill="#1cb048"/>`).join('')}${[1, 2, 3, 4, 5, 6].map(i => `<rect y="${i * S / 7 - 4}" width="${S}" height="8" fill="#fff" fill-opacity=".85"/>`).join('')}${Array.from({ length: 28 }, (_, k) => [0.36, 0.64].map(f => `<rect x="${S * f - 16}" y="${(k + 0.5) * S / 28 - 3}" width="32" height="6" fill="#fff" fill-opacity=".8"/>`).join('')).join('')}`
const FIELD = 'yard'   // 'stripes' | 'yard'
const BG = FIELD === 'yard' ? YARD : STRIPES
const FLAT = `<rect width="${S}" height="${S}" fill="${D}"/>`
// the flat copy the shading layer closes toward: the stripes' dark stripe, or the turf smoothed (as on the sheet)
const flatRaw = () => (FIELD === 'yard' ? svgRaw(YARD, 36) : svgRaw(FLAT))
const svgRaw = async (inner, blur) => { let s = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${inner}</svg>`)).removeAlpha(); if (blur) s = s.blur(blur); return Float32Array.from(await s.raw().toBuffer()) }
const raw = async (input, w, h) => { let s = sharp(input).ensureAlpha(); if (w) s = h ? s.resize(Math.round(w), Math.round(h), { kernel: 'lanczos3', fit: 'fill' }) : s.resize(Math.round(w), null, { kernel: 'lanczos3' }); return s.raw().toBuffer({ resolveWithObject: true }) }
// ---- layout: the first art's places (the goat and two hexagons stand exactly where they did), then whatever the
// owner's new art moved: each hexagon is centred on its measured box there
const GX = Math.round(115 * K), GY = Math.round(96 * K)
const goats = { brown: await raw(R + 'public/brand/goat/goat-brown.webp', 765 * K), black: await raw(R + 'public/brand/goat/goat.webp', 765 * K) }
// (the ball takes the art's own measured dimming: the brown in the cut's lower left)
if (sh.ball && sh.ball !== 1) for (const g of Object.values(goats)) { const w = g.info.width; for (let y = Math.round(380 * K); y < g.info.height; y++) for (let x = 0; x < 250 * K; x++) { const i = (y * w + x) * 4; if (g.data[i] - g.data[i + 1] > 12) for (let k = 0; k < 3; k++) g.data[i + k] = Math.round(g.data[i + k] * sh.ball) } }
// (with the art's lower body under him, the cut's straight lower edge at the waist is feathered into it over its last rows)
if (sh.file) for (const g of Object.values(goats)) { const w = g.info.width, ya = Math.round(548 * K), yb = Math.round(580 * K); for (let y = ya; y < g.info.height; y++) for (let x = Math.round(262 * K); x < w; x++) { const i = (y * w + x) * 4; g.data[i + 3] = Math.round(g.data[i + 3] * Math.max(0, Math.min(1, (yb - y) / (yb - ya)))) } }
const BADGE = { arm: [646, 103], bolt: [145, 322], brain: [728, 515] }
const badge = {}, bpos = {}
for (const c of ['red', 'blue']) for (const b of Object.keys(BADGE)) { const f = R + `public/brand/goat/badge-${b}${c === 'blue' ? '-blue' : ''}.webp`, m = await sharp(f).metadata(), im = await raw(f, m.width * K); badge[c + b] = im
  if (c === 'red') { const w = im.info.width, h = im.info.height; let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (im.data[(y * w + x) * 4 + 3] > 240) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    const hx = sh.hexes?.[b]; bpos[b] = hx ? [Math.round((hx[0] + hx[2]) / 2 * S - (x0 + x1 + 1) / 2), Math.round((hx[1] + hx[3]) / 2 * S - (y0 + y1 + 1) / 2)] : [Math.round(BADGE[b][0] * K), Math.round(BADGE[b][1] * K)]
    console.log('hexagon', b, 'at', bpos[b], '(first art:', Math.round(BADGE[b][0] * K), Math.round(BADGE[b][1] * K) + ')') } }
// ---- the name on one line: the three words of public/brand/goat/line.webp set further apart with a small block
// between them, as the owner's art has it (measured there: the space between words 0.59 of the letters' height, the
// block 0.23 wide and 0.17 tall, a little under the middle; the face near-white at the top, 212 grey at the foot)
async function nameLine() {
  const { data, info } = await sharp(R + 'public/brand/goat/line.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height
  let ft = H, fb = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (data[i + 3] > 250 && data[i] > 170) { if (y < ft) ft = y; if (y > fb) fb = y } }
  const FH = fb - ft + 1
  for (let y = 0; y < H; y++) { const v = []; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (data[i + 3] > 250 && data[i] > 170) v.push(data[i]) } if (v.length < 20) continue; v.sort((a, b) => a - b); const t = Math.max(0, Math.min(1, (y - ft) / FH)), g = Math.max(0.85, Math.min(1.3, (254 - 42 * t) / v[v.length >> 1])); for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; for (let k = 0; k < 3; k++) data[i + k] = Math.min(255, Math.round(data[i + k] * g)) } }
  const runs = []; let s = -1
  for (let x = 0; x <= W; x++) { let u = false, y0 = H, y1 = 0; if (x < W) for (let y = 0; y < H; y++) if (data[(y * W + x) * 4 + 3] > 24) { u = true } if (u && s < 0) s = x; if (!u && s >= 0) { let a = H, b = 0; for (let xx = s; xx < x; xx++) for (let y = 0; y < H; y++) if (data[(y * W + xx) * 4 + 3] > 128) { if (y < a) a = y; if (y > b) b = y } runs.push({ a: s, b: x, tall: b - a + 1 }); s = -1 } }
  const words = [[]]; for (const r of runs) { if (r.tall < FH * 0.45) words.push([]); else words.at(-1).push(r) }
  if (words.length !== 3) throw new Error('expected three words in the one-line name, found ' + words.length)
  const GAP = Math.round(FH * 0.59), HW = Math.round(FH * 0.23), HH = Math.round(FH * 0.17), PAD = 6, parts = [], hy = []; let x = PAD
  for (let i = 0; i < 3; i++) { const a = words[i][0].a, b = words[i].at(-1).b; parts.push({ input: await sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left: a, top: 0, width: b - a, height: H }).png().toBuffer(), left: x, top: 0 }); x += b - a; if (i < 2) { hy.push(x + (GAP - HW) / 2); x += GAP } }
  const OW = x + PAD, cy = Math.round(ft + FH * 0.536 - HH / 2)
  const bars = hy.map(hx => `<rect x="${hx - 3}" y="${cy - 3}" width="${HW + 6}" height="${HH + 6}" rx="6" fill="#000" fill-opacity=".34"/><rect x="${hx - 1.5}" y="${cy - 1.5}" width="${HW + 3}" height="${HH + 3}" rx="4.5" fill="#000" fill-opacity=".38"/><rect x="${hx}" y="${cy}" width="${HW}" height="${HH}" rx="3" fill="#f1f1f1"/><rect x="${hx + 1}" y="${cy + 1}" width="${HW - 2}" height="${HH - 2}" rx="2" fill="#e6e6e6"/>`).join('')
  const buf = await sharp({ create: { width: OW, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([...parts, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${OW}" height="${H}">${bars}</svg>`), left: 0, top: 0 }]).png().toBuffer()
  return { buf, W: OW, H, face: { x: PAD + 2, y: ft, w: OW - 2 * PAD - 4, h: FH } }
}
const NL = await nameLine(), nbox = sh.lettering?.name || { x: 0.08, y: 0.725, w: 0.84, h: 0.08 }
const nsc = nbox.w * S / NL.face.w, name = await raw(NL.buf, NL.W * nsc), NAME_X = Math.round(nbox.x * S - NL.face.x * nsc), NAME_Y = Math.round((nbox.y + nbox.h / 2) * S - (NL.face.y + NL.face.h / 2) * nsc)
console.log('name: face', Math.round(NL.face.w * nsc), 'x', Math.round(NL.face.h * nsc), 'px; the art\'s', Math.round(nbox.w * S), 'x', Math.round(nbox.h * S))
// ---- MAKE THE GOAT: the system's geometric sans (Avenir Next Medium is the nearest to the art's letters: round O,
// narrow E, a stem about 0.13 of the cap height), light grey, tracked out until the line has the art's proportions
const tbox = sh.lettering?.tag || { x: 0.21, y: 0.85, w: 0.58, h: 0.024 }
const tagAt = async ls => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="3400" height="220"><text x="60" y="150" font-family="Avenir Next, Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="${process.env.TAGW || 500}" font-size="100" letter-spacing="${ls}" fill="${process.env.TAGC || '#cdd0cf'}">MAKE THE GOAT</text></svg>`)).trim({ threshold: 40 }).png().toBuffer({ resolveWithObject: true })
let ls = 60, tg; for (let i = 0; i < 12; i++) { tg = await tagAt(ls); const want = tbox.w / tbox.h, got = tg.info.width / tg.info.height; if (Math.abs(got - want) < 0.05) break; ls += (want - got) * tg.info.height / 12 }   // (12 gaps and a space carry the tracking)
let tag = await raw(tg.data, tbox.w * S, tbox.h * S), TAG_X = Math.round(tbox.x * S), TAG_Y = Math.round(tbox.y * S)
if (sh.file) {
  // his own letters (see OWNER above): a box round the measured line with a little room, coverage from lightness
  const PAD = Math.round(0.012 * S), x0 = Math.max(0, Math.round(tbox.x * S) - PAD), y0 = Math.max(0, Math.round(tbox.y * S) - PAD), w = Math.min(S - x0, Math.round(tbox.w * S) + PAD * 2), h = Math.min(S - y0, Math.round(tbox.h * S) + PAD * 2)
  const big = await sharp(sh.file).extract({ left: sh.box[0], top: sh.box[1], width: sh.box[2], height: sh.box[2] }).resize(S, S, { kernel: 'lanczos3' }).extract({ left: x0, top: y0, width: w, height: h }).removeAlpha().raw().toBuffer()
  const lum = i => (big[i] * 0.3 + big[i + 1] * 0.59 + big[i + 2] * 0.11), vals = []
  for (let i = 0; i < w * h; i++) vals.push(lum(i * 3)); const sorted = [...vals].sort((a, b) => a - b)
  const lo = sorted[Math.floor(sorted.length * 0.6)] + 12, hi = sorted[Math.floor(sorted.length * 0.995)], col = Math.round(hi)
  const out = Buffer.alloc(w * h * 4); for (let i = 0; i < w * h; i++) { const c = Math.max(0, Math.min(1, (vals[i] - lo) / Math.max(1, hi - lo - 10))); out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = col; out[i * 4 + 3] = Math.round(c * 255) }
  tag = { data: out, info: { width: w, height: h } }; TAG_X = x0; TAG_Y = y0
  console.log('tagline: his own letters, light', col, 'over', Math.round(lo))
}
console.log('tagline: letter-spacing', (ls / 100).toFixed(2) + 'em', '->', tag.info.width, 'x', tag.info.height, 'px (cap height', Math.round(tbox.h * S) + ')')
// ---- his body below the cut. The cut ends at his waist (the first art's two-line name covered the rest). The
// owner's new art shows him to the bottom edge, so that part is taken from it: every pixel there that is not field
// (grey, not green), with the lettering's two bands bridged from the rows above and below them, the rim's last
// pixels carried down from just inside it, the JPEG's grain smoothed. It already carries the art's own fade.
async function lowerBody() {
  if (!sh.file) { const wy = GY + 520 * K; return { layer: await raw(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><path d="M${GX + 268 * K} ${wy}L${GX + 640 * K} ${wy}C${GX + 640 * K} ${wy + 150} ${GX + 690 * K} ${S - 120} ${GX + 700 * K} ${S}L${GX + 190 * K} ${S}C${GX + 205 * K} ${S - 120} ${GX + 300 * K} ${wy + 170} ${GX + 268 * K} ${wy}Z" fill="#1b1b1d"/></svg>`)), shaded: false } }
  const { data: d, info } = await sharp(sh.file).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, [x0, y0, SZ] = sh.box, sq = makeShade(sh, SZ, true).sq
  const T0 = 0.615, r0 = Math.round(T0 * SZ), h = SZ - r0, px = new Float32Array(SZ * h * 4), hole = new Uint8Array(SZ * h)
  const nb = sh.lettering.name, tb = sh.lettering.tag, bands = [[nb.y - 0.008, nb.y + nb.h + 0.008], [tb.y - 0.007, tb.y + tb.h + 0.007]]
  const isLight = fx => { let k = 0; for (const s of ST) if (fx >= s) k++; return k % 2 === 1 }
  for (let y = 0; y < h; y++) { const t = (r0 + y) / SZ, inBand = bands.some(b => t >= b[0] && t <= b[1])
    for (let x = 0; x < SZ; x++) { const o = ((y0 + r0 + y) * W + x0 + x) * 3, r = d[o], g = d[o + 1], b = d[o + 2], i = (y * SZ + x) * 4, k = y * SZ + x
      if (inBand || sq(x, r0 + y, SZ).inside < 11) { hole[k] = 1; continue }
      const fg = isLight(x / SZ) ? interp(sh.curveL, t) * sh.light[1] : interp(sh.curveD, t) * sh.dark[1], gn = g - (r + b) / 2
      let a = Math.max(0, Math.min(1, 1 - (gn - 3) / Math.max(5, 0.5 * fg))); if (r - g > 18 || Math.min(r, g, b) > 110) a = 0   // (the ball, a hexagon, a letter: not him)
      px[i] = r * a; px[i + 1] = g * a; px[i + 2] = b * a; px[i + 3] = a } }
  // bridge the holes column by column: between the last good row above and the first good row below (or carried down)
  for (let x = 0; x < SZ; x++) { let y = 0; while (y < h) { if (!hole[y * SZ + x]) { y++; continue } let e = y; while (e < h && hole[e * SZ + x]) e++
    const up = y > 0 ? y - 1 : -1, dn = e < h ? e : -1, avg = (yy) => { const v = [0, 0, 0, 0]; let n = 0; for (let dy = 0; dy < 3; dy++) { const Y = yy + (yy === up ? -dy : dy); if (Y < 0 || Y >= h || hole[Y * SZ + x]) continue; for (let k = 0; k < 4; k++) v[k] += px[(Y * SZ + x) * 4 + k]; n++ } return n ? v.map(q => q / n) : null }
    const A = up >= 0 ? avg(up) : null, B = dn >= 0 ? avg(dn) : null
    for (let Y = y; Y < e; Y++) { const u = (Y - y + 1) / (e - y + 1), s = u * u * (3 - 2 * u); for (let k = 0; k < 4; k++) px[(Y * SZ + x) * 4 + k] = A && B ? A[k] + (B[k] - A[k]) * s : (A || B || [0, 0, 0, 0])[k] } y = e } }
  const out = Buffer.alloc(SZ * h * 4); for (let i = 0; i < SZ * h; i++) { const a = px[i * 4 + 3]; out[i * 4 + 3] = Math.round(a * 255); for (let k = 0; k < 3; k++) out[i * 4 + k] = a > 0.004 ? Math.min(255, Math.round(px[i * 4 + k] / a)) : 0 }
  const layer = await sharp(out, { raw: { width: SZ, height: h, channels: 4 } }).blur(0.8).resize(S, Math.round(h * S / SZ), { kernel: 'cubic', fit: 'fill' }).raw().toBuffer({ resolveWithObject: true })
  return { layer, shaded: true, top: S - layer.info.height }
}
const LB = await lowerBody()
const over = (dst, src, ox, oy, f) => { const w = src.info.width, h = src.info.height, d = src.data; for (let y = 0; y < h; y++) { const Y = y + oy; if (Y < 0 || Y >= S) continue; const m = f ? f(Y) : 1; for (let x = 0; x < w; x++) { const X = x + ox; if (X < 0 || X >= S) continue; const i = (y * w + x) * 4, a = d[i + 3] / 255; if (!a) continue; const o = (Y * S + X) * 3; for (let k = 0; k < 3; k++) dst[o + k] = dst[o + k] * (1 - a) + d[i + k] * m * a } } }
const shadow = async (src, blur, op) => { const w = src.info.width, h = src.info.height, pad = Math.ceil(blur * 3); const a = Buffer.alloc(w * h); for (let i = 0; i < w * h; i++) a[i] = src.data[i * 4 + 3] > 200 ? 255 : 0; const b = await sharp(a, { raw: { width: w, height: h, channels: 1 } }).extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#000' }).blur(blur).toColourspace('b-w').raw().toBuffer(); const W2 = w + pad * 2, H2 = h + pad * 2, out = Buffer.alloc(W2 * H2 * 4); for (let i = 0; i < W2 * H2; i++) out[i * 4 + 3] = Math.round(b[i] * op); return { data: out, info: { width: W2, height: H2 }, pad } }
// the hexagons' top light, as measured on the art's arm hexagon: white let into the face at its top, fading out by
// the middle; the foot a touch dimmer. (Their soft shadow is in the cut pieces already; the art's is a little tighter
// and darker close in, so a small close shadow is added under each.)
const bevel = src => { const w = src.info.width, h = src.info.height, d = Buffer.from(src.data); let y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 240) { if (y < y0) y0 = y; if (y > y1) y1 = y } for (let y = y0; y <= y1; y++) { const t = (y - y0) / (y1 - y0), lift = t < 0.5 ? sh.badge.lift * (1 - t / 0.5) : 0, dim = t > 0.45 ? (1 - sh.badge.dim) * Math.min(1, (t - 0.45) / 0.3) : 0; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] < 240) continue; for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, d[i + k] + (255 - d[i + k]) * lift - d[i + k] * dim)) } } return { data: d, info: src.info } }
const nameSh = await shadow(name, 5, 0.4), bsh = {}
for (const k of Object.keys(badge)) { bsh[k] = await shadow(badge[k], 9, 0.1); badge[k] = bevel(badge[k]) }
// ---- (owner 12-16: "make font exact too", and the hexagons' shine like his): both are taken from his art itself.
// OWNER is his art at the icon's size over its squircle. Each blue hexagon's face is his red hexagon's own pixels with
// the red turned to the cobalt (the way scripts/brand/badges-green.mjs recolours: a pixel is white mixed with a shade of
// the red, and keeps that mix in blue), inside our cut's own outline (its edge pixels keep the cut's colour, since his
// edges are mixed with the green round them). The tagline is his own letters: their lightness off the dark under them
// as the coverage, in the letters' own light grey.
const OWNER = sh.file ? await sharp(sh.file).extract({ left: sh.box[0], top: sh.box[1], width: sh.box[2], height: sh.box[2] }).resize(S, S, { kernel: 'lanczos3' }).blur(0.9).removeAlpha().raw().toBuffer() : null   // (a touch soft: the JPEG's 8px blocks would show once recoloured)
if (OWNER) {
  const TO = [0x00, 0x57, 0xC4], RED = 252
  for (const b of Object.keys(BADGE)) {
    const im = badge['blue' + b], w = im.info.width, h = im.info.height, d = im.data, [ox, oy] = bpos[b]
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, al = d[i + 3] / 255; if (al <= 0) continue
      const X = ox + x, Y = oy + y; if (X < 0 || Y < 0 || X >= S || Y >= S) continue
      const o = (Y * S + X) * 3, r = OWNER[o], g = OWNER[o + 1], bl = OWNER[o + 2]
      const a = Math.min(g, bl) / 255, sv = a >= 0.999 ? 1 : Math.max(0, Math.min(1.15, (r - a * 255) / ((1 - a) * RED)))
      // (his pixel inside, the cut's own at the soft edge, and wherever his pixel there isn't the badge's red or white:
      // where the goat's shoulder overlaps the bolt's hexagon in his art)
      const isBadge = a > 0.75 || r - Math.max(g, bl) > 60
      const t = isBadge ? Math.max(0, Math.min(1, (al - 0.82) / 0.16)) : 0
      for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] * (1 - t) + Math.max(0, Math.min(255, a * 255 + (1 - a) * TO[k] * sv)) * t)
    }
  }
}
// ---- the foreground, in the full-bleed icon's own places: a premultiplied RGBA layer (P colour, A alpha) built in
// the order the icon is drawn, so field * (1 - A) + P is exactly the icon. `main` marks what must stay in the safe zone
// (everything but the lower body, which may run off the edge as it does on the full-bleed icon)
const P = new Float32Array(S * S * 3), A = new Float32Array(S * S), main = new Uint8Array(S * S)
const put = (src, ox, oy, f, isMain = true) => { const w = src.info.width, h = src.info.height, d = src.data; for (let y = 0; y < h; y++) { const Y = y + oy; if (Y < 0 || Y >= S) continue; const m = f ? f(Y) : 1; for (let x = 0; x < w; x++) { const X = x + ox; if (X < 0 || X >= S) continue; const i = (y * w + x) * 4, a = d[i + 3] / 255; if (!a) continue; const o = Y * S + X; for (let k = 0; k < 3; k++) P[o * 3 + k] = P[o * 3 + k] * (1 - a) + d[i + k] * m * a; A[o] = A[o] * (1 - a) + a; if (isMain && a > 0.25) main[o] = 1 } } }
const shade = makeShade(sh, S, false)
for (const b of Object.keys(BADGE)) put(bsh['blue' + b], bpos[b][0] - bsh['blue' + b].pad, bpos[b][1] - bsh['blue' + b].pad + 7, null, false)
if (LB.shaded) put(LB.layer, 0, LB.top, null, false); else put(LB.layer, 0, 0, shade.figure, false)
// (the bolt's hexagon sits behind his shoulder in the owner's art; the other two in front)
put(badge['bluebolt'], bpos.bolt[0], bpos.bolt[1])
put(goats.brown, GX, GY, shade.figure)
for (const b of Object.keys(BADGE)) if (b !== 'bolt') put(badge['blue' + b], bpos[b][0], bpos[b][1])
put(nameSh, NAME_X - nameSh.pad, NAME_Y - nameSh.pad + 5, null, false); put(name, NAME_X, NAME_Y)
put(tag, TAG_X, TAG_Y)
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
const iconRGB = toBuf((i, k) => fieldIOS[i * 3 + k] * (1 - A[i]) + P[i * 3 + k], 3)
shadeIOS.rim(iconRGB)
const png = (buf, ch, w = S, h = S) => sharp(buf, { raw: { width: w, height: h, channels: ch } }).png({ compressionLevel: 9 })
await png(iconRGB, 3).toFile(R + 'assets/icon-only.png')
await png(iconRGB, 3).toFile(R + 'assets/icon-source.png')
await png(toBuf((i, k) => field[i * 3 + k], 3), 3).toFile(R + 'assets/icon-background.png')
// ---- the foreground scaled into the safe zone. The largest scale (and its height) that keeps every `main` pixel
// within SAFE of the middle; the lower body is then carried on down to the bottom edge from its last row
const SAFE = 0.5 * S * (66 / 72) * 0.985, pts = []
for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) if (main[y * S + x]) pts.push(x + 0.5, y + 0.5)
const fits = (s, oy) => { const ox = (S - S * s) / 2; for (let i = 0; i < pts.length; i += 2) if (Math.hypot(ox + pts[i] * s - S / 2, oy + pts[i + 1] * s - S / 2) > SAFE) return false; return true }
let best = { s: 0, oy: 0 }
for (let oy = 0; oy <= S * 0.3; oy += 2) { let lo = 0.4, hi = 1; for (let it = 0; it < 18; it++) { const m = (lo + hi) / 2; if (fits(m, oy)) lo = m; else hi = m } if (lo > best.s + 1e-4) best = { s: lo, oy } }
const FW = Math.round(S * best.s), FX = Math.round((S - FW) / 2), FY = Math.round(best.oy)
console.log('foreground: scale', best.s.toFixed(3), FW + 'px at', FX, FY, '(safe radius', Math.round(SAFE) + 'px)')
const fgStraight = Buffer.alloc(S * S * 4); for (let i = 0; i < S * S; i++) { const a = A[i]; fgStraight[i * 4 + 3] = Math.round(a * 255); for (let k = 0; k < 3; k++) fgStraight[i * 4 + k] = a > 0.002 ? Math.min(255, Math.round(P[i * 3 + k] / a)) : 0 }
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
console.log('wrote assets/icon-only.png, icon-source.png, icon-background.png, icon-foreground.png')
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
