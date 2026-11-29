// Shoots the trim-style comparison: current vs A (faithful) vs B (bold simple).
//   node scripts/kit-styles/render.mjs [outDir]      (dev server on 5209: npx vite --port 5209)
// Writes <outDir>.png (the sheet) and <outDir>/phone/*.png (390-wide figure, 2x) + <outDir>/appstore/*.png
// (the figure at App Store resolution: 440pt wide at 3x = 1320 px).
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { launch, sleep } from '../rail-audit/cdp.mjs'

const require = createRequire(import.meta.url)
const sharp = require('sharp')
const out = process.argv[2] || `${process.env.HOME}/Desktop/BAP-Jersey-Styles`
const TEAMS = ['NYK', 'LAL', 'BOS', 'SAS', 'MIA', 'PHX', 'BKN', 'MIL']
const STYLES = ['0', 'a', 'b']
const NAME = { 0: 'current', a: 'A-faithful', b: 'B-bold' }
mkdirSync(`${out}/phone`, { recursive: true }); mkdirSync(`${out}/appstore`, { recursive: true })

async function shoot(w, dpr, dir) {
  const b = await launch({ width: 3 * w + 60, height: 900, mobile: false, dpr })
  const files = {}
  try {
    await b.goto(`http://localhost:5209/scripts/kit-styles/kitlab.html?w=${w}&labels=0&teams=${TEAMS.join(',')}`)
    await sleep(4000)
    await b.evaluate('document.fonts.ready.then(() => 1)')
    const full = await b.evaluate('document.documentElement.scrollHeight')
    await b.send('Emulation.setDeviceMetricsOverride', { width: 3 * w + 60, height: full, deviceScaleFactor: dpr, mobile: false })
    await sleep(800)
    const cells = await b.evaluate(`[...document.querySelectorAll('.cell')].map(c => { const r = c.getBoundingClientRect(); return { t: c.dataset.team, s: c.dataset.style, x: r.x, y: r.y, w: r.width, h: r.height } })`)
    for (const c of cells) {
      const f = `${out}/${dir}/${c.t}-${NAME[c.s]}.png`
      writeFileSync(f, await b.screenshot({ x: c.x, y: c.y, width: c.w, height: c.h }))
      files[`${c.t}-${c.s}`] = f
    }
  } finally { await b.close() }
  return files
}

const phone = await shoot(390, 2, 'phone')        // 780 x 748
const store = await shoot(440, 3, 'appstore')     // 1320 x 1265

// the sheet: per team, the three phone-size figures, then the three App Store-size close-ups of the kit
const PW = 780, PH = 748, CX = 430, CY = 20, CW = 460, CH = 880, G = 16, LW = 170, HEAD = 130
const W = LW + 3 * (PW + G) + 40 + 3 * (CW + G), H = HEAD + TEAMS.length * (PH + G) + G
const comps = []
const text = (s, x, y, size, w, anchor = 'middle', fill = '#F3E7DA') => comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size + 16}"><text x="${anchor === 'middle' ? w / 2 : 0}" y="${size}" text-anchor="${anchor}" font-family="Bebas Neue, Impact, Arial Narrow, sans-serif" font-weight="700" font-size="${size}" letter-spacing="3" fill="${fill}">${s}</text></svg>`), left: Math.round(x), top: Math.round(y) })
STYLES.forEach((s, i) => {
  const label = { 0: 'CURRENT', a: 'A · FAITHFUL TRIM', b: 'B · BOLD SIMPLE' }[s]
  text(label, LW + i * (PW + G), 22, 44, PW)
  text(label, LW + 3 * (PW + G) + 40 + i * (CW + G), 22, 30, CW)
})
text('PHONE (390 WIDE, 2X)', LW, 78, 26, 3 * (PW + G), 'middle', '#9C8B7C')
text('APP STORE SIZE (1320 PX WIDE) · KIT CLOSE-UP', LW + 3 * (PW + G) + 40, 78, 26, 3 * (CW + G), 'middle', '#9C8B7C')
for (const [r, t] of TEAMS.entries()) {
  const y = HEAD + r * (PH + G)
  text(t, 0, y + PH / 2 - 30, 56, LW)
  for (const [i, s] of STYLES.entries()) {
    comps.push({ input: phone[`${t}-${s}`], left: LW + i * (PW + G), top: y })
    const crop = await sharp(store[`${t}-${s}`]).extract({ left: CX, top: CY, width: CW, height: CH }).resize({ height: PH }).png().toBuffer()
    comps.push({ input: crop, left: LW + 3 * (PW + G) + 40 + i * (CW + G) + Math.round((CW - Math.round(CW * PH / CH)) / 2), top: y })
  }
}
await sharp({ create: { width: W, height: H, channels: 4, background: '#0D0805' } }).composite(comps).png().toFile(`${out}.png`)
console.log('wrote', `${out}.png`, W + 'x' + H)
