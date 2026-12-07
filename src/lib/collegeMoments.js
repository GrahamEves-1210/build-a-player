// COLLEGE MOMENTS (Career: START IN COLLEGE, football and basketball). The pro Career's moment, in his college games:
// lib/inGame.js plays the game up to his moment on the two teams' strength (the college engine's own chance to win
// it: winP), deals a play that fits the state there from his position's games (lib/minigames.js momentsOf, Simple
// mode's own filter), and after the play the rest of the game is played from there. The final it comes to is the
// game's final in his college season: the season is simulated again with that one game on that score (the engines'
// forced games: utils/cfbSimulation.js script.at, utils/cbbSimulation.js opts.force), so the polls, the bracket, the
// awards and the draft board all read the game as it was played, and what he did in the play is in his line.
//
// Which games: one in the regular season (the rivalry game; with no rival on the schedule, the highest-ranked
// opponent; else the last conference game), then the postseason he's in. Football: the conference championship, the
// bowl, every Playoff round. Basketball: his conference tournament's title game, every NCAA Tournament game, the NIT's
// title game. A game is named by its number in his season (0 the opener, the postseason counted on from the regular
// season), which is how the save keeps it (a season's `mom`: { [n]: { game, hit, mySc, oppSc, ot, up, note } }).
// Career's mini games on None: no moments, the season exactly as the engine plays it.
import { planMoment, playMoment } from './inGame.js'
import { momentsOf, simRate, traitValue } from './minigames'
import { momentFacts } from './situations'
import { SIMPLE_GAMES } from './minigamesSimple'

const HOOPS = new Set(['guard', 'big'])
export const COLLEGE_POSS = 68   // a college team's trips in 40 minutes
const isHoops = pos => HOOPS.has(pos)
const clampP = p => Math.max(0.03, Math.min(0.97, p))
const ncaa = g => g.event === 'NCAA Tournament'

// the regular season's one: the rivalry game (the last of them), the highest-ranked opponent, the last conference game
function regSlot(reg) {
  const ok = reg.map((g, i) => ({ g, i })).filter(x => !x.g.fcs && x.g.winP != null)
  if (!ok.length) return null
  const rival = ok.filter(x => x.g.rival).pop()
  if (rival) return { n: rival.i, kind: 'rival', name: 'Rivalry game' }
  const ranked = ok.filter(x => x.g.meta?.oppRank).sort((a, b) => a.g.meta.oppRank - b.g.meta.oppRank || b.i - a.i)[0]
  if (ranked) return { n: ranked.i, kind: 'ranked', name: ranked.g.meta.myRank ? 'Ranked matchup' : 'Ranked opponent' }
  const conf = ok.filter(x => x.g.confGame).pop() ?? ok[ok.length - 1]
  return { n: conf.i, kind: 'conf', name: conf.g.confGame ? 'Conference game' : 'Regular season' }
}
// a postseason game's name, and whether it has a moment
function postSlot(g, hoops) {
  if (hoops) {
    if (ncaa(g)) return { kind: g.round === 'National Championship' ? 'title' : 'ncaa', name: g.round === 'National Championship' ? 'National Championship' : `NCAA Tournament · ${g.round}` }
    if (g.round === 'Championship') return { kind: 'conf-title', name: `${g.event} final` }
    if (g.event === 'NIT' && /Championship/.test(g.round ?? '')) return { kind: 'nit', name: 'NIT Championship' }
    return null
  }
  if (g.round === 'Conference Championship') return { kind: 'conf-title', name: g.title ?? 'Conference Championship' }
  if (g.round === 'Bowl') return { kind: 'bowl', name: g.bowl ?? g.label ?? 'Bowl' }
  return { kind: g.round === 'National Championship' ? 'title' : 'cfp', name: g.round === 'National Championship' ? 'CFP National Championship' : `CFP ${g.round}` }
}
const postOf = r => (r?.sport === 'cbb' ? r.cbb?.postseason : r?.cfb?.postseason) ?? []
// every game of his season, by its number
export const collegeGames = r => [...(r?.games ?? []), ...postOf(r)]
// The season's moments as it stands: [{ n, kind, name, g, post, done }]. mom: the ones already played (the save's).
// The regular season's is fixed once it's played (the polls move after it; the game doesn't)
export function collegeSlots(r, mom = {}) {
  if (!r) return []
  const hoops = r.sport === 'cbb', reg = r.games ?? [], post = postOf(r), out = []
  const played = Object.keys(mom ?? {}).map(Number).filter(n => n < reg.length).sort((a, b) => a - b)[0]
  const rs = played != null ? { n: played, kind: mom[played].kind ?? 'rival', name: mom[played].name ?? 'Rivalry game' } : regSlot(reg)
  if (rs) out.push({ ...rs, g: reg[rs.n], post: false })
  post.forEach((g, j) => { const s = g.winP != null ? postSlot(g, hoops) : null; if (s) out.push({ ...s, n: reg.length + j, g, post: true }) })
  return out.map(s => ({ ...s, done: !!mom?.[s.n] }))
}
// the next one to play (null: none left, or the moments are off)
export const pendingSlot = (r, mom = {}, mode = 'advanced') => (mode === 'off' ? null : collegeSlots(r, mom).find(s => !s.done) ?? null)

