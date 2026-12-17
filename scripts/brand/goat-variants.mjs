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
const FENCE = [[120,170],[115,95],[200,25],[330,-5],[425,-5],[475,40],[505,115],[555,165],[618,205],[628,248],[594,290],[590,344],[552,378],[533,379],[521,377],[520,361],[508,343],[389,396],[298,311],[294,318],[272,318],[266,296],[262,270],[295,215],[220,155]]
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
const ring = new Uint8Array(N)
for (let pass = 0; pass < 2; pass++) { const add = []; for (let i = W; i < N - W; i++) if (!head[i] && fence[i] && !wall[i] && goat[i * 4 + 3] > 8 && L[i] < 29.5 && (head[i - 1] || head[i + 1] || head[i - W] || head[i + W])) add.push(i); for (const i of add) { head[i] = 1; ring[i] = 1 } }
// (pinholes: a pixel the flood slipped into through the outline's grain, with his pixels on at least three sides)
for (let pass = 0; pass < 3; pass++) { const add = []; for (let i = W; i < N - W; i++) if (!head[i] && fence[i] && !wall[i] && goat[i * 4 + 3] > 8 && head[i - 1] + head[i + 1] + head[i - W] + head[i + W] >= 3) add.push(i); for (const i of add) head[i] = 1 }
const brown = l => [l * 2.5 + 8, l * 1.62 + 4, l * 1.0 + 3]
const TAN_D = [44, 27, 16], TAN_L = [226, 184, 132]
const inBeard = (x, y) => x > 500 && x < 586 && y > 272 && y < 374
// ── the paint (owner 12-16: "smooth out coloring... seems like there's static around the edges") ────────────────
// The art is not clean line work at this size: its edges are a hard step with one or two grainy pixels and a
// sharpening halo, and the fur's two greys are only 17 apart. Painting each pixel by its own grey gave every edge
// a ragged step, specks of the wrong brown, and a fringe of fur brown round the silhouette (the outline's fade into
// the jersey read as fur). So no pixel is painted by its own grey now. Each tone is a SHAPE: a coverage mask read
// from the art, redrawn at four times the size (smoothed, cut at half), and brought back down, which leaves one
// clean anti-aliased pixel along every edge. The flat tones are then laid one over the other through those masks:
//   outline brown everywhere  <  fur brown  <  the light shapes (stripes, eye, beard strands)
// and the whole head goes over the art through the silhouette's own mask, mixed at the edge with the jersey beside
// it. The tones are the ones the first paint used; the shapes sit where they were (each mask is cut at half
// coverage); nothing outside the head's pixels is touched.
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v
const AL = i => goat[i * 4 + 3]
const OFF = []; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const d = Math.hypot(dx, dy); if (d > 0 && d <= 6.01) OFF.push([dx, dy, d]) } OFF.sort((p, q) => p[2] - q[2])
// a mask (0..1) redrawn smooth: four times the size, softened, cut at half, averaged back down
const SS = 4
const smooth = async (m, sigma) => {
  const u8 = Buffer.alloc(N); for (let i = 0; i < N; i++) u8[i] = Math.round(clamp(m[i]) * 255)
  const big = await sharp(u8, { raw: { width: W, height: H, channels: 1 } }).resize(W * SS, H * SS, { kernel: 'cubic' }).blur(sigma).toColourspace('b-w').raw().toBuffer()
  const out = new Float32Array(N), BW = W * SS
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let c = 0; for (let v = 0; v < SS; v++) { const r = (y * SS + v) * BW + x * SS; for (let u = 0; u < SS; u++) if (big[r + u] >= 128) c++ } out[y * W + x] = c / (SS * SS) }
  return out
}
// which side of the outline a dark pixel is on. Its inner edge fades into the fur, its outer edge into whatever is
// beside the head; both fades are the same greys, so they are told apart by which is nearer: the fur the outline
// closes off, or a pixel that isn't his at all. `sil` is how much of an outer-edge pixel is outline (the rest is
// the jersey, collar or rim showing: read against that neighbour's own grey); `ext` marks the outer edge, where
// there is never fur
// (what the outline closes off, less the grain: a few lighter pixels alone in the dark are not a patch of fur. A
// shape counts from a dozen pixels, or if it is one of the light ones)
const inner = new Uint8Array(N); { const seen = new Uint8Array(N)
  for (let i0 = 0; i0 < N; i0++) { if (seen[i0] || !head[i0] || D[i0] || ring[i0]) continue; const comp = [i0]; seen[i0] = 1; let top = 0
    for (let p = 0; p < comp.length; p++) { const i = comp[p], x = i % W; if (L[i] > top) top = L[i]; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && head[j] && !D[j] && !ring[j]) { seen[j] = 1; comp.push(j) } }
    if (comp.length >= 12 || top >= 62) for (const i of comp) inner[i] = 1 } }
