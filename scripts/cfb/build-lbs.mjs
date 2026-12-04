// College Football linebackers: builds src/data/cfb-lbs.js (LB1 and LB2, the two off-ball linebackers, for every FBS team).
//
//   DATA=<dir> node scripts/cfb/build-lbs.mjs            build the file (and print the checks)
//   DATA=<dir> node scripts/cfb/build-lbs.mjs --report   also print the top boards
//
// Inputs (DATA; every file there is ESPN's, pulled 2026-12-03):
//   rosters.json           ESPN team rosters (teams/{id}/roster?limit=300), keyed by our team short: position, height,
//                          weight, class, jersey, and the injured/out and suspended groups
//   feed-2024..2026.json   ESPN's season feed (common/v3 .../statistics/byathlete?category=defense, every page):
//                          games, tackles (solo, assisted), sacks, TFL, passes defended, interceptions, forced fumbles
// Photos (public/headshots/cfb_{espn}.webp) and skin: DATA/photos.json ({ [espn]: { file, skin } }) from the one-off photo
// pull (not kept: the fetch scripts were removed 12-01); without it every row shows initials.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const DATA = process.env.DATA
if (!DATA) { console.error('DATA=<dir with rosters.json and feed-2024..2026.json>'); process.exit(1) }
const REPORT = process.argv.includes('--report')
const J = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'))
const imp = f => import(pathToFileURL(path.join(ROOT, f)).href)
const { CFB_TEAMS } = await imp('src/data/cfb-teams.js')
const { CFB_DLS } = await imp('src/data/cfb-dls.js')
const { CFB_DBS } = await imp('src/data/cfb-dbs.js')
const HAND = (await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'lbs-hand.mjs')).href)).HAND
const PHOTOS = fs.existsSync(path.join(DATA, 'photos.json')) ? J('photos.json') : {}

// ── the game's own numbers (src/data/lbs.js, src/utils/simulation.js calcOVRLB, src/utils/cfbOvr.js) ──────────
const TYPES = ['range', 'size', 'power', 'tackling', 'blockShed', 'zoneInstincts', 'passRush', 'playRecognition', 'leadership']
const SIZE = (h, w) => { const g = (v, [lo, hi]) => Math.max(0, Math.min(11, (v - lo) / (hi - lo) * 11)); return Math.round(g(w, [212, 252]) * 0.5 + g(h, [70, 76]) * 0.5) }
const W = { range: 0.15, tackling: 0.15, playRecognition: 0.14, zoneInstincts: 0.12, blockShed: 0.11, power: 0.09, passRush: 0.08, leadership: 0.08, size: 0.08 }
function calcOVRLB(a) {
  const vals = TYPES.map(t => a[t]), tw = TYPES.reduce((s, t) => s + W[t], 0)
  const avg = TYPES.reduce((s, t) => s + a[t] * W[t] / tw, 0)
  let ovr = 60 + 2.1 * avg + 0.21 * avg * avg
  const mn = Math.min(...vals); if (mn >= 9) ovr += 2; else if (mn >= 8) ovr += 0.5
  return Math.min(99, Math.max(0, Math.round(ovr)))
}
const collegeOVR = r => Math.min(99, r + (r >= 95 ? 2 : r >= 90 ? 1 : 0))

// ── teams ───────────────────────────────────────────────────────────────────────────────────────────────────────
const P4 = new Set(['sec', 'bigten', 'big12', 'acc'])
const isP4 = t => P4.has(t.conf) || t.short === 'NDAM'
const TEAM_BY_ESPN = new Map(CFB_TEAMS.map(t => [String(t.espn), t]))
const defZ = (() => { const v = CFB_TEAMS.map(t => t.defEff ?? 50); const m = v.reduce((a, b) => a + b, 0) / v.length; const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1; return t => ((t.defEff ?? 50) - m) / sd })()