// how often his build lands a play (the rate Career's sim lands it at: lib/career.js momentHitRate)
const hitRate = (build, game) => simRate(game, traitValue(game, build))
const allowOf = mode => (mode === 'simple' ? g => !!SIMPLE_GAMES[g] : null)
function ctxOf({ pos, build, seed, slot, us, them, mode, used = [], only = null }) {
  const allow = allowOf(mode)
  let pool = only ? [only] : momentsOf(pos).filter(g => !allow || allow(g))
  if (!pool.length) pool = momentsOf(pos)
  return {
    sport: isHoops(pos) ? 'hoops' : 'nfl', seed: `${seed}-cm-${slot.n}`, pGame: Math.round(clampP(slot.g.winP ?? 0.5) * 1000) / 1000, pool, used,
    hOf: g => hitRate(build, g), us, them, ...(isHoops(pos) ? { poss: COLLEGE_POSS } : {}),
  }
}
// The moment as planned: { plan (lib/inGame.js), game, sit (the score and the clock it comes up at), all / hit / miss
// (the chance to win the game before it, landing it, missing it) }. build: his college build (the boost on).
// seed: the season's. us / them: the two schools' abbreviations. used: the plays this season has dealt already.
// game: the play the screen dealt (a mode switch since: that play, set where it fits)
export function collegePlan(o, game = null) {
  let plan = planMoment(ctxOf(o))
  if (game && plan.game !== game) plan = planMoment(ctxOf({ ...o, only: game }))
  return { plan, game: plan.game, sit: plan.sit, all: plan.all, hit: plan.hit, miss: plan.miss, last: plan.hit >= 0.995 || plan.miss <= 0.005 }
}
// The moment played: the save's entry for the game. score / hit / raw: the mini game's own report (MiniGame's onDone).
// up: what he did in the play, on the college box score's keys, at least that much in his line.
export function collegeResolve(o, game, score, hit = score >= 0.5, raw = null) {
  const { plan } = collegePlan(o, game)
  const F = momentFacts(game, raw, hit)
  const res = playMoment(plan, hit, F, raw)
  const tds = F.tds ?? res.tds ?? 0, up = {}
  const put = (k, v) => { if (v > 0) up[k] = v }
  if (isHoops(o.pos)) { put('pts', res.got); put('reb', F.reb) }
  else if (game === 'kick-return') { /* (a return touchdown isn't a catch or a carry: the board has it, his line doesn't) */ }
  else if (o.pos === 'qb') { put('tds', tds); put('ints', F.ints) }
  else if (o.pos === 'rb') put('rushTDs', tds)
  else if (o.pos === 'wr' || o.pos === 'te') { put('recTDs', tds); if (tds) put('rec', tds) }
  else { put('int', F.picks); put('pd', (F.picks ?? 0) + (F.pbus ?? 0)); put('sck', F.sacks); put('ff', F.fumbles); put('tfl', (F.sacks ?? 0) + (F.tfl ?? 0)); put('tk', Math.max(F.tackles ?? 0, (F.sacks ?? 0) + (F.tfl ?? 0))) }
  return {
    game, hit: !!hit, score: Math.round((score ?? 0) * 100) / 100, mySc: res.mine, oppSc: res.opp, ot: res.ot ?? 0, won: res.won,
    ...(Object.keys(up).length ? { up } : {}), ...(res.note ? { note: res.note } : {}), kind: o.slot.kind, name: o.slot.name,
    at: { mine: plan.mine, opp: plan.opp, clock: plan.sit?.clockText ?? null },
  }
}
// the engines' forced games, from the save's moments
export const forcedOf = mom => { const ks = Object.keys(mom ?? {}); return ks.length ? Object.fromEntries(ks.map(k => [k, { mySc: mom[k].mySc, oppSc: mom[k].oppSc, ot: mom[k].ot ?? 0, up: mom[k].up ?? null }])) : null }
