// The SIXTY FEET weekly board: online rating gained in Sixty Feet games this week, Monday to Sunday New York (the
// Weekly Cup's week, progress.js weekOf), the same rules as Blacktop's (lib/btWeek.js). The live server keeps every
// game's rating change with its mode (live/src/rating.js → bump_rating_mode 'sixty'); mode_weekly('sixty', monday)
// adds them up (supabase/sixty_feet.sql). The top 3 are paid SXW_COINS once the week's over (the worker's cron →
// pay_mode_weekly, source 'sxweek'). Until the .sql is run the read fails and the board isn't shown anywhere.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { weekOf } from './progress'
import { SXW_COINS } from './sixty/tune.js'
export { fmtGain, weekLeft } from './btWeek'

export { SXW_COINS }            // (keep in step with pay_mode_weekly's p_prize in supabase/sixty_feet.sql)
export const SXW_SHOWN = 5
const TTL = 60 * 1000
const cache = new Map()   // monday → { at, p }

// → { rows: [{ uid, name, gain, games, coins }], error } (rows best first; error: can't read it / not set up)
export function fetchSixtyWeek(week = weekOf()) {
  const hit = cache.get(week)
  if (hit && Date.now() - hit.at < TTL) return hit.p
  const p = (async () => {
    if (!supabase) return { rows: [], error: true }
    try {
      const { data, error } = await supabase.rpc('mode_weekly', { p_mode: 'sixty', p_start: week })
      if (error) return { rows: [], error: true }
      const rows = (data ?? []).map((r, i) => ({ uid: r.user_id, name: r.username || 'Guest', gain: Number(r.gain) || 0, games: Number(r.games) || 0, coins: Number(r.gain) > 0 ? SXW_COINS[i] ?? null : null }))
      return { rows, error: false }
    } catch { return { rows: [], error: true } }
  })()
  cache.set(week, { at: Date.now(), p })
  p.then(r => { if (r.error) cache.delete(week) })
  return p
}

// the board for the hub: null while it loads, { rows, error } after
export function useSixtyWeek() {
  const [res, setRes] = useState(null)
  useEffect(() => {
    let on = true
    fetchSixtyWeek().then(r => { if (on) setRes(r) })
    return () => { on = false }
  }, [])
  return res
}
