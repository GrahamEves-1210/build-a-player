// A football playoff / bowl game played live, the sim kit's way: the score bug (ScoreBug), the speed (SpeedControl)
// and the scoring plays as they land (PlayByPlay). The game is LiveGame.jsx's: the same timeline (lib/scoreTimeline.js,
// every play worth what it is and adding up to the final), the same ten seconds at Fast, the overtime break. Slow /
// Slowest / pause, and Skip (the game goes final at once). Nothing moves on by itself (owner 11-30): the final holds
// with one key, "Next up: <round>" after a win that leads on (nextLabel), Continue otherwise.
// The speed is the page's (it carries from game to game): speed, paused, onSpeed, onPause.
// team: { short, logo, color, color2 } · opp: { name, short, logo, color } (an NFL opponent is looked up by name)
// words: { final, champ, win, loss } what the post line says
import { useEffect, useMemo, useRef, useState } from 'react'
import { TEAMS } from '../../data/nfl-teams'
import { buildScoreTimeline } from '../../lib/scoreTimeline'
import { ScoreBug, SpeedControl, PlayByPlay, LiveControls } from './SimKit'

const GAME_MS = 10_000, TICK_MS = 50, TOTAL = GAME_MS / TICK_MS, GAME_SECS = 3_600, OT_EXTRA = 900
const TEAM_BY_NAME = Object.fromEntries(TEAMS.map(t => [t.name, t]))
const WEATHER = { clear: 'Clear', rain: 'Rain', snow: 'Snow', dome: 'Dome' }
export const FOOTBALL_SPEEDS = [[4, 'Slowest'], [2, 'Slow'], 'pause', [1, 'Fast']]
const clockOf = (gs, ot) => {
  const isOT = ot && gs >= GAME_SECS
  const q = isOT ? 4 : Math.min(3, Math.floor(gs / 900))
  const left = isOT ? Math.max(0, OT_EXTRA - (gs - GAME_SECS)) : 900 - (gs % 900)
  return { q, label: `${isOT ? 'OT' : `Q${q + 1}`} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` }
}
const playWord = e => (e.label === 'TD + 2PT' ? 'touchdown, two-point try good' : e.label === 'TD' ? (e.pts === 6 ? 'touchdown, extra point no good' : 'touchdown') : e.label === 'FG' ? 'field goal' : e.label === 'SAFETY' ? 'safety' : 'score')

