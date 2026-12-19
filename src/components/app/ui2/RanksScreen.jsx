import { useEffect, useState } from 'react'
import { AppLeaderboardsWeb } from '../AppLeaderboards'
import './ranks.css'

// The app's Ranks is the website's Ranks (owner 12-19: "the app ui style diverges from the website"). The app keeps
// only what is its own, in ranks.css: the HUD and the dock in place of the close key and the site footer.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

// Anything in the app can open a board here: sessionStorage 'u2-ranks' = { tab, pick }
// (read in the first render, cleared after it: StrictMode runs a state's initializer twice)
const peekOpen = () => { try { return JSON.parse(sessionStorage.getItem('u2-ranks') || 'null') } catch { return null } }
const clearOpen = () => { try { sessionStorage.removeItem('u2-ranks') } catch {} }
export function openRanksAt(tab, pick) {
  try { sessionStorage.setItem('u2-ranks', JSON.stringify({ tab, pick })) } catch {}
  window.dispatchEvent(new CustomEvent('u2:ranks-open', { detail: { tab, pick } }))   // (Ranks already under the screen)
  nav('leaderboard')
}

export default function RanksScreen(props) {
  const [start, setStart] = useState(() => ({ n: 0, ...peekOpen() }))
  useEffect(clearOpen, [])
  useEffect(() => {
    const on = e => { const { tab, pick } = e.detail ?? {}; if (!tab) return; clearOpen(); setStart(s => ({ n: s.n + 1, tab, pick })) }
    window.addEventListener('u2:ranks-open', on)
    return () => window.removeEventListener('u2:ranks-open', on)
  }, [])
  return <AppLeaderboardsWeb key={start.n} {...props} startTab={start.tab} startPick={start.pick} />
}
