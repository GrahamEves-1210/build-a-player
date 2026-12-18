import { useTourney, useTick, tnServerNow, tnJoin, tnLeave, tnOpen, tnBracket, tnNext, clock, tnTime, tnDayWord, TOURNEY_LIVE, TN_DEV_UID } from '../../lib/tourney'
import { TN_SPORT_NAME } from '../../lib/tourneyCore'
import { useProgress, myCosmetics } from '../../lib/progress'
import { IconTrophy } from './icons'
import { sfx } from '../../lib/juice'
import { IS_APP } from '../../lib/platform'   // (the app labels no one "you": UI2 phase 3C)
import './tourney.css'

// THE DAILY TOURNAMENT, as part of the Trait Auction: its event panel inside the auction's card on Home (where="card"),
// the same panel in the Trait Auction lobby (where="lobby"), and a one-line tag on the app hub's rail card (TourneyTag).
// The day's sport, the clock to the start (the server's), the entry key; once it's on, the players left (the field
// down to who's standing) as the panel's big number, the round, and the bracket a tap away (TourneyBracket.jsx);
// after, the next one's clock, today's champion and the results. Nothing at all until the live server answers.
// The keys are Home's PLAY key (.ag-start): a flat slab, the word big on the left, the detail small on the right.

const fmt = n => Number(n || 0).toLocaleString('en-US')
const WHY = {
  signin: 'Sign in to enter', device: 'One entry per phone or computer', closed: 'Entry is closed', early: 'Entry is not open yet',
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
    return { state: 'scheduled', sport, label: 'STARTS IN', big: clock(i.startAt - now), at: tnTime(i.startAt),
      meta: `Entry opens ${tnTime(i.openAt)}. Winner takes ${prize} coins`, key: { kind: 'wait', word: 'OPENS', sub: tnTime(i.openAt) } }
  }
  if (i.status === 'open') {
    const left = i.startAt - now
    return { state: 'open', sport, label: left > 0 ? 'STARTS IN' : 'STARTING', big: clock(left), at: tnTime(i.startAt),
      meta: `${fmt(i.entrants)} entered. Rooms of 3. Winner takes ${prize} coins`,
      key: me?.entered ? { kind: 'in', sub: left > 0 ? `${fmt(i.entrants)} ENTERED` : 'STARTING' }
        : left <= 0 ? { kind: 'wait', word: 'CLOSED', sub: 'STARTING' }
        : signedIn ? { kind: 'join', word: 'JOIN', sub: '' } : { kind: 'join', word: 'SIGN IN', sub: '' } }
  }
  if (i.status === 'running') {
    const rounds = i.rounds ?? 0, roundN = i.round ?? 0
    const final = rounds && roundN === rounds
    return { state: 'live', sport, live: true, rounds, roundN, from: i.entrants, left: i.remaining,
      round: final ? 'FINAL' : `ROUND ${roundN}${rounds ? ` OF ${rounds}` : ''}`,
      roomsIn: (i.rooms ?? 0) - (i.roomsLeft ?? 0), rooms: i.rooms ?? 0,
      meta: i.roomsLeft ? `${fmt(i.rooms - i.roomsLeft)} of ${fmt(i.rooms)} room${i.rooms === 1 ? '' : 's'} decided` : 'Next round being drawn',
      key: me?.entered && me.alive ? { kind: 'room', word: 'STILL IN', sub: final ? 'THE FINAL' : `ROUND ${roundN}` }
        : me?.entered ? { kind: 'out', word: 'OUT', sub: `ROUND ${me.outRound}` }
        : null }   // (a watcher: the players left are the panel, and they open the bracket)
  }
  const nx = tnNext(i)
  const champ = i.status === 'done' && i.champion
  return { state: 'final', sport, champ: champ ? i.champion : null, off: champ ? null : i.reason === 'few' ? 'NOT ENOUGH PLAYERS' : i.reason === 'off' ? 'CALLED OFF' : 'NO CHAMPION',
    meta: champ ? `Won a field of ${fmt(i.entrants)}, ${fmt(i.prize ?? i.prizeMax)} coins` : i.reason === 'few' ? 'Not enough entrants to play' : 'No title awarded today',
    next: { sport: (TN_SPORT_NAME[nx.sport] ?? '').toUpperCase(), at: tnTime(nx.startAt), day: tnDayWord(nx.startAt, now), in: clock(nx.startAt - now) },
    key: t.me?.champion ? { kind: 'title', word: 'CHAMPION', sub: `${fmt(i.prize)} COINS` }
      : (i.rounds ?? i.round) > 0 && i.status === 'done' ? { kind: 'results', word: 'RESULTS', sub: 'TODAY' } : null }
}

// the field down to who's standing: 27 → 9 LEFT
const Arrow = () => <svg className="tn-arrow" viewBox="0 0 22 14" aria-hidden="true"><path d="M1 7h17M13 2l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" /></svg>
function Left({ from, left }) {
  return <span className="tn-left"><s>{fmt(from)}</s><Arrow /><b>{fmt(left)}</b><u>LEFT</u></span>
}

