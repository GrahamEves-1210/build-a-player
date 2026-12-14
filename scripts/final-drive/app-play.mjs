// 2M Drill in the real app, played like a player: Home → THE 2M DRILL → the QB build (spin and place) → the drive,
// every call made through the dock with real touch (phone) or the mouse (desktop), a spike and a kneel when the game
// offers them, to the final whistle. Screenshots of each snap, the frame times while the field plays, errors.
//   node scripts/final-drive/app-play.mjs <outDir> [phone|desktop]     (vite on $VITE_PORT, Chrome on $CDP_PORT)
import { writeFileSync, mkdirSync } from 'node:fs'
import { openTab } from './cdp.mjs'
const out = process.argv[2], kind = process.argv[3] ?? 'phone'
mkdirSync(out, { recursive: true })
const phone = kind === 'phone'
const tab = await openTab(`http://localhost:${process.env.VITE_PORT ?? 5371}/`, phone ? { w: 390, h: 844, dpr: 3, mobile: true } : { w: 1280, h: 800, dpr: 1, mobile: false })
const sleep = ms => new Promise(r => setTimeout(r, ms))
let shotN = 0
const shot = async name => { const b = await tab.shot(); const f = `${out}/${String(++shotN).padStart(3, '0')}-${name}.png`; writeFileSync(f, b); return f }
// the center of the first visible element matching a selector (and, optionally, whose text matches)
const where = (sel, text = null) => tab.eval(`(() => { const re = ${text ? `new RegExp(${JSON.stringify(text)}, 'i')` : 'null'}; let best = null, ba = 9e9; for (const el of document.querySelectorAll(${JSON.stringify(sel)})) { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || el.disabled || getComputedStyle(el).visibility === 'hidden') continue; if (re && !re.test(el.innerText || el.getAttribute('aria-label') || '')) continue; const a = r.width * r.height; if (a < ba) { ba = a; best = { x: r.x + r.width / 2, y: r.y + r.height / 2, h: innerHeight } } } return best })()`)
// bring it into view with a real swipe (phone) or the wheel (desktop), then tap/click it
async function press(sel, text = null, { wait = 4000 } = {}) {
  const t0 = Date.now()
  while (Date.now() - t0 < wait) {
    const p = await where(sel, text)
    if (p) {
      if (p.y < 40 || p.y > p.h - 30) {
        const dy = p.y - p.h * 0.55
        if (phone) await tab.swipe(195, Math.min(780, Math.max(120, 600)), Math.min(780, Math.max(80, 600 - dy)))
        else await tab.wheel(640, 400, dy)
        await sleep(450); continue
      }
      await tab.tap(p.x, p.y); return true
    }
    await sleep(200)
  }
  return false
}
const has = (sel, text = null) => where(sel, text).then(Boolean)
const log = []
const note = (...a) => { const s = a.join(' '); log.push(s); console.log(s) }

