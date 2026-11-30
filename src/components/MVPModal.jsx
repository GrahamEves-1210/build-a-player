import { useState, useEffect } from 'react'
import { AwardSheet, StatStrip } from './sim/SimKit'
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
      <div className={`sk-award-tag${userWins ? ' is-his' : ''}`}>
        {userWins
          ? (unanimous ? `Unanimous — ${userName} is the ${userSpot}` : `${userName} made the team at ${userSpot}`)
          : `${userName} missed the team at ${userSpot}`}
      </div>
      <div className="bap-list sk-allpro">
        {line.map(p => (
          <div
            key={p.spot}
            className={`bap-row bap-row--stripe sk-allpro-row${p.isUser ? ' is-me' : ''}${!p.isUser && p.spot === userSpot ? ' is-beat' : ''}`}
          >
            <span className="sk-allpro-spot">{p.spot}</span>
            <QBAvatar photo={p.isUser ? userPhoto : nflHeadshot(HEADSHOTS[p.name])} team={p.team} color={p.color} size={34} who={p.isUser ? null : p} />
            <div className="bap-row-main">
              <span className="sk-allpro-name">{p.isUser ? <NameTag name={userName} self /> : p.name}</span>
              <span className="bap-row-sub sk-allpro-stats">{p.team} · {sacksAllowed(p.stats.sacks)} · {p.stats.pancakes} pancakes</span>
            </div>
          </div>
        ))}
      </div>
      {!userWins && (
        <div className="sk-award-note">
          <div>{userSpot} ballot: {ballot.join(', ')} and {userName}</div>
          <div>Your season: {sacksAllowed(userStats.sacks)} · {userStats.pressures} pressures allowed · {userStats.pancakes} pancakes</div>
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
      <div className={`sk-award-tag${userWins || secondTeam ? ' is-his' : ''}`}>
        {userWins
          ? (unanimous ? `Unanimous: ${userName} is the First-Team kicker` : `${userName} is the First-Team kicker`)
          : secondTeam ? `${userName} makes the Second Team` : `${userName} missed the All-Pro team`}
      </div>
      <div className="bap-list sk-allpro">
        {line.map(p => (
          <div key={p.spot} className={`bap-row bap-row--stripe sk-allpro-row${p.isUser ? ' is-me' : ''}`}>
            <span className="sk-allpro-spot">{p.spot}</span>
            <QBAvatar photo={p.isUser ? userPhoto : nflHeadshot(HEADSHOTS[p.name])} team={p.team} color={p.color} size={34} who={p.isUser ? null : p} />
            <div className="bap-row-main">
              <span className="sk-allpro-name">{p.isUser ? <NameTag name={userName} self /> : p.name}</span>
              <span className="bap-row-sub sk-allpro-stats">{p.team} · {kLine(p.stats)}</span>
            </div>
          </div>
        ))}
      </div>
      {!userWins && !secondTeam && (
        <div className="sk-award-note">
          <div>The ballot: {ballot.join(', ')} and {userName}</div>
          <div>{userName}: {kLine(userStats)}</div>
        </div>
      )}
    </>
  )
}

