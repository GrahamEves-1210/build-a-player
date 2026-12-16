// SIXTY FEET's final: the line score (runs by inning, R H E), the play that decided it, both players' batting and
// pitching lines, the online rating it moved (the room's `rated`, after booking) and the streak, then REMATCH (back
// through the lobby, new builds; practice: a new practice), SHARE and DONE. Practice books nothing and says so.
import { INNINGS } from '../../lib/sixty/tune.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { sfx, haptic, victory } from '../../lib/juice'
import { NameTag, AvatarBadge } from '../app/NameTag'
import { TierChip } from '../app/OnlineRecord'
import RatingChange from '../app/RatingChange'
import { IconFlame } from '../app/icons'
import { EASE_OUT } from '../../lib/motion'

const ip = outs => `${Math.floor(outs / 3)}.${outs % 3}`
const ENDED = { walkoff: 'WALK-OFF', forfeit: 'FORFEIT', walkout: 'NO-SHOW', cap: 'TIME' }
const nameOf = p => (p?.bot ? 'CPU' : p?.name || 'Guest')

// the play that decided it: the winner's last scoring play (the walk-off, the go-ahead swing), else the biggest one
function keyPlay(state, box) {
  const plays = state?.plays ?? []
  if (!plays.length) return null
  const w = box?.winner
  const scoring = plays.filter(p => p.runs > 0)
  const mine = w == null ? scoring : scoring.filter(p => p.seat === w)
  const pick = mine[mine.length - 1] ?? plays.filter(p => p.kind === 'HR').pop() ?? plays[plays.length - 1]
  return pick
}
const inningWord = (n, half) => `${half ? 'BOTTOM' : 'TOP'} ${n}${['TH', 'ST', 'ND', 'RD'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? 'TH'}`

