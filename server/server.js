import express from 'express'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import cors from 'cors'

// The site's API (Railway). The website and the app call it through VITE_API_URL:
// Pro checkout (monthly / yearly) + billing portal, coin packs, the Builder Pass, account
// deletion, and Stripe's webhook.

const app = express()
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const SITE = 'https://build-a-player.com'
const ALLOWED_ORIGINS = [
  SITE,
  'https://www.build-a-player.com',
  'capacitor://localhost',          // the iOS app
  'https://localhost',              // the Android app
  ...(process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(',').map(s => s.trim()) : []),
]
// Cloudflare Pages previews (https://<id>.build-a-player.pages.dev) and the branch sites
const PREVIEW = /^https:\/\/([a-z0-9-]+\.)?build-a-player\.pages\.dev$/
const allowed = origin => !origin || ALLOWED_ORIGINS.includes(origin) || PREVIEW.test(origin)
app.use(cors({ origin: (origin, cb) => cb(null, allowed(origin)) }))

// Where a checkout sends the buyer back: the page they came from on the web; the
// website for the app (capacitor:// can't be a Stripe return URL)
const returnBase = (req, app) => {
  const o = req.headers.origin || ''
  return !app && o.startsWith('http') && allowed(o) ? o : SITE
}

// Coin packs: prices live here so the browser can't change them. Keep in step with src/lib/coins.js
const PACKS = {
  bap_coins_1200:  { coins: 3000,  cents: 199 },
  bap_coins_3200:  { coins: 8500,  cents: 499 },
  bap_coins_7000:  { coins: 18000, cents: 999 },
  bap_coins_15000: { coins: 38000, cents: 1999 },
}

// The Builder Pass: one season at a time, $8.99 (src/lib/pass.js). A season sells until it ends.
// Keep in step with SEASONS there.
const PASS_SEASONS = {
  s1: { name: 'Builder Pass · Season 1', cents: 899, end: '2026-12-29' },
}
const nyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())
// A sale on the pass (src/lib/pass.js PASS_SALE: the same days and price): from `start` up to (not including) `end`,
// New York days. (Black Friday 2026 was half price, Nov 25 through Nov 30.) Season 1's last weeks (owner 12-05): half
// price for the rest of the season, Dec 5 up to its end
const PASS_SALE = { name: '50% off for the rest of Season 1', cents: 449, start: '2026-12-05', end: '2026-12-29' }
const passSale = () => { const d = nyDay(); return d >= PASS_SALE.start && d < PASS_SALE.end ? PASS_SALE : null }

// BAP Pro's Discord role: given while Pro is on, taken off when it ends. Needs the bot
// (DISCORD_BOT_TOKEN, in DISCORD_GUILD_ID, with Manage Roles and its role above the Pro
// role) and DISCORD_PRO_ROLE_ID. Players without Discord linked are skipped; linking
// it later gives the role then (functions/api/discord-join.js).
async function setProRole(userId, on) {
  const { DISCORD_BOT_TOKEN: bot, DISCORD_GUILD_ID: guild, DISCORD_PRO_ROLE_ID: role } = process.env
  if (!bot || !guild || !role || !userId) return
  try {
    const { data: { user } = {} } = await supabase.auth.admin.getUserById(userId)
    const identity = user?.identities?.find(i => i.provider === 'discord')
    const discordId = identity?.identity_data?.provider_id ?? identity?.id
    if (!discordId) return
    const r = await fetch(`https://discord.com/api/v10/guilds/${guild}/members/${discordId}/roles/${role}`, {
      method: on ? 'PUT' : 'DELETE', headers: { Authorization: `Bot ${bot}`, 'X-Audit-Log-Reason': on ? 'BAP Pro' : 'BAP Pro ended' },
    })
    if (!r.ok && r.status !== 404) console.error('[discord role]', r.status, await r.text().catch(() => ''))
  } catch (e) { console.error('[discord role]', e?.message) }
}

// Who's asking, from their Supabase session token (never from an id in the body)
async function sessionUser(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const { data: { user } = {}, error } = await supabase.auth.getUser(token)
  return error ? null : user ?? null
}

