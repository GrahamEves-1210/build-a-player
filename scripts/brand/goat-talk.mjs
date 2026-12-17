// The goat's talking frame: the brown-headed goat with his mouth open, to flip against the closed one while a line
// of dialogue types out.
//   public/brand/goat/goat-brown-talk.webp (+ -384, -192)   the same frame as goat-brown*.webp, mouth open
//   assets/brand-src/goat-head-brown-talk-cut.png           the same for the head-only cut
// Run from the repo root, after scripts/brand/goat-variants.mjs:   node scripts/brand/goat-talk.mjs
// (`--try <dir>` writes everything into <dir> instead, with the working masks, and touches nothing in the repo.)
//
// No pixel is resampled. goat-variants.mjs paints the head in flat tones through coverage masks, so the masks can be
// read straight back off the finished art: the silhouette, the fur, the beard's strands and their shaded side. The
// jaw is those masks moved, in two rigid pieces: the jaw's fur and the front of the chin swung open about the corner
// of the mouth, and the beard carried down by the chin, hanging a little straighter than the jaw swings. The mouth
// they open is the outline's dark, with one flat tongue in it. The moved masks are redrawn the way the closed
// head's are (four times the size, softened, cut at half, averaged down) and the same flat tones laid through them,
// over a jersey repainted where the beard used to be. Every pixel outside the jaw's reach is the closed frame's own,
// byte for byte, so the two frames swap with nothing else moving.
// The numbers below (the window, the beard's left side, where the collar's edges are looked for) are read off this
// art; if the goat is redrawn, look at the result at 8x again before trusting them.
import { createRequire } from 'module'
import { fileURLToPath } from 'url'
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const TRY = process.argv[2] === '--try' ? process.argv[3] : null
const SRC = `${ROOT}public/brand/goat/goat-brown.webp`, CUT = `${ROOT}assets/brand-src/goat-head-brown-cut.png`
const OUT = TRY || `${ROOT}public/brand/goat`, OUT_CUT = TRY ? `${TRY}/goat-head-brown-talk-cut.png` : `${ROOT}assets/brand-src/goat-head-brown-talk-cut.png`

// ── how far it opens ──────────────────────────────────────────────────────────────────────────────────────────────
const JAW = 16 * Math.PI / 180     // the jaw's swing about the corner of the mouth
const BEARD = 5 * Math.PI / 180    // the beard's own lean (it hangs from the chin, so it swings less than the jaw)
const CHIN = [585, 283]            // the front of the chin, where the jaw and the beard move as one
const LIP = 5                      // how far under the chin's top corner the mouth's front edge meets the chin
const BOW = 7                      // how far the open mouth's front edge is drawn in between the lips

// the head's tones, as goat-variants.mjs makes them
const brown = l => [l * 2.5 + 8, l * 1.62 + 4, l * 1.0 + 3]
const TAN_D = [44, 27, 16], TAN_L = [226, 184, 132], clamp = v => v < 0 ? 0 : v > 1 ? 1 : v
const TAN = l => { const t = clamp((l - 20) / 150); return TAN_D.map((v, q) => v + (TAN_L[q] - v) * t) }
const O = brown(13), F = brown(30), LIT = TAN(102), SHD = TAN(77)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const FO = sub(F, O), LO = sub(LIT, O), SHADE_T = dot(sub(SHD, O), LO) / dot(LO, LO)   // (the shaded tan, as a share of the lit one)

const { data: art, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const W = info.width, H = info.height
// the window everything happens in (the jaw, the beard and the jersey round them)
const X0 = 430, Y0 = 236, X1 = 640, Y1 = 410, WW = X1 - X0, WH = Y1 - Y0, WN = WW * WH, SS = 4
const at = (x, y) => (y - Y0) * WW + (x - X0), px = (x, y) => (y * W + x) * 4
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }

