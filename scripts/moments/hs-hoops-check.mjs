// HIGH SCHOOL basketball seasons (lib/hs/hoops.js), many of them, for a realism read: random NBA-builder builds (each
// trait the best of PICKS+1 real players' grades, so every star level turns up), each played through his junior and
// senior seasons at a made-up school. Printed by spot (PG to C) and recruiting stars: his per-game line, shooting, the
// share of his games with 40 or more, his season high, his team's record, how often it wins the state title or misses
// the state tournament, perf's spread, and the honors. Also checks every game: the score fits his line (lib/scoreShare),
// a last-possession note fits the final, the quarters add up (an overtime game level after four), no tie, the same
// seed plays the same season.
// Run from the repo root:  node scripts/moments/hs-hoops-check.mjs [builds] [-v]
import { createServer } from 'vite'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const H = await server.ssrLoadModule('/src/lib/hs/hoops.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
const { newSchool } = await server.ssrLoadModule('/src/lib/hsSchool.js')
const { leanSpot } = await server.ssrLoadModule('/src/lib/hoopSpot.js')
const { calcBucketOVR } = await server.ssrLoadModule('/src/utils/bucketSimulation.js')
const { GUARD_TYPES, NBA_GUARD_PLAYERS } = await server.ssrLoadModule('/src/data/nba-guards.js')
const { BIG_TYPES, NBA_BIG_PLAYERS } = await server.ssrLoadModule('/src/data/nba-bigs.js')
const { fitsShare } = await server.ssrLoadModule('/src/lib/scoreShare.js')
const N = Number(process.argv[2] ?? 1600)
const VERBOSE = process.argv.includes('-v')

const POOL = { guard: [GUARD_TYPES, NBA_GUARD_PLAYERS.filter(p => p.attrs)], big: [BIG_TYPES, NBA_BIG_PLAYERS.filter(p => p.attrs)] }
function buildFor(pos, r, picks) {
  const [types, pool] = POOL[pos], b = {}
  for (const t of types) {
    let p = pool[Math.floor(r() * pool.length)]
    for (let j = 0; j < picks; j++) { const q = pool[Math.floor(r() * pool.length)]; if ((q.attrs?.[t] ?? 0) > (p.attrs?.[t] ?? 0)) p = q }
    b[t] = { type: t, val: p.attrs?.[t] ?? 5, qbFull: p.name, team: p.team }
  }
  return b
}

const rows = new Map()   // `${spot} ${stars}★` → stats
const bad = []
const add = (k, s, c) => {
  if (!rows.has(k)) rows.set(k, { n: 0, gp: 0, pts: 0, reb: 0, ast: 0, blk: 0, stl: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, g40: 0, g50: 0, low: 0, high: 0, w: 0, l: 0, champ: 0, miss: 0, final: 0, perf: [], honors: {}, ppgs: [], dev: [] })
  const x = rows.get(k), t = s.totals
  x.n++; x.gp += t.gp; for (const q of ['pts', 'reb', 'ast', 'blk', 'stl', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta']) x[q] += t[q]
  x.g40 += s.games.filter(g => g.stats.pts >= 40).length; x.g50 += s.games.filter(g => g.stats.pts >= 50).length
  x.low += s.games.filter(g => g.stats.pts < (c.pos === 'big' ? 10 : 12)).length
  x.high += t.high; x.w += s.w; x.l += s.l; x.champ += s.champion ? 1 : 0; x.miss += s.finish.startsWith('Missed') ? 1 : 0
  x.final += s.games.some(g => g.round === 'State Final') ? 1 : 0
  x.perf.push(s.perf); x.ppgs.push(t.ppg)
  for (const g of s.games) x.dev.push(g.stats.pts - t.ppg)
  for (const h of s.honors) x.honors[h] = (x.honors[h] ?? 0) + 1
  // the tails: each season's per-game line and each night, for the p50 / p95 / p99 / max tables and the limits below
  const T = (x.tails ??= { ppg: [], rpg: [], apg: [], bpg: [], spg: [], fg: [], tp: [], g40: [], pts: [], reb: [], ast: [], blk: [], stl: [] })
  const gp = t.gp || 1
  T.ppg.push(t.pts / gp); T.rpg.push(t.reb / gp); T.apg.push(t.ast / gp); T.bpg.push(t.blk / gp); T.spg.push(t.stl / gp)
  if (t.fga / gp >= 8) T.fg.push(t.fgm / t.fga * 100)          // (shooting on volume only: 8 shots a game, 3 threes a game)
  if (t.tpa / gp >= 3) T.tp.push(t.tpm / t.tpa * 100)
  T.g40.push(s.games.filter(g => g.stats.pts >= 40).length)
  for (const g of s.games) for (const q of ['pts', 'reb', 'ast', 'blk', 'stl']) T[q].push(g.stats[q])
}
const pct = (a, p) => { if (!a.length) return NaN; const v = [...a].sort((x, y) => x - y); return v[Math.min(v.length - 1, Math.floor(p * v.length))] }
const most = a => a.reduce((m, x) => (x > m ? x : m), -Infinity)
const tail = a => [pct(a, 0.5), pct(a, 0.95), pct(a, 0.99), most(a)]

let checked = 0, notes = 0
for (let i = 0; i < N; i++) {
  const r = seeded(`hs-check-${i}`)
  const pos = i % 2 ? 'big' : 'guard'
  const build = buildFor(pos, r, Math.floor(r() * 5))
  const types = pos === 'big' ? BIG_TYPES : GUARD_TYPES
  const seed = `chk${i}`
  const c = { seed, pos, spot: leanSpot(build, pos), build, base: build, ovr: calcBucketOVR(build, types, pos), name: 'Guest', hs: { school: newSchool(seed) } }
  const base = H.hsHoops.base(c)
  for (const k of [0, 1]) {
    const s = H.hsHoops.playSeason(c, k)
    if (i < 40) { const again = H.hsHoops.playSeason(c, k); if (JSON.stringify(again) !== JSON.stringify(s)) bad.push(`${seed} k${k}: not deterministic`) }
    for (const g of s.games) {
      checked++
      const st = g.stats
      if (g.us === g.them) bad.push(`${seed} k${k} g${g.n}: tie ${g.us}-${g.them}`)
      if (g.won !== g.us > g.them) bad.push(`${seed} k${k} g${g.n}: won flag`)
      if (!fitsShare(st.pts, st.ast, g.us)) bad.push(`${seed} k${k} g${g.n}: ${st.pts} pts ${st.ast} ast in ${g.us}`)
      if (st.pts !== 2 * (st.fgm - st.tpm) + 3 * st.tpm + st.ftm) bad.push(`${seed} k${k} g${g.n}: points don't add up`)
      if (st.fgm > st.fga || st.tpm > st.tpa || st.ftm > st.fta || st.tpm > st.fgm) bad.push(`${seed} k${k} g${g.n}: makes > attempts`)
      const P = g.periods, sumP = a => a.reduce((x, y) => x + y, 0)
      if (!P || sumP(P.us) !== g.us || sumP(P.them) !== g.them || P.us.length !== 4 + g.ot || P.them.length !== 4 + g.ot) bad.push(`${seed} k${k} g${g.n}: periods don't add up`)
      else if (g.ot && sumP(P.us.slice(0, 4)) !== sumP(P.them.slice(0, 4))) bad.push(`${seed} k${k} g${g.n}: overtime but not level after four`)
      else if (P.us.some(x => x < 0) || P.them.some(x => x < 0)) bad.push(`${seed} k${k} g${g.n}: a negative quarter`)
      if (g.note) {
        notes++
        const m = g.us - g.them, n = g.note
        const ok = /go-ahead three/.test(n) ? m >= 1 && m <= 3 && st.tpm > 0
          : /go-ahead (jumper|basket inside)/.test(n) ? m >= 1 && m <= 2 && st.fgm > st.tpm
          : /free throws for the lead/.test(n) ? m >= 1 && m <= 2 && st.ftm >= 2
          : /open teammate/.test(n) ? m >= 1 && m <= 2 && st.ast > 0
          : /Blocked/.test(n) ? m >= 1 && m <= 2 && st.blk > 0
          : /steal/.test(n) ? m >= 1 && m <= 2 && st.stl > 0
          : /to tie at the buzzer was off/.test(n) && /three/.test(n) ? m === -3
          : /for the win at the buzzer was off/.test(n) ? m >= -2 && m <= -1
          : /for the win at the buzzer rimmed/.test(n) ? m === -1
          : /to tie at the buzzer rimmed/.test(n) ? m === -2
          : false
        if (!ok) bad.push(`${seed} k${k} g${g.n}: note "${n}" on ${g.us}-${g.them} (${H.nightText(st)})`)
      }
    }
    if (VERBOSE && i < 6) {
      console.log(`\n${c.spot} ${base.stars}★ OVR ${base.ovr} (No. ${base.rank.overall}, No. ${base.rank.posRank} ${base.posLabel}) ${c.hs.school.name} ${c.hs.school.mascot} ${s.cls}: ${s.w}-${s.l}, ${s.finish}. ${s.line}. perf ${s.perf}. ${s.honors.join(', ')}`)
      for (const g of s.games) console.log(`  ${String(g.n).padStart(2)} ${g.date.padEnd(6)} ${(g.round ?? (g.conf ? 'league' : g.event ?? '')).padEnd(18)} ${g.home ? 'vs' : g.neutral ? 'n ' : '@ '} ${(g.opp.name + ' ' + g.opp.mascot).padEnd(28)} ${g.won ? 'W' : 'L'} ${g.us}-${g.them}${g.ot ? ' OT' : ''}  ${g.line}${g.note ? `  [${g.note}]` : ''}`)
    }
    add(`${c.spot.padEnd(2)} ${base.stars}★`, s, c)
  }
}

const f1 = v => v.toFixed(1)
const sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length) }
console.log(`\n${N} builds, ${N * 2} seasons, ${checked} games, ${notes} last-possession notes\n`)
console.log('spot  ★  seasons |  ppg  rpg  apg  bpg  spg | FG%  3P%  FT% | ptsSD 40+%  50+  low%  avgHigh | record  final% title% missed% | perf mean/sd  ppg range | honors')
for (const k of [...rows.keys()].sort()) {
  const x = rows.get(k), gp = x.gp
  const pr = [...x.ppgs].sort((a, b) => a - b), q = p => pr[Math.min(pr.length - 1, Math.floor(p * pr.length))]
  const hon = Object.entries(x.honors).sort((a, b) => b[1] - a[1]).map(([h, n]) => `${h} ${Math.round(n / x.n * 100)}%`).join(', ')
  const pm = x.perf.reduce((a, b) => a + b, 0) / x.n
  console.log(`${k} ${String(x.n).padStart(5)} | ${f1(x.pts / gp).padStart(5)} ${f1(x.reb / gp).padStart(4)} ${f1(x.ast / gp).padStart(4)} ${f1(x.blk / gp).padStart(4)} ${f1(x.stl / gp).padStart(4)} | ${f1(x.fgm / x.fga * 100)} ${f1(x.tpa ? x.tpm / x.tpa * 100 : 0).padStart(4)} ${f1(x.ftm / x.fta * 100)} | ${f1(sd(x.dev)).padStart(5)} ${f1(x.g40 / gp * 100).padStart(4)} ${String(x.g50).padStart(4)} ${f1(x.low / gp * 100).padStart(4)}  ${f1(x.high / x.n).padStart(6)}  | ${f1(x.w / x.n)}-${f1(x.l / x.n)} ${f1(x.final / x.n * 100).padStart(5)} ${f1(x.champ / x.n * 100).padStart(5)} ${f1(x.miss / x.n * 100).padStart(6)} | ${pm.toFixed(2).padStart(5)} ${sd(x.perf).toFixed(2)}  ${f1(q(0.1))}-${f1(q(0.9))} | ${hon}`)
}
// ── the tails, against a real top recruit's numbers (owner 12-18: no stat boosted past what the best high school
// players put up). A row: p50 / p95 / p99 / max of the season averages, then of single games ──
const fx = v => (Number.isNaN(v) ? '  – ' : v >= 100 ? v.toFixed(0) : v.toFixed(1))
const q4 = a => tail(a).map(fx).join('/')
const keys = [...rows.keys()].sort()
console.log('\nseason per-game tails, p50/p95/p99/max (FG% on 8+ shots a game, 3P% on 3+ threes a game)')
console.log('spot  ★  seasons | ppg                  | rpg                  | apg                 | bpg             | spg             | FG%                   | 3P%')
for (const k of keys) { const T = rows.get(k).tails; console.log(`${k} ${String(rows.get(k).n).padStart(5)} | ${q4(T.ppg).padEnd(20)} | ${q4(T.rpg).padEnd(20)} | ${q4(T.apg).padEnd(19)} | ${q4(T.bpg).padEnd(15)} | ${q4(T.spg).padEnd(15)} | ${q4(T.fg).padEnd(21)} | ${q4(T.tp)}`) }
console.log('\nsingle games, p50/p95/p99/max · 40-point games a season, p95/p99/max')
console.log('spot  ★  | pts             | reb             | ast            | blk          | stl          | 40+ a season')
for (const k of keys) { const T = rows.get(k).tails; const g = tail(T.g40); console.log(`${k} | ${q4(T.pts).padEnd(15)} | ${q4(T.reb).padEnd(15)} | ${q4(T.ast).padEnd(14)} | ${q4(T.blk).padEnd(12)} | ${q4(T.stl).padEnd(12)} | ${g[1]}/${g[2]}/${g[3]}`) }

// the limits (a spot's seasons and games pooled over every star level; the 99th percentile and the single worst)
const LIM = {
  ppg: { p99: 36, max: 40 }, apg: { p99: 10, max: 12 }, spg: { p99: 4, max: 5 },
  rpg: { PG: [8, 10], SG: [9, 10.5], SF: [11, 13], PF: [16, 18], C: [16, 18] },
  bpg: { PG: [1.5, 2.5], SG: [2, 3], SF: [3, 4], PF: [5, 6], C: [5, 6] },
  // (owner 12-19: real shooters shoot like it, an S jump shot about 46% from three over a season, a top center 60-65%
  // from the floor; the tails a few points past that)
  fg: { p99: 69, max: 73 }, tp: { p99: 52, max: 57 },
  pts: 55, reb: 26, ast: 17, blk: 12, stl: 10, g40: { p99: 5, max: 8 },
}
const pool = (spot, key) => keys.filter(k => k.trim().startsWith(spot + ' ') || k.startsWith(spot.padEnd(2) + ' ')).flatMap(k => rows.get(k).tails[key])
for (const spot of ['PG', 'SG', 'SF', 'PF', 'C']) {
  const over = (key, p, lim) => { const a = pool(spot, key); if (!a.length) return; const v = p === 'max' ? most(a) : pct(a, p); if (v > lim) bad.push(`${spot}: ${key} ${p === 'max' ? 'max' : 'p' + Math.round(p * 100)} ${fx(v)} over ${lim}`) }
  over('ppg', 0.99, LIM.ppg.p99); over('ppg', 'max', LIM.ppg.max)
  over('apg', 0.99, LIM.apg.p99); over('apg', 'max', LIM.apg.max)
  over('spg', 0.99, LIM.spg.p99); over('spg', 'max', LIM.spg.max)
  over('rpg', 0.99, LIM.rpg[spot][0]); over('rpg', 'max', LIM.rpg[spot][1])
  over('bpg', 0.99, LIM.bpg[spot][0]); over('bpg', 'max', LIM.bpg[spot][1])
  over('fg', 0.99, LIM.fg.p99); over('fg', 'max', LIM.fg.max)
  over('tp', 0.99, LIM.tp.p99); over('tp', 'max', LIM.tp.max)
  for (const q of ['pts', 'reb', 'ast', 'blk', 'stl']) over(q, 'max', LIM[q])
  over('g40', 0.99, LIM.g40.p99); over('g40', 'max', LIM.g40.max)
  // a lower star level clearly below a higher one: his scoring (a big's rebounds too) a step down each star
  const mean = (st, key) => { const k = keys.find(x => x.startsWith(spot.padEnd(2) + ' ' + st)); const a = k ? rows.get(k).tails[key] : []; return a.length >= 30 ? a.reduce((x, y) => x + y, 0) / a.length : null }
  for (const key of ['ppg', ...(spot === 'PF' || spot === 'C' ? ['rpg'] : spot === 'PG' ? ['apg'] : [])]) {
    for (const [hi, lo] of [[5, 4], [4, 3], [3, 2]]) { const a = mean(hi, key), b = mean(lo, key); if (a != null && b != null && !(a > b + (key === 'ppg' ? 1.5 : 0.4))) bad.push(`${spot}: ${lo}★ ${key} ${fx(b)} not clearly below ${hi}★ ${fx(a)}`) }
  }
}

console.log(bad.length ? `\nFAIL: ${bad.length} problems\n${bad.slice(0, 30).join('\n')}` : '\nOK: every game fits its final, every note fits its score, the quarters add up, seasons repeat from their seed, every tail inside its limit, each star level below the one above')
await server.close()
process.exit(bad.length ? 1 : 0)