// Webhook must use raw body — register before express.json()
app.post('/api/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature']
  let event
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET)
  } catch (err) {
    return res.status(400).json({ error: `Webhook error: ${err.message}` })
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object
    const userId = session.metadata?.userId
    if (userId && session.metadata?.kind === 'coins') {
      // Coin pack: record it once (ref is unique); the game collects it (claim_coin_purchases)
      const coins = parseInt(session.metadata.coins, 10) || 0
      if (coins > 0 && session.payment_status === 'paid') {
        const { error } = await supabase.from('coin_purchases')
          .upsert({ user_id: userId, coins, source: 'stripe', pack: session.metadata.pack ?? null, ref: session.id }, { onConflict: 'ref', ignoreDuplicates: true })
        if (error) console.error('[webhook] coin purchase insert failed:', error)
      }
    } else if (userId && session.metadata?.kind === 'pass') {
      // Builder Pass: the season's premium track (supabase/builder_pass.sql); the game reads it
      const season = session.metadata.season
      if (PASS_SEASONS[season] && session.payment_status === 'paid') {
        const { error } = await supabase.from('pass_owners')
          .upsert({ user_id: userId, season, ref: session.id }, { onConflict: 'user_id,season', ignoreDuplicates: true })
        if (error) console.error('[webhook] pass insert failed:', error)
      }
    } else if (userId) {
      if (session.mode === 'subscription') {
        const { error } = await supabase
          .from('accounts')
          .upsert({ id: userId, subscription_status: 'active', subscription_id: session.subscription }, { onConflict: 'id' })
        if (error) console.error('[webhook] subscription upsert failed:', error)
        await setProRole(userId, true)
      } else {
        const { error } = await supabase
          .from('accounts')
          .upsert({ id: userId, ads_disabled: true }, { onConflict: 'id' })
        if (error) console.error('[webhook] ads_disabled upsert failed:', error)
      }
    }
  }

  // A refund or a chargeback takes back what it paid for: a coin pack's coins (the
  // wallet's coin budget goes negative by the same amount, so an old copy of the
  // wallet on a phone can't write them back; supabase/account_guards.sql), or ad-free
  if (event.type === 'charge.refunded' || event.type === 'charge.dispute.created') {
    const obj = event.data.object
    const pi = typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent?.id
    if (pi) {
      const { data: [session] = [] } = await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 })
      const userId = session?.metadata?.userId
      if (session && userId && session.metadata?.kind === 'coins') {
        const { data: row } = await supabase.from('coin_purchases').select('id, coins, claimed_at, refunded_at').eq('ref', session.id).maybeSingle()
        if (row && !row.refunded_at) {
          // unclaimed: it can never be collected now; claimed: take the coins back
          await supabase.from('coin_purchases').update({ refunded_at: new Date().toISOString(), claimed_at: row.claimed_at ?? new Date().toISOString() }).eq('id', row.id)
          if (row.claimed_at) {
            const { data: acc } = await supabase.from('accounts').select('app_profile, coin_guard').eq('id', userId).maybeSingle()
            const wallet = acc?.app_profile && typeof acc.app_profile === 'object' ? acc.app_profile : null
            if (wallet) {
              const coins = Math.max(0, (Number(wallet.coins) || 0) - row.coins)
              const guard = { ...(acc.coin_guard || {}), t: Date.now() / 1000, b: -row.coins }
              const { error } = await supabase.from('accounts').update({ app_profile: { ...wallet, coins, at: Date.now() }, coin_guard: guard }).eq('id', userId)
              if (error) console.error('[webhook] coin refund failed:', error)
            }
          }
        }
      } else if (session && userId && session.metadata?.kind === 'pass') {
        const { error } = await supabase.from('pass_owners').delete().eq('ref', session.id)
        if (error) console.error('[webhook] pass refund failed:', error)
      } else if (session && userId && session.mode === 'payment') {
        const { error } = await supabase.from('accounts').update({ ads_disabled: false }).eq('id', userId)
        if (error) console.error('[webhook] ad-free refund failed:', error)
      }
    }
  }

  // A renewal that fails (past_due, unpaid) ends Pro until it's paid; paying turns it back on
  if (event.type === 'customer.subscription.updated') {
    const sub = event.data.object
    const userId = sub.metadata?.userId
    if (userId) {
      const live = sub.status === 'active' || sub.status === 'trialing'
      const { error } = await supabase.from('accounts')
        .update({ subscription_status: live ? 'active' : sub.status, subscription_id: sub.id })
        .eq('id', userId)
      if (error) console.error('[webhook] subscription update failed:', error)
      await setProRole(userId, live)
    }
  }

  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object
    const userId = sub.metadata?.userId
    if (userId) {
      const { error } = await supabase
        .from('accounts')
        .update({ subscription_status: null, subscription_id: null })
        .eq('id', userId)
      if (error) console.error('[webhook] subscription cancel failed:', error)
      await setProRole(userId, false)
    }
  }

  res.json({ received: true })
})

