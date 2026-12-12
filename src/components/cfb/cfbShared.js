import { collegeHint } from '../../lib/teamHint'
import { seeded } from '../../lib/rng'
import { FIRST_NAMES, LAST_NAMES, pickName } from '../../lib/playerNames'
// College Football: the small shared pieces of the mode's screens (positions, labels, logos) and its saves.
//
// SAVING: a college season is kept on this device only (localStorage). Football's boards can't take it:
// the live server checks every saved season against its own NFL rosters (live/src/submit.js →
// lib/verifyCore.js checkSeason) and would turn a college build away, and football's profile and
// achievement queries read `simulations` by leaving modes out (ProfilePage's QB query, lib/progress.js
// counts), so college rows there would be counted as NFL seasons. College seasons get their own table
// instead: supabase/cfb_mode.sql (NOT run). saveSeasonCloud below is the hook: it does nothing until
// CFB_CLOUD is true, the SQL has been run, and the server checks college builds.
export const CFB_CLOUD = false

export const CFB_POS = {
  qb: { label: 'QB', name: 'Quarterback', fig: '/qb-silhouette.webp' },
  wr: { label: 'WR', name: 'Wide Receiver', fig: '/wr-silhouette.png' },
  rb: { label: 'RB', name: 'Running Back', fig: '/rb-silhouette.webp' },
  te: { label: 'TE', name: 'Tight End', fig: '/wr-silhouette.png' },
  ol: { label: 'OL', name: 'Offensive Line', fig: '/ol-silhouette.webp' },
  dl: { label: 'DL', name: 'Defensive Line', fig: '/dl-silhouette.webp', def: true },
  lb: { label: 'LB', name: 'Linebacker', fig: '/lb-silhouette.webp', def: true },
  db: { label: 'DB', name: 'Defensive Back', fig: '/db-silhouette.png', def: true },
}
// a defender's spot, the word for it (his Size chip's man's: utils/cfbSimulation.js buildSub)
export const SPOT_LABEL = { edge: 'EDGE', dt: 'DT', cb: 'CB', s: 'S', lb: 'LB', LT: 'LT', LG: 'LG', C: 'C', RG: 'RG', RT: 'RT' }
export const SPOT_NAME = { edge: 'Edge Rusher', dt: 'Defensive Tackle', cb: 'Cornerback', s: 'Safety', lb: 'Linebacker', LT: 'Left Tackle', LG: 'Left Guard', C: 'Center', RG: 'Right Guard', RT: 'Right Tackle' }
const OL_SPOT = new Set(['LT', 'LG', 'C', 'RG', 'RT'])
export const spotOf = (pos, build) => (pos === 'dl' ? (build?.size?.subpos === 'dt' ? 'dt' : 'edge') : pos === 'db' ? (build?.size?.subpos === 's' ? 's' : 'cb') : pos === 'ol' ? (OL_SPOT.has(build?.size?.subpos) ? build.size.subpos : 'LT') : null)

// The pool a build's wheels deal from: this season's rosters, or each school's legends (data/cfb-legends.js).
// Only the wheels change: the offers, the season against today's schools and the draft are the same either way.
// Kept with the build ('pool' on the saved progress) and on every finished season, so an All-Time season is
// never read as a current one (the list on the first screen, bap_cfb_seasons, cfb_seasons.pool)
export const CFB_POOLS = {
  current: { label: 'Current', tag: null, sub: '2026 ROSTERS' },
  alltime: { label: 'All-Time', tag: 'ALL-TIME', sub: 'SCHOOL LEGENDS' },
}
export const poolOf = v => (v === 'alltime' ? 'alltime' : 'current')

const CLASS = { FR: 'Freshman', SO: 'Sophomore', JR: 'Junior', SR: 'Senior', GR: 'Graduate' }
// 'RS-JR' → 'Redshirt Junior', 'SO' → 'Sophomore'
export function classLabel(y) {
  if (!y) return null
  const s = String(y).toUpperCase()
  const rs = s.startsWith('RS')
  const base = CLASS[s.replace(/^RS-?/, '')] ?? s
  return rs ? `Redshirt ${base}` : base
}
// short form for tight rows: 'RS-JR' stays, 'JR' stays
export const classShort = y => (y ? String(y).toUpperCase() : '')

