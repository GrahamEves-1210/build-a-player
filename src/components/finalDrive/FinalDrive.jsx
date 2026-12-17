// 2min Drill (the code's working name is Final Drive): build a QB, then call the end of a real NFL game with that QB under center.
// A daily game: one real late-game drive a day, the same for everyone; tomorrow, the next one. (Survivor, back-to-back
// fourth quarters, came out: owner 11-30, "clarify 2min drill is daily, remove survivor".) One
// loss ends the run. Every call is graded against the best one (lib/finalDrive/grade.js), the day ends with a score
// against NFL play-callers and the head coach whose calls these look like. Mechanics: docs/final-drive-notes.md.
import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import './finalDrive.css'
import { getUsername } from '../../lib/discord'
import { dayKey, msToReset } from '../../lib/progress'
import { calcOVR, getArchetype } from '../../utils/simulation'
import { TYPES } from '../../data/qbs'
import { sfx, haptic, victory } from '../../lib/juice'
import {
  startState, clone, rngOf, hashStr, qbMods, CALL, DEFS, DEF_SUB, LOOKS, TEMPO, fgProb, fgDist, tempoSecs, memoLine, canOnside,
} from '../../lib/finalDrive/engine'
import { setupSnap, applyDecision, optionsOf } from '../../lib/finalDrive/game'
import { specsFor, evaluate, decisionOf, winChance, percentile, scoreOf, coachMatch, whyLine, markOf, GLYPH, GRADE } from '../../lib/finalDrive/grade'
import { dailyDrive } from '../../lib/finalDrive/drives'
import { lineup, nextRoute, withConcept, conceptName, throwOf, callOfThrow, throwOdds, openMan, ROUTES } from '../../lib/finalDrive/plays'
import { teamName, teamColor, clockText, ordinal, spotText, downText, eventLines, banner } from '../../lib/finalDrive/say'
import FieldView, { badgeSrc } from './FieldView'
import { DriveHero, Stats, EffectBars } from './DriveHero'
import { IconClose, IconArrow } from '../app/icons'
import { formation, choreograph, HASH, FIELD_W } from '../../lib/finalDrive/sim22'
import { liveRoller, livePlay } from '../../lib/finalDrive/live22'
import { kickFormation, kickChoreograph, puntPlay } from '../../lib/finalDrive/kick22'
import { load as loadStore, update as updateStore, payDaily } from '../../lib/finalDrive/store'

const ROUND = { R: null, W: 'Wild Card', D: 'Divisional round', C: 'Conference Championship', S: 'Super Bowl' }
const KIND = { drill: 'THE 2M DRILL', tied: 'ALL TIED UP', protect: 'PROTECT THE LEAD' }
const wait = ms => new Promise(r => setTimeout(r, ms))
const pct = x => `${Math.round(x * 100)}%`
const SPEED = { 1: 1, 2: 0.45 }
const LIVE = 'bap_fd_live'
const loadLive = () => { try { return JSON.parse(localStorage.getItem(LIVE)) } catch { return null } }
const saveLive = v => { try { if (v) localStorage.setItem(LIVE, JSON.stringify(v)); else localStorage.removeItem(LIVE) } catch {} }

function gameLabel(d) {
  const r = ROUND[d.round]
  return `${d.season}${r ? `, ${r}` : `, Week ${d.week}`}, ${teamName(d.away)} at ${teamName(d.home)}`
}
// "MON NOV 30": the Daily's day, New York's
const dayLabel = key => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).replace(/,/g, '').toUpperCase()
// the time to the next drive, ticking
function Countdown() {
  const [, tick] = useState(0)
  useEffect(() => { const id = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(id) }, [])
  const ms = msToReset(), h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000)
  return <b className="fd-count">{h}:{String(m).padStart(2, '0')}:{String(sec).padStart(2, '0')}</b>
}
// days in a row with a scored drive, up to today (yesterday still counts until today's is played)
const streakOf = st => {
  const days = st.days || {}
  let n = 0, k = dayKey()
  if (days[k] == null) k = dayKey(-1)
  for (let i = 0; i < 400 && days[k] != null; i++) { n++; k = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) - 86400000).toISOString().slice(0, 10) }
  return n
}
const quarterOf = s => (s.per === 4 ? 'Q4' : s.per === 5 ? 'OT' : `${s.per - 4}OT`)

function Scoreboard({ s, drive }) {
  const tos = n => <span className="fd-tos">{[0, 1, 2].map(i => <i key={i} className={i < n ? 'is-on' : ''} />)}</span>
  return (
    <div className="fd-sb" role="status" aria-label="Scoreboard">
      <div className="fd-sb-team" style={{ '--tc': teamColor(drive.me) }}>
        <span className="fd-sb-ab"><img className="fd-sb-badge" src={badgeSrc(drive.me)} alt={drive.me} />{s.pos === 0 && !s.over && <i className="fd-poss" />}</span>
        {tos(s.to[0])}
      </div>
      <b className="fd-sb-pts is-me">{s.score[0]}</b>
      <div className={`fd-sb-clock${s.run && !s.over ? ' is-run' : ''}`}><small>{s.over ? 'FINAL' : quarterOf(s)}</small><b>{clockText(s.t)}</b></div>
      <b className="fd-sb-pts">{s.score[1]}</b>
      <div className="fd-sb-team fd-sb-team--r" style={{ '--tc': teamColor(drive.opp) }}>
        <span className="fd-sb-ab">{s.pos === 1 && !s.over && <i className="fd-poss" />}<img className="fd-sb-badge" src={badgeSrc(drive.opp)} alt={drive.opp} /></span>
        {tos(s.to[1])}
      </div>
    </div>
  )
}

function GradeLine({ x }) {
  if (!x) return null
  const m = markOf(x.cost)
  const head = { tempo: 'Before the snap', call: 'The call', def: 'The call', deftime: 'The clock', try: 'The try', kick: 'The kick' }[x.kind]
  return (
    <div className={`fd-grade is-${m}`}>
      <span className="fd-grade-g">{GLYPH[m]}</span>
      <span className="fd-grade-t">
        <b>{head}: {m === 'g' ? (x.best === x.chosen ? 'the best one' : 'as good as any') : `${GRADE[m]}. ${x.bestLabel} was the better call.`}</b>
        {m !== 'g' && <small>{whyLine(x)}</small>}
      </span>
    </div>
  )
}

