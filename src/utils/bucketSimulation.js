// ─── NBA Simulation Engine ────────────────────────────────────────────────────
import { fitShare } from '../lib/scoreShare'

const EAST = new Set(['ATL','BOS','BKN','CHA','CHI','CLE','DET','IND','MIA','MIL','NYK','ORL','PHI','TOR','WAS'])
const WEST = new Set(['DAL','DEN','GSW','HOU','LAC','LAL','MEM','MIN','NOP','OKC','PHX','POR','SAC','SAS','UTA'])

// Team strength ratings (off/def out of 100) — calibrated to 2025-26 actual records
// East: DET 60W, BOS 56W, NYK 53W (Finals champs — boosted), CLE 52W, TOR 46W, ATL 46W, PHI 45W, ORL 45W, CHA 44W, MIA 43W, MIL 32W, CHI 31W, BKN 20W, IND 19W, WAS 17W
// West: OKC 64W, SAS 62W, DEN 54W, LAL 53W, HOU 52W, MIN 49W, PHX 45W, POR 42W, LAC 42W, GSW 37W, NOP 26W, DAL 26W, MEM 25W, SAC 22W, UTA 22W
export const TEAM_RATINGS = {
  // EAST
  ATL:{off:78,def:70}, BOS:{off:79,def:76}, BKN:{off:61,def:61},
  CHA:{off:74,def:72}, CHI:{off:67,def:66}, CLE:{off:73,def:82},
  DET:{off:81,def:82}, IND:{off:62,def:59}, MIA:{off:71,def:74},
  MIL:{off:66,def:64}, NYK:{off:80,def:83}, ORL:{off:70,def:77},
  PHI:{off:75,def:72}, TOR:{off:75,def:73}, WAS:{off:63,def:62},
  // WEST
  DAL:{off:70,def:64}, DEN:{off:80,def:77}, GSW:{off:70,def:69},
  HOU:{off:78,def:77}, LAC:{off:72,def:72}, LAL:{off:77,def:75},
  MEM:{off:64,def:63}, MIN:{off:76,def:79}, NOP:{off:65,def:63},
  OKC:{off:85,def:82}, PHX:{off:76,def:71}, POR:{off:73,def:71},
  SAC:{off:63,def:61}, SAS:{off:83,def:82}, UTA:{off:62,def:62},
}

// All-time team ratings — each franchise at its historical peak era (off/def out of 100)
export const ALLTIME_TEAM_RATINGS = {
  // EAST
  ATL: { off: 82, def: 78 }, // Dominique Wilkins / Bob Pettit era — elite scorer, solid defense
  BOS: { off: 88, def: 94 }, // Russell 11-ring dynasty + Bird three-peat — greatest franchise ever
  BKN: { off: 83, def: 78 }, // ABA Dr. J Nets + KD/Kyrie superteam
  CHA: { off: 79, def: 75 }, // Mourning / Larry Johnson era — fun but not deep
  CHI: { off: 90, def: 93 }, // Jordan two three-peats — top-3 dynasty in NBA history
  CLE: { off: 84, def: 82 }, // LeBron eras: 2007 / 2016 champion / multiple Finals runs
  DET: { off: 82, def: 90 }, // late-80s + 2004 Pistons — historically elite defense
  IND: { off: 83, def: 85 }, // Reggie Miller / Paul George era — top East contender
  MIA: { off: 87, def: 87 }, // LeBron/Wade/Bosh two-peat + Wade 2006 — back-to-back champs
  MIL: { off: 85, def: 83 }, // Kareem era + Giannis 2021 championship
  NYK: { off: 83, def: 88 }, // Frazier/Reed 1970/73 championships + Ewing elite-defense era
  ORL: { off: 82, def: 82 }, // Shaq/Penny Finals + Dwight Howard dominant run (peak ~59W)
  PHI: { off: 88, def: 86 }, // Wilt + Dr. J + Barkley + Iverson — multiple legendary eras
  TOR: { off: 82, def: 83 }, // Kawhi 2019 championship + Vince Carter / Chris Bosh era
  WAS: { off: 80, def: 82 }, // Unseld/Hayes 1978 champion + Gilbert Arenas scoring era
  // WEST
  DAL: { off: 85, def: 82 }, // Dirk 2011 championship + Luka era ascent
  DEN: { off: 84, def: 80 }, // Jokic 2023 championship + Carmelo Anthony era
  GSW: { off: 95, def: 87 }, // 73-9 Warriors + Curry dynasty — greatest offense in NBA history
  HOU: { off: 87, def: 86 }, // Hakeem two-peat + Twin Towers + Harden MVP era
  LAC: { off: 82, def: 80 }, // CP3 / Blake Griffin / DeAndre — perennial contender era
  LAL: { off: 93, def: 88 }, // 1980s + Kobe/Shaq three-peat + LeBron — most titles in NBA
  MEM: { off: 79, def: 83 }, // Grit-and-grind era — Gasol/Randolph excellent defense (peak ~57W)
  MIN: { off: 83, def: 80 }, // Kevin Garnett era — best team that never reached Finals
  NOP: { off: 80, def: 79 }, // Chris Paul era + Anthony Davis — brief windows of excellence (peak ~56W)
  OKC: { off: 87, def: 83 }, // Durant/Westbrook era + Payton/Kemp Sonics dynasty
  PHX: { off: 90, def: 76 }, // Nash 7-seconds era — historically elite offense, weak defense
  POR: { off: 84, def: 82 }, // Walton 1977 champ + Clyde Drexler + Lillard era
  SAC: { off: 82, def: 76 }, // Webber/Peja/Bibby era — deep WCF runs, no ring (peak ~55W)
  SAS: { off: 86, def: 94 }, // Duncan/Popovich 5-ring dynasty — historically elite defense
  UTA: { off: 88, def: 83 }, // Stockton/Malone back-to-back Finals (both losses but elite team)
}

const CONF_TEAMS = {
  east: ['ATL','BOS','BKN','CHA','CHI','CLE','DET','IND','MIA','MIL','NYK','ORL','PHI','TOR','WAS'],
  west: ['DAL','DEN','GSW','HOU','LAC','LAL','MEM','MIN','NOP','OKC','PHX','POR','SAC','SAS','UTA'],
}

// Top expected seeds per conference (for generating Finals opponents) — 2026 actuals
const CONF_ELITE = {
  east: ['DET','BOS','NYK','CLE','TOR','ATL'],
  west: ['OKC','SAS','DEN','LAL','HOU','MIN'],
}

// All-time Finals opponent pools (historically dominant franchises per conference)
const ALLTIME_CONF_ELITE = {
  east: ['BOS','CHI','MIA','PHI','DET','NYK'],  // west player faces these East legends in Finals
  west: ['LAL','GSW','SAS','HOU','UTA','OKC'],  // east player faces these West legends in Finals
}

