// HIGH SCHOOL stat audit (owner 12-19: "I shot 36.8% from 3 in HS with Kispert jumpshot? ... make these hs stats real
// life equivalent"): fixed builds, every trait at one grade (F, C, B, A, S on the NBA/NFL scale, before the college gap),
// plus real players' traits (a Kispert jump shot on an all-C guard, Curry's whole build, a Klay build, a Wemby-like big),
// each played through many junior and senior seasons at made-up schools. Prints the average season line by build and
// year, to hold against real varsity numbers (MaxPreps leaders, top recruits' high school lines).
// Run from the repo root:  node scripts/hs/stat-audit.mjs [seasons per build] [hoops|football]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const load = p => server.ssrLoadModule(p)
const N = Number(process.argv.find(a => /^\d+$/.test(a)) ?? 120)
const ONLY = process.argv.find(a => a === 'hoops' || a === 'football')
const { newSchool } = await load('/src/lib/hsSchool.js')
const GR = { F: 0, D: 1, C: 3, B: 6, A: 9, 'A+': 10, S: 11 }
const f1 = v => (Number.isFinite(v) ? v.toFixed(1) : '-')
const pad = (s, n) => String(s).padEnd(n)

// ── basketball ──
if (ONLY !== 'football') {
  const H = await load('/src/lib/hs/hoops.js')
  const { GUARD_TYPES, NBA_GUARD_PLAYERS } = await load('/src/data/nba-guards.js')
  const { BIG_TYPES, NBA_BIG_PLAYERS } = await load('/src/data/nba-bigs.js')
  const { calcBucketOVR } = await load('/src/utils/bucketSimulation.js')
  const player = (pool, name) => pool.find(p => p.name === name)?.attrs
  const flat = (types, v, over = {}) => Object.fromEntries(types.map(t => [t, { type: t, val: over[t] ?? v }]))
  const of = (types, attrs) => Object.fromEntries(types.map(t => [t, { type: t, val: attrs?.[t] ?? 5 }]))
  const kis = player(NBA_GUARD_PLAYERS, 'Corey Kispert'), cur = player(NBA_GUARD_PLAYERS, 'Stephen Curry'), klay = player(NBA_GUARD_PLAYERS, 'Klay Thompson')
  const bigNames = ['Victor Wembanyama', 'Nikola Jokic', 'Nikola Jokić', 'Anthony Davis', 'Joel Embiid']
  const bigStar = bigNames.map(n => [n, player(NBA_BIG_PLAYERS, n)]).find(x => x[1])
  const G = GUARD_TYPES, B = BIG_TYPES
  const builds = [
    ...['F', 'C', 'B', 'A', 'S'].flatMap(g => [['SG', `all-${g} SG`, 'guard', flat(G, GR[g])], ['PG', `all-${g} PG`, 'guard', flat(G, GR[g])], ['C', `all-${g} C`, 'big', flat(B, GR[g])]]),
    ['SG', 'all-C + F jumper', 'guard', flat(G, 3, { jumpShot: 0 })],
    ['SG', 'all-C + B jumper', 'guard', flat(G, 3, { jumpShot: 6 })],
    ['SG', 'all-C + Kispert jumper', 'guard', flat(G, 3, { jumpShot: kis.jumpShot })],
    ['SG', 'all-B + Kispert jumper', 'guard', flat(G, 6, { jumpShot: kis.jumpShot })],
    ['SF', 'Kispert (all his traits)', 'guard', of(G, kis)],
    ['SG', 'Klay Thompson', 'guard', of(G, klay)],
    ['PG', 'Stephen Curry', 'guard', of(G, cur)],
    ['C', 'all-B + S jumper big', 'big', flat(B, 6, { jumpShot: 11 })],
    ...(bigStar ? [['C', bigStar[0], 'big', of(B, bigStar[1])]] : []),
  ]
  console.log(`\nBASKETBALL: ${N} seasons per build per year (32-minute games)\n`)
  console.log(`${pad('build', 26)} yr  ovr  gp |  mpg   ppg  rpg  apg  spg  bpg |  FG%   3P%  3PA/g  FT%  FTA/g | high`)
  for (const [spot, name, pos, build] of builds) {
    const types = pos === 'big' ? B : G
    for (const k of [0, 1]) {
      const T = { gp: 0, min: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, high: 0 }
      let ovr = 0
      for (let i = 0; i < N; i++) {
        const seed = `aud-${name}-${i}`
        const c = { seed, pos, spot, build, base: build, ovr: calcBucketOVR(build, types, pos), name: 'Guest', hs: { school: newSchool(seed) } }
        ovr = H.hsOvr(c)
        const s = H.hsHoops.playSeason(c, k), t = s.totals
        for (const q of Object.keys(T)) T[q] += t[q] ?? 0
      }
      const gp = T.gp
      console.log(`${pad(name, 26)} ${k ? 'SR' : 'JR'} ${String(Math.round(ovr)).padStart(4)} ${f1(gp / N).padStart(4)} | ${f1(T.min / gp).padStart(4)} ${f1(T.pts / gp).padStart(5)} ${f1(T.reb / gp).padStart(4)} ${f1(T.ast / gp).padStart(4)} ${f1(T.stl / gp).padStart(4)} ${f1(T.blk / gp).padStart(4)} | ${f1(T.fgm / T.fga * 100).padStart(4)} ${f1(T.tpa ? T.tpm / T.tpa * 100 : NaN).padStart(5)} ${f1(T.tpa / gp).padStart(5)} ${f1(T.ftm / T.fta * 100).padStart(5)} ${f1(T.fta / gp).padStart(5)} | ${f1(T.high / N)}`)
    }
  }
}

