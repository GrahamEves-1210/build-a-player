// A contact sheet of the letter marks, the way they will be seen: on the app's dark, on white, big and at icon sizes.
//   node scripts/logos/sheet.cjs [out.png] [CODE CODE ...]     (no codes: every .svg in public/logos/letters)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path')
const DIR = path.join(__dirname, '..', '..', 'public', 'logos', 'letters')
const out = process.argv[2] || '/tmp/letters-sheet.png'
const codes = process.argv.slice(3).length ? process.argv.slice(3) : fs.readdirSync(DIR).filter(f => f.endsWith('.svg')).map(f => f.replace('.svg', '')).sort()
const uri = c => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DIR, c + '.svg')).toString('base64')
const cell = c => `<div class="cell"><div class="row dark"><img src="${uri(c)}" width="200"><img src="${uri(c)}" width="64"><img src="${uri(c)}" width="32"></div>
  <div class="row light"><img src="${uri(c)}" width="96"><img src="${uri(c)}" width="48"><img src="${uri(c)}" width="24"></div><b>${c}</b></div>`
const html = `<body style="margin:0;background:#1c1c1e;font:600 13px system-ui;color:#9aa3ad"><style>
.wrap{display:grid;grid-template-columns:repeat(${Math.min(4, codes.length)},1fr);gap:14px;padding:14px;width:${Math.min(4, codes.length) * 360}px}
.cell{background:#0b0d10;border-radius:10px;overflow:hidden;text-align:center;padding-bottom:6px}.row{display:flex;align-items:center;justify-content:space-around;padding:8px}
.dark{background:#0b0d10}.light{background:#fff}</style><div class="wrap">${codes.map(cell).join('')}</div></body>`
;(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: Math.min(4, codes.length) * 360 + 28, height: 600 }, deviceScaleFactor: 2 })
  await p.setContent(html); await p.waitForTimeout(400); await p.screenshot({ path: out, fullPage: true }); await b.close(); console.log(out, codes.length) })()
