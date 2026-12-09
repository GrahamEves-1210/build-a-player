// QA: an era career that played for a city's second club (a save from joiner.mjs), opened in the browser: no word
// joiner (U+2060) in the page's text, its attributes, a canvas's words or the clipboard, on the website (app=0) or the
// app look (app=1). Walks the career's tabs and the season years. Needs the dev server on PORT.
//   node scripts/eras/qa/joiner-web.mjs <save.json> <outDir> [app=0] [port=5277]
import fs from 'node:fs'
import { launch, sleep } from '../../rail-audit/cdp.mjs'
const [savePath, outDir, appArg = '0', port = '5277'] = process.argv.slice(2)
const app = appArg === '1'
const save = JSON.parse(fs.readFileSync(savePath, 'utf8'))
const sport = save.sport, key = `bap_career_${sport}_guest`, path = sport === 'bucket' ? '/bucket/career' : '/career'
fs.mkdirSync(outDir, { recursive: true })
const preload = `${app ? 'window.androidBridge = { postMessage(){} };' : ''} try { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(JSON.stringify(save))}); sessionStorage.setItem('__seeded', '1') } localStorage.setItem('bap_onboarded', '1') } catch (e) {}
  window.__clip = []; try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__clip.push(t); return Promise.resolve() } }, configurable: true }) } catch (e) {}`
const B = await launch({ width: 390, height: 844, mobile: true, preload })
const tag = app ? 'app' : 'web'
let n = 0
const shot = async name => fs.writeFileSync(`${outDir}/joiner-${tag}-${String(++n).padStart(2, '0')}-${name}.png`, await B.screenshot())
const scan = () => B.evaluate(`(() => {
  const WJ = String.fromCharCode(0x2060), out = []
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let t; while ((t = w.nextNode())) if (t.data.includes(WJ)) out.push('text: ' + t.data.slice(0, 60))
  for (const el of document.querySelectorAll('*')) for (const a of el.attributes) if (a.value.includes(WJ)) out.push('attr ' + a.name + ': ' + a.value.slice(0, 60))
  if (document.title.includes(WJ)) out.push('title')
  return { hits: out.slice(0, 10), n: out.length, raiders: /Raiders|Jets|Chargers|Clippers|Nets|\\(Green\\)|\\(Black\\)|Long Island|\\bLA\\b/.test(document.body.innerText), second: /\\(Green\\)|\\(Black\\)|Long Island/.test(document.body.innerText) }
})()`)
await B.goto(`http://localhost:${port}${path}`)
await sleep(7000)
await B.evaluate(`(() => { const el = [...document.querySelectorAll('button, [role=button], .cr-slot, .cr-slot-main, [class*=cr-slot]')].find(e => /COLE NORWOOD/i.test(e.innerText) && !/DELETE/.test(e.innerText)); (el?.querySelector('button') ?? el)?.click(); return !!el })()`)
await sleep(3500)
await shot('open')
const seen = []
const r0 = await scan(); seen.push(['open', r0])
// every tab and button that reads a career's history (CAREER, the years, PAST, HISTORY, RECORDS, LEGACY, SEASONS)
const buttons = () => B.evaluate(`[...document.querySelectorAll('button, [role=button], [role=tab]')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !b.disabled }).map((b, i) => { b.dataset.qa = i; return { i, t: (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 40) } })`)
const click = i => B.evaluate(`(() => { const b = document.querySelector('[data-qa="${i}"]'); b.scrollIntoView({ block: 'center' }); b.click(); return true })()`)
const done = new Set()
console.log('buttons', (await buttons()).map(b => b.t).filter(Boolean).join(' | ').slice(0, 600))
for (let round = 0; round < 3; round++) {
  for (const b of await buttons()) {
    if (done.has(b.t) || !/^(CAREER|PLAYER|TEAM|SEASON|SEASONS|HISTORY|RECORDS|LEGACY|PAST|TROPHIES|HONORS|LEAGUE|THE FULL TOP \d+|\d{4}(-\d\d)?( \d+–\d+)?)$/i.test(b.t)) continue
    done.add(b.t)
    const live = (await buttons()).find(x => x.t === b.t)
    if (!live) continue
    await click(live.i); await sleep(1300)
    const r = await scan(); seen.push([b.t, r])
    if (done.size <= 3 || (r?.second && !seen.slice(0, -1).some(([, x]) => x?.second))) await shot(b.t.replace(/[^A-Za-z0-9]+/g, '-'))
  }
}
// a canvas's words, the clipboard and a text node made from an era club's name
const probe = await B.evaluate(`(async () => {
  const WJ = String.fromCharCode(0x2060), name = 'New York' + WJ + ' Jets'
  // (the clean build's term map draws the era club by its own place; without it, the plain name)
  const cv = document.createElement('canvas').getContext('2d'), want = globalThis.__appSafe ? globalThis.__appSafe(name) : 'New York Jets'
  await navigator.clipboard.writeText('Traded to the ' + name)
  return { termMap: !!globalThis.__appSafe, mapped: want, mappedClean: !want.includes(WJ), canvasSame: cv.measureText(want).width === cv.measureText(name).width, clip: window.__clip.map(t => t.includes(WJ)), node: document.createTextNode(name).data.includes(WJ) }
})()`)
const bad = seen.filter(([, r]) => r?.n)
console.log(tag, 'views', seen.length, 'with a joiner', bad.length, JSON.stringify(bad.slice(0, 4)), '| a club name shown', seen.some(([, r]) => r?.raiders), '| probe', JSON.stringify(probe), '| errors', JSON.stringify(B.errors?.slice?.(0, 3) ?? []))
await B.close?.()
process.exit(0)