function seededRandom(seed) {
  // Mulberry32 — well-tested PRNG that avoids degenerate cycles on date-like seeds
  let s = seed >>> 0
  return () => {
    s = s + 0x6D2B79F5 | 0
    let t = Math.imul(s ^ s >>> 15, 1 | s)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

function rn(min, max, rand = Math.random) { return min + rand() * (max - min) }
// the standard normal's inverse (Acklam's approximation, good to about 1e-9): one uniform draw in, a z out
function zOf(u) {
  const p = Math.min(1 - 1e-9, Math.max(1e-9, u))
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const lo = 0.02425
  if (p < lo) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1) }
  if (p > 1 - lo) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1) }
  const q = p - 0.5, r = q * q
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}
// A night's points: most near his average, a long tail of big ones (lognormal, the shape real scorers' nights have).
// The same mean as before (his ppg + 1.5) and one draw a game, so a season's numbers stay where they were.
// (2026-11-23, a player: "I can average 30 and not drop 40 once". It was his ppg -7 to +10, flat: a 30 scorer never
// passed 40 and 50 couldn't happen. Now a 28-30 scorer has about seven 40s a season and a 50 about every other season.)
function nightPts(ppg, rand) {
  const mean = Math.max(1, ppg + 1.5)
  // (a role player's nights swing more, for his size; a 35-a-night scorer's a little less, or he'd drop 50 every other week)
  const sd = 0.22 + Math.max(0, 20 - mean) * 0.01 - Math.max(0, mean - 30) * 0.006
  // (81 is the most anyone has scored in a game since 1962: a night stops there)
  return Math.min(81, mean * Math.exp(sd * zOf(rand()) - sd * sd / 2))
}

// ─── OVR Calculation ──────────────────────────────────────────────────────────
// Guard types: jumpShot finishing passing handles perimeterDefense speed bounce size basketballIQ clutch
// Big types:   jumpShot finishing playmaking interiorDefense rebounding speed bounce size basketballIQ clutch
export const OVR_WEIGHTS = {
  guard: {
    // T1
    jumpShot:         0.14,
    speed:            0.14,
    size:             0.14,
    finishing:        0.14,
    basketballIQ:     0.14,
    // T2
    passing:          0.08,
    handles:          0.08,
    perimeterDefense: 0.08,
    // T3
    bounce:           0.03,
    clutch:           0.03,
  },
  big: {
    // T1
    finishing:        0.15,
    size:             0.15,
    interiorDefense:  0.15,
    rebounding:       0.15,
    // T2
    jumpShot:         0.09,
    bounce:           0.07,
    playmaking:       0.07,
    basketballIQ:     0.07,
    speed:            0.07,
    // T3
    clutch:           0.03,
  },
}

// (weights: another era's own, lib/era.js hoopWeights: a jump shot was worth less before the three-point line. Today: none)
export function calcBucketOVR(build, types, position = 'guard', exact = false, weights = null) {
  const W = weights?.[position] ?? OVR_WEIGHTS[position] ?? OVR_WEIGHTS.guard
  let sum = 0, wt = 0
  for (const t of types) {
    if (!build[t]) continue
    const v = build[t].val ?? 0
    const w = W[t] ?? (1 / types.length)
    sum += v * w
    wt += w
  }
  if (!wt) return 0
  // (exact: the same number before it's rounded to a whole OVR; the Trait Auction ranks by it to one decimal)
  const v = 57 + ((sum / wt - 1) / 9) * 44
  return Math.min(99, exact ? v : Math.round(v))
}

// ─── Best-of-7 Series ─────────────────────────────────────────────────────────
function simulateSeries(winProb, rand = Math.random) {
  const games = []
  let mW = 0, mL = 0
  while (mW < 4 && mL < 4) {
    const w = rand() < winProb
    if (w) { mW++ } else { mL++ }
    games.push(w ? 'W' : 'L')
  }
  return { won: mW === 4, wins: mW, losses: mL, games }
}

// ─── Conference Standings ─────────────────────────────────────────────────────
function simConferenceStandings(myWins, myShort, conf, rand = Math.random, ratings = TEAM_RATINGS) {
  const others = CONF_TEAMS[conf]
    .filter(s => s !== myShort)
    .map(s => {
      const tr = ratings[s] ?? { off: 68, def: 65 }
      // score range ~0.57 (worst) to ~0.83 (best); map to WP 0.13–0.77
      const score = (tr.off + tr.def) / 200
      const baseWP = Math.max(0.13, Math.min(0.77, 0.20 + (score - 0.59) / 0.24 * 0.57 + rn(-0.06, 0.06, rand)))
      let w = 0
      for (let i = 0; i < 82; i++) if (rand() < baseWP) w++
      return { short: s, wins: w }
    })

  const all = [...others, { short: myShort, wins: myWins, isUs: true }]
  all.sort((a, b) => b.wins - a.wins || (a.isUs ? -1 : 1))
  const seed = all.findIndex(t => t.isUs) + 1
  return { seed, standings: all }
}

// ─── Play-In Tournament ───────────────────────────────────────────────────────
function simPlayIn(mySeed, standings, winProb, rand = Math.random) {
  const getPair = s => standings[s - 1] ?? { short: '???', wins: 35 }

  if (mySeed === 7 || mySeed === 8) {
    const opp7or8 = getPair(mySeed === 7 ? 8 : 7)
    const g1 = rand() < (mySeed === 7 ? winProb + 0.04 : winProb - 0.04)

    if (g1) {
      return { type: 'playin', advanced: true, newSeed: 7, games: ['W'],
        opponent: opp7or8, label: `Beat ${opp7or8.short} — Earned #7 Seed` }
    }
    const survivor = getPair(9)
    const g2 = rand() < (winProb - 0.03)
    return { type: 'playin', advanced: g2, newSeed: g2 ? 8 : null,
      games: ['L', g2 ? 'W' : 'L'], opponent: g2 ? survivor : opp7or8,
      label: g2 ? `Survived Play-In — Earned #8 Seed` : `Eliminated in Play-In` }
  }

  // Seeds 9 or 10 — harder path
  const oppPeer = getPair(mySeed === 9 ? 10 : 9)
  const g1 = rand() < (winProb - 0.06)
  if (!g1) return { type: 'playin', advanced: false, games: ['L'],
    opponent: oppPeer, label: 'Eliminated in Play-In' }

  const oppLowerSeed = getPair(mySeed === 9 ? 7 : 8)
  const g2 = rand() < (winProb - 0.02)
  return { type: 'playin', advanced: g2, newSeed: g2 ? 8 : null,
    games: ['W', g2 ? 'W' : 'L'], opponent: g2 ? oppLowerSeed : oppPeer,
    label: g2 ? `Survived Play-In — Earned #8 Seed` : `Eliminated in Play-In` }
}

// ─── Per-matchup win probability (log5 formula + slight talent amplification) ──
function teamWP(short, ratings = TEAM_RATINGS) {
  const tr = ratings[short] ?? { off: 68, def: 65 }
  const score = (tr.off + tr.def) / 200
  return Math.max(0.13, Math.min(0.77, 0.20 + (score - 0.59) / 0.24 * 0.57))
}

function matchupProb(myWP, oppShort, ratings = TEAM_RATINGS) {
  const oppWP = teamWP(oppShort, ratings)
  // Log5: unbiased head-to-head probability from two win rates
  const denom = myWP + oppWP - 2 * myWP * oppWP
  const p = denom === 0 ? 0.5 : (myWP - myWP * oppWP) / denom
  // Slightly amplify talent gap (1.12x stretch from 0.5) so better teams win more decisively
  const amplified = 0.5 + (p - 0.5) * 1.12
  return Math.min(0.85, Math.max(0.15, amplified))
}