// ── the masks, read back off the art ──────────────────────────────────────────────────────────────────────────────
// The head's browns are warm (red well over blue) and the jersey's greys are not, so a pixel's share of head is how
// warm it is: the outline brown is 25 warmer than the jersey beside it. Inside the silhouette a pixel is the outline
// brown plus a share of fur (above the chin) or of beard tan (below it).
const BEARD_Y = 276
const sil = new Float32Array(WN), fur = new Float32Array(WN), tv = new Float32Array(WN)
for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
  const k = px(x, y), r = art[k], g = art[k + 1], b = art[k + 2], a = art[k + 3] / 255, i = at(x, y)
  let s = clamp((r - b + 2) / 27) * a; if (s < 0.12) s = 0
  sil[i] = s
  if (s < 0.98) continue
  const c = sub([r, g, b], O)
  if (y < BEARD_Y) fur[i] = clamp(dot(c, FO) / dot(FO, FO)); else tv[i] = clamp(dot(c, LO) / dot(LO, LO))
}
// (a speck of warmth with no head beside it is the jersey's own grain, not him)
for (let y = Y0 + 1; y < Y1 - 1; y++) for (let x = X0 + 1; x < X1 - 1; x++) { const i = at(x, y); if (sil[i] > 0 && sil[i] < 0.5) { let near = false; for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (sil[i + dy * WW + dx] >= 0.5) { near = true; break } if (!near) sil[i] = 0 } }
// The beard's strands are two flat tans, lit and shaded, and the two lie on one line from the outline brown, so a
// shaded pixel and a lit one at the strand's edge are the same colour. They are told apart by where they are: a
// shaded pixel has shaded pixels round it. Every strand pixel takes the side of the nearest pixel that is sure.
const light = new Float32Array(WN), shade = new Float32Array(WN); {
  const sure = new Int8Array(WN), inShade = v => v > SHADE_T - 0.09 && v < SHADE_T + 0.09
  for (let y = Y0 + 1; y < Y1 - 1; y++) for (let x = X0 + 1; x < X1 - 1; x++) { const i = at(x, y), v = tv[i]
    if (v > 0.93) sure[i] = 1
    else if (inShade(v)) { let n = 0; for (const j of [i - 1, i + 1, i - WW, i + WW]) if (inShade(tv[j])) n++; if (n >= 3) sure[i] = 2 } }
  // (a shaded pixel next to a sure one is sure too: the shaded side runs out to its own edges and into its corners)
  for (let grown = true; grown;) { grown = false; for (let y = Y0 + 1; y < Y1 - 1; y++) for (let x = X0 + 1; x < X1 - 1; x++) { const i = at(x, y); if (!sure[i] && inShade(tv[i]) && (sure[i - 1] === 2 || sure[i + 1] === 2 || sure[i - WW] === 2 || sure[i + WW] === 2)) { sure[i] = 2; grown = true } } }
  const OFF = []; for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) { const d = Math.hypot(dx, dy); if (d <= 9.01) OFF.push([dx, dy, d]) } OFF.sort((p, q) => p[2] - q[2])
  for (let y = BEARD_Y; y < Y1; y++) for (let x = X0; x < X1; x++) { const i = at(x, y)
    let cls = 0; for (const [dx, dy] of OFF) { const xx = x + dx, yy = y + dy; if (xx < X0 || yy < Y0 || xx >= X1 || yy >= Y1) continue; const c = sure[at(xx, yy)]; if (c) { cls = c; break } }
    if (!cls) continue
    shade[i] = cls === 2 ? 1 : 0   // (carried past the strand's edge, so the strand's mask cuts it, not its own)
    const v = tv[i]; if (v <= 0) continue
    let edge = false; for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= X0 && yy >= Y0 && xx < X1 && yy < Y1 && tv[at(xx, yy)] < 0.5 * SHADE_T) { edge = true; break } }
    if (edge) light[i] = clamp(v / (cls === 2 ? SHADE_T : 1))
    else { light[i] = 1; shade[i] = clamp((1 - v) / (1 - SHADE_T)) }   // (inside a strand: the pixel between its two tans is part of each)
  } }

// ── the cut: the mouth line ───────────────────────────────────────────────────────────────────────────────────────
// The closed mouth is a dark stroke with the jaw's fur lying against its underside. The jaw is everything under a
// line drawn inside that stroke, a little over a pixel above the fur, from the corner of the mouth to the front of
// the face. The line is found from the fur's own top edge, column by column.
const MX0 = 524, MX1 = 585, cutY = []
for (let x = MX0; x <= MX1; x++) { let y = 271; while (y > 240 && fur[at(x, y - 1)] >= 0.5) y--; cutY.push(y - fur[at(x, y - 1)] - 1.3) }
for (let i = cutY.length - 2; i >= 0; i--) if (cutY[i] > cutY[i + 1]) cutY[i] = cutY[i + 1]   // (it only ever runs down toward the front)
const HINGE = [MX0, cutY[0]]
// the front of the face on the cut's last row: where the silhouette is half covered
// the front of the face on a row: where the silhouette is half covered
const frontAt = y => { let x = X1 - 2; while (x > 560 && sil[at(x, y)] < 0.5) x--; const a = sil[at(x, y)], b = sil[at(x + 1, y)]; return x + 0.5 + (a - 0.5) / Math.max(a - b, 1e-3) }
// At the front the upper lip stands a few pixels proud of the chin: the cut ends on the lip's underside, the row
// where the front steps out, so the open mouth has the lip the closed one hides (and the grey fleck the art has in
// that step goes with the chin)
const chinRow = Math.round(cutY[cutY.length - 1]), frontX = frontAt(chinRow)
let lipRow = chinRow; while (lipRow > chinRow - 8 && frontAt(lipRow) < frontX + 3) lipRow--
const FRONT_Y = lipRow > chinRow - 8 ? lipRow + 0.6 : cutY[cutY.length - 1]
const CUTLINE = [HINGE, ...cutY.map((y, i) => [MX0 + i + 0.5, y]).slice(1), [frontX, FRONT_Y]]
const BELOW = [[X0 - 8, HINGE[1]], ...CUTLINE, [X1 + 8, FRONT_Y], [X1 + 8, Y1 + 8], [X0 - 8, Y1 + 8]]

