// SIXTY FEET: the two cards each player builds (a BATTER and a PITCHER), dealt from seeded spins the worker can replay.
// Pure: no DOM, no network. The build screen (components/sixty/SixtyBuild.jsx) deals with dealSpin; the room
// (live/src/sixtyRoom.js) re-reads every slot with cleanSixty at the start, so only what that seat's spins dealt counts,
// at the players' real ratings.
//
// THE SPIN RULE (the spec's pitch-slot rule, made deterministic):
//   1. Spin i deals from the club at position i of the seat's seeded club order (`${seed}:teams`). Only the players of
//      that club who can fill at least one of the card's OPEN slots right now count (lib mlb-attrs hasTrait: a pitch slot
//      takes only a pitcher who throws that pitch), sorted by name, then shuffled with `${seed}:${i}:${club}`; the first
//      is the deal.
//   2. A club with nobody who can fill an open slot: the wheel moves on to the next club in the seeded order.
//   3. Each placed chip records its spin { i, how, d }, so the worker replays the chips in order of i and rebuilds the
//      open set at every step (legalSlotsOrdered).
//   Respins (each card's own respin seed, `${seed}:r`): one PLAYER respin (how 'pr', d 1: the same club, the seat's own
//   shuffle, never the player the spin dealt) and one TEAM respin (how 'tr': the first club of the seat's own order
//   `${rs}:teams:${i}` that isn't the dealt one and has someone who fits; d 0 its first draw, d 1 after a player respin
//   too) a card.
//
// What an unfilled or forged slot plays as: a core trait is a free agent at C (FREE_AGENT_VAL 3); a pitch slot means he
// doesn't throw it (null); every pitcher throws a fastball, and one with no secondary pitch gets a show-me changeup at C−
// (arsenal.js).
import { seeded, seededShuffle, seededTeamOrder } from '../rng.js'
import { BAT_TYPES, PIT_TYPES, hasTrait, isPitchType } from '../../data/mlb-attrs.js'
import { MLB_TEAMS } from '../../data/mlb-teams.js'
import { MLB_BATTERS } from '../../data/mlb-batters.js'
import { MLB_PITCHERS } from '../../data/mlb-pitchers.js'
import { calcBaseballOVR } from '../../utils/baseballSimulation.js'

export const SIDES = ['bat', 'pit']
export const FREE_AGENT_VAL = 3
export const SEED_SLACK = 2                               // spins past one-a-slot that still count
export const sixtySeed = (code, vid, side) => `${code}:${vid}:${side}`
export const sixtyRespinSeed = seed => `${seed}:r`

// What a card spins from: the CURRENT rosters (the duel has one pool), the nine traits, the 30 clubs
export function sixtyKit(side) {
  const pit = side === 'pit'
  return { side: pit ? 'pit' : 'bat', types: pit ? PIT_TYPES : BAT_TYPES, pool: pit ? MLB_PITCHERS : MLB_BATTERS, teams: MLB_TEAMS }
}
const reelOf = kit => {
  const has = new Set(kit.pool.map(p => p.team))
  return kit.teams.filter(t => has.has(t.short)).sort((a, b) => a.short.localeCompare(b.short))
}
const rosterOf = (kit, team, open) => kit.pool
  .filter(p => p.team === team.short && open.some(t => hasTrait(p, t)))
  .sort((a, b) => a.name.localeCompare(b.name))

