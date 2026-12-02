import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { sideOf } from '../../lib/challenge'
import { sfx, victory } from '../../lib/juice'
import './friends.css'

// A friend challenge's build is in (App.jsx SUBMIT BUILD): the result when his was in first, else what's next.
// The overall shown is the server's (live/src/challenge.js scoreBuild), not the phone's.
export default function ChallengeEnd({ end, uid, me = 'Guest', onFriends }) {
  const r = end.row, s = r && uid ? sideOf(r, uid) : null
  const done = r?.status === 'done' && s
  useEffect(() => { if (done) { if (s.won) victory?.(); else sfx('deny') } else if (!end.err) sfx('complete') }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const vs = s?.other.username ?? 'your friend'
  return createPortal(
    <div className="fc-end-wrap" role="dialog" aria-modal="true" aria-label="Friend challenge">
      <div className={`fc-end${done ? (s.won ? ' is-won' : ' is-lost') : ''}`}>
        <span className="ag-eyebrow">FRIEND CHALLENGE · {String(r?.pos ?? '').toUpperCase()} · VS {vs.toUpperCase()}</span>
        {end.err ? <>
          <h2 className="fc-end-title">Not sent</h2>
          <p className="fc-end-txt">{end.err}</p>
        </> : done ? <>
          <h2 className="fc-end-title">{s.won ? me : vs} wins</h2>
          <div className="fc-end-score">
            <span><b>{s.mine}</b><small>{me.toUpperCase()}</small></span>
            <i>–</i>
            <span><b>{s.theirs}</b><small>{vs.toUpperCase()}</small></span>
          </div>
          {s.rating != null && <p className="fc-end-txt">{s.rating >= 0 ? '+' : ''}{s.rating} rating</p>}
        </> : <>
          <h2 className="fc-end-title">{me}: {s?.mine ?? '–'} OVR is in</h2>
          <p className="fc-end-txt">Waiting on {vs}'s build. The result lands in Profile, under Friends.</p>
        </>}
        <button className="ag-btn ag-btn--gold fc-end-go" onClick={onFriends}>FRIENDS</button>
      </div>
    </div>,
    document.body,
  )
}
