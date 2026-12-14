// Contact sheets of the college letter marks (on the app's dark and on white, big and at icon sizes), 60 to a page.
// Needs a headless Chrome with CDP on CDP_PORT (scripts/final-drive/cdp.mjs):
//   CDP_PORT=9791 node scripts/logos/sheet-college.mjs <out-prefix> [CODE ...]    → <out-prefix>1.png, 2.png, ...
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { openTab } from '../final-drive/cdp.mjs'
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'logos', 'letters', 'college')
const pre = process.argv[2] || path.join(os.tmpdir(), 'college-sheet')
const all = process.argv.slice(3).length ? process.argv.slice(3) : fs.readdirSync(DIR).filter(f => f.endsWith('.svg')).map(f => f.replace('.svg', '')).sort()
const uri = c => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DIR, c + '.svg')).toString('base64')
const cell = c => `<div class="cell"><div class="row"><img src="${uri(c)}" width="120"><img src="${uri(c)}" width="48"><img src="${uri(c)}" width="28"></div>
  <div class="row light"><img src="${uri(c)}" width="72"><img src="${uri(c)}" width="40"><img src="${uri(c)}" width="24"></div><b>${c}</b></div>`
const COLS = 6, PER = 60, W = COLS * 250 + 30
for (let i = 0; i * PER < all.length; i++) {
  const codes = all.slice(i * PER, (i + 1) * PER)
  const html = `<!doctype html><body style="margin:0;background:#1c1c1e;font:600 13px system-ui;color:#9aa3ad"><style>
.wrap{display:grid;grid-template-columns:repeat(${COLS},1fr);gap:10px;padding:10px;width:${COLS * 250}px}
.cell{background:#0b0d10;border-radius:8px;overflow:hidden;text-align:center;padding-bottom:4px}.row{display:flex;align-items:center;justify-content:space-around;padding:4px}
.light{background:#fff}</style><div class="wrap">${codes.map(cell).join('')}</div></body>`
  const f = path.join(os.tmpdir(), `college-sheet-${i}.html`); fs.writeFileSync(f, html)
  const H = 10 + Math.ceil(codes.length / COLS) * 222
  const tab = await openTab('file://' + f, { w: W, h: H, dpr: 1, mobile: false })
  await tab.until('document.readyState === "complete" && [...document.images].every(i => i.complete)')
  const h = await tab.eval('document.documentElement.scrollHeight')
  await tab.send('Emulation.setDeviceMetricsOverride', { width: W, height: h, deviceScaleFactor: 1, mobile: false })
  await new Promise(r => setTimeout(r, 300))
  fs.writeFileSync(`${pre}${i + 1}.png`, await tab.shot()); await tab.close(); fs.unlinkSync(f)
  console.log(`${pre}${i + 1}.png`, codes.length)
}
