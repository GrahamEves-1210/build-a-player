// Home's lockup figure, the tries the owner asked for on 12-16:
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
// ── the brown head ────────────────────────────────────────────────────────────────────────────────────────────────
// (owner 12-16: "pixel perfect, mainly around ear, beard and lower neck". Drawn outlines round the head cut through
// its shapes: a straight edge across the neck's fur, half tones on the jersey beside the beard.) The head is found
// from the art itself. His fur is drawn as dark outline shapes with lighter shapes inside them, so:
//   1. the dark outline is every dark pixel joined to the dark of his face (inside a loose fence that only keeps it
//      from running on into the jersey's own darks: the fence runs down the middle of the pale collar band)
//   2. the rest of him is whatever that outline closes off: a pixel that can't be reached from outside the fence
//      without crossing the outline (the jersey, the collar and the bare edges can; the fur inside can't)
//   3. the horns are a wall: nothing of them is taken, nothing leaks through them
// Then two tones of brown for the fur, tan strands for the beard, and every highlight left as light as drawn.
const FENCE = [[120,170],[115,95],[200,25],[330,-5],[425,-5],[475,40],[505,115],[555,165],[618,205],[628,248],[594,290],[590,344],[552,378],[522,360],[508,343],[389,396],[298,311],[294,318],[272,318],[266,296],[262,270],[295,215],[220,155]]
const HORN = [[140,160],[125,100],[200,30],[330,-5],[420,-5],[470,40],[492,114],[472,109],[447,105],[420,111],[397,121],[380,133],[365,147],[338,134],[300,107],[250,100],[195,112]]
const N = W * H, L = new Float32Array(N), fence = new Uint8Array(N), wall = new Uint8Array(N)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; L[i] = (goat[i * 4] + goat[i * 4 + 1] + goat[i * 4 + 2]) / 3; if (y < 400 && x > 100 && x < 640) { fence[i] = inside(FENCE, x, y) ? 1 : 0; wall[i] = inside(HORN, x, y) ? 1 : 0 } }
const solid = i => goat[i * 4 + 3] > 128
const DARK = 28   // (the art's tones are flat: outline 13, fur and jersey exactly 30, collar 53. A hairline of outline is as light as 27 where it is one soft pixel wide, so the cut sits just under the 30)
// 1. the outline
const D = new Uint8Array(N); { const q = []
  for (let y = 150; y < 260; y++) for (let x = 380; x < 520; x++) { const i = y * W + x; if (fence[i] && !wall[i] && solid(i) && L[i] < DARK && !D[i]) { D[i] = 1; q.push(i) } }
  while (q.length) { const i = q.pop(), x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !D[j] && fence[j] && !wall[j] && solid(j) && L[j] < DARK) { D[j] = 1; q.push(j) } } }
// 2. what it closes off: flood in from outside the fence, stopped by the outline and the horns
const R = new Uint8Array(N); { const q = []
  for (let i = 0; i < N; i++) if (!fence[i] && !wall[i]) { R[i] = 1; const x = i % W; if ((x > 0 && fence[i - 1]) || (x < W - 1 && fence[i + 1]) || (i >= W && fence[i - W]) || (i < N - W && fence[i + W])) q.push(i) }
  while (q.length) { const i = q.pop(), x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !R[j] && !D[j] && !wall[j]) { R[j] = 1; q.push(j) } } }
