import { useState, useEffect } from 'react'
import { NameTag } from './app/NameTag'
import HEADSHOTS from '../data/headshots.json'
import { nflHeadshot } from '../utils/simulation'
import QBAvatar from './QBAvatar'

const sacksAllowed = n => `${n} sack${n !== 1 ? 's' : ''} allowed`

// OL: the full five-man First-Team All-Pro line (LT, LG, C, RG, RT). Each spot
// went to one of its three ballot names — or to your build, at its own spot,
// if it won that vote.
function OLAllProReveal({ mvpResult, userPhoto, userName = 'Guest' }) {
  const { userWins, unanimous, line, userSpot, ballot, userStats } = mvpResult
  return (
    <>
      <div className={`mvp-winner-tag${userWins ? ' mvp-winner-tag--you' : ''}`}>
        {userWins
          ? (unanimous ? `Unanimous — ${userName} is the ${userSpot}` : `${userName} made the team at ${userSpot}`)
          : `${userName} missed the team at ${userSpot}`}
      </div>
      <div className="mvp-allpro-line">
        {line.map(p => (
          <div
            key={p.spot}
            className={`mvp-allpro-row${p.isUser ? ' mvp-allpro-row--you' : ''}${!p.isUser && p.spot === userSpot ? ' mvp-allpro-row--beat' : ''}`}
          >
            <span className="mvp-allpro-spot">{p.spot}</span>
            <QBAvatar photo={p.isUser ? userPhoto : nflHeadshot(HEADSHOTS[p.name])} team={p.team} color={p.color} size={34} who={p.isUser ? null : p} />
            <div className="mvp-allpro-info">
              <span className="mvp-allpro-name">{p.isUser ? <NameTag name={userName} self /> : p.name}</span>
              <span className="mvp-allpro-stats">{p.team} · {sacksAllowed(p.stats.sacks)} · {p.stats.pancakes} pancakes</span>
            </div>
          </div>
        ))}
      </div>
      {!userWins && (
        <div className="mvp-allpro-note">
          <div>{userSpot} ballot: {ballot.join(', ')} and {userName}</div>
          <div>{userName}: {sacksAllowed(userStats.sacks)} · {userStats.pressures} pressures allowed · {userStats.pancakes} pancakes</div>
        </div>
      )}
    </>
  )
}

// K: the AP's two kickers, First Team and Second Team. The build is one of four names on the ballot.
const kLine = s => `${s.fgm}/${s.fga} FG · ${s.pct}% · long ${s.long}`
function KAllProReveal({ mvpResult, userPhoto, userName = 'Guest' }) {
  const { userWins, unanimous, secondTeam, line, ballot, userStats } = mvpResult
  return (
    <>
      <div className={`mvp-winner-tag${userWins || secondTeam ? ' mvp-winner-tag--you' : ''}`}>
        {userWins
          ? (unanimous ? `Unanimous: ${userName} is the First-Team kicker` : `${userName} is the First-Team kicker`)
          : secondTeam ? `${userName} makes the Second Team` : `${userName} missed the All-Pro team`}
      </div>
      <div className="mvp-allpro-line">
        {line.map(p => (
          <div key={p.spot} className={`mvp-allpro-row${p.isUser ? ' mvp-allpro-row--you' : ''}`}>
            <span className="mvp-allpro-spot">{p.spot}</span>
            <QBAvatar photo={p.isUser ? userPhoto : nflHeadshot(HEADSHOTS[p.name])} team={p.team} color={p.color} size={34} who={p.isUser ? null : p} />
            <div className="mvp-allpro-info">
              <span className="mvp-allpro-name">{p.isUser ? <NameTag name={userName} self /> : p.name}</span>
              <span className="mvp-allpro-stats">{p.team} · {kLine(p.stats)}</span>
            </div>
          </div>
        ))}
      </div>
      {!userWins && !secondTeam && (
        <div className="mvp-allpro-note">
          <div>The ballot: {ballot.join(', ')} and {userName}</div>
          <div>{userName}: {kLine(userStats)}</div>
        </div>
      )}
    </>
  )
}

