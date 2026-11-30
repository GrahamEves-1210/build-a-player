// Shoots the jersey-icon before/after sheet: the art before the 11-29 colour pass vs now.
//   node scripts/jersey-styles/render.mjs [outBase]     (dev server: VITE_CLEAN=1 npx vite --mode app --port 5213)
// 'before' needs a copy of the old art in scripts/jersey-styles/before/ (not committed): for f in jerseyArt
// jerseyArtClassic kitData teamLooks, `git show 5d442eb6:src/lib/$f.js`, its ./ imports pointed at /src/lib/ (kitData
// and teamLooks kept local), the trial-style lines dropped.
// Writes <outBase>.png and <outBase>/ single images: <league>-<TEAM>-<before|new>-slot.png (the build screen's slot
// card at 2x, the jersey at its 40px), -large.png (400px), all-teams-<before|new>.png, and the app-screen crops if
// <outBase>/app-crop-before.png and app-new.png are there (app.mjs shoots app-new).
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { launch, sleep } from '../rail-audit/cdp.mjs'

const require = createRequire(import.meta.url)
const sharp = require('sharp')
const out = process.argv[2] || `${process.env.HOME}/Desktop/BAP-Jersey-Icons-v2`
const PORT = process.env.PORT || 5213
const TEAMS = ['nfl:KC', 'nfl:CIN', 'nfl:GB', 'nfl:LV', 'nfl:DAL', 'nfl:MIA', 'nfl:PIT', 'nfl:SEA',
  'nba:NYK', 'nba:LAL', 'nba:BOS', 'nba:SAS', 'nba:MIA', 'nba:PHX', 'nba:BKN', 'nba:MIL']
const STYLES = ['old', 'new']
const NAME = { old: 'before', new: 'new' }
mkdirSync(out, { recursive: true })

const b = await launch({ width: 1900, height: 1000, mobile: false, dpr: 2 })
const files = {}
try {
  await b.goto(`http://localhost:${PORT}/scripts/jersey-styles/lab.html?teams=${TEAMS.join(',')}`)
  await sleep(4000)
  const full = await b.evaluate('document.documentElement.scrollHeight')
  await b.send('Emulation.setDeviceMetricsOverride', { width: 1900, height: full, deviceScaleFactor: 2, mobile: false })
  await sleep(800)
  const cells = await b.evaluate(`[...document.querySelectorAll('.cell')].map(c => { const r = c.getBoundingClientRect(); return { id: c.dataset.id, s: c.dataset.style, k: c.dataset.kind, x: r.x, y: r.y, w: r.width, h: r.height } })`)
  for (const c of cells) {
    const f = `${out}/${c.id}-${NAME[c.s]}-${c.k === 'big' ? 'large' : 'slot'}.png`
    writeFileSync(f, await b.screenshot({ x: c.x, y: c.y, width: c.w, height: c.h }))
    files[`${c.id}|${c.s}|${c.k}`] = f
  }
  // every team at 40px, per style
  for (const s of STYLES) {
    await b.send('Emulation.setDeviceMetricsOverride', { width: 1240, height: 800, deviceScaleFactor: 2, mobile: false })
    await b.goto(`http://localhost:${PORT}/scripts/jersey-styles/lab.html?part=all&styles=${s}`)
    await sleep(3000)
    const h = await b.evaluate('document.documentElement.scrollHeight')
    await b.send('Emulation.setDeviceMetricsOverride', { width: 1240, height: h, deviceScaleFactor: 2, mobile: false })
    await sleep(800)
    writeFileSync(`${out}/all-teams-${NAME[s]}.png`, await b.screenshot())
  }
  if (b.errors.length) console.log('page errors:', b.errors.slice(0, 5))
} finally { await b.close() }

