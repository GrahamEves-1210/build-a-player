// QA: play a Career in the browser (app look, 390x844) from a save written by save-at.mjs, season after season,
// screenshots along the way, then retire it (RETIRE, the sheet's yes). Needs the dev server on PORT.
//   node scripts/eras/qa/ui-play.mjs <save.json> <outDir> <tag> [seasonsToPlay=2] [port=5276]
import fs from 'node:fs'
import { launch, sleep } from '../../rail-audit/cdp.mjs'
const [savePath, outDir, tag, playArg = '2', port = '5276'] = process.argv.slice(2)
const save = JSON.parse(fs.readFileSync(savePath, 'utf8'))
const sport = save.sport, key = `bap_career_${sport}_guest`, path = sport === 'bucket' ? '/bucket/career' : '/career'
fs.mkdirSync(outDir, { recursive: true })
// (the app: Capacitor reads the Android bridge and reports a native platform)
const preload = `window.androidBridge = { postMessage(){} }; try { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(JSON.stringify(save))}); sessionStorage.setItem('__seeded', '1') } localStorage.setItem('bap_onboarded', '1') } catch (e) {}`
const B = await launch({ width: 390, height: 844, mobile: true, preload })
let n = 0
const shot = async name => { const f = `${outDir}/${tag}-${String(++n).padStart(3, '0')}-${name.replace(/[^A-Za-z0-9]+/g, '-').slice(0, 40)}.png`; fs.writeFileSync(f, await B.screenshot()); return f }
await B.goto(`http://localhost:${port}${path}`)
await sleep(6000)
const state = () => B.evaluate(`(() => { try { const c = JSON.parse(localStorage.getItem(${JSON.stringify(key)})); return { seasons: c?.seasons?.length ?? -1, phase: c?.phase, retired: !!c?.retired, season: c?.season } } catch (e) { return null } })()`)
const buttons = () => B.evaluate(`[...document.querySelectorAll('button, [role=button], .ag-ring')].filter(b => { const r = b.getBoundingClientRect(); const s = getComputedStyle(b); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !b.disabled }).map((b, i) => { b.dataset.qa = i; return { i, t: (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 60), cls: String(b.className).slice(0, 80) } })`)
const click = i => B.evaluate(`(() => { const b = document.querySelector('[data-qa="${i}"]'); b.scrollIntoView({ block: 'center' }); b.click(); return true })()`)
const heading = () => B.evaluate(`(document.querySelector('.ag-eyebrow')?.innerText || document.title).slice(0, 40)`)
const s0 = await state()
const goal = s0.seasons + Number(playArg)
console.log('start', JSON.stringify(s0), 'goal', goal)
await shot('loaded')
// (the save slots: open his)
await B.evaluate(`(() => { const el = [...document.querySelectorAll('.cr-slot, .cr-slot-main, [class*=cr-slot]')].find(e => /COLE NORWOOD/i.test(e.innerText)); (el?.querySelector('button') ?? el)?.click(); return !!el })()`)
await sleep(3000)
let last = '', same = 0, steps = 0, shotsAt = new Set()
const SKIP = /SHARE|SAVE THE IMAGE|SAVES|MENU|BACK|CLOSE|SETTINGS|UNRETIRE|NEW CAREER|^$|HOW TO|NO COMMENT/i
while (steps++ < 1500) {
  const st = await state()
  if (st?.retired) { await sleep(2500); await shot('retired'); break }
  const bs = await buttons()
  const txt = bs.map(b => b.t).join('|')
  if (txt === last) same++; else { same = 0; last = txt }
  const h = await heading()
  if (!shotsAt.has(`${st?.seasons}-${h}`) && /SEASON|DRAFT|OFFSEASON|CONTRACT|PLAYOFF|STARTING|THE OFFENSE|THE DEFENSE|TEAM/i.test(h)) { shotsAt.add(`${st?.seasons}-${h}`); await shot(`s${st?.seasons}-${h}`) }
  // (once a season: the team's tab (the formation), the career's, back to the season)
  if (st && !shotsAt.has(`tabs-${st.seasons}`) && bs.some(b => b.t === 'TEAM') && bs.some(b => b.t === 'SEASON')) {
    shotsAt.add(`tabs-${st.seasons}`)
    for (const tab of ['TEAM', 'PLAYER', 'CAREER', 'SEASON']) { const b = (await buttons()).find(x => x.t === tab); if (b) { await click(b.i); await sleep(1200); if (tab !== 'SEASON') { await shot(`s${st.seasons}-tab-${tab}`); await B.evaluate(`(() => { const h = document.querySelector('.cr-hub') ?? document.scrollingElement; h.scrollTo(0, 99999); return true })()`); await sleep(700); await shot(`s${st.seasons}-tab-${tab}-end`); await B.evaluate(`(() => { const h = document.querySelector('.cr-hub') ?? document.scrollingElement; h.scrollTo(0, 0); return true })()`) } } }
    continue
  }
  let pick = null
  if (st && st.seasons >= goal && st.phase !== 'season') pick = bs.find(b => /^RETIRE$|HANG IT UP/.test(b.t)) ?? bs.find(b => /^RETIRE\b/i.test(b.t) && /ll-leave|ghost/.test(b.cls))
  if (pick && /^RETIRE$/.test(pick.t)) { await click(pick.i); await sleep(800); await shot('retire-ask'); const bs2 = await buttons(); const yes = bs2.find(b => /ll-leave/.test(b.cls)) ?? bs2.find(b => /RETIRE/i.test(b.t) && b.i !== pick.i); console.log('retire sheet buttons', JSON.stringify(bs2.map(b => b.t))); if (yes) { await click(yes.i); await sleep(3000); await shot('after-retire'); console.log('after', JSON.stringify(await state())) } break }
  pick ??= bs.find(b => /HANG IT UP/.test(b.t))
  pick ??= bs.find(b => /ag-ring/.test(b.cls))
  pick ??= bs.find(b => /ag-btn--gold|tk-intro-go|ag-cta/.test(b.cls) && !SKIP.test(b.t))
  pick ??= bs.find(b => /^SIGN|ACCEPT|RE-SIGN/i.test(b.t))
  pick ??= bs.find(b => /cr-offer/.test(b.cls))
  pick ??= bs.find(b => /sm-option|cr-opt|cr-choice|mo-opt|scn/.test(b.cls))
  if (!pick || same > 6) { console.log('stuck at', h, JSON.stringify(st), JSON.stringify(bs.slice(0, 40))); await shot('stuck'); break }
  await click(pick.i)
  await sleep(450)
}
console.log('end', JSON.stringify(await state()), 'errors', JSON.stringify(B.errors?.slice?.(0, 5) ?? []))
await B.close?.()
process.exit(0)