// ── the season feeds: each man's line a season (FBS teams) ──────────────────────────────────────────────────────
const stat = (a, cat, name, cats) => { const c = cats.find(x => x.name === cat); const i = c?.names.indexOf(name) ?? -1; const v = a.categories.find(x => x.name === cat)?.values?.[i]; return typeof v === 'number' ? v : 0 }
const LINES = {}   // espn id -> { 2026: line, 2025: line, 2024: line }
for (const season of [2026, 2025, 2024]) {
  const f = J(`feed-${season}.json`)
  for (const a of f.athletes) {
    const id = a.athlete.id, cats = f.categories
    const line = {
      g: stat(a, 'general', 'gamesPlayed', cats), tk: stat(a, 'defensive', 'totalTackles', cats), solo: stat(a, 'defensive', 'soloTackles', cats),
      sck: stat(a, 'defensive', 'sacks', cats), tfl: stat(a, 'defensive', 'tacklesForLoss', cats), pd: stat(a, 'defensive', 'passesDefended', cats),
      int: stat(a, 'defensiveinterceptions', 'interceptions', cats), intYds: stat(a, 'defensiveinterceptions', 'interceptionYards', cats), intTd: stat(a, 'defensiveinterceptions', 'interceptionTouchdowns', cats),
      ff: stat(a, 'general', 'fumblesForced', cats), fr: stat(a, 'general', 'fumblesRecovered', cats),
      pos: a.athlete.position?.abbreviation ?? null, team: a.athlete.teams?.[0]?.id ?? null,
    }
    line.td = line.intTd + stat(a, 'general', 'fumblesTouchdowns', cats)
    ;(LINES[id] ??= {})[season] = line
  }
}

// ── the rooms: every ESPN-listed linebacker on an FBS roster, not hurt or suspended, not charted as an edge ─────
const ROSTERS = J('rosters.json')
const taken = new Set([...CFB_DLS, ...CFB_DBS].map(p => String(p.espn)))
const OUT_GROUPS = new Set(['injuredReserveOrOut', 'suspended'])
// (and the men the DL and DB builds' hand checks found out for the season or out of the lineup: their headers' "dropped:" and
// "out:" lines. Teitum Tuioti, Oregon's edge, is an LB on ESPN's roster and tore his knee against Ohio State)
const HAND_OUT = new Set(['src/data/cfb-dls.js', 'src/data/cfb-dbs.js'].flatMap(f => [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/^\/\/   (?:dropped|out|out \(box-score check\)): ([^(]+?) \(/gm)].map(m => m[1].trim())))
const men = []
for (const t of CFB_TEAMS) {
  const r = ROSTERS[t.short]
  if (!r) { console.warn('no roster', t.short); continue }
  for (const grp of r.athletes) for (const a of grp.items) {
    if (a.position?.abbreviation !== 'LB' || taken.has(String(a.id)) || HAND_OUT.has(a.displayName.replace(/ ESPN /, ' '))) continue
    const L = LINES[a.id] ?? {}
    a.displayName = a.displayName.replace(/ ESPN /, ' ')   // (ESPN lists a few men twice, once as "First ESPN Last": the copy with the stats is kept below)
    men.push({ t, a, out: OUT_GROUPS.has(grp.position), L, s26: L[2026] ?? null, s25: L[2025] ?? null, s24: L[2024] ?? null })
  }
}

// (one man listed twice on a roster: keep the entry with the 2026 line)
for (const m of [...men]) {
  const twin = men.find(x => x !== m && x.t === m.t && x.a.displayName === m.a.displayName)
  if (twin && (twin.s26?.g ?? 0) >= (m.s26?.g ?? 0)) men.splice(men.indexOf(m), 1)
}

// ── rates, shrunk toward a prior (2026 counts 1.0 a game, 2025 0.6, 2024 0.35) ─────────────────────────────────
const SW = { 2026: 1, 2025: 0.6, 2024: 0.35 }
const KEYS = ['tk', 'solo', 'sck', 'tfl', 'pd', 'int', 'ff', 'fr']
for (const m of men) {
  let g = 0; const c = Object.fromEntries(KEYS.map(k => [k, 0]))
  for (const [s, w] of Object.entries(SW)) { const x = m.L[s]; if (!x?.g) continue; g += x.g * w; for (const k of KEYS) c[k] += (x[k] ?? 0) * w }
  m.wg = g; m.c = c
  m.career = [2024, 2025, 2026].reduce((n, s) => n + (m.L[s]?.g ?? 0), 0)
  m.cls = String(m.a.experience?.abbreviation ?? 'FR').toUpperCase()
}
const qualified = men.filter(m => (m.s26?.g ?? 0) >= 4 || m.wg >= 6)
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0 }
const PRIOR = Object.fromEntries(KEYS.map(k => [k, median(qualified.filter(m => m.wg >= 6).map(m => m.c[k] / m.wg))]))
const rate = (m, k, mult = 1) => (m.c[k] + 5 * PRIOR[k] * mult) / (m.wg + 5)

