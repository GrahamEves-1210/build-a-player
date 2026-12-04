import { useTourney, useTick, tnServerNow, tnJoin, tnLeave, tnOpen, tnNext, clock, etTime, TOURNEY_LIVE, TN_DEV_UID } from '../../lib/tourney'
import { TN_SPORT_NAME } from '../../lib/tourneyCore'
import { useProgress, myCosmetics } from '../../lib/progress'
import { IconArrow, IconTrophy } from './icons'
import { sfx } from '../../lib/juice'
import './tourney.css'

// THE DAILY TOURNAMENT's banner (Home, and the Trait Auction lobby): the day's sport, the clock to the start (the
// server's), JOIN, then once it's on the players still standing. Hidden until the live server answers (an older
// server, or one switched off: no banner at all).

const fmt = n => Number(n || 0).toLocaleString('en-US')
const WHY = {
  signin: 'Sign in to enter', device: 'One entry per device', closed: 'Entry is closed', early: 'Entry is not open yet',
  full: 'The field is full', off: 'Off today', offline: 'No connection. Try again', slow: 'One moment', started: 'It has started',
}

export default function TourneyBanner({ where = 'home' }) {
  const t = useTourney()
  const prog = useProgress()
  useTick()
  const i = t.info
  if (!TOURNEY_LIVE || !i || i.status === 'off' || i.status === 'none') return null
  const now = tnServerNow()
  const signedIn = !!prog.user || !!TN_DEV_UID   // (dev: a local test account)
  const me = t.me
  const sport = (TN_SPORT_NAME[i.sport] ?? '').toUpperCase()
  const prize = fmt(i.prizeMax ?? 10000)
  const join = () => {
    sfx('tap')
    if (!signedIn) { window.dispatchEvent(new CustomEvent('bap:auth')); return }
    tnJoin(myCosmetics())
  }

  let eyebrow = `DAILY TOURNAMENT · ${sport}`, big, sub, act = null, live = false, state = i.status
  if (i.status === 'scheduled' || (i.status === 'open' && now < i.openAt)) {
    big = <><small>STARTS IN</small><b className="tn-clock">{clock(i.startAt - now)}</b></>
    sub = `${etTime(i.startAt)} ET · Entry opens ${etTime(i.openAt)} · Winner takes ${prize} coins`
    act = <button className="ag-btn ag-btn--ghost tn-go" disabled>OPENS {etTime(i.openAt)}</button>
    state = 'scheduled'
  } else if (i.status === 'open') {
    const left = i.startAt - now
    big = <><small>{left > 0 ? 'STARTS IN' : 'STARTING'}</small><b className="tn-clock">{clock(left)}</b></>
    sub = `${fmt(i.entrants)} entered · Rooms of 3, winners go through · ${prize} coins to the champion`
    act = me?.entered
      ? <span className="tn-in"><b>YOU'RE IN</b><button className="tn-link" onClick={() => { sfx('tap'); tnLeave() }} disabled={t.busy}>Leave</button></span>
      : <button className="ag-btn tn-go" onClick={join} disabled={t.busy || left <= 0}>{signedIn ? 'JOIN' : 'SIGN IN TO JOIN'}{signedIn && <IconArrow size={16} />}</button>
  } else if (i.status === 'running') {
    live = true
    eyebrow = `LIVE · ${sport} · ROUND ${i.round}${i.rounds ? ` OF ${i.rounds}` : ''}`
    big = <><b className="tn-count">{fmt(i.remaining)}</b><small>{i.remaining === 1 ? 'PLAYER' : 'PLAYERS'}<br />REMAINING</small></>
    sub = `${fmt(i.entrants)} started · ${i.roomsLeft ? `${i.roomsLeft} room${i.roomsLeft === 1 ? '' : 's'} still playing` : 'next round being drawn'}`
    if (me?.entered && me.alive) act = <button className="ag-btn tn-go" onClick={() => { sfx('tap'); tnOpen(true) }}>YOUR ROOM <IconArrow size={16} /></button>
    else if (me?.entered) act = <span className="tn-in is-out"><b>OUT IN ROUND {me.outRound}</b></span>
  } else {
    const nx = tnNext(i)
    const champ = i.status === 'done' && i.champion
    eyebrow = champ ? `DAILY TOURNAMENT · ${sport} · FINAL` : `DAILY TOURNAMENT · ${sport}`
    big = champ ? <><IconTrophy size={22} /><b className="tn-champ">{i.champion}</b></> : <b className="tn-champ is-off">{i.reason === 'few' ? 'NOT ENOUGH PLAYERS' : i.reason === 'off' ? 'CALLED OFF' : 'NO CHAMPION'}</b>
    sub = `${champ ? `Champion of ${fmt(i.entrants)} · ` : ''}Next: ${TN_SPORT_NAME[nx.sport]} tomorrow at ${etTime(nx.startAt)} ET · in ${clock(nx.startAt - now)}`
    if (me?.champion) act = <button className="ag-btn tn-go" onClick={() => { sfx('tap'); tnOpen(true) }}>YOUR TITLE</button>
  }
  const why = t.why && WHY[t.why]

  return (
    <section className={`tn-banner tn-banner--${where} is-${state}${live ? ' is-live' : ''}`} aria-label="Daily tournament">
      <div className="tn-main">
        <span className="tn-eyebrow">{live && <i className="tn-dot" aria-hidden="true" />}{eyebrow}</span>
        <div className="tn-big">{big}</div>
        <span className="tn-sub">{sub}</span>
      </div>
      <div className="tn-act">
        {act}
        {why && <span className="tn-why" role="status">{why}</span>}
      </div>
      <img className="tn-gavel" src="/fx/gavel-hammer.webp" alt="" aria-hidden="true" draggable={false} />
    </section>
  )
}
