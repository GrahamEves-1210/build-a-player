// App-only progression: XP + levels, coins + the shop, achievements, the daily
// login streak, three daily missions, the Daily Challenge and the card collection. Started from main.jsx
// when IS_APP; the games only fire window events and this file listens:
//   'bap:season' { sport, pos, mode, wins, losses, playoffs, champion, award, ovr, sandbox, daily }
//   'bap:spin'   { sport, pos, mode, player, pool }          (a player was revealed)
// It announces changes with 'bap:progress' and reveals with 'bap:card' / 'bap:toast'.
//
// Everything lives on the device, per account ("guest" when signed out). A
// signed-in player's season XP is rebuilt from their saved seasons (count
// queries), so it follows them to a new phone; seasons played since the last
// rebuild are held as "pending" until the database counts include them.

import { useSyncExternalStore } from 'react'
import { afterServerSpend, baseFor, mergedCoins, pendingOf } from './coinSync.js'
import { supabase } from './supabase'
import { getUsername } from './discord'
import { itemById, forSale, DEFAULTS, ITEMS, OWNED_AS } from './cosmetics'
import { passSeason, seasonById, seasonOver, tierAt, xpForTier, TIER_XP, TIERS, PASS_COINS } from './pass'
import { competeDelta, blacktopDelta, FORFEIT_RATING } from './rating'
import { track } from './track'
import { ACHIEVEMENTS, achById } from './achievements'
import { IS_APP } from './platform'
import { XMAS_PACK, XMAS_ITEMS } from './xmasBundle'
import { SOCCER_LIVE } from './soccerLive'
import { BASEBALL_LIVE } from './baseballLive'
import { BASEBALL_MODES } from './baseballUi'

// ── Days (America/New_York, same as the Salary Cap daily) ────────────────────
const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
const nyParts = (t = Date.now()) => Object.fromEntries(NY.formatToParts(new Date(t)).map(p => [p.type, p.value]))
export function dayKey(offsetDays = 0) {
  const p = nyParts()
  const key = `${p.year}-${p.month}-${p.day}`
  // calendar days from today in New York, not 24-hour steps: a daylight-saving day is 23 or
  // 25 hours, and "now minus 24 hours" landed two days back in the hour after that midnight
  return offsetDays ? new Date((dayIndex(key) + offsetDays) * 86400000).toISOString().slice(0, 10) : key
}
export const dayIndex = key => Math.round(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 86400000)
export function msToReset() {
  const p = nyParts()
  return Math.max(0, 86400000 - ((+p.hour * 60 + +p.minute) * 60 + +p.second) * 1000)
}

// ── Seeded randomness lives in rng.js (re-exported for the Daily Challenge) ──
export { seeded, seededShuffle } from './rng'
import { dailyFor, seasonKit, dailyExact } from './verifyCore'
import { saveDaily } from './submit'
import { seeded } from './rng'

// ── Levels = Builder Pass tiers ──────────────────────────────────────────────
// A player's level is their tier in this season's pass (lib/pass.js): it starts
// over at 1 every season. Titles go by tier; spotlights stay once reached.
const TITLES = [[30, 'GOAT'], [25, 'Hall of Famer'], [20, 'MVP'], [15, 'All-Pro'], [10, 'Pro Bowler'], [5, 'Starter'], [1, 'Rookie']]
export const titleFor = L => TITLES.find(([min]) => L >= min)[1]
export const TITLE_LEVELS = TITLES.map(([lvl, name]) => ({ level: lvl, name })).reverse()
// the level for an account XP total (only this season's part of it counts)
export function levelInfo(xp) {
  const sx = seasonPart(xp), L = tierAt(sx), into = sx - xpForTier(L)
  return { level: L, into: Math.min(into, TIER_XP), need: TIER_XP, pct: Math.min(1, into / TIER_XP), title: titleFor(L), max: L >= TIERS }
}
// the old lifetime level curve: only to carry over spotlights reached before levels were pass tiers
const lifetimeLevel = xp => { let L = 1; while (200 * L + 75 * L * (L - 1) / 2 <= xp) L++; return L }

// Stage spotlight colours (home stage, avatar ring, player card); `was` is the old lifetime level
export const SPOTLIGHTS = [
  { id: 'classic',  name: 'Classic',  level: 1 },
  { id: 'gold',     name: 'Gold',     level: 3,  was: 5 },
  { id: 'ice',      name: 'Ice',      level: 6,  was: 10 },
  { id: 'crimson',  name: 'Crimson',  level: 10, was: 15 },
  { id: 'onyx',     name: 'Onyx',     level: 15, was: 20 },
  { id: 'royal',    name: 'Royal',    level: 20, was: 30 },
  { id: 'holo',     name: 'Holo',     level: 30, was: 45 },
  { id: 'inferno',  name: 'Inferno',  streak: 7 },
  { id: 'platinum', name: 'Platinum', streak: 21 },
]

// What climbing from level `from` to `level` brings: titles and spotlights
// (a big season or a claim can skip a level, so it's a range)
export function levelUnlocks(level, from = level - 1) {
  const inRange = l => l > Math.max(1, from) && l <= level
  return {
    title: TITLE_LEVELS.filter(t => inRange(t.level)).at(-1)?.name ?? null,
    // new this season (a spotlight already kept from before isn't news)
    spots: SPOTLIGHTS.filter(s => s.level && inRange(s.level) && [undefined, passSeason(dayKey())?.id].includes(S.unlocks?.[s.id])),
  }
}

// ── Season XP ────────────────────────────────────────────────────────────────
// Same weights the rebuild from saved seasons uses (see sync), so a season is
// worth the same either way.
export const XP = { season: 20, winning: 15, playoffs: 25, ring: 100, award: 60 }
// (soccer: a build's season is the Champions League, five of its eight league phase matches won; Career's club season
// wins half its 38; a World Cup's run is out of the group, its title the trophy)
// (baseball: 82 of its 162, lib/baseballAwards.js BASEBALL_WINNING)
// a baseball season's wins in the cross-sport win total: 82 of its 162 games, a basketball season's worth
export const BASEBALL_WIN_WEIGHT = 82 / 162
const winningSeason = d => (d.sport === 'bucket' ? d.wins >= 50 : d.sport === 'cfb' ? d.wins >= 9 : d.sport === 'cbb' ? d.wins >= 22 : d.sport === 'soccer' ? (d.mode === 'all-time' ? d.wins >= 3 : d.mode === 'career' ? d.wins >= 19 : d.wins >= 5) : d.sport === 'baseball' ? d.wins >= 82 : d.wins >= 10)
export function seasonLines(d) {
  const winning = winningSeason(d)
  const lines = [{ label: 'Season played', xp: XP.season }]
  if (winning) lines.push({ label: 'Winning season', xp: XP.winning })
  if (d.playoffs && d.sport !== 'bucket') lines.push({ label: d.sport === 'cfb' ? 'Made the College Football Playoff' : d.sport === 'cbb' ? 'Made the NCAA Tournament' : d.sport === 'soccer' ? (d.mode === 'all-time' ? 'Out of the group' : d.mode === 'career' ? 'Champions League football' : 'Champions League knockouts') : d.sport === 'baseball' ? 'Made the postseason' : 'Made the playoffs', xp: XP.playoffs })
  if (d.champion) lines.push({ label: d.sport === 'cfb' || d.sport === 'cbb' ? 'National Champions' : d.sport === 'bucket' ? 'NBA Champions' : d.sport === 'baseball' ? 'World Series Champions' : d.sport === 'soccer' ? (d.mode === 'all-time' ? 'World Cup winners' : d.mode === 'career' ? 'League champions' : 'Champions League winners') : 'Super Bowl Champions', xp: XP.ring })
  if (d.award) lines.push({ label: d.awardName ? `${d.awardName} award` : 'Season award', xp: XP.award })
  return lines
}

// ── Missions ─────────────────────────────────────────────────────────────────
const MISSIONS = {
  seasons2:  { tier: 0, goal: 2,  xp: 60,  text: 'Simulate 2 seasons',           on: { season: () => 1 } },
  spins12:   { tier: 0, goal: 12, xp: 50,  text: 'Spin 12 players',              on: { spin: () => 1 } },
  cards3:    { tier: 0, goal: 3,  xp: 60,  text: 'Collect 3 new cards',          on: { card: d => d.isNew ? 1 : 0 } },
  alltime1:  { tier: 0, goal: 1,  xp: 50,  text: 'Play an All-Time season',      on: { season: d => d.mode === 'all-time' ? 1 : 0 } },
  bucket1:   { tier: 0, goal: 1,  xp: 50,  text: 'Play a basketball season', on: { season: d => d.sport === 'bucket' ? 1 : 0 } },
  daily1:    { tier: 0, goal: 1,  xp: 60,  text: 'Play the Daily Challenge',     on: { season: d => d.daily ? 1 : 0 } },
  compete1:  { tier: 0, goal: 1,  xp: 70,  text: 'Play a Trait Auction',          on: { compete: () => 1 } },
  online1:   { tier: 0, goal: 1,  xp: 60,  text: 'Play any online game',         on: { compete: () => 1, bt: () => 1, h2hAny: () => 1 } },
  seasons4:  { tier: 1, goal: 4,  xp: 100, text: 'Simulate 4 seasons',           on: { season: () => 1 } },
  playoffs1: { tier: 1, goal: 1,  xp: 80,  text: 'Make the playoffs',            on: { season: d => d.playoffs ? 1 : 0 } },
  ovr85:     { tier: 1, goal: 1,  xp: 90,  text: 'Build an 85+ OVR player',      on: { season: d => d.ovr >= 85 ? 1 : 0 } },
  winning2:  { tier: 1, goal: 2,  xp: 90,  text: 'Post 2 winning seasons',       on: { season: d => (winningSeason(d) ? 1 : 0) } },
  epic1:     { tier: 1, goal: 1,  xp: 80,  text: 'Pull an Epic or Legend card',  on: { card: d => d.rank >= 2 ? 1 : 0 } },
  top3:      { tier: 1, goal: 1,  xp: 100, text: 'Finish top 3 in a Trait Auction', on: { compete: d => d.place <= 3 ? 1 : 0 } },
  bt1:       { tier: 1, goal: 1,  xp: 90,  text: 'Play a Blacktop game',         on: { bt: () => 1 } },
  h2h1:      { tier: 1, goal: 1,  xp: 90,  text: 'Play a Blacktop 1v1',      on: { h2h: () => 1 } },
  compete2:  { tier: 1, goal: 2,  xp: 110, text: 'Play 2 Trait Auctions',         on: { compete: () => 1 } },
  ring1:     { tier: 2, goal: 1,  xp: 150, text: 'Win a championship',           on: { season: d => d.champion ? 1 : 0 } },
  ovr90:     { tier: 2, goal: 1,  xp: 140, text: 'Build a 90+ OVR player',       on: { season: d => d.ovr >= 90 ? 1 : 0 } },
  award1:    { tier: 2, goal: 1,  xp: 130, text: 'Win a season award',           on: { season: d => d.award ? 1 : 0 } },
  legend1:   { tier: 2, goal: 1,  xp: 120, text: 'Pull a Legend card',           on: { card: d => d.rank >= 3 ? 1 : 0 } },
  cpwin1:    { tier: 2, goal: 1,  xp: 160, text: 'Win a Trait Auction',           on: { compete: d => d.place === 1 ? 1 : 0 } },
  btwin1:    { tier: 2, goal: 1,  xp: 150, text: 'Win a Blacktop game',          on: { bt: d => d.won ? 1 : 0 } },
  h2hwin1:   { tier: 2, goal: 1,  xp: 150, text: 'Win a Blacktop 1v1',       on: { h2h: d => d.won ? 1 : 0 } },
}
export const missionDef = id => MISSIONS[id]
// One easy, one medium, one hard — each about something different (seasons / spins / cards)
function pickMissions(key) {
  const r = seeded(`missions-${key}`)
  const kinds = new Set()
  return [0, 1, 2].map(tier => {
    const all = Object.keys(MISSIONS).filter(id => MISSIONS[id].tier === tier)
    const fresh = all.filter(id => !kinds.has(Object.keys(MISSIONS[id].on)[0]))
    const ids = fresh.length ? fresh : all
    const id = ids[Math.floor(r() * ids.length)]
    kinds.add(Object.keys(MISSIONS[id].on)[0])
    return id
  })
}

// Login streak: 3, 7, 21 and 60 days in a row each pay once per streak (a broken streak
// starts the ladder over); 7, 21 and 60 also unlock a look only streak keepers have
export const STREAK_REWARDS = [
  { days: 3,  xp: 200 },
  { days: 7,  xp: 500,  unlock: 'inferno', item: 'av-streak' },
  { days: 21, xp: 1200, unlock: 'platinum', item: 'rs-wildfire' },
  { days: 60, xp: 3000, item: 'ent-eternal' },
]
export const LOGIN_XP = 25

// ── Daily Challenge ──────────────────────────────────────────────────────────
// Everyone gets the same position, mode and spins for the day.
// the day's position, mode and seed: one definition, shared with the live server's check (verifyCore)
export function dailyChallenge(key = dayKey()) { return dailyFor(key) }