// the sheet: per team a row; per style its slot card (2x) and its large jersey; then every team; then the app
const SW = 264, LW = 400, G = 20, LAB = 150, HEAD = 120, RH = LW + G
const COLW = SW + 16 + LW
const W = LAB + 2 * (COLW + 40) + 40
const appH = 900
const allW = W - LAB - 40
const allIm = {}
for (const s of STYLES) allIm[s] = await sharp(`${out}/all-teams-${NAME[s]}.png`).resize({ width: allW }).png().toBuffer()
const allH1 = (await sharp(allIm.old).metadata()).height, allH = 2 * allH1 + 40
const hasApp = existsSync(`${out}/app-crop-before.png`) && existsSync(`${out}/app-new.png`)
const H = HEAD + TEAMS.length * RH + 120 + allH + (hasApp ? appH + 160 : 0) + G
const comps = []
const text = (s, x, y, size, w, fill = '#E8EFE9', anchor = 'middle') => comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size + 16}"><text x="${anchor === 'middle' ? w / 2 : 0}" y="${size}" text-anchor="${anchor}" font-family="Bebas Neue, Impact, Arial Narrow, sans-serif" font-weight="700" font-size="${size}" letter-spacing="3" fill="${fill}">${s}</text></svg>`), left: Math.round(x), top: Math.round(y) })
STYLES.forEach((s, i) => text({ old: 'CURRENT (BEFORE)', new: 'NEW' }[s], LAB + i * (COLW + 40), 24, 44, COLW))
text('SLOT CARD (AS IN THE APP, 2X)  ·  LARGE (400 PX)', LAB, 82, 24, 2 * (COLW + 40), '#8E9A94')
for (const [r, id] of TEAMS.entries()) {
  const y = HEAD + r * RH
  const [lg, t] = id.split(':')
  text(t, 0, y + LW / 2 - 50, 52, LAB)
  text(lg.toUpperCase(), 0, y + LW / 2 + 6, 24, LAB, '#8E9A94')
  for (const [i, s] of STYLES.entries()) {
    const x = LAB + i * (COLW + 40)
    const slot = await sharp(files[`${lg}-${t}|${s}|slot`]).resize({ width: SW }).png().toBuffer()
    const sm = await sharp(slot).metadata()
    comps.push({ input: slot, left: x, top: y + Math.round((LW - sm.height) / 2) })
    comps.push({ input: await sharp(files[`${lg}-${t}|${s}|big`]).resize({ width: LW, height: LW, fit: 'contain', background: '#0b0f0e' }).png().toBuffer(), left: x + SW + 16, top: y })
  }
}
let y0 = HEAD + TEAMS.length * RH + 40
text('ALL 62 TEAMS AT 40 PX · ON THE WHITE SLOT CARD AND THE DARK TILE', LAB, y0, 30, 2 * (COLW + 40), '#8E9A94')
STYLES.forEach((s, i) => comps.push({ input: allIm[s], left: LAB, top: y0 + 60 + i * (allH1 + 40) }))
if (hasApp) {
  y0 += 80 + allH + 40
  text('IN THE APP · BUILD SCREEN SLOT CARDS (390 WIDE, 3X)', LAB, y0, 30, 2 * (COLW + 40), '#8E9A94')
  const newCrop = await sharp(`${out}/app-new.png`).extract({ left: 0, top: 420, width: 1170, height: 1280 }).png().toBuffer()
  writeFileSync(`${out}/app-crop-new.png`, newCrop)
  for (const [i, f] of [`${out}/app-crop-before.png`, `${out}/app-crop-new.png`].entries()) {
    const im = await sharp(f).resize({ height: appH, width: COLW, fit: 'contain', background: '#0b0f0e' }).png().toBuffer()
    comps.push({ input: im, left: LAB + i * (COLW + 40), top: y0 + 60 })
  }
}
await sharp({ create: { width: W, height: H, channels: 4, background: '#0b0f0e' } }).composite(comps).png().toFile(`${out}.png`)
console.log('wrote', `${out}.png`, W + 'x' + H)
