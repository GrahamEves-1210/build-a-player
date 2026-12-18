import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { track } from '../lib/track'
import { supabase } from '../lib/supabase'
import { signInWithDiscord, signInWithApple } from '../lib/discord'
import { IconDiscord } from './Navbar'
import { LIVE_HTTP } from '../lib/liveUrl'
import { nameFlagged } from '../lib/chat'
import Wordmark from './Wordmark'
import { IS_APP } from '../lib/platform'
import { IconClose } from './app/icons'
import './app/auth-v2.css'
// the app's sheet (UI2, phase 3C: the same form in the kit's notched drawer, ui2/AuthDrawer.jsx), loaded only in the app
const AuthDrawer = IS_APP ? lazy(() => import('./app/ui2/AuthDrawer')) : null

// Supabase requires an email internally — we derive one from the username silently
const toEmail = (username) => `${username.trim().toLowerCase()}@buildaplayer.app`

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// COPPA: a neutral age question before an account is made (month + year, nothing
// hinting at the answer). Under 13 can't make one, and that sticks on this device so
// going back and picking another year doesn't get round it. The birthday isn't saved.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const THIS_YEAR = new Date().getFullYear()
// The list starts 5 years back, not at this year: a phone's year wheel opens on the first year and
// closing it picks that one, so one tap of Done answered "born this year" and locked the device out
// for good. Every under-13 year is still on the list (the question stays neutral).
const YEARS = Array.from({ length: 90 }, (_, i) => THIS_YEAR - 5 - i)
const U13_KEY = 'bap_u13'
// The lock holds for a day: a misclick doesn't shut a device out for good, and a real 12-year-old
// can't just answer again straight away. (It's saved as the time it was set; the old '1' from
// before this, which never ran out, is treated as run out, so those devices get back in.)
const U13_MS = 24 * 60 * 60 * 1000
const isU13Device = () => {
  try {
    const at = Number(localStorage.getItem(U13_KEY))
    if (at > 1 && Date.now() - at < U13_MS) return true
    localStorage.removeItem(U13_KEY)
    return false
  } catch { return false }
}
const under13 = (m, y) => {
  const now = new Date()
  const age = now.getFullYear() - y - (now.getMonth() < m ? 1 : 0)
  return age < 13
}

