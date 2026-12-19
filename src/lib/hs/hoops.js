// HIGH SCHOOL basketball (owner 12-18): the sport adapter for Career's HIGH SCHOOL start, a guard or a big (PG to C),
// junior and senior seasons at a made-up school before he signs with a college (the contract: lib/hs/recruit.js).
//
// THE ENGINE: its own, small. College Basketball's season engine (utils/cbbSimulation.js) plays a Division I season
// out of the real rosters and ratings (BPI, the AP poll, Selection Sunday, the Wooden), and Career's own basketball sim
// an NBA team's 82; a high school season is neither. What it borrows: the CBB engine's way of making a player's night
// (ten grades → a line per game → made and missed shots, threes and free throws, so the percentages are real), and
// lib/scoreShare.js, so his line always fits his team's final.
//
// HIS GRADES: the college build (the NBA build up two grades on every trait but Size, cbbShared collegeGap), the same
// one his recruiting stars come from. The high school lines below are scaled for a 32-minute game against kids: a
// bigger gap than college's (a 5-star guard about 28-32 points a night at 16 and 17, a 5-star big 22-27 points, 11-15
// rebounds and 3-4 blocks), with real nights in it: a hot or a cold shooting night, foul trouble, a fourth quarter on
// the bench in a blowout.
//
// A SEASON (k 0 his junior year, 1 his senior year; the same seed and school play the same season, to the box score):
// • 25 regular-season games, late November to late February: six non-league games, a three-game holiday tournament
//   on a neutral floor, his league (eight schools, everyone twice: 14 games) with two showcase games inside it.
// • The league's top four go to the state tournament: five rounds, single elimination (first round, second round,
//   the state quarterfinal, semifinal and final; the higher seed hosts the first two, the last three are on a
//   neutral floor). Every round's opponent is better than the last: the title is never automatic.
// • His team: the cast around him (a made-up school's other four, a little better or worse each year) plus what he's
//   worth to it, about 13 points a game for a 5-star, 4 for a 2-star. A big night of his lifts the team with it.
// • perf (-1 to 1): the season against what his grades predict, his line and his team's results (0 = as expected).
import { seeded } from '../rng'
import { hsLeague, newSchool } from '../hsSchool'
import { calcBucketOVR } from '../../utils/bucketSimulation'
import { collegeOVR } from '../../utils/cfbOvr'
import { GUARD_TYPES } from '../../data/nba-guards'
import { BIG_TYPES } from '../../data/nba-bigs'
import { collegeGap, registerLogos } from '../../components/cbb/cbbShared'
import { starsFor, rankFor, offersFor, moreOffers } from '../../components/cbb/cbbRecruit'
import { loadCBB } from '../cbbLoad'
import { fitShare } from '../scoreShare'
import { HOOP_SPOTS, hoopSpotsOf, leanSpot } from '../hoopSpot'

const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v))
function gauss(r) { const u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) }
function binom(r, n, p) { if (n <= 0 || p <= 0) return 0; if (p >= 1) return n; let k = 0; for (let i = 0; i < n; i++) if (r() < p) k++; return k }
function poisson(r, lam) { if (lam <= 0) return 0; const L = Math.exp(-Math.min(lam, 30)); let k = 0, p = 1; do { k++; p *= r() } while (p > L); return k - 1 }
const phi = z => 0.5 * (1 + Math.tanh(z * 0.8326))
const r1 = v => Math.round(v * 10) / 10

const TYPES = { guard: GUARD_TYPES, big: BIG_TYPES }
const groupOf = c => (c?.pos === 'big' ? 'big' : 'guard')
// his spot, PG to C (lib/career.js hoopSpot, without loading Career's engine)
export const spotOf = c => { const g = groupOf(c); return HOOP_SPOTS.includes(c?.spot) && hoopSpotsOf(g).includes(c.spot) ? c.spot : leanSpot(c?.base ?? c?.build, g) }
// his college build and overall: what the recruiting services grade (CareerCollegeHoops.jsx collegeBuild, no development)
export function hsBuild(c) {
  const g = groupOf(c)
  // (raw: the grade before the top of the scale stops it, so the shooting can still tell an A jump shot from an S one)
  return Object.fromEntries(TYPES[g].map(t => { const ch = c.build?.[t]; return [t, ch ? { ...ch, val: clamp(0, 11, (ch.val ?? 0) + collegeGap(g, t)), raw: (ch.val ?? 0) + collegeGap(g, t) } : ch] }))
}
export const hsOvr = c => collegeOVR(calcBucketOVR(hsBuild(c), TYPES[groupOf(c)], groupOf(c)))

