// Shoots the jersey-icon comparison: current vs A (faithful trim) vs B (bold simple).
//   node scripts/jersey-styles/render.mjs [outBase]     (dev server on 5211: VITE_CLEAN=1 npx vite --mode app --port 5211)
// Writes <outBase>.png (the sheet) and <outBase>/ single images: <league>-<TEAM>-<style>-slot.png (the build
// screen's slot card at 2x, the jersey at its 40px), -large.png (the jersey at 400px), all-teams-<style>.png, and the
// app-screen crops if <outBase>/app-<style>.png were shot first (app.mjs).
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { launch, sleep } from '../rail-audit/cdp.mjs'

const require = createRequire(import.meta.url)
const sharp = require('sharp')
const out = process.argv[2] || `${process.env.HOME}/Desktop/BAP-Jersey-Icons`
const PORT = process.env.PORT || 5211
const TEAMS = ['nfl:KC', 'nfl:CIN', 'nfl:GB', 'nfl:LV', 'nfl:DAL', 'nfl:MIA', 'nfl:PIT', 'nfl:SEA',
  'nba:NYK', 'nba:LAL', 'nba:BOS', 'nba:SAS', 'nba:MIA', 'nba:PHX', 'nba:BKN', 'nba:MIL']
const STYLES = ['0', 'a', 'b']
const NAME = { 0: 'current', a: 'A-faithful', b: 'B-bold' }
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
  // every team, small, per style
  for (const s of STYLES) {
    await b.goto(`http://localhost:${PORT}/scripts/jersey-styles/lab.html?part=all&styles=${s}`)
    await sleep(3000)
    const h = await b.evaluate('document.documentElement.scrollHeight')
    await b.send('Emulation.setDeviceMetricsOverride', { width: 1240, height: h, deviceScaleFactor: 2, mobile: false })
    await sleep(800)
    writeFileSync(`${out}/all-teams-${NAME[s]}.png`, await b.screenshot())
  }
  if (b.errors.length) console.log('page errors:', b.errors.slice(0, 5))
} finally { await b.close() }

// the sheet: per team a row; per style its slot card (2x) and its large jersey
const SW = 264, LW = 400, G = 20, LAB = 150, HEAD = 120, RH = LW + G
const COLW = SW + 16 + LW
const W = LAB + 3 * (COLW + 40)
const appH = 760
const hasApp = STYLES.every(s => existsSync(`${out}/app-${NAME[s]}.png`))
const H = HEAD + TEAMS.length * RH + (hasApp ? appH + 140 : 0) + G
const comps = []
const text = (s, x, y, size, w, fill = '#E8EFE9', anchor = 'middle') => comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size + 16}"><text x="${anchor === 'middle' ? w / 2 : 0}" y="${size}" text-anchor="${anchor}" font-family="Bebas Neue, Impact, Arial Narrow, sans-serif" font-weight="700" font-size="${size}" letter-spacing="3" fill="${fill}">${s}</text></svg>`), left: Math.round(x), top: Math.round(y) })
STYLES.forEach((s, i) => text({ 0: 'CURRENT', a: 'A · FAITHFUL TRIM', b: 'B · BOLD SIMPLE' }[s], LAB + i * (COLW + 40), 24, 48, COLW))
text('SLOT CARD (AS IN THE APP, 2X)  ·  LARGE (400 PX)', LAB, 82, 24, 3 * (COLW + 40), '#8E9A94')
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
if (hasApp) {
  const y0 = HEAD + TEAMS.length * RH + 40
  text('IN THE APP · BUILD SCREEN SLOT CARDS (390 WIDE, 3X)', LAB, y0, 30, 3 * (COLW + 40), '#8E9A94')
  for (const [i, s] of STYLES.entries()) {
    const crop = await sharp(`${out}/app-${NAME[s]}.png`).extract({ left: 0, top: 420, width: 1170, height: 1280 }).png().toBuffer()
    writeFileSync(`${out}/app-crop-${NAME[s]}.png`, crop)
    const im = await sharp(crop).resize({ height: appH, width: COLW, fit: 'contain', background: '#0b0f0e' }).png().toBuffer()
    comps.push({ input: im, left: LAB + i * (COLW + 40), top: y0 + 60 })
  }
}
await sharp({ create: { width: W, height: H, channels: 4, background: '#0b0f0e' } }).composite(comps).png().toFile(`${out}.png`)
console.log('wrote', `${out}.png`, W + 'x' + H)
