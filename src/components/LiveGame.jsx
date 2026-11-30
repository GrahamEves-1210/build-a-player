import { useEffect, useRef, useState } from 'react'
import { TEAMS } from '../data/nfl-teams'
import { readableTextColor } from '../utils/simulation'
import { buildScoreTimeline } from '../lib/scoreTimeline'
import { SpeedSeg } from './simFlow'

// The live playoff game: a scoreboard that plays the final score out over ten seconds, the clock, the
// quarters, each score as it lands. Football's season page (SimPage) and College Football's (CFBSimPage).
// Styles: index.css (.plf-*)
// ── Score timeline: lib/scoreTimeline.js (every play worth what it is, the plays add up to the final) ──

const GAME_MS    = 10_000
const TICK_MS    = 50
const TOTAL_TICK = GAME_MS / TICK_MS
const GAME_SECS  = 3_600
const OT_EXTRA   = 900   // virtual seconds added for OT period (900/4500 * 10000ms = 2s)

// ── Live playoff game ─────────────────────────────────────────────────────────

const TEAM_BY_NAME = Object.fromEntries(TEAMS.map(t => [t.name, t]))

const WEATHER_EMOJI = { clear: '☀️', rain: '🌧️', snow: '❄️', dome: '🏟️' }

// Speed: Slowest / Slow / pause / Fast (Fast is the ten-second game) and Skip (the game goes final at once). The speed
// carries from one playoff game to the next. Nothing moves on by itself: the final holds until the player taps on
// (owner 11-30). nextLabel: the round a win leads to (the key reads "Next up: <round>"), null on the last game or a loss.
const FOOTBALL_SPEEDS = [[4, 'Slowest'], [2, 'Slow'], 'pause', [1, 'Fast']]
let lastSpeed = 1
const playWord = e => (e.label === 'TD + 2PT' ? 'Touchdown, two-point try good' : e.label === 'TD' ? (e.pts === 6 ? 'Touchdown, extra point no good' : 'Touchdown') : e.label === 'FG' ? 'Field goal' : e.label === 'SAFETY' ? 'Safety' : e.label || (e.pts >= 6 ? 'Touchdown' : 'Field goal'))