// ── the move ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Two rigid pieces, so no shape is bent:
//   the jaw    the fur under the mouth line, the dark under it and the front of the chin: swings about the corner of
//              the mouth
//   the beard  everything under the jaw's fur, from an outline's width left of the first strand: goes where the front
//              of the chin goes and leans by its own, smaller angle (it hangs)
// The rest of him under the mouth line stays: the fur behind the corner of the mouth, the dark of the neck. Where the
// pieces meet they are the one flat dark, so they are laid one over the other and join without a seam; a tone's
// shape always wins over the dark (fur over outline, strand over outline), whichever piece each belongs to.
const rot = (p, c, a) => { const dx = p[0] - c[0], dy = p[1] - c[1], cs = Math.cos(a), sn = Math.sin(a); return [c[0] + dx * cs - dy * sn, c[1] + dx * sn + dy * cs] }
const CHIN_TO = rot(CHIN, HINGE, JAW)
const jawTo = p => rot(p, HINGE, JAW), jawFrom = p => rot(p, HINGE, -JAW)
const beardFrom = p => rot([p[0] - CHIN_TO[0] + CHIN[0], p[1] - CHIN_TO[1] + CHIN[1]], CHIN, -BEARD)
let FUR_Y = 271; while (fur[at(550, FUR_Y)] >= 0.5) FUR_Y++; FUR_Y -= 0.5   // (the underside of the jaw's fur: a flat line)
// the beard's left side, top to bottom: down the dark beside the first strand, an outline's width from it, then out
// through the nick between the neck's tuft and the beard ([y, x])
const LEFT = [[FUR_Y, 505], [285, 507], [304, 509], [316, 512], [324, 516], [330, 520], [333, 527], [334, 528.5], [341.5, 528.5], [343, 500]]
const leftX = y => { if (y <= LEFT[0][0]) return LEFT[0][1]; for (let i = 1; i < LEFT.length; i++) if (y <= LEFT[i][0]) { const [y0, x0] = LEFT[i - 1], [y1, x1] = LEFT[i]; return x0 + (x1 - x0) * (y - y0) / (y1 - y0) } return LEFT[LEFT.length - 1][1] }
for (const [y, x] of LEFT.slice(0, 7)) { const i = at(Math.round(x), Math.round(y)); if (sil[i] < 0.98 || tv[i] > 0.02 || fur[i] > 0.5 && y > FUR_Y + 1) throw new Error(`the beard's left side no longer runs through the dark at ${x},${y}: the art has changed`) }
const below = p => inside(BELOW, p[0], p[1])
const inJaw = q => q[0] > HINGE[0] && q[1] < CHIN[1] && below(q)
const inBeard = q => q[1] > FUR_Y && q[0] > leftX(q[1]) && below(q)
const stays = p => (p[0] <= leftX(p[1]) || (p[0] <= HINGE[0] && p[1] < CHIN[1] + 9)) && below(p)
// the open mouth: between the cut and where the cut goes to, closed at the front by a line drawn in between the lips
let TONGUE_BASE = null, AIR = null   // (AIR: what is in front of the open mouth's front edge)
const TONGUE_C = [150, 72, 60]   // (the one tone that is not the closed head's: a dull brick, no brighter than the beard)
const WEDGE = (() => {
  const dense = []; for (let i = 0; i < CUTLINE.length - 1; i++) { const a = CUTLINE[i], b = CUTLINE[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2)); for (let k = 0; k < n; k++) dense.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]) } dense.push(CUTLINE[CUTLINE.length - 1])
  const lower = dense.map(jawTo), u = dense[dense.length - 1], l = lower[lower.length - 1]
  // the front edge leaves the upper lip's corner along its underside, bows in between the lips, and comes back out to
  // the front of the chin a little under the chin's top corner (that corner is a sliver; left on, the lower lip ends
  // in a spur)
  const dn = [-Math.sin(JAW), Math.cos(JAW)], q = [l[0] + dn[0] * LIP, l[1] + dn[1] * LIP]   // (down the chin's front as it now lies)
  const len = Math.hypot(q[0] - u[0], q[1] - u[1]), nrm = [-(q[1] - u[1]) / len, (q[0] - u[0]) / len]   // (points into the face)
  const p1 = [u[0] + nrm[0] * BOW * 1.6, u[1] + nrm[1] * BOW * 1.6], p2 = [q[0] + nrm[0] * BOW * 0.9 - dn[0] * len * 0.3, q[1] + nrm[1] * BOW * 0.9 - dn[1] * len * 0.3], front = []
  for (let k = 0; k <= 24; k++) { const t = k / 24, a = (1 - t) ** 3, b = 3 * t * (1 - t) ** 2, c = 3 * t * t * (1 - t), d = t ** 3; front.push([a * u[0] + b * p1[0] + c * p2[0] + d * q[0], a * u[1] + b * p1[1] + c * p2[1] + d * q[1]]) }
  AIR = [...front, [q[0] + 60, q[1]], [u[0] + 60, u[1]]]
  TONGUE_BASE = lower.slice()
  return [...dense, ...front, ...lower.reverse()]
})()
// the tongue: one flat shape lying on the jaw, an outline's width of dark all round it
const TONGUE = (() => {
  const R0 = 26, R1 = 56, CAP = 8, HMAX = 7.5, OFF = 3
  const rad = p => Math.hypot(p[0] - HINGE[0], p[1] - HINGE[1]), gap = r => 2 * Math.sin(JAW / 2) * r, up = [Math.sin(JAW), -Math.cos(JAW)]   // (up off the jaw)
  const pts = TONGUE_BASE.filter(p => rad(p) >= R0 && rad(p) <= R1), top = [], bot = []
  for (const p of pts) { const r = rad(p); let h = Math.min(gap(r) - OFF - 2.5, HMAX); if (r > R1 - CAP) h *= Math.sqrt(Math.max(0, 1 - ((r - (R1 - CAP)) / CAP) ** 2)); h = Math.max(0, h)
    bot.push([p[0] + up[0] * OFF, p[1] + up[1] * OFF]); top.push([p[0] + up[0] * (OFF + h), p[1] + up[1] * (OFF + h)]) }
  return [...bot, ...top.reverse()]
})()
const TB = TONGUE ? TONGUE.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]) : null

