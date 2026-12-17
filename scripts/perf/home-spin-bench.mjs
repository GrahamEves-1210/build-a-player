// Home + spin screen lag bench: headless Chrome over CDP, CPU-throttled, a phone (390x844) and a computer (1280x800).
// Plays the screens like a player (real touch / mouse input) and records, per scenario: input-to-frame latency,
// event timing (INP-style), long tasks (TBT), frame intervals (over 16.7 / 33 ms), main-thread time by kind
// (from a trace: script, style+layout, paint+composite, image decode, GC), raster-thread time, heap and DOM size.
//
//   Chrome:  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9817 \
//              --user-data-dir=<tmp> --mute-audio about:blank
//   Server:  npx vite build --outDir <tmp>/dist && npx vite preview --outDir <tmp>/dist --port 5318
//   Run:     CDP_PORT=9817 node scripts/perf/home-spin-bench.mjs --url http://localhost:5318 \
//              [--cfg 390x4,390x6,1280x4] [--ads] [--runs 2] [--json out.json] [--trace-dir dir] [--only home,spin]
//
// Each config gets a fresh browser context (cold cache, empty storage, the tutorial marked done), loads Home twice
// (cold, then warm: a return visit), then sport switch, position tap, pool switch, scroll, PLAY into the build,
// every SPIN to its landing with a pick after each, and the build-complete card. Ads are blocked unless --ads.
// Numbers are medians over --runs. Headless Chrome on a Mac is not a phone: compare before/after, not absolutes.
const args = process.argv.slice(2)
const arg = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) }
const PORT = +(process.env.CDP_PORT ?? 9817)
const BASE = String(arg('url', 'http://localhost:5318')).replace(/\/$/, '')
const CFGS = String(arg('cfg', '390x4,390x6,1280x4')).split(',').map(s => { const [w, r] = s.split('x'); return { w: +w, rate: +r } })
const RUNS = +arg('runs', 1)
const ADS = !!arg('ads', false)
const ONLY = arg('only', null) ? String(arg('only')).split(',') : null
const TRACE_DIR = arg('trace-dir', null)
const JSON_OUT = arg('json', null)
const SPINS = +arg('spins', 99)
const AD_BLOCK = ['*intergient*', '*googletagmanager*', '*doubleclick*', '*taboola*', '*adform*', '*playwire*', '*googlesyndication*', '*amazon-adsystem*', '*google-analytics*', '*adnxs*', '*rubiconproject*', '*pubmatic*', '*criteo*', '*openx*', '*casalemedia*', '*adsrvr*', '*3lift*', '*sharethrough*', '*indexww*', '*moatads*', '*imasdk*', '*jwplayer*', '*jwpcdn*', '*connatix*', '*primis*', '*aniview*', '*ezoic*']
// (the live API and presence stay reachable: Home's counts come from them as they do for a player)
const sleep = ms => new Promise(r => setTimeout(r, ms))
import fs from 'node:fs'

// ---- CDP ----
async function browserWs() {
  const v = await (await fetch(`http://localhost:${PORT}/json/version`)).json()
  const ws = new WebSocket(v.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  return client(ws)
}
function client(ws) {
  let id = 0
  const wait = new Map(), handlers = new Map()
  ws.onmessage = m => {
    const d = JSON.parse(m.data)
    if (d.id && wait.has(d.id)) { const { res, rej } = wait.get(d.id); wait.delete(d.id); d.error ? rej(new Error(d.error.message)) : res(d.result) }
    else if (d.method) for (const h of handlers.get(d.method) ?? []) h(d.params)
  }
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; if (process.env.DBG) console.error('->', method, JSON.stringify(params).slice(0, 80)); wait.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })) })
  const on = (ev, f) => { if (!handlers.has(ev)) handlers.set(ev, []); handlers.get(ev).push(f) }
  return { send, on, close: () => ws.close() }
}