// ── the dock: what team 0 calls ───────────────────────────────────────────────────────────────────────────────
function Dock({ s, drive, q, men, setMen, onCommit, busy, qbName, target, setTarget, onPanel, ballX }) {
  const o = optionsOf(s)
  const [panel, setPanel] = useState('family')
  const [tempo, setTempo] = useState(null)
  const [oob, setOob] = useState(false)
  const [pa, setPa] = useState(false)
  const [roll, setRoll] = useState(false)
  const [defTo, setDefTo] = useState(false)
  useEffect(() => { setPanel('family'); setTempo(null); setTarget(null); setPa(false); setRoll(false); setDefTo(false) }, [s.snaps, s.phase, s.pos]) // eslint-disable-line react-hooks/exhaustive-deps
  // each new snap opens the pass game with a concept a coordinator would call for this down, distance, spot, clock,
  // hash and the defense's look (one of a few: plays.js)
  useEffect(() => { if (s.pos === 0 && (s.phase === 'play' || s.phase === 'try2')) setMen(ms => withConcept(ms, s, { ballX, seed: hashStr(`${drive.id}|${s.snaps}|${s.look}`) })) }, [s.snaps, s.phase, s.pos, s.down, s.ytg]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onPanel?.(panel) }, [panel]) // eslint-disable-line react-hooks/exhaustive-deps
  const hurryDefault = o.tempo?.length ? (s.score[0] <= s.score[1] ? 'hurry' : 'milk') : null
  const tmp = tempo ?? hurryDefault
  const go = dec => { sfx('tap'); haptic('light'); onCommit(dec) }
  const off = (call, extra = {}) => go({ tempo: tmp, call, oob, ...extra })

  if (o.need === 'try') {
    return (
      <div className="fd-dock">
        <div className="fd-ask"><h2>THE TRY</h2><span>Up next after the touchdown</span></div>
        <div className="fd-keys fd-keys--2">
          <button className="fd-key" disabled={busy} onClick={() => go({ pat: 'xp' })}><b>KICK IT</b><small>Extra point, about 95%</small></button>
          <button className="fd-key" disabled={busy} onClick={() => go({ pat: 'two' })}><b>GO FOR TWO</b><small>From the 2, about 48%</small></button>
        </div>
      </div>
    )
  }
  if (o.need === 'kick') {
    return (
      <div className="fd-dock">
        <div className="fd-ask"><h2>THE KICKOFF</h2><span>{teamName(drive.me)} kicks</span></div>
        <div className="fd-keys fd-keys--2">
          <button className="fd-key" disabled={busy} onClick={() => go({ kick: 'deep' })}><b>KICK IT DEEP</b><small>Touchback at the 35 most of the time</small></button>
          {canOnside(s, 0) && <button className="fd-key" disabled={busy} onClick={() => go({ kick: 'onside' })}><b>ONSIDE</b><small>Recovered about 1 in 12</small></button>}
        </div>
      </div>
    )
  }
  if (o.need === 'defense') {
    return (
      <div className="fd-dock">
        <div className="fd-ask"><h2>DEFENSE</h2><span>{downText(s)}, {spotText(s.yl, drive.opp, drive.me)}</span></div>
        {o.timeout && (
          <button className={`fd-toggle${defTo ? ' is-on' : ''}`} onClick={() => setDefTo(v => !v)} aria-pressed={defTo}>
            <b>TIMEOUT FIRST</b><small>{s.to[0]} left, stops the clock at {clockText(s.t)}</small>
          </button>
        )}
        <div className="fd-keys fd-keys--3">
          {o.defs.map(k => <button key={k} className="fd-key" disabled={busy} onClick={() => go({ def: k, timeout: defTo })}><b>{DEFS[k].toUpperCase()}</b><small>{DEF_SUB[k]}</small></button>)}
        </div>
      </div>
    )
  }
  if (o.need !== 'offense') return null

  const look = s.look ? LOOKS[s.look] : null
  const memo = memoLine(s)
  const fam = { run: CALL_IDS('run'), rpo: CALL_IDS('rpo'), trick: CALL_IDS('trick') }
  const allowed = new Set([...o.calls, ...o.specials])
  const sp = o.specials
  const two = s.phase === 'try2'
  const head = (
    <div className="fd-ask">
      <h2>{two ? 'TWO-POINT TRY' : 'THE CALL'}</h2>
      <span>{downText(s)}, {spotText(s.yl, drive.me, drive.opp)}</span>
      {panel !== 'family' && <button className="fd-back" onClick={() => { sfx('tap'); setPanel('family') }}>BACK</button>}
    </div>
  )
  const read = look && (
    <div className="fd-read"><span>DEFENSE</span><b>{look[0]}</b><small>{look[1]}</small>{memo && <em>{memo}</em>}</div>
  )
  const tempoRow = !two && o.tempo.length > 0 && panel === 'family' && (
    <div className="fd-seg" role="radiogroup" aria-label="Tempo">
      {o.tempo.map(k => (
        <button key={k} role="radio" aria-checked={tmp === k} className={tmp === k ? 'is-on' : ''} onClick={() => { sfx('tap'); setTempo(k) }}>
          <b>{TEMPO[k].toUpperCase()}</b>
          <small>{k === 'timeout' ? `${s.to[0]} left` : (() => { const n = tempoSecs(k, q); return s.t - n <= 0 ? 'clock runs out' : `about ${n}s` })()}</small>
        </button>
      ))}
    </div>
  )
  const sideline = !two && (
    <button className={`fd-toggle fd-toggle--sm${oob ? ' is-on' : ''}`} onClick={() => setOob(v => !v)} aria-pressed={oob}>
      <b>GET OUT OF BOUNDS</b><small>{oob ? 'On: carriers head for the sideline' : 'Off'}</small>
    </button>
  )

  if (panel === 'family') {
    return (
      <div className="fd-dock">
        {head}{read}{tempoRow}
        <div className="fd-keys fd-keys--4">
          {['run', 'pass', 'rpo', 'trick'].map(k => <button key={k} className="fd-key fd-key--fam" disabled={busy} onClick={() => { sfx('tap'); setPanel(k) }}><b>{k === 'rpo' ? 'RPO' : k.toUpperCase()}</b></button>)}
        </div>
        {sp.length > 0 && (
          <div className="fd-keys fd-keys--sp">
            {sp.includes('fg') && <button className="fd-key fd-key--sp" disabled={busy} onClick={() => off('fg')}><b>FIELD GOAL</b><small>{s.run && s.to[0] > 0 && s.t < 15 ? 'Timeout, then ' : ''}{fgDist(s)} yards, {pct(fgProb(fgDist(s)))} to make</small></button>}
            {sp.includes('rundown') && <button className="fd-key fd-key--sp" disabled={busy} onClick={() => off('rundown')}><b>RUN IT DOWN</b><small>To 0:03, then a timeout</small></button>}
            {sp.includes('punt') && <button className="fd-key fd-key--sp" disabled={busy} onClick={() => off('punt')}><b>PUNT</b><small>Flip the field</small></button>}
            {sp.includes('spike') && <button className="fd-key fd-key--sp" disabled={busy} onClick={() => go({ call: 'spike' })}><b>SPIKE IT</b><small>Stops the clock, uses a down</small></button>}
            {sp.includes('kneel') && <button className="fd-key fd-key--sp" disabled={busy} onClick={() => off('kneel')}><b>KNEEL</b><small>Run the clock</small></button>}
          </div>
        )}
        {sideline}
      </div>
    )
  }
  if (panel === 'run') {
    const row = (cls, label) => {
      const ids = fam.run.filter(id => CALL[id].cls === cls && allowed.has(id))
      if (!ids.length) return null
      return (
        <div className="fd-row" key={cls}>
          <span className="fd-row-l">{label}</span>
          <span className="fd-row-k">
            {ids.length === 2
              ? ids.slice().sort(a => (CALL[a].side === 'weak' ? -1 : 1)).map(id => <button key={id} className="fd-mini" disabled={busy} onClick={() => off(id)}>{CALL[id].side === 'weak' ? '← WEAK' : 'STRONG →'}</button>)
              : <button className="fd-mini" disabled={busy} onClick={() => off(ids[0])}>CALL IT</button>}
          </span>
        </div>
      )
    }
    return (
      <div className="fd-dock">
        {head}{read}
        <div className="fd-rows">{row('outside', 'Toss')}{row('tackle', 'Off tackle')}{row('inside', 'Inside zone')}{row('middle', 'Dive')}{row('qb', `QB keeper, ${qbName}`)}{row('sneak', `QB sneak, ${qbName}`)}</div>
        {sideline}
      </div>
    )
  }
  if (panel === 'rpo') {
    return (
      <div className="fd-dock">
        {head}{read}
        <p className="fd-note">{qbName} reads the box: a light one, the handoff; a loaded one, the quick throw.</p>
        <div className="fd-keys fd-keys--2">
          <button className="fd-key" disabled={busy} onClick={() => off('rpo_weak')}><b>← WEAK SIDE</b></button>
          <button className="fd-key" disabled={busy} onClick={() => off('rpo_strong')}><b>STRONG SIDE →</b></button>
        </div>
        {sideline}
      </div>
    )
  }
  if (panel === 'trick') {
    return (
      <div className="fd-dock">
        {head}{read}
        <div className="fd-keys fd-keys--2">
          {fam.trick.map(id => <button key={id} className="fd-key" disabled={busy} onClick={() => off(id)}><b>{CALL[id].label.toUpperCase()}</b><small>{TRICK_SUB[id]}</small></button>)}
        </div>
      </div>
    )
  }
  // the pass game: the five men, their routes and their odds; target one, or snap it to the open man
  const throwFor = p => throwOf(p, { pa, roll })
  return (
    <div className="fd-dock">
      {head}{read}
      {(() => {
        const p = men.find(m => m.id === target)
        if (p) { const t = throwFor(p); return <button className="fd-snap" disabled={busy} onClick={() => off(callOfThrow(t), { route: t, to: p.name, tid: p.id })}>SNAP: TO {p.name.toUpperCase()}</button> }
        return <button className="fd-snap" disabled={busy} onClick={() => { const r = rngOf(hashStr(String(s.snaps) + drive.id)); const m = openMan(s, men, s.def, q, r); const t = throwFor(m); off(callOfThrow(t), { route: t, to: null }) }}>SNAP: OPEN MAN</button>
      })()}
      <div className="fd-chips">
        <button className={`fd-chip${pa ? ' is-on' : ''}`} aria-pressed={pa} onClick={() => { setPa(v => !v); setRoll(false) }}>PLAY-ACTION</button>
        <button className={`fd-chip${roll ? ' is-on' : ''}`} aria-pressed={roll} onClick={() => { setRoll(v => !v); setPa(false) }}>BOOTLEG</button>
        <button className={`fd-chip${oob ? ' is-on' : ''}`} aria-pressed={oob} onClick={() => setOob(v => !v)}>GET OUT OF BOUNDS</button>
      </div>
      <p className="fd-note"><b className="fd-concept">{conceptName(men).toUpperCase()}</b> Tap a man to throw to him. Tap his route to change it.</p>
      <div className="fd-men">
        {men.map(p => {
          const t = throwFor(p), call = callOfThrow(t), odds = throwOdds(s, call, t, q, 240, hashStr(p.id + p.route + s.snaps))
          return (
            <div key={p.id} className={`fd-man${target === p.id ? ' is-on' : ''}`}>
              <button className="fd-man-main" onClick={() => { sfx('tap'); setTarget(target === p.id ? null : p.id) }} aria-pressed={target === p.id}>
                <span className="fd-man-pos">{p.pos}</span>
                <span className="fd-man-name">{p.name}</span>
                <span className="fd-man-odds">{odds.caught >= 0.7 ? 'Open' : odds.caught >= 0.5 ? 'Tight window' : 'Covered'}{odds.ypp >= 9 ? ', a shot downfield' : ''}{odds.picked >= 0.04 ? <em>, risk of a pick</em> : null}</span>
              </button>
              <button className="fd-route" onClick={() => { sfx('tap'); setMen(ms => ms.map(m => (m.id === p.id ? { ...m, route: nextRoute(m) } : m))) }} aria-label={`Change ${p.name}'s route`}>{ROUTES[p.route].label.toUpperCase()}</button>
            </div>
          )
        })}
      </div>
      <div className="fd-keys fd-keys--2">
        <button className="fd-key fd-key--sp" disabled={busy || !allowed.has('screen')} onClick={() => off('screen')}><b>SCREEN</b><small>Blockers out in front</small></button>
        {allowed.has('hail_mary')
          ? <button className="fd-key fd-key--sp" disabled={busy} onClick={() => off('hail_mary')}><b>HAIL MARY</b><small>Everybody to the end zone</small></button>
          : <button className="fd-key fd-key--sp" disabled={busy} onClick={() => { const p = men.find(m => ROUTES[m.route].cls === 'quick') ?? men[0]; const t = { cls: 'quick', loc: p.side === 'strong' ? 'right' : 'left', pa: false, roll: false }; off(callOfThrow(t), { route: t, to: p.name, tid: p.id }) }}><b>QUICK GAME</b><small>Ball out fast</small></button>}
      </div>
    </div>
  )
}
const CALL_IDS = fam => Object.values(CALL).filter(c => c.fam === fam).map(c => c.id)
const TRICK_SUB = { trick_flea: 'Pitch, pitch back, deep shot', trick_reverse: 'A receiver around the end', trick_pass: 'A receiver throws it', trick_direct: 'Snap straight to the back' }