// ── Card rarity (a player's rank within their own pool) ──────────────────────
export const RARITIES = ['Common', 'Rare', 'Epic', 'Legend']
const avgAttr = p => { const v = Object.values(p?.attrs || {}).filter(x => typeof x === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
const rankCache = new WeakMap()
export function rarityRank(pool, player) {
  if (!pool?.length || !player) return 0
  let ranks = rankCache.get(pool)
  if (!ranks) {
    const sorted = [...pool].sort((a, b) => avgAttr(b) - avgAttr(a))
    ranks = new Map(sorted.map((p, i) => {
      const pct = i / sorted.length
      return [`${p.name}|${p.team}`, pct < 0.06 ? 3 : pct < 0.2 ? 2 : pct < 0.5 ? 1 : 0]
    }))
    rankCache.set(pool, ranks)
  }
  return ranks.get(`${player.name}|${player.team}`) ?? 0
}
export const cardKey = (sport, pos, mode, name, team) => `${sport}|${pos}|${mode === 'all-time' ? 'at' : 'cur'}|${name}|${team}`

// ── Store ────────────────────────────────────────────────────────────────────
const blank = () => ({
  v: 1,
  bonusXp: 0,                 // missions, streak, login, new cards: earned on this device
  bonusOther: {},             // the same from the account's other devices (device id → XP)
  todayOther: {},             // today's tally on the account's other devices (device id → { d, xp, g })
  seasonXp: 0,                // guest seasons
  seasonDay: null,            // { d: day, n }: seasons played today (past 50, half XP)
  today: null,                // { d: day, xp, g }: today's XP and games (Player of the Day)
  sync: null,                 // { xp, at, ... } rebuilt from saved seasons (signed in)
  pending: [],                // [{ at, xp }] signed-in seasons since the last rebuild
  adjust: 0,                  // keeps the total from dropping when a rebuild lands lower
  cards: {},                  // cardKey → [count, firstSeen]
  cardsSynced: false,
  mergedGuest: false,
  streak: { last: null, count: 0, best: 0, start: null, claimed: {} },
  day: null,                  // { key, missions: [{ id, n, claimed }] }
  dc: null,                   // { key, spins, ovr, done, posted }
  sets: {},                   // binder team sets whose reward was claimed
  unlocks: {},
  spot: 'classic',
  seenLevel: 0,
  stats: { ...BLANK_STATS },
  // coins + the shop (app)
  coins: 0,
  coinsEarned: 0,
  owned: {},                  // itemId → when it was bought / earned
  equip: { ...DEFAULTS },     // slot → itemId
  shopFree: null,             // day the free daily coins were claimed
  discordPaid: false,         // the one-time Join the Discord coins
  feedbackPaid: false,        // the one-time Send Feedback coins
  adDay: null, adN: 0,        // videos watched for coins today (3 a day)
  levelPaid: 0,               // highest level already paid out in coins
  // achievements
  ach: {},                    // id → when it was unlocked
  achClaimed: {},             // id → when its reward was claimed
  walletAt: 0,                // last change to coins/items/achievements (server sync)
  coinPush: null,             // a wallet save not yet known to have landed (lib/coinSync.js)
  coinsSynced: null,          // the account's coins as of the last sync: coins move by what changed here since
  // the Builder Pass (lib/pass.js): season id → { base: the account's XP when it first saw the
  // season, final: the season's XP once it ended, f / p: free / premium tiers claimed }
  pass: {},
  inv: {},                    // boosts (BOOSTS): device id → { got: { kind: n }, used: { kind: n } }
  // the GOAT counter (owner 12-17: a counter, not an achievement): event key → { at, from, sport, pos }, one per
  // No. 1 all-time finish (a Simulate Season result, a career's first time at the top of the legacy board)
  goats: {},
})
const BLANK_STATS = {
  seasons: 0, rings: 0, spins: 0, best: 0,
  wins: 0, winning: 0, playoffs: 0, awards: 0, perfect: 0, ovr90: 0, ovr95: 0, allTime: 0,
  nflSeasons: 0, bucketSeasons: 0, positions: {}, daily: 0, legends: 0,
  btGames: 0, btWins: 0, btMvp: 0, sqSeasons: 0, sqTitles: 0, sqFull: 0, dcBest: 0, purchases: 0,
  // Compete pools: places are 1–5; avg place = placeSum / played
  compete: { played: 0, wins: 0, podiums: 0, placeSum: 0, ovrSum: 0, best: 0, streak: 0, bestStreak: 0, beaten: 0, recent: [] },
  // Blacktop career line (btGames / btWins / btMvp above are the long-standing counters)
  bt: { streak: 0, bestStreak: 0, pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, fgm: 0, fga: 0, highPts: 0, recent: [] },
  // Blacktop 1v1 (the website also keeps vs_results; this follows the wallet)
  bt2: { games: 0, wins: 0, mvp: 0, streak: 0, bestStreak: 0, pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, fgm: 0, fga: 0, highPts: 0, recent: [] },
  // Blacktop 1v1 (the lobby and practice, on the Blacktop engine)
  bt1: { games: 0, wins: 0, mvp: 0, streak: 0, bestStreak: 0, pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, fgm: 0, fga: 0, highPts: 0, recent: [] },
  // Blacktop King of the Hill (three men, every man for himself: Blacktop Live online)
  btk: { games: 0, wins: 0, mvp: 0, streak: 0, bestStreak: 0, pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, fgm: 0, fga: 0, highPts: 0, recent: [] },
  h2h: { played: 0, wins: 0, losses: 0, forfeits: 0, streak: 0, bestStreak: 0, recent: [] },
  // 1v1 by sport (h2h above is both together: achievements and the rating read it).
  // Basketball's is a game, so it keeps a line: points, shots, steals, blocks (games = games with a line)
  h2hN: { played: 0, wins: 0, losses: 0, forfeits: 0, streak: 0, bestStreak: 0, recent: [] },
  h2hB: { played: 0, wins: 0, losses: 0, forfeits: 0, streak: 0, bestStreak: 0, recent: [], games: 0, pts: 0, fgm: 0, fga: 0, stl: 0, blk: 0, highPts: 0 },
  // Online rating across the live modes (see rateOnline)
  online: { rating: 800, best: 800, played: 0 },
}
const ONLINE_KEYS = ['compete', 'bt', 'bt2', 'bt1', 'btk', 'h2h', 'h2hN', 'h2hB', 'online']
const fixStats = st => { for (const k of ONLINE_KEYS) st[k] = { ...BLANK_STATS[k], ...(st[k] || {}) }; return st }
const keyFor = id => `bap_prog_${id || 'guest'}`
function load(id) {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(id)) || '{}')
    const b = blank()
    return { ...b, ...saved, stats: fixStats({ ...b.stats, ...(saved.stats || {}), positions: { ...(saved.stats?.positions || {}) } }), equip: { ...DEFAULTS, ...(saved.equip || {}) } }
  } catch { return blank() }
}

// Items taken out of the shop: owners get the coins back, once per account (the
// flag syncs with the wallet), and anything equipped goes back to the default
const RETIRED = { 'snd-roar': 400, 'snd-sax': 5400, 'snd-pro-anthem': 18000, 'snd-pizzi': 1400, 'ct-patchwork': 1900, 'snd-riser': 6000, 'snd-bassdrop': 21500, 'snd-rise': 15500, 'snd-horn': 0 }   // Air Horn (the old default, free; owner 12-17), Stadium Roar (a crowd), Sax Solo, Pro Anthem, String Section, the Patchwork court, Synth Riser, Bass Drop, The Big Rise
function retireItems(st) {
  st.retired = st.retired || {}
  for (const [id, refund] of Object.entries(RETIRED)) {
    for (const [slot, on] of Object.entries(st.equip || {})) if (on === id) st.equip[slot] = DEFAULTS[slot] ?? null
    if (!st.owned?.[id]) continue
    delete st.owned[id]
    if (!st.retired[id]) { st.coins = (st.coins || 0) + refund; st.retired[id] = Date.now() }
  }
  return st
}

let uid = null
let user = null
// the signed-in account (null for a guest): NameTag reads its username to know the account's own label
export const progressUser = () => user
let S = retireItems(load(null))
let snap = null
let lastSeason = null
const listeners = new Set()

// XP and levels need an account (app and website): a guest stays unranked
export const xpOpen = () => !!uid
// "+60 XP · +40 COINS" with whatever this player can actually earn ('' if nothing)
export const rewardText = (xp, coins) => [xp && xpOpen() ? `+${xp} XP` : '', coins && walletOpen() ? `+${coins} COINS` : ''].filter(Boolean).join(', ')
// Today's tally for Player of the Day (on the public profile, accounts.cos.today):
// the XP earned today playing (games, live play, missions, the login), and the games
// finished. One-time claims (achievements, streak milestones, sets) don't count.
// supabase/score_guards.sql caps what a save can claim.
function tally(xp = 0, game = 0) {
  const k = dayKey()
  if (S.today?.d !== k) { if (S.today?.xp) S.prevDay = S.today; S.today = { d: k, xp: 0, g: 0 } }
  S.today.xp += Math.max(0, Math.round(xp || 0))
  S.today.g += game
}
// Analytics (lib/track.js): the player's events, and one 'app_open' a day per device
const ev = (event, meta = {}, app = meta.sport === 'bucket' ? 'bucket' : 'nfl') => track(event, { app, userId: uid, meta })
let openedFor = null
function markOpen() {
  const k = `${dayKey()}|${uid || 'guest'}`
  if (openedFor === k) return
  openedFor = k
  ev('app_open', { signedIn: !!uid, level: uid ? levelInfo(totalXp()).level : null, app: IS_APP })
}
// this season's share of an account XP total (0 until the season has started for the account)
function seasonPart(total) {
  const s = passSeason(dayKey()), ps = s && S.pass?.[s.id]
  if (!uid || ps?.base == null) return 0
  return Math.max(0, ps.final ?? (total - ps.base))
}
function totalXp() {
  if (!uid) return 0
  const since = S.sync?.at ?? 0
  const others = Object.values(S.bonusOther || {}).reduce((a, x) => a + (+x || 0), 0)
  return S.bonusXp + others + (S.sync?.xp ?? 0) + S.pending.filter(p => p.at > since).reduce((a, p) => a + p.xp, 0) + S.adjust
}
function makeSnap() {
  const xp = totalXp()
  const lvl = levelInfo(xp)
  const claimable = ACHIEVEMENTS.filter(a => S.ach[a.id] && !S.achClaimed[a.id]).length
  return { ...S, equip: wearing(), xp, lvl, signedIn: !!uid, user, lastSeason, pro: isPro(), claimable, freeReady: S.shopFree !== dayKey(), bp: passInfo(), boosts: Object.fromEntries(Object.keys(BOOSTS).map(k => [k, boostLeft(k)])) }
}
function emit(quiet = false) {
  startPass()
  keepSpots()
  seenForSeason()
  checkAch(quiet)
  try { localStorage.setItem(keyFor(uid), JSON.stringify(S)) } catch {}
  if (uid) schedulePush()   // (the public profile, pushCos, goes out with it)
  snap = makeSnap()
  listeners.forEach(fn => fn())
  window.dispatchEvent(new CustomEvent('bap:progress'))
}
export const getProgress = () => (snap ??= makeSnap())
export function useProgress() {
  return useSyncExternalStore(fn => { listeners.add(fn); return () => listeners.delete(fn) }, getProgress)
}
// ── The GOAT counter ─────────────────────────────────────────────────────────
// One for every No. 1 all-time finish: a Simulate Season result at the top of the GOAT status list (SimPage /
// BucketSimPage ScreenGOAT), or a career's first time at No. 1 on the legacy board (AppCareer). Not an achievement:
// a count, the head of the Profile showcase (GoatTrophy.jsx). Each is keyed by its event (the season's fingerprint,
// the career's seed), so a re-render, a reload, a second device or the account merge never counts one twice.
export const goatCount = (p = S) => Object.keys(p?.goats || {}).length
// this one's number (No. 1 is the first ever won), or null if it isn't counted
export function goatNo(key, p = S) {
  const g = p?.goats || {}
  if (!g[key]) return null
  return Object.entries(g).sort((a, b) => (a[1]?.at ?? 0) - (b[1]?.at ?? 0) || (a[0] < b[0] ? -1 : 1)).findIndex(([k]) => k === key) + 1
}
// count it (once): { no, n, fresh } (fresh: counted just now, so the screen celebrates it)
export function earnGoat(key, info = {}) {
  if (!key) return null
  if (S.goats?.[key]) return { no: goatNo(key), n: goatCount(), fresh: false }
  S.goats = { ...(S.goats || {}), [key]: { at: Date.now(), ...info } }
  ev('goat', info)
  emit()
  return { no: goatNo(key), n: goatCount(), fresh: true }
}
// a season's fingerprint: what it was (sport, spot, team, OVR, record) and how it went, game by game
export function seasonGoatKey(sport, pos, r) {
  const games = (r?.games ?? []).map(g => typeof g !== 'object' || !g ? String(g) : [g.mySc ?? g.myScore ?? g.pts ?? '', g.oppSc ?? g.oppScore ?? '', g.won ? 1 : 0].join('-')).join(',')
  const po = (r?.playoffRounds ?? []).map(x => [x.round ?? '', x.mySc ?? '', x.oppSc ?? '', x.won ? 1 : 0, x.wins ?? '', x.losses ?? ''].join('-')).join(',')
  const str = [sport, pos, r?.team?.short ?? '', r?.ovr ?? '', r?.wins ?? '', r?.losses ?? '', games, po, ...['seasonPassYds', 'seasonRushYds', 'seasonRecYds', 'seasonTackles', 'seasonSacks', 'seasonINTs', 'ppg', 'rpg', 'apg'].map(k => r?.[k] ?? '')].join('|')
  let h = 2166136261
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
  return `season:${sport}:${pos}:${(h >>> 0).toString(36)}`
}

// Toasts raised before the toast layer mounts (the login streak on launch) wait here
const toastQueue = []
const toast = detail => { toastQueue.push(detail); window.dispatchEvent(new CustomEvent('bap:toast')) }
export const toastNow = toast
export const takeToasts = () => toastQueue.splice(0)

// ── Day roll: streak + missions ──────────────────────────────────────────────
// Streak freezes: bought with coins, held up to FREEZE_MAX, one used for each missed day
export const FREEZE_PRICE = 250, FREEZE_MAX = 2
export function buyFreeze() {
  const st = S.streak
  if (!walletOpen()) return { ok: false, reason: 'Sign in to buy one' }
  if ((st.freezes ?? 0) >= FREEZE_MAX) return { ok: false, reason: `${FREEZE_MAX} is the most to hold` }
  if (S.coins < FREEZE_PRICE) return { ok: false, reason: `Need ${(FREEZE_PRICE - S.coins).toLocaleString()} more coins` }
  S.coins -= FREEZE_PRICE
  st.freezes = (st.freezes ?? 0) + 1
  S.walletAt = Date.now()
  emit()
  return { ok: true }
}
// A broken streak, today only, once a week (app): a video puts it back as if no day was missed
export const RESTORE_EVERY = 7 * 86400000
export function streakLost() {
  const st = S.streak, l = st.lost
  if (!l || l.day !== dayKey() || st.count > 1 || (st.restoredAt && Date.now() - st.restoredAt < RESTORE_EVERY)) return null
  return l
}
export function restoreStreak() {
  const st = S.streak, l = streakLost()
  if (!l) return false
  st.count = l.count + 1; st.start = l.start; st.claimed = { ...(l.claimed || {}) }
  st.best = Math.max(st.best, st.count)
  st.lost = null; st.restoredAt = Date.now()
  emit()
  return true
}
function rollDay() {
  const k = dayKey()
  const st = S.streak
  let changed = false
  // signed in: the login streak waits for the account's wallet (another device may already
  // have counted today), then pullWallet rolls it
  if (st.last !== k && !(uid && pulledFor !== uid)) {
    // missed a day or two: a freeze covers each one, and the streak goes on
    const missed = [1, 2].find(n => st.last === dayKey(-(n + 1))) ?? 0
    const saved = missed && st.count > 0 && (st.freezes ?? 0) >= missed ? missed : 0
    if (st.last === dayKey(-1) || saved) { st.count += 1; if (saved) st.freezes -= saved }
    else {
      // a real streak just broke: remember it for today, so a video can bring it back (restoreStreak)
      st.lost = st.count >= 3 ? { day: k, count: st.count, start: st.start, claimed: st.claimed } : null
      st.count = 1; st.start = k; st.claimed = {}
    }
    st.last = k
    st.best = Math.max(st.best, st.count)
    S.bonusXp += LOGIN_XP; tally(LOGIN_XP)
    if (uid) toast({ kind: 'streak', title: st.count > 1 ? `${st.count}-DAY STREAK` : st.lost && IS_APP ? `${st.lost.count}-DAY STREAK BROKE` : 'DAILY LOGIN', sub: saved ? `Streak freeze used${saved > 1 ? ' ×2' : ''}, +${LOGIN_XP} XP` : st.lost && IS_APP && streakLost() ? 'Bring it back on the Daily tab' : `+${LOGIN_XP} XP` })
    changed = true
  }
  if (S.day?.key !== k) {
    S.day = { key: k, missions: pickMissions(k).map(id => ({ id, n: 0, claimed: false })) }
    changed = true
  }
  if (S.dc && S.dc.key !== k) { S.dc = null; changed = true }
  return changed
}

function bumpMissions(kind, d) {
  if (!S.day) return
  for (const m of S.day.missions) {
    const def = MISSIONS[m.id]
    const fn = def?.on[kind]
    if (!fn || m.n >= def.goal) continue
    const add = fn(d)
    if (!add) continue
    m.n = Math.min(def.goal, m.n + add)
    if (m.n >= def.goal && uid) toast({ kind: 'mission', title: 'MISSION COMPLETE', sub: def.text })
  }
}

