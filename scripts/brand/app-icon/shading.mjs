// THE SHADING, one layer (owner 12-16: "use this new one for the new shading"). Everything that makes the icon read
// as a lit, glossy tile lives here: the field's top-to-bottom brightness curves (light and dark stripe: they close up
// toward the bottom), the rim of light round the edge, the squircle's shape, the inner edge, how the goat darkens.
// HOOK: when the owner's file is on disk (assets/brand-src/goat-icon-source-v2.{png,jpeg,jpg}) every number here is
// MEASURED from it by measure(); with no file, APPROX (numbers written from a description of it) is used.
// The file is only ever read. It is a JPEG, so nothing is lifted pixel for pixel: medians per band, then fitted.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..') + '/'   // the repo
const sharp = createRequire(ROOT + 'package.json')('sharp')
const BASE = ROOT + 'assets/brand-src/goat-icon-source-v2'
export const V2 = process.env.ICON_SHADE_SRC || ['.png', '.jpeg', '.jpg'].map(e => BASE + e).find(f => fs.existsSync(f)) || BASE + '.png'
const V1 = ROOT + 'assets/brand-src/goat-icon-source.png', V1BOX = [493, 492, 1028]   // the first art, and its squircle
export const interp = (pts, t) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return va + (vb - va) * (t - a) / (b - a) } return pts.at(-1)[1] }
const med = a => a.length ? [...a].sort((p, q) => p - q)[a.length >> 1] : NaN
const r3 = v => Math.round(v * 1000) / 1000
const APPROX = {
  source: 'description', n: 5,
  light: [13, 176, 26], dark: [10, 125, 18], stripes: [0.129, 0.266, 0.427, 0.573, 0.735, 0.871],
  curveL: [[0, 1.0], [0.12, 1.0], [0.3, 0.9], [0.45, 0.7], [0.6, 0.43], [0.72, 0.23], [0.85, 0.11], [1, 0.05]],
  curveD: [[0, 1.0], [0.12, 1.0], [0.3, 0.9], [0.45, 0.7], [0.6, 0.43], [0.72, 0.23], [0.85, 0.11], [1, 0.05]],
  rim: { byAngle: [[0, 0.8], [40, 0.4], [90, 0.05], [180, 0]], core: 0.8, w1: 0.006, w2: 0.02 },
  edge: { strength: 0.3, width: 0.05 },
  figure: [[0, 1], [0.6, 1], [0.9, 0.3], [1, 0.2]],
  badge: { lift: 0.16, dim: 0.9 },
}
async function measure(file) {
  const { data: d, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height
  const P = (x, y) => { x = Math.max(0, Math.min(W - 1, Math.round(x))); y = Math.max(0, Math.min(H - 1, Math.round(y))); const o = (y * W + x) * 3; return [d[o], d[o + 1], d[o + 2]] }
  // 1. the squircle: everything that is not the black round it
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 3; if (d[o] + d[o + 1] + d[o + 2] > 45) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } }
  const SZ = (x1 - x0 + 1 + y1 - y0 + 1) / 2, cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, a = SZ / 2
  // its shape: the superellipse whose outline best follows the lit top half's left and right ends, row by row
  const ends = []; for (let y = y0 + 2; y < cy - a * 0.25; y += 3) { let xl = -1, xr = -1; for (let x = x0 - 4; x < cx; x++) { const p = P(x, y); if (p[0] + p[1] + p[2] > 60) { xl = x; break } } for (let x = x1 + 4; x > cx; x--) { const p = P(x, y); if (p[0] + p[1] + p[2] > 60) { xr = x + 1; break } } if (xl >= 0 && xr >= 0) ends.push([y, xl, xr]) }
  let n = 5, nErr = 1e9; for (let t = 3.5; t <= 7; t += 0.05) { let e = 0; for (const [y, xl, xr] of ends) { const v = Math.abs(y + 0.5 - cy) / a, u = Math.pow(Math.max(0, 1 - Math.pow(v, t)), 1 / t) * a; e += Math.abs(cx - u - xl) + Math.abs(cx + u - xr) } e /= ends.length * 2; if (e < nErr) { nErr = e; n = t } }
  const inside = (x, y) => { const u = Math.abs(x + 0.5 - cx) / a, v = Math.abs(y + 0.5 - cy) / a; return (1 - Math.pow(Math.pow(u, n) + Math.pow(v, n), 1 / n)) * a }
  // 2. the stripes: where the green steps along a clear row near the top (6% down)
  const ry = Math.round(y0 + SZ * 0.075), rowG = []; for (let x = x0; x <= x1; x++) rowG.push(P(x, ry)[1])
  const gs = rowG.filter((g, i) => inside(x0 + i, ry) > SZ * 0.02), gHi = med(gs.filter(g => g > med(gs))), gLo = med(gs.filter(g => g <= med(gs))), mid = (gHi + gLo) / 2
  const stripes = []; let prev = null; for (let i = 0; i < rowG.length; i++) { if (inside(x0 + i, ry) < SZ * 0.02) continue; const l = rowG[i] > mid; if (prev !== null && l !== prev) stripes.push(r3((i) / SZ)); prev = l }
  const isLight = fx => { let k = 0; for (const s of stripes) if (fx >= s) k++; return k % 2 === 1 }
  const nearStep = fx => stripes.some(s => Math.abs(fx - s) < 0.012)
  // 3. the field's brightness by height, light stripe and dark stripe apart: per row the upper quartile of the pure
  // green pixels of each (the upper quartile steps over the hexagons' shadows), medians over 2% bands, then knots
  const rows = { L: [], D: [] }
  for (let y = y0; y <= y1; y++) { const gl = [], gd = []; for (let x = x0; x <= x1; x++) { if (inside(x, y) < SZ * 0.03) continue; const fx = (x - x0) / SZ; if (nearStep(fx)) continue; const [r, g, b] = P(x, y); if (g < 6 || g - Math.max(r, b) < 0.62 * g) continue; (isLight(fx) ? gl : gd).push(g) } const q = v => v.length > 6 ? v.sort((p, q) => p - q)[Math.floor(v.length * 0.75)] : NaN; rows.L.push(q(gl)); rows.D.push(q(gd)) }
  const band = (arr, t, h = 0.012) => med(arr.slice(Math.max(0, Math.round((t - h) * SZ)), Math.round((t + h) * SZ) + 1).filter(v => !isNaN(v)))
  const T0 = 0.058, refL = band(rows.L, T0), refD = band(rows.D, T0)
  const curve = (arr, ref) => { const pts = []; for (let t = 0.036; t <= 0.97; t += 0.022) { const v = band(arr, t); if (!isNaN(v)) pts.push([r3(t), v / ref]) }
    for (let i = 1; i < pts.length; i++) pts[i][1] = Math.min(pts[i][1], pts[i - 1][1])                       // it only ever falls
    const sm = pts.map((p, i) => [p[0], r3((pts[Math.max(0, i - 1)][1] + 2 * p[1] + pts[Math.min(pts.length - 1, i + 1)][1]) / 4)])   // (JPEG steps out)
    const [pa, pb] = sm; sm.unshift([0, r3(pa[1] + (pa[1] - pb[1]) * pa[0] / (pb[0] - pa[0]))]); const z = sm.at(-1), z2 = sm.at(-2); sm.push([1, r3(Math.max(0.02, z[1] + (z[1] - z2[1]) * (1 - z[0]) / (z[0] - z2[0])))]); return sm }
  const curveL = curve(rows.L, refL), curveD = curve(rows.D, refD)
  const colAt = (lightStripe) => { const px = []; for (let y = Math.round(y0 + SZ * 0.045); y < y0 + SZ * 0.07; y++) for (let x = x0; x <= x1; x += 2) { if (inside(x, y) < SZ * 0.04) continue; const fx = (x - x0) / SZ; if (nearStep(fx) || isLight(fx) !== lightStripe) continue; const p = P(x, y); if (p[1] - Math.max(p[0], p[2]) > 0.62 * p[1]) px.push(p) } return [0, 1, 2].map(k => med(px.map(p => p[k]))) }
  const light = colAt(true), dark = colAt(false)
  // 4. the rim: along the inward normal at points all round the outline, the lift of the pixel's least channel (white
  // light raises all three) over what lies 16-20px in; by how far the edge there faces up
  const samples = []
  for (let th = 0; th < 360; th += 2) { const c = Math.cos(th * Math.PI / 180), s = Math.sin(th * Math.PI / 180), rr = a / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), 1 / n), bx = cx + c * rr, by = cy + s * rr
    const gu = Math.pow(Math.abs(c), n - 1) * Math.sign(c), gv = Math.pow(Math.abs(s), n - 1) * Math.sign(s), gl = Math.hypot(gu, gv), nx = -gu / gl, ny = -gv / gl
    const prof = []; for (let k = -8; k <= 30; k++) prof.push(Math.min(...P(bx + nx * k - 0.5, by + ny * k - 0.5)))
    const base = med(prof.slice(30, 38)); let pk = 0, pi = 0; for (let k = 0; k < 20; k++) if (prof[k] - base > pk) { pk = prof[k] - base; pi = k }
    samples.push({ th, up: ny, ang: Math.abs(((th + 90) % 360 + 360) % 360 - 180) < 0 ? 0 : (() => { let t = ((th + 90) % 360 + 360) % 360; return t > 180 ? 360 - t : t })(), peak: pk / Math.max(1, 255 - base), prof: prof.slice(pi).map(v => Math.max(0, v - base) / Math.max(1, pk)) }) }
  if (process.env.DBG) console.log(samples.map(s => s.th + ':' + s.up.toFixed(2) + ':' + s.peak.toFixed(2)).join(' '))
  let byAngle = []; for (let t = 0; t <= 180; t += 10) byAngle.push([t, med(samples.filter(s => Math.abs(s.ang - t) <= 5).map(s => s.peak))])
  byAngle = byAngle.map((p, i) => [p[0], r3((byAngle[Math.max(0, i - 1)][1] + 2 * p[1] + byAngle[Math.min(byAngle.length - 1, i + 1)][1]) / 4)])
  // its fall-off, from the top's profiles: core + tail, two lengths
  const topP = samples.filter(s => s.ang < 16), avg = []; for (let k = 0; k < 20; k++) avg.push(med(topP.map(s => s.prof[k] ?? 0)))
  let rimFit = [0.8, 4, 12, 1e9]; for (let core = 0.5; core <= 1; core += 0.05) for (let w1 = 1.5; w1 <= 9; w1 += 0.5) for (let w2 = 6; w2 <= 30; w2 += 2) { let e = 0; for (let k = 0; k < 18; k++) e += Math.pow(core * Math.exp(-k / w1) + (1 - core) * Math.exp(-k / w2) - avg[k], 2); if (e < rimFit[3]) rimFit = [core, w1, w2, e] }
  // 5. the inner edge at the sides: the dark stripe 2% in from each side against 8% in, a third of the way down
  const sideG = f => { const v = []; for (let y = Math.round(y0 + SZ * 0.3); y < y0 + SZ * 0.36; y++) for (const fx of [f, 1 - f]) { const p = P(x0 + fx * SZ, y); if (p[1] - Math.max(p[0], p[2]) > 0.6 * p[1]) v.push(p[1]) } return med(v) }
  const edgeS = Math.max(0, 1 - sideG(0.025) / sideG(0.085))
  // 6. the goat: his jersey here against the same jersey in the first art (same place, same size, checked by the
  // hexagons), band by band down to where the first art's lettering starts; and below that against the first art's legs
  const figure = [[0, 1]]
  if (fs.existsSync(V1)) { const o = await sharp(V1).removeAlpha().raw().toBuffer({ resolveWithObject: true }), OW = o.info.width, [ox, oy, os] = V1BOX
    const ratioAt = (t0, t1) => { const rs = []; for (let t = t0; t < t1; t += 0.004) for (let f = 0.2; f < 0.85; f += 0.004) { const i = (Math.round(oy + t * os) * OW + Math.round(ox + f * os)) * 3, a1 = [o.data[i], o.data[i + 1], o.data[i + 2]], a2 = P(x0 + f * SZ, y0 + t * SZ); const l1 = (a1[0] + a1[1] + a1[2]) / 3, l2 = (a2[0] + a2[1] + a2[2]) / 3; if (Math.max(...a1) - Math.min(...a1) > 10 || l1 < 22 || l1 > 70 || Math.max(...a2) - Math.min(...a2) > 14 || l2 > 90) continue; rs.push(l2 / l1) } return rs.length > 40 ? med(rs) : NaN }
    for (const [t0, t1] of [[0.36, 0.42], [0.42, 0.48], [0.48, 0.54], [0.54, 0.6], [0.6, 0.66], [0.93, 0.975]]) { const r = ratioAt(t0, t1); if (!isNaN(r)) figure.push([r3((t0 + t1) / 2), r3(r)]) }
    const top = figure[1]?.[1] || 1; for (const p of figure) p[1] = r3(Math.min(1.05, p[1] / top)); figure[0][1] = 1 }
  figure.push([1, figure.at(-1)[1]])
  // (the ball, the same way: its brown here against its brown in the first art)
  let ball = 1
  if (fs.existsSync(V1)) { const o = await sharp(V1).removeAlpha().raw().toBuffer({ resolveWithObject: true }), OW = o.info.width, [ox, oy, os] = V1BOX, rs = []
    for (let t = 0.48; t < 0.72; t += 0.004) for (let f = 0.1; f < 0.36; f += 0.004) { const i = (Math.round(oy + t * os) * OW + Math.round(ox + f * os)) * 3, p = [o.data[i], o.data[i + 1], o.data[i + 2]], q = P(x0 + f * SZ, y0 + t * SZ); if (p[0] - p[1] > 25 && p[0] < 200 && p[1] > p[2] && q[0] - q[1] > 10 && q[0] < 200) rs.push((q[0] + q[1] + q[2]) / (p[0] + p[1] + p[2])) }
    if (rs.length > 200) ball = r3(med(rs)) }
  // 7. the hexagons' light: the red face near its top (white let in) and near its foot (dimmed), on the arm hexagon
  let badge = APPROX.badge
  { const reds = []; for (let y = Math.round(y0 + SZ * 0.08); y < y0 + SZ * 0.36; y++) { const x = Math.round(x0 + SZ * 0.842); const p = P(x, y); if (p[0] > 200 && p[0] - p[1] > 150 && Math.abs(p[1] - p[2]) < 30) reds.push(p) } if (reds.length > 30) badge = { lift: r3(med(reds.slice(1, 6).map(p => p[1])) / 255), dim: r3(med(reds.slice(-8, -2).map(p => p[0])) / 254) } }
  // 8. the lettering: the white of the name and of the tagline, as boxes in the icon
  const whiteBox = (t0, t1, th) => { let a0 = 1e9, b0 = 1e9, a1 = 0, b1 = 0; for (let y = Math.round(y0 + t0 * SZ); y < y0 + t1 * SZ; y++) for (let x = Math.round(x0 + SZ * 0.03); x < x1 - SZ * 0.03; x++) { if (Math.min(...P(x, y)) > th) { if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y } } return a1 ? { x: r3((a0 - x0) / SZ), y: r3((b0 - y0) / SZ), w: r3((a1 - a0 + 1) / SZ), h: r3((b1 - b0 + 1) / SZ) } : null }
  // (rows of white, from the bottom up: the tagline is the lower run, the name the taller one above it)
  const wr = []; for (let y = Math.round(y0 + SZ * 0.6); y < y0 + SZ * 0.97; y++) { let c = 0; for (let x = Math.round(x0 + SZ * 0.05); x < x1 - SZ * 0.05; x++) if (Math.min(...P(x, y)) > 150) c++; wr.push(c > SZ * 0.03) }
  const runs = []; let st = -1; for (let i = 0; i <= wr.length; i++) { if (wr[i] && st < 0) st = i; if (!wr[i] && st >= 0) { runs.push([0.6 + st / SZ, 0.6 + i / SZ]); st = -1 } }
  const big = runs.filter(r => r[1] - r[0] > 0.04).at(-1), small = runs.filter(r => big && r[0] > big[1] && r[1] - r[0] > 0.012).at(0)
  const lettering = { name: big ? whiteBox(big[0] - 0.004, big[1] + 0.004, 150) : null, tag: small ? whiteBox(small[0] - 0.004, small[1] + 0.004, 120) : null }
  // (the hexagons, to check the layout against the first art: each one's red box)
  const redBox = (fx0, fy0, fx1, fy1) => { let a0 = 1e9, b0 = 1e9, a1 = 0, b1 = 0; for (let y = Math.round(y0 + fy0 * SZ); y < y0 + fy1 * SZ; y++) for (let x = Math.round(x0 + fx0 * SZ); x < x0 + fx1 * SZ; x++) { const p = P(x, y); if (p[0] > 170 && p[0] - Math.max(p[1], p[2]) > 110) { if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y } } return [r3((a0 - x0) / SZ), r3((b0 - y0) / SZ), r3((a1 + 1 - x0) / SZ), r3((b1 + 1 - y0) / SZ)] }
  const hexes = { arm: redBox(0.6, 0.05, 0.95, 0.38), bolt: redBox(0.1, 0.27, 0.36, 0.52), brain: redBox(0.7, 0.42, 0.99, 0.75) }
  return { source: 'owner file ' + file, file, box: [x0, y0, SZ], n: r3(n), nErr: r3(nErr), light, dark, stripes, curveL, curveD, rim: { byAngle, core: r3(rimFit[0]), w1: r3(rimFit[1] / SZ), w2: r3(rimFit[2] / SZ) }, edge: { strength: r3(edgeS), width: 0.05 }, figure, ball, badge, lettering, hexes }
}
export async function getShading() {
  if (fs.existsSync(V2)) { try { return await measure(V2) } catch (e) { console.warn('could not measure', V2, e.message, '- using the description') } }
  return APPROX
}
// the squircle (a superellipse filling the square): how far inside its edge a pixel is, and how much the edge there faces up
export const sqOf = n => (x, y, S) => { const u = Math.abs((x + 0.5) / S * 2 - 1), v = Math.abs((y + 0.5) / S * 2 - 1), f = Math.pow(Math.pow(u, n) + Math.pow(v, n), 1 / n); const gu = Math.pow(u, n - 1), gv = Math.pow(v, n - 1), gl = Math.hypot(gu, gv) || 1; return { inside: (1 - f) * S / 2, up: y < S / 2 ? gv / gl : -gv / gl } }
// the layer itself. field(rgb, flat) lights a flat background: each pixel between the background's "dark" (flat: a
// smoothed copy; for the stripes, the dark stripe) and itself, on the dark and light curves, so detail closes up
// toward the bottom the way the stripes do. figure(y) is how lit the goat is at a height. rim() goes on last, over
// everything, on the rounded icon only (the full-bleed square for the store has no rim and no rounded inner edge)
export function makeShade(sh, S, rounded) {
  const sq = sqOf(sh.n), cL = y => interp(sh.curveL, y / (S - 1)), cD = y => interp(sh.curveD, y / (S - 1)), kTop = sh.light[1] / sh.dark[1]
  return {
    sh, sq,
    field(rgb, flat) {
      for (let y = 0; y < S; y++) { const bD = cD(y), bL = cL(y), c = Math.max(0, (kTop * bL / bD - 1) / (kTop - 1))   // how much of the top's contrast is left at this height
        for (let x = 0; x < S; x++) { let e = 1; if (sh.edge.strength > 0.01) { if (rounded) { const q = sq(x, y, S); e = 1 - sh.edge.strength * (1 - Math.max(0, q.up)) * Math.exp(-q.inside / (sh.edge.width * S)) } else e = 1 - sh.edge.strength * Math.exp(-Math.min(x, S - 1 - x) / (sh.edge.width * S)) }
          const o = (y * S + x) * 3; for (let k = 0; k < 3; k++) rgb[o + k] = Math.min(255, (flat[o + k] + (rgb[o + k] - flat[o + k]) * c) * bD * e) } }
    },
    figure(y) { return interp(sh.figure, y / (S - 1)) },
    rim(rgb) {
      if (!rounded) return
      const w1 = sh.rim.w1 * S, w2 = sh.rim.w2 * S, core = sh.rim.core
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = sq(x, y, S); if (q.inside < -1 || q.inside > w2 * 4) continue; const dd = Math.max(0, q.inside), top = Math.max(0, q.up)
        const ang = Math.atan2(Math.abs(x + 0.5 - S / 2), S / 2 - y - 0.5) * 180 / Math.PI, a = interp(sh.rim.byAngle, ang) * (core * Math.exp(-dd / w1) + (1 - core) * top * Math.exp(-dd / w2)); if (a < 0.004) continue
        const o = (y * S + x) * 3; for (let k = 0; k < 3; k++) rgb[o + k] += (255 - rgb[o + k]) * a }
    },
  }
}