export default function SixtyResults({ match, result, onRematch, onDone }) {
  const { state, box } = result
  const mine = match.seat ?? 0, them = 1 - mine
  // (two players of the same name, two guests most of all, read GUEST and GUEST 2, as the game screen has them)
  const players = (() => {
    const ps = match.players ?? []
    const n = [0, 1].map(i => nameOf(ps[i]))
    if (n[0].toUpperCase() === n[1].toUpperCase()) n[1] = `${n[1]} 2`
    return [0, 1].map(i => ({ ...(ps[i] ?? {}), name: n[i] }))
  })()
  const won = box.winner === mine, tie = box.winner == null
  const awaySeat = 1 - box.home
  const order = [awaySeat, box.home]           // the line score reads away over home
  const kp = useMemo(() => keyPlay(state, box), [state, box])
  // (a guest's rating comes back null, with only the change: nothing to show, and RatingChange needs a number)
  const rated0 = result.rated?.[mine] ?? null
  const rated = rated0 && rated0.rating != null ? rated0 : null
  const streak = result.streaks?.[mine] ?? null
  const [rc, setRc] = useState(false)
  const played = useRef(false)
  useEffect(() => {
    if (played.current) return
    played.current = true
    if (won) { victory?.(); haptic('success') } else sfx('tap')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (rated?.delta) { const t = setTimeout(() => setRc(true), 1300); return () => clearTimeout(t) } }, [rated?.delta])

  const share = async () => {
    sfx('tap')
    const a = nameOf(players[awaySeat]), h = nameOf(players[box.home])
    const text = `SIXTY FEET: ${a} ${box.score[awaySeat]}, ${h} ${box.score[box.home]}${box.innings > INNINGS ? ` (${box.innings} innings)` : ''}. Build-A-Player`
    const url = `${window.location.origin}/baseball`
    try {
      if (navigator.share) await navigator.share({ text, url })
      else { await navigator.clipboard?.writeText(`${text} ${url}`); setCopied(true); setTimeout(() => setCopied(false), 1800) }
    } catch { /* (dismissed) */ }
  }
  const [copied, setCopied] = useState(false)
  const head = tie ? 'TIED' : won ? 'WIN' : 'LOSS'
  const how = ENDED[box.ended] ?? (box.innings > INNINGS ? `${box.innings} INNINGS` : 'FINAL')

  return (
    <div className="ag-screen ag-screen--baseball btl sxr">
      <header className="sxr-head">
        <motion.div className={`sxr-res${won ? ' is-w' : tie ? ' is-t' : ' is-l'}`} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: EASE_OUT }}>
          <b>{head}</b>
          <span><small>{match.practice ? 'PRACTICE' : 'SIXTY FEET'}</small>{how}</span>
        </motion.div>
        <div className="sxr-score">
          {[mine, them].map(seat => {
            const p = players[seat]
            return (
              <span key={seat} className={`sxr-side${box.winner === seat ? ' is-lead' : ''}`}>
                {p?.bot ? <span className="bti-cpu sxr-cpu">CPU</span> : <AvatarBadge name={p?.name} cos={p?.cos} uid={seat === mine ? null : p?.uid ?? null} self={seat === mine} size={40} />}
                <span className="sxr-who">{p?.bot ? 'CPU' : <NameTag name={nameOf(p)} cos={p?.cos} uid={seat === mine ? null : p?.uid ?? null} self={seat === mine} plate={false} />}<small>{seat === box.home ? 'HOME' : 'AWAY'}</small></span>
                <b>{box.score[seat]}</b>
              </span>
            )
          })}
        </div>
      </header>

      <div className="btl-body sxr-body">
        <section className="sxr-line" aria-label="Line score">
          <div className="sxr-line-t" role="table" style={{ '--inn': box.innings }}>
            <div className="sxr-line-row is-head" role="row">
              <span />{Array.from({ length: box.innings }, (_, i) => <span key={i}>{i + 1}</span>)}<span className="is-tot">R</span><span className="is-tot">H</span><span className="is-tot">E</span>
            </div>
            {order.map(seat => (
              <div key={seat} className={`sxr-line-row${seat === mine ? ' is-me' : ''}`} role="row">
                <span className="sxr-line-name">{nameOf(players[seat])}</span>
                {box.line[seat].map((r, i) => <span key={i}>{r == null ? 'X' : r}</span>)}
                <b className="is-tot">{box.score[seat]}</b><span className="is-tot">{box.hits[seat]}</span><span className="is-tot">0</span>
              </div>
            ))}
          </div>
        </section>

        {kp && (
          <section className="sxr-key">
            <div className="btl-sec"><span className="btl-sec-title">THE PLAY</span></div>
            <p className="sxr-key-txt"><small>{inningWord(kp.inning, kp.half)}, {nameOf(players[kp.seat])}</small><b>{kp.call || kp.kind}</b></p>
          </section>
        )}

        {!match.practice && (rated || streak != null) && (
          <section className="sxr-rated" aria-label="Online rating">
            {rated && <span className="sxr-rating"><small>ONLINE RATING</small><TierChip rating={rated.rating} size="sm" /><b>{rated.rating}</b><i className={rated.delta >= 0 ? 'is-up' : 'is-down'}>{rated.delta >= 0 ? `+${rated.delta}` : `−${Math.abs(rated.delta)}`}</i></span>}
            {streak > 0 && <span className="sxr-streak"><small>STREAK</small><b>{streak >= 3 && <IconFlame size={14} />}W{streak}</b></span>}
          </section>
        )}
        {match.practice && <p className="sxr-note">Practice against the CPU: no rating, no record.</p>}

        <Lines title="BATTING" order={[mine, them]} players={players} head={['PA', 'AB', 'H', 'HR', 'RBI', 'BB', 'K', 'SB']}
          cells={seat => { const x = box.lines[seat].bat; return [x.pa, x.ab, x.h, x.hr, x.rbi, x.bb, x.k, x.sb] }} mine={mine} />
        <Lines title="PITCHING" order={[mine, them]} players={players} head={['IP', 'H', 'R', 'BB', 'K', 'HR', 'PC']}
          cells={seat => { const x = box.lines[seat].pit; return [ip(x.outs), x.h, x.r, x.bb, x.k, x.hr, x.pitches] }} mine={mine} />

        <div className="sxr-acts">
          <button className="ag-btn btl-btn btl-go" onClick={() => { sfx('tap'); haptic('medium'); onRematch() }}>{match.practice ? 'PRACTICE AGAIN' : 'REMATCH'}</button>
          <div className="sxr-acts-row">
            <button className="ag-btn btl-btn btl-btn--line" onClick={share}>{copied ? 'COPIED' : 'SHARE'}</button>
            <button className="ag-btn btl-btn btl-btn--line" onClick={() => { sfx('back'); onDone() }}>DONE</button>
          </div>
        </div>
      </div>
      {rc && rated && <RatingChange from={rated.rating - rated.delta} to={rated.rating} label="SIXTY FEET" onClose={() => { sfx('tap'); setRc(false) }} />}
    </div>
  )
}

function Lines({ title, order, players, head, cells, mine }) {
  return (
    <section className="sxr-box" aria-label={title}>
      <div className="btl-sec"><span className="btl-sec-title">{title}</span></div>
      <div className="sxr-bt" role="table" style={{ '--cols': head.length }}>
        <div className="sxr-bt-row is-head" role="row"><span />{head.map(h => <span key={h}>{h}</span>)}</div>
        {order.map(seat => (
          <div key={seat} className={`sxr-bt-row${seat === mine ? ' is-me' : ''}`} role="row">
            <span className="sxr-bt-name">{nameOf(players[seat])}</span>
            {cells(seat).map((c, i) => <span key={i}>{c}</span>)}
          </div>
        ))}
      </div>
    </section>
  )
}