// what the page keeps for the bench: long tasks, event timing, LCP, FCP, and a frame recorder that only runs
// while a scenario asks for it (performance.now() timestamps)
const PAGE_KIT = `(() => {
  try { localStorage.setItem('bap_tutorial_done', '1'); localStorage.setItem('bap_howto_flash', '1') } catch {}
  const B = window.__bench = { lt: [], ev: [], lcp: 0, fcp: 0, frames: null, down: 0 }
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) B.lt.push([e.startTime, e.duration]) }).observe({ type: 'longtask', buffered: true }) } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) B.ev.push([e.name, e.startTime, e.duration, e.processingStart - e.startTime, e.interactionId || 0]) }).observe({ type: 'event', buffered: true, durationThreshold: 16 }) } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) B.lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true }) } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') B.fcp = e.startTime }).observe({ type: 'paint', buffered: true }) } catch {}
  addEventListener('pointerdown', e => { B.down = performance.now() }, true)
  addEventListener('touchstart', e => { B.down = performance.now() }, true)
  addEventListener('wheel', e => { if (!B.down) B.down = performance.now() }, { capture: true, passive: true })
  B.rec = () => { const f = B.frames = []; const step = t => { if (B.frames !== f) return; f.push(t); requestAnimationFrame(step) }; requestAnimationFrame(step) }
  B.stop = () => { const f = B.frames || []; B.frames = null; const d = []; for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]); return d }
  // the first frame where cond() holds, measured from the last pointerdown (ms), or -1 on timeout
  B.when = (src, ms = 20000) => new Promise(res => { const cond = new Function('return (' + src + ')'); const t0 = performance.now(); const step = () => { let ok = false; try { ok = !!cond() } catch {} if (ok) return res(performance.now() - (B.down || t0)); if (performance.now() - t0 > ms) return res(-1); requestAnimationFrame(step) }; requestAnimationFrame(step) })
})()`

async function openPage(br, cfg) {
  const { browserContextId } = await br.send('Target.createBrowserContext', { disposeOnDetach: true })
  const { targetId } = await br.send('Target.createTarget', { url: 'about:blank', browserContextId })
  const ws = new WebSocket(`ws://localhost:${PORT}/devtools/page/${targetId}`)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  const c = client(ws)
  const errs = [], net = { js: 0, img: 0, css: 0, font: 0, other: 0, n: 0 }, types = new Map()
  c.on('Runtime.exceptionThrown', p => errs.push(p.exceptionDetails.exception?.description?.slice(0, 200) ?? p.exceptionDetails.text))
  c.on('Network.responseReceived', p => types.set(p.requestId, p.type))
  c.on('Network.loadingFinished', p => { const t = types.get(p.requestId); const k = t === 'Script' ? 'js' : t === 'Image' ? 'img' : t === 'Stylesheet' ? 'css' : t === 'Font' ? 'font' : 'other'; net[k] += p.encodedDataLength; net.n++ })
  await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Network.enable'); await c.send('Performance.enable')
  if (!ADS) await c.send('Network.setBlockedURLs', { urls: AD_BLOCK })
  const mobile = cfg.w < 769
  await c.send('Emulation.setDeviceMetricsOverride', { width: cfg.w, height: mobile ? 844 : 800, deviceScaleFactor: mobile ? 3 : 2, mobile })
  if (mobile) { await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await c.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' }) }
  await c.send('Emulation.setCPUThrottlingRate', { rate: cfg.rate })
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE_KIT })
  const ev = async (expression) => {
    const r = await c.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const rect = async sel => ev(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.bottom > 0 && r.top < innerHeight }); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
  const tapAt = async (x, y) => {
    if (mobile) {
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(40)
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
      await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(40)
      await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
    }
  }
  const tap = async sel => { const p = await rect(sel); if (!p) throw new Error('no element in view: ' + sel); await ev('__bench.down = 0'); await tapAt(p.x, p.y) }
  const until = async (expr, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(expr)) return true } catch {} await sleep(100) } throw new Error('timeout: ' + expr) }
  const close = async () => { try { await br.send('Target.closeTarget', { targetId }) } catch {} try { await br.send('Target.disposeBrowserContext', { browserContextId }) } catch {} c.close() }
  return { c, br, ev, rect, tap, tapAt, until, close, errs, net, mobile }
}