export const cfbLogo = short => (short ? `/logos/cfb/${String(short).replace(/^cfb\//, '')}.png` : '')
export const cfbLogoDark = short => (short ? `/logos/cfb/dark/${String(short).replace(/^cfb\//, '')}.png` : '')
export const confLogo = c => c?.logo ?? `/logos/cfb/conf-${c?.id ?? c?.short}.png`

// ── the build or season in progress ─────────────────────────────────────────
const PROGRESS = 'bap_cfb_progress'
export function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem(PROGRESS))
    return p && CFB_POS[p.pos] && p.build ? p : null
  } catch { return null }
}
export function saveProgress(p) { try { localStorage.setItem(PROGRESS, JSON.stringify(p)) } catch {} }
export function clearProgress() { try { localStorage.removeItem(PROGRESS) } catch {} }

// ── finished seasons (this device) ──────────────────────────────────────────
const SEASONS = 'bap_cfb_seasons'
const KEEP = 60
export function seasonsLocal() { try { const a = JSON.parse(localStorage.getItem(SEASONS)); return Array.isArray(a) ? a : [] } catch { return [] } }

// a season, as the list keeps it (and as cfb_seasons would take it). r: runCFBSimulation's result
export function summaryOf(r, { pos, build, types, ovr, name, userName, pool = 'current' }) {
  const c = r.cfb ?? {}
  const H = c.awards?.heisman
  const ap = c.apPath ?? []
  return {
    at: Date.now(), pos, pool: poolOf(pool), ovr: r.ovr ?? ovr, archetype: name, player: userName,
    team: r.team?.short, teamName: r.team?.school ?? r.team?.name, conf: r.team?.conf ?? null,
    wins: c.record?.final ? +c.record.final.split('-')[0] : r.wins, losses: c.record?.final ? +c.record.final.split('-')[1] : r.losses,
    record: c.record?.final ?? `${r.wins}-${r.losses}`,
    finalRank: ap.length ? ap[ap.length - 1].rank ?? null : null,
    confChamp: !!c.confChamp, cfp: !!c.cfpSeed, cfpSeed: c.cfpSeed ?? null,
    title: !!r.champion, bowl: c.bowl?.bowl ?? null,
    heisman: !!H?.userWon, heismanFinalist: !!H?.userFinalist,
    allAmerican: c.awards?.allAmerica?.user ?? null,
    draft: c.draft?.label ?? null,
    seed: r.seed ?? null,
    build: Object.fromEntries(types.filter(t => build[t]).map(t => [t, { qb: build[t].qbFull, team: build[t].school, val: build[t].val }])),
  }
}

export function saveSeasonLocal(row, user) {
  try { localStorage.setItem(SEASONS, JSON.stringify([row, ...seasonsLocal()].slice(0, KEEP))) } catch {}
  saveSeasonCloud(row, user)
}

// THE HOOK (off): a signed-in player's season to its own table, never football's `simulations`
export async function saveSeasonCloud(row, user) {
  if (!CFB_CLOUD || !user?.id) return null
  const { supabase } = await import('../../lib/supabase')
  if (!supabase) return null
  return supabase.from('cfb_seasons').insert({
    user_id: user.id, position: row.pos, ovr: row.ovr, wins: row.wins, losses: row.losses, team: row.team, conf: row.conf,
    final_rank: row.finalRank, conf_champ: row.confChamp, cfp_seed: row.cfpSeed, national_champ: row.title,
    heisman: row.heisman, all_american: row.allAmerican, draft: row.draft, build: row.build,
    // (All-Time seasons carry their pool: the column is supabase/cfb_alltime.sql, NOT run. A current season sends
    // nothing and takes the column's default, so current saves work whether or not that file has been run)
    ...(row.pool === 'alltime' ? { pool: 'alltime' } : {}),
  })
}

// A finished college season, as lib/progress.js books any season ('bap:season'): XP, coins, missions and
// achievements by football's rules. sport 'cfb' keeps it out of the NFL counts (progress.js: cfbSeasons,
// never nflSeasons or positions), and localOnly because no database keeps it (Salary Cap's way).
// The ref is the result, so the season page's rewards panel (AppSeason SeasonRewards) finds it.
export function seasonEvent(r, pos, sandbox = false, pool = 'current') {
  const c = r.cfb ?? {}
  const [w, l] = String(c.record?.final ?? `${r.wins}-${r.losses}`).split('-').map(Number)
  return {
    sport: 'cfb', pos, mode: 'cfb', pool: poolOf(pool), localOnly: true, sandbox: !!sandbox,
    wins: w, losses: l, playoffs: !!c.cfpSeed, champion: !!r.champion,
    award: !!c.awards?.heisman?.userWon, awardName: 'Heisman',
    ovr: r.ovr, ref: r,
  }
}

