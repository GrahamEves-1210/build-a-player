import { useEffect, useRef, useState } from 'react'
import { TUTORIAL_KEY } from './Tutorial'
import './howto-flash.css'

// HOW TO PLAY flashes for a new visitor (owner 12-16: "for new players and not logged in, cause they wouldn't be new
// if they were, flash the how to play for a few seconds or until they click"). New = not signed in, the tutorial
// never finished on this device, and the flash not shown here before. It runs once: about five seconds, or until the
// first click or tap anywhere. Returns the class to put on the button ('' when it isn't flashing).
const SEEN = 'bap_howto_flash'
const FLASH_MS = 5200
const fresh = () => { try { return localStorage.getItem(TUTORIAL_KEY) !== '1' && localStorage.getItem(SEEN) !== '1' } catch { return false } }

let endAt = 0   // when the running flash ends (kept outside the component: Home can mount again mid-flash)

export default function useHowtoFlash(user) {
  const [on, setOn] = useState(() => !user && Date.now() < endAt)
  const who = useRef(user); who.current = user
  // (a beat after Home is up, so a signed-in player's session has had time to load)
  useEffect(() => {
    if (endAt) return
    const t = setTimeout(() => { if (!who.current && !endAt && fresh()) { endAt = Date.now() + FLASH_MS; try { localStorage.setItem(SEEN, '1') } catch {} setOn(true) } }, 900)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => { if (user && on) { endAt = 1; setOn(false) } }, [user, on])
  useEffect(() => {
    if (!on) return
    const stop = () => { endAt = 1; setOn(false) }
    const t = setTimeout(stop, Math.max(0, endAt - Date.now()))
    window.addEventListener('pointerdown', stop, { capture: true, once: true })
    return () => { clearTimeout(t); window.removeEventListener('pointerdown', stop, { capture: true }) }
  }, [on])
  return on ? ' is-flash' : ''
}
