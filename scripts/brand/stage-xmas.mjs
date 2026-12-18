// The Christmas Night build stage (cosmetics stg-xmas, the Exclusive Christmas Bundle: lib/xmasBundle.js;
// components/app/StageBackdrop.jsx): a stadium on a snowy night, looking down the field from behind the end zone.
// Back to front: an overcast sky lit from below, four light towers (lattice posts, lamp banks) throwing beams down
// onto the snow with flakes caught in them, the bowl's two decks of crowd silhouettes (soft, out of focus, a few
// phone lights and flashes), the club level's lit suites, strings of lights on both decks and along the wall with
// their colour pooling on the snow, the field under snow in perspective (yard lines, hash marks and sidelines
// showing through, plough tracks, drifts against the wall and in the near corners), a big tree at midfield (behind
// the figure: backlit edges, snow on its boughs, two soft shadows thrown toward us by the towers, a warm pool of
// light round its foot), presents under it, three depths of static snowflakes (fine far, sharp middle, blurred
// near) and a soft vignette. The live snowfall is a CSS layer over this (StageBackdrop.jsx).
// Our own drawing, no marks, no words. Seeded, so a re-run gives the same picture. Drawn for a cover crop:
// everything that matters sits inside the middle 47% (a phone's stage) and reads in the middle 62% (a computer's).
//   node scripts/brand/stage-xmas.mjs [--png out.png]
//   -> public/stages/xmas.webp (1440x900)
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const sharp = createRequire(path.join(root, 'package.json'))('sharp')
const OUT = path.join(root, 'public/stages')
fs.mkdirSync(OUT, { recursive: true })

const W = 1440, H = 900
const rng = seed => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const R = rng(1224)
const f = n => n.toFixed(1)
const pick = (a, r = R) => a[Math.floor(r() * a.length)]

