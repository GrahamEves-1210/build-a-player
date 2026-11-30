import { useEffect, useRef, useState } from 'react'
import { useProgress } from '../../lib/progress'
import { useReferral, shareInvite, inviteUrl, REFERRAL_COINS, REFERRAL_CAP } from '../../lib/referral'
import { IS_APP } from '../../lib/platform'
import { haptic } from '../../lib/juice'
import { IconSend } from './icons'
import '../../app-shop.css'

// Invite a friend (lib/referral.js): the Shop's "Get coins" list and the Profile. Hidden until
// supabase/referrals.sql is run (the server doesn't answer, so there's nothing to show).
const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
const shown = url => url.replace(/^https?:\/\//, '')

// panel: on its own (the Profile), in the Shop list's panel
export default function InviteCoins({ name = 'Guest', panel = false }) {
  const p = useProgress()
  const uid = p.signedIn ? (p.user?.id ?? null) : null
  const r = useReferral(uid)
  const [said, setSaid] = useState('')
  const t = useRef(0)
  useEffect(() => () => clearTimeout(t.current), [])
  if (!r) return null
  const wrap = body => (panel ? <div className="prf-invite sh-earn"><div className="sh-section">{body}</div></div> : <div className="sh-section">{body}</div>)

  const coins = r.coins ?? REFERRAL_COINS, cap = r.cap ?? REFERRAL_CAP
  if (r.guest || !uid) {
    return (
      wrap(
        <button className="sh-free sh-invite" onClick={signIn}>
          <span className="sh-chest"><IconSend size={22} /></span>
          <span>
            <span className="sh-free-title">INVITE A FRIEND</span>
            <span className="sh-free-sub">Sign in to get an invite link · {coins} coins each</span>
          </span>
          <span className="sh-free-go is-quiet">SIGN IN</span>
        </button>
      )
    )
  }
  if (!r.code) return null

  const paid = Math.min(cap, r.paid ?? 0), waiting = Math.max(0, (r.joined ?? 0) - (r.paid ?? 0))
  const full = paid >= cap
  const touch = IS_APP || (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches && !!navigator.share)
  const go = async () => {
    if (full) return
    const how = await shareInvite(r.code, name)
    if (how === 'copied') { haptic('light'); setSaid('copied') }
    else if (how === 'failed') setSaid('failed')
    else return
    clearTimeout(t.current)
    t.current = setTimeout(() => setSaid(''), 2600)
  }
  const sub = full
    ? `${cap} of ${cap} friends played a season · invite rewards are maxed`
    : `${coins} coins each when a friend plays a first season · ${paid} of ${cap} paid`
  return wrap(
    <>
      <button className={`sh-free sh-invite${full ? ' is-claimed' : ''}`} onClick={go} aria-label={full ? 'Invite rewards maxed' : `Share ${name}'s invite link`}>
        <span className="sh-chest"><IconSend size={22} /></span>
        <span style={{ minWidth: 0 }}>
          <span className="sh-free-title">INVITE A FRIEND</span>
          <span className="sh-free-sub">{sub}</span>
        </span>
        <span className="sh-free-go">{full ? 'DONE' : said === 'copied' ? 'COPIED' : touch ? 'SHARE' : 'COPY LINK'}</span>
      </button>
      {!full && (
        <p className="sh-invite-line">
          <span className="sh-invite-url">{shown(inviteUrl(r.code))}</span>
          {said === 'failed' ? <span>Couldn't copy. Select the link above.</span>
            : waiting > 0 ? <span>{waiting} signed up, waiting on a first season</span> : null}
        </p>
      )}
      {r.by && r.mine === 'pending' && (
        <p className="sh-invite-line"><span>Invited by {r.by}. {name}'s first season pays {coins} coins to both accounts.</span></p>
      )}
    </>
  )
}