// ── the whole mode ────────────────────────────────────────────────────────────────────────────────────────────
export default function FinalDrive({ user, built = null, onBuild, onBuiltTaken, onHome }) {
  const qbName = getUsername(user) || 'Guest'
  const today = dayKey()
  const [store, setStore] = useState(loadStore)
  const daily = useMemo(() => dailyDrive(today), [today])
  const [view, setView] = useState('menu')
  const [run, setRun] = useState(null)          // { mode: 'daily', drive, no, ovr, arch, q }
  const sRef = useRef(null), rRef = useRef(null), runRef = useRef(null)
  const [, bump] = useState(0)
  const rerender = () => bump(n => n + 1)
  const [men, setMen] = useState([])
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)    // the last snap: { ban, lines, wpBefore, wpAfter, graded }
  const [log, setLog] = useState([])
  const [decs, setDecs] = useState([])
  const [wp, setWp] = useState(null)
  const [end, setEnd] = useState(null)
  const [speed, setSpeed] = useState(() => { try { return +localStorage.getItem('bap_fd_speed') || 1 } catch { return 1 } })
  const [flash, setFlash] = useState(null)
  const [pbpOpen, setPbpOpen] = useState(false)
  const skipRef = useRef(null)
  // the field: the play being shown, the spot across the field, the pass call's target and its panel
  const [play, setPlay] = useState(null)
  const animDone = useRef(null)
  const ballXRef = useRef(FIELD_W / 2)
  const [target, setTarget] = useState(null)
  const [panelUp, setPanelUp] = useState('family')
  // the 22 lined up for a state (null: nobody set, a kickoff or the final whistle)
  const formFor = (st, kind = 'normal', under = false) => {
    const R = runRef.current
    if (!st || !R || st.over) return null
    if (st.phase === 'kick') return kickFormation({ k: st.kicker, drive: R.drive, safety: !!st.safetyKick })
    let offTeam = st.pos, losY = st.pos === 0 ? 100 - st.yl : st.yl, k = kind
    if (st.phase === 'try') { offTeam = st.scorer ?? st.pos; losY = offTeam === 0 ? 85 : 15; k = 'fg' }
    const F = formation({ offTeam, losY, ballX: ballXRef.current, drive: R.drive, men, qbName, look: offTeam === 0 ? (st.look || 'light') : 'light', kind: k, under, seed: hashStr(`${R.drive.id}|${st.snaps}|${Math.round(st.t)}`) })
    F.toGo = (st.phase === 'play' || st.phase === 'try2') && st.ytg < st.yl ? st.ytg : null
    return F
  }
  // what the field plays for a snap: the snap itself (a run, a throw, a kick), from the lineup before it
  const playKey = useRef(0)
  const animOf = (s0, ev, dec, live = null) => {
    let evs = ev
    const xp = ev.find(e => e.ev === 'xp')
    if (xp && !ev.some(e => e.ev === 'play' || e.ev === 'fg')) evs = [{ ev: 'fg', team: xp.team, good: xp.good }, ...ev]
    const P = evs.find(e => e.ev === 'play' || e.ev === 'fg' || e.ev === 'punt')
    if (!P) return null
    const kind = P.ev === 'fg' ? 'fg' : P.ev === 'punt' ? 'punt' : 'normal'
    const under = P.kind === 'spike' || P.kind === 'kneel' || P.call === 'qb_sneak'
    // a scrimmage snap was played live by all 22 (live22.js): that's the picture
    if (live?.anim && P.ev === 'play' && P.kind !== 'spike' && P.kind !== 'kneel') {
      const td = ev.some(e => e.ev === 'score' && e.pts === 6 && e.team === 0)
      return { ...live.anim, F: live.F, s0, key: ++playKey.current, celebrate: td }
    }
    const F = formFor(s0, kind, under)
    if (!F) return null
    // the spike, the kneel and the field goal (or the extra point): the same live bodies as every other snap, so
    // nobody jumps and the line plays it out; what the kick did is the engine's
    if (P.ev === 'fg' || (P.ev === 'play' && (P.kind === 'spike' || P.kind === 'kneel'))) {
      const call = P.ev === 'fg' ? 'fg' : P.kind
      const { anim } = livePlay(F, { call, def: 'soft', yl: F.offTeam === 0 ? 100 - F.losY : F.losY, ytg: 10, down: 1, mine: F.offTeam === 0, fg: P.ev === 'fg' ? { good: !!P.good, miss: P.miss ?? null } : null, seed: hashStr(`${runRef.current.drive.id}|${s0.snaps}|${s0.t}|${call}`) })
      return { ...anim, F, s0, key: ++playKey.current, celebrate: false }
    }
    // a punt: on the same live bodies, the net the engine's
    if (P.ev === 'punt') { const a = puntPlay(F, P, { seed: hashStr(`${runRef.current.drive.id}|p|${s0.snaps}|${s0.t}`) }); return { ...a, F, s0, key: ++playKey.current, celebrate: false } }
    const routeOf = Object.fromEntries(men.map(m => [m.id, m.route]))
    const c = choreograph(F, evs, { seed: hashStr(`${runRef.current.drive.id}|${s0.snaps}|${s0.t}`), target: dec?.to ?? null, routeOf, oob: !!dec?.oob, action: dec?.route ? (dec.route.roll ? 'boot' : dec.route.pa ? 'pa' : 'none') : null, actionLoc: dec?.route?.loc ?? null })
    const td = ev.some(e => e.ev === 'score' && e.pts === 6 && e.team === 0)
    return { ...c, F, s0, key: ++playKey.current, celebrate: td }
  }
  // everything the field plays for one decision: the snap, then the kickoff that follows a score (or the kick itself)
  const animsOf = (s0, ev, dec, sAfter, live = null) => {
    const out = []
    const main = animOf(s0, ev, dec, live)
    if (main) out.push(main)
    const ke = ev.find(e => e.ev === 'kickoff' || e.ev === 'onside')
    if (ke) {
      const F = kickFormation({ k: ke.team, drive: runRef.current.drive, safety: !!ke.safety, onside: ke.ev === 'onside' })
      const c = kickChoreograph(F, ke, { seed: hashStr(`${runRef.current.drive.id}|k|${s0.snaps}|${s0.t}`) })
      // (the board during the kick: the score after whatever came before it)
      const sb = { ...clone(sAfter), phase: 'kick', over: false }
      out.push({ ...c, F, s0: sb, key: ++playKey.current, celebrate: c.td && ke.team === 1, kickoff: true })
    }
    return out
  }
  runRef.current = run

  // a game in progress survives a reload (the dice start fresh; everything on the board is as it was)
  useEffect(() => {
    if (built) return
    const L = loadLive()
    if (!L?.s || L.s.over || !L.run?.drive) return
    sRef.current = L.s; rRef.current = rngOf(hashStr(`${L.run.drive.id}|${Date.now()}`))
    setRun(L.run); setLog(L.log || []); setDecs(L.decs || []); setWp(L.wp ?? null); setMen(L.men || lineup(L.run.drive))
    setView('game')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // a build came back from the build page: that's the QB for the run
  useEffect(() => {
    if (!built) return
    const build = built.build || {}
    const ovr = calcOVR(build, TYPES) ?? 70
    const arch = getArchetype(ovr, build, TYPES)
    const q = qbMods(build)
    setRun({ mode: 'daily', drive: daily.drive, no: daily.no, ovr, arch, q, build })
    setView('intro')
    onBuiltTaken?.()
  }, [built]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(() => {
    const R = runRef.current
    const seed = hashStr(`${R.drive.id}|${Date.now()}`)
    const r = rngOf(seed)
    const s = startState(R.drive)
    setupSnap(s, r)
    sRef.current = s; rRef.current = r
    setMen(lineup(R.drive))
    setLog([]); setDecs([]); setResult(null); setEnd(null)
    const w = winChance(s, R.q, 400, seed ^ 99)
    setWp(w); R.wpStart = w
    // the Daily counts once: its first start is the scored one (leaving it half played scores nothing today)
    if (R.mode === 'daily') { const st = loadStore(); R.scored = st.daily?.key !== today; if (R.scored) setStore(updateStore(x => { x.daily = { key: today, started: true } })) }
    saveLive({ run: R, s, log: [], decs: [], wp: w, men: lineup(R.drive) })
    setView('game'); sfx('whistle'); window.scrollTo({ top: 0, behavior: 'instant' })
  }, [today])

  const finish = useCallback((allDecs) => {
    const R = runRef.current, s = sRef.current
    const won = s.result === 'W'
    const p = percentile(allDecs, R.wpStart ?? 0.5, won, hashStr(R.drive.id))
    const score = scoreOf(p)
    const coach = coachMatch(allDecs)
    const worst = allDecs.reduce((a, x) => (x.cost > (a?.cost ?? 0) ? x : a), null)
    let pay = null
    const st = updateStore(st => {
      st.games++; if (won) st.wins++
      if (R.mode === 'daily' && R.scored) { st.daily = { key: today, score, result: s.result, final: s.score.slice(), id: R.drive.id }; st.days = { ...(st.days || {}), [today]: score }; pay = 'daily' }
      st.bestScore = Math.max(st.bestScore || 0, score)
    })
    setStore(st)
    const paid = pay === 'daily' ? payDaily(score, won) : null
    if (won) setTimeout(() => victory({ big: false }), 350)
    else { sfx('deny'); haptic('heavy') }
    setEnd({ won, tie: s.result === 'T', score, coach, worst, paid, final: s.score.slice(), decs: allDecs })
    setTimeout(() => { setView('end'); window.scrollTo({ top: 0, behavior: 'instant' }) }, 1200 * SPEED[speed])
  }, [today, speed])

  const commit = useCallback(async dec => {
    if (busy) return
    const R = runRef.current, s = sRef.current, r = rRef.current
    if (!R || !s || s.over) return
    setBusy(true)
    const s0 = clone(s)
    const wpBefore = wp
    const snapNo = s.snaps
    const ctx = { down: s0.down, ytg: s0.ytg, yl: s0.yl, t: s0.t, per: s0.per, pos: s0.pos, phase: s0.phase, snap: snapNo }
    const specs = specsFor(s0, dec)
    const stop = { stop: false }
    const grading = Promise.all(specs.map((sp, i) => evaluate(s0, sp.options, R.q, { seed: hashStr(`${R.drive.id}|${snapNo}|${i}`), signal: stop }).then(v => (v ? decisionOf(sp, v, ctx) : null))))
    const posBefore = s0.pos
    // the snap itself is played by all 22: lined up the way the field shows it, seeded by the spot and the call (the
    // same call in the same spot is the same play for everyone)
    const lastLive = {}
    const live = liveRoller({
      formOf: act => formFor(s0, 'normal', act.call === 'qb_sneak'),
      seedOf: (act, st, df) => hashStr(`${R.drive.id}|${s0.snaps}|${s0.down}|${s0.ytg}|${s0.yl}|${Math.round(s0.t)}|${act.call}|${df}|${act.tid ?? act.to ?? ''}|${act.route?.name ?? ''}|${act.route?.pa ? 'pa' : act.route?.roll ? 'boot' : ''}|${act.oob ? 1 : 0}`),
      last: lastLive,
    })
    const ev = applyDecision(s, dec, r, R.q, { live })
    setupSnap(s, r)
    // the snap: all 22 play out what the engine rolled; tap the field (or Space) to skip to the end of it
    setResult({ snapping: true })
    const anims = animsOf(s0, ev, dec, s, lastLive)
    for (const anim of anims) {
      const done = new Promise(res => { animDone.current = res })
      setPlay(anim)
      await Promise.race([done, wait((anim.T + 4) * 1000)])
      animDone.current = null
      // the spot: the next snap goes off the hash nearest where he went down (a new possession or a kickoff, the middle)
      ballXRef.current = anim.kickoff ? (anim.tag === 'TACKLED' ? Math.max(HASH[0], Math.min(HASH[1], anim.endX)) : FIELD_W / 2) : s.pos === posBefore && s.phase === 'play' ? Math.max(HASH[0], Math.min(HASH[1], anim.endX)) : FIELD_W / 2
      await wait(650 * SPEED[speed])
      setPlay(null)
      if (anims.length > 1) await wait(120)
    }
    if (!anims.length) await wait(300)
    rerender()
    const lines = eventLines(ev, { qb: qbName, rb: R.drive.rb, rec: R.drive.rec, me: R.drive.me, opp: R.drive.opp })
    const ban = banner(ev)
    const graded = (await grading).filter(Boolean)
    const wpAfter = winChance(s, R.q, 600, hashStr(`${R.drive.id}|wp|${snapNo}`))
    setWp(wpAfter)
    const all = [...decs, ...graded]
    setDecs(all)
    setResult({ ban, lines, wpBefore, wpAfter, graded })
    setLog(l => [{ t: s0.t, per: s0.per, down: s0.phase === 'play' ? `${ordinal(s0.down)} & ${s0.ytg >= s0.yl ? 'goal' : s0.ytg}` : '', lines, graded, score: s.score.slice() }, ...l])
    // game feel: a touchdown stamps, a turnover shakes, a first down pops the chains
    const td = ev.some(e => e.ev === 'score' && e.pts === 6)
    if (td) { const mine = ev.find(e => e.ev === 'score' && e.pts === 6).team === 0; setFlash(mine ? 'td' : 'bad'); sfx(mine ? 'complete' : 'deny'); haptic(mine ? 'success' : 'heavy') }
    else if (ban?.tone === 'loss' && /TURNOVER|SACK/.test(ban.big)) { setFlash('bad'); haptic('heavy') }
    else if (ev.some(e => e.ev === 'play' && e.first && e.team === 0)) { setFlash('first'); sfx('tick') }
    else if (ev.some(e => e.ev === 'fg' && e.good && e.team === 0)) { setFlash('td'); sfx('complete') }
    setTimeout(() => setFlash(null), 900)
    setBusy(false)
    if (s.over) { finish(all); saveLive(null) }
    else { rerender(); saveLive({ run: R, s, log: [{ t: s0.t, per: s0.per, down: s0.phase === 'play' ? `${ordinal(s0.down)} & ${s0.ytg >= s0.yl ? 'goal' : s0.ytg}` : '', lines, graded, score: s.score.slice() }, ...log].slice(0, 80), decs: all, wp: wpAfter, men }) }
  }, [busy, wp, decs, speed, qbName, finish, log, men])

  // keyboard: space skips the snap
  useEffect(() => {
    const k = e => { if (e.code === 'Space' && skipRef.current) { e.preventDefault(); skipRef.current() } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  // A phone: the call deck is kept clear of the tab bar (audit 12-15: at 390x844 the RUN / PASS / RPO / TRICK keys sat
  // behind it on every snap, and at 375x667 the whole deck did). When a call is due the page moves just far enough to
  // bring the deck's foot above the bar; when the snap goes it comes back to the field.
  const gameRef = useRef(null)
  const dockUp = view === 'game' && !play
  useEffect(() => {
    if (view !== 'game' || typeof window === 'undefined' || !window.matchMedia('(max-width: 699px)').matches) return
    if (!dockUp) { window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    const id = setTimeout(() => {
      const root = gameRef.current, dock = root?.querySelector('.fd-dock')
      if (!dock) return
      const clear = Math.max(0, parseFloat(getComputedStyle(root).paddingBottom) - 18)   // (the tab bar, off the page's own bottom padding)
      const over = dock.getBoundingClientRect().bottom - (window.innerHeight - clear)
      if (Math.abs(over) > 2) window.scrollBy({ top: over, behavior: 'smooth' })
    }, 60)
    return () => clearTimeout(id)
  }, [view, dockUp, panelUp, result]) // eslint-disable-line react-hooks/exhaustive-deps

  // leaving a game asks once (today's scored run, left half played, scores nothing)
  const [leaving, setLeaving] = useState(false)
  useEffect(() => { if (!leaving) return; const t = setTimeout(() => setLeaving(false), 2500); return () => clearTimeout(t) }, [leaving])
  const leave = () => {
    sfx('back')
    if (!leaving) { setLeaving(true); return }
    setLeaving(false)
    saveLive(null)
    setView('menu')
  }
  const setSpd = v => { setSpeed(v); try { localStorage.setItem('bap_fd_speed', String(v)) } catch {} }
  const toBuild = () => { sfx('tap'); onBuild?.({ mode: 'daily' }) }
  const dailyDone = store.daily?.key === today

  // ── menu: today's drive as the picture, one key ──
  if (view === 'menu' || !run) {
    const d = daily.drive
    const done = dailyDone && store.daily.score != null
    return (
      <div className="fd fd--menu">
        <div className="fd-top">
          <span className="fd-topbtn fd-topbtn--ghost" aria-hidden="true" />
          <h1 className="fd-title">THE 2M DRILL</h1>
          {/* the way out: the X at the top right, as on every mode's screen */}
          <button className="ag-round-btn fd-x" onClick={() => { sfx('back'); onHome?.() }} aria-label="Home"><IconClose size={16} /></button>
        </div>
        <div className="fd-dailybar">DAILY DRIVE NO. {daily.no}, {dayLabel(today)}</div>
        <div className="fdm-grid">
        <DriveHero d={d} kind={d.kind === 'drill' ? null : KIND[d.kind]}>
          {done && (
            <div className="fdh-done">
              <b className={`fd-score is-${store.daily.score >= 70 ? 'g' : store.daily.score >= 40 ? 'y' : 'r'}`}>{store.daily.score}</b>
              <span><small>TODAY</small><em>{store.daily.result === 'W' ? 'WON' : store.daily.result === 'T' ? 'TIED' : 'LOST'} {store.daily.final?.join('–')}</em></span>
              <span><small>NEXT DRIVE</small><Countdown /></span>
            </div>
          )}
          {!dailyDone
            ? <button className="fd-cta fdh-play" onClick={toBuild}>PLAY TODAY&apos;S DRIVE</button>
            : <button className="fd-cta fd-cta--2" onClick={toBuild}>PRACTICE REPLAY</button>}
        </DriveHero>
        <aside className="fdm-side">
          <Stats streak={streakOf(store)} best={store.bestScore} played={store.games} />
        </aside>
        </div>
      </div>
    )
  }

  const d = run.drive
  // ── intro: the build, as bars, and the drive ──
  if (view === 'intro') {
    // what the build does to the snaps against a league-average QB (the engine's own multipliers): [label, change, more is good]
    const Q = run.q
    const eff = [['Completions', Q.comp - 1, true], ['Sacks taken', Q.sack - 1, false], ['Interceptions', Q.int - 1, false], ['Scrambles', Q.scr - 1, true], ['Deep shots', Q.deep - 1, true]]
    return (
      <div className="fd fd--intro">
        <div className="fd-top">
          <button className="bap-iconbtn fd-back-key" onClick={() => { sfx('back'); setView('menu') }} aria-label="Back to the menu"><IconArrow size={18} style={{ transform: 'rotate(180deg)' }} /></button>
          <h1 className="fd-title fd-title--sm">{`DAILY DRIVE NO. ${run.no}`}</h1>
          <span className="fd-topbtn fd-topbtn--ghost" aria-hidden="true" />
        </div>
        <section className="fd-qb">
          <div className="fd-qb-ovr"><b>{run.ovr}</b><small>OVR</small></div>
          <div className="fd-qb-txt">
            <div className="fd-qb-name">{qbName}</div>
            <div className="fd-qb-arch">{run.arch}</div>
          </div>
        </section>
        <EffectBars eff={eff} />
        <DriveHero d={d} kind={KIND[d.kind]}>
          <button className="fd-cta fdh-play" onClick={start}>TAKE THE FIELD</button>
        </DriveHero>
      </div>
    )
  }

  // ── the end of the game ──
  if (view === 'end' && end) {
    const realWon = d.realFinal[0] > d.realFinal[1], realTie = d.realFinal[0] === d.realFinal[1]
    const same = end.won === realWon && !end.tie && !realTie
    const vs = end.won && !realWon ? `BEAT ${d.coach.split(' ').slice(-1)[0].toUpperCase()}` : !end.won && realWon ? `${d.coach.split(' ').slice(-1)[0].toUpperCase()} DID BETTER` : same ? `SAME AS ${d.coach.split(' ').slice(-1)[0].toUpperCase()}` : 'A DIFFERENT ENDING'
    return (
      <div className="fd fd--end">
        <div className="fd-top">
          <button className="bap-iconbtn fd-back-key" onClick={() => { sfx('back'); setView('menu') }} aria-label="Back to the menu"><IconArrow size={18} style={{ transform: 'rotate(180deg)' }} /></button>
          <h1 className="fd-title fd-title--sm">{`DAILY DRIVE NO. ${run.no}`}</h1>
          <span className="fd-topbtn fd-topbtn--ghost" aria-hidden="true" />
        </div>
        <section className={`fd-final is-${end.won ? 'win' : end.tie ? 'tie' : 'loss'}`}>
          <div className="fd-final-head">{end.won ? `${teamName(d.me).toUpperCase()} WINS IT` : end.tie ? 'IT ENDS IN A TIE' : `${teamName(d.me).toUpperCase()} FALLS SHORT`}</div>
          <div className="fd-final-score"><span>{d.me}</span><b>{end.final[0]}</b><i>–</i><b>{end.final[1]}</b><span>{d.opp}</span></div>
          <div className="fd-strip" aria-label="Every call's grade">{end.decs.map((x, i) => <i key={i} className={`is-${markOf(x.cost)}`} title={x.chosenLabel}>{GLYPH[markOf(x.cost)]}</i>)}</div>
        </section>
        <section className="fd-scorecard">
          <b className={`fd-score is-${end.score >= 70 ? "g" : end.score >= 40 ? "y" : "r"}`}>{end.score}</b>
          <div><p>Better than {end.score}% of NFL play-callers from the same spot.</p>{!run.scored && <small>A replay: today's score stays {store.daily?.score ?? 'as it was'}. Only the first run counts.</small>}</div>
        </section>
        <section className="fd-vs">
          <div className="fd-eyebrow">{qbName.toUpperCase()} VS {d.coach.toUpperCase()}</div>
          <div className="fd-vs-big">{vs}</div>
          <p>In the real game, {d.coach}'s {teamName(d.me)} {REAL[d.result] ?? 'finished the drive'}; final {teamName(d.me)} {d.realFinal[0]}, {teamName(d.opp)} {d.realFinal[1]}. {d.coach.split(' ').slice(-1)[0]}'s first call was {FIRST[d.firstCall] ?? 'a pass'}.</p>
        </section>
        {end.coach && (
          <section className="fd-coach">
            <div className="fd-eyebrow">CALLED IT LIKE</div>
            <div className="fd-coach-name">{end.coach.name}</div>
            <small>{end.coach.teams.map(teamName).join(', ')}, {end.coach.from}–{end.coach.to}, {end.coach.snaps} late-game snaps</small>
            {end.coach.why.length > 0 && <p>Like him, {qbName} {end.coach.why.join(', and ')}.</p>}
          </section>
        )}
        {end.worst && end.worst.cost > 0 && (
          <section className="fd-worst">
            <div className="fd-eyebrow">WHAT COST THE MOST</div>
            <p>{clockText(end.worst.t)} {end.worst.per === 4 ? 'Q4' : 'OT'}{end.worst.phase === 'play' && end.worst.pos === 0 ? `, ${ordinal(end.worst.down)} & ${end.worst.ytg >= end.worst.yl ? "goal" : end.worst.ytg}` : ''}: {end.worst.chosenLabel}. {end.worst.bestLabel} was the better call.</p>
          </section>
        )}
        {end.paid && user && <div className="fd-paid">+{end.paid.xp} XP, +{end.paid.coins} COINS</div>}
        <details className="fd-break">
          <summary>EVERY CALL</summary>
          <ol>{end.decs.map((x, i) => <li key={i} className={`is-${markOf(x.cost)}`}><span>{GLYPH[markOf(x.cost)]}</span><b>{clockText(x.t)}</b> {x.chosenLabel}{x.cost ? <small>, {x.bestLabel} was better</small> : null}</li>)}</ol>
        </details>
        <div className="fd-endbtns">
          <div className="fd-tomorrow"><b>COME BACK TOMORROW FOR THE NEXT DRIVE</b><span>The next one in <Countdown /></span></div>
          <button className="fd-cta" onClick={() => { sfx('back'); onHome?.() }}>HOME</button>
          <button className="fd-cta fd-cta--2" onClick={toBuild}>REPLAY TODAY&apos;S DRIVE (PRACTICE)</button>
        </div>
      </div>
    )
  }

  // ── the game ──
  const s = sRef.current
  if (!s) return null
  const R = result
  const formNow = formFor(s)
  // while a snap plays out, the board shows the game as it was at the snap
  const shown = play?.s0 ?? s
  return (
    <div className="fd fd--game" ref={gameRef}>
      <div className="fd-top">
        <button className={`fd-topbtn${leaving ? ' is-warn' : ''}`} onClick={leave}>{leaving ? 'LEAVE?' : 'LEAVE'}</button>
        <h1 className="fd-title fd-title--sm">{`DAILY DRIVE NO. ${run.no}`}</h1>
        <div className="fd-speed" role="radiogroup" aria-label="Speed">
          {[1, 2].map(v => <button key={v} role="radio" aria-checked={speed === v} className={speed === v ? 'is-on' : ''} onClick={() => setSpd(v)}>{v}×</button>)}
        </div>
      </div>
      <div className="fd-play">
        <div className="fd-main">
          <div className="fd-left">
          <Scoreboard s={shown} drive={d} />
          <div className="fd-sit">{shown.over ? 'FINAL' : shown.phase === 'kick' ? 'KICKOFF' : shown.phase === 'try' ? 'THE TRY' : `${downText(shown)}, ${spotText(shown.yl, shown.pos === 0 ? d.me : d.opp, shown.pos === 0 ? d.opp : d.me)}, ${play ? 'the snap' : shown.run ? 'clock running' : 'clock stopped'}`}</div>
          <div className="fd-fieldwrap">
            <FieldView s={s} drive={d} form={play ? play.F : formNow} play={play} playKey={play?.key} speed={speed} skipRef={skipRef} onDone={() => animDone.current?.()}
              preview={!play && panelUp === 'pass' && s.pos === 0 ? Object.fromEntries(men.map(m => [m.id, m.route])) : null} target={target} celebrate={!!play?.celebrate}
              onTapMan={panelUp === 'pass' ? id => { sfx('tap'); if (target === id) setMen(ms => ms.map(m => (m.id === id ? { ...m, route: nextRoute(m) } : m))); else setTarget(id) } : null} />
          </div>
          </div>
          <div className="fd-side">
          <div className={`fd-result${R?.snapping ? ' is-snap' : R?.ban ? ` is-${R.ban.tone}` : ''}`} aria-live="polite">
            {!R ? <p className="fd-result-idle">{s.phase === 'kick' ? `${teamName(s.kicker === 0 ? d.me : d.opp)} kicks off.` : `${teamName(d.me)} ball. ${qbName} is under center.`}</p>
              : R.snapping ? <p className="fd-result-idle">Snap... <small>tap the field to skip</small></p>
                : (
                  <>
                    {R.ban && <div className={`fd-ban is-${R.ban.tone}`}>{R.ban.big}</div>}
                    {R.lines.map((l, i) => <p key={i} className={l.kind === 'play' ? 'fd-line' : 'fd-line fd-line--note'}>{l.text}</p>)}
                    {R.wpBefore != null && <div className="fd-wp"><span>WIN CHANCE</span><b>{pct(R.wpBefore)}</b><i>→</i><b className={R.wpAfter >= R.wpBefore ? 'is-up' : 'is-down'}>{pct(R.wpAfter)}</b></div>}
                    {R.graded.map((x, i) => <GradeLine key={i} x={x} />)}
                  </>
                )}
          </div>
          {!s.over && !play && <Dock s={s} drive={d} q={run.q} men={men} setMen={setMen} onCommit={commit} busy={busy || !!play} qbName={qbName} target={target} setTarget={setTarget} onPanel={setPanelUp} ballX={ballXRef.current} />}
          </div>
        </div>
        <aside className={`fd-pbp${pbpOpen ? ' is-open' : ''}`}>
          <button className="fd-pbp-head" onClick={() => setPbpOpen(v => !v)} aria-expanded={pbpOpen}>
            <span>PLAY-BY-PLAY</span>
            <span className="fd-scale" aria-hidden="true"><i className="is-r" /><i className="is-o" /><i className="is-y" /><i className="is-g" /></span>
          </button>
          <ol className="fd-pbp-list">
            {log.map((e, i) => (
              <li key={log.length - i}>
                <span className="fd-pbp-t">{clockText(e.t)}{e.per > 4 ? ' OT' : ''}{e.down ? `, ${e.down}` : ''}</span>
                {e.lines.map((l, j) => <span key={j} className={l.kind === 'play' ? 'fd-pbp-l' : 'fd-pbp-l fd-pbp-l--note'}>{l.text}</span>)}
                {e.graded.length > 0 && <span className="fd-pbp-g">{e.graded.map((x, j) => <i key={j} className={`is-${markOf(x.cost)}`}>{GLYPH[markOf(x.cost)]} {x.chosenLabel}</i>)}</span>}
              </li>
            ))}
            {!log.length && <li className="fd-pbp-empty">The first snap is coming up.</li>}
          </ol>
        </aside>
      </div>
    </div>
  )
}
const REAL = { Touchdown: 'scored a touchdown on that drive', 'Field goal': 'kicked a field goal on that drive', Punt: 'punted', Turnover: 'turned it over', 'Turnover on downs': 'turned it over on downs', 'End of half': 'ran out the clock', 'Missed field goal': 'missed a field goal', 'Opp touchdown': 'gave up a touchdown the other way', Safety: 'gave up a safety' }
const FIRST = { run: 'a run', quick: 'a quick throw', mid: 'an intermediate throw', deep: 'a deep shot', screen: 'a screen', kneel: 'a kneel-down', spike: 'a spike', pass: 'a pass' }
