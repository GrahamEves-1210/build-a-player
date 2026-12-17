// THE ALL-STAR GAME (basketball Career, 2026-12-02, players: "All-Stars should be picked at the All-Star break, not at
// the end of the year"). At the break (allStarBreak.js allStarGame: after game 53-55 of 82, the real league's) the
// teams are named off the season so far, the way the real vote and the coaches' picks go: his line to date and his
// team's record to date, the bar the year-end vote used (29: lib/career.js hoopVote), at least half the games played.
// The game itself is played that Sunday, East against West: twelve a side (the conference's best men that season, and
// him when he made it), a real All-Star score (the 160s to the 190s), every man's minutes and line, the MVP from the
// winners. Pure and seeded; lib/career.js advanceWeek calls asgBeat, bookSeason reads c.active.asg.
import { seeded } from './rng.js'
import { NBA_GUARD_PLAYERS, GUARD_TYPES } from '../data/nba-guards.js'
import { NBA_BIG_PLAYERS, BIG_TYPES } from '../data/nba-bigs.js'
import { calcBucketOVR } from '../utils/bucketSimulation.js'
import { BIRTH_NBA } from '../data/player-ages.js'
import { eraTableFor, eraHoopPool, toModern, customHoopBars, customHoopEnv, eraCode } from './era.js'   // (a Career in another era or on an imported roster: that league's men, lib/era.js)

export const EAST = new Set(['ATL', 'BOS', 'BKN', 'CHA', 'CHI', 'CLE', 'DET', 'IND', 'MIA', 'MIL', 'NYK', 'ORL', 'PHI', 'TOR', 'WAS'])
export const confOf = s => (EAST.has(s) ? 'E' : 'W')
const confOfNow = confOf
export const ASG_BAR = 29
const r10 = v => Math.round(v * 10) / 10

let POOL = null
const pool = (c = null) => {
  const T = c?.era ? eraTableFor(c) : null
  if (T) return eraHoopPool(T)
  if (POOL) return POOL
  const seen = new Map()
  for (const p of [...NBA_GUARD_PLAYERS, ...NBA_BIG_PLAYERS]) if (p.attrs && !seen.has(p.name)) seen.set(p.name, p)
  return (POOL = [...seen.values()])
}
const OVR = new Map()
const ovrOf = p => {
  if (p.era) return p.ovr
  if (!OVR.has(p.name)) {
    const big = NBA_BIG_PLAYERS.includes(p) && !NBA_GUARD_PLAYERS.some(g => g.name === p.name), types = big ? BIG_TYPES : GUARD_TYPES
    let o = p.ovr
    if (o == null) { try { o = calcBucketOVR(Object.fromEntries(types.map(t => [t, { val: p.attrs?.[t] ?? 5 }])), types, big ? 'big' : 'guard') } catch { o = 80 } }
    OVR.set(p.name, Math.round(o ?? 80))
  }
  return OVR.get(p.name)
}
const isBig = p => (p.era ? /^(PF|C)$/.test(p.position ?? '') : NBA_BIG_PLAYERS.includes(p) && !NBA_GUARD_PLAYERS.some(g => g.name === p.name))

// his season to the break: the games he played through game k, his team's record through it
export function lineAt(D, k) {
  const all = (D?.games ?? []).slice(0, k), played = all.filter(g => g && !g.sat)
  const gp = played.length, n = Math.max(1, gp)
  const sum = key => played.reduce((s, g) => s + (g[key] ?? 0), 0)
  const w = all.filter(g => g?.won).length
  return { gp, ppg: r10(sum('pts') / n), rpg: r10(sum('reb') / n), apg: r10(sum('ast') / n), w, l: all.length - w, k }
}
// the vote: the year-end one's measure, his team's pace over 82 games in place of its final record
export function asgVote(pos, L) {
  const pace = L.k ? (L.w / L.k) * 82 : 41
  return L.ppg + (pos === 'guard' ? L.apg + 0.7 * L.rpg : 0.8 * L.rpg + 0.8 * L.apg) + 0.15 * (pace - 41)
}

