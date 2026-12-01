// 2 Minute Drill's front screens, as pictures (owner 11-30: "too much text ... no visual help"): today's drive as a
// scoreboard with the ball on a strip of field, the build as bars, how it plays in three marks, the streak as numbers.
import './driveHero.css'
import { teamColor, teamColor2, teamName, clockText, spotText } from '../../lib/finalDrive/say'
import { badgeSrc } from './FieldView'
import { IconBuild, IconWhistle, IconCheck, IconFlame, IconTrophy, IconCalendar } from '../app/icons'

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
      <rect x="0" y="0" width="100" height="18" fill="#1a6437" />
      {[0, 2, 4, 6, 8].map(i => <rect key={i} x={X(i * 10 + 5)} y="0" width="8.4" height="18" fill="#1d6b3b" />)}
      <rect x="0" y="0" width="8" height="18" fill={teamColor(d.me)} />
      <rect x="92" y="0" width="8" height="18" fill={teamColor(d.opp)} />
      {[10, 20, 30, 40, 50, 60, 70, 80, 90].map(v => <line key={v} x1={X(v)} x2={X(v)} y1="0" y2="18" stroke="rgba(255,255,255,.35)" strokeWidth="0.3" />)}
      <line x1={X(x)} x2={X(x)} y1="0" y2="18" stroke="#4ea8ff" strokeWidth="0.9" />
      {d.yl > 10 && <line x1={X(toGo)} x2={X(toGo)} y1="0" y2="18" stroke="#f3d34a" strokeWidth="0.9" />}
      <ellipse cx={X(x)} cy="9" rx="2.3" ry="1.5" fill="#8a4a20" stroke="#f6efe4" strokeWidth="0.3" />
    </svg>
  )
}

// today's drive: the board, the situation in big type, the ball on the field
export function DriveHero({ d, kind = null, children }) {
  const m = d.myScore - d.oppScore
  const sit = m < 0 ? `DOWN ${-m}` : m > 0 ? `UP ${m}` : 'TIED'
  return (
    <section className="fdh-hero">
      {kind && <div className="fdh-kind">{kind}</div>}
      <div className="fdh-board">
        <span className="fdh-team"><Badge ab={d.me} big /><b>{d.myScore}</b></span>
        <span className="fdh-clock"><small>Q4</small><b>{clockText(d.clock)}</b></span>
        <span className="fdh-team fdh-team--r"><b>{d.oppScore}</b><Badge ab={d.opp} big /></span>
      </div>
      <div className="fdh-sit"><b className={m < 0 ? 'is-down' : m > 0 ? 'is-up' : ''}>{sit}</b><i>·</i><b>{clockText(d.clock)}</b><i>·</i><b>{spotText(d.yl, d.me, d.opp)}</b></div>
      <MiniField d={d} />
      <div className="fdh-tags">
        <span>{teamName(d.me).toUpperCase()} BALL</span>
        <span>TIMEOUTS {d.toMine}–{d.toOpp}</span>
        <span>{ROUND[d.round] ?? `WEEK ${d.week}`} · {d.season}</span>
      </div>
      {children}
    </section>
  )
}

// how it plays, in three marks
export function Steps() {
  const S = [[IconBuild, 'SPIN A QB'], [IconWhistle, 'CALL EVERY SNAP'], [IconCheck, 'GET GRADED']]
  return (
    <ol className="fdh-steps" aria-label="How it plays">
      {S.map(([I, t], i) => <li key={t}><I size={26} /><b>{t}</b>{i < 2 && <span className="fdh-step-arrow" aria-hidden="true">›</span>}</li>)}
    </ol>
  )
}

// the player's numbers on this device
export function Stats({ streak, best, played }) {
  const S = [[IconFlame, streak, 'DAY STREAK'], [IconTrophy, best || '–', 'BEST SCORE'], [IconCalendar, played, 'DRIVES']]
  return (
    <div className="fdh-stats">
      {S.map(([I, v, l]) => <span key={l}><I size={18} /><b>{v}</b><small>{l}</small></span>)}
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
