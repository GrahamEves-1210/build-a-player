// SQUAD BUILDER: pick a few positions, build a player for each, drop them on a
// real team (its roster fills every spot you didn't build) and play one season
// together: one schedule, one record, a stat line per build. Then run it back:
// add a player, cut one or change the team, and play another season.
//
// One squad per sport, saved on the device as plain data (and, signed in, on the
// account: lib/squadCloud.js). The season itself is lib/squadSeason.js.

import { queueSquadSave, deleteCloudSquad, fetchCloudSquad, mergeSquads } from './squadCloud'
import { LB_LIVE } from './lbLive'
import { OL_LIVE } from './olLive'
import { migrateSoccerKeys, hasOldSoccerKeys } from '../data/soccer-attrs'
import { migrateBaseballKeys, hasOldBaseballKeys } from '../data/mlb-attrs'

// How many of each position a squad can carry (never shown as text: the tile shakes)
export const CAPS = {
  nfl: { qb: 1, rb: 2, wr: 3, te: 2, db: 4, dl: 4, lb: 3, ol: 5 },
  bucket: { guard: 3, big: 2 },
  soccer: { st: 3 },
  baseball: { bat: 9, pit: 6 },
}
export const POSITIONS = { nfl: ['qb', 'rb', 'wr', 'te', 'db', 'dl', ...(LB_LIVE ? ['lb'] : []), ...(OL_LIVE ? ['ol'] : [])], bucket: ['guard', 'big'], soccer: ['st'], baseball: ['bat', 'pit'] }
export const POS_LABEL = { qb: 'QB', rb: 'RB', wr: 'WR', te: 'TE', db: 'DB', dl: 'DL', lb: 'LB', ol: 'OL', guard: 'GUARD', big: 'BIG', st: 'ST', bat: 'BAT', pit: 'P' }
export const POS_NAME = { qb: 'Quarterback', rb: 'Running Back', wr: 'Wide Receiver', te: 'Tight End', db: 'Defensive Back', dl: 'Defensive Line', lb: 'Linebacker', ol: 'Offensive Line', guard: 'Guard', big: 'Big', st: 'Striker', bat: 'Batter', pit: 'Pitcher' }
// (OL counts only once it's live: OL_LIVE, lib/olLive.js)
export const fullSize = sport => Object.entries(CAPS[sport] ?? {}).filter(([pos]) => pos !== 'ol' || POSITIONS[sport]?.includes('ol')).reduce((a, [, n]) => a + n, 0)
const V = 1
// Basketball's five spots: the 1–3 are guards, the 4–5 bigs. A basketball squad is
// picked by spot (each one once, squad.lineup: slot id → spot); its build is the
// spot's guard or big.
export const SPOTS = [
  { pos: 'guard', label: 'PG', name: 'Point Guard' }, { pos: 'guard', label: 'SG', name: 'Shooting Guard' }, { pos: 'guard', label: 'SF', name: 'Small Forward' },
  { pos: 'big', label: 'PF', name: 'Power Forward' }, { pos: 'big', label: 'C', name: 'Center' },
]
// Soccer's front line: up to three striker builds, picked by spot like basketball's (squad.shape).
// A front three (4-3-3: the wide forwards and the No. 9) or a front two with a No. 10 behind them
// (4-3-1-2). The rest of the XI is the team's own. squad.pool: 'current' a club (TOP DIVISIONS),
// 'alltime' a nation (WORLD CUP).
export const SOCCER_SHAPES = {
  '433': { label: '4-3-3', name: 'FRONT THREE', spots: [{ pos: 'st', label: 'LW', name: 'Left Wing' }, { pos: 'st', label: 'ST', name: 'Striker' }, { pos: 'st', label: 'RW', name: 'Right Wing' }] },
  '4312': { label: '4-3-1-2', name: 'FRONT TWO', spots: [{ pos: 'st', label: 'LS', name: 'Left Striker' }, { pos: 'st', label: 'RS', name: 'Right Striker' }, { pos: 'st', label: 'CAM', name: 'No. 10' }] },
}
// Baseball's club: the nine in the lineup (C to DH) and the staff (five starters and the closer), each spot
// once, picked like basketball's (squad.lineup: slot id → spot). The club's real players fill every spot not
// built (lib/squadBaseball.js). squad.pool: 'current' a 2026 club, 'alltime' a franchise's legends.
// Football and basketball take the same squad.pool: 'current' the team's roster now, 'alltime' the franchise's
// legends (lib/squadSeason.js loadSquadLegends). A squad saved before it has none: it's 'current'.
export const BASEBALL_SPOTS = [
  { pos: 'bat', label: 'C', name: 'Catcher' }, { pos: 'bat', label: '1B', name: 'First Base' }, { pos: 'bat', label: '2B', name: 'Second Base' },
  { pos: 'bat', label: '3B', name: 'Third Base' }, { pos: 'bat', label: 'SS', name: 'Shortstop' }, { pos: 'bat', label: 'LF', name: 'Left Field' },
  { pos: 'bat', label: 'CF', name: 'Center Field' }, { pos: 'bat', label: 'RF', name: 'Right Field' }, { pos: 'bat', label: 'DH', name: 'Designated Hitter' },
  { pos: 'pit', label: 'SP1', name: 'Ace', role: 'SP' }, { pos: 'pit', label: 'SP2', name: 'No. 2 Starter', role: 'SP' }, { pos: 'pit', label: 'SP3', name: 'No. 3 Starter', role: 'SP' },
  { pos: 'pit', label: 'SP4', name: 'No. 4 Starter', role: 'SP' }, { pos: 'pit', label: 'SP5', name: 'No. 5 Starter', role: 'SP' }, { pos: 'pit', label: 'CL', name: 'Closer', role: 'CL' },
]
// the spots a squad picks from (basketball's five, soccer's shape, baseball's club)
export const spotsFor = sq => (sq?.sport === 'soccer' ? (SOCCER_SHAPES[sq.shape] ?? SOCCER_SHAPES['433']).spots : sq?.sport === 'baseball' ? BASEBALL_SPOTS : SPOTS)
export const bySpot = sport => sport === 'bucket' || sport === 'soccer' || sport === 'baseball'