// the vote's stat lines (the preview while votes are counted, his season when he wins, the winner's when he doesn't)
const n = v => (v ?? 0).toLocaleString()
function previewItems(r, f) {
  const { wins, losses } = r
  const rec = [`${wins}–${losses}`, 'W–L']
  if (f.isK) return [rec, [`${r.seasonFGM ?? 0}/${r.seasonFGA ?? 0}`, 'FG'], [`${r.seasonFGPct ?? 0}%`, 'FG%'], [r.seasonLong ?? 0, 'Long']]
  if (f.isOL) return [rec, [r.seasonSacksAllowed ?? 0, 'Sacks alw'], [r.seasonPressures ?? 0, 'Pressures'], [r.seasonPancakes ?? 0, 'Pancakes']]
  if (f.isLB) return [rec, [r.seasonTackles ?? 0, 'Tkl'], [r.seasonSacks ?? 0, 'Sacks'], [r.seasonINTs ?? 0, 'INT']]
  if (f.isDL) return [rec, [r.seasonSacks ?? 0, 'Sacks'], [r.seasonTFL ?? 0, 'TFL'], [r.seasonTackles ?? 0, 'Tkl']]
  if (f.isDB) return [rec, [r.seasonINTs ?? 0, 'INT'], [r.seasonPBUs ?? 0, 'PBU'], [r.seasonTackles ?? 0, 'Tkl']]
  if (f.isWR || f.isTE) return [rec, [n(r.seasonRecYds), 'Rec yds'], [r.seasonRecs ?? 0, 'Rec'], [r.seasonRecTDs ?? 0, 'TD']]
  if (f.isRB) return [rec, [n(r.seasonRushYds), 'Rush yds'], [(r.seasonRushTDs ?? 0) + (r.seasonRecTDs ?? 0), 'TD'], [r.seasonYPC?.toFixed(1), 'YPC']]
  return [rec, [n((r.seasonPassYds ?? 0) + (r.seasonRushYds ?? 0)), 'Total yds'], [(r.seasonTDs ?? 0) + (r.seasonRushTDs ?? 0), 'TD'], [r.seasonINTs, 'INT']]
}
function hisLines(r, f) {
  const rec = ['Record', `${r.wins}–${r.losses}`]
  if (f.isOL) return [rec, ['Season grade', r.seasonGrade ?? '-'], ['Sacks allowed', r.seasonSacksAllowed ?? 0], ['Pressures allowed', r.seasonPressures ?? 0], ['Penalties', r.seasonPenalties ?? 0], ['Pancakes', r.seasonPancakes ?? 0]]
  if (f.isLB) return [rec, ['Tackles', r.seasonTackles ?? 0], ['Tackles for loss', r.seasonTFL ?? 0], ['Sacks', r.seasonSacks ?? 0], ['Interceptions', r.seasonINTs ?? 0], ['Passes defended', r.seasonPDs ?? 0], ['Forced fumbles', r.seasonFF ?? 0]]
  if (f.isDL) return [rec, ['Sacks', r.seasonSacks ?? 0], ['Tackles for loss', r.seasonTFL ?? 0], ['Tackles', r.seasonTackles ?? 0], ['QB hits', r.seasonQBHits ?? 0], ['Forced fumbles', r.seasonFF ?? 0]]
  if (f.isDB) return [rec, ['Interceptions', r.seasonINTs ?? 0], ['Pass breakups', r.seasonPBUs ?? 0], ['Tackles', r.seasonTackles ?? 0], ...((r.seasonPickSixes ?? 0) > 0 ? [['TDs', r.seasonPickSixes]] : [])]
  if (f.isWR || f.isTE) return [rec, ['Rec yards', n(r.seasonRecYds)], ['Receptions', r.seasonRecs ?? 0], ['Rec TDs', r.seasonRecTDs ?? 0], ['Long rec', `${r.seasonLong ?? 0} yds`]]
  if (f.isRB) return [rec, ['Rush yards', n(r.seasonRushYds)], ['YPC', r.seasonYPC?.toFixed(1)], ['Rec yards', n(r.seasonRecYds)], ['Rush TDs', r.seasonRushTDs ?? 0], ['Rec TDs', r.seasonRecTDs ?? 0], ['Long run', `${r.seasonLong ?? '—'} yds`]]
  return [rec, ['Total yards', n((r.seasonPassYds ?? 0) + (r.seasonRushYds ?? 0))], ['Touchdowns', (r.seasonTDs ?? 0) + (r.seasonRushTDs ?? 0)], ['Interceptions', r.seasonINTs], ['Comp %', `${r.seasonCompPct}%`], ['QB rating', r.seasonRating]]
}
function winnerLines(w, s, f) {
  const rec = ['Record', `${s.wins}–${s.losses}`]
  if (f.isOL) return [['Sacks allowed', s.sacks], ['Pressures allowed', s.pressures], ['Penalties', s.penalties], ['Pancakes', s.pancakes]]
  if (f.isDPOY) {
    if (w.pos === 'EDGE') return [['Sacks', s.sacks], ['Tackles for loss', s.tfl], ['Forced fumbles', s.ff]]
    if (w.pos === 'DT') return [['Sacks', s.sacks], ['Tackles for loss', s.tfl], ['Tackles', s.tackles]]
    if (w.pos === 'LB') return [['Tackles', s.tackles], ['Sacks', s.sacks], ['Interceptions', s.ints]]
    if (w.pos === 'CB') return [['Interceptions', s.ints], ['Pass breakups', s.pbus]]
    return [['Interceptions', s.ints], ['Tackles', s.tackles]]
  }
  if (f.isTE || f.isWR) return w.pos === 'RB'
    ? [rec, ['Rush yards', s.rushYds?.toLocaleString()], ['Rec yards', s.recYds?.toLocaleString()], ['Touchdowns', s.tds]]
    : [rec, ['Rec yards', s.recYds?.toLocaleString()], ['Receptions', s.recs], ['Rec TDs', s.recTDs]]
  if (f.isRB) return w.pos === 'WR'
    ? [rec, ['Receiving yards', s.recYds?.toLocaleString()], ['Receiving TDs', s.recTDs], ['Yards / catch', s.ypc]]
    : [rec, ['Rush yards', s.rushYds?.toLocaleString()], ['Rec yards', s.recYds?.toLocaleString()], ['Touchdowns', s.tds]]
  return [rec, ['Total yards', s.totalYds?.toLocaleString()], ['Touchdowns', s.tds], ['Interceptions', s.ints], ['Comp %', `${s.compPct}%`], ['QB rating', s.rating]]
}
const StatList = ({ lines }) => (
  <div className="bap-list sk-award-stats">
    {lines.map(([k, v]) => <div key={k} className="bap-row sk-award-stat"><span className="sk-award-stat-k">{k}</span><span className="sk-award-stat-v">{v}</span></div>)}
  </div>
)

