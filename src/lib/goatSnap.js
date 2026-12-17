import { NBA_TEAMS } from '../data/nba-teams'
// What a GOAT was won with (owner 12-17: "allow you to click and view the goat builds"): a small snapshot kept on the
// GOAT itself (lib/progress.js goats[key].s, synced with the account like the count), read by the Profile showcase's
// GOAT list (TrophyCase.jsx). Older GOATs have none; their row shows what is known.
//   { name, team, ovr, ht, wt, rec, champ, award, line, stats: [[value, label]], build: { trait: [player, team, grade] },
//     career only: seasons, legacy, rings, awards }

// the build, trait by trait: who it came from, his team, the grade (0 F … 11 S)
export function snapBuild(build) {
  const out = {}
  for (const [t, c] of Object.entries(build || {})) {
    const who = c?.qbFull || c?.qb || c?.name
    if (!who) continue
    out[t] = [String(who), c.team ?? null, Number.isFinite(c.val) ? Math.round(c.val * 10) / 10 : null]
  }
  return out
}

const n = v => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null)
const pair = (v, label) => (n(v) == null ? null : [n(v), label])
// a football season's headline numbers at the position
export function nflSeasonStats(kind, r) {
  const rows = kind === 'qb' ? [pair(r.seasonPassYds, 'Pass yds'), pair(r.seasonTDs, 'Pass TD'), pair(r.seasonINTs, 'INT')]
    : kind === 'rb' ? [pair(r.seasonRushYds, 'Rush yds'), pair((r.seasonRushTDs ?? 0) + (r.seasonRecTDs ?? 0), 'Total TD'), pair(r.seasonRecYds, 'Rec yds')]
    : kind === 'wr' || kind === 'te' ? [pair(r.seasonRecs, 'Rec'), pair(r.seasonRecYds, 'Rec yds'), pair(r.seasonRecTDs, 'Rec TD')]
    : kind === 'db' ? [pair(r.seasonINTs, 'INT'), pair(r.seasonPBUs, 'PBU'), pair(r.seasonTackles, 'Tackles')]
    : kind === 'dl' ? [pair(r.seasonSacks, 'Sacks'), pair(r.seasonTFL, 'TFL'), pair(r.seasonFF, 'FF')]
    : kind === 'lb' ? [pair(r.seasonTackles, 'Tackles'), pair(r.seasonSacks, 'Sacks'), pair(r.seasonINTs, 'INT')]
    : kind === 'ol' ? [pair(r.seasonSacksAllowed, 'Sacks allowed'), pair(r.seasonPancakes, 'Pancakes'), pair(r.seasonGrade, 'Grade')]
    : kind === 'k' ? [pair(r.seasonFGPct, 'FG %'), pair(r.season50M, '50+ made'), pair(r.seasonPoints, 'Points')]
    : []
  return rows.filter(Boolean)
}
export const nbaSeasonStats = r => [pair(r.ppg, 'PPG'), pair(r.rpg, 'RPG'), pair(r.apg, 'APG'), pair(r.spg, 'SPG'), pair(r.bpg, 'BPG')].filter(Boolean)

// the team's place only, never its nickname: a basketball team's data name is "Cleveland Cavaliers" (football's is
// already the city, "Kansas City"); a name in the NBA's list loses its nickname, Portland's two words
const NBA_NAMES = new Set(NBA_TEAMS.map(t => t.name))
const placeOf = n => { const t = String(n ?? '').trim(); if (!t) return null; if (!NBA_NAMES.has(t)) return t; return t.endsWith(' Trail Blazers') ? t.slice(0, -14) : t.split(' ').slice(0, -1).join(' ') }
// a Simulate Season No. 1
export function seasonSnap({ name, result: r, build, award = null, line, stats = [], ht = null, wt = null }) {
  return {
    name: name || 'Guest', team: placeOf(r?.team?.name) ?? r?.team?.short ?? null, ovr: r?.ovr ?? null, ht, wt,
    rec: r?.wins != null ? `${r.wins}-${r.losses}` : null, champ: !!(r?.sbResult?.won ?? r?.champion), award, line, stats, build: snapBuild(build),
  }
}

// a career's first time at No. 1 on the all-time board
export function careerSnap({ c, totals = null, legacy, line, teamName = null }) {
  const h = c?.body?.height
  return {
    name: c?.name || 'Guest', team: teamName, ovr: c?.ovr ?? null,
    ht: Number.isFinite(h) ? `${Math.floor(h / 12)}'${h % 12}"` : (h ?? null), wt: c?.body?.weight ?? null,
    seasons: c?.seasons?.length ?? null, legacy, rings: totals?.rings ?? null, awards: totals?.awards ?? null, line, build: snapBuild(c?.build),
  }
}
