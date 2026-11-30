// Shoots the basketball figure's filler head (the clean build's genericdark/genericlight.webp) on each screen it sits
// on, as the iPhone app: the full screen and a close-up of the neck.
//   node scripts/filler-heads/shoot.mjs <outDir> [w=440] [h=956] [dpr=3] [port=5212]
// (dev server: VITE_CLEAN=1 npx vite --mode app --port 5212). Cases: guard/big x dark/light on the build screen,
// then the season page's figure (SIMULATE SEASON).
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { launch, sleep } from '../rail-audit/cdp.mjs'
const sharp = createRequire(import.meta.url)('sharp')

const [out = 'filler-shots', w = '440', h = '956', dpr = '3', port = '5212'] = process.argv.slice(2)
const ONLY = process.env.CASES ? process.env.CASES.split(',') : null
mkdirSync(out, { recursive: true })
const base = `http://127.0.0.1:${port}`
// Capacitor reads the iOS bridge to call this the iPhone app (IS_APP)
const preload = process.env.WEB ? '' : 'window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };'
const CASES = [['guard', 'dark', 'NYK'], ['guard', 'light', 'BOS'], ['big', 'dark', 'LAL'], ['big', 'light', 'MIA']]

const headRect = `(() => { const im = [...document.querySelectorAll('img')].find(i => /basketballsilhouetteheadless/.test(i.getAttribute('src') || '') && i.getBoundingClientRect().width > 50 && i.getBoundingClientRect().bottom > 0 && i.getBoundingClientRect().top < innerHeight)
  if (!im) return null; const r = im.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })()`

const b = await launch({ width: +w, height: +h, mobile: true, dpr: +dpr, preload })
async function neck(name) {
  const r = await b.evaluate(headRect)
  if (!r) { console.log(name, 'no head'); return }
  // the figure's own neck (936x897 art, V top at 472,104), from the figure picture's box (object-fit: contain)
  const s = Math.min(r.w / 936, r.h / 897), fx = r.x + (r.w - 936 * s) / 2, fy = r.y + (r.h - 897 * s) / 2
  const clip = { x: fx + (472 - 95) * s, y: fy + (104 - 85) * s, width: 190 * s, height: 140 * s }
  const d = +dpr, full = await b.screenshot()
  await sharp(full).extract({ left: Math.round(clip.x * d), top: Math.round(clip.y * d), width: Math.round(clip.width * d), height: Math.round(clip.height * d) }).resize({ width: 600 }).png().toFile(`${out}/${name}-neck.png`)
}
try {
  for (const [pos, skin, team] of CASES) {
    const tag = `${pos}-${skin}`
    if (ONLY && !ONLY.includes(tag)) continue
    await b.goto(`${base}/scripts/filler-heads/seed.html?pos=${pos}&skin=${skin}&team=${team}${process.env.SITE ? '&clean=0' : ''}`)
    await sleep(6000)
    await b.evaluate('document.fonts ? document.fonts.ready.then(() => 1) : 1', { soft: true })
    writeFileSync(`${out}/build-${tag}.png`, await b.screenshot())
    await neck(`build-${tag}`)
    // the season page: SIMULATE SEASON
    const ok = await b.evaluate(`(() => { const el = [...document.querySelectorAll('button')].find(x => /simulate/i.test(x.textContent || '')); if (!el) return false; el.click(); return true })()`)
    if (ok) {
      await sleep(2500)
      await b.evaluate(`document.querySelector('.tpm-overlay .spin-btn')?.click()`)
      await sleep(7000)
      await b.evaluate(`(() => { const im = [...document.querySelectorAll('img')].find(i => /generic(dark|light)\\.webp/.test(i.getAttribute('src') || '')); im && im.scrollIntoView({ block: 'center' }) })()`)
      await sleep(900)
      writeFileSync(`${out}/sim-${tag}.png`, await b.screenshot())
      await neck(`sim-${tag}`)
    }
  }
  if (b.errors.length) console.log('page errors:', b.errors.slice(0, 5))
} finally { await b.close() }