// ---- a scenario's window: metrics + trace + page counters ----
const MET = ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount', 'JSHeapUsedSize', 'Nodes']
async function metrics(p) { const { metrics } = await p.c.send('Performance.getMetrics'); const m = {}; for (const x of metrics) if (MET.includes(x.name)) m[x.name] = x.value; return m }
const TRACE_CATS = [...(arg('stacks', false) ? ['disabled-by-default-devtools.timeline.stack', 'disabled-by-default-devtools.timeline.invalidationTracking'] : []), 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'v8.execute', 'blink', 'cc', 'gpu', 'disabled-by-default-devtools.timeline.frame', 'loading']
async function traceStart(p) {
  const done = new Promise(res => { p._traceDone = res })
  p._traceEv = []
  if (!p._traceHooked) { p._traceHooked = true; p.br.on('Tracing.dataCollected', d => { for (const e of d.value) p._traceEv.push(e) }); p.br.on('Tracing.tracingComplete', () => p._traceDone?.()) }
  await p.br.send('Tracing.start', { traceConfig: { includedCategories: TRACE_CATS, recordMode: 'recordAsMuchAsPossible' }, transferMode: 'ReportEvents' })
  return { done }
}
async function traceStop(p, { done }) { await p.br.send('Tracing.end'); await Promise.race([done, sleep(30000)]); return p._traceEv }
// main-thread self time by kind, on the page's renderer main thread; raster/decode on worker threads
const KIND = n => /GC|BlinkGC|ThreadState::/.test(n) ? 'gc'
  : /^(FunctionCall|EvaluateScript|v8|V8\.|TimerFire|FireAnimationFrame|EventDispatch|RunMicrotasks|CompileScript|CompileCode|XHRReadyStateChange|ParseHTML|HTMLDocumentParser|LocalWindowProxy)/.test(n) ? 'script'
  : /(recalcStyle|updateStyle|UpdateLayoutTree|RecalculateStyles|ParseAuthorStyleSheet|performLayout|^Layout|UpdateLayout|InlineNode|HitTest|IntersectionObserver|ResizeObserver)/.test(n) ? 'layout'
  : /(Paint|Layerize|Commit|CompositingInputs|LayerTreeHost|UpdateLayer|ScrollLayer|Animation|BeginMainFrame|UpdateLifecycle|PrePaint|RasterTask|Rasterize)/.test(n) ? 'paint'
  : /(Decode|ResizeImage)/i.test(n) ? 'decode'
  : 'other'