// ── LB1 and LB2: the two linebackers with the most 2026 tackles (a man on the out list doesn't start) ─────────
const rows = []
for (const t of CFB_TEAMS) {
  const room = men.filter(m => m.t === t && !m.out && (m.s26?.g ?? 0) >= 3)
  room.sort((a, b) => (b.s26.tk / Math.max(1, b.s26.g)) * Math.min(1, b.s26.g / 8) - (a.s26.tk / Math.max(1, a.s26.g)) * Math.min(1, a.s26.g / 8))
  const two = room.slice(0, 2)
  if (two.length < 2) console.warn(`${t.short}: ${two.length} linebacker(s) with a 2026 line`)
  two.forEach((m, i) => { m.depth = i + 1; rows.push(m) })
}
const startersSet = new Set(rows)

// ── evidence → traits ───────────────────────────────────────────────────────────────────────────────────────────
const zOf = (list, f) => { const v = list.map(f); const mu = v.reduce((a, b) => a + b, 0) / v.length; const sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length) || 1; return m => (f(m) - mu) / sd }
const base = qualified
const Z = {
  tk: zOf(base, m => rate(m, 'tk')), solo: zOf(base, m => (m.c.solo + 2.5) / (m.c.tk + 5)),
  sck: zOf(base, m => Math.sqrt(rate(m, 'sck'))), tfl: zOf(base, m => Math.sqrt(rate(m, 'tfl'))),
  pd: zOf(base, m => Math.sqrt(rate(m, 'pd'))), int: zOf(base, m => Math.sqrt(rate(m, 'int'))), ff: zOf(base, m => Math.sqrt(rate(m, 'ff') + rate(m, 'fr') * 0.5)),
  wt: zOf(base, m => m.a.weight ?? 230), exp: zOf(base, m => m.career + ({ FR: 0, SO: 6, JR: 12, SR: 18, GR: 22 }[m.cls] ?? 6)),
}
const mix = (m, parts) => parts.reduce((s, [k, w]) => s + w * (typeof k === 'function' ? k(m) : Z[k](m)), 0)
const EVID = {
  range: m => mix(m, [['tk', 0.35], ['pd', 0.2], ['int', 0.15], [x => -Z.wt(x), 0.3]]),
  power: m => mix(m, [['wt', 0.5], ['tfl', 0.3], ['ff', 0.2]]),
  tackling: m => mix(m, [['tk', 0.55], ['solo', 0.3], ['ff', 0.15]]),
  blockShed: m => mix(m, [['tfl', 0.45], ['tk', 0.35], ['wt', 0.2]]),
  zoneInstincts: m => mix(m, [['pd', 0.45], ['int', 0.4], ['exp', 0.15]]),
  passRush: m => mix(m, [['sck', 0.75], ['tfl', 0.25]]),
  playRecognition: m => mix(m, [['tfl', 0.3], ['int', 0.15], ['pd', 0.15], ['exp', 0.4]]),
  leadership: m => mix(m, [['exp', 0.65], ['tk', 0.35]]),
}
// his level: what a linebacker is graded on (the tackles first, then the plays behind the line and on the ball), the
// defense he plays on (FPI defensive efficiency), and the level of football (Power 4 +, Group of 6 -)
const levelRaw = m => mix(m, [['tk', 0.32], ['tfl', 0.26], ['sck', 0.12], ['pd', 0.12], ['int', 0.1], ['ff', 0.08]])
const LZ = zOf(base, levelRaw)
const level = m => LZ(m) + 0.25 * defZ(m.t) + (isP4(m.t) ? 0.3 : -0.3)
const LV = zOf(rows, level)   // (on the starters' own scale: LB1s and LB2s across the country)
// grade = 5.6 + 2.1 z (x 0.85 below average) + 0.6 max(0, z - 1)^2, the DB file's curve; LB2 a half step under LB1's
const grade = z => Math.max(0, Math.min(11, Math.round(GB + GS * z * (z < 0 ? 0.85 : 1) + 0.6 * Math.max(0, z - 1) ** 2)))
const LW = 0.9, GB = +(process.env.GB ?? 6.1), GS = +(process.env.GS ?? 1.6)
for (const m of rows) {
  const lv = LV(m) - (m.depth === 2 ? 0.15 : 0)
  const ev = Object.fromEntries(Object.entries(EVID).map(([k, f]) => [k, f(m)]))
  const avg = Object.values(ev).reduce((a, b) => a + b, 0) / Object.keys(ev).length
  const attrs = {}
  for (const t of TYPES) attrs[t] = t === 'size' ? SIZE(m.a.height ?? 73, m.a.weight ?? 230) : grade(LW * lv + 0.5 * (ev[t] - avg))
  // the hand-check (scripts/cfb/lbs-hand.mjs): the season's honors the box score can't see
  const h = HAND.grades[`${m.t.short}|${m.a.displayName}`]
  if (h) { for (const t of h.traits ?? TYPES.filter(x => x !== 'size')) attrs[t] = Math.max(0, Math.min(11, attrs[t] + h.shift)); h.applied = true }
  m.attrs = attrs
  m.ovr = collegeOVR(calcOVRLB(attrs))
}
for (const [k, h] of Object.entries(HAND.grades)) if (!h.applied) console.warn('hand grade for a man not in a slot:', k)

