// A multi-year college save (football and basketball), checked year on year:
//   node scripts/cfb/class-turnover-check.mjs
// · a made-up player (gen) only ever first appears as a freshman (FR, or RS-FR in football) after season one;
//   a made-up upperclassman exists only in the first season's world
// · everyone who stays moves up exactly one class and keeps his name, school and spot
// · nobody with eligibility left disappears unless he was good enough to declare early
// · the seasons are deterministic: built twice from fresh data, every name is the same
import { createServer } from 'vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const vite = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const YEARS = 6
let fails = 0
const fail = m => { fails++; if (fails <= 25) console.log('  FAIL', m) }
const NEXT = { FR: 'SO', SO: 'JR', JR: 'SR', SR: 'GR' }
const up = y => { const s = String(y ?? 'SO').toUpperCase(), rs = s.startsWith('RS-'); return (rs ? 'RS-' : '') + NEXT[s.replace(/^RS-/, '')] }
try {
  for (const [sport, loadPath, sharedPath, loader, NEWOK] of [
    ['football', '/src/lib/cfbLoad.js', '/src/components/cfb/cfbShared.js', 'loadCFB', new Set(['FR', 'RS-FR'])],
    ['basketball', '/src/lib/cbbLoad.js', '/src/components/cbb/cbbShared.js', 'loadCBB', new Set(['FR'])],
  ]) {
    const L = await vite.ssrLoadModule(loadPath)
    const S = await vite.ssrLoadModule(sharedPath)
    const data = await L[loader]()
    const key = (pos, p) => `${pos}|${p.team}|${p.name}`
    const seasons = Array.from({ length: YEARS }, (_, k) => S.seasonData(data, k))
    const gen0 = Object.values(seasons[0].pools).flat().filter(p => p.gen).length
    let newGen = 0, carried = 0, genCarried = 0
    for (let k = 1; k < YEARS; k++) {
      const prev = new Map(), cur = new Map()
      for (const [pos, list] of Object.entries(seasons[k - 1].pools)) for (const p of list) prev.set(key(pos, p), p)
      for (const [pos, list] of Object.entries(seasons[k].pools)) for (const p of list) cur.set(key(pos, p), p)
      for (const [kk, p] of cur) {
        const was = prev.get(kk)
        if (was) {
          carried++; if (p.gen) genCarried++
          if (String(p.year).toUpperCase() !== up(was.year)) fail(`${sport} season ${k}: ${kk} went ${was.year} -> ${p.year}`)
          if (!!was.gen !== !!p.gen) fail(`${sport} season ${k}: ${kk} changed real/made-up`)
          continue
        }
        if (!p.gen) fail(`${sport} season ${k}: real player ${kk} appeared out of nowhere`)
        else { newGen++; if (!NEWOK.has(String(p.year).toUpperCase())) fail(`${sport} season ${k}: made-up ${kk} first appears as ${p.year}`) }
      }
      for (const [kk, p] of prev) if (!cur.has(kk)) {
        const b = String(p.year ?? 'SO').toUpperCase().replace(/^RS-/, '')
        if (!['SR', 'GR', '5TH'].includes(b) && (p.ovr ?? 0) < 85) fail(`${sport} season ${k}: ${kk} (${p.year}, ${p.ovr}) vanished`)
      }
    }
    // the same save built again from fresh data: the same names everywhere
    const fresh = { ...data, pools: Object.fromEntries(Object.entries(data.pools).map(([k, v]) => [k, v.map(p => ({ ...p }))])) }
    const names = s => Object.entries(s.pools).map(([pos, l]) => l.map(p => key(pos, p)).sort().join(',')).join(';')
    if (names(S.seasonData(fresh, YEARS - 1)) !== names(seasons[YEARS - 1])) fail(`${sport}: season ${YEARS - 1} names differ between two builds of the same save`)
    console.log(`${sport}: ${YEARS} seasons · ${gen0} made-up in season one · ${newGen} made-up newcomers after it · ${carried} carried over (${genCarried} made-up), each a class up with his name`)
  }
} finally { await vite.close() }
console.log(fails ? `\n${fails} FAILURES` : '\nOK: no made-up player first appears above freshman after season one; names and classes carry year to year')
process.exit(fails ? 1 : 0)
