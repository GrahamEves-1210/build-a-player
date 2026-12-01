// 2min Drill's front screens, as pictures (owner 11-30: "too much text ... no visual help"): today's drive as a
// scoreboard with the ball on a strip of field, the build as bars, how it plays in three marks, the streak as numbers.
import './driveHero.css'
import { teamColor, teamColor2, teamName, clockText, spotText } from '../../lib/finalDrive/say'
import { badgeSrc } from './FieldView'

const lum = hex => { const h = String(hex).replace('#', ''); const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 }
const ink = hex => (lum(hex) > 0.58 ? '#0b0f0c' : '#fff')
const ROUND = { W: 'WILD CARD', D: 'DIVISIONAL', C: 'CONF. TITLE', S: 'TITLE GAME' }

// a team as its colours and its letters (no marks)
export function Badge({ ab, big = false }) {
  return <img className={`fdh-badge${big ? ' is-big' : ''}`} src={badgeSrc(ab)} alt={ab} draggable={false} />
}

// the strip of field: our end zone left, theirs right, the ball at its spot, the line to gain
export function MiniField({ d }) {
  const x = 100 - d.yl                 // the ball from our goal line, 0-100
  const toGo = Math.min(100, x + 10)
  const X = v => 8 + v * 0.84            // 8..92 of the width (the end zones are 8 each)
  return (
    <svg className="fdh-field" viewBox="0 0 100 18" preserveAspectRatio="none" aria-hidden="true">
      <rect x="0" y="0" width="100" height="18" fill="#1f6b3a" />
      {[0, 2, 4, 6, 8].map(i => <rect key={i} x={X(i * 10 + 5)} y="0" width="8.4" height="18" fill="#267a44" />)}
      <rect x="0" y="0" width="8" height="18" fill={teamColor(d.me)} />
      <rect x="92" y="0" width="8" height="18" fill={teamColor(d.opp)} />
      {[10, 20, 30, 40, 50, 60, 70, 80, 90].map(v => <line key={v} x1={X(v)} x2={X(v)} y1="0" y2="18" stroke="rgba(245,247,243,.6)" strokeWidth="0.3" />)}
      <line x1={X(x)} x2={X(x)} y1="0" y2="18" stroke="#4ea8ff" strokeWidth="0.9" />
      {d.yl > 10 && <line x1={X(toGo)} x2={X(toGo)} y1="0" y2="18" stroke="#f3d34a" strokeWidth="0.9" />}
      <ellipse cx={X(x)} cy="9" rx="2.3" ry="1.5" fill="#8a4a20" stroke="#f6efe4" strokeWidth="0.3" />
    </svg>
  )
}

// the yardage to go as a sideline chain crew sees it (owner 12-01: "make it our own"): a measuring rule from our goal
// line to theirs, a tick every five yards, the ball's spot, the line to gain, and a bracket over what's left to score
export function Ruler({ d }) {
  const x = 100 - d.yl
  const X = v => 4 + v * 0.92
  const toGo = Math.min(100, x + 10)
  return (
    <div className="fdh-ruler">
      <svg viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
        <rect x="0" y="12" width="4" height="10" fill={teamColor(d.me)} />
        <rect x="96" y="12" width="4" height="10" fill={teamColor(d.opp)} />
        <line x1={X(0)} x2={X(100)} y1="22" y2="22" stroke="rgba(255,255,255,.5)" strokeWidth="0.35" />
        {Array.from({ length: 21 }, (_, i) => i * 5).map(v => <line key={v} x1={X(v)} x2={X(v)} y1={v % 10 ? 19.5 : 17} y2="22" stroke={v === 50 ? '#fff' : 'rgba(255,255,255,.45)'} strokeWidth={v % 50 ? 0.25 : 0.45} />)}
        <rect x={X(x)} y="12" width={X(100) - X(x)} height="3" fill="var(--fd-acc)" opacity=".9" />
        {d.yl > 10 && <line x1={X(toGo)} x2={X(toGo)} y1="11" y2="22" stroke="#f3d34a" strokeWidth="0.55" />}
        <path d={`M ${X(x) - 1.6} 23.8 L ${X(x) + 1.6} 23.8 L ${X(x)} 20.6 Z`} fill="#fff" />
        <line x1={X(x)} x2={X(x)} y1="11" y2="22" stroke="#fff" strokeWidth="0.55" />
      </svg>
      <div className="fdh-ruler-l">
        <span>OWN GOAL</span>
        <b>{d.yl} YARDS TO SCORE</b>
        <span>END ZONE</span>
      </div>
    </div>
  )
}

