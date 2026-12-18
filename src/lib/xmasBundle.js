// The Exclusive Christmas Bundle (owner 12-18): the Holiday Goat avatar, the Christmas Night build stage and 10,000
// coins for $3.99, website only (the app shows neither the banner nor the Shop's listing). On sale from Dec 24 00:00
// through Jan 1 23:59, New York time; once bought it's owned for good, the window has nothing to do with that.
//
// How a purchase goes: openCheckout('coins', { pack: XMAS_PACK }) makes a Stripe Checkout
// (functions/api/create-coins-checkout.js: only inside the window, once per account), the Stripe webhook records it in
// coin_purchases like a coin pack (pack = XMAS_PACK, 10,000 coins), the game collects the coins with
// claim_coin_purchases() and, seeing the pack, owns the two looks (lib/progress.js). The row stays in coin_purchases,
// so every device signed in to the account owns them (checkXmasBundle), not just the one that collected it.
//
// Dev only (owner 12-18: the phone, on the dev server by its own address, never had the tab's ?xmasbundle=1, so the
// banner wasn't there): the dev server shows the banner and the Shop's listing from now until the window closes, on
// every tab and device. ?xmasbundle=0 hides them (kept for the tab's later loads), ?xmasbundle=1 shows them,
// ?xmasbundle=auto goes back to that.
import { IS_APP } from './platform'

export const XMAS_PACK = 'bap_xmas_bundle_2026'
export const XMAS_COINS = 10000
export const XMAS_USD = 3.99
export const XMAS_ITEMS = ['av-xmas-goat', 'stg-xmas']
// Dec 24, 2026 00:00 to Jan 1, 2027 23:59:59 in New York (EST, UTC-5). Keep in step with create-coins-checkout.js.
export const XMAS_START = Date.UTC(2026, 11, 18, 5)   // (owner 12-18: on sale from the push, not Christmas Eve)
export const XMAS_END = Date.UTC(2027, 0, 2, 5)

const KEY = 'bap-xmasbundle'
function devOverride() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null
  try {
    const q = new URLSearchParams(window.location.search).get('xmasbundle')
    if (q === 'auto') sessionStorage.removeItem(KEY)
    else if (q === '1' || q === '0') sessionStorage.setItem(KEY, q)
    const v = sessionStorage.getItem(KEY)
    return v === '1' ? true : v === '0' ? false : null
  } catch { return null }
}

// on sale now (website only)
export function xmasBundleOn(now = Date.now()) {
  if (IS_APP) return false
  const o = devOverride()
  if (o != null) return o
  if (import.meta.env.DEV) return now < XMAS_END
  return now >= XMAS_START && now < XMAS_END
}
