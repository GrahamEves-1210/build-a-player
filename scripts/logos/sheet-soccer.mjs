// A contact sheet of soccer's letter marks, the way they will be seen: on the app's dark, on white, big and at icon
// sizes. Headless Chrome over CDP (no playwright here): node scripts/logos/sheet-soccer.mjs [out.png] [CODE ...]
import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawn } from 'child_process'
import { fileURLToPath } from 'url'
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'logos', 'letters', 'soccer')
const out = process.argv[2] || path.join(os.tmpdir(), 'soccer-letters-sheet.png')
const codes = process.argv.slice(3).length ? process.argv.slice(3) : fs.readdirSync(DIR).filter(f => f.endsWith('.svg')).map(f => f.replace('.svg', '')).sort()
const COLS = Math.min(6, codes.length), W = COLS * 360 + 28
const uri = c => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DIR, c + '.svg')).toString('base64')
const cell = c => `<div class="cell"><div class="row dark"><img src="${uri(c)}" width="200"><img src="${uri(c)}" width="64"><img src="${uri(c)}" width="32"></div>
  <div class="row light"><img src="${uri(c)}" width="96"><img src="${uri(c)}" width="48"><img src="${uri(c)}" width="24"></div><b>${c}</b></div>`
const html = `<!doctype html><body style="margin:0;background:#1c1c1e;font:600 13px system-ui;color:#9aa3ad"><style>
.wrap{display:grid;grid-template-columns:repeat(${COLS},1fr);gap:14px;padding:14px;width:${COLS * 360}px}
.cell{background:#0b0d10;border-radius:10px;overflow:hidden;text-align:center;padding-bottom:6px}.row{display:flex;align-items:center;justify-content:space-around;padding:8px}
.dark{background:#0b0d10}.light{background:#fff}</style><div class="wrap">${codes.map(cell).join('')}</div></body>`
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sheet-')), page = path.join(tmp, 'sheet.html')
fs.writeFileSync(page, html)
const PORT = 9300 + Math.floor(Math.random() * 400)
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(tmp, 'prof')}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
try {
  let t
  for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = await (await fetch(`http://localhost:${PORT}/json/new?about:blank`, { method: 'PUT' })).json() } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r })
  let id = 0; const wait = new Map()
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d.result); wait.delete(d.id) } }
  const send = (method, params = {}) => new Promise(res => { const i = ++id; wait.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: W, height: 800, deviceScaleFactor: 2, mobile: false })
  await send('Page.navigate', { url: 'file://' + page }); await sleep(1500)
  const { contentSize } = await send('Page.getLayoutMetrics')
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: Math.ceil(contentSize.height), scale: 1 } })
  fs.writeFileSync(out, Buffer.from(shot.data, 'base64')); console.log(out, codes.length)
  ws.close()
} finally { chrome.kill(); await sleep(300); fs.rmSync(tmp, { recursive: true, force: true }) }
