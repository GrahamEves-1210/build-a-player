// Online win streaks (owner 12-02): a player's run of wins in a row in the Trait Auction and in Blacktop. The live
// server keeps them and books them with every result (live/src/streak.js, supabase/win_streaks.sql); each seat's
// streak comes with his name in the lobbies and rooms (p.streak), and a game's new ones come in a 'streaks' message
// at the end. Here: this device's own, for the auction menu, and a guest's (he has no account to keep one on: his
// phone says it in its hello, and the server only ever shows it).
//   STREAK_MIN  the flame on a name (NameTag streak) from three in a row; the menu shows his own from one

import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export const STREAK_MIN = 3
const KEY = 'bap_win_streak'
const clean = v => (Number.isInteger(v) && v > 0 ? Math.min(999, v) : 0)
const who = uid => uid || 'guest'

function readAll() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} } }
function writeAll(all) { try { localStorage.setItem(KEY, JSON.stringify(all)) } catch {} }

// this device's streak in a mode (auction | blacktop), for an account (uid) or the guest
export function localStreak(mode, uid = null) { return clean(readAll()[who(uid)]?.[mode]) }
export function setStreak(mode, uid, n) {
  const all = readAll(), k = who(uid)
  const v = clean(n)
  if ((all[k]?.[mode] ?? 0) === v) return
  all[k] = { ...(all[k] || {}), [mode]: v }
  writeAll(all)
  try { window.dispatchEvent(new CustomEvent('bap:streak', { detail: { mode, uid: uid || null, n: v } })) } catch {}
}
// the server's word at the end of a game ({ vid: n }): mine, if it's in there
export function takeStreaks(mode, streaks, vid, uid) {
  if (streaks && Object.prototype.hasOwnProperty.call(streaks, vid)) setStreak(mode, uid, streaks[vid])
}

// an account's streak from the database (anyone can read them); null when it can't be read (the .sql not run yet)
async function fetchStreak(mode, uid) {
  if (!supabase || !uid) return null
  try {
    const { data, error } = await supabase.from('online_streaks').select('streak').eq('user_id', uid).eq('mode', mode).maybeSingle()
    if (error) return null
    return clean(data?.streak ?? 0)
  } catch { return null }
}

// his own streak, kept up to date: the device's copy at once, then the account's from the server
export function useMyStreak(mode, uid = null) {
  const [n, setN] = useState(() => localStreak(mode, uid))
  useEffect(() => {
    setN(localStreak(mode, uid))
    let on = true
    if (uid) fetchStreak(mode, uid).then(v => { if (on && v != null) setStreak(mode, uid, v) })
    const hear = e => { const d = e.detail || {}; if (d.mode === mode && (d.uid || null) === (uid || null)) setN(d.n) }
    window.addEventListener('bap:streak', hear)
    return () => { on = false; window.removeEventListener('bap:streak', hear) }
  }, [mode, uid])
  return n
}
