// College Football offensive linemen: builds src/data/cfb-ols.js (LT, LG, C, RG, RT for every FBS team) and the ESPN photos.
//
//   DATA=<dir> node scripts/cfb/build-ols.mjs            build the file (and print the checks)
//   DATA=<dir> node scripts/cfb/build-ols.mjs --photos   also pull the ESPN headshots (public/headshots/cfb_{espn}.webp)
//
// Inputs (DATA, pulled 2026-12-11/12):
//   ourlads.json     Ourlads' 2026 college depth charts (ourlads.com/ncaa-football-depth-charts), the five line spots,
//                    first string: number, name, class ("RS JR/TR"). Keyed by Ourlads' team slug; map.json: our short → slug
//   rosters.json     ESPN team rosters (teams/{id}/roster): the ESPN id, height, weight, class and photo, matched by name
//   teamstats.json   ESPN team statistics, 2026: sacks taken, pass attempts, rushing attempts and yards
// Nobody publishes an offensive lineman's box score, so a grade is read from his team's line (how few sacks it gave up a
// pass, how many yards a carry it made), his offense (FPI offensive efficiency), the level of football, his experience
// (class, a redshirt year) and his frame, with the season's honors laid on by hand (HAND below). Size: the NFL file's own
// formula (data/ols.js olSizeGrade) on his ESPN bio; Length from his height (no college arm measurements are public).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const DATA = process.env.DATA
if (!DATA) { console.error('DATA=<dir with ourlads.json, map.json, rosters.json, teamstats.json>'); process.exit(1) }
const PHOTOS = process.argv.includes('--photos')
const J = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'))
const imp = f => import(pathToFileURL(path.join(ROOT, f)).href)
const { CFB_TEAMS } = await imp('src/data/cfb-teams.js')
// (data/ols.js olSizeGrade, copied: that file imports the NFL teams without extensions, which plain Node can't load)
const olSizeGrade = (height, weight) => Math.max(0, Math.min(11, Math.round((weight + 4 * (height - 77) - 280) / 6.5)))

// ── the game's own numbers (src/data/ols.js OL_ATTR_WEIGHT, utils/simulation.js calcOVROL, utils/cfbOvr.js) ───────────
const TYPES = ['size', 'length', 'anchor', 'passPro', 'runBlock', 'mobility', 'blitzPickup', 'discipline', 'pancake']
const W = { passPro: 0.18, runBlock: 0.15, anchor: 0.14, pancake: 0.10, mobility: 0.10, blitzPickup: 0.09, discipline: 0.08, size: 0.08, length: 0.08 }
function calcOVROL(a) {
  const tw = TYPES.reduce((s, t) => s + W[t], 0)
  const avg = TYPES.reduce((s, t) => s + a[t] * W[t] / tw, 0)
  let ovr = 60 + 2.1 * avg + 0.21 * avg * avg
  const mn = Math.min(...TYPES.map(t => a[t])); if (mn >= 9) ovr += 2; else if (mn >= 8) ovr += 0.5
  return Math.min(99, Math.max(0, Math.round(ovr)))
}
const collegeOVR = r => Math.min(99, r + (r >= 95 ? 2 : r >= 90 ? 1 : 0))
// (length: 6'3" short-armed, 6'8" long: every inch a grade, 6'5" a B-)
const LENGTH = h => Math.max(0, Math.min(11, Math.round(5 + (h - 77) * 1.1)))

// ── the hand-check: the season's honors no team stat can see (FWAA Outland Trophy finalists, Walter Camp All-America) ──
// shift: grades added to every trait but Size and Length
const HAND = {
  'IOWA|Kade Pieper': { shift: 2, why: 'Outland Trophy finalist (FWAA, Nov. 24, 2026); Walter Camp preseason first team' },
  'OSU|Austin Siereveld': { shift: 1, why: 'Walter Camp preseason first-team All-American' },
  'CIN|Evan Tengesdahl': { shift: 1, why: 'Walter Camp preseason second-team All-American' },
}