// ─── Playoff Path ─────────────────────────────────────────────────────────────
function simPlayoffs(mySeed, winProb, conf, standings, rand = Math.random, ratings = TEAM_RATINGS, confElite = CONF_ELITE) {
  const rounds = []
  let currentSeed = mySeed
  const myShort = standings.find(t => t.isUs)?.short
  const row = s => standings[s - 1] ?? { short: 'OPP', wins: 40 }
  // the 7 and 8 seeds as the play-in left them (not the standings' 7th and 8th): through the play-in the
  // bracket was drawing the team he'd just knocked out (a 9th seed beats the 7v8 loser, the 7th, so the 8th
  // is the 7 seed) and its series were played against the wrong team. The play-in round carries them
  // (seeds: [7 seed, 8 seed]) so the bracket (BucketSimPage generateConfBracket) draws the same field.
  let seven = row(7), eight = row(8)

  if (currentSeed >= 7 && currentSeed <= 10) {
    const pi = simPlayIn(currentSeed, standings, winProb, rand)
    rounds.push(pi)
    if (!pi.advanced) return { rounds, champion: false }
    const me = row(currentSeed)
    if (currentSeed <= 8) {
      const other = row(currentSeed === 7 ? 8 : 7)   // the other team in the 7-vs-8 game
      if (pi.newSeed === 7) { seven = me; eight = other } else { seven = other; eight = me }
    } else {
      // a 9 beats the 10 and then the 7v8 loser (the 7th: the 8th took the 7 seed); a 10, the 8th
      seven = currentSeed === 9 ? row(8) : row(7)
      eight = me
    }
    pi.seeds = [{ short: seven.short, wins: seven.wins }, { short: eight.short, wins: eight.wins }]
    currentSeed = pi.newSeed
  }

  const get = seed => (seed === 7 ? seven : seed === 8 ? eight : row(seed))
  const roundNames = ['First Round', 'Conference Semifinals', 'Conference Finals', 'NBA Finals']

  // R1: standard bracket seeding
  const r1SeedMap = { 1:8, 2:7, 3:6, 4:5, 5:4, 6:3, 7:2, 8:1 }
  const r1Seed = r1SeedMap[currentSeed] ?? 8

  // Simulate a parallel series between two seeds using actual team ratings,
  // so the R2/R3 opponent is whoever actually won — not a random probability pick
  // that could contradict another round's result.
  // Safety: never return the player's own team as an opponent.
  const simParallel = (seedA, seedB) => {
    const tA = get(seedA), tB = get(seedB)
    if (tA.short === myShort) return { ...tB, seed: seedB }
    if (tB.short === myShort) return { ...tA, seed: seedA }
    return rand() < matchupProb(teamWP(tA.short, ratings), tB.short, ratings)
      ? { ...tA, seed: seedA }
      : { ...tB, seed: seedB }
  }

  // R2: winner of the other R1 series in our bracket half
  let r2Opp
  if ([1, 8].includes(currentSeed))       r2Opp = simParallel(4, 5)
  else if ([4, 5].includes(currentSeed))  r2Opp = simParallel(1, 8)
  else if ([2, 7].includes(currentSeed))  r2Opp = simParallel(3, 6)
  else                                     r2Opp = simParallel(2, 7)

  // R3: simulate both R1 games in the other bracket half, then their semifinal
  let r3Opp
  if ([1, 4, 5, 8].includes(currentSeed)) {
    const sfA = simParallel(2, 7)
    const sfB = simParallel(3, 6)
    r3Opp = rand() < matchupProb(teamWP(sfA.short, ratings), sfB.short, ratings) ? sfA : sfB
  } else {
    const sfA = simParallel(1, 8)
    const sfB = simParallel(4, 5)
    r3Opp = rand() < matchupProb(teamWP(sfA.short, ratings), sfB.short, ratings) ? sfA : sfB
  }

  // Finals: elite team from other conference
  const otherConf = conf === 'east' ? 'west' : 'east'
  const elites = confElite[otherConf]
  const r4Short = elites[Math.floor(rn(0, 3, rand))]
  const r4Wins = Math.round(rn(52, 64, rand))

  const opponentsByRound = [
    { ...get(r1Seed), seed: r1Seed },
    r2Opp,
    r3Opp,
    { short: r4Short, wins: r4Wins, seed: 1, isOtherConf: true },
  ]

  let eliminated = false

  for (let r = 0; r < 4; r++) {
    if (eliminated) break
    const opp = opponentsByRound[r]
    // Per-game probability driven by actual matchup talent, same OVR boost as regular season
    const adjProb = matchupProb(winProb, opp.short, ratings)
    const series = simulateSeries(adjProb, rand)
    rounds.push({ type: 'series', name: roundNames[r], roundIndex: r,
      opponent: opp, ...series })
    if (!series.won) eliminated = true
  }

  const seriesWins = rounds.filter(r => r.type === 'series' && r.won).length
  return { rounds, champion: !eliminated && seriesWins === 4 }
}

// ─── Squad Builder: one season for a whole squad ─────────────────────────────
// `tr` is the squad's team strength (off/def out of 100, moved by its builds:
// lib/squadSeason.js). The 82 games, the standings and the playoffs are decided
// once here; every build's runBucketSimulation then plays this same season.
// `allTime` (an ALL-TIME squad): the league is every franchise at its peak, the way All-Time mode
// plays it (ALLTIME_TEAM_RATINGS for the standings and the bracket, the all-time Finals field). Those
// ratings sit ~13 points over today's, so on this season's win scale nearly every franchise would hit
// its ceiling (a 65-win average); the all-time league is read against its own average instead (each
// rating less the gap between the two leagues' means), and the average franchise is a .500 team again.
const leagueMean = (t, k) => Object.values(t).reduce((a, r) => a + r[k], 0) / Object.keys(t).length
const AT_GAP = { off: leagueMean(ALLTIME_TEAM_RATINGS, 'off') - leagueMean(TEAM_RATINGS, 'off'), def: leagueMean(ALLTIME_TEAM_RATINGS, 'def') - leagueMean(TEAM_RATINGS, 'def') }
const ALLTIME_LEVEL = Object.fromEntries(Object.entries(ALLTIME_TEAM_RATINGS).map(([s, r]) => [s, { off: r.off - AT_GAP.off, def: r.def - AT_GAP.def }]))
export function scriptBucketSeason(team, tr0, rngSeed, allTime = false) {
  const rand = seededRandom(rngSeed)
  const ratings = allTime ? ALLTIME_LEVEL : TEAM_RATINGS, elite = allTime ? ALLTIME_CONF_ELITE : CONF_ELITE
  const tr = allTime ? { off: tr0.off - AT_GAP.off, def: tr0.def - AT_GAP.def } : tr0
  const score = (tr.off + tr.def) / 200
  const winProb = Math.max(0.13, Math.min(0.87, 0.20 + (score - 0.59) / 0.24 * 0.57))
  const allOpps = [...CONF_TEAMS.east, ...CONF_TEAMS.west].filter(s => s !== team.short)
  let wins = 0, losses = 0
  const games = []
  for (let i = 0; i < 82; i++) {
    const won = rand() < winProb
    if (won) wins++; else losses++
    const loserBase = 94 + Math.floor(rand() * 22)
    const margin = 3 + Math.floor(rand() * 17)
    games.push({ g: i + 1, won, home: rand() < 0.5, opponent: allOpps[Math.floor(rand() * allOpps.length)], mySc: won ? loserBase + margin : loserBase, oppSc: won ? loserBase : loserBase + margin })
  }
  const conf = EAST.has(team.short) ? 'east' : 'west'
  const { seed, standings } = simConferenceStandings(wins, team.short, conf, rand, ratings)
  let playoffRounds = [], champion = false
  if (seed <= 10) {
    const po = simPlayoffs(seed, Math.min(0.85, winProb + 0.04), conf, standings, rand, ratings, elite)
    playoffRounds = po.rounds
    champion = po.champion
  }
  const playin = playoffRounds.find(r => r.type === 'playin')
  const madePlayoffs = seed <= 6 || (seed <= 10 && playin?.advanced === true)
  return { games, wins, losses, conference: conf, seed, standings, playoffRounds, champion, madePlayoffs, winProb }
}