const head = new Uint8Array(N)
for (let i = 0; i < N; i++) if (fence[i] && !wall[i] && goat[i * 4 + 3] > 8 && (D[i] || !R[i])) head[i] = 1
// (the outline's soft edge: the dark pixels one step out from it, where it fades into the jersey or the air)
for (let pass = 0; pass < 2; pass++) { const add = []; for (let i = W; i < N - W; i++) if (!head[i] && fence[i] && !wall[i] && goat[i * 4 + 3] > 8 && L[i] < 29.5 && (head[i - 1] || head[i + 1] || head[i - W] || head[i + W])) add.push(i); for (const i of add) head[i] = 1 }
// (pinholes: a pixel the flood slipped into through the outline's grain, with his pixels on at least three sides)
for (let pass = 0; pass < 3; pass++) { const add = []; for (let i = W; i < N - W; i++) if (!head[i] && fence[i] && !wall[i] && goat[i * 4 + 3] > 8 && head[i - 1] + head[i + 1] + head[i - W] + head[i + W] >= 3) add.push(i); for (const i of add) head[i] = 1 }
const brown = l => [l * 2.5 + 8, l * 1.62 + 4, l * 1.0 + 3]
const TAN_D = [44, 27, 16], TAN_L = [226, 184, 132]
const inBeard = (x, y) => x > 500 && x < 586 && y > 272 && y < 374
{
  const o = Buffer.from(goat); let n = 0
  for (let i = 0; i < N; i++) {
    if (!head[i]) continue
    const x = i % W, y = (i - x) / W, k = i * 4, l = L[i]; let c
    if (inBeard(x, y) && !D[i]) {
      // a strand, on the tan ramp by its own shade; the gap the collar showed through under the last strand is dark
      const strand = x > 546 && y > 338 ? 0 : Math.max(0, Math.min(1, (l - 44) / 18)), t = strand * Math.max(0, Math.min(1, (l - 20) / 150))
      c = strand ? TAN_D.map((v, q) => v + (TAN_L[q] - v) * t) : brown(13)   // (the dark between the strands is the outline's own brown)
    } else if (D[i] && l < 24) { c = brown(13) } else {   // (the outline itself: its one brown)
      // two flat fur tones; anything lighter is an edge on its way to a highlight: from the fur's brown to the drawn
      // grey-white, never through orange
      // (the art's two fur tones are flat, 13 and 30, with a little grain in the file: each is set to its one brown, so
      // the grain isn't stretched into speckle; only the soft pixel between them is mixed)
      const e = Math.max(0, Math.min(1, (l - 19) / 8)), flat = 13 + (Math.min(l, 36) < 27 ? 17 * e : Math.max(17, Math.min(l, 36) - 13) * e)
      const t = Math.max(0, Math.min(1, (l - 36) / 110)), m = brown(l >= 34 ? Math.min(l, 36) : flat), hi = Math.max(l, 150)
      c = [m[0] + (hi - m[0]) * t, m[1] + (hi - m[1]) * t, m[2] + (hi - m[2]) * t]
    }
    o[k] = Math.round(c[0]); o[k + 1] = Math.round(c[1]); o[k + 2] = Math.round(c[2]); n++
  }
  await save(o, W, H, 'goat-brown')
  // his head alone, horns and all, for the favicon and the icons (scripts/brand/favicon.mjs): the head found above
  // and the horns' own pixels, cut from the brown figure and trimmed to its edges
  { const hd = Buffer.alloc(N * 4); let x0 = W, y0 = H, x1 = 0, y1 = 0
    for (let i = 0; i < N; i++) if ((head[i] || (wall[i] && goat[i * 4 + 3] > 8)) ) { const x = i % W, y = (i - x) / W; hd[i * 4] = o[i * 4]; hd[i * 4 + 1] = o[i * 4 + 1]; hd[i * 4 + 2] = o[i * 4 + 2]; hd[i * 4 + 3] = o[i * 4 + 3]; if (o[i * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } }
    await sharp(hd, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toFile('assets/brand-src/goat-head-brown-cut.png') }
  console.log('brown head pixels', n)
  if (process.argv[2]) { const m = Buffer.alloc(N * 3); for (let i = 0; i < N; i++) { const v = head[i] ? (D[i] ? [255, 80, 80] : [80, 200, 255]) : wall[i] ? [90, 90, 20] : fence[i] ? [40, 40, 40] : [0, 0, 0]; m[i * 3] = v[0]; m[i * 3 + 1] = v[1]; m[i * 3 + 2] = v[2] } await sharp(m, { raw: { width: W, height: H, channels: 3 } }).png().toFile(process.argv[2]) }
}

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