// ── teams ───────────────────────────────────────────────────────────────────────────────────────────────────────
const P4 = new Set(['sec', 'bigten', 'big12', 'acc'])
const isP4 = t => P4.has(t.conf) || t.short === 'NDAM'
const OURLADS = J('ourlads.json'), MAP = J('map.json'), ROSTERS = J('rosters.json'), TS = J('teamstats.json')
const z = vals => { const v = vals.filter(x => typeof x === 'number' && isFinite(x)); const m = v.reduce((a, b) => a + b, 0) / v.length; const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1; return x => (typeof x === 'number' && isFinite(x) ? (x - m) / sd : 0) }
const sackRate = s => (s && s.att ? s.sacks / (s.att + s.sacks) : null)
const zSack = z(CFB_TEAMS.map(t => sackRate(TS[t.short])))
const zYpc = z(CFB_TEAMS.map(t => TS[t.short]?.ypc))
const zOff = z(CFB_TEAMS.map(t => t.offEff))
// a line's year: fewer sacks a dropback, more yards a carry, the offense it blocks for, and the schedule's level
const lineLevel = t => -0.35 * zSack(sackRate(TS[t.short])) + 0.3 * zYpc(TS[t.short]?.ypc) + 0.35 * zOff(t.offEff) + (isP4(t) ? 0.35 : -0.35)

// ── the men ─────────────────────────────────────────────────────────────────────────────────────────────────────
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.'’]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
const flip = n => { const [last, first] = n.split(',').map(s => s.trim()); if (!first) return n; const suf = last.match(/ (Jr\.|Sr\.|II|III|IV)$/); return `${first} ${suf ? last.replace(suf[0], '') : last}${suf ? suf[0] : ''}` }
const CLS = y => { const s = String(y ?? '').toUpperCase().replace('/TR', '').trim(); const base = s.replace(/^RS /, ''); const c = { FR: 'FR', SO: 'SO', JR: 'JR', SR: 'SR', GR: 'GR' }[base] ?? 'SO'; return s.startsWith('RS ') ? `RS-${c}` : c }
const EXP = { FR: 0, 'RS-FR': 0.5, SO: 1, 'RS-SO': 1.5, JR: 2, 'RS-JR': 2.5, SR: 3, 'RS-SR': 3.5, GR: 3.5, 'RS-GR': 3.5 }
const SPOTS = ['LT', 'LG', 'C', 'RG', 'RT']
const men = [], missing = []
for (const t of CFB_TEAMS) {
  const dc = OURLADS[MAP[t.short]]?.ol ?? {}
  const roster = (ROSTERS[t.short]?.athletes ?? []).flatMap(g => g.items)
  for (const sp of SPOTS) {
    const x = dc[sp]?.[0]
    if (!x) { missing.push(`${t.short} ${sp}`); continue }
    const name = flip(x.name)
    const e = roster.find(a => norm(a.displayName) === norm(name)) ?? roster.find(a => norm(a.lastName ?? '') === norm(name.split(' ').slice(1).join(' ')) && norm(a.firstName ?? '')[0] === norm(name)[0] && ['OL', 'OT', 'OG', 'C', 'G', 'T'].includes(a.position?.abbreviation))
    men.push({ t, sp, name: e?.displayName ?? name, last: e?.lastName ?? name.split(' ').slice(-1)[0], number: x.num !== '' ? +x.num : e?.jersey != null ? +e.jersey : null, cls: CLS(x.yr), transfer: /TR/.test(x.yr ?? ''), espn: e ? String(e.id) : null, height: e?.height ?? null, weight: e?.weight ?? null, photo: e?.headshot?.href ?? null })
  }
}
// (a man missing his bio: the line's average frame at his spot)
const AVG = { LT: [77, 310], LG: [76, 315], C: [75, 300], RG: [76, 315], RT: [77, 312] }
for (const m of men) { if (!m.height) m.height = AVG[m.sp][0]; if (!m.weight) m.weight = AVG[m.sp][1] }