// ── the bowl: an upper and a lower deck, their top edges dipping toward the middle (the far side of the bowl) ──
const CX = 720
const edge = (ySide, yMid) => x => yMid + (ySide - yMid) * Math.pow(Math.abs(x - CX) / CX, 1.6)
const upTop = edge(150, 236), upBot = edge(300, 352), loTop = edge(318, 366), loBot = edge(468, 486), wall = edge(500, 512)
const band = (top, bot, fill, extra = '') => {
  let d = `M0 ${f(top(0))}`
  for (let x = 0; x <= W; x += 24) d += `L${x} ${f(top(x))}`
  for (let x = W; x >= 0; x -= 24) d += `L${x} ${f(bot(x))}`
  return `<path d="${d}Z" fill="${fill}" ${extra}/>`
}
// the crowd: rows of heads and shoulders, back rows small and front rows bigger, each row overlapping the one behind;
// mostly dark winter coats, a few in holiday red, green and white
function crowd(top, bot, rows, seed) {
  const r = rng(seed), out = []
  const tones = ['#141d35', '#18223d', '#1c2747', '#202c50', '#121a2f', '#232f55']
  const accents = ['#7a2333', '#1f5a3d', '#4a5a7c', '#8a6a2a']
  for (let i = 0; i < rows; i++) {
    const t = (i + 0.6) / rows, step = 6 + t * 5
    for (let x = -8 + r() * step; x < W + 8; x += step * (0.75 + r() * 0.5)) {
      const y = top(x) + (bot(x) - top(x)) * t + (r() - 0.5) * 2, s = 1.7 + t * 1.9
      const c = r() < 0.1 ? pick(accents, r) : pick(tones, r)
      out.push(`<path d="M${f(x - s * 1.9)} ${f(y + s * 2.4)}Q${f(x - s * 1.9)} ${f(y + s * 0.3)} ${f(x)} ${f(y + s * 0.3)}T${f(x + s * 1.9)} ${f(y + s * 2.4)}Z" fill="${c}"/><circle cx="${f(x)}" cy="${f(y - s * 0.6)}" r="${f(s)}" fill="${pick(tones, r)}"/>`)
    }
  }
  return out.join('')
}
// phone lights held up in the stands, and a few camera flashes
function phones(top, bot, n, seed) {
  const r = rng(seed), glow = [], dots = []
  for (let i = 0; i < n; i++) {
    const x = 20 + r() * (W - 40), t = 0.15 + r() * 0.8, y = top(x) + (bot(x) - top(x)) * t
    const flash = i % 9 === 0
    glow.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${flash ? 9 : 4.5}" fill="${flash ? '#ffffff' : '#d8e8ff'}" opacity="${flash ? 0.6 : 0.5}"/>`)
    dots.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${flash ? 2 : 1.2}" fill="#fff" opacity="${flash ? 1 : 0.85}"/>`)
  }
  return `<g filter="url(#glow)">${glow.join('')}</g>${dots.join('')}`
}
// a string of lights hung in swags; returns the drawing and where the bulbs are (for their glow on the snow)
function lights(y, sag, span, seed, size = 4.2) {
  const r = rng(seed), wire = [], bulbs = [], glow = [], at = []
  const cols = ['#ff4d5e', '#ffd166', '#5be38a', '#7cc4ff', '#fff3d6', '#ff9f43']
  for (let x0 = -span / 2 + (seed % 3) * 17; x0 < W + span; x0 += span) {
    const pts = []
    for (let i = 0; i <= 12; i++) { const t = i / 12, x = x0 + t * span; pts.push([x, y(x) + Math.sin(Math.PI * t) * sag]) }
    wire.push(`M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}`)
    for (let i = 1; i < 12; i++) {
      const [x, yy] = pts[i], c = cols[Math.floor(r() * cols.length)], by = yy + size * 0.9
      bulbs.push(`<circle cx="${f(x)}" cy="${f(by)}" r="${size}" fill="${c}"/><circle cx="${f(x - size * 0.3)}" cy="${f(by - size * 0.3)}" r="${f(size * 0.35)}" fill="#fff" opacity=".7"/>`)
      glow.push(`<circle cx="${f(x)}" cy="${f(by)}" r="${f(size * 3.4)}" fill="${c}"/>`)
      at.push([x, by, c])
    }
  }
  return { svg: `<g filter="url(#glow)" opacity=".6">${glow.join('')}</g><path d="${wire.join('')}" fill="none" stroke="#0b101b" stroke-width="1.6"/>${bulbs.join('')}`, at }
}
// a light tower: a lattice post, the bank of lamps (each lit, with a halo), the bloom round it
const towers = [[302, 34, 1], [1138, 34, 1], [92, 118, 0.74], [1348, 118, 0.74]]
function tower([x, top, s]) {
  const w = 132 * s, h = 56 * s, lamps = [], halos = [], cols = 7, rows = 3
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const lx = x - w / 2 + 9 * s + c * 17 * s, ly = top + 8 * s + r * 15 * s
    lamps.push(`<rect x="${f(lx)}" y="${f(ly)}" width="${f(12 * s)}" height="${f(10 * s)}" rx="2" fill="#fffbe8"/>`)
    halos.push(`<circle cx="${f(lx + 6 * s)}" cy="${f(ly + 5 * s)}" r="${f(11 * s)}" fill="#fff4d0"/>`)
  }
  const pb = top + 400 * s, p0 = top + h, lw = 9 * s, lb = 16 * s
  let brace = ''
  for (let y = p0 + 10; y < pb - 20; y += 26 * s) {
    const k0 = (y - p0) / (pb - p0), k1 = (y + 26 * s - p0) / (pb - p0), a0 = lw + (lb - lw) * k0, a1 = lw + (lb - lw) * k1
    brace += `M${f(x - a0)} ${f(y)}L${f(x + a1)} ${f(y + 26 * s)}M${f(x + a0)} ${f(y)}L${f(x - a1)} ${f(y + 26 * s)}`
  }
  return `<circle cx="${x}" cy="${f(top + h / 2)}" r="${f(260 * s)}" fill="url(#bloom)"/>
  <path d="M${f(x - lw)} ${f(p0)}L${f(x - lb)} ${f(pb)}M${f(x + lw)} ${f(p0)}L${f(x + lb)} ${f(pb)}" stroke="#0c1222" stroke-width="${f(4 * s)}"/>
  <path d="${brace}" stroke="#0c1222" stroke-width="${f(1.6 * s)}" fill="none"/>
  <rect x="${f(x - w / 2 - 4 * s)}" y="${f(top - 4 * s)}" width="${f(w + 8 * s)}" height="${f(h + 8 * s)}" rx="5" fill="#0b1120"/>
  <g filter="url(#glow)" opacity=".75">${halos.join('')}</g>${lamps.join('')}`
}
// a light beam from a tower down onto the field: a cone fading toward the snow, and flakes lit inside it
function inPoly(px, py, poly) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}
function beam([x, top, s], gx, gy, gw, id, seed) {
  const y0 = top + 56 * s, hw = 60 * s
  const poly = [[x - hw, y0], [x + hw, y0], [gx + gw, gy], [gx - gw, gy]]
  const r = rng(seed), fl = []
  const minX = Math.min(x - hw, gx - gw), maxX = Math.max(x + hw, gx + gw)
  for (let i = 0; i < 300 * s; i++) {
    const px = minX + r() * (maxX - minX), py = y0 + r() * (gy - y0)
    if (!inPoly(px, py, poly)) continue
    const k = 1 - (py - y0) / (gy - y0), sz = 0.8 + r() * 1.6
    fl.push(`<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(sz)}" ry="${f(sz * 1.5)}" fill="#fff" opacity="${(0.2 + k * 0.5 * r()).toFixed(2)}"/>`)
  }
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y0}" x2="${gx}" y2="${gy}"><stop offset="0" stop-color="#eaf2ff" stop-opacity="${(0.42 * s).toFixed(2)}"/><stop offset=".6" stop-color="#dce8ff" stop-opacity="${(0.16 * s).toFixed(2)}"/><stop offset="1" stop-color="#dce8ff" stop-opacity="0"/></linearGradient>
  <path d="M${poly.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}Z" fill="url(#${id})" filter="url(#beamBlur)"/>${fl.join('')}`
}

// ── the field, seen from behind the end zone: a ground plane with its horizon behind the far wall ──
// a point X yards across and z yards out lands at (CX + X*F/z, YH + K/z)
const YH = 430, K = 4680, F = 585
const px = (X, z) => CX + (X * F) / z, py = z => YH + K / z
const quad = (X0, X1, z0, z1) => `M${f(px(X0, z0))} ${f(py(z0))}L${f(px(X1, z0))} ${f(py(z0))}L${f(px(X1, z1))} ${f(py(z1))}L${f(px(X0, z1))} ${f(py(z1))}Z`
function fieldLines() {
  const d = []
  const LW = 0.14 // a painted line, in yards (a touch wide, so the far ones still read)
  for (let z = 10; z <= 62; z++) {
    if (z % 5 === 0) d.push(quad(-26.6, 26.6, z - LW, z + LW)) // the yard lines, sideline to sideline
    else for (const sx of [-1, 1]) {
      d.push(quad(sx * 2.7, sx * 3.5, z - LW, z + LW)) // the hash marks
      d.push(quad(sx * 25.4, sx * 26.2, z - LW, z + LW)) // the short marks in from the sidelines
    }
  }
  for (const sx of [-1, 1]) d.push(quad(sx * 26.6, sx * 28.6, 7, 64)) // the sideline borders
  return d.join('')
}
// two plough tracks curving in from the near left
function tracks() {
  const out = []
  for (const off of [-0.9, 0.9]) {
    let a = '', b = ''
    for (let z = 6.5; z <= 46; z += 0.5) {
      const X = -15 + 0.18 * (z - 6.5) + 3.2 * Math.sin((z - 6.5) / 14) + off
      a += `${a ? 'L' : 'M'}${f(px(X - 0.28, z))} ${f(py(z))}`
      b = `L${f(px(X + 0.28, z))} ${f(py(z))}` + b
    }
    out.push(`<path d="${a}${b}Z"/>`)
  }
  return `<g fill="#7186ad" opacity=".35" filter="url(#haze)">${out.join('')}</g>`
}
// snow banked against the wall (a lumpy crest, lit on top, shaded below) and drifts in the near corners
function wallDrift() {
  const r = rng(31)
  let top = '', bot = ''
  for (let x = -20; x <= W + 20; x += 18) top += `${top ? 'L' : 'M'}${x} ${f(wall(x) - 3 - r() * 7)}`
  for (let x = W + 20; x >= -20; x -= 18) bot += `L${x} ${f(wall(x) + 10 + r() * 4)}`
  return `<path d="${top}${bot}Z" fill="url(#driftWall)" filter="url(#haze)"/>`
}
function cornerDrift(side) {
  const m = side < 0 ? x => x : x => W - x
  const crest = `M${f(m(-20))} 742C${f(m(130))} 716 ${f(m(270))} 740 ${f(m(370))} 806S${f(m(480))} 900 ${f(m(520))} 930`
  return `<path d="${crest}L${f(m(-20))} 930Z" fill="url(#driftNear)" filter="url(#haze)"/>
  <path d="${crest}" stroke="#f6f9ff" stroke-width="4" fill="none" opacity=".55" filter="url(#haze)"/>`
}

// ── the tree at midfield ──
const TX = CX, TTOP = 150, TBASE = 664
function tree() {
  const tiers = 6, parts = []
  const halfAt = y => 24 + ((y - TTOP) / (TBASE - TTOP)) * 232
  for (let i = 0; i < tiers; i++) {
    const t0 = TTOP + 18 + i * ((TBASE - TTOP - 70) / tiers) * 0.98, t1 = t0 + (TBASE - TTOP) / tiers + 40
    const w = halfAt(t1), top = i === 0 ? TTOP + 10 : t0, n = 5 + i
    let hem = '', caps = ''
    for (let k = 0; k <= n; k++) {
      const x = TX + w - (2 * w * k) / n
      hem += `${k ? 'Q' + f(x + w / n) + ' ' + f(t1 + 16) + ' ' : 'L'}${f(x)} ${f(t1)}`
      if (k < n) caps += `<path d="M${f(x - w / n * 0.15)} ${f(t1 + 6)}Q${f(x - w / n)} ${f(t1 + 13)} ${f(x - w / n * 1.85)} ${f(t1 + 6)}" stroke="#eef4ff" stroke-width="2.6" fill="none" opacity=".6"/>`
    }
    const side = `M${TX} ${f(top)}C${f(TX + w * 0.4)} ${f(top + (t1 - top) * 0.45)} ${f(TX + w * 0.8)} ${f(t1 - 22)} ${f(TX + w)} ${f(t1)}`
    const body = `${side}${hem}C${f(TX - w * 0.8)} ${f(t1 - 22)} ${f(TX - w * 0.4)} ${f(top + (t1 - top) * 0.45)} ${TX} ${f(top)}Z`
    const g = []
    // its shadow on the tier below, then the tier, the shade on its left, the cold rim light on both edges
    g.push(`<path d="${body}" transform="translate(0 12)" fill="#061a10" opacity=".5" filter="url(#haze)"/>`)
    g.push(`<path d="${body}" fill="url(#pine)"/>`)
    g.push(`<path d="M${TX} ${f(top)}C${f(TX - w * 0.4)} ${f(top + (t1 - top) * 0.45)} ${f(TX - w * 0.8)} ${f(t1 - 22)} ${f(TX - w)} ${f(t1)}L${f(TX - w * 0.55)} ${f(t1 + 4)}C${f(TX - w * 0.4)} ${f(t1 - 30)} ${f(TX - w * 0.2)} ${f(top + (t1 - top) * 0.5)} ${TX} ${f(top)}Z" fill="#0b3020" opacity=".55"/>`)
    g.push(`<path d="${side}M${TX} ${f(top)}C${f(TX - w * 0.4)} ${f(top + (t1 - top) * 0.45)} ${f(TX - w * 0.8)} ${f(t1 - 22)} ${f(TX - w)} ${f(t1)}" stroke="#cfe2ff" stroke-width="2.4" fill="none" opacity=".45"/>`)
    g.push(caps)
    // a gold garland swag, lights and ornaments
    const gy = t0 + (t1 - t0) * 0.62, gw = halfAt(gy) * 0.86
    g.push(`<path d="M${f(TX - gw)} ${f(gy - 10)}Q${TX} ${f(gy + 26)} ${f(TX + gw)} ${f(gy - 14)}" stroke="#b8902c" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${f(TX - gw)} ${f(gy - 11)}Q${TX} ${f(gy + 25)} ${f(TX + gw)} ${f(gy - 15)}" stroke="#f6d66a" stroke-width="2.6" fill="none" stroke-linecap="round"/>`)
    const on = [], glow = [], balls = []
    for (let k = 0; k < 4 + i * 2; k++) {
      const y = t0 + 20 + R() * (t1 - t0 - 18), hw = halfAt(y) * 0.86, x = TX + (R() * 2 - 1) * hw, c = pick(['#ffd166', '#fff3d6', '#ff6b6b', '#7cc4ff'])
      on.push(`<circle cx="${f(x)}" cy="${f(y)}" r="4.4" fill="${c}"/>`)
      glow.push(`<circle cx="${f(x)}" cy="${f(y)}" r="15" fill="${c}"/>`)
    }
    for (let k = 0; k < 2 + i; k++) {
      const y = t0 + 30 + R() * (t1 - t0 - 26), hw = halfAt(y) * 0.78, x = TX + (R() * 2 - 1) * hw, r = 9 + R() * 4
      const c = pick(['#d42a3c', '#d42a3c', '#f2c94c', '#c9d6e8', '#2f6fd6'])
      balls.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"/><path d="M${f(x - r * 0.2)} ${f(y + r * 0.95)}A${f(r)} ${f(r)} 0 0 0 ${f(x + r * 0.95)} ${f(y - r * 0.2)}A${f(r * 1.2)} ${f(r * 1.2)} 0 0 1 ${f(x - r * 0.2)} ${f(y + r * 0.95)}Z" fill="#000" opacity=".22"/><circle cx="${f(x - r * 0.35)}" cy="${f(y - r * 0.35)}" r="${f(r * 0.28)}" fill="#fff" opacity=".7"/><rect x="${f(x - 2.4)}" y="${f(y - r - 3)}" width="4.8" height="4" fill="#c9a43c"/>`)
    }
    g.push(`<g filter="url(#glow)" opacity=".75">${glow.join('')}</g>${on.join('')}${balls.join('')}`)
    parts.push(g.join(''))
  }
  // the trunk and the skirt (snow on its edge)
  const trunk = `<rect x="${TX - 26}" y="${TBASE - 10}" width="52" height="46" fill="#3e2414"/><rect x="${TX - 26}" y="${TBASE - 10}" width="18" height="46" fill="#2a170c"/>
  <ellipse cx="${TX}" cy="${TBASE + 40}" rx="196" ry="26" fill="#7d1020"/><ellipse cx="${TX}" cy="${TBASE + 35}" rx="184" ry="20" fill="#c42436"/><ellipse cx="${TX}" cy="${TBASE + 33}" rx="150" ry="13" fill="#d8394a" opacity=".6"/>
  <path d="M${TX - 184} ${TBASE + 37}Q${TX} ${TBASE + 66} ${TX + 184} ${TBASE + 37}" stroke="#f4efe6" stroke-width="5" fill="none"/>`
  // the star
  const star = (() => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 16 : 38; d += `${i ? 'L' : 'M'}${f(TX + Math.cos(a) * r)} ${f(TTOP + Math.sin(a) * r)}` } return d + 'Z' })()
  const half = (() => { let d = `M${TX} ${TTOP}`; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 16 : 38; if (i <= 5) d += `L${f(TX + Math.cos(a) * r)} ${f(TTOP + Math.sin(a) * r)}` } return d + 'Z' })()
  return `<circle cx="${TX}" cy="${TTOP}" r="150" fill="url(#bloomWarm)"/>
  ${trunk}${parts.reverse().join('')}
  <path d="${star}" fill="#ffd84d" stroke="#fff4c2" stroke-width="3" stroke-linejoin="round"/><path d="${half}" fill="#f2b81f" opacity=".7"/><circle cx="${TX}" cy="${TTOP}" r="7" fill="#fffbe6"/>`
}
// presents round the foot of the tree: boxes with a top and a side, ribbon, bows, a dusting of snow
function presents() {
  const list = [[455, 684, 50, 38, '#f2c94c', '#1f7a4a'], [505, 650, 74, 58, '#2f6fd6', '#f2c94c'], [580, 668, 56, 44, '#f4efe6', '#d42a3c'], [842, 656, 68, 52, '#1f7a4a', '#f4efe6'], [906, 672, 50, 40, '#d42a3c', '#f2c94c'], [958, 690, 44, 34, '#2f6fd6', '#f4efe6']]
  return list.map(([x, y, w, h, box, rib]) => {
    const d = Math.round(h * 0.22) // the top's depth
    return `<ellipse cx="${x + w / 2 + 6}" cy="${y + h + 2}" rx="${w * 0.62}" ry="7" fill="#0b1530" opacity=".35" filter="url(#haze)"/>
    <path d="M${x} ${y}L${x + d} ${y - d}H${x + w + d}L${x + w} ${y}Z" fill="${box}"/><path d="M${x} ${y}L${x + d} ${y - d}H${x + w + d}L${x + w} ${y}Z" fill="#fff" opacity=".22"/>
    <path d="M${x + w} ${y}L${x + w + d} ${y - d}V${y + h - d}L${x + w} ${y + h}Z" fill="${box}"/><path d="M${x + w} ${y}L${x + w + d} ${y - d}V${y + h - d}L${x + w} ${y + h}Z" fill="#000" opacity=".3"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${box}"/>
    <rect x="${x + w / 2 - 5}" y="${y}" width="10" height="${h}" fill="${rib}"/><rect x="${x}" y="${y + h * 0.42}" width="${w}" height="9" fill="${rib}"/>
    <path d="M${x + w / 2 - 5 + d / 2} ${y - d / 2}h10" stroke="${rib}" stroke-width="5"/>
    <path d="M${x + w / 2 + d / 2} ${y - d / 2}c-14-16-26-6-14 2zM${x + w / 2 + d / 2} ${y - d / 2}c14-16 26-6 14 2z" fill="${rib}"/>
    <path d="M${x + 3} ${y - 1}Q${x + w * 0.3} ${y - d * 0.6} ${x + w * 0.45} ${y - 2}T${x + w - 2} ${y - 2}" stroke="#f4f8ff" stroke-width="3.4" fill="none" opacity=".85"/>
    <rect x="${x}" y="${y + h - h * 0.16}" width="${w}" height="${h * 0.16}" fill="#000" opacity=".16"/>`
  }).join('')
}
// snowflakes at three depths: fine and far, sharp in the middle, big and soft near the lens (mostly to the sides)
function flakes(n, seed, rMin, rMax, op, yMax = H) {
  const r = rng(seed), out = []
  for (let i = 0; i < n; i++) { const s = rMin + r() * (rMax - rMin); out.push(`<circle cx="${f(r() * W)}" cy="${f(r() * yMax)}" r="${f(s)}" fill="#fff" opacity="${(op[0] + r() * (op[1] - op[0])).toFixed(2)}"/>`) }
  return out.join('')
}
function bokeh(n, seed) {
  const r = rng(seed), out = []
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, x = CX + side * (260 + r() * 470), y = 40 + r() * 820, s = 8 + r() * 16
    out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}" fill="#f2f6ff" opacity="${(0.12 + r() * 0.2).toFixed(2)}"/>`)
  }
  return out.join('')
}

