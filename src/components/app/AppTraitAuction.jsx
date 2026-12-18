import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { usePresence, fmtCount } from '../../lib/presence'
import { useLiveCounts, searching } from '../../lib/liveCounts'
import { XpIco } from './GainIcons'
import { COMPETE_REWARDS, useProgress } from '../../lib/progress'
import { IconClose, IconArrow, IconFlame } from './icons'
import { useMyStreak } from '../../lib/winStreak'
import { Form, TierChip } from './OnlineRecord'
import { AUCTION_SIZE, AUCTION_MIN, AUCTION_FILL_SECS, BUDGET, AUCTION_ANY, auctionKit, POS_INFO, posInfo } from '../../lib/auction'
import { sfx } from '../../lib/juice'
import { LinkPill } from './OnlineRecord'
import { NameTag, AvatarBadge, Entrance } from './NameTag'
import { guardLeave } from '../../lib/liveLock'
import './ovh-modes.css'
import { Foot, FootSlot, useFootSlot } from './ovh-modes/Foot'
import SubSeg from './ovh-modes/SubSeg'
import TourneyEvent from './TourneyEvent'   // the daily tournament (lib/tourney.js)
import { IS_APP } from '../../lib/platform'
import { SkewButton, MetalTitle } from './ui2/kit'
const AppAuction = lazy(() => import('./AppAuction'))
// the app's lobby and queue (UI2, phase 3C: ui2/AuctionLobby.jsx), its own chunk, loaded only in the app
const AuctionLobby = IS_APP ? lazy(() => import('./ui2/AuctionLobby')) : null

// TRAIT AUCTION, the mode's own screen (Compete's old place, owner 11-26): the lobby
// (how it works, the position, your record, find an auction), then the queue, the
// floor and the results (AppAuction). Football QB, RB or WR; basketball guard or big; soccer the striker; baseball
// batter or pitcher.

