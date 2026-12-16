// The clean build's Home figures (public/modes/clean/fig-qb.webp, fig-qb2.webp, fig-wr.webp), re-shot from the game's
// own figure (owner 12-01: "retake that qb cause you clearly photoshopped it out"). The website's art
// (public/modes/fig-*.webp) wears real teams' marks; these are the same builds drawn by QBFigureOverlay / WRFigureOverlay
// with the app art on: our team badges on the helmet and sleeve (lib/appArt.js gearDecal), the place across the WR's
// chest (lib/teamPlace.js). Each is shot alone on a transparent page at 3x, cropped to the figure and fitted to the
// original's figure box (same pixel size and place, so the Home cards don't shift). Replaces make-clean-figs.mjs, which
// smeared the marks out of the originals and showed it.
//
// Re-shot 12-16 from the dev server, where the build screen's figures are the lit models (lib/qb3d.js, lib/fig3d.js):
// the same builds, the model's light and gloss over the paint. The production build still draws the flat figure, so
// run this against `npx vite`, not a built site.
//
//   npx vite --port 5202 &
//   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9333 \
//     --user-data-dir=/tmp/bap-figs --hide-scrollbars about:blank &
//   node scripts/clean-art/shoot-figs.mjs [http://localhost:5202] [9333]
import sharp from 'sharp'
import { TEAMS } from '../../src/data/nfl-teams.js'

const BASE = process.argv[2] ?? 'http://localhost:5202', PORT = process.argv[3] ?? '9333'
const C = Object.fromEntries(TEAMS.map(t => [t.short, [t.color, t.color2]]))
// [team, number, skin, captain] per trait: the builds the website's art was drawn from
const FIGS = {
  // (Career's card: a new combo, owner 12-01)
  'fig-qb': { pos: 'qb', b: { arm: ['MIA', 7], legs: ['DAL', 7], size: ['SF', 7], processing: ['NYJ', 7, '#8d5a3b'], leadership: ['SF', 7], vision: ['SF', 7], playmaking: ['SF', 7], accuracy: ['SF', 7, '#8d5a3b'], 'pocket-presence': ['SF', 7] } },
  'fig-qb2': { pos: 'qb', b: { arm: ['BAL', 4], legs: ['SEA', 4], size: ['DEN', 4], processing: ['ATL', 4, '#6b4428'], leadership: ['DEN', 4, null, true], vision: ['DEN', 4], playmaking: ['DEN', 4], accuracy: ['DEN', 4, '#6b4428'], 'pocket-presence': ['DEN', 4] } },
  'fig-wr': { pos: 'wr', b: { speed: ['BUF', 18], bodyControl: ['MIA', 18], vertical: ['MIA', 18], routeRunning: ['NYG', 18], release: ['MIA', 18], hands: ['KC', 18], awareness: ['KC', 18, '#5a3a26'], size: ['MIA', 18], afterCatch: ['MIA', 18] } },
}
const progress = F => {
  const build = {}
  for (const [type, [team, num, skin, cap]] of Object.entries(F.b)) build[type] = { type, val: 7, qb: 'X', qbFull: 'X', teamColor: C[team][0], teamColor2: C[team][1], skinColor: skin ?? '#7a5030', number: num, team, captain: !!cap, photo: null, attrs: {}, spin: { i: 0, how: 'spin', d: 0 } }
  return JSON.stringify({ gameMode: 'classic', position: F.pos, build, daily: null, tk: null, sandbox: false })
}
// everything but the figure hidden, no backgrounds (the trait cards, the leader lines and Reset too)
const ISO = `(() => { const st = document.createElement('style'); st.textContent = \`:root{color-scheme:normal!important} html,body,body *{background-color:transparent!important;background-image:none!important;box-shadow:none!important}
  body *{visibility:hidden!important} html::before,html::after,body::before,body::after,body *:not(.sil-wrap *)::before,body *:not(.sil-wrap *)::after{display:none!important}
  .sil-wrap,.sil-wrap *{visibility:visible!important}
  .sil-wrap>.cz-layer,.sil-wrap>.cz-layer *,.sil-wrap>svg:last-of-type,.sil-wrap>svg:last-of-type *,.sil-reset-btn,.sil-reset-btn *,.cz-card,.cz-card *{visibility:hidden!important}\`
  document.head.appendChild(st); for (const e of [document.documentElement, document.body]) e.style.setProperty('background', 'none', 'important')
  const r = document.querySelector('.sil-wrap').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`

const page = (await (await fetch(`http://localhost:${PORT}/json`)).json()).find(t => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r))
let id = 0; const pend = new Map()
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.method === 'Page.javascriptDialogOpening') ws.send(JSON.stringify({ id: 1e6, method: 'Page.handleJavaScriptDialog', params: { accept: true } })); if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } })
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const ev = async js => (await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true })).result?.result?.value
const sleep = ms => new Promise(r => setTimeout(r, ms))
await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })

async function bbox(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  return { x0, y0, x1, y1, W: info.width, H: info.height }
}
for (const [name, F] of Object.entries(FIGS)) {
  await send('Page.navigate', { url: `${BASE}/?clean=1` }); await sleep(5000)
  await ev(`localStorage.setItem('bap_progress', ${JSON.stringify(progress(F))})`)
  await send('Page.navigate', { url: `${BASE}/?clean=1` }); await sleep(6000)
  await ev(`[...document.querySelectorAll('button')].find(b => /^CONTINUE/.test(b.innerText.trim()))?.click()`); await sleep(5000)
  const [x, y, width, height] = await ev(ISO)
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x, y, width, height, scale: 3 } })
  await send('Emulation.setDefaultBackgroundColorOverride', {})
  const raw = Buffer.from(shot.result.data, 'base64')
  // fitted to the original's figure: its height, centred on its box, on a canvas the original's size
  const o = await bbox(`public/modes/${name}.webp`), r = await bbox(raw)
  const ch = o.y1 - o.y0 + 1, cw = Math.round((r.x1 - r.x0 + 1) * ch / (r.y1 - r.y0 + 1))
  let fig = await sharp(raw).extract({ left: r.x0, top: r.y0, width: r.x1 - r.x0 + 1, height: r.y1 - r.y0 + 1 }).resize(cw, ch, { kernel: 'lanczos3' }).png().toBuffer()
  let left = Math.max(0, Math.min(o.W - cw, Math.round(o.x0 + (o.x1 - o.x0 + 1 - cw) / 2)))
  if (cw > o.W) { fig = await sharp(fig).extract({ left: Math.floor((cw - o.W) / 2), top: 0, width: o.W, height: ch }).toBuffer(); left = 0 }
  await sharp({ create: { width: o.W, height: o.H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: fig, left, top: o.y0 }])
    .webp({ quality: 90, alphaQuality: 100 }).toFile(`public/modes/clean/${name}.webp`)
  console.log(name, `${o.W}x${o.H}`)
}
ws.close()
