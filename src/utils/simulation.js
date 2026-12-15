import { TYPES } from '../data/qbs'
import { RB_TYPES } from '../data/rbs'
import { WR_TYPES, WRS } from '../data/wrs'
import { TE_TYPES, TES } from '../data/tes'
import { DB_TYPES } from '../data/dbs'
import { DL_TYPES } from '../data/dls'
import { LB_TYPES } from '../data/lbs'
import { OL_TYPES, OLS, OL_ATTR_WEIGHT, OL_POS_BY_NAME, OL_ALL_PRO_BALLOT, olOVR } from '../data/ols'
import { OL_LEGENDS } from '../data/ol-legends'
import { NFL_TEAMS, ALLTIME_RATINGS, RB_RATINGS } from '../data/nfl-teams'

export const HEADSHOT_BASE = import.meta.env.DEV
  ? '/headshots'
  : 'https://cdn.jsdelivr.net/gh/GrahamEves-1210/build-a-player@main/public/headshots'

export function nflHeadshot(id) {
  if (!id) return null
  return id.includes('.') ? `${HEADSHOT_BASE}/${id}` : `${HEADSHOT_BASE}/${id}.webp`
}

const TEAM_BY_NAME = Object.fromEntries(NFL_TEAMS.map(t => [t.name, t]))

// A season is only played on ratings that are numbers. A team whose offense or defense isn't one (a Career
// save opened by another version of the game, 2026-11-10: every score came out NaN, every game a loss with
// no score on the card) plays on its own rating, a league-average 5.5 if it has none. A sound team comes
// back as it is, the same object, so nothing else moves.
const TEAM_BY_SHORT = Object.fromEntries(NFL_TEAMS.map(t => [t.short, t]))
const ratingOr = (v, base) => (Number.isFinite(v) ? v : Number.isFinite(base) ? base : 5.5)
export function ratedTeam(team) {
  if (!team || (Number.isFinite(team.off) && Number.isFinite(team.def))) return team
  const base = TEAM_BY_SHORT[team.short]
  return { ...team, off: ratingOr(team.off, base?.off), def: ratingOr(team.def, base?.def) }
}

// A better record counts a little in the playoffs: a point of win chance a game per win over 11
const recordEdge = wins => Math.min(0.05, Math.max(-0.03, (wins - 11) * 0.01))

// All-time ratings keyed by team name for opponent lookups
const ALLTIME_BY_NAME = Object.fromEntries(
  NFL_TEAMS.map(t => [t.name, { ...t, ...(ALLTIME_RATINGS[t.short] ?? { off: 8, def: 8 }) }])
)

// All-Time difficulty. Builds drafted from legends rate ~8–10 OVR higher than
// current-mode builds and your team gets its all-time rating, so without an
// offset All-Time seasons ran ~78% wins / ~99% playoffs (QB: 44% titles).
// `reg` comes off every regular-season win chance and `po` off every playoff
// win chance in All-Time mode only — tuned against re-simulated real saved
// builds so All-Time plays a few points easier than current mode for each
// position: ~4–5 pts more wins and ~4–6 pts more titles (TE/DB catch up from
// below). (OL All-Time isn't live; it borrows DB's values since the two sims
// are built the same way.)
export const AT_DIFFICULTY = {
  qb: { reg: 0.03,  po: 0.19 },
  rb: { reg: 0.104, po: 0.015 },
  wr: { reg: 0.118, po: 0 },
  te: { reg: 0.13,  po: 0.013 },
  db: { reg: 0.17,  po: -0.015 },
  ol: { reg: 0.17,  po: -0.015 },
  dl: { reg: 0.17,  po: -0.015 }, // the same win formula as DB, so the same offset
  lb: { reg: 0.17,  po: -0.015 }, // the same win formula as DB and DL
}

// Snap to nearest score expressible as 7a + 3b (no safeties)
export function snapNFL(n) {
  if (n <= 0) return 0
  for (let d = 0; d <= 5; d++) {
    for (const v of [n - d, n + d]) {
      if (v < 0) continue
      for (let a = Math.floor(v / 7); a >= 0; a--) {
        if ((v - 7 * a) % 3 === 0) return v
      }
    }
  }
  return n
}

// His touchdowns are on the board: no final shows his team with fewer points than the six each of his own
// touchdowns put up (seven with the extra point). The result stands: a loss stays a loss by a real margin,
// and an overtime game still ends on a field goal. (No dice, so the rest of the season plays out the same.)
function boardTDs(...lists) {
  for (const list of lists) for (const g of list ?? []) {
    const tds = (g.tds ?? 0) + (g.rushTDs ?? 0) + (g.recTDs ?? 0) + (g.pickSixes ?? 0)
    if (!tds || g.mySc >= 6 * tds) continue
    const m = g.overtime ? 3 : 1 + ((g.oppSc + tds) % 7)
    g.mySc = 7 * tds
    if (g.won && g.mySc <= g.oppSc) g.mySc = snapNFL(g.oppSc + m)
    if (!g.won && g.oppSc <= g.mySc) g.oppSc = snapNFL(g.mySc + m)
    if (g.mySc === g.oppSc) { if (g.won) g.mySc += 3; else g.oppSc += 3 }
  }
}

const GRADES =['F', 'D', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S']

export function readableTextColor(hex) {
  if (!hex) return '#ffffff'
  if (hex.toUpperCase() === '#FFB612') return '#FFB612'
  const _hex = hex.toUpperCase()
  if (_hex === '#D4B982' || _hex === '#869397' || _hex === '#FFC20E') return '#ffffff'
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.55 ? '#111111' : '#ffffff'
}

export function valToGrade(val) {
  return GRADES[Math.max(0, Math.min(11, Math.round(val)))] ?? 'F'
}

// Mirrors the win probability coefficients — accuracy/processing/vision matter most
export const ATTR_WEIGHT = {
  'accuracy':        0.17,
  'processing':      0.16,
  'arm':             0.15,
  'legs':            0.15,
  'playmaking':      0.10,
  'vision':          0.09,
  'pocket-presence': 0.07,
  'size':            0.07,
  'leadership':      0.04,
}

export function calcOVR(build, types = TYPES, exact = false) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return null

  // Weighted average — normalize to filled slots only so partial builds work
  const totalW = filled.reduce((s, t) => s + (ATTR_WEIGHT[t] ?? 0.05), 0)
  const avg    = filled.reduce((s, t) => s + build[t].val * (ATTR_WEIGHT[t] ?? 0.05) / totalW, 0)
  const vals   = filled.map(t => build[t].val)
  const base   = 58 + 2.2 * avg + 0.24 * avg * avg

  let bonus = 0
  if (filled.length === types.length) {
    const spread = Math.max(...vals) - Math.min(...vals)
    const minVal = Math.min(...vals)
    // (no bonus for a balanced build: raising a rating must never lower the OVR)
    if (minVal >= 9) bonus += 2.5
    else if (minVal >= 8) bonus += 0.8
  }

  // (exact: the same number before it's rounded to a whole OVR; the Trait Auction ranks by it to one decimal)
  return Math.min(99, Math.max(0, exact ? base + bonus : Math.round(base + bonus)))
}

export function getArchetype(ovr, build, types = TYPES) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g = t => build[t]?.val ?? 0
  const arm  = g('arm'),  legs = g('legs'), size = g('size')
  const proc = g('processing'), vis = g('vision'), lead = g('leadership')
  const play = g('playmaking'),  acc = g('accuracy'), pock = g('pocket-presence')

  const vals   = filled.map(t => build[t].val)
  const spread = Math.max(...vals) - Math.min(...vals)

  const ranked = [
    { k: 'arm',  v: arm  }, { k: 'legs', v: legs },
    { k: 'acc',  v: acc  }, { k: 'proc', v: proc },
    { k: 'vis',  v: vis  }, { k: 'lead', v: lead },
    { k: 'play', v: play }, { k: 'pock', v: pock },
  ].sort((a, b) => b.v - a.v)

  const t1 = ranked[0].k
  const t2 = ranked[1].k
  const top = (k) => t1 === k || t2 === k
  const hi  = (v) => v >= 10
  const up  = (v) => v >= 9
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length

  if (ovr >= 95) {
    if (hi(arm) && hi(legs))          return 'Once-in-a-Generation Talent'
    if (hi(arm) && hi(acc))           return 'Precision Cannon'
    if (hi(legs) && hi(play))         return 'Unstoppable Force'
    if (hi(proc) && hi(vis))          return 'Cerebral Field General'
    if (spread <= 1)                  return 'Generational Talent'
    return 'Transcendent QB'
  }
  if (ovr >= 90) {
    if (top('legs') && top('arm'))    return 'Elite Dual Threat'
    if (top('legs') && top('play'))   return 'Dual Threat Nightmare'
    if (top('legs') && top('acc'))    return 'Mobile Surgeon'
    if (top('arm') && top('acc'))     return 'Gunslinger'
    if (top('proc') && top('vis'))    return 'Cerebral Pocket Passer'
    if (top('pock') && top('acc'))    return 'Elite Pocket Passer'
    if (top('arm') && spread >= 4)    return 'Cannon Arm'
    if (spread <= 2)                  return 'Franchise Cornerstone'
    return 'Superstar'
  }
  if (ovr >= 84) {
    if (top('legs') && top('play'))   return 'Dual Threat'
    if (top('legs') && top('arm'))    return 'Dual Threat Gunslinger'
    if (top('legs') && up(legs))      return 'Rushing Threat'
    if (top('arm') && top('acc'))     return 'Gunslinger'
    if (top('arm') && spread >= 4)    return 'Boom or Bust'
    if (top('acc') && top('pock'))    return 'Pocket Passer'
    if (top('proc') && top('lead'))   return 'Field General'
    if (top('play') && top('vis'))    return 'Playmaker'
    if (spread <= 2)                  return 'All-Around Quarterback'
    return 'Pro Bowl Quarterback'
  }
  if (ovr >= 76) {
    if (top('legs') && up(legs))      return 'Scrambler'
    if (top('legs') && top('play'))   return 'Run-First QB'
    if (top('arm') && spread >= 4)    return 'Boom or Bust'
    if (top('arm'))                   return 'Strong-Arm Starter'
    if (top('acc') && top('pock'))    return 'Cerebral Pocket Passer'
    if (top('proc') || top('vis'))    return 'System QB'
    if (top('lead'))                  return 'Locker Room Leader'
    if (spread <= 2)                  return 'Reliable Starter'
    return 'Solid Starter'
  }
  if (ovr >= 68) {
    if (top('legs') && up(legs))      return 'Athletic Project'
    if (spread >= 5)                  return 'Raw Talent'
    if (spread <= 2)                  return 'Bridge QB'
    if (ranked[0].v >= 9)             return 'One-Trick Pony'
    return 'Spot Starter'
  }
  if (ovr >= 60) {
    const goodPhysicals = top('arm') || top('legs') || arm >= 8 || legs >= 8 || size >= 8
    return goodPhysicals ? 'Project QB' : 'Practice Squad Arm'
  }
  if (ovr >= 50) {
    const goodPhysicals = top('arm') || top('legs') || arm >= 9 || legs >= 9
    return goodPhysicals ? 'Project QB' : 'Clipboard Manager'
  }
  return 'Practice Squad Arm'
}