// ─── Main Simulation Entry Point ─────────────────────────────────────────────
// `script` (Squad Builder, lib/squadSeason.js): the squad's one season, already played
// (scriptBucketSeason): the games, the standings and the playoffs come from it and this
// build only makes its own stat line. `team.usage` there is the build's share of the ball.
// Real PER (Hollinger's formula, as Basketball-Reference runs it), against the 2025-26 league
// (team per-game averages). A box score here is per game; league and team pace are taken as equal.
const LG = { mp: 241.3, fg: 42, fga: 89.1, tp: 13.3, ft: 18.4, fta: 23.5, orb: 11.4, trb: 43.8, ast: 26.7, stl: 8.4, blk: 4.8, tov: 14.5, pf: 19.9, pts: 115.6 }
const LG_FACTOR = (2 / 3) - (0.5 * (LG.ast / LG.fg)) / (2 * (LG.fg / LG.ft))
const LG_VOP = LG.pts / (LG.fga - LG.orb + LG.tov + 0.44 * LG.fta)
const LG_DRB = (LG.trb - LG.orb) / LG.trb
function uPER(b) {
  const astFg = LG.ast / LG.fg
  return (1 / b.mp) * (
    b.tp + (2 / 3) * b.ast
    + (2 - LG_FACTOR * astFg) * b.fg
    + b.ft * 0.5 * (1 + (1 - astFg) + (2 / 3) * astFg)
    - LG_VOP * b.tov
    - LG_VOP * LG_DRB * (b.fga - b.fg)
    - LG_VOP * 0.44 * (0.44 + 0.56 * LG_DRB) * (b.fta - b.ft)
    + LG_VOP * (1 - LG_DRB) * (b.trb - b.orb)
    + LG_VOP * LG_DRB * b.orb
    + LG_VOP * b.stl
    + LG_VOP * LG_DRB * b.blk
    - b.pf * (LG.ft / LG.pf - 0.44 * (LG.fta / LG.pf) * LG_VOP)
  )
}
const LG_UPER = uPER(LG)   // the league's own rate is what 15 means
export const perOf = box => uPER(box) * (15 / LG_UPER)

