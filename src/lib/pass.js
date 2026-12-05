// The Builder Pass: a two-month season of rewards on the XP everyone already earns.
// Pure data (lib/progress.js keeps each player's place in it and pays the claims).
//
//   free     every other tier, for every signed-in player
//   premium  every tier, for players who bought this season's pass ($8.99, Stripe;
//            the webhook writes supabase pass_owners, see supabase/builder_pass.sql)
//            or with PASS_COINS coins (supabase/pass_coins.sql does the whole purchase)
//
// A tier opens every TIER_XP of XP earned since the season started (missions, seasons,
// live games, the login: the same XP as levels). Rewards: coins, streak freezes, boosts
// (2x XP and Coin Rush for the next N seasons; Hot Hand and Quick Heal for Career;
// lib/progress.js BOOSTS) and cosmetics. The
// cosmetics in a pass are pass-only (cosmetics.js marks them; never sold for coins).
// Keep the season ids and prices in step with server/server.js and functions/api, and
// the season dates and the coin price with supabase/pass_coins.sql.

export const TIER_XP = 1000
export const TIERS = 30
export const PASS_PRICE = '$8.99'
// A sale on the pass's price in dollars (the coin price doesn't move, and Google Play's price is set in the Play
// Console): from `start` up to (not including) `end`, days in New York time. The servers charge it by the same days:
// keep PASS_SALE in step in server/server.js and functions/api/create-pass-checkout.js.
// (Black Friday 2026 was half price, Nov 25 through Nov 30.)
// Season 1's last weeks (owner 12-05): half price for the rest of the season, from Dec 5 up to the season's end (Dec 29).
export const PASS_SALE = { label: 'REST OF SEASON', off: 50, price: '$4.49', start: '2026-12-05', end: '2026-12-29' }
// Black Friday's other offer, monthly Pro's first month half off (server/server.js PRO_SALE): its own days, over since
// Dec 1. Kept apart from the pass's sale so a later pass sale doesn't bring the Pro tags back without the Pro discount
export const PRO_SALE = { start: '2026-11-25', end: '2026-12-01' }
export const proSale = day => day >= PRO_SALE.start && day < PRO_SALE.end
// (dev server only: ?passsale=1 shows the sale before its days, to look at it; checkout still charges by the date)
const SALE_PREVIEW = typeof location !== 'undefined' && import.meta.env?.DEV && /[?&]passsale=1\b/.test(location.search)
export const passSale = day => (SALE_PREVIEW || (day >= PASS_SALE.start && day < PASS_SALE.end) ? PASS_SALE : null)
// (the sale's last day, as a word for the button's note)
export const saleEnds = sale => new Date(`${sale.end}T12:00:00Z`).getTime() - 86400000
// The same pass for coins. supabase/pass_coins.sql holds the same number and refuses a
// purchase sent with any other (node scripts/pass-coins-check.mjs checks they match).
export const PASS_COINS = 16000

const c = n => ({ coins: n })
const fz = () => ({ freeze: 1 })
const bx = n => ({ boost: n })
const i = id => ({ item: id })
const cr = n => ({ rush: n })      // Coin Rush: n × 3 hours of double coins from games, started when used
const hh = n => ({ hot: n })       // Hot Hand (Career)
const qh = n => ({ heal: n })      // Quick Heal (Career)

// tier → reward (tiers missing from the free track have nothing there)
const S1_FREE = {
  2: c(150), 4: i('av-whistle'), 6: fz(), 8: cr(1), 10: i('pl-chalk'), 12: c(250), 14: c(250), 16: i('rs-chrome'),
  18: bx(3), 20: i('nc-turf'), 22: hh(1), 24: c(350), 26: i('ent-frost'), 28: c(400), 30: i('av-s1-drive'),
}
const S1_PREMIUM = {
  1: i('av-storm'), 2: c(300), 3: i('nc-aurora'), 4: cr(1), 5: i('snd-nope'), 6: c(350), 7: i('nfx-frost'), 8: c(400),
  9: i('pl-neongrid'), 10: bx(3), 11: i('fx-shockwave'), 12: hh(2), 13: i('nc-pro-blackgold'), 14: c(500), 15: i('ent-glitch'),
  16: i('av-pro-blackgold'), 17: qh(2), 18: i('snd-train'), 19: c(650), 20: i('nfx-glitch'), 21: c(600), 22: i('pl-pro-blackgold'),
  23: cr(2), 24: i('fx-lightning'), 25: i('rs-vegas'), 26: c(700), 27: i('ent-fire'), 28: i('nc-pro-platinum'), 29: i('pl-galaxy'),
  30: i('ct-space'),
}

// start / end: days in New York time; the season runs from start up to (not including) end.
// Rewards already reached can still be claimed for CLAIM_DAYS after it ends.
export const SEASONS = [
  { id: 's1', name: 'Season 1', title: 'Opening Drive', start: '2026-10-29', end: '2026-12-29', free: S1_FREE, premium: S1_PREMIUM },
]
export const CLAIM_DAYS = 7

const addDays = (key, n) => { const d = new Date(`${key}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const seasonById = id => SEASONS.find(s => s.id === id) ?? null
// The season on now, or the one just ended while its claims are still open
export function passSeason(day) {
  return SEASONS.find(s => day >= s.start && day < addDays(s.end, CLAIM_DAYS)) ?? null
}
export const seasonOver = (s, day) => !!s && day >= s.end
// whole days until the season ends (it ends the morning of `end`)
export const daysLeft = (s, day) => Math.max(0, Math.round((Date.parse(`${s.end}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86400000))
export const daysLeftText = n => `${n} ${n === 1 ? 'DAY' : 'DAYS'} LEFT`
export const nextSeason = day => SEASONS.find(s => s.start > day) ?? null
export const tierAt = xp => Math.min(TIERS, 1 + Math.floor(Math.max(0, xp) / TIER_XP))
export const xpForTier = t => (t - 1) * TIER_XP
// Every pass cosmetic, with the season and tier it's on
export const PASS_ITEMS = Object.fromEntries(SEASONS.flatMap(s => ['free', 'premium'].flatMap(track =>
  Object.entries(s[track]).filter(([, r]) => r.item).map(([t, r]) => [r.item, { season: s.id, track, tier: +t }]))))
// What a season's premium track adds up to (the pitch on the buy button)
export function passValue(s) {
  const all = Object.values(s.premium)
  return { coins: all.reduce((a, r) => a + (r.coins || 0), 0), items: all.filter(r => r.item).length }
}