const AIR_Y0 = Math.min(...AIR.map(p => p[1])), AIR_Y1 = Math.max(...AIR.map(p => p[1]))
const WB = WEDGE.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9])
// ── the moved masks, redrawn ──────────────────────────────────────────────────────────────────────────────────────
const BW = WW * SS, BH = WH * SS, BN = BW * BH
const bil = (m, x, y) => { x -= X0 + 0.5; y -= Y0 + 0.5; const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const g = (a, b) => a < 0 || b < 0 || a >= WW || b >= WH ? 0 : m[b * WW + a]; return (g(xi, yi) * (1 - fx) + g(xi + 1, yi) * fx) * (1 - fy) + (g(xi, yi + 1) * (1 - fx) + g(xi + 1, yi + 1) * fx) * fy }
const blur = (m, sigma) => { const r = Math.ceil(sigma * 3), k = []; let s = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * sigma * sigma)); k.push(v); s += v } for (let i = 0; i < k.length; i++) k[i] /= s
  const t = new Float32Array(BN), o = new Float32Array(BN)
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { let v = 0; for (let i = -r; i <= r; i++) { const xx = x + i < 0 ? 0 : x + i >= BW ? BW - 1 : x + i; v += m[y * BW + xx] * k[i + r] } t[y * BW + x] = v }
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { let v = 0; for (let i = -r; i <= r; i++) { const yy = y + i < 0 ? 0 : y + i >= BH ? BH - 1 : y + i; v += t[yy * BW + x] * k[i + r] } o[y * BW + x] = v }
  return o }