const isIn = i => inner[i] === 1
const sil = new Float32Array(N), ext = new Uint8Array(N), near = new Int32Array(N).fill(-1)
for (let i = 0; i < N; i++) {
  if (!head[i]) continue
  // (against the air the art's edge is a soft fade of its alpha, four pixels wide. Brown all the way out, that fade
  // is a fuzz of brown round him on a dark page; so his edge is drawn at the fade's half, and what is left of the
  // fade beyond it stays the art's own dark, as round the rest of the figure)
  sil[i] = AL(i) < 250 ? clamp(AL(i) / 255 * 2 - 0.5) : 1
  if (isIn(i)) continue
  const x = i % W, y = (i - x) / W; let q = -1, dOut = 9, dIn = 9
  for (const [dx, dy, d] of OFF) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (!head[j]) { if (d < dOut) { dOut = d; q = j } } else if (isIn(j) && d < dIn) dIn = d; if (dOut < 9 && dIn < 9) break }
  if (!ring[i] && dIn <= dOut) continue             // (the inner edge: fur beside it)
  ext[i] = 1                                        // (the outer edge, or dark with no fur anywhere near: never fur)
  if (q < 0 || dOut > 5.01) continue
  near[i] = q
  if (AL(i) < 250 || AL(q) < 250) continue          // (against the air: the art's own alpha is the edge)
  const qx = q % W, qy = (q - qx) / W; let bg = L[q]
  for (const [dx, dy, d] of OFF) { if (d > 2.5) break; const xx = qx + dx, yy = qy + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (!head[j] && AL(j) >= 250 && L[j] <= L[q] + 25 && L[j] > bg) bg = L[j] }
  if (bg - 14 >= 8) sil[i] = clamp((bg - L[i]) / (bg - 14))   // (dark against dark, a horn's outline: no fade to read, the pixel is his)
}
const silIn = sil
// the fur: the lighter of the two greys (13 and 30), inside the outline only, and none in the beard
const furIn = new Float32Array(N)
for (let i = 0; i < N; i++) { if (!head[i] || ext[i] || AL(i) < 250) continue; const x = i % W, y = (i - x) / W; if (!inBeard(x, y)) furIn[i] = clamp((L[i] - 17) / 11) }
// the light shapes: stripes (about 100), beard strands (77 to 105), the eye (240), each cut halfway between its own
// grey and the dark beside it; the gap the collar showed through under the last strand stays dark
const lightIn = new Float32Array(N)
for (let i = 0; i < N; i++) {
  if (!isIn(i) || L[i] < 36) continue
  const x = i % W, y = (i - x) / W; if (inBeard(x, y) && x > 546 && y > 338) continue
  let hi = L[i], lo = Math.min(L[i], 30)
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = (y + dy) * W + x + dx; if (j < 0 || j >= N || !head[j]) continue; if (L[j] > hi) hi = L[j]; if (L[j] < lo) lo = L[j] }
  if (hi < 62) continue
  lightIn[i] = clamp(0.5 + (L[i] - (lo + hi) / 2) / ((hi - lo) * 0.6))
}
// (under a light shape, and in the half-grey pixel along its edge, the grey says nothing about fur or outline: a
// stripe's edge on the outline passes through the fur's grey on its way down. There the fur's mask is carried in
// from the sure pixels around, so a stripe lying on fur has fur under its edge and one lying on the outline has none,
// and no rim of fur brown shows between a light shape and the dark beside it)
{ const und = new Uint8Array(N); let left = 0
  for (let i = W + 1; i < N - W - 1; i++) { if (!head[i] || ext[i]) continue; let a = lightIn[i] > 0; if (!a) for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (lightIn[j] >= 0.5) { a = true; break } if (a) { und[i] = 1; left++ } }
  while (left) { const set = []
    for (let i = W + 1; i < N - W - 1; i++) { if (!und[i]) continue; let n = 0, v = 0; for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (head[j] && !und[j]) { n++; if (furIn[j] >= 0.5) v++ } if (n) set.push([i, v * 2 >= n ? 1 : 0]) }
    if (!set.length) break
    for (const [i, v] of set) { const x = i % W, y = (i - x) / W; furIn[i] = inBeard(x, y) ? 0 : v; und[i] = 0; left-- } } }