// One spin, dealt: { team, player, skipped } or null (no open slot anyone fits). open: the card's open trait keys now.
//   how 'spin' (d 0), 'pr' (a player respin, d 1), 'tr' (a team respin, d 0 or 1)
export function dealSpin({ seed, side, i, open, how = 'spin', d = 0, kit = sixtyKit(side) }) {
  if (!open?.length || !Number.isInteger(i) || i < 0) return null
  const order = seededTeamOrder(reelOf(kit), `${seed}:teams`), n = order.length
  let team = null, roster = [], skipped = 0
  for (let k = 0; k < n; k++) {
    const t = order[(i + k) % n], r = rosterOf(kit, t, open)
    if (r.length) { team = t; roster = r; skipped = k; break }
  }
  if (!team) return null
  const dealt = seededShuffle(roster, `${seed}:${i}:${team.short}`)[0]
  const rs = sixtyRespinSeed(seed)
  if (how === 'spin') return d === 0 ? { team, player: dealt, skipped } : null
  if (how === 'pr') {
    if (d !== 1) return null
    const mine = seededShuffle(roster, `${rs}:${i}:${team.short}`), rest = mine.filter(p => p.name !== dealt.name)
    return { team, player: rest[0] ?? mine[0], skipped }
  }
  if (how === 'tr') {
    if (d !== 0 && d !== 1) return null
    const own = seededTeamOrder(reelOf(kit), `${rs}:teams:${i}`)
    for (const t of own) {
      if (t.short === team.short) continue
      const r = rosterOf(kit, t, open)
      if (!r.length) continue
      const mine = seededShuffle(r, `${rs}:${i}:${t.short}`)
      return { team: t, player: mine[d % mine.length], skipped }
    }
    return null
  }
  return null
}

const nameOf = c => (typeof c?.qbFull === 'string' ? c.qbFull : typeof c?.name === 'string' ? c.name : null)
// Which of a sent card's slots hold a player this seat's spins really dealt: the chips replayed in order of their spin
// index, the open set rebuilt at each step. One spin a chip, one player respin and one team respin a card.
export function legalSlotsOrdered({ seed, side, sent, kit = sixtyKit(side) }) {
  const ok = new Set()
  if (!sent || typeof sent !== 'object') return ok
  const N = kit.types.length + SEED_SLACK
  const chips = kit.types
    .map(t => ({ t, c: sent[t] }))
    .filter(x => x.c && nameOf(x.c) && Number.isInteger(x.c.spin?.i))
    .sort((a, b) => a.c.spin.i - b.c.spin.i || kit.types.indexOf(a.t) - kit.types.indexOf(b.t))
  const open = new Set(kit.types), used = new Set()
  let pr = 0, tr = 0
  for (const { t, c } of chips) {
    const { i } = c.spin, how = c.spin.how ?? 'spin', d = Number.isInteger(c.spin.d) ? c.spin.d : 0
    const wasOpen = open.has(t)
    open.delete(t)          // (filled on his screen from here on, legal or not)
    if (!wasOpen || i < 0 || i >= N || used.has(i)) continue
    if (how === 'pr' && pr >= 1) continue
    if (how === 'tr' && (tr >= 1 || (d === 1 && pr >= 1))) continue
    const deal = dealSpin({ seed, side, i, open: [...open, t], how, d, kit })
    const p = deal?.player
    if (!p || p.name !== nameOf(c) || (c.team && c.team !== p.team) || !hasTrait(p, t)) continue
    ok.add(t); used.add(i)
    if (how === 'pr') pr++
    if (how === 'tr') { tr++; if (d === 1) pr++ }
  }
  return ok
}

// A card the room trusts: every legal slot at the player's real rating, everything else a free agent (core trait) or
// dropped (a pitch). Returns { bat: { trait: chip }, pit: { trait: chip | null } } with chip { type, val, qbFull, team,
// bats?, throws?, espn? }.
export function cleanSide(sent, seed, side) {
  const kit = sixtyKit(side)
  const ok = legalSlotsOrdered({ seed, side, sent, kit })
  const out = {}
  for (const t of kit.types) {
    const c = sent?.[t]
    const p = ok.has(t) ? kit.pool.find(x => x.name === nameOf(c) && (!c.team || x.team === c.team)) : null
    if (p && typeof p.attrs?.[t] === 'number') out[t] = { type: t, val: p.attrs[t], qbFull: p.name, team: p.team, bats: p.bats, throws: p.throws, espn: p.espn ?? null }
    else out[t] = isPitchType(t) ? null : { type: t, val: FREE_AGENT_VAL, qbFull: 'Free agent', team: null }
  }
  return out
}
export const cleanSixty = (cards, code, vid) => ({
  bat: cleanSide(cards?.bat, sixtySeed(code, vid, 'bat'), 'bat'),
  pit: cleanSide(cards?.pit, sixtySeed(code, vid, 'pit'), 'pit'),
})

