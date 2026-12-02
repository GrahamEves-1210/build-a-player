import { useCallback, useEffect, useState } from 'react'
import { SkRows } from './Skeleton'
import { NameTag, AvatarBadge } from './NameTag'
import { IconCheck, IconClose, IconArrow, IconSend } from './icons'
import { getUsername } from '../../lib/discord'
import { loadFriends, searchPlayers, sendFriendRequest, respondToRequest } from '../../lib/friends'
import { loadChallenges, sendChallenge, answerChallenge, sideOf, settleChallenge, CHALLENGE_POS } from '../../lib/challenge'
import FriendProfile from './FriendProfile'
import './friends.css'
import EmptyState, { Mascot } from './EmptyState'

// Profile → Friends: your friends (tap one for their profile), requests waiting
// on you, and adding someone by username. Same friend list as the Blacktop 1v1
// lobby (VersusLobby), so a friend added in either place shows in both.

const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))

export default function FriendsSection({ user, isBucket = false }) {
  const uid = user?.id ?? null
  const myName = getUsername(user) || 'Player'
  const [list, setList] = useState({ friends: [], incoming: [], outgoing: [] })
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState(false)
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)   // null = no search yet
  const [searching, setSearching] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(null)         // id of the row being worked on
  const [open, setOpen] = useState(null)         // the friend whose profile is open
  // friend challenges (lib/challenge.js; football only): mine, and the friend whose position pick is open
  const [chals, setChals] = useState([])
  const [picking, setPicking] = useState(null)
  const canChallenge = !isBucket

  const refresh = useCallback(async () => {
    if (!uid) return
    try {
      setList(await loadFriends(uid))
      setLoadErr(false)
    } catch { setLoadErr(true) }
    // (a table the live DB doesn't have yet answers an error: no challenges, nothing else changes)
    if (!isBucket) loadChallenges(uid).then(l => { setChals(l); l.forEach(r => settleChallenge(r, uid)) }, () => setChals([]))
    setLoading(false)
  }, [uid, isBucket])

  useEffect(() => {
    if (!uid) return
    setLoading(true)
    refresh()
    const onVis = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [uid, refresh])

  if (!uid) {
    return (
      <section className="fr-section" aria-labelledby="fr-title">
        <div className="fr-head"><h2 className="fr-title" id="fr-title">FRIENDS</h2></div>
        <div className="fr-guest">
          <span className="fr-guest-ico"><svg viewBox="-24 -60 48 62" width="34" height="44" aria-hidden="true"><Mascot h={58} /></svg></span>
          <span className="fr-guest-txt">Sign in to add friends, see their best builds and play them 1v1.</span>
          <button className="ag-btn fr-guest-btn" onClick={signIn}>SIGN IN</button>
        </div>
      </section>
    )
  }

  async function search(e) {
    e?.preventDefault()
    const term = q.trim()
    if (!term) return
    setSearching(true); setMsg(''); setResults(null)
    try {
      const r = await searchPlayers(term, uid)
      setResults(r)
      if (!r.length) setMsg(term.toLowerCase() === myName.toLowerCase() ? "That's you" : 'No player with that name')
    } catch { setMsg("Couldn't search right now") }
    setSearching(false)
  }

  async function add(p) {
    setBusy(p.id); setMsg('')
    try {
      await sendFriendRequest(uid, myName, p)
      setResults(rs => rs?.map(r => (r.id === p.id ? { ...r, state: 'sent' } : r)))
      setMsg(`Request sent to ${p.username}`)
      refresh()
    } catch (err) { setMsg(`Couldn't send: ${err?.message || 'try again'}`) }
    setBusy(null)
  }

  async function respond(reqId, accept, otherId) {
    setBusy(reqId)
    try {
      await respondToRequest(reqId, accept)
      if (otherId) setResults(rs => rs?.map(r => (r.id === otherId ? { ...r, state: accept ? 'friends' : 'none' } : r)))
      await refresh()
    } catch { setMsg("Couldn't update that request") }
    setBusy(null)
  }

  async function challenge(f, pos) {
    setBusy(`c-${f.id}`); setMsg('')
    try { await sendChallenge(uid, myName, f, pos); setMsg(`Challenge sent to ${f.username}`); setPicking(null); refresh() }
    catch (err) { setMsg(`Couldn't send the challenge: ${err?.message || 'try again'}`) }
    setBusy(null)
  }
  async function answer(r, status) {
    setBusy(r.id)
    try { await answerChallenge(r.id, status); await refresh(); if (status === 'accepted') play({ ...r, status }) }
    catch { setMsg("Couldn't update that challenge") }
    setBusy(null)
  }
  // the build page, on the challenge's spins (App.jsx)
  function play(r) { window.dispatchEvent(new CustomEvent('bap:challenge-build', { detail: r })) }
  const openTo = new Set(chals.filter(r => r.status === 'pending' || r.status === 'accepted').map(r => sideOf(r, uid).other.id))

  const { friends, incoming, outgoing } = list

  return (
    <section className="fr-section" aria-labelledby="fr-title">
      <div className="fr-head">
        <h2 className="fr-title" id="fr-title">FRIENDS{friends.length > 0 && <span className="fr-count">{friends.length}</span>}</h2>
        {incoming.length > 0 && <span className="fr-badge">{incoming.length} NEW</span>}
      </div>

      {/* Add a friend by username */}
      <form className="fr-search" onSubmit={search} role="search">
        <input
          className="fr-input"
          value={q}
          onChange={e => { setQ(e.target.value); setMsg(''); if (!e.target.value) setResults(null) }}
          placeholder="Add a friend by username"
          aria-label="Search players by username"
          autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="search"
          maxLength={40}
        />
        <button className="ag-btn fr-find" type="submit" disabled={searching || !q.trim()}>{searching ? '…' : 'FIND'}</button>
      </form>
      {msg && <p className="fr-note" role="status">{msg}</p>}
      {results?.length > 0 && (
        <div className="fr-list fr-list--results">
          {results.map(p => (
            <div key={p.id} className="fr-row">
              <AvatarBadge uid={p.id} name={p.username} size={34} />
              <span className="fr-row-name"><NameTag uid={p.id} name={p.username} link={false} /></span>
              {p.state === 'none' && <button className="fr-pill fr-pill--go" onClick={() => add(p)} disabled={busy === p.id} aria-label={`Send ${p.username} a friend request`}><IconSend size={14} /> ADD</button>}
              {p.state === 'sent' && <span className="fr-pill">SENT</span>}
              {p.state === 'friends' && <span className="fr-pill">FRIENDS</span>}
              {p.state === 'incoming' && <button className="fr-pill fr-pill--go" onClick={() => respond(p.reqId, true, p.id)} disabled={busy === p.reqId}>ACCEPT</button>}
            </div>
          ))}
        </div>
      )}

      {/* Requests waiting on me */}
      {incoming.length > 0 && (
        <>
          <div className="fr-sub-head"><span className="ag-eyebrow">REQUESTS</span></div>
          <div className="fr-list">
            {incoming.map(r => (
              <div key={r.id} className="fr-row fr-row--req">
                <AvatarBadge uid={r.from_id} name={r.from_username} size={34} />
                <span className="fr-row-name">
                  <NameTag uid={r.from_id} name={r.from_username || 'Player'} link={false} />
                  <small>wants to be friends</small>
                </span>
                <button className="fr-icon-btn fr-icon-btn--yes" onClick={() => respond(r.id, true)} disabled={busy === r.id} aria-label={`Accept friend request from ${r.from_username || 'player'}`}><IconCheck size={16} /></button>
                <button className="fr-icon-btn" onClick={() => respond(r.id, false)} disabled={busy === r.id} aria-label={`Decline friend request from ${r.from_username || 'player'}`}><IconClose size={16} /></button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Friend challenges: the old Compete, one on one, the same spins for both */}
      {chals.length > 0 && (
        <>
          <div className="fr-sub-head"><span className="ag-eyebrow">CHALLENGES</span></div>
          <div className="fr-list">
            {chals.slice(0, 8).map(r => {
              const s = sideOf(r, uid), pos = String(r.pos).toUpperCase()
              const line = r.status === 'done' ? `${s.won ? 'W' : 'L'} ${s.mine ?? '–'}–${s.theirs ?? '–'} · ${pos}${s.rating != null ? ` · ${s.rating >= 0 ? '+' : ''}${s.rating} rating` : ''}`
                : r.status === 'pending' ? (s.me === 'to' ? `${pos} challenge · same spins for both` : `Sent · waiting for an answer · ${pos}`)
                : !s.built ? `${pos} · same spins for both${s.theyBuilt ? ' · his build is in' : ''}`
                : `${myName}: ${s.mine} OVR in · waiting on his build`
              return (
                <div key={r.id} className={`fr-row fc-row${r.status === 'done' ? (s.won ? ' is-won' : ' is-lost') : ''}`}>
                  <AvatarBadge uid={s.other.id} name={s.other.username} size={34} />
                  <span className="fr-row-name"><NameTag uid={s.other.id} name={s.other.username} link={false} /><small className="fc-line">{line}</small></span>
                  {r.status === 'pending' && s.me === 'to' && <>
                    <button className="fr-pill fr-pill--go" onClick={() => answer(r, 'accepted')} disabled={busy === r.id}>ACCEPT</button>
                    <button className="fr-icon-btn" onClick={() => answer(r, 'declined')} disabled={busy === r.id} aria-label={`Decline ${s.other.username}'s challenge`}><IconClose size={16} /></button>
                  </>}
                  {r.status === 'pending' && s.me === 'from' && <button className="fr-pill fc-go" onClick={() => answer(r, 'cancelled')} disabled={busy === r.id}>CANCEL</button>}
                  {r.status === 'accepted' && !s.built && <button className="fr-pill fr-pill--go" onClick={() => play(r)}>BUILD</button>}
                  {r.status === 'done' && <span className={`fc-res${s.won ? ' is-won' : ''}`}>{s.won ? 'WON' : 'LOST'}</span>}
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* My friends */}
      <div className="fr-list">
        {loading && <SkRows n={4} rank={false} value={false} label="Loading friends" />}
        {!loading && loadErr && <p className="fr-note">Couldn't load your friends. <button className="fr-link" onClick={refresh}>Retry</button></p>}
        {!loading && !loadErr && friends.length === 0 && (
          <EmptyState kind="duo" title="No friends yet">Find someone by their username above, or add them from the 1v1 lobby.</EmptyState>
        )}
        {friends.map(f => (
          <div key={f.id} className="fc-friend">
            <div className="fc-friend-row">
              <button className="fr-row fr-row--friend" onClick={() => setOpen(f)} aria-label={`Open ${f.username}'s profile`}>
                <AvatarBadge uid={f.id} name={f.username} size={40} />
                <span className="fr-row-name"><NameTag uid={f.id} name={f.username} link={false} /></span>
                <IconArrow size={14} />
              </button>
              {canChallenge && (openTo.has(f.id)
                ? <span className="fr-pill fc-go is-on">CHALLENGED</span>
                : <button className={`fr-pill fc-go${picking === f.id ? ' is-open' : ''}`} onClick={() => setPicking(p => (p === f.id ? null : f.id))} aria-expanded={picking === f.id} aria-label={`Challenge ${f.username}`}>CHALLENGE</button>)}
            </div>
            {picking === f.id && (
              <div className="fc-pick" role="group" aria-label={`Challenge ${f.username}: pick the position`}>
                <span className="fc-pick-txt">Same spins for both. Higher overall wins.</span>
                {CHALLENGE_POS.map(([p, l]) => <button key={p} className="fr-pill fr-pill--go" onClick={() => challenge(f, p)} disabled={busy === `c-${f.id}`}>{l}</button>)}
              </div>
            )}
          </div>
        ))}

      </div>

      {outgoing.length > 0 && (
        <p className="fr-pending">Waiting on {outgoing.map(r => r.to_username || 'a player').join(', ')}</p>
      )}

      {open && (
        <FriendProfile
          me={uid}
          friend={open}
          isBucket={isBucket}
          onClose={() => setOpen(null)}
          onRemoved={id => setList(l => ({ ...l, friends: l.friends.filter(x => x.id !== id) }))}
        />
      )}
    </section>
  )
}
