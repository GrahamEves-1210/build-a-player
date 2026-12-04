import { useTourney, useTick, tnServerNow, tnJoin, tnLeave, tnOpen, tnNext, clock, etTime, TOURNEY_LIVE, TN_DEV_UID } from '../../lib/tourney'
import { TN_SPORT_NAME } from '../../lib/tourneyCore'
import { useProgress, myCosmetics } from '../../lib/progress'
import { IconArrow, IconTrophy } from './icons'
import { sfx } from '../../lib/juice'
import './tourney.css'

// THE DAILY TOURNAMENT, as part of the Trait Auction: its event panel inside the auction's card on Home (where="card"),
// the same panel in the Trait Auction lobby (where="lobby"), and a one-line tag on the app hub's rail card (TourneyTag).
// The day's sport, the clock to the start (the server's), JOIN; once it's on, the round and the players still
// standing; after, the champion and the next one's clock. Nothing at all until the live server answers (an older
// server, or one switched off).

const fmt = n => Number(n || 0).toLocaleString('en-US')
const WHY = {
  signin: 'Sign in to enter', device: 'One entry per device', closed: 'Entry is closed', early: 'Entry is not open yet',
  full: 'The field is full', off: 'Off today', offline: 'No connection. Try again', slow: 'One moment', started: 'It has started',
}

// is there a tournament to show (the auction card lays itself out around the panel only when there is)
export const tnShown = i => !!(TOURNEY_LIVE && i && i.status !== 'off' && i.status !== 'none')
export function useTourneyShown() { return tnShown(useTourney().info) }

// the day's state, worked out once for the panel and the tag
function tnView(t, signedIn) {
  const i = t.info, now = tnServerNow(), me = t.me
  const sport = (TN_SPORT_NAME[i.sport] ?? '').toUpperCase()
  const prize = fmt(i.prizeMax ?? 10000)
  if (i.status === 'scheduled' || (i.status === 'open' && now < i.openAt)) {
    return { state: 'scheduled', sport, label: 'STARTS IN', big: clock(i.startAt - now), at: `${etTime(i.startAt)} ET`,
      meta: `Entry opens ${etTime(i.openAt)} ET · Winner takes ${prize} coins`, key: { kind: 'wait', text: `OPENS ${etTime(i.openAt)}` } }
  }
  if (i.status === 'open') {
    const left = i.startAt - now
    return { state: 'open', sport, label: left > 0 ? 'STARTS IN' : 'STARTING', big: clock(left), at: `${etTime(i.startAt)} ET`,
      meta: `${fmt(i.entrants)} entered · Rooms of 3 · Winner takes ${prize} coins`,
      key: me?.entered ? { kind: 'in' } : { kind: 'join', text: signedIn ? 'JOIN' : 'SIGN IN TO JOIN', off: left <= 0 } }
  }
  if (i.status === 'running') {
    return { state: 'live', sport, live: true, rounds: i.rounds ?? 0, roundN: i.round ?? 0, round: `ROUND ${i.round}${i.rounds ? ` OF ${i.rounds}` : ''}`, label: i.remaining === 1 ? 'PLAYER LEFT' : 'PLAYERS LEFT', big: fmt(i.remaining), at: `OF ${fmt(i.entrants)}`,
      meta: `${fmt(i.entrants)} started · ${i.roomsLeft ? `${i.roomsLeft} room${i.roomsLeft === 1 ? '' : 's'} still bidding` : 'Next round being drawn'}`,
      key: me?.entered && me.alive ? { kind: 'room' } : me?.entered ? { kind: 'out', text: `OUT IN ROUND ${me.outRound}` } : null }
  }
  const nx = tnNext(i)
  const champ = i.status === 'done' && i.champion
  return { state: 'final', sport, champ: champ ? i.champion : null, off: champ ? null : i.reason === 'few' ? 'NOT ENOUGH PLAYERS' : i.reason === 'off' ? 'CALLED OFF' : 'NO CHAMPION',
    meta: champ ? `Won a field of ${fmt(i.entrants)} · ${fmt(i.prize ?? i.prizeMax)} coins` : i.reason === 'few' ? 'Not enough entrants to play' : 'No title awarded today',
    next: { sport: (TN_SPORT_NAME[nx.sport] ?? '').toUpperCase(), at: `${etTime(nx.startAt)} ET`, in: clock(nx.startAt - now) },
    key: me?.champion ? { kind: 'title' } : null }
}

