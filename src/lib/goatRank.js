// GOAT status (Simulate Season): where a season ranks among the all-time greats at the position (football: the top 25,
// data/nfl-goat.js; basketball: the top 75, data/nba-goat). Read by SimPage / BucketSimPage ScreenGOAT and the final
// report, and by the GOAT counter (No. 1 = one GOAT, lib/progress.js earnGoat).
//
// One fluid score (owner 12-17: "a fluid system where champ and mvp take into account"): the build first, then the
// season. The build is its OVR plus how elite its grades are past the OVR's 99 cap (an all-S build is worth six more
// points than a 99 that only just made it); the season adds the title, the award (and basketball's DPOY) and a
// monster stat line. 105 is No. 1: an all-S build is the GOAT on its own, a plain 99 needs the title, the award and the
// numbers. Nothing under 98 OVR is ever No. 1 (the owner's floor). A Sandbox build is never ranked.
export const GOAT_TOP = 105          // the score that is No. 1
export const GOAT_FLOOR_OVR = 98     // under this, never No. 1
export const ELITE_FROM = 9.5        // the mean grade (0 F … 11 S) past which the build counts beyond its OVR
export const W = { ring: 2.5, award: 2.5, award2: 1, stats: 2, elite: 4 }

// the build's grades, on average (F 0 … S 11): how elite it is
export function eliteOf(build) {
  const vals = Object.values(build || {}).map(c => c?.val).filter(v => Number.isFinite(v))
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0
}
export const isSandboxBuild = build => Object.values(build || {}).some(c => c?.sandbox)

// the score: the build (OVR, plus its grades past the cap), then the season
export function goatScore({ ovr = 0, build = null, ring = false, award = false, award2 = false, stats = 0 }) {
  const elite = Math.max(0, eliteOf(build) - ELITE_FROM) * W.elite
  return ovr + elite + (ring ? W.ring : 0) + (award ? W.award : 0) + (award2 ? W.award2 : 0) + Math.max(0, Math.min(1, stats)) * W.stats
}
// the place on a list of n: the list's entry score is its last place, a 99 with nothing else sits at `at99`, and the
// places above it close in on No. 1 at GOAT_TOP
export function goatPlace(score, ovr, { n, entry, at99 }) {
  let rank = score >= 99 ? at99 - ((score - 99) / (GOAT_TOP - 99)) * (at99 - 1) : n - ((score - entry) / (99 - entry)) * (n - at99)
  rank = Math.round(rank)
  if (score < GOAT_TOP) rank = Math.max(2, rank)       // (rounding never makes a No. 1)
  if (ovr < GOAT_FLOOR_OVR) rank = Math.max(2, rank)
  return Math.max(1, Math.min(n, rank))
}

// Football: a season of 90+ OVR makes the top 25. A monster stat line is up to four steps at the position.
const pts = (v, steps) => steps.filter(x => (v ?? 0) >= x).length
export function nflStatSteps(kind, r) {
  return kind === 'qb' ? pts(r.seasonPassYds, [4500, 5200]) + pts(r.seasonTDs, [38, 48])
    : kind === 'rb' ? pts(r.seasonRushYds, [1600, 2000]) + pts((r.seasonRushTDs ?? 0) + (r.seasonRecTDs ?? 0), [16, 22]) + pts(r.seasonRecYds, [600])
    : kind === 'wr' ? pts(r.seasonRecYds, [1500, 1800]) + pts(r.seasonRecTDs, [13, 17])
    : kind === 'te' ? pts(r.seasonRecYds, [1200, 1500]) + pts(r.seasonRecTDs, [11, 15])
    : kind === 'lb' ? pts(r.seasonTackles, [150, 170]) + pts(r.seasonINTs, [4, 6]) + pts(r.seasonSacks, [6]) + pts(r.seasonFF, [4])
    : kind === 'k' ? pts(r.seasonFGPct, [92, 96]) + pts(r.season50M, [8, 12]) + pts(r.seasonGW, [3])
    : kind === 'ol' ? pts(4 - (r.seasonSacksAllowed ?? 9), [2, 4]) + pts(r.seasonGrade, [88, 92]) + pts(r.seasonPancakes, [55])
    : kind === 'dl' ? pts(r.seasonSacks, r.spot === 'DT' ? [12, 16] : [16, 20]) + pts(r.seasonTFL, [22, 28]) + pts(r.seasonFF, [5])
    : pts(r.seasonINTs, [7, 10]) + pts(r.seasonPickSixes, [2]) + pts(r.seasonPBUs, [18])
}
export const NFL_GOAT_N = 25
export function nflGoatRank(kind, result, wonAward, build = null, sandbox = false) {
  const { ovr = 0 } = result
  if (ovr < 90 || sandbox || isSandboxBuild(build)) return null
  const score = goatScore({ ovr, build, ring: !!result.sbResult?.won, award: !!wonAward, stats: Math.min(4, nflStatSteps(kind, result)) / 4 })
  return goatPlace(score, ovr, { n: NFL_GOAT_N, entry: 90, at99: 7 })
}

// Basketball: a season of 92+ OVR makes the top 75. The stat line: points, boards, assists, steals and blocks past an
// All-NBA level, worth up to the full two points
export const NBA_GOAT_N = 75
export function nbaStatShare(r) {
  const { ppg = 0, rpg = 0, apg = 0, spg = 0, bpg = 0 } = r
  const s = Math.max(0, ppg - 24) * 0.5 + Math.max(0, rpg - 9) * 0.4 + Math.max(0, apg - 7) * 0.4 + Math.max(0, spg - 1.8) * 0.8 + Math.max(0, bpg - 1.8) * 0.8
  return Math.min(1, (s * 1.2) / 8)
}
// All-Time (owner 12-18: "too easy to get … high all time ranking"): the season is played on a franchise at its peak,
// the legends beside him, so the title is more theirs (a ring worth AT_RING, not the full W.ring); and the build is spun
// from the legends' own grades, so the same OVR stands out less: a plain 99 sits AT99_ALLTIME. No. 1 is still 105.
export const AT_RING = 2, AT99_ALLTIME = 13
export function nbaGoatRank(result, awards, build = null, sandbox = false, allTime = false) {
  const { ovr = 0, champion = false } = result
  if (ovr < 92 || sandbox || isSandboxBuild(build)) return null
  const score = goatScore({ ovr, build, ring: !!champion, award: !!awards?.mvp?.isPlayer, award2: !!awards?.dpoy?.isPlayer, stats: nbaStatShare(result) })
    - (allTime && champion ? W.ring - AT_RING : 0)
  return goatPlace(score, ovr, { n: NBA_GOAT_N, entry: 92, at99: allTime ? AT99_ALLTIME : 12 })
}