app.use(express.json())

// Black Friday (the pass sale's days, src/lib/pass.js PASS_SALE): MONTHLY Pro's first month half price, then $4.99 as
// usual. A Stripe coupon that applies once (made the first time it's needed); yearly is never discounted
const PRO_SALE = { coupon: 'BF2026-PRO-MONTH1', name: 'Black Friday: first month 50% off', start: '2026-11-25', end: '2026-12-01' }
const proNyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())
async function proSaleDiscount(stripe, plan) {
  const d = proNyDay()
  if (plan === 'year' || d < PRO_SALE.start || d >= PRO_SALE.end) return undefined
  try { await stripe.coupons.retrieve(PRO_SALE.coupon) } catch (e) {
    if (e?.statusCode !== 404 && e?.code !== 'resource_missing') throw e
    await stripe.coupons.create({ id: PRO_SALE.coupon, percent_off: 50, duration: 'once', name: PRO_SALE.name })
  }
  return [{ coupon: PRO_SALE.coupon }]
}

// BAP Pro: monthly (STRIPE_PRICE_ID) or yearly (STRIPE_PRICE_ID_YEARLY, same product in Stripe)
app.post('/api/create-checkout', async (req, res) => {
  const { app: fromApp, plan } = req.body
  const price = plan === 'year' ? process.env.STRIPE_PRICE_ID_YEARLY : process.env.STRIPE_PRICE_ID
  if (!price) return res.status(400).json({ error: 'That plan is not available yet' })
  // the session decides whose purchase it is; older app builds without one still send their id
  const me = await sessionUser(req)
  const userId = me?.id ?? req.body.userId, email = me?.email ?? req.body.email
  if (!userId) return res.status(400).json({ error: 'userId required' })
  const origin = returnBase(req, fromApp)

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price, quantity: 1 }],
      discounts: await proSaleDiscount(stripe, plan),
      customer_email: email || undefined,
      metadata: { userId },
      subscription_data: { metadata: { userId } },
      success_url: `${origin}/?ad_free=1`,
      cancel_url: `${origin}/`,
    })
    res.json({ url: session.url })
  } catch (err) {
    console.error('[checkout]', err)
    res.status(500).json({ error: err.message })
  }
})

// A coin pack: one-time Stripe Checkout; the webhook records it, the game collects it
app.post('/api/create-coins-checkout', async (req, res) => {
  const { pack, app: fromApp } = req.body
  // the session decides whose purchase it is; older app builds without one still send their id
  const me = await sessionUser(req)
  const userId = me?.id ?? req.body.userId, email = me?.email ?? req.body.email
  if (!userId) return res.status(400).json({ error: 'userId required' })
  const p = PACKS[pack]
  if (!p) return res.status(400).json({ error: 'unknown pack' })
  const origin = returnBase(req, fromApp)

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: p.cents,
          // optional: STRIPE_COINS_PRODUCT groups every pack under one product in Stripe's reports
          ...(process.env.STRIPE_COINS_PRODUCT
            ? { product: process.env.STRIPE_COINS_PRODUCT }
            : { product_data: { name: `${p.coins.toLocaleString('en-US')} BAP Coins` } }),
        },
      }],
      customer_email: email || undefined,
      metadata: { userId, kind: 'coins', pack, coins: String(p.coins) },
      payment_intent_data: { metadata: { userId, kind: 'coins', pack } },
      success_url: `${origin}/?coins=1`,
      cancel_url: `${origin}/`,
    })
    res.json({ url: session.url })
  } catch (err) {
    console.error('[coins checkout]', err)
    res.status(500).json({ error: err.message })
  }
})

