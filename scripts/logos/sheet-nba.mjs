// A contact sheet of the NBA letter marks (as sheet.cjs, without playwright: the rail-audit CDP driver and system Chrome)
//   node scripts/logos/sheet-nba.mjs [out.png] [dir]      (dir: public/logos/letters/nba)
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { launch, sleep } from '../rail-audit/cdp.mjs'
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const out = process.argv[2] || '/tmp/nba-letters-sheet.png'
const DIR = path.resolve(ROOT, process.argv[3] || 'public/logos/letters/nba')
const codes = fs.readdirSync(DIR).filter(f => f.endsWith('.svg')).map(f => f.replace('.svg', '')).sort()
const uri = c => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DIR, c + '.svg')).toString('base64')
const cell = c => `<div class="cell"><div class="row dark"><img src="${uri(c)}" width="200"><img src="${uri(c)}" width="64"><img src="${uri(c)}" width="32"></div>
  <div class="row light"><img src="${uri(c)}" width="96"><img src="${uri(c)}" width="48"><img src="${uri(c)}" width="24"></div><b>${c}</b></div>`
const cols = Math.min(5, codes.length), W = cols * 360 + 28
const html = `<body style="margin:0;background:#1c1c1e;font:600 13px system-ui;color:#9aa3ad"><style>
.wrap{display:grid;grid-template-columns:repeat(${cols},1fr);gap:14px;padding:14px;width:${cols * 360}px}
.cell{background:#0b0d10;border-radius:10px;overflow:hidden;text-align:center;padding-bottom:6px}.row{display:flex;align-items:center;justify-content:space-around;padding:8px}
.dark{background:#0b0d10}.light{background:#fff}</style><div class="wrap">${codes.map(cell).join('')}</div></body>`
const tmp = path.join(path.dirname(out), '.sheet-' + process.pid + '.html')
fs.writeFileSync(tmp, html)
const b = await launch({ width: W, height: 800, mobile: false, dpr: 1 })
try {
  await b.goto('file://' + tmp); await sleep(600)
  const h = await b.evaluate('document.body.scrollHeight')
  await b.metrics(W, h, false); await sleep(300)
  fs.writeFileSync(out, await b.screenshot({ x: 0, y: 0, width: W, height: h }))
  console.log(out, codes.length)
} finally { await b.close(); fs.rmSync(tmp, { force: true }) }