export function runBucketSimulation(build, types, team, position = 'guard', rngSeed = null, gameMode = 'classic', script = null) {
  const rand = rngSeed != null ? seededRandom(rngSeed) : Math.random
  // (team.eraEnv / team.eraGames: a Career in another era, lib/era.js eraSimLay. jump: what a jump shot is worth against
  // today, 1; tpaK: how many threes the league took against today's; ovrW: that era's OVR weights. An imported league's
  // (customHoopEnv) is today's game, jump 1 and tpaK 1, with pts: its own shooting's points a night)
  const EE = team?.career ? team.eraEnv ?? null : null
  const ovr = calcBucketOVR(build, types, position, false, EE?.ovrW ?? null)
  const isAllTime = gameMode === 'all-time'
  const simRatings  = isAllTime ? ALLTIME_TEAM_RATINGS : TEAM_RATINGS
  const simConfElite = isAllTime ? ALLTIME_CONF_ELITE : CONF_ELITE
  // Career passes its own team (1–10 scale, moved by the roster and the year's events)
  // Otherwise its table, plus whatever a season's moments did to the team (on the same scale)
  const rated = simRatings[team.short] ?? { off: 68, def: 65 }
  const tr = team.career ? { off: 55 + team.off * 3.3, def: 55 + team.def * 3.3 } : { off: rated.off + (team.offMod ?? 0) * 3.3, def: rated.def + (team.defMod ?? 0) * 3.3 }

  // Team strength → baseline WP (same formula as standings generator)
  const teamScore = (tr.off + tr.def) / 200
  const baseWP    = Math.max(0.13, Math.min(0.77, 0.20 + (teamScore - 0.59) / 0.24 * 0.57))
  // Current mode: one star carries a team further than the roster alone says (the worst
  // team's floor and the best team's ceiling both pull in a little, and a high OVR lifts
  // more). All-Time (a role player among legends) and Career keep the roster's weight.
  const starMode  = !isAllTime && !team.career
  const teamWP    = starMode ? 0.5 + (baseWP - 0.5) * 0.8 : baseWP
  // OVR boost: in all-time you're one role player among legends — team strength dominates
  const rawDelta  = (ovr - 82) / 17
  const boostMult = isAllTime ? 0.45 : 1.0
  const ovrBoost  = rawDelta >= 0
    ? Math.min(isAllTime ? 0.09 : starMode ? 0.30 : 0.20, rawDelta * (starMode ? 0.32 : 0.20) * boostMult)
    : Math.max(isAllTime ? -0.05 : -0.10, rawDelta * 0.10 * boostMult)
  const winProb   = Math.min(EE?.maxWP ?? (isAllTime ? 0.91 : 0.87), Math.max(0.12, teamWP + ovrBoost))

  // Season stat averages (computed from actual build attributes)
  const isBig = position === 'big'
  const a = {}
  for (const t of types) a[t] = build[t]?.val ?? 5

  const js  = a.jumpShot ?? 5,        fin = a.finishing ?? 5
  const pm  = a.playmaking ?? 5,      hnd = a.handles ?? 5
  const pas = a.passing ?? 5,         id  = a.interiorDefense ?? 5
  const reb = a.rebounding ?? 5,      pd  = a.perimeterDefense ?? 5
  const spd = a.speed ?? 5,           bnc = a.bounce ?? 5
  const sz  = a.size ?? 5,            iq  = a.basketballIQ ?? 5
  const clt = a.clutch ?? 5

  // --- composite raw scores ---
  // (another era: the jumper's share of his scoring cut to EE.jump of it, the rest of that share to finishing and size)
  const jK = EE ? EE.jump : 1, jB = 0.25 * (1 - jK), jG = 0.32 * (1 - jK)
  const scoringRaw = EE
    ? (isBig
      ? fin * (0.50 + jB * 0.7) + js * 0.25 * jK + pm * 0.15 + clt * 0.10 + sz * jB * 0.3
      : js * 0.32 * jK + fin * (0.24 + jG * 0.6) + spd * (0.18 + jG * 0.15) + sz * (0.12 + jG * 0.25) + hnd * 0.08 + clt * 0.06)
    : isBig
    ? fin * 0.50 + js  * 0.25 + pm  * 0.15 + clt * 0.10
    : js  * 0.32 + fin * 0.24 + spd * 0.18 + sz  * 0.12 + hnd * 0.08 + clt * 0.06
  const rebRaw = isBig
    ? reb * 0.55 + sz  * 0.30 + bnc * 0.10 + iq  * 0.05
    : sz  * 0.60 + bnc * 0.40
  const astRaw = isBig
    ? pm  * 0.50 + iq  * 0.35 + pas * 0.15
    : pas * 0.50 + iq  * 0.35 + hnd * 0.15
  const blkRaw = isBig
    ? sz  * 0.55 + id  * 0.28 + bnc * 0.10 + iq  * 0.07
    : sz  * 0.45 + pd  * 0.35 + bnc * 0.12 + iq  * 0.08
  const stlRaw = isBig
    ? pd  * 0.35 + iq  * 0.35 + spd * 0.30
    : pd  * 0.55 + iq  * 0.35 + spd * 0.10

  // --- per-game stats (calibrated to realistic NBA ranges) ---
  // PPG: guard 4–40+, big 5–32 (A+ build ~33.5, S tier can exceed)
  // Career: your share of the offense (a rookie next to a star scores less than the star version of you)
  const use = (team.career || team.squad) && team.usage ? team.usage : 1, useSide = 0.5 + use / 2
  const ppg = +(use * Math.max(isBig ? 5 : 4, (isBig ? -2 : -3.5) + rn(-1, 1, rand) + scoringRaw * (isBig ? 3.5 : 4.0))).toFixed(1)
  // RPG: guard 1.5–9+, big 6–15 (A+ build ~10, S tier can exceed)
  // (a career starter's boards aren't a share of the offense: he keeps them all; off the bench the minutes cost him)
  const rebSide = team.career && !team.bench ? 1 : useSide
  const rpg = +(rebSide * Math.max(isBig ? 5 : 1.5, (isBig ? 4.0 : 0.5) + rn(-0.4, 0.4, rand) + rebRaw * (isBig ? 0.82 : 0.75))).toFixed(1)
  // APG: guard 1–11+, big 0.5–11 (quadratic for steep drop-off — S-tier passer bigs reach Jokic ~11)
  const bigApgBase = astRaw >= 8
    ? Math.max(0.5, 0.125 * astRaw * astRaw - 0.375 * astRaw)
    : (3.8 * astRaw + 4.6) / 7
  // (2026-11-13, the owner: an S-playmaking big out of college averaged 8-10 assists as a rookie. In a Career a big's
  // passing is a share of the offense like his scoring: the whole usage, not half of it. A rookie point-center behind a
  // better player hands out about 4-5, grows toward 6 as the team becomes his, and only a generational one with the
  // ball for years gets near 7 (Jokic's rookie year was 2.4). Guards keep the half share: the ball is in their hands.)
  const astSide = team.career && isBig ? use : useSide
  const apg = +(astSide * Math.max(isBig ? 0.5 : 1.0, (isBig ? bigApgBase : (-1.0 + astRaw * 1.1)) + rn(-0.3, 0.3, rand))).toFixed(1)
  // SPG: 0.2–2.3+ (A+ build ~2.0, S tier can exceed)
  const spg = +(Math.max(0.2, stlRaw * 0.21 + rn(-0.1, 0.14, rand))).toFixed(1)
  // BPG: guard 0–1.3, big 0.4–3.1
  const bpg = +(Math.max(isBig ? 0.4 : 0.0, (isBig ? 0.2 : 0) + rn(-0.08, 0.15, rand) + blkRaw * (isBig ? 0.27 : 0.13))).toFixed(1)

  // --- shooting percentages ---
  // FG%: guards 43–53% (elite NBA guards ~48%), bigs 50–63% (rim-runners higher)
  const fgPct = Math.min(isBig ? 63 : 53, Math.max(isBig ? 42 : 38, Math.round(
    (isBig ? 42 : 38) + rn(-2, 2, rand) +
    (isBig
      ? fin * 0.95 + js * 0.33 + sz * 0.24 + iq * 0.16
      : js  * 0.45 + fin * 0.38 + hnd * 0.18 + iq * 0.13)
  )))
  // 3P%: F jumpshot = 0 (doesn't shoot threes); guards cap ~45 (Curry-tier), bigs cap ~41
  const threePct = js === 0 ? 0 : Math.min(isBig ? 41 : 45, Math.max(0, Math.round(
    (isBig ? 12 : 15) + rn(-2, 2, rand) +
    js  * 2.25 + (js >= 2 ? 3 : 0) +
    iq  * 0.25 +
    spd * 0.15 +
    sz  * 0.10
  )))
  // FT%: jump shot mechanics are nearly identical to free throw form; IQ for routine/pressure;
  //       handles/touch matter slightly for guards
  const ftPct = Math.min(99, Math.max(52, Math.round(
    52 + rn(-3, 3, rand) +
    js  * 2.8 +
    iq  * 1.2 +
    (isBig ? 0 : hnd * 0.5)
  )))
  rn(-1, 1, rand)   // (a draw kept so seeded seasons stay the same; it was once part of a made-up rating)

  const tovRaw   = isBig
    ? 2.0 - ((pm + iq) / 2) * 0.18 + ppg * 0.04
    : 2.6 - ((hnd + pas + iq) / 3) * 0.24 + ppg * 0.05
  const tov      = +(Math.max(0.5, Math.min(5.5, tovRaw + rn(-0.4, 0.4, rand)))).toFixed(1)

  // PER needs what the sim doesn't track, so those come from the build: how many of his shots are
  // threes (the jumper), how often he gets to the line (finishing), and the rest typical for a
  // starter or a sub at the position. Shots are solved so they add up to his points at his percentages.
  const threeShare = (js === 0 ? 0 : Math.min(0.62, isBig ? 0.03 + js * 0.03 : 0.18 + js * 0.03)) * (EE ? EE.tpaK : 1)
  const ftRate = (isBig ? 0.2 : 0.14) + fin * 0.015
  const makes = 2 * (fgPct / 100) + threeShare * (threePct / 100) + ftRate * (ftPct / 100)
  const fga = makes > 0 ? ppg / makes : 0
  const per = +Math.max(0, perOf({
    mp: team.career && team.bench ? 22 : 34, fg: fga * (fgPct / 100), fga, tp: fga * threeShare * (threePct / 100), ft: fga * ftRate * (ftPct / 100), fta: fga * ftRate,
    orb: rpg * (isBig ? 0.24 : 0.12), trb: rpg, ast: apg, stl: spg, blk: bpg, tov, pf: isBig ? 2.8 : 2.1,
  })).toFixed(1)

  // 82-game regular season with per-game data
  let wins = 0, losses = 0
  const games = []
  const gameLog = []
  let bestGame = null
  const allOpps = [...CONF_TEAMS.east, ...CONF_TEAMS.west].filter(s => s !== team.short)

  const seasonGames = team?.career && team.eraGames ? team.eraGames : 82   // (an era's season was as long as it was)
  for (let i = 0; i < seasonGames; i++) {
    const sg = script?.games[i]
    const w = sg ? sg.won : rand() < winProb
    if (w) { wins++ } else { losses++ }
    gameLog.push(w ? 'W' : 'L')

    // (an imported league, lib/era.js customHoopEnv: its own shooting moves a night's scoring, EE.pts a side)
    const loserBase = 94 + Math.floor(rand() * 22) + (EE?.pts ?? 0)
    const margin    = 3  + Math.floor(rand() * 17)
    let mySc  = sg ? sg.mySc : w ? loserBase + margin : loserBase
    const oppSc = sg ? sg.oppSc : w ? loserBase : loserBase + margin
    // (a season that already has its schedule, Career's: lib/leagueSchedule.js. The draw is still made, so the rest of the season's numbers come out the same)
    const fx = !sg ? team?.schedule?.[i] : null
    const oppShort = sg ? sg.opponent : fx ? (rand(), fx.opponent) : allOpps[Math.floor(rand() * allOpps.length)]

    let gamePts = Math.max(0, Math.round(nightPts(ppg, rand)))
    const gameReb = Math.max(0, Math.round(rpg + rn(-3, 3, rand)))
    let gameAst = Math.max(0, Math.round(apg + rn(-2, 2.5, rand)))
    // his line fits the final (lib/scoreShare.js): a huge night lifts his team's score with him, the result kept (it was
    // decided first); what still doesn't fit comes off his line. A scripted season's scores are its own: only the line fits
    const fit = fitShare({ pts: gamePts, ast: gameAst, usual: ppg, my: mySc, opp: oppSc, canWin: false, lift: !sg })
    mySc = fit.team; gamePts = fit.pts; gameAst = fit.ast

    const game = { g: i + 1, won: w, home: sg ? sg.home : fx ? (rand(), fx.home) : rand() < 0.5, opponent: oppShort, mySc, oppSc, pts: gamePts, reb: gameReb, ast: gameAst }
    games.push(game)
    if (!bestGame || gamePts > bestGame.pts) bestGame = game
  }

  const conf = EAST.has(team.short) ? 'east' : 'west'
  const { seed, standings } = script ?? simConferenceStandings(wins, team.short, conf, rand, simRatings)

  // Seeds 1-6 go directly; seeds 7-10 must survive play-in
  const playinEligible = seed <= 10
  let playoffRounds = [], champion = false

  if (script) {
    playoffRounds = script.playoffRounds
    champion = script.champion
  } else if (playinEligible) {
    const playoffWinProb = Math.min(isAllTime ? 0.89 : 0.85, winProb + 0.04)
    const po = simPlayoffs(seed, playoffWinProb, conf, standings, rand, simRatings, simConfElite)
    playoffRounds = po.rounds
    champion = po.champion
  }

  // madePlayoffs = true only if they actually reached the bracket (seed 1-6, or survived play-in)
  const playinResult = playoffRounds.find(r => r.type === 'playin')
  const madePlayoffs = seed <= 6 || (seed <= 10 && playinResult?.advanced === true)

  // MVP: highest stat score among player + candidate pool wins
  // Score = PPG + APG×1.5 + RPG×0.75
  const mvpScore = (p, a, r) => p + a * 1.5 + r * 0.75
  const playerMvpScore = mvpScore(ppg, apg, rpg)

  const classicCandidates = [
    mvpScore(31 + rand() * 4, 5  + rand() * 3, 4  + rand() * 2),  // SGA
    mvpScore(26 + rand() * 4, 8  + rand() * 3, 11 + rand() * 3),  // Jokic
    mvpScore(29 + rand() * 4, 8  + rand() * 3, 8  + rand() * 2),  // Luka
    mvpScore(23 + rand() * 5, 3  + rand() * 2, 10 + rand() * 3),  // Wemby
    mvpScore(27 + rand() * 4, 5  + rand() * 3, 11 + rand() * 2),  // Giannis
  ]

  const alltimeCandidates = [
    mvpScore(30 + rand() * 5, 5  + rand() * 3, 6  + rand() * 2),  // Jordan
    mvpScore(26 + rand() * 4, 7  + rand() * 3, 7  + rand() * 2),  // LeBron
    mvpScore(19 + rand() * 4, 11 + rand() * 3, 7  + rand() * 2),  // Magic
    mvpScore(23 + rand() * 5, 6  + rand() * 2, 9  + rand() * 3),  // Bird
    mvpScore(25 + rand() * 4, 3  + rand() * 2, 13 + rand() * 3),  // Kareem
  ]

  const candidatePool = isAllTime ? alltimeCandidates : classicCandidates
  const topCandidateScore = Math.max(...candidatePool)
  const mvp = madePlayoffs && playerMvpScore > topCandidateScore

  // DPOY: truly elite defensive stats — rare, ~8-15% of seasons
  const dpoyScore = spg * 10 + bpg * 8 + (seed <= 4 ? 4 : seed <= 8 ? 2 : 0)
  const dpoyThreshold = 26 + rand() * 10
  const dpoy = dpoyScore >= dpoyThreshold && !mvp

  const finalsRound = playoffRounds.find(r => r.type === 'series' && r.roundIndex === 3)
  const finalsOpp = finalsRound?.opponent?.short ?? null
  const finalsSeries = finalsRound ? `${finalsRound.wins}-${finalsRound.losses}` : null

  return {
    ovr, wins, losses, position,
    ppg, rpg, apg, spg, bpg, tov,
    fgPct, threePct: EE && !EE.three ? 0 : threePct, ftPct, per,
    // (threes a game he makes and takes: the shots are solved from his points above)
    ...(EE ? { tpm: +(fga * threeShare * (threePct / 100)).toFixed(1), tpa: +(fga * threeShare).toFixed(1) } : null),
    games, gameLog, bestGame,
    conference: conf, seed, madePlayoffs,
    standings, playoffRounds, champion, team,
    mvp, dpoy,
    finalsOpp, finalsSeries,
  }
}

