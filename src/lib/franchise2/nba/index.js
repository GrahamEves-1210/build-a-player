// NBA FRANCHISE: the engine's front door. createNbaFranchise, the saves (their own keys: never football's), and
// everything the screens read. The state's shape: STATE.md.
import { buildTeams, SHORTS, TEAM, FIRST_YEAR, teamOvr, ROSTER_MAX, TYPES, DIV_OF, CONF_OF } from './league'
import { CAR_K } from './offseason'
import { makeSchedule } from './schedule'
import { makePicks, makeClass } from './draft'
import { records, recText, catchUp } from './season'
import { addNews, fixWire, wireTime } from './news'
import { placeBuilds, reseatBuilds, BUILD_MAX } from './builds'
import * as X from './seams'
import { numberAll, needsNumbers } from './numbers'
import { lightInit } from './light'
import { ensureStaff, fixFive, styleOf } from './coach'
import { fixRetired } from './realCareers'
import { homePos } from './position'

export * from './league'
export * from './schedule'
export * from './season'
export * from './draft'
export * from './scouting'
export * from './offseason'
export * from './news'
export * from './moments'
export * from './builds'
export * from './light'
export { posMoves, movePos, SPOT_NAME } from './position'
export * as NC from './coach'
export { X as CAP_SIM }

export const NBA_SAVE_V = 1
export const SLOTS_N = 3

// setup: { seed, team, slot, owner, sandbox, builds: [{ spot, build, types, name, num, face }], rules: { cap, inj }, pace: 'light' | 'full',
//         coach: coach.js finishCoach (the GM's head coach), staff: { oc, dc, pd } (hires: none from the setup, which keeps the team's staff) }
export function createNbaFranchise(setup) {
  const F = {
    v: NBA_SAVE_V, sport: 'nba', seed: setup.seed, slot: setup.slot ?? 0, owner: setup.owner ?? 'Guest', sandbox: !!setup.sandbox,
    team: setup.team, year: FIRST_YEAR, nid: 1, builds: [], hist: [], retired: [], rings: 0, news: [], wv: 1, board: [], sp: 4,
    moments: setup.moments ?? 'advanced',
    // the setup's MODE: 'full' (every night, every offseason stop) or 'light' (the season and the summer in a few steps)
    pace: setup.pace === 'light' ? 'light' : 'full',
    // the GM's head coach, built in the setup (coach.js finishCoach); none from an older setup
    ...(setup.coach && { coach: setup.coach }),
  }
  if (setup.rules?.cap === false) F.noCap = 1
  if (setup.rules?.inj === false) F.noInj = 1
  buildTeams(F, { dealOnLoad: X.dealOnLoad })
  ensureStaff(F, { mine: setup.staff ?? null })   // the league's coaching staffs, the GM's hires in his (coach.js)
  F.phase = 'season'
  // the GM's own builds: named in the setup, onto the roster as rookies (builds.js)
  F.builds = (setup.builds ?? []).slice(0, BUILD_MAX).map(B => ({ pos: B.pos, ...(B.spot && { spot: B.spot }), build: B.build, types: B.types ?? null, name: B.name, num: B.num, face: B.face ?? null, age: 20, ...(B.sandbox && { sandbox: 1 }) }))
  if (F.builds.some(B => B.sandbox)) F.sandbox = true
  // (the GM is named first: his builds' signings and the payroll lines they bring come after it on the wire)
  addNews(F, { k: 'gm', tag: 'FRONT OFFICE', s: F.team, text: `The ${TEAM[F.team].name} have named ${F.owner} general manager` })
  placeBuilds(F)
  numberAll(F)
  F.ss = {}; F.ps = {}; F.log = []; F.box = []; F.po = null
  makeSchedule(F)
  // (the setup's wire, written before the calendar existed: dated opening night's eve with everything else that day)
  { const t = wireTime(F); if (t != null) for (const n of F.news) if (n.t == null) n.t = Math.floor(t / 86400000) }
  makePicks(F)
  makeClass(F)
  // FULL or LIGHT, for the life of the save (setup.pace: the setup's MODE step; a save without F.pace is FULL: light.js)
  if (setup.pace === 'light') lightInit(F); else F.pace = 'full'
  return F
}

