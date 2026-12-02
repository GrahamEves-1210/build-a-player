import { createClient } from '@supabase/supabase-js'
import { nameProblem, nextRename, renameDate } from './_usernameRules'

// Change Username (Profile → ACCOUNT): { username: 'NewName' } renames a signed-in account, once every 30 days.
// Same rules as sign-up (_usernameRules.js), and free across every account (case-insensitive). Who the player is
// comes from their verified Supabase session, never the body. The last change time is kept in app_metadata
// (username_changed_at), which only the server can write; user_metadata is writable from the device.
//
// What moves with the name:
//   - the auth user: user_metadata.username, and for a username account its hidden sign-in email
//     (name@buildaplayer.app: AuthModal signs in with the typed username, so the new name is the new login)
//   - accounts.username (friend search, Players of the Day, the live worker's name in online games; new results
//     take their name from it too, result_guards.sql)
//   - the name copied onto the player's saved rows (leaderboards read these): results, Salary Cap plays, Daily,
//     Depth Chart, Ballon d'Or, friend requests, challenges and invites. A table that isn't there is skipped.
// Feedback and reports keep the name they were sent under.

const ROWS = [
  ['simulations', 'user_id', 'username'],
  ['vs_results', 'user_id', 'username'],
  ['daily_challenge_results', 'user_id', 'username'],
  ['depth_chart_streaks', 'user_id', 'username'],
  ['career_ballons', 'user_id', 'username'],
  ['leaderboard_user_stats', 'user_id', 'username'],
  ['qb_salary_cap_plays', 'user_id', 'username'],
  ['qb_salary_infinite_plays', 'user_id', 'username'],
  ['salary_cap_plays', 'user_id', 'username'],
  ['salary_infinite_plays', 'user_id', 'username'],
  ['soccer_salary_cap_plays', 'user_id', 'username'],
  ['soccer_salary_infinite_plays', 'user_id', 'username'],
  ['baseball_salary_cap_plays', 'user_id', 'username'],
  ['baseball_salary_infinite_plays', 'user_id', 'username'],
  ['friend_requests', 'from_id', 'from_username'],
  ['friend_requests', 'to_id', 'to_username'],
  ['friend_challenges', 'from_id', 'from_username'],
  ['friend_challenges', 'to_id', 'to_username'],
  ['vs_invites', 'from_id', 'from_username'],
]

const json = (body, status = 200) => Response.json(body, { status })

export async function onRequestPost({ request, env }) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s*/i, '').trim()
  if (!token) return json({ error: 'Sign in to change your username.' }, 401)
  const { username: asked } = await request.json().catch(() => ({}))

  const supabase = createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const { data: { user } = {}, error: authErr } = await supabase.auth.getUser(token)
  if (authErr || !user) return json({ error: 'Your session expired. Sign in again.' }, 401)

  const um = user.user_metadata ?? {}, am = user.app_metadata ?? {}
  const username = String(asked ?? '').trim()
  const problem = nameProblem(username, um.username)
  if (problem) return json({ error: problem }, 400)

  const next = nextRename(am.username_changed_at)
  if (next) return json({ error: `You can change it again on ${renameDate(next)}.`, next: next.toISOString() }, 429)

  // case-insensitive exact match on the names in use; `_` is a LIKE wildcard, so escape it
  const { data: hit, error: takenErr } = await supabase.from('accounts').select('id')
    .ilike('username', username.replace(/[\\%_]/g, '\\$&')).neq('id', user.id).limit(1)
  if (takenErr) return json({ error: 'Could not check that name. Try again.' }, 500)
  if (hit?.length) return json({ error: 'That name is taken. Try another.' }, 409)

  const at = new Date().toISOString()
  const patch = { user_metadata: { ...um, username }, app_metadata: { ...am, username_changed_at: at } }
  if (user.email?.endsWith('@buildaplayer.app')) {
    const email = `${username.toLowerCase()}@buildaplayer.app`
    if (email !== user.email) Object.assign(patch, { email, email_confirm: true })
  }
  const { error: upErr } = await supabase.auth.admin.updateUserById(user.id, patch)
  if (upErr) {
    if (/already|exists|registered|duplicate/i.test(upErr.message || '')) return json({ error: 'That name is taken. Try another.' }, 409)
    console.error('[change-username] auth user', upErr)
    return json({ error: 'Could not save that. Try again.' }, 500)
  }

  const { error: accErr } = await supabase.from('accounts').upsert({ id: user.id, username }, { onConflict: 'id' })
  if (accErr) console.error('[change-username] accounts', accErr)
  const moved = await Promise.allSettled(ROWS.map(([table, idCol, nameCol]) =>
    supabase.from(table).update({ [nameCol]: username }).eq(idCol, user.id).then(({ error }) => { if (error) throw Object.assign(error, { table }) })))
  // a table this database doesn't have (42P01) or a column it doesn't carry (42703) is fine to skip
  for (const r of moved) if (r.status === 'rejected' && !['42P01', '42703', '42809', 'PGRST204', 'PGRST205'].includes(r.reason?.code)) console.error('[change-username] rows', r.reason?.table, r.reason)

  return json({ username, changedAt: at, next: nextRename(at).toISOString() })
}
