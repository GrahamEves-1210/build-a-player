import { useEffect } from 'react'
import Wordmark from '../../Wordmark'
import { IconClose } from '../icons'

// The app's sign-in is the website's sign-in (owner 12-19: "the app ui style diverges from the website"): AuthModal's
// own sheet, the wordmark small, a plain title, the brand keys and the form (auth-v2.css). AuthModal routes the app
// here with the same form; this file only gives it the website's frame.
const TITLE = { 'SIGN IN': 'Sign in', 'CREATE ACCOUNT': 'Create your account', 'RESET PASSWORD': 'Reset your password' }

export default function AuthDrawer({ title, onClose, children }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="auth-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={`auth-modal${title === 'CREATE ACCOUNT' ? ' auth-modal--signup' : ''}`}>
        <button className="auth-close" onClick={onClose} aria-label="Close">
          <IconClose size={18} />
        </button>
        <div className="auth-logo"><Wordmark /></div>
        <h2 className="auth-title">{TITLE[title] ?? title}</h2>
        {children(onClose)}
      </div>
    </div>
  )
}