// ── grades ──────────────────────────────────────────────────────────────────────────────────────────────────────
const h01 = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return ((h >>> 0) % 10000) / 10000 }
const zExp = z(men.map(m => EXP[m.cls] ?? 1))
const zW = z(men.map(m => m.weight))
const LV = z(men.map(m => lineLevel(m.t)))
// what each spot leans on: tackles protect the edge (feet, hands, length), guards move people, a center runs the line
const LEAN = {
  LT: { passPro: 0.5, mobility: 0.4, length: 0, blitzPickup: 0.2, runBlock: -0.2, pancake: -0.3, anchor: -0.1 },
  RT: { passPro: 0.3, mobility: 0.2, runBlock: 0.1, anchor: 0.1, pancake: 0 },
  LG: { runBlock: 0.4, pancake: 0.4, anchor: 0.3, mobility: -0.3, passPro: -0.2 },
  RG: { runBlock: 0.4, pancake: 0.4, anchor: 0.3, mobility: -0.3, passPro: -0.2 },
  C: { blitzPickup: 0.6, discipline: 0.4, mobility: 0.1, pancake: -0.3, anchor: 0.1 },
}
const grade = zz => Math.max(0, Math.min(11, Math.round(GB + GS * zz * (zz < 0 ? 0.85 : 1) + 0.5 * Math.max(0, zz - 1) ** 2)))
const GB = +(process.env.GB ?? 6.0), GS = +(process.env.GS ?? 1.4)
const rows = []
for (const m of men) {
  const lv = 0.62 * LV(lineLevel(m.t)) + 0.32 * zExp(EXP[m.cls] ?? 1) + 0.08 * zW(m.weight)
  const attrs = {}
  for (const tp of TYPES) {
    if (tp === 'size') { attrs.size = olSizeGrade(m.height, m.weight); continue }
    if (tp === 'length') { attrs.length = LENGTH(m.height); continue }
    const noise = (h01(`${m.name}|${tp}`) - 0.5) * 0.7
    attrs[tp] = grade(lv + (LEAN[m.sp][tp] ?? 0) * 0.6 + noise)
  }
  // (experience: a fifth-year man is clean, a freshman jumpy)
  attrs.discipline = Math.max(0, Math.min(11, attrs.discipline + ((EXP[m.cls] ?? 1) >= 3 ? 1 : (EXP[m.cls] ?? 1) < 1 ? -1 : 0)))
  const hand = HAND[`${m.t.short}|${m.name}`]
  if (hand) { for (const tp of TYPES) if (tp !== 'size' && tp !== 'length') attrs[tp] = Math.max(0, Math.min(11, attrs[tp] + hand.shift)); hand.applied = true }
  m.attrs = attrs
  m.ovr = collegeOVR(calcOVROL(attrs))
  rows.push(m)
}
for (const [k, h] of Object.entries(HAND)) if (!h.applied) console.warn('hand grade for a man not in a slot:', k)

// ── photos (ESPN only): the combiner's 350x254 crop, webp q75, and his skin from the face box ─────────────────────
const SKINS = ['#f0c4a0', '#d9a77f', '#b07848', '#8a5a36', '#5e3c22', '#3a2010']
const near = rgb => SKINS.map(h => [h, [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))]).sort((a, b) => a[1].reduce((s, v, i) => s + (v - rgb[i]) ** 2, 0) - b[1].reduce((s, v, i) => s + (v - rgb[i]) ** 2, 0))[0][0]
const photos = {}
if (PHOTOS) {
  const sharp = (await import('sharp')).default
  for (const m of rows.filter(r => r.espn)) {
    const out = path.join(ROOT, 'public/headshots', `cfb_${m.espn}.webp`)
    try {
      const url = `https://a.espncdn.com/combiner/i?img=/i/headshots/college-football/players/full/${m.espn}.png&w=350&h=254`
      const r = await fetch(url)
      if (!r.ok) continue
      const buf = Buffer.from(await r.arrayBuffer())
      const meta = await sharp(buf).metadata()
      if (!meta.width || meta.width < 100) continue
      // (ESPN's no-photo silhouette: a mostly transparent image with no face; skipped by the share of opaque pixels)
      const { data, info } = await sharp(buf).ensureAlpha().resize(70, 51).raw().toBuffer({ resolveWithObject: true })
      let opaque = 0; const skin = []
      for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * 4, a = data[i + 3]
        if (a > 200) opaque++
        const R = data[i], G = data[i + 1], B = data[i + 2]
        if (a > 200 && x > info.width * 0.38 && x < info.width * 0.62 && y > info.height * 0.22 && y < info.height * 0.55 && R > G && G > B && R - B > 15) skin.push([R, G, B])
      }
      if (opaque < info.width * info.height * 0.25 || skin.length < 20) continue
      if (!fs.existsSync(out)) await sharp(buf).webp({ quality: 75 }).toFile(out)
      const med = k => skin.map(p => p[k]).sort((a, b) => a - b)[Math.floor(skin.length / 2)]
      photos[m.espn] = { file: true, skin: `#${[0, 1, 2].map(k => med(k).toString(16).padStart(2, '0')).join('')}`, tone: near([0, 1, 2].map(med)) }
    } catch (e) { console.warn('photo', m.name, e.message) }
  }
  fs.writeFileSync(path.join(DATA, 'photos.json'), JSON.stringify(photos))
} else if (fs.existsSync(path.join(DATA, 'photos.json'))) Object.assign(photos, J('photos.json'))

