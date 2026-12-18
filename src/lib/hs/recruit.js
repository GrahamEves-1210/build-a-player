// HIGH SCHOOL recruiting (owner 12-18): the calendar, his stars and national ranking moving with his play, and the
// offers coming in over time, for football and basketball. Career's third start: HIGH SCHOOL → COLLEGE → draft → pros.
//
// ADAPTER CONTRACT (shared with the basketball agent; keep exactly):
//   Each sport adapter (src/lib/hs/football.js `export const hsFootball`, src/lib/hs/hoops.js `export const hsHoops`) has:
//     sport: 'nfl' | 'bucket'
//     loadColleges(): Promise<data>                      // loadCFB() / loadCBB()
//     base(c, data) → { ovr, stars, rank: { overall, posRank }, posLabel }   // his recruiting grade before HS play (college-boosted OVR, the sport's starsFor/rankFor)
//     playSeason(c, k) → season                          // k 0 junior, 1 senior; pure, deterministic from c.seed + c.hs.school + k; league from hsLeague(`${c.seed}-hs`, c.hs.school)
//     offerPool(data, { c, stars, ovr, seed, skip, n }) → offers   // the sport's offersFor/moreOffers, in the shape its OfferBoard takes
//     statCols, statTop                                  // for SimKit's StatSheet (components/sim/SimKit.jsx), season totals
//   season = { k, cls: 'JR'|'SR', games: [{ n, opp: <school>, home, us, them, won, round: null | 'State Quarterfinal' | 'State Semifinal' | 'State Final' (basketball may have more rounds), line: '312 yds, 4 TD', stats: {} }], w, l, champion, finish: 'State champions' | 'Lost in the state semifinal' | 'Missed the playoffs', totals: {}, line: '3,412 yds, 41 TD', perf: -1..1 (0 = what his stars predict, +1 dominant), honors: ['All-State', ...] }
//
// NOTES on the contract, as football.js reads it (the screen, components/hs/CareerHighSchool.jsx, takes either way):
//   statCols(c, season) → [{ key, label, name?, val, fmt? }] (SimKit sheetRows' shape: each column with its season value);
//     a plain array of { key, label, name? } also works (the value read from season.totals[key])
//   statTop(c) → [key, key, key] (StatSheet's big three); a plain array also works
//   a game may carry big: true (one of his best nights: the offers that follow a game lean to those), and ot (overtime
//   periods) and site ('home' | 'away' | 'neutral'); the screen opens a football game with lib/gameDetail.js footballDetail
//   on game.stats, a basketball one with hoopsQuarters
//
// ── THE CALENDAR (the screen's stages, c.hs.stage) ──
// Football: the junior season (offers after his big games) · the summer (the spring evaluation period and the camps:
//   a ranking update and the biggest run of offers) · the senior season · Signing Day (the early signing period in
//   December, after the season) → college.
// Basketball: the junior season · the summer circuit (the biggest jump in offers) · the early signing period in
//   November, before his senior season (he signs then) · the senior season, signed · the national all-star game, when
//   he's ranked high enough → college.
// He starts with a few offers already (his sophomore film: a 5-star has a handful, a 2-star none). The total by the
// end follows his stars, the way real lists run (a 5-star 25-40 offers, a 4-star 15-25, a 3-star 5-12, a 2-star 2-5),
// and each stretch brings its share of it at the stars he has then; a bigger year brings bigger schools.
// His stars and ranking start where START IN COLLEGE puts them (the adapter's base: his college-boosted OVR) and move
// after each season (its perf) and the summer, never more than one star either way from where he started.
// Everything is seeded by the career: the same career always gets the same calendar.
import { seeded } from '../rng'

const clamp = (a, b, x) => Math.max(a, Math.min(b, x))
const gauss = r => { const u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) }