// The game: twelve a side, the conference's best that season (not retired, not past 39), him in his own when he made it
export function asgGame(c, me = null) {
  const r = seeded(`${c.seed}-asg-${c.year}`)
  const season = c.season ?? 2026, gone = new Set(c.gone ?? [])
  const teamOf = p => c.dealt?.[p.name] ?? p.team
  const T = c.era ? eraTableFor(c) : null
  const confOf = T ? s => (/^E/i.test(T.teamOf(s).conf ?? '') ? 'E' : 'W') : confOfNow
  const myConf = confOf(c.team)
  const men = pool(c).filter(p => !gone.has(p.name) && p.name !== c.name && (p.era ? p.age : BIRTH_NBA[p.name] ? season - BIRTH_NBA[p.name] : 27) <= 39 && teamOf(p))
  const side = k => {
    const list = men.filter(p => confOf(teamOf(p)) === k).map(p => ({ name: p.name, team: teamOf(p), o: ovrOf(p) + r() * 3, big: isBig(p) }))
      .sort((a, b) => b.o - a.o).slice(0, me && k === myConf ? 11 : 12)
    if (me && k === myConf) list.splice(me.starter ? 2 : 6, 0, { name: c.name, team: c.team, o: me.o, big: c.pos === 'big', me: true })
    return list
  }
  const E = side('E'), W = side('W')
  // the score: the modern game's, East and West a few points apart now and then a blowout
  // (another era's game: at the scoring of the day, about a tenth over a league night's)
  // (an imported league: today's game at its own shooting, twice its night's points shift: lib/era.js customHoopEnv)
  const base = T?.era?.env?.ppg ? Math.round(T.era.env.ppg * 1.1) + Math.floor(r() * 20) : 165 + Math.floor(r() * 26) + 2 * (customHoopEnv(T)?.pts ?? 0)
  const gap = Math.round((r() - 0.5) * 26)
  const pts = { E: base + Math.max(0, gap), W: base + Math.max(0, -gap) }
  if (pts.E === pts.W) pts[r() < 0.5 ? 'E' : 'W'] += 2
  const line = (list, total) => {
    // minutes: the five starters 24-30, the bench 12-20, 240 in all
    const mins = list.map((x, i) => (i < 5 ? 24 + r() * 6 : 12 + r() * 8))
    const ms = mins.reduce((a, b) => a + b, 0)
    const m = mins.map(v => Math.max(6, Math.round(v * 240 / ms)))
    const wt = list.map((x, i) => m[i] * (Math.max(1, x.o - 72) ** 1.2) * (0.6 + r() * 0.9) * (x.me && me ? 0.7 + Math.min(0.5, me.ppg / 50) : 1))
    const W0 = wt.reduce((a, b) => a + b, 0)
    const rows = list.map((x, i) => {
      const reb = Math.round(m[i] * (x.big ? 0.32 : 0.15) * (0.6 + r() * 0.8))
      const ast = Math.round(m[i] * (x.big ? 0.1 : 0.22) * (0.6 + r() * 0.8))
      // (another era: the club as that year's box scores printed it, SF not the reference site's SFW: lib/era.js eraCode)
      return { name: x.name, team: T ? eraCode(T, x.team) : x.team, min: m[i], pts: Math.round(total * wt[i] / W0), reb, ast, ...(x.me && { me: true }), ...(i < 5 && { st: 1 }) }
    })
    // (rounding squared away on the top scorer: the rows add up to the team's score)
    const sum = rows.reduce((a, x) => a + x.pts, 0)
    if (sum !== total) { const top = rows.reduce((a, x) => (x.pts > a.pts ? x : a), rows[0]); top.pts += total - sum }
    return rows
  }
  const box = { E: line(E, pts.E), W: line(W, pts.W), e: pts.E, w: pts.W }
  const win = pts.E > pts.W ? 'E' : 'W'
  // the MVP: the winners' best night (points, then the rest of the line)
  const mvp = [...box[win]].sort((a, b) => (b.pts + 0.5 * b.reb + 0.7 * b.ast) - (a.pts + 0.5 * a.reb + 0.7 * a.ast))[0]
  box.win = win
  box.mvp = mvp?.name ?? null
  return box
}

