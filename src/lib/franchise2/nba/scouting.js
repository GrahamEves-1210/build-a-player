// NBA FRANCHISE: the scouting report on a draft prospect (owner-approved player report, 12-02). What a front office's
// write-up says of him: who he plays like (a real NBA man, today's or one of the greats, by the shape of his game:
// his grades against his own average, at his spot), his strengths in a scout's few words, and his floor and his
// ceiling (a role a line, and from a report on, a comp at that level).
// The fog: the report reads what the staff has seen. Unscouted, the floor and ceiling come off the board's range
// (draft.js rangeOf: the consensus read) and are roles only; one report puts a name on the ceiling; a full report
// shows the true ceiling, a comp on the floor too, and the staff's own verdict (a bust, a late bloomer).
//   scoutReport(F, p) -> { sure: 0|1|2, like, also?, str: [text], floor: { v, role, comp? }, ceil: { v, role, comp? }, gen? }
//   GENERATIONAL: a class now and then has a franchise-changing talent (draft.js makeClass, p.gen); genLine is what the
//   scouts call him.
import { NBA_GUARD_PLAYERS } from '../../../data/nba-guards'
import { NBA_BIG_PLAYERS } from '../../../data/nba-bigs'
import { NBA_ALLTIME_GUARD_PLAYERS } from '../../../data/nba-guard-legends'
import { NBA_ALLTIME_BIG_PLAYERS } from '../../../data/nba-big-legends'
import { ovrOfAttrs, TEAM } from './league'
import { rangeOf, tagOf, genLine } from './draft'