// ── football ──
if (ONLY !== 'hoops') {
  const A = (await load('/src/lib/hs/football.js')).hsFootball
  const { SPORT } = await load('/src/lib/career.js')
  const S = SPORT.nfl
  const flat = (types, v, sub) => Object.fromEntries(types.map(t => [t, { type: t, val: v, ...(sub ? { subpos: sub } : {}) }]))
  const COLS = {
    qb: [['seasonCompletions', 'cmp'], ['seasonAttempts', 'att'], ['seasonCompPct', 'cmp%'], ['seasonPassYds', 'yds'], ['seasonTDs', 'td'], ['seasonINTs', 'int'], ['seasonRushYds', 'rush'], ['seasonRushTDs', 'rtd']],
    rb: [['seasonCarries', 'car'], ['seasonRushYds', 'yds'], ['seasonYPC', 'ypc'], ['seasonRushTDs', 'td'], ['seasonRecs', 'rec'], ['seasonRecYds', 'ryds']],
    wr: [['seasonTargets', 'tgt'], ['seasonRecs', 'rec'], ['seasonRecYds', 'yds'], ['seasonYPR', 'ypr'], ['seasonRecTDs', 'td']],
    dl: [['seasonTackles', 'tkl'], ['seasonTFL', 'tfl'], ['seasonSacks', 'sck'], ['seasonFF', 'ff']],
    lb: [['seasonTackles', 'tkl'], ['seasonTFL', 'tfl'], ['seasonSacks', 'sck'], ['seasonINTs', 'int'], ['seasonPD', 'pd']],
    db: [['seasonTackles', 'tkl'], ['seasonINTs', 'int'], ['seasonPD', 'pd'], ['seasonDefTDs', 'td']],
  }
  COLS.te = COLS.wr
  const POSS = [['qb'], ['rb'], ['wr'], ['te'], ['dl', 'edge'], ['dl', 'dt'], ['lb'], ['db', 'cb'], ['db', 's']]
  console.log(`\nFOOTBALL: ${N} seasons per build per year (10 games + playoffs)`)
  for (const [pos, sub] of POSS) {
    const cols = COLS[pos]
    console.log(`\n${(pos + (sub ? ' ' + sub : '')).toUpperCase()}   ${pad('build', 7)} yr  ovr ★   gp  rec  | ${cols.map(c => c[1].padStart(6)).join(' ')}`)
    for (const g of ['F', 'C', 'B', 'A', 'S']) {
      const build = flat(S.types[pos], GR[g], sub)
      for (const k of [0, 1]) {
        const T = {}; let gp = 0, w = 0, l = 0, base
        for (let i = 0; i < N; i++) {
          const seed = `aud-${pos}${sub ?? ''}-${g}-${i}`
          const c = { seed, pos, build, base: build, name: 'Guest', hs: { school: newSchool(seed) } }
          base = A.base(c)
          const s = A.playSeason(c, k), t = s.totals
          gp += s.games.length; w += s.w; l += s.l
          for (const [q] of cols) T[q] = (T[q] ?? 0) + (t[q] ?? 0)
        }
        console.log(`${''.padEnd(pos.length + (sub ? sub.length + 1 : 0))}   ${pad('all-' + g, 7)} ${k ? 'SR' : 'JR'} ${String(Math.round(base.ovr)).padStart(4)} ${base.stars}  ${f1(gp / N).padStart(4)} ${f1(w / N)}-${f1(l / N)} | ${cols.map(([q]) => (/Pct|YPC|YPR/.test(q) ? f1(T[q] / N) : String(Math.round(T[q] / N)))).map(s => s.padStart(6)).join(' ')}`)
      }
    }
  }
}
await server.close()
process.exit(0)
