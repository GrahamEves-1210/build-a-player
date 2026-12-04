// The daily tournament's banner and screen in a real browser (headless Chrome over CDP), against a local server
// (wrangler dev --var TOURNEY_TEST:1) and the dev site pointed at it (VITE_LIVE_URL). Phone (390x844, touch) and
// computer (1280x800): the countdown before entry opens, JOIN while it's open (tapped: YOU'RE IN), and once it's
// running the players-remaining counter and the entrant's own room.
//   node scripts/tourney/banner-shots.mjs <site=http://localhost:5241> <server=http://127.0.0.1:8791> <outdir>
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const SITE = process.argv[2] || 'http://localhost:5241'
const HTTP = process.argv[3] || 'http://127.0.0.1:8791'
const OUT = process.argv[4] || './tourney-shots'
const WS = HTTP.replace(/^http/, 'ws')
mkdirSync(OUT, { recursive: true })
const sleep = ms => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${msg}`); if (!c) fails++ }

// ── bots: join a test tournament, take their rooms, pass every card ──
function bots(id, n, tag) {
  const list = []
  for (let k = 0; k < n; k++) {
    const b = { uid: `${tag}${k}`, dev: `${tag}-dev-${k}`, rooms: new Set() }
    const hub = new WebSocket(`${WS}/tourney?test=${id}`)
    hub.onopen = () => { hub.send(JSON.stringify({ t: 'hello', testUid: b.uid, testName: `${tag.toUpperCase()} ${k + 1}`, dev: b.dev })); setTimeout(() => hub.send(JSON.stringify({ t: 'join', dev: b.dev })), 400) }
    hub.onmessage = e => {
      const m = JSON.parse(e.data), r = m.me?.room
      if (m.status !== 'running' || !r?.code || r.status !== 'live' || b.rooms.has(r.code)) return
      b.rooms.add(r.code)
      const ws = new WebSocket(`${WS}/auction/room/${r.code}`)
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', vid: m.me.seat.vid, key: m.me.seat.key }))
      ws.onmessage = ev => { const s = JSON.parse(ev.data).st; if (s?.stage === 'lot' && b.n !== s.n) { b.n = s.n; setTimeout(() => ws.send(JSON.stringify({ t: Math.random() < 0.3 ? 'bid' : 'pass', n: s.n, amount: (s.high?.amount ?? 0) + 1 })), 3800) } }
      b.room = ws
    }
    b.hub = hub; list.push(b)
  }
  return { close: () => list.forEach(b => { try { b.hub.close() } catch {} try { b.room?.close() } catch {} }) }
}
const make = (id, startIn, sport = 'bucket') => fetch(`${HTTP}/tourney/info?test=${id}&startAt=${Date.now() + startIn}&openMs=3600000&sport=${sport}`).then(r => r.json())

// ── Chrome ──
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const port = 9400 + Math.floor(Math.random() * 400)
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${OUT}/.cdp-profile`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
let target = null
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page') } catch {} }
const cdp = new WebSocket(target.webSocketDebuggerUrl)
await new Promise(r => { cdp.onopen = r })
let seq = 0
const waiting = new Map()
cdp.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } }
const call = (method, params = {}) => new Promise(r => { const id = ++seq; waiting.set(id, r); cdp.send(JSON.stringify({ id, method, params })) })
const evaluate = async expr => (await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value
await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable')
await call('Network.setBlockedURLs', { urls: ['*intergient*', '*googletagmanager*', '*doubleclick*', '*taboola*', '*adform*', '*playwire*', '*googlesyndication*', '*ramp*'] })

async function view(w, h, phone, app = false) {
  await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: phone ? 2 : 1, mobile: phone })
  await call('Emulation.setTouchEmulationEnabled', { enabled: phone, maxTouchPoints: phone ? 5 : 0 })
  // a phone's own browser (a Mac with touch reads as an iPad to index.html, which pins the page at 768 wide)
  await call('Emulation.setUserAgentOverride', phone
    ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', platform: 'iPhone' }
    : { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', platform: 'MacIntel' })
  if (app) await call('Page.addScriptToEvaluateOnNewDocument', { source: 'window.androidBridge = { postMessage(){} }' })
}
async function open(url) {
  await call('Page.navigate', { url })
  for (let i = 0; i < 60; i++) { await sleep(500); if (await evaluate(`!!document.querySelector('.ag-ways .tn-ev, .tn-host')`)) break }
  await sleep(800)
}
async function shot(name, sel = '.ag-ways .tn-ev') {
  // scrolled to it with the wheel, as a player would get there (the page's own scroller)
  const box = await evaluate(`(() => { const el = document.querySelector('${sel}'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })()`)
  await sleep(400)
  const { result } = await call('Page.captureScreenshot', { format: 'png' })
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(result.data, 'base64'))
  return box
}
const text = sel => evaluate(`document.querySelector('${sel}')?.innerText ?? null`)

const sizes = [['phone', 390, 844, true], ['desktop', 1280, 800, false]]