// ─── Guard Archetype Naming ───────────────────────────────────────────────────
// Types: jumpShot, finishing, passing, handles, perimeterDefense,
//        speed, bounce, size, basketballIQ, clutch
export function getBucketGuardArchetype(ovr, build, types) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g = t => build[t]?.val ?? 0
  const js  = g('jumpShot'),     fin = g('finishing'),   pas = g('passing')
  const hnd = g('handles'),      pd  = g('perimeterDefense')
  const spd = g('speed'),        bnc = g('bounce')
  const sz  = g('size'),         iq  = g('basketballIQ'), clt = g('clutch')

  const vals   = filled.map(t => build[t].val)
  const spread = Math.max(...vals) - Math.min(...vals)
  const avg    = vals.reduce((s, v) => s + v, 0) / vals.length

  const ranked = [
    { k: 'js', v: js }, { k: 'fin', v: fin }, { k: 'pas', v: pas },
    { k: 'hnd', v: hnd }, { k: 'pd', v: pd }, { k: 'spd', v: spd },
    { k: 'bnc', v: bnc }, { k: 'sz', v: sz }, { k: 'iq', v: iq }, { k: 'clt', v: clt },
  ].sort((a, b) => b.v - a.v)

  const t1 = ranked[0].k, t2 = ranked[1].k, t3 = ranked[2].k
  const top  = k => t1 === k || t2 === k           // in top-2 attrs
  const top3 = k => t1 === k || t2 === k || t3 === k // in top-3 attrs
  const peak = k => t1 === k                        // single best attr
  const hi   = v => v >= 10
  const up   = v => v >= 9
  const good = v => v >= 8

  // True all-around: tight spread AND avg is high
  const isAllAround = spread <= 1 && avg >= 8.0

  if (ovr >= 95) {
    if (hi(js) && hi(hnd) && hi(spd))              return 'Untouchable Shot Creator'
    if (hi(hnd) && hi(pas) && hi(iq))              return 'The Architect'
    if (hi(fin) && hi(spd) && hi(bnc))             return 'Physical Phenomenon'
    if (hi(pd) && hi(js) && hi(hnd))               return 'Perfect Two-Way Guard'
    if (isAllAround)                                return 'Generational Superstar'
    if (peak('js') || top('js'))                   return 'Transcendent Scorer'
    if (peak('fin') || top('fin'))                 return 'Transcendent Athlete'
    if (peak('pas') || top('pas'))                 return 'Maestro Point Guard'
    return 'Transcendent Guard'
  }

  if (ovr >= 90) {
    if (top('js') && top('hnd') && pd < 7)         return 'Elite Shot Creator'
    if (top('pas') && top('hnd') && up(pas))       return 'Elite Playmaker'
    if (top('fin') && top('spd') && up(bnc))       return 'Explosive Slasher'
    if (top('pd') && top('js') && up(pd))          return 'Premier Two-Way Guard'
    if (top('pd') && top('hnd'))                   return 'Two-Way Maestro'
    if (top('iq') && top('pas'))                   return 'System Architect'
    if (top('js') && top('pas'))                   return 'Pass-and-Score Point'
    if (top('bnc') && top('fin') && up(spd))       return 'High-Flying Superstar'
    if (top('js') && top('pd'))                    return 'Elite 3-and-D'
    if (isAllAround)                               return 'Franchise Lead Guard'
    // Fallback by #1 attr
    if (peak('js'))  return 'Elite Scorer'
    if (peak('fin')) return 'Elite Slasher'
    if (peak('hnd')) return 'Elite Ballhandler'
    if (peak('pas')) return 'Elite Floor General'
    if (peak('pd'))  return 'Elite Perimeter Defender'
    if (peak('spd')) return 'Elite Downhill Attacker'
    return 'Superstar'
  }

  if (ovr >= 84) {
    if (top('js') && top('hnd') && pd < 7)         return 'Scoring Shot Creator'
    if (top('js') && top('pd') && good(js))        return '3-and-D Wing'
    if (top('pas') && top('iq') && up(pas))        return 'Pure Point Guard'
    if (top('fin') && top('spd') && good(bnc))     return 'Drive-First Slasher'
    if (top('bnc') && top('fin') && good(spd))     return 'High-Flying Finisher'
    if (top('hnd') && top('fin') && good(hnd))     return 'Combo Guard Slasher'
    if (top('pd') && top('spd') && up(pd))         return 'Point-of-Attack Stopper'
    if (top('js') && top('pas'))                   return 'Playshot Guard'
    if (top('iq') && top3('clt') && good(iq))     return 'Clutch IQ Player'
    if (top('spd') && top('bnc') && pd < 6)        return 'Freak Athlete'
    if (isAllAround)                               return 'Complete Two-Way'
    // Fallback by #1 attr
    if (peak('js'))  return 'Sharpshooter'
    if (peak('fin')) return 'Slasher'
    if (peak('hnd')) return 'Ballhandler'
    if (peak('pas')) return 'Playmaker'
    if (peak('pd'))  return 'Perimeter Stopper'
    if (peak('spd')) return 'Downhill Attacker'
    if (peak('bnc')) return 'Athletic Wing'
    if (peak('iq'))  return 'Cerebral Playmaker'
    return 'Star'
  }

  if (ovr >= 76) {
    if (peak('js') && up(js) && pd >= 7)           return '3-and-D Specialist'
    if (peak('js') && up(js))                      return 'Sharpshooter'
    if (top('fin') && top('spd') && good(fin))     return 'Athletic Finisher'
    if (top('bnc') && top('fin'))                  return 'High-Flying Slasher'
    if (peak('pas') && up(pas))                    return 'Pass-First Floor General'
    if (peak('pd') && up(pd) && spd >= 7)          return 'Perimeter Lockdown'
    if (top('hnd') && top('pas') && good(hnd))     return 'Ball-Dominant Guard'
    if (top('js') && top('pd'))                    return '3-and-D Role Player'
    if (peak('iq') && good(iq))                    return 'Heady Playmaker'
    if (top('spd') && top('bnc') && spd >= 9)      return 'Speed Demon'
    if (isAllAround)                               return 'Versatile Starter'
    // Fallback by #1 attr
    if (peak('js'))  return 'Off-Ball Scorer'
    if (peak('fin')) return 'Rim Runner'
    if (peak('hnd')) return 'Ballhandler'
    if (peak('pas')) return 'Facilitator'
    if (peak('pd'))  return 'Defensive Specialist'
    if (peak('spd')) return 'Athletic Slasher'
    if (peak('bnc')) return 'Athletic Starter'
    if (peak('iq'))  return 'Cerebral Veteran'
    return 'Solid Starter'
  }

  if (ovr >= 68) {
    if (peak('js') && up(js) && pd >= 7)           return 'Catch-and-Shoot Specialist'
    if (peak('js') && good(js))                    return 'Corner Three Specialist'
    if (peak('fin') && good(fin) && bnc >= 8)      return 'High-Energy Rim Runner'
    if (peak('fin') && good(fin))                  return 'Slashing Role Player'
    if (peak('pd') && good(pd))                    return 'Defensive Stopper'
    if (peak('hnd') && good(hnd))                  return 'Handles Backup'
    if (peak('spd') && spd >= 9)                   return 'Explosive Athlete'
    if (peak('bnc') && bnc >= 9)                   return 'High-Motor Athlete'
    if (spread >= 5)                               return 'Specialist Guard'
    if (isAllAround)                               return 'Rotational Piece'
    // Fallback by #1 attr
    if (peak('js'))  return 'Spot-Up Shooter'
    if (peak('fin')) return 'Slashing Backup'
    if (peak('pas')) return 'Passing-First Backup'
    if (peak('iq'))  return 'Smart Role Player'
    return 'Bench Contributor'
  }

  return 'G-League Candidate'
}