await tab.until('document.readyState === "complete"', 30000)
await sleep(2500)
await shot('home')
note('home loaded')
// the frame clock: every frame's gap while a field canvas is on the page
await tab.eval(`(() => { window.__ft = []; let last = 0; const f = t => { if (document.querySelector('.fd canvas, canvas.fd-field, .fd-field canvas')) { if (last) window.__ft.push(t - last); last = t } else last = 0; requestAnimationFrame(f) }; requestAnimationFrame(f); window.__errs = []; addEventListener('error', e => window.__errs.push(String(e.message))); addEventListener('unhandledrejection', e => window.__errs.push('rej ' + String(e.reason))) })()`)
if (!await press('button, [role=button], a, div', '^THE 2M DRILL')) { note('no 2M DRILL card'); await shot('no-card') }
await sleep(1500); await shot('menu')
if (!await press('.fd-cta', "PLAY TODAY|REPLAY")) note('no play button')
await sleep(2000); await shot('build')
// the build: spin, place, until RUN THE DRIVE is open
for (let i = 0; i < 20; i++) {
  if (await has('.sim-btn:not(.sim-btn-locked), .rcf-cta:not(.is-locked)', 'RUN THE DRIVE')) break
  if (await has('.drop-bar:not(.is-open)')) { await press('.drop-bar', 'SPIN'); await sleep(900) }
  if (!await has('.spin-btn')) { await press('.mobile-tab-bar .mtab'); await sleep(600) }
  const sp = await where('.spin-btn'); note('spin at', JSON.stringify(sp))
  if (!await press('.spin-btn')) { await sleep(600); continue }
  await sleep(2600)
  if (process.env.DEBUG) await shot(`spin-${i}`)
  if (!await press('.attr-chip, [class*="attr-chip"]', null, { wait: 6000 })) { note('no chip after spin', i); continue }
  await sleep(900)
}
await shot('built')
if (process.env.STOP === 'build') { await tab.close(); process.exit(0) }
if (!await press('.sim-btn, .rcf-cta, button', 'RUN THE DRIVE')) note('no RUN THE DRIVE')
await sleep(1800); await shot('intro')
if (!await press('.fd-cta', 'TAKE THE FIELD')) note('no TAKE THE FIELD')
await sleep(2500); await shot('game-start')
// the drive: decide every snap through the dock
let spiked = false, kneeled = false, n = 0, passes = 0, runs = 0, last = ''
const T0 = Date.now()
while (n < 120 && Date.now() - T0 < 25 * 60e3) {
  if (await has('.fd--end')) break
  const dock = await tab.eval(`(() => { const d = document.querySelector('.fd-dock'); if (!d) return null; const b = [...d.querySelectorAll('button')]; return { text: d.innerText.replace(/\\s+/g, ' ').slice(0, 160), busy: b.length > 0 && b.every(x => x.disabled), keys: b.filter(x => !x.disabled).map(x => x.innerText.split('\\n')[0]).slice(0, 14) } })()`)
  if (!dock || dock.busy) { await sleep(400); continue }
  const k = dock.keys.join('|')
  let did = null
  if (/KICK IT DEEP/.test(k)) did = (await press('.fd-key', 'KICK IT DEEP')) && 'kickoff'
  else if (/^KICK IT|\|KICK IT\b/.test(k) && /GO FOR TWO/.test(k)) did = (await press('.fd-key', '^KICK IT')) && 'extra point'
  else if (/DEFENSE/.test(dock.text) && /PREVENT|BLITZ|SOFT|ZONE|LOAD/i.test(k)) did = (await press('.fd-dock .fd-key', process.env.DEFPICK ?? null)) && 'defense'
  else if (dock.keys.includes('SPIKE IT') && !spiked) { did = (await press('.fd-key', 'SPIKE IT')) && 'SPIKE'; spiked = !!did }
  else if (dock.keys.includes('KNEEL') && !kneeled) { did = (await press('.fd-key', '^KNEEL')) && 'KNEEL'; kneeled = !!did }
  else if (dock.keys.includes('FIELD GOAL') && /4th|4TH/.test(dock.text)) did = (await press('.fd-key', 'FIELD GOAL')) && 'field goal'
  else if (dock.keys.includes('PUNT') && /4th|4TH/.test(dock.text) && !dock.keys.includes('FIELD GOAL')) did = (await press('.fd-key', '^PUNT')) && 'punt'
  else if (dock.keys.includes('PASS') && dock.keys.includes('RUN')) {
    if ((passes + runs) % 3 === 2) { await press('.fd-key--fam', '^RUN'); await sleep(500); did = (await press('.fd-mini')) && 'run'; runs++ }
    else { await press('.fd-key--fam', '^PASS'); await sleep(500); const men = await tab.eval(`document.querySelectorAll('.fd-man-main').length`); await press('.fd-man-main', null); await sleep(300); await shot(`pass-call-${n}`); did = (await press('.fd-snap')) && 'pass to a man'; passes++ }
  } else if (dock.keys.some(x => /SNAP/.test(x))) did = (await press('.fd-snap')) && 'snap'
  if (!did) { await shot(`stuck-${n}`); note('stuck on', JSON.stringify(dock)); await press('.fd-back'); await sleep(800); if (last === k) break; last = k; continue }
  n++; note(`${n}. ${did} · ${dock.text.slice(0, 90)}`)
  await sleep(1200); await shot(`snap-${n}-${did.replace(/\W+/g, '-')}`)
  // SPIKETEST: the game in progress is saved; put the player behind with the clock running, reopen the mode (the game
  // comes back as it was) and spike it through the dock
  if (process.env.SPIKETEST && n === 1) {
    await sleep(2500)
    const k = await tab.eval(`(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); try { const v = JSON.parse(localStorage.getItem(k)); if (v && v.s && v.run && v.s.score) return k } catch {} } return null })()`)
    note('live save', k)
    await tab.eval(`(() => { const k = ${JSON.stringify(k)}, v = JSON.parse(localStorage.getItem(k)); const s = v.s; s.pos = 0; s.phase = 'play'; s.score = [s.score[0], s.score[0] + 4]; s.run = true; s.down = 1; s.ytg = 10; s.t = 75; s.per = 4; localStorage.setItem(k, JSON.stringify(v)) })()`)
    await tab.send('Page.reload'); await sleep(4000)
    await press('button, [role=button], a, div', '^THE 2M DRILL'); await sleep(2500)
    await shot('spike-before')
    const ok = await press('.fd-key', 'SPIKE IT')
    note('SPIKE pressed', ok)
    await sleep(4500); await shot('spike-after')
    const after = await tab.eval(`document.querySelector('.fd-sb')?.innerText.replace(/\\s+/g, ' ') + ' | ' + (document.querySelector('.fd-dock')?.innerText.replace(/\\s+/g, ' ').slice(0, 120) ?? '')`)
    note('after the spike:', after)
    note('page errors', JSON.stringify(await tab.eval('window.__errs ?? []')), 'console', JSON.stringify(tab.logs.slice(0, 10)))
    writeFileSync(`${out}/log.txt`, log.join('\n'))
    await tab.close(); process.exit(0)
  }
}
await sleep(2500)
await shot('end')
const endText = await tab.eval(`document.querySelector('.fd--end')?.innerText.replace(/\\s+/g, ' ').slice(0, 300) ?? null`)
const store = await tab.eval(`(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/fd|drive|2m/i.test(k)) o[k] = localStorage.getItem(k).slice(0, 300) } return o })()`)
const ft = await tab.eval(`(() => { const a = (window.__ft ?? []).slice(5).sort((x, y) => x - y); if (!a.length) return null; const q = p => a[Math.floor(a.length * p)]; return { frames: a.length, mean: a.reduce((s, v) => s + v, 0) / a.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: a[a.length - 1], over20: a.filter(v => v > 20).length } })()`)
const errs = await tab.eval('window.__errs')
note('END', endText)
note('store', JSON.stringify(store))
note('frame times (ms)', JSON.stringify(ft))
note('page errors', JSON.stringify(errs), 'console', JSON.stringify(tab.logs.slice(0, 10)))
note(`spiked ${spiked} kneeled ${kneeled} decisions ${n} passes ${passes} runs ${runs}`)
writeFileSync(`${out}/log.txt`, log.join('\n'))
await tab.close()