// today's drive (owner 12-01: "its outside UI is not different enough"): a broadcast bug on top, the spot said as a
// headline, the yards left on a chain crew's rule, the facts in one line
export function DriveHero({ d, kind = null, children }) {
  const m = d.myScore - d.oppScore
  const lead = m < 0 ? `DOWN ${-m}.` : m > 0 ? `UP ${m}.` : 'TIED.'
  const need = m < 0 ? (-m <= 3 ? 'A FIELD GOAL TIES IT' : -m <= 8 ? 'IT TAKES A TOUCHDOWN' : 'TWO SCORES NEEDED') : m > 0 ? 'KEEP THE BALL, KEEP THE LEAD' : 'WIN IT OR GO TO OVERTIME'
  return (
    <section className="fdh-hero">
      <div className="fdh-bug" style={{ '--c1': teamColor(d.me), '--c2': teamColor(d.opp) }}>
        <span className="fdh-bug-t"><Badge ab={d.me} /><em>{d.me}</em><b>{d.myScore}</b></span>
        <span className="fdh-bug-c"><small>Q4</small><b>{clockText(d.clock)}</b></span>
        <span className="fdh-bug-t fdh-bug-t--r"><b>{d.oppScore}</b><em>{d.opp}</em><Badge ab={d.opp} /></span>
      </div>
      {kind && <div className="fdh-kind">{kind}</div>}
      <h2 className="fdh-head"><span className={m < 0 ? 'is-down' : m > 0 ? 'is-up' : ''}>{lead}</span> {clockText(d.clock)} TO PLAY.</h2>
      <div className="fdh-need">{need}</div>
      <Ruler d={d} />
      <div className="fdh-facts">
        <span><small>BALL</small>{spotText(d.yl, d.me, d.opp)}</span>
        <span><small>TIMEOUTS</small>{d.toMine} LEFT</span>
        <span><small>GAME</small>{ROUND[d.round] ?? `WEEK ${d.week}`} · {d.season}</span>
      </div>
      {children}
    </section>
  )
}

// how it plays: three numbered beats
export function Steps() {
  const S = ['SPIN A QB', 'CALL EVERY SNAP', 'GRADED AGAINST NFL PLAY-CALLERS']
  return (
    <ol className="fdh-steps" aria-label="How it plays">
      {S.map((t, i) => <li key={t}><i>{String(i + 1).padStart(2, '0')}</i><b>{t}</b></li>)}
    </ol>
  )
}

// the player's numbers on this device
export function Stats({ streak, best, played }) {
  const S = [[streak, 'DAY STREAK'], [best || '–', 'BEST SCORE'], [played, 'DRIVES PLAYED']]
  return (
    <div className="fdh-stats">
      {S.map(([v, l]) => <span key={l}><b>{v}</b><small>{l}</small></span>)}
    </div>
  )
}

// the build against a league-average QB (owner 11-30: the signs and colours read backwards): a bar right of the middle
// is better than average and green, left is worse and red, whatever the stat; the number says MORE or FEWER in words
export function EffectBars({ eff }) {
  return (
    <div className="fdh-bars">
      {eff.map(([k, v, up]) => {
        const shown = Math.round(Math.abs(v) * 100)
        const good = up ? v >= 0 : v <= 0
        const w = Math.min(50, (Math.abs(v) / 0.6) * 50)
        return (
          <div key={k} className={`fdh-bar ${shown < 2 ? 'is-flat' : good ? 'is-good' : 'is-bad'}`}>
            <span className="fdh-bar-l">{k.toUpperCase()}</span>
            <span className="fdh-bar-t"><i style={good ? { left: '50%', width: `${w}%` } : { right: '50%', width: `${w}%` }} /></span>
            <b>{shown < 2 ? 'AVERAGE' : `${shown}% ${v >= 0 ? 'MORE' : 'FEWER'}`}</b>
          </div>
        )
      })}
    </div>
  )
}
