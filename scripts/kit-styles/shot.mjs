// node scripts/kit-styles/shot.mjs <url> <out.png> [width] [height] [dpr]
// One headless Chrome, one page, one full-viewport screenshot (dev server on 5209).
import { writeFileSync } from 'node:fs'
import { launch, sleep } from '../rail-audit/cdp.mjs'

const [url, out, w = '936', h = '821', dpr = '1', wait = '2500'] = process.argv.slice(2)
const b = await launch({ width: +w, height: +h, mobile: false, dpr: +dpr })
try {
  await b.goto(url)
  await sleep(+wait)
  await b.evaluate('document.fonts ? document.fonts.ready.then(() => 1) : 1', { soft: true })
  const full = await b.evaluate('Math.max(document.documentElement.scrollHeight, innerHeight)')
  if (full > +h) { await b.send('Emulation.setDeviceMetricsOverride', { width: +w, height: full, deviceScaleFactor: +dpr, mobile: false }); await sleep(600) }
  writeFileSync(out, await b.screenshot())
  if (b.errors.length) console.log('page errors:', b.errors.slice(0, 5))
} finally { await b.close() }
