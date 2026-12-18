// Results for the boards go through the live server, which checks them before they're
// saved (live/src/submit.js, src/lib/verifyCore.js). Until that server is set up (its
// service key; GO-LIVE.md) it answers "not set up" and the result is saved the old way;
// once the boards are locked (supabase/launch_lockdown.sql) the old way is closed.
import { supabase } from './supabase'
import { LIVE_HTTP as HTTP } from './liveUrl'

// → { ok, code } from the server, { rejected, error } if it refused the result,
//   or null when it can't take results yet (the caller saves the old way)
async function viaServer(kind, payload) {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession().catch(() => ({ data: null }))
  const token = data?.session?.access_token
  if (!token) return null
  try {
    const r = await fetch(`${HTTP}/api/submit/${kind}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    })
    // an older server (426), or one without its service key (503): the old way
    if ([404, 405, 426, 503].includes(r.status)) return null
    const j = await r.json().catch(() => ({}))
    // (a failure's message is what a screen may show: plain words, not the server's)
    if (r.status === 422) return { rejected: true, error: j.error ?? 'not accepted' }   // (kept as sent: lib/progress.js dailyWhy reads it)
    return { ok: !!j.ok, code: j.code ?? null, error: j.ok ? null : 'Couldn’t save the result. Try again.' }
  } catch { return null }
}

// The answer in the shape a Supabase insert gives ({ error }), so callers keep their handling
const asInsert = r => ({ error: r.ok ? null : r.code === '23505' ? { code: '23505' } : { code: r.rejected ? 'rejected' : r.code, message: r.error } })

export async function saveSeason(sport, pos, mode, row) {
  const r = await viaServer('season', { sport, pos, mode, row })
  const res = r ? asInsert(r) : await supabase.from('simulations').insert(row)
  // a season on the boards: an invited friend's first one pays the invite (lib/referral.js; no call unless one waits)
  if (!res?.error) import('./referral').then(m => m.settleReferral()).catch(() => {})
  return res
}

// Salary Cap: the server checks the picks against the day's frozen board (or an Infinite board's
// prices) and works out the score itself.
export async function saveSalary({ sport, infinite, date, picks, pos, sent }) {
  // (never saved the old way: a play off the wrong board could reach the board that way. No server, no save)
  const payload = { sport, infinite: !!infinite, date, picks, pos, sent }
  let r = await viaServer('salary', payload)
  // (out of reach, or a dropped answer: once more after a moment; the server keeps one play a day)
  if (!r || (!r.ok && !r.rejected && r.code !== '23505')) { await new Promise(res => setTimeout(res, 2500)); r = await viaServer('salary', payload) }
  if (!r || (!r.ok && !r.rejected && r.code !== '23505')) {
    import('./progress').then(m => m.toastNow({ kind: 'xp', title: 'RESULT NOT SAVED', sub: 'The board couldn’t be reached. Check the connection.', ms: 4200 }), () => {})
    return { error: { code: r?.code ?? 'unavailable', message: 'Couldn’t save the result. Try again.' } }
  }
  return asInsert(r)
}

export async function saveDaily(row) {
  const r = await viaServer('daily', { day: row.day, build: row.build })
  if (r) return asInsert(r)
  // ovr_exact (the board's tie-breaker, supabase/daily_challenge_decimals.sql): a database without
  // the column yet (42703 / PGRST204) takes the row without it
  const res = await supabase.from('daily_challenge_results').insert(row)
  if (row.ovr_exact != null && ['42703', 'PGRST204'].includes(res.error?.code)) {
    const { ovr_exact, ...old } = row
    return supabase.from('daily_challenge_results').insert(old)
  }
  return res
}
