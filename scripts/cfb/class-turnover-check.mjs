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
const YEARS = Number(process.env.YEARS) || 6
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
    let redshirts = 0, portal = 0, newGen = 0, carried = 0, genCarried = 0
    for (let k = 1; k < YEARS; k++) {
      const prev = new Map(), cur = new Map()
      for (const [pos, list] of Object.entries(seasons[k - 1].pools)) for (const p of list) prev.set(key(pos, p), p)
      for (const [pos, list] of Object.entries(seasons[k].pools)) for (const p of list) cur.set(key(pos, p), p)
      for (const [kk, p] of cur) {
        const was = prev.get(kk)
        if (was) {
          carried++; if (p.gen) genCarried++
          const redshirt = sport === 'football' && p.gen && String(was.year).toUpperCase() === 'FR' && String(p.year).toUpperCase() === 'RS-FR'   // (a made-up freshman who sat took a redshirt)
          if (redshirt) redshirts++
          else if (String(p.year).toUpperCase() !== up(was.year)) fail(`${sport} season ${k}: ${kk} went ${was.year} -> ${p.year}`)
          if (!!was.gen !== !!p.gen) fail(`${sport} season ${k}: ${kk} changed real/made-up`)
          continue
        }
        if (!p.gen) fail(`${sport} season ${k}: real player ${kk} appeared out of nowhere`)
        else { newGen++; if (!NEWOK.has(String(p.year).toUpperCase())) fail(`${sport} season ${k}: made-up ${kk} first appears as ${p.year}`) }
      }
      for (const [kk, p] of prev) if (!cur.has(kk)) {
        const b = String(p.year ?? 'SO').toUpperCase().replace(/^RS-/, '')
        if (p.gen && !['SR', 'GR', '5TH'].includes(b) && (p.ovr ?? 0) < 85) { portal++; continue }   // (a made-up reserve beaten out for his spot: out through the portal)
        if (!['SR', 'GR', '5TH'].includes(b) && (p.ovr ?? 0) < 85) fail(`${sport} season ${k}: ${kk} (${p.year}, ${p.ovr}) vanished`)
      }
    }
    // who takes over when a starter leaves, and how strong programs stay
    const subOf = (pos, p) => (pos === 'dl' ? p.subpos ?? 'edge' : pos === 'db' ? p.subpos ?? 'cb' : pos)
    const startsN = { qb: 1, rb: 1, te: 1, wr: 3, edge: 2, dt: 1, cb: 2, s: 1 }
    const isStarter = (pos, p) => sport === 'basketball' ? !!p.starter : (p.depth ?? 1) <= (startsN[subOf(pos, p)] ?? 1)
    const starters = s => { const m = new Map(); for (const [pos, l] of Object.entries(s.pools)) for (const p of l) if (isStarter(pos, p)) m.set(key(pos, p), { pos, p }); return m }
    // (a program's tier by its first-season starters: the top quarter, the middle half, the bottom quarter)
    const teamAvg = s => { const t = {}; for (const { p } of starters(s).values()) (t[p.team] ??= []).push(p.ovr ?? 0); return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length])) }
    const a0 = teamAvg(seasons[0]), order = Object.keys(a0).sort((a, b) => a0[b] - a0[a]), q = Math.floor(order.length / 4)
    const tierOf = Object.fromEntries(order.map((t, i) => [t, i < q ? 'top' : i >= order.length - q ? 'bottom' : 'middle']))
    const tiers = ['top', 'middle', 'bottom']
    const strength = seasons.map(s => { const a = teamAvg(s), out = {}; for (const tr of tiers) { const v = Object.entries(a).filter(([t]) => tierOf[t] === tr).map(([, x]) => x); out[tr] = v.reduce((x, y) => x + y, 0) / v.length } return out })
    const fresh = { all: [0, 0], top: [0, 0], middle: [0, 0], bottom: [0, 0] }, freshLater = [0, 0], byYear = []
    for (let k = 1; k < YEARS; k++) {
      const before = starters(seasons[k - 1]), now = starters(seasons[k])
      const prevKeys = new Set(Object.entries(seasons[k - 1].pools).flatMap(([pos, l]) => l.map(p => key(pos, p))))
      let yr = [0, 0]
      for (const [kk, { p }] of now) {
        if (before.has(kk)) continue   // (the same man starting again)
        const fr = !prevKeys.has(kk)    // a newcomer: this year's signee
        for (const b of [fresh.all, yr, ...(k >= 2 ? [freshLater, fresh[tierOf[p.team]]] : [])]) { b[1]++; if (fr) b[0]++ }
      }
      byYear.push(yr)
    }
    const pct = ([a, b]) => b ? Math.round(100 * a / b) : 0
    // (season one is the first-season world turning over: its rooms have no backups at WR or on defense, so whoever replaces a departed starter there is a freshman. From season two on every room has its reserves)
    console.log(`  new starters who are freshmen: season 1 ${pct(byYear[0])}% · season 2 on ${pct(freshLater)}% (${freshLater[0]} of ${freshLater[1]}; top programs ${pct(fresh.top)}%, middle ${pct(fresh.middle)}%, bottom ${pct(fresh.bottom)}%) · by season ${byYear.map((x, i) => `${i + 1}: ${pct(x)}%`).join(", ")}`)
    console.log(`  starters' average overall by season (top / middle / bottom programs): ${strength.map((x, i) => `${i}: ${tiers.map(t => x[t].toFixed(1)).join('/')}`).join(' · ')}`)
    const lead = sport === 'football' ? 'qb' : 'guard'
    for (const k of [2, YEARS - 1]) console.log(`  season ${k} best ${lead} starters: ${seasons[k].pools[lead].filter(p => isStarter(lead, p)).sort((a, b) => b.ovr - a.ovr).slice(0, 6).map(p => `${p.name} ${p.team} ${p.year}${p.gen ? '*' : ''} ${p.ovr}`).join(' | ')}  (* made-up)`)
    const LIM = sport === 'football' ? 25 : 40
    if (pct(freshLater) > LIM || pct(freshLater) < 5) fail(`${sport}: ${pct(freshLater)}% of new starters from season 2 on are freshmen (want 5-${LIM}%)`)
    // (football: a weak program plays its freshmen sooner. Not checked in basketball, where the blue bloods start one-and-done freshmen)
    if (sport === 'football' && !(pct(fresh.top) <= pct(fresh.bottom))) fail(`${sport}: freshmen start more often at top programs (${pct(fresh.top)}%) than weak ones (${pct(fresh.bottom)}%)`)
    for (const t of tiers) { const d = strength[YEARS - 1][t] - strength[0][t]; if (Math.abs(d) > 4) fail(`${sport}: ${t} programs drift ${d.toFixed(1)} overall over ${YEARS} seasons`) }
    if (!(strength[YEARS - 1].top > strength[YEARS - 1].middle && strength[YEARS - 1].middle > strength[YEARS - 1].bottom)) fail(`${sport}: program tiers no longer in order by season ${YEARS - 1}`)
    // the same save built again from fresh data: the same names everywhere
    const again = { ...data, pools: Object.fromEntries(Object.entries(data.pools).map(([k, v]) => [k, v.map(p => ({ ...p }))])) }
    const names = s => Object.entries(s.pools).map(([pos, l]) => l.map(p => key(pos, p)).sort().join(',')).join(';')
    if (names(S.seasonData(again, YEARS - 1)) !== names(seasons[YEARS - 1])) fail(`${sport}: season ${YEARS - 1} names differ between two builds of the same save`)
    console.log(`${sport}: ${YEARS} seasons · ${gen0} made-up in season one · ${newGen} made-up newcomers after it · ${carried} carried over (${genCarried} made-up), each a class up with his name · ${redshirts} redshirts · ${portal} made-up reserves out through the portal`)
  }
} finally { await vite.close() }
console.log(fails ? `\n${fails} FAILURES` : '\nOK: no made-up player first appears above freshman after season one; names and classes carry year to year')
process.exit(fails ? 1 : 0)