// The Builder Pass: one-time Stripe Checkout for a season; the webhook records it (pass_owners)
app.post('/api/create-pass-checkout', async (req, res) => {
  const { season, app: fromApp } = req.body
  const me = await sessionUser(req)
  if (!me) return res.status(401).json({ error: 'Sign in again.' })
  const p = PASS_SEASONS[season]
  if (!p || nyDay() >= p.end) return res.status(400).json({ error: 'That season is over' })
  const { data: owned } = await supabase.from('pass_owners').select('season').eq('user_id', me.id).eq('season', season).maybeSingle()
  if (owned) return res.status(400).json({ error: 'You already have this pass' })
  const origin = returnBase(req, fromApp)
  const sale = passSale()
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: sale?.cents ?? p.cents, product_data: { name: sale ? `${p.name} (${sale.name})` : p.name } } }],
      customer_email: me.email || undefined,
      metadata: { userId: me.id, kind: 'pass', season },
      payment_intent_data: { metadata: { userId: me.id, kind: 'pass', season } },
      success_url: `${origin}/?pass=1`,
      cancel_url: `${origin}/`,
    })
    res.json({ url: session.url })
  } catch (err) {
    console.error('[pass checkout]', err)
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/create-portal', async (req, res) => {
  // the billing portal shows the customer's email, card and invoices and can cancel the
  // subscription: only the signed-in player, for their own account
  const me = await sessionUser(req)
  if (!me) return res.status(401).json({ error: 'Sign in again.' })
  const userId = me.id
  const origin = returnBase(req, false)

  try {
    const { data } = await supabase.from('accounts').select('subscription_id').eq('id', userId).single()
    if (!data?.subscription_id) return res.status(400).json({ error: 'No active subscription found' })

    const sub = await stripe.subscriptions.retrieve(data.subscription_id)
    const customerId = sub.customer

    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${origin}/`,
    })
    res.json({ url: session.url })
  } catch (err) {
    console.error('[portal]', err)
    res.status(500).json({ error: err.message })
  }
})

// Delete the signed-in account (the App Store requires it in the app): cancel any
// Pro subscription, remove the user's rows, then the auth user. Whose account it
// is comes from the verified session token, never the request body.
const USER_ROWS = [
  ['simulations', 'user_id'], ['vs_results', 'user_id'], ['salary_cap_plays', 'user_id'],
  ['salary_infinite_plays', 'user_id'], ['depth_chart_streaks', 'user_id'], ['analytics_events', 'user_id'],
  ['careers', 'user_id'], ['coin_purchases', 'user_id'], ['pass_owners', 'user_id'], ['online_ratings', 'user_id'], ['daily_challenge_results', 'user_id'],
  ['friend_requests', 'from_id'], ['friend_requests', 'to_id'],
  ['vs_invites', 'from_id'], ['vs_invites', 'to_id'],
  ['accounts', 'id'],
]
app.post('/api/delete-account', async (req, res) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ error: 'Not signed in' })
  const { data: { user } = {}, error: authErr } = await supabase.auth.getUser(token)
  if (authErr || !user) return res.status(401).json({ error: 'Your session expired. Sign in again, then retry.' })

  try {
    const { data: account } = await supabase.from('accounts').select('subscription_id').eq('id', user.id).maybeSingle()
    if (account?.subscription_id) {
      try { await stripe.subscriptions.cancel(account.subscription_id) }
      catch (e) { if (e?.code !== 'resource_missing') throw e }   // already gone in Stripe
    }
    for (const [table, col] of USER_ROWS) {
      const { error } = await supabase.from(table).delete().eq(col, user.id)
      if (error) console.error(`[delete-account] ${table}.${col}: ${error.message}`)
    }
    const { error: delErr } = await supabase.auth.admin.deleteUser(user.id)
    if (delErr) throw delErr
    res.json({ deleted: true })
  } catch (err) {
    console.error('[delete-account]', err)
    res.status(500).json({ error: 'Could not delete your account. Try again, or email us.' })
  }
})

const PORT = process.env.PORT || 3001
app.listen(PORT, () => console.log(`BAP API running on port ${PORT}`))