const down = (m, sigma) => { const b = blur(m, sigma), o = new Float32Array(WN); for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) { let c = 0; for (let v = 0; v < SS; v++) for (let u = 0; u < SS; u++) if (b[(y * SS + v) * BW + x * SS + u] >= 0.5) c++; o[y * WW + x] = c / (SS * SS) } return o }
const bSil = new Float32Array(BN), bFur = new Float32Array(BN), bLight = new Float32Array(BN), bShade = new Float32Array(BN), bTongue = new Float32Array(BN), moved = new Uint8Array(WN), bAbove = new Uint8Array(BN)
// (a pixel the mouth line runs through is part jaw, part face above it. Its jaw part is redrawn; the part above is
// what it was, dark stroke or fur, so the two "full" masks carry the face above the line as well)
const bSilF = new Float32Array(BN), bFurF = new Float32Array(BN)
for (let by = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++) {
  const p = [X0 + (bx + 0.5) / SS, Y0 + (by + 0.5) / SS], i = by * BW + bx, wi = (by >> 2) * WW + (bx >> 2)
  let s = 0, f = 0, l = 0, sh = 0, os = 0, of = 0, ol = 0, osh = 0
  if (below(p)) { os = bil(sil, p[0], p[1]); of = bil(fur, p[0], p[1]); ol = bil(light, p[0], p[1]); osh = bil(shade, p[0], p[1]); if (stays(p)) { s = os; f = of } } else { bSilF[i] = bil(sil, p[0], p[1]); bFurF[i] = bil(fur, p[0], p[1]); if (bSilF[i] >= 0.5) bAbove[i] = 1 }
  const qj = jawFrom(p); if (inJaw(qj)) { s = Math.max(s, bil(sil, qj[0], qj[1])); f = Math.max(f, bil(fur, qj[0], qj[1])) }
  const qb = beardFrom(p); if (inBeard(qb)) { s = Math.max(s, bil(sil, qb[0], qb[1])); l = bil(light, qb[0], qb[1]); sh = bil(shade, qb[0], qb[1]) }
  const wedge = p[0] >= WB[0] && p[0] <= WB[2] && p[1] >= WB[1] && p[1] <= WB[3] && inside(WEDGE, p[0], p[1])
  if (wedge) { s = 1; if (TONGUE && p[0] >= TB[0] && p[0] <= TB[2] && p[1] >= TB[1] && p[1] <= TB[3] && inside(TONGUE, p[0], p[1])) bTongue[i] = 1 }
  if (s > 0 && p[1] > AIR_Y0 && p[1] < AIR_Y1 && below(p) && inside(AIR, p[0], p[1])) { s = 0; f = 0 }
  bSil[i] = s; bFur[i] = f; bLight[i] = l; bShade[i] = sh; if (s > bSilF[i]) bSilF[i] = s; if (f > bFurF[i]) bFurF[i] = f
  // (a pixel changes if any of his shapes is not what it was there)
  if (Math.abs(s - os) > 0.004 || Math.abs(f - of) > 0.004 || Math.abs(l - ol) > 0.004 || Math.abs(l * sh - ol * osh) > 0.004 || bTongue[i]) moved[wi] = 1
}
// (no hole may be left inside him where the pieces meet: whatever of the window cannot be reached from its edge
// without crossing him is his, and dark)
{ const seen = new Uint8Array(BN), q = [], open = i => bSil[i] < 0.5 && !bAbove[i]
  for (let x = 0; x < BW; x++) for (const i of [x, (BH - 1) * BW + x]) if (open(i) && !seen[i]) { seen[i] = 1; q.push(i) }
  for (let y = 0; y < BH; y++) for (const i of [y * BW, y * BW + BW - 1]) if (open(i) && !seen[i]) { seen[i] = 1; q.push(i) }
  while (q.length) { const i = q.pop(), x = i % BW; for (const j of [x > 0 ? i - 1 : -1, x < BW - 1 ? i + 1 : -1, i - BW, i + BW]) if (j >= 0 && j < BN && !seen[j] && open(j)) { seen[j] = 1; q.push(j) } }
  let holes = 0; for (let i = 0; i < BN; i++) if (open(i) && !seen[i]) { bSil[i] = 1; bSilF[i] = 1; moved[((i / BW | 0) >> 2) * WW + ((i % BW) >> 2)] = 1; holes++ }
  if (holes) console.log('filled', holes, 'sub-pixels of hole between the pieces') }
const SIG = 1.5
const nSil = down(bSil, SIG), nFur = down(bFur, SIG), nSilF = down(bSilF, SIG), nFurF = down(bFurF, SIG), nLight = down(bLight, SIG), nShade = down(bShade, SIG), nTongue = down(bTongue, 3)

// ── where the frame changes ───────────────────────────────────────────────────────────────────────────────────────
// The pixels where one of his shapes is not what it was, and the jersey right beside where the jaw and beard were
// (the art has a sharpening halo along his edge: a pixel or two of lighter and darker grey, more beside the chin.
// Left behind it would be a ghost of the closed beard). Round that, a short fade back to the closed frame: the rim
// lies where nothing moved, so it fades between two pictures of the same thing.
const grow = (m, r) => { const o = new Uint8Array(WN); for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) { if (!m[y * WW + x]) continue; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r + 1) continue; const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < WW && yy < WH) o[yy * WW + xx] = 1 } } return o }
const core = new Uint8Array(WN), movCore = new Uint8Array(WN), belowPx = new Uint8Array(WN)
for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const i = at(x, y), c = [x + 0.5, y + 0.5]; if (below(c)) belowPx[i] = 1; if (sil[i] >= 0.5) { core[i] = 1; if (inJaw(c) || inBeard(c)) movCore[i] = 1 } }
const BESIDE_CHIN = (x, y) => x > 575 && y < 293
const halo = new Uint8Array(WN); { const h3 = grow(movCore, 3), h7 = grow(movCore, 7); for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const i = at(x, y); if (belowPx[i] && (h3[i] || (h7[i] && BESIDE_CHIN(x, y)))) halo[i] = 1 } }
const zone = grow(moved, 2); for (let i = 0; i < WN; i++) if (halo[i]) zone[i] = 1
const z1 = grow(zone, 1), z2 = grow(zone, 2)
const mix = i => zone[i] ? 1 : z1[i] ? 2 / 3 : z2[i] ? 1 / 3 : 0
for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) if (z2[y * WW + x] && (x < 2 || y < 2 || x >= WW - 2 || y >= WH - 2)) throw new Error('the move reaches the edge of the window')

