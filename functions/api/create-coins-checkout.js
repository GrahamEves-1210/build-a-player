import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

// The email Stripe pre-fills: the contact email the player saved in their profile, else the
// sign-in email, never the hidden name@buildaplayer.app one username accounts sign in with
const payEmail = u => { const e = (u?.user_metadata?.contact_email || '').trim() || u?.email || ''; return e && !/@buildaplayer\.app$/i.test(e) ? e : null }

// Who's asking, from their Supabase session token (never from an id in the body)
async function sessionUser(request, env) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const sb = createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const { data: { user } = {}, error } = await sb.auth.getUser(token)
  return error ? null : user ?? null
}

// Website coin packs → a one-time Stripe Checkout. No Stripe products to set up:
// each pack's price is made right here (prices live on the server, so the
// browser can't change them). The webhook (stripe-webhook.js) records the
// purchase in coin_purchases; the game collects it (claim_coin_purchases).
// Keep in step with src/lib/coins.js.
// Two tables: 1 is the live site's shop, 2 today's packs (the new look and the app,
// which send table: 2 and check out here). A request without a table gets 1.
const TABLES = {
  1: {
    bap_coins_500:  { coins: 800,   cents: 99 },
    bap_coins_1200: { coins: 2000,  cents: 199 },
    bap_coins_3200: { coins: 5500,  cents: 499 },
    bap_coins_7000: { coins: 12500, cents: 999 },
  },
  2: {
    bap_coins_1200:  { coins: 3000,  cents: 199 },
    bap_coins_3200:  { coins: 8500,  cents: 499 },
    bap_coins_7000:  { coins: 18000, cents: 999 },
    bap_coins_15000: { coins: 38000, cents: 1999 },
  },
}

// The Exclusive Christmas Bundle (src/lib/xmasBundle.js): 10,000 coins and two looks for $3.99, website only, on sale
// Dec 24 00:00 to Jan 1 23:59 New York time, once per account. It checks out as a coin pack (kind 'coins', so the
// webhook, the daily check and refunds handle it as one); the game owns the looks when it sees the pack's row.
const BUNDLES = {
  bap_xmas_bundle_2026: { coins: 10000, cents: 399, name: 'Exclusive Christmas Bundle: 10,000 BAP Coins, Holiday Goat avatar, Christmas Night stage',
    start: Date.UTC(2026, 11, 24, 5), end: Date.UTC(2027, 0, 2, 5) },
}

export async function onRequestPost(context) {
  try {
    const stripe = new Stripe(context.env.STRIPE_SECRET_KEY)
    const body = await context.request.json()
    const { pack, app, table } = body
    // the session decides whose purchase it is; older app builds without one still send their id
    const me = await sessionUser(context.request, context.env)
    const userId = me?.id ?? body.userId, email = payEmail(me) ?? payEmail({ email: body.email })   // never the hidden @buildaplayer.app one: Checkout asks instead
    if (!userId) return Response.json({ error: 'userId required' }, { status: 400 })
    const bundle = BUNDLES[pack] ?? null
    const p = bundle ?? (TABLES[table] ?? TABLES[1])[pack]
    if (!p) return Response.json({ error: 'unknown pack' }, { status: 400 })
    if (bundle) {
      const now = Date.now()
      if (app) return Response.json({ error: 'The bundle is sold on the website' }, { status: 400 })
      if (now < bundle.start || now >= bundle.end) return Response.json({ error: 'The bundle is not on sale' }, { status: 400 })
      if (!me) return Response.json({ error: 'Sign in again.' }, { status: 401 })
      // once per account: a bundle already bought (and not refunded) answers 'owned'
      const sb = createClient(context.env.VITE_SUPABASE_URL, context.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
      const { data: had, error } = await sb.from('coin_purchases').select('*').eq('user_id', me.id).eq('pack', pack).limit(5)
      if (error) return Response.json({ error: 'Try again in a moment' }, { status: 500 })
      if (had?.some(r => !r.refunded_at)) return Response.json({ error: 'owned', owned: true }, { status: 409 })
    }

    // the app (capacitor://) checks out in the phone's browser: it comes back to the website
    const hdr = context.request.headers.get('origin') || ''
    const origin = !app && hdr.startsWith('http') ? hdr : 'https://build-a-player.com'
    const back = (!app && context.request.headers.get('referer')) || `${origin}/`
    const returnTo = back.startsWith(origin) ? back.split('#')[0] : `${origin}/`
    const sep = returnTo.includes('?') ? '&' : '?'

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: p.cents,
          // optional: STRIPE_COINS_PRODUCT groups every pack under one product in Stripe's reports
          ...(bundle ? { product_data: { name: bundle.name } } : context.env.STRIPE_COINS_PRODUCT
            ? { product: context.env.STRIPE_COINS_PRODUCT }
            : { product_data: { name: `${p.coins.toLocaleString('en-US')} BAP Coins` } }),
        },
      }],
      customer_email: email || undefined,
      metadata: { userId, kind: 'coins', pack, coins: String(p.coins) },
      payment_intent_data: { metadata: { userId, kind: 'coins', pack } },
      success_url: `${returnTo}${sep}coins=1`,
      cancel_url: returnTo,
    })
    return Response.json({ url: session.url })
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 })
  }
}