const lo = lights(x => loBot(x) + 4, 12, 132, 11, 4)
const pools = lo.at.map(([x, y, c]) => `<ellipse cx="${f(x)}" cy="${f(wall(x) + 14)}" rx="26" ry="7" fill="${c}"/>`).join('')
const wallGlow = lo.at.map(([x, y, c]) => `<ellipse cx="${f(x)}" cy="${f(y + 12)}" rx="10" ry="14" fill="${c}"/>`).join('')
const suites = (() => { const out = []; for (let x = 8; x < W; x += 22) { const y0 = upBot(x) + 3, y1 = loTop(x) - 4; if (y1 - y0 > 4) out.push(`<rect x="${x}" y="${f(y0)}" width="13" height="${f(Math.min(7, y1 - y0))}" fill="${x % 3 ? '#ffd9a0' : '#f6b860'}" opacity=".55"/>`) } return out.join('') })()

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060d24"/><stop offset=".25" stop-color="#0d1c42"/><stop offset=".6" stop-color="#1d3567"/><stop offset="1" stop-color="#2c4a82"/></linearGradient>
  <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8198c2"/><stop offset=".22" stop-color="#a6b9db"/><stop offset=".6" stop-color="#b8c8e5"/><stop offset="1" stop-color="#97abd0"/></linearGradient>
  <linearGradient id="driftWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef4ff"/><stop offset=".5" stop-color="#c3d1ea"/><stop offset="1" stop-color="#8ea4cb" stop-opacity="0"/></linearGradient>
  <linearGradient id="driftNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4ecfa"/><stop offset=".3" stop-color="#b6c7e5"/><stop offset="1" stop-color="#8399c2"/></linearGradient>
  <linearGradient id="wallG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16503a"/><stop offset="1" stop-color="#0c3324"/></linearGradient>
  <linearGradient id="pine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#124a2b"/><stop offset=".55" stop-color="#1b673b"/><stop offset="1" stop-color="#247c47"/></linearGradient>
  <radialGradient id="bloom"><stop offset="0" stop-color="#fff6d8" stop-opacity=".6"/><stop offset=".3" stop-color="#cfe0ff" stop-opacity=".18"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="bloomWarm"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".75"/><stop offset=".4" stop-color="#ffe9a8" stop-opacity=".2"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
  <radialGradient id="warm"><stop offset="0" stop-color="#ffc766" stop-opacity=".6"/><stop offset=".45" stop-color="#ff9a45" stop-opacity=".22"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient>
  <radialGradient id="landing"><stop offset="0" stop-color="#f4f8ff" stop-opacity=".7"/><stop offset=".5" stop-color="#e6eefc" stop-opacity=".25"/><stop offset="1" stop-color="#f4f8ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="vig" cx=".5" cy=".46" r=".78"><stop offset=".55" stop-color="#020617" stop-opacity="0"/><stop offset="1" stop-color="#020617" stop-opacity=".62"/></radialGradient>
  <linearGradient id="shadowG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22345c" stop-opacity=".5"/><stop offset="1" stop-color="#22345c" stop-opacity="0"/></linearGradient>
  <clipPath id="fieldClip"><path d="M0 ${f(wall(0))}${Array.from({ length: 61 }, (_, i) => `L${i * 24} ${f(wall(i * 24))}`).join('')}V${H}H0Z"/></clipPath>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="haze" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2"/></filter>
  <filter id="far" x="-2%" y="-10%" width="104%" height="120%"><feGaussianBlur stdDeviation="1.5"/></filter>
  <filter id="mid" x="-2%" y="-10%" width="104%" height="120%"><feGaussianBlur stdDeviation=".9"/></filter>
  <filter id="beamBlur" x="-20%" y="-10%" width="140%" height="120%"><feGaussianBlur stdDeviation="12"/></filter>
  <filter id="bokehBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="clouds" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".004 .012" numOctaves="3" seed="8"/><feColorMatrix type="matrix" values="0 0 0 0 .75  0 0 0 0 .82  0 0 0 0 1  0 0 0 .55 -.18"/></filter>
  <filter id="thin" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".018 .06" numOctaves="3" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.2 0 0 0 -1.05" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
  <filter id="turf" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".007 .03" numOctaves="3" seed="12"/><feColorMatrix type="matrix" values="0 0 0 0 .2  0 0 0 0 .3  0 0 0 0 .36  2.4 0 0 0 -1.25"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.2 -1.55"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect width="${W}" height="330" fill="#fff" filter="url(#clouds)" opacity=".35"/>
