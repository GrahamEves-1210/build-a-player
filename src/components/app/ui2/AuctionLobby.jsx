import { useState } from 'react'
import { useProgress, COMPETE_REWARDS } from '../../../lib/progress'
import { useMyStreak } from '../../../lib/winStreak'
import { AUCTION_SIZE, AUCTION_MIN, AUCTION_FILL_SECS, BUDGET, auctionKit, POS_INFO } from '../../../lib/auction'
import { sfx } from '../../../lib/juice'
import { Form, LinkPill } from '../OnlineRecord'
import { NameTag, Entrance } from '../NameTag'
import { XpIco } from '../GainIcons'
import { IconFlame } from '../icons'
import TourneyEvent from '../TourneyEvent'
import { GavelMark } from '../AppTraitAuction'
import { SkewButton, RingAvatar } from './kit'
import { SlantTabs } from './SlantTabs'
import { LobbyStage, RecordStrip, SecHead, LobbyFoot, LiveDot } from './LobbyKit'

// The app's Trait Auction lobby (UI2, phase 3C): the stage (the name in metal, the gavel, who's on, the rating), the
// daily tournament, the player's auction record, the room / prizes / how it works on slanted tabs, and FIND AN AUCTION
// held over the dock (the college auction its secondary key). Finding an auction keeps the stage; the seats fill under it.
// App only: AppTraitAuction routes the app's lobby and queue here; the room itself stays AppAuction's.

