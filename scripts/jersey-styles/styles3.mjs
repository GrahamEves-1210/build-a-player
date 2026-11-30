// Shoots the three-style jersey sheet: the current icon vs lib/jerseyStyles.js's DIE-CUT, PRO CUT and FOLDED.
//   node scripts/jersey-styles/styles3.mjs [outBase] [teams]   (dev server: VITE_CLEAN=1 npx vite --mode app --port 5214)
// Writes <outBase>.png: per team a row, per style its slot card (as in the app, 2x) and the jersey at 300px.
import { createRequire } from 'node:module'
import { launch, sleep } from '../rail-audit/cdp.mjs'

const require = createRequire(import.meta.url)
const sharp = require('sharp')
const out = process.argv[2] || `${process.env.HOME}/Desktop/BAP-Jersey-Styles-3`
const teamsArg = process.argv[3] || ''
const PORT = process.env.PORT || 5214
const STYLES = ['current', 'sticker', 'pro', 'folded']
const LABEL = { current: ['CURRENT', 'AS IN THE APP NOW'], sticker: ['1 · DIE-CUT', 'STICKER · WHITE BORDER'], pro: ['2 · PRO CUT', 'INK LINE · YOKE · CUFFS'], folded: ['3 · FOLDED', 'STORE FOLD · RIBBED COLLAR'] }

const b = await launch({ width: 2400, height: 1000, mobile: false, dpr: 2 })
const shots = {}
let ids = []
try {
  await b.goto(`http://localhost:${PORT}/scripts/jersey-styles/styles3.html${teamsArg ? '?teams=' + teamsArg : ''}`)
  await sleep(3500)
  const full = await b.evaluate('document.documentElement.scrollHeight')
  await b.send('Emulation.setDeviceMetricsOverride', { width: 2400, height: full, deviceScaleFactor: 2, mobile: false })
  await sleep(800)
  const cells = await b.evaluate(`[...document.querySelectorAll('.cell')].map(c => { const r = c.getBoundingClientRect(); return { id: c.dataset.id, s: c.dataset.style, k: c.dataset.kind, x: r.x, y: r.y, w: r.width, h: r.height } })`)
  for (const c of cells) {
    shots[`${c.id}|${c.s}|${c.k}`] = await b.screenshot({ x: c.x, y: c.y, width: c.w, height: c.h })
    if (!ids.includes(c.id)) ids.push(c.id)
  }
  if (b.errors.length) console.log('page errors:', b.errors.slice(0, 5))
} finally { await b.close() }

// the sheet
const SW = 264, LW = 300, LAB = 120, HEAD = 130, RH = LW + 30, GAPC = 36
const COLW = Math.max(SW, LW)
const W = LAB + STYLES.length * (COLW + GAPC) + 10
const ROWH = SW * 0.5 + 24 + LW
const H = HEAD + ids.length * (ROWH + 40) + 20
const comps = []
const esc = s => s.replace(/&/g, '&amp;')
const text = (s, x, y, size, w, fill = '#E8EFE9', weight = 700) => comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size + 16}"><text x="${w / 2}" y="${size}" text-anchor="middle" font-family="Bebas Neue, Impact, Arial Narrow, sans-serif" font-weight="${weight}" font-size="${size}" letter-spacing="3" fill="${fill}">${esc(s)}</text></svg>`), left: Math.round(x), top: Math.round(y) })
STYLES.forEach((s, i) => {
  const x = LAB + i * (COLW + GAPC)
  text(LABEL[s][0], x, 24, 44, COLW, i ? '#62E29F' : '#E8EFE9')
  text(LABEL[s][1], x, 80, 20, COLW, '#8E9A94')
})
for (const [r, id] of ids.entries()) {
  const y = HEAD + r * (ROWH + 40)
  const [lg, t] = id.split('-')
  text(t, 0, y + ROWH / 2 - 44, 48, LAB)
  text(lg.toUpperCase(), 0, y + ROWH / 2 + 8, 22, LAB, '#8E9A94')
  for (const [i, s] of STYLES.entries()) {
    const x = LAB + i * (COLW + GAPC)
    const slot = await sharp(shots[`${id}|${s}|slot`]).resize({ width: SW }).png().toBuffer()
    comps.push({ input: slot, left: x + Math.round((COLW - SW) / 2), top: y })
    const big = await sharp(shots[`${id}|${s}|big`]).resize({ width: LW, height: LW, fit: 'contain', background: '#0b0f0e' }).png().toBuffer()
    comps.push({ input: big, left: x + Math.round((COLW - LW) / 2), top: y + Math.round(SW * 0.5) + 24 })
  }
}
await sharp({ create: { width: W, height: H, channels: 4, background: '#0b0f0e' } }).composite(comps).png().toFile(`${out}.png`)
console.log('wrote', `${out}.png`, W + 'x' + H)
