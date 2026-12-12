import { useEffect, useState } from 'react'
import { adConsentOn, adEmailShare, adEmailOf, setAdEmailShare } from '../lib/adConsent'
import './adConsent.css'

// RELEVANT ADS: the one-time ask (website only, lib/adConsent.js). It sits on Home, once he's signed in,
// at most once a tab, and only when nothing else is open (sign-in, the username sheet, the tutorial, a
// tournament room, a menu). His answer goes on the account, so it never comes back; closing it without
// answering isn't an answer, so it can come back next visit.
const SEEN = 'bap_adconsent_seen'
const seenThisSession = () => { try { return sessionStorage.getItem(SEEN) === '1' } catch { return false } }
const markSeen = () => { try { sessionStorage.setItem(SEEN, '1') } catch {} }
// anything else open over the page: wait for it to go
const BUSY = '[role="dialog"]:not(.adc-modal), [aria-modal="true"]:not(.adc-modal), .auth-overlay:not(.adc-overlay), .ag-menu-overlay, .sh-sheet-overlay, .bt-sheet-overlay, .tut-tour, .tut-coach, .ag-levelup, .ag-ring, .modal-overlay, .share-overlay, .htp-overlay'

export default function AdConsentPrompt({ user }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const wanted = !!user && adConsentOn() && adEmailShare(user) === undefined && !!adEmailOf(user)

  useEffect(() => {
    if (!wanted || open || seenThisSession()) return
    // a calm moment: a couple of seconds on Home with nothing else open
    let calm = 0
    const t = setInterval(() => {
      if (document.querySelector(BUSY) || document.visibilityState !== 'visible') { calm = 0; return }
      if (++calm >= 2) { clearInterval(t); markSeen(); setOpen(true) }
    }, 900)
    return () => clearInterval(t)
  }, [wanted, open])

  useEffect(() => {
    if (!open) return
    const key = e => { if (e.key === 'Escape' && !busy) setOpen(false) }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open, busy])

  if (!open || !user) return null
  const choose = async on => {
    setBusy(true); setErr(null)
    const e = await setAdEmailShare(on)
    setBusy(false)
    if (e) { setErr('Couldn\'t save that. Try again.'); return }
    setOpen(false)
  }

  return (
    <div className="auth-overlay adc-overlay" onClick={e => { if (e.target === e.currentTarget && !busy) setOpen(false) }}>
      <div className="auth-modal adc-modal" role="dialog" aria-modal="true" aria-labelledby="adc-title">
        <button type="button" className="auth-close" aria-label="Close" onClick={() => setOpen(false)} disabled={busy}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
        <div className="auth-logo adc-title" id="adc-title">Relevant ads</div>
        <p className="adc-copy">Share a scrambled (hashed) version of your account email with our ad partner so the ads you see are more relevant. Your email itself is never shared, and the game works the same either way.</p>
        <p className="adc-copy adc-note">You can change this any time in Profile.</p>
        {err && <div className="auth-error" role="alert">{err}</div>}
        <div className="adc-btns">
          <button type="button" className="adc-btn" onClick={() => choose(true)} disabled={busy}>Allow</button>
          <button type="button" className="adc-btn" onClick={() => choose(false)} disabled={busy}>No thanks</button>
        </div>
      </div>
    </div>
  )
}

// Profile → account: the same choice as a switch (website only, while the feature is on)
export function AdConsentToggle({ user }) {
  const [on, setOn] = useState(() => adEmailShare(user) === true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  useEffect(() => { setOn(adEmailShare(user) === true) }, [user])
  if (!user || !adConsentOn()) return null
  const flip = async () => {
    const next = !on
    setOn(next); setBusy(true); setErr(null)
    const e = await setAdEmailShare(next)
    setBusy(false)
    if (e) { setOn(!next); setErr('Couldn\'t save that. Try again.') }
  }
  const email = adEmailOf(user)
  return (
    <div className="adc-setting">
      <button type="button" className={`sx-row adc-row${on ? ' is-on' : ''}`} role="switch" aria-checked={on} onClick={flip} disabled={busy || (!email && !on)}>
        <span className="sx-txt"><b>Relevant ads</b><small>{email ? 'Share a hashed (scrambled) version of your email with our ad partner. Your email itself is never shared.' : 'Add an email to use this.'}</small></span>
        <span className="ag-sound-switch" aria-hidden="true"><span className="ag-sound-knob" /></span>
      </button>
      {err && <div className="auth-error" role="alert">{err}</div>}
    </div>
  )
}