export const CALENDAR = {
  nfl: ['jr', 'summer', 'sr', 'signing'],
  bucket: ['jr', 'summer', 'signing', 'sr', 'allstar'],
}
const calOf = c => CALENDAR[c?.sport === 'bucket' ? 'bucket' : 'nfl']
// the national ranking's bands by stars (5, 4, 3, 2): cfbRecruit's and cbbRecruit's rankFor
const BANDS = { nfl: [[1, 32], [33, 330], [331, 1400], [1401, 3200]], bucket: [[1, 25], [26, 110], [111, 400], [401, 900]] }
const bandsOf = c => BANDS[c?.sport === 'bucket' ? 'bucket' : 'nfl']
// the share of his final list in by the end of each stretch, by stars (5, 4, 3, 2): the best players hear early
const SHARE = {
  nfl: { soph: [0.3, 0.15, 0.05, 0], jr: [0.6, 0.45, 0.3, 0.15], summer: [0.92, 0.85, 0.7, 0.5], sr: [1, 1, 1, 1], signing: [1, 1, 1, 1] },
  bucket: { soph: [0.25, 0.12, 0.05, 0], jr: [0.45, 0.35, 0.25, 0.15], summer: [0.92, 0.88, 0.82, 0.75], signing: [1, 1, 1, 1], sr: [1, 1, 1, 1] },
}
export const OFFER_RANGE = { 5: [25, 40], 4: [15, 25], 3: [5, 12], 2: [2, 5] }
// (where in his range: how high he sits in his star band most of all, so the top 4-star is near the low 5-stars, then luck)
const totalFor = (c, st) => {
  const s = clamp(2, 5, st.stars), [lo, hi] = OFFER_RANGE[s], t = clamp(0, 1, (st.p ?? s + 0.5) - s)
  return Math.round(lo + (hi - lo) * clamp(0, 1, 0.6 * t + 0.4 * seeded(`${c.seed}-hs-total`)()))
}
// a national all-star game takes about the top 30 seniors in the country
export const ALLSTAR_CUT = 30

// ── his standing: p, a place on one line through the stars (5.99 the No. 1 recruit, 5.0 the last 5-star, 4.99 the first
// 4-star…), the stars and the ranking read off it ──
function standingAt(c, base, p) {
  const stars = clamp(2, 5, Math.floor(p))
  const [best, worst] = bandsOf(c)[5 - stars]
  const t = clamp(0, 1, 1 - (p - stars))   // 0: the top of his band
  const overall = Math.max(1, Math.round(best + t * (worst - best)))
  const posRank = Math.max(1, Math.round((base.rank?.posRank ?? 1) * overall / Math.max(1, base.rank?.overall ?? 1)))
  return { p: Math.round(p * 1000) / 1000, stars, rank: { overall, posRank } }
}
function pOf(c, b) {
  const [best, worst] = bandsOf(c)[5 - clamp(2, 5, b.stars)]
  const t = clamp(0, 1, (b.rank.overall - best) / Math.max(1, worst - best))
  return clamp(2, 5.999, b.stars + Math.min(0.999, 1 - t))
}
// a move on that line, never more than one star from where he started
function moved(c, hs, d) {
  const b = hs.base
  return standingAt(c, b, clamp(Math.max(2, b.stars - 1), Math.min(5.999, b.stars + 1.999), hs.st.p + d))
}

// the offers a stretch brings: up to its share of his list at the stars he has now (none once he's signed)
// (floor: a good season always brings a school or two, even to a player whose list is already long for his stars)
function draw(c, A, data, hs, st, at, floor = 0) {
  if (hs.committed) return []
  const want = Math.max(floor, Math.round(totalFor(c, st) * SHARE[c.sport === 'bucket' ? 'bucket' : 'nfl'][at][5 - st.stars]) - hs.offers.length)
  if (want <= 0) return []
  return A.offerPool(data, { c, stars: st.stars, ovr: hs.base.ovr, seed: `${c.seed}-${at}`, skip: hs.offers.map(o => o.short), n: want }).map(o => ({ ...o, at }))
}
// in-season offers land after a game (his best nights and the wins most of all); about one in four after the season
function attach(c, offers, season) {
  const r = seeded(`${c.seed}-hs-attach-${season.k}`)
  const games = season.games ?? []
  const w = games.map(g => 0.35 + (g.won ? 0.5 : 0) + (g.big ? 1.6 : 0) + (g.round ? 0.4 : 0))
  const sum = w.reduce((a, b) => a + b, 0)
  return offers.map(o => {
    if (!games.length || r() < 0.25) return { ...o, g: null }
    let x = r() * sum, i = 0
    for (; i < w.length - 1; i++) { x -= w[i]; if (x < 0) break }
    return { ...o, g: i }
  }).sort((a, b) => (a.g ?? 99) - (b.g ?? 99))
}
const pick = ({ stars, rank }) => ({ stars, rank })

