#!/usr/bin/env node
// Measures every NBA headshot (src/data/nba-headshots.json → public/headshots/nba/<id>.webp) for the basketball
// figure's automatic neck fit (src/lib/neckFit.js) and writes src/data/nba-neck-fit.json. Reads the files only.
//
//   node scripts/headshots/neck-fit.mjs            measure all, write the json, list the flagged ones
//   node scripts/headshots/neck-fit.mjs --debug 2544 4278039 ...   also draw the measurements on those photos
//                                                   (PNGs in $TMPDIR/neck-fit-debug, or --out <dir>)
//
// ESPN cut-outs have a transparent background, so the outline comes from the alpha alone: each row's run of opaque
// pixels under the head, tracked down from the crown. The run is widest at the ears (head width), narrows through the
// jaw to the neck (its narrowest rows: neck width), then widens into the trapezius and shoulders (neck base: the
// first row clearly wider than the neck). The jersey's neckline under it is found by colour: each column across the
// neck is walked down from the neck base to the first row that is not skin AND under which skin stays scarce (a beard,
// a tattoo or a chain is not skin either, but the throat shows again under it; a jersey runs to the bottom).
//
// All numbers are image-relative (x / width, y / height):
//   nx, nw   neck centre and width at the neck (narrowest rows just above the base)
//   ny       neck base: where the neck starts widening into the shoulders
//   top      crown,  hw / hx  head width (ear to ear) and its centre (the face's horizontal centre)
//   chin     chin / jaw bottom (the shadow under it on the centre line; a beard's bottom when he wears one)
//   collar   the jersey's neckline under the neck, at the offsets COLLAR_DX × nw from nx (y / height; 1 = none seen)
//   skin     the throat's colour just above the neckline (the figure fills the V under the photo's collar with it)
//   flags    soft notes; bad: true when the fit can't be trusted (the figure falls back to the hand-set faceCenter)
import sharp from 'sharp'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'

const ROOT = process.cwd()
const SRC = join(ROOT, 'public', 'headshots', 'nba')
const OUT = join(ROOT, 'src', 'data', 'nba-neck-fit.json')
export const COLLAR_DX = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6]
const HEAD_LEN = [0.85, 2.0]   // (crown to neck base) / head width: a loose sanity range (tall hair runs long)

const args = process.argv.slice(2)
const debugIds = args.includes('--debug') ? args.filter(a => /^\d+$/.test(a)) : []
const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'neck-fit-debug')

const r4 = v => Math.round(v * 1000) / 1000
const med = a => { const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)] }
function toLab(r, g, b) {
  const lin = c => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92 }
  const R = lin(r), G = lin(g), B = lin(b)
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const X = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), Y = f(R * 0.2126 + G * 0.7152 + B * 0.0722), Z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883)
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]
}

// skin: warm hue, moderate saturation, not too dark (beard/black jersey), not a team colour's full saturation
function isSkin(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  if (max < 34) return false
  const d = max - min
  const sat = d / max
  if (sat < 0.1) return false
  if (max !== r) return false
  let hue = 60 * ((g - b) / (d || 1))          // red is max: -60..60
  if (hue < -18 || hue > 44) return false
  if (sat > 0.78) return false
  if (hue > 36 && sat > 0.5) return false       // gold / yellow trim in shade
  if (sat > 0.7 && max > 200) return false      // bright orange / red trim
  return true
}

