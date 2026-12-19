import { useCallback, useEffect, useRef, useState } from 'react'
import { DrawerSheet } from './kit'
import { APP_CLEAN } from '../../../lib/appClean'
import { useProgress } from '../../../lib/progress'
import { IconProfile } from '../icons'
import './overlays.css'

// The app's sign-in sheet (UI2, phase 3C): AuthModal's own form and keys (Sign in with Apple first, then Discord, then
// the username and password) in the kit's notched drawer. AuthModal routes the app here; the website keeps its modal.
// The drawer slides out before the sheet is unmounted (onClose waits for it), except when signing in closes it.
export default function AuthDrawer({ title, onClose, children }) {
  const [open, setOpen] = useState(true)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const close = useCallback(() => {
    setOpen(false)
    clearTimeout(timer.current)
    timer.current = setTimeout(onClose, 260)
  }, [onClose])
  return (
    <DrawerSheet open={open} onClose={close} title={title} className="u2-auth">
      {APP_CLEAN && <GuestLine />}
      {children(close)}
    </DrawerSheet>
  )
}

// (the clean look, owner 12-18: the sheet is a Guest's PROFILE tab, so it opens on who is playing: the Guest and his level)
function GuestLine() {
  const p = useProgress()
  if (p.signedIn) return null
  return (
    <div className="u3-auth-me">
      <span className="u3-auth-ring" aria-hidden="true"><IconProfile size={24} /></span>
      <span className="u3-auth-who"><b>Guest</b><small>Level {p.lvl.level}</small></span>
    </div>
  )
}
