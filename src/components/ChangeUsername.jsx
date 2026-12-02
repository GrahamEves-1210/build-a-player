import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase'
import { getUsername } from '../lib/discord'
import { nameProblem, nextRename, renameDate, RENAME_DAYS } from '../../functions/api/_usernameRules'

// Profile → ACCOUNT: the account's username, and CHANGE (owner 12-02). The sheet checks the name as it's typed
// (the sign-up rules, then whether another account has it) and saves through functions/api/change-username.js,
// once every 30 days. After a change the session is refreshed, so every screen picks up the new name.
export default function ChangeUsername({ user }) {
  const current = getUsername(user) || ''
  const next = nextRename(user?.app_metadata?.username_changed_at)
  const loginName = !!user?.email?.endsWith('@buildaplayer.app')
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [taken, setTaken] = useState(null)       // null: not checked yet; true / false
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const seq = useRef(0)

  const problem = name ? nameProblem(name, current) : null
  const sameName = !!name && name.toLowerCase() === current.toLowerCase() && name !== current   // a new spelling of the same name

  // is it free? (case-insensitive, any other account; asked a beat after typing stops)
  useEffect(() => {
    setTaken(null)
    if (!open || !name || problem || sameName || !supabase) return
    const id = ++seq.current
    const t = setTimeout(async () => {
      const { data, error: e } = await supabase.from('accounts').select('id').ilike('username', name.replace(/[\\%_]/g, '\\$&')).neq('id', user.id).limit(1)
      if (id === seq.current && !e) setTaken(!!data?.length)
    }, 350)
    return () => clearTimeout(t)
  }, [name, open, problem, sameName, user?.id])

  if (!user) return null

  const close = () => { if (!busy) { setOpen(false); setName(''); setError(null) } }
  const status = error ? { bad: true, text: error }
    : name === current ? null
    : problem ? { bad: true, text: problem }
    : taken ? { bad: true, text: 'That name is taken. Try another.' }
    : name && (taken === false || sameName) ? { bad: false, text: `${name} is available.` }
    : name ? { bad: false, text: 'Checking…', wait: true } : null
  const canSave = !!name && !problem && (taken === false || sameName) && !busy

  const save = async e => {
    e.preventDefault()
    if (!canSave) return
    setBusy(true); setError(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/change-username`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token ?? ''}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: name.trim() }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setError(body.error || 'Could not save that. Try again.'); setBusy(false); return }
      await supabase.auth.refreshSession().catch(() => {})   // every screen picks up the new name (and the login, for a username account)
      setDone(body.username)
      setBusy(false); setOpen(false); setName('')
    } catch {
      setError('Could not reach the server. Try again.')
      setBusy(false)
    }
  }

  return (
    <>
      <div className="cu-row">
        <div className="cu-who">
          <span className="cu-lbl">USERNAME</span>
          <span className="cu-name">{current || 'Not set'}</span>
        </div>
        <button type="button" className="cu-change" disabled={!!next} onClick={() => { setOpen(true); setDone(null); setName(current) }}>CHANGE</button>
      </div>
      {done && <div className="prf-pw-success">Username changed to {done}.{loginName ? ' Sign in with it from now on.' : ''}</div>}
      {next && !done && <div className="cu-note">You can change it again on {renameDate(next)}.</div>}

      {/* on the page itself: the account panel's entrance animation would otherwise hold the sheet inside it */}
      {open && createPortal(
        <div className="auth-overlay un-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="auth-modal cu-sheet" role="dialog" aria-labelledby="cu-title">
            <button className="auth-close" onClick={close} aria-label="Close">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M1 1l12 12M13 1L1 13" /></svg>
            </button>
            <div className="auth-logo" id="cu-title">Change username</div>
            <p className="un-sub">Once every {RENAME_DAYS} days.{loginName ? ' You\'ll sign in with the new name.' : ''} Leaderboards and friends show it right away.</p>
            <form className="auth-form" onSubmit={save}>
              <div className="auth-field">
                <label className="auth-label" htmlFor="cu-input">New username</label>
                <input
                  id="cu-input"
                  className="auth-input"
                  type="text"
                  value={name}
                  onChange={e => { setName(e.target.value.replace(/\s/g, '').slice(0, 24)); setError(null) }}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoFocus
                  style={{ touchAction: 'manipulation' }}
                />
                <div className="cu-meta"><span>3 to 20 letters, numbers, _ or -</span><span>{name.length}/20</span></div>
              </div>
              {status && <div className={`cu-status ${status.bad ? 'is-bad' : status.wait ? 'is-wait' : 'is-ok'}`} role="status">{status.text}</div>}
              <button className="auth-submit" type="submit" disabled={!canSave}>{busy ? 'Saving…' : 'SAVE'}</button>
            </form>
            <button type="button" className="un-pick" onClick={close} disabled={busy}>Cancel</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
