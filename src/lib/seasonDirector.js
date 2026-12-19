// The season director: turns a pre-simulated season into one you steer.
//
// The engines simulate a whole season up front. The director reveals it game by
// game and, at each Moment, lets the player choose; the rest of the season is
// re-simulated with the new inputs (traits ±1, team off/def, a missed game) and
// spliced in from that point. Counting totals are re-added from the spliced
// games, rate stats come from the last run, and at the end the playoffs are
// drawn from a run whose record matches the one the player actually posted.
// Along the way it spots milestones and records and writes the headlines.

import { seeded } from './rng'
import { MILESTONES, RECORDS, headlineFor, recordsFor, recSpot } from './seasonFacts'
import { pickScenario, INJURY_CARDS, hasLife } from './scenarios'
import { kTotals } from './kicks'

// Per position: which season fields are sums of which game fields, and how a
// "best game" is scored (same formulas as the engines).
const COUNTS = {
  nfl: {
    qb: { seasonPassYds: 'passYds', seasonTDs: 'tds', seasonINTs: 'ints', seasonRushYds: 'rushYds', seasonRushTDs: 'rushTDs', seasonSacks: 'sacks' },
    rb: { seasonRushYds: 'rushYds', seasonRushTDs: 'rushTDs', seasonCarries: 'carries', seasonRecYds: 'recYds', seasonRecTDs: 'recTDs', seasonRecs: 'recs', seasonFumbles: 'fumbles' },
    wr: { seasonRecs: 'rec', seasonRecYds: 'recYds', seasonRecTDs: 'recTDs', seasonTargets: 'targets', seasonDrops: 'drops' },
    te: { seasonRecs: 'rec', seasonRecYds: 'recYds', seasonRecTDs: 'recTDs', seasonTargets: 'targets', seasonDrops: 'drops' },
    db: { seasonINTs: 'ints', seasonPBUs: 'pbus', seasonTackles: 'tackles', seasonTFL: 'tfl', seasonFF: 'ff', seasonPickSixes: 'pickSixes', seasonTgtA: 'tgtA', seasonCmpA: 'cmpA', seasonYdsA: 'ydsA', seasonTdA: 'tdA' },   // (the coverage four: a career DB's games carry them, lib/career.js careerPicks)
    dl: { seasonSacks: 'sacks', seasonTFL: 'tfl', seasonTackles: 'tackles', seasonQBHits: 'qbHits', seasonFF: 'ff', seasonFR: 'fr', seasonPBUs: 'pbus', seasonSafeties: 'safeties' },
    lb: { seasonTackles: 'tackles', seasonTFL: 'tfl', seasonSacks: 'sacks', seasonQBHits: 'qbHits', seasonPDs: 'pds', seasonINTs: 'ints', seasonPickSixes: 'pickSixes', seasonFF: 'ff', seasonFR: 'fr', seasonMissed: 'missed' },
    ol: { seasonPressures: 'pressures', seasonSacksAllowed: 'sacks', seasonPenalties: 'penalties', seasonPancakes: 'pancakes' },
    // (a kicker's percentage, longest and ranges are read off the games' kicks in D.totals)
    k: { seasonFGM: 'fgm', seasonFGA: 'fga', seasonXPM: 'xpm', seasonXPA: 'xpa', seasonPoints: 'pts', seasonGW: 'gw', seasonCostly: 'cost', seasonClutchM: 'cm', seasonClutchA: 'ca' },
  },
  // soccer: a striker's league matches (app and gs are 0/1: an appearance, a start)
  soccer: {
    st: { seasonGoals: 'goals', seasonAssists: 'assists', seasonShots: 'shots', seasonSOT: 'sot', seasonXG: 'xg', seasonMins: 'mins', seasonBCM: 'bcm', seasonPens: 'pens', seasonApps: 'app', seasonStarts: 'gs' },
  },
}
const BEST = {
  qb: g => g.passYds * .15 + g.tds * 12 + (g.ints === 0 ? 4 : 0) + (g.rating ?? 0) * .1,
  rb: g => g.rushYds * .14 + (g.rushTDs + g.recTDs) * 15 + g.recYds * .08 - g.fumbles * 8,
  wr: g => g.recYds * .16 + g.recTDs * 14 + g.rec * 1.5,
  te: g => g.recYds * .16 + g.recTDs * 14 + g.rec * 1.5,
  db: g => g.ints * 5 + g.pickSixes * 6 + g.pbus * 1.5 + g.tackles * .3 + g.tfl * 1.2 + g.ff * 3,
  dl: g => g.sacks * 5 + g.safeties * 6 + g.ff * 3.5 + g.fr * 2.5 + g.tfl * 1.2 + g.qbHits * .8 + g.pbus + g.tackles * .3,
  lb: g => g.pickSixes * 7 + g.ints * 4.5 + g.sacks * 3.5 + g.ff * 3 + g.fr * 2.5 + g.tfl * 1.4 + g.pds + g.qbHits * .6 + g.tackles * .45,
  ol: g => g.pancakes * 1.5 - g.sacks * 4 - g.pressures * 1.2 - g.penalties * 2 + (g.won ? 1.5 : 0),
  k: g => (g.pts ?? 0) + (g.gw ?? 0) * 6 + (g.long >= 55 ? 3 : g.long >= 50 ? 1.5 : 0) - ((g.fga ?? 0) - (g.fgm ?? 0)) * 5 - ((g.xpa ?? 0) - (g.xpm ?? 0)) * 4 - (g.cost ?? 0) * 6,
  guard: g => g.pts, big: g => g.pts,
  st: g => (g.goals ?? 0) * 10 + (g.assists ?? 0) * 5 + (g.rating ?? 0) * 1.5 + (g.won ? 2 : 0),
}
// How a game reads for a hot or cold stretch (Career's HOT STREAK, COLD STRETCH, HOT HAND): the numbers a
// coach would point to at each position, higher is better. A DB's coverage counts (the yards and touchdowns he
// gives up), an OL's sacks and pressures allowed count against him. (Other sports: the best-game score.)
const wrForm = g => g.recYds * .1 + g.recTDs * 6 + g.rec * .5 - (g.drops ?? 0)
const bucketForm = g => g.pts + (g.reb ?? 0) * .7 + (g.ast ?? 0) * .9
const FORM = {
  qb: g => g.passYds * .04 + g.tds * 4 - g.ints * 4.5 + (g.rushYds ?? 0) * .04 + (g.rushTDs ?? 0) * 4 - (g.sacks ?? 0) * .5,
  rb: g => g.rushYds * .1 + (g.rushTDs + (g.recTDs ?? 0)) * 6 + (g.recYds ?? 0) * .1 - (g.fumbles ?? 0) * 4,
  wr: wrForm, te: wrForm,
  db: g => g.ints * 5 + (g.pickSixes ?? 0) * 6 + (g.pbus ?? 0) * 1.5 + (g.tackles ?? 0) * .3 + (g.tfl ?? 0) + (g.ff ?? 0) * 3 - (g.ydsA ?? 0) * .06 - (g.tdA ?? 0) * 4,
  dl: g => g.sacks * 5 + (g.safeties ?? 0) * 6 + (g.ff ?? 0) * 3.5 + (g.fr ?? 0) * 2 + (g.tfl ?? 0) * 1.2 + (g.qbHits ?? 0) * .8 + (g.pbus ?? 0) + (g.tackles ?? 0) * .3,
  lb: g => BEST.lb(g) - (g.missed ?? 0),
  ol: g => g.pancakes * 1.5 - g.sacks * 4 - g.pressures * 1.2 - g.penalties * 2,
  k: g => BEST.k(g),
  guard: bucketForm, big: bucketForm,
}
// How the stat line for a game reads in a headline
export const GAME_LINE = {
  qb: g => `${g.passYds} yds, ${g.tds} TD`, rb: g => `${g.rushYds} rush yds, ${g.rushTDs + (g.recTDs ?? 0)} TD${g.retTDs ? ', kick return TD' : ''}`,
  // (a two-way player's defense rides on the game as g.def: lib/career.js twoWaySim)
  wr: g => `${g.rec} rec, ${g.recYds} yds${g.recTDs ? `, ${g.recTDs} TD` : ''}${g.retTDs ? ', kick return TD' : ''}${g.def && !g.sat ? `, ${g.def.tackles} TKL${g.def.ints ? `, ${g.def.ints} INT` : ''}${g.def.pbus ? `, ${g.def.pbus} PD` : ''}` : ''}`, te: g => `${g.rec} rec, ${g.recYds} yds${g.recTDs ? `, ${g.recTDs} TD` : ''}`,
  db: g => `${g.tackles} TKL${g.ints ? `, ${g.ints} INT` : ''}${g.pbus ? `, ${g.pbus} PD` : ''}`, dl: g => `${g.sacks} sack${g.sacks === 1 ? '' : 's'}, ${g.tackles} TKL${g.ff ? `, ${g.ff} FF` : ''}`,
  lb: g => `${g.tackles} TKL${g.sacks ? `, ${g.sacks} sack${g.sacks === 1 ? '' : 's'}` : ''}${g.ints ? `, ${g.ints} INT` : ''}${g.ff ? `, ${g.ff} FF` : ''}`,
  // (a Career playoff game keeps a lineman's sacks as sacksA: read either, never "undefined sacks allowed")
  ol: g => { const sk = g.sacks ?? g.sacksA ?? 0, pk = g.pancakes ?? 0; return `${pk} pancake${pk === 1 ? '' : 's'}, ${sk} sack${sk === 1 ? '' : 's'} allowed` },
  k: g => `${g.fgm}-for-${g.fga}${g.long ? `, long ${g.long}` : ''}${g.gw ? ', the game-winner' : ''}`,
  guard: g => `${g.pts} pts, ${g.reb} reb, ${g.ast} ast`, big: g => `${g.pts} pts, ${g.reb} reb, ${g.ast} ast`,
  st: g => (g.goals ? `${g.goals === 3 ? 'a hat-trick' : `${g.goals} goal${g.goals === 1 ? '' : 's'}`}${g.assists ? `, ${g.assists} assist${g.assists === 1 ? '' : 's'}` : ''}` : g.assists ? `${g.assists} assist${g.assists === 1 ? '' : 's'}` : `${g.shots ?? 0} shot${g.shots === 1 ? '' : 's'}`),
}
const BIG_GAME = { k: g => g.gw >= 1 || (g.fgm >= 4 && g.fga === g.fgm) || (g.long >= 58 && g.fga === g.fgm), qb: g => g.passYds >= 330 || g.tds >= 4, rb: g => g.rushYds >= 140 || g.rushTDs + (g.recTDs ?? 0) >= 3, wr: g => g.recYds >= 130 || g.recTDs >= 2, te: g => g.recYds >= 100 || g.recTDs >= 2, db: g => g.ints >= 2 || g.pickSixes >= 1, dl: g => g.sacks >= 2 || g.ff >= 2 || g.safeties >= 1, lb: g => g.tackles >= 13 || g.ints >= 1 || g.sacks >= 2 || g.ff >= 2, ol: g => g.pancakes >= 6 && g.sacks === 0, guard: g => g.pts >= 38, big: g => g.pts >= 35 || g.reb >= 18, st: g => g.goals >= 3 || (g.goals >= 2 && g.assists >= 1) }
const BUST_GAME = { k: g => g.cost >= 1 || g.fga - g.fgm >= 2, qb: g => g.ints >= 3 || g.passYds < 150, rb: g => g.rushYds < 40, wr: g => g.recYds < 30, te: g => g.recYds < 20, db: g => false, dl: g => g.sacks === 0 && g.tfl === 0 && g.qbHits === 0 && g.tackles <= 1, lb: g => g.tackles <= 2 && g.missed >= 2, ol: g => g.sacks >= 3, guard: g => g.pts < 10, big: g => g.pts < 8, st: g => !!g.gs && !g.goals && !g.assists && (g.rating ?? 7) < 6.2 }