export default function AuthModal({ onClose, onAuth }) {
  // the bottom ad rail (and the taller unit Playwire sometimes stacks there) sits under the sheet while it's open, never
  // over the form on a phone (owner 12-16). Its own inline z-index can carry !important, so it is lowered by hand and put
  // back as it was when the sheet closes; a rail that loads while the sheet is up is caught too
  useEffect(() => {
    const SEL = '[id^="pw-oop-bottom_rail"], .st-adunit-ad', saved = new Map()
    const lower = () => document.querySelectorAll(SEL).forEach(el => {
      if (!saved.has(el)) saved.set(el, [el.style.getPropertyValue('z-index'), el.style.getPropertyPriority('z-index')])
      el.style.setProperty('z-index', '1000', 'important')
    })
    lower()
    const mo = new MutationObserver(lower); mo.observe(document.body, { childList: true })
    return () => { mo.disconnect(); saved.forEach(([v, pr], el) => { if (v) el.style.setProperty('z-index', v, pr); else el.style.removeProperty('z-index') }) }
  }, [])
  const [tab, setTab]                 = useState('signin')
  const [username, setUsername]       = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [password, setPassword]       = useState('')
  const [error, setError]             = useState(null)
  const [loading, setLoading]         = useState(false)
  const [bMonth, setBMonth]           = useState('')
  const [bYear, setBYear]             = useState('')
  const [blocked, setBlocked]         = useState(isU13Device)

  // sign-up only: the birthday has to be filled and 13+ (the Apple / Discord buttons too,
  // since on this tab they make the account)
  const ageOk = () => {
    if (tab !== 'signup') return true
    if (blocked) return false
    if (bMonth === '' || bYear === '') { setError('Please enter your birthday.'); return false }
    if (under13(Number(bMonth), Number(bYear))) {
      try { localStorage.setItem(U13_KEY, String(Date.now())) } catch {}
      setBlocked(true); setError(null)
      return false
    }
    return true
  }

  // App: Discord finishes outside this sheet (in-app browser → back to the app),
  // so close on the sign-in it brings back, and stop "loading" if the browser is dismissed
  const discordPending = useRef(false)
  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user && discordPending.current) { discordPending.current = false; onAuth?.(session.user); onClose?.() }
    })
    const done = () => setLoading(false)
    window.addEventListener('bap:oauth-closed', done)
    return () => { subscription.unsubscribe(); window.removeEventListener('bap:oauth-closed', done) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => { setError(null); setSent(false) }
  // forgot password: the live server emails a reset link to the account's contact email
  const [forgot, setForgot] = useState(false)
  const [sent, setSent] = useState(false)
  const sendReset = async e => {
    e.preventDefault()
    if (!/^[a-zA-Z0-9_-]+$/.test(username.trim())) { setError('Enter your username.'); return }
    setLoading(true); setError(null)
    try {
      const r = await fetch(`${LIVE_HTTP}/api/reset-request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: username.trim() }) })
      if (!r.ok) throw new Error()
      setSent(true)
    } catch { setError("Couldn't send that right now. Try again in a minute.") }
    setLoading(false)
  }

  const handleDiscord = async () => {
    if (!supabase || !ageOk()) return
    setLoading(true); setError(null)
    discordPending.current = true
    const { error } = await signInWithDiscord()   // leaves for Discord on success
    if (error) { discordPending.current = false; setError('Could not reach Discord. Try again.'); setLoading(false) }
  }

  // Sign in with Apple, the same round trip as Discord (the website leaves for Apple;
  // the app opens its in-app browser)
  const handleApple = async () => {
    if (!supabase || !ageOk()) return
    setLoading(true); setError(null)
    discordPending.current = true
    const { error } = await signInWithApple()
    if (error) { discordPending.current = false; setError('Could not reach Apple. Try again.'); setLoading(false) }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!supabase) { setError('Sign in isn\'t available right now. Try again later.'); return }
    if (!username.trim()) { setError('Please enter a username.'); return }
    if (!/^[a-zA-Z0-9_-]+$/.test(username.trim())) {
      setError('Username can only contain letters, numbers, underscores, and hyphens.')
      return
    }
    if (tab === 'signup' && username.trim().length > 20) { setError('Usernames are 20 characters at most.'); return }
    if (tab === 'signup' && nameFlagged(username.trim())) { setError('Pick a different username.'); return }
    if (tab === 'signup' && !EMAIL_RE.test(contactEmail.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (!ageOk()) return
    setLoading(true)
    setError(null)

    const email = toEmail(username)

    if (tab === 'signin') {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setError(
          error.message === 'Invalid login credentials' ? 'Username or password is incorrect.' :
          error.message.toLowerCase().includes('not confirmed') ? 'Account sign-up is not complete. Please try creating your account again.' :
          error.message.toLowerCase().includes('validate email') ? 'Username can only contain letters, numbers, underscores, and hyphens.' :
          'Couldn\'t sign in. Try again.'
        )
        setLoading(false)
        return
      }
      track('signin', { userId: data.user?.id ?? null })
      onAuth(data.user)
      onClose()
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username: username.trim(), contact_email: contactEmail.trim() } },
      })
      if (error) {
        setError(error.message.includes('already registered')
          ? 'That username is already taken.'
          : /password/i.test(error.message) ? 'Password must be at least 6 characters.' : 'Couldn\'t create the account. Try again.')
        setLoading(false)
        return
      }
      track('signup', { userId: data.user?.id ?? null })
      // (the contact email is saved with the account's own sign-in data above: private to the
      // player and the server, never on the public accounts row; lib/contactEmail.js)
      onAuth(data.user)
      onClose()
    }
    setLoading(false)
  }

  // the form and the keys under the title: the same in the website's modal and the app's drawer (close: the sheet's own)
  const content = close => (
    <>
          {tab === 'signup' && blocked ? (
            <p className="auth-forgot-note">Sorry, you need to be 13 or older to make an account. You can still play as a guest.</p>
          ) : (<>
          {tab === 'signup' && (
            <div className="auth-field auth-bday">
              <label className="auth-label">Birthday</label>
              <div className="auth-bday-row">
                <select className="auth-input" aria-label="Birth month" value={bMonth} onChange={e => setBMonth(e.target.value)}>
                  <option value="" disabled>Month</option>
                  {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
                </select>
                <select className="auth-input" aria-label="Birth year" value={bYear} onChange={e => setBYear(e.target.value)}>
                  <option value="" disabled>Year</option>
                  {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
          )}

          <button type="button" className="auth-apple" onClick={handleApple} disabled={loading}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.86-.76-1.47.02-2.83.86-3.59 2.17-1.53 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.24 2.73 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.28-.88-2.3-3.5zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.68-.92 2.67.97.08 1.96-.49 2.56-1.22z"/></svg>
            <span>Continue with Apple</span>
          </button>
          {/* In the app, Discord opens in an in-app browser and returns to the app (lib/appAuth.js) */}
          <button type="button" className="auth-discord" onClick={handleDiscord} disabled={loading}>
            <IconDiscord />
            <span>Continue with Discord</span>
          </button>
          <div className="auth-discord-note">Also joins you to the Build-A-Player Discord</div>
          <div className="auth-or"><span>or</span></div>

          {forgot ? (
            <form className="auth-form" onSubmit={sendReset}>
              {sent ? (
                <p className="auth-forgot-note">If <b>{username.trim()}</b> has an email on file, a reset link is on its way. Check your inbox (and spam) for an email from Build-A-Player.</p>
              ) : (
                <>
                  <p className="auth-forgot-note">Enter your username. We'll email a reset link to the address you signed up with.</p>
                  <div className="auth-field">
                    <label className="auth-label">Username</label>
                    <input className="auth-input" type="text" placeholder="YourUsername" value={username} onChange={e => setUsername(e.target.value)}
                      required autoComplete="username" autoCapitalize="none" inputMode="text" style={{ touchAction: 'manipulation' }} />
                  </div>
                  {error && <div className="auth-error">{error}</div>}
                  <button className="auth-submit" type="submit" disabled={loading}>{loading ? 'Please wait…' : 'Email me a reset link'}</button>
                </>
              )}
              <button type="button" className="auth-forgot" onClick={() => { setForgot(false); reset() }}>Back to sign in</button>
            </form>
          ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label className="auth-label">Username</label>
              <input
                className="auth-input"
                type="text"
                placeholder="YourUsername"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                autoComplete="username"
                autoCapitalize="none"
                inputMode="text"
                style={{ touchAction: 'manipulation' }}
              />
            </div>

            {tab === 'signup' && (
              <div className="auth-field">
                <label className="auth-label">Email</label>
                <input
                  className="auth-input"
                  type="email"
                  placeholder="you@example.com"
                  value={contactEmail}
                  onChange={e => setContactEmail(e.target.value)}
                  required
                  autoComplete="email"
                  style={{ touchAction: 'manipulation' }}
                />
              </div>
            )}

            <div className="auth-field">
              <div className="auth-label-row">
                <label className="auth-label">Password</label>
                {tab === 'signin' && <button type="button" className="auth-forgot auth-forgot--inline" onClick={() => { setForgot(true); reset() }}>Forgot password?</button>}
              </div>
              <input
                className="auth-input"
                type="password"
                placeholder={tab === 'signup' ? 'Min. 6 characters' : '••••••••'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                style={{ touchAction: 'manipulation' }}
              />
            </div>

            {error && <div className="auth-error">{error}</div>}

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? 'Please wait…' : tab === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
          )}
          </>)}
          {!forgot && (
            <p className="auth-switch">
              {tab === 'signin' ? 'New to Build-A-Player?' : 'Already have an account?'}{' '}
              <button type="button" onClick={() => { setTab(tab === 'signin' ? 'signup' : 'signin'); setForgot(false); reset() }}>{tab === 'signin' ? 'Create an account' : 'Sign in'}</button>
            </p>
          )}
          {/* the app: a guest's Profile tab opens this sheet, so settings and sound are reachable from it too (Home v2 has
              no gear, owner 12-15) */}
          {IS_APP && <button type="button" className="auth-forgot auth-settings" onClick={() => { close(); setTimeout(() => window.dispatchEvent(new CustomEvent('bap:menu')), 0) }}>Settings and sound</button>}
    </>
  )
  if (IS_APP) {
    return (
      <Suspense fallback={null}>
        <AuthDrawer title={forgot ? 'RESET PASSWORD' : tab === 'signin' ? 'SIGN IN' : 'CREATE ACCOUNT'} onClose={onClose}>{content}</AuthDrawer>
      </Suspense>
    )
  }

  return (
    <div className="auth-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={`auth-modal${tab === 'signup' ? ' auth-modal--signup' : ''}`}>
        <button className="auth-close" onClick={onClose} aria-label="Close">
          <IconClose size={18} />
        </button>

        {/* (a conventional sign-in sheet, owner 12-16: the wordmark small, a plain title, brand buttons, the form, and the
            switch to the other form as a line at the foot in place of the two tabs at the top) */}
        <div className="auth-logo"><Wordmark /></div>
        <h2 className="auth-title">{forgot ? 'Reset your password' : tab === 'signin' ? 'Sign in' : 'Create your account'}</h2>

        {content(onClose)}
      </div>
    </div>
  )
}
