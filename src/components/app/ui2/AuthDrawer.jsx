import { useCallback, useEffect, useRef, useState } from 'react'
import { DrawerSheet } from './kit'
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
      {children(close)}
    </DrawerSheet>
  )
}
