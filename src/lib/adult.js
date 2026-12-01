// Is the signed-in player 18 or older? (owner 12-01: the partner offer shows only to signed-in 18+ players)
// Sign-up asks the birthday (components/AuthModal.jsx) and keeps only this yes/no on the account (user_metadata.adult),
// never the birthday. An Apple / Discord sign-up leaves the page, so its answer waits on the device (PENDING) and is
// written to the account when it comes back. Accounts made before this have no answer: treated as not 18+.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const PENDING = 'bap_adult_pending'
export const age18 = (m, y) => { const now = new Date(); return now.getFullYear() - y - (now.getMonth() < m ? 1 : 0) >= 18 }
export const setPendingAdult = v => { try { localStorage.setItem(PENDING, v ? '1' : '0') } catch {} }

async function settle(user) {
  if (!user || typeof user.user_metadata?.adult === 'boolean') return
  let p = null
  try { p = localStorage.getItem(PENDING) } catch {}
  if (p == null) return
  try { localStorage.removeItem(PENDING) } catch {}
  await supabase.auth.updateUser({ data: { adult: p === '1' } }).catch(() => {})
}

export function useAdult() {
  const [adult, setAdult] = useState(false)
  useEffect(() => {
    if (!supabase) return
    let live = true
    const read = u => { if (live) setAdult(u?.user_metadata?.adult === true) }
    supabase.auth.getSession().then(({ data }) => { const u = data?.session?.user; read(u); settle(u) }).catch(() => {})
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => { read(s?.user); settle(s?.user) })
    return () => { live = false; subscription.unsubscribe() }
  }, [])
  return adult
}