function summarizeTrace(events, t0us, t1us) {
  const thr = new Map()
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') thr.set(e.pid + ':' + e.tid, e.args.name)
  // the page's renderer: the CrRendererMain with the most RunTask time in the window
  const busy = new Map()
  for (const e of events) if (e.ph === 'X' && e.name === 'RunTask' && thr.get(e.pid + ':' + e.tid) === 'CrRendererMain') busy.set(e.pid + ':' + e.tid, (busy.get(e.pid + ':' + e.tid) ?? 0) + (e.dur ?? 0))
  const main = [...busy].sort((a, b) => b[1] - a[1])[0]?.[0]
  const pid = main?.split(':')[0]
  const per = new Map()
  for (const e of events) { if (e.ph !== 'X' || e.dur == null) continue; const k = e.pid + ':' + e.tid; if (!per.has(k)) per.set(k, []); per.get(k).push(e) }
  const out = { main: { script: 0, layout: 0, paint: 0, decode: 0, gc: 0, other: 0, busy: 0 }, raster: 0, decodeOff: 0, gpu: 0, compositor: 0, top: {} }
  for (const [k, list] of per) {
    const tn = thr.get(k) ?? ''
    const isMain = k === main
    if (!isMain && String(k.split(':')[0]) !== String(pid) && !/^(CrGpuMain|VizCompositorThread)/.test(tn)) continue
    list.sort((a, b) => a.ts - b.ts || b.dur - a.dur)
    const stack = []
    for (const e of list) {
      if (e.ts < t0us || e.ts > t1us) continue
      while (stack.length && stack.at(-1).ts + stack.at(-1).dur <= e.ts) stack.pop()
      const parent = stack.at(-1)
      e._self = e.dur
      if (parent) parent._self -= e.dur
      stack.push(e)
    }
    for (const e of list) {
      if (e._self == null) continue
      const ms = Math.max(0, e._self) / 1000
      if (isMain) {
        if (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') { out.main.busy += e.dur / 1000; continue }
        const kd = KIND(e.name); out.main[kd] += ms; out.top[e.name] = (out.top[e.name] ?? 0) + ms
      } else if (/^CrGpuMain/.test(tn)) { if (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') out.gpu += e.dur / 1000 }
      else if (/^VizCompositorThread/.test(tn)) { if (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') out.compositor += e.dur / 1000 }
      else if (/CompositorTileWorker|ThreadPoolForegroundWorker|ThreadPoolBackgroundWorker|Compositor$/.test(tn)) {
        if (/RasterTask|Rasterize|TileManager|RasterBuffer/.test(e.name)) out.raster += ms
        if (/Decode/i.test(e.name)) out.decodeOff += ms
      }
    }
  }
  for (const k of Object.keys(out.main)) out.main[k] = Math.round(out.main[k])
  out.raster = Math.round(out.raster); out.decodeOff = Math.round(out.decodeOff); out.gpu = Math.round(out.gpu); out.compositor = Math.round(out.compositor)
  out.top = Object.fromEntries(Object.entries(out.top).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [k, Math.round(v)]))
  return out
}
// (an experiment, not a fix: every :has() rule taken out of the page's sheets before a scenario, to see what they cost)
const NOHAS = `(() => { let n = 0; const walk = list => { for (let i = list.length - 1; i >= 0; i--) { const r = list[i]; if (r.selectorText && r.selectorText.includes(':has(')) { list === r.parentStyleSheet?.cssRules ? r.parentStyleSheet.deleteRule(i) : r.parentRule.deleteRule(i); n++ } else if (r.cssRules) walk(r.cssRules) } }; for (const sh of document.styleSheets) { try { walk(sh.cssRules) } catch {} } return n })()`
async function scenario(p, name, body, { frames = true } = {}) {
  if (arg('exp-nohas', false)) { try { await p.ev(`window.__bench ? ${NOHAS} : 0`) } catch {} }
  process.stderr.write(`${p.tag} ${name}\n`)
  await p.ev(`window.__bench && (__bench.lt.length = 0, __bench.ev.length = 0, __bench.down = 0)`)
  const m0 = await metrics(p)
  const tdone = await traceStart(p)
  const tNow = await p.ev('window.__bench ? performance.now() : 0')
  const wall0 = Date.now()
  if (frames) await p.ev('__bench.rec()')
  let extra = {}
  try { extra = (await body()) ?? {} } catch (e) { extra = { error: String(e.message ?? e).slice(0, 160) } }
  const fr = frames ? await p.ev('__bench.stop()') : []
  const page = await p.ev(`({ lt: __bench.lt, ev: __bench.ev, heap: performance.memory?.usedJSHeapSize ?? 0, nodes: document.getElementsByTagName('*').length })`)
  const m1 = await metrics(p)
  const wall = Date.now() - wall0
  const ev = await traceStop(p, tdone)
  if (TRACE_DIR) { fs.mkdirSync(TRACE_DIR, { recursive: true }); fs.writeFileSync(`${TRACE_DIR}/${p.tag}-${name}.json`, JSON.stringify({ traceEvents: ev })) }
  // the trace's clock: find the window's start from the first event after tracing started
  let t0us = Infinity, t1us = 0
  for (const e of ev) if (e.ph === 'X' && e.ts) { if (e.ts < t0us) t0us = e.ts; if (e.ts > t1us) t1us = e.ts }
  const tr = summarizeTrace(ev, t0us, t1us)
  const lt = page.lt.filter(([s]) => s >= tNow)
  const tbt = lt.reduce((a, [, d]) => a + Math.max(0, d - 50), 0)
  const inter = page.ev.filter(e => e[1] >= tNow && /pointer|click|touch|key|mouse/.test(e[0]))
  const fs16 = fr.filter(d => d > 17.5).length, fs33 = fr.filter(d => d > 34).length
  const sorted = [...fr].sort((a, b) => a - b)
  return {
    name, wall,
    ...extra,
    longTasks: lt.length, longMax: Math.round(Math.max(0, ...lt.map(x => x[1]))), tbt: Math.round(tbt),
    inp: Math.round(Math.max(0, ...inter.map(e => e[2]))),
    frames: fr.length, over16: fs16, over33: fs33, p95: Math.round(sorted[Math.floor(sorted.length * 0.95)] ?? 0), worstFrame: Math.round(sorted.at(-1) ?? 0),
    task: Math.round((m1.TaskDuration - m0.TaskDuration) * 1000), script: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000),
    style: Math.round((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000), layout: Math.round((m1.LayoutDuration - m0.LayoutDuration) * 1000),
    layouts: m1.LayoutCount - m0.LayoutCount, styles: m1.RecalcStyleCount - m0.RecalcStyleCount,
    heapMB: +(m1.JSHeapUsedSize / 1048576).toFixed(1), nodes: page.nodes,
    tr,
  }
}

// ---- the run ----
async function runConfig(br, cfg) {
  const p = await openPage(br, cfg)
  p.tag = `${cfg.w}x${cfg.rate}${ADS ? '-ads' : ''}`
  const R = []
  const want = k => !ONLY || ONLY.includes(k)
  const quiet = (ms = 1500) => sleep(ms)
  const HOME = `!!document.querySelector('.ag-start') && document.querySelectorAll('.ag-pos').length > 0`
  // Home, cold (first visit) and warm (the same browser again)
  for (const kind of ['cold', 'warm']) {
    const r = await scenario(p, `home-${kind}`, async () => {
      const t0 = Date.now()
      await p.c.send(kind === 'cold' ? 'Page.navigate' : 'Page.reload', kind === 'cold' ? { url: BASE + '/' } : {})
      await sleep(300)
      await p.until(HOME, 60000)
      const ready = Date.now() - t0
      await sleep(5000)   // (the page settles: images, counts, jerseys)
      const v = await p.ev(`({ lcp: __bench.lcp, fcp: __bench.fcp, lt: __bench.lt, imgs: document.images.length })`)
      const tbt = v.lt.filter(([s]) => s >= v.fcp).reduce((a, [, d]) => a + Math.max(0, d - 50), 0)
      return { ready, lcp: Math.round(v.lcp), fcp: Math.round(v.fcp), loadTbt: Math.round(tbt), imgs: v.imgs }
    }, { frames: false })
    r.netKB = Object.fromEntries(Object.entries(p.net).map(([k, v]) => [k, k === 'n' ? v : Math.round(v / 1024)]))
    for (const k of Object.keys(p.net)) p.net[k] = 0
    R.push(r)
  }
  if (want('home')) {
    // sport switch there and back
    R.push(await scenario(p, 'sport-to-bball', async () => { await p.tap('.ag-sport-btn--bucket'); const ms = await p.ev(`__bench.when("document.querySelector('.ag-sport-btn--bucket.is-on') && document.querySelector('.ag-start') && document.querySelector('.ag-pos')")`); await quiet(2000); return { latency: Math.round(ms) } }))
    R.push(await scenario(p, 'sport-to-fball', async () => { await p.tap('.ag-sport-btn--nfl'); const ms = await p.ev(`__bench.when("document.querySelector('.ag-sport-btn--nfl.is-on') && document.querySelector('.ag-start') && document.querySelectorAll('.ag-pos').length > 4")`); await quiet(2000); return { latency: Math.round(ms) } }))
    // position taps: RB then QB back
    for (const pos of ['RB', 'WR', 'QB']) {
      R.push(await scenario(p, `pos-${pos}`, async () => {
        const sel = await p.ev(`(() => { const b = [...document.querySelectorAll('.ag-pos')].find(b => { const r = b.getBoundingClientRect(); return b.innerText.trim() === '${pos}' && r.width && r.left >= 0 && r.right <= innerWidth && r.top > 0 && r.bottom < innerHeight }); b.setAttribute('data-bench', '${pos}'); return true })()`)
        await p.tap(`.ag-pos[data-bench="${pos}"]`)
        const ms = await p.ev(`__bench.when("document.querySelector('.ag-pos[data-bench=\\"${pos}\\"]').classList.contains('ag-pos--on')")`)
        await quiet(1200); return { latency: Math.round(ms) }
      }))
    }
    R.push(await scenario(p, 'pool-alltime', async () => { await p.tap('.ag-mode--gold'); const ms = await p.ev(`__bench.when("document.querySelector('.ag-mode--gold.is-on')")`); await quiet(1200); return { latency: Math.round(ms) } }))
    R.push(await scenario(p, 'pool-current', async () => { await p.tap('.ag-mode:not(.ag-mode--gold)'); const ms = await p.ev(`__bench.when("document.querySelector('.ag-mode:not(.ag-mode--gold).is-on')")`); await quiet(1200); return { latency: Math.round(ms) } }))
    // scroll the whole of Home down and back up, like a thumb (touch) or a wheel
    R.push(await scenario(p, 'scroll', async () => {
      const x = p.mobile ? 195 : 640, y = p.mobile ? 600 : 500
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 5; i++) {
        const dir = pass ? -1 : 1
        if (p.mobile) {
          const y0 = dir > 0 ? 680 : 260, y1 = dir > 0 ? 260 : 680
          await p.c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] })
          for (let k = 1; k <= 10; k++) { await p.c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * k / 10 }] }); await sleep(16) }
          await p.c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
          await sleep(450)
        } else {
          for (let k = 0; k < 6; k++) { await p.c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: 100 * dir }); await sleep(40) }
          await sleep(300)
        }
      }
      const top = await p.ev(`Math.max(document.scrollingElement.scrollTop, ...[...document.querySelectorAll('*')].filter(e => e.scrollTop > 0).map(e => e.scrollTop), 0)`)
      return { scrolledBack: top < 5 }
    }))
  }
  if (want('spin')) {
    await p.ev(`(document.scrollingElement.scrollTop = 0, [...document.querySelectorAll('*')].filter(e => e.scrollTop > 0).forEach(e => e.scrollTop = 0))`)
    await sleep(500)
    R.push(await scenario(p, 'open-build', async () => {
      await p.tap('.ag-start')
      const ms = await p.ev(`__bench.when("document.querySelector('.spin-btn') && document.querySelector('.qb3d-l, .fig-3d, .silhouette-wrap, .spin-panel')", 30000)`)
      await quiet(2500); return { latency: Math.round(ms) }
    }))
    let spins = 0
    const SPINNING = `!!document.querySelector('.spin-blocker')`
    while (spins < SPINS) {
      const done = await p.ev(`!!document.querySelector('.ag-bc') || (document.querySelectorAll('.ag-slot').length > 0 && document.querySelectorAll('.ag-slot:not(.is-filled)').length === 0)`)
      if (done) break
      if (p.mobile && await p.ev(`!!document.querySelector('.drop-bar') && !document.querySelector('.drop-sheet.is-open')`)) { await p.tap('.drop-bar'); await p.until(`!!document.querySelector('.drop-sheet.is-open')`); await sleep(700) }
      const n = spins + 1
      R.push(await scenario(p, `spin-${n}`, async () => {
        await p.tap('.spin-btn')
        const start = await p.ev(`__bench.when(${JSON.stringify(SPINNING)}, 5000)`)
        const land = await p.ev(`__bench.when("!document.querySelector('.spin-blocker') && document.querySelectorAll('.attr-chip').length > 0", 20000)`)
        await sleep(300)
        return { latency: Math.round(start), landed: Math.round(land) }
      }))
      // pick: the first chip whose slot is still open
      R.push(await scenario(p, `pick-${n}`, async () => {
        await p.tap('.attr-chip')
        const ms = await p.ev(`__bench.when("document.querySelectorAll('.attr-chip').length === 0 || document.querySelectorAll('.ag-slot.is-filled').length >= ${n}", 5000)`)
        await sleep(1200)
        return { latency: Math.round(ms) }
      }))
      spins++
      if (await p.ev(`!!document.querySelector('.ag-bc')`)) {
        R.push(await scenario(p, 'build-complete', async () => { await p.ev(`__bench.when("!document.querySelector('.ag-bc')", 8000)`); return {} }))
        break
      }
    }
  }
  await p.close()
  return { cfg: p.tag, errors: p.errs.slice(0, 5), results: R }
}