// playsInto: the page shows the scoring plays itself (the side rail on a computer): it's handed { rows, phase, label }
export default function FootballLive({ round, opponent, home, weather = null, mySc, oppSc, won, overtime, team, opp = null, isFinal, titleGame = null, onDone, speed = 1, paused = false, onSpeed, onPause, words = {}, neutral = null, playsInto = null, nextLabel = null, doneLabel = 'Continue', userName = null }) {
  const W = { final: 'Super Bowl', champ: 'Champions', win: 'Advancing', loss: 'Eliminated', ...words }
  const oppTeam = TEAM_BY_NAME[opponent]
  const O = { name: opponent, short: opp?.short ?? oppTeam?.short ?? opponent.split(' ').slice(-1)[0].slice(0, 4).toUpperCase(), logo: opp?.logo ?? oppTeam?.logo ?? null, mark: opp?.mark ?? null, color: opp?.color ?? oppTeam?.color ?? '#888' }
  const events = useMemo(() => buildScoreTimeline(mySc, oppSc, overtime), []) // eslint-disable-line react-hooks/exhaustive-deps
  const total = overtime ? GAME_SECS + OT_EXTRA : GAME_SECS
  const [phase, setPhase] = useState('pre')
  const [gs, setGs] = useState(0)
  const [score, setScore] = useState({ my: 0, opp: 0 })
  const [shown, setShown] = useState([])   // events that have landed
  const [otBreak, setOtBreak] = useState(false)
  const L = useRef({ tick: 0, ev: 0, my: 0, opp: 0, done: false, iv: null, otDone: false, hold: false, doneT: null, otT: null })
  const done = useRef(onDone); done.current = onDone
  const step = useRef(null)
  const finish = () => {
    const S = L.current
    if (S.done) return
    S.done = true
    clearInterval(S.iv)
    setScore({ my: mySc, opp: oppSc })
    setShown(events)
    setGs(total - 1)
    setPhase('post')
  }
  step.current = () => {
    const S = L.current
    if (S.hold || S.done) return
    S.tick++
    const g = Math.min(total - 1, Math.round((S.tick / TOTAL) * total))
    setGs(g)
    if (overtime && !S.otDone && g >= GAME_SECS) {
      S.otDone = true; S.hold = true; setOtBreak(true)
      S.otT = setTimeout(() => { S.hold = false; setOtBreak(false) }, 1600)
    }
    let moved = false
    while (S.ev < events.length && events[S.ev].gameSec <= g) {
      const e = events[S.ev++]
      if (e.team === 'me') S.my += e.pts; else S.opp += e.pts
      moved = true
    }
    if (moved) { setScore({ my: S.my, opp: S.opp }); setShown(events.slice(0, S.ev)) }
    if (S.tick >= TOTAL) finish()
  }
  useEffect(() => {
    // (only from the kickoff beat: a Skip inside it has already gone final, and going live after that left a final with
    // no clock and no Continue, the run frozen. College Football, a computer's quick click, 12-02)
    const t = setTimeout(() => setPhase(p => (p === 'pre' ? 'live' : p)), 700)
    return () => { clearTimeout(t); const S = L.current; clearInterval(S.iv); clearTimeout(S.doneT); clearTimeout(S.otT) }
  }, [])
  useEffect(() => {
    const S = L.current
    if (phase !== 'live') return undefined
    clearInterval(S.iv)
    if (!paused && !S.done) S.iv = setInterval(() => step.current(), TICK_MS * speed)
    return () => clearInterval(S.iv)
  }, [phase, speed, paused])

  const me = { short: team?.short ?? String(userName || 'Guest').toUpperCase(), logo: team?.logo, mark: team?.mark ?? null, color: team?.color, score: score.my, me: true }
  const them = { short: O.short, logo: O.logo, mark: O.mark, color: O.color, score: score.opp }
  const ck = clockOf(gs, overtime)
  const progress = overtime && gs >= GAME_SECS ? (gs - GAME_SECS) / (OT_EXTRA - 1) : gs / (GAME_SECS - 1)
  const last = shown[shown.length - 1]
  const isNeutral = neutral ?? round === W.final
  const info = [isNeutral ? 'Neutral site' : home ? 'Home' : 'Away', weather ? WEATHER[weather] ?? weather : null].filter(Boolean).join(', ')
  let runMy = 0, runOpp = 0
  const rows = shown.map((e, i) => {
    if (e.team === 'me') runMy += e.pts; else runOpp += e.pts
    const c = clockOf(e.gameSec, overtime)
    return { key: i, at: c.label, team: e.team === 'me' ? me.short : them.short, what: playWord(e), score: home ? `${runOpp}–${runMy}` : `${runMy}–${runOpp}`, me: e.team === 'me' }   // (away–home, the board's order)
  }).reverse()
  const post = won ? (isFinal ? W.champ : W.win) : W.loss
  useEffect(() => { playsInto?.({ rows, phase, label: titleGame?.name ?? round }) }, [shown.length, phase]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <ScoreBug
        label={titleGame?.name ?? round} sub={titleGame?.venue ?? null} info={info} title={!!titleGame}
        away={home ? them : me} home={home ? me : them} sym={isNeutral ? 'vs' : '@'}
        phase={phase} clock={phase === 'live' ? (otBreak ? 'End of regulation' : ck.label) : phase === 'post' ? `Final${overtime ? '/OT' : ''}` : null}
        progress={phase === 'post' ? 1 : progress}
        pop={phase === 'live' && last ? { key: shown.length, me: last.team === 'me', right: (last.team === 'me') === !!home, text: `▲ ${last.team === 'me' ? me.short : them.short} ${last.label || (last.pts === 8 ? 'TD + 2PT' : last.pts >= 6 ? 'TD' : 'FG')}` } : null}
        result={`${post} ${mySc}–${oppSc}${overtime ? ' OT' : ''}`} win={won}
      />
      <LiveControls phase={phase} won={won} nextLabel={nextLabel} doneLabel={doneLabel} onDone={() => done.current?.()}>
        <SpeedControl steps={FOOTBALL_SPEEDS} speed={speed} paused={paused} onSpeed={onSpeed} onPause={onPause} onSkip={finish} skipLabel={['Skip', 'to final']} />
      </LiveControls>
      {!playsInto && <PlayByPlay rows={rows} title="Scoring plays" empty={phase === 'pre' ? 'Kickoff' : 'No score yet'} />}
    </>
  )
}