// A sport that loads on its own brings its season's shape (baseball's: lib/careerBaseball.js): its stat lines, the
// game a team plays without him, its own totals and its playoff line
const OWN = {}
// A game read the way a coach reads it, for Career's path (lib/careerGrade.js): the form score at his position (higher
// is better), and whether it was a big game or a bad one. Read-only views of the tables above; nothing here moves a sim.
export const gameForm = (pos, g) => { const f = FORM[pos] ?? BEST[pos]; if (!f || !g) return null; const v = f(g); return Number.isFinite(v) ? v : null }
export const bigGame = (pos, g) => { try { return !!BIG_GAME[pos]?.(g) } catch { return false } }
export const bustGame = (pos, g) => { try { return !!BUST_GAME[pos]?.(g) } catch { return false } }
export function registerDirector(sport, { counts = {}, best = {}, line = {}, big = {}, bust = {}, ...rest } = {}) {
  COUNTS[sport] = counts; Object.assign(BEST, best); Object.assign(GAME_LINE, line); Object.assign(BIG_GAME, big); Object.assign(BUST_GAME, bust)
  OWN[sport] = rest
}
const clampVal = v => Math.max(1, Math.min(11, v))
function applyMods(build, team, mods) {
  const b = { ...build }
  for (const [t, d] of Object.entries(mods.attr || {})) if (b[t]) b[t] = { ...b[t], val: clampVal(b[t].val + d) }
  const t = { ...team }
  if (mods.team?.off) t.off = (t.off ?? 5) + mods.team.off
  if (mods.team?.def) t.def = (t.def ?? 5) + mods.team.def
  // (basketball outside Career rates a team from its own table, so it reads the change itself)
  t.offMod = mods.team?.off ?? 0
  t.defMod = mods.team?.def ?? 0
  return { build: b, team: t }
}
const addMods = (a, b) => ({
  attr: Object.entries(b.attr || {}).reduce((acc, [t, d]) => ({ ...acc, [t]: (acc[t] || 0) + d }), { ...(a.attr || {}) }),
  team: { off: (a.team?.off || 0) + (b.team?.off || 0), def: (a.team?.def || 0) + (b.team?.def || 0) },
})
const NO_MODS = { attr: {}, team: { off: 0, def: 0 } }