// ── the stretches ──
// the start: his grade before a high school snap, and the offers off his sophomore film
export function hsInit(c, A, data) {
  const b = A.base(c, data)
  const base = { ovr: b.ovr, stars: b.stars, rank: b.rank, posLabel: b.posLabel }
  const hs0 = { ...(c.hs ?? {}), base, st: standingAt(c, base, pOf(c, b)), offers: [], log: [], seasons: [], honors: [], stage: c.hs?.stage ?? 'jr' }
  const offers = draw(c, A, data, hs0, hs0.st, 'soph')
  return { ...hs0, offers, log: [{ at: 'soph', from: pick(hs0.st), to: pick(hs0.st), offers: offers.map(o => o.short) }] }
}
// a season played: his ranking moves with it, the offers that followed it come in (a basketball senior has signed: none)
export function bookSeason(c, A, data, k) {
  const hs = c.hs
  const s = A.playSeason(c, k)
  const st = moved(c, hs, (s.perf ?? 0) * 0.42 + (s.champion ? 0.06 : 0))
  const at = k ? 'sr' : 'jr'
  const perf = s.perf ?? 0
  const floor = perf > 0.25 ? (st.stars >= 3 ? 2 : 1) : perf > -0.25 && st.stars >= 3 ? 1 : 0
  const add = attach(c, draw(c, A, data, hs, st, at, floor), s)
  const summary = { k, cls: s.cls ?? (k ? 'SR' : 'JR'), w: s.w, l: s.l, finish: s.finish, line: s.line, champion: !!s.champion, honors: s.honors ?? [], perf: Math.round((s.perf ?? 0) * 100) / 100 }
  return {
    ...hs, stage: at, st, offers: [...hs.offers, ...add],
    seasons: [...hs.seasons.filter(x => x.k !== k), summary].sort((a, b) => a.k - b.k),
    honors: [...new Set([...(hs.honors ?? []), ...(s.honors ?? [])])],
    log: [...hs.log.filter(x => x.at !== at), { at, from: pick(hs.st), to: pick(st), offers: add.map(o => o.short) }],
  }
}
// the summer: football's spring evaluation and camps (three schools' camps: the best that have offered or are about to),
// basketball's summer circuit. A good one moves him up the boards on top of the year he had
export function bookSummer(c, A, data) {
  const hs = c.hs
  const r = seeded(`${c.seed}-hs-summer`)
  const jr = hs.seasons.find(x => x.k === 0)
  const form = clamp(-1, 1, gauss(r) * 0.5 + (jr?.perf ?? 0) * 0.3)
  const st = moved(c, hs, form * 0.3)
  const add = draw(c, A, data, hs, st, 'summer')
  const camps = c.sport === 'bucket' ? null : [...add, ...hs.offers].sort((a, b) => (b.tier ?? 0) - (a.tier ?? 0) || (r() - 0.5)).slice(0, 3).map(o => o.short)
  return {
    ...hs, stage: 'summer', st, offers: [...hs.offers, ...add.map(o => ({ ...o, ...(camps?.includes(o.short) ? { camp: true } : {}) }))],
    log: [...hs.log.filter(x => x.at !== 'summer'), { at: 'summer', form: Math.round(form * 100) / 100, from: pick(hs.st), to: pick(st), offers: add.map(o => o.short), ...(camps ? { camps } : {}) }],
  }
}
// Signing Day: basketball's early signing period comes in November, before his senior season, with the last offers of
// the fall; football's in December, after the senior season, with his list already complete
export function bookSigning(c, A, data) {
  const hs = c.hs
  const add = draw(c, A, data, hs, hs.st, 'signing')
  return { ...hs, stage: 'signing', offers: [...hs.offers, ...add], log: [...hs.log.filter(x => x.at !== 'signing'), { at: 'signing', from: pick(hs.st), to: pick(hs.st), offers: add.map(o => o.short) }] }
}
export const sign = (hs, short) => ({ ...hs, committed: short })
// basketball: the national all-star game, when the final ranking has him in the top 30 seniors
export function bookAllStar(c) {
  const hs = c.hs
  const invited = (hs.st?.rank?.overall ?? 999) <= ALLSTAR_CUT
  return { ...hs, stage: 'allstar', allstar: { invited }, honors: invited ? [...new Set([...(hs.honors ?? []), 'National all-star game'])] : hs.honors }
}
// the next stretch on the calendar after this one (null: on to college)
export function nextStage(c) {
  const cal = calOf(c), i = cal.indexOf(c.hs?.stage)
  const n = i >= 0 ? cal[i + 1] ?? null : cal[0]
  // (the all-star game only for a player it invites)
  if (n === 'allstar' && (c.hs?.st?.rank?.overall ?? 999) > ALLSTAR_CUT) return null
  return n
}
// whether a stretch has been played (a season booked, the summer done, his name on a letter, the all-star game called)
export function stageDone(c, stage = c.hs?.stage) {
  const hs = c.hs ?? {}
  if (stage === 'jr') return hs.seasons?.some(x => x.k === 0)
  if (stage === 'sr') return hs.seasons?.some(x => x.k === 1)
  if (stage === 'summer') return hs.log?.some(x => x.at === 'summer')
  if (stage === 'signing') return !!hs.committed
  if (stage === 'allstar') return !!hs.allstar
  return false
}

