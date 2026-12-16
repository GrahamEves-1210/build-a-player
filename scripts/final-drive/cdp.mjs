// A small CDP client for the watch scripts: one tab of the headless Chrome on :9791.
//   const tab = await openTab(url, { w, h }); await tab.eval('expr'); tab.close()
const PORT = +(process.env.CDP_PORT ?? 9791)
// (window: a window of its own, not a tab: two pages that both have to run at full speed side by side, as two phones;
// a tab behind another one in the same window has its frames held back)
export async function openTab(url, { w = 390, h = 844, dpr = 2, mobile = true, window: own = false } = {}) {
  const t = own ? await newWindow() : await (await fetch(`http://localhost:${PORT}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const wait = new Map(), logs = []
  ws.onmessage = m => {
    const d = JSON.parse(m.data)
    if (d.id && wait.has(d.id)) { const { res, rej } = wait.get(d.id); wait.delete(d.id); d.error ? rej(new Error(d.error.message)) : res(d.result) }
    else if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text))
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push('ERR ' + d.params.args.map(a => a.value ?? a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; wait.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable')
  await send('Network.setBlockedURLs', { urls: ['*intergient*', '*googletagmanager*', '*doubleclick*', '*taboola*', '*adform*', '*playwire*', '*googlesyndication*', '*amazon-adsystem*', '*google-analytics*'] })
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile })
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await send('Page.navigate', { url })
  const ev = async (expression, awaitPromise = true) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const until = async (expr, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(expr)) return true } catch {} await new Promise(r => setTimeout(r, 150)) } throw new Error('timeout: ' + expr) }
  const shot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')
  const tap = async (x, y) => { if (mobile) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) } else { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }) } }
  const wheel = (x, y, dy) => send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy })
  const swipe = async (x, y0, y1) => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] }); for (let i = 1; i <= 8; i++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * i / 8 }] }); await new Promise(r => setTimeout(r, 16)) } await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
  const close = async () => { try { await fetch(`http://localhost:${PORT}/json/close/${t.id}`) } catch {} ws.close() }
  return { send, eval: ev, until, shot, tap, wheel, swipe, close, logs }
}

async function newWindow() {
  const v = await (await fetch(`http://localhost:${PORT}/json/version`)).json()
  const b = new WebSocket(v.webSocketDebuggerUrl)
  await new Promise((res, rej) => { b.onopen = res; b.onerror = rej })
  const id = await new Promise(res => { b.onmessage = m => { const d = JSON.parse(m.data); if (d.id === 1) res(d.result.targetId) }; b.send(JSON.stringify({ id: 1, method: 'Target.createTarget', params: { url: 'about:blank', newWindow: true } })) })
  b.close()
  const list = await (await fetch(`http://localhost:${PORT}/json/list`)).json()
  return list.find(x => x.id === id)
}
