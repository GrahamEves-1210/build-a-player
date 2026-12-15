// node play.cjs <POS> <W> <H> [spins=9]: plays a build like a player; shots/<pos>-<W>-{empty,mid,end}.png (figure only) + -screen.png
const { chromium } = require('playwright')
const [POS, W, H, N] = [process.argv[2], +process.argv[3] || 1280, +process.argv[4] || 800, +(process.argv[5] || 9)]
;(async () => {
  const b = await chromium.launch(); const mobile = W < 600
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: mobile, isMobile: mobile })
  const p = await ctx.newPage(); const tag = `shots/${POS.toLowerCase()}-${W}`
  await p.addInitScript(seed => { let a = seed >>> 0; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }, +(process.env.SEED || 11))
  let errs = 0; p.on('pageerror', e => { errs++; console.log('PAGEERROR', e.message.slice(0, 200)) })
  const hit = async l => mobile ? l.tap() : l.click()
  await p.goto('http://localhost:5199/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200)
  await hit(p.locator('.ag-pos', { hasText: new RegExp(`^${POS}$`) }).first()); await p.waitForTimeout(400)
  await hit(p.locator('.ag-start').first()); await p.waitForTimeout(2500)
  const figShot = async name => { const st = await p.addStyleTag({ content: '.cz-card, .cz-drop-hint, .sil-wrap > svg, .cz-layer { visibility: hidden !important; }' }); await p.waitForTimeout(250)
    await p.locator('.sil-wrap').first().screenshot({ path: `${tag}-${name}.png` }); await st.evaluate(e => e.remove()) }
  await figShot('empty')
  const remaining = () => p.evaluate(() => (document.body.innerText.match(/(\d+)\s+SLOTS?\s+REMAINING/) || [])[1] ?? 'done')
  let picks = 0
  for (let i = 0; i < N; i++) {
    const bar = p.locator('.drop-bar').first()
    if (await bar.count() && (await bar.getAttribute('aria-expanded')) === 'false') { await bar.press('Enter'); await p.waitForTimeout(900) }
    const sb = p.locator('button.spin-btn').first(); const bb = await sb.boundingBox().catch(() => null)
    if (!bb) { console.log('no spin button at', i); break }
    await hit(sb); await p.waitForTimeout(4300)
    const chips = p.locator('.attr-chip'); const n = await chips.count(); let done = false
    for (let k = 0; k < n && !done; k++) {
      const before = await remaining(); const c = chips.nth(k)
      await c.scrollIntoViewIfNeeded().catch(() => {}); await hit(c).catch(() => {}); await p.waitForTimeout(900)
      if ((await remaining()) !== before) { done = true; picks++ }
    }
    if (!done) { console.log(i, 'nothing picked'); break }
    await p.waitForTimeout(600); if (i === 3) await figShot('mid')
  }
  await p.waitForTimeout(1500); await p.screenshot({ path: `${tag}-screen.png` }); await figShot('end')
  console.log(POS, W, 'picks', picks, 'pageerrors', errs); await b.close()
})()