// ── the jersey behind the jaw ─────────────────────────────────────────────────────────────────────────────────────
// Where the jaw and beard were, the jersey has to be there instead. Behind the beard it is flat shapes: the collar
// (lighter), the jersey under the collar's lower edge (darker), and the dark of the neck opening left of the beard,
// between the collar's left band and the collar's point. The collar's lower edge shows on both sides of the beard
// and is joined across behind it; the neck opening's two edges show left of the beard and are run on. Up beside the
// chin, where the collar's top edge and the air are, each row is run on from the right.
const isHead = new Uint8Array(WN)   // (his pixels under the mouth line, and the halo: what the jersey replaces)
for (let i = 0; i < WN; i++) if (belowPx[i] && (sil[i] > 0 || halo[i])) isHead[i] = 1
const near3 = grow(core, 3), near5 = grow(core, 5), near8 = grow(core, 8)
const grey = (x, y) => { const k = px(x, y); return art[k + 3] >= 250 && Math.abs(art[k] - art[k + 2]) <= 4 ? art[k] : -1 }
const inWin = (x, y) => x >= X0 && y >= Y0 && x < X1 && y < Y1
const clean = (x, y) => inWin(x, y) && !near5[at(x, y)], clear = (x, y) => inWin(x, y) && !near3[at(x, y)]
const COLLAR = 53, JERSEY = 29.5, isCollar = v => v >= 46 && v <= 64, isJersey = v => v >= 0 && v <= 35, share = v => clamp((v - JERSEY) / (COLLAR - JERSEY))
// the collar's lower edge: in each column, coming up from the jersey, how far down the collar reaches
const lowY = new Float32Array(W).fill(-1); {
  for (let x = 500; x < 600; x++) { let y = 378; while (y > 300 && isJersey(grey(x, y))) y--; const v = grey(x, y); if (v < 0 || !clear(x, y) || !clear(x, y - 2) || !isCollar(grey(x, y - 2))) continue; lowY[x] = y + 1 - share(v) }
  // (joined behind the beard: a cubic through the edge on either side)
  let a = 0, b = 0; for (let x = 505; x < 560; x++) if (lowY[x] < 0) { if (!a) a = x; b = x }
  const pts = []; for (let x = a - 12; x < a; x++) if (lowY[x] >= 0) pts.push([x, lowY[x]]); for (let x = b + 1; x <= b + 10; x++) if (lowY[x] >= 0) pts.push([x, lowY[x]])
  const x0 = (a + b) / 2, M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], V = [0, 0, 0, 0]
  for (const [x, y] of pts) { const t = (x - x0) / 20, pw = [1, t, t * t, t * t * t]; for (let r = 0; r < 4; r++) { V[r] += pw[r] * y; for (let c = 0; c < 4; c++) M[r][c] += pw[r] * pw[c] } }
  for (let c = 0; c < 4; c++) { let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; [V[c], V[p]] = [V[p], V[c]]; for (let r = 0; r < 4; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k]; V[r] -= f * V[c] } }
  const co = V.map((v, r) => v / M[r][r])
  for (let x = a; x <= b; x++) { const t = (x - x0) / 20; lowY[x] = co[0] + co[1] * t + co[2] * t * t + co[3] * t * t * t }
  for (let x = 500; x < 600; x++) if (lowY[x] < 0) lowY[x] = lowY[x - 1]
}
const low = x => { const xi = Math.floor(x - 0.5), f = x - 0.5 - xi; return lowY[xi] * (1 - f) + lowY[xi + 1] * f }
// the neck opening left of the beard: two straight edges, each read from the rows where it shows (x = a + b·y)
const line = pts => { let n = 0, sx = 0, sy = 0, sxy = 0, syy = 0; for (const [x, y] of pts) { n++; sx += x; sy += y; sxy += x * y; syy += y * y } if (n < 4) throw new Error('an edge of the neck opening is not where it was'); const b = (n * sxy - sx * sy) / (n * syy - sy * sy), a = (sx - b * sy) / n; return y => a + b * y }
const NECK_X = 533
const neck = (() => { const pts = []; for (let y = 346; y <= 360; y++) { let x = 492; while (x < 530 && isJersey(grey(x, y))) x++; const v = grey(x, y); if (v >= 0 && clear(x, y) && clear(x + 2, y)) pts.push([x + 1 - share(v), y + 0.5]) } return line(pts) })()   // (the collar's point: collar from here rightward)
const band = (() => { const pts = []; for (let y = 323; y <= 338; y++) { let x = 472; while (x < 510 && isCollar(grey(x, y))) x++; const v = grey(x, y); if (v >= 0 && clear(x, y) && clear(x - 2, y)) pts.push([x + share(v), y + 0.5]) } return line(pts) })()   // (the collar's left band: collar up to here)
// a flat tone carried in from the clean pixels of its kind nearby
const tone = (x, y, kind) => { let r = 0, g = 0, b = 0, w = 0
  for (let rad = 6; rad <= 30 && w < 3; rad += 6) { r = g = b = w = 0; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const xx = x + dx, yy = y + dy; if (!clean(xx, yy)) continue; const v = grey(xx, yy); if (!kind(v)) continue; const k = px(xx, yy), q = Math.exp(-(dx * dx + dy * dy) / (2 * (rad / 2) * (rad / 2))); r += art[k] * q; g += art[k + 1] * q; b += art[k + 2] * q; w += q } }
  return w ? [r / w, g / w, b / w] : null }
