// Home's lockup figure, the tries the owner asked for on 12-16:
//   goat-gray*  the goat with his head and horns lifted to a lighter grey
//   goat-brown* the goat with a brown head (horns stay grey)
//   qb*         the helmeted quarterback from assets/brand-src/helmet-qb-source.png, cut from its dark background,
//               framed and cut along the bottom like the goat so the lockup's layout holds
// Run from the repo root: node scripts/brand/goat-variants.mjs   (needs public/brand/goat/goat.webp)
import { createRequire } from 'module'
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const OUT = 'public/brand/goat'
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }
const save = async (buf, W, H, name) => { const im = sharp(buf, { raw: { width: W, height: H, channels: 4 } }); await im.clone().webp({ lossless: true, effort: 6 }).toFile(`${OUT}/${name}.webp`); for (const w of [192, 384]) await im.clone().resize(w, null, { kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }).toFile(`${OUT}/${name}-${w}.webp`) }

const { data: goat, info } = await sharp(`${OUT}/goat.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const W = info.width, H = info.height
// the goat's head with the fur inside the collar (goat.webp's own pixels), and his horns
const HEAD = [[140,160],[125,100],[200,30],[330,-5],[420,-5],[470,40],[500,115],[550,165],[612,208],[622,245],[585,285],[582,298],[582,339],[546,373],[513,347],[503,330],[387,378],[311,297],[290,297],[275,265],[300,215],[225,150]]
const HORN = [[140,160],[125,100],[200,30],[330,-5],[420,-5],[470,40],[492,114],[472,109],[447,105],[420,111],[397,121],[380,133],[365,147],[338,134],[300,107],[250,100],[195,112]]   // (its lower edge keeps to the horn: the light ridge on top of the head, between the horns' base and the brow, is the head's)
const BEARD = [[505,275],[578,283],[577,326],[568,345],[548,365],[535,362],[527,336],[512,323]]   // (the beard's own outline, traced: the jersey beside its tips is outside)
const BEARD_IN = BEARD
const tint = (ramp, horns, beard) => {
  const o = Buffer.from(goat)
  for (let y = 0; y < 400; y++) for (let x = 100; x < 640; x++) {
    const i = (y * W + x) * 4; if (o[i + 3] < 4 || !inside(HEAD, x, y)) continue
    const r = o[i], g = o[i + 1], b = o[i + 2], l = (r + g + b) / 3
    if (y > 286 && l > 43 && l < 70 && x < 505) continue          // the jersey's collar band, lighter than any fur
    const horn = inside(HORN, x, y), f = horn ? horns : ramp; if (!f) continue
    if (x > 576 && y > 284 && l >= 24) continue                  // the jersey right of the beard: only the beard's dark outline is his there
    if (inside(BEARD, x, y)) {
      // his beard takes the colour too (owner 12-16): its light strands, its dark outline, and the edge pixels between
      // them (a mid tone with a light strand within 2px); the jersey's mid greys around it stay
      let near = l > 62 || l < 22
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { const k = ((y + dy) * W + x + dx) * 4; if ((goat[k] + goat[k + 1] + goat[k + 2]) / 3 > 95) { near = true; break } }
      if (!near && !inside(BEARD_IN, x, y)) continue              // inside the beard's own outline every pixel is beard: the shadow under the chin, the gaps between strands
      // (two tones, as drawn: the strands, and the dark between and round them. A strand's own shading runs on the
      // ramp; anything darker than a strand is the dark, whole, so the gaps and tips aren't blotched with half tones)
      // (the gap under the right-hand strand: the collar showed through it in grey, all dark now)
      const strand = x > 546 && y > 338 ? 0 : Math.max(0, Math.min(1, (l - 44) / 18)), t = strand * Math.max(0, Math.min(1, (l - 20) / 150)), c = beard(t)
      o[i] = Math.round(c[0]); o[i + 1] = Math.round(c[1]); o[i + 2] = Math.round(c[2]); continue
    }
    if (x > 486 && y > 302 && (l > 24 || y > 322)) continue      // the collar and jersey round the beard's tips: not his (the dark under his jaw, above them, is)
    let c, w = 1
    if (f === brown) {
      // two flat fur tones; anything lighter is an edge on its way to a highlight, so it goes from the fur's brown to
      // the drawn grey-white without passing through orange
      const t = Math.max(0, Math.min(1, (l - 36) / 110)), m = brown(Math.min(l, 36)), hi = Math.max(l, 150)
      c = [m[0] + (hi - m[0]) * t, m[1] + (hi - m[1]) * t, m[2] + (hi - m[2]) * t]
    } else { w = Math.max(0, Math.min(1, (98 - l) / 30)); c = f(l) }   // whites (eye, edge light) stay
    o[i] = Math.round(r + (c[0] - r) * w); o[i + 1] = Math.round(g + (c[1] - g) * w); o[i + 2] = Math.round(b + (c[2] - b) * w)
  }
  return o
}
const grey = l => [l * 1.6 + 26, l * 1.6 + 27, l * 1.6 + 30], brown = l => [l * 2.5 + 8, l * 1.62 + 4, l * 1.0 + 3]
// beards, dark outline to light strand: a tan one on the brown head, a paler grey one on the grey head
const mix = (a, b) => t => a.map((v, k) => v + (b[k] - v) * t)
await save(tint(grey, grey, mix([52, 53, 57], [232, 234, 238])), W, H, 'goat-gray')
await save(tint(brown, null, mix([44, 27, 16], [226, 184, 132])), W, H, 'goat-brown')

// the quarterback: the background is a neutral top-to-bottom gradient, the figure's darks all lean blue
const src = await sharp('assets/brand-src/helmet-qb-source.png').removeAlpha().raw().toBuffer({ resolveWithObject: true })
const SW = src.info.width, SH = src.info.height, sd = src.data
const cut = Buffer.alloc(SW * SH * 4)
for (let y = 0; y < SH; y++) { const bg = sd[(y * SW + 4) * 3]; for (let x = 0; x < SW; x++) { const i = (y * SW + x) * 3, r = sd[i], g = sd[i + 1], b = sd[i + 2], isBg = Math.abs(r - g) <= 1 && Math.abs(g - b) <= 1 && Math.abs(r - bg) <= 2, o = (y * SW + x) * 4; cut[o] = r; cut[o + 1] = g; cut[o + 2] = b; cut[o + 3] = isBg ? 0 : 255 } }
const box = { left: 395, top: 410, width: 3240, height: 2630 }, s = W / box.width, h = Math.round(box.height * s), top = H - h
const small = await sharp(cut, { raw: { width: SW, height: SH, channels: 4 } }).extract(box).resize(W, h, { kernel: 'lanczos3' }).raw().toBuffer()
const qb = Buffer.alloc(W * H * 4); small.copy(qb, top * W * 4)
// the bottom: the ball keeps its whole shape; right of it the body ends where the goat's does, column by column
const ballRight = Math.round((1255 - box.left) * s) + 6
let last = H; for (let x = W - 1; x >= ballRight; x--) { let yb = -1; for (let y = H - 1; y > 300; y--) if (goat[(y * W + x) * 4 + 3] > 128) { yb = y; break } if (yb < 0) yb = last; last = yb; for (let y = yb; y < H; y++) { const a = (y * W + x) * 4 + 3; qb[a] = y === yb ? qb[a] >> 1 : 0 } }
await save(qb, W, H, 'qb')
console.log('ok', W, H, 'qb top', top, 'ball right', ballRight)