// the event key: a button when it does something, the same slab as a plain label when it doesn't
const Slab = ({ cls = '', onClick, disabled, children }) => (onClick
  ? <button type="button" className={`tn-key ${cls}`} onClick={onClick} disabled={disabled}>{children}</button>
  : <span className={`tn-key ${cls}`}>{children}</span>)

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
  const bracket = () => { sfx('tap'); tnBracket(true) }
  const k = v.key
  const key = !k ? null
    : k.kind === 'wait' ? <Slab cls="is-wait"><b>{k.word}</b><small>{k.sub}</small></Slab>
    : k.kind === 'join' ? <Slab onClick={join} disabled={t.busy}><b>{k.word}</b><small>{k.sub}</small></Slab>
    : k.kind === 'in' ? (
      <span className="tn-keys">
        <Slab cls="is-in"><b>{IS_APP ? 'IN THE FIELD' : "YOU'RE IN"}</b><small>{k.sub}</small></Slab>
        <button type="button" className="tn-leave" onClick={() => { sfx('tap'); tnLeave() }} disabled={t.busy}>LEAVE</button>
      </span>
    )
    : k.kind === 'room' ? <Slab onClick={() => { sfx('tap'); tnOpen(true) }}><b>{k.word}</b><small>{k.sub}</small></Slab>
    : k.kind === 'title' ? <Slab cls="is-gold" onClick={() => { sfx('tap'); tnOpen(true) }}><b>{k.word}</b><small>{k.sub}</small></Slab>
    : k.kind === 'results' ? <Slab cls="is-line" onClick={bracket}><b>{k.word}</b><small>{k.sub}</small></Slab>
    : <Slab cls="is-wait is-out"><b>{k.word}</b><small>{k.sub}</small></Slab>
  const why = t.why && WHY[t.why]

  return (
    <section className={`tn-ev tn-ev--${where} is-${v.state}`} aria-label="Daily tournament">
      <header className="tn-ev-head">
        <b>{v.live ? 'LIVE' : v.state === 'final' ? 'TOURNAMENT FINAL' : 'DAILY TOURNAMENT'}</b>
        {v.live && <span className="tn-ev-round">{v.round}</span>}
        <em>{v.sport}</em>
      </header>
      <div className="tn-ev-body">
        {v.state === 'live' ? (
          // (owner 12-04: the players left are the panel's big number; a tap on it opens the bracket)
          <button type="button" className="tn-ev-stand" onClick={bracket} aria-label={`${fmt(v.left)} of ${fmt(v.from)} players left, ${v.round}. Open the bracket`}>
            <small>PLAYERS LEFT</small><em>BRACKET</em>
            <Left from={v.from} left={v.left} />
            {v.rounds > 1 && (
              <span className="tn-ev-bracket" aria-hidden="true">
                {Array.from({ length: v.rounds }, (_, j) => {
                  const r = j + 1, now = r === v.roundN
                  return (
                    <span key={r} className={r < v.roundN ? 'is-done' : now ? 'is-now' : ''}>
                      <i><i style={now && v.rooms ? { width: `${Math.max(6, (v.roomsIn / v.rooms) * 100)}%` } : undefined} /></i>
                      {r === v.rounds ? 'FINAL' : `R${r}`}
                    </span>
                  )
                })}
              </span>
            )}
          </button>
        ) : v.state === 'final' ? (
          // (owner 12-04: after the final the card looks ahead: the next one's sport and clock, laid out like the
          // countdown before a start; today's result is one line under it)
          <div className="tn-ev-stat">
            <small>NEXT: {v.next.sport}, {v.next.day}</small>
            <b className="tn-ev-clock">{v.next.in}</b>
            <span className="tn-ev-at">{v.next.at}</span>
          </div>
        ) : (
          <div className="tn-ev-stat">
            <small>{v.label}</small>
            <b className="tn-ev-clock">{v.big}</b>
            {v.at && <span className="tn-ev-at">{v.at}</span>}
          </div>
        )}
        {key && <div className="tn-ev-act">{key}</div>}
      </div>
      {why ? <p className="tn-ev-meta tn-ev-why" role="status">{why}</p>
        : v.state === 'final' ? <p className="tn-ev-meta tn-ev-result">{v.champ ? <><IconTrophy size={13} /> Today: <b>{v.champ}</b> won it</> : <>Today: {String(v.off || 'no result').toLowerCase().replace(/^./, c => c.toUpperCase())}</>}</p>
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
      {v.live ? <><b>LIVE</b><em>{fmt(v.left)} LEFT</em></>
        : v.state === 'final' ? <><b>NEXT</b><em>{v.next.in}</em></>
        : <><b>TOURNEY</b><em>{v.big}</em></>}
    </span>
  )
}