// 1) the day's real tournament on this server: before entry opens (or whatever state today's is in)
for (const [n, w, h, p] of sizes) {
  await view(w, h, p)
  await open(`${SITE}/`)
  const box = await shot(`1-today-${n}`)
  const t = await text('.ag-ways .tn-ev')
  const vw = await evaluate('innerWidth')
  ok(!!box && vw === w && box.w <= w, `${n}: today's banner shows, inside the ${vw}px width (${box?.w}px)`)
  console.log('     ', JSON.stringify(t))
  ok(/STARTS IN|REMAINING|FINAL|NOT ENOUGH|CALLED OFF/.test(t || ''), `${n}: a clock or a result`)
}

// 2) entry open: JOIN, tapped, then YOU'RE IN with the count up by one
const A = `sa${Date.now().toString(36).slice(-5)}`
await make(A, 8 * 60000)
const ba = bots(A, 7, 'a')
await sleep(2500)
for (const [n, w, h, p] of sizes) {
  await view(w, h, p)
  await open(`${SITE}/?tntest=${A}&tnuid=me${n}`)
  await evaluate(`localStorage.setItem('bap_dev_id', 'dev-me${n}')`)
  await shot(`2-open-${n}`)
  const before = await text('.ag-ways .tn-ev')
  ok(/JOIN/.test(before || '') && /STARTS IN/.test(before || ''), `${n}: open: the clock and JOIN`)
  const m0 = +(before.match(/(\d+) entered/)?.[1] ?? -1)
  await evaluate(`document.querySelector('.tn-key')?.click()`)
  await sleep(2500)
  await shot(`3-joined-${n}`)
  const after = await text('.ag-ways .tn-ev')
  const m1 = +(after?.match(/(\d+) entered/)?.[1] ?? -1)
  ok(/YOU'RE IN/.test(after || '') && m1 === m0 + 1, `${n}: joined: YOU'RE IN, ${m0} → ${m1} entered`)
  // the clock ticks down (on the server's time)
  const c1 = await text('.tn-ev-clock'); await sleep(2100); const c2 = await text('.tn-ev-clock')
  ok(c1 !== c2, `${n}: the countdown runs (${c1} → ${c2})`)
}
ba.close()

// 3) running: an entrant's room comes up by itself; a watcher sees the players remaining
const B = `sb${Date.now().toString(36).slice(-5)}`
await make(B, 22000)
const bb = bots(B, 8, 'b')
for (const [n, w, h, p] of sizes) {
  await view(w, h, p)
  await open(`${SITE}/?tntest=${B}&tnuid=pl${n}`)
  await evaluate(`localStorage.setItem('bap_dev_id', 'dev-pl${n}')`)
  await evaluate(`document.querySelector('.tn-key')?.click()`)
  await sleep(1500)
}
await sleep(24000)   // (past the start: the rooms are made and the hub sends each entrant his)
for (const [n, w, h, p] of sizes) {
  await view(w, h, p)
  await evaluate(`localStorage.setItem('bap_tn_in', 'test-${B}')`)   // (this device entered: the other account's visit cleared it)
  await open(`${SITE}/?tntest=${B}&tnuid=pl${n}`)
  let up = false
  for (let i = 0; i < 30 && !up; i++) { await sleep(500); up = !!(await evaluate(`!!document.querySelector('.tn-host')`)) }
  await sleep(4500)
  await shot(`4-room-${n}`, '.tn-host')
  const t = await text('.tn-host')
  ok(up && /DAILY TOURNAMENT/.test(t || '') && /REMAINING/.test(t || ''), `${n}: the entrant's room is up by itself, round and remaining on it`)
  // a watcher (not entered): the banner's live counter
  await open(`${SITE}/?tntest=${B}`)
  await shot(`5-live-${n}`)
  const lv = await text('.ag-ways .tn-ev')
  ok(/LIVE/.test(lv || '') && /REMAINING/.test(lv || ''), `${n}: running: LIVE and the players remaining (${JSON.stringify(lv)})`)
}
// 4) the phone app's hub (one screen above the dock)
await view(390, 844, true, true)
await evaluate(`localStorage.setItem('bap_onboard_done', '1'); localStorage.setItem('bap_tutorial_done', '1')`)   // (past the first-run tour)
await open(`${SITE}/?tntest=${B}`)
await shot('6-app-hub-phone')
const hubBox = await evaluate(`(() => { const r = document.querySelector('.ovh-rail .tn-tag')?.getBoundingClientRect(); return r ? { w: r.width, h: r.height } : null })()`)
ok(!!hubBox && hubBox.h < 40, `app hub: the tournament is one line on the rail's auction card (${JSON.stringify(hubBox)})`)
bb.close()
// no sideways scroll anywhere
for (const [n, w, h, p] of sizes) { await view(w, h, p); await open(`${SITE}/?tntest=${B}`); ok(await evaluate('document.scrollingElement.scrollWidth <= innerWidth + 1'), `${n}: no sideways scroll`) }

cdp.close(); chrome.kill()
console.log(fails ? `${fails} FAILED` : 'all passed', `· shots in ${OUT}`)
process.exit(fails ? 1 : 0)