// ── the file ────────────────────────────────────────────────────────────────────────────────────────────────────
const esc = s => JSON.stringify(s)
const out = rows.map(m => {
  const t = m.t, ph = m.espn ? photos[m.espn] : null
  const o = {
    name: m.name, short: m.last, team: t.short, teamName: t.name, conf: t.conf, color: t.color, color2: t.color2,
    skin: ph?.skin ?? null, starter: true, depth: 1, slot: m.sp, subpos: m.sp, pos: m.sp, espnPos: 'OL',
    number: m.number, year: m.cls, height: m.height, weight: m.weight, espn: m.espn, headshot: ph?.file ? `cfb_${m.espn}` : null, ovr: m.ovr, attrs: m.attrs,
  }
  return '  {' + Object.entries(o).map(([k, v]) => `${k}: ${v && typeof v === 'object' ? '{' + Object.entries(v).map(([a, b]) => `${a}: ${esc(b)}`).join(',') + '}' : esc(v)}`).join(',') + '},'
})
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
const checks = []
for (const k of ['P4', 'G6']) {
  const g = rows.filter(m => (isP4(m.t) ? 'P4' : 'G6') === k)
  const avgT = g.reduce((s, m) => s + TYPES.reduce((x, tp) => x + m.attrs[tp], 0) / TYPES.length, 0) / (g.length || 1)
  checks.push(`//   ${k} ${String(g.length).padStart(3)} rows · average trait ${avgT.toFixed(1)} · median OVR ${median(g.map(m => m.ovr))}`)
}
const all = rows.map(m => m.ovr).sort((a, b) => a - b), q = p => all[Math.floor(p * (all.length - 1))]
checks.push(`//   College OVR over all rows: p10 ${q(0.1)} · median ${q(0.5)} · p90 ${q(0.9)} · max ${all[all.length - 1]}`)
checks.push('//   The top 12 by OVR:')
;[...rows].sort((a, b) => b.ovr - a.ovr).slice(0, 12).forEach((m, i) => checks.push(`//     ${String(i + 1).padStart(2)}. ${m.ovr} ${m.name} (${m.t.short}, ${m.sp}, ${m.cls})`))
const header = `// Build-A-Player College Football offensive linemen: generated by scripts/cfb/build-ols.mjs (its header says how), 2026-12-12.
// Every FBS team's five starters, LT LG C RG RT, from Ourlads' 2026 depth charts (the first string at each spot; Vanderbilt's
// quick and strong sides read as left and right), matched to ESPN's rosters for the ESPN id, height, weight and photo.
// ${rows.length} rows${missing.length ? ` (no starter listed: ${missing.join(', ')})` : ''}. year: Ourlads' class (RS- a redshirt year).
// number: his number on the depth chart (ESPN's where Ourlads has none).
//
// ── Grade scale (the NFL 0-11 scale, read against college players, as data/cfb-players.js) ────────────────────────
//   0 F · 1 D · 2 C- · 3 C · 4 C+ · 5 B- · 6 B · 7 B+ · 8 A- · 9 A · 10 A+ · 11 S
// No one publishes a college lineman's box score. A grade is his line's year (ESPN team stats: sacks taken a dropback,
// yards a carry; FPI's offensive efficiency; Power 4 +, Group of 6 -), his experience (class, a redshirt year) and his
// frame, with what each spot leans on (a tackle's feet and hands, a guard's drive and finish, a center's calls) and a
// small fixed spread between the five. Size: data/ols.js olSizeGrade on the ESPN bio. Length: from height (no college
// arm measurements are public). Hand-check (honors no team stat sees): ${Object.entries(HAND).map(([k, h]) => `${k.split('|')[1]} (${k.split('|')[0]}) +${h.shift}: ${h.why}`).join('; ')}.
// ovr: the game's formula (utils/simulation.js calcOVROL) through the college curve (utils/cfbOvr.js).
// Checks on this build:
${checks.join('\n')}
//
// ── Headshots (ESPN only) ──────────────────────────────────────────────────────────────────────────────────────────
// ${rows.filter(m => m.espn && photos[m.espn]?.file).length} rows have one: ESPN's college-football photo (350x254 combiner crop, webp q75,
// public/headshots/cfb_{espn}.webp). The rest show initials. skin: the median skin-coloured pixel of the photo's face box.
`
fs.writeFileSync(path.join(ROOT, 'src/data/cfb-ols.js'), `${header}
export const CFB_OL_TYPES = ${JSON.stringify(TYPES).replace(/,/g, ', ').replace(/"/g, "'")}

export const CFB_OLS = [
${out.join('\n')}
]
`)
console.log(checks.map(s => s.replace(/^\/\/ */, '')).join('\n'))
console.log('missing', missing, 'no ESPN match', rows.filter(m => !m.espn).length)