export default function MVPModal({ result, mvpResult, onDismiss, toSuperBowl = false, nextLabel = 'Continue to Final Report', isRB = false, isWR = false, isTE = false, isDB = false, isDL = false, isLB = false, isOL = false, isK = false, userPhoto = null, userName = 'Guest' }) {
  const [phase, setPhase] = useState('loading')
  const [barWidth, setBarWidth] = useState(0)
  const [visible, setVisible] = useState(false)

  // A lineman's award is Protector of the Year, revealed the way an MVP is; his All-Pro line follows on its own
  // step. (A season booked before the award existed carries no vote: it goes straight to the line.)
  const prot = isOL ? mvpResult.protector ?? null : null
  const { userWins, winner, unanimous, winnerStats } = prot ?? mvpResult
  const { wins, losses, seasonPassYds, seasonRushYds, seasonTDs, seasonRushTDs, seasonINTs, seasonCompPct, seasonRating } = result

  // DB totals
  const dbINTs      = result.seasonINTs      ?? 0
  const dbPBUs      = result.seasonPBUs      ?? 0
  const dbTackles   = result.seasonTackles   ?? 0
  const dbPickSixes = result.seasonPickSixes ?? 0

  // DL totals
  const dlSacks   = result.seasonSacks   ?? 0
  const dlTFL     = result.seasonTFL     ?? 0
  const dlTackles = result.seasonTackles ?? 0
  const dlQBHits  = result.seasonQBHits  ?? 0
  const dlFF      = result.seasonFF      ?? 0

  // LB totals
  const lbTackles = result.seasonTackles ?? 0
  const lbSacks   = result.seasonSacks   ?? 0
  const lbINTs    = result.seasonINTs    ?? 0
  const lbTFL     = result.seasonTFL     ?? 0
  const lbPDs     = result.seasonPDs     ?? 0
  const lbFF      = result.seasonFF      ?? 0

  // OL totals
  const olSacks     = result.seasonSacksAllowed ?? 0
  const olPressures = result.seasonPressures    ?? 0
  const olPancakes  = result.seasonPancakes     ?? 0

  // RB totals
  const rbRushTDs  = result.seasonRushTDs ?? 0
  const rbRecTDs   = result.seasonRecTDs  ?? 0
  const rbRushYds  = result.seasonRushYds ?? 0
  const rbRecYds   = result.seasonRecYds  ?? 0
  const rbTotalTDs = rbRushTDs + rbRecTDs

  // WR totals
  const wrRecYds  = result.seasonRecYds  ?? 0
  const wrRecTDs  = result.seasonRecTDs  ?? 0
  const wrRecs    = result.seasonRecs    ?? 0
  const wrLong    = result.seasonLong    ?? 0

  // QB totals
  const qbTotalTDs = (seasonTDs ?? 0) + (seasonRushTDs ?? 0)
  const qbTotalYds = (seasonPassYds ?? 0) + (seasonRushYds ?? 0)

  const isOPOY = isRB || isWR || isTE
  const isDPOY = isDB || isDL || isLB
  const showLine      = isOL && (!prot || phase === 'allpro' || (!prot.userWins && !prot.winner))
  const awardLabel    = isOL ? (showLine ? 'All-Pro Team' : 'Protector of the Year') : isK ? 'All-Pro Team' : isDPOY ? 'DPOY Award' : isOPOY ? 'OPOY Award' : 'MVP Award'
  const awardEyebrow  = 'NFL Regular Season'
  const unanimousLbl  = isOL ? 'Unanimous Protector of the Year' : isDPOY ? 'Unanimous DPOY' : isOPOY ? 'Unanimous OPOY'       : 'Unanimous MVP'
  const regularLbl    = isOL ? 'NFL Protector of the Year' : isDPOY ? 'Defensive Player of the Year' : isOPOY ? 'Regular Season OPOY'  : 'Regular Season MVP'

  useEffect(() => {
    const t0 = setTimeout(() => setVisible(true), 30)
    const t1 = setTimeout(() => setBarWidth(100), 150)
    const t2 = setTimeout(() => setPhase('reveal'), 3200)
    return () => { clearTimeout(t0); clearTimeout(t1); clearTimeout(t2) }
  }, [])

  const winnerHeadshot = winner ? nflHeadshot(HEADSHOTS[winner.name]) : null

  return (
    <div className={`mvp-overlay ${visible ? 'mvp-overlay-in' : ''}`}>
      <div className="mvp-card">

        <div className="mvp-eyebrow">{awardEyebrow}</div>
        <div className={`mvp-title${awardLabel.length > 14 ? ' mvp-title--long' : ''}`}>{awardLabel}</div>

        {phase === 'loading' && (
          <div className="mvp-loading">
            <div className="mvp-votes-lbl">Counting Votes…</div>
            <div className="mvp-bar-track">
              <div
                className="mvp-bar-fill"
                style={{ width: `${barWidth}%`, transition: 'width 2.9s cubic-bezier(0.25,0,0.5,1)' }}
              />
            </div>
            <div className="mvp-stats-preview">
              <div className="mvp-stat-pill">
                <span>{wins}–{losses}</span><span>W–L</span>
              </div>
              {isK ? (
                <>
                  <div className="mvp-stat-pill">
                    <span>{result.seasonFGM ?? 0}/{result.seasonFGA ?? 0}</span><span>Field Goals</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{result.seasonFGPct ?? 0}%</span><span>FG%</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{result.seasonLong ?? 0}</span><span>Longest</span>
                  </div>
                </>
              ) : isOL ? (
                <>
                  <div className="mvp-stat-pill">
                    <span>{olSacks}</span><span>Sacks Allowed</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{olPressures}</span><span>Pressures Allowed</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{olPancakes}</span><span>Pancakes</span>
                  </div>
                </>
              ) : isLB ? (
                <>
                  <div className="mvp-stat-pill">
                    <span>{lbTackles}</span><span>Tackles</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{lbSacks}</span><span>Sacks</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{lbINTs}</span><span>INTs</span>
                  </div>
                </>
              ) : isDL ? (
                <>
                  <div className="mvp-stat-pill">
                    <span>{dlSacks}</span><span>Sacks</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{dlTFL}</span><span>TFL</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{dlTackles}</span><span>Tackles</span>
                  </div>
                </>
              ) : isDB ? (
                <>
                  <div className="mvp-stat-pill">
                    <span>{dbINTs}</span><span>INTs</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{dbPBUs}</span><span>PBUs</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{dbTackles}</span><span>Tackles</span>
                  </div>
                </>
              ) : (isWR || isTE) ? (
                <>
                  <div className="mvp-stat-pill">
                    <span>{wrRecYds.toLocaleString()}</span><span>Rec Yds</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{wrRecs}</span><span>Recs</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{wrRecTDs}</span><span>TDs</span>
                  </div>
                </>
              ) : isRB ? (
                <>
                  <div className="mvp-stat-pill">
                    <span>{rbRushYds.toLocaleString()}</span><span>Rush Yds</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{rbTotalTDs}</span><span>TDs</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{result.seasonYPC?.toFixed(1)}</span><span>YPC</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="mvp-stat-pill">
                    <span>{qbTotalYds.toLocaleString()}</span><span>Total Yds</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{qbTotalTDs}</span><span>TDs</span>
                  </div>
                  <div className="mvp-stat-pill">
                    <span>{seasonINTs}</span><span>INTs</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {(phase === 'reveal' || phase === 'allpro') && (
          <div className="mvp-reveal" key={phase}>
            {isK ? (
              <KAllProReveal mvpResult={mvpResult} userPhoto={userPhoto} userName={userName} />
            ) : showLine ? (
              <OLAllProReveal mvpResult={mvpResult} userPhoto={userPhoto} userName={userName} />
            ) : userWins ? (
              <>
                <div className="mvp-winner-tag mvp-winner-tag--you"><NameTag name={userName} self /><span className="un-keep"> wins </span>{isOL ? 'Protector of the Year' : isDPOY ? 'DPOY' : isOPOY ? 'OPOY' : 'MVP'}</div>
                <img src="/mvp.png" alt="Trophy" className="mvp-trophy-img" draggable={false} />
                <div className="mvp-winner-name">{unanimous ? unanimousLbl : regularLbl}</div>
                <div className="mvp-season-stats">
                  {isOL ? (
                    <>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Record</span>
                        <span className="mvp-stat-val">{wins}–{losses}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Season Grade</span>
                        <span className="mvp-stat-val">{result.seasonGrade ?? '-'}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Sacks Allowed</span>
                        <span className="mvp-stat-val">{olSacks}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Pressures Allowed</span>
                        <span className="mvp-stat-val">{olPressures}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Penalties</span>
                        <span className="mvp-stat-val">{result.seasonPenalties ?? 0}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Pancakes</span>
                        <span className="mvp-stat-val">{olPancakes}</span>
                      </div>
                    </>
                  ) : isLB ? (
                    <>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Record</span>
                        <span className="mvp-stat-val">{wins}–{losses}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Tackles</span>
                        <span className="mvp-stat-val">{lbTackles}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Tackles for Loss</span>
                        <span className="mvp-stat-val">{lbTFL}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Sacks</span>
                        <span className="mvp-stat-val">{lbSacks}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Interceptions</span>
                        <span className="mvp-stat-val">{lbINTs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Passes Defended</span>
                        <span className="mvp-stat-val">{lbPDs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Forced Fumbles</span>
                        <span className="mvp-stat-val">{lbFF}</span>
                      </div>
                    </>
                  ) : isDL ? (
                    <>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Record</span>
                        <span className="mvp-stat-val">{wins}–{losses}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Sacks</span>
                        <span className="mvp-stat-val">{dlSacks}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Tackles for Loss</span>
                        <span className="mvp-stat-val">{dlTFL}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Tackles</span>
                        <span className="mvp-stat-val">{dlTackles}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">QB Hits</span>
                        <span className="mvp-stat-val">{dlQBHits}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Forced Fumbles</span>
                        <span className="mvp-stat-val">{dlFF}</span>
                      </div>
                    </>
                  ) : isDB ? (
                    <>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Record</span>
                        <span className="mvp-stat-val">{wins}–{losses}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Interceptions</span>
                        <span className="mvp-stat-val">{dbINTs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Pass Breakups</span>
                        <span className="mvp-stat-val">{dbPBUs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Tackles</span>
                        <span className="mvp-stat-val">{dbTackles}</span>
                      </div>
                      {dbPickSixes > 0 && (
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">TDs</span>
                          <span className="mvp-stat-val">{dbPickSixes}</span>
                        </div>
                      )}
                    </>
                  ) : (isWR || isTE) ? (
                    <>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Record</span>
                        <span className="mvp-stat-val">{wins}–{losses}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Rec Yards</span>
                        <span className="mvp-stat-val">{wrRecYds.toLocaleString()}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Receptions</span>
                        <span className="mvp-stat-val">{wrRecs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Rec TDs</span>
                        <span className="mvp-stat-val">{wrRecTDs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Long Rec</span>
                        <span className="mvp-stat-val">{wrLong} yds</span>
                      </div>
                    </>
                  ) : isRB ? (
                    <>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Record</span>
                        <span className="mvp-stat-val">{wins}–{losses}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Rush Yards</span>
                        <span className="mvp-stat-val">{rbRushYds.toLocaleString()}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">YPC</span>
                        <span className="mvp-stat-val">{result.seasonYPC?.toFixed(1)}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Rec Yards</span>
                        <span className="mvp-stat-val">{rbRecYds.toLocaleString()}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Rush TDs</span>
                        <span className="mvp-stat-val">{rbRushTDs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Rec TDs</span>
                        <span className="mvp-stat-val">{rbRecTDs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Long Run</span>
                        <span className="mvp-stat-val">{result.seasonLong ?? '—'} yds</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Record</span>
                        <span className="mvp-stat-val">{wins}–{losses}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Total Yards</span>
                        <span className="mvp-stat-val">{qbTotalYds.toLocaleString()}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Touchdowns</span>
                        <span className="mvp-stat-val">{qbTotalTDs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Interceptions</span>
                        <span className="mvp-stat-val">{seasonINTs}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Comp %</span>
                        <span className="mvp-stat-val">{seasonCompPct}%</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">QB Rating</span>
                        <span className="mvp-stat-val">{seasonRating}</span>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="mvp-avatar-wrap">
                  <QBAvatar photo={winnerHeadshot} team={winner.team} color={winner.color} size={96} who={winner.isUser ? null : winner} />
                </div>
                <div className="mvp-winner-name">{winner.name}</div>
                <div className="mvp-winner-sub">
                  {winner.team}
                  {(isOPOY || isDPOY || isOL) && <span className="mvp-winner-pos">{winner.pos}</span>}
                </div>
                <div className="mvp-season-stats">
                  {isOL ? (
                    <>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Sacks Allowed</span>
                        <span className="mvp-stat-val">{winnerStats.sacks}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Pressures Allowed</span>
                        <span className="mvp-stat-val">{winnerStats.pressures}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Penalties</span>
                        <span className="mvp-stat-val">{winnerStats.penalties}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Pancakes</span>
                        <span className="mvp-stat-val">{winnerStats.pancakes}</span>
                      </div>
                    </>
                  ) : isDPOY ? (
                    winner.pos === 'EDGE' ? (
                      <>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Sacks</span>
                          <span className="mvp-stat-val">{winnerStats.sacks}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Tackles for Loss</span>
                          <span className="mvp-stat-val">{winnerStats.tfl}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Forced Fumbles</span>
                          <span className="mvp-stat-val">{winnerStats.ff}</span>
                        </div>
                      </>
                    ) : winner.pos === 'DT' ? (
                      <>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Sacks</span>
                          <span className="mvp-stat-val">{winnerStats.sacks}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Tackles for Loss</span>
                          <span className="mvp-stat-val">{winnerStats.tfl}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Tackles</span>
                          <span className="mvp-stat-val">{winnerStats.tackles}</span>
                        </div>
                      </>
                    ) : winner.pos === 'LB' ? (
                      <>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Tackles</span>
                          <span className="mvp-stat-val">{winnerStats.tackles}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Sacks</span>
                          <span className="mvp-stat-val">{winnerStats.sacks}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Interceptions</span>
                          <span className="mvp-stat-val">{winnerStats.ints}</span>
                        </div>
                      </>
                    ) : winner.pos === 'CB' ? (
                      <>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Interceptions</span>
                          <span className="mvp-stat-val">{winnerStats.ints}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Pass Breakups</span>
                          <span className="mvp-stat-val">{winnerStats.pbus}</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Interceptions</span>
                          <span className="mvp-stat-val">{winnerStats.ints}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Tackles</span>
                          <span className="mvp-stat-val">{winnerStats.tackles}</span>
                        </div>
                      </>
                    )
                  ) : (isTE || isWR) ? (
                    winner.pos === 'RB' ? (
                      <>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Record</span>
                          <span className="mvp-stat-val">{winnerStats.wins}–{winnerStats.losses}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Rush Yards</span>
                          <span className="mvp-stat-val">{winnerStats.rushYds?.toLocaleString()}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Rec Yards</span>
                          <span className="mvp-stat-val">{winnerStats.recYds?.toLocaleString()}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Touchdowns</span>
                          <span className="mvp-stat-val">{winnerStats.tds}</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Record</span>
                          <span className="mvp-stat-val">{winnerStats.wins}–{winnerStats.losses}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Rec Yards</span>
                          <span className="mvp-stat-val">{winnerStats.recYds?.toLocaleString()}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Receptions</span>
                          <span className="mvp-stat-val">{winnerStats.recs}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Rec TDs</span>
                          <span className="mvp-stat-val">{winnerStats.recTDs}</span>
                        </div>
                      </>
                    )
                  ) : isRB ? (
                    winner.pos === 'WR' ? (
                      <>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Record</span>
                          <span className="mvp-stat-val">{winnerStats.wins}–{winnerStats.losses}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Receiving Yards</span>
                          <span className="mvp-stat-val">{winnerStats.recYds?.toLocaleString()}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Receiving TDs</span>
                          <span className="mvp-stat-val">{winnerStats.recTDs}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Yards / Catch</span>
                          <span className="mvp-stat-val">{winnerStats.ypc}</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Record</span>
                          <span className="mvp-stat-val">{winnerStats.wins}–{winnerStats.losses}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Rush Yards</span>
                          <span className="mvp-stat-val">{winnerStats.rushYds?.toLocaleString()}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Rec Yards</span>
                          <span className="mvp-stat-val">{winnerStats.recYds?.toLocaleString()}</span>
                        </div>
                        <div className="mvp-stat-row">
                          <span className="mvp-stat-label">Touchdowns</span>
                          <span className="mvp-stat-val">{winnerStats.tds}</span>
                        </div>
                      </>
                    )
                  ) : (
                    <>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Record</span>
                        <span className="mvp-stat-val">{winnerStats.wins}–{winnerStats.losses}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Total Yards</span>
                        <span className="mvp-stat-val">{winnerStats.totalYds?.toLocaleString()}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Touchdowns</span>
                        <span className="mvp-stat-val">{winnerStats.tds}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Interceptions</span>
                        <span className="mvp-stat-val">{winnerStats.ints}</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">Comp %</span>
                        <span className="mvp-stat-val">{winnerStats.compPct}%</span>
                      </div>
                      <div className="mvp-stat-row">
                        <span className="mvp-stat-label">QB Rating</span>
                        <span className="mvp-stat-val">{winnerStats.rating}</span>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
            {/* a lineman's second step: the All-Pro line */}
            <button className="mvp-continue" onClick={isOL && !showLine ? () => setPhase('allpro') : onDismiss}>
              {isOL && !showLine ? 'The All-Pro Team' : toSuperBowl ? 'Continue to Super Bowl' : nextLabel}
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
