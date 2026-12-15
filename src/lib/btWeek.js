// The Blacktop weekly board (owner 12-15): online rating gained in Blacktop games this week, Monday to Sunday New
// York (the Weekly Cup's week, progress.js weekOf). The live server keeps every game's rating change with its mode
// (live/src/rating.js → bump_rating_mode, supabase/blacktop_weekly.sql); blacktop_weekly(monday) adds them up. The
// top 3 are paid BTW_COINS once the week's over (live/src/btweek.js → coin_purchases, source 'btweek').
// Until the .sql is run the read fails and the board isn't shown anywhere.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { weekOf, weekEnds, dayKey, dayIndex } from './progress'

export const BTW_COINS = [3000, 1500, 1000]   // keep in step with pay_blacktop_weekly in supabase/blacktop_weekly.sql
export const BTW_SHOWN = 5
const TTL = 60 * 1000
const cache = new Map()   // monday → { at, p }

// → { rows: [{ uid, name, gain, games, coins }], error } (rows: the top 50, best first; error: can't read it / not set up)
export function fetchBlacktopWeek(week = weekOf()) {
  const hit = cache.get(week)
  if (hit && Date.now() - hit.at < TTL) return hit.p
  const p = (async () => {
    if (!supabase) return { rows: [], error: true }
    try {
      const { data, error } = await supabase.rpc('blacktop_weekly', { p_start: week })
      if (error) return { rows: [], error: true }
      const rows = (data ?? []).map((r, i) => ({ uid: r.user_id, name: r.username || 'Guest', gain: Number(r.gain) || 0, games: Number(r.games) || 0, coins: Number(r.gain) > 0 ? BTW_COINS[i] ?? null : null }))
      return { rows, error: false }
    } catch { return { rows: [], error: true } }
  })()
  cache.set(week, { at: Date.now(), p })
  p.then(r => { if (r.error) cache.delete(week) })
  return p
}

// the board for the hub: null while it loads, { rows, error } after
export function useBlacktopWeek() {
  const [res, setRes] = useState(null)
  useEffect(() => {
    let on = true
    fetchBlacktopWeek().then(r => { if (on) setRes(r) })
    return () => { on = false }
  }, [])
  return res
}

// +250, −40, 0
export const fmtGain = n => (n > 0 ? `+${n.toLocaleString('en-US')}` : n < 0 ? `−${Math.abs(n).toLocaleString('en-US')}` : '0')
// days left in the week, today counted: "LAST DAY", "3 DAYS LEFT"
export function weekLeft() {
  const n = dayIndex(weekEnds()) - dayIndex(dayKey()) + 1
  return n <= 1 ? 'LAST DAY' : `${n} DAYS LEFT`
}