function measure(data, W, H) {
  const flags = []
  const A = (x, y) => data[(y * W + x) * 4 + 3]
  const opaque = (x, y) => A(x, y) > 110
  // corners: a cut-out has a clear background
  const corners = [[2, 2], [W - 3, 2], [2, H - 3 - Math.round(H * 0.4)], [W - 3, H - 3 - Math.round(H * 0.4)]]
  if (corners.filter(([x, y]) => opaque(x, y)).length >= 2) return { bad: true, flags: ['opaque background'] }

  // rows: the opaque run under the tracked centre
  const L = new Array(H).fill(-1), R = new Array(H).fill(-1)
  let cx = W / 2, top = -1
  for (let y = 0; y < H; y++) {
    const runs = []
    let s = -1
    for (let x = 0; x <= W; x++) {
      const o = x < W && opaque(x, y)
      if (o && s < 0) s = x
      if (!o && s >= 0) { if (x - s > 2) runs.push([s, x - 1]); s = -1 }
    }
    if (!runs.length) { if (top >= 0 && y > top + 10) break; continue }
    let run = runs.find(([a, b]) => a <= cx && b >= cx)
    if (!run) run = runs.reduce((p, q) => (Math.abs((q[0] + q[1]) / 2 - cx) < Math.abs((p[0] + p[1]) / 2 - cx) ? q : p))
    if (top < 0) { if (run[1] - run[0] < W * 0.04) continue; top = y }
    L[y] = run[0]; R[y] = run[1]
    if (y < top + H * 0.5) cx = (run[0] + run[1]) / 2
  }
  if (top < 0) return { bad: true, flags: ['no head'] }
  const aw = y => (L[y] < 0 ? 0 : R[y] - L[y] + 1)
  const px = (x, y) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]] }
  const S = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; S[y * W + x] = data[i + 3] > 110 && isSkin(data[i], data[i + 1], data[i + 2]) ? 1 : 0 }
  const skinAt = (x, y) => S[y * W + x] === 1
  // each row's skin extent inside its run: from each side inward to the first solid stretch of skin (hair, dreads,
  // a headband or the background's fringe are skipped, so the ears and the neck's sides are what's measured)
  const SL = new Array(H).fill(-1), SR = new Array(H).fill(-1)
  const RUN = Math.max(3, Math.round(W * 0.007))
  for (let y = top; y < H; y++) {
    if (L[y] < 0) continue
    let l = -1, r = -1
    for (let x = L[y], c = 0; x <= R[y]; x++) { c = skinAt(x, y) ? c + 1 : 0; if (c >= RUN) { l = x - RUN + 1; break } }
    for (let x = R[y], c = 0; x >= L[y]; x--) { c = skinAt(x, y) ? c + 1 : 0; if (c >= RUN) { r = x + RUN - 1; break } }
    if (l >= 0 && r > l) { SL[y] = l; SR[y] = r }
  }
  const sw = y => (SL[y] < 0 ? 0 : SR[y] - SL[y] + 1)

  // head width: the widest skin row in the head's first stretch (ear to ear; hair doesn't count)
  let hwPx = 0, hwY = top
  const headEnd = Math.min(H - 1, top + Math.round(H * 0.42))
  for (let y = top; y <= headEnd; y++) if (sw(y) > hwPx && sw(y) < W * 0.5) { hwPx = sw(y); hwY = y }
  if (hwPx < W * 0.1) return { bad: true, flags: ['head too small'] }
  // the shoulders: the first row under the head much wider than it
  let shY = -1
  for (let y = hwY; y < H; y++) if (aw(y) > hwPx * 1.9 || aw(y) === 0) { shY = y; break }
  if (shY < 0) shY = H - 1
  // neck base: from the shoulders up, the trapezius narrows fast; the neck's sides run nearly straight up. The base
  // is the first row (going up) where the outline stops closing in.
  const avg = (f, y, k = 2) => { let s = 0, n = 0; for (let j = -k; j <= k; j++) if (y + j >= top && y + j < H) { s += f(y + j); n++ } return s / n }
  const K = Math.max(2, Math.round(hwPx * 0.04)), HOLD = Math.max(3, Math.round(hwPx * 0.08))
  const slope = y => (avg(aw, y + K) - avg(aw, y - K)) / (2 * K)
  let base = -1
  for (let y = shY - K; y > hwY + HOLD; y--) {
    let flat = true
    for (let j = 0; j < HOLD && flat; j++) if (slope(y - j) > 0.55) flat = false
    if (flat) { base = y; break }
  }
  if (base < 0) return { bad: true, flags: ['no neck base'] }
  // the neck: width and centre from the rows just above the base. Hair hanging beside it (dreads, curls) widens
  // the outline but isn't skin: then the skin's width is the neck's
  const rows = []
  for (let y = Math.round(base - hwPx * 0.22); y < base; y++) rows.push(y)
  let nwPx = med(rows.map(aw)), nxPx = med(rows.map(y => (L[y] + R[y]) / 2))
  const skW = med(rows.map(sw))
  if (nwPx / hwPx > 0.84 && skW / hwPx > 0.5 && skW < nwPx * 0.9) {
    nwPx = skW; nxPx = med(rows.filter(y => sw(y)).map(y => (SL[y] + SR[y]) / 2)); flags.push('hair by the neck')
  }
  const minY = base
  const hxPx = (SL[hwY] + SR[hwY]) / 2

  // chin: on the centre line between the ears and the neck base, the strongest drop from light (chin) to dark
  // (the shadow under it). Averaged over a few columns.
  let chin = -1, best = 0
  const lum = y => { let s = 0, c = 0; for (let k = -3; k <= 3; k++) { const x = Math.round(nxPx + k * nwPx * 0.04); const [r, g, b] = px(x, y); s += 0.3 * r + 0.59 * g + 0.11 * b; c++ } return s / c }
  const c0 = Math.round(hwY + (base - hwY) * 0.25)
  for (let y = c0; y < base - 2; y++) {
    const d = (lum(y - 1) + lum(y - 2) + lum(y - 3)) / 3 - (lum(y + 1) + lum(y + 2) + lum(y + 3)) / 3
    if (d > best) { best = d; chin = y }
  }
  if (chin < 0) { chin = Math.round((minY + hwY) / 2); flags.push('chin guessed') }

  // the throat's colour (Lab): skin pixels round the neck base's middle, the median of each channel. Under a beard
  // that reaches the base, the neck's sides above it.
  const lab = (x, y) => { const [r, g, b] = px(x, y); return toLab(r, g, b) }
  const ref = []
  const take = (x0, x1, y0, y1) => {
    for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, Math.round(x0)); x <= Math.min(W - 1, x1); x++) {
      const [, , , a] = px(x, y)
      if (a > 200 && skinAt(x, y)) ref.push([x, y])
    }
  }
  take(nxPx - nwPx * 0.3, nxPx + nwPx * 0.3, Math.round(base - nwPx * 0.15), Math.round(base + nwPx * 0.25))
  if (ref.length < 60) { take(nxPx - nwPx * 0.45, nxPx - nwPx * 0.25, Math.round(base - nwPx * 0.4), base); take(nxPx + nwPx * 0.25, nxPx + nwPx * 0.45, Math.round(base - nwPx * 0.4), base); flags.push('skin from neck sides') }
  let skin = null, refLab = null
  if (ref.length >= 20) {
    const ls = ref.map(([x, y]) => lab(x, y)), rgb = ref.map(([x, y]) => px(x, y))
    const md = (arr, i) => med(arr.map(v => v[i]))
    refLab = [md(ls, 0), md(ls, 1), md(ls, 2)]
    const hex = v => Math.round(v).toString(16).padStart(2, '0')
    skin = `#${hex(md(rgb, 0))}${hex(md(rgb, 1))}${hex(md(rgb, 2))}`
  }
  // throat-like: skin, and near the throat's colour (chroma tight, lightness loose: shadow under the jaw, light on
  // the collarbones)
  const throat = (x, y) => {
    if (!skinAt(x, y)) return false
    if (!refLab) return true
    const [l, a, b] = lab(x, y)
    const dc = Math.hypot(a - refLab[1], b - refLab[2]), dl = Math.abs(l - refLab[0])
    return dc < 16 + refLab[0] * 0.05 && dl < 44
  }
  // a beard (or stubble's shadow) hanging below the neck base: dark and grey-brown. It belongs to the head, so the
  // walk crosses it; the jersey's trim under it is what stops the walk (a black jersey's own body passes too, but
  // its trim comes first)
  const beard = (x, y) => {
    if (y > base + nwPx * 0.45) return false   // (a beard ends near the base: dark cloth further down is a shirt)
    const [, , , al] = px(x, y)
    if (al < 110) return false
    const [l, a, b] = lab(x, y)
    return l < Math.min(36, (refLab?.[0] ?? 50) - 8) && Math.hypot(a, b) < 24
  }

  // the jersey's neckline under the neck, column by column: the first row that isn't throat, under which the throat
  // doesn't come back (a beard, a chain or a tattoo is crossed; the jersey runs to the bottom)
  const look = Math.round(nwPx * 0.5)
  const collar = COLLAR_DX.map(dx => {
    const x = Math.max(0, Math.min(W - 1, Math.round(nxPx + dx * nwPx)))
    const cols = [x - 2, x, x + 2].map(c => Math.max(0, Math.min(W - 1, c)))
    const skinRow = y => cols.filter(c => throat(c, y) || beard(c, y)).length >= 2
    // (a jersey's neckline dips well under the neck in the middle: the middle columns start lower, past the shadow
    // under a beard; the sides start at the base)
    const start = base + Math.round(nwPx * (Math.abs(dx) <= 0.21 ? 0.4 : Math.abs(dx) <= 0.41 ? 0.15 : -0.08))
    for (let y = Math.max(0, start); y < H; y++) {
      if (skinRow(y)) continue
      let s = 0, c = 0
      for (let k = 1; k <= look && y + k < H; k++) { if (skinRow(y + k)) s++; c++ }
      if (c < look * 0.3 || s / c < 0.22) return y
    }
    return H
  })
  const cy = collar[3]
  // the fill under the photo continues the photo's lowest skin: the throat just above the neckline's middle (often
  // in shadow, darker than the reference), else the reference
  if (cy < H && refLab) {
    const near = []
    for (let y = Math.round(cy - nwPx * 0.14); y < cy - 1; y++) for (let x = Math.round(nxPx - nwPx * 0.15); x <= nxPx + nwPx * 0.15; x++) if (throat(x, y)) near.push(px(x, y))
    if (near.length >= 12) {
      const hex = v => Math.round(v).toString(16).padStart(2, '0')
      skin = `#${hex(med(near.map(p => p[0])))}${hex(med(near.map(p => p[1])))}${hex(med(near.map(p => p[2])))}`
    }
  }

  // checks
  let bad = false
  const ratio = nwPx / hwPx
  if (ratio < 0.4 || ratio > 0.9) { flags.push(`neck/head ${ratio.toFixed(2)}`); bad = true }
  if (base > H * 0.9) { flags.push('neck base at the bottom'); bad = true }
  if (top <= 1) flags.push('crown cut off')
  const hl = (base - top) / hwPx
  if (hl < HEAD_LEN[0] || hl > HEAD_LEN[1]) { flags.push(`head length ${hl.toFixed(2)}`); bad = true }
  if (Math.abs(nxPx - hxPx) > hwPx * 0.12) flags.push('head turned')
  const deep = collar.filter(y => y >= H).length
  if (deep >= 4) flags.push('no neckline seen')
  if (cy < base + nwPx * 0.05 && cy < H) flags.push('neckline at the base')
  if (!skin) { flags.push('no skin'); bad = true }

  return {
    ar: r4(H / W), nx: r4(nxPx / W), nw: r4(nwPx / W), ny: r4(base / H),
    top: r4(top / H), hw: r4(hwPx / W), hx: r4(hxPx / W), chin: r4(chin / H),
    collar: collar.map(y => r4(y / H)), skin, ...(flags.includes('hair by the neck') ? { hair: true } : {}),
    ...(flags.length ? { flags } : {}), ...(bad ? { bad: true } : {}),
    // (for the debug drawing)
    _px: { W, H, nxPx, nwPx, base, top, hwPx, hwY, hxPx, chin, minY, collar, S, SL, SR },
  }
}