// ── the file ────────────────────────────────────────────────────────────────────────────────────────────────────
const lineOf = x => (x ? { g: x.g, tk: x.tk, solo: x.solo, sck: x.sck, tfl: x.tfl, pd: x.pd, int: x.int, intYds: x.intYds, intTd: x.intTd, ff: x.ff, fr: x.fr, td: x.td } : null)
const esc = s => JSON.stringify(s)
const out = rows.map(m => {
  const a = m.a, t = m.t, ph = PHOTOS[a.id]
  const o = {
    name: a.displayName, short: a.lastName, team: t.short, teamName: t.name, conf: t.conf, color: t.color, color2: t.color2,
    skin: ph?.skin ?? null, starter: true, depth: m.depth, slot: `LB${m.depth}`, subpos: 'lb', pos: 'lb', espnPos: 'LB',
    number: a.jersey != null ? +a.jersey : null, year: m.cls, height: a.height ?? null, weight: a.weight ?? null, espn: String(a.id),
    headshot: ph?.file ? `cfb_${a.id}` : null, ovr: m.ovr, attrs: m.attrs, s26: lineOf(m.s26), ...(m.s25 ? { s25: lineOf(m.s25) } : {}),
  }
  return '  {' + Object.entries(o).map(([k, v]) => `${k}: ${v && typeof v === 'object' ? '{' + Object.entries(v).map(([a, b]) => `${a}: ${esc(b)}`).join(',') + '}' : esc(v)}`).join(',') + '},'
})

// the checks: trait averages by tier and depth, OVR spread, the top of the board
const tier = m => `${isP4(m.t) ? 'P4' : 'G6'} LB${m.depth}`
const groups = {}
for (const m of rows) (groups[tier(m)] ??= []).push(m)
const checks = []
for (const k of ['P4 LB1', 'P4 LB2', 'G6 LB1', 'G6 LB2']) {
  const g = groups[k] ?? []
  const avgT = g.reduce((s, m) => s + TYPES.reduce((x, t) => x + m.attrs[t], 0) / TYPES.length, 0) / (g.length || 1)
  checks.push(`//     ${k.padEnd(7)} ${String(g.length).padStart(3)} rows · average trait ${avgT.toFixed(1)} · median OVR ${median(g.map(m => m.ovr))}`)
}
const all = rows.map(m => m.ovr).sort((a, b) => a - b), q = p => all[Math.floor(p * (all.length - 1))]
checks.push(`//   College OVR over all rows: p10 ${q(0.1)} · median ${q(0.5)} · p90 ${q(0.9)} · max ${all[all.length - 1]}`)
const top = [...rows].sort((a, b) => b.ovr - a.ovr || b.s26.tk - a.s26.tk).slice(0, 15)
checks.push('//   The top 15 by OVR (2026 line through the regular season):')
top.forEach((m, i) => checks.push(`//     ${String(i + 1).padStart(2)}. ${m.ovr} ${m.a.displayName} (${m.t.short}, LB${m.depth}): ${m.s26.tk} tackles, ${m.s26.tfl} TFL, ${m.s26.sck} sacks, ${m.s26.int} INT, ${m.s26.pd} PD in ${m.s26.g} games`))

const header = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'lbs-header.txt'), 'utf8').replace('{{CHECKS}}', checks.join('\n')).replace('{{ROWS}}', String(rows.length)).replace('{{PHOTOS}}', String(rows.filter(m => PHOTOS[m.a.id]?.file).length)).replace('{{HAND}}', HAND.notes())
const file = `${header}
export const CFB_LB_TYPES = ${JSON.stringify(TYPES).replace(/,/g, ', ').replace(/"/g, "'")}

export const CFB_LBS = [
${out.join('\n')}
]
`
fs.writeFileSync(path.join(ROOT, 'src/data/cfb-lbs.js'), file)
console.log(checks.map(s => s.replace(/^\/\/ */, '')).join('\n'))
console.log(`${rows.length} rows written; ${qualified.length} qualified linebackers in the z-scores`)
if (REPORT) for (const m of rows.filter(m => isP4(m.t))) console.log(m.t.short, m.depth, m.a.displayName, m.ovr, JSON.stringify(m.attrs), JSON.stringify(m.s26))