// The one gap between a college grade and an NFL grade, both ways: going to college adds it (Start in College),
// the jump to the pros takes it off (Enter the NFL Draft). Two steps on every trait (A+ to A-, B to C+),
// physical, skill and mental alike (the owner's rule, 2026-11-10; it was a full letter, three steps, for a day);
// Size is his height and weight, the same at both levels
// (his frame and his arms are his: a lineman's Length stays with his Size)
export const collegeGap = (pos, t) => (t === 'size' || t === 'length' ? 0 : 2)

// The college season's draft projection, as the picks a Career's draft starts from (lib/career.js stockOf reads
// c.college.proj): the projection's own pick range; an undrafted grade is the last picks of the seventh round
// (Career drafts everyone: its draft has no free-agent pool)
// (a season saved before the projection carried picks: the whole of its tier's range)
const TIER_SPAN = { top10: [1, 10], r1: [11, 32], day2: [33, 96], day3: [97, 224] }
export const pickOf = draft => (Array.isArray(draft?.pick) ? draft.pick : draft?.pick === undefined ? TIER_SPAN[draft?.tier] ?? null : null)
export function draftProj(draft) {
  if (!draft) return null
  return pickOf(draft) ?? (draft.tier === 'pfa' ? [193, 224] : [212, 224])
}
// the projection in words: "Round 1 · Picks 1-5", "Rounds 2-3 · Picks 55-79", "Undrafted"
export function projText(draft) {
  const p = pickOf(draft)
  if (!Array.isArray(p)) return 'Undrafted'
  const a = Math.ceil(p[0] / 32), b = Math.ceil(p[1] / 32)
  return `${a === b ? `Round ${a}` : `Rounds ${a}-${b}`} · ${p[0] === p[1] ? `Pick ${p[0]}` : `Picks ${p[0]}-${p[1]}`}`
}

// a real player's headshot by name and school (the Heisman ceremony, the draft board): pools from lib/cfbLoad.js
export function photoLookup(pools, base) {
  const m = new Map()
  for (const k of Object.keys(CFB_POS)) for (const p of pools?.[k] ?? []) if (p.headshot) m.set(`${p.name}|${p.team}`, collegeHint(`${base}/${p.headshot}.webp`, p.team, 'cfb'))
  return (name, school) => m.get(`${name}|${school}`) ?? null
}