export function claimMission(id) {
  const m = S.day?.missions.find(x => x.id === id)
  const def = MISSIONS[id]
  if (!m || m.claimed || m.n < def.goal) return 0
  m.claimed = true
  S.bonusXp += def.xp; tally(def.xp)
  earn(missionCoins(def.xp), null, true)
  emit()
  return def.xp
}
export const missionCoins = xp => Math.round(xp * 0.3)
export function claimStreak(days) {
  const r = STREAK_REWARDS.find(x => x.days === days)
  if (!r || S.streak.count < days || S.streak.claimed[days]) return 0
  S.streak.claimed[days] = true
  S.bonusXp += r.xp
  earn(Math.round(r.xp / 4), null, true)
  if (r.unlock) S.unlocks[r.unlock] = true
  if (r.item && !S.owned[r.item]) S.owned[r.item] = Date.now()
  S.walletAt = Date.now()
  emit()
  return r.xp
}
// Completing a team's set in the binder (every player on that roster) pays once
export const setReward = size => Math.min(600, 10 * size)
// The completed sets not claimed yet, each announced once like an achievement. The first look
// at a save only counts them: those weren't just completed. Their number is what the badges show.
export function noteSetsReady(ready) {
  const first = !S.setsNoted
  const fresh = ready.filter(r => !S.setsNoted?.[r.id])
  if (!fresh.length && (S.setsReady ?? 0) === ready.length && !first) return
  S.setsNoted = { ...S.setsNoted, ...Object.fromEntries(fresh.map(r => [r.id, 1])) }
  S.setsReady = ready.length
  if (!first) fresh.forEach(r => toast({ kind: 'ach', title: 'SET COMPLETE', sub: r.title, ms: 3200 }))
  emit()
}
export function claimSet(key, size) {
  if (S.sets?.[key]) return 0
  // (a new object: the binder watches it, and the claim button only goes away when it changes)
  S.sets = { ...S.sets, [key]: true }
  S.setsReady = Math.max(0, (S.setsReady ?? 0) - 1)
  S.bonusXp += setReward(size)
  earn(Math.round(setReward(size) / 4), null, true)
  emit()
  return setReward(size)
}
export function isUnlocked(spot, level = getProgress().lvl.level) {
  if (spot.streak) return !!S.unlocks[spot.id]
  return level >= spot.level || !!S.unlocks[spot.id]
}
// Spotlights reached stay unlocked when the tier starts over; levels reached before
// levels were pass tiers (the XP before Season 1) carry over by the old curve
function keepSpots() {
  if (!uid) return
  const L = levelInfo(totalXp()).level, before = S.pass?.s1?.base
  const old = before != null ? lifetimeLevel(before) : 0
  const sid = passSeason(dayKey())?.id ?? true
  for (const sp of SPOTLIGHTS) if (sp.level > 1 && !S.unlocks[sp.id] && (L >= sp.level || old >= sp.was)) S.unlocks[sp.id] = L >= sp.level ? sid : true
}
// the level-up screen shows once per tier, and starts over with the season
function seenForSeason() {
  const sid = passSeason(dayKey())?.id ?? null
  if (S.seenSeason !== sid) { S.seenSeason = sid; S.seenLevel = levelInfo(totalXp()).level }
}
export function setSpotlight(id) {
  S.spot = id
  applySpot()
  emit()
}
function applySpot() {
  document.documentElement.setAttribute('data-spot', S.spot || 'classic')
}
export function markLevelSeen() {
  const L = getProgress().lvl.level
  if (S.seenLevel !== L) { S.seenLevel = L; emit() }
}

// Seasons so far (saved seasons + this device's newer ones)
export function careerSeasons() {
  if (!uid) return S.stats.seasons
  const since = S.sync?.at ?? 0
  return (S.sync?.seasons ?? 0) + S.pending.filter(p => p.at > since).length
}

// Titles from the modes no database keeps (Career, Squad Builder, Salary Cap, College): their own count in the
// wallet's stats. Before it existed, Squad Builder's titles were the only ones counted (sqTitles), so that's the floor
// (it holds every squad title, so it's never more than the real count; a merge with another device can't drop below it).
const localRingsOf = st => Math.max(st.localRings ?? 0, st.sqTitles ?? 0)
// Championships so far (saved seasons + this device's newer ones + the local-only modes' titles)
// (a signed-in player's count used to be the saved seasons alone: a title in Career or Squad Builder never moved it)
export function careerRings() {
  if (!uid) return S.stats.rings
  const since = S.sync?.at ?? 0
  return (S.sync?.rings ?? 0) + S.pending.filter(p => p.at > since && p.ring).length + localRingsOf(S.stats)
}

// ── Daily Challenge state ────────────────────────────────────────────────────
export function dailyState() {
  const dc = dailyChallenge()
  if (!S.dc || S.dc.key !== dc.key) return { ...dc, spins: 0, done: false }
  return { ...dc, ...S.dc }
}
// Who played today's Daily first on this device (any account, or a guest). Everyone
// gets the same spins, so a run as a guest (or another account) shows the whole day's
// order: a score from someone else on this device afterwards doesn't post.
const DC_DEVICE = 'bap_dc_device'
const dcDevice = () => { try { return JSON.parse(localStorage.getItem(DC_DEVICE) || 'null') } catch { return null } }
function claimDailyDevice(key) {
  const c = dcDevice()
  if (c?.key === key) return
  try { localStorage.setItem(DC_DEVICE, JSON.stringify({ key, by: uid || 'guest' })) } catch {}
}
const dailyScouted = key => { const c = dcDevice(); return !!c && c.key === key && c.by !== (uid || 'guest') }
export function setDailySpins(n) {
  const dc = dailyChallenge()
  if (!S.dc || S.dc.key !== dc.key) S.dc = { key: dc.key, spins: 0, done: false }
  claimDailyDevice(dc.key)
  if (S.dc.done || n <= S.dc.spins) return
  S.dc.spins = n
  emit()
}
// Left the Daily Challenge mid-run: today is over, no score, no second try
export function forfeitDaily() {
  const dc = dailyChallenge()
  if (!S.dc || S.dc.key !== dc.key) S.dc = { key: dc.key, spins: 0, done: false }
  if (S.dc.done) return
  S.dc.done = true
  S.dc.forfeit = true
  S.dc.ovr = null
  emit()
}
// Why a finished Daily isn't on the board (S.dc.why), for the Daily screen to say instead of the score
// just never showing up: 'scouted' (played first on this device by someone else), 'spins' (the build
// isn't one today's spins deal), 'ratings' (a player or rating the server doesn't have), 'day' (it
// finished after the day closed), 'check' (the server turned it down for another reason), 'error' (it
// never got there: the network, a session, the database; S.dc.retry keeps it for TRY AGAIN)
export function dailyWhy(error) {
  if (!error) return null
  if (error.code !== 'rejected') return 'error'
  const m = String(error.message ?? '')
  return /day's spins/.test(m) ? 'spins' : /rating|unknown player|missing|no build/.test(m) ? 'ratings' : /today's Daily/.test(m) ? 'day' : 'check'
}
// The Daily's OVR to one decimal (the board's tie-breaker), worked out the way the live server does
// (lib/verifyCore.js dailyExact); null without a build
function dailyExactOf(key, ovr, build) {
  if (!build || typeof build !== 'object') return null
  try {
    const d = dailyFor(key), kit = seasonKit(d.sport, d.pos, d.mode)
    return kit ? dailyExact(kit, build, ovr) : null
  } catch { return null }
}
// A Daily score as the board shows it: one decimal (97.4), from ovr_exact when the row has it
export const dailyScore = r => Number(r?.ovr_exact ?? r?.ovr ?? 0).toFixed(1)
async function postDaily(ovr, pos, mode, build) {
  if (!uid || !supabase) return
  if (dailyScouted(S.dc.key)) {
    S.dc.posted = false
    S.dc.why = 'scouted'
    toast({ kind: 'xp', title: 'DAILY NOT POSTED', sub: "Today's Daily was already played on this phone or computer" })
    return emit()
  }
  // checked by the live server (the day's own spins, the real OVR) on its way to the board
  const key = S.dc.key
  const { error } = await saveDaily({
    day: key, user_id: uid, username: getUsername(user) || 'Guest', ovr, ovr_exact: dailyExactOf(key, ovr, build), position: pos, mode, build,
  })
  if (S.dc?.key !== key) return
  if (!error || error.code === '23505') { S.dc.posted = true; S.dc.why = null; S.dc.retry = null; return emit() }   // 23505: already posted today
  S.dc.why = dailyWhy(error)
  S.dc.retry = S.dc.why === 'error' ? { ovr, pos, mode, build } : null
  emit()
}
// TRY AGAIN on the Daily screen: a score that never reached the server goes again
let dailyRetrying = false
export async function retryDaily() {
  const r = S.dc?.retry
  if (!r || dailyRetrying || S.dc.posted || S.dc.key !== dailyChallenge().key) return
  dailyRetrying = true
  try { await postDaily(r.ovr, r.pos, r.mode, r.build) } finally { dailyRetrying = false }
}
// The boards come from board_cache (supabase/board_cache.sql: worked out every 5 minutes
// in the database). The old live queries are only a fallback while that table doesn't
// exist yet (42P01 / PGRST205); any other error is just an error, so a struggling
// database isn't asked for the expensive version on top.
async function cached(kind, day) {
  const { data, error } = await supabase.from('board_cache').select('rows').eq('kind', kind).eq('day', day).maybeSingle()
  if (!error) return { rows: Array.isArray(data?.rows) ? data.rows : [] }
  return ['42P01', 'PGRST205'].includes(error.code) ? null : { rows: [], error: true }
}
// Players of the Day: the most XP earned today, across every mode (accounts.cos.today)
export async function fetchPlayersOfDay(key = dayKey()) {
  if (!supabase) return { rows: [], error: true }
  const c = await cached('potd', key)
  if (c) return c
  const { data, error } = await supabase.from('accounts')
    .select('id,username,cos').eq('cos->today->>d', key)
    .order('cos->today->xp', { ascending: false }).limit(POTD_COINS.length)
  if (error) return { rows: [], error: true }
  return { rows: (data ?? []).filter(r => r.username && r.cos?.today?.xp > 0) }
}
// Yesterday's board, for the payout: a player's tally for that day is either still
// "today" on their profile (they haven't played since) or moved to "yday"
export const POTD_COINS = [2000, 1500, 1000, 700, 400]   // the top 5 are paid (the board's length too); doubled 12-16 (owner: "make the players of the day more coins"; was 1000, 750, 500, 350, 200)
export async function fetchPlayersOfDayFor(day) {
  if (!supabase) return { rows: [], error: true }
  const c = await cached('potd', day)
  if (c) return c
  const q = f => supabase.from('accounts').select('id,username,cos').eq(`cos->${f}->>d`, day).order(`cos->${f}->xp`, { ascending: false }).limit(10)
  const [a, b] = await Promise.all([q('today'), q('yday')])
  if (a.error && b.error) return { rows: [], error: true }
  const byId = new Map()
  for (const [r, f] of [...(a.data ?? []).map(r => [r, 'today']), ...(b.data ?? []).map(r => [r, 'yday'])]) {
    const t = r.cos?.[f]
    if (r.username && t?.d === day && t.xp > 0 && !byId.has(r.id)) byId.set(r.id, { ...r, day: t })
  }
  return { rows: [...byId.values()].sort((x, y) => y.day.xp - x.day.xp || x.id.localeCompare(y.id)).slice(0, POTD_COINS.length) }
}
// The morning after: a top-5 finish yesterday pays once
let potdChecking = false
async function payPlayersOfDay() {
  const y = dayKey(-1)
  // only once the account's wallet is in: a cleared device would otherwise pay again
  if (!uid || !supabase || S.potdPaid === y || potdChecking || pulledFor !== uid) return
  potdChecking = true
  try {
    const r = await fetchPlayersOfDayFor(y)
    if (r.error || !uid) return
    S.potdPaid = y
    const i = r.rows.findIndex(x => x.id === uid)
    if (i >= 0) {
      earn(POTD_COINS[i], null, true)
      toast({ kind: 'coins', title: `PLAYER OF THE DAY, ${['1ST', '2ND', '3RD', '4TH', '5TH'][i]}`, sub: `+${POTD_COINS[i]} coins for yesterday` })
    }
    emit()
  } finally { potdChecking = false }
}
// ── The Weekly Cup: every Daily posted Monday to Sunday (New York) adds its OVR; the top 10
// win coins and the Cup Contender avatar, paid the next time they open the game
// (supabase/weekly_cup.sql weekly_cup). The board falls back to adding up the rows here.
export const CUP_COINS = [5000, 2000, 1000, 500, 500, 500, 500, 500, 500, 500]
export const CUP_ITEM = 'av-cup'
const keyOfIndex = i => new Date(i * 86400000).toISOString().slice(0, 10)
export const weekOf = (key = dayKey()) => { const i = dayIndex(key); return keyOfIndex(i - ((i + 3) % 7)) }   // its Monday
export const weekEnds = (key = dayKey()) => keyOfIndex(dayIndex(weekOf(key)) + 6)
// The Cup started with the launch: launch week counts from this day (Thursday to Sunday),
// and no week before it is paid
export const CUP_START = '2026-10-29'   // also in supabase/board_cache.sql
export async function fetchWeeklyCup(week = weekOf()) {
  if (!supabase) return { rows: [], error: true }
  const c = await cached('cup', week)
  if (c) return c
  const from = week < CUP_START ? CUP_START : week
  if (from === week) {
    const { data, error } = await supabase.rpc('weekly_cup', { p_start: week })
    if (!error) return { rows: data ?? [] }
  }
  const end = keyOfIndex(dayIndex(week) + 6)
  if (from > end) return { rows: [] }
  const r = await supabase.from('daily_challenge_results').select('user_id,username,ovr,created_at').gte('day', from).lte('day', end).limit(5000)
  if (r.error) return { rows: [], error: true }
  const by = new Map()
  for (const x of r.data ?? []) {
    const o = by.get(x.user_id) ?? { user_id: x.user_id, username: x.username, total: 0, days: 0, best: 0, first: x.created_at }
    o.total += x.ovr; o.days++; o.best = Math.max(o.best, x.ovr); if (x.created_at < o.first) o.first = x.created_at
    by.set(x.user_id, o)
  }
  return { rows: [...by.values()].sort((a, b) => b.total - a.total || a.days - b.days || String(a.first).localeCompare(String(b.first))).slice(0, 50) }
}
let cupChecking = false
// The daily tournament's champion name effect (cosmetics nfx-crown, Crowned): anyone who has ever had a tournament prize row owns it, so
// it follows the account to every device and covers a champion whose prize was collected before the effect existed
export const TOURNEY_ITEM = 'nfx-crown'
let tnAvChecked = null
async function checkTourneyAvatar() {
  if (!uid || !supabase || S.owned[TOURNEY_ITEM] || tnAvChecked === uid) return
  tnAvChecked = uid
  try {
    const r = await supabase.from('coin_purchases').select('ref').eq('source', 'tourney').limit(1)
    if (!r.error && r.data?.length && !S.owned[TOURNEY_ITEM]) { S.owned[TOURNEY_ITEM] = Date.now(); emit() }
  } catch {}
}
// The Christmas Bundle Exclusive's two looks (lib/xmasBundle.js): an account with the bundle's row in coin_purchases
// (not refunded) owns them on every device, whichever one collected the coins
let xmChecked = null
const ownXmas = () => { let got = false; for (const id of XMAS_ITEMS) if (!S.owned[id]) { S.owned[id] = Date.now(); got = true } return got }
export const ownsXmasBundle = () => XMAS_ITEMS.every(id => !!S.owned[id])
async function checkXmasBundle() {
  if (!uid || !supabase || ownsXmasBundle() || xmChecked === uid) return
  xmChecked = uid
  try {
    // (select *: refunded_at is in account_guards.sql, which may not be on every database)
    const r = await supabase.from('coin_purchases').select('*').eq('pack', XMAS_PACK).limit(5)
    if (!r.error && r.data?.some(x => !x.refunded_at) && ownXmas()) { S.walletAt = Date.now(); emit() }
  } catch {}
}
async function payWeeklyCup() {
  const last = weekOf(keyOfIndex(dayIndex(weekOf()) - 7))
  if (!uid || !supabase || S.cupPaid === last || cupChecking || pulledFor !== uid) return
  if (last < weekOf(CUP_START)) return   // weeks before the launch have no Cup
  cupChecking = true
  try {
    const r = await fetchWeeklyCup(last)
    if (r.error || !uid) return
    S.cupPaid = last
    const i = r.rows.findIndex(x => x.user_id === uid)
    if (i >= 0 && i < CUP_COINS.length) {
      earn(CUP_COINS[i], null, true)
      if (!S.owned[CUP_ITEM]) S.owned[CUP_ITEM] = Date.now()
      S.cupWon = { week: last, place: i + 1 }
      toast({ kind: 'coins', title: `WEEKLY CUP, #${i + 1}`, sub: `+${CUP_COINS[i].toLocaleString()} coins and the Cup Contender avatar` })
    }
    S.walletAt = Date.now()
    emit()
  } finally { cupChecking = false }
}
// fetched once behind the loading screen, so home opens with the board already in
let potd = null
export function prefetchPlayersOfDay() { potd = { at: Date.now(), p: fetchPlayersOfDay() }; return potd.p }
export const cachedPlayersOfDay = () => (potd && Date.now() - potd.at < 60000 ? potd.p : null)
// today's tally on the account, as Players of the Day counts it: this device's plus the account's other devices'
export const myToday = () => {
  const k = dayKey(), t = S.today?.d === k ? S.today : { d: k, xp: 0, g: 0 }
  const o = Object.values(S.todayOther || {}).filter(v => v?.d === k)
  return o.length ? { ...t, xp: t.xp + o.reduce((a, v) => a + (v.xp || 0), 0), g: t.g + o.reduce((a, v) => a + (v.g || 0), 0) } : t
}
// a column the live database doesn't have yet (Postgres 42703; PostgREST's schema cache PGRST204)
export const noColumn = e => e?.code === '42703' || e?.code === 'PGRST204'
export async function fetchDailyBoard(key = dayKey()) {
  if (!supabase) return { rows: [], error: true }
  // ties on the whole OVR go to the higher OVR to one decimal (supabase/daily_challenge_decimals.sql; a row
  // without one under the rows of its OVR that have one), then the earlier post; until that column exists, the old order
  const board = exact => {
    let q = supabase.from('daily_challenge_results').select(`user_id,username,ovr,${exact ? 'ovr_exact,' : ''}created_at`).eq('day', key)
    q = q.order('ovr', { ascending: false })
    if (exact) q = q.order('ovr_exact', { ascending: false, nullsFirst: false })
    return q.order('created_at', { ascending: true }).limit(50)
  }
  let { data, error } = await board(true)
  if (noColumn(error)) ({ data, error } = await board(false))
  if (error) return { rows: [], error: true }
  return { rows: data ?? [] }
}

