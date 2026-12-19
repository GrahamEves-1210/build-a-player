import { createClient } from '@supabase/supabase-js'
import { Capacitor } from '@capacitor/core'

const raw = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

const url = raw ? raw.replace(/\/(rest|auth|storage|realtime)(\/.*)?$/, '').replace(/\/$/, '') : raw

const valid = url && key && url.startsWith('https://')

// Main client — used for auth, REST queries, everything except Realtime channels.
// The app signs in with Discord through a one-time code returned to its own
// link (lib/appAuth.js), which needs the PKCE flow; the website keeps the default.
export const supabase = valid ? createClient(url, key, Capacitor.isNativePlatform() ? { auth: { flowType: 'pkce' } } : undefined) : null

// Realtime-only client — auth is disabled so it always connects with the anon
// key. Supabase Realtime returns 403 when the user's auth token is used and no
// Realtime RLS policies exist; this client bypasses that entirely.
export const rtSupabase = valid
  ? createClient(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInStorage: false,
      },
    })
  : null

// The current session's token, kept up to date: the live server reads who a player is
// from it (live/src/auth.js), since a WebSocket hello can't wait for an async lookup
// told when the token changes (a refresh, a sign-in or out): a live line that said hello with the old one says it again
const tokenFns = new Set()
export const onToken = fn => { tokenFns.add(fn); return () => tokenFns.delete(fn) }
let _token = null
if (supabase) {
  supabase.auth.getSession().then(({ data }) => { _token = data?.session?.access_token ?? null }).catch(() => {})
  supabase.auth.onAuthStateChange((_e, s) => {
    const t = s?.access_token ?? null
    if (t === _token) return
    _token = t
    tokenFns.forEach(f => { try { f(t) } catch {} })
  })
}
// the token, refreshed first if it's run out (a phone asleep past its hour, a tab in the background): a hello sent
// with the stale one read the player as signed out
export const currentToken = () => _token
export async function freshToken() {
  if (!supabase) return null
  try {
    const { data } = await supabase.auth.getSession()
    const t = data?.session?.access_token ?? null
    const exp = data?.session?.expires_at ?? 0
    if (t && exp && exp * 1000 < Date.now() + 30000) {
      const r = await supabase.auth.refreshSession()
      return r.data?.session?.access_token ?? t
    }
    return t ?? _token
  } catch { return _token }
}

// The account this device is signed in to, read from the stored session: no network and no wait. On a reload the
// app's `user` is null until the session is restored, and stays null when the access token has expired and can't be
// refreshed (offline, a slow network): the session is still stored then, and a sign-out is what clears it.
// Career keeps a signed-in player's saves under his account id (lib/career.js), so it asks for this, not `user` alone.
export function storedUid() {
  if (!supabase) return null
  try { const s = JSON.parse(localStorage.getItem(supabase.auth.storageKey) || 'null'); return s?.user?.id ?? s?.currentSession?.user?.id ?? null } catch { return null }
}
export const accountId = user => user?.id ?? storedUid()

// Headers for our own /api endpoints: the server reads who the player is from
// their session token, never from an id in the body
export async function apiHeaders() {
  const h = { 'Content-Type': 'application/json' }
  try {
    const { data } = supabase ? await supabase.auth.getSession() : { data: null }
    if (data?.session?.access_token) h.Authorization = `Bearer ${data.session.access_token}`
  } catch {}
  return h
}