// ── Saves: three slots on this device, their own keys ───────────────────────
import { queueFranchiseCloud, dropFranchiseCloud } from '../cloud'
export const NBA_KEY = slot => `bap_frnba_slot_${slot}`
const KEY = NBA_KEY
// a man as a row: the keys every man has, then an object of the rest; his ten ratings as a list in his group's order,
// his career rows as lists (CAR_K's order), so a league ten seasons in stays well under 400 KB
const PK = ['i', 'n', 'p', 'g', 'o', 'pk', 'ag', 'ht', 'wt', 'num', 'ys', '$', 'y', 'h', 'tw', 'rk']
const packMan = x => {
  const y = { ...x }
  if (y.a && TYPES[y.g]) y.a = TYPES[y.g].map(t => y.a[t] ?? 0)
  if (y.car) y.car = y.car.map(c => [c.y - 2000, c.s, ...CAR_K.map(k => c[k] ?? 0), ...(c.po || c.y2 ? [c.po ?? 0] : []), ...(c.y2 ? [c.y2 - 2000] : [])])
  const a = PK.map(k => y[k] ?? null)
  const more = {}
  for (const k in y) if (!PK.includes(k) && y[k] != null) more[k] = y[k]
  if (Object.keys(more).length) a.push(more)
  else while (a.length && a[a.length - 1] === null) a.pop()
  return a
}
const unpackMan = a => {
  const x = {}
  PK.forEach((k, j) => { if (a[j] != null) x[k] = a[j] })
  const m = a[PK.length]
  if (m && typeof m === 'object' && !Array.isArray(m)) Object.assign(x, m)
  if (Array.isArray(x.a) && TYPES[x.g]) x.a = Object.fromEntries(TYPES[x.g].map((t, j) => [t, x.a[j]]))
  if (x.car) x.car = x.car.map(c => (Array.isArray(c) ? { y: c[0] + 2000, s: c[1], ...Object.fromEntries(CAR_K.map((k, j) => [k, c[j + 2]])), ...(c[CAR_K.length + 2] && { po: c[CAR_K.length + 2] }), ...(c[CAR_K.length + 3] != null && { y2: c[CAR_K.length + 3] + 2000 }) } : c))
  return x
}
const PICK = ['y', 'r', 'o', 't', 'pr', 'sw', 'n']
// a map of stat lines { id: { k: v } } as { K: [keys], R: { id: [values] } } (the keys once, not on every man)
const packLines = M => { if (!M || M.K) return M; const K = [...new Set(Object.values(M).flatMap(x => Object.keys(x)))]; return { K, R: Object.fromEntries(Object.entries(M).map(([i, x]) => [i, K.map(k => x[k] ?? 0)])) } }
const unpackLines = M => (M?.K ? Object.fromEntries(Object.entries(M.R).map(([i, a]) => [i, Object.fromEntries(M.K.map((k, j) => [k, a[j]]))])) : M)
// a box's lines (a list) the same way
function packList(L) { if (!Array.isArray(L) || !L.length) return L; const K = [...new Set(L.flatMap(x => Object.keys(x)))]; return { K, L: L.map(x => K.map(k => x[k] ?? null)) } }
const unpackList = P => (P?.K && P.L ? P.L.map(a => Object.fromEntries(P.K.map((k, j) => [k, a[j]]).filter(([, v]) => v != null))) : P)
// the postseason: each night's games point at their series by index (the same object in the bracket, not a copy)
function packPo(P) {
  if (!P) return P
  const S = P.S ?? []
  const ser = x => (x ? { ...x, st: packLines(x.st) } : x)
  return { ...P, S: S.map(ser), all: (P.all ?? []).map(rd => rd.map(ser)), cur: (P.cur ?? []).map(g => { const { ser: x, ...rest } = g; return x ? { ...rest, si: S.indexOf(x) } : rest }) }
}
function unpackPo(P) {
  if (!P) return P
  const ser = x => (x ? { ...x, st: unpackLines(x.st) } : x)
  P.all = (P.all ?? []).map(rd => rd.map(ser))
  // (the current round is the same objects the bracket holds once it's done: P.S, then pushed onto P.all)
  P.S = (P.S ?? []).map(ser)
  P.cur = (P.cur ?? []).map(g => (g.si != null && g.si >= 0 ? (({ si, ...rest }) => ({ ...rest, ser: P.S[si] }))(g) : g))
  return P
}
export function packNba(F) {
  const teams = Object.fromEntries(Object.entries(F.teams).map(([s, t]) => [s, { ...t, r: t.r.map(packMan) }]))
  // the schedule as rows: [d, h, a, k, hs, as, ot]
  // (the schedule as rows of numbers: [day, home, away, home score, away score, overtimes], the teams by index; the
  // game's kind is the two teams' conference and division)
  const sched = (F.sched ?? []).map(g => { const r = [g.d, SHORTS.indexOf(g.h), SHORTS.indexOf(g.a)]; if (g.hs != null) r.push(g.hs, g.as); if (g.ot) r.push(g.ot); return r })
  const picks = (F.picks ?? []).map(p => PICK.map(k => p[k] ?? null))
  const box = (F.box ?? []).map(b => ({ ...b, box: b.box && Object.fromEntries(Object.entries(b.box).map(([t, L]) => [t, packList(L)])) }))
  return JSON.stringify({ ...F, teams, fa: (F.fa ?? []).map(packMan), dc: (F.dc ?? []).map(packMan), sched, picks, ss: packLines(F.ss), ps: packLines(F.ps), po: packPo(F.po), box, pk: 2 })
}
export function unpackNba(json) {
  const F = JSON.parse(json)
  if (!F?.pk) return F
  const v2 = F.pk === 2
  delete F.pk
  for (const t of Object.values(F.teams)) t.r = t.r.map(unpackMan)
  F.fa = (F.fa ?? []).map(unpackMan); F.dc = (F.dc ?? []).map(unpackMan)
  F.sched = F.sched.map(r => {
    if (typeof r[1] === 'string') { const [d, h, a, k, hs, as, ot] = r; return { d, h, a, k, ...(hs != null && { hs, as }), ...(ot && { ot }) } }
    const [d, hi, ai, hs, as, ot] = r, h = SHORTS[hi], a = SHORTS[ai]
    return { d, h, a, k: DIV_OF[h] === DIV_OF[a] ? 'div' : CONF_OF[h] === CONF_OF[a] ? 'conf' : 'other', ...(hs != null && { hs, as }), ...(ot && { ot }) }
  })
  if (v2) F.picks = (F.picks ?? []).map(r => { const p = {}; PICK.forEach((k, j) => { if (r[j] != null) p[k] = r[j] }); if (!p.pr) p.pr = null; return p })
  F.ss = unpackLines(F.ss); F.ps = unpackLines(F.ps)
  F.po = unpackPo(F.po)
  F.box = (F.box ?? []).map(b => ({ ...b, box: b.box && Object.fromEntries(Object.entries(b.box).map(([t, L]) => [t, unpackList(L)])) }))
  return F
}
export function saveNba(F) { try { F.at = Date.now(); localStorage.setItem(KEY(F.slot ?? 0), packNba(F)); queueFranchiseCloud(KEY(F.slot ?? 0)); return true } catch { return false } }
export function loadNba(slot) {
  try { const s = localStorage.getItem(KEY(slot)); if (!s) return null; const F = unpackNba(s); if (!(F && F.v === NBA_SAVE_V && F.sport === 'nba' && F.teams)) return null; if (needsNumbers(F)) numberAll(F); upgradeNba(F); return F } catch { return null }
}
// an older save: the pace it was played at (every save before the setup's MODE step was full), the league's staffs
// (a save from before coaches: its team keeps its real head coach, coach.js ensureStaff), the builds' draft picks (a
// save from before each build had his own: builds.js reseatBuilds)
export function upgradeNba(F) {
  if (F.pace !== 'light' && F.pace !== 'full') F.pace = 'full'
  ensureStaff(F)
  fixWire(F)   // (the wire's one style: news.js)
  fixRetired(F)   // (the retired list: a real man's real career on his row, realCareers.js)
  reseatBuilds(F)
  homePos(F)   // (a man the GM moved who left his roster: his own spot, position.js)
  // (a season that lost a night, its last day gone by with a game unplayed: the game played and the season closed, season.js)
  catchUp(F)
  // (the GM's coach from before 2026-11-25: ROTATIONS is CULTURE BUILDING's line, PACE AND SPACE / DEFENSE FIRST are
  // MOTIVATOR / RECRUITER: coach.js fixFive, styleOf)
  if (F.coach) {
    F.coach.r = fixFive(F.coach.r)
    if (F.coach.from?.rot && !F.coach.from.cul) { const { rot, ...x } = F.coach.from; F.coach.from = { ...x, cul: rot } }
    F.coach.style = styleOf(F.coach.style)
  }
  return F
}
export function clearNba(slot) { try { localStorage.removeItem(KEY(slot)) } catch {}; dropFranchiseCloud(KEY(slot)) }
export const rawNbaSlot = slot => { try { const s = localStorage.getItem(KEY(slot)); return s ? JSON.parse(s) : null } catch { return null } }
export function saveNbaSetup(slot, setup) { try { localStorage.setItem(KEY(slot), JSON.stringify({ v: NBA_SAVE_V, sport: 'nba', slot, setup, at: Date.now() })) } catch {} }
export function nbaSlotSummary(slot) {
  const raw = rawNbaSlot(slot)
  if (!raw) return null
  if (raw.setup) return { slot, setup: true, team: raw.setup.team ?? null }
  const F = loadNba(slot)
  if (!F) return null
  return { slot, team: F.team, year: F.year, rec: recText(records(F)[F.team]), rings: F.rings ?? 0, phase: F.phase, at: F.at, ...(F.pace === 'light' && { light: true }) }
}
export const nbaSaveSize = F => packNba(F).length
export { records, teamOvr, SHORTS, TEAM, ROSTER_MAX }
