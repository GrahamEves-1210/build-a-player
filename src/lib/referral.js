// Invite a friend (supabase/referrals.sql): every account has a short code, build-a-player.com/?ref=CODE.
// A friend who opens the link and then makes a new account is tied to the code; when the friend's first
// season is on the boards, both accounts get REFERRAL_COINS. A player is paid for REFERRAL_CAP friends.
// Nothing here pays anything: the server decides and drops the coins into coin_purchases, which the game
// collects with claimCoinPurchases() like a coin pack. Until referrals.sql is run, the RPCs don't exist,
// myReferral() answers null and the invite rows stay hidden.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { claimCoinPurchases, toastNow } from './progress'
import { getUsername } from './discord'
import { IS_APP, shareNative } from './platform'
import { heldRef, dropRef } from './refLink'
import { REFERRAL_COINS } from './referralRules'
export { REFERRAL_COINS, REFERRAL_CAP } from './referralRules'
export const SITE = 'https://build-a-player.com'
export const inviteUrl = code => `${SITE}/?ref=${code}`

const PENDING = 'bap_ref_pending'          // the account id of a friend waiting on a first season
const DONE = 'bap_ref_done'                // the account id this device has settled (or found nothing to settle)
const NEW_MS = 48 * 3600 * 1000            // the server's "new account" window

const store = {
  get: k => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } },
  del: k => { try { localStorage.removeItem(k) } catch { /* */ } },
}
const devId = () => store.get('bap_dev_id')

// ── The player's own invite: { code, joined, paid, cap, coins, by, mine } | { guest: true } | null (not set up) ──
let mine = { uid: undefined, p: null, at: 0 }
const listeners = new Set()
let last = null
export function myReferral(uid, { fresh = false } = {}) {
  if (!supabase) return Promise.resolve(null)
  // asked again at most once a minute (the Shop and the Profile each ask as they open)
  if (!fresh && mine.uid === uid && mine.p && Date.now() - mine.at < 60000) return mine.p
  const p = supabase.rpc('my_referral', { p_device: devId() }).then(({ data, error }) => {
    if (error || !data) return null
    if (!data.ok) return data.reason === 'signin' ? { guest: true, cap: data.cap, coins: data.coins } : null
    return data
  }, () => null)
  mine = { uid, p, at: Date.now() }
  p.then(r => {
    if (mine.p !== p) return   // a newer ask (another account) took over
    // the referrer's coins: a friend's first season added some since this device last looked
    if (r?.code && last?.code === r.code && (r.paid ?? 0) > (last.paid ?? 0)) claimCoinPurchases()
    last = r
    listeners.forEach(fn => fn(r))
  })
  return p
}

export function useReferral(uid) {
  const [r, setR] = useState(mine.uid === uid ? last : null)
  useEffect(() => {
    let live = true
    listeners.add(setR)
    myReferral(uid ?? null).then(x => { if (live) setR(x) })
    return () => { live = false; listeners.delete(setR) }
  }, [uid])
  return r
}

// ── The friend: tied at sign-up, paid after a first season ───────────────────
let claiming = false
// Called once the account is known (lib/progress.js switchUser). Ties a brand-new account to the code it
// came in on, then settles any reward that's waiting.
export async function onSignedIn(user) {
  if (!supabase || !user?.id) return
  const code = heldRef()
  if (code && !claiming) {
    const born = Date.parse(user.created_at || '')
    if (!Number.isFinite(born) || Date.now() - born > NEW_MS) dropRef()   // an existing account: never tied
    else {
      claiming = true
      try {
        const { data, error } = await supabase.rpc('claim_referral', { p_code: code, p_device: devId() })
        if (!error) {   // (an error, referrals.sql not run included: the code is kept to try again)
          dropRef()
          if (data?.ok) {
            store.set(PENDING, user.id)
            const name = getUsername(user) || 'Guest'
            toastNow({ kind: 'coins', title: `INVITED BY ${String(data.by || 'A FRIEND').toUpperCase()}`, sub: `${name}'s first season pays ${REFERRAL_COINS} coins each`, ms: 4200 })
          }
        }
      } catch { /* the network: try again next time */ } finally { claiming = false }
    }
  }
  // a new account tied on another device (the website, then the app) is found here too: one ask per device
  const young = Date.now() - (Date.parse(user.created_at || '') || 0) < 7 * 864e5
  if (store.get(PENDING) === user.id || (young && store.get(DONE) !== user.id)) settleReferral(user.id, true)
}

// After a season is on the boards (lib/submit.js saveSeason). Cheap when nothing's waiting: no call at all.
let settling = false
export async function settleReferral(uid, probe = false) {
  if (!supabase || settling) return
  if (!uid) { const { data } = await supabase.auth.getSession().catch(() => ({ data: null })); uid = data?.session?.user?.id }
  if (!uid || (!probe && store.get(PENDING) !== uid)) return
  settling = true
  try {
    const { data, error } = await supabase.rpc('settle_referral')
    if (error) return
    if (data?.reason === 'season') store.set(PENDING, uid)
    else if (data?.ok || data?.reason === 'none') { store.del(PENDING); store.set(DONE, uid) }
    if (data?.ok && !data.done) await claimCoinPurchases()
  } catch { /* next season tries again */ } finally { settling = false }
}

// ── Sharing the link: the share sheet in the app (and on phones' browsers), else the clipboard ──
export async function shareInvite(code, name) {
  const url = inviteUrl(code)
  const text = `${name && name !== 'Guest' ? name : 'A friend'} sent an invite to Build-A-Player. Make an account and play a first season: ${REFERRAL_COINS} coins each.`
  if (IS_APP) { await shareNative({ title: 'Build-A-Player', text, url }); return 'shared' }
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
  if (touch && navigator.share) {
    try { await navigator.share({ title: 'Build-A-Player', text, url }); return 'shared' } catch (e) { if (e?.name === 'AbortError') return 'aborted' }
  }
  try { await navigator.clipboard.writeText(url); return 'copied' } catch { /* */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = url; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'
    document.body.appendChild(ta); ta.select()
    const ok = document.execCommand('copy'); ta.remove()
    return ok ? 'copied' : 'failed'
  } catch { return 'failed' }
}
