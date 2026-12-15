import { supabase } from './supabase'
import { IS_APP } from './platform'

// Hashed email for the ad partner (Playwire / Ramp), website only, opt-in.
// The choice lives on the account (Supabase auth user_metadata, like lib/contactEmail.js), so clearing the
// browser or signing in somewhere else never asks again:
//   ad_email_share     true | false (undefined = never answered: the one-time prompt, AdConsentPrompt.jsx)
//   ad_email_share_at  when he answered (ISO)
// Nothing is sent anywhere yet: see the TODO in hashedEmailFor.

// Kill switch. On (owner 12-15): the prompt, the Profile toggle and the privacy policy paragraph show, collecting
// answers on the account now; nothing is sent to Playwire until the Ramp field is wired (hashedEmailFor's TODO).
// Off, none of them shows.
export const AD_EMAIL_LIVE = true
// the privacy policy's "Last updated" date while it's on: set it to the day it goes live
export const AD_EMAIL_DATE = 'December 15, 2026'

const devOn = () => {
  try {
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) return false
    const q = new URLSearchParams(window.location.search).get('adconsent')
    if (q != null) sessionStorage.setItem('bap_adconsent', q === '0' ? '' : '1')
    return sessionStorage.getItem('bap_adconsent') === '1'
  } catch { return false }
}
// website only: the app has no Playwire ads
export const adConsentOn = () => !IS_APP && (AD_EMAIL_LIVE || devOn())

// true / false, or undefined when he hasn't answered
export const adEmailShare = user => {
  const v = user?.user_metadata?.ad_email_share
  return typeof v === 'boolean' ? v : undefined
}

// Saves the choice on the account. Returns null, or what went wrong
export async function setAdEmailShare(on) {
  if (!supabase) return 'Not connected. Try again in a moment.'
  const { error } = await supabase.auth.updateUser({ data: { ad_email_share: !!on, ad_email_share_at: new Date().toISOString() } })
  return error ? 'Couldn’t save. Try again.' : null
}

// The email the hash is made from: his recovery email, else the sign-in email (not the made-up
// addresses username-only and Discord accounts sign in with). null when there's none
const GENERATED = /@(buildaplayer\.app|build-a-player\.com)$/i
export const adEmailOf = user => {
  const own = (user?.user_metadata?.contact_email || '').trim().toLowerCase()
  if (own) return own
  const e = (user?.email || '').trim().toLowerCase()
  return e && !GENERATED.test(e) ? e : null
}

// SHA-256 hex of the lowercased, trimmed email, only for an account that said yes. null otherwise
export async function hashedEmailFor(user) {
  if (adEmailShare(user) !== true) return null
  const email = adEmailOf(user)
  if (!email || !globalThis.crypto?.subtle) return null
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email))
  const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
  // TODO(Playwire): pass `hex` to Ramp here once Playwire tells us the field (lib/ads.js sets up Ramp).
  // Only when adConsentOn() and he opted in; clear it again when he turns the toggle off or signs out.
  return hex
}