// ── The pool: every real man with grades, at his best (a man in both lists is one entry a list) ──────────────────
let POOL = null
function pool() {
  if (POOL) return POOL
  const out = []
  const add = (list, g, era) => { for (const x of list) if (x?.attrs && x.name) out.push({ n: x.name, g, sp: x.position ?? (g === 'big' ? 'C' : 'SG'), a: x.attrs, o: ovrOfAttrs(g, x.attrs), era, t: x.team, yrs: x.years ?? null }) }
  add(NBA_GUARD_PLAYERS, 'guard', 'now'); add(NBA_BIG_PLAYERS, 'big', 'now')
  add(NBA_ALLTIME_GUARD_PLAYERS, 'guard', 'all'); add(NBA_ALLTIME_BIG_PLAYERS, 'big', 'all')
  for (const q of out) q.m = mean(q.a)
  POOL = out
  return out
}
const mean = a => { const v = Object.values(a).filter(x => x != null); return v.reduce((s, x) => s + x, 0) / (v.length || 1) }
const SPOTS = ['PG', 'SG', 'SF', 'PF', 'C']
const spotGap = (a, b) => { const d = Math.abs(SPOTS.indexOf(a) - SPOTS.indexOf(b)); return d === 0 ? 0 : d === 1 ? 0.55 : 1.6 }
// how alike two games are: each grade against the man's own average (a 75 who shoots and defends plays like a 90 who
// shoots and defends), and the spot
function shape(p, pm, q) {
  let d = 0, k = 0
  for (const t of Object.keys(p.a)) { const v = q.a[t]; if (v == null) continue; d += Math.abs((p.a[t] - pm) - (v - q.m)); k++ }
  return (k ? d / k : 9) + spotGap(p.p, q.sp)
}
// the closest man (a few nearly as close: one picked by the prospect's id, so one flat-graded veteran isn't half the
// class's comp). now: today's men only; star: the greats only at an All-Star level (a kid knows them)
function best(p, pm, { at = null, w = 0, min = -1, now = false, skip = new Set() } = {}) {
  const c = []
  for (const q of pool()) {
    if (q.g !== p.g || skip.has(q.n) || q.o < min || (q.era === 'all' && (now || q.o < 88))) continue
    c.push([shape(p, pm, q) + (at == null ? 0 : w * Math.abs(q.o - at)), q])
  }
  if (!c.length) return null
  c.sort((a, b) => a[0] - b[0])
  const near = c.filter(x => x[0] <= c[0][0] + 0.25).slice(0, 6)
  let h = 7; for (const ch of `${p.i}-${p.n}-${at}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const top = near[h % near.length][1]
  return { n: top.n, era: top.era, t: top.t, yrs: top.yrs, o: top.o }
}
export const compText = c => (c ? `${c.n} (${c.era === 'now' ? TEAM[c.t]?.short ?? c.t : c.yrs ?? 'all-time'})` : '')

// ── The role a level reads as ─────────────────────────────────────────────────
// (the league's scale: the best men 95-98, the tenth best about 91, the 25th 88, a starter 83, the rotation 79)
const TIER = [[95, 'MVP-caliber'], [91, 'All-NBA'], [87, 'All-Star'], [83, 'starting'], [79, 'rotation'], [75, 'backup'], [0, 'end-of-bench']]
const tierOf = v => TIER.find(([lo]) => v >= lo)[1]
// what kind of player: his best grades against his own average, at his spot
function nounOf(p) {
  const a = p.a, m = mean(a), up = t => (a[t] ?? 0) - m
  if (p.g === 'guard') {
    const shoot = up('jumpShot') >= 0.6, d = up('perimeterDefense') >= 0.6, run = up('finishing') + up('bounce') >= 1.4, make = up('passing') + up('handles') >= 1.4
    if (p.p === 'PG') return make && shoot ? 'lead guard' : d ? 'two-way point guard' : shoot ? 'scoring point guard' : make ? 'pass-first point guard' : 'point guard'
    if (p.p === 'SG') return shoot && d ? '3-and-D guard' : make ? 'combo guard' : run ? 'slashing guard' : shoot ? 'shooting guard' : d ? 'defensive guard' : 'shooting guard'
    return shoot && d ? '3-and-D wing' : make ? 'playmaking wing' : run ? 'slashing wing' : shoot ? 'scoring wing' : d ? 'defensive wing' : 'wing'
  }
  const shoot = up('jumpShot') >= 0.6, rim = up('interiorDefense') >= 0.6, pass = up('playmaking') >= 0.6, glass = up('rebounding') >= 0.6, run = up('finishing') + up('bounce') >= 1.4
  if (p.p === 'PF') return shoot ? 'stretch four' : pass ? 'playmaking forward' : rim ? 'defensive forward' : run ? 'athletic four' : glass ? 'rebounding forward' : 'power forward'
  return rim && shoot ? 'two-way big' : rim ? 'rim protector' : pass ? 'playmaking big' : shoot ? 'stretch big' : run ? 'rim-running big' : glass ? 'rebounding big' : 'center'
}
export const roleOf = (p, v) => `${tierOf(v)} ${nounOf(p)}`

// ── Strengths: his best grades against his own average, in a scout's words ───────────────────────────────────────
const STR = {
  jumpShot: { guard: 'Shoots it with range', big: 'Stretches the floor' },
  finishing: { guard: 'Finishes through contact', big: 'Soft touch around the rim' },
  passing: { guard: 'Sees the whole floor' },
  handles: { guard: 'Tight handle in traffic' },
  perimeterDefense: { guard: 'Defends the point of attack' },
  speed: { guard: 'Quick first step', big: 'Runs the floor' },
  bounce: { guard: 'Explosive off two feet', big: 'Plays above the rim' },
  size: { guard: 'Plus length for the position', big: 'NBA-ready frame' },
  basketballIQ: { guard: 'Advanced feel for the game', big: 'Reads the floor like a guard' },
  clutch: { guard: 'Wants the ball late', big: 'Steady late in games' },
  rebounding: { big: 'Cleans the glass' },
  playmaking: { big: 'Passes out of the short roll' },
  interiorDefense: { big: 'Protects the rim' },
}
function strengths(p, n) {
  const m = mean(p.a)
  return Object.entries(p.a).map(([t, v]) => [t, v - m + v * 0.05]).sort((x, y) => y[1] - x[1])
    .map(([t]) => STR[t]?.[p.g] ?? STR[t]?.guard).filter(Boolean).slice(0, n)
}

// ── The report ───────────────────────────────────────────────────────────────
export function scoutReport(F, p) {
  if (!p?.a || !p.g) return null
  const sure = Math.min(2, p.sc ?? 0)
  const R = rangeOf(p)
  const pm = mean(p.a)
  // his floor and ceiling as the staff reads them (a full report: the truth; before it, the board's range)
  const tag = sure >= 2 ? tagOf(p) : null
  // (a bust's ceiling is about what he is now, and he can slide back from it)
  const ceilV = sure >= 2 ? Math.max(p.pk, p.o) : R.hi
  const floorV = Math.min(ceilV, sure >= 2 ? (p.pk <= p.o + 2 ? Math.min(p.pk, p.o) - 2 : Math.max(p.o + 2, p.pk - 7)) : Math.max(p.o + 1, R.lo - 4))
  const mid = (ceilV + floorV) / 2
  // (who he plays like: today's men, the ones a fan has watched)
  // (by the board's read of him, so the comp is the same man before and after a report: style, not the verdict)
  const look = (p.o + (p.seen ?? p.pk)) / 2
  const like = best(p, pm, { at: look, w: 0.07, min: Math.max(70, look - 8), now: true })
  const skip = new Set([like?.n])
  const ceil = { v: ceilV, role: roleOf(p, ceilV) }
  const floor = { v: floorV, role: roleOf(p, floorV) }
  if (sure >= 1) { ceil.comp = best(p, pm, { at: ceilV, w: 0.3, min: ceilV - 4, skip }); skip.add(ceil.comp?.n) }
  if (sure >= 2) floor.comp = best(p, pm, { at: floorV, w: 0.3, now: true, skip })
  const also = sure >= 1 ? best(p, pm, { at: look, w: 0.07, min: Math.max(70, look - 8), now: true, skip: new Set([...skip, floor.comp?.n]) }) : null
  return { sure, like, ...(also && { also }), str: strengths(p, sure ? 3 : 2), floor, ceil, ...(tag && tag !== 'SOLID' && { tag }), gen: genLine(F, p) }
}
export const SURE_TEXT = ['EARLY READ', 'SCOUTED', 'FULL REPORT']
