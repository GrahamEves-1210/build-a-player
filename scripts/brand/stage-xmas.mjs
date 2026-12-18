// The Christmas Night build stage (cosmetics stg-xmas, the Exclusive Christmas Bundle: lib/xmasBundle.js;
// components/app/StageBackdrop.jsx): a stadium on a snowy night. The bowl's two decks with strings of lights along
// their facades, the light towers lit, a big tree at midfield (behind the figure: its star clears the helmet, its lit
// branches the shoulders), presents under it, the field under snow, a warm glow round the tree. Our own drawing, no
// marks, no words. Seeded, so a re-run gives the same picture. Drawn for a cover crop: everything that matters sits
// inside the middle 47% (a phone's stage) and reads in the middle 62% (a computer's).
//   node scripts/brand/stage-xmas.mjs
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
const pick = a => a[Math.floor(R() * a.length)]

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
// the crowd: rows of small heads, muted, a few in holiday red and green, thinner toward the top
function crowd(top, bot, n, seed) {
  const r = rng(seed), out = []
  const tones = ['#22304f', '#283a5e', '#1f2b47', '#2e3f66', '#3a2c48', '#24403f', '#3a3640', '#323f62']
  for (let i = 0; i < n; i++) {
    const x = r() * W, t = top(x), b = bot(x), y = t + 6 + r() * (b - t - 10)
    const s = 2.2 + ((y - t) / (b - t)) * 1.8
    out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}" fill="${tones[Math.floor(r() * tones.length)]}"/>`)
  }
  return out.join('')
}
// a string of lights hung in swags under a deck's edge
function lights(y, sag, span, seed, size = 4.2) {
  const r = rng(seed), wire = [], bulbs = [], glow = []
  const cols = ['#ff4d5e', '#ffd166', '#5be38a', '#7cc4ff', '#fff3d6', '#ff9f43']
  for (let x0 = -span / 2 + (seed % 3) * 17; x0 < W + span; x0 += span) {
    const pts = []
    for (let i = 0; i <= 12; i++) { const t = i / 12, x = x0 + t * span; pts.push([x, y(x) + Math.sin(Math.PI * t) * sag]) }
    wire.push(`M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}`)
    for (let i = 1; i < 12; i++) {
      const [x, yy] = pts[i], c = cols[Math.floor(r() * cols.length)]
      bulbs.push(`<circle cx="${f(x)}" cy="${f(yy + size * 0.9)}" r="${size}" fill="${c}"/>`)
      glow.push(`<circle cx="${f(x)}" cy="${f(yy + size * 0.9)}" r="${size * 3.4}" fill="${c}"/>`)
    }
  }
  return `<g filter="url(#glow)" opacity=".55">${glow.join('')}</g><path d="${wire.join('')}" fill="none" stroke="#141a26" stroke-width="1.6"/>${bulbs.join('')}`
}
// a light tower: the post, the bank of lamps, the bloom
function tower(x, top, s = 1) {
  const w = 130 * s, h = 54 * s, lamps = []
  for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) lamps.push(`<rect x="${f(x - w / 2 + 8 * s + c * 17 * s)}" y="${f(top + 7 * s + r * 15 * s)}" width="${f(12 * s)}" height="${f(10 * s)}" rx="2" fill="#fffbe8"/>`)
  return `<circle cx="${x}" cy="${f(top + h / 2)}" r="${f(230 * s)}" fill="url(#bloom)"/>
  <path d="M${f(x - 7 * s)} ${f(top + h)}L${f(x - 13 * s)} ${f(top + 330 * s)}H${f(x + 13 * s)}L${f(x + 7 * s)} ${f(top + h)}Z" fill="#0e1527"/>
  <rect x="${f(x - w / 2)}" y="${f(top)}" width="${f(w)}" height="${f(h)}" rx="4" fill="#111a2e"/>
  ${lamps.join('')}`
}