const under = new Float32Array(WN * 4)   // (the frame with the jaw taken away: colour and alpha, 0..255 and 0..1)
for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
  const i = at(x, y), k = px(x, y)
  if (!isHead[i] || !z2[i]) { under[i * 4] = art[k]; under[i * 4 + 1] = art[k + 1]; under[i * 4 + 2] = art[k + 2]; under[i * 4 + 3] = art[k + 3] / 255; continue }
  if (BESIDE_CHIN(x, y)) {   // beside the chin: the row, run on from the right
    let xs = x + 1; while (xs < X1 - 1 && (near8[at(xs, y)] || isHead[at(xs, y)])) xs++
    const ks = px(xs, y); under[i * 4] = art[ks]; under[i * 4 + 1] = art[ks + 1]; under[i * 4 + 2] = art[ks + 2]; under[i * 4 + 3] = art[ks + 3] / 255; continue
  }
  let cov = 0; for (let v = 0; v < SS; v++) for (let u = 0; u < SS; u++) { const sx = x + (u + 0.5) / SS, sy = y + (v + 0.5) / SS; if (sy < low(sx) && !(sx < NECK_X && sx < neck(sy) && sx > band(sy))) cov++ } cov /= SS * SS
  const c = cov > 0 ? tone(x, y, isCollar) || [52, 52, 54] : null, j = cov < 1 ? tone(x, y, isJersey) || [29, 29, 31] : null
  for (let q = 0; q < 3; q++) under[i * 4 + q] = cov >= 1 ? c[q] : cov <= 0 ? j[q] : j[q] + (c[q] - j[q]) * cov
  under[i * 4 + 3] = 1
}

// ── the paint ─────────────────────────────────────────────────────────────────────────────────────────────────────
const out = Buffer.from(art)
// (the masks are shares of the pixel, so along the moved shapes' own edge the tones are taken as shares of the head's share)
const headTone = (i, full) => { const h = full ? nSilF[i] : nSil[i]; if (h <= 0) return O; const f = Math.min(full ? nFurF[i] : nFur[i], h) / h, t = Math.min(nLight[i], h) / h, g = Math.min(nTongue[i], h) / h, s = nShade[i]; return [0, 1, 2].map(q => { let v = O[q] + (F[q] - O[q]) * f; const tan = LIT[q] + (SHD[q] - LIT[q]) * s; v += (tan - v) * t; return v + (TONGUE_C[q] - v) * g }) }
for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
  const i = at(x, y), m = mix(i); if (!m) continue
  const k = px(x, y), full = isHead[i] === 1, h = full ? nSilF[i] : nSil[i], ua = under[i * 4 + 3], hc = headTone(i, full)
  let a = h + (1 - h) * ua, c = [0, 1, 2].map(q => a > 0 ? (h * hc[q] + (1 - h) * ua * under[i * 4 + q]) / a : art[k + q])
  if (m < 1) { const a0 = art[k + 3] / 255, a1 = a0 + (a - a0) * m; c = c.map((v, q) => a1 > 0 ? (art[k + q] * a0 * (1 - m) + v * a * m) / a1 : art[k + q]); a = a1 }
  const A8 = Math.round(a * 255); if (A8 === 0 && art[k + 3] === 0) continue
  out[k] = Math.round(c[0]); out[k + 1] = Math.round(c[1]); out[k + 2] = Math.round(c[2]); out[k + 3] = A8
}
// (`exact` keeps the colour under the fully clear pixels as the closed frame has it, so the two files differ in the
// jaw's pixels and nowhere else, seen or unseen; the two small sizes are made exactly as goat-variants.mjs makes its own)
{ const im = sharp(out, { raw: { width: W, height: H, channels: 4 } })
  await im.clone().webp({ lossless: true, effort: 6, exact: true }).toFile(`${OUT}/goat-brown-talk.webp`)
  for (const w of [192, 384]) await im.clone().resize(w, null, { kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }).toFile(`${OUT}/goat-brown-talk-${w}.webp`) }

