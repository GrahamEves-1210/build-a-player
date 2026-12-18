import { useState } from 'react'
import { AnimatePresence, motion as m } from 'motion/react'
import { haptic } from '../../lib/juice'
import { NOTIF_KINDS, notifPrefs, setNotifPref } from '../../lib/notify'
import { contactEmailOf, saveContactEmail, maskEmail } from '../../lib/contactEmail'
import { useProgress } from '../../lib/progress'
import { IS_APP } from '../../lib/platform'
import { EASE_OUT } from '../../lib/motion'

// The More sheet's pieces that open past its one list (AppMenu.jsx): the reset email's form, the notifications
// (the app) and the help questions. Every line is the More sheet's own row: the name at the left, the value or the
// switch at the right (menu-v2.css)

const FAQ = [
  ['How do I save my builds and seasons?', `Sign in. Seasons, cards, coins and your Career save to your account${IS_APP ? ' and follow you between the app and the website' : ''}.`],
  ['What is Sandbox?', 'Change any player\'s ratings and build whoever you want. Sandbox seasons are just for fun: they don\'t save or reach the leaderboards.'],
  ['How do I get coins?', 'Seasons, wins, titles and awards pay coins, and so do missions, login streaks, new cards, levels, the daily drop and up to 3 videos a day in the shop\'s Get Coins tab.'],
  ['How do I cancel BAP Pro?', 'Pro is billed through Stripe on build-a-player.com. Sign in there, open the profile and choose Manage subscription.'],
  ['Something broke. What do I do?', 'Send it through Contact us on the More menu with what you tapped and what happened. Screenshots help in the Discord.'],
]

export const Chev = () => <svg className="mm-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 5 16 12 9 19" /></svg>

// a switch line: the name, the switch. On or off is the switch's own fill and knob
export function Toggle({ label, on, onFlip }) {
  return (
    <button className={`bap-row mm-row mm-switch${on ? ' is-on' : ''}`} role="switch" aria-checked={on} onClick={() => onFlip(!on)}>
      <span className="bap-row-title">{label}</span>
      <span className="ag-sound-switch" aria-hidden="true"><span className="ag-sound-knob" /></span>
    </button>
  )
}

// a line that opens something: the name, what's there now (a date, an email), the arrow
export function Line({ label, value, tone = '', valueTone = '', onClick, arrow = true }) {
  return (
    <button className={`bap-row mm-row${tone ? ` mm-row--${tone}` : ''}`} onClick={onClick}>
      <span className="bap-row-title">{label}</span>
      <span className="mm-end">{value && <small className={valueTone ? `is-${valueTone}` : ''}>{value}</small>}{arrow && <Chev />}</span>
    </button>
  )
}

// Account → the email password resets go to (lib/contactEmail.js)
export function ResetEmail() {
  const user = useProgress().user
  const [saved, setSaved] = useState(() => contactEmailOf(user))
  const [open, setOpen] = useState(false)
  const [val, setVal] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async e => {
    e.preventDefault()
    setBusy(true); setErr('')
    const problem = await saveContactEmail(val)
    setBusy(false)
    if (problem) { setErr(problem); return }
    setSaved(val.trim()); setOpen(false); haptic('success')
  }
  return (
    <>
      <button className="bap-row mm-row" onClick={() => { setOpen(o => !o); setVal(saved || ''); setErr('') }} aria-expanded={open}>
        <span className="bap-row-title">Reset email</span>
        <span className="mm-end"><small className={saved ? 'is-plain' : 'is-warn'}>{open ? 'CLOSE' : saved ? maskEmail(saved) : 'ADD'}</small><Chev /></span>
      </button>
      {open && (
        <form className="sx-email-form mm-form" onSubmit={save}>
          <input type="email" value={val} onChange={e => setVal(e.target.value)} placeholder="name@example.com" autoComplete="email" inputMode="email" aria-label="Email for password resets" />
          <button className="ag-btn" type="submit" disabled={busy}>{busy ? 'SAVING…' : 'SAVE'}</button>
          {err && <p className="sx-email-err" role="alert">{err}</p>}
          <p className="sx-email-note">Only used for password resets. Nobody else sees it.</p>
        </form>
      )}
    </>
  )
}

export const notifsOn = () => { const p = notifPrefs(); return NOTIF_KINDS.filter(k => p[k.id]).length }

// the app: what the phone is told about
export function AlertsView() {
  const [notifs, setNotifs] = useState(notifPrefs)
  const flip = async (id, on) => { setNotifs(n => ({ ...n, [id]: on })); await setNotifPref(id, on); setNotifs(notifPrefs()) }
  return (
    <div className="bap-list mm-list">
      {NOTIF_KINDS.map(k => <Toggle key={k.id} label={k.label} on={!!notifs[k.id]} onFlip={v => flip(k.id, v)} />)}
    </div>
  )
}

// Help: the questions players ask, each opening in place
export function HelpView() {
  const [faq, setFaq] = useState(null)
  return (
    <>
      <div className="bap-list mm-list">
        {FAQ.map(([q, a], i) => (
          <div key={q} className={`mm-faq${faq === i ? ' is-open' : ''}`}>
            <button className="bap-row mm-row" aria-expanded={faq === i} onClick={() => setFaq(faq === i ? null : i)}>
              <span className="mm-q">{q}</span>
              <span className="mm-end" aria-hidden="true">{faq === i ? '−' : '+'}</span>
            </button>
            <AnimatePresence initial={false}>
              {faq === i && (
                <m.div key="a" className="sx-answer-wrap" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: EASE_OUT }}>
                  <p className="mm-answer">{a}</p>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
      {/* the fan-made line (App Store review asked about affiliation; polish 12-02) */}
      {IS_APP && <p className="mm-fan">Build-A-Player is a fan-made game by Playmaker Games. Not affiliated with, endorsed by or sponsored by any league, team, players' association or player.</p>}
    </>
  )
}