// (where a stripe lies straight on the fur the art has a hairline of dark between them, a pixel or two of sharpening
// halo that comes and goes: redrawn it is a row of dots. It is fur: a dark pixel with a stripe on one side and fur
// on the other, each within a pixel and a half; "fur" and "stripe" here are the redrawn shapes, not the grain)
{ const add = [], F0 = await smooth(furIn, 2.2), L0 = await smooth(lightIn, 1.8)
  for (let i = 0; i < N; i++) { if (!head[i] || ext[i] || F0[i] >= 0.5 || L0[i] >= 0.5) continue; const x = i % W, y = (i - x) / W; if (inBeard(x, y)) continue; let a = 0, b = 0
    for (const [dx, dy, d] of OFF) { if (d > 1.5) break; const j = (y + dy) * W + x + dx; if (j < 0 || j >= N) continue; if (L0[j] >= 0.5) a = 1; else if (F0[j] >= 0.5) b = 1 }
    if (a && b) add.push(i) }
  // (and a dot of dark left alone in the fur, the last of such a line or a speck of grain: a handful of pixels at most)
  const seen = new Uint8Array(N), dark = i => head[i] && !ext[i] && F0[i] < 0.85 && L0[i] < 0.85
  for (let i0 = 0; i0 < N; i0++) { if (seen[i0] || !dark(i0)) continue; const comp = [i0]; seen[i0] = 1
    for (let p = 0; p < comp.length; p++) { const i = comp[p], x = i % W, y = (i - x) / W; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (!seen[j] && dark(j)) { seen[j] = 1; comp.push(j) } } }
    if (comp.length <= 6 && !comp.some(i => inBeard(i % W, (i - i % W) / W))) add.push(...comp) }
  for (const i of add) furIn[i] = 1 }