async function debugDraw(id, file, m) {
  const { W, H, nxPx, nwPx, base, top, hwPx, hwY, hxPx, chin, collar } = m._px
  const line = (x1, y1, x2, y2, c, sw = 2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${sw}"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    ${line(0, top, W, top, '#0ff')}
    ${line(hxPx - hwPx / 2, hwY, hxPx + hwPx / 2, hwY, '#0ff')}
    ${line(0, chin, W, chin, '#ff0', 1)}
    ${line(nxPx - nwPx / 2, base, nxPx + nwPx / 2, base, '#0f0', 3)}
    ${line(nxPx, top, nxPx, H, '#0f0', 1)}
    <polyline fill="none" stroke="#f00" stroke-width="3" points="${COLLAR_DX.map((d, i) => `${nxPx + d * nwPx},${collar[i]}`).join(' ')}"/>
    <rect x="${W - 60}" y="10" width="50" height="50" fill="${m.skin ?? '#000'}"/>
  </svg>`
  mkdirSync(outDir, { recursive: true })
  const tint = Buffer.alloc(W * H * 4); for (let i = 0; i < W * H; i++) if (m._px.S[i]) { tint[i * 4 + 1] = 255; tint[i * 4 + 3] = 70 }
  for (let y = 0; y < H; y++) if (m._px.SL[y] >= 0) for (const x of [m._px.SL[y], m._px.SR[y]]) { tint[(y * W + x) * 4] = 255; tint[(y * W + x) * 4 + 3] = 255 }
  await sharp(file).flatten({ background: '#808080' }).composite([{ input: tint, raw: { width: W, height: H, channels: 4 } }, { input: Buffer.from(svg) }]).png().toFile(join(outDir, `${id}.png`))
}

const map = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'nba-headshots.json'), 'utf8'))
const names = {}
for (const [n, id] of Object.entries(map)) (names[id] ??= []).push(n)
const ids = debugIds.length ? debugIds : Object.keys(names).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
const out = {}
const flagged = []
for (const id of ids) {
  const file = join(SRC, `${id}.webp`)
  if (!existsSync(file)) { flagged.push([id, ['no file'], true]); continue }
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const m = measure(data, info.width, info.height)
  if (debugIds.length && m._px) await debugDraw(id, file, m)
  const { _px, ...rec } = m
  out[id] = rec
  if (m.flags?.length) flagged.push([id, m.flags, !!m.bad])
}
// a photo with hair over its neck is sized by the typical neck of the photos framed like it (ESPN frames them alike):
// its own measured neck is only the strip that shows between the hair
for (const [w, grp] of Object.entries(Object.groupBy(Object.values(out).filter(r => r.nw), r => (r.ar > 0.729 ? "wide" : "std")))) {
  const typ = r4(med(grp.filter(r => !r.bad && !r.hair).map(r => r.nw)))
  for (const r of grp) if (r.hair) r.nwT = typ
}
if (!debugIds.length) {
  writeFileSync(OUT, JSON.stringify(out, null, 0).replace(/\},"/g, '},\n"') + '\n')
  console.log(`wrote ${Object.keys(out).length} fits to ${OUT}`)
}
const bad = flagged.filter(f => f[2])
console.log(`flagged ${flagged.length} (bad: ${bad.length})`)
for (const [id, f, b] of flagged) console.log(`${b ? 'BAD ' : '    '}${id.padEnd(8)} ${(names[id] ?? ['?']).join(' / ').padEnd(26)} ${f.join(', ')}`)
if (debugIds.length) console.log('debug images in', outDir)
