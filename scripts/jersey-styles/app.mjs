// The build screen in the clean app with a finished QB build, once per jersey-icon style (dev server on 5211 in
// app mode: VITE_CLEAN=1 npx vite --mode app --port 5211). Writes <outBase>/app-<style>.png (390 x 844 at 3x).
//   node scripts/jersey-styles/app.mjs [outBase]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { launch, sleep } from '../rail-audit/cdp.mjs'

const out = process.argv[2] || `${process.env.HOME}/Desktop/BAP-Jersey-Icons`
const PORT = process.env.PORT || 5211
const NAME = { 0: 'current', a: 'A-faithful', b: 'B-bold' }
mkdirSync(out, { recursive: true })
const seed = readFileSync(new URL('../rail-audit/seed.js', import.meta.url), 'utf8')
// the App Store shot's build: the same QBs at the same slots
const PICK = { processing: 'Patrick Mahomes', accuracy: 'Jared Goff', arm: 'Josh Allen', legs: 'Jalen Hurts', vision: 'Joe Burrow',
  leadership: 'Dak Prescott', playmaking: 'Caleb Williams', size: 'Justin Herbert', 'pocket-presence': 'Brock Purdy' }

for (const s of ['0', 'a', 'b']) {
  const b = await launch({ width: 390, height: 844, mobile: true, dpr: 3 })
  try {
    await b.goto(`http://localhost:${PORT}/?jersey=${s}`)
    await sleep(3000)
    await b.evaluate(seed)
    await b.evaluate(`(async () => { await window.__RASeed.build('qb'); const p = JSON.parse(localStorage.getItem('bap_progress'));
      const { QBS } = await import('/src/data/qbs.js'); const HS = (await import('/src/data/headshots.json?import')).default; const want = ${JSON.stringify(PICK)};
      for (const [t, name] of Object.entries(want)) { const q = QBS.find(x => x.name === name); if (!q) continue
        p.build[t] = { type: t, val: q.attrs[t], qb: q.short, qbFull: q.name, photo: '/headshots/' + HS[q.name] + '.webp', teamColor: q.color, teamColor2: q.color2, skinColor: q.skin, number: q.number, team: q.team, captain: q.captain ?? false } }
      localStorage.setItem('bap_progress', JSON.stringify(p)); return 1 })()`)
    await b.goto(`http://localhost:${PORT}/?jersey=${s}`)
    await sleep(3500)
    // Home's CONTINUE resumes the saved build
    const hit = await b.evaluate(`(() => { const el = [...document.querySelectorAll('button, a, [role=button]')].find(e => /continue/i.test(e.textContent || '')); if (!el) return 0; el.click(); return 1 })()`)
    await sleep(4000)
    writeFileSync(`${out}/app-${NAME[s]}.png`, await b.screenshot())
    console.log(s, hit ? 'continued' : 'no continue button', b.errors.slice(0, 3))
  } finally { await b.close() }
}