// ─── Big Archetype Naming ─────────────────────────────────────────────────────
// Types: jumpShot, finishing, playmaking, interiorDefense,
//        rebounding, speed, bounce, size, basketballIQ, clutch
export function getBucketBigArchetype(ovr, build, types) {
  const filled = types.filter(t => build[t])
  if (!filled.length) return 'Spin to start building'
  const rem = types.length - filled.length
  if (rem > 0) return `${rem} attribute${rem !== 1 ? 's' : ''} remaining`

  const g = t => build[t]?.val ?? 0
  const js  = g('jumpShot'),        fin  = g('finishing'),   pm  = g('playmaking')
  const id  = g('interiorDefense'), reb  = g('rebounding')
  const spd = g('speed'),           bnc  = g('bounce'),      sz  = g('size')
  const iq  = g('basketballIQ'),    clt  = g('clutch')

  const vals   = filled.map(t => build[t].val)
  const spread = Math.max(...vals) - Math.min(...vals)
  const avg    = vals.reduce((s, v) => s + v, 0) / vals.length

  const ranked = [
    { k: 'js', v: js }, { k: 'fin', v: fin }, { k: 'pm', v: pm },
    { k: 'id', v: id }, { k: 'reb', v: reb }, { k: 'spd', v: spd },
    { k: 'bnc', v: bnc }, { k: 'sz', v: sz }, { k: 'iq', v: iq }, { k: 'clt', v: clt },
  ].sort((a, b) => b.v - a.v)

  const t1 = ranked[0].k, t2 = ranked[1].k, t3 = ranked[2].k
  const top  = k => t1 === k || t2 === k
  const top3 = k => t1 === k || t2 === k || t3 === k
  const peak = k => t1 === k
  const hi   = v => v >= 10
  const up   = v => v >= 9
  const good = v => v >= 8

  const isAllAround = spread <= 1 && avg >= 8.0
  const stretch = js >= 8

  if (ovr >= 95) {
    if (hi(js) && hi(fin) && hi(id))               return 'Unstoppable Two-Way Big'
    if (hi(fin) && hi(reb) && hi(id))              return 'Dominant Anchor'
    if (hi(pm) && hi(iq) && hi(js))                return 'Unicorn Point-Center'
    if (hi(fin) && hi(sz) && hi(reb))              return 'Old-School Colossus'
    if (hi(spd) && hi(bnc) && hi(fin))             return 'Positionless Freak'
    if (isAllAround)                               return 'Generational'
    if (peak('js') || top('js'))                   return 'Transcendent Stretch'
    if (peak('fin') || top('fin'))                 return 'Transcendent Post Scorer'
    if (peak('id') || top('id'))                   return 'Transcendent Rim Protector'
    return 'Transcendent'
  }

  if (ovr >= 90) {
    if (top('fin') && top('bnc') && up(fin))       return 'High-Flying Post Beast'
    if (top('id') && top('reb') && up(sz))         return 'Elite Rim Protector'
    if (top('js') && top('id') && good(js))        return 'Stretch-and-Protect Anchor'
    if (top('fin') && top('reb') && up(fin))       return 'Double-Double Machine'
    if (top('pm') && top('js') && good(pm))        return 'Playmaking Stretch Big'
    if (top('id') && top('pm') && up(id))          return 'Elite Two-Way Big'
    if (top('js') && top('pm') && stretch)         return 'Pick-and-Pop Maestro'
    if (top('fin') && top('id'))                   return 'Inside-Out Threat'
    if (top('bnc') && top('spd') && top3('fin'))   return 'Modern Athletic Big'
    if (isAllAround)                               return 'Franchise Cornerstone'
    // Fallback by #1 attr
    if (peak('js'))  return 'Elite Stretch'
    if (peak('fin')) return 'Elite Post Scorer'
    if (peak('id'))  return 'Elite Rim Protector'
    if (peak('reb')) return 'Elite Glass Cleaner'
    if (peak('pm'))  return 'Elite Playmaker'
    if (peak('bnc')) return 'Elite Athlete'
    return 'Superstar'
  }

  if (ovr >= 84) {
    if (top('bnc') && top('fin') && good(bnc) && good(fin)) return 'High-Flying Slasher'
    if (top('js') && top('pm') && good(js))        return 'Pick-and-Pop Playmaker'
    if (top('fin') && top('id') && good(fin))      return 'Two-Way Post Scorer'
    if (top('id') && top('reb') && good(id))       return 'Glass-Eating Anchor'
    if (top('reb') && top('fin') && good(reb))     return 'Putback Machine'
    if (top('spd') && top('bnc') && good(spd))     return 'Switchable Athlete'
    if (top('pm') && top('iq') && good(pm))        return 'Cerebral Playmaker'
    if (top('js') && stretch && top3('id'))        return 'Floor-Spacing Shot Blocker'
    if (top('fin') && top3('spd') && good(fin))    return 'Mobile Post Scorer'
    if (isAllAround)                               return 'Versatile Two-Way'
    // Fallback by #1 attr
    if (peak('js'))  return 'Stretch Four'
    if (peak('fin')) return 'Post Scorer'
    if (peak('id'))  return 'Defensive Anchor'
    if (peak('reb')) return 'Rebounding Monster'
    if (peak('bnc')) return 'Vertical Threat'
    if (peak('pm'))  return 'Playmaking Center'
    if (peak('spd')) return 'Mobile Forward'
    if (peak('sz'))  return 'Towering Presence'
    if (peak('iq'))  return 'High-IQ Veteran'
    return 'Star'
  }

  if (ovr >= 76) {
    if (peak('js') && up(js) && id >= 7)           return 'Stretch-and-Protect'
    if (peak('js') && up(js))                      return 'Pick-and-Pop Stretch'
    if (top('id') && top('reb') && good(id))       return 'Defensive Specialist Big'
    if (top('bnc') && top('fin') && good(bnc))     return 'High-Flying Finisher Big'
    if (peak('fin') && up(fin))                    return 'Post Finisher'
    if (peak('reb') && up(reb))                    return 'Glass Cleaner'
    if (top('spd') && top('bnc') && good(spd))     return 'Switchable Athlete'
    if (peak('pm') && up(pm))                      return 'Facilitating Center'
    if (peak('id') && up(id))                      return 'Rim Protector'
    if (top('sz') && sz >= 9)                      return 'Bruising Big'
    if (isAllAround)                               return 'Balanced Power Forward'
    // Fallback by #1 attr
    if (peak('js'))  return 'Stretch Forward'
    if (peak('fin')) return 'Post Scorer'
    if (peak('id'))  return 'Interior Defender'
    if (peak('reb')) return 'Board Crasher'
    if (peak('bnc')) return 'Athlete'
    if (peak('spd')) return 'Mobile Forward'
    if (peak('pm'))  return 'Playmaker'
    if (peak('iq'))  return 'Heady Veteran'
    return 'Solid'
  }

  if (ovr >= 68) {
    if (peak('js') && up(js))                      return 'Floor-Spacing Specialist'
    if (peak('reb') && up(reb))                    return 'Rebounding Machine'
    if (peak('id') && up(id))                      return 'Interior Enforcer'
    if (top('bnc') && top('fin') && good(bnc))     return 'Above-the-Rim Finisher'
    if (peak('fin') && good(fin))                  return 'Hustle Finisher'
    if (spread >= 5)                               return 'Specialist'
    if (isAllAround)                               return 'Versatile Role Player'
    if (peak('js'))  return 'Spot-Up Shooter'
    if (peak('fin')) return 'Blue-Collar Finisher'
    if (peak('id'))  return 'Defensive Reserve'
    if (peak('reb')) return 'Energy Rebounder'
    if (peak('bnc')) return 'Lob Threat'
    return 'Bench Piece'
  }

  return 'G-League Candidate'
}