function median(xs) { const s = xs.filter(x => typeof x === 'number').sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : undefined }
function merge(runs) {
  // per scenario name, the median of each number over the runs
  const out = []
  for (const r of runs[0].results) {
    const all = runs.map(x => x.results.find(y => y.name === r.name)).filter(Boolean)
    const m = {}
    for (const k of Object.keys(r)) {
      if (k === 'tr') { m.tr = { main: {}, raster: median(all.map(a => a.tr.raster)), decodeOff: median(all.map(a => a.tr.decodeOff)), gpu: median(all.map(a => a.tr.gpu)), compositor: median(all.map(a => a.tr.compositor)), top: r.tr.top }; for (const q of Object.keys(r.tr.main)) m.tr.main[q] = median(all.map(a => a.tr.main[q])) }
      else if (typeof r[k] === 'number') m[k] = median(all.map(a => a[k]))
      else m[k] = r[k]
    }
    out.push(m)
  }
  return out
}
function table(rows) {
  const cols = ['name', 'latency', 'landed', 'ready', 'lcp', 'loadTbt', 'inp', 'longTasks', 'longMax', 'tbt', 'frames', 'over16', 'over33', 'p95', 'worstFrame', 'task', 'script', 'style', 'layout', 'heapMB', 'nodes']
  const tcols = ['script', 'layout', 'paint', 'decode', 'gc']
  const head = [...cols, ...tcols.map(c => 'T.' + c), 'raster', 'gpu']
  const lines = [head.join('\t')]
  for (const r of rows) lines.push([...cols.map(c => r[c] ?? ''), ...tcols.map(c => r.tr?.main?.[c] ?? ''), r.tr?.raster ?? '', r.tr?.gpu ?? ''].join('\t'))
  return lines.join('\n')
}

const br = await browserWs()
const all = {}
for (const cfg of CFGS) {
  const runs = []
  for (let i = 0; i < RUNS; i++) {
    const r = await runConfig(br, cfg)
    if (r.errors.length) console.error(r.cfg, 'page errors:', r.errors)
    runs.push(r)
  }
  const tag = runs[0].cfg
  all[tag] = merge(runs)
  console.log(`\n== ${tag} (${RUNS} run${RUNS > 1 ? 's' : ''}, ads ${ADS ? 'on' : 'blocked'})`)
  console.log(table(all[tag]))
  const home = all[tag].find(x => x.name === 'home-cold'); if (home) console.log('home-cold net KB', JSON.stringify(home.netKB), 'top main-thread:', JSON.stringify(home.tr.top))
}
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(all, null, 1))
br.close()
process.exit(0)