export default function TourneyEvent({ where = 'card' }) {
  const t = useTourney()
  const prog = useProgress()
  useTick()
  if (!tnShown(t.info)) return null
  const signedIn = !!prog.user || !!TN_DEV_UID   // (dev: a local test account)
  const v = tnView(t, signedIn)
  const join = () => {
    sfx('tap')
    if (!signedIn) { window.dispatchEvent(new CustomEvent('bap:auth')); return }
    tnJoin(myCosmetics())
  }
  const k = v.key
  const key = !k ? null
    : k.kind === 'wait' ? <span className="tn-key is-wait">{k.text}</span>
    : k.kind === 'join' ? <button className="ag-btn tn-key" onClick={join} disabled={t.busy || k.off}>{k.text}{signedIn && <IconArrow size={16} />}</button>
    : k.kind === 'in' ? <span className="tn-key is-in"><b>YOU'RE IN</b><button className="tn-leave" onClick={() => { sfx('tap'); tnLeave() }} disabled={t.busy}>Leave</button></span>
    : k.kind === 'room' ? <button className="ag-btn tn-key" onClick={() => { sfx('tap'); tnOpen(true) }}>YOUR ROOM <IconArrow size={16} /></button>
    : k.kind === 'title' ? <button className="ag-btn tn-key" onClick={() => { sfx('tap'); tnOpen(true) }}>YOUR TITLE</button>
    : <span className="tn-key is-out">{k.text}</span>
  const why = t.why && WHY[t.why]

  return (
    <section className={`tn-ev tn-ev--${where} is-${v.state}`} aria-label="Daily tournament">
      <header className="tn-ev-head">
        <b>{v.live ? <><i className="tn-dot" aria-hidden="true" />LIVE</> : v.state === 'final' ? 'TOURNAMENT FINAL' : 'DAILY TOURNAMENT'}</b>
        {v.live && <span className="tn-ev-round">{v.round}</span>}
        <em>{v.sport}</em>
      </header>
      <div className="tn-ev-body">
        {v.state === 'final' ? (
          // (owner 12-04: after the final the card looks ahead: the next one's sport and clock, laid out like the
          // countdown before a start; today's result is one line under it)
          v.next ? (
            <div className="tn-ev-stat">
              <small>NEXT · {v.next.sport} · TOMORROW</small>
              <b className="tn-ev-clock">{v.next.in}</b>
              <span className="tn-ev-at">{v.next.at}</span>
            </div>
          ) : (
            <div className="tn-ev-stat is-final">
              {v.champ ? <><small><IconTrophy size={14} /> CHAMPION</small><b className="tn-ev-champ">{v.champ}</b></> : <b className="tn-ev-champ is-off">{v.off}</b>}
            </div>
          )
        ) : (
          <div className="tn-ev-stat">
            <small>{v.label}</small>
            <b className={v.live ? 'tn-ev-count' : 'tn-ev-clock'}>{v.big}</b>
            {v.at && <span className="tn-ev-at">{v.at}</span>}
          </div>
        )}
        {key && <div className="tn-ev-act">{key}</div>}
      </div>
      {/* the bracket's rounds: the ones played, the one on now, the final */}
      {v.live && v.rounds > 1 && (
        <ol className="tn-ev-bracket" aria-label={v.round}>
          {Array.from({ length: v.rounds }, (_, k) => <li key={k} className={k + 1 < v.roundN ? 'is-done' : k + 1 === v.roundN ? 'is-now' : ''}>{k + 1 === v.rounds ? 'FINAL' : `ROUND ${k + 1}`}</li>)}
        </ol>
      )}
      {why ? <p className="tn-ev-meta tn-ev-why" role="status">{why}</p>
        : v.state === 'final' && v.next ? <p className="tn-ev-meta tn-ev-result">{v.champ ? <><IconTrophy size={13} /> Today: <b>{v.champ}</b> won it</> : <>Today: {String(v.off || 'no result').toLowerCase().replace(/^./, c => c.toUpperCase())}</>}</p>
        : <p className="tn-ev-meta">{v.meta}</p>}
    </section>
  )
}

// the app hub's rail card: one line under the auction's name (JOIN is on the card in ALL MODES and in the lobby)
export function TourneyTag() {
  const t = useTourney()
  useTick()
  if (!tnShown(t.info)) return null
  const v = tnView(t, true)
  return (
    <span className={`tn-tag is-${v.state}`} aria-hidden="true">
      {v.live ? <><b><i className="tn-dot" />LIVE</b><em>{v.big} LEFT</em></>
        : v.state === 'final' ? <><b>NEXT</b><em>{v.next.in}</em></>
        : <><b>TOURNEY</b><em>{v.big}</em></>}
    </span>
  )
}