${flakes(80, 5, 0.6, 1.3, [0.2, 0.5], 520)}
${towers.map(tower).join('')}
<g filter="url(#far)">
  ${band(upTop, upBot, '#22345a')}${crowd(upTop, upBot, 13, 3)}
</g>
${phones(upTop, upBot, 46, 13)}
${band(upBot, loTop, '#0a1122')}${suites}
<path d="M0 ${f(upBot(0))}${Array.from({ length: 61 }, (_, i) => `L${i * 24} ${f(upBot(i * 24))}`).join('')}" stroke="#3d5688" stroke-width="1.5" fill="none"/>
<g filter="url(#mid)">
  ${band(loTop, loBot, '#26395f')}${crowd(loTop, loBot, 12, 9)}
</g>
${phones(loTop, loBot, 40, 17)}
${band(loBot, wall, 'url(#wallG)')}
<path d="M0 ${f(loBot(0))}${Array.from({ length: 61 }, (_, i) => `L${i * 24} ${f(loBot(i * 24))}`).join('')}" stroke="#e8f0fb" stroke-width="3" fill="none" opacity=".7"/>
<g filter="url(#soft)" opacity=".35">${wallGlow}</g>
${lights(upBot, 16, 150, 4).svg}
${lights(x => loTop(x) - 2, 10, 120, 7, 3.6).svg}
${lo.svg}
<g clip-path="url(#fieldClip)">
  <rect y="490" width="${W}" height="${H - 490}" fill="url(#snow)"/>
  <rect y="490" width="${W}" height="${H - 490}" fill="#fff" filter="url(#turf)" opacity=".55"/>
  <g filter="url(#thin)"><path d="${fieldLines()}" fill="#f6f9ff" opacity=".8"/></g>
  ${tracks()}
  <ellipse cx="560" cy="612" rx="360" ry="84" fill="url(#landing)"/><ellipse cx="880" cy="612" rx="360" ry="84" fill="url(#landing)"/><ellipse cx="380" cy="575" rx="220" ry="45" fill="url(#landing)" opacity=".6"/><ellipse cx="1060" cy="575" rx="220" ry="45" fill="url(#landing)" opacity=".6"/>
  <g filter="url(#soft)" opacity=".5">${pools}</g>
  ${wallDrift()}
  <rect y="490" width="${W}" height="${H - 490}" fill="#fff" filter="url(#grain)" opacity=".35"/>