export const countOf = (slots, pos) => slots.filter(s => s.pos === pos).length
export const canAdd = (sport, slots, pos) => countOf(slots, pos) < (CAPS[sport]?.[pos] ?? 0)
// Where each basketball slot plays (slot id → spot): its spot on the board, or the
// first open one at its position (squads picked before there were spots)
export function spotsOf(sq) {
  const at = {}, used = new Set(), later = [], list = spotsFor(sq)
  for (const s of sq.slots) {
    const i = sq.lineup?.[s.id]
    if (list[i]?.pos === s.pos && !used.has(i)) { at[s.id] = i; used.add(i) } else later.push(s)
  }
  for (const s of later) {
    const i = list.findIndex((sp, j) => sp.pos === s.pos && !used.has(j))
    if (i >= 0) { at[s.id] = i; used.add(i) }
  }
  return at
}
export const spotOpen = (sq, i) => !!spotsFor(sq)[i] && !Object.values(spotsOf(sq)).includes(i)
export const nextToBuild = squad => squad?.slots.find(s => !s.build) ?? null
// Full House: every position at its cap, built. The DL, LB and OL came later and don't count against
// it, so a squad that was full before stays full.
export const isFull = squad => !!squad && squad.slots.every(s => s.build) && POSITIONS[squad.sport].every(pos => pos === 'dl' || pos === 'lb' || pos === 'ol' || countOf(squad.slots, pos) >= CAPS[squad.sport][pos])
// a slot id that's never been used in this squad
const newId = squad => `p${squad.nextId ?? squad.slots.length}`