// ── Events from the games ────────────────────────────────────────────────────
export const INFINITE_PAID = 10
// A day's first 50 seasons pay full XP, in any mode; after that, half (keeps Players of the Day
// and the pass from going to whoever sims the most)
export const SEASONS_FULL_XP = 50
function onSeason(e) {
  const d = e.detail || {}
  if (d.sandbox) {   // custom ratings: no XP, no rewards panel
    if (d.daily) toast({ kind: 'xp', title: 'DAILY NOT COUNTED', sub: 'Custom ratings were on for this build' })
    lastSeason = null; emit(); return
  }
  // Infinite Salary Cap replays without end: only so many plays a day pay out
  if (d.mode === 'salarycap' && d.infinite) {
    const k = dayKey(0)
    if (S.salInf?.key !== k) S.salInf = { key: k, n: 0 }
    if (S.salInf.n >= INFINITE_PAID) {
      toast({ kind: 'xp', title: 'INFINITE PLAY', sub: `XP and coins pay on the first ${INFINITE_PAID} Infinite plays a day` })
      lastSeason = null; emit(); return
    }
    S.salInf.n++
  }
  const before = totalXp()
  const lines = seasonLines(d)
  const dayK = dayKey(0)
  if (S.seasonDay?.d !== dayK) S.seasonDay = { d: dayK, n: 0 }
  S.seasonDay.n++
  const full = lines.reduce((a, l) => a + l.xp, 0)
  const cut = S.seasonDay.n > SEASONS_FULL_XP ? Math.ceil(full / 2) : 0
  if (cut) lines.push({ label: `Past ${SEASONS_FULL_XP} seasons today`, xp: -cut })
  const xp = full - cut
  if (d.localOnly) S.bonusXp += xp                       // modes the database doesn't keep (Salary Cap)
  else if (uid) {
    // the rebuild from saved seasons counts every one in full, so the cut is booked on its own
    S.pending.push({ at: Date.now(), xp: full, ring: !!d.champion })
    S.bonusXp -= cut
  }
  else S.seasonXp += xp
  tally(xp, 1)
  ev('season_done', { sport: d.sport, pos: d.pos, mode: d.mode, daily: !!d.daily, ovr: d.ovr, wins: d.wins, champion: !!d.champion })
  // 2x XP running: the season's XP again
  let boost = 0
  if (uid && xp > 0 && xpOn()) {
    boost = xp
    S.bonusXp += boost; tally(boost)
    lines.push({ label: '2x XP', xp: boost })
  }
  S.stats.seasons++
  if (d.champion) S.stats.rings++
  // (no saved row will bring this one in: careerRings counts it from here; before Squad Builder's sqTitles++ below)
  if (d.champion && d.localOnly) S.stats.localRings = localRingsOf(S.stats) + 1
  if (d.ovr > S.stats.best) S.stats.best = d.ovr
  const st = S.stats
  // (a baseball season's 162 games: its wins count 82/162 here, so a season is worth a basketball one in the
  // cross-sport total the win achievements read; baseball's own numbers stay real everywhere else)
  st.wins += d.sport === 'baseball' ? Math.round((d.wins ?? 0) * BASEBALL_WIN_WEIGHT) : d.wins ?? 0
  if (winningSeason(d)) st.winning++
  if (d.playoffs) st.playoffs++
  if (d.award) st.awards++
  if (d.losses === 0 && d.wins > 0 && !(d.sport === 'soccer' && d.mode === 'all-time')) st.perfect++
  if (d.ovr >= 90) st.ovr90++
  if (d.ovr >= 95) st.ovr95++
  if (d.mode === 'all-time') st.allTime++
  // College Football: its own count, never an NFL season (nflSeasons and positions are football's)
  if (d.sport === 'cfb') st.cfbSeasons = (st.cfbSeasons ?? 0) + 1; else if (d.sport === 'cbb') st.cbbSeasons = (st.cbbSeasons ?? 0) + 1; else if (d.sport === 'bucket') st.bucketSeasons++; else if (d.sport === 'soccer') st.soccerSeasons = (st.soccerSeasons ?? 0) + 1; else if (d.sport === 'baseball') st.baseballSeasons = (st.baseballSeasons ?? 0) + 1; else { st.nflSeasons++; if (d.pos) st.positions[d.pos] = 1 }
  // soccer's awards (SoccerApp sends them as tags, lib/soccerAwards.js): the achievements count these
  if (d.sport === 'soccer' && !d.sandbox) {
    const tags = Array.isArray(d.awards) ? d.awards : []
    if (tags.includes('boot')) st.soccerBoots = (st.soccerBoots ?? 0) + 1
    if (tags.includes('bdor') || tags.includes('gball')) st.soccerBallons = (st.soccerBallons ?? 0) + 1
    if (d.champion && d.mode === 'all-time') st.worldCups = (st.worldCups ?? 0) + 1
    // (a Champions League title: the Trophy Case counts soccer's titles from here when the database holds fewer)
    if (d.champion && d.mode === 'classic') st.soccerUcl = (st.soccerUcl ?? 0) + 1
  }
  // baseball's (BaseballApp sends its awards as tags, lib/baseballAwards.js; ref: the season itself): the achievements count these
  if (d.sport === 'baseball' && !d.sandbox) {
    const tags = Array.isArray(d.awards) ? d.awards : []
    const add = k => { st[k] = (st[k] ?? 0) + 1 }
    if (d.champion) add('worldSeries')
    if (tags.includes('bmvp')) add('baseballMvps')
    if (tags.includes('cy')) add('cyYoungs')
    if (tags.includes('ss')) add('silverSluggers')
    if (tags.includes('gg')) add('goldGloves')
    if (tags.includes('tc')) add('tripleCrowns')
    if (d.pos === 'bat' || d.pos === 'pit') st.bbPos = { ...(st.bbPos || {}), [d.pos]: 1 }
    const r = d.ref || {}
    if (d.pos === 'bat' && Number.isFinite(r.hr) && r.hr > (st.bestHr ?? 0)) st.bestHr = r.hr
    if (d.pos === 'pit' && Number.isFinite(r.k) && r.k > (st.bestK ?? 0)) st.bestK = r.k
  }
  if (d.daily) st.daily++
  // Squad Builder: its seasons, its titles, and a squad with every spot built
  if (d.mode === 'squad') { st.sqSeasons++; if (d.champion) st.sqTitles++; if (d.full) st.sqFull = 1 }
  // Coin Rush doubles the season's coins; BAP Pro adds half again
  const coins = seasonCoins(d)
  const rush = rushed(coins) - coins
  earn(coins + rush, null, true)
  const missionsBefore = (S.day?.missions ?? []).map(m => m.n)
  bumpMissions('season', d)
  if (d.daily) {
    const dc = dailyChallenge()
    if (!S.dc || S.dc.key !== dc.key) S.dc = { key: dc.key, spins: 0, done: false }
    if (!S.dc.done) {
      S.dc.done = true
      S.dc.ovr = d.ovr
      S.dc.ovrExact = dailyExactOf(dc.key, d.ovr, d.build)
      postDaily(d.ovr, d.pos, d.mode, d.build ?? null)
    }
  }
  lastSeason = {
    id: Date.now(), ref: d.ref ?? null, lines, xp: xp + boost, before, after: before + xp + boost, coins: walletOpen() ? coins + rush : 0, rush, missedCoins: walletOpen() ? 0 : coins,
    missions: (S.day?.missions ?? []).map((m, i) => ({ ...m, before: missionsBefore[i] ?? 0, def: MISSIONS[m.id] })),
  }
  emit()
}

// Live modes hand out XP directly ({ xp, label })
function onXp(e) {
  const { xp, label, coins } = e.detail || {}
  if (!xp && !coins) return
  S.bonusXp += xped(xp) || 0; tally(xped(xp))
  const pay = coins ? Math.round(coins * PLAY_PAY) : coins
  if (pay) earn(rushed(pay), null, true)
  const t = rewardText(xped(xp), rushed(pay))
  if (t) toast({ kind: 'xp', title: t, sub: label || '' })
  emit()
}

