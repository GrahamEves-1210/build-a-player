// The Blacktop weekly board's prizes (owner 12-15): once a week is over (Monday 00:00 New York, the Weekly Cup's week),
// the top 3 by Blacktop rating gained are paid through pay_blacktop_weekly() (supabase/blacktop_weekly.sql), which
// drops coin_purchases rows the game collects (claim_coin_purchases). The refs are unique, so it pays once however
// often this runs. Run by the Worker's cron (index.js scheduled). Until the .sql is run: nothing, tried again in an hour.
import { nyNow, addDays } from './leaderboards.js'

const svc = env => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' })
const DOW = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }
let paid = null          // the Monday this isolate has already paid
let waitUntil = 0        // the function's not there yet: back off

export async function payBlacktopWeek(env, at = new Date()) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || Date.now() < waitUntil) return
  const now = nyNow(at)
  const lastMonday = addDays(now.day, -(DOW[now.weekday] ?? 0) - 7)
  if (paid === lastMonday) return
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/pay_blacktop_weekly`, { method: 'POST', headers: svc(env), body: JSON.stringify({ p_start: lastMonday }) })
    if (r.status === 404) { waitUntil = Date.now() + 60 * 60 * 1000; return }
    if (!r.ok) { console.error('[btweek] pay', r.status, (await r.text().catch(() => '')).slice(0, 200)); return }
    const n = await r.json().catch(() => 0)
    paid = lastMonday
    if (n > 0) console.log(`[btweek] paid ${n} for ${lastMonday}`)
  } catch (e) { console.error('[btweek] pay', e?.message) }
}