// The engine's card (rules.js Card) from a clean build: plain 0-11 grades, his batting hand (the Contact chip's player:
// BASEBALL_SLOTS.bat.bats) and his throwing hand (the Velocity chip's player)
export function cardOf(clean, name = 'Guest') {
  const bat = {}, pit = {}
  for (const t of BAT_TYPES) bat[t] = clean?.bat?.[t]?.val ?? FREE_AGENT_VAL
  for (const t of PIT_TYPES) pit[t] = clean?.pit?.[t] ? clean.pit[t].val : (isPitchType(t) ? null : FREE_AGENT_VAL)
  const bats = ['R', 'L', 'S'].includes(clean?.bat?.contact?.bats) ? clean.bat.contact.bats : 'R'
  const throws = clean?.pit?.velocity?.throws === 'L' ? 'L' : 'R'
  return { name, bat, pit, bats, throws }
}
// BAT OVR / PIT OVR as the baseball build screen shows them
export const ovrOf = (clean, side) => Math.round(calcBaseballOVR(clean?.[side] ?? {}, side === 'pit' ? PIT_TYPES : BAT_TYPES, side) ?? 0)

// A bot's cards from its own seeded spins (practice, the CPU, the checks): on every spin it takes the open slot this
// player is best at, with judgment noise (skill 0-1). Each chip carries its spin, so legalSlotsOrdered passes it.
export function botSide(seed, side, skill = 0.7) {
  const kit = sixtyKit(side), r = seeded(`${seed}:bot`)
  const build = {}
  for (let i = 0; i < kit.types.length + SEED_SLACK; i++) {
    const open = kit.types.filter(t => !build[t])
    if (!open.length) break
    const deal = dealSpin({ seed, side, i, open, kit })
    if (!deal) break
    const p = deal.player
    const pick = open.filter(t => hasTrait(p, t)).map(t => ({ t, s: p.attrs[t] + (r() - 0.5) * (1 - skill) * 6 })).sort((a, b) => b.s - a.s)[0]?.t
    if (!pick) continue
    build[pick] = { type: pick, val: p.attrs[pick], qbFull: p.name, team: p.team, spin: { i, how: 'spin', d: 0 } }
  }
  return build
}
export const botCards = (code, vid, skill = 0.7) => ({
  bat: botSide(sixtySeed(code, vid, 'bat'), 'bat', skill),
  pit: botSide(sixtySeed(code, vid, 'pit'), 'pit', skill),
})

// PRACTICE AT ONCE: both seats' cards dealt by this dealer from their own seeded spins, the human seat's too, so a
// practice game starts with no build and nothing faked. The human gets a sharp pick of his spins (skill 0.9: the best
// slot for each player dealt, as a player building quickly would); the CPU its usual. Everything the game screen and
// the intro read, in one call:
//   { code, vids, chips: [chips0, chips1] (the raw cards, each chip with its spin: legal on the room's replay),
//     clean: [clean0, clean1] (cleanSixty: every slot with the real player behind it), cards: [Card, Card] (rules.js,
//     newMatch's), ovr: [{ bat, pit }, { bat, pit }] }
export function practiceCards({ code, vid, name = 'Guest', cpuVid = 'cpu', cpuName = 'CPU', skill = 0.9, cpuSkill = 0.7 }) {
  const vids = [vid, cpuVid]
  const chips = [botCards(code, vid, skill), botCards(code, cpuVid, cpuSkill)]
  const clean = chips.map((c, i) => cleanSixty(c, code, vids[i]))
  return {
    code, vids, chips, clean,
    cards: clean.map((c, i) => cardOf(c, i === 0 ? name : cpuName)),
    ovr: clean.map(c => ({ bat: ovrOf(c, 'bat'), pit: ovrOf(c, 'pit') })),
  }
}