export function calcBalance(build, types = TYPES) {
  const filled = types.filter(t => build[t])
  if (filled.length < 2) return 0
  const vals = filled.map(t => build[t].val)
  const spread = Math.max(...vals) - Math.min(...vals)
  return Math.max(0, 100 - spread * 12)
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// Roughly normal distribution via sum of 3 uniforms, centered at 0, SD ~0.47
function randN() { return Math.random() + Math.random() + Math.random() - 1.5 }

// Drops, for a receiver's game: out of the balls he didn't catch, by his hands. The real league drops
// about 3.5% of targets: under 1.5% for the surest hands, 6-7% for the worst (Pro Football Reference).
// Rolled on dice of their own seeded from the game's line, so no other number in a season moved when
// drops came in (seeded seasons, the daily board's among them, play back the same).
export function rollDrops(targets, recs, hands, key, wx = 0) {
  const inc = targets - recs
  if (!(inc > 0)) return 0
  const p = Math.min(0.12, Math.max(0.008, 0.074 - hands * 0.062 + wx))
  let h = 2166136261
  for (const ch of `drp-${key}-${targets}-${recs}-${Math.round(hands * 11)}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  let a = h >>> 0, d = 0
  for (let i = 0; i < targets; i++) {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    if (((t ^ (t >>> 14)) >>> 0) / 4294967296 < p) d++
  }
  return Math.min(d, inc)
}

// Official NFL passer rating (0–158.3)
function passerRating(comps, atts, yards, tds, ints) {
  if (!atts) return 0
  const A = Math.min(2.375, Math.max(0, ((comps / atts) - 0.3) * 5))
  const B = Math.min(2.375, Math.max(0, (yards / atts - 3) * 0.25))
  const C = Math.min(2.375, Math.max(0, (tds / atts) * 20))
  const D = Math.min(2.375, Math.max(0, 2.375 - (ints / atts) * 25))
  return Math.round(((A + B + C + D) / 6) * 100 * 10) / 10
}

// ── Schedule ──────────────────────────────────────────────────────────────────

function buildSchedule(team) {
  // a season that already has its schedule (Career: lib/leagueSchedule.js, the same opponents on every re-run)
  if (Array.isArray(team?.schedule) && team.schedule.length) return team.schedule.map(({ opponent, home }) => ({ opponent, home }))
  // Fallback static schedule when no team is selected
  if (!team?.div) {
    return [
      'Dallas Cowboys', 'Miami Dolphins', 'San Francisco 49ers', 'Philadelphia Eagles',
      'Cincinnati Bengals', 'Minnesota Vikings', 'Los Angeles Rams', 'Seattle Seahawks',
      'Buffalo Bills', 'Tampa Bay Buccaneers', 'New York Giants', 'Chicago Bears',
      'Detroit Lions', 'Green Bay Packers', 'Pittsburgh Steelers', 'New England Patriots',
      'Baltimore Ravens',
    ]
  }

  const byDiv = {}
  NFL_TEAMS.forEach(t => {
    if (!byDiv[t.div]) byDiv[t.div] = []
    byDiv[t.div].push(t.name)
  })

  // 6 divisional games — play each division opponent twice
  const divOpponents = byDiv[team.div].filter(n => n !== team.name)
  const divGames = [...divOpponents, ...divOpponents]

  // Pick 2 other same-conference divisions for 4+4 games
  const sameConfDivs = Object.keys(byDiv)
    .filter(d => d.startsWith(team.conf.slice(0, 3)) && d !== team.div)
  const shuffle = arr => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }
  shuffle(sameConfDivs)
  const confGames = [
    ...byDiv[sameConfDivs[0]],
    ...byDiv[sameConfDivs[1]],
  ]

  // Pick 1 cross-conference division for 4 games
  const crossConfDivs = shuffle(
    Object.keys(byDiv).filter(d => !d.startsWith(team.conf.slice(0, 3)))
  )
  const crossGames = byDiv[crossConfDivs[0]]

  // 3 remaining games: one from each remaining same-conf division + one cross-conf
  const remainSameConf = byDiv[sameConfDivs[2]] ? shuffle([...byDiv[sameConfDivs[2]]]).slice(0, 2) : []
  const remainCross    = shuffle([...byDiv[crossConfDivs[1]]]).slice(0, 1)
  const flexGames      = [...remainSameConf, ...remainCross]

  const opponents = shuffle([...divGames, ...confGames, ...crossGames, ...flexGames]).slice(0, 17)
  const homeFlags = shuffle([...Array(9).fill(true), ...Array(8).fill(false)])
  return opponents.map((opponent, i) => ({ opponent, home: homeFlags[i] }))
}

const DOME_TEAMS = new Set(['ARI','ATL','DAL','DET','HOU','IND','LV','MIN','NO'])
const COLD_TEAMS = new Set(['BAL','BUF','CHI','CIN','CLE','DEN','GB','KC','NE','NYG','NYJ','PHI','PIT','WAS'])
// a cold-weather city with no roof. (team.opps / team.wx: a Career in another era hands the sims that season's own
// clubs, by name, and its own domes and cold cities, lib/era.js eraSimLay; nothing else carries them)
const coldOpen = (team, homeShort) => (team?.wx ? !team.wx.dome.includes(homeShort) && team.wx.cold.includes(homeShort) : !DOME_TEAMS.has(homeShort) && COLD_TEAMS.has(homeShort))

// (rand: a seeded draw for a career's playoff game, so a reload plays it in the same weather)
export function playoffWeather(homeShort, isSuperBowl, rand = Math.random, wx = null) {
  if (isSuperBowl) return 'dome'
  if (!homeShort || (wx ? wx.dome.includes(homeShort) : DOME_TEAMS.has(homeShort))) return 'dome'
  const r = rand()
  if (wx ? wx.cold.includes(homeShort) : COLD_TEAMS.has(homeShort)) {
    if (r < 0.62) return 'clear'
    if (r < 0.84) return 'snow'
    return 'rain'
  }
  return r < 0.78 ? 'clear' : 'rain'
}

const PLAYOFF_POOLS = {
  AFC: ['Kansas City Chiefs', 'Baltimore Ravens', 'Buffalo Bills', 'Houston Texans', 'Pittsburgh Steelers', 'Denver Broncos', 'Los Angeles Chargers', 'Indianapolis Colts', 'Jacksonville Jaguars', 'New England Patriots'],
  NFC: ['Philadelphia Eagles', 'Detroit Lions', 'San Francisco 49ers', 'Los Angeles Rams', 'Green Bay Packers', 'Minnesota Vikings', 'Seattle Seahawks', 'Dallas Cowboys', 'Washington Commanders', 'Tampa Bay Buccaneers'],
}

const SB_POOLS = {
  AFC: ['Philadelphia Eagles', 'Detroit Lions', 'San Francisco 49ers', 'Los Angeles Rams', 'Green Bay Packers', 'Minnesota Vikings'],
  NFC: ['Kansas City Chiefs', 'Baltimore Ravens', 'Buffalo Bills', 'Houston Texans', 'Pittsburgh Steelers', 'Denver Broncos'],
}

// All-Time playoff pools — historically dominant franchises only
const ALLTIME_PLAYOFF_POOLS = {
  AFC: ['New England Patriots', 'Pittsburgh Steelers', 'Baltimore Ravens', 'Kansas City Chiefs', 'Denver Broncos', 'Buffalo Bills', 'Miami Dolphins', 'Indianapolis Colts', 'Las Vegas Raiders', 'Los Angeles Chargers'],
  NFC: ['San Francisco 49ers', 'Dallas Cowboys', 'Green Bay Packers', 'Minnesota Vikings', 'New York Giants', 'Chicago Bears', 'Los Angeles Rams', 'Seattle Seahawks', 'Philadelphia Eagles', 'Washington Commanders'],
}

const ALLTIME_SB_POOLS = {
  AFC: ['San Francisco 49ers', 'Dallas Cowboys', 'Green Bay Packers', 'Minnesota Vikings', 'New York Giants', 'Chicago Bears', 'Los Angeles Rams'],
  NFC: ['New England Patriots', 'Pittsburgh Steelers', 'Baltimore Ravens', 'Kansas City Chiefs', 'Denver Broncos', 'Miami Dolphins', 'Indianapolis Colts'],
}

// ── Squad Builder: one season for a whole squad ──────────────────────────────
// The schedule, every result and score and the playoff path, decided once from the
// squad's team strength (off/def, already moved by its builds: lib/squadSeason.js).
// Each build's sim then plays this same season (its `script` argument) and only
// makes its own stat line, so the squad shares one record.
export function scriptNFLSeason(team, isAllTime = false) {
  team = ratedTeam(team)   // (ratings that are numbers: see ratedTeam)
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v))
  const scoreOf = (off, def) => Math.max(0, Math.round(20 + (off - def) * 2.4 + randN() * 14))
  const schedule = buildSchedule(team)
  let wins = 0, losses = 0
  const games = schedule.map(({ opponent, home }, i) => {
    const opp = oppLookup[opponent] ?? { off: 5.5, def: 5.5 }
    // both sides of the ball: our offense against their defense, and back
    const edge = (team.off - opp.def) + (team.def - opp.off)
    const won = Math.random() < clamp(0.08, 0.92, 0.5 + edge * 0.04 + (home ? 0.03 : -0.01))
    won ? wins++ : losses++
    let mySc = snapNFL(Math.max(3, scoreOf(team.off, opp.def)))
    let oppSc = snapNFL(scoreOf(opp.off, team.def))
    if (won && mySc <= oppSc) mySc = snapNFL(oppSc + 1 + Math.ceil(Math.random() * 6))
    if (!won && oppSc <= mySc) oppSc = snapNFL(mySc + 1 + Math.ceil(Math.random() * 6))
    if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }
    return { wk: i + 1, opponent, home, won, mySc, oppSc }
  })

  const playoffs = wins >= 10 || (wins === 9 && Math.random() < 0.50) || (wins === 8 && Math.random() < 0.06)
  const hasBye = playoffs && (wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false)
  const rounds = []
  if (playoffs) {
    const conf = team?.conf ?? 'AFC'
    const confPool = (isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS)[conf].filter(n => n !== team?.name)
    const sbPool = (isAllTime ? ALLTIME_SB_POOLS : SB_POOLS)[conf].filter(n => n !== team?.name)
    const used = new Set()
    const pick = pool => {
      const left = pool.filter(n => !used.has(n))
      const n = (left.length ? left : pool)[Math.floor(Math.random() * (left.length || pool.length))]
      used.add(n)
      return n
    }
    const names = hasBye ? ['Divisional Round', 'Conference Championship', 'Super Bowl'] : ['Wild Card', 'Divisional Round', 'Conference Championship', 'Super Bowl']
    const seed = hasBye && wins >= 14 ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5
    for (const round of names) {
      const opponent = pick(round === 'Super Bowl' ? sbPool : confPool)
      const home = round !== 'Super Bowl' && (seed <= 2 || (round === 'Wild Card' && seed <= 4) || Math.random() < 0.1)
      const homeShort = home ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather = playoffWeather(homeShort, round === 'Super Bowl')
      const opp = oppLookup[opponent] ?? { off: 7, def: 7 }
      const p = clamp(0.12, 0.88, 0.5 + ((team.off + team.def) - (opp.off + opp.def)) * 0.045 + (home ? 0.03 : 0))
      const won = Math.random() < p
      const overtime = Math.random() < (1 - 2 * Math.abs(p - 0.5)) * 0.2
      let mySc, oppSc
      if (overtime) {
        const tied = snapNFL(Math.max(10, scoreOf(team.off, opp.def)))
        const ot = Math.random() < 0.27 ? 7 : 3
        mySc = won ? tied + ot : tied
        oppSc = won ? tied : tied + ot
      } else {
        const a = Math.max(7, scoreOf(team.off, opp.def)), b = Math.max(7, scoreOf(opp.off, team.def))
        const margin = Math.ceil(Math.random() * 7)
        mySc = snapNFL(won ? Math.max(a, b + margin) : Math.min(a, b - margin))
        oppSc = snapNFL(won ? b : Math.max(b, a + margin))
        if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }
      }
      rounds.push({ round, opponent, home, weather, won, mySc, oppSc, overtime })
      if (!won) break
    }
  }
  const champion = rounds.length > 0 && rounds[rounds.length - 1].round === 'Super Bowl' && rounds[rounds.length - 1].won
  return { schedule, games, wins, losses, playoffs, hasBye, rounds, champion }
}

// ── MVP ───────────────────────────────────────────────────────────────────────

const CLASSIC_MVP_POOL = [
  { name: 'Patrick Mahomes', team: 'KC',  color: '#E31837' },
  { name: 'Lamar Jackson',   team: 'BAL', color: '#241773' },
  { name: 'Josh Allen',      team: 'BUF', color: '#00338D' },
  { name: 'Joe Burrow',      team: 'CIN', color: '#FB4F14' },
  { name: 'Jalen Hurts',     team: 'PHI', color: '#004C54' },
  { name: 'Dak Prescott',    team: 'DAL', color: '#869397' },
  { name: 'C.J. Stroud',     team: 'HOU', color: '#002244' },
]

const ALLTIME_MVP_POOL = [
  { name: 'Tom Brady',      team: 'NE',  color: '#002244' },
  { name: 'Peyton Manning', team: 'IND', color: '#002C5F' },
  { name: 'Joe Montana',    team: 'SF',  color: '#AA0000' },
  { name: 'Dan Marino',     team: 'MIA', color: '#008E97' },
  { name: 'Brett Favre',    team: 'GB',  color: '#203731' },
  { name: 'Aaron Rodgers',  team: 'GB',  color: '#203731' },
  { name: 'Steve Young',    team: 'SF',  color: '#AA0000' },
  { name: 'John Elway',     team: 'DEN', color: '#002244' },
  { name: 'Johnny Unitas',  team: 'IND', color: '#002C5F' },
]

export function calcMVPResult(result, isAllTime = false, teamShort = null) {
  const { wins = 0, seasonTDs = 0, seasonRushTDs = 0, seasonPassYds = 0, seasonRushYds = 0, seasonINTs = 0, ovr = 70, playoffs = false } = result
  const totalTDs = seasonTDs + seasonRushTDs
  const totalYds = seasonPassYds + seasonRushYds
  const ints = seasonINTs

  // What MVP seasons actually look like: 40+ touchdowns, single-digit picks,
  // a top seed. 34 TD / 14 INT on a wild-card team isn't one.
  let p = 0

  // Touchdowns: the headline (under 35 is almost never enough)
  if (totalTDs >= 50)      p += 0.50
  else if (totalTDs >= 45) p += 0.38
  else if (totalTDs >= 40) p += 0.25
  else if (totalTDs >= 35) p += 0.10

  // Yards
  if (totalYds >= 5500)      p += 0.22
  else if (totalYds >= 5000) p += 0.15
  else if (totalYds >= 4500) p += 0.08

  // Interceptions: voters don't forgive them
  if (ints <= 6)       p += 0.05
  else if (ints >= 12) p -= 0.18
  else if (ints >= 10) p -= 0.08

  // OVR
  if (ovr >= 95)      p += 0.05
  else if (ovr >= 90) p += 0.03

  // Wins: MVPs come from the top seeds
  if (wins >= 15)      p += 0.12
  else if (wins >= 14) p += 0.08
  else if (wins >= 12) p += 0.03
  else if (wins === 11) p -= 0.05

  // MVP is voted on before the playoffs: a berth counts, playoff and Super Bowl results don't
  if (playoffs) p += 0.02

  // Hard limits
  if (totalTDs < 38) p = Math.min(p, 0.02)   // (was 35: MVP is hard to get, the owner 2026-11-12)
  if (ints >= 14) p = Math.min(p, 0.03)
  if (wins < 11) p = 0
  // a season nowhere near the award's level never wins it (it used to keep a 2% chance)
  if (totalTDs < 25) p = 0
  p = Math.max(0, p)

  if (isAllTime) p *= 0.80

  p = Math.min(p, 0.90)
  // 50 total touchdowns on a winning team is the MVP every time it has happened (Brady 2007, Manning 2013, Mahomes 2018):
  // a near-lock, in All-Time too (the owner, 2026-11-13). Still none with under 11 wins or 14+ picks
  if (totalTDs >= 50 && wins >= 11 && ints < 14) p = Math.max(p, 0.95)

  const userWins = Math.random() < p
  const pool = isAllTime ? ALLTIME_MVP_POOL : CLASSIC_MVP_POOL
  const filteredPool = teamShort ? pool.filter(w => w.team !== teamShort) : pool
  const activePool = filteredPool.length ? filteredPool : pool
  const winner = activePool[Math.floor(Math.random() * activePool.length)]
  const unanimous = wins >= 15 && totalTDs >= 40 && totalYds >= 5000

  // Generate winner stats always at least comparable/better than user's stats
  const ri = (lo, hi) => Math.round(lo + Math.random() * (hi - lo))
  const winnerTDs      = ri(Math.max(32, totalTDs + 1), Math.max(44, totalTDs + 8))
  const winnerTotalYds = ri(Math.max(3900, totalYds + 100), Math.max(4800, totalYds + 600))
  const winnerWins     = ri(Math.max(12, wins), Math.min(15, Math.max(13, wins + 2)))
  const winnerINTs     = ri(5, 12)
  const winnerCompPct  = (ri(635, 710) / 10).toFixed(1)
  const winnerRating   = ri(94, 116)

  const winnerStats = {
    wins: winnerWins,
    losses: 17 - winnerWins,
    totalYds: winnerTotalYds,
    // (his passing share of the total: the League Leaders list shows him at this, SimPage awardLeaderLines)
    passYds: winnerTotalYds - ri(150, 550),
    tds: winnerTDs,
    ints: winnerINTs,
    compPct: winnerCompPct,
    rating: winnerRating,
  }

  return { userWins, winner, unanimous, winnerStats }
}

// ── Core simulation ───────────────────────────────────────────────────────────

export function runSimulation(build, types = TYPES, team = null, isAllTime = false, script = null) {
  team = ratedTeam(team)   // (ratings that are numbers: see ratedTeam)
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const ovr = calcOVR(build, types)

  // Team support factors (off/def each 1–10, 5 = league average)
  const teamOffN = team ? (team.off - 5) / 5 : 0   // −1 to +1
  const teamDefN = team ? (team.def - 5) / 5 : 0

  // ── Attribute extraction (0–11 scale → 0–1 normalized) ───────────────────
  // In lite mode, missing attributes inherit the average of filled slots so the
  // sim performance matches the displayed OVR (not a hardcoded middling default).
  const filledAvg = types.length > 0
    ? types.reduce((s, t) => s + (build[t]?.val ?? 5), 0) / types.length
    : 5
  const raw = (k) => build[k]?.val ?? filledAvg
  const n   = (k) => raw(k) / 11

  const armN  = n('arm')             // Arm strength — distance, velocity
  const legN  = n('legs')            // Mobility — rushing, escape
  const szN   = n('size')            // Build — durability, consistency
  const prN   = n('processing')      // IQ — reads, decisions, INT avoidance
  const ldN   = n('leadership')      // Leadership — NO stat impact; team/playoff bonus only
  const viN   = n('vision')          // Vision — finding receivers, coverage reads
  const pmN   = n('playmaking')      // Creativity — improvisation, scramble plays
  const acN   = n('accuracy')        // Accuracy — comp%, rating, TDs, low INTs
  const pkN   = n('pocket-presence') // Pocket — clean pocket stats, pressure handling

  // ── Passing stat baselines ───────────────────────────────────────────────
  // Each attribute's coefficient reflects its real-world influence on that stat.

  // Pass yards/game: arm (long ball yardage), accuracy (completion = more yards), vision (open receivers)
  const passYdBase = 138 + armN * 65 + acN * 45 + viN * 24 + pkN * 14 + pmN * 10 + teamOffN * 16

  // Attempts/game: inversely linked to accuracy (inaccurate QBs need more attempts) + base volume
  const attBase = 30 + (1 - acN) * 6 + randN() * 0

  // Completion %: accuracy (dominant), vision (finding open guys), processing (right reads), pocket (time to throw)
  const compBase = Math.min(0.76, 0.535 + acN * 0.105 + viN * 0.045 + prN * 0.032 + pkN * 0.022)

  // TD rate per attempt: accuracy (throws into tight windows), vision (finding end zone looks), processing (red zone)
  const tdOvrScale = ovr !== null ? Math.min(1.0, Math.max(0.80, (ovr - 55) / 40)) : 1.0
  const tdRateBase = (0.028 + acN * 0.018 + viN * 0.012 + prN * 0.009 + armN * 0.005 + teamOffN * 0.007) * tdOvrScale

  // INT rate per attempt: processing (primary reducer — reads the field), then accuracy, vision, pocket
  // Leadership has zero impact on INTs — it's not a stat attribute
  const intRateBase = Math.max(0.012,
    0.044 - prN * 0.018 - acN * 0.011 - pkN * 0.009 - viN * 0.006
  )

  // Rush yards/game: legs (dominant), playmaking (broken plays, ad libs), build (tackle-breaking, YAC)
  const rushYdBase = legN * 44 + pmN * 9 + szN * 5

  // Sacks/game: 70% pocket presence, 30% legs — bad OFF team grade adds sacks moderately
  // teamOffN is negative for bad OL/scheme teams, which drives sacks up
  const sackBase = Math.max(1.0, 3.5 - pkN * 1.60 - legN * 0.68 - teamOffN * 0.50)

  // ── Win probability ────────────────────────────────────────────────────
  // Accuracy and processing are the strongest win predictors in modern NFL.
  // Leadership has a small but real team effect on W-L (locker room rallies, etc.)
  // Size is a durability proxy — slightly reduces blowout loss risk.
  // Leadership has NO impact on individual stats — only team W-L and playoffs.

  // Sub-75 OVR penalty: low-overall QBs drag the whole team down
  const ovrPenalty = ovr !== null && ovr < 80
    ? (80 - ovr) * 0.006
      + (ovr < 75 ? (75 - ovr) * 0.010 : 0)
      + (ovr < 70 ? (70 - ovr) * 0.012 : 0)
      + (ovr < 67 ? (67 - ovr) * 0.018 : 0)
    : 0

  const winP = Math.min(0.84, Math.max(0.15,
    0.22
    + acN * 0.11   // most important — accurate QBs win
    + prN * 0.10   // smart QBs protect the ball and win close games
    + viN * 0.09   // vision drives efficiency
    + armN * 0.07  // arm = deep ball threat, opens offense
    + pkN * 0.07   // pocket presence = consistency under pressure
    + pmN * 0.05   // playmakers extend drives
    + legN * 0.04  // mobile QBs add dimension
    + ldN * 0.03   // leadership: small team W-L effect, NOT stats
    + szN * 0.02   // durability — stays healthy
    + teamOffN * 0.055  // supporting cast / scheme — bad teams penalised more
    + teamDefN * 0.065  // defense wins games independently
    - ovrPenalty
  ))

  // Playoff win probability is calculated per-game inside the loop.
  // Base 50%, adjusted equally by QB build quality and team matchup.
  const ovrN         = (ovr - 75) / 22   // steeper scale: high OVR rewarded more
  const playerTeamAvg = ((team?.off ?? 5.5) + (team?.def ?? 5.5)) / 2

  // ── Regular season simulation ────────────────────────────────────────────
  let wins = 0, losses = 0
  let seasonPassYds = 0, seasonTDs = 0, seasonINTs = 0
  let seasonRushYds = 0, seasonRushTDs = 0, seasonSacks = 0
  let seasonAttempts = 0, seasonCompletions = 0

  const schedule = script ? script.schedule : buildSchedule(team)
  const games = schedule.map(({ opponent, home }, i) => {
    // Per-game variance (randN is roughly ±1.5 range, centered)
    const v = () => randN()

    // Opponent lookup first — feeds into both stat generation and win probability
    const oppTeamData = oppLookup[opponent]
    const oppOffN = oppTeamData ? (oppTeamData.off - 5) / 5 : 0
    const oppDefN = oppTeamData ? (oppTeamData.def - 5) / 5 : 0
    const oppPenalty = isAllTime ? oppOffN * 0.095 + oppDefN * 0.110 : 0

    // Regular-season weather: cold outdoor venues see adverse conditions ~18% of games
    const homeShort   = home ? (team?.short ?? '') : (oppTeamData?.short ?? '')
    const badWeather  = coldOpen(team, homeShort) && Math.random() < 0.18
    const wxCompAdj   = badWeather ? -(0.02 + Math.random() * 0.04) : 0   // wet/icy: −2–6% comp
    const wxYdAdj     = badWeather ? -Math.round(12 + Math.random() * 22) : 0
    const wxIntBoost  = badWeather ? 0.003 : 0

    // Opponent defense suppresses passing stats (full weight in All-Time, 60% in classic)
    const statScale   = isAllTime ? 1.0 : 0.60
    const ydSuppress  = oppDefN * 30 * statScale
    const tdSuppress  = oppDefN * 0.006 * statScale

    const gameAtts    = Math.max(18, Math.round(attBase + v() * 5))
    const gameCompPct = Math.min(0.85, Math.max(0.28, compBase + v() * 0.07 + wxCompAdj))
    const gameComps   = Math.round(gameAtts * gameCompPct)
    const gamePassYds = Math.max(40, Math.round(passYdBase + v() * 85 - ydSuppress + wxYdAdj))
    const tdVariance  = ovr !== null && ovr >= 97 ? 1.75 : 1.4
    const tdRateGame  = Math.max(0.012, tdRateBase - tdSuppress)
    const gameTDs     = Math.max(0, Math.round(gameAtts * tdRateGame + v() * tdVariance))
    const gameINTs    = Math.max(0, Math.round(gameAtts * (intRateBase + wxIntBoost) + randN() * 0.5))
    const gameRushYds = Math.max(0, Math.round(rushYdBase + v() * 18))
    const gameRushTDs = Math.random() < (legN * 0.35 + szN * 0.08 + pmN * 0.08) ? 1 : 0
    const gameSacks   = Math.max(0, Math.round(sackBase + v() * 1.2))

    const rating = passerRating(gameComps, gameAtts, gamePassYds, gameTDs, gameINTs)

    // Win chance: base + performance premium (great game = better chance)
    const perfBonus  = (gameTDs >= 3 ? 0.06 : gameTDs >= 2 ? 0.02 : 0)
                     - (gameINTs >= 2 ? 0.07 : gameINTs === 1 ? 0.02 : 0)
    const gameWinP   = Math.min(0.90, Math.max(0.08, winP + perfBonus + (home ? 0.05 : 0) + v() * 0.05 - oppPenalty - (isAllTime ? AT_DIFFICULTY.qb.reg : 0)))
    const won        = script ? script.games[i].won : Math.random() < gameWinP
    won ? wins++ : losses++

    // Score: TDs * 7 (PAT assumed) + estimated field goals + team factors
    // teamOffN boosts our scoring, teamDefN suppresses opponent scoring
    const myTDs  = gameTDs + gameRushTDs
    const estFGs = Math.max(0, Math.round(1.5 - myTDs * 0.35 + Math.random() * 1.5))
    const bonusFG = Math.random() < 0.25 ? 3 : 0
    let mySc     = Math.max(3, myTDs * 7 + estFGs * 3 + bonusFG + (teamOffN > 0 ? 3 : 0) - Math.round(oppDefN * 3))
    const oppTDs = Math.floor(1 + Math.random() * 3 + oppOffN * 0.8)
    const oppFGs = Math.max(0, Math.round(1 - oppTDs * 0.3 + Math.random()))
    let oppSc    = Math.max(0, oppTDs * 7 + oppFGs * 3 - Math.round(teamDefN * 4))
    if (won  && mySc  <= oppSc) mySc  = oppSc + 1 + Math.ceil(Math.random() * 4)
    if (!won && oppSc <= mySc)  oppSc = mySc  + 1 + Math.ceil(Math.random() * 4)
    mySc  = snapNFL(mySc)
    oppSc = snapNFL(oppSc)
    if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }
    if (script) { mySc = script.games[i].mySc; oppSc = script.games[i].oppSc }

    seasonPassYds     += gamePassYds
    seasonTDs         += gameTDs
    seasonINTs        += gameINTs
    seasonRushYds     += gameRushYds
    seasonRushTDs     += gameRushTDs
    seasonSacks       += gameSacks
    seasonAttempts    += gameAtts
    seasonCompletions += gameComps

    return { wk: i + 1, opponent, home, mySc, oppSc, won, passYds: gamePassYds, tds: gameTDs, ints: gameINTs, rushYds: gameRushYds, rushTDs: gameRushTDs, sacks: gameSacks, rating: Math.round(rating) }
  })

  seasonINTs = Math.max(3, seasonINTs)
  const seasonCompPct = Math.round((seasonCompletions / seasonAttempts) * 1000) / 10
  const seasonRating  = Math.round(passerRating(seasonCompletions, seasonAttempts, seasonPassYds, seasonTDs, seasonINTs))
  const bestGame      = [...games].sort((a, b) => {
    const score = g => g.passYds * 0.15 + g.tds * 12 + (g.ints === 0 ? 4 : 0) + g.rating * 0.1
    return score(b) - score(a)
  })[0]

  // ── Playoffs ─────────────────────────────────────────────────────────────
  const playoffs      = script ? script.playoffs : wins >= 10 || (wins === 9 && Math.random() < 0.50) || (wins === 8 && Math.random() < 0.06)
  const playoffRounds = []
  let sbResult = null
  let hasBye   = false

  if (playoffs) {
    const conf     = team?.conf ?? 'AFC'
    const activePlayoffPools = isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS
    const activeSbPools      = isAllTime ? ALLTIME_SB_POOLS      : SB_POOLS
    // Strip player's own team from pool once, upfront
    const confPool = activePlayoffPools[conf].filter(n => n !== team?.name)
    const sbPool   = activeSbPools[conf].filter(n => n !== team?.name)
    const usedOpponents = new Set()
    const pick = (pool) => {
      const available = pool.filter(n => !usedOpponents.has(n))
      // Fallback: if pool is somehow exhausted, allow repeats but never own team
      const chosen = available.length > 0
        ? available[Math.floor(Math.random() * available.length)]
        : pool[Math.floor(Math.random() * pool.length)]
      usedOpponents.add(chosen)
      return chosen
    }
    hasBye = script ? script.hasBye : wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false
    const playoffBracket = hasBye
      ? [
          { round: 'Divisional Round',        opponents: confPool },
          { round: 'Conference Championship', opponents: confPool },
          { round: 'Super Bowl',              opponents: sbPool },
        ]
      : [
          { round: 'Wild Card',               opponents: confPool },
          { round: 'Divisional Round',        opponents: confPool },
          { round: 'Conference Championship', opponents: confPool },
          { round: 'Super Bowl',              opponents: sbPool },
        ]
    const winsNeeded = hasBye ? 3 : 4
    // Estimated seed for home-field logic
    const seed = (hasBye && wins >= 14) ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5
    const pgHomeProb = (round) => {
      if (round === 'Super Bowl') return 0
      if (seed === 1) return 1.0
      if (round === 'Wild Card') {
        // In the NFL, seeds 2-4 always host Wild Card; seeds 5+ always travel
        return seed <= 4 ? 1.0 : 0.0
      }
      if (round === 'Divisional Round') {
        // Lower seeds almost always travel to 1 or 2 seed after winning Wild Card
        if (seed === 2) return 0.80
        if (seed === 3) return 0.10
        if (seed === 4) return 0.08
        return 0.05
      }
      if (round === 'Conference Championship') {
        // 2 seed hosts if they're the highest remaining; lower seeds rarely host
        if (seed === 2) return 0.60
        if (seed === 3) return 0.20
        if (seed === 4) return 0.12
        return 0.10
      }
      return 0
    }

    let pwins = 0, eliminated = null
    for (const { round, opponents } of playoffBracket) {
      const sr = script?.rounds[playoffRounds.length]   // Squad Builder: the round as the squad played it
      const opponent   = sr ? sr.opponent : pick(opponents)
      const pgHome     = sr ? sr.home : Math.random() < pgHomeProb(round)
      const homeShort  = pgHome ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather    = sr ? sr.weather : playoffWeather(homeShort, round === 'Super Bowl')
      const oppTeam    = oppLookup[opponent]
      const oppTeamAvg = ((oppTeam?.off ?? 5.5) + (oppTeam?.def ?? 5.5)) / 2
      const teamN        = (playerTeamAvg - oppTeamAvg) / 9
      const pgOvrPenalty = ovr !== null && ovr < 85
        ? (85 - ovr) * 0.011
        : 0
      const pgWinP     = Math.min(0.90, Math.max(0.10, 0.30 + ovrN * 0.61 + teamN * 0.41 - pgOvrPenalty + recordEdge(wins) + (pgHome ? 0.03 : 0) - (isAllTime ? AT_DIFFICULTY.qb.po : 0)))
      const won        = sr ? sr.won : Math.random() < pgWinP

      // Playoff game stats use similar logic but with higher stakes variance
      const pgAtts  = Math.round(35 + randN() * 5)
      const pgComp  = Math.round(pgAtts * (compBase + randN() * 0.05))
      const pgYds   = Math.max(100, Math.round(passYdBase * 1.08 + randN() * 75))
      const pgTDs   = Math.max(0, Math.round(pgAtts * tdRateBase * 1.15 + randN() * 1.0))
      const pgINTs  = Math.max(0, Math.round(pgAtts * intRateBase + randN() * 0.5))
      const pgRtg   = Math.round(passerRating(pgComp, pgAtts, pgYds, pgTDs, pgINTs))

      const oppTeamOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
      const oppTeamDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
      const weatherMult = weather === 'snow'
        ? (homeShort === 'BUF' || homeShort === 'GB' ? 0.95 : 0.90)
        : weather === 'rain' ? 0.90 : 1.0
      const pgFGs     = Math.max(0, Math.round(1.2 - pgTDs * 0.35 + Math.random() * 1.2))
      const pgBonusFG = Math.random() < 0.25 ? 3 : 0
      const base   = Math.max(3, Math.round((pgTDs * 7 + pgFGs * 3 + pgBonusFG + (teamOffN > 0 ? 3 : 0) - Math.round(oppTeamDefN * 3)) * weatherMult))
      const oppPTDs = Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8)
      const oppPFGs = Math.max(0, Math.round(1 - oppPTDs * 0.3 + Math.random()))
      const opp    = Math.max(7, Math.round((oppPTDs * 7 + oppPFGs * 3 - Math.round(teamDefN * 3)) * weatherMult))
      // Overtime: playoff games are close — ~20% OT rate for even matchups
      const pgCloseness = 1 - 2 * Math.abs(pgWinP - 0.5)
      let pgOT        = Math.random() < pgCloseness * 0.22
      let finalMy, finalOpp
      if (pgOT) {
        const baseTDs2 = Math.max(pgTDs, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8), 1)
        const tiedSc   = snapNFL(Math.max(10, baseTDs2 * 7 + Math.floor(Math.random() * 3) * 3))
        const otPts    = Math.random() < 0.27 ? 7 : 3
        finalMy  = won ? tiedSc + otPts : tiedSc
        finalOpp = won ? tiedSc : tiedSc + otPts
      } else {
        const margin = Math.ceil(Math.random() * 7)
        finalMy  = snapNFL(won ? Math.max(base, opp + margin)  : Math.min(base, opp - margin))
        finalOpp = snapNFL(won ? opp : Math.max(opp, base + margin))
        // (rounding to real football scores can land both sides on the same number: level after four quarters, it goes to overtime)
        if (finalMy === finalOpp) { pgOT = true; if (won) finalMy += 3; else finalOpp += 3 }
      }

      // (his legs in a playoff game: his season's rushing a game, moved by the day, read off the line above so no new
      // dice are rolled; a rushing touchdown only where the final has room for it. 2026-12-11: "show rushing stats for QBs")
      const pgMy = sr ? sr.mySc : finalMy, gpN = Math.max(1, games.length), dayU = ((pgYds * 7 + pgAtts * 13) % 100) / 100
      const pgRushYds = Math.max(0, Math.round((seasonRushYds / gpN) * (0.7 + 0.6 * dayU)))
      const rtdRate = seasonRushTDs / gpN
      let pgRushTDs = Math.floor(rtdRate) + (((pgYds * 3 + pgComp) % 100) / 100 < rtdRate % 1 ? 1 : 0)
      while (pgRushTDs > 0 && 6 * (pgTDs + pgRushTDs) > pgMy) pgRushTDs--
      playoffRounds.push({ round, opponent, home: pgHome, weather, mySc: pgMy, oppSc: sr ? sr.oppSc : finalOpp, won, overtime: sr ? sr.overtime : pgOT, passYds: pgYds, tds: pgTDs, ints: pgINTs, rating: pgRtg, rushYds: pgRushYds, rushTDs: pgRushTDs })
      if (won) { pwins++ } else { eliminated = round; break }
    }

    if (pwins === winsNeeded) {
      // (the Super Bowl box is his line from the game the bracket shows, the way every other position's is)
      const sbGame = playoffRounds[playoffRounds.length - 1]
      sbResult = { won: true, passYds: sbGame.passYds, tds: sbGame.tds, ints: sbGame.ints, rating: sbGame.rating, rushYds: sbGame.rushYds, rushTDs: sbGame.rushTDs }
    } else {
      sbResult = { won: false, round: eliminated, pwins }
    }
  }

  if (!script) boardTDs(games, playoffRounds)
  return {
    team, ovr, wins, losses,
    games,
    highlights: games.filter(g => g.wk <= 4 || g.wk >= 14),
    seasonPassYds, seasonTDs, seasonINTs,
    seasonRushYds, seasonRushTDs, seasonSacks,
    seasonAttempts, seasonCompletions, seasonCompPct,
    seasonRating,
    bestGame,
    playoffs, playoffRounds, sbResult, hasBye: playoffs && hasBye,
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── RB SIMULATION ─────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export const RB_ATTR_WEIGHT = {
  'speed':       0.14,
  'burst':       0.14,
  'strength':    0.14,
  'size':        0.11,
  'balance':     0.13,
  'elusiveness': 0.15,
  'hands':       0.11,
  'vision':      0.12,
  'carrying':    0.05,
}

export function calcOVRRB(build, types = RB_TYPES, exact = false) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return null

  const totalW = filled.reduce((s, t) => s + (RB_ATTR_WEIGHT[t] ?? 0.05), 0)
  const avg    = filled.reduce((s, t) => s + build[t].val * (RB_ATTR_WEIGHT[t] ?? 0.05) / totalW, 0)
  const vals   = filled.map(t => build[t].val)
  const base   = 62 + 2.0 * avg + 0.19 * avg * avg

  let bonus = 0
  if (filled.length === types.length) {
    const spread = Math.max(...vals) - Math.min(...vals)
    const minVal = Math.min(...vals)
    // (no bonus for a balanced build: raising a rating must never lower the OVR)
    if (minVal >= 9) bonus += 2.0
    else if (minVal >= 8) bonus += 0.5
  }

  // (exact: the same number before it's rounded to a whole OVR; the Trait Auction ranks by it to one decimal)
  return Math.min(99, Math.max(0, exact ? base + bonus : Math.round(base + bonus)))
}

export function getArchetypeRB(ovr, build, types = RB_TYPES) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g   = k => build[k]?.val ?? 0
  const spd = g('speed'), bst = g('burst'), str = g('strength'), sz  = g('size')
  const bal = g('balance'), hnd = g('hands'), vis = g('vision'), elu = g('elusiveness')

  const vals   = filled.map(t => build[t].val)
  const spread = Math.max(...vals) - Math.min(...vals)

  const ranked = [
    { k: 'spd', v: spd }, { k: 'bst', v: bst }, { k: 'str', v: str }, { k: 'sz',  v: sz  },
    { k: 'bal', v: bal }, { k: 'hnd', v: hnd }, { k: 'vis', v: vis }, { k: 'elu', v: elu },
  ].sort((a, b) => b.v - a.v)

  const t1   = ranked[0].k
  const t2   = ranked[1].k
  const t3   = ranked[2].k
  const top  = k => t1 === k || t2 === k
  const top3 = k => t1 === k || t2 === k || t3 === k
  const hi   = v => v >= 10
  const up   = v => v >= 9
  const ok   = v => v >= 7

  if (ovr >= 95) {
    if (hi(spd) && hi(bst) && hi(elu))              return 'Once-in-a-Generation Back'
    if (hi(str) && hi(sz) && hi(bal))               return 'Unstoppable Force'
    if (hi(spd) && hi(elu) && up(hnd))              return 'Total Package'
    if (hi(spd) && hi(elu))                         return 'Ghost in the Backfield'
    if (hi(hnd) && hi(vis) && hi(elu))              return 'Complete Back'
    if (hi(str) && hi(bal))                         return 'Generational YAC Machine'
    if (spread <= 1)                                return 'Generational Talent'
    return 'Transcendent Back'
  }

  if (ovr >= 90) {
    if (top('str') && top('sz') && top3('bal'))     return 'Freight Train'
    if (top('spd') && top('bst') && top3('elu'))    return 'The Blur'
    if (top('spd') && top('hnd') && up(elu))        return 'Elite Dual Threat'
    if (top('hnd') && top('vis') && top3('elu'))    return 'Elite Three-Down Back'
    if (top('spd') && top('elu') && up(bst))        return 'Human Joystick'
    if (top('str') && top('sz'))                    return 'Battering Ram'
    if (top('spd') && top('bst'))                   return 'Home Run Threat'
    if (top('vis') && top('bal') && up(bst))        return 'One-Cut Assassin'
    if (top('str') && top('bal'))                   return 'YAC Monster'
    if (top('hnd') && top('spd'))                   return 'Dual Threat'
    if (top('hnd') && top('elu'))                   return 'Receiving Weapon'
    if (spread <= 2)                                return 'Franchise Back'
    return 'Bell Cow'
  }

  if (ovr >= 86) {
    if (top('str') && top('sz') && up(bal))         return 'Power Back'
    if (top('str') && top('sz'))                    return 'Bruiser'
    if (ovr >= 88 && top('spd') && top('sz'))       return 'Freight Train'
    if (top('spd') && top('hnd') && ok(elu))        return 'Dual Threat'
    if (top('spd') && top('bst') && ok(elu))        return 'Home Run Threat'
    if (top('spd') && top('bst') && str < 9)        return 'Speedster'
    if (top('hnd') && top('vis') && ok(elu))        return 'Chain Mover'
    if (top('hnd') && top('elu'))                   return 'Satellite Back'
    if (top('vis') && top('bal') && ok(str))        return 'Inside Zone Runner'
    if (top('vis') && top('bal'))                   return 'One-Cut Runner'
    if (top('bst') && top('elu') && str < 8 && sz < 8) return 'Shifty Back'
    if (top('str') && top('bal'))                   return 'North-South Runner'
    if (spread <= 2)                                return 'Workhorse Back'
    return 'Pro Bowl Back'
  }

  if (ovr >= 84) {
    if (top('str') && top('sz') && up(bal))         return 'Power Back'
    if (top('str') && top('sz'))                    return 'Bruiser'
    if (top('spd') && top('hnd') && ok(elu))        return 'Dual Threat'
    if (top('spd') && top('bst') && ok(elu))        return 'Home Run Threat'
    if (top('spd') && top('bst') && str < 9)        return 'Speedster'
    if (top('hnd') && top('vis') && ok(elu))        return 'Chain Mover'
    if (sz < 8 && top('hnd') && top('elu'))         return 'Scat Back'
    if (top('hnd') && top('elu'))                   return 'Satellite Back'
    if (top('vis') && top('bal') && ok(str))        return 'Inside Zone Runner'
    if (top('vis') && top('bal'))                   return 'One-Cut Runner'
    if (top('bst') && top('elu') && str < 8 && sz < 8) return 'Shifty Back'
    if (top('str') && top('bal'))                   return 'North-South Runner'
    if (spread <= 2)                                return 'Reliable Starter'
    return 'Solid Back'
  }

  if (ovr >= 76) {
    if (top('str') && top('sz') && up(str))         return 'Short-Yardage Hammer'
    if (top('str') && top('sz'))                    return 'Goal-Line Threat'
    if (top('spd') && top('hnd'))                   return 'Dual Threat'
    if (top('spd') && top('elu') && ok(bst))        return 'Change of Pace'
    if (top('spd') && top('bst') && str < 9)        return 'Speed Back'
    if (top('hnd') && top('vis') && ok(elu))        return 'Chain Mover'
    if (sz < 8 && top('hnd') && top('elu'))         return 'Scat Back'
    if (top('hnd') && top('elu'))                   return 'Satellite Back'
    if (top('vis') && top('bal') && ok(str))        return 'Zone Runner'
    if (top('vis') && top('bal'))                   return 'Between the Tackles'
    if (top('bst') && top('elu') && str < 7)        return 'Gadget Back'
    if (top('str') && top('bal'))                   return 'Downhill Runner'
    if (spread <= 2)                                return 'Reliable Starter'
    return 'Starting Back'
  }

  if (ovr >= 68) {
    if (top('str') && top('sz'))                    return 'Goal-Line Back'
    if (top('spd') && top('hnd'))                   return 'Pass-Catching Back'
    if (top('spd') && up(spd))                      return 'Burner'
    if (top('hnd') && top('vis'))                   return 'Pass-Catching Back'
    if (top('vis') && top('bal'))                   return 'Backup Runner'
    if (spread >= 5)                                return 'Raw Athlete'
    return 'Rotational Back'
  }

  if (ovr >= 60) return (str >= 8 || sz >= 8) ? 'Power Project' : 'Depth Back'
  if (ovr >= 50) return (spd >= 9 || bst >= 9) ? 'Speed Project' : 'Practice Squad Candidate'
  return 'Practice Squad'
}

// ── OPOY pools (Offensive Player of the Year) — shared across RB / WR / TE modes ─

const CLASSIC_OPOY_POOL = [
  { name: 'Justin Jefferson',    team: 'MIN', color: '#4F2683', pos: 'WR' },
  { name: "Ja'Marr Chase",       team: 'CIN', color: '#FB4F14', pos: 'WR' },
  { name: 'CeeDee Lamb',         team: 'DAL', color: '#003594', pos: 'WR' },
  { name: 'Puka Nacua',          team: 'LAR', color: '#003594', pos: 'WR' },
  { name: 'Malik Nabers',        team: 'NYG', color: '#0B2265', pos: 'WR' },
  { name: 'Saquon Barkley',      team: 'PHI', color: '#004C54', pos: 'RB' },
  { name: 'Derrick Henry',       team: 'BAL', color: '#241773', pos: 'RB' },
  { name: 'Christian McCaffrey', team: 'SF',  color: '#AA0000', pos: 'RB' },
  { name: 'Bijan Robinson',      team: 'ATL', color: '#A71930', pos: 'RB' },
]

const ALLTIME_OPOY_POOL = [
  { name: 'Jerry Rice',          team: 'SF',  color: '#AA0000', pos: 'WR' },
  { name: 'Randy Moss',          team: 'MIN', color: '#4F2683', pos: 'WR' },
  { name: 'Calvin Johnson',      team: 'DET', color: '#0076B6', pos: 'WR' },
  { name: 'Terrell Owens',       team: 'DAL', color: '#003594', pos: 'WR' },
  { name: 'Marvin Harrison',     team: 'IND', color: '#002C5F', pos: 'WR' },
  { name: 'Barry Sanders',       team: 'DET', color: '#0076B6', pos: 'RB' },
  { name: 'LaDainian Tomlinson', team: 'LAC', color: '#002A5E', pos: 'RB' },
  { name: 'Walter Payton',       team: 'CHI', color: '#0B162A', pos: 'RB' },
  { name: 'Adrian Peterson',     team: 'MIN', color: '#4F2683', pos: 'RB' },
  { name: 'Emmitt Smith',        team: 'DAL', color: '#003594', pos: 'RB' },
]

export function calcOPOYResult(result, isAllTime = false, teamShort = null) {
  const { wins = 0, seasonRushYds = 0, seasonRushTDs = 0, seasonRecYds = 0, seasonRecTDs = 0, seasonLong = 0, seasonYPC = 0, ovr = 70 } = result
  const totalTDs = seasonRushTDs + seasonRecTDs
  const totalYds = seasonRushYds + seasonRecYds

  let p = 0

  // Rushing yards — primary RB OPOY driver; elite seasons cross 1700+
  if (seasonRushYds >= 2200)      p += 0.42
  else if (seasonRushYds >= 2000) p += 0.33
  else if (seasonRushYds >= 1800) p += 0.22
  else if (seasonRushYds >= 1600) p += 0.10
  else if (seasonRushYds >= 1400) p += 0.03

  // Total TDs — crucial alongside yardage; voters love TD volume
  if (totalTDs >= 25)             p += 0.28
  else if (totalTDs >= 20)        p += 0.20
  else if (totalTDs >= 16)        p += 0.10
  else if (totalTDs >= 12)        p += 0.03

  // Receiving yards — CMC-type backs dominate because they hurt WR competition
  if (seasonRecYds >= 1000)       p += 0.09
  else if (seasonRecYds >= 700)   p += 0.05
  else if (seasonRecYds >= 500)   p += 0.02

  // Wins — team success is required; OPOY rarely goes to a losing team's player
  if (wins >= 14)                 p += 0.10
  else if (wins >= 12)            p += 0.06
  else if (wins >= 10)            p += 0.02

  // OVR — overall perception affects voters
  if (ovr >= 95)                  p += 0.04
  else if (ovr >= 90)             p += 0.02

  // Hard caps
  if (seasonRushYds < 1500 && totalYds < 1700) p = Math.min(p, 0.01)
  if (totalTDs < 12)        p = Math.min(p, 0.04)
  if (wins < 7)             p = 0
  // a season nowhere near the award's level never wins it (it used to keep a 1-4% chance)
  if (totalYds < 1300 || totalTDs < 8) p = 0

  // Guaranteed thresholds — these seasons are undeniable
  if (totalYds >= 2100 && wins >= 10) {
    const unanimous = totalYds >= 2300 || totalTDs >= 22
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }
  if (totalTDs >= 17 && wins >= 10) {
    const unanimous = totalTDs >= 28 && wins >= 12
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }

  // WR competition — 3 elite WRs in the field make it meaningfully harder
  p *= 0.85

  if (isAllTime) p *= 0.75
  p = Math.min(p, 0.88)

  const userWins = Math.random() < p
  const pool = isAllTime ? ALLTIME_OPOY_POOL : CLASSIC_OPOY_POOL
  const filteredPool = teamShort ? pool.filter(w => w.team !== teamShort) : pool
  const activePool = filteredPool.length ? filteredPool : pool
  const winner = activePool[Math.floor(Math.random() * activePool.length)]
  const unanimous = wins >= 14 && seasonRushYds >= 2000 && totalTDs >= 22

  const ri = (lo, hi) => Math.round(lo + Math.random() * (hi - lo))
  const winnerWins = ri(Math.max(11, wins), Math.min(15, Math.max(12, wins + 2)))

  let winnerStats
  if (winner.pos === 'WR') {
    winnerStats = {
      wins:   winnerWins,
      losses: 17 - winnerWins,
      recYds: ri(1500, 1900),
      recTDs: ri(8, 15),
      ypc:    +(ri(125, 165) / 10).toFixed(1),
    }
  } else {
    winnerStats = {
      wins:    winnerWins,
      losses:  17 - winnerWins,
      rushYds: ri(Math.max(1450, seasonRushYds + 20), Math.min(2050, Math.max(1700, seasonRushYds + 150))),
      recYds:  ri(Math.max(150,  seasonRecYds - 50),  Math.min(400,  Math.max(250,  seasonRecYds + 50))),
      tds:     ri(Math.max(10,   totalTDs + 1),       Math.min(20,   Math.max(14,   totalTDs + 3))),
    }
  }

  return { userWins, winner, unanimous, winnerStats }
}

export function runRBSimulation(build, types = RB_TYPES, team = null, isAllTime = false, script = null) {
  team = ratedTeam(team)   // (ratings that are numbers: see ratedTeam)
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const ovr = calcOVRRB(build, types)

  // Use RB-specific offensive ratings: QB is a separate asset in RB mode
  // (a career's team carries its own offense, quarterback included: lib/career.js simTeam)
  const rbOff = team?.short && !isAllTime && !team.career ? (RB_RATINGS[team.short]?.off ?? team.off) : team?.off
  const teamOffN = rbOff != null ? (rbOff - 5) / 5 : 0
  const teamDefN = team ? (team.def - 5) / 5 : 0

  // Attribute normalizers (0–1 scale)
  const filledAvg = types.length > 0
    ? types.reduce((s, t) => s + (build[t]?.val ?? 5), 0) / types.length
    : 5
  const raw = k => build[k]?.val ?? filledAvg
  const n   = k => raw(k) / 11

  const spdN = n('speed')       // breakaway runs, open-field YPC
  const bstN = n('burst')       // short-area quickness, YPC efficiency
  const strN = n('strength')    // red zone TDs, broken tackles, grip (fumbles)
  const szN  = n('size')        // carries workload, goal line, fumble security
  const balN = n('balance')     // YPC through contact, fewer fumbles
  const hndN = n('hands')       // receptions, rec yards, rec TDs
  const visN = n('vision')      // reading blocks, YPC, big-play patience
  const eluN = n('elusiveness') // open-field cuts, long runs
  const cryN = n('carrying')    // ball security, fumble prevention

  // ── Per-game stat baselines ───────────────────────────────────────────────
  // Carries: size = bell-cow usage; OVR star treatment drives extra opportunities; vision = coaches trust
  const ovrCarryN = ovr != null ? Math.min(isAllTime ? 0.75 : 0.60, (ovr - 75) / 22) : 0
  const carriesBase = 11.0 + szN * 5.8 + ovrCarryN * 6.0 + visN * 1.0 - hndN * hndN * 2.5 + (isAllTime ? 1.2 : 0)

  // Curve multiplier: penalises bad backs (< OVR 80) on a steepening slope; elite backs unaffected
  const lowOvrCurve = ovr !== null && ovr < 80
    ? Math.max(0.68, 1.0 - (80 - ovr) * 0.014)
    : 1.0

  // YPC: balance + vision are the true YPC drivers (staying upright, reading blocks).
  // Burst = first-step burst through the hole; strength/size = extra yards after contact.
  // Speed matters mainly for breakaway plays, not base per-carry average.
  const ypcBase = Math.min(isAllTime ? 5.9 : 5.5, 2.6 + balN * 0.62 + visN * 0.72 + bstN * 0.42 + strN * 0.28 + szN * 0.18 + eluN * 0.23 + spdN * 0.09 + teamOffN * 0.24)

  // Rush TD rate: red-zone specialists (strength/size) score far more than speed backs
  const tdRate = 0.015 + strN * 0.016 + szN * 0.013 + balN * 0.008 + visN * 0.006 + teamOffN * 0.007

  // Fumble probability per game: carrying is the sole driver
  const fumbleBase = Math.max(0.008, 0.29 - cryN * 0.26)

  // Receiving: hands dominant; elusiveness = route running/separation; burst = out-of-backfield
  const recBase   = 0.40 + hndN * 2.8 + eluN * 0.80 + bstN * 0.30 + teamOffN * 0.30 + hndN * hndN * 0.9
  const yprBase   = 7.0  + spdN * 1.8 + eluN * 1.2  + bstN * 0.50
  const recTDRate = 0.07 + hndN * 0.14 + eluN * 0.042 + bstN * 0.018 + teamOffN * 0.014

  // ── Win probability — team is the foundation, RB is the add-on ──────────
  const ovrPenalty = ovr !== null && ovr < 72
    ? (72 - ovr) * 0.004 + (ovr < 65 ? (65 - ovr) * 0.005 : 0)
    : 0
  // Quadratic star bonus: 85→+1win, 90→+2, 95→+4, 99→+6 (vs OVR-75 baseline)
  const starBonus = ovr !== null && ovr > 75
    ? Math.min(0.30, (ovr - 75) * (ovr - 75) * 0.00052)
    : 0
  const winP = Math.min(0.89, Math.max(0.18,
    0.41
    + (spdN + bstN + strN + szN + balN + visN + hndN + eluN) * 0.01
    + starBonus
    + teamOffN * 0.195
    + teamDefN * 0.195
    - ovrPenalty
  ))

  const ovrN = ovr !== null ? (ovr - 75) / 22 : 0
  const playerTeamAvg = ((team?.off ?? 5.5) + (team?.def ?? 5.5)) / 2

  // ── Regular season ────────────────────────────────────────────────────────
  let wins = 0, losses = 0
  let seasonRushYds = 0, seasonRushTDs = 0, seasonCarries = 0, seasonFumbles = 0
  let seasonRecYds  = 0, seasonRecTDs  = 0, seasonRecs    = 0
  let seasonLong    = 0, hundredYardGames = 0

  const schedule = script ? script.schedule : buildSchedule(team)
  const games = schedule.map(({ opponent, home }, i) => {
    const v = () => randN()

    // Opponent lookup first
    const oppTeam = oppLookup[opponent]
    const oppDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
    const oppOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
    const opponentShort = oppTeam?.short ?? ''
    const oppPenalty = isAllTime ? oppOffN * 0.09 + oppDefN * 0.10 : 0

    // Weather: cold outdoor venue → slippery footing, wet ball
    const homeShort  = home ? (team?.short ?? '') : opponentShort
    const badWeather = coldOpen(team, homeShort) && Math.random() < 0.16
    const wxYpcHit   = badWeather ? (0.15 + Math.random() * 0.20) : 0
    const wxFumble   = badWeather ? 0.022 : 0

    // Limited game: injury, illness, load management, coach's decision (~7%)
    const isLimited = Math.random() < 0.05

    // Opponent defense directly suppresses touches and efficiency (60% weight in classic)
    const statScale       = isAllTime ? 1.0 : 0.65
    const defCarryPenalty = oppDefN * 1.1 * statScale
    const defYpcPenalty   = oppDefN * 0.28 * statScale

    // Game mood — four tiers; legendary tier gated by elite OVR (88+)
    const gameMood       = Math.random()
    // a star gets shut down less: the dud odds shrink from 80 OVR up (half at 94, 40% at 97+)
    const dudScale       = ovr != null && ovr > 80 ? Math.max(0.4, 1 - (ovr - 80) * 0.036) : 1
    const dudThreshold   = (0.16 + oppDefN * 0.12) * dudScale   // elite D (~0.8): ~26% duds; weak D (~-0.8): ~6% (before the star scale)
    const breakThreshold = 0.78 + oppDefN * 0.08   // elite D: breakout starts at 86%; weak D: 70%
    const isDud          = !isLimited && gameMood < dudThreshold
    const isBreakout     = !isLimited && gameMood > breakThreshold
    // Legendary: rare sub-tier of breakout — single-game record territory is achievable
    const isLegendary    = isBreakout && (
      ovr >= 95 ? Math.random() < 0.06 :
      ovr >= 88 ? Math.random() < 0.025 : false
    )

    // and when a star does have an off day, it's less of one
    const dudFloor  = ovr != null && ovr >= 88 ? 0.12 : 0
    const carryMult = isDud       ? (0.42 + dudFloor + Math.random() * 0.22)
                    : isLegendary ? (1.22 + Math.random() * 0.32)   // 1.22–1.54×
                    : isBreakout  ? (1.08 + Math.random() * 0.22)   // 1.08–1.30×
                    : 1.0
    const ypcMult   = isDud       ? (0.46 + dudFloor + Math.random() * 0.26)
                    : isLegendary ? (1.42 + Math.random() * 0.50)   // 1.42–1.92× — record pace
                    : isBreakout  ? (1.10 + Math.random() * 0.28)   // 1.10–1.38×
                    : 1.0

    // Bad weather → teams pound the run to control the clock and protect the ball
    const wxCarryBoost = badWeather ? (0.8 + Math.random() * 1.5) : 0

    // Carries — capped at 36 (modern era realistic max)
    const baseCarries = Math.min(36, Math.max(3, Math.round((carriesBase - defCarryPenalty + v() * 6 + wxCarryBoost) * carryMult * lowOvrCurve)))
    const gameCarries = isLimited ? Math.max(2, Math.round(3 + Math.random() * 5)) : baseCarries

    // YPC — noise is INDEPENDENT of ypcMult; prevents runaway amplification in elite breakouts
    const gameYPC = Math.max(1.2, (ypcBase - defYpcPenalty - wxYpcHit) * ypcMult + v() * 1.6)

    // Rush yards — larger noise term allows explosive single-game totals
    const rawRushYds = Math.max(0, Math.round(gameCarries * gameYPC + (isLimited ? 0 : v() * 18)))

    // Rush TDs
    const gameTDPull = v() * 0.8
    const rawRushTDs = isLimited ? 0 : Math.max(0, Math.round(gameCarries * tdRate + gameTDPull))

    // Fumbles — weather raises risk
    const gameFumbles = Math.random() < (fumbleBase + wxFumble + Math.random() * 0.018) ? 1 : 0

    // Receiving — heavy carry workload reduces targets (game script eats into routes)
    const workloadCut = gameCarries > 20
      ? Math.max(0.40, Math.min(0.95, 0.40 + hndN * 0.60))
      : gameCarries > 15
        ? Math.max(0.55, Math.min(1.0,  0.55 + hndN * 0.50))
        : 1.0
    const gameRecs    = Math.max(0, Math.round((recBase + v() * 1.8) * workloadCut))
    const gameRecYds  = gameRecs > 0 ? Math.max(0, Math.round(gameRecs * (yprBase + v() * 2.5))) : 0
    const gameRecTDs  = gameRecs > 0 && !isLimited && Math.random() < (recTDRate + v() * 0.018) ? 1 : 0

    // Long run — duds rarely break one; breakout games often have the big play
    const moodBreakMult = isDud ? 0.12 : isBreakout ? 1.9 : 1.0
    const breakChance   = Math.max(0.03, (0.13 + spdN * 0.18 + eluN * 0.07) * (badWeather ? 0.60 : 1.0) * (1 - oppDefN * 0.22 * statScale) * moodBreakMult)
    const hasBig  = !isLimited && Math.random() < breakChance
    const gameLong = hasBig
      ? Math.round(22 + spdN * 35 + eluN * 12 + Math.random() * 22)
      : Math.round(7  + spdN * 6  + visN * 3  + Math.random() * 7)

    // Win probability
    const perfBonus = (rawRushYds >= 150 ? 0.05 : rawRushYds >= 100 ? 0.02 : 0)
                    + (rawRushTDs + gameRecTDs >= 2 ? 0.03 : 0)
                    - (gameFumbles ? 0.06 : 0)
    const gameWinP = Math.min(0.92, Math.max(0.08,
      winP + perfBonus + (home ? 0.04 : 0) + v() * 0.10 - oppPenalty - (isAllTime ? AT_DIFFICULTY.rb.reg : 0)
    ))
    const won = script ? script.games[i].won : Math.random() < gameWinP
    won ? wins++ : losses++

    // Score generation: compute before scriptAdj so margin is available for game script logic
    const rawRBTDs = rawRushTDs + gameRecTDs
    const teamTDs  = Math.max(0, Math.round(1.4 + teamOffN * 1.1 + v() * 0.9))
    const totalTDs = rawRBTDs + teamTDs
    const estFGs   = Math.max(0, Math.round(1.5 - totalTDs * 0.30 + Math.random() * 1.5))
    let mySc = Math.max(3, totalTDs * 7 + estFGs * 3 - Math.round(oppDefN * 3))
    const oppTDs = Math.floor(1.2 + Math.random() * 3 + oppOffN * 0.9)
    const oppFGs = Math.max(0, Math.round(1 - oppTDs * 0.3 + Math.random()))
    let oppSc = Math.max(0, oppTDs * 7 + oppFGs * 3 - Math.round(teamDefN * 4))
    if (won  && mySc  <= oppSc) mySc  = oppSc + 1 + Math.ceil(Math.random() * 4)
    if (!won && oppSc <= mySc)  oppSc = mySc  + 1 + Math.ceil(Math.random() * 4)
    mySc  = snapNFL(mySc)
    oppSc = snapNFL(oppSc)
    if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }
    if (script) { mySc = script.games[i].mySc; oppSc = script.games[i].oppSc }

    // Game script: blowout wins → more clock-kill carries; blowout losses → abandon the run
    const margin = mySc - oppSc
    const scriptAdj = isLimited ? 0
      : margin >= 21 ? Math.floor(Math.random() * 5 + 1)   // big win: +1 to +5
      : margin >= 10 ? Math.floor(Math.random() * 3)        // win: +0 to +2
      : margin <= -21 ? -Math.floor(Math.random() * 5 + 2)  // big loss: −2 to −6
      : margin <= -10 ? -Math.floor(Math.random() * 3 + 1)  // loss: −1 to −3
      : won ? 1 : 0                                          // close win: +1 for clock
    const gameCarriesFinal = Math.max(3, gameCarries + scriptAdj)
    const gameRushYds      = Math.max(0, Math.round(gameCarriesFinal * gameYPC))
    const gameRushTDs      = rawRushTDs

    seasonRushYds += gameRushYds
    seasonRushTDs += gameRushTDs
    seasonCarries += gameCarriesFinal
    seasonFumbles += gameFumbles
    seasonRecYds  += gameRecYds
    seasonRecTDs  += gameRecTDs
    seasonRecs    += gameRecs
    if (gameLong > seasonLong) seasonLong = gameLong
    if (gameRushYds >= 100) hundredYardGames++

    return {
      wk: i + 1, opponent, home, mySc, oppSc, won,
      rushYds: gameRushYds, rushTDs: gameRushTDs, carries: gameCarriesFinal,
      recYds: gameRecYds, recTDs: gameRecTDs, recs: gameRecs,
      fumbles: gameFumbles, long: gameLong,
      ypc: Math.round((gameRushYds / Math.max(1, gameCarriesFinal)) * 10) / 10,
    }
  })

  const seasonYPC = seasonCarries > 0
    ? Math.round((seasonRushYds / seasonCarries) * 100) / 100
    : 0.00

  const bestGame = [...games].sort((a, b) => {
    const score = g => g.rushYds * 0.14 + (g.rushTDs + g.recTDs) * 15 + g.recYds * 0.08 - g.fumbles * 8
    return score(b) - score(a)
  })[0]

  // ── Playoffs ──────────────────────────────────────────────────────────────
  const playoffs = script ? script.playoffs : wins >= 10
    || (wins === 9 && Math.random() < 0.50)
    || (wins === 8 && Math.random() < 0.06)
  const playoffRounds = []
  let sbResult = null
  let hasBye = false

  if (playoffs) {
    const conf = team?.conf ?? 'AFC'
    const activePlayoffPools = isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS
    const activeSbPools      = isAllTime ? ALLTIME_SB_POOLS      : SB_POOLS
    const confPool = activePlayoffPools[conf].filter(n => n !== team?.name)
    const sbPool   = activeSbPools[conf].filter(n => n !== team?.name)
    const usedOpponents = new Set()
    const pick = pool => {
      const avail = pool.filter(n => !usedOpponents.has(n))
      const chosen = (avail.length > 0 ? avail : pool)[Math.floor(Math.random() * (avail.length || pool.length))]
      usedOpponents.add(chosen)
      return chosen
    }

    hasBye = script ? script.hasBye : wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false
    const bracket = hasBye
      ? [
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
      : [
          { round: 'Wild Card',               pool: confPool },
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
    const winsNeeded = hasBye ? 3 : 4
    const seed = hasBye && wins >= 14 ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5

    const pgHomeProb = round => {
      if (round === 'Super Bowl') return 0
      if (seed === 1) return 1.0
      if (round === 'Wild Card') return seed <= 4 ? 1.0 : 0.0
      if (round === 'Divisional Round') return seed === 2 ? 0.80 : seed === 3 ? 0.10 : 0.06
      if (round === 'Conference Championship') return seed === 2 ? 0.60 : seed === 3 ? 0.20 : 0.10
      return 0
    }

    let pwins = 0, eliminated = null
    for (const { round, pool } of bracket) {
      const sr = script?.rounds[playoffRounds.length]   // Squad Builder: the round as the squad played it
      const opponent  = sr ? sr.opponent : pick(pool)
      const pgHome    = sr ? sr.home : Math.random() < pgHomeProb(round)
      const homeShort = pgHome ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather   = sr ? sr.weather : playoffWeather(homeShort, round === 'Super Bowl')

      const oppTeam    = oppLookup[opponent]
      const oppTeamAvg = ((oppTeam?.off ?? 5.5) + (oppTeam?.def ?? 5.5)) / 2
      const teamN      = (playerTeamAvg - oppTeamAvg) / 9
      const pgOvrPenalty = ovr !== null && ovr < 82 ? (82 - ovr) * 0.007 : 0

      // RBs: much flatter playoff win curve than QBs (team quality dominates)
      const pgWinP = Math.min(0.78, Math.max(0.15,
        0.42 + ovrN * 0.22 + teamN * 0.48 - pgOvrPenalty + recordEdge(wins)
        + (pgHome ? 0.04 : 0)
        - (isAllTime ? AT_DIFFICULTY.rb.po : 0)
      ))
      const won = sr ? sr.won : Math.random() < pgWinP

      // Playoff game stats (slightly elevated — must-win effort)
      const pgCarries  = Math.round(14 + szN * 4 + randN() * 5)
      const pgYPC      = Math.max(2.0, ypcBase * 1.05 + randN() * 0.80)
      const pgRushYds  = Math.max(0, Math.round(pgCarries * pgYPC + randN() * 10))
      const pgRushTDs  = Math.max(0, Math.round(pgCarries * tdRate * 1.10 + randN() * 1.0))
      const pgRecs     = Math.max(0, Math.round(recBase * 1.05 + randN() * 1.5))
      const pgRecYds   = pgRecs > 0 ? Math.round(pgRecs * (yprBase + randN() * 2)) : 0
      const pgRecTDs   = pgRecs > 0 && Math.random() < recTDRate * 1.1 ? 1 : 0

      const oppTeamOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
      const oppTeamDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
      const wMult = weather === 'snow' ? 0.88 : weather === 'rain' ? 0.92 : 1.0
      const pgRBTDs  = pgRushTDs + pgRecTDs
      const pgTmTDs  = Math.max(0, Math.round(1.3 + teamOffN * 1.0 + randN() * 0.8))
      const pgTotal  = pgRBTDs + pgTmTDs
      const pgFGs    = Math.max(0, Math.round(1.2 - pgTotal * 0.3 + Math.random() * 1.2))
      const base     = Math.max(3, Math.round((pgTotal * 7 + pgFGs * 3 - Math.round(oppTeamDefN * 3)) * wMult))
      const oppPTDs  = Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8)
      const oppPFGs  = Math.max(0, Math.round(1 - oppPTDs * 0.3 + Math.random()))
      const opp      = Math.max(7, Math.round((oppPTDs * 7 + oppPFGs * 3 - Math.round(teamDefN * 3)) * wMult))
      // Overtime: playoff games are close — ~20% OT rate for even matchups
      const pgCloseness = 1 - 2 * Math.abs(pgWinP - 0.5)
      let pgOT        = Math.random() < pgCloseness * 0.22
      let finalMy, finalOpp
      if (pgOT) {
        const baseTDs2 = Math.max(pgRushTDs + pgRecTDs, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8), 1)
        const tiedSc   = snapNFL(Math.max(10, baseTDs2 * 7 + Math.floor(Math.random() * 3) * 3))
        const otPts    = Math.random() < 0.27 ? 7 : 3
        finalMy  = won ? tiedSc + otPts : tiedSc
        finalOpp = won ? tiedSc : tiedSc + otPts
      } else {
        const margin = Math.ceil(Math.random() * 7)
        finalMy  = snapNFL(won ? Math.max(base, opp + margin) : Math.min(base, opp - margin))
        finalOpp = snapNFL(won ? opp : Math.max(opp, base + margin))
        // (rounding to real football scores can land both sides on the same number: level after four quarters, it goes to overtime)
        if (finalMy === finalOpp) { pgOT = true; if (won) finalMy += 3; else finalOpp += 3 }
      }

      playoffRounds.push({
        round, opponent, home: pgHome, weather, mySc: sr ? sr.mySc : finalMy, oppSc: sr ? sr.oppSc : finalOpp, won, overtime: sr ? sr.overtime : pgOT,
        rushYds: pgRushYds, rushTDs: pgRushTDs, carries: pgCarries,
        recYds: pgRecYds, recTDs: pgRecTDs, recs: pgRecs,
      })
      if (won) pwins++
      else { eliminated = round; break }
    }

    if (pwins === winsNeeded) {
      const sbGame = playoffRounds[playoffRounds.length - 1]
      sbResult = { won: true, rushYds: sbGame.rushYds, rushTDs: sbGame.rushTDs, recYds: sbGame.recYds, recTDs: sbGame.recTDs, carries: sbGame.carries }
    } else {
      sbResult = { won: false, round: eliminated, pwins }
    }
  }

  if (!script) boardTDs(games, playoffRounds)
  return {
    team, ovr, wins, losses,
    games,
    highlights: games.filter(g => g.wk <= 4 || g.wk >= 14),
    seasonRushYds, seasonRushTDs, seasonCarries, seasonYPC, seasonFumbles,
    seasonRecYds, seasonRecTDs, seasonRecs,
    seasonLong, hundredYardGames,
    bestGame,
    playoffs, playoffRounds, sbResult, hasBye: playoffs && hasBye,
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── WR SIMULATION ─────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export const WR_ATTR_WEIGHT = {
  'hands':       0.14,
  'routeRunning':0.14,
  'speed':       0.14,
  'size':        0.14,
  'awareness':   0.10,
  'afterCatch':  0.10,
  'bodyControl': 0.08,
  'vertical':    0.08,
  'release':     0.08,
}

export function calcOVRWR(build, types = WR_TYPES, exact = false) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return null

  const totalW = filled.reduce((s, t) => s + (WR_ATTR_WEIGHT[t] ?? 0.05), 0)
  const avg    = filled.reduce((s, t) => s + build[t].val * (WR_ATTR_WEIGHT[t] ?? 0.05) / totalW, 0)
  const vals   = filled.map(t => build[t].val)
  const base   = 60 + 2.1 * avg + 0.21 * avg * avg

  let bonus = 0
  if (filled.length === types.length) {
    const spread = Math.max(...vals) - Math.min(...vals)
    const minVal = Math.min(...vals)
    // (no bonus for a balanced build: raising a rating must never lower the OVR)
    if (minVal >= 9) bonus += 2.0
    else if (minVal >= 8) bonus += 0.5
  }

  // (exact: the same number before it's rounded to a whole OVR; the Trait Auction ranks by it to one decimal)
  return Math.min(99, Math.max(0, exact ? base + bonus : Math.round(base + bonus)))
}

export function getArchetypeWR(ovr, build, types = WR_TYPES) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g   = k => build[k]?.val ?? 0
  const spd = g('speed'), bct = g('bodyControl'), vrt = g('vertical'), sz = g('size')
  const rte = g('routeRunning'), rel = g('release'), hnd = g('hands')
  const awr = g('awareness'), yac = g('afterCatch')

  const vals   = filled.map(t => build[t].val)
  const spread = Math.max(...vals) - Math.min(...vals)

  const ranked = [
    { k: 'spd', v: spd }, { k: 'bct', v: bct }, { k: 'vrt', v: vrt }, { k: 'sz',  v: sz  },
    { k: 'rte', v: rte }, { k: 'rel', v: rel }, { k: 'hnd', v: hnd },
    { k: 'awr', v: awr }, { k: 'yac', v: yac },
  ].sort((a, b) => b.v - a.v)

  const t1   = ranked[0].k
  const t2   = ranked[1].k
  const t3   = ranked[2].k
  const top  = k => t1 === k || t2 === k
  const top3 = k => t1 === k || t2 === k || t3 === k
  const hi   = v => v >= 10
  const up   = v => v >= 9
  const ok   = v => v >= 7
  const slim = sz <= 5
  const big  = sz >= 9

  if (ovr >= 95) {
    if (hi(spd) && hi(yac) && hi(bct))               return 'Uncoverable'
    if (hi(hnd) && hi(rte) && hi(spd))               return 'Once-in-a-Generation'
    if (hi(rte) && hi(rel) && hi(awr))               return 'Route God'
    if (hi(sz) && hi(vrt) && hi(hnd))                return 'Jump Ball Nightmare'
    if (hi(hnd) && hi(rte) && hi(yac))               return 'Complete Receiver'
    if (hi(spd) && hi(rte) && hi(rel))               return 'Unguardable'
    if (hi(hnd) && hi(yac))                          return 'Matchup Nightmare'
    if (spread <= 1)                                  return 'Generational Talent'
    return 'Transcendent WR'
  }

  if (ovr >= 90) {
    if (top('spd') && top('bct') && up(yac) && slim) return 'Human Joystick'
    if (top('spd') && top('bct') && up(yac))         return 'Big Play Machine'
    if (hi(spd) && top3('yac') && slim)              return 'Deep Threat Menace'
    if (top('rte') && top('rel') && up(awr))         return 'Elite Route Artist'
    if (top('rte') && top('hnd') && up(rel))         return 'Precision Weapon'
    if (big && top('vrt') && up(hnd))                return 'Red Zone Nightmare'
    if (top('yac') && top('bct') && up(spd))         return 'RAC Creator'
    if (top('hnd') && top('awr') && top3('rte'))     return 'First Down Machine'
    if (top('spd') && top('rte') && slim)            return 'Slot Assassin'
    if (top('yac') && top('spd'))                    return 'Explosive Playmaker'
    if (top('awr') && top('rte') && up(hnd))         return 'Scheme Breaker'
    if (spread <= 2)                                 return 'Franchise Receiver'
    return 'Superstar WR'
  }

  if (ovr >= 86) {
    if (top('spd') && top('bct') && slim && up(yac)) return 'Slot Missile'
    if (hi(spd) && slim)                             return 'Deep Threat'
    if (top('spd') && top('bct') && slim)            return 'Slot Weapon'
    if (top('spd') && top('bct'))                    return 'Speedster'
    if (top('spd') && top('yac') && slim)            return 'Open-Field Menace'
    if (top('spd') && up(spd) && rte < 8)           return 'Vertical Threat'
    if (top('rte') && top('rel') && top3('awr'))     return 'Route Runner'
    if (top('rte') && top('hnd') && top3('rel'))     return 'Chain Mover'
    if (big && top('vrt') && up(hnd))                return 'Jump-Ball Machine'
    if (big && top('hnd') && top3('awr'))            return 'Physical Possession Receiver'
    if (top('hnd') && top('awr') && top3('rte'))     return 'Possession Weapon'
    if (top('yac') && top('bct') && slim)            return 'YAC Specialist'
    if (top('yac') && top('spd'))                    return 'YAC Machine'
    if (top('awr') && top('rte'))                    return 'Cerebral Receiver'
    if (big && vrt >= 9)                             return 'Red Zone Monster'
    if (slim && spd >= 9 && yac >= 9)               return 'Gadget Weapon'
    if (spread <= 2)                                 return 'Well-Rounded Receiver'
    return 'Pro Bowl WR'
  }

  if (ovr >= 82) {
    if (up(spd) && slim && top('bct'))               return 'Burner'
    if (top('spd') && top('bct') && slim)            return 'Burner'
    if (top('spd') && top('bct'))                    return 'Burner'
    if (top('spd') && top('yac'))                    return 'RAC Threat'
    if (up(spd) && vrt >= 8 && rte < 8)             return 'Burner'
    if (big && top('vrt') && up(vrt))                return 'Red Zone Threat'
    if (big && top('vrt'))                           return 'Jump-Ball Receiver'
    if (top('rte') && top('rel') && ok(awr))         return 'Technician'
    if (top('rte') && top('hnd'))                    return 'Reliable Weapon'
    if (top('hnd') && top('awr'))                    return 'Possession Specialist'
    if (up(yac) && slim)                             return 'Scat Receiver'
    if (top('awr') && ok(rte))                       return 'Smart Receiver'
    if (big)                                         return 'Big-Body Threat'
    if (spread <= 2)                                 return 'Steady Producer'
    return 'Solid Starter'
  }

  if (ovr >= 76) {
    if (up(spd) && rte < 7 && slim)                 return 'Burner'
    if (top('spd') && top('bct') && slim)            return 'Burner'
    if (up(spd))                                     return 'Burner'
    if (big && top('vrt'))                           return 'Jump-Ball Option'
    if (big && hnd >= 7)                             return 'Boundary Receiver'
    if (top('rte') && top('rel'))                    return 'Technical WR'
    if (top('hnd') && ok(awr))                       return 'Reliable Hands'
    if (top('yac') && slim)                          return 'Gadget Player'
    if (top('awr') && ok(hnd))                       return 'Savvy Veteran'
    if (spread <= 2)                                 return 'Reliable Option'
    return 'Rotational Piece'
  }

  if (ovr >= 68) {
    if (up(spd))                                     return 'Burner'
    if (big && top('vrt'))                           return 'Redzone Specialist'
    if (top('hnd'))                                  return 'Hands Guy'
    if (top('rte') && ok(rte))                       return 'Route Technician'
    if (slim && top('bct'))                          return 'Slot Receiver'
    if (spread >= 5)                                 return 'Raw Athlete'
    return 'Depth Receiver'
  }

  if (ovr >= 60) {
    if (spd >= 9 || bct >= 9)                        return 'Athletic Project'
    if (sz >= 9 || vrt >= 9)                         return 'Big-Body Project'
    if (hnd >= 8 || rte >= 8)                        return 'Technical Project'
    return 'Depth Piece'
  }
  if (ovr >= 50) return (spd >= 9 || sz >= 9) ? 'Physical Prospect' : 'Camp Body'
  return 'Practice Squad'
}

// WR mode uses the shared OPOY pools defined above

export function calcWROPOYResult(result, isAllTime = false, teamShort = null) {
  const { wins = 0, seasonRecYds = 0, seasonRecTDs = 0, seasonRecs = 0, ovr = 70 } = result

  let p = 0

  // Receiving yards — primary WR OPOY driver; elite seasons are 1600+
  if (seasonRecYds >= 2000)      p += 0.48
  else if (seasonRecYds >= 1800) p += 0.38
  else if (seasonRecYds >= 1600) p += 0.24
  else if (seasonRecYds >= 1400) p += 0.10
  else if (seasonRecYds >= 1200) p += 0.03

  // TDs — crucial secondary factor
  if (seasonRecTDs >= 18)        p += 0.25
  else if (seasonRecTDs >= 14)   p += 0.17
  else if (seasonRecTDs >= 10)   p += 0.07
  else if (seasonRecTDs >= 7)    p += 0.02

  // Receptions — volume shows target share dominance
  if (seasonRecs >= 120)         p += 0.06
  else if (seasonRecs >= 100)    p += 0.03

  // Wins — team success required
  if (wins >= 14)                p += 0.10
  else if (wins >= 12)           p += 0.06
  else if (wins >= 10)           p += 0.02

  // OVR — reputation effect
  if (ovr >= 95)                 p += 0.04
  else if (ovr >= 90)            p += 0.02

  // Hard caps
  if (seasonRecYds < 1100)       p = Math.min(p, 0.02)
  if (seasonRecTDs < 7)          p = Math.min(p, 0.05)
  if (wins < 7)                  p = 0
  // a season nowhere near the award's level never wins it (560 yards and 5 TDs used to keep a 2% chance)
  if (seasonRecYds < 1000 || seasonRecTDs < 6) p = 0

  // Guaranteed thresholds
  if (seasonRecYds >= 1900 && seasonRecTDs >= 12 && wins >= 10) {
    const unanimous = seasonRecYds >= 2100 || seasonRecTDs >= 16
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }

  // RB competition factor
  p *= 0.88

  if (isAllTime) p *= 0.75
  p = Math.min(p, 0.88)

  const userWins = Math.random() < p
  const pool = isAllTime ? ALLTIME_OPOY_POOL : CLASSIC_OPOY_POOL
  const filteredPool = teamShort ? pool.filter(w => w.team !== teamShort) : pool
  const activePool = filteredPool.length ? filteredPool : pool
  const winner = activePool[Math.floor(Math.random() * activePool.length)]
  const unanimous = wins >= 14 && seasonRecYds >= 1800 && seasonRecTDs >= 14

  const ri = (lo, hi) => Math.round(lo + Math.random() * (hi - lo))
  const winnerWins = ri(Math.max(11, wins), Math.min(15, Math.max(12, wins + 2)))

  let winnerStats
  if (winner.pos === 'RB') {
    winnerStats = {
      wins: winnerWins, losses: 17 - winnerWins,
      rushYds: ri(1700, 2100), recYds: ri(200, 500), tds: ri(14, 22),
    }
  } else {
    winnerStats = {
      wins:    winnerWins,
      losses:  17 - winnerWins,
      recYds:  ri(Math.max(1400, seasonRecYds + 30), Math.max(1700, seasonRecYds + 200)),
      recTDs:  ri(Math.max(9,    seasonRecTDs + 1),  Math.max(13,   seasonRecTDs + 4)),
      recs:    ri(Math.max(85,   seasonRecs - 5),    Math.max(110,  seasonRecs + 20)),
    }
  }

  return { userWins, winner, unanimous, winnerStats }
}

export function runWRSimulation(build, types = WR_TYPES, team = null, isAllTime = false, script = null) {
  team = ratedTeam(team)   // (ratings that are numbers: see ratedTeam)
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const ovr = calcOVRWR(build, types)

  const teamOffN = team ? (team.off - 5) / 5 : 0
  const teamDefN = team ? (team.def - 5) / 5 : 0

  const filledAvg = types.length > 0
    ? types.reduce((s, t) => s + (build[t]?.val ?? 5), 0) / types.length
    : 5
  const raw = k => build[k]?.val ?? filledAvg
  const n   = k => raw(k) / 11

  const spdN = n('speed')        // breakaway speed, deep threat
  const agiN = n('bodyControl')   // change of direction, slot routes
  const vrtN = n('vertical')     // jump catches, contested balls
  const szN  = n('size')         // contested catches, physicality
  const rteN = n('routeRunning') // separation, target rate
  const relN = n('release')      // off-the-line quickness
  const hndN = n('hands')        // catch rate, drops avoided
  const awrN = n('awareness')    // route IQ, situational production
  const yacN = n('afterCatch')   // RAC yards, broken tackles

  // Targets: route running drives separation/volume; slot/YAC WRs get quick-game looks;
  // release = off-the-line separation; size/agi secondary contributors.
  // Elite OVR WRs command more looks (star treatment, defensive attention = more scheming) —
  // kicks in earlier and scales harder than before so a truly great (not just perfect) build
  // reads as a clear WR1, not a marginal bump over an average build.
  const ovrTargetBonus = ovr !== null ? Math.max(0, Math.min(1.55, (ovr - 80) / 13)) : 0

  // Depth chart position: fewer targets down the roster (WR2 slight, WR3/4 moderate)
  const dcRank = team?.short
    ? WRS.filter(w => w.team === team.short && w.ovr > ovr).length
    : 0
  const dcMult = dcRank === 0 ? 1.00
               : dcRank === 1 ? 0.88
               : dcRank === 2 ? 0.75
               : 0.63

  // All-Time opponents are full-weight elite defenses (see statScale below), which was
  // quietly making a legend's box score look worse than the same build in Current mode —
  // backwards for the "draft the greats" fantasy. A modest All-Time volume/rate bump keeps
  // legends producing at or above their Current-mode equivalent despite tougher matchups.
  const atBoost = isAllTime ? 1.08 : 1.0

  const targetBase = (3.45 + rteN * 2.3 + hndN * 0.92 + relN * 0.82 + yacN * 0.46 + agiN * 0.41 + szN * 0.15 + teamOffN * 0.5 + ovrTargetBonus) * dcMult * atBoost

  // Catch rate: hands dominant; speed WRs = boom-or-bust (lower); slot/RAC guys = reliable
  // A pure speed WR with no hands averages ~59-63%; elite hands WR hits ~75-79%
  const catchBase = Math.min(0.83, 0.515 + hndN * 0.175 + rteN * 0.07 + awrN * 0.04 + yacN * 0.02 - spdN * 0.038 + (isAllTime ? 0.01 : 0))

  // Piecewise OVR curve — steeply punishes bad WRs, full production at 82+
  const lowOvrCurve = ovr === null ? 1.0
    : ovr >= 82 ? 1.0
    : ovr >= 76 ? 0.85 + (ovr - 76) * 0.025   // 76→0.85  82→1.00
    : ovr >= 70 ? 0.68 + (ovr - 70) * 0.028   // 70→0.68  76→0.85
    : ovr >= 62 ? 0.48 + (ovr - 62) * 0.025   // 62→0.48  70→0.68
    : Math.max(0.30, 0.30 + (ovr - 50) * 0.015) // 50→0.30  62→0.48

  // YPR: speed/vertical = big plays; SIZE actively reduces YPR (big WRs run shorter routes,
  // don't break away in the open field the way a small speed WR does)
  const yprBase = Math.min(isAllTime ? 19.2 : 17.5,
    10.1 + spdN * 2.8 + vrtN * 0.9 + yacN * 1.4 + agiN * 0.7 + rteN * 0.5 + awrN * 0.3 - szN * 0.8 + teamOffN * 0.4)

  // TD rate: size + vertical = red zone monster (jump balls, contested catches);
  // speed and route running are secondary contributors to end zone production
  const tdRateBase = (0.039 + szN * 0.031 + vrtN * 0.026 + hndN * 0.0145 + rteN * 0.0105 + awrN * 0.0085 + teamOffN * 0.009) * atBoost

  // Win probability — WR is a moderate team contributor; defense/offense dominate
  const ovrPenalty = ovr !== null && ovr < 75
    ? (75 - ovr) * 0.005 + (ovr < 68 ? (68 - ovr) * 0.006 : 0)
    : 0
  const starBonus = ovr !== null && ovr > 75
    ? Math.min(0.20, (ovr - 75) * (ovr - 75) * 0.00040)
    : 0
  const winP = Math.min(0.88, Math.max(0.18,
    0.44
    + (spdN + agiN + rteN + hndN + yacN) * 0.012
    + starBonus
    + teamOffN * 0.185
    + teamDefN * 0.195
    - ovrPenalty
  ))

  const ovrN = ovr !== null ? (ovr - 75) / 22 : 0
  const playerTeamAvg = ((team?.off ?? 5.5) + (team?.def ?? 5.5)) / 2
  // How steady he is week to week: 0 for a starter, 1 for a 96+ WR1
  const steady = ovr !== null ? Math.max(0, Math.min(1, (ovr - 82) / 14)) : 0

  let wins = 0, losses = 0
  let seasonRecs = 0, seasonRecYds = 0, seasonRecTDs = 0, seasonTargets = 0, seasonDrops = 0
  let seasonLong = 0, hundredYardGames = 0

  const schedule = script ? script.schedule : buildSchedule(team)
  const games = schedule.map(({ opponent, home }, i) => {
    const v = () => randN()

    const oppTeam = oppLookup[opponent]
    const oppDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
    const oppOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
    const oppPenalty = isAllTime
      ? oppOffN * 0.08 + oppDefN * 0.10
      : oppOffN * 0.10 + oppDefN * 0.12

    const homeShort  = home ? (team?.short ?? '') : (oppTeam?.short ?? '')
    const badWeather = coldOpen(team, homeShort) && Math.random() < 0.15
    const wxCatchHit = badWeather ? 0.04 : 0
    const wxYprHit   = badWeather ? (0.5 + Math.random() * 0.8) : 0

    // Limited game: injury, load management, double-team suppression (~8%; ~5% for a WR1,
    // whose double teams show up as an off week below, not a vanishing act)
    const isLimited = Math.random() < 0.08 - 0.035 * steady

    // Opponent DB quality suppresses targets and yards (classic: 60% weight)
    const statScale     = isAllTime ? 1.0 : 0.60
    const defTgtPenalty = oppDefN * 0.75 * statScale
    const defYprPenalty = oppDefN * 0.90 * statScale

    // Game mood tiers — same four-tier system as RB.
    // A true WR1 gets his looks every week: his off games come less often and
    // he still gets fed in them (a star doesn't vanish for 2 catches and 14 yards).
    const gameMood       = Math.random()
    const dudThreshold   = (0.15 + oppDefN * 0.10) * (1 - 0.4 * steady)
    const breakThreshold = 0.77 + oppDefN * 0.07
    const isDud          = !isLimited && gameMood < dudThreshold
    const isBreakout     = !isLimited && gameMood > breakThreshold
    // Legendary: rare sub-tier of breakout — 200+ yard territory is achievable for elite WRs
    const isLegendary    = isBreakout && (
      ovr >= 99 ? Math.random() < 0.11 :
      ovr >= 95 ? Math.random() < 0.075 :
      ovr >= 88 ? Math.random() < 0.04 :
      ovr >= 80 ? Math.random() < 0.020 : false
    )

    const tgtMult = isDud       ? (0.38 + 0.10 * steady + Math.random() * 0.22)     // 0.38–0.60× (a WR1 0.48–0.70×)
                  : isLegendary ? (1.35 + Math.random() * 0.45)     // 1.35–1.80×
                  : isBreakout  ? (1.10 + Math.random() * 0.28)     // 1.10–1.38×
                  : 1.0
    const yprMult = isDud       ? (0.48 + 0.06 * steady + Math.random() * 0.22)     // 0.48–0.70× (a WR1 0.54–0.76×)
                  : isLegendary ? (1.45 + Math.random() * 0.55)     // 1.45–2.00× — record pace
                  : isBreakout  ? (1.12 + Math.random() * 0.30)     // 1.12–1.42×
                  : 1.0

    // WR volume ran ~10-15% hot (a 99 averaged record seasons): a touch fewer looks, more off the top
    // (and a little more for a steady WR1, whose off weeks no longer drag his season down)
    const wrTame      = (ovr >= 95 ? 0.88 : ovr >= 88 ? 0.91 : 0.94) * (1 - 0.07 * steady)
    const rawTargets  = Math.max(1, Math.round((targetBase - defTgtPenalty + v() * 2.5 * (1 - 0.1 * steady)) * tgtMult * lowOvrCurve * wrTame))
    const gameTargets = isLimited ? Math.max(1, Math.round(1 + Math.random() * 3)) : Math.min(rawTargets, 16)

    const gameCatchRate = Math.min(0.88, Math.max(0.28, catchBase - wxCatchHit + v() * 0.09))
    const gameRecs      = Math.max(0, Math.min(Math.round(gameTargets * gameCatchRate), 14))
    const gameDrops     = rollDrops(gameTargets, gameRecs, hndN, `wr${i}-${opponent}`, badWeather ? 0.015 : 0)

    const gameYpr    = Math.max(3.5, Math.min((yprBase - defYprPenalty - wxYprHit) * yprMult + v() * 3.0, 26))
    const gameRecYds = isLimited
      ? Math.max(0, Math.round(gameRecs * 7))
      : Math.max(0, Math.min(Math.round(gameRecs * gameYpr), 350))

    // TD production: inherently streaky — cold weeks and hot weeks create real season variance.
    // Dud games suppress TDs; legendary games boost them; random streaks handle the rest.
    const tdStreakRoll = Math.random()
    const isTDCold    = !isLimited && (isDud || (!isBreakout && tdStreakRoll < 0.25))
    const isTDHot     = !isLimited && (isLegendary || (isBreakout && tdStreakRoll > 0.52) || (!isDud && !isBreakout && tdStreakRoll > 0.87))
    const baseTdP     = Math.max(0, (tdRateBase + szN * 0.007) * 0.93)
    const gameTdP     = isTDCold ? baseTdP * 0.06
                      : isTDHot  ? baseTdP * 2.5 + v() * 0.018
                      : baseTdP + v() * 0.014
    const rawTdExp    = isLimited ? 0 : gameRecs * Math.max(0, gameTdP)
    const gameRecTDs  = Math.min(Math.floor(rawTdExp) + (Math.random() < (rawTdExp % 1) ? 1 : 0), 4)

    // Long reception: speed/vertical WRs and breakout games produce the big plays
    const bigPlayChance = Math.max(0.06,
      (0.13 + spdN * 0.22 + vrtN * 0.10 + agiN * 0.06)
      * (badWeather ? 0.55 : 1.0)
      * (1 - oppDefN * 0.20 * statScale)
      * (isDud ? 0.10 : isBreakout ? 1.80 : 1.0)
    )
    const hasBigPlay = !isLimited && gameRecs > 0 && Math.random() < bigPlayChance
    const gameLong   = hasBigPlay
      ? Math.round(14 + spdN * 22 + vrtN * 12 + Math.random() * 16)
      : Math.round(5  + spdN * 7  + vrtN * 3  + Math.random() * 7)

    const perfBonus = (gameRecYds >= 130 ? 0.04 : gameRecYds >= 90 ? 0.02 : 0)
                    + (gameRecTDs >= 2 ? 0.03 : 0)
    const gameWinP  = Math.min(0.90, Math.max(0.08, winP + perfBonus + (home ? 0.04 : 0) + v() * 0.09 - oppPenalty - (isAllTime ? AT_DIFFICULTY.wr.reg : 0)))
    const won       = script ? script.games[i].won : Math.random() < gameWinP
    won ? wins++ : losses++

    const totalTDs = Math.max(0, Math.round(1.4 + teamOffN * 1.1 + gameRecTDs + v() * 0.9))
    const estFGs   = Math.max(0, Math.round(1.5 - totalTDs * 0.30 + Math.random() * 1.5))
    let mySc  = Math.max(3, totalTDs * 7 + estFGs * 3 - Math.round(oppDefN * 3))
    const oppTDs = Math.floor(1.2 + Math.random() * 3 + oppOffN * 0.9)
    const oppFGs = Math.max(0, Math.round(1 - oppTDs * 0.3 + Math.random()))
    let oppSc = Math.max(0, oppTDs * 7 + oppFGs * 3 - Math.round(teamDefN * 4))
    if (won  && mySc  <= oppSc) mySc  = oppSc + 1 + Math.ceil(Math.random() * 4)
    if (!won && oppSc <= mySc)  oppSc = mySc  + 1 + Math.ceil(Math.random() * 4)
    mySc  = snapNFL(mySc)
    oppSc = snapNFL(oppSc)
    if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }
    if (script) { mySc = script.games[i].mySc; oppSc = script.games[i].oppSc }

    seasonRecs    += gameRecs
    seasonRecYds  += gameRecYds
    seasonRecTDs  += gameRecTDs
    seasonTargets += gameTargets
    seasonDrops   += gameDrops
    if (gameLong > seasonLong) seasonLong = gameLong
    if (gameRecYds >= 100) hundredYardGames++

    const gameYPR = gameRecs > 0 ? Math.round((gameRecYds / gameRecs) * 10) / 10 : 0
    return {
      wk: i + 1, opponent, home, mySc, oppSc, won,
      rec: gameRecs, recYds: gameRecYds, recTDs: gameRecTDs, targets: gameTargets, drops: gameDrops, ypr: gameYPR,
      long: gameLong,
    }
  })

  const seasonYPR  = seasonRecs > 0 ? Math.round((seasonRecYds / seasonRecs) * 10) / 10 : 0
  const catchRate  = seasonTargets > 0 ? Math.round((seasonRecs / seasonTargets) * 1000) / 10 : 0

  const bestGame = [...games].sort((a, b) => {
    const score = g => g.recYds * 0.16 + g.recTDs * 14 + g.rec * 1.5
    return score(b) - score(a)
  })[0]

  // ── Playoffs ──────────────────────────────────────────────────────────────
  const playoffs = script ? script.playoffs : wins >= 10
    || (wins === 9 && Math.random() < 0.50)
    || (wins === 8 && Math.random() < 0.06)
  const playoffRounds = []
  let sbResult = null
  let hasBye = false

  if (playoffs) {
    const conf = team?.conf ?? 'AFC'
    const activePlayoffPools = isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS
    const activeSbPools      = isAllTime ? ALLTIME_SB_POOLS      : SB_POOLS
    const confPool = activePlayoffPools[conf].filter(n => n !== team?.name)
    const sbPool   = activeSbPools[conf].filter(n => n !== team?.name)
    const usedOpponents = new Set()
    const pick = pool => {
      const avail = pool.filter(n => !usedOpponents.has(n))
      const chosen = (avail.length > 0 ? avail : pool)[Math.floor(Math.random() * (avail.length || pool.length))]
      usedOpponents.add(chosen)
      return chosen
    }

    hasBye = script ? script.hasBye : wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false
    const bracket = hasBye
      ? [
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
      : [
          { round: 'Wild Card',               pool: confPool },
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
    const winsNeeded = hasBye ? 3 : 4
    const seed = hasBye && wins >= 14 ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5

    const pgHomeProb = round => {
      if (round === 'Super Bowl') return 0
      if (seed === 1) return 1.0
      if (round === 'Wild Card') return seed <= 4 ? 1.0 : 0.0
      if (round === 'Divisional Round') return seed === 2 ? 0.80 : seed === 3 ? 0.10 : 0.06
      if (round === 'Conference Championship') return seed === 2 ? 0.60 : seed === 3 ? 0.20 : 0.10
      return 0
    }

    let pwins = 0, eliminated = null
    for (const { round, pool } of bracket) {
      const sr = script?.rounds[playoffRounds.length]   // Squad Builder: the round as the squad played it
      const opponent  = sr ? sr.opponent : pick(pool)
      const pgHome    = sr ? sr.home : Math.random() < pgHomeProb(round)
      const homeShort = pgHome ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather   = sr ? sr.weather : playoffWeather(homeShort, round === 'Super Bowl')

      const oppTeam    = oppLookup[opponent]
      const oppTeamAvg = ((oppTeam?.off ?? 5.5) + (oppTeam?.def ?? 5.5)) / 2
      const teamN      = (playerTeamAvg - oppTeamAvg) / 9
      const pgOvrPenalty = ovr !== null && ovr < 82 ? (82 - ovr) * 0.007 : 0

      const pgWinP = Math.min(0.78, Math.max(0.15,
        0.42 + ovrN * 0.20 + teamN * 0.46 - pgOvrPenalty + recordEdge(wins)
        + (pgHome ? 0.04 : 0)
        - (isAllTime ? AT_DIFFICULTY.wr.po : 0)
      ))
      const won = sr ? sr.won : Math.random() < pgWinP

      const wMult     = weather === 'snow' ? 0.88 : weather === 'rain' ? 0.92 : 1.0
      const pgTargets = Math.round(5 + relN * 3 + rteN * 2 + randN() * 2)
      const pgRecs    = Math.max(0, Math.round(pgTargets * (catchBase + randN() * 0.06)))
      const pgRecYds  = pgRecs > 0 ? Math.max(0, Math.round(pgRecs * (yprBase * wMult + randN() * 3))) : 0
      const pgRecTDs  = pgRecs > 0 && Math.random() < tdRateBase * 1.1 ? 1 : 0

      const oppTeamOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
      const oppTeamDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
      const pgTmTDs  = Math.max(0, Math.round(1.3 + teamOffN * 1.0 + pgRecTDs + randN() * 0.8))
      const pgFGs    = Math.max(0, Math.round(1.2 - pgTmTDs * 0.3 + Math.random() * 1.2))
      const base     = Math.max(3, Math.round((pgTmTDs * 7 + pgFGs * 3 - Math.round(oppTeamDefN * 3)) * wMult))
      const oppPTDs  = Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8)
      const oppPFGs  = Math.max(0, Math.round(1 - oppPTDs * 0.3 + Math.random()))
      const opp      = Math.max(7, Math.round((oppPTDs * 7 + oppPFGs * 3 - Math.round(teamDefN * 3)) * wMult))
      const pgCloseness = 1 - 2 * Math.abs(pgWinP - 0.5)
      let pgOT        = Math.random() < pgCloseness * 0.22
      let finalMy, finalOpp
      if (pgOT) {
        const baseTDs2 = Math.max(pgTmTDs, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8), 1)
        const tiedSc   = snapNFL(Math.max(10, baseTDs2 * 7 + Math.floor(Math.random() * 3) * 3))
        const otPts    = Math.random() < 0.27 ? 7 : 3
        finalMy  = won ? tiedSc + otPts : tiedSc
        finalOpp = won ? tiedSc : tiedSc + otPts
      } else {
        const margin = Math.ceil(Math.random() * 7)
        finalMy  = snapNFL(won ? Math.max(base, opp + margin) : Math.min(base, opp - margin))
        finalOpp = snapNFL(won ? opp : Math.max(opp, base + margin))
        // (rounding to real football scores can land both sides on the same number: level after four quarters, it goes to overtime)
        if (finalMy === finalOpp) { pgOT = true; if (won) finalMy += 3; else finalOpp += 3 }
      }

      playoffRounds.push({
        round, opponent, home: pgHome, weather, mySc: sr ? sr.mySc : finalMy, oppSc: sr ? sr.oppSc : finalOpp, won, overtime: sr ? sr.overtime : pgOT,
        rec: pgRecs, recYds: pgRecYds, recTDs: pgRecTDs, targets: pgTargets, drops: rollDrops(pgTargets, pgRecs, hndN, `po-${round}-${opponent}`),
      })
      if (won) pwins++
      else { eliminated = round; break }
    }

    if (pwins === winsNeeded) {
      const sbGame = playoffRounds[playoffRounds.length - 1]
      sbResult = { won: true, recYds: sbGame.recYds, recTDs: sbGame.recTDs, rec: sbGame.rec }
    } else {
      sbResult = { won: false, round: eliminated, pwins }
    }
  }

  if (!script) boardTDs(games, playoffRounds)
  return {
    team, ovr, wins, losses,
    games,
    highlights: games.filter(g => g.wk <= 4 || g.wk >= 14),
    seasonRecs, seasonRecYds, seasonRecTDs, seasonTargets, seasonYPR,
    seasonLong, hundredYardGames, catchRate,
    seasonDrops, dropRate: seasonTargets > 0 ? Math.round((seasonDrops / seasonTargets) * 1000) / 10 : 0,
    bestGame,
    playoffs, playoffRounds, sbResult, hasBye: playoffs && hasBye,
  }
}

// ── TE SIMULATION ─────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export const TE_ATTR_WEIGHT = {
  'hands':        0.16,
  'routeRunning': 0.15,
  'size':         0.12,
  'awareness':    0.11,
  'afterCatch':   0.11,
  'blocking':     0.09,
  'strength':     0.09,
  'vertical':     0.09,
  'speed':        0.08,
}

export function calcOVRTE(build, types = TE_TYPES, exact = false) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return null

  const totalW = filled.reduce((s, t) => s + (TE_ATTR_WEIGHT[t] ?? 0.05), 0)
  const avg    = filled.reduce((s, t) => s + build[t].val * (TE_ATTR_WEIGHT[t] ?? 0.05) / totalW, 0)
  const vals   = filled.map(t => build[t].val)
  const base   = 60 + 2.1 * avg + 0.21 * avg * avg

  let bonus = 0
  if (filled.length === types.length) {
    const spread = Math.max(...vals) - Math.min(...vals)
    const minVal = Math.min(...vals)
    // (no bonus for a balanced build: raising a rating must never lower the OVR)
    if (minVal >= 9) bonus += 2.0
    else if (minVal >= 8) bonus += 0.5
  }

  // (exact: the same number before it's rounded to a whole OVR; the Daily Challenge board breaks ties by it to one decimal)
  return Math.min(99, Math.max(0, exact ? base + bonus : Math.round(base + bonus)))
}

export function getArchetypeTE(ovr, build, types = TE_TYPES) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g   = k => build[k]?.val ?? 0
  const spd = g('speed'), blk = g('blocking'), vrt = g('vertical'), sz = g('size')
  const rte = g('routeRunning'), str = g('strength'), hnd = g('hands')
  const awr = g('awareness'), yac = g('afterCatch')

  const vals   = filled.map(t => build[t].val)
  const spread = Math.max(...vals) - Math.min(...vals)

  const ranked = [
    { k: 'spd', v: spd }, { k: 'blk', v: blk }, { k: 'vrt', v: vrt }, { k: 'sz',  v: sz  },
    { k: 'rte', v: rte }, { k: 'str', v: str }, { k: 'hnd', v: hnd },
    { k: 'awr', v: awr }, { k: 'yac', v: yac },
  ].sort((a, b) => b.v - a.v)

  const t1   = ranked[0].k
  const t2   = ranked[1].k
  const t3   = ranked[2].k
  const top  = k => t1 === k || t2 === k
  const top3 = k => t1 === k || t2 === k || t3 === k
  const hi   = v => v >= 10
  const up   = v => v >= 9
  const ok   = v => v >= 7
  const slim = sz <= 7
  const big  = sz >= 10
  const fast = spd >= 8

  if (ovr >= 95) {
    if (hi(blk) && hi(str) && up(rte))              return 'Blocking Anchor'
    if (hi(rte) && hi(awr) && up(hnd))              return 'Route God'
    if (hi(hnd) && hi(awr) && hi(rte))              return 'Unstoppable Weapon'
    if (hi(yac) && hi(hnd) && fast)                 return 'Nightmare Matchup'
    if (hi(blk) && hi(hnd) && hi(rte))              return 'Complete Tight End'
    if (spread <= 1)                                 return 'Generational TE'
    return 'Transcendent TE'
  }

  if (ovr >= 90) {
    if (top('blk') && top('str') && up(rte))        return 'Dominant Blocker'
    if (top('spd') && top('yac') && up(hnd))        return 'Seam Wrecker'
    if (top('rte') && top('hnd') && up(awr))        return 'Elite Pass Catcher'
    if (top('blk') && top('hnd') && up(rte))        return 'Swiss Army TE'
    if (fast && top('yac') && up(hnd))              return 'Big Play Machine'
    if (big && top('vrt') && up(hnd))               return 'Red Zone Nightmare'
    if (top('rte') && top('awr') && up(hnd))        return 'Versatile Weapon'
    if (top('hnd') && top('yac') && slim)           return 'Move TE'
    if (spread <= 2)                                 return 'Franchise Tight End'
    return 'Superstar TE'
  }

  if (ovr >= 86) {
    if (top('blk') && top('str'))                   return 'Mauler'
    if (top('blk') && up(blk) && top3('rte'))       return 'Run Blocker'
    if (top('spd') && top('yac') && slim)           return 'Seam Missile'
    if (fast && top('vrt') && up(hnd))              return 'Deep Threat TE'
    if (top('rte') && top('hnd') && top3('awr'))    return 'Route Runner'
    if (big && top('vrt') && up(hnd))               return 'Jump-Ball Monster'
    if (top('hnd') && top('awr') && top3('rte'))    return 'Chain Mover'
    if (top('yac') && top('hnd') && slim)           return 'YAC Machine'
    if (top('blk') && top('rte'))                   return 'Versatile Weapon'
    if (spread <= 2)                                 return 'Pro Bowl TE'
    return 'Pro Bowl TE'
  }

  if (ovr >= 82) {
    if (top('blk') && top('str'))                   return 'Inline Blocker'
    if (top('spd') && top('yac'))                   return 'Speed TE'
    if (top('rte') && top('hnd'))                   return 'Receiving TE'
    if (big && top('vrt'))                          return 'Red Zone Threat'
    if (top('hnd') && top('awr'))                   return 'Possession TE'
    if (fast && up(spd))                             return 'Athletic TE'
    if (top('blk') && up(blk))                      return 'Power Blocker'
    if (spread <= 2)                                 return 'Solid Starter'
    return 'Solid Starter'
  }

  if (ovr >= 76) {
    if (top('blk') && top('str'))                   return 'Block-First TE'
    if (top('spd') && slim)                         return 'Move TE'
    if (top('rte') && ok(hnd))                      return 'Route Technician'
    if (big && top('vrt'))                          return 'Jump-Ball Option'
    if (top('hnd') && ok(awr))                      return 'Reliable Hands'
    if (top('yac') && slim)                         return 'Gadget TE'
    if (spread <= 2)                                 return 'Reliable Option'
    return 'Rotational TE'
  }

  if (ovr >= 68) {
    if (up(blk))                                     return 'Y-Blocker'
    if (big && top('vrt'))                           return 'Redzone Specialist'
    if (top('hnd'))                                  return 'Possession TE'
    if (spread >= 5)                                 return 'Raw Athlete'
    return 'Depth TE'
  }

  if (ovr >= 60) {
    if (blk >= 9 || str >= 9)                        return 'Blocking Project'
    if (spd >= 9 || vrt >= 9)                        return 'Athletic Project'
    return 'Depth Piece'
  }
  if (ovr >= 50) return (blk >= 9 || sz >= 9) ? 'Physical Prospect' : 'Camp Body'
  return 'Practice Squad'
}

// TE mode uses the shared OPOY pools defined above

export function calcTEOPOYResult(result, isAllTime = false, teamShort = null) {
  const { wins = 0, seasonRecYds = 0, seasonRecTDs = 0, seasonRecs = 0, ovr = 70 } = result

  let p = 0

  // Receiving yards — same thresholds as WR mode
  if (seasonRecYds >= 2000)      p += 0.48
  else if (seasonRecYds >= 1800) p += 0.38
  else if (seasonRecYds >= 1600) p += 0.24
  else if (seasonRecYds >= 1400) p += 0.10
  else if (seasonRecYds >= 1200) p += 0.03

  // TDs
  if (seasonRecTDs >= 18)        p += 0.25
  else if (seasonRecTDs >= 14)   p += 0.17
  else if (seasonRecTDs >= 10)   p += 0.07
  else if (seasonRecTDs >= 7)    p += 0.02

  // Receptions
  if (seasonRecs >= 120)         p += 0.06
  else if (seasonRecs >= 100)    p += 0.03

  // Wins
  if (wins >= 14)                p += 0.10
  else if (wins >= 12)           p += 0.06
  else if (wins >= 10)           p += 0.02

  // OVR
  if (ovr >= 95)                 p += 0.04
  else if (ovr >= 90)            p += 0.02

  // Hard caps
  if (seasonRecYds < 1100)       p = Math.min(p, 0.02)
  if (seasonRecTDs < 7)          p = Math.min(p, 0.05)
  if (wins < 7)                  p = 0
  // a season nowhere near the award's level never wins it (560 yards and 5 TDs used to keep a 2% chance)
  if (seasonRecYds < 1000 || seasonRecTDs < 6) p = 0

  // Guaranteed thresholds — same as WR
  if (seasonRecYds >= 1900 && seasonRecTDs >= 12 && wins >= 10) {
    const unanimous = seasonRecYds >= 2100 || seasonRecTDs >= 16
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }

  // RB/WR competition factor
  p *= 0.88

  if (isAllTime) p *= 0.75
  p = Math.min(p, 0.88)

  const userWins = Math.random() < p
  const pool = isAllTime ? ALLTIME_OPOY_POOL : CLASSIC_OPOY_POOL
  const filteredPool = teamShort ? pool.filter(w => w.team !== teamShort) : pool
  const activePool = filteredPool.length ? filteredPool : pool
  const winner = activePool[Math.floor(Math.random() * activePool.length)]
  const unanimous = wins >= 14 && seasonRecYds >= 1800 && seasonRecTDs >= 14

  const ri = (lo, hi) => Math.round(lo + Math.random() * (hi - lo))
  const winnerWins = ri(Math.max(11, wins), Math.min(15, Math.max(12, wins + 2)))

  let winnerStats
  if (winner.pos === 'RB') {
    winnerStats = {
      wins: winnerWins, losses: 17 - winnerWins,
      rushYds: ri(1700, 2100), recYds: ri(200, 500), tds: ri(14, 22),
    }
  } else {
    winnerStats = {
      wins:    winnerWins,
      losses:  17 - winnerWins,
      recYds:  ri(Math.max(1400, seasonRecYds + 30), Math.max(1700, seasonRecYds + 200)),
      recTDs:  ri(Math.max(9,    seasonRecTDs + 1),  Math.max(13,   seasonRecTDs + 4)),
      recs:    ri(Math.max(85,   seasonRecs - 5),    Math.max(110,  seasonRecs + 20)),
    }
  }

  return { userWins, winner, unanimous, winnerStats }
}

export function runTESimulation(build, types = TE_TYPES, team = null, isAllTime = false, script = null) {
  team = ratedTeam(team)   // (ratings that are numbers: see ratedTeam)
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const ovr = calcOVRTE(build, types)

  const teamOffN = team ? (team.off - 5) / 5 : 0
  const teamDefN = team ? (team.def - 5) / 5 : 0

  const filledAvg = types.length > 0
    ? types.reduce((s, t) => s + (build[t]?.val ?? 5), 0) / types.length
    : 5
  const raw = k => build[k]?.val ?? filledAvg
  const n   = k => raw(k) / 11

  const spdN = n('speed')
  const blkN = n('blocking')    // blocking — inline run blocking proficiency
  const vrtN = n('vertical')    // jump ball / contested catches in end zone
  const szN  = n('size')        // physical domination
  const rteN = n('routeRunning')// separation and target share
  const strN = n('strength')    // releasing vs. LBs/DBs
  const hndN = n('hands')       // catch rate, drops
  const awrN = n('awareness')   // IQ, situational production
  const yacN = n('afterCatch')  // RAC yards, broken tackles

  // Targets: TEs get ~45-90 targets; route running and awareness primary drivers
  // blocking reduces target share (block-first TEs get fewer routes run)
  const ovrTargetBonus = ovr !== null ? Math.max(0, Math.min(1.0, (ovr - 82) / 16)) : 0

  const dcRank = team?.short
    ? TES.filter(te => te.team === team.short && te.ovr > ovr).length
    : 0
  const dcMult = dcRank === 0 ? 1.00
               : dcRank === 1 ? 0.84
               : dcRank === 2 ? 0.68
               : 0.55

  // TEs get fewer targets than WRs; blocking TEs get even fewer
  // speed added: faster TEs threaten seam/crossing routes and earn more targets
  const targetBase = (3.2 + rteN * 2.0 + hndN * 0.8 + strN * 0.6 + yacN * 0.4 + awrN * 0.35 + spdN * 0.30 - blkN * 0.3 + teamOffN * 0.45 + ovrTargetBonus) * dcMult

  // Higher catch rate than WR — TEs run more controlled routes, contested less
  const catchBase = Math.min(0.84, 0.54 + hndN * 0.16 + rteN * 0.06 + awrN * 0.04 + strN * 0.02)

  // Piecewise OVR curve
  const lowOvrCurve = ovr === null ? 1.0
    : ovr >= 82 ? 1.0
    : ovr >= 76 ? 0.85 + (ovr - 76) * 0.025
    : ovr >= 70 ? 0.68 + (ovr - 70) * 0.028
    : ovr >= 62 ? 0.48 + (ovr - 62) * 0.025
    : Math.max(0.30, 0.30 + (ovr - 50) * 0.015)

  // YPR: seam routes, crossers — elite TEs average 13-15 YPR; Kittle/Kelce-type ceiling is ~15-16
  // afterCatch bumped: YAC is the primary YPR driver for modern TEs
  const yprBase = Math.min(isAllTime ? 17.5 : 16.0,
    8.5 + spdN * 2.5 + vrtN * 1.3 + yacN * 1.5 + rteN * 0.6 + awrN * 0.3 - szN * 0.35 + teamOffN * 0.40)

  // TD rate: size and vertical are massive for TEs (red zone dominance)
  // strength and hands also contribute; blocking doesn't help scoring
  const tdRateBase = 0.055 + szN * 0.035 + vrtN * 0.030 + hndN * 0.015 + rteN * 0.010 + strN * 0.008 + teamOffN * 0.010

  const ovrPenalty = ovr !== null && ovr < 75
    ? (75 - ovr) * 0.005 + (ovr < 68 ? (68 - ovr) * 0.006 : 0)
    : 0
  const starBonus = ovr !== null && ovr > 75
    ? Math.min(0.20, (ovr - 75) * (ovr - 75) * 0.00040)
    : 0
  const winP = Math.min(0.88, Math.max(0.18,
    0.44
    + (spdN + blkN + rteN + hndN + yacN) * 0.011
    + starBonus
    + teamOffN * 0.185
    + teamDefN * 0.195
    - ovrPenalty
  ))

  const ovrN = ovr !== null ? (ovr - 75) / 22 : 0
  const playerTeamAvg = ((team?.off ?? 5.5) + (team?.def ?? 5.5)) / 2
  // How steady he is week to week: 0 for a starter, 1 for a 96+
  const steady = ovr !== null ? Math.max(0, Math.min(1, (ovr - 82) / 14)) : 0

  let wins = 0, losses = 0
  let seasonRecs = 0, seasonRecYds = 0, seasonRecTDs = 0, seasonTargets = 0, seasonDrops = 0
  let seasonLong = 0, hundredYardGames = 0

  const schedule = script ? script.schedule : buildSchedule(team)
  const games = schedule.map(({ opponent, home }, i) => {
    const v = () => randN()

    const oppTeam = oppLookup[opponent]
    const oppDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
    const oppOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
    const oppPenalty = isAllTime
      ? oppOffN * 0.08 + oppDefN * 0.10
      : oppOffN * 0.10 + oppDefN * 0.12

    const homeShort  = home ? (team?.short ?? '') : (oppTeam?.short ?? '')
    const badWeather = coldOpen(team, homeShort) && Math.random() < 0.15
    const wxCatchHit = badWeather ? 0.03 : 0
    const wxYprHit   = badWeather ? (0.4 + Math.random() * 0.7) : 0

    // (a top TE is hurt or held to a cameo less often: ~4.5%)
    const isLimited = Math.random() < 0.07 - 0.025 * steady

    const statScale     = isAllTime ? 1.0 : 0.60
    const defTgtPenalty = oppDefN * 0.70 * statScale
    const defYprPenalty = oppDefN * 0.85 * statScale

    // A top TE's off weeks come less often and are smaller ones, as with a WR1
    const gameMood       = Math.random()
    const dudThreshold   = (0.18 + oppDefN * 0.10) * (1 - 0.45 * steady)
    const breakThreshold = 0.78 + oppDefN * 0.07
    const isDud          = !isLimited && gameMood < dudThreshold
    const isBreakout     = !isLimited && gameMood > breakThreshold
    const isLegendary    = isBreakout && (
      ovr >= 99 ? Math.random() < 0.14 :
      ovr >= 95 ? Math.random() < 0.09 :
      ovr >= 88 ? Math.random() < 0.040 :
      ovr >= 80 ? Math.random() < 0.018 : false
    )

    const tgtMult = isDud       ? (0.35 + 0.12 * steady + Math.random() * 0.22)
                  : isLegendary ? (1.30 + Math.random() * 0.40)
                  : isBreakout  ? (1.08 + Math.random() * 0.26)
                  : 1.0
    const yprMult = isDud       ? (0.50 + 0.06 * steady + Math.random() * 0.22)
                  : isLegendary ? (1.40 + Math.random() * 0.50)
                  : isBreakout  ? (1.10 + Math.random() * 0.28)
                  : 1.0

    // (a little fewer looks for a steady one, so his season totals stay where they were)
    const rawTargets  = Math.max(0, Math.round((targetBase - defTgtPenalty + v() * 2.0 * (1 - 0.1 * steady)) * tgtMult * lowOvrCurve * (1 - 0.08 * steady)))
    const gameTargets = isLimited ? Math.max(0, Math.round(Math.random() * 2)) : Math.min(rawTargets, 13)

    const gameCatchRate = Math.min(0.88, Math.max(0.35, catchBase - wxCatchHit + v() * 0.08))
    const gameRecs      = Math.max(0, Math.min(Math.round(gameTargets * gameCatchRate), 12))
    const gameDrops     = rollDrops(gameTargets, gameRecs, hndN, `te${i}-${opponent}`, badWeather ? 0.015 : 0)

    const gameYpr    = Math.max(4.5, Math.min((yprBase - defYprPenalty - wxYprHit) * yprMult + v() * 2.5, 23))
    const gameRecYds = isLimited
      ? Math.max(0, Math.round(gameRecs * 8))
      : Math.max(0, Math.min(Math.round(gameRecs * gameYpr), 250))

    const tdStreakRoll = Math.random()
    const isTDCold    = !isLimited && (isDud || (!isBreakout && tdStreakRoll < 0.28))
    const isTDHot     = !isLimited && (isLegendary || (isBreakout && tdStreakRoll > 0.55) || (!isDud && !isBreakout && tdStreakRoll > 0.88))
    const baseTdP     = Math.max(0, tdRateBase + szN * 0.008)
    const gameTdP     = isTDCold ? baseTdP * 0.05
                      : isTDHot  ? baseTdP * 2.6 + v() * 0.020
                      : baseTdP + v() * 0.015
    const rawTdExp    = isLimited ? 0 : gameRecs * Math.max(0, gameTdP)
    const gameRecTDs  = Math.min(Math.floor(rawTdExp) + (Math.random() < (rawTdExp % 1) ? 1 : 0), 4)

    // Long reception: speed/vertical TEs occasionally break open on seam routes
    const bigPlayChance = Math.max(0.05,
      (0.10 + spdN * 0.18 + vrtN * 0.12 + yacN * 0.06)
      * (badWeather ? 0.60 : 1.0)
      * (1 - oppDefN * 0.20 * statScale)
      * (isDud ? 0.10 : isBreakout ? 1.70 : 1.0)
    )
    const hasBigPlay = !isLimited && gameRecs > 0 && Math.random() < bigPlayChance
    const gameLong   = hasBigPlay
      ? Math.round(16 + spdN * 20 + vrtN * 14 + Math.random() * 14)
      : Math.round(6  + spdN * 6  + vrtN * 4  + Math.random() * 7)

    const perfBonus = (gameRecYds >= 100 ? 0.04 : gameRecYds >= 70 ? 0.02 : 0)
                    + (gameRecTDs >= 2 ? 0.03 : 0)
    const gameWinP  = Math.min(0.90, Math.max(0.08, winP + perfBonus + (home ? 0.04 : 0) + v() * 0.09 - oppPenalty - (isAllTime ? AT_DIFFICULTY.te.reg : 0)))
    const won       = script ? script.games[i].won : Math.random() < gameWinP
    won ? wins++ : losses++

    const totalTDs = Math.max(0, Math.round(1.4 + teamOffN * 1.1 + gameRecTDs + v() * 0.9))
    const estFGs   = Math.max(0, Math.round(1.5 - totalTDs * 0.30 + Math.random() * 1.5))
    let mySc  = Math.max(3, totalTDs * 7 + estFGs * 3 - Math.round(oppDefN * 3))
    const oppTDs = Math.floor(1.2 + Math.random() * 3 + oppOffN * 0.9)
    const oppFGs = Math.max(0, Math.round(1 - oppTDs * 0.3 + Math.random()))
    let oppSc = Math.max(0, oppTDs * 7 + oppFGs * 3 - Math.round(teamDefN * 4))
    if (won  && mySc  <= oppSc) mySc  = oppSc + 1 + Math.ceil(Math.random() * 4)
    if (!won && oppSc <= mySc)  oppSc = mySc  + 1 + Math.ceil(Math.random() * 4)
    mySc  = snapNFL(mySc)
    oppSc = snapNFL(oppSc)
    if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }
    if (script) { mySc = script.games[i].mySc; oppSc = script.games[i].oppSc }

    seasonRecs    += gameRecs
    seasonRecYds  += gameRecYds
    seasonRecTDs  += gameRecTDs
    seasonTargets += gameTargets
    seasonDrops   += gameDrops
    if (gameLong > seasonLong) seasonLong = gameLong
    if (gameRecYds >= 100) hundredYardGames++

    const gameYPR = gameRecs > 0 ? Math.round((gameRecYds / gameRecs) * 10) / 10 : 0
    return {
      wk: i + 1, opponent, home, mySc, oppSc, won,
      rec: gameRecs, recYds: gameRecYds, recTDs: gameRecTDs, targets: gameTargets, drops: gameDrops, ypr: gameYPR,
      long: gameLong,
    }
  })

  const seasonYPR  = seasonRecs > 0 ? Math.round((seasonRecYds / seasonRecs) * 10) / 10 : 0
  const catchRate  = seasonTargets > 0 ? Math.round((seasonRecs / seasonTargets) * 1000) / 10 : 0

  const bestGame = [...games].sort((a, b) => {
    const score = g => g.recYds * 0.16 + g.recTDs * 14 + g.rec * 1.5
    return score(b) - score(a)
  })[0]

  // ── Playoffs ──────────────────────────────────────────────────────────────
  const playoffs = script ? script.playoffs : wins >= 10
    || (wins === 9 && Math.random() < 0.50)
    || (wins === 8 && Math.random() < 0.06)
  const playoffRounds = []
  let sbResult = null
  let hasBye = false

  if (playoffs) {
    const conf = team?.conf ?? 'AFC'
    const activePlayoffPools = isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS
    const activeSbPools      = isAllTime ? ALLTIME_SB_POOLS      : SB_POOLS
    const confPool = activePlayoffPools[conf].filter(n => n !== team?.name)
    const sbPool   = activeSbPools[conf].filter(n => n !== team?.name)
    const usedOpponents = new Set()
    const pick = pool => {
      const avail = pool.filter(n => !usedOpponents.has(n))
      const chosen = (avail.length > 0 ? avail : pool)[Math.floor(Math.random() * (avail.length || pool.length))]
      usedOpponents.add(chosen)
      return chosen
    }

    hasBye = script ? script.hasBye : wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false
    const bracket = hasBye
      ? [
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
      : [
          { round: 'Wild Card',               pool: confPool },
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
    const winsNeeded = hasBye ? 3 : 4
    const seed = hasBye && wins >= 14 ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5

    const pgHomeProb = round => {
      if (round === 'Super Bowl') return 0
      if (seed === 1) return 1.0
      if (round === 'Wild Card') return seed <= 4 ? 1.0 : 0.0
      if (round === 'Divisional Round') return seed === 2 ? 0.80 : seed === 3 ? 0.10 : 0.06
      if (round === 'Conference Championship') return seed === 2 ? 0.60 : seed === 3 ? 0.20 : 0.10
      return 0
    }

    let pwins = 0, eliminated = null
    for (const { round, pool } of bracket) {
      const sr = script?.rounds[playoffRounds.length]   // Squad Builder: the round as the squad played it
      const opponent  = sr ? sr.opponent : pick(pool)
      const pgHome    = sr ? sr.home : Math.random() < pgHomeProb(round)
      const homeShort = pgHome ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather   = sr ? sr.weather : playoffWeather(homeShort, round === 'Super Bowl')

      const oppTeam    = oppLookup[opponent]
      const oppTeamAvg = ((oppTeam?.off ?? 5.5) + (oppTeam?.def ?? 5.5)) / 2
      const teamN      = (playerTeamAvg - oppTeamAvg) / 9
      const pgOvrPenalty = ovr !== null && ovr < 82 ? (82 - ovr) * 0.007 : 0

      const pgWinP = Math.min(0.78, Math.max(0.15,
        0.42 + ovrN * 0.20 + teamN * 0.46 - pgOvrPenalty + recordEdge(wins)
        + (pgHome ? 0.04 : 0)
        - (isAllTime ? AT_DIFFICULTY.te.po : 0)
      ))
      const won = sr ? sr.won : Math.random() < pgWinP

      const wMult     = weather === 'snow' ? 0.88 : weather === 'rain' ? 0.92 : 1.0
      const pgTargets = Math.round(4 + strN * 2.5 + rteN * 2 + randN() * 2)
      const pgRecs    = Math.max(0, Math.round(pgTargets * (catchBase + randN() * 0.06)))
      const pgRecYds  = pgRecs > 0 ? Math.max(0, Math.round(pgRecs * (yprBase * wMult + randN() * 2.5))) : 0
      const pgRecTDs  = pgRecs > 0 && Math.random() < tdRateBase * 1.1 ? 1 : 0

      const oppTeamOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
      const oppTeamDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
      const pgTmTDs  = Math.max(0, Math.round(1.3 + teamOffN * 1.0 + pgRecTDs + randN() * 0.8))
      const pgFGs    = Math.max(0, Math.round(1.2 - pgTmTDs * 0.3 + Math.random() * 1.2))
      const base     = Math.max(3, Math.round((pgTmTDs * 7 + pgFGs * 3 - Math.round(oppTeamDefN * 3)) * wMult))
      const oppPTDs  = Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8)
      const oppPFGs  = Math.max(0, Math.round(1 - oppPTDs * 0.3 + Math.random()))
      const opp      = Math.max(7, Math.round((oppPTDs * 7 + oppPFGs * 3 - Math.round(teamDefN * 3)) * wMult))
      const pgCloseness = 1 - 2 * Math.abs(pgWinP - 0.5)
      let pgOT        = Math.random() < pgCloseness * 0.22
      let finalMy, finalOpp
      if (pgOT) {
        const baseTDs2 = Math.max(pgTmTDs, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8), 1)
        const tiedSc   = snapNFL(Math.max(10, baseTDs2 * 7 + Math.floor(Math.random() * 3) * 3))
        const otPts    = Math.random() < 0.27 ? 7 : 3
        finalMy  = won ? tiedSc + otPts : tiedSc
        finalOpp = won ? tiedSc : tiedSc + otPts
      } else {
        const margin = Math.ceil(Math.random() * 7)
        finalMy  = snapNFL(won ? Math.max(base, opp + margin) : Math.min(base, opp - margin))
        finalOpp = snapNFL(won ? opp : Math.max(opp, base + margin))
        // (rounding to real football scores can land both sides on the same number: level after four quarters, it goes to overtime)
        if (finalMy === finalOpp) { pgOT = true; if (won) finalMy += 3; else finalOpp += 3 }
      }

      playoffRounds.push({
        round, opponent, home: pgHome, weather, mySc: sr ? sr.mySc : finalMy, oppSc: sr ? sr.oppSc : finalOpp, won, overtime: sr ? sr.overtime : pgOT,
        rec: pgRecs, recYds: pgRecYds, recTDs: pgRecTDs, targets: pgTargets, drops: rollDrops(pgTargets, pgRecs, hndN, `po-${round}-${opponent}`),
      })
      if (won) pwins++
      else { eliminated = round; break }
    }

    if (pwins === winsNeeded) {
      const sbGame = playoffRounds[playoffRounds.length - 1]
      sbResult = { won: true, recYds: sbGame.recYds, recTDs: sbGame.recTDs, rec: sbGame.rec }
    } else {
      sbResult = { won: false, round: eliminated, pwins }
    }
  }

  if (!script) boardTDs(games, playoffRounds)
  return {
    team, ovr, wins, losses,
    games,
    highlights: games.filter(g => g.wk <= 4 || g.wk >= 14),
    seasonRecs, seasonRecYds, seasonRecTDs, seasonTargets, seasonYPR,
    seasonLong, hundredYardGames, catchRate,
    seasonDrops, dropRate: seasonTargets > 0 ? Math.round((seasonDrops / seasonTargets) * 1000) / 10 : 0,
    bestGame,
    playoffs, playoffRounds, sbResult, hasBye: playoffs && hasBye,
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── DB SIMULATION ─────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export const DB_ATTR_WEIGHT = {
  'speed':           0.14,
  'size':            0.06,
  'fluidity':        0.10,
  'press':           0.11,
  'hands':           0.10,
  'zoneIQ':          0.13,
  'manCoverage':     0.15,
  'playRecognition': 0.14,
  'runSupport':      0.07,
}

export function calcOVRDB(build, types = DB_TYPES, exact = false) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return null

  const totalW = filled.reduce((s, t) => s + (DB_ATTR_WEIGHT[t] ?? 0.05), 0)
  const avg    = filled.reduce((s, t) => s + build[t].val * (DB_ATTR_WEIGHT[t] ?? 0.05) / totalW, 0)
  const vals   = filled.map(t => build[t].val)
  const base   = 60 + 2.1 * avg + 0.21 * avg * avg

  let bonus = 0
  if (filled.length === types.length) {
    const spread = Math.max(...vals) - Math.min(...vals)
    const minVal = Math.min(...vals)
    // (no bonus for a balanced build: raising a rating must never lower the OVR)
    if (minVal >= 9) bonus += 2.0
    else if (minVal >= 8) bonus += 0.5
  }

  // (exact: the same number before it's rounded to a whole OVR; the Daily Challenge board breaks ties by it to one decimal)
  return Math.min(99, Math.max(0, exact ? base + bonus : Math.round(base + bonus)))
}

export function getArchetypeDB(ovr, build, types = DB_TYPES) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g   = k => build[k]?.val ?? 0
  const spd = g('speed'), sz = g('size'), flu = g('fluidity')
  const prs = g('press'), hnd = g('hands')
  const ziq = g('zoneIQ'), man = g('manCoverage'), prk = g('playRecognition'), rus = g('runSupport')

  const vals   = filled.map(t => build[t].val)
  const spread = Math.max(...vals) - Math.min(...vals)

  const ranked = [
    { k: 'spd', v: spd }, { k: 'sz',  v: sz  }, { k: 'flu', v: flu },
    { k: 'prs', v: prs }, { k: 'hnd', v: hnd },
    { k: 'ziq', v: ziq }, { k: 'man', v: man }, { k: 'prk', v: prk }, { k: 'rus', v: rus },
  ].sort((a, b) => b.v - a.v)

  const t1   = ranked[0].k
  const t2   = ranked[1].k
  const t3   = ranked[2].k
  const top  = k => t1 === k || t2 === k
  const top3 = k => t1 === k || t2 === k || t3 === k
  const hi   = v => v >= 10
  const up   = v => v >= 9
  const ok   = v => v >= 7

  // Anchor on the "size" chip's real position when we have it (same anchor
  // the depth chart uses) so the archetype name and depth-chart slot always
  // agree — a build built around a real safety should read "Safety", not
  // fall back to a stat-threshold guess that can disagree with the chart.
  const anchorSubpos = build?.['size']?.subpos
  const isSafetyBuild = anchorSubpos ? anchorSubpos === 's' : (sz >= 8 && rus >= 8)

  if (ovr >= 95) {
    if (isSafetyBuild) {
      if (hi(prk) && hi(ziq))                        return 'Generational Free Safety'
      if (hi(rus) && hi(sz) && up(prk))              return 'Box Safety Thumper'
      if (hi(hnd) && hi(prk))                        return 'Ball Hawk'
      return 'Transcendent Safety'
    }
    if (hi(man) && hi(flu) && hi(spd))               return 'Matchup Eraser'
    if (hi(man) && hi(prs) && hi(prk))               return 'Lockdown Specialist'
    if (hi(ziq) && hi(man) && hi(flu))               return 'Coverage Technician'
    if (hi(hnd) && hi(man))                          return 'Turnover Machine'
    if (spread <= 1)                                  return 'Generational Corner'
    return 'Transcendent Corner'
  }

  if (ovr >= 90) {
    if (isSafetyBuild) {
      if (top('prk') && top('ziq') && up(hnd))       return 'Ball Hawk'
      if (top('rus') && top('sz') && up(prk))        return 'Box Safety General'
      if (top('prk') && top('man') && up(ziq))       return 'Two-Way Safety'
      if (top('ziq') && top3('prk') && up(hnd))      return 'Deep Zone Anchor'
      if (top('spd') && top('prk'))                  return 'Range Safety'
      if (spread <= 2)                               return 'All-Pro Safety'
      return 'Single-High General'
    }
    if (hi(spd) && top('man') && up(flu))            return 'Island Corner'
    if (top('man') && top('prs') && up(prk))         return 'Press Shutdown Corner'
    if (top('flu') && top('man') && up(spd))         return 'Shutdown Corner'
    if (top('ziq') && top('prk') && up(man))         return 'Route Jumper'
    if (top('man') && top('hnd') && up(flu))         return 'Pick Artist'
    if (top('prs') && top3('man'))                   return 'Jammer'
    if (spread <= 2)                                 return 'Franchise Corner'
    return 'Blanket Corner'
  }

  if (ovr >= 86) {
    if (isSafetyBuild) {
      if (top('rus') && top('sz') && up(rus))        return 'Downhill Safety'
      if (top('prk') && top('ziq'))                  return 'Deep Safety'
      if (top('man') && top('prk'))                  return 'Coverage Safety'
      if (top('spd') && top('prk'))                  return 'Impact Safety'
      if (spread <= 2)                               return 'Well-Rounded Safety'
      return 'Three-Level Safety'
    }
    if (top('spd') && top('flu') && up(man))         return 'Track Corner'
    if (top('prs') && top('man') && up(sz))          return 'Physical Corner'
    if (top('man') && top('flu'))                    return 'Mirror Corner'
    if (top('ziq') && top3('man'))                   return 'Zone Specialist'
    if (top('hnd') && top('man'))                    return 'Ball Hawk Corner'
    if (top('prs') && up(sz))                        return 'Jammer'
    if (spread <= 2)                                 return 'Well-Rounded Corner'
    return 'Elite Corner'
  }

  if (ovr >= 84) {
    if (isSafetyBuild) {
      if (top('rus') && top('sz'))                   return 'Box Safety'
      if (top('prk') && top('ziq'))                  return 'Zone Safety'
      if (spread <= 2)                               return 'Balanced Safety'
      return 'Reliable Safety'
    }
    if (top('spd') && top('flu'))                    return 'Speed Corner'
    if (top('man') && top('prs'))                    return "Bump n' Run Corner"
    if (top('ziq') && top('prk'))                    return 'Read-and-React Corner'
    if (sz <= 5)                                     return 'Slot Corner'
    if (spread <= 2)                                 return 'Reliable Starter'
    return 'Complete Corner'
  }

  if (ovr >= 76) {
    if (isSafetyBuild) {
      if (top('rus') && up(rus))                     return 'Run Stopper'
      return 'Every-Down Safety'
    }
    if (top('spd') && up(spd))                       return 'Speed Corner'
    if (top('prs') && ok(man))                       return 'Press Corner'
    if (top('ziq') && ok(prk))                       return 'Zone Corner'
    if (top('man') && ok(flu))                       return 'Man Corner'
    if (sz <= 5)                                     return 'Slot Corner'
    if (spread <= 2)                                 return 'Reliable Starter'
    return 'Starting Corner'
  }
  if (ovr >= 68) {
    if (isSafetyBuild) {
      if (top('ziq') && ok(prk))                    return 'Zone Safety'
      if (top('rus') && up(sz))                     return 'Box Safety'
      return 'Rotational Safety'
    }
    if (top('man') && ok(flu))                      return 'Press-Man Corner'
    if (top('ziq'))                                 return 'Soft Zone Corner'
    if (top('spd'))                                 return 'Nickel Corner'
    if (sz <= 5)                                    return 'Slot Corner'
    return 'Rotational Corner'
  }
  if (ovr >= 60) {
    return 'Special Teamer'
  }
  if (isSafetyBuild)                                return 'Practice Squad Safety'
  return 'Practice Squad Corner'
}

// ── Defensive Player of the Year ─────────────────────────────────────────────
// Real-world DPOY voting is dominated by pass rushers: of the AP's 53 all-time
// awards, 17 went to LBs, 15 to DEs, 10 to DTs, and only 6 to CBs / 5 to Ss —
// and in the last ~20 years just two corners (Gilmore '19, Surtain '24) and one
// safety (Polamalu '10) have won it. Modeled here as a rare, special feat: even
// a monster individual season is usually not enough to beat a great pass rusher.

const DB_TEAM_BY_SHORT = Object.fromEntries(NFL_TEAMS.map(t => [t.short, t]))

const CLASSIC_DPOY_POOL = [
  { name: 'Myles Garrett',     team: 'LAR', pos: 'EDGE', tier: 'S', weight: 30 },
  { name: 'Will Anderson Jr.', team: 'HOU', pos: 'EDGE', tier: 'A', weight: 18 },
  { name: 'Maxx Crosby',       team: 'LV',  pos: 'EDGE', tier: 'A', weight: 13 },
  { name: 'Aidan Hutchinson',  team: 'DET', pos: 'EDGE', tier: 'A', weight: 12 },
  { name: 'Nick Bosa',         team: 'SF',  pos: 'EDGE', tier: 'B', weight: 8  },
  { name: 'Trey Hendrickson',  team: 'CIN', pos: 'EDGE', tier: 'B', weight: 6  },
  { name: 'Micah Parsons',     team: 'GB',  pos: 'EDGE', tier: 'B', weight: 20 },
  { name: 'Chris Jones',       team: 'KC',  pos: 'DT',   tier: 'B', weight: 6  },
  { name: 'Fred Warner',       team: 'SF',  pos: 'LB',   tier: 'B', weight: 6  },
]

// All-Time pool mirrors the real-world skew toward legendary pass rushers —
// a historic CB/S season still has to beat Lawrence Taylor-tier competition.
const ALLTIME_DPOY_POOL = [
  { name: 'Lawrence Taylor',   team: 'NYG', pos: 'EDGE', tier: 'S', weight: 28 },
  { name: 'Reggie White',      team: 'PHI', pos: 'EDGE', tier: 'S', weight: 22 },
  { name: 'Aaron Donald',      team: 'LAR', pos: 'DT',   tier: 'A', weight: 18 },
  // Watt is labelled EDGE but keeps the interior stat line he has always drawn here
  { name: 'J.J. Watt',         team: 'HOU', pos: 'EDGE', tier: 'A', weight: 14, statsAs: 'DT' },
  { name: 'Ray Lewis',         team: 'BAL', pos: 'LB',   tier: 'B', weight: 10 },
  { name: 'Joe Greene',   team: 'PIT', pos: 'DT',   tier: 'B', weight: 8  },
  { name: 'Deacon Jones',      team: 'LAR', pos: 'EDGE', tier: 'B', weight: 8  },
]

function pickWeighted(pool) {
  const total = pool.reduce((s, p) => s + p.weight, 0)
  let r = Math.random() * total
  for (const p of pool) {
    r -= p.weight
    if (r <= 0) return p
  }
  return pool[pool.length - 1]
}

function genDPOYCandidateStats(c) {
  const ri = (lo, hi) => Math.round(lo + Math.random() * (hi - lo))
  const kind = c.statsAs ?? c.pos
  if (kind === 'EDGE') {
    const [lo, hi] = c.tier === 'S' ? [17, 24] : c.tier === 'A' ? [12, 18] : [9, 14]
    const sacks = ri(lo, hi)
    return {
      sacks, tfl: ri(Math.round(sacks * 1.15), Math.round(sacks * 1.55)),
      ff: ri(1, Math.max(2, Math.round(sacks * 0.28))), tackles: ri(36, 55),
    }
  }
  if (kind === 'DT') {
    const sacks = ri(7, 13)
    const line = { sacks, tfl: ri(11, 18), tackles: ri(45, 66) }
    // an EDGE drawn on this line still needs FF: the award card's EDGE row shows it
    return c.pos === 'EDGE' ? { ...line, ff: Math.max(1, Math.round(sacks * 0.2)) } : line
  }
  if (kind === 'LB') {
    return { tackles: ri(105, 148), sacks: ri(3, 8), ints: ri(1, 3) }
  }
  if (kind === 'CB') {
    return { ints: ri(4, 8), pbus: ri(14, 20), tackles: ri(35, 50) }
  }
  return { ints: ri(3, 6), pbus: ri(8, 13), tackles: ri(75, 110) } // S
}

function dpoyStatLine(pos, s) {
  if (pos === 'EDGE') return `${s.sacks} sacks · ${s.tfl} TFL · ${s.ff} FF`
  if (pos === 'DT')   return `${s.sacks} sacks · ${s.tfl} TFL · ${s.tackles} tkl`
  if (pos === 'LB')   return `${s.tackles} tkl · ${s.sacks} sacks · ${s.ints} INT`
  if (pos === 'CB')   return `${s.ints} INT · ${s.pbus} PBU`
  return `${s.ints} INT · ${s.tackles} tkl`
}

export function calcDBDpoyResult(result, isAllTime = false, teamShort = null) {
  const {
    ovr = 60, seasonINTs = 0, seasonPBUs = 0, seasonTackles = 0, seasonPickSixes = 0, minAttrVal = 0,
  } = result

  // Historic-season "case strength", 0–1, benchmarked against real ball-hawk
  // seasons (Charles Woodson '09: 9 INT/3 TD, DaRon Bland '23: 9 INT/5 TD)
  // and the modern DB tackle record (Budda Baker, 164 combined tackles, 2024).
  // INT and pick-six denominators sit below those all-time records because the
  // sim's per-rating counts are calibrated to a typical season, not the record
  // book — an elite build's real ceiling is ~6 INT / 1-2 pick-sixes.
  const intCase   = Math.min(1, seasonINTs / 6)
  const pbuCase   = Math.min(1, seasonPBUs / 24)
  const tklCase   = Math.min(1, seasonTackles / 164)
  const pick6Case = Math.min(1, seasonPickSixes / 1.6)
  const ovrCase   = Math.max(0, Math.min(1, (ovr - 90) / 9))

  const caseStrength = intCase * 0.40 + pbuCase * 0.22 + pick6Case * 0.14 + tklCase * 0.12 + ovrCase * 0.12

  // Two hard gates, not a curve — below either, ZERO chance, no roll even
  // happens. Good-but-not-elite builds never sniff this award, full stop:
  // (1) the BUILD itself must be truly maxed (OVR is fixed per build, not
  // subject to season variance, so this alone locks out anything short of
  // a near-perfect spin), and (2) that season must also be a statistically
  // historic one. Clear both and the chance is real and high — a
  // best-ever-caliber year is a legitimate contender, not a lottery ticket.
  const BUILD_OVR_GATE = 96
  const SEASON_GATE = 0.76
  let winP = 0
  if (ovr >= BUILD_OVR_GATE && caseStrength >= SEASON_GATE) {
    const t = (caseStrength - SEASON_GATE) / (1 - SEASON_GATE)
    winP = 0.45 + t * 0.50
  }
  // Every single attribute A+ or S (val >= 10) — a build that dedicated is
  // a guaranteed win, no roll needed, even in All-Time mode.
  if (minAttrVal >= 10) {
    const unanimous = seasonINTs >= 7 || seasonPickSixes >= 2
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }
  if (isAllTime) winP *= 0.75
  const userWins = Math.random() < winP

  if (userWins) {
    const unanimous = seasonINTs >= 7 || seasonPickSixes >= 2
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }

  const pool = isAllTime ? ALLTIME_DPOY_POOL : CLASSIC_DPOY_POOL
  const filteredPool = teamShort ? pool.filter(c => c.team !== teamShort) : pool
  const activePool = filteredPool.length ? filteredPool : pool
  const candidate = pickWeighted(activePool)
  const stats = genDPOYCandidateStats(candidate)
  const team = DB_TEAM_BY_SHORT[candidate.team]
  return {
    userWins: false,
    winner: { name: candidate.name, team: candidate.team, pos: candidate.pos, color: team?.color },
    winnerStats: stats,
    winnerStatLine: dpoyStatLine(candidate.statsAs ?? candidate.pos, stats),
    unanimous: false,
  }
}

// Knuth's algorithm — realistic discrete counts (mostly 0/1, occasional 2+)
// rather than rounding a continuous rate, which over-produces near-integer means.
function poissonSample(lambda) {
  if (lambda <= 0) return 0
  const L = Math.exp(-lambda)
  let k = 0, p = 1
  do { k++; p *= Math.random() } while (p > L)
  return k - 1
}

// Sacks: a few real chances a game, each one he wins or doesn't. Steadier than a
// Poisson draw with the same mean, so a top rusher gets home most weeks.
function rushSample(lambda, chances = 6) {
  if (lambda <= 0) return 0
  const p = Math.min(0.85, lambda / chances)
  let k = 0
  for (let i = 0; i < chances; i++) if (Math.random() < p) k++
  return k
}

export function runDBSimulation(build, team = null, isAllTime = false, script = null) {
  team = ratedTeam(team)   // (ratings that are numbers: see ratedTeam)
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const ovr = calcOVRDB(build) ?? 60

  // Anchor on the "size" chip's real position (same anchor the depth chart
  // and archetype naming use) so a build built around a real safety actually
  // produces safety-shaped stats, and vice versa.
  const subpos = build?.['size']?.subpos === 's' ? 's' : 'cb'

  function statVal(attr) { return build[attr]?.val ?? 5 }
  const spd = statVal('speed'), sz = statVal('size'), flu = statVal('fluidity')
  const prs = statVal('press'), hnd = statVal('hands')
  const ziq = statVal('zoneIQ'), man = statVal('manCoverage')
  const prk = statVal('playRecognition'), rus = statVal('runSupport')

  const spdN = spd / 11, szN = sz / 11, fluN = flu / 11, prsN = prs / 11, hndN = hnd / 11
  const ziqN = ziq / 11, manN = man / 11, prkN = prk / 11, rusN = rus / 11

  // Every attribute contributes to every stat, weighted to mirror how each
  // trait shows up in real NFL box scores — not just a 2-3-attribute blend.
  // INTs: ball skills + anticipation dominate (hands/zoneIQ/playRecognition),
  //   with coverage technique, recovery speed, and jam disruption as smaller
  //   factors (Woodson-'09/Bland-'23-caliber peaks around 9 picks).
  const intSkill = hndN * 0.30 + ziqN * 0.25 + prkN * 0.20 + manN * 0.12 + fluN * 0.08 + prsN * 0.03 + spdN * 0.02
  // PBUs: change-of-direction and man technique at the catch point lead,
  //   press disrupts timing, hands/zoneIQ finish and position the play
  //   (Surtain/Sauce-caliber seasons run 18-24 PBU).
  const pbuSkill = fluN * 0.28 + manN * 0.25 + prsN * 0.18 + hndN * 0.12 + ziqN * 0.10 + spdN * 0.05 + prkN * 0.02
  // Tackles: run-support instinct, size to finish, and range dominate, with
  //   play recognition/zone IQ speeding up the read (elite tackling safety
  //   runs 100-140/season, with the modern DB record — Budda Baker, 164
  //   combined tackles in 2024 — as the ceiling; a coverage corner tops out
  //   closer to 55-70). Size matters less than instinct and range — the
  //   5'10" Baker out-tackles 6'4" safeties — so run support and play
  //   recognition lead.
  const tklSkill = rusN * 0.36 + prkN * 0.18 + spdN * 0.16 + szN * 0.10 + ziqN * 0.09 + fluN * 0.05 + prsN * 0.03 + manN * 0.03
  // TFL: backfield splash plays need instinct + power to blow the play up
  //   before it develops, with speed and press as secondary factors.
  const tflSkill = rusN * 0.35 + szN * 0.25 + prkN * 0.25 + spdN * 0.10 + prsN * 0.05
  // Pick-six return chance: closing/return speed plus the recognition to see
  //   the running lane once the ball is caught. Real DBs take roughly 1 in 10
  //   interceptions to the house (league-wide ~6%; ball-hawk peaks 15-20%).
  const pick6Chance = Math.min(0.20, 0.02 + spdN * 0.08 + prkN * 0.06)

  // Per-game Poisson means, calibrated against real-world season totals:
  // avg starter ≈ 2 INT / 8–9 PBU · CB 50 tkl / S 65 tkl · elite ≈ 4–5 INT /
  // 14–18 PBU · elite S 95–110 tkl · max build ≈ 8 INT / 25 PBU / ~150 tkl
  // (true safety build, ceiling near Budda Baker's 2024 record of 164)
  //
  // Interceptions swing far more year to year than skill alone says: which QBs you see,
  // tipped balls, dropped picks, where the defense puts you. The league leader went
  // 8 (Reggie Nelson '15), 7 (Casey Hayward '16), 8 (Byard/Slay '17), 7 (Fuller/Howard/
  // Kazee '18), 6 (Gilmore/White/Harris '19), 10 (Xavien Howard '20), 11 (Trevon Diggs '21),
  // 6 (four tied '22), 9 (DaRon Bland '23), 9 (Kerby Joseph '24), 7 (Kevin Byard '25):
  // a new name nearly every year, and the leader often falls to 3-5 the next season
  // (Diggs 11 then 3, Howard 10 then 5, Byard 8 then 4). So each season gets one
  // "ball luck" factor on top of the per-game swings: lognormal with mean 1 (σ 0.32,
  // held to 0.45-1.5), which keeps a ball hawk's career average where his ratings put
  // it but widens a single year (an elite build: sd 2.3 -> ~2.7 over 500 seasons).
  const intForm = Math.max(0.45, Math.min(1.5, Math.exp(randN() * 2 * 0.32 - 0.32 * 0.32 / 2)))
  const intLambdaBase = 0.447 * Math.pow(intSkill, 2.2) * intForm
  // PBUs and tackles split by real position — corners see far more single-
  // coverage volume (Sauce Gardner's 20-PBU rookie year) so keep the higher
  // PBU ceiling and ONLY they get it; safeties get meaningfully fewer PBUs
  // but a much higher tackle ceiling from run support (career tackle rates:
  // CBs James Bradberry/Trevon Diggs ~45-50/season vs. safeties Kamren Curl
  // ~115+/season, Tashaun Gipson ~63/season) — a corner should never see
  // anything close to 120 tackles in a season, unlike a true safety build.
  const pbuLambdaBase = (subpos === 's' ? 1.0 : 1.49) * Math.pow(pbuSkill, 2)
  const tklLambdaBase = subpos === 's'
    ? 1.3 + 7.4 * Math.pow(tklSkill, 1.8)
    : 0.45 + 5.2 * Math.pow(tklSkill, 1.2)
  // Backfield plays: safeties in the box average ~2 TFL/season (elite 5-8),
  // corners ~1 (3+ is a slot/nickel outlier).
  const tflLambdaBase = (subpos === 's' ? 0.45 : 0.20) * Math.pow(tflSkill, 2)

  // Forced fumbles: strip technique comes from tackling instinct and ball
  // skills, with power and closing speed behind it. A starting DB averages
  // ~0.7/season (safeties a bit more — they tackle more), elite strippers
  // 2-3, and the sim's ceiling for a maxed build sits around 3-4.
  const ffSkill = rusN * 0.30 + hndN * 0.20 + prkN * 0.15 + szN * 0.15 + spdN * 0.10 + prsN * 0.10
  const ffLambdaBase = (subpos === 's' ? 0.205 : 0.155) * Math.pow(ffSkill, 2.5)

  // Season-long role/scheme luck: a corner moved into the slot, or a safety
  // asked to play more box, sees more tackles all year regardless of rating.
  // Applied once per season so counts swing like real year-to-year totals.
  const tklRole = Math.max(0.75, Math.min(1.30, 1 + randN() * 0.20))
  const pbuRole = Math.max(0.72, Math.min(1.35, 1 + randN() * 0.24))

  const teamOffN = team ? (team.off - 5) / 5 : 0
  const teamDefN = team ? (team.def - 5) / 5 : 0
  const ovrN = (ovr - 78) / 20
  const teamDefBoost = teamDefN + ovrN * 0.12
  const playerTeamAvg = ((team?.off ?? 5.5) + (team?.def ?? 5.5)) / 2

  let wins = 0, losses = 0
  let seasonINTs = 0, seasonPBUs = 0, seasonTackles = 0, seasonTFL = 0, seasonPickSixes = 0, seasonFF = 0

  const schedule = script ? script.schedule : buildSchedule(team)
  const games = schedule.map(({ opponent, home }, i) => {
    const v = () => randN()
    const oppTeam = oppLookup[opponent]
    const oppOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
    const oppDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0

    const homeShort  = home ? (team?.short ?? '') : (oppTeam?.short ?? '')
    const badWeather = coldOpen(team, homeShort) && Math.random() < 0.15

    const gameMood    = Math.random()
    const isDud       = gameMood < 0.16
    const isBreakout  = gameMood > 0.82
    const boost       = isDud ? (0.35 + Math.random() * 0.25) : isBreakout ? (1.45 + Math.random() * 0.55) : 1.0
    const oppOffBoost = 1 + oppOffN * 0.35
    const oppDefResist = 1 - oppDefN * 0.12

    const gameInt = poissonSample(Math.max(0, intLambdaBase * boost * oppOffBoost))
    const gamePbu = poissonSample(Math.max(0, pbuLambdaBase * pbuRole * boost * oppOffBoost * oppDefResist))
    const gameTkl = Math.max(1, poissonSample(tklLambdaBase * tklRole * (1 + oppOffN * 0.06) * (badWeather ? 0.94 : 1.0)))
    const gameTfl = poissonSample(Math.max(0, tflLambdaBase * tklRole * boost))
    const gameFF  = poissonSample(Math.max(0, ffLambdaBase * boost))
    let gamePick6 = 0
    for (let k = 0; k < gameInt; k++) if (Math.random() < pick6Chance) gamePick6++

    seasonINTs      += gameInt
    seasonPBUs      += gamePbu
    seasonTackles   += gameTkl
    seasonTFL       += gameTfl
    seasonFF        += gameFF
    seasonPickSixes += gamePick6

    // Team result — mostly driven by team quality, nudged by this DB's own big plays
    const perfBonus = (gameInt >= 2 ? 0.05 : gameInt === 1 ? 0.02 : 0) + (gamePbu >= 3 ? 0.02 : 0)
    const winP = Math.min(0.88, Math.max(0.14,
      0.50 + teamOffN * 0.20 + teamDefBoost * 0.24 + (home ? 0.045 : -0.02) + perfBonus + v() * 0.09 - oppOffN * 0.10 - oppDefN * 0.04 - (isAllTime ? AT_DIFFICULTY.db.reg : 0)
    ))
    const won = script ? script.games[i].won : Math.random() < winP
    won ? wins++ : losses++

    const teamTDs = Math.max(0, Math.round(1.5 + teamOffN * 1.1 + v() * 0.9))
    const teamFGs = Math.max(0, Math.round(1.5 - teamTDs * 0.3 + Math.random() * 1.5))
    let mySc = Math.max(3, teamTDs * 7 + teamFGs * 3)
    const oppTDs = Math.max(0, Math.floor(1.2 + Math.random() * 3 + oppOffN * 0.9 - teamDefBoost * 0.6))
    const oppFGs = Math.max(0, Math.round(1 - oppTDs * 0.3 + Math.random()))
    let oppSc = Math.max(0, oppTDs * 7 + oppFGs * 3)
    if (gamePick6 > 0) mySc += gamePick6 * 7
    if (won  && mySc  <= oppSc) mySc  = oppSc + 1 + Math.ceil(Math.random() * 4)
    if (!won && oppSc <= mySc)  oppSc = mySc  + 1 + Math.ceil(Math.random() * 4)
    mySc  = snapNFL(mySc)
    oppSc = snapNFL(oppSc)
    if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }
    if (script) { mySc = script.games[i].mySc; oppSc = script.games[i].oppSc }

    return {
      wk: i + 1, opponent, home, mySc, oppSc, won,
      ints: gameInt, pbus: gamePbu, tackles: gameTkl, tfl: gameTfl, ff: gameFF, pickSixes: gamePick6,
    }
  })

  const bestGame = [...games].sort((a, b) => {
    const score = g => g.ints * 5 + g.pickSixes * 6 + g.pbus * 1.5 + g.tackles * 0.3 + g.tfl * 1.2 + g.ff * 3
    return score(b) - score(a)
  })[0]

  // ── Playoffs ──────────────────────────────────────────────────────────────
  const playoffs = script ? script.playoffs : wins >= 10
    || (wins === 9 && Math.random() < 0.50)
    || (wins === 8 && Math.random() < 0.06)
  const playoffRounds = []
  let sbResult = null
  let hasBye = false

  if (playoffs) {
    const conf = team?.conf ?? 'AFC'
    const activePlayoffPools = isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS
    const activeSbPools      = isAllTime ? ALLTIME_SB_POOLS      : SB_POOLS
    const confPool = activePlayoffPools[conf].filter(n => n !== team?.name)
    const sbPool   = activeSbPools[conf].filter(n => n !== team?.name)
    const usedOpponents = new Set()
    const pick = pool => {
      const avail = pool.filter(n => !usedOpponents.has(n))
      const chosen = (avail.length > 0 ? avail : pool)[Math.floor(Math.random() * (avail.length || pool.length))]
      usedOpponents.add(chosen)
      return chosen
    }

    hasBye = script ? script.hasBye : wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false
    const bracket = hasBye
      ? [
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
      : [
          { round: 'Wild Card',               pool: confPool },
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
    const winsNeeded = hasBye ? 3 : 4
    const seed = hasBye && wins >= 14 ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5

    const pgHomeProb = round => {
      if (round === 'Super Bowl') return 0
      if (seed === 1) return 1.0
      if (round === 'Wild Card') return seed <= 4 ? 1.0 : 0.0
      if (round === 'Divisional Round') return seed === 2 ? 0.80 : seed === 3 ? 0.10 : 0.06
      if (round === 'Conference Championship') return seed === 2 ? 0.60 : seed === 3 ? 0.20 : 0.10
      return 0
    }

    let pwins = 0, eliminated = null
    for (const { round, pool } of bracket) {
      const sr = script?.rounds[playoffRounds.length]   // Squad Builder: the round as the squad played it
      const opponent  = sr ? sr.opponent : pick(pool)
      const pgHome    = sr ? sr.home : Math.random() < pgHomeProb(round)
      const homeShort = pgHome ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather   = sr ? sr.weather : playoffWeather(homeShort, round === 'Super Bowl')

      const oppTeam    = oppLookup[opponent]
      const oppTeamAvg = ((oppTeam?.off ?? 5.5) + (oppTeam?.def ?? 5.5)) / 2
      const teamN      = (playerTeamAvg - oppTeamAvg) / 9
      const pgOvrPenalty = ovr < 82 ? (82 - ovr) * 0.007 : 0

      const pgWinP = Math.min(0.78, Math.max(0.15,
        0.42 + ovrN * 0.20 + teamN * 0.46 - pgOvrPenalty + recordEdge(wins) + (pgHome ? 0.04 : 0) - (isAllTime ? AT_DIFFICULTY.db.po : 0)
      ))
      const won = sr ? sr.won : Math.random() < pgWinP

      const wMult = weather === 'snow' ? 0.90 : weather === 'rain' ? 0.94 : 1.0
      const pgInt = poissonSample(Math.max(0, intLambdaBase * 1.1 * wMult))
      const pgPbu = poissonSample(Math.max(0, pbuLambdaBase * pbuRole * wMult))
      const pgTkl = Math.max(1, poissonSample(tklLambdaBase * tklRole))
      const pgFF  = poissonSample(Math.max(0, ffLambdaBase))

      const oppTeamOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
      const oppTeamDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
      const pgTmTDs = Math.max(0, Math.round(1.4 + teamOffN * 1.0 + randN() * 0.8))
      const pgFGs   = Math.max(0, Math.round(1.2 - pgTmTDs * 0.3 + Math.random() * 1.2))
      const base    = Math.max(3, Math.round((pgTmTDs * 7 + pgFGs * 3) * wMult))
      const oppPTDs = Math.max(0, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8))
      const oppPFGs = Math.max(0, Math.round(1 - oppPTDs * 0.3 + Math.random()))
      const opp     = Math.max(7, Math.round((oppPTDs * 7 + oppPFGs * 3) * wMult))
      const pgCloseness = 1 - 2 * Math.abs(pgWinP - 0.5)
      let pgOT = Math.random() < pgCloseness * 0.22
      let finalMy, finalOpp
      if (pgOT) {
        const baseTDs2 = Math.max(pgTmTDs, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8), 1)
        const tiedSc = snapNFL(Math.max(10, baseTDs2 * 7 + Math.floor(Math.random() * 3) * 3))
        const otPts  = Math.random() < 0.27 ? 7 : 3
        finalMy  = won ? tiedSc + otPts : tiedSc
        finalOpp = won ? tiedSc : tiedSc + otPts
      } else {
        const margin = Math.ceil(Math.random() * 7)
        finalMy  = snapNFL(won ? Math.max(base, opp + margin) : Math.min(base, opp - margin))
        finalOpp = snapNFL(won ? opp : Math.max(opp, base + margin))
        // (rounding to real football scores can land both sides on the same number: level after four quarters, it goes to overtime)
        if (finalMy === finalOpp) { pgOT = true; if (won) finalMy += 3; else finalOpp += 3 }
      }

      seasonINTs    += pgInt
      seasonPBUs    += pgPbu
      seasonTackles += pgTkl
      seasonFF      += pgFF

      playoffRounds.push({
        round, opponent, home: pgHome, weather, mySc: sr ? sr.mySc : finalMy, oppSc: sr ? sr.oppSc : finalOpp, won, overtime: sr ? sr.overtime : pgOT,
        ints: pgInt, pbus: pgPbu, tackles: pgTkl, ff: pgFF,
      })
      if (won) pwins++
      else { eliminated = round; break }
    }

    if (pwins === winsNeeded) {
      const sbGame = playoffRounds[playoffRounds.length - 1]
      sbResult = { won: true, ints: sbGame.ints, pbus: sbGame.pbus, tackles: sbGame.tackles, ff: sbGame.ff }
    } else {
      sbResult = { won: false, round: eliminated, pwins }
    }
  }

  const minAttrVal = Math.min(spd, sz, flu, prs, hnd, ziq, man, prk, rus)

  if (!script) boardTDs(games, playoffRounds)
  return {
    team, ovr, wins, losses,
    games,
    seasonINTs, seasonPBUs, seasonTackles, seasonTFL, seasonFF, seasonPickSixes,
    bestGame, minAttrVal,
    playoffs, playoffRounds, sbResult, hasBye: playoffs && hasBye,
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── DL SIMULATION ─────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

// What a season really looks like, 17 games (official counts: a QB hit includes
// the sack, a TFL includes most sacks, tackles include both):
//   EDGE  average starter  6-8 sacks · 35-50 tkl · 8-11 TFL · 12-18 QB hits · 1-2 FF
//         elite            13-17 sacks · 50-65 tkl · 15-22 TFL · 25-35 QB hits · 3-5 FF
//         the record       Myles Garrett 2025: 23 sacks, 33 TFL, 60 tkl, 3 FF
//                          T.J. Watt 2021: 22.5 sacks, 39 QB hits, 64 tkl, 5 FF, 3 FR
//                          (Strahan 2001 also 22.5, the record until Garrett)
//         20+ sacks        14 official seasons since 1982 (when sacks went official),
//                          about one every 3 years, 13 men. Only J.J. Watt did it twice.
//         Will Anderson 2024: 11 sacks, 16 TFL, 19 QB hits (14 games)
//   DT    average starter  2-4 sacks · 30-40 tkl · 5-8 TFL · 8-12 QB hits
//                          Kenny Clark 2021: 4 sacks, 6 TFL, 13 QB hits
//                          Devonte Wyatt 2024: 5 sacks, 9 TFL, 9 QB hits (14 games)
//                          Grady Jarrett 2022: 6 sacks, 12 TFL, 17 QB hits, 61 tkl
//         elite            8-12 sacks · 50-60 tkl · 12-18 TFL
//         the ceiling      Aaron Donald 2018: 20.5 sacks, 25 TFL, 41 QB hits, 59 tkl,
//                          4 FF, 2 FR (the DT record, and near impossible to repeat)
//   Both  0.5-1 fumble recovery a year, 1-6 batted passes (J.J. Watt, 6'5", took
//         that to double digits), a safety once in a long while.

export const DL_ATTR_WEIGHT = {
  'getOff':          0.16,
  'bend':            0.13,
  'blockShed':       0.13,
  'powerMoves':      0.12,
  'finesseMoves':    0.12,
  'strength':        0.10,
  'playRecognition': 0.11,
  'speed':           0.07,
  'size':            0.06,
}

export function calcOVRDL(build, types = DL_TYPES, exact = false) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return null

  const totalW = filled.reduce((s, t) => s + (DL_ATTR_WEIGHT[t] ?? 0.05), 0)
  const avg    = filled.reduce((s, t) => s + build[t].val * (DL_ATTR_WEIGHT[t] ?? 0.05) / totalW, 0)
  const vals   = filled.map(t => build[t].val)
  const base   = 60 + 2.1 * avg + 0.21 * avg * avg

  let bonus = 0
  if (filled.length === types.length) {
    const minVal = Math.min(...vals)
    // (no bonus for a balanced build: raising a rating must never lower the OVR)
    if (minVal >= 9) bonus += 2.0
    else if (minVal >= 8) bonus += 0.5
  }

  // (exact: the same number before it's rounded to a whole OVR; the Daily Challenge board breaks ties by it to one decimal)
  return Math.min(99, Math.max(0, exact ? base + bonus : Math.round(base + bonus)))
}

// A build's spot on the line comes from its Size chip, the same chip that
// sets its height and weight, so the name, the depth chart and the stats agree.
export function dlBuildSpot(build) {
  return build?.size?.subpos === 'dt' ? 'dt' : 'edge'
}

export function getArchetypeDL(ovr, build, types = DL_TYPES) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g   = k => build[k]?.val ?? 0
  const get = g('getOff'), spd = g('speed'), pwr = g('powerMoves'), fin = g('finesseMoves')
  const str = g('strength'), rec = g('playRecognition'), bnd = g('bend'), shd = g('blockShed')

  // Anchored on the Size chip's spot, so the name always agrees with the
  // depth chart: a build around a real tackle reads as a tackle.
  if (dlBuildSpot(build) === 'dt') {
    // How he plays inside: shoots the gap, walks the guard back, eats the double
    // team over the center (315 pounds and stronger than he is quick), or
    // reads and sheds against the run.
    const isDisruptor = get >= 7 && (get + fin) / 2 >= (pwr + str) / 2 - 0.5
    const lbs         = build.size?.weight
    const isNose      = str >= pwr && (lbs ? lbs >= 315 : get <= 6 && fin <= 5)
    const isRun       = shd >= pwr && rec >= get
    const name = (disruptor, nose, run, push) => isDisruptor ? disruptor : isNose ? nose : isRun ? run : push
    if (ovr >= 95) return name('Generational Interior Disruptor', 'Immovable Nose Tackle', 'Immovable Run Stuffer', 'Interior Wrecking Ball')
    if (ovr >= 84) return name('Interior Disruptor', 'Nose Tackle', 'Run Stuffer', 'Pocket Pusher')
    if (ovr >= 76) return name('Gap Shooter', 'Nose Tackle', 'Run Stuffer', 'Pocket Pusher')
    if (ovr >= 68) return name('Sub-Package Tackle', 'Two-Down Nose Tackle', 'Two-Down Tackle', 'Rotational Tackle')
    if (ovr >= 60) return 'Backup Tackle'
    return 'Practice Squad Tackle'
  }

  // How he wins off the edge: the arc, the bull rush, his hands, or setting the
  // edge against the run. Close to even across all of them is a complete edge.
  const styles = [
    { k: 'speed',   v: (get + spd + bnd) / 3 },
    { k: 'power',   v: (pwr + str) / 2 - 0.25 },
    { k: 'finesse', v: (fin + get + bnd) / 3 + 0.25 },
    { k: 'run',     v: (shd + rec + str) / 3 - 0.25 },
  ].sort((a, b) => b.v - a.v)
  const style = styles[0].v - styles[3].v <= 0.75 ? 'complete' : styles[0].k
  const name = (speed, power, finesse, run, complete) => ({ speed, power, finesse, run, complete })[style]
  if (ovr >= 95) return name('Unblockable Speed Rusher', 'Unblockable Power End', 'Master Finesse Rusher', 'Two-Way End', 'Generational Pass Rusher')
  if (ovr >= 84) return name('Speed Rusher', 'Power End', 'Finesse Rusher', 'Run-Stuffing End', 'Complete Edge')
  if (ovr >= 76) return name('Speed Rusher', 'Power End', 'Finesse Rusher', 'Edge Setter', 'Starting Edge')
  if (ovr >= 68) return name('Pass Rush Specialist', 'Two-Down End', 'Pass Rush Specialist', 'Two-Down End', 'Rotational Edge')
  if (ovr >= 60) return 'Backup Edge'
  return 'Practice Squad Edge'
}

// ── Defensive Player of the Year ─────────────────────────────────────────────
// Unlike a DB's rare feat, this really is the DL's award to win. Since 2012 it has
// gone to J.J. Watt 3 times (20.5, 20.5, 17.5 sacks), Aaron Donald 3 (11, 20.5, 13.5),
// T.J. Watt (22.5), Nick Bosa (18.5), Myles Garrett twice (14, 23) and Khalil Mack (11).
// A DT is judged on his own scale: 13.5 sacks from inside won it, and Donald's
// 20.5 is the DT record, so his sack case fills sooner than an EDGE's.
export function calcDLDpoyResult(result, isAllTime = false, teamShort = null) {
  const {
    ovr = 60, seasonSacks = 0, seasonTFL = 0, seasonQBHits = 0, seasonFF = 0, seasonTackles = 0,
    minAttrVal = 0, spot = 'EDGE', buildNames = [],
  } = result
  const isDT = spot === 'DT'

  const sackCase = Math.min(1, seasonSacks / (isDT ? 16 : 21))
  const tflCase  = Math.min(1, seasonTFL / (isDT ? 21 : 25))
  const hitCase  = Math.min(1, seasonQBHits / (isDT ? 34 : 39))
  const ffCase   = Math.min(1, seasonFF / 5)
  const tklCase  = Math.min(1, seasonTackles / 70)
  const ovrCase  = Math.max(0, Math.min(1, (ovr - 90) / 9))

  const caseStrength = sackCase * 0.52 + tflCase * 0.13 + hitCase * 0.11 + ffCase * 0.08 + tklCase * 0.04 + ovrCase * 0.12

  // Two hard gates, not a curve, as with a DB: below either there's no roll at
  // all. (1) The build itself must be elite, and (2) the season must be a
  // historic one. Clear both and he's a real contender.
  const BUILD_OVR_GATE = 94
  const SEASON_GATE = 0.78
  let winP = 0
  if (ovr >= BUILD_OVR_GATE && caseStrength >= SEASON_GATE) {
    const t = (caseStrength - SEASON_GATE) / (1 - SEASON_GATE)
    winP = 0.40 + t * 0.55
  }
  const unanimous = seasonSacks >= 20
  // Every single attribute A+ or S: a build that dedicated wins it on any
  // strong season. (Not on any season at all: 8 sacks never takes this award.)
  if (minAttrVal >= 10 && seasonSacks >= (isDT ? 10 : 14)) {
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }
  if (isAllTime) winP *= 0.75
  const userWins = Math.random() < winP

  if (userWins) {
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }

  // The real rivals, less anyone on the build's own team and anyone whose chips
  // the build is made of: a build of Myles Garrett doesn't lose to Myles Garrett.
  const pool = isAllTime ? ALLTIME_DPOY_POOL : CLASSIC_DPOY_POOL
  const filteredPool = pool.filter(c => c.team !== teamShort && !buildNames.includes(c.name))
  const activePool = filteredPool.length ? filteredPool : pool
  const candidate = pickWeighted(activePool)
  const stats = genDPOYCandidateStats(candidate)
  // He won the vote, so if he's a pass rusher he out-sacked the build
  if (stats.tfl != null && stats.sacks < seasonSacks) {
    stats.sacks = seasonSacks + Math.round(Math.random() * 2)
    stats.tfl = Math.max(stats.tfl, Math.round(stats.sacks * 1.15))
  }
  const team = DB_TEAM_BY_SHORT[candidate.team]
  return {
    userWins: false,
    winner: { name: candidate.name, team: candidate.team, pos: candidate.pos, color: team?.color },
    winnerStats: stats,
    winnerStatLine: dpoyStatLine(candidate.statsAs ?? candidate.pos, stats),
    unanimous: false,
  }
}

export function runDLSimulation(build, team = null, isAllTime = false, script = null) {
  team = ratedTeam(team)   // (ratings that are numbers: see ratedTeam)
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const ovr = calcOVRDL(build) ?? 60

  // Anchor on the Size chip's real spot (same anchor the depth chart and the
  // archetype name use), so a build around a real tackle plays a tackle's season.
  const isEdge = dlBuildSpot(build) === 'edge'

  function statVal(attr) { return build[attr]?.val ?? 5 }
  const get = statVal('getOff'), spd = statVal('speed'), pwr = statVal('powerMoves'), fin = statVal('finesseMoves')
  const str = statVal('strength'), rec = statVal('playRecognition'), bnd = statVal('bend'), shd = statVal('blockShed')
  const szN = statVal('size') / 11

  const getN = get / 11, spdN = spd / 11, pwrN = pwr / 11, finN = fin / 11
  const strN = str / 11, recN = rec / 11, bndN = bnd / 11, shdN = shd / 11

  // Every attribute contributes to every stat, weighted to mirror how each trait
  // shows up in real box scores, and EDGE and DT are different jobs.
  // Pass rush, EDGE: he wins on the arc. Get-off beats the tackle to the spot and
  //   bend turns the corner at the top (Garrett, Von Miller); the hands and the
  //   speed finish it. Power is the counter (the long arm), strength barely matters.
  // Pass rush, DT: no arc inside and two blockers a step away, so the bull rush and
  //   first step lead (Donald), with hands and raw strength to split and collapse
  //   the pocket. Straight-line speed and bend barely show up in a phone booth.
  const rushSkill = isEdge
    ? getN * 0.26 + bndN * 0.22 + finN * 0.18 + pwrN * 0.12 + spdN * 0.12 + shdN * 0.05 + recN * 0.03 + strN * 0.02
    : pwrN * 0.26 + getN * 0.24 + finN * 0.14 + strN * 0.10 + szN * 0.04 + shdN * 0.10 + bndN * 0.06 + recN * 0.04 + spdN * 0.02
  // Tackles: getting off blocks and reading the run come first at both spots.
  //   An EDGE adds range and pursuit from the back side; a DT adds the strength
  //   to hold his gap and eat the double team (Dexter Lawrence, Vita Vea).
  const tklSkill = isEdge
    ? shdN * 0.28 + recN * 0.22 + spdN * 0.18 + strN * 0.10 + szN * 0.04 + getN * 0.08 + bndN * 0.04 + pwrN * 0.04 + finN * 0.02
    : shdN * 0.30 + strN * 0.18 + szN * 0.08 + recN * 0.22 + getN * 0.08 + pwrN * 0.08 + spdN * 0.04 + bndN * 0.01 + finN * 0.01
  // TFL against the run: penetration. Get-off gets him in the gap, the read tells
  //   him which one, the shed gets him through it.
  const tflSkill = getN * 0.28 + shdN * 0.24 + recN * 0.18 + pwrN * 0.10 + strN * 0.05 + szN * 0.03 + finN * 0.05 + spdN * 0.04 + bndN * 0.03
  // Strips: the chop and the rip from behind on a QB who never saw him coming,
  //   so hands, burst and closing speed. Sack strip rate runs about 1 in 7.
  const ffSkill = finN * 0.25 + getN * 0.20 + spdN * 0.20 + shdN * 0.15 + bndN * 0.08 + recN * 0.05 + pwrN * 0.05 + strN * 0.02
  // Fumble recoveries: awareness and hustle to the loose ball.
  const frSkill = recN * 0.45 + spdN * 0.20 + getN * 0.15 + shdN * 0.10 + bndN * 0.04 + strN * 0.03 + pwrN * 0.02 + finN * 0.01
  // Batted passes: reading the quick throw and getting the hands up when the rush
  //   stalls. Mostly a tall man's stat (Calais Campbell, J.J. Watt), see below.
  const pbuSkill = recN * 0.36 + shdN * 0.16 + getN * 0.14 + strN * 0.10 + pwrN * 0.08 + finN * 0.06 + bndN * 0.05 + spdN * 0.05
  // Height comes from the Size chip's player, +6%/inch off 6'4"
  const heightEdge = Math.max(0.85, Math.min(1.30, 1 + ((build?.size?.height ?? 76) - 76) * 0.06))

  // Double-team reality: the better he rushes the more help he draws, so the top
  // end flattens. An EDGE sees chips from backs and tight ends; a DT sees a real
  // second lineman (Donald saw double teams all through his 2018).
  // It costs him sacks more than it costs him hits on the QB.
  // (the edge's share is small: the heat on a big year below does most of that job)
  const chip = (isEdge ? 0.05 : 0.26) * Math.max(0, rushSkill - 0.55) / 0.45

  // Per-game Poisson means, calibrated to the benchmarks at the top of this section.
  const sackLambdaBase = 0.02 + (isEdge ? 1.04 * Math.pow(rushSkill, 1.72) : 0.855 * Math.pow(rushSkill, 2.7)) * (1 - chip)
  // Hits that aren't sacks. The official count includes the sacks, so the line runs
  // about two hits to a sack on the edge and about three inside (Clark 13 on 4),
  // where he gets there a beat late more often.
  const hitLambdaBase  = (isEdge ? 0.85 : 0.95) * Math.pow(rushSkill, 1.4) * (1 - chip * 0.5)
  // TFL that aren't sacks, on run plays. A TFL includes most sacks, added per game below.
  const tflLambdaBase  = (isEdge ? 0.40 : 0.45) * Math.pow(tflSkill, 1.3)
  // Every other tackle. Tackles include the sacks and run TFL, added per game below.
  const tklLambdaBase  = isEdge
    ? 0.75 + 1.75 * Math.pow(tklSkill, 1.2)
    : 0.80 + 1.50 * Math.pow(tklSkill, 1.2)
  // Strips: a chance on each sack, plus the odd punch-out on a ball carrier.
  const stripChance    = Math.min(0.24, 0.07 + ffSkill * 0.12)
  const ffLambdaBase   = (isEdge ? 0.055 : 0.035) * Math.pow(ffSkill, 1.2)
  const frLambdaBase   = 0.015 + 0.045 * Math.pow(frSkill, 1.2)
  const pbuLambdaBase  = (isEdge ? 0.30 : 0.33) * Math.pow(pbuSkill, 1.1) * heightEdge

  // Season-long role/scheme luck, applied once so counts swing like real
  // year-to-year totals. Rush: a wide-nine front, or a coach who sends him on
  // every third down, against a two-gap job. Tackles: how much the run comes at
  // him. Batted passes swing the most of all.
  // (a pass rusher's year swings less than a box score: an elite edge doesn't vanish for a season he plays all of)
  const rushRole = Math.max(0.84, Math.min(1.18, 1 + randN() * 0.14))
  const tklRole  = Math.max(0.75, Math.min(1.30, 1 + randN() * 0.20))
  const pbuRole  = Math.max(0.55, Math.min(1.60, 1 + randN() * 0.40))

  const teamOffN = team ? (team.off - 5) / 5 : 0
  const teamDefN = team ? (team.def - 5) / 5 : 0
  const ovrN = (ovr - 78) / 20
  const teamDefBoost = teamDefN + ovrN * 0.12
  const playerTeamAvg = ((team?.off ?? 5.5) + (team?.def ?? 5.5)) / 2
  // How steady he is week to week: 0 for a starter, 1 for a 96+ (an elite rusher gets home most weeks)
  const steady = Math.max(0, Math.min(1, (ovr - 82) / 14))

  let wins = 0, losses = 0
  let seasonSacks = 0, seasonTFL = 0, seasonTackles = 0, seasonQBHits = 0
  let seasonFF = 0, seasonFR = 0, seasonPBUs = 0, seasonSafeties = 0

  // One game's line. A better offense means a better line and a QB who gets rid of
  // the ball; bad weather means fewer dropbacks and more runs at him.
  const playLine = (rushMult, runMult, tklMult) => {
    // An EDGE on a big year gets game planned: past 16 sacks, every one
    // after it draws more help, and past 20 a lot more. It only touches the top end (a 7-sack
    // year never gets near it), and it's why the record is so hard. A DT already sees a second lineman every snap.
    const heat = isEdge ? 1 / (1 + 0.15 * Math.max(0, seasonSacks - 16) + 0.25 * Math.max(0, seasonSacks - 20)) : 1
    const sacks = rushSample(Math.max(0, sackLambdaBase * rushRole * rushMult * heat))
    const hits  = sacks + poissonSample(Math.max(0, hitLambdaBase * rushRole * rushMult))
    const runTfl = poissonSample(Math.max(0, tflLambdaBase * tklRole * runMult))
    let tfl = runTfl
    let ff = poissonSample(Math.max(0, ffLambdaBase * runMult))
    for (let k = 0; k < sacks; k++) {
      if (Math.random() < 0.85) tfl++ // the rest are shared or at the line of scrimmage
      if (Math.random() < stripChance) ff++
    }
    const tackles = sacks + runTfl + poissonSample(Math.max(0, tklLambdaBase * tklRole * tklMult))
    const fr = poissonSample(frLambdaBase)
    const pbus = poissonSample(Math.max(0, pbuLambdaBase * pbuRole * rushMult))
    let safeties = 0
    for (let k = 0; k < tfl; k++) if (Math.random() < 0.005) safeties++ // about one a career
    return { sacks, tfl, tackles, qbHits: hits, ff, fr, pbus, safeties }
  }
  const addLine = l => {
    seasonSacks    += l.sacks
    seasonTFL      += l.tfl
    seasonTackles  += l.tackles
    seasonQBHits   += l.qbHits
    seasonFF       += l.ff
    seasonFR       += l.fr
    seasonPBUs     += l.pbus
    seasonSafeties += l.safeties
  }

  const schedule = script ? script.schedule : buildSchedule(team)
  const games = schedule.map(({ opponent, home }, i) => {
    const v = () => randN()
    const oppTeam = oppLookup[opponent]
    const oppOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
    const oppDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0

    const homeShort  = home ? (team?.short ?? '') : (oppTeam?.short ?? '')
    const badWeather = coldOpen(team, homeShort) && Math.random() < 0.15

    // A great rusher has fewer off days, and his off days are smaller ones
    const gameMood   = Math.random()
    const isDud      = gameMood < 0.16 * (1 - 0.7 * steady)
    const isBreakout = gameMood > 0.82
    const boost      = isDud ? (0.5 + 0.25 * steady + Math.random() * 0.25) : isBreakout ? (1.45 + Math.random() * 0.55) : 1.0
    const oppResist  = 1 - oppOffN * 0.16
    const playAhead  = 1 + teamOffN * 0.08 // a lead makes them throw into his rush

    const line = playLine(
      boost * oppResist * playAhead * (badWeather ? 0.90 : 1.0),
      boost * (badWeather ? 1.05 : 1.0),
      (1 + oppOffN * 0.06) * (badWeather ? 1.05 : 1.0),
    )
    addLine(line)

    // Team result: mostly team quality, nudged by this rusher's own big plays
    const perfBonus = (line.sacks >= 3 ? 0.05 : line.sacks === 2 ? 0.03 : line.sacks === 1 ? 0.01 : 0) + (line.ff >= 1 ? 0.02 : 0)
    const winP = Math.min(0.88, Math.max(0.14,
      0.50 + teamOffN * 0.20 + teamDefBoost * 0.24 + (home ? 0.045 : -0.02) + perfBonus + v() * 0.09 - oppOffN * 0.10 - oppDefN * 0.04 - (isAllTime ? AT_DIFFICULTY.dl.reg : 0)
    ))
    const won = script ? script.games[i].won : Math.random() < winP
    won ? wins++ : losses++

    const teamTDs = Math.max(0, Math.round(1.5 + teamOffN * 1.1 + v() * 0.9))
    const teamFGs = Math.max(0, Math.round(1.5 - teamTDs * 0.3 + Math.random() * 1.5))
    let mySc = Math.max(3, teamTDs * 7 + teamFGs * 3)
    const oppTDs = Math.max(0, Math.floor(1.2 + Math.random() * 3 + oppOffN * 0.9 - teamDefBoost * 0.6))
    const oppFGs = Math.max(0, Math.round(1 - oppTDs * 0.3 + Math.random()))
    let oppSc = Math.max(0, oppTDs * 7 + oppFGs * 3)
    if (line.safeties > 0) mySc += line.safeties * 2
    if (won  && mySc  <= oppSc) mySc  = oppSc + 1 + Math.ceil(Math.random() * 4)
    if (!won && oppSc <= mySc)  oppSc = mySc  + 1 + Math.ceil(Math.random() * 4)
    mySc  = snapNFL(mySc)
    oppSc = snapNFL(oppSc)
    if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }
    if (script) { mySc = script.games[i].mySc; oppSc = script.games[i].oppSc }

    return { wk: i + 1, opponent, home, mySc, oppSc, won, ...line }
  })

  const bestGame = [...games].sort((a, b) => {
    const score = g => g.sacks * 5 + g.safeties * 6 + g.ff * 3.5 + g.fr * 2.5 + g.tfl * 1.2 + g.qbHits * 0.8 + g.pbus * 1 + g.tackles * 0.3
    return score(b) - score(a)
  })[0]

  // ── Playoffs ──────────────────────────────────────────────────────────────
  const playoffs = script ? script.playoffs : wins >= 10
    || (wins === 9 && Math.random() < 0.50)
    || (wins === 8 && Math.random() < 0.06)
  const playoffRounds = []
  let sbResult = null
  let hasBye = false

  if (playoffs) {
    const conf = team?.conf ?? 'AFC'
    const activePlayoffPools = isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS
    const activeSbPools      = isAllTime ? ALLTIME_SB_POOLS      : SB_POOLS
    const confPool = activePlayoffPools[conf].filter(n => n !== team?.name)
    const sbPool   = activeSbPools[conf].filter(n => n !== team?.name)
    const usedOpponents = new Set()
    const pick = pool => {
      const avail = pool.filter(n => !usedOpponents.has(n))
      const chosen = (avail.length > 0 ? avail : pool)[Math.floor(Math.random() * (avail.length || pool.length))]
      usedOpponents.add(chosen)
      return chosen
    }

    hasBye = script ? script.hasBye : wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false
    const bracket = hasBye
      ? [
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
      : [
          { round: 'Wild Card',               pool: confPool },
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
    const winsNeeded = hasBye ? 3 : 4
    const seed = hasBye && wins >= 14 ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5

    const pgHomeProb = round => {
      if (round === 'Super Bowl') return 0
      if (seed === 1) return 1.0
      if (round === 'Wild Card') return seed <= 4 ? 1.0 : 0.0
      if (round === 'Divisional Round') return seed === 2 ? 0.80 : seed === 3 ? 0.10 : 0.06
      if (round === 'Conference Championship') return seed === 2 ? 0.60 : seed === 3 ? 0.20 : 0.10
      return 0
    }

    let pwins = 0, eliminated = null
    for (const { round, pool } of bracket) {
      const sr = script?.rounds[playoffRounds.length]   // Squad Builder: the round as the squad played it
      const opponent  = sr ? sr.opponent : pick(pool)
      const pgHome    = sr ? sr.home : Math.random() < pgHomeProb(round)
      const homeShort = pgHome ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather   = sr ? sr.weather : playoffWeather(homeShort, round === 'Super Bowl')

      const oppTeam    = oppLookup[opponent]
      const oppTeamAvg = ((oppTeam?.off ?? 5.5) + (oppTeam?.def ?? 5.5)) / 2
      const teamN      = (playerTeamAvg - oppTeamAvg) / 9
      const pgOvrPenalty = ovr < 82 ? (82 - ovr) * 0.007 : 0

      const pgWinP = Math.min(0.78, Math.max(0.15,
        0.42 + ovrN * 0.20 + teamN * 0.46 - pgOvrPenalty + recordEdge(wins) + (pgHome ? 0.04 : 0) - (isAllTime ? AT_DIFFICULTY.dl.po : 0)
      ))
      const won = sr ? sr.won : Math.random() < pgWinP

      const oppTeamOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
      const wMult = weather === 'snow' ? 0.90 : weather === 'rain' ? 0.94 : 1.0
      const line = playLine((1 - oppTeamOffN * 0.16) * wMult, 2 - wMult, 2 - wMult)
      addLine(line)

      const pgTmTDs = Math.max(0, Math.round(1.4 + teamOffN * 1.0 + randN() * 0.8))
      const pgFGs   = Math.max(0, Math.round(1.2 - pgTmTDs * 0.3 + Math.random() * 1.2))
      const base    = Math.max(3, Math.round((pgTmTDs * 7 + pgFGs * 3) * wMult))
      const oppPTDs = Math.max(0, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8))
      const oppPFGs = Math.max(0, Math.round(1 - oppPTDs * 0.3 + Math.random()))
      const opp     = Math.max(7, Math.round((oppPTDs * 7 + oppPFGs * 3) * wMult))
      const pgCloseness = 1 - 2 * Math.abs(pgWinP - 0.5)
      let pgOT = Math.random() < pgCloseness * 0.22
      let finalMy, finalOpp
      if (pgOT) {
        const baseTDs2 = Math.max(pgTmTDs, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8), 1)
        const tiedSc = snapNFL(Math.max(10, baseTDs2 * 7 + Math.floor(Math.random() * 3) * 3))
        const otPts  = Math.random() < 0.27 ? 7 : 3
        finalMy  = won ? tiedSc + otPts : tiedSc
        finalOpp = won ? tiedSc : tiedSc + otPts
      } else {
        const margin = Math.ceil(Math.random() * 7)
        finalMy  = snapNFL(won ? Math.max(base, opp + margin) : Math.min(base, opp - margin))
        finalOpp = snapNFL(won ? opp : Math.max(opp, base + margin))
        // (rounding to real football scores can land both sides on the same number: level after four quarters, it goes to overtime)
        if (finalMy === finalOpp) { pgOT = true; if (won) finalMy += 3; else finalOpp += 3 }
      }

      playoffRounds.push({
        round, opponent, home: pgHome, weather, mySc: sr ? sr.mySc : finalMy, oppSc: sr ? sr.oppSc : finalOpp, won, overtime: sr ? sr.overtime : pgOT,
        ...line,
      })
      if (won) pwins++
      else { eliminated = round; break }
    }

    if (pwins === winsNeeded) {
      const { sacks, tfl, tackles, qbHits, ff, fr, pbus, safeties } = playoffRounds[playoffRounds.length - 1]
      sbResult = { won: true, sacks, tfl, tackles, qbHits, ff, fr, pbus, safeties }
    } else {
      sbResult = { won: false, round: eliminated, pwins }
    }
  }

  const minAttrVal = Math.min(get, spd, pwr, fin, str, rec, bnd, shd)
  const buildNames = [...new Set(DL_TYPES.map(t => build[t]?.qbFull).filter(Boolean))]

  return {
    team, ovr, wins, losses,
    games,
    seasonSacks, seasonTFL, seasonTackles, seasonQBHits, seasonFF, seasonFR, seasonPBUs, seasonSafeties,
    spot: isEdge ? 'EDGE' : 'DT',
    bestGame, minAttrVal, buildNames,
    playoffs, playoffRounds, sbResult, hasBye: playoffs && hasBye,
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── LB SIMULATION ─────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

// What an off-ball linebacker's season looks like, 17 games (a TFL includes most
// sacks, a QB hit includes the sack, tackles include both):
//   average starter  90-110 tkl · 1-3 sacks · 0-1 INT · 3-5 PD · 5-8 TFL · 1 FF · 8-14 missed
//   elite            140-170 tkl · 3-6 sacks · 2-4 INT · 7-11 PD · 10-14 TFL · 2-4 FF · under 6 missed
//   Luke Kuechly 2013: 156 tkl, 2 sacks, 4 INT (DPOY) · Ray Lewis 2003: 161 tkl, 1.5 sacks, 6 INT (DPOY)
//   Brian Urlacher 2005: 121 tkl, 6 sacks (DPOY) · Derrick Brooks 2002: 117 tkl, 5 INT, 3 TD (DPOY)
//   Roquan Smith 2022: 169 tkl, 4.5 sacks, 3 INT · Fred Warner 2023: 132 tkl, 4 INT, 2.5 sacks

export const LB_ATTR_WEIGHT = {
  'range':           0.15,
  'tackling':        0.15,
  'playRecognition': 0.14,
  'zoneInstincts':   0.12,
  'blockShed':       0.11,
  'power':           0.09,
  'passRush':        0.08,
  'leadership':      0.08,
  'size':            0.08,
}

export function calcOVRLB(build, types = LB_TYPES, exact = false) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return null

  const totalW = filled.reduce((s, t) => s + (LB_ATTR_WEIGHT[t] ?? 0.05), 0)
  const avg    = filled.reduce((s, t) => s + build[t].val * (LB_ATTR_WEIGHT[t] ?? 0.05) / totalW, 0)
  const vals   = filled.map(t => build[t].val)
  const base   = 60 + 2.1 * avg + 0.21 * avg * avg

  let bonus = 0
  if (filled.length === types.length) {
    const minVal = Math.min(...vals)
    // (no bonus for a balanced build: raising a rating must never lower the OVR)
    if (minVal >= 9) bonus += 2.0
    else if (minVal >= 8) bonus += 0.5
  }

  // (exact: the same number before it's rounded to a whole OVR; the Daily Challenge board breaks ties by it to one decimal)
  return Math.min(99, Math.max(0, exact ? base + bonus : Math.round(base + bonus)))
}

// How a linebacker plays, from his build: 'cover' (drops and covers), 'thumper' (downhill, takes on guards),
// 'blitz' (gets after the quarterback), 'general' (runs the defense), or 'complete' (close to even across them).
// His archetype's name reads it, and so do his honors in a Career (lib/career.js lbImpact)
export function lbStyle(build) {
  const g = k => build?.[k]?.val ?? 0
  const styles = [
    { k: 'cover',   v: (g('zoneInstincts') + g('range')) / 2 },
    { k: 'thumper', v: (g('power') + g('blockShed') + g('tackling')) / 3 },
    { k: 'blitz',   v: g('passRush') - 0.5 },
    { k: 'general', v: (g('playRecognition') + g('leadership')) / 2 - 0.25 },
  ].sort((a, b) => b.v - a.v)
  return styles[0].v - styles[3].v <= 0.75 ? 'complete' : styles[0].k
}
export function getArchetypeLB(ovr, build, types = LB_TYPES) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g   = k => build[k]?.val ?? 0
  const rng = g('range'), pwr = g('power'), tkl = g('tackling'), shd = g('blockShed')
  const zon = g('zoneInstincts'), rsh = g('passRush'), rec = g('playRecognition'), ldr = g('leadership')

  // How he plays: drops and covers, comes downhill and takes on guards, gets
  // after the quarterback, or runs the defense from the middle. Close to even
  // across all of them is a complete linebacker.
  const style = lbStyle(build)
  const name = (cover, thumper, blitz, general, complete) => ({ cover, thumper, blitz, general, complete })[style]
  if (ovr >= 95) return name('Sideline-to-Sideline Eraser', 'Downhill Enforcer', 'Unblockable Blitzer', 'Defensive Quarterback', 'Generational Linebacker')
  if (ovr >= 84) return name('Coverage Linebacker', 'Thumper', 'Blitzing Linebacker', 'Field General', 'Pro Bowl Linebacker')
  // (named for how he plays, not for a spot: the depth chart gives him MIKE, WILL or SAM by where he ranks in the room)
  if (ovr >= 76) return name('Starting Cover Linebacker', 'Starting Run Stopper', 'Starting Blitzer', 'Starting Signal Caller', 'Starting Linebacker')
  if (ovr >= 68) return name('Sub-Package Linebacker', 'Two-Down Linebacker', 'Situational Blitzer', 'Two-Down Linebacker', 'Rotational Linebacker')
  if (ovr >= 60) return 'Backup Linebacker'
  return 'Practice Squad Linebacker'
}

// ── Defensive Player of the Year ─────────────────────────────────────────────
// Off-ball linebackers win it on a monster all-around year: Kuechly 2013 (156 tkl,
// 4 INT), Ray Lewis 2003 (161 tkl, 6 INT), Urlacher 2005, Brooks 2002. Rarer than
// a pass rusher's, so the gates sit high: the build elite and the season historic.
export function calcLBDpoyResult(result, isAllTime = false, teamShort = null) {
  const {
    ovr = 60, seasonTackles = 0, seasonINTs = 0, seasonSacks = 0, seasonPDs = 0, seasonFF = 0, seasonTFL = 0,
    seasonPickSixes = 0, minAttrVal = 0, buildNames = [],
  } = result

  const tklCase  = Math.min(1, seasonTackles / 165)
  const intCase  = Math.min(1, seasonINTs / 5)
  const sackCase = Math.min(1, seasonSacks / 8)
  const pdCase   = Math.min(1, seasonPDs / 13)
  const ffCase   = Math.min(1, seasonFF / 5)
  const tflCase  = Math.min(1, seasonTFL / 17)
  const ovrCase  = Math.max(0, Math.min(1, (ovr - 90) / 9))

  const caseStrength = tklCase * 0.30 + intCase * 0.18 + sackCase * 0.12 + pdCase * 0.07 + ffCase * 0.08 + tflCase * 0.10 + ovrCase * 0.15

  const BUILD_OVR_GATE = 94
  const SEASON_GATE = 0.72
  let winP = 0
  if (ovr >= BUILD_OVR_GATE && caseStrength >= SEASON_GATE) {
    const t = (caseStrength - SEASON_GATE) / (1 - SEASON_GATE)
    winP = 0.40 + t * 0.55
  }
  const unanimous = seasonTackles >= 165 && (seasonINTs >= 4 || seasonSacks >= 7 || seasonPickSixes >= 2)
  // Every single attribute A+ or S wins it on any strong season
  if (minAttrVal >= 10 && seasonTackles >= 140) {
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }
  if (isAllTime) winP *= 0.75
  if (Math.random() < winP) {
    return { userWins: true, winner: null, unanimous, winnerStats: null }
  }

  // The real rivals, less anyone on the build's own team and anyone the build is made of
  const pool = isAllTime ? ALLTIME_DPOY_POOL : CLASSIC_DPOY_POOL
  const filteredPool = pool.filter(c => c.team !== teamShort && !buildNames.includes(c.name))
  const activePool = filteredPool.length ? filteredPool : pool
  const candidate = pickWeighted(activePool)
  const stats = genDPOYCandidateStats(candidate)
  // A linebacker who beat him out made more tackles
  if ((candidate.statsAs ?? candidate.pos) === 'LB' && stats.tackles <= seasonTackles) stats.tackles = seasonTackles + 1 + Math.round(Math.random() * 6)
  const team = DB_TEAM_BY_SHORT[candidate.team]
  return {
    userWins: false,
    winner: { name: candidate.name, team: candidate.team, pos: candidate.pos, color: team?.color },
    winnerStats: stats,
    winnerStatLine: dpoyStatLine(candidate.statsAs ?? candidate.pos, stats),
    unanimous: false,
  }
}

export function runLBSimulation(build, team = null, isAllTime = false, script = null) {
  team = ratedTeam(team)   // (ratings that are numbers: see ratedTeam)
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const ovr = calcOVRLB(build) ?? 60

  function statVal(attr) { return build[attr]?.val ?? 5 }
  const rng = statVal('range'), sz = statVal('size'), pwr = statVal('power'), tkl = statVal('tackling')
  const shd = statVal('blockShed'), zon = statVal('zoneInstincts'), rsh = statVal('passRush')
  const rec = statVal('playRecognition'), ldr = statVal('leadership')
  const rngN = rng / 11, szN = sz / 11, pwrN = pwr / 11, tklN = tkl / 11, shdN = shd / 11
  const zonN = zon / 11, rshN = rsh / 11, recN = rec / 11, ldrN = ldr / 11

  // Every rating drives the stats it should:
  //   Range: tackles (sideline to sideline) and coverage reach. Tackling: tackles,
  //   and fewer missed. Zone Instincts: passes defended and picks. Pass Rush: sacks
  //   and hits. Block Shed and Power: TFL and run stops. Play Recognition: a bit of
  //   everything (he's there first). Leadership: a small lift to the whole defense.
  const recMult = 0.94 + recN * 0.12
  const tklSkill = rngN * 0.30 + tklN * 0.30 + recN * 0.14 + shdN * 0.12 + pwrN * 0.05 + szN * 0.05 + zonN * 0.04
  const rushSkill = rshN * 0.70 + pwrN * 0.10 + recN * 0.10 + rngN * 0.05 + shdN * 0.05   // (Pass Rush carries it: a coverage LB with a B rush gets 2-3, not 5)
  const tflSkill = shdN * 0.30 + pwrN * 0.22 + recN * 0.18 + rngN * 0.12 + tklN * 0.10 + szN * 0.08
  const covSkill = zonN * 0.48 + rngN * 0.26 + recN * 0.20 + szN * 0.03 + ldrN * 0.03
  const intSkill = zonN * 0.52 + recN * 0.26 + rngN * 0.16 + ldrN * 0.06
  const ffSkill  = tklN * 0.28 + pwrN * 0.30 + rshN * 0.14 + rngN * 0.14 + recN * 0.10 + szN * 0.04
  const frSkill  = recN * 0.45 + rngN * 0.30 + tklN * 0.10 + ldrN * 0.15

  // Per-game Poisson means, calibrated to the benchmarks at the top of this section.
  const tklLambdaBase  = (2.1 + 5.6 * Math.pow(tklSkill, 1.2)) * recMult
  const missLambdaBase = 0.08 + 1.6 * Math.pow(1 - tklN, 1.3) * (1.06 - recN * 0.12)
  const sackLambdaBase = (0.01 + 0.42 * Math.pow(rushSkill, 2.4)) * recMult
  const hitLambdaBase  = 0.45 * Math.pow(rushSkill, 1.6) * recMult
  const tflLambdaBase  = 0.55 * Math.pow(tflSkill, 1.4) * recMult
  const pdLambdaBase   = 0.38 * Math.pow(covSkill, 1.6) * recMult
  const intLambdaBase  = 0.21 * Math.pow(intSkill, 3.2) * recMult
  const ffLambdaBase   = (0.015 + 0.10 * Math.pow(ffSkill, 1.5)) * recMult
  const frLambdaBase   = 0.015 + 0.04 * Math.pow(frSkill, 1.2)
  const stripChance    = 0.08 + ffSkill * 0.08

  // Season-long role/scheme luck: how often he's sent, how much the run comes at
  // him, how often they throw at his zone.
  const tklRole  = Math.max(0.82, Math.min(1.18, 1 + randN() * 0.12))
  const rushRole = Math.max(0.60, Math.min(1.45, 1 + randN() * 0.30))
  const covRole  = Math.max(0.65, Math.min(1.40, 1 + randN() * 0.26))

  const teamOffN = team ? (team.off - 5) / 5 : 0
  const teamDefN = team ? (team.def - 5) / 5 : 0
  const ovrN = (ovr - 78) / 20
  const teamDefBoost = teamDefN + ovrN * 0.12 + (ldrN - 0.5) * 0.10
  const playerTeamAvg = ((team?.off ?? 5.5) + (team?.def ?? 5.5)) / 2

  let wins = 0, losses = 0
  let seasonTackles = 0, seasonTFL = 0, seasonSacks = 0, seasonQBHits = 0, seasonPDs = 0
  let seasonINTs = 0, seasonPickSixes = 0, seasonFF = 0, seasonFR = 0, seasonMissed = 0

  const playLine = (passMult, runMult) => {
    const sacks = poissonSample(Math.max(0, sackLambdaBase * rushRole * passMult))
    const qbHits = sacks + poissonSample(Math.max(0, hitLambdaBase * rushRole * passMult))
    const runTfl = poissonSample(Math.max(0, tflLambdaBase * tklRole * runMult))
    let tfl = runTfl
    let ff = poissonSample(Math.max(0, ffLambdaBase * runMult))
    for (let k = 0; k < sacks; k++) {
      if (Math.random() < 0.85) tfl++
      if (Math.random() < stripChance) ff++
    }
    const tackles = sacks + runTfl + poissonSample(Math.max(0, tklLambdaBase * tklRole * runMult))
    const ints = poissonSample(Math.max(0, intLambdaBase * covRole * passMult))
    const pds  = ints + poissonSample(Math.max(0, pdLambdaBase * covRole * passMult))
    let pickSixes = 0
    for (let k = 0; k < ints; k++) if (Math.random() < 0.08 + rngN * 0.05) pickSixes++
    const fr = poissonSample(frLambdaBase)
    const missed = poissonSample(Math.max(0, missLambdaBase * runMult))
    return { tackles, tfl, sacks, qbHits, pds, ints, pickSixes, ff, fr, missed }
  }
  const addLine = l => {
    seasonTackles   += l.tackles
    seasonTFL       += l.tfl
    seasonSacks     += l.sacks
    seasonQBHits    += l.qbHits
    seasonPDs       += l.pds
    seasonINTs      += l.ints
    seasonPickSixes += l.pickSixes
    seasonFF        += l.ff
    seasonFR        += l.fr
    seasonMissed    += l.missed
  }

  const schedule = script ? script.schedule : buildSchedule(team)
  const games = schedule.map(({ opponent, home }, i) => {
    const v = () => randN()
    const oppTeam = oppLookup[opponent]
    const oppOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
    const oppDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0

    const homeShort  = home ? (team?.short ?? '') : (oppTeam?.short ?? '')
    const badWeather = coldOpen(team, homeShort) && Math.random() < 0.15

    const gameMood   = Math.random()
    const isDud      = gameMood < 0.14
    const isBreakout = gameMood > 0.85
    const boost      = isDud ? (0.65 + Math.random() * 0.2) : isBreakout ? (1.3 + Math.random() * 0.4) : 1.0
    const playAhead  = 1 + teamOffN * 0.08 // a lead makes them throw

    const line = playLine(
      boost * playAhead * (1 - oppOffN * 0.08) * (badWeather ? 0.88 : 1.0),
      boost * (1 + oppOffN * 0.04) * (badWeather ? 1.06 : 1.0),
    )
    addLine(line)

    const perfBonus = (line.ints >= 1 ? 0.04 : 0) + (line.pickSixes ? 0.03 : 0) + (line.sacks >= 1 ? 0.015 : 0) + (line.ff >= 1 ? 0.02 : 0)
    const winP = Math.min(0.88, Math.max(0.14,
      0.50 + teamOffN * 0.20 + teamDefBoost * 0.24 + (home ? 0.045 : -0.02) + perfBonus + v() * 0.09 - oppOffN * 0.10 - oppDefN * 0.04 - (isAllTime ? AT_DIFFICULTY.lb.reg : 0)
    ))
    const won = script ? script.games[i].won : Math.random() < winP
    won ? wins++ : losses++

    const teamTDs = Math.max(0, Math.round(1.5 + teamOffN * 1.1 + v() * 0.9))
    const teamFGs = Math.max(0, Math.round(1.5 - teamTDs * 0.3 + Math.random() * 1.5))
    let mySc = Math.max(3, teamTDs * 7 + teamFGs * 3)
    const oppTDs = Math.max(0, Math.floor(1.2 + Math.random() * 3 + oppOffN * 0.9 - teamDefBoost * 0.6))
    const oppFGs = Math.max(0, Math.round(1 - oppTDs * 0.3 + Math.random()))
    let oppSc = Math.max(0, oppTDs * 7 + oppFGs * 3)
    if (line.pickSixes > 0) mySc += line.pickSixes * 7
    if (won  && mySc  <= oppSc) mySc  = oppSc + 1 + Math.ceil(Math.random() * 4)
    if (!won && oppSc <= mySc)  oppSc = mySc  + 1 + Math.ceil(Math.random() * 4)
    mySc  = snapNFL(mySc)
    oppSc = snapNFL(oppSc)
    if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }
    if (script) { mySc = script.games[i].mySc; oppSc = script.games[i].oppSc }

    return { wk: i + 1, opponent, home, mySc, oppSc, won, ...line }
  })

  const bestGame = [...games].sort((a, b) => {
    const score = g => g.pickSixes * 7 + g.ints * 4.5 + g.sacks * 3.5 + g.ff * 3 + g.fr * 2.5 + g.tfl * 1.4 + g.pds * 1 + g.qbHits * 0.6 + g.tackles * 0.45
    return score(b) - score(a)
  })[0]

  // ── Playoffs ──────────────────────────────────────────────────────────────
  const playoffs = script ? script.playoffs : wins >= 10
    || (wins === 9 && Math.random() < 0.50)
    || (wins === 8 && Math.random() < 0.06)
  const playoffRounds = []
  let sbResult = null
  let hasBye = false

  if (playoffs) {
    const conf = team?.conf ?? 'AFC'
    const activePlayoffPools = isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS
    const activeSbPools      = isAllTime ? ALLTIME_SB_POOLS      : SB_POOLS
    const confPool = activePlayoffPools[conf].filter(n => n !== team?.name)
    const sbPool   = activeSbPools[conf].filter(n => n !== team?.name)
    const usedOpponents = new Set()
    const pick = pool => {
      const avail = pool.filter(n => !usedOpponents.has(n))
      const chosen = (avail.length > 0 ? avail : pool)[Math.floor(Math.random() * (avail.length || pool.length))]
      usedOpponents.add(chosen)
      return chosen
    }

    hasBye = script ? script.hasBye : wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false
    const bracket = hasBye
      ? [
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
      : [
          { round: 'Wild Card',               pool: confPool },
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
    const winsNeeded = hasBye ? 3 : 4
    const seed = hasBye && wins >= 14 ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5

    const pgHomeProb = round => {
      if (round === 'Super Bowl') return 0
      if (seed === 1) return 1.0
      if (round === 'Wild Card') return seed <= 4 ? 1.0 : 0.0
      if (round === 'Divisional Round') return seed === 2 ? 0.80 : seed === 3 ? 0.10 : 0.06
      if (round === 'Conference Championship') return seed === 2 ? 0.60 : seed === 3 ? 0.20 : 0.10
      return 0
    }

    let pwins = 0, eliminated = null
    for (const { round, pool } of bracket) {
      const sr = script?.rounds[playoffRounds.length]   // Squad Builder: the round as the squad played it
      const opponent  = sr ? sr.opponent : pick(pool)
      const pgHome    = sr ? sr.home : Math.random() < pgHomeProb(round)
      const homeShort = pgHome ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather   = sr ? sr.weather : playoffWeather(homeShort, round === 'Super Bowl')

      const oppTeam    = oppLookup[opponent]
      const oppTeamAvg = ((oppTeam?.off ?? 5.5) + (oppTeam?.def ?? 5.5)) / 2
      const teamN      = (playerTeamAvg - oppTeamAvg) / 9
      const pgOvrPenalty = ovr < 82 ? (82 - ovr) * 0.007 : 0

      const pgWinP = Math.min(0.78, Math.max(0.15,
        0.42 + ovrN * 0.20 + teamN * 0.46 - pgOvrPenalty + recordEdge(wins) + (pgHome ? 0.04 : 0) - (isAllTime ? AT_DIFFICULTY.lb.po : 0)
      ))
      const won = sr ? sr.won : Math.random() < pgWinP

      const oppTeamOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
      const wMult = weather === 'snow' ? 0.90 : weather === 'rain' ? 0.94 : 1.0
      const line = playLine((1 - oppTeamOffN * 0.08) * wMult, 2 - wMult)
      addLine(line)

      const pgTmTDs = Math.max(0, Math.round(1.4 + teamOffN * 1.0 + randN() * 0.8))
      const pgFGs   = Math.max(0, Math.round(1.2 - pgTmTDs * 0.3 + Math.random() * 1.2))
      const base    = Math.max(3, Math.round((pgTmTDs * 7 + pgFGs * 3) * wMult))
      const oppPTDs = Math.max(0, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8))
      const oppPFGs = Math.max(0, Math.round(1 - oppPTDs * 0.3 + Math.random()))
      const opp     = Math.max(7, Math.round((oppPTDs * 7 + oppPFGs * 3) * wMult))
      const pgCloseness = 1 - 2 * Math.abs(pgWinP - 0.5)
      let pgOT = Math.random() < pgCloseness * 0.22
      let finalMy, finalOpp
      if (pgOT) {
        const baseTDs2 = Math.max(pgTmTDs, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8), 1)
        const tiedSc = snapNFL(Math.max(10, baseTDs2 * 7 + Math.floor(Math.random() * 3) * 3))
        const otPts  = Math.random() < 0.27 ? 7 : 3
        finalMy  = won ? tiedSc + otPts : tiedSc
        finalOpp = won ? tiedSc : tiedSc + otPts
      } else {
        const margin = Math.ceil(Math.random() * 7)
        finalMy  = snapNFL(won ? Math.max(base, opp + margin) : Math.min(base, opp - margin))
        finalOpp = snapNFL(won ? opp : Math.max(opp, base + margin))
        // (rounding to real football scores can land both sides on the same number: level after four quarters, it goes to overtime)
        if (finalMy === finalOpp) { pgOT = true; if (won) finalMy += 3; else finalOpp += 3 }
      }

      playoffRounds.push({
        round, opponent, home: pgHome, weather, mySc: sr ? sr.mySc : finalMy, oppSc: sr ? sr.oppSc : finalOpp, won, overtime: sr ? sr.overtime : pgOT,
        ...line,
      })
      if (won) pwins++
      else { eliminated = round; break }
    }

    if (pwins === winsNeeded) {
      const { tackles, tfl, sacks, qbHits, pds, ints, pickSixes, ff, fr, missed } = playoffRounds[playoffRounds.length - 1]
      sbResult = { won: true, tackles, tfl, sacks, qbHits, pds, ints, pickSixes, ff, fr, missed }
    } else {
      sbResult = { won: false, round: eliminated, pwins }
    }
  }

  const minAttrVal = Math.min(rng, sz, pwr, tkl, shd, zon, rsh, rec, ldr)
  const buildNames = [...new Set(LB_TYPES.map(t => build[t]?.qbFull).filter(Boolean))]

  if (!script) boardTDs(games, playoffRounds)
  return {
    team, ovr, wins, losses,
    games,
    seasonTackles, seasonTFL, seasonSacks, seasonQBHits, seasonPDs, seasonINTs, seasonPickSixes, seasonFF, seasonFR, seasonMissed,
    spot: 'LB',
    bestGame, minAttrVal, buildNames,
    playoffs, playoffRounds, sbResult, hasBye: playoffs && hasBye,
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── OL SIMULATION ─────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export function calcOVROL(build, types = OL_TYPES, exact = false) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return null

  const totalW = filled.reduce((s, t) => s + (OL_ATTR_WEIGHT[t] ?? 0.05), 0)
  const avg    = filled.reduce((s, t) => s + build[t].val * (OL_ATTR_WEIGHT[t] ?? 0.05) / totalW, 0)
  const vals   = filled.map(t => build[t].val)
  const base   = 60 + 2.1 * avg + 0.21 * avg * avg

  let bonus = 0
  if (filled.length === types.length) {
    const spread = Math.max(...vals) - Math.min(...vals)
    const minVal = Math.min(...vals)
    // (no bonus for a balanced build: raising a rating must never lower the OVR)
    if (minVal >= 9) bonus += 2.0
    else if (minVal >= 8) bonus += 0.5
  }

  // (exact: the same number before it's rounded to a whole OVR; the Daily Challenge board breaks ties by it to one decimal)
  return Math.min(99, Math.max(0, exact ? base + bonus : Math.round(base + bonus)))
}

// The build's spot on the line comes from the Size chip — the same chip that
// sets its jersey, height and weight — so the archetype name, depth chart and
// All-Pro ballot all agree on whether this is a tackle, guard or center.
export function olBuildSpot(build) {
  const chip = build?.['size']
  return chip?.subpos ?? OL_POS_BY_NAME[chip?.qbFull] ?? null
}

function olSpotGroup(spot, fallback = 'tackle') {
  if (spot === 'C') return 'center'
  if (spot === 'LG' || spot === 'RG') return 'guard'
  if (spot === 'LT' || spot === 'RT') return 'tackle'
  return fallback
}

const OL_GROUP_NOUN = { tackle: 'Tackle', guard: 'Guard', center: 'Center' }

export function getArchetypeOL(ovr, build, types = OL_TYPES) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g   = k => build[k]?.val ?? 0
  const sz  = g('size'), len = g('length')
  const anc = g('anchor'), pp = g('passPro'), rb = g('runBlock'), mob = g('mobility')
  const blz = g('blitzPickup'), pnk = g('pancake')

  // No spot on the chip (old/sandbox build) → light-footed builds read as
  // tackles, heavier anchor-first builds as guards.
  const group = olSpotGroup(olBuildSpot(build), mob >= anc ? 'tackle' : 'guard')
  const noun  = OL_GROUP_NOUN[group]

  // Kept deliberately short — a few real scouting labels, not a name for every
  // combination. Style is which half of the build clearly leads: protecting
  // the QB or moving people in the run game, or — when the feet lead both —
  // a zone blocker. Close builds just get their tier.
  const pass  = (pp * 2 + len + blz) / 4
  const power = (rb * 2 + pnk + anc + sz) / 5
  const style = mob >= 9 && mob - Math.max(pass, power) >= 1 ? 'Zone Blocker'
    : pass - power >= 1 ? 'Pass Protector'
    : power - pass >= 1 ? 'Road Grader'
    : null

  if (ovr >= 95) return style ? `Elite ${style}` : `All-Pro ${noun}`
  if (ovr >= 86) return style ?? `Pro Bowl ${noun}`
  if (ovr >= 76) return `Starting ${noun}`
  if (ovr >= 68) return group === 'tackle' ? 'Swing Tackle' : `Backup ${noun}`
  return 'Practice Squad Lineman'
}

// ── First-Team All-Pro ────────────────────────────────────────────────────────
// Linemen don't win MVP or OPOY — the honor that actually marks an elite OL
// season is making the First-Team All-Pro line. It's a full five-man line, one
// per spot (LT, LG, C, RG, RT), and each spot's ballot is three hand-picked
// names (OL_ALL_PRO_BALLOT in data/ols.js). The build is a fourth name on its
// own spot's ballot.

const OL_TEAM_BY_SHORT = Object.fromEntries(NFL_TEAMS.map(t => [t.short, t]))
const OL_SPOTS = ['LT', 'LG', 'C', 'RG', 'RT']

function olAllProStatLine(s) {
  return `${s.sacks} sack${s.sacks !== 1 ? 's' : ''} allowed · ${s.pressures} pressures · ${s.pancakes} pancakes`
}

// A spot's ballot: the first three listed names. The real starter on the
// build's own team at the build's spot is off that ballot — the build took
// his job — so the listed alternate moves up into his place.
// All-Time: the three best legends at the spot (by OVR) are the ballot.
const OL_ALLTIME_BALLOT = Object.fromEntries(['LT', 'LG', 'C', 'RG', 'RT'].map(s => [s,
  OL_LEGENDS.filter(o => o.pos === s).sort((a, b) => (olOVR(b.attrs) ?? 0) - (olOVR(a.attrs) ?? 0)).slice(0, 4)]))
function olAllProBallot(spot, excludeTeam = null, isAllTime = false) {
  if (isAllTime) return (OL_ALLTIME_BALLOT[spot] ?? []).filter(o => o.team !== excludeTeam).slice(0, 3)
  return (OL_ALL_PRO_BALLOT[spot] ?? [])
    .map(name => OLS.find(o => o.name === name))
    .filter(o => o && o.team !== excludeTeam)
    .slice(0, 3)
}

// An All-Pro-caliber line for whoever wins a spot's vote
function olAllProSeason() {
  const ri = (lo, hi) => Math.round(lo + Math.random() * (hi - lo))
  return { sacks: ri(0, 2), pressures: ri(9, 19), pancakes: ri(38, 62), penalties: ri(1, 4) }
}

// ── Protector of the Year ─────────────────────────────────────────────────────
// The NFL's award for its best offensive lineman, first given for the 2025 season (Joe Thuney, Bears left guard:
// 17 starts, 1,149 snaps, no sacks allowed, two flags; presented at NFL Honors, February 5, 2026). A panel of
// former linemen votes (Bentley, Kelce, O'Hara, Pace, Shields, Whitworth) on the skill numbers (pass and run block
// win rates, sacks allowed, penalties), what he meant to the offense, durability and the men he lined up against.
// Here: the season's grade with pass protection weighing most, the sacks, the flags, a full season and the team.
// The rivals are the award's real finalists (All-Time: the best legends on the board).
const OL_PROTECTOR_POOL = [['Joe Thuney', 30], ['Penei Sewell', 26], ['Creed Humphrey', 16], ['Quinn Meinerz', 12], ['Garett Bolles', 10], ['Aaron Brewer', 6]]
export const olProtectorCase = ({ passGrade = 0, runGrade = 0, sacks = 0, penalties = 0, wins = 8 }) =>
  passGrade * 0.65 + runGrade * 0.35 - sacks * 0.6 - Math.max(0, penalties - 4) * 0.5 + Math.max(-2, Math.min(2, (wins - 9) * 0.35))
export function calcOLProtectorResult(result, isAllTime = false, teamShort = null, avoidSpot = null) {
  const { ovr = 60, seasonSacksAllowed = 0, seasonPressures = 0, seasonPancakes = 0, seasonPenalties = 0, seasonPassGrade = 0, seasonRunGrade = 0, wins = 8, minAttrVal = 0, spot = null, games = [] } = result
  const userSpot = OL_SPOTS.includes(spot) ? spot : 'LT'
  const strength = olProtectorCase({ passGrade: seasonPassGrade, runGrade: seasonRunGrade, sacks: seasonSacksAllowed, penalties: seasonPenalties, wins })
  // Two gates, like the other awards: an elite build, and a season that backs it up (about a 90 grade with a
  // clean sheet). Past both he is a real contender; a season well clear of the bar is the favorite.
  const BUILD_OVR_GATE = 94, SEASON_GATE = 87.5, SEASON_TOP = 94
  const full = !games.length || games.length >= 15
  let winP = 0
  if (ovr >= BUILD_OVR_GATE && strength >= SEASON_GATE && full) winP = 0.40 + Math.min(1, (strength - SEASON_GATE) / (SEASON_TOP - SEASON_GATE)) * 0.55
  if (isAllTime) winP *= 0.75
  // (every attribute A+ or S and a season to match: his, as with a DPOY)
  const userWins = (minAttrVal >= 10 && strength >= SEASON_GATE + 1 && full) || Math.random() < winP
  const unanimous = userWins && seasonSacksAllowed === 0 && seasonPressures <= 12
  const userStats = { sacks: seasonSacksAllowed, pressures: seasonPressures, pancakes: seasonPancakes, penalties: seasonPenalties }
  if (userWins) return { userWins: true, unanimous, winner: null, winnerStats: null, winnerStatLine: null, userSpot, userStats }
  const pool = (isAllTime
    ? OL_SPOTS.flatMap(s => (OL_ALLTIME_BALLOT[s] ?? []).slice(0, 2)).map((o, i) => ({ ...o, weight: 20 - i }))
    : OL_PROTECTOR_POOL.map(([name, weight]) => ({ ...(OLS.find(o => o.name === name) ?? {}), weight })).filter(o => o.name)
  ).filter(o => o.team !== teamShort && o.pos !== avoidSpot)
  const pick = pool.length ? pickWeighted(pool) : null
  const stats = { sacks: Math.random() < 0.6 ? 0 : 1, pressures: 9 + Math.floor(Math.random() * 9), pancakes: 40 + Math.floor(Math.random() * 22), penalties: 1 + Math.floor(Math.random() * 3) }
  return {
    userWins: false, unanimous: false, userSpot, userStats,
    winner: pick ? { name: pick.name, team: pick.team, pos: pick.pos, color: OL_TEAM_BY_SHORT[pick.team]?.color } : null,
    winnerStats: pick ? stats : null,
    winnerStatLine: pick ? olAllProStatLine(stats) : null,
  }
}

export function calcOLAllProResult(result, isAllTime = false, teamShort = null) {
  const {
    ovr = 60, seasonSacksAllowed = 0, seasonPressures = 0, seasonPancakes = 0, seasonPenalties = 0,
    minAttrVal = 0, spot = null,
  } = result

  // Season "case strength", 0–1, benchmarked against real All-Pro tackle and
  // guard seasons (Trent Williams / Zack Martin-caliber years: 0-2 sacks,
  // ~15 pressures, single-digit flags).
  const sackCase = Math.max(0, Math.min(1, (5 - seasonSacksAllowed) / 5))
  const prsCase  = Math.max(0, Math.min(1, (42 - seasonPressures) / 26))
  const pnkCase  = Math.min(1, seasonPancakes / 55)
  const penCase  = Math.max(0, Math.min(1, (8 - seasonPenalties) / 6))
  const ovrCase  = Math.max(0, Math.min(1, (ovr - 85) / 12))

  const caseStrength = sackCase * 0.26 + prsCase * 0.24 + pnkCase * 0.18 + penCase * 0.10 + ovrCase * 0.22
  const unanimous = seasonSacksAllowed === 0 && seasonPressures <= 14

  // Two gates like DPOY — the build has to be truly elite AND the season has
  // to back it up. Beating three names at one spot is a more reachable honor
  // than a single league-wide award, so a clear pass is a strong favorite.
  const BUILD_OVR_GATE = 90
  const SEASON_GATE = 0.72
  let winP = 0
  if (ovr >= BUILD_OVR_GATE && caseStrength >= SEASON_GATE) {
    const t = (caseStrength - SEASON_GATE) / (1 - SEASON_GATE)
    winP = 0.45 + t * 0.50
  }
  if (isAllTime) winP *= 0.75
  // Every attribute A+ or S — a lock, no vote needed.
  const userSpot = OL_SPOTS.includes(spot) ? spot : 'LT'
  const madeLine = minAttrVal >= 10 || Math.random() < winP
  // The Protector of the Year is the best lineman in the league, so he is on the All-Pro team: the build if it
  // won the award, and a rival who won it never at a spot the build took.
  const protector = calcOLProtectorResult(result, isAllTime, teamShort, madeLine ? userSpot : null)
  const userWins = madeLine || protector.userWins
  const userStats = { sacks: seasonSacksAllowed, pressures: seasonPressures, pancakes: seasonPancakes, penalties: seasonPenalties }

  // Each spot's vote goes to one of its three names — favoring the best of
  // them — unless it's the build's spot and the build won it.
  const line = OL_SPOTS.map(s => {
    if (s === userSpot && userWins) {
      return { spot: s, isUser: true, name: 'Guest', team: teamShort, color: OL_TEAM_BY_SHORT[teamShort]?.color, stats: userStats }
    }
    // (the man who won Protector of the Year is the All-Pro at his spot)
    const pw = protector.winner
    if (pw && pw.pos === s) return { spot: s, isUser: false, name: pw.name, team: pw.team, color: pw.color, stats: protector.winnerStats }
    const ballot = olAllProBallot(s, s === userSpot ? teamShort : null, isAllTime)
    const pick = pickWeighted(ballot.map((o, i) => ({ ...o, weight: [45, 33, 22][i] })))
    return { spot: s, isUser: false, name: pick.name, team: pick.team, color: OL_TEAM_BY_SHORT[pick.team]?.color, stats: olAllProSeason() }
  })

  const spotWinner = line.find(p => p.spot === userSpot)
  return {
    userWins,
    unanimous: userWins && unanimous,
    line,
    userSpot,
    userStats,
    // the league's award for its best lineman (calcOLProtectorResult, above)
    protector,
    // the three real names the build was up against at its spot
    ballot: olAllProBallot(userSpot, teamShort, isAllTime).map(o => o.name),
    // Pro Bowl: the All-Pros go, and so does a clearly good season short of the vote
    proBowl: userWins || (ovr >= 84 && caseStrength >= 0.52 && Math.random() < 0.35 + (caseStrength - 0.52) * 2.2),
    winner: userWins ? null : { name: spotWinner.name, team: spotWinner.team, pos: userSpot, color: spotWinner.color },
    winnerStats: userWins ? null : spotWinner.stats,
    winnerStatLine: userWins ? null : olAllProStatLine(spotWinner.stats),
  }
}

// A game's snaps, QB hits and which flags they were (see the ranges in runOLSimulation).
// Offenses run ~62-68 plays a game; a pass-heavy year a few more.
function olGameExtras(prs, sacks, pen, passVol = 1, mobN = 0.5) {
  const snaps = Math.max(48, Math.round(62 + (passVol - 1) * 10 + randN() * 4.5))
  let qbHits = 0
  for (let k = sacks; k < prs; k++) if (Math.random() < 0.21) qbHits++
  let holding = 0, falseStarts = 0
  // a heavy-footed lineman jumps early more; a quick one gets beat and grabs
  const fsShare = 0.40 + (0.5 - mobN) * 0.10
  for (let k = 0; k < pen; k++) { const r = Math.random(); if (r < 0.50) holding++; else if (r < 0.50 + fsShare) falseStarts++ }
  return { snaps, qbHits, holding, falseStarts }
}

// PFF-style 0-100 season grades, read off the season he had, so the grade and the stat line tell one story.
// One formula for the one-off season and for Career (lib/career.js olGrades), with no dice in it.
//   Pass blocking: his pressure rate (pressures / pass set), then 1.2 off for every sack. The curve runs through
//     the real marks: ~1.5% → 94, 2% → 92 (Wirfs 2024: 1.9%, no sacks), 3.3% → 87.5, 4% → 83.5, 5.5% → 72
//     (a league-average starter), 7% → 59, 8.5% → 46.
//   Run blocking: his run block win rate (ESPN: ~78%+ elite, ~72% average, ~67% a liability) and the blocks he
//     finished: 80% and 60 pancakes is a 94, 76% and 37 a 79, 72% and 20 a 65.
//   Overall: 60% pass, 40% run, less 0.8 for every flag past the fifth.
// (Before 2026-11-11 the run grade stopped at 85 and the pass grade at about 89 for a perfect season, so a 99
// overall lineman with no sacks, 13 pressures and 60 pancakes graded 86-87 and one a notch below him never saw 85.)
const OL_PASS_CURVE = [[0, 97], [1.5, 94], [2, 92], [3.3, 87.5], [4, 83.5], [5.5, 72], [7, 59], [8.5, 46], [11, 30]]
export function olGradeOf({ pressures = 0, sacks = 0, penalties = 0, pancakes = 0, sets = 640, rbwr = 70, passNoise = 0, runNoise = 0 }) {
  const cl = v => Math.max(30, Math.min(97, v))
  const rate = Math.max(0, pressures) / Math.max(1, sets) * 100
  // (straight lines between the marks; past the last one it's the floor)
  let byRate = OL_PASS_CURVE[OL_PASS_CURVE.length - 1][1]
  for (let i = 1; i < OL_PASS_CURVE.length; i++) {
    const [x0, y0] = OL_PASS_CURVE[i - 1], [x1, y1] = OL_PASS_CURVE[i]
    if (rate <= x1) { byRate = y0 + (y1 - y0) * (rate - x0) / (x1 - x0); break }
  }
  const passGrade = cl(byRate - 1.2 * sacks + passNoise)
  const runGrade = cl(30 + (rbwr - 60) * 2.6 + Math.min(12, pancakes / 5) + runNoise)
  const grade = cl(passGrade * 0.6 + runGrade * 0.4 - Math.max(0, penalties - 5) * 0.8)
  return { passGrade: +passGrade.toFixed(1), runGrade: +runGrade.toFixed(1), grade: +grade.toFixed(1) }
}
// (the one-off season: a little charting noise on each half)
export function olSeasonGrades({ pressures = 0, sacks = 0, penalties = 0, pancakes = 0, snaps = 1100, passShare = 0.58, rbwr = 70 }) {
  const sets = Math.max(1, snaps * Math.max(0.45, Math.min(0.7, passShare)))
  return olGradeOf({ pressures, sacks, penalties, pancakes, sets, rbwr, passNoise: randN() * 1.2, runNoise: randN() * 1.5 })
}

export function runOLSimulation(build, team = null, isAllTime = false) {
  team = ratedTeam(team)   // (ratings that are numbers: see ratedTeam)
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const ovr = calcOVROL(build) ?? 60

  function statVal(attr) { return build[attr]?.val ?? 5 }
  const sz  = statVal('size'), len = statVal('length')
  const anc = statVal('anchor'), pp = statVal('passPro'), rb = statVal('runBlock'), mob = statVal('mobility')
  const blz = statVal('blitzPickup'), dis = statVal('discipline'), pnk = statVal('pancake')

  const szN  = sz / 11, lenN = len / 11
  const ancN = anc / 11, ppN = pp / 11, rbN = rb / 11, mobN = mob / 11
  const blzN = blz / 11, disN = dis / 11, pnkN = pnk / 11

  // Pass protection: hand technique leads, anchor keeps a bull rush from
  //   walking him back into the QB, feet mirror the speed rush, blitz pickup /
  //   discipline handle stunts and games up front, and length lets him land
  //   his punch first and keep rushers off his chest.
  const passSkill   = ppN * 0.32 + ancN * 0.18 + mobN * 0.12 + blzN * 0.14 + disN * 0.08 + lenN * 0.10 + szN * 0.06
  // Run blocking: drive and positioning lead, finishing power and anchor
  //   behind them, mobility for reach and climb blocks in zone schemes, and
  //   mass to move people off the ball.
  const runSkill    = rbN * 0.34 + pnkN * 0.18 + ancN * 0.14 + mobN * 0.14 + disN * 0.05 + szN * 0.10 + lenN * 0.05
  // Pancakes: finishing power first, then run-block drive and sheer mass.
  const finishSkill = pnkN * 0.40 + rbN * 0.22 + ancN * 0.16 + mobN * 0.08 + szN * 0.14

  // Per-game means, calibrated to a 17-game season of a full-time starter
  // (real ranges, per season, ~1,050-1,150 offensive snaps, ~600-680 of them in pass pro):
  //               sacks   pressures  QB hits  flags   pass/run grade (PFF-style)
  //   elite       0-2     10-20      1-4      1-4     85-92 / 80-90   (Wirfs 2024: 0 sacks, 12-13 pressures, 1.9% rate)
  //   good        2-4     20-30      3-6      4-7     75-84 / 70-80   (Moses 2024: 16 pressures on 433 sets, 3.7%)
  //   average     4-6     30-40      5-8      6-9     62-72 / 60-70
  //   poor        7-12    45-60+     8-12     10-17   <55             (2024 high: 12 sacks by one LT; Tunsil led the NFL with 17 flags)
  // Pressure rate (pressures / pass-block snap): ~2% elite, ~4% good, ~5.5% average, 8%+ poor.
  // About a fifth of the pressures that aren't sacks are QB hits, the rest hurries. Of a
  // lineman's flags about half are holding and four in ten false starts (2024 league totals:
  // 660 offensive holds, 678 false starts), the rest illegal formation / hands to the face / unnecessary roughness.
  // Sources: PFF pressure-rate and grade articles (pff.com/news/nfl-highest-graded-offensive-tackles-2024-nfl-season,
  // pff.com/news/nfl-pff-awards-2024-tristan-wirfs-wins-best-pass-blocker, pff.com/news/ranking-the-nfls-most-penalized-players-since-2021),
  // Pro-Football-Reference (pro-football-reference.com/years/2024/ol_penalties.htm, /years/2024/penalties.htm),
  // ESPN pass/run block win rate (PBWR ~93-95% elite, ~88% average; RBWR ~78% elite, ~72% average).
  const prsLambdaBase = 0.9 * (0.75 + 3.4 * Math.pow(1 - passSkill, 1.3))
  // Share of pressures that finish as sacks — picking up the free rusher and
  // not collapsing the pocket are what keep a pressure from becoming a sack.
  const sackRate      = Math.max(0.04, 0.17 - blzN * 0.07 - ancN * 0.03 - szN * 0.01 - ppN * 0.02)
  const penLambdaBase = 0.05 + 0.70 * Math.pow(1 - disN, 1.5)
  const pnkLambdaBase = 0.85 * (0.40 + 3.6 * Math.pow(finishSkill, 1.8))   // pancakes: unofficial charting, ~40-60 for the best finishers

  // Season-long scheme luck: a pass-heavy offense puts him in more pass sets
  // (more chances to allow pressure), a run-first one gives him more chances
  // to finish blocks. Applied once so totals swing like real year-to-year lines.
  const passVol = Math.max(0.80, Math.min(1.25, 1 + randN() * 0.15))
  const runVol  = Math.max(0.80, Math.min(1.25, 2 - passVol + randN() * 0.05))

  const teamOffN = team ? (team.off - 5) / 5 : 0
  const teamDefN = team ? (team.def - 5) / 5 : 0
  const ovrN = (ovr - 78) / 20
  // An elite lineman lifts the whole offense the way an elite DB lifts the defense.
  const teamOffBoost = teamOffN + ovrN * 0.12
  const playerTeamAvg = ((team?.off ?? 5.5) + (team?.def ?? 5.5)) / 2

  let wins = 0, losses = 0
  let seasonPressures = 0, seasonSacksAllowed = 0, seasonPenalties = 0, seasonPancakes = 0
  let seasonQBHits = 0, seasonHolding = 0, seasonFalseStarts = 0, seasonSnaps = 0

  const schedule = buildSchedule(team)
  const games = schedule.map(({ opponent, home }, i) => {
    const v = () => randN()
    const oppTeam = oppLookup[opponent]
    const oppOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
    const oppDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0

    const homeShort  = home ? (team?.short ?? '') : (oppTeam?.short ?? '')
    const badWeather = coldOpen(team, homeShort) && Math.random() < 0.15

    // A lineman's bad day shows up as MORE pressure allowed, a lockdown day
    // as almost none.
    const gameMood   = Math.random()
    const isDud      = gameMood < 0.14
    const isLockdown = gameMood > 0.84
    const prsMood    = isDud ? (1.5 + Math.random() * 0.6) : isLockdown ? (0.35 + Math.random() * 0.3) : 1.0
    const pnkMood    = isDud ? (0.5 + Math.random() * 0.3) : isLockdown ? (1.3 + Math.random() * 0.5) : 1.0
    // A strong opposing front generates more pressure and stuffs more runs.
    const oppRush    = 1 + oppDefN * 0.30

    const gamePrs = poissonSample(Math.max(0, prsLambdaBase * passVol * prsMood * oppRush * (badWeather ? 0.92 : 1)))
    let gameSacks = 0
    for (let k = 0; k < gamePrs; k++) if (Math.random() < sackRate) gameSacks++
    const gamePen = poissonSample(Math.max(0, penLambdaBase * (home ? 0.92 : 1.08)))
    const gamePnk = poissonSample(Math.max(0, pnkLambdaBase * runVol * pnkMood * (1 - oppDefN * 0.15) * (badWeather ? 1.1 : 1)))

    seasonPressures    += gamePrs
    seasonSacksAllowed += gameSacks
    seasonPenalties    += gamePen
    seasonPancakes     += gamePnk
    const gx = olGameExtras(gamePrs, gameSacks, gamePen, passVol, mobN)
    seasonQBHits += gx.qbHits; seasonHolding += gx.holding; seasonFalseStarts += gx.falseStarts; seasonSnaps += gx.snaps

    // Team result — mostly team quality, nudged by how this lineman's day went
    const perfBonus = (gameSacks === 0 && gamePrs <= 1 ? 0.03 : 0) + (gamePnk >= 4 ? 0.02 : 0)
      - (gameSacks >= 2 ? 0.04 : 0) - (gamePen >= 2 ? 0.02 : 0)
    const winP = Math.min(0.88, Math.max(0.14,
      0.50 + teamOffBoost * 0.24 + teamDefN * 0.20 + (home ? 0.045 : -0.02) + perfBonus + v() * 0.09 - oppDefN * 0.10 - oppOffN * 0.04 - (isAllTime ? AT_DIFFICULTY.ol.reg : 0)
    ))
    const won = Math.random() < winP
    won ? wins++ : losses++

    const teamTDs = Math.max(0, Math.round(1.5 + teamOffBoost * 1.1 + v() * 0.9))
    const teamFGs = Math.max(0, Math.round(1.5 - teamTDs * 0.3 + Math.random() * 1.5))
    let mySc = Math.max(3, teamTDs * 7 + teamFGs * 3)
    const oppTDs = Math.max(0, Math.floor(1.2 + Math.random() * 3 + oppOffN * 0.9 - teamDefN * 0.6))
    const oppFGs = Math.max(0, Math.round(1 - oppTDs * 0.3 + Math.random()))
    let oppSc = Math.max(0, oppTDs * 7 + oppFGs * 3)
    if (won  && mySc  <= oppSc) mySc  = oppSc + 1 + Math.ceil(Math.random() * 4)
    if (!won && oppSc <= mySc)  oppSc = mySc  + 1 + Math.ceil(Math.random() * 4)
    mySc  = snapNFL(mySc)
    oppSc = snapNFL(oppSc)
    if (mySc === oppSc) { if (won) mySc = snapNFL(mySc + 3); else oppSc = snapNFL(oppSc + 3) }

    return {
      wk: i + 1, opponent, home, mySc, oppSc, won,
      pressures: gamePrs, sacks: gameSacks, penalties: gamePen, pancakes: gamePnk,
      qbHits: gx.qbHits, holding: gx.holding, falseStarts: gx.falseStarts, snaps: gx.snaps,
    }
  })

  // ESPN-style season win rates (share of pass / run blocking snaps won):
  // PBWR ≈ 93-95% elite, ~88% average, low 80s liability · RBWR ≈ 78% elite,
  // ~72% average, ~67% liability. PBWR tracks the pressures he actually gave
  // up this year, not just the rating.
  const expPrs = prsLambdaBase * passVol * games.length
  const prsDev = (seasonPressures - expPrs) / Math.max(expPrs, 1)
  const seasonPBWR = +Math.max(72, Math.min(97.5, 80 + 15 * Math.pow(passSkill, 0.9) - prsDev * 2.5 + randN() * 0.6)).toFixed(1)
  const seasonRBWR = +Math.max(60, Math.min(84, 64 + 16 * Math.pow(runSkill, 0.9) + randN() * 1.0)).toFixed(1)
  // PFF-style grades (regular season), read off what he actually allowed and finished
  const { passGrade: seasonPassGrade, runGrade: seasonRunGrade, grade: seasonGrade } =
    olSeasonGrades({ pressures: seasonPressures, sacks: seasonSacksAllowed, penalties: seasonPenalties, pancakes: seasonPancakes, snaps: seasonSnaps, passShare: 0.58 * passVol / ((passVol + runVol) / 2), rbwr: seasonRBWR })

  const bestGame = [...games].sort((a, b) => {
    const score = g => g.pancakes * 1.5 - g.sacks * 4 - g.pressures * 1.2 - g.penalties * 2 + (g.won ? 1.5 : 0)
    return score(b) - score(a)
  })[0]

  // ── Playoffs ──────────────────────────────────────────────────────────────
  const playoffs = wins >= 10
    || (wins === 9 && Math.random() < 0.50)
    || (wins === 8 && Math.random() < 0.06)
  const playoffRounds = []
  let sbResult = null
  let hasBye = false

  if (playoffs) {
    const conf = team?.conf ?? 'AFC'
    const activePlayoffPools = isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS
    const activeSbPools      = isAllTime ? ALLTIME_SB_POOLS      : SB_POOLS
    const confPool = activePlayoffPools[conf].filter(n => n !== team?.name)
    const sbPool   = activeSbPools[conf].filter(n => n !== team?.name)
    const usedOpponents = new Set()
    const pick = pool => {
      const avail = pool.filter(n => !usedOpponents.has(n))
      const chosen = (avail.length > 0 ? avail : pool)[Math.floor(Math.random() * (avail.length || pool.length))]
      usedOpponents.add(chosen)
      return chosen
    }

    hasBye = wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false
    const bracket = hasBye
      ? [
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
      : [
          { round: 'Wild Card',               pool: confPool },
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
    const winsNeeded = hasBye ? 3 : 4
    const seed = hasBye && wins >= 14 ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5

    const pgHomeProb = round => {
      if (round === 'Super Bowl') return 0
      if (seed === 1) return 1.0
      if (round === 'Wild Card') return seed <= 4 ? 1.0 : 0.0
      if (round === 'Divisional Round') return seed === 2 ? 0.80 : seed === 3 ? 0.10 : 0.06
      if (round === 'Conference Championship') return seed === 2 ? 0.60 : seed === 3 ? 0.20 : 0.10
      return 0
    }

    let pwins = 0, eliminated = null
    for (const { round, pool } of bracket) {
      const opponent  = pick(pool)
      const pgHome    = Math.random() < pgHomeProb(round)
      const homeShort = pgHome ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather   = playoffWeather(homeShort, round === 'Super Bowl')

      const oppTeam    = oppLookup[opponent]
      const oppTeamAvg = ((oppTeam?.off ?? 5.5) + (oppTeam?.def ?? 5.5)) / 2
      const teamN      = (playerTeamAvg - oppTeamAvg) / 9
      const pgOvrPenalty = ovr < 82 ? (82 - ovr) * 0.007 : 0

      const pgWinP = Math.min(0.78, Math.max(0.15,
        0.42 + ovrN * 0.20 + teamN * 0.46 - pgOvrPenalty + recordEdge(wins) + (pgHome ? 0.04 : 0) - (isAllTime ? AT_DIFFICULTY.ol.po : 0)
      ))
      const won = Math.random() < pgWinP

      const oppTeamOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
      const oppTeamDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
      const wMult = weather === 'snow' ? 0.90 : weather === 'rain' ? 0.94 : 1.0

      // Playoff fronts are better than the regular-season average
      const pgPrs = poissonSample(Math.max(0, prsLambdaBase * passVol * (1.08 + oppTeamDefN * 0.30)))
      let pgSacks = 0
      for (let k = 0; k < pgPrs; k++) if (Math.random() < sackRate) pgSacks++
      const pgPen = poissonSample(Math.max(0, penLambdaBase))
      const pgPnk = poissonSample(Math.max(0, pnkLambdaBase * runVol * (weather === 'snow' ? 1.1 : 1) * (1 - oppTeamDefN * 0.15)))

      const pgTmTDs = Math.max(0, Math.round(1.4 + teamOffN * 1.0 + randN() * 0.8))
      const pgFGs   = Math.max(0, Math.round(1.2 - pgTmTDs * 0.3 + Math.random() * 1.2))
      const base    = Math.max(3, Math.round((pgTmTDs * 7 + pgFGs * 3) * wMult))
      const oppPTDs = Math.max(0, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8))
      const oppPFGs = Math.max(0, Math.round(1 - oppPTDs * 0.3 + Math.random()))
      const opp     = Math.max(7, Math.round((oppPTDs * 7 + oppPFGs * 3) * wMult))
      const pgCloseness = 1 - 2 * Math.abs(pgWinP - 0.5)
      let pgOT = Math.random() < pgCloseness * 0.22
      let finalMy, finalOpp
      if (pgOT) {
        const baseTDs2 = Math.max(pgTmTDs, Math.floor(1 + Math.random() * 3 + oppTeamOffN * 0.8), 1)
        const tiedSc = snapNFL(Math.max(10, baseTDs2 * 7 + Math.floor(Math.random() * 3) * 3))
        const otPts  = Math.random() < 0.27 ? 7 : 3
        finalMy  = won ? tiedSc + otPts : tiedSc
        finalOpp = won ? tiedSc : tiedSc + otPts
      } else {
        const margin = Math.ceil(Math.random() * 7)
        finalMy  = snapNFL(won ? Math.max(base, opp + margin) : Math.min(base, opp - margin))
        finalOpp = snapNFL(won ? opp : Math.max(opp, base + margin))
        // (rounding to real football scores can land both sides on the same number: level after four quarters, it goes to overtime)
        if (finalMy === finalOpp) { pgOT = true; if (won) finalMy += 3; else finalOpp += 3 }
      }

      seasonPressures    += pgPrs
      seasonSacksAllowed += pgSacks
      seasonPenalties    += pgPen
      seasonPancakes     += pgPnk
      const pgx = olGameExtras(pgPrs, pgSacks, pgPen, passVol, mobN)
      seasonQBHits += pgx.qbHits; seasonHolding += pgx.holding; seasonFalseStarts += pgx.falseStarts; seasonSnaps += pgx.snaps

      playoffRounds.push({
        round, opponent, home: pgHome, weather, mySc: finalMy, oppSc: finalOpp, won, overtime: pgOT,
        pressures: pgPrs, sacks: pgSacks, penalties: pgPen, pancakes: pgPnk,
        qbHits: pgx.qbHits, holding: pgx.holding, falseStarts: pgx.falseStarts, snaps: pgx.snaps,
      })
      if (won) pwins++
      else { eliminated = round; break }
    }

    if (pwins === winsNeeded) {
      const sbGame = playoffRounds[playoffRounds.length - 1]
      sbResult = { won: true, pressures: sbGame.pressures, sacks: sbGame.sacks, pancakes: sbGame.pancakes, penalties: sbGame.penalties }
    } else {
      sbResult = { won: false, round: eliminated, pwins }
    }
  }

  const minAttrVal = Math.min(sz, len, anc, pp, rb, mob, blz, dis, pnk)

  return {
    team, ovr, wins, losses,
    games,
    seasonPressures, seasonSacksAllowed, seasonPenalties, seasonPancakes, seasonPBWR, seasonRBWR,
    seasonQBHits, seasonHolding, seasonFalseStarts, seasonSnaps, seasonPassGrade, seasonRunGrade, seasonGrade,
    bestGame, minAttrVal, spot: olBuildSpot(build),
    playoffs, playoffRounds, sbResult, hasBye: playoffs && hasBye,
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── K SIMULATION ──────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// A kicker's season: field goals by range, the longest, extra points, points, game-winners and the misses that
// cost a game. The team's results come from the team (the same win formula the line and the defense use), and
// a game that's within a field goal at the end can come down to his kick: make it and they win, miss it and
// they don't (lib/kicks.js has the numbers: the make rate by distance, the conditions, the pressure).
// There are no injuries for a kicker, here or in Career.
import { KS, K_TYPES, K_ATTR_WEIGHT, K_ALL_PRO_BALLOT, kOVR } from '../data/ks'
import { K_LEGENDS } from '../data/k-legends'
import { kickP, xpP, kickTry, kickDistance, kickEnv, kLine, kRanges, kTotals } from '../lib/kicks'
export { kLine, kRanges, kTotals }

AT_DIFFICULTY.k = { reg: 0.17, po: -0.015 }   // the same win formula as OL and the defense, so the same offset

export function calcOVRK(build, types = K_TYPES, exact = false) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return null
  const totalW = filled.reduce((s, t) => s + (K_ATTR_WEIGHT[t] ?? 0.3), 0)
  const avg    = filled.reduce((s, t) => s + build[t].val * (K_ATTR_WEIGHT[t] ?? 0.3) / totalW, 0)
  const base   = 60 + 2.1 * avg + 0.21 * avg * avg
  // Three ratings max out far more easily than nine (a build takes the best leg, the best accuracy and the best
  // nerve in the league from three spins), so the top of the curve runs at about half above 88 and there is no
  // all-A bonus: S / S / A+ is a 98, three A+ a 96, three A a 92; only S across the board is a 99. Below 88 it
  // reads on the same scale as every other position (the owner, 2026-11-10: kicker overalls ran high)
  const top = base > 88 ? 88 + (base - 88) * 0.54 : base
  // (+3 on every kicker, capped at 99: the owner, 2026-11-19, when A+ across the board read 96 and 99 was out of reach.
  // The build's (utils/simulation.js calcOVRK) and the real kickers' (data/ks.js kOVR) stay one scale)
  // (exact: the same number before it's rounded to a whole OVR; the Daily Challenge board breaks ties by it to one decimal)
  return Math.min(99, Math.max(0, exact ? top + 3 : Math.round(top) + 3))
}

export function getArchetypeK(ovr, build, types = K_TYPES) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`
  const g = k => build[k]?.val ?? 0
  const pw = g('power'), acc = g('accuracy'), clu = g('clutch')
  // a few real labels: which of the three clearly leads
  const style = pw >= 9 && pw - Math.max(acc, clu) >= 2 ? 'Big Leg'
    : acc >= 9 && acc - Math.max(pw, clu) >= 2 ? 'Automatic Kicker'
    : clu >= 9 && clu - Math.max(pw, acc) >= 2 ? 'Clutch Kicker'
    : null
  if (ovr >= 95) return style ? `Elite ${style}` : 'All-Pro Kicker'
  if (ovr >= 86) return style ?? 'Pro Bowl Kicker'
  if (ovr >= 76) return 'Starting Kicker'
  if (ovr >= 68) return 'Camp Leg'
  return 'Street Free Agent'
}

export const kVals = build => ({ power: build?.power?.val ?? 5, accuracy: build?.accuracy?.val ?? 5, clutch: build?.clutch?.val ?? 5 })
const K_TEAM_BY_SHORT = Object.fromEntries(NFL_TEAMS.map(t => [t.short, t]))
const kLogit = p => Math.log(p / (1 - p))
// a late kick: from 27 out to a little past what his coach would normally ask (the clock makes the call, not the distance)
const kLateDistance = pw => { const far = Math.min(62, kickTry(pw) + 2); return 27 + Math.floor(Math.random() * (far - 26)) }
// One game. winP: the team's chance before a ball is kicked. fixed (Squad Builder): { won, mySc, oppSc }, the game
// as the squad played it; his line is read off that score.
// (noTwo: a Career in another era, a season before the two-point try: every touchdown is kicked, utils' team.twoPt)
function kGame(k, { winP = 0.5, offN = 0, homeShort = '', wk = 1, env = null, fixed = null, late = 1, wx = null, noTwo = false }) {
  const cond = env ?? (wx ? kickEnv(homeShort, wk, Math.random, wx) : kickEnv(homeShort, wk))
  const kicks = []
  const tryKick = (d, pressure = 0.15, why = null) => {
    const good = Math.random() < kickP(d, k, { yards: cond.yards, pressure })
    kicks.push({ d, good, ...(why ? { why } : {}) })
    return good
  }
  let tds, two = 0, xpa = 0, xpm = 0
  let won, margin, overtime = false, gw = 0, cost = 0, ca = 0, cm = 0, tag = null

  if (fixed) {
    // the score is set: the field goals and touchdowns that add up to it (a leftover point or two is a two-point try)
    let best = null
    const want = Math.max(0, Math.min(5, poissonSample(1.7)))
    for (let fg = 0; fg <= 6; fg++) {
      const rem = fixed.mySc - 3 * fg
      if (rem < 0) break
      const left = rem % 7, miss = Math.abs(fg - want) + (left === 0 ? 0 : left === 6 || left === 1 ? 1.5 : 6)
      if (!best || miss < best.miss) best = { fg, td: Math.floor(rem / 7) + (left === 6 ? 1 : 0), left, miss }
    }
    tds = best?.td ?? 0
    const made = best?.fg ?? 0
    for (let i = 0; i < made; i++) {
      // a made kick: drawn from where he makes them
      let d = kickDistance()
      for (let t = 0; t < 6 && (d > kickTry(k.power) || Math.random() > kickP(d, k, { yards: cond.yards })); t++) d = kickDistance()
      kicks.push({ d: Math.min(d, kickTry(k.power) + 2), good: true })
    }
    const misses = poissonSample(Math.max(0, 1.9 * (1 - kickP(44, k, { yards: cond.yards })) * 0.9))
    for (let i = 0; i < misses; i++) { const d = Math.min(kickTry(k.power) + 2, 38 + Math.floor(Math.random() * 22)); kicks.push({ d, good: false }) }
    xpa = tds; xpm = best?.left === 6 ? Math.max(0, tds - 1) : tds
    if (best?.left === 1 && noTwo) { if (tds > 0) { xpa = tds; xpm = tds - 1 } }   // (no try for two: a missed kick and a safety make the odd point)
    else if (best?.left === 1) { xpa = Math.max(0, tds - 1); xpm = xpa; two = 1 }
    won = fixed.won; margin = fixed.mySc - fixed.oppSc
    // a one-score win he kicked in: sometimes the last of them was the winner
    if (won && margin <= 3 && made > 0 && Math.random() < 0.45) { const last = [...kicks].reverse().find(x => x.good); if (last) { last.why = 'win'; gw = 1; ca = 1; cm = 1; tag = 'GAME-WINNER' } }
    const fgm = kicks.filter(x => x.good).length, fga = kicks.length
    if (!won && margin >= -3 && fga > fgm) cost = 1
    return { fgm, fga, long: Math.max(0, ...kicks.filter(x => x.good).map(x => x.d)), xpm, xpa, pts: fgm * 3 + xpm, kicks, gw, cost, ca, cm, cond: cond.tag, mySc: fixed.mySc, oppSc: fixed.oppSc, won, overtime: !!fixed.overtime, ...(tag ? { tags: [tag] } : {}) }
  }

  // touchdowns and the drives that stall in range
  // (the league's volume, 2021-2025: 33 field goals tried and 38 extra points a team in a median season: lib/kicks.js)
  tds = Math.max(0, Math.round(2.22 + offN * 1.1 + randN() * 1.8))
  // (a drive that ends in a touchdown is one that didn't stall: the teams that lead the league in field goal tries are
  // the middling offenses, not the best ones)
  const tries = Math.min(5, poissonSample(clampNum(1.96 - (tds - 2.4) * 0.16 - offN * 0.2, 1.1, 2.6)))
  const reach = kickTry(k.power) + Math.round(cond.yards)
  for (let i = 0; i < tries; i++) { const d = kickDistance(); if (d <= reach) tryKick(d) }
  for (let i = 0; i < tds; i++) {
    if (!noTwo && Math.random() < 0.05) { if (Math.random() < 0.47) two++; continue }
    xpa++; if (Math.random() < xpP(k, { yards: cond.yards })) xpm++
  }
  const missedFG = kicks.filter(x => !x.good).length, made50 = kicks.filter(x => x.good && x.d >= 50).length
  let P = 6 * tds + xpm + 2 * two + 3 * (kicks.length - missedFG)

  // the game without its last kick: a margin whose sign is the team's chance (a logistic spread about 11.5 points wide)
  const p = clampNum(winP - missedFG * 0.045 - (xpa - xpm) * 0.02 + Math.min(2, made50) * 0.012, 0.06, 0.94)
  const u = Math.min(0.999, Math.max(0.001, Math.random()))
  let m = Math.round(6.3 * (kLogit(p) + kLogit(u)))
  const coin = () => Math.random() < 0.47 + (p - 0.5) * 0.3
  const lastKick = why => { ca++; const good = tryKick(kLateDistance(k.power), 1, why); if (good) cm++; return good }
  const otGame = () => {
    overtime = true
    const w = coin()
    // most overtime wins end on a field goal: his, from a normal distance with the game on it
    if (w && Math.random() < 0.6) { ca++; kicks.push({ d: Math.min(kickTry(k.power), 24 + Math.floor(Math.random() * 26)), good: true, why: 'ot' }); cm++; P += 3; gw = 1; tag = 'OVERTIME WINNER'; return 3 }
    if (w) { tds++; P += 6; return 6 }
    return Math.random() < 0.6 ? -3 : -6
  }
  const lateRoll = Math.random() < late
  if (m >= 1 && m <= 3 && lateRoll && Math.random() < 0.5) {
    // they led by this much because his kick put them there: trailing by 3 - m (level at m = 3) until the last snap
    if (lastKick(m === 3 ? 'win' : 'ahead')) { P += 3; gw = 1; tag = 'GAME-WINNER' }
    else if (m === 3) { m = otGame() }
    else { m = -(3 - m); cost = 1; tag = 'MISSED AT THE GUN' }
  } else if ((m === -1 || m === -2) && lateRoll && Math.random() < 0.42) {
    if (lastKick('win')) { P += 3; m = 3 + m; gw = 1; tag = 'GAME-WINNER' }
    else { cost = 1; tag = 'MISSED AT THE GUN' }
  } else if (m === -3 && lateRoll && Math.random() < 0.42) {
    if (lastKick('tie')) { P += 3; tag = 'SENT IT TO OVERTIME'; m = otGame() }
    else { cost = 1; tag = 'MISSED AT THE GUN' }
  } else if (m === 0) {
    if (lateRoll && Math.random() < 0.6) { if (lastKick('win')) { P += 3; m = 3; gw = 1; tag = 'GAME-WINNER' } else { m = otGame() } }
    else m = otGame()
  }
  won = m > 0
  let mySc = P, oppSc = Math.max(0, P - m)
  if (won && mySc <= oppSc) mySc = oppSc + Math.max(1, m)
  // a real opponent's score: 1 isn't one, and 2, 4 and 5 almost never are (a touchdown each keeps the margin)
  if ([1, 2, 4, 5].includes(oppSc)) { oppSc += 7; mySc += 7; tds++; xpa++; xpm++ }
  if (mySc === 1) { mySc = 3 }   // (can't happen with the lines above; kept so a score is always a real one)
  const fgm = kicks.filter(x => x.good).length, fga = kicks.length
  // a miss that cost the game: the kick at the gun, or a missed kick in a game lost by a field goal or less
  if (!won && !cost && ((mySc - oppSc >= -3 && fga > fgm) || (oppSc - mySc === 1 && xpa > xpm))) cost = 1
  return { fgm, fga, long: Math.max(0, ...kicks.filter(x => x.good).map(x => x.d)), xpm, xpa, pts: fgm * 3 + xpm, kicks, gw, cost, ca, cm, cond: cond.tag, mySc, oppSc, won, overtime, ...(tag ? { tags: [tag] } : {}) }
}
function clampNum(x, a, b) { return Math.max(a, Math.min(b, x)) }
const K_BEST = g => g.pts + g.gw * 6 + (g.long >= 55 ? 3 : g.long >= 50 ? 1.5 : 0) - (g.fga - g.fgm) * 5 - (g.xpa - g.xpm) * 4 - g.cost * 6

export function runKSimulation(build, team = null, isAllTime = false, script = null) {
  const oppLookup = team?.opps ?? (isAllTime ? ALLTIME_BY_NAME : TEAM_BY_NAME)
  const ovr = calcOVRK(build) ?? 60
  const k = kVals(build)
  const noTwo = !!team?.eraOld && team.twoPt === false   // (an old era's season before the two-point try)

  const teamOffN = team ? (team.off - 5) / 5 : 0
  const teamDefN = team ? (team.def - 5) / 5 : 0
  const playerTeamAvg = ((team?.off ?? 5.5) + (team?.def ?? 5.5)) / 2
  // (a kicker doesn't lift the offense; his kicks decide the close ones in kGame. The offset keeps an average
  // kicker's team where the same team finishes for a lineman: the late kicks he makes are worth about that much.)
  const K_NEUTRAL = 0

  let wins = 0, losses = 0
  const schedule = script ? script.schedule : buildSchedule(team)
  const games = schedule.map(({ opponent, home }, i) => {
    const oppTeam = oppLookup[opponent]
    const oppOffN = oppTeam ? (oppTeam.off - 5) / 5 : 0
    const oppDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
    const homeShort = home ? (team?.short ?? '') : (oppTeam?.short ?? (team?.opps ?? TEAM_BY_NAME)[opponent]?.short ?? '')
    const winP = Math.min(0.88, Math.max(0.14,
      0.50 + teamOffN * 0.24 + teamDefN * 0.20 + (home ? 0.045 : -0.02) + randN() * 0.09 - oppDefN * 0.10 - oppOffN * 0.04 - K_NEUTRAL - (isAllTime ? AT_DIFFICULTY.k.reg : 0)
    ))
    const g = kGame(k, { winP, offN: teamOffN - oppDefN * 0.35, homeShort, wk: i + 1, fixed: script ? script.games[i] : null, wx: team?.wx ?? null, noTwo })
    g.won ? wins++ : losses++
    return { wk: i + 1, opponent, home, ...g }
  })
  const totals = kTotals(games)
  const bestGame = [...games].sort((a, b) => K_BEST(b) - K_BEST(a))[0]

  // ── Playoffs ──────────────────────────────────────────────────────────────
  const playoffs = script ? script.playoffs : wins >= 10
    || (wins === 9 && Math.random() < 0.50)
    || (wins === 8 && Math.random() < 0.06)
  const playoffRounds = []
  let sbResult = null
  let hasBye = false

  if (playoffs) {
    const conf = team?.conf ?? 'AFC'
    const activePlayoffPools = isAllTime ? ALLTIME_PLAYOFF_POOLS : PLAYOFF_POOLS
    const activeSbPools      = isAllTime ? ALLTIME_SB_POOLS      : SB_POOLS
    const confPool = activePlayoffPools[conf].filter(n => n !== team?.name)
    const sbPool   = activeSbPools[conf].filter(n => n !== team?.name)
    const usedOpponents = new Set()
    const pick = pool => {
      const avail = pool.filter(n => !usedOpponents.has(n))
      const chosen = (avail.length > 0 ? avail : pool)[Math.floor(Math.random() * (avail.length || pool.length))]
      usedOpponents.add(chosen)
      return chosen
    }

    hasBye = script ? script.hasBye : wins >= 14 ? true : wins >= 13 ? Math.random() < 0.60 : false
    const bracket = hasBye
      ? [
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
      : [
          { round: 'Wild Card',               pool: confPool },
          { round: 'Divisional Round',        pool: confPool },
          { round: 'Conference Championship', pool: confPool },
          { round: 'Super Bowl',              pool: sbPool   },
        ]
    const winsNeeded = hasBye ? 3 : 4
    const seed = hasBye && wins >= 14 ? 1 : hasBye ? 2 : wins >= 12 ? 3 : wins >= 11 ? 4 : 5
    const pgHomeProb = round => {
      if (round === 'Super Bowl') return 0
      if (seed === 1) return 1.0
      if (round === 'Wild Card') return seed <= 4 ? 1.0 : 0.0
      if (round === 'Divisional Round') return seed === 2 ? 0.80 : seed === 3 ? 0.10 : 0.06
      if (round === 'Conference Championship') return seed === 2 ? 0.60 : seed === 3 ? 0.20 : 0.10
      return 0
    }

    let pwins = 0, eliminated = null
    for (const { round, pool } of bracket) {
      const sr = script?.rounds[playoffRounds.length]   // Squad Builder: the round as the squad played it
      const opponent  = sr ? sr.opponent : pick(pool)
      const pgHome    = sr ? sr.home : Math.random() < pgHomeProb(round)
      const homeShort = pgHome ? team?.short : (team?.opps ?? TEAM_BY_NAME)[opponent]?.short
      const weather   = sr ? sr.weather : playoffWeather(homeShort, round === 'Super Bowl')
      const oppTeam    = oppLookup[opponent]
      const oppTeamAvg = ((oppTeam?.off ?? 5.5) + (oppTeam?.def ?? 5.5)) / 2
      const teamN      = (playerTeamAvg - oppTeamAvg) / 9
      const pgWinP = Math.min(0.78, Math.max(0.15,
        0.455 + teamN * 0.46 + recordEdge(wins) + (pgHome ? 0.04 : 0) - (isAllTime ? AT_DIFFICULTY.k.po : 0)
      ))
      // January: the conditions are the playoff game's (a Super Bowl is indoors or somewhere warm)
      const env = round === 'Super Bowl' ? { tag: 'dome', yards: 1 }
        : weather === 'snow' ? { tag: 'snow', yards: -4 } : weather === 'rain' ? { tag: 'rain', yards: -2 }
        : team?.wx ? kickEnv(homeShort, 19, Math.random, team.wx) : kickEnv(homeShort, 19)
      const oppDefN = oppTeam ? (oppTeam.def - 5) / 5 : 0
      const g = kGame(k, { winP: pgWinP, offN: teamOffN - oppDefN * 0.35 - 0.1, homeShort, wk: 19, env, fixed: sr ? { won: sr.won, mySc: sr.mySc, oppSc: sr.oppSc, overtime: sr.overtime } : null, late: 1, noTwo })
      playoffRounds.push({ round, opponent, home: pgHome, weather, ...g })
      if (g.won) pwins++
      else { eliminated = round; break }
    }
    if (pwins === winsNeeded) {
      const sbGame = playoffRounds[playoffRounds.length - 1]
      sbResult = { won: true, fgm: sbGame.fgm, fga: sbGame.fga, long: sbGame.long, pts: sbGame.pts, gw: sbGame.gw }
    } else {
      sbResult = { won: false, round: eliminated, pwins }
    }
  }
  const po = kTotals(playoffRounds)

  return {
    team, ovr, wins, losses,
    games,
    ...totals,
    poFGM: po.seasonFGM, poFGA: po.seasonFGA, poLong: po.seasonLong, poPoints: po.seasonPoints, poGW: po.seasonGW,
    bestGame, minAttrVal: Math.min(k.power, k.accuracy, k.clutch),
    playoffs, playoffRounds, sbResult, hasBye: playoffs && hasBye,
  }
}

// ── All-Pro ───────────────────────────────────────────────────────────────────
// A kicker doesn't win MVP. The honors he can really win: the Pro Bowl, and the AP's First and Second Team
// (one kicker each). The ballot is three hand-picked names (K_ALL_PRO_BALLOT in data/ks.js) and the build.
const K_ALLTIME_BALLOT = [...K_LEGENDS].sort((a, b) => (kOVR(b.attrs) ?? 0) - (kOVR(a.attrs) ?? 0))
  .filter((p, i, a) => a.findIndex(x => x.name === p.name) === i).slice(0, 5)
function kBallot(excludeTeam = null, isAllTime = false) {
  const list = isAllTime ? K_ALLTIME_BALLOT : K_ALL_PRO_BALLOT.map(name => KS.find(o => o.name === name)).filter(Boolean)
  return list.filter(o => o.team !== excludeTeam).slice(0, 3)
}
// an All-Pro-caliber year for whoever wins the vote
function kAllProSeason() {
  const ri = (lo, hi) => Math.round(lo + Math.random() * (hi - lo))
  const fga = ri(34, 42), fgm = Math.min(fga, fga - ri(1, 4))
  return { fgm, fga, pct: +(fgm / fga * 100).toFixed(1), long: ri(57, 64), m50: ri(8, 13), points: fgm * 3 + ri(36, 52) }
}
export const kStatLine = s => `${s.fgm}/${s.fga} FG (${s.pct}%) · long ${s.long} · ${s.m50} from 50+`

export function calcKAllProResult(result, isAllTime = false, teamShort = null) {
  const { ovr = 60, seasonFGM = 0, seasonFGA = 0, seasonFGPct = 0, seasonLong = 0, season50M = 0, seasonPoints = 0, seasonGW = 0, seasonCostly = 0, minAttrVal = 0 } = result
  // the case, 0-1, against real All-Pro kicking years (Aubrey 2024: 40/47, 14 from 50+, long 65; Tucker 2016: 38/39;
  // Dicker 2025: 38/41): the percentage first, then the long ball, the volume and the kicks that won games
  const pctCase  = clampNum((seasonFGPct - 80) / 14, 0, 1)
  const longCase = clampNum(season50M / 10, 0, 1) * 0.7 + clampNum((seasonLong - 52) / 12, 0, 1) * 0.3
  const volCase  = clampNum((seasonPoints - 95) / 55, 0, 1)
  const gwCase   = clampNum(seasonGW / 4, 0, 1) - Math.min(0.5, seasonCostly * 0.25)
  const ovrCase  = clampNum((ovr - 85) / 12, 0, 1)
  const caseStrength = clampNum(pctCase * 0.38 + longCase * 0.20 + volCase * 0.12 + gwCase * 0.10 + ovrCase * 0.20, 0, 1)
  const enough = seasonFGA >= 20
  const unanimous = enough && seasonFGPct >= 95 && season50M >= 8
  const BUILD_OVR_GATE = 90, SEASON_GATE = 0.70
  let winP = 0
  if (enough && ovr >= BUILD_OVR_GATE && caseStrength >= SEASON_GATE) winP = 0.45 + (caseStrength - SEASON_GATE) / (1 - SEASON_GATE) * 0.50
  if (isAllTime) winP *= 0.75
  // every rating A+ or S: a lock, as long as he kicked like it
  const userWins = (minAttrVal >= 10 && enough && seasonFGPct >= 86) || Math.random() < winP
  // Second Team: the next name on the ballot (a strong year short of the vote)
  const second = !userWins && enough && ovr >= 86 && caseStrength >= 0.55 && Math.random() < 0.30 + (caseStrength - 0.55) * 1.6

  const userStats = { fgm: seasonFGM, fga: seasonFGA, pct: seasonFGPct, long: seasonLong, m50: season50M, points: seasonPoints }
  const ballot = kBallot(teamShort, isAllTime)
  const order = ballot.map((o, i) => ({ o, w: [45, 33, 22][i] * (0.6 + Math.random() * 0.8) })).sort((a, b) => b.w - a.w).map(x => x.o)
  const row = (o, team) => ({ spot: team === 1 ? '1ST' : '2ND', isUser: false, name: o.name, team: o.team, color: K_TEAM_BY_SHORT[o.team]?.color, stats: kAllProSeason() })
  const me = team => ({ spot: team === 1 ? '1ST' : '2ND', isUser: true, name: 'Guest', team: teamShort, color: K_TEAM_BY_SHORT[teamShort]?.color, stats: userStats })
  const line = userWins ? [me(1), row(order[0], 2)] : second ? [row(order[0], 1), me(2)] : [row(order[0], 1), row(order[1], 2)]
  const first = line[0]
  return {
    userWins,
    unanimous: userWins && unanimous,
    secondTeam: second,
    line,
    userSpot: 'K',
    userStats,
    ballot: ballot.map(o => o.name),
    // Pro Bowl: one kicker a conference. The All-Pros go, and so does a clearly good year short of the vote
    proBowl: userWins || second || (enough && ovr >= 84 && caseStrength >= 0.5 && Math.random() < 0.35 + (caseStrength - 0.5) * 2.2),
    winner: userWins ? null : { name: first.name, team: first.team, pos: 'K', color: first.color },
    winnerStats: userWins ? null : first.stats,
    winnerStatLine: userWins ? null : kStatLine(first.stats),
  }
}