export default function MVPModal({ result, mvpResult, onDismiss, toSuperBowl = false, nextLabel = 'Continue to Final Report', isRB = false, isWR = false, isTE = false, isDB = false, isDL = false, isLB = false, isOL = false, isK = false, userPhoto = null, userName = 'Guest' }) {
  const [phase, setPhase] = useState('loading')

  // A lineman's award is Protector of the Year, revealed the way an MVP is; his All-Pro line follows on its own
  // step. (A season booked before the award existed carries no vote: it goes straight to the line.)
  const prot = isOL ? mvpResult.protector ?? null : null
  const { userWins, winner, unanimous, winnerStats } = prot ?? mvpResult
  const isOPOY = isRB || isWR || isTE
  const isDPOY = isDB || isDL || isLB
  const f = { isRB, isWR, isTE, isDB, isDL, isLB, isOL, isK, isOPOY, isDPOY }
  const showLine      = isOL && (!prot || phase === 'allpro' || (!prot.userWins && !prot.winner))
  const awardLabel    = isOL ? (showLine ? 'All-Pro Team' : 'Protector of the Year') : isK ? 'All-Pro Team' : isDPOY ? 'Defensive Player of the Year' : isOPOY ? 'Offensive Player of the Year' : 'Most Valuable Player'
  const unanimousLbl  = isOL ? 'Unanimous Protector of the Year' : isDPOY ? 'Unanimous DPOY' : isOPOY ? 'Unanimous OPOY' : 'Unanimous MVP'
  const regularLbl    = isOL ? 'NFL Protector of the Year' : isDPOY ? 'Defensive Player of the Year' : isOPOY ? 'Regular Season OPOY' : 'Regular Season MVP'

  useEffect(() => {
    const t2 = setTimeout(() => setPhase('reveal'), 3200)
    return () => clearTimeout(t2)
  }, [])

  const winnerHeadshot = winner ? nflHeadshot(HEADSHOTS[winner.name]) : null
  const cta = isOL && !showLine ? 'The All-Pro team' : toSuperBowl ? 'On to the Super Bowl' : nextLabel

  return (
    <AwardSheet eyebrow="NFL regular season awards" title={awardLabel}>
      {phase === 'loading' && (
        <div className="sk-award-vote" role="status">
          <span className="bap-eyebrow">Counting the votes</span>
          <span className="bap-meter"><i /></span>
          <StatStrip items={previewItems(result, f)} size={24} />
        </div>
      )}
      {(phase === 'reveal' || phase === 'allpro') && (
        <div className="sk-award-reveal" key={phase}>
          {isK ? (
            <KAllProReveal mvpResult={mvpResult} userPhoto={userPhoto} userName={userName} />
          ) : showLine ? (
            <OLAllProReveal mvpResult={mvpResult} userPhoto={userPhoto} userName={userName} />
          ) : userWins ? (
            <>
              <div className="sk-award-win is-his">
                <img src="/mvp.png" alt="" className="sk-award-trophy" draggable={false} />
                <div className="sk-award-winner">
                  <span className="sk-award-sub">{unanimous ? unanimousLbl : regularLbl}</span>
                  <span className="sk-award-name is-his"><NameTag name={userName} self /></span>
                  <span className="sk-award-sub">{result.team?.short ?? ''} · {isOL ? 'Protector of the Year' : isDPOY ? 'DPOY' : isOPOY ? 'OPOY' : 'MVP'}</span>
                </div>
              </div>
              <StatList lines={hisLines(result, f)} />
            </>
          ) : (
            <>
              <div className="sk-award-win">
                <QBAvatar photo={winnerHeadshot} team={winner.team} color={winner.color} size={84} who={winner.isUser ? null : winner} />
                <div className="sk-award-winner">
                  <span className="sk-award-sub">The winner</span>
                  <span className="sk-award-name">{winner.name}</span>
                  <span className="sk-award-sub">{winner.team}{(isOPOY || isDPOY || isOL) && winner.pos ? ` · ${winner.pos}` : ''}</span>
                </div>
              </div>
              <StatList lines={winnerLines(winner, winnerStats, f)} />
            </>
          )}
          {/* a lineman's second step: the All-Pro line */}
          <button type="button" className="bap-btn bap-btn--gold bap-btn--lg" onClick={isOL && !showLine ? () => setPhase('allpro') : onDismiss}>{cta}</button>
        </div>
      )}
    </AwardSheet>
  )
}
