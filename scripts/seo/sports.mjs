// Shared by the soccer and baseball search pages (scripts/prerender-soccer.mjs, scripts/prerender-baseball.mjs and
// scripts/seo-ratings.mjs): the live switches, the grade scale, slugs, and each sport's players read straight from
// src/data (the same rows the wheel spins), grouped one entry per real man with his rows and his photo.
//
// Nothing here is emitted unless the sport is live (src/lib/soccerLive.js / baseballLive.js). To check the pages
// before then: SEO_FORCE=soccer,baseball npm run build (or SEO_FORCE=all). Never set it on Cloudflare.
import { readFileSync, existsSync } from 'fs'
import { isClean } from '../clean-flag.mjs'
import { cleanTerms } from '../../src/lib/termMap.js'
// a club's address in the clean build (every build since 11-30) says the club the way its page does, "Manchester
// (Blue)" → /soccer/ratings/manchester-blue: no club's mark in a URL (owner 12-01: break the old links)
const CLEAN_SLUGS = isClean()
const clubSlug = name => slugify(CLEAN_SLUGS ? cleanTerms(name) : name)

export const SITE = 'https://build-a-player.com'
// where the app's own photos are served from in production (src/utils/simulation.js HEADSHOT_BASE)
export const HEADSHOT_CDN = 'https://cdn.jsdelivr.net/gh/GrahamEves-1210/build-a-player@main/public/headshots'
export const GRADES = ['F', 'D', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S']
export const letter = g => GRADES[Math.max(0, Math.min(11, Math.round(g)))]
export const aOrAn = l => (/^[AFS]/.test(l) ? 'an' : 'a')

const FLAG = { soccer: ['src/lib/soccerLive.js', 'SOCCER_LIVE'], baseball: ['src/lib/baseballLive.js', 'BASEBALL_LIVE'] }
export function forced(sport) {
  const f = (process.env.SEO_FORCE || '').toLowerCase().split(/[\s,]+/).filter(Boolean)
  return f.includes('all') || f.includes('1') || f.includes(sport)
}
export function flagOn(sport) {
  const [file, name] = FLAG[sport]
  return new RegExp(`export const ${name} = true\\b`).test(readFileSync(file, 'utf8'))
}
export const sportLive = sport => flagOn(sport) || forced(sport)

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const FOLD = { ø: 'o', Ø: 'o', æ: 'ae', Æ: 'ae', ß: 'ss', ł: 'l', Ł: 'l', đ: 'd', Đ: 'd', ı: 'i', œ: 'oe', þ: 'th', ð: 'd' }
export const slugify = s => String(s).replace(/[øØæÆßłŁđĐıœþð]/g, c => FOLD[c]).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
export const ft = inches => (inches > 0 ? `${Math.floor(inches / 12)}'${inches % 12}"` : null)

const json = p => JSON.parse(readFileSync(p, 'utf8'))
const photoOk = key => key && existsSync(`public/headshots/${key}.webp`)
const photoUrl = key => `${HEADSHOT_CDN}/${key}.webp`

// one entry per real man: key = ESPN id where there is one, else name and team (two men can share a name)
function group(rows, keyOf) {
  const by = new Map()
  for (const r of rows) {
    const k = keyOf(r)
    if (!by.has(k)) by.set(k, { name: r.row.name, short: r.row.short || r.row.name, rows: [] })
    by.get(k).rows.push(r)
  }
  return [...by.values()]
}
// slugs from the name; men who share one get their team on the end
function assignSlugs(people, teamSlugs) {
  const base = new Map()
  for (const p of people) { const s = slugify(p.name); base.set(s, [...(base.get(s) || []), p]) }
  const used = new Set(teamSlugs)
  for (const [s, list] of base) {
    for (const p of list) {
      let slug = list.length > 1 || used.has(s) ? `${s}-${p.rows[0].teamSlug}` : s
      if (used.has(slug)) throw new Error(`seo: slug ${slug} taken twice`)
      used.add(slug); p.slug = slug
    }
  }
}

// ── Soccer ──────────────────────────────────────────────────────────────────
export const SOCCER_ROLE = { ST: 'Striker', SS: 'Second Striker', LW: 'Left Winger', RW: 'Right Winger', AM: 'Attacking Midfielder', CM: 'Central Midfielder', DM: 'Defensive Midfielder' }
const SOCCER_PHRASE = {
  pace: 'pace', finishing: 'finishing', shotPower: 'shot power', dribbling: 'dribbling',
  passing: 'passing', positioning: 'off-ball movement', heading: 'work in the air',
  size: 'physical frame', composure: 'composure in front of goal',
}

export async function loadSoccer() {
  const A = await import('../../src/data/soccer-attrs.js')
  const S = await import('../../src/data/soccer-strikers.js')
  const C = await import('../../src/data/soccer-clubs.js')
  const L = await import('../../src/data/soccer-legends.js')
  const N = await import('../../src/data/soccer-nations.js')
  const ESPN = json('src/data/soccer-headshots.json'), FM = json('src/data/soccer-fotmob-headshots.json')
  const clubOf = new Map(C.SOCCER_ALL_CLUBS.map(c => [c.short, c]))
  const leagueName = new Map([...C.SOCCER_SIM_LEAGUES, ...C.OTHER_LEAGUES].map(l => [l.id, l.name]))
  const nationName = new Map([...N.CAREER_NATIONS, ...N.WC_ALL_NATIONS].map(n => [n.short, n.name]))
  const ucl = new Set(C.UCL_SHORTS)
  // the photo the app shows (lib/soccerFace.js): ESPN's, else his FotMob studio photo on the exact name and team
  // (never the by-name guess: two men share some names, and initials beat the wrong face)
  const face = r => {
    const e = r.espn != null ? ESPN[String(r.espn)] : null
    if (e) return String(e).replace(/\.(webp|png|jpe?g)$/i, '')
    const id = FM[`${r.name}|${r.team}`]
    return id ? `soccer/fmr-${id}` : null
  }

  // the clubs' rows: the Champions League wheel and the domestic leagues Career and Squad Builder spin from
  const seen = new Set(), rows = []
  for (const r of [...S.UCL_STRIKERS, ...S.SOCCER_STRIKERS]) {
    const k = `${r.name}|${r.team}`; if (seen.has(k)) continue; seen.add(k)
    const club = clubOf.get(r.team)
    rows.push({ row: r, kind: 'club', teamKey: r.team, teamName: club.name, teamSlug: clubSlug(club.name),
      context: ucl.has(r.team) ? 'Champions League' : leagueName.get(club.league) ?? 'Club' })
  }
  for (const r of L.WC_LEGENDS) {
    const name = nationName.get(r.team) ?? r.team
    rows.push({ row: r, kind: 'legend', teamKey: r.team, teamName: name, teamSlug: slugify(name),
      context: `World Cup legend${r.peak ? `, peak ${r.peak}` : ''}` })
  }
  for (const x of rows) { x.types = A.SOCCER_TYPES; x.position = SOCCER_ROLE[x.row.role] ?? 'Forward'; x.posShort = x.row.role }

  // teams: the clubs (by league) and the legends' nations
  const teams = new Map()
  for (const x of rows) {
    if (!teams.has(x.teamSlug)) {
      const club = x.kind === 'club' ? clubOf.get(x.teamKey) : null
      teams.set(x.teamSlug, { slug: x.teamSlug, key: x.teamKey, name: x.teamName, kind: x.kind,
        group: club ? (leagueName.get(club.league) ?? 'Other') : 'World Cup legends', rows: [] })
    }
    teams.get(x.teamSlug).rows.push(x)
  }
  const people = group(rows, x => (x.row.espn != null ? `e${x.row.espn}` : `${x.row.name}|${x.teamKey}`))
  for (const p of people) {
    const f = p.rows.map(x => face(x.row)).find(photoOk)
    p.photo = f ? photoUrl(f) : null
    p.primary = p.rows[0]
    const nat = p.rows.find(x => x.row.nation)?.row.nation
    p.nation = nat ? nationName.get(nat) ?? null : null
  }
  assignSlugs(people, [...teams.keys()])
  for (const x of rows) x.person = people.find(p => p.rows.includes(x))
  return {
    id: 'soccer', label: 'Soccer', path: '/soccer', product: 'Build-A-Player Soccer', buildNoun: 'striker',
    attr: A.SOCCER_ATTR, categories: { ST: A.SOCCER_CATEGORIES }, catsOf: () => A.SOCCER_CATEGORIES,
    phrase: SOCCER_PHRASE, people, teams: [...teams.values()],
    teamGroups: [...[...C.SOCCER_SIM_LEAGUES, ...C.OTHER_LEAGUES].map(l => l.name), 'World Cup legends'],
    bio: (x, p) => [
      x.row.age && x.kind === 'club' ? `Age ${x.row.age}` : null, ft(x.row.height), x.row.weight ? `${x.row.weight} lb` : null,
      x.row.foot ? `${x.row.foot[0].toUpperCase()}${x.row.foot.slice(1)} foot` : null, x.kind === 'club' ? p.nation : null,
      x.row.years ? `Internationals ${x.row.years}` : null,
    ].filter(Boolean),
    legendLine: x => (x.kind === 'legend' ? `Graded at his peak${x.row.peak ? ` (${x.row.peak})` : ''} with ${x.teamName}${x.row.years ? `, international career ${x.row.years}` : ''}.` : null),
  }
}

// ── Baseball ────────────────────────────────────────────────────────────────
export const MLB_ROLE = { C: 'Catcher', '1B': 'First Baseman', '2B': 'Second Baseman', '3B': 'Third Baseman', SS: 'Shortstop', LF: 'Left Fielder',
  CF: 'Center Fielder', RF: 'Right Fielder', DH: 'Designated Hitter', SP: 'Starting Pitcher', RP: 'Relief Pitcher', CL: 'Closer' }
const MLB_PHRASE = {
  contact: 'bat-to-ball skill', power: 'raw power', eye: 'plate discipline', avoidK: 'strikeout avoidance', gap: 'gap-to-gap pop',
  speed: 'speed', baserunning: 'baserunning', fielding: 'glove', arm: 'arm strength', clutch: 'production in big spots',
  velocity: 'velocity', fastball: 'fastball', slider: 'slider', curveball: 'curveball', cutter: 'cutter', movement: 'fastball movement', breaking: 'breaking ball', changeup: 'changeup', control: 'control',
  command: 'command', stamina: 'stamina', groundball: 'ground-ball rate', composure: 'composure in high-leverage spots', pitchIQ: 'pitch mix and sequencing',
}

export async function loadBaseball() {
  const A = await import('../../src/data/mlb-attrs.js')
  const B = await import('../../src/data/mlb-batters.js')
  const P = await import('../../src/data/mlb-pitchers.js')
  const LB = await import('../../src/data/mlb-legend-batters.js')
  const LP = await import('../../src/data/mlb-legend-pitchers.js')
  const T = await import('../../src/data/mlb-teams.js')
  const HS = json('src/data/mlb-headshots.json')
  const teamOf = new Map(T.MLB_TEAMS.map(t => [t.short, t]))
  const face = r => (r.espn != null && HS[String(r.espn)] ? String(HS[String(r.espn)]).replace(/\.(webp|png|jpe?g)$/i, '') : null)
  const rows = []
  const add = (list, kind) => {
    for (const r of list) {
      const t = teamOf.get(r.team)
      rows.push({ row: r, kind, teamKey: r.team, teamName: t.name, teamSlug: slugify(t.nick), types: A.MLB_TYPES[r.position],
        side: r.position, position: MLB_ROLE[r.role] ?? (r.position === 'pit' ? 'Pitcher' : 'Hitter'), posShort: r.role,
        context: kind === 'legend' ? `Franchise legend${r.years ? `, ${r.years}` : ''}` : '2026 roster' })
    }
  }
  add(B.MLB_BATTERS, 'current'); add(P.MLB_PITCHERS, 'current'); add(LB.MLB_LEGEND_BATTERS, 'legend'); add(LP.MLB_LEGEND_PITCHERS, 'legend')
  const teams = new Map()
  for (const t of T.MLB_TEAMS) teams.set(slugify(t.nick), { slug: slugify(t.nick), key: t.short, name: t.name, kind: 'club',
    group: `${t.league === 'AL' ? 'American' : 'National'} League ${t.division}`, rows: [] })
  for (const x of rows) teams.get(x.teamSlug).rows.push(x)
  const people = group(rows, x => (x.row.espn != null ? `e${x.row.espn}` : `${x.row.name}|${x.teamKey}`))
  for (const p of people) {
    // a current row leads (his club today), then the legend rows
    p.rows.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'current' ? -1 : 1))
    const f = p.rows.map(x => face(x.row)).find(photoOk)
    p.photo = f ? photoUrl(f) : null
    p.primary = p.rows[0]
  }
  assignSlugs(people, [...teams.keys()])
  for (const x of rows) x.person = people.find(p => p.rows.includes(x))
  const groups = []
  for (const lg of ['American', 'National']) for (const d of T.MLB_DIVISIONS) groups.push(`${lg} League ${d}`)
  return {
    id: 'baseball', label: 'Baseball', path: '/baseball', product: 'Build-A-Player Baseball', buildNoun: 'player',
    attr: A.MLB_ATTR, traits: [...A.BAT_TYPES, ...A.PIT_TYPES], bat: A.BAT_TYPES, pit: A.PIT_TYPES, catsOf: x => A.MLB_CATEGORIES[x.side], phrase: MLB_PHRASE, people, teams: [...teams.values()], teamGroups: groups,
    bio: x => [
      x.row.age ? `Age ${x.row.age}` : null, ft(x.row.height), x.row.weight ? `${x.row.weight} lb` : null,
      x.row.bats && x.row.throws ? `Bats ${x.row.bats === 'S' ? 'switch' : x.row.bats}, throws ${x.row.throws}` : null,
    ].filter(Boolean),
    legendLine: x => (x.kind === 'legend' ? `Graded on his years with the ${x.row.club ?? x.teamName}${x.row.years ? ` (${x.row.years})` : ''}.` : null),
  }
}