// ── THE NUMBERS ──────────────────────────────────────────────────────────────
// A high school game: 32 minutes, about 118 points between the two teams; home court about 3 points; final margins
// spread wide (11 points: high school teams are far apart). His minutes: 29 on a normal night; a blowout sits him for
// the fourth quarter (19 up or down: about 85% of his night, 26: about 72%); foul trouble one night in twenty.
const SD = 11, HFA = 3, TOTAL = 118, MINS = 29, NIGHT = 3.5
// how much he's worth to his team, in points a game (his college overall: 95 about 13, 90 about 10, 85 about 7, 80 about 4)
const impactOf = (ovr, k) => clamp(1.5, 15, (ovr - 72) * 0.55) + (k ? 0.8 : 0)
// each spot's share of the ball: a point guard a few points fewer and more assists, a wing more boards, a center the blocks
const TILT = {
  PG: { pts: 0.93, reb: 0.85, ast: 1.25, blk: 0.8 }, SG: { pts: 1.04, reb: 0.95, ast: 0.92, blk: 0.9 }, SF: { pts: 1.0, reb: 1.18, ast: 0.9, blk: 1.3 },
  PF: { pts: 1.03, reb: 0.95, ast: 1.05, blk: 0.88 }, C: { pts: 0.97, reb: 1.07, ast: 0.9, blk: 1.12 },
}
// his level against high school players: how much of his team's ball and boards he takes (his college overall: 97
// about 1.03, 90 about 0.92, 85 about 0.84, 81 and under 0.78). The grades say what kind of player he is, this says how
// far above his league he is: a 3-star shooter is one of his team's options, a 5-star the focal point
const levelOf = ovr => clamp(0.78, 1.05, 1 + ((ovr ?? 92) - 95) * 0.016)
// each stat's ceiling: past a knee it comes slower, so the best grades in the game still make a real top recruit's
// season (about 27-31 points, 12-14 boards, 7-8 assists, 3-4 blocks, 2-3 steals a game at the very top), never more
const soft = (x, knee, s = 0.45) => (x <= knee ? x : knee + (x - knee) * s)
// a night's count past a high mark comes at half the rate (a 25-rebound or 10-block night is a rare one, a 35 never)
const tailOf = (x, knee) => (x <= knee ? x : knee + Math.floor((x - knee) / 2))
// his line on a full night (29 minutes), from his ten college grades and his overall. grow: his senior year (a year
// stronger)
export function hsLine(b, pos, spot, grow = 1, ovr = null) {
  const g = k => b?.[k]?.val ?? 5
  const big = pos === 'big', T = TILT[spot] ?? TILT[big ? 'C' : 'SG']
  const js = g('jumpShot'), fin = g('finishing'), pas = g('passing'), hnd = g('handles'), pd = g('perimeterDefense'), id = g('interiorDefense'), reb = g('rebounding'), pm = g('playmaking')
  const spd = g('speed'), bnc = g('bounce'), sz = g('size'), iq = g('basketballIQ'), clt = g('clutch')
  const scoring = big ? fin * 0.5 + js * 0.22 + pm * 0.1 + clt * 0.1 + bnc * 0.08 : js * 0.32 + fin * 0.26 + spd * 0.14 + hnd * 0.1 + sz * 0.08 + clt * 0.1
  // his level: his points all of it, his assists more (a lesser guard shares the ball; the top of a point guard's
  // assists is held by the final, lib/scoreShare), the boards, blocks and steals most of it
  const lv = levelOf(ovr), lvR = 1 + (lv - 1) * 0.7
  // (before the level and the ceiling: a guard 9 scorer about 31 a night, an 11 about 38, a 6 about 19; a big 9 about 27)
  const ppg = soft(Math.max(4, big ? 3.4 * scoring - 4 : 3.8 * scoring - 3.5) * lv * T.pts * grow, big ? 23 : 28)
  const rpg = soft((big ? 1 + (reb * 0.6 + sz * 0.25 + bnc * 0.15) * 1.25 : 2 + (sz * 0.55 + bnc * 0.3 + spd * 0.15) * 0.55) * lvR * T.reb * grow, big ? 12.5 : 7, 0.4)
  const apg = soft((big ? 0.6 + (pm * 0.6 + iq * 0.3 + js * 0.1) * 0.28 + 0.1 * Math.max(0, pm - 7) ** 2 : Math.max(0.8, -1.2 + (pas * 0.55 + hnd * 0.2 + iq * 0.25) * 0.82)) * lv ** 1.5 * T.ast * grow, 7.5, 0.4)
  const spg = soft((big ? 0.3 + (id * 0.3 + spd * 0.4 + iq * 0.3) * 0.12 : 0.6 + (pd * 0.6 + spd * 0.25 + iq * 0.15) * 0.2) * lvR, 2.3, 0.4)
  const bpg = soft((big ? Math.max(0.3, -0.6 + (id * 0.55 + sz * 0.25 + bnc * 0.2) * 0.47) : Math.max(0.1, (sz * 0.5 + bnc * 0.3 + pd * 0.2) * 0.1 - 0.2)) * lvR * T.blk, 3.2, 0.4)
  // THE SHOOTING (owner 12-19: "I shot 36.8% from 3 in HS with Kispert jumpshot?"): a high school three is 19'9", a
  // foot and more shorter than the NBA's, and the man closing out is a high school kid, so a real shooter makes more of
  // them than he ever will in the pros. Over a season, by the NBA jump shot (before the college gap): an S about 46%, an
  // A+ (Kispert) about 44%, an A about 42%, a B about 36% (a good varsity shooter), a C about 31% (a varsity team's
  // average), an F about 22% on a few a game. Read off the grade before the scale's top stops it (raw), so an A, an
  // A+ and an S shooter each shoot like themselves. A big shoots his jump shot's threes about three points worse.
  // Inside: a guard who finishes at the rim about 55-60% on his twos, a big's dunks and putbacks up to about 66% (a
  // top high school center's 60-65% from the floor), the kids who can't finish in the low to mid 40s
  const jr = Math.max(js, b?.jumpShot?.raw ?? js)
  // (the set rates sit a point or two over the season's: the playoffs' better defenses and his cold nights take it back;
  // his senior year a point better on every shot)
  const yr = (grow - 1) * 0.25
  const p2 = (big ? Math.min(0.66, 0.44 + fin * 0.016 + sz * 0.004) : 0.42 + fin * 0.014 + iq * 0.003) + yr
  const p3g = (jr <= 5 ? 0.22 + Math.max(0, jr - 2) * 0.03 : Math.min(0.49, 0.31 + (jr - 5) * 0.02)) + yr
  const p3 = big ? (js <= 3 ? 0.2 : p3g - 0.03) : p3g
  const s3 = big ? (js < 5 ? 0.02 : (js - 4) * (spot === 'PF' ? 0.06 : 0.045)) : js <= 2 ? 0.05 : 0.15 + js * 0.025
  const ft = clamp(0.42, 0.92, (big ? 0.48 + js * 0.022 : 0.52 + js * 0.025) + iq * 0.008)
  const ftRate = (big ? 0.35 : 0.25) + fin * 0.025
  const tov = Math.max(0.8, 1.4 + apg * 0.15 + ppg * 0.04 - (hnd + iq) * 0.04)
  const fga = ppg / (2 * p2 * (1 - s3) + 3 * p3 * s3 + ftRate * ft)
  return { mins: MINS, ppg, rpg, apg, spg, bpg, tov, p2, p3, s3, ft, ftRate, fga }
}
// a season's three-point shooting stays within reach of his touch: past two standard deviations hot (or cold) over the
// season so far, his next threes come back toward it (a .333 shooter doesn't run 62 of 120). Ordinary streaks untouched
function heatOf(sh) {
  const z = (sh.tpm - sh.exp) / Math.sqrt(Math.max(1, sh.v))
  return Math.abs(z) <= 2 ? 1 : clamp(0.85, 1.15, 1 - Math.sign(z) * (Math.abs(z) - 2) * 0.1)
}
// one night of it. mg: his share of a full night (minutes and touches); f: the other team's defense (a weak one > 1);
// form: his shooting that night; heat: heatOf, on his threes
function nightLine(r, L, mg, f, form, heat = 1) {
  const fe = 1 + (f - 1) * 0.6
  const fga = Math.max(0, Math.round(L.fga * mg * (1 + gauss(r) * 0.22)))
  const tpa = binom(r, fga, L.s3), tpm = binom(r, tpa, clamp(0, 0.7, L.p3 * fe * form * heat))
  const fgm2 = binom(r, fga - tpa, clamp(0, 0.85, L.p2 * fe * form))
  const fta = poisson(r, L.fga * L.ftRate * mg), ftm = binom(r, fta, L.ft)
  return {
    min: Math.round(clamp(6, 40, L.mins * mg + gauss(r) * 1.5)), pts: 2 * fgm2 + 3 * tpm + ftm, reb: tailOf(poisson(r, L.rpg * mg), 18), ast: tailOf(poisson(r, L.apg * mg * (0.7 + 0.3 * f)), 12),
    stl: tailOf(poisson(r, L.spg * mg * f), 6), blk: tailOf(poisson(r, L.bpg * mg), 7), tov: poisson(r, L.tov * mg), fgm: fgm2 + tpm, fga, tpm, tpa, ftm, fta,
  }
}
// his line fitted to the final (utils/cbbSimulation.js fitGameLine): points off as shots he didn't take, assists capped.
// (owner 12-19) a shot he didn't take takes its misses with it, at the night's own rate: trimming only makes ran a
// shooter's percentages down every time a big night met the final (a 46% shooter's season came out at 34%)
function fitLine(g, fit) {
  let over = g.pts - fit.pts
  const m3 = g.tpm ? (g.tpa - g.tpm) / g.tpm : 0, m2 = g.fgm > g.tpm ? (g.fga - g.tpa - (g.fgm - g.tpm)) / (g.fgm - g.tpm) : 0, m1 = g.ftm ? (g.fta - g.ftm) / g.ftm : 0
  let d3 = 0, d2 = 0, d1 = 0   // (misses owed)
  const three = () => { g.tpm--; g.tpa--; g.fgm--; g.fga--; g.pts -= 3; over -= 3; d3 += m3; while (d3 >= 1 && g.tpa > g.tpm) { g.tpa--; g.fga--; d3-- } }
  const two = () => { g.fgm--; g.fga--; g.pts -= 2; over -= 2; d2 += m2; while (d2 >= 1 && g.fga - g.tpa > g.fgm - g.tpm) { g.fga--; d2-- } }
  const one = () => { g.ftm--; g.fta--; g.pts--; over--; d1 += m1; while (d1 >= 1 && g.fta > g.ftm) { g.fta--; d1-- } }
  while (over > 0) {
    if (over >= 3 && g.tpm > 0) three()
    else if (over >= 2 && g.fgm > g.tpm) two()
    else if (g.ftm > 0) one()
    else if (g.fgm > g.tpm) two()
    else if (g.tpm > 0) three()
    else break
  }
  g.ast = Math.min(g.ast, fit.ast)
  return g
}
export const nightText = g => `${g.pts} pts, ${g.reb} reb, ${g.ast} ast${g.stl >= 3 ? `, ${g.stl} stl` : ''}${g.blk >= 3 ? `, ${g.blk} blk` : ''}`
export function seasonTotals(games) {
  const gs = games.filter(g => g.stats?.min != null).map(g => g.stats)
  const sum = k => gs.reduce((a, g) => a + (g[k] ?? 0), 0)
  const n = gs.length || 1
  const t = { gp: gs.length }
  for (const k of ['min', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta']) t[k] = sum(k)
  const dbl = g => [g.pts, g.reb, g.ast, g.stl, g.blk].filter(x => x >= 10).length
  return {
    ...t, mpg: r1(t.min / n), ppg: r1(t.pts / n), rpg: r1(t.reb / n), apg: r1(t.ast / n), spg: r1(t.stl / n), bpg: r1(t.blk / n), topg: r1(t.tov / n),
    fgPct: t.fga ? r1(t.fgm / t.fga * 100) : 0, tpPct: t.tpa ? r1(t.tpm / t.tpa * 100) : 0, ftPct: t.fta ? r1(t.ftm / t.fta * 100) : 0,
    high: gs.reduce((m, g) => Math.max(m, g.pts ?? 0), 0), dd: gs.filter(g => dbl(g) >= 2).length, td: gs.filter(g => dbl(g) >= 3).length,
    forty: gs.filter(g => g.pts >= 40).length,
  }
}
// the season in one line, his spot's numbers first
export function seasonText(t, pos, spot) {
  const f = v => (v ?? 0).toFixed(1)
  if (pos === 'big') return `${f(t.ppg)} ppg, ${f(t.rpg)} rpg, ${f(t.bpg)} bpg`
  return spot === 'PG' ? `${f(t.ppg)} ppg, ${f(t.apg)} apg, ${f(t.rpg)} rpg` : `${f(t.ppg)} ppg, ${f(t.rpg)} rpg, ${f(t.apg)} apg`
}

// ── The last possession: only what the final allows ──────────────────────────
// A win by one to three: his shot that put them ahead (a three for a lead of three or less, a two or two free throws
// for one or two, each from the line he has), the pass that set it up, or the stop that kept it. A loss by one to three:
// his shot at the buzzer, for the win or to tie, that didn't go. Nothing after a go-ahead shot: it's the game's last basket.
function lastPlay(r, g, m, big) {
  const am = Math.abs(m)
  if (am > 3 || r() > 0.55) return null
  const sec = 1 + Math.floor(r() * 8)
  const when = sec <= 1 ? 'with a second left' : `with ${sec} seconds left`
  if (m > 0) {
    const opts = []
    if (g.tpm > 0) opts.push(`Hit the go-ahead three ${when}`)
    if (am <= 2 && g.fgm > g.tpm) opts.push(big ? `Scored the go-ahead basket inside ${when}` : `Hit the go-ahead jumper ${when}`)
    if (am <= 2 && g.ftm >= 2) opts.push(`Made two free throws for the lead ${when}`)
    if (am <= 2 && g.ast > 0) opts.push(`Found an open teammate for the go-ahead basket ${when}`)
    if (am <= 2 && big && g.blk > 0) opts.push('Blocked a shot at the rim on the final possession')
    if (am <= 2 && !big && g.stl > 0) opts.push('Came up with a steal on the final possession')
    return opts.length ? opts[Math.floor(r() * opts.length)] : null
  }
  if (am === 3) return 'His three to tie at the buzzer was off'
  return r() < 0.5 && !big ? `His three for the win at the buzzer was off` : am === 1 ? 'His shot for the win at the buzzer rimmed out' : 'His shot to tie at the buzzer rimmed out'
}

// ── The schedule ─────────────────────────────────────────────────────────────
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const dateOf = day => { const d = new Date(Date.UTC(2026, 10, 28 + day)); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}` }   // (day 0: Nov 28)
export const STATE_ROUNDS = ['State First Round', 'State Second Round', 'State Quarterfinal', 'State Semifinal', 'State Final']
const FINISH = ['Lost in the first round', 'Lost in the second round', 'Lost in the state quarterfinal', 'Lost in the state semifinal', 'Lost in the state final']
const STATE_DAY = [91, 95, 99, 105, 107]   // (late February into the middle of March)
// a school's strength in points a game against an average one: its program, then this year's kids
const progOf = (seed, s) => gauss(seeded(`hs-prog-${seed}-${s.name}`)) * 6
const yearOf = (seed, s, k) => gauss(seeded(`hs-year-${seed}-${s.name}-${k}`)) * 3
// the round's opponent in the state tournament: better every round (a final's about 13 points better than average)
const roundR = (r, i) => 1.5 + 2.8 * i + gauss(r) * 3.2

function setting(c, k) {
  const school = c.hs?.school ?? newSchool(c.seed)
  const seed = c.seed ?? 'hs'
  const lg = hsLeague(`${seed}-hs`, school, 18)
  const at = i => lg[i % Math.max(1, lg.length)] ?? newSchool(`${seed}-x-${i}`)
  const league = Array.from({ length: 7 }, (_, i) => at(i)), others = Array.from({ length: 11 }, (_, i) => at(7 + i))
  const rate = s => progOf(seed, s) + yearOf(seed, s, k)
  // the state tournament's schools: from the rest of the state, never one he saw in the regular season
  const seen = new Set([school.name, ...lg.map(s => s.name)])
  const state = hsLeague(`${seed}-hs-state-${k}`, school, 14).filter(s => !seen.has(s.name)).slice(0, 5)
  for (let i = 0; state.length < 5 && i < 60; i++) { const s = newSchool(`${seed}-hs-st-${k}-${i}`); if (!seen.has(s.name) && !state.some(x => x.name === s.name)) state.push(s) }
  return { school, seed, league, others, state, rate }
}

// one game: his night first (a big night lifts his team), then the final, then his line on it
function playGame(r, X, { opp, oppR, home, neutral }) {
  const night = gauss(r)
  const hfa = neutral ? 0 : home ? HFA : -HFA
  const mu = X.our - oppR + hfa + night * NIGHT
  let m = Math.round(mu + gauss(r) * SD), ot = 0
  let total = Math.round(clamp(76, 156, TOTAL + gauss(r) * 11))
  let us, them
  const otA = [], otB = []   // (each overtime's points)
  if (m === 0) {
    // level after regulation: four-minute overtimes until someone wins one
    const tie = Math.round(total / 2)
    for (ot = 1; ot <= 3; ot++) {
      const x = 4 + Math.floor(r() * 7), d = Math.round(mu * 0.125 + gauss(r) * 3.5)
      if (d !== 0 || ot === 3) { const dd = d || (r() < phi(mu / SD) ? 1 : -1); otA.push(x + Math.max(0, dd)); otB.push(x + Math.max(0, -dd)); break }
      otA.push(x); otB.push(x)
    }
    us = tie + otA.reduce((a, x) => a + x, 0); them = tie + otB.reduce((a, x) => a + x, 0); m = us - them
  } else {
    if ((total + m) % 2) total++
    us = (total + m) / 2; them = (total - m) / 2
    const lo = Math.min(us, them)
    if (lo < 24) { us += 24 - lo; them += 24 - lo }
  }
  const am = Math.abs(m)
  let mg = am >= 26 ? 0.72 : am >= 19 ? 0.85 : 1
  if (r() < 0.05) mg *= 0.62   // (foul trouble)
  mg = mg * X.sf + ot * 4 / MINS
  const f = clamp(0.88, 1.1, 1 - oppR * 0.007)
  const form = 1 + night * 0.09 + gauss(r) * 0.05
  const g = nightLine(r, X.L, mg, f, form, heatOf(X.sh))
  const par = X.comp({ pts: X.L.ppg * mg / X.sf * f, reb: X.L.rpg * mg / X.sf, ast: X.L.apg * mg / X.sf, blk: X.L.bpg * mg / X.sf })
  // (his night fits the final: a huge one lifts his team's score with him; a loss stays a loss; an overtime keeps its score)
  const act = X.comp(g)   // (perf reads the night he had, before the final trims it)
  const fit = fitShare({ pts: g.pts, ast: g.ast, usual: X.L.ppg, my: us, opp: them, canWin: false, lift: !ot })
  if (fit.team > us) us = fit.team
  fitLine(g, fit)
  { const p3 = X.L.p3 * (1 + (f - 1) * 0.6); X.sh.tpm += g.tpm; X.sh.tpa += g.tpa; X.sh.exp += g.tpa * p3; X.sh.v += g.tpa * p3 * (1 - p3) }   // (heatOf's tally)
  const won = us > them
  const note = lastPlay(r, g, us - them, X.big)
  return { opp, home: !neutral && home, neutral: !!neutral, site: neutral ? 'neutral' : home ? 'home' : 'away', us, them, won, ot, line: nightText(g), stats: g, ...(note ? { note } : {}), _par: par, _act: act, _ot: [otA, otB] }
}

// the team model alone, many times over: what his grades predict for this schedule (perf's yardstick)
function expectTeam(X, sched, leagueR, ourLeagueIdx) {
  const r = seeded(`hs-exp-${X.key}`), N = 240, SDT = Math.sqrt(SD * SD + NIGHT * NIGHT)
  let sum = 0, sum2 = 0
  for (let it = 0; it < N; it++) {
    let w = 0
    const lw = leagueR.map(() => 0)
    for (const s of sched) {
      const won = r() < phi((X.our - s.oppR + (s.neutral ? 0 : s.home ? HFA : -HFA)) / SDT)
      if (won) w++
      if (s.li != null) { if (won) lw[ourLeagueIdx]++; else lw[s.li]++ }
    }
    for (let a = 0; a < leagueR.length; a++) for (let b = 0; b < leagueR.length; b++) {
      if (a === b || a === ourLeagueIdx || b === ourLeagueIdx) continue
      if (r() < phi((leagueR[a] - leagueR[b] + HFA) / SD)) lw[a]++; else lw[b]++
    }
    const place = 1 + lw.filter((x, i) => i !== ourLeagueIdx && (x > lw[ourLeagueIdx] || (x === lw[ourLeagueIdx] && r() < 0.5))).length
    let o = 0
    if (place <= 4) { o = 1; for (let i = 0; i < 5; i++) { if (r() < phi((X.our - roundR(r, i) + (i < 2 ? HFA * 0.5 : 0)) / SDT)) o++; else break } }
    const score = w + 1.5 * o
    sum += score; sum2 += score * score
  }
  const mean = sum / N
  return { mean, sd: Math.max(1, Math.sqrt(Math.max(0, sum2 / N - mean * mean))) }
}

// ── A season ─────────────────────────────────────────────────────────────────
export function playHoopsSeason(c, k) {
  const pos = groupOf(c), spot = spotOf(c), big = pos === 'big'
  const b = hsBuild(c), ovr = hsOvr(c)
  const S = setting(c, k)
  const key = `${S.seed}-${S.school.name}-${S.school.mascot}-${k}`
  const r = seeded(`hs-hoops-${key}`)
  const cast = gauss(seeded(`hs-cast-${S.seed}-${S.school.name}`)) * 3 - 0.5 + gauss(seeded(`hs-cast-${key}`)) * 3
  const L = hsLine(b, pos, spot, k ? 1.04 : 1, ovr)
  const comp = big ? g => g.pts + 0.8 * g.reb + 1.5 * g.blk : spot === 'PG' ? g => g.pts + 0.9 * g.ast + 0.3 * g.reb : g => g.pts + 0.6 * g.ast + 0.4 * g.reb
  const X = { key, L, big, comp, our: cast + impactOf(ovr, k), sf: clamp(0.88, 1.12, 1 + gauss(r) * 0.05), sh: { tpm: 0, tpa: 0, exp: 0, v: 0 } }

  // the regular season: six non-league games, the holiday tournament (three, neutral), the league twice through
  // with two showcase games in it
  const leagueR = S.league.map(S.rate)
  const homeFirst = r() < 0.5
  const sched = []
  for (let i = 0; i < 6; i++) sched.push({ opp: S.others[i], oppR: S.rate(S.others[i]), home: i % 2 === (homeFirst ? 0 : 1) })
  for (let i = 6; i < 9; i++) sched.push({ opp: S.others[i], oppR: S.rate(S.others[i]), neutral: true, event: 'Holiday tournament' })
  const lgOrder = S.league.map((_, i) => ({ i, k: r() })).sort((a, bb) => a.k - bb.k).map(x => x.i)
  const legs = [...lgOrder.map((i, j) => ({ li: i, home: (j % 2 === 0) === homeFirst })), ...lgOrder.map((i, j) => ({ li: i, home: (j % 2 === 0) !== homeFirst }))]
  legs.forEach((g, j) => {
    sched.push({ opp: S.league[g.li], oppR: leagueR[g.li], home: g.home, li: g.li, conf: true })
    if (j === 4 || j === 10) { const o = S.others[9 + (j === 4 ? 0 : 1)]; sched.push({ opp: o, oppR: S.rate(o), neutral: true, event: 'Showcase' }) }
  })
  const games = sched.map((s, i) => ({ n: i + 1, date: dateOf(Math.round(i * 3.4)), round: null, ...(s.conf ? { conf: true } : {}), ...(s.event ? { event: s.event } : {}), ...playGame(r, X, s) }))

  // the league table: his games as played, everyone else's drawn from their strength
  const ME = S.league.length
  const lw = [...S.league.map(() => 0), 0], ll = [...S.league.map(() => 0), 0]
  for (const [i, s] of sched.entries()) if (s.li != null) { if (games[i].won) { lw[ME]++; ll[s.li]++ } else { ll[ME]++; lw[s.li]++ } }
  for (let a = 0; a < ME; a++) for (let bb = 0; bb < ME; bb++) {
    if (a === bb) continue
    if (r() < phi((leagueR[a] - leagueR[bb] + HFA) / SD)) { lw[a]++; ll[bb]++ } else { lw[bb]++; ll[a]++ }
  }
  const tb = lw.map(() => r())
  const order = lw.map((_, i) => i).sort((a, bb) => lw[bb] - lw[a] || tb[bb] - tb[a])   // (a tie: a coin)
  const place = order.indexOf(ME) + 1
  const standings = order.map(i => ({ school: i === ME ? S.school : S.league[i], w: lw[i], l: ll[i], ...(i === ME ? { me: true } : {}) }))

  // the state tournament: the league's top four
  let reached = -1, champion = false
  if (place <= 4) {
    for (let i = 0; i < STATE_ROUNDS.length; i++) {
      const oppR = roundR(r, i) + (i < 2 ? (place - 2.5) * 0.8 : 0)
      const g = { n: games.length + 1, date: dateOf(STATE_DAY[i]), round: STATE_ROUNDS[i], ...playGame(r, X, { opp: S.state[i], oppR, home: i < 2 && X.our >= oppR, neutral: i >= 2 }) }
      games.push(g)
      reached = i
      if (!g.won) break
      if (i === STATE_ROUNDS.length - 1) champion = true
    }
  }
  const w = games.filter(g => g.won).length, l = games.length - w
  const finish = champion ? 'State champions' : reached < 0 ? 'Missed the state tournament' : FINISH[reached]

  // perf: his line against what his grades predict on this schedule, and his team's results against the same
  const par = games.reduce((a, g) => a + g._par, 0), act = games.reduce((a, g) => a + g._act, 0)
  const statZ = (act - par) / Math.max(1, par * 0.075)
  const E = expectTeam(X, sched, leagueR, ME)
  const teamScore = games.filter(g => !g.round && g.won).length + 1.5 * (place <= 4 ? 1 + games.filter(g => g.round && g.won).length : 0)
  const teamZ = (teamScore - E.mean) / E.sd
  const perf = Math.round(clamp(-1, 1, (0.65 * statZ + 0.45 * teamZ) / 1.7) * 100) / 100
  // (his three best nights: the offers follow them, recruit.js)
  for (const g of [...games].sort((a, bb) => bb._act - a._act).slice(0, 3)) g.big = true
  // the score by quarter (and overtime): an overtime game level after four
  for (const g of games) {
    const q = seeded(`hs-q-${key}-${g.n}`), [oa, ob] = g._ot
    const split = tot => { const wq = [0, 1, 2, 3].map(() => 0.8 + q() * 0.4), sw = wq.reduce((a, x) => a + x, 0), out = wq.map(x => Math.round(x / sw * tot)); out[3] += tot - out.reduce((a, x) => a + x, 0); return out }
    g.periods = { us: [...split(g.us - oa.reduce((a, x) => a + x, 0)), ...oa], them: [...split(g.them - ob.reduce((a, x) => a + x, 0)), ...ob] }
    delete g._par; delete g._act; delete g._ot
  }

  const totals = seasonTotals(games)
  const honors = honorsOf({ t: totals, big, spot, w, place, champion, reached, perf, ovr })
  const regW = games.filter(g => !g.round && g.won).length
  return {
    k, cls: k ? 'SR' : 'JR', games, w, l, regW, regL: games.filter(g => !g.round).length - regW, champion, finish, totals, line: seasonText(totals, pos, spot), perf, honors,
    league: { w: lw[ME], l: ll[ME], place, of: ME + 1, standings },
  }
}

// ── Honors: his league and his state ─────────────────────────────────────────
// level: a season in points a game, the other numbers counted in (a big's boards and blocks, a guard's assists)
function honorsOf({ t, big, spot, w, place, champion, reached, perf, ovr }) {
  const level = t.ppg + (big ? 0.6 * (t.rpg - 9) + 1.5 * (t.bpg - 2) : (spot === 'PG' ? 0.7 : 0.4) * (t.apg - 4) + 0.3 * (t.rpg - 5))
  // (the country's honor is the national all-star game, invited off his final ranking: lib/hs/recruit.js bookAllStar)
  const out = []
  if (level >= 27 && perf >= 0.15 && starsFor(ovr) >= 4 && (champion || (w >= 24 && reached >= 3))) out.push('State Player of the Year')
  else if (level >= 26 || (level >= 21 && w >= 15)) out.push('All-State')
  if (level >= 26 || (level >= 21 && place <= 2)) out.push('League Player of the Year')
  else if (level >= 13) out.push('All-League')
  return out.slice(0, 2)   // (the best two, as football's)
}

// ── His season sheet (SimKit StatSheet: cols with their values, sheetRows; the big three) ──
// Per game, basketball's way (the sheet's head says "per game" once: statRow), in words; the shooting as
// percentages, the season high
const COLS = [['ppg', 'PTS', 'Points'], ['rpg', 'REB', 'Rebounds'], ['apg', 'AST', 'Assists'], ['spg', 'STL', 'Steals'],
  ['bpg', 'BLK', 'Blocks'], ['fgPct', 'FG%', null, v => `${v.toFixed(1)}%`], ['tpPct', '3P%', null, v => `${v.toFixed(1)}%`], ['ftPct', 'FT%', null, v => `${v.toFixed(1)}%`], ['high', 'HIGH', 'Season high']]
const PER_GAME = new Set(['ppg', 'rpg', 'apg', 'spg', 'bpg'])
function statCols(c, season) {
  const t = season?.totals ?? {}
  return [{ key: 'gp', label: 'GP', val: t.gp ?? season?.games?.length ?? 0 },
    ...COLS.map(([key, label, name, fmt]) => ({ key, label, ...(name ? { name } : {}), val: t[key] ?? 0, fmt: fmt ?? (PER_GAME.has(key) ? v => v.toFixed(1) : v => String(v)) }))]
}
const statTop = c => (groupOf(c) === 'big' ? ['ppg', 'rpg', 'bpg'] : spotOf(c) === 'PG' ? ['ppg', 'apg', 'rpg'] : ['ppg', 'rpg', 'apg'])

// ── The adapter (lib/hs/recruit.js) ──────────────────────────────────────────
// (a recruit is ranked at his spot, the way the services list them: about a fifth of the country's top players are
// point guards, a sixth centers)
const SPOT_SHARE = { PG: 0.2, SG: 0.2, SF: 0.22, PF: 0.22, C: 0.16 }
export const hsHoops = {
  sport: 'bucket',
  loadColleges: () => loadCBB().then(d => { registerLogos(d.teams, d.others); return d }),
  base(c) {
    const ovr = hsOvr(c), spot = spotOf(c)
    const rk = rankFor(ovr, groupOf(c), c.seed, c.ovr)
    const posRank = Math.max(1, Math.round(rk.overall * SPOT_SHARE[spot] + seeded(`hs-posrank-${c.seed}`)() * 1.2))
    return { ovr, stars: starsFor(ovr), rank: { overall: rk.overall, posRank }, posLabel: spot }
  },
  playSeason: playHoopsSeason,
  // the schools offering him (College Basketball's recruiting: cbbRecruit offersFor first, its longer list after)
  offerPool(data, { c, stars, ovr, seed, skip = [], n = 5 }) {
    const pos = groupOf(c), spot = spotOf(c)
    const top = offersFor(data, { stars, ovr, pos, seed, skip, n, spot })
    if (top.length >= n) return top
    const more = moreOffers(data, { stars, ovr, pos, spot, skip: [...skip, ...top.map(o => o.short)], seed: `${seed}-more` })
    return [...top, ...more.slice(0, n - top.length).map(({ more: _m, ...o }) => o)]
  },
  statCols, statTop, statRow: 'Per game', rounds: STATE_ROUNDS, games: 25,
  // a game opened from the log (SimKit GameDetail): his box line, the way the basketball season pages read it
  gameStats: (c, g) => { const st = g.stats ?? {}; return [[st.pts, 'Pts'], [st.reb, 'Reb'], [st.ast, 'Ast'], groupOf(c) === 'big' ? [st.blk, 'Blk'] : [st.stl, 'Stl'], [`${st.fgm}-${st.fga}`, 'FG'], [`${st.tpm}-${st.tpa}`, '3PT']] },
}
export default hsHoops