// a beard strand is drawn in two flat tans, a lit side (grey 102 in the art) and a shaded side (77)
const SHADE_CUT = 89.5, TAN = l => { const t = clamp((l - 20) / 150); return TAN_D.map((v, q) => v + (TAN_L[q] - v) * t) }, TAN_LIT = TAN(102), TAN_SHADE = TAN(77)
const SIL = await smooth(silIn, 2.2), FUR = await smooth(furIn, 2.2), LIGHT = await smooth(lightIn, 1.8)
// a light shape's own shade, from its inside (the middle value of the sure pixels around, then softened), so the
// pixels along its edge take the shape's tone rather than their own half grey, and the file's grain is gone
const fill = new Float32Array(N), shadeIn = new Float32Array(N); {
  const med = new Float32Array(N), sure = new Uint8Array(N), buf = []
  for (let i = 0; i < N; i++) if (lightIn[i] >= 0.9) sure[i] = 1
  for (let i = 0; i < N; i++) {
    if (!head[i] || LIGHT[i] <= 0) continue
    const x = i % W, y = (i - x) / W
    for (let r = 2; r <= 4; r++) { buf.length = 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const j = (y + dy) * W + x + dx; if (j >= 0 && j < N && sure[j]) buf.push(L[j]) } if (buf.length >= 3) break }
    if (buf.length) { buf.sort((p, q) => p - q); med[i] = buf[buf.length >> 1] } else med[i] = Math.max(L[i], 62)
    if (inBeard(x, y) && med[i] < SHADE_CUT) shadeIn[i] = 1
  }
  // (the shaded side's mask runs on past the strand's edge, so it is the strand's mask that cuts it, not its own)
  for (let pass = 0; pass < 4; pass++) { const add = []; for (let i = W; i < N - W; i++) if (!med[i] && !shadeIn[i]) { let a = 0, b = 0; for (const j of [i - 1, i + 1, i - W, i + W]) { if (shadeIn[j]) a++; else if (med[j]) b++ } if (a && a >= b) add.push(i) } for (const i of add) shadeIn[i] = 1 }
  for (let i = 0; i < N; i++) {
    if (!med[i]) continue
    const x = i % W, y = (i - x) / W; let s = 0, w = 0
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = (y + dy) * W + x + dx; if (j < 0 || j >= N || !med[j] || Math.abs(med[j] - med[i]) > 60) continue; const g = Math.exp(-(dx * dx + dy * dy) / 2); s += med[j] * g; w += g }
    fill[i] = s / w
  }
}
const OUTLINE = brown(13), FURC = brown(30), M36 = brown(36)
const SHADE = await smooth(shadeIn, 1.8)
const lightTone = (x, y, l, i) => {
  if (inBeard(x, y)) return TAN_LIT.map((v, q) => v + (TAN_SHADE[q] - v) * SHADE[i])
  const t = clamp((l - 36) / 110), hi = Math.max(l, 150); return M36.map(v => v + (hi - v) * t)                 // a stripe or the eye: as light as drawn
}
{
  const o = Buffer.from(goat), cutA = new Float32Array(N).fill(1), cutC = new Float32Array(N * 3); let n = 0
  for (let i = 0; i < N; i++) {
    if (!head[i]) continue
    const x = i % W, y = (i - x) / W, k = i * 4
    let c = OUTLINE.slice()
    const f = FUR[i]; if (f > 0) c = c.map((v, q) => v + (FURC[q] - v) * f)
    const t = LIGHT[i]; if (t > 0) { const lt = lightTone(x, y, fill[i], i); c = c.map((v, q) => v + (lt[q] - v) * t) }
    cutC[i * 3] = c[0]; cutC[i * 3 + 1] = c[1]; cutC[i * 3 + 2] = c[2]
    // the silhouette's edge: what is beside him shows through the rest of the pixel (the nearest pixels that aren't his)
    const s = SIL[i]
    if (s < 1) {
      let q = AL(i) < 250 ? -2 : near[i], b = null
      if (q === -1) { for (const [dx, dy] of OFF) { const j = (y + dy) * W + x + dx; if (j >= 0 && j < N && !head[j]) { q = j; break } } }
      if (q >= 0 && AL(q) >= 250) {
        const qx = q % W, qy = (q - qx) / W; let r = 0, g = 0, bl = 0, w = 0
        for (const [dx, dy, d] of [[0, 0, 0], ...OFF]) { if (d > 1.5) break; const j = (qy + dy) * W + qx + dx; if (j < 0 || j >= N || head[j] || AL(j) < 250 || Math.abs(L[j] - L[q]) > 25) continue; r += goat[j * 4]; g += goat[j * 4 + 1]; bl += goat[j * 4 + 2]; w++ }
        b = [r / w, g / w, bl / w]
        if (!wall[q]) cutA[i] = s    // (for the head cut alone: the jersey beside him is not in it, so the edge fades out; a horn is, so it stays mixed)
      }
      if (!b) b = [goat[k], goat[k + 1], goat[k + 2]]   // (the air beside him: the fade's own dark)
      c = c.map((v, q2) => b[q2] + (v - b[q2]) * s); if (cutA[i] === 1) { cutC[i * 3] = c[0]; cutC[i * 3 + 1] = c[1]; cutC[i * 3 + 2] = c[2] }
    }
    o[k] = Math.round(c[0]); o[k + 1] = Math.round(c[1]); o[k + 2] = Math.round(c[2]); n++
  }
  await save(o, W, H, 'goat-brown')
  // his head alone, horns and all, for the favicon and the icons (scripts/brand/favicon.mjs): the head found above
  // and the horns' own pixels, cut from the brown figure and trimmed to its edges
  { const hd = Buffer.alloc(N * 4); let x0 = W, y0 = H, x1 = 0, y1 = 0
    for (let i = 0; i < N; i++) if ((head[i] || (wall[i] && goat[i * 4 + 3] > 8)) ) { const x = i % W, y = (i - x) / W
      if (head[i]) { hd[i * 4] = Math.round(cutC[i * 3]); hd[i * 4 + 1] = Math.round(cutC[i * 3 + 1]); hd[i * 4 + 2] = Math.round(cutC[i * 3 + 2]); hd[i * 4 + 3] = Math.round(o[i * 4 + 3] * cutA[i]) } else { hd[i * 4] = o[i * 4]; hd[i * 4 + 1] = o[i * 4 + 1]; hd[i * 4 + 2] = o[i * 4 + 2]; hd[i * 4 + 3] = o[i * 4 + 3] }
      if (hd[i * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } }
    await sharp(hd, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toFile('assets/brand-src/goat-head-brown-cut.png') }
  console.log('brown head pixels', n)
  if (process.argv[2]) { const m = Buffer.alloc(N * 3); for (let i = 0; i < N; i++) { const v = head[i] ? [Math.round(255 * SIL[i]), Math.round(255 * FUR[i]), Math.round(255 * LIGHT[i])] : wall[i] ? [90, 90, 20] : fence[i] ? [40, 40, 40] : [0, 0, 0]; m[i * 3] = v[0]; m[i * 3 + 1] = v[1]; m[i * 3 + 2] = v[2] } await sharp(m, { raw: { width: W, height: H, channels: 3 } }).png().toFile(process.argv[2]) }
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