// ── the head-only cut ─────────────────────────────────────────────────────────────────────────────────────────────
// The cut is the head's own tones with the jersey beside it faded out. It sits somewhere in the frame: found by
// laying it over the art. Under the mouth line, inside the changed pixels, it is the moved masks alone.
{ const { data: cut, info: ci } = await sharp(CUT).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), CW = ci.width, CH = ci.height
  const probes = []; for (let y = 4; y < CH - 4 && probes.length < 400; y += 7) for (let x = 4; x < CW - 4; x += 7) { const k = (y * CW + x) * 4; if (cut[k + 3] === 255) probes.push([x, y, cut[k], cut[k + 1], cut[k + 2]]) }
  let ox = -1, oy = -1, best = 0
  for (let dy = 0; dy <= H - CH; dy++) for (let dx = 0; dx <= W - CW; dx++) { let n = 0, miss = 0; for (const [x, y, r, g, b] of probes) { const k = px(x + dx, y + dy); if (art[k] === r && art[k + 1] === g && art[k + 2] === b) n++; else if (++miss > 40) break } if (n > best) { best = n; ox = dx; oy = dy } }
  if (best < probes.length * 0.9) throw new Error(`the head cut does not sit on the art (${best}/${probes.length})`)
  const o = Buffer.from(cut)
  for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
    const i = at(x, y), m = mix(i), cx = x - ox, cy = y - oy; if (!m || cx < 0 || cy < 0 || cx >= CW || cy >= CH) continue
    const k = (cy * CW + cx) * 4, a0 = cut[k + 3] / 255, full = inside(BELOW, x + 0.5, y + 0.5), ua = full ? 0 : a0, h = full ? nSilF[i] : nSil[i], hc = headTone(i, full)
    let a = h + (1 - h) * ua, c = [0, 1, 2].map(q => a > 0 ? (h * hc[q] + (1 - h) * ua * cut[k + q]) / a : cut[k + q])
    if (m < 1) { const a1 = a0 + (a - a0) * m; c = c.map((v, q) => a1 > 0 ? (cut[k + q] * a0 * (1 - m) + v * a * m) / a1 : cut[k + q]); a = a1 }
    const A8 = Math.round(a * 255); if (A8 === 0 && cut[k + 3] === 0) continue
    o[k] = Math.round(c[0]); o[k + 1] = Math.round(c[1]); o[k + 2] = Math.round(c[2]); o[k + 3] = A8
  }
  await sharp(o, { raw: { width: CW, height: CH, channels: 4 } }).png().toFile(OUT_CUT)
  console.log('head cut at', ox, oy, `(${best}/${probes.length} probes)`)
}
let changed = 0, x0 = W, y0 = H, x1 = 0, y1 = 0
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = px(x, y); if (out[k] !== art[k] || out[k + 1] !== art[k + 1] || out[k + 2] !== art[k + 2] || out[k + 3] !== art[k + 3]) { changed++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } }
console.log('hinge', HINGE.map(v => +v.toFixed(1)), 'front', +frontX.toFixed(1), +FRONT_Y.toFixed(1), '| changed pixels', changed, 'in', [x0, y0, x1, y1])
if (TRY) { const dump = async (name, r, g, b) => { const m = Buffer.alloc(WN * 3); for (let i = 0; i < WN; i++) { m[i * 3] = Math.round(255 * r[i]); m[i * 3 + 1] = Math.round(255 * g[i]); m[i * 3 + 2] = Math.round(255 * b[i]) } await sharp(m, { raw: { width: WW, height: WH, channels: 3 } }).resize(WW * 6, WH * 6, { kernel: 'nearest' }).png().toFile(`${TRY}/${name}.png`) }
  await dump('masks-read', sil, light, shade); await dump('masks-new', nSilF, nLight, nShade); await dump('masks-fur', nSilF, nFurF, Float32Array.from(zone)) }