// ── on to college: a freshman, already signed. The save's high school record stays on c.hs; the points he earned (one
// a season) go in the college bank (CareerCollege / CareerCollegeHoops spend them in the offseason, and the draft
// carries what's left to the pros). His high school stats never count in the pro totals or records ──
export const HS_POINTS = 1
export function toCollege(c) {
  const hs = c.hs
  const school = hs.committed
  const offers = (hs.offers ?? []).map(({ at, g, camp, ...o }) => o)
  return {
    ...c, phase: 'college', age: Math.max(18, c.age ?? 18),
    college: { stage: 'recruit', seasons: [], cls0: 0, stars: hs.st.stars, rank: hs.st.rank, offers, committed: school, fromHS: true, bank: HS_POINTS * (hs.seasons?.length ?? 0) },
    hs: hsSummary(hs),
  }
}
// what the save keeps of high school once it's over (the career card, the career road, Home's line)
export function hsSummary(hs) {
  return {
    school: hs.school, seasons: (hs.seasons ?? []).map(({ k, cls, w, l, finish, line, champion, honors }) => ({ k, cls, w, l, finish, line, champion, honors })),
    stars: hs.st?.stars ?? hs.stars, rank: hs.st?.rank ?? hs.rank, posLabel: hs.base?.posLabel ?? hs.posLabel ?? null,
    honors: hs.honors ?? [], committed: hs.committed ?? null, offers: hs.offers?.length ?? hs.offers ?? 0, done: true,
  }
}
// one line for the career card: 'Cedar Ridge Manatees: 2 state titles, All-American. 5-star, No. 4 nationally'
export function hsLine(hs, schoolTitle = s => (s ? `${s.name} ${s.mascot}` : '')) {
  if (!hs) return ''
  const titles = (hs.seasons ?? []).filter(s => s.champion).length
  const rec = (hs.seasons ?? []).reduce((a, s) => [a[0] + (s.w ?? 0), a[1] + (s.l ?? 0)], [0, 0])
  const best = ['State Player of the Year', 'All-American', 'National all-star game', 'All-State'].find(h => (hs.honors ?? []).includes(h))
  const parts = [titles ? (titles > 1 ? `${titles} state titles` : 'a state title') : `${rec[0]}-${rec[1]} in two seasons`, best ?? null].filter(Boolean)
  const stars = hs.stars ?? hs.st?.stars, rank = hs.rank ?? hs.st?.rank
  return `${schoolTitle(hs.school)}: ${parts.join(', ')}. ${stars}-star, No. ${rank?.overall?.toLocaleString?.() ?? '–'} nationally`
}