export const MOMENTS_OFF_KEY = 'bap_moments_off'
// off unless he turned them on (owner 12-18: key moments default to off); '0' = on, set only by the switch
export const momentsOff = () => { try { return localStorage.getItem(MOMENTS_OFF_KEY) !== '0' } catch { return true } }
export const setMomentsOff = off => { try { localStorage.setItem(MOMENTS_OFF_KEY, off ? '1' : '0') } catch {} }
// always: the moments can't be switched off (Career: they're the mode)
// locked: no moments, and the season stays exactly the one simulated (Salary Cap: its score and
// stats went on the day's board when it was locked in, and View Results replays that same season)
// onFinal (soccer's Career): the booked season again from the games as played (the table, the awards)
// judge (a Career in another era): a game line read on today's scale, where the big-game and quiet-game bars are
// oppName: how an opponent reads in a headline (the one-off baseball page: a club's nickname, not its code)
export function createDirector({ sport, pos, build, team, simFn, base, seed = Math.random().toString(36).slice(2, 8), name = 'Guest', attrMap = {}, types = [], always = false, locked = false, recordBook = null, careerMarks = null, deals = null, made = null, injuryOdds = null, onFinal = null, oppName = null, career = null, pre = null, records = null, teamRecords = null, clubName = null, judge = null, say = null, shape = null }) {
  const isBucket = sport === 'bucket'
  // (say: a Career in another era, lib/era.js eraSay: a headline in the words of that season)
  const sayIt = t => (say ? say(t) : t)
  // soccer: a match can be drawn, a season is 34-38 matchweeks, and the table counts points
  const isSoccer = sport === 'soccer'
  const X = OWN[sport] ?? null
  // (how many wins the run that books the season may be off the record: baseball's 162 games, two; the booked season's
  // record is the games' own either way, and whether it made the playoffs is still the qualifying run's, exactly)
  const tol = X?.tol ?? 0
  const total = base.games.length
  // two or three decisions in the regular season, at weeks that change every
  // season (seeded, so a saved season picks back up the same), kept apart from
  // each other; one more before the playoffs (only if you're in)
  const rs = seeded(`stops-${seed}`)
  const want = X?.stops ? X.stops.want(rs) : 2 + (rs() < 0.4 ? 1 : 0)
  // (soccer's short season, the Champions League's eight league phase matches: football's spacing)
  const shortSoccer = isSoccer && total < 20
  const lo = X?.stops ? X.stops.lo : isBucket ? 8 : shortSoccer ? 2 : isSoccer ? 4 : 2, hi = total - (X?.stops ? X.stops.end : isBucket ? 6 : shortSoccer ? 2 : isSoccer ? 4 : 2), gap = X?.stops ? X.stops.gap : isBucket ? 14 : shortSoccer ? 3 : isSoccer ? 8 : 3
  const weeks = []
  for (let tries = 0; weeks.length < want && tries < 200 && hi > lo; tries++) {
    const w = lo + Math.floor(rs() * (hi - lo + 1))
    if (weeks.every(x => Math.abs(x - w) >= gap)) weeks.push(w)
  }
  let stops = weeks.sort((a, b) => a - b).map((at, i) => ({ i, at, kind: 'season', total }))
  // Career (football, basketball): two more stops a season for the cards about the career
  // and the team (scenarios.js, the LIFE bank). Their own seeded weeks, drawn after the ones above and never on
  // one of them (nor the week beside it, while there is room), so every decision above falls where it always did.
  // `life` on the stop: no in-game moment there, and only those cards.
  if (career && hasLife(sport)) {
    const rl = seeded(`life-${seed}`)
    const n = 2, lo2 = isBucket ? 5 : 1, hi2 = total - (isBucket ? 5 : 1), own = isBucket ? 16 : 4, near = isBucket ? 3 : 2
    const life = []
    for (let tries = 0; life.length < n && tries < 300 && hi2 > lo2; tries++) {
      const w = lo2 + Math.floor(rl() * (hi2 - lo2 + 1)), room = tries < 200 ? near : 1
      if (life.every(x => Math.abs(x - w) >= own) && stops.every(x => Math.abs(x.at - w) >= room)) life.push(w)
    }
    stops = [...stops, ...life.map(at => ({ at, kind: 'season', total, life: true }))].sort((a, b) => a.at - b.at).map((x, i) => ({ ...x, i }))
  }
  stops.push({ i: stops.length, at: total, kind: 'playoffs', total })
  // (the clean build, lib/appTerms.js, names teams by their place: it gets the full name, which it can always read,
  // where a nickname alone may be one two schools share, like Tigers)
  // (a Career in another era, clubName: in the app a bare nickname would be read as TODAY's club, Colts as Indianapolis)
  const fullNames = (globalThis.__appClean === true || (!!globalThis.__appSafe && !!clubName)) && !isSoccer
  const teamNick = (fullNames && team?.name ? team.name : X?.nick ? X.nick(team) : isSoccer ? team?.name : team?.name?.split(' ').slice(-1)[0]) ?? 'Guest'
  const r = seeded(`director-${seed}`)
  // Injury cards are rare in a one-off season: decided up front, one at most, so they aren't simply
  // whichever card is left at a stop. (Career: injuryOdds, from the player's durability; without them, as before)
  const injuryRoll = seeded(`injury-${seed}`)
  const rated = !!injuryOdds
  const seasonInjury = rated ? injuryRoll() < injuryOdds.season : always || injuryRoll() < 0.2
  const playoffInjury = rated ? injuryRoll() < injuryOdds.playoffs : always || injuryRoll() < 0.1

  const D = {
    sport, pos, total, stops, seed, name, teamNick,
    games: base.games.map(g => ({ ...g })),
    locked: [],                   // games a moment decided: never re-simulated
    cum: NO_MODS,                 // modifiers in force for the rest of the season
    windows: [],                  // [{ from, to, mods }] temporary ones
    playoffMods: NO_MODS,
    last: base,                   // the latest full run (rate stats come from here)
    moments: [],                  // resolved: { stop, moment, option, outcome }
    milestones: [], records: [], headlines: [],
    seen: new Set(), fired: new Set(),
    finalized: false, final: null,
    xp: 0, sat: [],
    deals,                        // Career: who the front office can trade for, and what he does to the team
    pre,                          // Career, traded at the deadline: { k, wins, losses }, the new team's record over the k games before he got there
    career,                       // Career: (k, next game) => where the career stands, for the LIFE cards (lib/career.js lifeView)
  }

  // (an era Career: the season's own games held to the day's ceilings from the start, the same as every re-draw is,
  // so the first moment doesn't change his numbers on its own: owner 12-19, "points fall about 20 after the first key
  // moment". A season picked back up from a save keeps its saved games: D.restore)
  if (shape) shape(D.games, 0, [])

  const fixedRunMods = at => {
    // mods in force at game index `at`: cumulative + any window covering it
    let m = D.cum
    for (const w of D.windows) if (at >= w.from && at < w.to) m = addMods(m, w.mods)
    return m
  }
  const runWith = (mods, tag) => {
    const { build: b, team: t } = applyMods(build, team, mods)
    return simFn(b, t, `${seed}-${tag}`)
  }
  // Re-simulate everything from `from` with whatever mods apply in each stretch
  // a hot or cold stretch (a window with a lean: + hot, - cold): which way the games at `i` lean, all told
  const leanAt = i => Math.sign(D.windows.reduce((s, w) => s + (w.lean && i >= w.from && i < w.to ? w.lean : 0), 0))
  // the names a game carries from the decisions in force for it (the schedule shows them)
  // (a hot or cold label only where the games lean its way: Hot Hand over a cold stretch reads hot)
  const tagsAt = i => { const n = leanAt(i); return [...new Set(D.windows.filter(w => w.tag && i >= w.from && i < w.to && !(w.lean && Math.sign(w.lean) !== n)).map(w => w.tag))] }
  // A hot or cold stretch, games a to z: each game is drawn twice at the same ratings and the better (hot)
  // or worse (cold) kept, so the stretch reads the way it's labelled. Every draw is a real game from the
  // engine, so the box score holds together. His normal game is the higher (hot) or lower (cold) of two
  // marks: the draws' average at these ratings, and the season's other games as they stand. A game that
  // doesn't clear it is drawn again, then the stretch's weakest, until the stretch sits half a game's
  // spread past it (or MAX draws): above it on a hot run, below it on a cold one, every game.
  const MAX_DRAWS = 12
  const leaned = (run, mods, key, a, z, lean) => {
    const score = FORM[pos] ?? BEST[pos]
    const idx = []
    for (let i = a; i < z; i++) if (!D.sat.includes(i) && !D.locked.includes(i) && run.games[i]) idx.push(i)
    if (!score || !idx.length) return null
    const runs = [run]
    const draw = j => runs[j] ?? (runs[j] = runWith(mods, `${key}-s${j}`))
    const val = g => lean * score(g)   // (higher reads the way the stretch leans)
    const fits = g => (lean > 0 ? !BUST_GAME[pos]?.(judge ? judge(g) : g) : !BIG_GAME[pos]?.(judge ? judge(g) : g))
    const all = [draw(0), draw(1)].flatMap(x => x.games.map(score)).filter(Number.isFinite)
    const mean = all.reduce((s, v) => s + v, 0) / Math.max(1, all.length)
    const sd = Math.sqrt(all.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, all.length))
    const seen = D.games.filter((g, i) => (i < a || i >= z) && !g.sat && !leanAt(i)).map(score).filter(Number.isFinite)
    const mark = seen.length ? lean * Math.max(lean * mean, lean * (seen.reduce((s, v) => s + v, 0) / seen.length)) : lean * mean
    // per game: the best of its first n draws (a game that fits the stretch, then the number)
    const n = Object.fromEntries(idx.map(i => [i, 2]))
    const best = i => { let b = null; for (let j = 0; j < n[i]; j++) { const g = draw(j).games[i]; if (g && (!b || fits(g) > fits(b) || (fits(g) === fits(b) && val(g) > val(b)))) b = g } return b }
    const pick = Object.fromEntries(idx.map(i => [i, best(i)]))
    for (const i of idx) while (val(pick[i]) < lean * mark && n[i] < MAX_DRAWS) { n[i]++; pick[i] = best(i) }
    for (;;) {
      const got = idx.reduce((s, i) => s + val(pick[i]), 0) / idx.length
      if (got >= lean * mark + 0.5 * sd) break
      const open = idx.filter(i => n[i] < MAX_DRAWS)
      if (!open.length) break
      const w = open.reduce((p, q) => (val(pick[q]) < val(pick[p]) ? q : p))
      n[w]++; pick[w] = best(w)
    }
    return pick
  }
  const resplice = from => {
    const edges = new Set([from, total, ...D.windows.flatMap(w => [w.from, w.to])].filter(x => x >= from && x <= total))
    const cuts = [...edges].sort((a, b) => a - b)
    for (let c = 0; c < cuts.length - 1; c++) {
      const a = cuts[c], z = cuts[c + 1]
      const mods = fixedRunMods(a)
      const key = `${a}-${z}-${r().toString(36).slice(2, 6)}`
      const run = runWith(mods, key)
      D.last = run
      const lean = leanAt(a)
      const pick = lean ? leaned(run, mods, key, a, z, lean) : null
      for (let i = a; i < z; i++) {
        if (D.sat.includes(i) || D.locked.includes(i)) continue
        const tags = tagsAt(i)
        D.games[i] = { ...(pick?.[i] ?? run.games[i]), wk: base.games[i].wk, g: base.games[i].g, ...(tags.length ? { tags } : {}) }
      }
    }
    if (D.calmed) calm(from)
    // (shape: a Career in another era holds the season under the ceilings of that day, lib/era.js eraShape)
    if (shape) shape(D.games, from, D.locked)
  }
  // Quiet runs nobody labelled (Career). A defender's line, and a receiver's, is lopsided: most games are quiet and
  // the season's numbers come in a few big ones, so three quiet games in a row turned up three to five times as
  // often as three big ones, on top of the COLD STRETCH, and a hot season still felt cold. Outside any stretch with
  // a name, when a third quiet game in a row (under half a spread below his normal one) would come, it is often drawn
  // again: the more lopsided his line at these ratings, the more often, so quiet runs come about as often as big
  // ones (a line that is even, or close to it, a quarterback's, keeps its runs as they were). Every draw is a real game.
  const calm = from => {
    const score = BEST[pos]   // (the line he reads in the log: a corner's targets and yards allowed aren't on it)
    if (!score || from >= total || sport !== 'nfl') return   // (football: basketball's runs already come about even)
    const key = `calm-${from}-${r().toString(36).slice(2, 6)}`
    // (a decision's own stretch counts, its grades stay in the draw; a hot or cold stretch, and a game a moment decided, stay as they are)
    const free = i => !D.sat.includes(i) && !leanAt(i)
    // (his normal game: his season's own games outside the stretches, the way the log reads it)
    const all = D.games.filter((g, i) => g && !g.sat && free(i)).map(score).filter(Number.isFinite)
    if (all.length < 8) return
    const mean = all.reduce((s, v) => s + v, 0) / all.length
    const sd = Math.sqrt(all.reduce((s, v) => s + (v - mean) ** 2, 0) / all.length)
    if (!sd) return
    const lo = mean - 0.5 * sd
    // (how lopsided the line is at these ratings: two full seasons of draws, so 17 games of luck don't decide it)
    const mods = fixedRunMods(from)
    const dr = [runWith(mods, `${key}-a`), runWith(mods, `${key}-b`)].flatMap(x => x.games.map(score)).filter(Number.isFinite)
    const dm = dr.reduce((s, v) => s + v, 0) / Math.max(1, dr.length), ds = Math.sqrt(dr.reduce((s, v) => s + (v - dm) ** 2, 0) / Math.max(1, dr.length))
    if (!ds) return
    const pLo = dr.filter(v => v < dm - 0.5 * ds).length / dr.length, pHi = dr.filter(v => v > dm + 0.5 * ds).length / dr.length
    if (pLo <= pHi * 1.12) return   // (an even line, or close to it: its runs come as they come)
    const q = 1 - (pHi / pLo) ** 10
    let run = 0
    for (let i = 0; i < total; i++) {
      const g = D.games[i]
      if (!g || g.sat || !free(i)) { run = 0; continue }
      if (!(score(g) < lo)) { run = 0; continue }
      if (run < 2 || i < from || D.locked.includes(i) || r() >= q) { run++; continue }
      const m = fixedRunMods(i)
      // (an ordinary game, not a big one: of the first draws that aren't quiet, the plainest, so his season's totals stay his)
      const ok = []
      for (let j = 0; j < 6 && ok.length < 3; j++) { const x = runWith(m, `${key}-${i}-${j}`).games[i]; if (x && score(x) >= lo) ok.push(x) }
      const got = ok.length ? ok.reduce((a, b) => (score(b) < score(a) ? b : a)) : null
      if (got) { const tags = tagsAt(i); D.games[i] = { ...got, wk: base.games[i].wk, g: base.games[i].g, ...(tags.length ? { tags } : {}) }; run = 0 } else run++
    }
  }
  const sitGame = (i, tag = null) => {
    // the team plays without you: a coin weighted by team strength, no stats
    const g = base.games[i]
    if (X?.sit) { D.games[i] = { ...X.sit(g, team, r), sat: true, ...(tag ? { tags: [tag] } : {}) }; if (!D.sat.includes(i)) D.sat.push(i); return }
    if (isSoccer) {
      // a football score: the club's strength sets the odds, a draw about one match in four
      const st = ((team.off ?? 5.5) + (team.def ?? 5.5)) / 20
      const roll = r(), pW = Math.max(0.12, Math.min(0.68, 0.38 + (st - 0.55) * 1.4)), pD = 0.26
      const my = [0, 1, 1, 2, 2, 3][Math.floor(r() * 6)]
      const res = roll < pW ? 'W' : roll < pW + pD ? 'D' : 'L'
      const opp = res === 'W' ? Math.max(0, my - 1 - Math.floor(r() * 2)) : res === 'D' ? my : my + 1 + Math.floor(r() * 2)
      const mine = res === 'W' ? Math.max(1, my) : my, oppSc = res === 'W' ? Math.min(opp, mine - 1) : opp
      // (his line zeroed; the match keeps its own numbers: its matchday, leg and round, so it doesn't read MD0)
      const zero = Object.fromEntries(Object.keys(g).filter(k => typeof g[k] === 'number' && !['wk', 'g', 'mySc', 'oppSc', 'md', 'leg', 'ri', 'pos'].includes(k)).map(k => [k, 0]))
      D.games[i] = { ...g, ...zero, rating: null, motm: false, start: false, won: res === 'W', drawn: res === 'D', lost: res === 'L', result: res, mySc: mine, oppSc, sat: true, ...(tag ? { tags: [tag] } : {}) }
      if (!D.sat.includes(i)) D.sat.push(i)
      return
    }
    const strength = isBucket && !team.career ? ((team.off ?? 68) + (team.def ?? 65)) / 200 : ((team.off ?? 5) + (team.def ?? 5)) / 20
    const won = r() < Math.max(.2, Math.min(.7, strength - .05))
    const zero = Object.fromEntries(Object.keys(g).filter(k => typeof g[k] === 'number' && !['wk', 'g', 'mySc', 'oppSc'].includes(k)).map(k => [k, 0]))
    const my = isBucket ? 96 + Math.floor(r() * 18) : 13 + Math.floor(r() * 14), opp = isBucket ? 96 + Math.floor(r() * 18) : 13 + Math.floor(r() * 14)
    D.games[i] = { ...g, ...zero, won, mySc: won ? Math.max(my, opp + 1) : Math.min(my, opp - 1), oppSc: opp, sat: true, ...(tag ? { tags: [tag] } : {}) }
    if (!D.sat.includes(i)) D.sat.push(i)
  }

  // ── Moments ────────────────────────────────────────────────────────────────
  // the team's wins over these games: his, or once he's been traded at the deadline (pre), the new team's record
  // before he got there and his games since (the standings, the playoff race and the bracket are the new team's)
  const teamWins = games => (pre && games.length >= pre.k ? pre.wins + games.slice(pre.k).filter(g => g.won).length : games.filter(g => g.won).length)
  D.ctxAt = k => {
    const games = D.games.slice(0, k)
    const wins = teamWins(games), draws = isSoccer ? games.filter(g => g.drawn).length : 0, losses = games.length - wins - draws
    let streak = 0, skid = 0
    for (let i = games.length - 1; i >= 0; i--) { if (games[i].won) { if (skid) break; streak++ } else { if (streak) break; skid++ } }
    return { games, wins, losses, streak, skid, last: games[games.length - 1] ?? null, ...(isSoccer ? { draws, points: wins * 3 + draws } : {}) }
  }
  D.used = new Set()
  // Did this record make the postseason? Decided once, from a run that posted
  // the same record, and kept: the playoff decision only appears when you're in,
  // and the final season is drawn to match it.
  // (Career passes its own rule, so the playoff moment and the booked season agree)
  const madeIt = made ?? (run => (isBucket ? (run?.playoffRounds?.length ?? 0) > 0 : !!run?.playoffs))
  D.po = null
  D.qualify = () => {
    if (D.po != null) return D.po
    const want = teamWins(D.games)
    let best = null
    for (let i = 0; i < 40; i++) {
      const run = runWith(D.cum, `q-${i}`)
      if (!best || Math.abs(run.wins - want) < Math.abs(best.wins - want)) best = run
      if (run.wins === want) break
    }
    D.poRun = best
    D.po = madeIt(best)
    return D.po
  }
  D.open = stop => {
    if (locked || (!always && momentsOff())) return null
    if (stop.kind === 'playoffs' && !D.qualify()) return null
    const k = Math.min(stop.at, total)
    const ctx = D.ctxAt(k)
    const last = ctx.last
    const noInjury = (rated || !always) && ([...D.used].some(id => INJURY_CARDS.has(id)) || !(stop.kind === 'playoffs' ? playoffInjury : seasonInjury))
    const m = pickScenario({
      noInjury, sport, pos, stop, ctx, build: applyMods(build, team, D.cum).build, types, attrMap, seed, teamNick, name, team: applyMods(build, team, D.cum).team, deals: D.deals, clubName,
      career: D.career && hasLife(sport) ? D.career(k, k < total ? D.games[k] : null) : null,
      next: stop.kind !== 'playoffs' && k < total ? D.games[k] : null,
      used: D.used, lastBig: !!(last && !last.sat && BIG_GAME[pos]?.(judge ? judge(last) : last)), lastBust: !!(last && !last.sat && BUST_GAME[pos]?.(judge ? judge(last) : last)),
    })
    if (!m) return null
    D.used.add(m.id)
    return { ...m, stop }
  }
  D.choose = (moment, option) => {
    const e = option.effect || {}
    const at = moment.stop.at
    let outcome = null, eff = e
    // an in-game moment: roll the play, rewrite the game it happens in
    if (e.outcomes) {
      let roll = r(), o = e.outcomes[e.outcomes.length - 1]
      for (const x of e.outcomes) { roll -= x.p; if (roll <= 0) { o = x; break } }
      outcome = { hit: !!o.good, line: o.line }
      const g = D.games[at]
      if (g && o.game) {
        const ng = { ...g }
        for (const [k2, v] of Object.entries(o.game.add || {})) if (v) ng[k2] = Math.round(Math.max(0, (ng[k2] ?? 0) + v) * 100) / 100
        // (a striker's match rating stays a rating, and the man of the match follows it: utils/soccerSimulation.js lineFor)
        if (isSoccer && o.game.add?.rating && ng.rating != null) { ng.rating = Math.round(Math.min(10, Math.max(4.5, ng.rating)) * 10) / 10; ng.motm = ng.rating >= 8.3 || (ng.goals ?? 0) >= 3 }
        // (a kicker's moment is a kick: it goes on the game's list, so the ranges and his longest follow it)
        if (o.game.kicks) { ng.kicks = [...(g.kicks ?? []), ...o.game.kicks]; ng.long = Math.max(ng.long ?? 0, ...o.game.kicks.filter(x => x.good).map(x => x.d)) }
        if (o.game.my != null) ng.mySc = o.game.my
        if (o.game.opp != null) ng.oppSc = o.game.opp
        if (o.game.won != null) ng.won = o.game.won
        // (a football result: won, drawn or lost, the way the table reads it)
        if (isSoccer && (o.game.won != null || o.game.drawn != null)) { ng.drawn = !ng.won && !!o.game.drawn; ng.lost = !ng.won && !ng.drawn; ng.result = ng.won ? 'W' : ng.drawn ? 'D' : 'L' }
        ng.tags = [...new Set([...(g.tags || []), o.tag].filter(Boolean))]
        ng.moment = true
        D.games[at] = ng
        if (!D.locked.includes(at)) D.locked.push(at)
      }
      if (o.sit) { for (let i = at + 1; i < Math.min(total, at + 1 + o.sit); i++) sitGame(i, o.sitTag || 'INJURED'); resplice(at + 1) }
      D.moments.push({ stop: moment.stop, moment, option, outcome })
      D.headlines.push({ at: at + 1, text: sayIt(headlineFor({ type: 'moment', label: outcome.line }, r)) })
      return outcome
    }
    if (e.gamble) {
      const hit = r() < e.gamble.p
      eff = hit ? e.gamble.hit : e.gamble.miss
      outcome = { hit, line: eff.line }
    }
    if (eff.xp) D.xp += eff.xp
    if (moment.stop.kind === 'playoffs') {
      D.playoffMods = addMods(D.playoffMods, eff)
    } else {
      // the first part: a stretch of games, or the rest of the season (playoffs too)
      if (eff.window) D.windows.push({ from: at, to: Math.min(total, at + eff.window), mods: { attr: eff.attr || {}, team: eff.team || {} }, tag: eff.tag })
      else if (eff.attr || eff.team) { D.cum = addMods(D.cum, eff); if (eff.tag) D.windows.push({ from: at, to: total, mods: { attr: {}, team: {} }, tag: eff.tag }) }
      if (eff.sit) for (let i = at; i < Math.min(total, at + eff.sit); i++) sitGame(i, eff.tag)
      // `then` starts when the first part is over (after the stretch, or after the games missed)
      const th = eff.then
      if (th) {
        const from = Math.min(total, at + (eff.window || 0) + (eff.sit || 0))
        if (th.sit) for (let i = from; i < Math.min(total, from + th.sit); i++) sitGame(i, th.tag)
        const after = from + (th.sit || 0)
        if (th.attr || th.team) {
          if (th.window) D.windows.push({ from: after, to: Math.min(total, after + th.window), mods: { attr: th.attr || {}, team: th.team || {} }, tag: th.tag })
          else { D.windows.push({ from: after, to: total, mods: { attr: th.attr || {}, team: th.team || {} }, tag: th.tag }); D.playoffMods = addMods(D.playoffMods, th) }
        }
      }
      resplice(at)
    }
    D.moments.push({ stop: moment.stop, moment, option, outcome })
    D.headlines.push({ at, text: sayIt(headlineFor({ type: 'moment', label: outcome?.line ?? `${name}'s call: ${option.label.toLowerCase()}` }, r)) })
    return outcome
  }

  // Sidelined from game `at` for `n` games (Career: an injury): the team plays
  // on without you, and the rest of the season is re-simulated from there
  D.sidelined = (at, n) => { for (let i = at; i < Math.min(total, at + n); i++) sitGame(i); resplice(at) }
  // (Career, a deadline trade: a game he misses on the new team, and the rest of the season played again from `from`)
  D.sitOut = (i, tag = null) => { if (i < total) sitGame(i, tag) }
  D.redo = from => resplice(from)
  // A stretch played a little above or below the ratings (Career: a hidden form
  // for the year, a hot or cold streak). No tag: nothing on the schedule shows it.
  // mods.lean (a hot or cold streak, Hot Hand): the stretch's games are picked to read that way (leaned)
  D.nudge = (mods, from = 0, to = total, tag = null, playoffs = false) => {
    D.windows.push({ from, to: Math.min(total, to), mods: { attr: mods.attr || {}, team: mods.team || {} }, tag, ...(mods.lean ? { lean: mods.lean } : {}) })
    if (playoffs) D.playoffMods = addMods(D.playoffMods, mods)
    resplice(from)
  }
  // (Career, once the season's form and streak are set: the quiet runs evened out from here on, every re-splice too)
  D.calm = () => { D.calmed = true; calm(0) }
  // The director's own data, to save mid-season and pick the season back up
  D.snapshot = () => ({ calmed: !!D.calmed,
    games: D.games, locked: D.locked, cum: D.cum, windows: D.windows, playoffMods: D.playoffMods, last: D.last, moments: D.moments,
    milestones: D.milestones, records: D.records, headlines: D.headlines, sat: D.sat, xp: D.xp, po: D.po, poRun: D.poRun ?? null,
    seen: [...D.seen], fired: [...D.fired], used: [...D.used], finalized: D.finalized, final: D.final,
  })
  D.restore = snap => {
    Object.assign(D, { games: snap.games, locked: snap.locked ?? [], cum: snap.cum, windows: snap.windows, playoffMods: snap.playoffMods, last: snap.last, moments: snap.moments, milestones: snap.milestones, records: snap.records, headlines: snap.headlines, sat: snap.sat, xp: snap.xp, po: snap.po, poRun: snap.poRun ?? null, finalized: snap.finalized, final: snap.final, calmed: !!snap.calmed })
    D.seen = new Set(snap.seen); D.fired = new Set(snap.fired); D.used = new Set(snap.used)
    return D
  }

  // ── Milestones, records, headlines (called as games reveal) ───────────────
  const mdefs = [...(MILESTONES[sport]?.common ?? []), ...(MILESTONES[sport]?.[pos] ?? [])]
  // the record book: the league's marks, or a career's own where it already broke them
  // (soccer's are by league: the Premier League's mark is the Premier League's; a defender's, by his spot as well)
  // (records / teamRecords: a Career in another era hands in the marks that stood that season, lib/era.js eraRecords)
  const recs = (records ?? recordsFor(sport, pos, recSpot(pos, build))).filter(rec => !rec.lg || rec.lg === team?.league).map(rec => (recordBook?.[rec.id] && recordBook[rec.id].value > rec.value ? { ...rec, value: recordBook[rec.id].value, holder: recordBook[rec.id].holder } : rec))
  D.observe = k => {
    const ctx = D.ctxAt(k)
    const fresh = []
    for (const m of mdefs) {
      if (D.fired.has(m.id)) continue
      try { if (m.test(ctx)) { D.fired.add(m.id); const hit = { id: m.id, label: m.label, big: !!m.big, at: k, ...(m.quiet ? { quiet: true } : {}) }; D.milestones.push(hit); fresh.push(hit) } } catch {}
    }
    const g = ctx.last
    const fmtN = v => (typeof v === 'number' ? v.toLocaleString('en-US') : v)
    const fire = (rec, got) => {
      D.fired.add(`rec-${rec.id}`)
      const hit = { ...rec, at: k, got: fmtN(got), value: fmtN(rec.value), raw: got }
      D.records.push(hit)
      fresh.push({ id: `rec-${rec.id}`, label: `${rec.label}: ${fmtN(got)} (record was ${fmtN(rec.value)}, ${rec.holder})`, big: true, record: true, at: k })
    }
    if (g) {
      for (const rec of recs) {
        if (!rec.game || D.fired.has(`rec-${rec.id}`)) continue
        if ((g[rec.game] ?? 0) > rec.value) fire(rec, g[rec.game])
      }
    }
    // season records: a running total passes the mark mid-season
    const live = recs.filter(rec => !rec.game && !rec.end && !D.fired.has(`rec-${rec.id}`))
    if (live.length) {
      const t = D.totals(ctx.games)
      for (const rec of live) {
        const v = rec.get ? rec.get(t) : t[rec.stat]
        if (v != null && v > rec.value) fire(rec, v)
      }
    }
    // career marks (a Career only: careerMarks, from lib/career.js): his total coming into the season plus this
    // season's so far, called the week it goes past the record
    if (careerMarks?.length) {
      const t = D.totals(ctx.games)
      for (const rec of careerMarks) {
        if (D.fired.has(`rec-${rec.id}`)) continue
        const v = (rec.before ?? 0) + (rec.live(t) ?? 0)
        if (v > rec.value) fire({ id: rec.id, label: rec.label, value: rec.value, holder: rec.holder, career: true }, v)
      }
    }
    // headlines for the game just revealed
    const opp = oppName && g ? oppName(g) : isSoccer ? (g?.oppName ?? g?.opponent ?? '') : (fullNames && g?.opponent) || (g?.opponent?.split?.(' ').slice(-1)[0] ?? g?.opponent ?? '')
    if (g && !g.sat) {
      // (a run that just ended takes its headlines from the last few games with it: a Career shows games in blocks, and
      // '5 winless' under a block that ended in a win read wrong)
      if (ctx.streak === 0) D.headlines = D.headlines.filter(h => h.run !== 'streak' || h.at < k - 4)
      if (ctx.skid === 0) D.headlines = D.headlines.filter(h => h.run !== 'skid' || h.at < k - 4)
      if (ctx.streak >= 3 && ctx.streak % 2 === 1) D.headlines.push({ at: k, run: 'streak', text: sayIt(headlineFor({ type: 'streak', name, team: teamNick, n: ctx.streak, soccer: isSoccer }, r)) })
      else if (ctx.skid >= 3 && ctx.skid % 2 === 1) D.headlines.push({ at: k, run: 'skid', text: sayIt(headlineFor({ type: 'skid', name, team: teamNick, n: ctx.skid, soccer: isSoccer }, r)) })
      else if (BIG_GAME[pos]?.(judge ? judge(g) : g)) D.headlines.push({ at: k, text: sayIt(headlineFor({ type: 'big', name, team: teamNick, opp, label: GAME_LINE[pos]?.(g) ?? '', pos, gw: !!g.gw, soccer: isSoccer }, r)) })
      else if (!g.won && BUST_GAME[pos]?.(judge ? judge(g) : g)) D.headlines.push({ at: k, text: sayIt(headlineFor({ type: 'bust', name, team: teamNick, opp, pos, soccer: isSoccer }, r)) })
    }
    for (const f of fresh) if (!f.quiet) D.headlines.push({ at: k, ...(f.record ? {} : { ms: true }), text: sayIt(headlineFor({ type: f.record ? 'record' : 'milestone', name, team: teamNick, opp, label: f.label, soccer: isSoccer }, r)) })
    const need = X?.lines ? X.lines.clinch : isBucket ? 50 : 10, left = total - k
    if (isSoccer) return fresh   // (no playoff line to clinch: the table says it)
    if (!D.seen.has('clinch') && ctx.wins >= need) { D.seen.add('clinch'); D.headlines.push({ at: k, text: sayIt(headlineFor({ type: 'clinch', name, team: teamNick }, r)) }) }
    if (!D.seen.has('out') && ctx.wins + left < (X?.lines ? X.lines.out : isBucket ? 38 : 8)) { D.seen.add('out'); D.headlines.push({ at: k, text: sayIt(headlineFor({ type: 'out', name, team: teamNick }, r)) }) }
    return fresh
  }

  // ── Totals from the spliced games ──────────────────────────────────────────
  D.totals = (games = D.games) => {
    const out = {}
    const map = COUNTS[sport]?.[pos] ?? {}
    for (const [sk, gk] of Object.entries(map)) out[sk] = games.reduce((s, g) => s + (g[gk] ?? 0), 0)
    const wins = games.filter(g => g.won).length
    out.wins = wins; out.losses = games.length - wins
    if (X?.totals) X.totals(out, games, pos)
    else if (isSoccer) {
      // the table's numbers, and his match rating from the matches he played
      out.draws = games.filter(g => g.drawn).length; out.losses = games.length - wins - out.draws; out.points = wins * 3 + out.draws
      out.seasonXG = Math.round((out.seasonXG ?? 0) * 10) / 10
      const rated = games.filter(g => !g.sat && g.rating != null)
      out.avgRating = rated.length ? Math.round((rated.reduce((s2, g) => s2 + g.rating, 0) / rated.length) * 100) / 100 : 0
      out.gameLog = games.map(g => (g.won ? 'W' : g.drawn ? 'D' : 'L'))
    } else if (!isBucket) {
      if (pos === 'k') Object.assign(out, kTotals(games))
      if (pos === 'rb') { out.seasonYPC = out.seasonCarries > 0 ? Math.round((out.seasonRushYds / out.seasonCarries) * 10) / 10 : 0; out.seasonLong = Math.max(0, ...games.map(g => g.long ?? 0)); out.hundredYardGames = games.filter(g => g.rushYds >= 100).length }
      if (pos === 'wr' || pos === 'te') { out.seasonYPR = out.seasonRecs > 0 ? Math.round((out.seasonRecYds / out.seasonRecs) * 10) / 10 : 0; out.seasonLong = Math.max(0, ...games.map(g => g.long ?? 0)); out.hundredYardGames = games.filter(g => g.recYds >= 100).length; out.catchRate = out.seasonTargets > 0 ? Math.round((out.seasonRecs / out.seasonTargets) * 1000) / 10 : 0; out.dropRate = out.seasonTargets > 0 ? Math.round(((out.seasonDrops ?? 0) / out.seasonTargets) * 1000) / 10 : 0 }
      // a QB who threw: at least 3 INTs; one who never got in throws none, and has no rating or
      // completion % (they came from the season's full sim run, not his own games)
      if (pos === 'qb') {
        if (out.seasonPassYds > 0) out.seasonINTs = Math.max(3, out.seasonINTs)
        else { out.seasonINTs = 0; out.seasonRating = 0; out.seasonCompPct = 0 }
      }
    } else {
      out.gameLog = games.map(g => (g.won ? 'W' : 'L'))
      // the averages come from the games (a moment's buzzer-beater counts)
      const played = games.filter(g => !g.sat)
      const avg = k => (played.length ? Math.round((played.reduce((s2, g) => s2 + (g[k] ?? 0), 0) / played.length) * 10) / 10 : 0)
      if (played.length && played.some(g => g.pts != null)) { out.ppg = avg('pts'); out.rpg = avg('reb'); out.apg = avg('ast') }
    }
    const score = BEST[pos] ?? (g => g.won ? 1 : 0)
    out.bestGame = [...games].filter(g => !g.sat).sort((a, b) => score(b) - score(a))[0] ?? games[0]
    if (!isBucket && !X) out.highlights = games.filter(g => g.wk <= 4 || g.wk >= 14)
    return out
  }

  // ── Finalize: playoffs from a run that matches the record ──────────────────
  D.finalize = () => {
    if (D.finalized) return D.final
    const t = D.totals()
    if (locked) {
      // (seasonOf: the season the game booked, which the rewards panel looks for)
      D.final = { ...base, seasonOf: base, story: { moments: [], milestones: D.milestones, records: D.records.concat(D.endRecords = seasonRecords(base, t)), headlines: D.headlines, xp: D.xp, sat: 0 } }
      D.finalized = true
      return D.final
    }
    const want = pre ? teamWins(D.games) : t.wins
    const mods = addMods(D.cum, D.playoffMods)
    // the run that books the season: same record and, once decided, the same
    // playoff fate the season already showed
    const q = D.po
    const wantD = t.draws ?? 0
    const miss = run => Math.max(0, Math.abs(run.wins - want) - tol) * 10 + (isSoccer ? Math.abs((run.draws ?? 0) - wantD) * 6 : 0) + (q != null && madeIt(run) !== q ? 100 : 0)
    let bestRun = D.last, bestGap = miss(D.last)
    if (D.poRun && miss(D.poRun) < bestGap) { bestRun = D.poRun; bestGap = miss(D.poRun) }
    for (let i = 0; i < 80 && bestGap > 0; i++) {
      const run = runWith(mods, `po-${i}`)
      const gap = miss(run)
      if (gap < bestGap) { bestRun = run; bestGap = gap }
    }
    D.final = {
      ...bestRun, ...t, games: D.games,
      story: { moments: D.moments, milestones: D.milestones, records: D.records.concat(D.endRecords = seasonRecords(bestRun, t)), headlines: D.headlines, xp: D.xp, sat: D.sat.length },
    }
    // basketball's standings come from the run that books the season: when no run in the search posted exactly the
    // record the games show, his row is set to the games' record (one screen, one record), and a neighbour that would
    // now sit out of order is brought level with him (the order, and so his seed and the bracket, stay the run's)
    // (a one-off season only: Career books its own table, lib/career.js)
    if (isBucket && !team?.career && bestRun.wins !== t.wins && Array.isArray(bestRun.standings)) {
      const rows = bestRun.standings.map(r => ({ ...r }))
      const i = rows.findIndex(r => r.isUs || r.short === team?.short)
      if (i >= 0) {
        const set = (r, w) => { r.wins = w; if (r.losses != null) r.losses = total - w }
        set(rows[i], t.wins)
        for (let j = i - 1; j >= 0 && rows[j].wins < rows[j + 1].wins; j--) set(rows[j], rows[j + 1].wins)
        for (let j = i + 1; j < rows.length && rows[j].wins > rows[j - 1].wins; j++) set(rows[j], rows[j - 1].wins)
        D.final.standings = rows
      }
    }
    if (!isBucket && !isSoccer && !X) D.final.hasBye = D.final.playoffs && bestRun.hasBye
    // (traded at the deadline: the record the playoffs go by is the new team's, his own is kept beside it)
    if (pre) D.final = { ...D.final, wins: want, losses: total - want, mine: { wins: t.wins, losses: t.losses } }
    if (onFinal) D.final = onFinal(D.final, t, D.games)
    D.finalized = true
    return D.final
  }
  function seasonRecords(run, t) {
    const out = []
    // the ones not already called live (rates, and anything the live check can't see)
    const all = { ...run, ...t }
    for (const rec of recs) {
      if (rec.game || D.fired.has(`rec-${rec.id}`)) continue
      const v = rec.get ? rec.get(all) : all[rec.stat]
      if (v != null && v > rec.value) out.push({ ...rec, raw: v, got: `${typeof v === 'number' ? v.toLocaleString('en-US') : v}${rec.pct ? '%' : ''}`, value: `${rec.value.toLocaleString('en-US')}${rec.pct ? '%' : ''}` })
    }
    for (const rec of teamRecords ?? RECORDS[sport]?.team ?? []) if (rec.statFn?.({ ...run, ...t })) out.push({ ...rec, got: `${t.wins}-${t.losses}` })
    return out
  }
  return D
}