// ── the tree at midfield ──
const TX = CX, TTOP = 168, TBASE = 668
function tree() {
  const tiers = 6, out = [], lightsOn = [], glowOn = [], balls = []
  const halfAt = y => 26 + ((y - TTOP) / (TBASE - TTOP)) * 236
  for (let i = 0; i < tiers; i++) {
    const t0 = TTOP + 18 + i * ((TBASE - TTOP - 70) / tiers) * 0.98, t1 = t0 + (TBASE - TTOP) / tiers + 40
    const w = halfAt(t1), top = i === 0 ? TTOP + 10 : t0
    // a tier: a skirt of branches with a scalloped hem
    let hem = ''
    const n = 5 + i
    for (let k = 0; k <= n; k++) { const x = TX + w - (2 * w * k) / n; hem += `${k ? 'Q' + f(x + w / n) + ' ' + f(t1 + 16) + ' ' : 'L'}${f(x)} ${f(t1)}` }
    out.push(`<path d="M${TX} ${f(top)}C${f(TX + w * 0.4)} ${f(top + (t1 - top) * 0.45)} ${f(TX + w * 0.8)} ${f(t1 - 22)} ${f(TX + w)} ${f(t1)}${hem}C${f(TX - w * 0.8)} ${f(t1 - 22)} ${f(TX - w * 0.4)} ${f(top + (t1 - top) * 0.45)} ${TX} ${f(top)}Z" fill="url(#pine)"/>`)
    out.push(`<path d="M${TX} ${f(top)}C${f(TX - w * 0.4)} ${f(top + (t1 - top) * 0.45)} ${f(TX - w * 0.8)} ${f(t1 - 22)} ${f(TX - w)} ${f(t1)}L${f(TX - w * 0.55)} ${f(t1 + 4)}C${f(TX - w * 0.4)} ${f(t1 - 30)} ${f(TX - w * 0.2)} ${f(top + (t1 - top) * 0.5)} ${TX} ${f(top)}Z" fill="#0f3a27" opacity=".55"/>`)
    // a gold garland swag across the tier
    const gy = t0 + (t1 - t0) * 0.62, gw = halfAt(gy) * 0.86
    out.push(`<path d="M${f(TX - gw)} ${f(gy - 10)}Q${TX} ${f(gy + 26)} ${f(TX + gw)} ${f(gy - 14)}" stroke="#f2c94c" stroke-width="5" fill="none" stroke-linecap="round"/>`)
    // lights and ornaments on it
    const m = 4 + i * 2
    for (let k = 0; k < m; k++) {
      const y = t0 + 20 + R() * (t1 - t0 - 18), hw = halfAt(y) * 0.86, x = TX + (R() * 2 - 1) * hw
      const c = pick(['#ffd166', '#fff3d6', '#ff6b6b', '#7cc4ff'])
      lightsOn.push(`<circle cx="${f(x)}" cy="${f(y)}" r="4.6" fill="${c}"/>`)
      glowOn.push(`<circle cx="${f(x)}" cy="${f(y)}" r="15" fill="${c}"/>`)
    }
    for (let k = 0; k < 2 + i; k++) {
      const y = t0 + 30 + R() * (t1 - t0 - 26), hw = halfAt(y) * 0.78, x = TX + (R() * 2 - 1) * hw, r = 9 + R() * 4
      const c = pick(['#d42a3c', '#d42a3c', '#f2c94c', '#c9d6e8', '#2f6fd6'])
      balls.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"/><circle cx="${f(x - r * 0.35)}" cy="${f(y - r * 0.35)}" r="${f(r * 0.3)}" fill="#fff" opacity=".6"/>`)
    }
  }
  // the trunk and the skirt
  const trunk = `<rect x="${TX - 26}" y="${TBASE - 10}" width="52" height="46" fill="#4a2c18"/><ellipse cx="${TX}" cy="${TBASE + 36}" rx="190" ry="24" fill="#a3172b"/><ellipse cx="${TX}" cy="${TBASE + 33}" rx="176" ry="18" fill="#c42436"/>`
  // the star
  const star = (() => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 15 : 36; d += `${i ? 'L' : 'M'}${f(TX + Math.cos(a) * r)} ${f(TTOP + Math.sin(a) * r)}` } return d + 'Z' })()
  return `<circle cx="${TX}" cy="${TTOP}" r="120" fill="url(#bloomWarm)"/>${trunk}${out.join('')}<g filter="url(#glow)" opacity=".7">${glowOn.join('')}</g>${lightsOn.join('')}${balls.join('')}
  <path d="${star}" fill="#ffd84d" stroke="#fff4c2" stroke-width="3" stroke-linejoin="round"/>`
}
// presents round the foot of the tree
function presents() {
  const list = [[505, 652, 74, 58, '#2f6fd6', '#f2c94c'], [578, 670, 56, 44, '#f4efe6', '#d42a3c'], [842, 660, 68, 52, '#1f7a4a', '#f4efe6'], [906, 676, 50, 40, '#d42a3c', '#f2c94c'], [455, 690, 48, 36, '#f2c94c', '#1f7a4a'], [960, 694, 44, 34, '#2f6fd6', '#f4efe6']]
  return list.map(([x, y, w, h, box, rib]) => `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${box}"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h * 0.22}" fill="#000" opacity=".12"/>
    <rect x="${x + w / 2 - 5}" y="${y}" width="10" height="${h}" fill="${rib}"/>
    <rect x="${x}" y="${y + h * 0.42}" width="${w}" height="9" fill="${rib}"/>
    <path d="M${x + w / 2} ${y}c-14-16-26-6-14 2zM${x + w / 2} ${y}c14-16 26-6 14 2z" fill="${rib}"/>`).join('')
}
// the snow: faint drifts and a few flakes in the air (the live snowfall is a CSS layer over this)
function flakes(n, seed) {
  const r = rng(seed), out = []
  for (let i = 0; i < n; i++) { const s = 1.2 + r() * 2.6; out.push(`<circle cx="${f(r() * W)}" cy="${f(r() * H * 0.9)}" r="${f(s)}" fill="#fff" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`) }
  return out.join('')
}
// the field: snow over it, the lines barely through, in the bowl's perspective
function field() {
  const lines = []
  for (let k = -6; k <= 6; k++) { const xb = CX + k * 210, xt = CX + k * 92; lines.push(`<path d="M${xt} 512L${xb} ${H}" stroke="#ffffff" stroke-width="${k === 0 ? 5 : 3}" opacity=".22"/>`) }
  const drifts = []
  const r = rng(77)
  for (let i = 0; i < 16; i++) drifts.push(`<ellipse cx="${f(r() * W)}" cy="${f(560 + r() * 330)}" rx="${f(90 + r() * 180)}" ry="${f(10 + r() * 20)}" fill="#ffffff" opacity="${(0.25 + r() * 0.3).toFixed(2)}"/>`)
  return `<rect y="500" width="${W}" height="${H - 500}" fill="url(#snow)"/>${lines.join('')}<g filter="url(#soft)">${drifts.join('')}</g>`
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1534"/><stop offset=".55" stop-color="#1a3468"/><stop offset="1" stop-color="#2a4a86"/></linearGradient>
  <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7f95bd"/><stop offset=".3" stop-color="#a9bcdb"/><stop offset="1" stop-color="#c3d2e9"/></linearGradient>
  <linearGradient id="pine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#14512f"/><stop offset=".55" stop-color="#1d6b3e"/><stop offset="1" stop-color="#258049"/></linearGradient>
  <radialGradient id="bloom"><stop offset="0" stop-color="#fff6d8" stop-opacity=".55"/><stop offset=".35" stop-color="#cfe0ff" stop-opacity=".16"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="bloomWarm"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".7"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
  <radialGradient id="warm" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#ffb84d" stop-opacity=".42"/><stop offset=".6" stop-color="#ff8a3d" stop-opacity=".1"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient>
  <radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#030712" stop-opacity=".7"/></radialGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="haze"><feGaussianBlur stdDeviation="2"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
${flakes(70, 5)}
${tower(250, 40, 1.05)}${tower(1190, 40, 1.05)}${tower(40, 120, 0.8)}${tower(1400, 120, 0.8)}
<g filter="url(#haze)">
  ${band(upTop, upBot, '#1a2846')}${crowd(upTop, upBot, 2600, 3)}
  ${band(upBot, loTop, '#0f1a30')}
  ${band(loTop, loBot, '#1e2e50')}${crowd(loTop, loBot, 3000, 9)}
  ${band(loBot, wall, '#123d2a')}
</g>
${lights(upBot, 16, 150, 4)}
${lights(x => loTop(x) - 2, 10, 120, 7, 3.6)}
${lights(x => loBot(x) + 4, 12, 132, 11, 4)}
${field()}
<ellipse cx="${CX}" cy="560" rx="560" ry="360" fill="url(#warm)"/>
${tree()}
${presents()}
<g filter="url(#haze)">${flakes(50, 21)}</g>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`

const out = path.join(OUT, 'xmas.webp')
await sharp(Buffer.from(svg)).webp({ quality: 76, effort: 6 }).toFile(out)
console.log(out, fs.statSync(out).size)
if (process.argv.includes('--png')) await sharp(Buffer.from(svg)).png().toFile(process.argv[process.argv.indexOf('--png') + 1])