// A fresh squad from the positions picked (basketball, soccer and baseball: the spots), each one built next, in order
export function newSquad({ sport, uid, picks, pool, shape }) {
  const sq = { v: V, sport, uid: uid ?? null, seed: Math.random().toString(36).slice(2, 10), slots: [], nextId: 0, team: null, lineup: {}, seasons: [], last: null, phase: 'build', sandbox: false, started: Date.now(), ...(sport === 'soccer' && { pool: pool === 'alltime' ? 'alltime' : 'current', shape: SOCCER_SHAPES[shape] ? shape : '433' }), ...((sport === 'baseball' || sport === 'nfl' || sport === 'bucket') && { pool: pool === 'alltime' ? 'alltime' : 'current' }) }
  return addSlots(sq, picks)
}
export function addSlots(sq, picks) {
  let out = { ...sq, slots: [...sq.slots] }
  for (const pick of picks) {
    if ((pick === 'dl' || pick === 'lb' || pick === 'ol') && out.sport === 'bucket') continue   // the lines and the linebackers are football's
    const spot = bySpot(out.sport) ? pick : null
    const pos = spot != null ? spotsFor(out)[spot]?.pos : pick
    if (spot != null ? !spotOpen(out, spot) : !canAdd(out.sport, out.slots, pos)) continue
    const id = newId(out)
    out.slots.push({ id, pos, build: null, types: null })
    out = { ...out, nextId: (out.nextId ?? 0) + 1, ...(spot != null && { lineup: { ...out.lineup, [id]: spot } }) }
  }
  return out
}
// A finished build goes into its slot; sandbox anywhere marks the whole squad
export function fillSlot(sq, id, build, types, sandbox) {
  const slots = sq.slots.map(s => (s.id === id ? { ...s, build, types, sandbox: !!sandbox } : s))
  return { ...sq, slots, sandbox: !!(sq.sandbox || sandbox) }
}
export function dropSlot(sq, id) {
  const lineup = { ...(sq.lineup || {}) }
  delete lineup[id]
  const slots = sq.slots.filter(s => s.id !== id)
  // the sandbox mark only goes when no sandbox build is left
  return { ...sq, slots, lineup, sandbox: slots.some(s => s.sandbox) }
}
// Where the squad goes next, once every slot is built: a team first, then the season
export const afterBuilding = sq => (!sq.team ? 'team' : 'ready')

// ── Saves ────────────────────────────────────────────────────────────────────
const key = (sport, uid) => `bap_squad_${sport}_${uid || 'guest'}`
const good = (sq, sport) => !!sq && sq.v === V && sq.sport === sport && Array.isArray(sq.slots)
// (a soccer squad saved before the nine ratings, 2026-11-16: its builds read with the new keys)
// (baseball's the same, saved before its nine traits, 2026-11-28: data/mlb-attrs.js; a roster snapshot's old ten-number
// ratings arrays are read in lib/squadBaseball.js)
const nines = sq => (sq?.sport === 'soccer' && hasOldSoccerKeys(sq) ? migrateSoccerKeys(sq) : sq?.sport === 'baseball' && hasOldBaseballKeys(sq) ? migrateBaseballKeys(sq) : sq)
export function loadSquad(sport, uid) {
  dropOldSaves()
  try { const sq = JSON.parse(localStorage.getItem(key(sport, uid))); return good(sq, sport) ? nines(sq) : null } catch { return null }
}
const same = (a, b) => { try { return JSON.stringify({ ...a, updatedAt: 0 }) === JSON.stringify({ ...b, updatedAt: 0 }) } catch { return false } }
// Every save that changes something stamps `updatedAt` and (signed in) queues the account's copy
export function saveSquad(sq) {
  if (!sq) return
  try {
    const prev = loadSquad(sq.sport, sq.uid)
    if (prev?.updatedAt && same(prev, sq)) return
    const s = { ...sq, updatedAt: Date.now() }
    localStorage.setItem(key(sq.sport, sq.uid), JSON.stringify(s))
    queueSquadSave(s)
  } catch {}
}
export function clearSquad(sport, uid) { try { localStorage.removeItem(key(sport, uid)) } catch {}; deleteCloudSquad(sport, uid) }
// Signed in: the account's squad merged with this device's; offline, the device's copy stands
export async function syncSquadFromCloud(sport, uid) {
  if (!uid) return loadSquad(sport, uid)
  const cloud = await fetchCloudSquad(sport, uid)
  const local = loadSquad(sport, uid)
  if (cloud === undefined) return local
  const remote = good(cloud, sport) ? nines({ ...cloud, uid }) : null
  const merged = mergeSquads(local, remote)
  if (!merged) return null
  try { localStorage.setItem(key(sport, uid), JSON.stringify(merged)) } catch {}
  if (!remote || !same(merged, remote)) queueSquadSave({ ...merged, updatedAt: Date.now() })
  return merged
}

// The road mode this replaced kept its runs under bap_takeover_*: nothing reads them now
let dropped = false
function dropOldSaves() {
  if (dropped) return
  dropped = true
  try {
    const old = []
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('bap_takeover_')) old.push(k) }
    old.forEach(k => localStorage.removeItem(k))
  } catch {}
}
