import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useTourney, tnOpen, tnBracket, tnReconnect, TOURNEY_LIVE } from '../../lib/tourney'
import { TN_SPORT_NAME } from '../../lib/tourneyCore'
import { useAuction, posInfo } from '../../lib/auction'
import { useProgress, claimCoinPurchases } from '../../lib/progress'
import { IconClose, IconTrophy } from './icons'
import { sfx, victory } from '../../lib/juice'
import { setLiveLock } from '../../lib/liveLock'
import './ovh-modes.css'
import { IS_APP } from '../../lib/platform'   // (the app labels no one "you": UI2 phase 3C)
import './tourney.css'
const AppAuction = lazy(() => import('./AppAuction'))
const TourneyBracket = lazy(() => import('./TourneyBracket'))   // the bracket sheet (opened from the panel or this screen)

// THE DAILY TOURNAMENT's own screen, over whatever's on (mounted once, main.jsx): an entrant's rooms, one a round,
// played on the Trait Auction's own floor (AppAuction) with the hub's seat, and between them where he stands. It comes
// up by itself when his room is ready (lib/tourney.js); between rooms he can close it and the banner brings it back.

const fmt = n => Number(n || 0).toLocaleString('en-US')
const QUIT = new Set()   // the rooms he left on this page (the screen is unmounted when it closes: kept out here)

export default function TourneyHost() {
  const t = useTourney()
  const prog = useProgress()
  const uid = prog.user?.id ?? null
  // signed in or out: the hub hears it from the new account
  const last = useRef(uid)
  useEffect(() => { if (last.current !== uid) { last.current = uid; tnReconnect() } }, [uid])
  // (the bracket stays mounted once opened, so its sheet slides back out)
  const [br, setBr] = useState(false)
  useEffect(() => { if (t.bracket) setBr(true) }, [t.bracket])
  // his seat held through a blip: the hub reading him as signed out for a moment (a token that ran out, a reconnect)
  // closed this screen, and with it his room, mid-auction (owner 12-19: "tournaments kick you out"). Kept while the
  // same tournament runs and the account is the same; a real exit (out, champion, LEAVE) still comes from the hub
  const held = useRef(null)
  if (t.me?.entered && t.info) held.current = { day: t.info.day, uid, me: t.me }
  const sticky = !t.me?.entered && held.current && t.info?.day === held.current.day && t.info?.status === 'running' && held.current.uid === uid && !t.signedIn
  const tt = sticky ? { ...t, me: held.current.me } : t
  if (!TOURNEY_LIVE) return null
  return (
    <>
      {tt.open && tt.me?.entered && tt.info && <Host t={tt} user={prog.user} />}
      {br && <Suspense fallback={null}><TourneyBracket /></Suspense>}
    </>
  )
}