const ord = n => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? 'th'}`

function Record() {
  const prog = useProgress()
  const c = prog.stats?.compete ?? {}
  const streak = useMyStreak('auction', prog.user?.id ?? null)
  const avg = c.played ? (c.placeSum / c.played).toFixed(1) : '–'
  const cells = [['PLAYED', c.played ?? 0], ['WINS', c.wins ?? 0], ['AVG PLACE', avg]]
  if (streak > 0) cells.push(['WIN STREAK', <><IconFlame size={18} />{streak}</>, true])
  return <RecordStrip label="Auction record" cells={cells} form={<Form items={c.recent ?? []} mode="compete" />} />
}

function Queue({ au, sportName }) {
  const mine = au.me.vid
  const list = [...au.queue].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0))
  const seats = Array.from({ length: AUCTION_SIZE }, (_, i) => list[i] ?? null)
  const n = Math.max(1, Math.min(list.length, AUCTION_SIZE))
  const line = n >= AUCTION_SIZE ? 'Starting' : n < AUCTION_MIN ? 'Waiting for another bidder' : `Starts in ${Math.max(0, AUCTION_FILL_SECS - au.waited)}s with ${n}, or as soon as a third is in`
  return (
    <section className="u2l-q" aria-label="Finding bidders">
      <div className="u2l-q-head">
        <b className="u2l-q-count"><span>{n}</span><small>/{AUCTION_SIZE}</small></b>
        <span className="u2l-q-txt"><b>FINDING BIDDERS</b><span>{line}</span></span>
      </div>
      <LinkPill link={au.link} onRetry={au.retry} room={`${sportName} AUCTION`} />
      <div className="u2l-seats" role="list" aria-label="Bidders">
        {seats.map((p, i) => (
          <div key={i} role="listitem" className={`u2l-seat ent-host${p ? '' : ' is-open'}${p?.vid === mine ? ' is-me' : ''}`}>
            {p && <Entrance key={p.vid} cos={p.cos} />}
            <span className="u2l-seat-n">{i + 1}</span>
            {p ? <RingAvatar name={p.name} size={44} ring={3} self={p.vid === mine} cos={p.cos} /> : <span className="u2l-seat-av" aria-hidden="true" />}
            <span className="u2l-seat-name">{p ? <NameTag name={p.name} cos={p.cos} self={p.vid === mine} streak={p.streak} /> : 'OPEN SEAT'}</span>
            {p && <small className="u2l-seat-st">{p.vid === mine ? 'READY' : 'IN'}</small>}
          </div>
        ))}
      </div>
    </section>
  )
}

export default function AuctionLobby({ au, sportKey, sportName, collegeKey, isCollege, joinCollege, joining, testCpu, onHome, here, rating, nSearching, nCollege }) {
  const [sec, setSec] = useState('room')
  const inQueue = au.phase === 'queue'
  const positions = POS_INFO[sportKey]
  const close = () => { if (inQueue) au.leave(); onHome() }
  const tabs = [{ id: 'room', label: positions.length > 1 ? 'THE ROOM' : 'POSITION' }, { id: 'prizes', label: 'PRIZES' }, { id: 'how', label: 'HOW IT WORKS' }]
  const n = Math.max(1, Math.min(au.queue?.length ?? 0, AUCTION_SIZE))
  const canStart = inQueue && n >= AUCTION_MIN && n < AUCTION_SIZE

  return (
    <div className={`ag-screen u2l u2l--auction cp--${sportKey}${isCollege ? ' is-college' : ''}${inQueue ? ' is-queue' : ''}`}>
      <div className="u2l-scroll">
        <LobbyStage sport={sportKey} title="TRAIT AUCTION" line={isCollege ? `${sportName} · COLLEGE` : `${sportName} · ONLINE`}
          art={<GavelMark className="u2l-gavel" />} onClose={close} here={inQueue ? 0 : here} rating={inQueue ? null : rating} compact={inQueue} />
        {inQueue ? <Queue au={au} sportName={sportName} /> : <>
          <div className="u2l-tn"><TourneyEvent where="lobby" /></div>
          <Record />
          <SlantTabs className="u2l-tabs" layout="u2l-au" label="Trait Auction" tabs={tabs} value={sec} onChange={setSec} />
          <div className="u2l-body">
            {sec === 'room' && <>
              <SecHead title={positions.length > 1 ? 'DRAWN WHEN THE ROOM FILLS' : 'THE POSITION'} />
              <div className="u2l-pos" role="list">
                {positions.map(o => {
                  const k = auctionKit(sportKey, o.pos)
                  return (
                    <div key={o.pos} role="listitem" className="u2l-pos-row">
                      <b className="u2l-pos-tag">{o.tag}</b>
                      <span className="u2l-pos-txt">
                        {o.name.toUpperCase() !== o.tag && <small>{o.name.toUpperCase()}</small>}
                        <span>{k.types.map(t => k.attrLabel(t)).join(', ')}</span>
                      </span>
                    </div>
                  )
                })}
              </div>
              {testCpu && <button type="button" className="u2l-dev" onClick={testCpu}>TEST VS CPU</button>}
            </>}
            {sec === 'prizes' && <>
              <SecHead title="PRIZES" end="PER AUCTION" />
              <div className="u2l-prizes" role="list">
                {Array.from({ length: AUCTION_SIZE }, (_, i) => i + 1).map(p => (
                  <div key={p} role="listitem" className={`u2l-prize${p === 1 ? ' is-first' : ''}`}>
                    <b className="u2l-prize-n">{ord(p).toUpperCase()}</b>
                    <span className="u2l-prize-xp"><XpIco /> +{COMPETE_REWARDS[p][0]}<small>XP</small></span>
                    <span className="u2l-prize-c"><span className="coin-ico coin-ico--sm" aria-hidden="true" /> +{COMPETE_REWARDS[p][1]}</span>
                  </div>
                ))}
              </div>
            </>}
            {sec === 'how' && <>
              <SecHead title="HOW IT WORKS" />
              <ul className="u2l-how">
                {positions.length > 1 && <li>Everyone builds the same position, picked at random</li>}
                <li>Everyone starts with <b>${BUDGET}</b> and 5 empty slots</li>
                <li>Bid on grades. Top bid gets it</li>
                <li>Fill all 5 first and it's over. Anyone short gets random grades</li>
                <li>Two players from the same team both go up a grade</li>
                <li>Best overall wins</li>
              </ul>
            </>}
          </div>
        </>}
      </div>
      {inQueue ? (
        <LobbyFoot>
          {canStart && <SkewButton variant="primary" className="u2l-go" onClick={() => { sfx('tap'); au.fillNow() }}>START WITH {n}</SkewButton>}
          <SkewButton variant={canStart ? 'ghost' : 'secondary'} className="u2l-leave" onClick={() => au.leave()}>LEAVE</SkewButton>
        </LobbyFoot>
      ) : (
        <LobbyFoot note={(nSearching || nCollege) ? <>
          <span>{nSearching ? <><LiveDot />{nSearching} SEARCHING</> : null}</span>
          {collegeKey && <span>{nCollege ? <><LiveDot />{nCollege} SEARCHING</> : null}</span>}
        </> : null}>
          <SkewButton variant="primary" breathe className="u2l-go" onClick={() => au.join(sportKey)}>FIND AN AUCTION</SkewButton>
          {collegeKey && <SkewButton variant="secondary" className="u2l-alt" onClick={joinCollege} disabled={joining} aria-label="College auction">COLLEGE</SkewButton>}
        </LobbyFoot>
      )}
    </div>
  )
}