const ord = n => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? 'th'}`

// the gavel, raised over its block (public/fx: the hammer and the block, cut from one picture). Its box is the
// whole swing (-12° back to 45° down, measured off the picture's own pixels): the art sits 27% in and 8% down, so the
// hammer never leaves the box at any point of the swing
export const GavelMark = ({ className = '' }) => (
  <span className={`gv-swing ${className}`} aria-hidden="true">
    <img className="gv-block" src="/fx/gavel-block.webp" alt="" draggable={false} />
    <img className="gv-head" src="/fx/gavel-hammer.webp" alt="" draggable={false} />
  </span>
)

// the auction record, one flat line: played, wins, average place, the last few places
// (and his win streak, owner 12-02: the auction's own run of wins, the server's, shown from one)
function AuctionRecord() {
  const prog = useProgress()
  const c = prog.stats?.compete ?? {}
  const streak = useMyStreak('auction', prog.user?.id ?? null)
  const avg = c.played ? (c.placeSum / c.played).toFixed(1) : '–'
  return (
    <div className="au-rec">
      <span className="au-rec-n"><b>{c.played ?? 0}</b><small>PLAYED</small></span>
      <span className="au-rec-n"><b>{c.wins ?? 0}</b><small>WINS</small></span>
      <span className="au-rec-n"><b>{avg}</b><small>AVG PLACE</small></span>
      {streak > 0 && <span className="au-rec-n au-rec-streak" title={`${streak} auction${streak === 1 ? '' : 's'} won in a row`}><b><IconFlame size={24} />{streak}</b><small>WIN STREAK</small></span>}
      <span className="au-rec-form"><Form items={c.recent ?? []} mode="compete" /></span>
    </div>
  )
}

// Finding an auction, under the lobby's header: one status line, the seats as plain rows, START WITH 2 when it
// can, LEAVE. (Real players only: two start when the countdown runs out or either asks, three at once)
const Pic = ({ p, me }) => <AvatarBadge name={p.name} cos={p.cos} self={p.vid === me} size={30} className="cp-avb" />
function QueueBody({ au, sportName }) {
  const mine = au.me.vid
  const list = [...au.queue].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0))
  const seats = Array.from({ length: AUCTION_SIZE }, (_, i) => list[i] ?? null)
  const n = Math.max(1, Math.min(list.length, AUCTION_SIZE))
  const line = n >= AUCTION_SIZE ? 'Starting' : n < AUCTION_MIN ? 'Waiting for another bidder' : `Starts in ${Math.max(0, AUCTION_FILL_SECS - au.waited)}s with ${n}, or as soon as a third is in`
  return (
    <div className="au-hub-body au-q">
      <div className="au-q-status">
        <b>FINDING BIDDERS, {n} OF {AUCTION_SIZE}</b>
        <span>{line}</span>
        <LinkPill link={au.link} onRetry={au.retry} room={`${sportName} AUCTION`} />
      </div>
      <div className="au-q-seats" role="list" aria-label="Bidders">
        {seats.map((p, i) => (
          <div key={i} role="listitem" className={`au-q-seat ent-host${p ? '' : ' is-open'}${p?.vid === mine ? ' is-me' : ''}`}>
            {p && <Entrance key={p.vid} cos={p.cos} />}
            {p ? <Pic p={p} me={mine} /> : <span className="au-q-av" aria-hidden="true" />}
            <span className="au-q-name">{p ? <NameTag name={p.name} cos={p.cos} self={p.vid === mine} streak={p.streak} /> : 'OPEN SEAT'}</span>
            {p && <small>{p.vid === mine ? 'READY' : 'IN'}</small>}
          </div>
        ))}
      </div>
      <div className="au-q-acts">
        {n >= AUCTION_MIN && n < AUCTION_SIZE && <button className="ag-btn au-hub-go" onClick={() => { sfx('tap'); au.fillNow() }}>START WITH {n}</button>}
        <button className="ag-btn ag-btn--ghost au-q-leave" onClick={() => au.leave()}>LEAVE</button>
      </div>
    </div>
  )
}

export default function AppTraitAuction({ au, sport, onHome }) {
  const live = au.phase !== 'idle'
  // app overhaul (owner 12-02): on a phone the lobby is one screen: FIND AN AUCTION held at the bottom, the room's
  // positions, the prizes and how it works as sections (the bidding room itself is the shell's, agent A)
  const FS = useFootSlot('au-foot')
  const [sec, setSec] = useState('room')
  const here = usePresence()?.areas?.auction ?? 0
  // how many are waiting in the sport's queue (lib/liveCounts.js), while the lobby's up
  const waiting = useLiveCounts(!live)
  const isBucket = sport === 'bucket'
  const sportKey = isBucket ? 'bucket' : sport === 'soccer' || sport === 'baseball' ? sport : 'nfl'
  // the college auction (owner 11-27): College Football's or College Basketball's pools, its own queue; joined from
  // its own button under FIND AN AUCTION. In it (queue, room, results) the screens wear the college accent
  const collegeKey = { nfl: 'cfb', bucket: 'cbb' }[sportKey] ?? null
  const isCollege = live && (au.kit.sport === 'cfb' || au.kit.sport === 'cbb')
  const sportName = isCollege ? (au.kit.sport === 'cbb' ? 'COLLEGE BASKETBALL' : 'COLLEGE FOOTBALL') : { bucket: 'BASKETBALL', soccer: 'SOCCER', baseball: 'BASEBALL', nfl: 'FOOTBALL' }[sportKey]
  const [joining, setJoining] = useState(false)
  const joinCollege = () => {
    if (!collegeKey || joining) return
    setJoining(true); sfx('tap')
    import('../../lib/collegeAuctionUi').then(() => au.join(collegeKey)).finally(() => setJoining(false))
  }
  // TEST VS CPU (dev only; there's no owner check in the game to show it to him on the live site): his seat in the
  // sport's queue, then two CPU seats this page takes (lib/auctionCpu.js), so the three fill a room at once
  const cpu = useRef({ want: false, stop: null })
  const testCpu = () => { sfx('tap'); cpu.current.want = true; au.join(sportKey) }
  useEffect(() => {
    const c = cpu.current
    if (c.want && !c.stop && au.phase === 'queue' && au.link === 'live') {
      c.want = false; c.stop = () => {}
      import('../../lib/auctionCpu').then(m => { if (c.stop) c.stop = m.cpuSeats(sportKey, 2) })
    }
    if (au.phase === 'idle' || au.phase === 'busy') { c.want = false; c.stop?.(); c.stop = null }
  }, [au.phase, au.link, sportKey])
  useEffect(() => () => { cpu.current.stop?.(); cpu.current.stop = null }, [])
  // one queue a sport: the room draws the position (lib/auctionCore auctionPosFor); known once the room's open
  const positions = POS_INFO[sportKey]
  // (shown once the first card's up: before that the room is drawing it, AppAuction PosReveal)
  const roomPos = au.match?.pos && au.st?.n > 0 ? posInfo(au.kit.sport, au.match.pos) : null
  const posName = roomPos?.tag ?? ''
  const prog = useProgress()

  let body
  if (au.phase === 'busy') {
    // one live game per device: another tab or window already has one going
    body = (
      IS_APP ? (   // (the app: the kit's title and key, UI2)
        <div className="cp-finding u2-busy">
          <MetalTitle as="h2" className="u2-busy-title">ALREADY IN A GAME</MetalTitle>
          <span className="cp-sub">A live game is already going. Finish it first.</span>
          <SkewButton variant="secondary" size="sm" onClick={() => au.leave()}>OK</SkewButton>
        </div>
      ) : (
      <div className="cp-finding ag-pop">
        <span className="ag-eyebrow">ALREADY IN A GAME</span>
        <span className="cp-sub">A live game is already going. Finish it first.</span>
        <button className="ag-btn ag-btn--ghost" onClick={() => au.leave()}>OK</button>
      </div>
      )
    )
  } else if (live) {
    body = <Suspense fallback={null}><AppAuction au={au} posName={posName} onHome={onHome} onPlayAgain={() => au.join()} /></Suspense>
  } else {
    body = null
  }
  const rating = prog.stats?.online?.rating ?? 800

  // the lobby: Blacktop's hub (AppBlacktop BlacktopHubView): the name big on a full-bleed header, the positions the
  // room can draw, one button, the record on one line, the prizes and the rules under it. Finding an auction keeps the
  // same header; the body is the room filling (QueueBody)
  const inQueue = au.phase === 'queue'
  const nSearching = searching(waiting, `au:${sportKey}-${AUCTION_ANY}`)
  const nCollege = collegeKey ? searching(waiting, `au:${collegeKey}-${AUCTION_ANY}`) : null
  if (IS_APP && (!live || inQueue) && au.phase !== 'busy') {
    return (
      <Suspense fallback={<div className="ag-screen u2l" />}>
        <AuctionLobby au={au} sportKey={sportKey} sportName={sportName} collegeKey={collegeKey} isCollege={isCollege} joinCollege={joinCollege} joining={joining}
          testCpu={import.meta.env.DEV ? testCpu : null} onHome={onHome} here={here} rating={rating} nSearching={nSearching} nCollege={nCollege} />
      </Suspense>
    )
  }
  if ((!live || inQueue) && au.phase !== 'busy') {
    return (
      <FootSlot.Provider value={FS.el}>
      <div className={`ag-screen cp au-screen au-hub cp--${sportKey}${inQueue ? ' is-queue' : ''}${isCollege ? ' is-college' : ''}${inQueue ? '' : FS.cls}`}>
        <header className="au-hub-stage">
          <div className="au-hub-in">
            <div className="au-hub-top">
              <span className="au-hub-eyebrow">{sportName}</span>
              <button className="ag-round-btn au-hub-x" onClick={() => { if (inQueue) au.leave(); onHome() }} aria-label="Home"><IconClose size={16} /></button>
            </div>
            {isCollege && <span className="au-varsity" aria-hidden="true">COLLEGE</span>}
            <h1 className="au-hub-title">Trait{' '}<br />Auction</h1>
            <div className="au-hub-foot">
              {here > 0 && <span className="au-hub-on"><i aria-hidden="true" /><b>{fmtCount(here)}</b>PLAYING</span>}
              <button className="au-hub-rating" onClick={() => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'online' }))}>
                <small>ONLINE RATING</small><TierChip rating={rating} /><b>{rating}</b><IconArrow size={13} />
              </button>
            </div>
          </div>
          <GavelMark className="au-hub-gavel" />
        </header>
        {inQueue ? <QueueBody au={au} sportName={sportName} /> : <div className="au-hub-body">
          <div className="au-hub-main">
            <TourneyEvent where="lobby" />
            {/* what the auction is: every position the room can draw, with its five slots (nobody picks: one queue a sport) */}
            {FS.fit && <AuctionRecord />}
            {FS.fit && <SubSeg className="au-subseg" on={sec} onPick={setSec} items={[['room', positions.length > 1 ? 'THE ROOM' : 'POSITION'], ['prizes', 'PRIZES'], ['how', 'HOW IT WORKS']]} />}
            {(!FS.fit || sec === 'room') && <>
            <div className="au-hub-sec"><span>{positions.length > 1 ? 'POSITION, DRAWN WHEN THE ROOM FILLS' : 'POSITION'}</span></div>
            <div className="au-hub-pos is-list">
              {positions.map(o => {
                const k = auctionKit(sportKey, o.pos)
                return (
                  <div key={o.pos} className="au-hub-row">
                    <b className="au-hub-tag">{o.tag}</b>
                    <span className="au-hub-line">{o.name.toUpperCase() !== o.tag && <small>{o.name}</small>}{k.types.map(t => k.attrLabel(t)).join(', ')}</span>
                  </div>
                )
              })}
            </div>
            </>}
            {/* how many are in the sport's queue right now, as Blacktop's hub shows it over each mode (hidden at none) */}
            <Foot>{nSearching && <span className="au-hub-n"><i aria-hidden="true" />{nSearching} SEARCHING</span>}
            <button className="ag-btn au-hub-go" onClick={() => au.join(sportKey)}>FIND AN AUCTION <IconArrow size={18} /></button></Foot>
            {/* the college auction: its own queue and count, a step down from the main button, in the college accent */}
            {collegeKey && (
              <div className="au-hub-col">
                {nCollege && <span className="au-hub-n"><i aria-hidden="true" />{nCollege} SEARCHING</span>}
                <button className="ag-btn au-hub-college" onClick={joinCollege} disabled={joining}><span>COLLEGE AUCTION</span><IconArrow size={18} /></button>
              </div>
            )}
            {import.meta.env.DEV && <button className="ag-btn ag-btn--ghost au-hub-cpu" onClick={testCpu}>TEST VS CPU</button>}
            {!FS.fit && <AuctionRecord />}
          </div>
          <div className="au-hub-side">
            {(!FS.fit || sec === 'prizes') && <>
            <div className="au-hub-sec"><span>PRIZES</span></div>
            <div className="au-prizes">
              {Array.from({ length: AUCTION_SIZE }, (_, i) => i + 1).map(n => (
                <span key={n} className="au-prize"><b>{ord(n)}</b><span className="gain"><XpIco /> +{COMPETE_REWARDS[n][0]}</span><span className="gain"><span className="coin-ico coin-ico--sm" /> +{COMPETE_REWARDS[n][1]}</span></span>
              ))}
            </div>
            </>}
            {(!FS.fit || sec === 'how') && <>
            <div className="au-hub-sec"><span>HOW IT WORKS</span></div>
            <ul className="au-how">
              {positions.length > 1 && <li>Everyone builds the same position, picked at random</li>}
              <li>Everyone starts with ${BUDGET} and 5 empty slots</li>
              <li>Bid on grades. Top bid gets it</li>
              <li>Fill all 5 first and it's over. Anyone short gets random grades</li>
              <li>Two players from the same team both go up a grade</li>
              <li>Best overall wins</li>
            </ul>
            </>}
          </div>
        </div>}
        {!inQueue && FS.slot}
      </div>
      </FootSlot.Provider>
    )
  }

  return (
    <div className={`ag-screen cp au-screen cp--${sportKey}${au.phase === 'auction' || au.phase === 'result' ? ' is-live' : ''}${isCollege ? ' is-college' : ''}`}>
      <div className="ag-screen-head">
        <div><span className="ag-eyebrow">{sportName}{roomPos ? ` ${roomPos.tag}` : ''}</span><h1 className="ag-h1">{isCollege && <span className="au-varsity au-varsity--sm">COLLEGE</span>}Trait Auction</h1></div>
        <button className="ag-round-btn" onClick={() => guardLeave(() => { if (au.phase === 'queue') au.leave(); onHome() })} aria-label="Home"><IconClose size={16} /></button>
      </div>
      {body}
    </div>
  )
}