// ── A later season's rosters (College Football mode and Career's Start in College: the second season on) ──────
// The country moves on a year with him, the way a roster really turns over:
//  · every senior (SR, RS-SR, GR) is gone, out of eligibility; a junior with a Day 2 grade or better (EARLY_OUT)
//    declares for the draft; everyone else moves up a class (FR → SO, RS-SO → RS-JR …) and gets better: a step on
//    his three weakest traits after his freshman or sophomore year, two after that (not his size), his overall moved
//    by what that is worth. That growth is what keeps a program strong: its returning players develop.
//  · the depth chart is rebuilt best first, so when a starter leaves, the returning backup usually takes the job.
//  · each school signs a freshman for every spot it lost, and fills each room to one man past its starters (QB, RB,
//    TE: two; WR: four; EDGE three, DT two, CB three, S two). The data has no incoming classes, so a signee is a
//    made-up player (gen: true, a name off lib/playerNames.js, no photo), rated like a real freshman: modeled on
//    the man whose spot he fills, one to three steps down on every trait but his size, so a blue-chip signee at a
//    big program is a high-upside reserve who usually sits behind the returning starter. He starts only when the
//    room has nobody better. He's always a true freshman or a redshirt freshman, never a sophomore, junior or
//    senior out of thin air (a made-up upperclassman exists only in the first season's world), and he moves up a
//    class a year from there with his name.
// Every season is made from the one before it, with the same seeds for everybody: season three's rosters are the
// same country whoever plays it. seasonData(data, k): season k (0 = the first), the shared data untouched
const NEXT_CLASS = { FR: 'SO', SO: 'JR', JR: 'SR' }
const OUT_AFTER = new Set(['SR', 'GR', '5TH'])
const EARLY_OUT = { qb: 91, rb: 89, wr: 91, te: 92, ol: 92, dl: 91, db: 91, lb: 91 }   // a junior this good goes pro (about the draft board's Day 2 line)
// (a defender's depth is inside his spot: two edges and a tackle, two linebackers, two corners and a safety start)
// (the line's are its five spots, a starter at each)
const DEF_SPOTS = { dl: { edge: ['EDGE', 2], dt: ['DT', 1] }, lb: { lb: ['LB', 2] }, db: { cb: ['CB', 2], s: ['S', 1] }, ol: { LT: ['LT', 1], LG: ['LG', 1], C: ['C', 1], RG: ['RG', 1], RT: ['RT', 1] } }
const STARTS_AT = { qb: 1, rb: 1, te: 1, wr: 3 }   // (the starters the season sim plays at each offensive spot)
const NEW_CLASS = ['FR', 'FR', 'RS-FR']
// (the traits a player steps up after each class year: a signee came in green and grows fastest, a real player a step on his weakest two or three)
const GREEN = { FR: 1, 'RS-FR': 0 }
const GROW = { gen: { FR: 7, SO: 5, JR: 3 }, real: { FR: 3, SO: 3, JR: 2 } }
// (a signee's ceiling: the man whose spot he took, trait for trait, so a program's players grow into what
// that program has, and a mid-major doesn't turn out a 97 every year)
const ceilOf = model => ({ ...model.attrs })
const toChips = attrs => Object.fromEntries(Object.entries(attrs ?? {}).map(([t, v]) => [t, { type: t, val: v }]))
function nextYear(pools, k, sim) {
  const ovrOf = (pos, attrs) => sim?.calcCFBOVR?.(toChips(attrs), Object.keys(attrs ?? {}), pos) ?? null
  // (a player's listed overall moves by what the change in his traits is worth on the build's own formula)
  const reOvr = (pos, p, attrs) => { const a = ovrOf(pos, p.attrs), b = ovrOf(pos, attrs); return a == null || b == null ? p.ovr : Math.max(40, Math.min(99, (p.ovr ?? b) + (b - a))) }
  // (the numbers each school already wears, so a signee who isn't taking a departed man's number gets a free one)
  const worn = {}
  for (const list of Object.values(pools)) for (const p of list) if (p.number != null) (worn[p.team] ??= new Set()).add(p.number)
  return Object.fromEntries(Object.entries(pools).map(([pos, list]) => {
    const names = new Set(list.map(p => p.name))
    const by = {}
    for (const p of list) (by[p.team] ??= []).push(p)
    const out = []
    const subOf = p => (DEF_SPOTS[pos] ? p.subpos ?? (pos === 'dl' ? 'edge' : pos === 'lb' ? 'lb' : pos === 'ol' ? 'LT' : 'cb') : pos)
    for (const [team, was] of Object.entries(by)) {
      const r = seeded(`cfb-roster-${k}-${pos}-${team}`), redshirt = seeded(`cfb-redshirt-${k}-${pos}-${team}`)
      const room = []
      const gone = []
      for (const p of was) {
        const cur = String(p.year ?? 'SO').toUpperCase(), rs = cur.startsWith('RS-'), base = cur.replace(/^RS-/, '')
        if (OUT_AFTER.has(base) || !NEXT_CLASS[base] || (base === 'JR' && (p.ovr ?? 0) >= EARLY_OUT[pos])) { gone.push(p); continue }
        const weak = Object.keys(p.attrs ?? {}).filter(t => t !== 'size' && p.attrs[t] < (p.ceil?.[t] ?? 11)).sort((a, b) => p.attrs[a] - p.attrs[b]).slice(0, GROW[p.gen ? 'gen' : 'real'][base])
        const attrs = { ...p.attrs, ...Object.fromEntries(weak.map(t => [t, p.attrs[t] + 1])) }
        // (a made-up true freshman who didn't start often took a redshirt: he's a redshirt freshman next year, a year
        // of eligibility kept. That's what spreads a room's classes, so a whole room never graduates at once)
        const sat = p.gen && cur === 'FR' && (p.depth ?? 1) > (DEF_SPOTS[pos] ? DEF_SPOTS[pos][subOf(p)]?.[1] ?? 1 : STARTS_AT[pos] ?? 1) && redshirt() < 0.5
        room.push({ ...p, year: sat ? 'RS-FR' : `${rs ? 'RS-' : ''}${NEXT_CLASS[base]}`, attrs, ovr: reOvr(pos, p, attrs) })
      }
      // a signee: a freshman modeled on the man whose spot he fills, a step or three down on every trait
      const sign = (model, ownNumber) => {
        const attrs = Object.fromEntries(Object.entries(model.attrs ?? {}).map(([t, v]) => { const x = r(); return [t, t === 'size' ? v : Math.max(1, v - (x < 0.3 ? 1 : x < 0.8 ? 2 : 3) - (v >= 9 ? 1 : 0))] }))
        let name
        for (let i = 0; i < 12 && (!name || names.has(name)); i++) name = `${pickName(FIRST_NAMES, r)} ${pickName(LAST_NAMES, r)}`
        names.add(name)
        const { espn, headshot, s26, s25, captain, number, slot, ...rest } = model   // (his school, colors and frame stay with the spot)
        let num = ownNumber ? number : null
        if (num == null) { const w = (worn[team] ??= new Set()); for (let i = 0; i < 40 && (num == null || w.has(num)); i++) num = Math.floor(r() * 100); w.add(num) }
        const p = { ...rest, number: num, name, short: name.split(' ').pop(), year: NEW_CLASS[Math.floor(r() * NEW_CLASS.length)], attrs, ovr: reOvr(pos, model, attrs), gen: true, ceil: ceilOf(model) }
        room.push(p)
        return p
      }
      // (a class every year at every spot: a signee for each man who left, at least one, and the room filled to its
      // size, so there's always a backup a year or two along. A room over its size loses its lowest made-up reserve
      // to the transfer portal, never a starter and never this year's signee)
      const spots = DEF_SPOTS[pos] ? Object.entries(DEF_SPOTS[pos]).map(([sub, [, n]]) => [sub, n]) : [[pos, STARTS_AT[pos] ?? 1]]
      for (const [sub, n] of spots) {
        const left = gone.filter(p => subOf(p) === sub)
        const model = [...left, ...was.filter(p => subOf(p) === sub)].sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0))[0]
        if (!model) continue
        const size = n + (DEF_SPOTS[pos] ? 1 : 2)
        const here = () => room.filter(p => subOf(p) === sub)
        const signed = new Set()
        for (let i = 0; i < Math.max(1, left.length) || here().length < size; i++) signed.add(sign(left[i] ?? model, !!left[i]))
        for (let extra = here().length - size; extra > 0; extra--) {
          const out = here().sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0)).slice(n).filter(p => p.gen && !signed.has(p)).pop()
          if (!out) break
          room.splice(room.indexOf(out), 1)
        }
      }
      // (the depth chart, best first, with a coach's lean to the veteran: a true freshman has to be clearly better to start)
      const rank = p => (p.ovr ?? 0) - (GREEN[String(p.year).toUpperCase()] ?? 0)
      room.sort((a, b) => rank(b) - rank(a) || (a.depth ?? 9) - (b.depth ?? 9))
      if (DEF_SPOTS[pos]) {
        // (each spot's own depth chart: EDGE1 and EDGE2, DT1; CB1 and CB2, S1)
        for (const [sub, [tag, n]] of Object.entries(DEF_SPOTS[pos])) room.filter(p => subOf(p) === sub).forEach((p, i) => out.push({ ...p, depth: i + 1, starter: i < n, slot: i < n ? (pos === 'ol' ? tag : `${tag}${i + 1}`) : null }))
      } else room.forEach((p, i) => out.push({ ...p, depth: i + 1, starter: i === 0 }))
    }
    return [pos, out]
  }))
}
const seasonsCache = new WeakMap()
export function seasonData(data, season) {
  const k = Math.max(0, Math.min(8, Math.floor(season ?? 0)))
  if (!data || !k) return data
  const memo = seasonsCache.get(data) ?? new Map()
  seasonsCache.set(data, memo)
  if (!memo.has(k)) memo.set(k, { ...data, pools: nextYear(seasonData(data, k - 1).pools, k, data.sim), season: k })
  return memo.get(k)
}