function Host({ t, user }) {
  const { info, me } = t
  const sport = info.sport
  const sportKey = ['bucket', 'soccer', 'baseball'].includes(sport) ? sport : 'nfl'
  // soccer's auction cards (the striker) and baseball's (the batter, the pitcher) come with their own look
  const [kit, setKit] = useState(sport !== 'soccer' && sport !== 'baseball')
  useEffect(() => {
    const load = sport === 'soccer' ? import('../../lib/soccerAuctionUi') : sport === 'baseball' ? import('../../lib/baseballAuctionUi') : null
    load?.then(() => setKit(true)).catch(() => setKit(true))
  }, [sport])
  const au = useAuction({ enabled: kit, user, sport: sportKey, seat: me.seat })
  const room = me.room
  // into each room once, when the hub has it made: straight in, or after a moment on the last room's result
  const tried = useRef(new Set())
  useEffect(() => {
    if (!kit || !room?.code || room.status !== 'live' || tried.current.has(room.code) || QUIT.has(room.code) || !me.alive || au.match?.code === room.code) return
    const id = setTimeout(() => { tried.current.add(room.code); au.enterRoom(room.code, room.players) }, au.phase === 'result' ? 6000 : 0)
    return () => clearTimeout(id)
  }, [kit, room?.code, room?.status, au.phase]) // eslint-disable-line react-hooks/exhaustive-deps
  // the champion: the prize is on his account (coin_purchases); collected now, and again in case it lands late
  const paidAsk = useRef(false)
  useEffect(() => {
    if (!me.champion || paidAsk.current) return
    paidAsk.current = true
    setTimeout(() => victory(), 300)
    const ts = [1500, 20000, 60000].map(ms => setTimeout(() => claimCoinPurchases(), ms))
    return () => ts.forEach(clearTimeout)
  }, [me.champion])

  const playing = (au.phase === 'auction' || au.phase === 'result') && au.match?.code
  // the room's result: its verdict waits for the results screen to finish turning the builds over (AppAuction
  // AuctionResults says so with bap:compete-show), held in its place meanwhile so nothing moves when it comes up
  const [shownRoom, setShownRoom] = useState(null)
  useEffect(() => {
    const on = e => setShownRoom(e.detail?.code ?? null)
    window.addEventListener('bap:compete-show', on)
    return () => window.removeEventListener('bap:compete-show', on)
  }, [])
  const held = au.phase === 'result' && !!au.match?.code && shownRoom !== au.match.code
  const inLot = au.phase === 'auction'
  const roomPos = au.match?.pos && au.st?.n > 0 ? posInfo(au.kit.sport, au.match.pos) : null
  const sportName = (TN_SPORT_NAME[sport] ?? '').toUpperCase()
  const close = () => { sfx('tap'); if (!inLot) { au.leave(); tnOpen(false) } }
  // LEAVE on the floor (AppAuction's LiveLeaveButton): the live game's own sheet asks first; confirmed, his seat is
  // given up (the room ranks him a forfeit, the hub puts him out at once) and the screen goes (QUIT: never back in)
  const auRef = useRef(au); auRef.current = au
  useEffect(() => {
    if (!inLot) return undefined
    setLiveLock({
      title: 'Leave the tournament?',
      body: `Leaving gives up the seat and ends today's tournament run. It counts as a loss in the Trait Auction.`,
      leaveLabel: 'LEAVE & FORFEIT',
      forfeit: () => { const a = auRef.current; if (a.match?.code) QUIT.add(a.match.code); a.forfeit(); tnOpen(false) },
    })
    return () => setLiveLock(null)
  }, [inLot])

  // where he stands, between rooms and on a room's result
  let verdict = null
  if (me.champion) verdict = { k: 'champ', big: 'CHAMPION', line: `${fmt(info.entrants)} players, ${fmt(info.prize)} coins` }
  else if (info.status === 'cancelled') verdict = { k: 'out', big: 'CALLED OFF', line: 'No result today' }
  else if (au.phase === 'result' && room?.status !== 'done') {
    // the room's just ended and the hub hasn't said yet: what the room's own ranking says
    const mine = au.ranked.find(p => p.vid === me.seat?.vid)
    verdict = mine?.place === 1 && !mine.forfeit ? { k: 'through', big: IS_APP ? 'THROUGH TO THE NEXT ROUND' : 'YOU GO THROUGH', line: 'Waiting on the other rooms' } : { k: 'out', big: `OUT IN ROUND ${info.round}`, line: `${fmt(info.remaining)} still playing` }
  } else if (!me.alive || (room?.code && QUIT.has(room.code))) verdict = { k: 'out', big: `OUT IN ROUND ${me.outRound ?? info.round}`, line: `${fmt(info.remaining)} still playing` }
  else if (room?.status === 'done' && room.won) verdict = { k: 'through', big: `THROUGH TO ROUND ${info.round + 1}`, line: info.roomsLeft ? `Waiting on ${info.roomsLeft} room${info.roomsLeft === 1 ? '' : 's'}` : 'The next round is being drawn' }
  else if (!room || room.status === 'pending') verdict = { k: 'wait', big: `ROUND ${info.round}`, line: 'The room is being set' }
  else if (room.status === 'live' && !playing) verdict = { k: 'wait', big: `ROUND ${info.round}`, line: 'Taking a seat' }

  return (
    <div className={`ag-screen cp au-screen cp--${sportKey} tn-host${playing ? ' is-live' : ''}`} role="dialog" aria-label="Daily tournament">
      <div className="ag-screen-head tn-host-head">
        <div>
          <span className="ag-eyebrow">DAILY TOURNAMENT, {sportName}{roomPos ? `, ${roomPos.tag}` : ''}</span>
          <h1 className="ag-h1">Round {info.round}{info.rounds ? <small> of {info.rounds}</small> : null}</h1>
        </div>
        <button type="button" className="tn-host-left" onClick={() => { sfx('tap'); tnBracket(true) }} aria-label="Open the bracket"><b>{fmt(info.remaining)}</b><small>LEFT IN BRACKET</small></button>
        {!inLot && <button className="ag-round-btn" onClick={close} aria-label="Close"><IconClose size={16} /></button>}
      </div>
      {verdict && (!playing || au.phase === 'result') && (
        <div className={`tn-verdict is-${verdict.k}${held ? ' is-held' : ' ag-pop'}`} aria-hidden={held || undefined}>
          <b>{verdict.big}</b>
          <span>{verdict.line}</span>
          {!playing && (verdict.k === 'out' || verdict.k === 'champ') && <button className="ag-btn ag-btn--ghost" onClick={close}>HOME</button>}
        </div>
      )}
      {playing && <Suspense fallback={null}><AppAuction au={au} posName={roomPos?.tag ?? ''} onHome={() => tnOpen(false)} onPlayAgain={() => {}} /></Suspense>}
    </div>
  )
}