export function PlayoffGame({ round, opponent, home, weather, mySc, oppSc, won, overtime, teamColor, teamAbbr, teamLogo, isFinal, isAllTime, onDone, oppLogo: oppLogoIn = null, oppAbbr: oppAbbrIn = null, finalWord = 'Super Bowl', champWord = '✓ Champions!', winWord = '✓ Advancing', lossWord = '✗ Eliminated', textColor = null, titleGame = null, nextLabel = null, doneLabel = 'Continue' }) {
  const [speed, setSpeed] = useState(lastSpeed)
  const [paused, setPaused] = useState(false)
  const [landed, setLanded] = useState(0)   // how many scoring plays have landed
  const myText = textColor ?? readableTextColor(teamColor)
  const [phase,    setPhase]    = useState('pre')
  const [gameSec,  setGameSec]  = useState(0)
  const [myScore,  setMyScore]  = useState(0)
  const [oppScore, setOppScore] = useState(0)
  const [visEvt,   setVisEvt]   = useState(null)
  const [evtKey,   setEvtKey]   = useState(0)
  const [noAnim,   setNoAnim]   = useState(false)
  const [events]                = useState(() => buildScoreTimeline(mySc, oppSc, overtime))
  const [showOTBanner, setShowOTBanner] = useState(false)
  const totalGameSecs           = overtime ? GAME_SECS + OT_EXTRA : GAME_SECS
  const tickRef      = useRef(0)
  const evtIdxRef    = useRef(0)
  const myScoreRef   = useRef(0)
  const oppScoreRef  = useRef(0)
  const ivRef        = useRef(null)
  const doneRef      = useRef(false)
  const otPauseRef   = useRef(false)   // true while OT break is in progress
  const otTriggered  = useRef(false)   // have we fired the OT pause yet

  const finish = () => {
    if (doneRef.current) return
    doneRef.current = true
    clearInterval(ivRef.current)
    otPauseRef.current = false
    setShowOTBanner(false)
    setNoAnim(true)
    setMyScore(mySc); setOppScore(oppSc)
    myScoreRef.current = mySc; oppScoreRef.current = oppSc
    evtIdxRef.current = events.length
    setLanded(events.length)
    setGameSec(totalGameSecs - 1)
    setPhase('post')
  }
  const stepRef = useRef(null)
  stepRef.current = () => {
    if (otPauseRef.current || doneRef.current) return   // frozen during the OT break
    tickRef.current++
    const tick = tickRef.current
    const gs = Math.min(totalGameSecs - 1, Math.round((tick / TOTAL_TICK) * totalGameSecs))
    setGameSec(gs)
    // Pause at end of regulation before OT starts
    if (overtime && !otTriggered.current && gs >= GAME_SECS) {
      otTriggered.current = true
      otPauseRef.current  = true
      setShowOTBanner(true)
      setTimeout(() => { otPauseRef.current = false; setShowOTBanner(false) }, 1600)
    }
    while (evtIdxRef.current < events.length && events[evtIdxRef.current].gameSec <= gs) {
      const e = events[evtIdxRef.current]
      if (e.team === 'me') { myScoreRef.current += e.pts; setMyScore(myScoreRef.current) }
      else { oppScoreRef.current += e.pts; setOppScore(oppScoreRef.current) }
      setVisEvt(e)
      setEvtKey(k => k + 1)
      evtIdxRef.current++
      setLanded(evtIdxRef.current)
    }
    if (tick >= TOTAL_TICK) finish()
  }
  useEffect(() => {
    const pre = setTimeout(() => setPhase('live'), 700)
    return () => { clearTimeout(pre); clearInterval(ivRef.current) }
  }, [])
  useEffect(() => {
    if (phase !== 'live') return undefined
    clearInterval(ivRef.current)
    if (!paused && !doneRef.current) ivRef.current = setInterval(() => stepRef.current(), TICK_MS * speed)
    return () => clearInterval(ivRef.current)
  }, [phase, speed, paused])

  const isOTPhase = overtime && gameSec >= GAME_SECS
  const q         = isOTPhase ? 4 : Math.min(3, Math.floor(gameSec / 900))
  const qSec      = isOTPhase ? Math.max(0, OT_EXTRA - (gameSec - GAME_SECS)) : 900 - (gameSec % 900)
  const progress  = isOTPhase ? (gameSec - GAME_SECS) / (OT_EXTRA - 1) : gameSec / (GAME_SECS - 1)
  const evtLabel = (pts, label) => `▲ ${label || (pts === 8 ? 'TD + 2PT' : pts >= 6 ? 'TD' : 'FG')}`
  const oppTeam  = TEAM_BY_NAME[opponent]
  const oppLogo  = oppLogoIn ?? oppTeam?.logo
  const oppShort = oppAbbrIn ?? oppTeam?.short ?? opponent.split(' ').slice(-1)[0]

  const postMsg  = won ? (isFinal ? champWord : winWord) : lossWord

  return (
    <>
    <div className={`plf-game${titleGame ? ' plf-game--title' : ''}${phase === 'post' ? (won ? ' plf-game-won' : ' plf-game-lost') : ''}`}>
      <div className="plf-round-row">
        {/* titleGame: { name, venue } — the title game's card (index.css .plf-game--title) */}
        <div className="plf-round-lbl">{titleGame?.name ?? round}{titleGame?.venue && <small className="plf-title-venue">{titleGame.venue}</small>}</div>
        {weather && (
          <div className="plf-weather-block">
            <span className="plf-weather-icon">{WEATHER_EMOJI[weather]}</span>
            <span className="plf-weather-lbl">{weather.charAt(0).toUpperCase() + weather.slice(1)}</span>
          </div>
        )}
      </div>
      <div className="plf-matchup">
        <span>{round === finalWord ? 'vs' : home ? 'vs' : '@'} {opponent}</span>
        {round !== finalWord && <span className="plf-venue-tag">{home ? 'HOME' : 'AWAY'}</span>}
      </div>

      <div className="plf-scoreboard">
        {/* Left side — away team */}
        <div className="plf-score-side plf-score-me">
          {home ? (
            <>{oppLogo && <img src={oppLogo} alt="" className="plf-team-logo" />}
              <div className="plf-team-abbr plf-abbr-opp">{oppShort}</div>
              {isAllTime && <span className="plf-team-alltime">★ All-Time</span>}
              <div className="plf-score-num plf-score-opp-num"><span key={noAnim ? 'opp-final' : oppScore} className={noAnim ? '' : 'plf-num-pop'}>{oppScore}</span></div></>
          ) : (
            <>{teamLogo && <img src={teamLogo} alt="" className="plf-team-logo" />}
              <div className="plf-team-abbr" style={{ color: myText }}>{teamAbbr}</div>
              {isAllTime && <span className="plf-team-alltime">★ All-Time</span>}
              <div className="plf-score-num" style={{ color: myText }}><span key={noAnim ? 'my-final' : myScore} className={noAnim ? '' : 'plf-num-pop'}>{myScore}</span></div></>
          )}
        </div>

        <div className="plf-score-mid">
          <span className="plf-at-sym">{round === finalWord ? 'vs' : '@'}</span>
          {showOTBanner ? (
            <div className="plf-ot-banner">OT</div>
          ) : phase === 'live' ? (
            <div className="plf-live-pill">
              <span className="plf-live-dot" />LIVE
            </div>
          ) : phase === 'post' ? (
            <div className={`plf-result-badge ${won ? 'plf-rb-win' : 'plf-rb-loss'}`}>
              {won ? 'W' : 'L'}{overtime && <span className="plf-ot-tag">OT</span>}
            </div>
          ) : null}
        </div>

        {/* Right side — home team */}
        <div className="plf-score-side plf-score-opp">
          {home ? (
            <>{teamLogo && <img src={teamLogo} alt="" className="plf-team-logo plf-logo-opp" />}
              <div className="plf-team-abbr" style={{ color: myText }}>{teamAbbr}</div>
              {isAllTime && <span className="plf-team-alltime">★ All-Time</span>}
              <div className="plf-score-num" style={{ color: myText }}><span key={noAnim ? 'my-final' : myScore} className={noAnim ? '' : 'plf-num-pop'}>{myScore}</span></div></>
          ) : (
            <>{oppLogo && <img src={oppLogo} alt="" className="plf-team-logo plf-logo-opp" />}
              <div className="plf-team-abbr plf-abbr-opp">{oppShort}</div>
              {isAllTime && <span className="plf-team-alltime">★ All-Time</span>}
              <div className="plf-score-num plf-score-opp-num"><span key={noAnim ? 'opp-final' : oppScore} className={noAnim ? '' : 'plf-num-pop'}>{oppScore}</span></div></>
          )}
        </div>
      </div>

      {phase === 'live' && (
        <>
          <div className="plf-status-row">
            <div className="plf-qtr-dots">
              {[0,1,2,3,...(isOTPhase ? [4] : [])].map(i => (
                <div
                  key={i}
                  className={`plf-qtr-dot${i < q ? ' plf-qd-done' : i === q ? ' plf-qd-active' : ''}${i === 4 ? ' plf-qd-ot' : ''}`}
                  style={i === q ? { background: i === 4 ? '#fbbf24' : teamColor, boxShadow: `0 0 10px ${i === 4 ? '#fbbf2499' : teamColor + '99'}` } : {}}
                />
              ))}
            </div>
            <div className="plf-clock-box">
              <span className={`plf-qtr-lbl${isOTPhase ? ' plf-qtr-lbl-ot' : ''}`}>{isOTPhase ? 'OT' : `Q${q + 1}`}</span>
              <span className="plf-clk-sep">·</span>
              <span className="plf-clock-time">
                {Math.floor(qSec / 60)}:{String(qSec % 60).padStart(2, '0')}
              </span>
            </div>
          </div>
          <div className="plf-progress">
            <div className="plf-progress-fill" style={{ width: `${progress * 100}%`, background: teamColor }} />
          </div>
        </>
      )}

      {visEvt && phase === 'live' && (
        <div key={evtKey} className={`plf-score-evt ${visEvt.team === 'me' ? 'plf-evt-me' : 'plf-evt-opp'} ${(visEvt.team === 'me') === home ? 'plf-evt-right' : 'plf-evt-left'}`}>
          {evtLabel(visEvt.pts, visEvt.label)} · {visEvt.team === 'me' ? teamAbbr : oppShort}
        </div>
      )}

      {phase === 'post' && (
        <div className={`plf-post-line ${won ? 'plf-pl-won' : 'plf-pl-lost'}`}>
          <span>{postMsg}</span>
          <span className="plf-post-score">{mySc} – {oppSc}{overtime && <span className="plf-post-ot"> OT</span>}</span>
        </div>
      )}
    </div>
    {phase !== 'post'
      ? <SpeedSeg className="sv2-speed" steps={FOOTBALL_SPEEDS} speed={speed} paused={paused} skipLabel={['Skip to', 'final']}
          onSpeed={v => { lastSpeed = v; setSpeed(v); setPaused(false) }} onPause={() => setPaused(true)} onSkip={finish} />
      : <button type="button" className="simp-cta sv2-next" onClick={onDone}>{won && nextLabel ? `Next up: ${nextLabel}` : doneLabel}</button>}
    {landed > 0 && (
      <section className="sv2-plays" aria-live="polite">
        <div className="sv2-head">Scoring plays</div>
        <ol>
          {(() => {
            let a = 0, b = 0
            const rows = events.slice(0, landed).map((e, i) => {
              if (e.team === 'me') a += e.pts; else b += e.pts
              const ot = overtime && e.gameSec >= GAME_SECS
              const qq = ot ? 'OT' : `Q${Math.min(3, Math.floor(e.gameSec / 900)) + 1}`
              const left = ot ? Math.max(0, OT_EXTRA - (e.gameSec - GAME_SECS)) : 900 - (e.gameSec % 900)
              const me = e.team === 'me'
              // the running score reads away–home, the board's order
              return { i, me, at: `${qq} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, who: me ? teamAbbr : oppShort, what: playWord(e), score: home ? `${b}–${a}` : `${a}–${b}` }
            })
            return rows.reverse().map(r => (
              <li key={r.i} className={r.me ? 'is-me' : ''}>
                <span className="sv2-plays-at">{r.at}</span>
                <span className="sv2-plays-what"><b>{r.who}</b> {r.what}</span>
                <span className="sv2-plays-score">{r.score}</span>
              </li>
            ))
          })()}
        </ol>
      </section>
    )}
    </>
  )
}
