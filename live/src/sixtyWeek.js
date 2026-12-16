// SIXTY FEET's weekly board prizes: once a week is over (Monday 00:00 New York, the Weekly Cup's week), the top 3 by
// online rating gained in Sixty Feet are paid through pay_mode_weekly('sixty', monday, prizes) (supabase/sixty_feet.sql),
// coin_purchases rows (source 'sxweek', ref 'sixtyweek:<monday>:<place>', unique: it pays once however often it runs).
// Run by the Worker's cron (index.js scheduled), next to Blacktop's (btweek.js). Until the .sql is run: nothing, tried
// again in an hour.
import { nyNow, addDays } from './leaderboards.js'
import { SXW_COINS } from '../../src/lib/sixty/tune.js'

const svc = env => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' })
const DOW = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }
let paid = null
let waitUntil = 0

export async function paySixtyWeek(env, at = new Date()) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || Date.now() < waitUntil) return
  const now = nyNow(at)
  const lastMonday = addDays(now.day, -(DOW[now.weekday] ?? 0) - 7)
  if (paid === lastMonday) return
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/pay_mode_weekly`, { method: 'POST', headers: svc(env), body: JSON.stringify({ p_mode: 'sixty', p_start: lastMonday, p_prize: SXW_COINS }) })
    if (r.status === 404) { waitUntil = Date.now() + 60 * 60 * 1000; return }
    if (!r.ok) { console.error('[sxweek] pay', r.status, (await r.text().catch(() => '')).slice(0, 200)); return }
    const n = await r.json().catch(() => 0)
    paid = lastMonday
    if (n > 0) console.log(`[sxweek] paid ${n} for ${lastMonday}`)
  } catch (e) { console.error('[sxweek] pay', e?.message) }
}