// ── The write-up: plain sentences from his grades, nothing else ─────────────
const pick = (s, n) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % n }
export function rated(x) { return x.types.map((t, i) => ({ t, g: x.row.attrs[t], i })).filter(r => r.g != null) }   // (a pitch he doesn't throw has no grade)
export function topOf(x) {
  const r = rated(x).sort((a, b) => b.g - a.g || a.i - b.i)
  return r
}
export function summary(sport, x, poolAvgRank) {
  const s = x.row.short || x.row.name
  const r = topOf(x), lab = t => sport.attr[t].label, ph = t => sport.phrase[t]
  const [a, b] = r, low = r[r.length - 1]
  const La = letter(a.g), Lb = letter(b.g)
  const out = []
  const v = pick(x.row.name, 3)
  const tops = r.filter(e => e.g === 11).map(e => lab(e.t))
  const list = l => (l.length === 2 ? `both ${l[0]} and ${l[1]}` : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`)
  if (tops.length >= 2) out.push(`${s} grades out at S, the top of the scale, in ${list(tops)}.`)
  else if (tops.length === 1) out.push(`${s}'s standout tool is his ${ph(a.t)}: ${lab(a.t)} grades S, the top of the scale, with ${lab(b.t)} next at ${Lb}.`)
  else if (v === 0) out.push(`${s}'s best tools are his ${ph(a.t)} and his ${ph(b.t)}: ${lab(a.t)} ${La}, ${lab(b.t)} ${Lb}.`)
  else if (v === 1) out.push(`The strengths of ${s}'s game are his ${ph(a.t)} and ${ph(b.t)}, graded ${La} and ${Lb}.`)
  else out.push(`${s} rates highest in ${lab(a.t)} (${La}) and ${lab(b.t)} (${Lb}).`)
  const Ll = letter(low.g)
  if (low.g <= 2) out.push(`${lab(low.t)} is the clear weakness at ${Ll}.`)
  else if (low.g <= 4) out.push(`His lowest grade is ${lab(low.t)}, ${aOrAn(Ll)} ${Ll}.`)
  else out.push(`Even his lowest grade, ${lab(low.t)}, is ${aOrAn(Ll)} ${Ll}, so there is no real hole in his game.`)
  const avg = r.reduce((n, e) => n + e.g, 0) / r.length, La2 = letter(avg)
  if (poolAvgRank != null && poolAvgRank <= 0.05) out.push(`Across all ${r.length} ratings he averages ${aOrAn(La2)} ${La2}, one of the most complete profiles in the game.`)
  else if (poolAvgRank != null && poolAvgRank <= 0.2) out.push(`Across all ${r.length} ratings he averages ${aOrAn(La2)} ${La2}, in the top fifth of the pool.`)
  else out.push(`Across all ${r.length} ratings he averages ${aOrAn(La2)} ${La2}.`)
  return out.join(' ')
}
export const avgOf = x => { const g = x.types.map(t => x.row.attrs[t]).filter(v => v != null); return g.reduce((n, v) => n + v, 0) / Math.max(1, g.length) }