// ═════════════════════════════════════════════════════════════════════════════
// Online: rating, tiers and the live-mode bookers (Compete, Blacktop, 1v1)
// ═════════════════════════════════════════════════════════════════════════════
// One rating across the live modes. Wins against real players move it most;
// games where bots filled the seats count for less. Tiers are the ladder.
export const ONLINE_TIERS = [[0, 'Rookie'], [900, 'Starter'], [1100, 'Pro'], [1300, 'All-Star'], [1500, 'MVP'], [1750, 'Legend']]
export const tierFor = r => ONLINE_TIERS.reduce((t, x) => (r >= x[0] ? x : t), ONLINE_TIERS[0])
export const nextTier = r => ONLINE_TIERS.find(x => x[0] > r) ?? null
export const tierIndex = r => ONLINE_TIERS.findIndex(x => x === tierFor(r))
const ordinal = n => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? 'th'}`
const pushRecent = (arr, v, n = 10) => { arr.push(v); while (arr.length > n) arr.shift() }
// delta → rating; remembers the tier change for the toast / result screens
function rateOnline(delta, mode, extra = {}) {
  const o = S.stats.online = { ...BLANK_STATS.online, ...(S.stats.online || {}) }
  const before = o.rating
  o.rating = Math.max(100, Math.round(o.rating + delta))
  o.played++
  if (o.rating > o.best) o.best = o.rating
  const was = tierFor(before)[1], now = tierFor(o.rating)[1]
  const up = tierIndex(o.rating) > tierIndex(before), down = tierIndex(o.rating) < tierIndex(before)
  S.lastOnline = { mode, delta: o.rating - before, rating: o.rating, tier: now, up, down, at: Date.now(), ...extra }
  // (the Trait Auction and Blacktop show the rating screen, components/app/RatingChange.jsx, which carries the tier
  // change itself: no toast on top of it)
  const hasScreen = (mode === 'compete' || mode === 'bt') && !extra.forfeit
  if (hasScreen) { /* the rating screen says it */ }
  else if (up) toast({ kind: 'online', title: `TIER UP: ${now.toUpperCase()}`, sub: `${o.rating} online rating`, ms: 3200 })
  else if (down) toast({ kind: 'online', title: `DOWN TO ${now.toUpperCase()}`, sub: `${o.rating} online rating`, ms: 2600 })
  void was
  return o.rating - before
}

// The rating the live server booked (supabase/online_rating.sql online_ratings): it's
// the real one. A game's change shows here the moment it ends; this brings in the
// server's number a few seconds later (and at sign-in). No table yet: the device's stands.
export async function syncRating(id = uid) {
  if (!supabase || !id) return
  try {
    const { data, error } = await supabase.from('online_ratings').select('rating,best,played').eq('user_id', id).maybeSingle()
    if (error || !data || uid !== id) return
    const o = S.stats.online = { ...BLANK_STATS.online, ...(S.stats.online || {}) }
    if (o.rating === data.rating && o.best === data.best && o.played === data.played) return
    Object.assign(o, { rating: data.rating, best: data.best, played: data.played })
    emit(true)
  } catch {}
}
function syncRatingSoon() { setTimeout(() => syncRating(), 4000); setTimeout(() => syncRating(), 12000) }

// A Compete pool finished: your place → stats, rating, XP and coins
// [xp, coins] by place: a pool pays at least what a solo season does for the same time
export const COMPETE_REWARDS = { 1: [80, 60], 2: [50, 40], 3: [35, 25], 4: [20, 15], 5: [15, 10] }
// (the amounts: lib/rating.js; the live server books the real rating and syncRating brings it in)
export { FORFEIT_RATING }
// A result toast held for the screen's own reveal (the Trait Auction's final builds, AppAuction AuctionResults): out
// when that screen says it's done (bap:compete-show with the room's code), or after 15s if it never does
const shownRooms = new Set()
function holdResultToast(code, note) {
  if (!code || shownRooms.has(code)) { toast(note); return }
  let out = false
  const go = ev => { if (out || (ev && ev.detail?.code !== code)) return; out = true; clearTimeout(t); window.removeEventListener('bap:compete-show', go); toast(note) }
  const t = setTimeout(() => go(null), 15000)
  window.addEventListener('bap:compete-show', go)
}
if (typeof window !== 'undefined') window.addEventListener('bap:compete-show', e => { if (e.detail?.code) shownRooms.add(e.detail.code) })
function onCompete(e) {
  const { place, ovr, of = 5, humans = 1, forfeit = false, mode = 'pool' } = e.detail || {}
  if (!place) return
  ev(mode === 'auction' ? 'auction_done' : mode === 'challenge' ? 'challenge_done' : 'compete_done', { place, forfeit, humans, sport: e.detail?.sport })
  const what = mode === 'auction' ? 'auction' : mode === 'challenge' ? 'challenge' : 'pool'
  const c = S.stats.compete = { ...BLANK_STATS.compete, ...(S.stats.compete || {}) }
  if (forfeit) {
    c.played++; c.placeSum += of; c.streak = 0
    pushRecent(c.recent, of)
    rateOnline(competeDelta({ of, humans, forfeit: true }), 'compete', { place: of, forfeit: true, streak: 0 })
    emit(); syncRatingSoon()
    return
  }
  const pbOvr = (ovr || 0) > c.best && c.played > 0
  c.played++; c.placeSum += place; c.ovrSum += ovr || 0; c.beaten += Math.max(0, of - place)
  if (place === 1) { c.wins++; c.streak++; if (c.streak > c.bestStreak) c.bestStreak = c.streak } else c.streak = 0
  if (place <= 3) c.podiums++
  if ((ovr || 0) > c.best) c.best = ovr
  pushRecent(c.recent, place)
  // real opponents move the rating; a pool of bots counts half
  const delta = rateOnline(competeDelta({ place, of, humans }), 'compete', { place, pbOvr, streak: c.streak })
  const [baseXp, base] = COMPETE_REWARDS[place] ?? COMPETE_REWARDS[5]
  const xp = xped(baseXp), coins = rushed(Math.round(base * PLAY_PAY))
  S.bonusXp += xp; tally(xp, 1)
  earn(coins, null, true)
  bumpMissions('compete', { place })
  const note = { kind: 'xp', title: rewardText(xp, coins) || (place === 1 ? `${what.toUpperCase()} WON` : `${ordinal(place).toUpperCase()} PLACE`), sub: `${mode === 'challenge' ? `${place === 1 ? 'Beat' : 'Lost to'} ${e.detail?.vs ?? 'a friend'}` : place === 1 ? `Won the ${what}` : `${mode === 'auction' ? 'Trait Auction' : 'Pool'}, ${ordinal(place)} place`}, ${delta >= 0 ? '+' : ''}${delta} rating` }
  // (holdToast: the result screen turns the builds over first; the place stays off the screen until it's done)
  if (e.detail?.holdToast) holdResultToast(e.detail.code, note)
  else toast(note)
  emit(); syncRatingSoon()
}

// A Blacktop game finished: W/L, MVP, my box-score line → career line, rating
// (a 2v2 keeps its own record, stats.bt2; the rating and missions are shared)
function onBlacktop(e) {
  const d = e.detail || {}
  ev('blacktop_done', { size: d.size ?? 3, won: !!d.won, bots: !!d.bots, forfeit: !!d.forfeit, sport: 'bucket' })
  // (King of the Hill, size 'koth', keeps its own record too: stats.btk)
  const two = d.size === 2 || d.size === 1 || d.size === 'koth', key = d.size === 'koth' ? 'btk' : d.size === 1 ? 'bt1' : 'bt2'
  let b
  if (two) {
    b = S.stats[key] = { ...BLANK_STATS[key], ...(S.stats[key] || {}) }
    b.games++
    if (d.won) b.wins++
    if (d.mvp) b.mvp++
  } else {
    S.stats.btGames++
    if (d.won) S.stats.btWins++
    if (d.mvp) S.stats.btMvp++
    b = S.stats.bt = { ...BLANK_STATS.bt, ...(S.stats.bt || {}) }
  }
  const line = d.line || {}
  const highPts = (line.pts || 0) > b.highPts && (two ? b.games : S.stats.btGames) > 1
  for (const k of ['pts', 'ast', 'reb', 'stl', 'blk', 'fgm', 'fga']) b[k] += line[k] || 0
  if ((line.pts || 0) > b.highPts) b.highPts = line.pts
  if (d.won) { b.streak++; if (b.streak > b.bestStreak) b.bestStreak = b.streak } else b.streak = 0
  pushRecent(b.recent, d.won ? 'W' : 'L')
  // practice against CPUs: no rating either way (CPU builds are random, so it was a rating farm);
  // walked out of the run's build: a forfeit's hit, no mission credit
  rateOnline(blacktopDelta({ won: !!d.won, mvp: !!d.mvp, forfeit: !!d.forfeit, bots: !!d.bots }), 'bt', { won: !!d.won, mvp: !!d.mvp, highPts, streak: b.streak, forfeit: !!d.forfeit })
  // (a Blacktop 1v1, size 1, is the "Play / Win a Blacktop 1v1" missions' game too: it comes in here, never as bap:h2h)
  if (!d.forfeit) { bumpMissions('bt', { won: !!d.won }); if (d.size === 1) bumpMissions('h2h', { won: !!d.won }); tally(0, 1) }
  emit(); if (!d.bots) syncRatingSoon()
}

// A 1v1 finished: 'win' | 'loss' | 'forfeit' | 'walkover' (they left)
function onH2H(e) {
  const { result, sport, line } = e.detail || {}
  if (!result) return
  ev('h2h_done', { result, sport })
  const won = result === 'win' || result === 'walkover'
  // the record both ways: all 1v1s together, and this sport's own
  const k = sport === 'bucket' ? 'h2hB' : 'h2hN'
  for (const key of ['h2h', k]) {
    const r = S.stats[key] = { ...BLANK_STATS[key], ...(S.stats[key] || {}) }
    r.played++
    if (won) { r.wins++; r.streak++; if (r.streak > r.bestStreak) r.bestStreak = r.streak } else { r.losses++; r.streak = 0; if (result === 'forfeit') r.forfeits++ }
    pushRecent(r.recent, won ? 'W' : 'L')
  }
  // a basketball 1v1 played out: its line
  if (k === 'h2hB' && line && typeof line === 'object') {
    const b = S.stats.h2hB
    b.games++
    for (const f of ['pts', 'fgm', 'fga', 'stl', 'blk']) b[f] += Math.max(0, Math.round(Number(line[f]) || 0))
    b.highPts = Math.max(b.highPts, Math.round(Number(line.pts) || 0))
  }
  // (a head-to-head played phone to phone: the live server never sees it, so it's on the
  // record but doesn't move the online rating, which only the server books)
  const h = S.stats.h2h
  if (result !== 'walkover') toast({ kind: 'online', title: `${sport === 'bucket' ? 'BLACKTOP' : 'FOOTBALL'} 1V1 ${won ? 'WIN' : 'LOSS'}`, sub: h.streak >= 2 ? `${h.streak} straight` : won ? 'On the 1v1 record' : 'Run it back' })
  // (the missions are Blacktop 1v1s: a football 1v1 is on the record but doesn't count toward them)
  bumpMissions('h2hAny', { won }); if (sport === 'bucket') bumpMissions('h2h', { won }); if (result !== 'forfeit') tally(0, 1)
  emit()
}

function onSpin(e) {
  const d = e.detail || {}
  if (!d.player?.name) return
  S.stats.spins++
  bumpMissions('spin', {})
  if (!cardsOpen()) { emit(); return }
  addCard(d)
}
// A card into the binder (from a spin)
function addCard({ sport, pos, mode, player, pool }) {
  const k = cardKey(sport, pos, mode, player.name, player.team)
  const isNew = !S.cards[k]
  S.cards[k] = isNew ? [1, Date.now()] : [S.cards[k][0] + 1, S.cards[k][1]]
  const rank = rarityRank(pool, player)
  bumpMissions('card', { isNew, rank })
  if (isNew) { S.bonusXp += 2 + rank * 3; tally(2 + rank * 3); earn([1, 2, 5, 15][rank] ?? 1, null, true); if (rank >= 3) S.stats.legends++ }
  emit()
  window.dispatchEvent(new CustomEvent('bap:card', { detail: { isNew, rank, rarity: RARITIES[rank], name: player.name, team: player.team, sport, pos, mode, count: S.cards[k][0] } }))
}

// ── Rebuild season XP + cards from saved seasons (signed in) ─────────────────
let syncing = false
async function sync(force = false) {
  if (!uid || !supabase || syncing) return
  if (!force && S.sync && Date.now() - S.sync.at < 30 * 60 * 1000) return
  if (S.pending.some(p => Date.now() - p.at < 15000)) return     // a save may still be landing
  syncing = true
  const id = uid
  const startedAt = Date.now()
  try {
    const count = q => q.then(r => (r.error ? null : r.count ?? 0))
    const base = () => supabase.from('simulations').select('id', { count: 'exact', head: true }).eq('user_id', id)
    // (soccer's rows: a winning season is 5 Champions League league phase wins, or all three group games; its awards are
    // season_award tags, one award's XP a season like everywhere else. Its modes: lib/soccerAwards.js)
    const [seasons, playoffs, rings, winning, bucketAwards, allPros, dlDpoys, acct, soccerAwards, baseballAwards] = await Promise.all([
      count(base()),
      count(base().eq('playoffs', true)),
      count(base().eq('champion', true)),
      count(base().or('and(game_mode.like.bucket*,wins.gte.50),and(game_mode.eq.soccer-classic,wins.gte.5),and(game_mode.eq.soccer-all-time,wins.gte.3),and(game_mode.like.baseball*,wins.gte.82),and(game_mode.not.like.bucket*,game_mode.not.like.soccer*,game_mode.not.like.baseball*,wins.gte.10)')),
      count(base().or('mvp.is.true,dpoy.is.true')),
      count(base().eq('season_award', 'allpro')),
      count(base().eq('season_award', 'dpoy').or('game_mode.like.dl-*,game_mode.like.lb-*')),   // DL's and LB's: no counter on accounts, like All-Pros
      supabase.from('accounts').select('classic_mvps,alltime_mvps,classic_opoys,alltime_opoys,classic_dpoys,alltime_dpoys').eq('id', id).maybeSingle().then(r => r.data ?? {}, () => ({})),
      SOCCER_LIVE ? count(base().like('game_mode', 'soccer-%').not('season_award', 'is', null)) : Promise.resolve(0),
      // (baseball's: a season with an award beyond an All-Star nod, lib/baseballAwards.js baseballMajorAward)
      BASEBALL_LIVE ? count(base().like('game_mode', 'baseball-%').not('season_award', 'is', null).neq('season_award', 'asg')) : Promise.resolve(0),
    ])
    if (uid !== id || seasons == null) return
    const awards = Object.values(acct).reduce((a, v) => a + (Number.isFinite(v) ? v : 0), 0) + (bucketAwards ?? 0) + (allPros ?? 0) + (dlDpoys ?? 0) + (soccerAwards ?? 0) + (baseballAwards ?? 0)
    const xp = seasons * XP.season + (winning ?? 0) * XP.winning + (playoffs ?? 0) * XP.playoffs + (rings ?? 0) * XP.ring + awards * XP.award
    const beforeTotal = totalXp()
    S.sync = { xp, at: startedAt, seasons, playoffs, rings, awards }
    S.pending = S.pending.filter(p => p.at > startedAt)
    const after = totalXp()
    if (after < beforeTotal && S.seenLevel > 0) S.adjust += beforeTotal - after
    // Career import / a new device: no level-up fanfare for XP that was already earned
    S.seenLevel = Math.max(S.seenLevel, levelInfo(totalXp()).level)
    emit(true)
    if (!S.cardsSynced) syncCards(id)
  } finally { syncing = false }
}

// Seasons store the players each trait came from — seed the binder with them.
async function syncCards(id) {
  const { data, error } = await supabase.from('simulations')
    .select('build,game_mode,position').eq('user_id', id)
    .order('created_at', { ascending: false }).limit(800)
  if (error || uid !== id) return
  for (const row of data ?? []) {
    const gm = row.game_mode || 'classic'
    let sport = 'nfl', pos = 'qb', mode = gm.includes('all-time') ? 'all-time' : 'classic'
    if (gm.startsWith('bucket')) { sport = 'bucket'; pos = row.position === 'big' ? 'big' : 'guard' }
    else if (gm.startsWith('soccer-')) { if (!SOCCER_LIVE) continue; sport = 'soccer'; pos = 'st' }
    // (baseball's cards: only once its binder has them, BASEBALL_LIVE and BASEBALL_MODES.cards; never read as a football card)
    else if (gm.startsWith('baseball-')) { if (!BASEBALL_LIVE || !BASEBALL_MODES.cards) continue; sport = 'baseball'; pos = row.position === 'pit' ? 'pit' : 'bat' }
    else if (/^(rb|wr|te|db|dl|lb)-/.test(gm)) pos = gm.slice(0, 2)
    else if (gm.startsWith('ol-')) continue
    for (const v of Object.values(row.build || {})) {
      if (!v?.qb || !v.team) continue
      const k = cardKey(sport, pos, mode, v.qb, v.team)
      if (!S.cards[k]) S.cards[k] = [1, Date.now()]
    }
  }
  S.cardsSynced = true
  emit()
}

let loaded = false
// the loading screen waits on this (main.jsx): the account read, its wallet and seasons pulled
let settle
export const progressSettled = new Promise(r => { settle = r })
// run once the store is listening and holds the right account (a forfeit booked
// on page load must land on the player who left, not on a guest store)
const readyFns = []
export function whenProgressReady(fn) { if (loaded) setTimeout(fn, 0); else readyFns.push(fn) }
// A guest's lifetime stats (seasons, wins, rings, awards: what the achievements count) come along to the account the
// first time it loads on this device, like the binder: counts add up, bests and best streaks take the higher, a flag
// (a position played) carries, a running streak stays the account's. The guest store is zeroed and marked after, so a
// second account can't collect them again. (A guest's career showed under the account while its seasons didn't count)
function mergeStats(into, from) {
  for (const [k, v] of Object.entries(from || {})) {
    if (Array.isArray(v)) continue
    if (typeof v === 'number') into[k] = /best|high/i.test(k) ? Math.max(into[k] ?? 0, v) : k === 'streak' ? (into[k] ?? 0) : (into[k] ?? 0) + v
    else if (typeof v === 'boolean') into[k] = !!into[k] || v
    else if (v && typeof v === 'object') { if (!into[k] || typeof into[k] !== 'object') into[k] = {}; mergeStats(into[k], v) }
  }
}
function switchUser(u) {
  const id = u?.id ?? null
  user = u ?? null
  if (loaded && id === uid) { emit(); return }
  loaded = true
  const guest = id ? load(null) : null, guestCards = guest?.cards ?? null
  uid = id
  S = retireItems(load(id))
  passOwn = new Set(cachedPassOwn(id))
  if (id && !S.mergedGuest && guestCards) {
    for (const [k, v] of Object.entries(guestCards)) if (!S.cards[k]) S.cards[k] = v
    S.mergedGuest = true
  }
  // a guest's GOATs come along to the account once, the way the binder does (each keyed by its event: never twice)
  if (id && guest?.goats && Object.keys(guest.goats).length) {
    S.goats = { ...guest.goats, ...(S.goats || {}) }
    try { localStorage.setItem(keyFor(null), JSON.stringify({ ...guest, goats: {}, goatsMovedTo: id })) } catch {}
  }
  if (id && guest && !S.mergedGuestStats && !guest.statsMovedTo && (guest.stats?.seasons || guest.stats?.btGames || guest.stats?.spins)) {
    mergeStats(S.stats, guest.stats)
    S.stats = fixStats(S.stats)
    try { localStorage.setItem(keyFor(null), JSON.stringify({ ...guest, stats: { ...BLANK_STATS }, statsMovedTo: id })) } catch {}
  }
  if (id) S.mergedGuestStats = true
  rollDay()
  markOpen()
  if (!S.seenLevel) S.seenLevel = levelInfo(totalXp()).level
  applySpot()
  emit(true)                 // achievements already earned unlock quietly (rewards wait in the list)
  syncName(id)
  const synced = sync()
  // coins bought on the website land after the wallet is pulled (so a newer remote wallet can't overwrite them)
  const pulled = pullWallet(id)
  pulled.then(() => { claimCoinPurchases(); payPlayersOfDay(); payWeeklyCup(); checkTourneyAvatar(); checkXmasBundle(); loadPassOwners(id); syncRating(id) })
  // an invite link this new account came in on, and a friend's reward waiting on a first season (lib/referral.js)
  if (id) pulled.then(() => import('./referral').then(m => m.onSignedIn(u))).catch(() => {})
  Promise.allSettled([synced, pulled]).then(() => settle())
  if (IS_APP) import('./iap').then(m => m.iapUser(id)).catch(() => {})
  readyFns.splice(0).forEach(fn => setTimeout(fn, 0))
}

let started = false
export function initProgress() {
  if (started) return
  started = true
  applySpot()
  watchCoinReturn()
  watchPassReturn()
  window.addEventListener('bap:season', onSeason)
  window.addEventListener('bap:spin', onSpin)
  window.addEventListener('bap:xp', onXp)
  window.addEventListener('bap:blacktop', onBlacktop)
  window.addEventListener('bap:h2h', onH2H)
  window.addEventListener('bap:compete', onCompete)
  window.addEventListener('bap:dc', e => { const n = e.detail?.streak ?? 0; if (n > S.stats.dcBest) { S.stats.dcBest = n; emit() } })
  window.addEventListener('bap:pro', () => emit(true))
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !loaded) return
    if (rollDay()) emit()
    markOpen()
    payPlayersOfDay()
    payWeeklyCup()
    sync()
    // back on this tab or app: what the account did elsewhere comes in first
    if (uid) pullWallet(uid)
  })
  if (!supabase) { switchUser(null); return }
  // The session is read from storage, so this settles before anyone can play
  supabase.auth.getSession().then(({ data }) => switchUser(data.session?.user ?? null), () => switchUser(null))
  supabase.auth.onAuthStateChange((_e, session) => switchUser(session?.user ?? null))
}

// ═════════════════════════════════════════════════════════════════════════════
// Coins, the shop and cosmetics
// ═════════════════════════════════════════════════════════════════════════════
// Balance: a typical season pays ~25–35, a title run ~100. A day of play is
// ~300 coins (20 minutes) to ~600 (an hour), more with the videos. Prices
// (lib/cosmetics.js) climb gently and overlap across rarities: commons in a day
// or two, rares within a week, epics in one to two weeks, legendaries (~5,500–
// 13,000) in two to four.
// (baseball's 162 games: 0.1 a win, so a 100-win season pays about what a 17-0 football one does)
// every mode's pay, 5% up (owner 11-30); the daily drop, missions and the shop's free coins aren't play and stay
export const PLAY_PAY = 1.05
export const COINS = { season: 10, winNfl: 1, winNba: 0.25, winSoccer: 0.45, winUcl: 2, winBaseball: 0.1, playoffs: 10, ring: 40, award: 25, daily: 20, free: 25, freePro: 50 }
export function seasonCoins(d) {
  if (d.sandbox) return 0
  let c = COINS.season + Math.round((d.wins ?? 0) * (d.sport === 'bucket' ? COINS.winNba : d.sport === 'soccer' ? (d.mode === 'career' || d.mode === 'all-time' ? COINS.winSoccer : COINS.winUcl) : d.sport === 'baseball' ? COINS.winBaseball : COINS.winNfl))
  if (d.playoffs) c += COINS.playoffs
  if (d.champion) c += COINS.ring
  if (d.award) c += COINS.award
  if (d.daily) c += COINS.daily
  return Math.round(c * PLAY_PAY)
}
// Website: coins and cards need an account (the app keeps a guest's on the phone)
// Coins (and XP) are for accounts only; a guest earns neither, anywhere
export const walletOpen = () => !!uid
// the card binder: a guest's is kept on the device (app and website alike) and merged in at sign-in
export const cardsOpen = () => true
function earn(n, label, quiet = false) {
  n = Math.round(n || 0)
  if (n <= 0 || !walletOpen()) return
  S.coins += n
  S.coinsEarned += n
  S.walletAt = Date.now()
  if (!quiet) toast({ kind: 'coins', title: `+${n} COINS`, sub: label || '' })
  window.dispatchEvent(new CustomEvent('bap:coins', { detail: { n, quiet } }))
}

export const isPro = () => { try { return localStorage.getItem('bap_subscribed') === '1' } catch { return false } }
// BAP Pro includes the Pro Vault: its looks are yours while Pro is on (bought ones stay yours)
export const owns = id => { const i = itemById(id); return !!i && (i.free || (i.pro && isPro()) || !!S.owned[id] || (OWNED_AS[id] ?? []).some(a => !!S.owned[a])) }
// What's worn: a look the account doesn't own (a Pro Vault look after Pro ends) shows the default
const wearing = () => Object.fromEntries(Object.entries(S.equip || {}).map(([slot, id]) => [slot, id && !owns(id) ? (DEFAULTS[slot] ?? null) : id]))

// Today's deals: three items, 30% off, the same for everyone
export function dealsFor(key = dayKey()) {
  const r = seeded(`deals-${key}`)
  const pool = ITEMS.filter(i => forSale(i) && !i.pro && !i.unlock && i.rarity >= 1)
  const picks = []
  while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0])
  return picks.map(i => ({ id: i.id, price: Math.max(10, Math.round((i.price * 0.7) / 10) * 10) }))
}
export function priceOf(id) {
  const i = itemById(id)
  if (!i) return 0
  return dealsFor().find(d => d.id === id)?.price ?? i.price
}
// Why an item can't be bought right now (null = it can)
export function lockReason(id) {
  const i = itemById(id)
  if (!i) return 'Not found'
  if (owns(id)) return null
  if (i.ach) return `Achievement: ${achById(i.ach)?.title ?? 'reward'}`
  if (i.streak) return `Login streak: ${i.streak} days in a row`
  if (i.cup) return 'Weekly Cup: finish a week in the top 10'
  if (i.tourney) return 'Win the daily Trait Auction tournament'
  if (i.pass) return `Builder Pass ${seasonById(i.pass.season)?.name ?? 'Season'}, tier ${i.pass.tier}`
  if (i.pro && !isPro()) return 'BAP Pro members only'
  if (i.bundle) return 'Christmas Bundle Exclusive'
  if (i.vault) return 'Not available right now'
  return null
}
export function buy(id) {
  if (!walletOpen()) return { ok: false, reason: 'Sign in to use coins' }
  const i = itemById(id)
  if (!i || !forSale(i)) return { ok: false, reason: 'Not for sale' }
  if (owns(id)) return { ok: false, reason: 'Owned' }
  const lock = lockReason(id)
  if (lock) return { ok: false, reason: lock }
  const price = priceOf(id)
  if (S.coins < price) return { ok: false, reason: `Need ${(price - S.coins).toLocaleString()} more coins`, short: price - S.coins }
  S.coins -= price
  S.owned[id] = Date.now()
  S.stats.purchases++
  ev('shop_buy', { id, price, slot: i.slot })
  S.walletAt = Date.now()
  emit()
  window.dispatchEvent(new CustomEvent('bap:purchase', { detail: { id } }))
  return { ok: true, price }
}
export function equip(slot, id) {
  if (id && (!owns(id) || itemById(id)?.slot !== slot)) return false
  S.equip = { ...S.equip, [slot]: id ?? DEFAULTS[slot] ?? null }
  S.walletAt = Date.now()
  emit()
  window.dispatchEvent(new CustomEvent('bap:cosmetics', { detail: myCosmetics() }))
  return true
}
// What other players see (chat, lobbies): the look, not the sounds
// Everything other players see of you: the look and the victory (live rooms send it; accounts.cos keeps it)
export const myCosmetics = () => { const w = wearing(); return ({ avatar: w.avatar ?? null, nameColor: w.nameColor ?? null, nameFx: w.nameFx ?? null, plate: w.plate ?? null, winFx: w.winFx || DEFAULTS.winFx, winSound: w.winSound || DEFAULTS.winSound, entrance: w.entrance ?? null }) }
export const myVictory = () => { const w = wearing(); return ({ fx: w.winFx || DEFAULTS.winFx, sound: w.winSound || DEFAULTS.winSound }) }

// Join the Discord: one-time coins once the account has Discord linked
// (linking it also joins the server — lib/discord.js finishDiscordSignIn)
export const DISCORD_COINS = 500
export const hasDiscord = u => !!(u?.identities?.some(i => i.provider === 'discord') || u?.app_metadata?.providers?.includes('discord') || u?.app_metadata?.provider === 'discord')
export function claimDiscordCoins() {
  if (!uid || S.discordPaid || !hasDiscord(user)) return 0
  S.discordPaid = true
  earn(DISCORD_COINS, 'Joined the Discord', true)
  emit()
  return DISCORD_COINS
}

// ── Bought coins ─────────────────────────────────────────────────────────────
// App: the store confirms the purchase and the coins go straight in (lib/iap.js).
export function grantCoins(n, label = 'Coins purchased') {
  if (!n) return
  earn(n, label)
  emit()
}
// Website: Stripe's webhook records the purchase (coin_purchases); the game
// collects it once through claim_coin_purchases(), which marks it collected in
// the same step so it can never be collected twice (supabase/coin_purchases.sql).
let claiming = false
export async function claimCoinPurchases() {
  if (!supabase || !uid || claiming) return 0
  claiming = true
  try {
    const { data, error } = await supabase.rpc('claim_coin_purchases')
    const n = !error && typeof data === 'number' ? data : 0
    if (n > 0) {
      // what just came in: invite rewards (lib/referral.js) come this way too, and say so
      let invite = false, prize = false, btweek = false, xmas = false
      try {
        const r = await supabase.from('coin_purchases').select('source, pack').gte('claimed_at', new Date(Date.now() - 120000).toISOString()).limit(20)
        // (the Christmas Bundle Exclusive: its two looks come with its coins, lib/xmasBundle.js)
        xmas = !r.error && !!r.data?.some(x => x.pack === XMAS_PACK)
        invite = !r.error && !!r.data?.length && r.data.every(x => x.source === 'referral')
        // (the daily tournament's prize comes this way too: live/src/tourney.js)
        prize = !r.error && !!r.data?.length && r.data.every(x => x.source === 'tourney')
        // (and the Blacktop weekly board's top 3: live/src/btweek.js, supabase/blacktop_weekly.sql)
        btweek = !r.error && !!r.data?.length && r.data.every(x => x.source === 'btweek')
      } catch {}
      if (prize && !S.owned[TOURNEY_ITEM]) S.owned[TOURNEY_ITEM] = Date.now()   // (the champion's name effect comes with the prize)
      if (xmas) { ownXmas(); window.dispatchEvent(new CustomEvent('bap:xmasbundle')) }
      grantCoins(n, invite ? 'Invite reward' : prize ? 'Tournament champion, with the Crowned name effect' : btweek ? 'Top 3 in Blacktop this week' : xmas ? 'Christmas Bundle Exclusive: Holiday Goat and Christmas Night unlocked' : 'Coins purchased')
      if (!invite && !prize && !btweek) window.dispatchEvent(new CustomEvent('bap:coinpack', { detail: { n } }))
    }
    return n
  } catch { return 0 } finally { claiming = false }
}
// Back from Stripe (?coins=1): the webhook can land a moment after us, so ask a few times
export function watchCoinReturn() {
  try {
    const u = new URL(window.location.href)
    if (!u.searchParams.has('coins')) return
    u.searchParams.delete('coins')
    window.history.replaceState({}, '', u.pathname + (u.search ? u.search : '') + u.hash)
  } catch { return }
  let tries = 0
  const tick = async () => { if ((await claimCoinPurchases()) > 0 || ++tries >= 10) return; setTimeout(tick, 3000) }
  setTimeout(tick, 1500)
}

// Watch a short ad: 50 coins, up to 3 times a day (owner 11-29: the videos are short; it was 100)
export const AD_COINS = 50, AD_MAX = 3
export const adsLeft = () => (S.adDay === dayKey() ? Math.max(0, AD_MAX - (S.adN || 0)) : AD_MAX)
export function claimAdCoins() {
  if (!walletOpen() || adsLeft() <= 0) return 0
  if (S.adDay !== dayKey()) { S.adDay = dayKey(); S.adN = 0 }
  S.adN++
  earn(AD_COINS, 'Thanks for watching')
  emit()
  return AD_COINS
}


export function claimFreeCoins() {
  if (S.shopFree === dayKey() || !walletOpen()) return 0
  S.shopFree = dayKey()
  const n = isPro() ? COINS.freePro : COINS.free
  earn(n, 'Daily drop', true)
  emit()
  return n
}

// ═════════════════════════════════════════════════════════════════════════════
// The Builder Pass (lib/pass.js)
// ═════════════════════════════════════════════════════════════════════════════
// A player's place in the season is the XP earned since it started: the account's XP
// total when it first saw the season is kept (pass[id].base; the lowest any device saw),
// set only once the account's wallet and its season rebuild are in, so XP earned before
// the season never counts. Once the season ends its XP is frozen (final).
// Who bought the premium track comes from pass_owners (the Stripe webhook writes it, or
// supabase/pass_coins.sql for a pass bought with coins: buyPassCoins below).
let passOwn = new Set()
const passOwnKey = id => `bap_pass_${id}`
const cachedPassOwn = id => { try { return id ? JSON.parse(localStorage.getItem(passOwnKey(id)) || '[]') : [] } catch { return [] } }
const passOf = s => ((S.pass ||= {})[s.id] ||= { base: null, f: {}, p: {} })
function passXp(s) {
  const ps = S.pass?.[s.id]
  if (!uid || ps?.base == null) return 0
  return Math.max(0, ps.final ?? (totalXp() - ps.base))
}
// Mark where this season starts (and ends) for the account; runs on every change
function startPass() {
  const day = dayKey(), s = passSeason(day)
  if (!uid || !s || pulledFor !== uid || !S.sync) return
  const ps = S.pass?.[s.id]
  if (ps?.base == null) { if (!seasonOver(s, day)) passOf(s).base = totalXp(); return }
  if (ps.final == null && seasonOver(s, day)) ps.final = Math.max(0, totalXp() - ps.base)
}
export const ownsPass = sid => passOwn.has(sid)
export function passInfo() {
  const day = dayKey(), s = passSeason(day)
  if (!s) return null
  const ps = S.pass?.[s.id] ?? {}
  const xp = passXp(s), tier = tierAt(xp), owned = passOwn.has(s.id)
  const waiting = (tr, key) => Object.keys(s[key]).filter(t => +t <= tier && !ps[tr]?.[t]).length
  return {
    season: s, xp, tier, into: xp - xpForTier(tier), owned, over: seasonOver(s, day), started: ps.base != null,
    claimed: { f: ps.f || {}, p: ps.p || {} }, ready: !uid || ps.base == null ? 0 : waiting('f', 'free') + (owned ? waiting('p', 'premium') : 0),
  }
}
// ── Boosts: consumables from the pass and the shop. Each device counts what it got
// and used (inv[device]), added up across the account (two devices can't erase each other's)
// Priced against what a game pays (about 30 coins for a 10-win season) and what each one does:
// a boost that lasts a few games costs a few seasons of coins, not a dozen
export const BOOSTS = {
  xp:   { name: '2x XP', short: '2x XP', desc: '1 hour of double XP from every game. The clock starts when you use it.', unit: 'xp', price: 100, per: 1 },
  rush: { name: 'Coin Rush', short: 'Coin Rush', desc: '3 hours of double coins from every game. The clock starts when you use it.', unit: 'rush', per: 1, passOnly: true },
  hot:  { name: 'Hot Hand', short: 'Hot Hand', desc: 'Career: +2 to every grade for your next 3 games (6 in basketball). Use it from the season screen.', unit: 'use', price: 75, per: 1 },
  heal: { name: 'Quick Heal', short: 'Quick Heal', desc: 'Career: an injury keeps you out half as long. Offered when you get hurt.', unit: 'use', price: 50, per: 1 },
}
const invSum = (k, f) => Object.values(S.inv || {}).reduce((a, d) => a + (+d?.[f]?.[k] || 0), 0)
export const boostLeft = k => (uid ? Math.max(0, invSum(k, 'got') - invSum(k, 'used')) : 0)
function invAdd(k, f, n) {
  const me = ((S.inv ||= {})[DEV] ||= { got: {}, used: {} })
  me[f] = { ...(me[f] || {}), [k]: (+me[f]?.[k] || 0) + n }
}
// Spend one (Career's Hot Hand / Quick Heal); false if there's none
export function spendBoost(k) {
  if (!BOOSTS[k] || boostLeft(k) <= 0) return false
  invAdd(k, 'used', 1)
  S.walletAt = Date.now()
  emit()
  return true
}
// Timed boosts, started by hand (they stack): Coin Rush is 3 hours of double coins from
// games, 2x XP an hour of double XP from games. When one ends is kept on the account.
export const TIMED = { rush: { ms: 3 * 3600 * 1000, key: 'rushUntil' }, xp: { ms: 3600 * 1000, key: 'xpUntil' } }
export const RUSH_MS = TIMED.rush.ms
export const boostLeftMs = k => Math.max(0, (S[TIMED[k]?.key] || 0) - Date.now())
export const rushLeftMs = () => boostLeftMs('rush')
const rushOn = () => rushLeftMs() > 0
const xpOn = () => boostLeftMs('xp') > 0
// coins from games: Coin Rush doubles them, BAP Pro adds half again (they stack)
const rushed = n => (n && walletOpen() ? Math.round(n * (rushOn() ? 2 : 1) * (isPro() ? 1.5 : 1)) : n)
const xped = n => (n && uid && xpOn() ? n * 2 : n)
export function startBoost(k) {
  const t = TIMED[k]
  if (!t || !walletOpen() || boostLeft(k) <= 0) return false
  invAdd(k, 'used', 1)
  S[t.key] = Math.max(Date.now(), S[t.key] || 0) + t.ms
  ev('boost_use', { kind: k })
  S.walletAt = Date.now()
  emit()
  return true
}
export const startRush = () => startBoost('rush')
export function buyBoost(k) {
  const b = BOOSTS[k]
  if (!walletOpen()) return { ok: false, reason: 'Sign in to buy boosts' }
  if (!b || b.passOnly || !b.price) return { ok: false, reason: 'Not for sale' }
  if (S.coins < b.price) return { ok: false, reason: `Need ${(b.price - S.coins).toLocaleString()} more coins`, short: b.price - S.coins }
  S.coins -= b.price
  invAdd(k, 'got', b.per)
  ev('boost_buy', { kind: k, price: b.price })
  S.walletAt = Date.now()
  emit()
  return { ok: true }
}
// An item already owned (bought before it moved to the pass) pays coins instead
const DUP_COINS = [150, 400, 800, 1500]
// Claim one reward: track 'f' (free) or 'p' (premium), and the tier. Returns what it paid, or null
export function claimPass(track, tier) {
  const s = passSeason(dayKey())
  if (!uid || !s || (track !== 'f' && track !== 'p')) return null
  const r = (track === 'p' ? s.premium : s.free)[tier]
  const ps = passOf(s)
  if (!r || ps.base == null || ps[track]?.[tier] || tierAt(passXp(s)) < tier) return null
  if (track === 'p' && !passOwn.has(s.id)) return null
  ps[track] = { ...(ps[track] || {}), [tier]: Date.now() }
  ev('pass_claim', { season: s.id, track, tier, premium: track === 'p' })
  let got
  if (r.coins) { earn(r.coins, 'Builder Pass', true); got = { coins: r.coins } }
  else if (r.freeze) {
    const st = S.streak
    if ((st.freezes ?? 0) < FREEZE_MAX) { st.freezes = (st.freezes ?? 0) + 1; got = { freeze: 1 } }
    else { earn(FREEZE_PRICE, 'Builder Pass', true); got = { coins: FREEZE_PRICE, full: true } }
  }
  else if (r.boost) { invAdd('xp', 'got', r.boost); got = { boost: r.boost } }
  else if (r.rush) { invAdd('rush', 'got', r.rush); got = { rush: r.rush } }
  else if (r.hot) { invAdd('hot', 'got', r.hot); got = { hot: r.hot } }
  else if (r.heal) { invAdd('heal', 'got', r.heal); got = { heal: r.heal } }
  else if (r.item) {
    if (S.owned[r.item]) { const n = DUP_COINS[itemById(r.item)?.rarity ?? 0]; earn(n, 'Builder Pass', true); got = { item: r.item, dup: n } }
    else { S.owned[r.item] = Date.now(); got = { item: r.item } }
  }
  S.walletAt = Date.now()
  emit()
  return got
}
// Who bought which season's pass (pass_owners: a player can read their own rows)
async function loadPassOwners(id = uid) {
  if (!supabase || !id) return false
  try {
    const { data, error } = await supabase.from('pass_owners').select('season').eq('user_id', id)
    if (error || uid !== id) return false
    const had = passOwn.size
    passOwn = new Set((data ?? []).map(r => r.season))
    try { localStorage.setItem(passOwnKey(id), JSON.stringify([...passOwn])) } catch {}
    emit(true)
    return passOwn.size > had
  } catch { return false }
}
export const refreshPass = () => loadPassOwners(uid)
// The premium track for PASS_COINS coins. The server does the whole purchase in one step
// (supabase/pass_coins.sql: checks the account's coins, takes them, writes pass_owners), so
// nothing here changes until it says yes. Resolves { ok: true } or { ok: false, reason }:
// 'signin' | 'short' (coins: what the account holds) | 'closed' | 'price' | 'offline' | 'unavailable'
const waitPush = async () => { for (let i = 0; pushing && i < 100; i++) await new Promise(r => setTimeout(r, 100)) }
export async function buyPassCoins() {
  const id = uid, day = dayKey(), s = passSeason(day)
  if (!id) return { ok: false, reason: 'signin' }
  if (!supabase || !s || seasonOver(s, day)) return { ok: false, reason: 'closed' }
  if (passOwn.has(s.id)) return { ok: true }
  if (S.coins < PASS_COINS) return { ok: false, reason: 'short', coins: S.coins }
  // what this device earned since its last save goes up first: the server counts the account's coins
  await waitPush()
  clearTimeout(pushTimer); pushTimer = null; lastPush = Date.now()
  await runPush(id)
  await waitPush()
  if (pushing || uid !== id) return { ok: false, reason: 'offline' }
  // no wallet save runs while this is out: one answering after it would record coins from before the purchase
  pushing = true
  try {
    let data = null, error = null
    try { ({ data, error } = await supabase.rpc('buy_pass_with_coins', { p_season: s.id, p_price: PASS_COINS })) } catch (e) { error = e }
    if (uid !== id) return { ok: false, reason: 'offline' }
    if (data?.ok === true && typeof data.coins === 'number') {
      S.coins = afterServerSpend(S.coins, S.coinsSynced, S.coinPush, { rev: data.prev ?? null, coins: data.coins + PASS_COINS }, data.coins)
      S.coinPush = null
      S.coinsSynced = data.coins
      passOwn = new Set([...passOwn, s.id])
      try { localStorage.setItem(passOwnKey(id), JSON.stringify([...passOwn])) } catch {}
      ev('purchase', { kind: 'pass', season: s.id, with: 'coins', price: PASS_COINS })
      emit()
      return { ok: true }
    }
    if (data?.reason === 'owned') { await loadPassOwners(id); return { ok: true } }
    if (data?.reason === 'short') { await pullWallet(id); return { ok: false, reason: 'short', coins: typeof data.coins === 'number' ? data.coins : S.coins } }
    if (data?.reason === 'closed' || data?.reason === 'price' || data?.reason === 'signin') return { ok: false, reason: data.reason }
    // the function isn't in the database yet (PostgREST: no such function)
    if (error?.code === 'PGRST202' || error?.code === '42883') return { ok: false, reason: 'unavailable' }
    // no answer: it may still have gone through. If the pass is there now, the wallet is read again
    // (the purchase gave it a new rev, so the merge takes the charge once)
    await loadPassOwners(id)
    if (uid === id && passOwn.has(s.id)) {
      await pullWallet(id)
      ev('purchase', { kind: 'pass', season: s.id, with: 'coins', price: PASS_COINS })
      return { ok: true }
    }
    return { ok: false, reason: error?.code ? 'unavailable' : 'offline' }
  } finally {
    pushing = false
    if (pushAgain) { pushAgain = false; schedulePush() }
  }
}
// Back from Stripe (?pass=1): the webhook can land a moment after us, so ask a few times
export function watchPassReturn() {
  try {
    const u = new URL(window.location.href)
    if (!u.searchParams.has('pass')) return
    u.searchParams.delete('pass')
    window.history.replaceState({}, '', u.pathname + (u.search ? u.search : '') + u.hash)
  } catch { return }
  let tries = 0
  const tick = async () => {
    const s = passSeason(dayKey())
    if (uid && ((await loadPassOwners(uid)) || (s && passOwn.has(s.id)))) { ev('purchase', { kind: 'pass', season: s?.id }); window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'pass' })); return }
    if (++tries < 10) setTimeout(tick, 3000)
  }
  setTimeout(tick, 1500)
}

// ═════════════════════════════════════════════════════════════════════════════
// Achievements
// ═════════════════════════════════════════════════════════════════════════════
export function achStats() {
  const st = S.stats
  const pos = st.positions || {}
  const L = Math.max(levelInfo(totalXp()).level, ...Object.values(S.pass || {}).map(ps => (ps?.final != null ? tierAt(ps.final) : 0)))
  return {
    ...st,
    seasons: Math.max(st.seasons, careerSeasons()), rings: Math.max(st.rings, careerRings()),
    positions: ['qb', 'rb', 'wr', 'te', 'db', 'dl'].filter(p => pos[p]).length,
    twoSport: st.nflSeasons > 0 && st.bucketSeasons > 0 ? 1 : 0,
    threeSport: st.nflSeasons > 0 && st.bucketSeasons > 0 && (st.soccerSeasons ?? 0) > 0 ? 1 : 0,
    soccerBoots: st.soccerBoots ?? 0, soccerBallons: st.soccerBallons ?? 0, worldCups: st.worldCups ?? 0, soccerSeasons: st.soccerSeasons ?? 0,
    // baseball's (recordSeason above)
    baseballSeasons: st.baseballSeasons ?? 0, worldSeries: st.worldSeries ?? 0, baseballMvps: st.baseballMvps ?? 0, cyYoungs: st.cyYoungs ?? 0,
    silverSluggers: st.silverSluggers ?? 0, goldGloves: st.goldGloves ?? 0, tripleCrowns: st.tripleCrowns ?? 0, bestHr: st.bestHr ?? 0, bestK: st.bestK ?? 0,
    twoWay: st.bbPos?.bat && st.bbPos?.pit ? 1 : 0,
    fourSport: st.nflSeasons > 0 && st.bucketSeasons > 0 && (st.soccerSeasons ?? 0) > 0 && (st.baseballSeasons ?? 0) > 0 ? 1 : 0,
    cards: Object.keys(S.cards).length, streak: S.streak.best ?? 0, level: L,
    cpPlayed: st.compete?.played ?? 0, cpWins: st.compete?.wins ?? 0, cpPodiums: st.compete?.podiums ?? 0, cpStreak: st.compete?.bestStreak ?? 0, cpBeaten: st.compete?.beaten ?? 0,
    // Blacktop is 3v3, 2v2 or 1v1, and each keeps its own record (stats.bt, bt2, bt1); its goals count all three, as the
    // trophy case does. 2026-11-19: they read the 3v3 record alone, so wins at 2v2 or 1v1 never earned Blacktop Debut.
    // (only ever up from before, so nothing already earned changes)
    btWinsAll: (st.btWins ?? 0) + (st.bt2?.wins ?? 0) + (st.bt1?.wins ?? 0) + (st.btk?.wins ?? 0), btMvpAll: (st.btMvp ?? 0) + (st.bt2?.mvp ?? 0) + (st.bt1?.mvp ?? 0),
    btStreak: Math.max(st.bt?.bestStreak ?? 0, st.bt2?.bestStreak ?? 0, st.bt1?.bestStreak ?? 0, st.btk?.bestStreak ?? 0), btPts: (st.bt?.pts ?? 0) + (st.bt2?.pts ?? 0) + (st.bt1?.pts ?? 0) + (st.btk?.pts ?? 0),
    // (a Blacktop 1v1 is booked under bt1, never as an h2h: both count for the 1v1 goals)
    h2hWins: (st.h2h?.wins ?? 0) + (st.bt1?.wins ?? 0), h2hStreak: Math.max(st.h2h?.bestStreak ?? 0, st.bt1?.bestStreak ?? 0),
    onlineBest: st.online?.best ?? 0, onlinePlayed: st.online?.played ?? 0,
    owned: Object.keys(S.owned).length,
    fullFit: S.equip.plate && S.equip.nameColor && S.equip.nameFx ? 1 : 0,
    coinsEarned: S.coinsEarned,
  }
}
function checkAch(quiet) {
  const st = achStats()
  for (const a of ACHIEVEMENTS) {
    if (S.ach[a.id] || (st[a.metric] ?? 0) < a.goal) continue
    S.ach[a.id] = Date.now()
    S.walletAt = Date.now()
    if (!quiet && uid) {   // a guest can't claim it, so there's nothing to announce
      toast({ kind: 'ach', title: 'ACHIEVEMENT UNLOCKED', sub: a.title, ms: 3200 })
      window.dispatchEvent(new CustomEvent('bap:achievement', { detail: { id: a.id } }))
    }
  }
}
export function claimAch(id) {
  const a = achById(id)
  if (!a || !S.ach[id] || S.achClaimed[id]) return null
  S.achClaimed[id] = Date.now()
  S.bonusXp += a.xp
  earn(a.coins, null, true)
  if (a.item) S.owned[a.item] = Date.now()
  S.walletAt = Date.now()
  emit()
  return { xp: a.xp, coins: a.coins, item: a.item }
}

// ═════════════════════════════════════════════════════════════════════════════
// The wallet follows the account (accounts.app_profile, see supabase/app_shop.sql).
// Last change wins; items and achievements are merged, never lost.
// ═════════════════════════════════════════════════════════════════════════════
// potdPaid, dc, day and sets ride along so clearing the device (or a second one) can't pay a reward twice
const WALLET_KEYS = ['coins', 'coinsEarned', 'owned', 'equip', 'ach', 'achClaimed', 'stats', 'shopFree', 'levelPaid', 'discordPaid', 'feedbackPaid', 'retired', 'potdPaid', 'dc', 'day', 'sets', 'salInf', 'streak', 'unlocks', 'cards', 'pass', 'inv', 'cupPaid', 'cupWon', 'rushUntil', 'xpUntil', 'goats']
// A save reads and rewrites the whole wallet, so at most one every 30 seconds: changes in
// between ride along with the next one (it saves what's current when it runs). Every change
// 2.5 s later, for every player, wore the database out at launch. Leaving (tab hidden or
// closed) saves straight away, so nothing waits on a device that's gone.
const PUSH_GAP = 30000
let pushTimer = null, pushFor = null, pushing = false, pushAgain = false, lastPush = 0
function schedulePush() {
  if (!supabase || !uid) return
  if (pushTimer && pushFor === uid) return   // one's already on the way: it takes this change too
  clearTimeout(pushTimer)                    // (one queued for another account is dropped)
  const id = pushFor = uid
  pushTimer = setTimeout(() => { pushTimer = null; lastPush = Date.now(); runPush(id) }, Math.max(2500, PUSH_GAP - (Date.now() - lastPush)))
}
function flushPush() {
  if (!pushTimer || !uid) return
  clearTimeout(pushTimer); pushTimer = null; lastPush = Date.now(); runPush(uid)
}
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushPush() })
  window.addEventListener('pagehide', flushPush)
}
// This device's id: XP and today's tally are kept per device and added up across the account
const DEV = (() => { try { let d = localStorage.getItem('bap_dev_id'); if (!d) { d = (crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)); localStorage.setItem('bap_dev_id', d) } return d } catch { return 'dev' } })()
function walletOut() {
  const app_profile = Object.fromEntries(WALLET_KEYS.map(k => [k, S[k]]))
  app_profile.at = S.walletAt
  app_profile.bonus = { ...(S.bonusOther || {}), [DEV]: S.bonusXp }
  const tday = Object.fromEntries(Object.entries(S.todayOther || {}).filter(([, v]) => v?.d === dayKey()))
  if (S.today?.d === dayKey()) tday[DEV] = S.today
  app_profile.todayBy = tday
  return app_profile
}
// Pull, merge, push: the account's wallet as it is now, plus what changed here
async function runPush(id) {
  if (pushing) { pushAgain = true; return }
  pushing = true
  try {
    // a save only lands if nobody saved since we read (rev): otherwise read, merge and try again,
    // so two devices saving at the same moment can't erase each other's coins
    for (let tries = 0; tries < 4 && uid === id; tries++) {
      const { data, error } = await supabase.from('accounts').select('app_profile').eq('id', id).maybeSingle()
      if (error || uid !== id) return
      const w = data?.app_profile
      if (w) mergeRemote(w)
      const app_profile = { ...walletOut(), rev: `${DEV.slice(0, 8)}-${Date.now().toString(36)}-${tries}` }
      // on the device before it goes out: if the answer never comes back, the next sync can still tell
      S.coinPush = pendingOf(app_profile.rev, w?.rev, app_profile.coins)
      try { localStorage.setItem(keyFor(id), JSON.stringify(S)) } catch {}
      let q = supabase.from('accounts').update({ app_profile }).eq('id', id)
      if (w?.rev) q = q.eq('app_profile->>rev', w.rev)
      const { data: saved, error: wErr } = await q.select('id, saved:app_profile->coins')
      if (wErr) break   // (it may still have landed: coinPush stays for the next sync to settle)
      S.coinPush = null  // answered: it landed, or someone saved first and we go round again
      if (saved?.length) {
        // what the account really holds: the server caps a save's gain, and what it cut goes out again next time
        const held = saved[0].saved
        S.coinsSynced = typeof held === 'number' ? held : app_profile.coins
        break
      }
    }
    settleLocal()
    pushCos(id)
  } catch {} finally {
    pushing = false
    if (pushAgain) { pushAgain = false; schedulePush() }
  }
}
// Store and show the merged wallet without starting another push
function settleLocal() {
  try { localStorage.setItem(keyFor(uid), JSON.stringify(S)) } catch {}
  snap = makeSnap()
  listeners.forEach(fn => fn())
  window.dispatchEvent(new CustomEvent('bap:progress'))
}
// The public copy of my look (leaderboards, results: supabase/public_cosmetics.sql).
// Its own write, so a database without the column never blocks the wallet.
let cosSent = ''
// The public profile (accounts.cos): the looks everyone sees, plus the level and
// online rating a friend's profile shows
function pushCos(id = uid) {
  if (!supabase || !id) return
  const o = S.stats?.online
  // today's tally and the day before (yesterday's board pays out the morning after: payPlayersOfDay)
  // today's tally: this device's plus the account's other devices' (Players of the Day)
  const others = Object.values(S.todayOther || {}).filter(v => v?.d === S.today?.d)
  const today = S.today ? { ...S.today, xp: S.today.xp + others.reduce((a, v) => a + (v.xp || 0), 0), g: S.today.g + others.reduce((a, v) => a + (v.g || 0), 0) } : null
  const cos = { ...myCosmetics(), level: levelInfo(totalXp()).level, rating: o?.played ? o.rating : null, today, yday: S.prevDay ?? null, goats: goatCount(S) }, key = id + JSON.stringify(cos)
  if (key === cosSent) return
  cosSent = key
  supabase.from('accounts').update({ cos }).eq('id', id).then(({ error }) => { if (error) cosSent = '' }, () => { cosSent = '' })
}
// The account row carries the name the game shows, and has to exist for the wallet
// to save: a Discord sign-in never wrote either (its name lives in the Discord
// profile). Once a session, the row is made if missing and the name brought up to date;
// lists that read accounts.username (Players of the Day, friend search) then find it.
// The name comes from the server's copy of the user, not this device's saved session: a name changed on another
// device (Profile, Change Username) would otherwise be written back over the new one. A stale session is refreshed
// so the screens show the new name too.
let namedFor = null
async function syncName(id) {
  if (!supabase || !id || namedFor === id || !getUsername(user)) return
  namedFor = id
  let name = getUsername(user)
  try {
    const { data } = await supabase.auth.getUser()
    const fresh = data?.user?.id === id ? getUsername(data.user) : null
    if (fresh && fresh !== name) { name = fresh; supabase.auth.refreshSession().catch(() => {}) }
  } catch {}
  if (uid !== id) { namedFor = null; return }
  supabase.from('accounts').upsert({ id, username: name }, { onConflict: 'id' }).then(({ error }) => { if (error) namedFor = null }, () => { namedFor = null })
}
// the same day on both sides: merge it; otherwise the later day wins
const mergeDay = (a, b, both) => (!b ? a : !a ? b : a.key === b.key ? both(a, b) : (String(a.key) > String(b.key) ? a : b))
let pulledFor = null
// The account's wallet merged into this device's: items, achievements and counters are
// combined (never lost), coins move by what changed on each side since the last sync,
// XP and today's tally add up per device, the login streak follows the latest day
function mergeRemote(w) {
  if (!w || typeof w !== 'object') return
  const newer = (w.at ?? 0) > (S.walletAt ?? 0)
  // this device's first merge with the account: its own copy can look newer only because
  // something was stamped here before the account's wallet arrived (achievements unlocked
  // from the season rebuild): the account's coins and look still win, never a blank device's
  const first = S.coinsSynced == null
  S.owned = { ...(w.owned || {}), ...S.owned }
  S.retired = { ...(w.retired || {}), ...(S.retired || {}) }
  S.ach = { ...(w.ach || {}), ...S.ach }
  S.achClaimed = { ...(w.achClaimed || {}), ...S.achClaimed }
  const st = { ...S.stats }
  for (const [k, v] of Object.entries(w.stats || {})) {
    if (k === 'positions') st.positions = { ...(v || {}), ...(st.positions || {}) }
    else if (ONLINE_KEYS.includes(k) && v) {
      // counters: the larger; the live streak, the rating and the recent form: the newer side
      const mine = { ...BLANK_STATS[k], ...(st[k] || {}) }
      st[k] = Object.fromEntries(Object.keys(BLANK_STATS[k]).map(f => {
        const a = mine[f], b = v[f]
        if (Array.isArray(BLANK_STATS[k][f])) return [f, newer ? (b ?? a) : (a ?? b)]
        if (f === 'streak' || f === 'rating') return [f, newer ? (b ?? a) : (a ?? b)]
        return [f, Math.max(a ?? 0, b ?? 0)]
      }))
    }
    else if (typeof v === 'number') st[k] = Math.max(st[k] ?? 0, v)
  }
  S.stats = fixStats(st)
  S.coinsEarned = Math.max(S.coinsEarned, w.coinsEarned ?? 0)
  S.discordPaid = !!(S.discordPaid || w.discordPaid)
  S.feedbackPaid = !!(S.feedbackPaid || w.feedbackPaid)
  if (String(w.potdPaid ?? '') > String(S.potdPaid ?? '')) S.potdPaid = w.potdPaid
  if (String(w.cupPaid ?? '') > String(S.cupPaid ?? '')) { S.cupPaid = w.cupPaid; S.cupWon = w.cupWon ?? S.cupWon }
  S.sets = { ...(w.sets || {}), ...(S.sets || {}) }
  S.dc = mergeDay(S.dc, w.dc, (a, b) => ({ ...b, ...a, spins: Math.max(a.spins || 0, b.spins || 0), done: !!(a.done || b.done),
    forfeit: !!(a.forfeit || b.forfeit), posted: !!(a.posted || b.posted), ovr: a.ovr ?? b.ovr ?? null }))
  S.salInf = mergeDay(S.salInf, w.salInf, (a, b) => ({ ...a, n: Math.max(a.n || 0, b.n || 0) }))
  S.day = mergeDay(S.day, w.day, (a, b) => ({ ...a, missions: (a.missions || []).map(m => {
    const o = (b.missions || []).find(x => x.id === m.id)
    return o ? { ...m, n: Math.max(m.n || 0, o.n || 0), claimed: !!(m.claimed || o.claimed) } : m
  }) }))
  if (typeof w.coins === 'number') {
    // what this device earned or spent since the last sync, on top of the account's coins now
    if (S.coinsSynced != null) S.coins = mergedCoins(S.coins, baseFor(S.coinsSynced, S.coinPush, w), w)
    else S.coins = newer ? w.coins : Math.max(w.coins, S.coins || 0)
    S.coinPush = null
    S.coinsSynced = w.coins
  }
  // XP from missions, logins, cards…: each device's own count, added up
  S.bonusOther = { ...(S.bonusOther || {}) }
  for (const [d, xp] of Object.entries(w.bonus || {})) {
    if (d === DEV) S.bonusXp = Math.max(S.bonusXp, +xp || 0)
    else S.bonusOther[d] = Math.max(S.bonusOther[d] || 0, +xp || 0)
  }
  // today's tally (Players of the Day): each device's own, added up when it's shown
  S.todayOther = Object.fromEntries(Object.entries({ ...(S.todayOther || {}), ...(w.todayBy || {}) })
    .filter(([d, v]) => d !== DEV && v?.d === dayKey())
    .map(([d, v]) => [d, (S.todayOther?.[d]?.xp ?? 0) > (v.xp ?? 0) ? S.todayOther[d] : v]))
  if (w.todayBy?.[DEV]?.d === dayKey() && S.today?.d === dayKey()) {
    S.today = { ...S.today, xp: Math.max(S.today.xp, w.todayBy[DEV].xp || 0), g: Math.max(S.today.g, w.todayBy[DEV].g || 0) }
  }
  // the login streak: the side that saw the latest day; rewards claimed on either side stay claimed
  if (w.streak && typeof w.streak === 'object') {
    const a = S.streak, b = w.streak
    const keep = String(b.last ?? '') > String(a.last ?? '') ? b : a
    const same = a.start && a.start === b.start   // the same streak on both: rewards claimed on either stay claimed
    S.streak = { ...keep, best: Math.max(a.best || 0, b.best || 0), claimed: same ? { ...(b.claimed || {}), ...(a.claimed || {}) } : { ...(keep.claimed || {}) },
      freezes: a.last === b.last ? Math.max(a.freezes || 0, b.freezes || 0) : (keep.freezes || 0) }
  }
  S.unlocks = { ...(w.unlocks || {}), ...(S.unlocks || {}) }
  // GOATs: every one counted on either side (keyed by the event, so the same No. 1 is never counted twice)
  if (w.goats && typeof w.goats === 'object') S.goats = { ...w.goats, ...(S.goats || {}) }
  S.rushUntil = Math.max(S.rushUntil || 0, +w.rushUntil || 0)   // a Coin Rush started on any device
  S.xpUntil = Math.max(S.xpUntil || 0, +w.xpUntil || 0)         // and a 2x XP hour
  // the Builder Pass: the lowest starting XP any device saw, tiers claimed on either side
  if (w.pass && typeof w.pass === 'object') {
    const lo = (a, b) => (a == null ? b ?? null : b == null ? a : Math.min(a, b))
    const out = { ...(S.pass || {}) }
    for (const [k, b] of Object.entries(w.pass)) {
      if (!b || typeof b !== 'object') continue
      const a = out[k] || {}
      out[k] = { base: lo(a.base, b.base), final: lo(a.final, b.final), f: { ...(b.f || {}), ...(a.f || {}) }, p: { ...(b.p || {}), ...(a.p || {}) } }
    }
    S.pass = out
  }
  // boosts: each device's own counts, the larger of the two copies
  if (w.inv && typeof w.inv === 'object') {
    const out = { ...(S.inv || {}) }
    for (const [d, b] of Object.entries(w.inv)) {
      if (!b || typeof b !== 'object') continue
      const a = out[d] || {}
      const mx = f => Object.fromEntries([...new Set([...Object.keys(a[f] || {}), ...Object.keys(b[f] || {})])].map(k => [k, Math.max(+a[f]?.[k] || 0, +b[f]?.[k] || 0)]))
      out[d] = { got: mx('got'), used: mx('used') }
    }
    S.inv = out
  }
  // the card binder: everything collected on any device, the most copies, the first time seen
  if (w.cards && typeof w.cards === 'object') {
    const c = { ...(S.cards || {}) }
    for (const [k, v] of Object.entries(w.cards)) {
      if (!Array.isArray(v)) continue
      c[k] = c[k] ? [Math.max(c[k][0] || 0, v[0] || 0), Math.min(c[k][1] || v[1], v[1] || c[k][1])] : v
    }
    S.cards = c
  }
  // a level's coins are paid once for the account, whichever device got there first
  S.levelPaid = Math.max(S.levelPaid || 0, w.levelPaid || 0)
  if (newer || first) {
    S.equip = { ...DEFAULTS, ...(w.equip || {}) }
    S.shopFree = w.shopFree ?? S.shopFree
    S.walletAt = w.at ?? S.walletAt
  }
  retireItems(S)                          // after the merge, so the refund survives a newer cloud wallet
}
async function pullWallet(id) {
  if (!supabase || !id) return
  try {
    const { data, error } = await supabase.from('accounts').select('app_profile').eq('id', id).maybeSingle()
    if (error || uid !== id) return
    // a new account's wallet is empty: nothing to merge, but today is rolled here (the login streak waited for this)
    if (data?.app_profile) mergeRemote(data.app_profile)
    pulledFor = id
    rollDay()
    emit(true)
  } catch {}
}