// The hook (lib/career.js advanceWeek, game by game): at the break, the teams named and the game played. hurt: the
// injury that keeps a selected man out (he's still an All-Star; an injury replacement plays). Returns { set, notes }.
export function asgBeat(c, D, k, { at, hurt = null, first = true, count = 0 } = {}) {
  const a = c.active
  if (a.asg || a.po || k !== at) return null
  const L = lineAt(D, k)
  const T = c.era ? eraTableFor(c) : null
  // (another era: his line read on today's scale, where the bar is)
  // (an imported league: against its own bar, lib/era.js customHoopBars)
  const v = asgVote(c.pos, T?.modern ? { ...L, ...toModern(T, { ppg: L.ppg, rpg: L.rpg, apg: L.apg }, { pos: c.pos }) } : L) - (customHoopBars(T)?.vote ?? 0)
  const sel = L.gp >= Math.ceil(k * 0.5) && v >= ASG_BAR
  const starter = sel && v >= ASG_BAR + 5
  const me = sel && !hurt ? { starter, o: 80 + Math.min(14, (v - ASG_BAR) * 1.5), ppg: L.ppg } : null
  const box = asgGame(c, me)
  const east = T ? /^E/i.test(T.teamOf(c.team).conf ?? '') : confOf(c.team) === 'E'
  // (before 1970-71 the league's halves were divisions)
  const Conf = T?.era && !T.era.custom && T.era.season <= 1970 ? 'Division' : 'Conference'
  const cf = east ? 'Eastern' : 'Western'
  const nth = count + 1
  const notes = []
  if (sel) {
    const how = starter ? `an All-Star starter for the ${cf} ${Conf}` : `an All-Star, a reserve for the ${cf} ${Conf}`
    notes.push({ note: `${c.name} is named ${how}${first ? ' for the first time' : `, his ${ord(nth)} selection`}: ${L.ppg} points, ${L.rpg} rebounds and ${L.apg} assists a game at the break.${hurt ? ` The ${hurt} keeps him out of the game.` : ''}`, noteKind: 'ALL-STAR' })
  } else if (v >= ASG_BAR - 4 && L.gp >= Math.ceil(k * 0.5)) {
    notes.push({ note: `${c.name} is left off the ${cf} ${Conf} All-Star team. ${L.ppg} points a game wasn't enough with the coaches.`, noteKind: 'ALL-STAR' })
  }
  const mine = (box.E.concat(box.W)).find(x => x.me)
  // ("1 assist", not "1 assists": an old era's line; today's careers keep their saved wording as it was)
  const one = n => n === 1 && !!T?.era && !T.era.custom
  const score = `${box.win === 'E' ? `East ${box.e}, West ${box.w}` : `West ${box.w}, East ${box.e}`}`
  const mvp = box.mvp === c.name ? `${c.name} is the MVP` : `${box.mvp} is the MVP`
  notes.push({ note: `${score}. ${mine ? `${c.name}: ${mine.pts} ${one(mine.pts) ? 'point' : 'points'}, ${mine.reb} ${one(mine.reb) ? 'rebound' : 'rebounds'} and ${mine.ast} ${one(mine.ast) ? 'assist' : 'assists'} in ${mine.min} minutes. ` : ''}${mvp}.`, noteKind: 'ALL-STAR GAME', asg: 1 })
  return { set: { asg: { at: k, sel, ...(starter && { starter: 1 }), line: L, ...(hurt && { hurt }), box } }, notes }
}
const ord = n => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