</g>
<path d="M${TX - 70} ${TBASE + 40}L${TX + 40} ${TBASE + 40}L${TX + 330} ${H}H${TX + 120}Z" fill="url(#shadowG)" filter="url(#beamBlur)"/>
<path d="M${TX + 70} ${TBASE + 40}L${TX - 40} ${TBASE + 40}L${TX - 330} ${H}H${TX - 120}Z" fill="url(#shadowG)" filter="url(#beamBlur)"/>
<ellipse cx="${TX}" cy="${TBASE + 40}" rx="420" ry="110" fill="url(#warm)"/>
${beam(towers[0], 610, 640, 300, 'b0', 41)}${beam(towers[1], 830, 640, 300, 'b1', 43)}${beam(towers[2], 380, 600, 200, 'b2', 47)}${beam(towers[3], 1060, 600, 200, 'b3', 53)}
${tree()}
${presents()}
${cornerDrift(-1)}${cornerDrift(1)}
${flakes(70, 21, 1.6, 3.2, [0.45, 0.85])}
<g filter="url(#bokehBlur)">${bokeh(16, 77)}</g>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`

const out = path.join(OUT, 'xmas.webp')
await sharp(Buffer.from(svg)).webp({ quality: 78, effort: 6 }).toFile(out)
console.log(out, fs.statSync(out).size)
if (process.argv.includes('--png')) await sharp(Buffer.from(svg)).png().toFile(process.argv[process.argv.indexOf('--png') + 1])
