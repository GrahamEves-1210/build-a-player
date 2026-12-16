// SIXTY FEET: the game screen, a card duel (RULES_V 2). Each pitch is one turn: both players pick in secret, the room
// reveals both picks and the result at once. The pitcher plays a pitch card onto a spot of the zone (MAX EFFORT on top,
// HOLD with a runner who can go); the hitter plays the pitch he expects onto the spot he's looking at, or TAKE, or
// SWING AWAY (POWER on top, STEAL with a runner who can go). Drag a card, or tap a card then tap a spot; re-pick freely
// until both are locked. The screen is TurnScreen.jsx; this owns the turn and talks to the room on its wire (proto.js).
//
//   <SixtyGame match net onEnd onLeave />   (SixtyLobby)  ·  <SixtyGame source onLeave />   (the dev screen)
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { sfx, haptic, loadSfx } from '../../lib/juice'
import { colorsFor } from '../app/MgStage.jsx'
import { MLB_TEAMS } from '../../data/mlb-teams.js'
import { MLB_ATTR, BAT_TYPES, PIT_TYPES } from '../../data/mlb-attrs.js'
import { valToGrade } from '../../utils/simulation.js'
import { spectrumColor } from '../../lib/gradeColors.js'
import { PITCH_TRAIT } from '../../lib/sixty/tune.js'
import { batSeat, pitSeat, arsenalFor, fatigueOf, boxScore } from '../../lib/sixty/rules.js'
import { catcherSign } from '../../lib/sixty/cpu.js'
import { ovrOf } from '../../lib/sixty/core.js'
import { seeded } from '../../lib/rng.js'
import { EMOTES } from '../../lib/blacktopCore.js'
import { wrapNet, practiceRoom } from '../../lib/sixty/net.js'
import { IconChat, IconClose } from '../app/icons'
import { TurnScreen, Banner, ViewToggle, AtBatLog, CountBig, BugName } from './TurnScreen.jsx'
import { AvatarBadge } from '../app/NameTag'
import { PitchCard, ActionCard, Pips, whoOf } from './cards.jsx'
import { Diamond } from './diamond.jsx'
import { PITCH_LOOK } from './look.js'
import { spotAt, spotWords } from './board.jsx'
import { outcomeLine, logWord, whyOf, lookCell, newBook, bookResult, statWord, wornOf, halfLabel } from './turn.js'

const isDesk = () => typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerWidth > window.innerHeight
const teamOf = seat => (seat?.team && MLB_TEAMS.find(t => t.short === seat.team)) || (seat?.cards?.bat?.contact?.team && MLB_TEAMS.find(t => t.short === seat.cards.bat.contact.team)) || null
const nameOf = p => p?.name || (p?.cpu || p?.bot ? 'CPU' : 'Guest')
// the two names as the screen shows them: two guests (or two of the same name) read GUEST and GUEST 2
const namesOf = seats => { const n = [0, 1].map(i => nameOf(seats?.[i])); if (n[0].toUpperCase() === n[1].toUpperCase()) n[1] = `${n[1]} 2`; return n }
// the reactions' quick-chat lines (between plate appearances)
export const QUICK_SX = ['Nice pitch', 'Good swing', 'Got me', 'You sat on that', 'Good game', 'Rematch?']
const BANNER_MS = 2600

export default function SixtyGame({ match, net: line, onEnd, source: given, onFinal, onLeave, onMessage }) {
  // the line: the one the lobby holds (online), practice on the device, or one handed in (the dev screen)
  const source = useMemo(() => given ?? (line ? wrapNet(line) : practiceRoom({
    seed: match.code, secret: match.secret, cards: match.cards, names: (match.players ?? []).map(nameOf), me: match.seat ?? 0,
    home: match.home, seats: (match.clean ?? []).map(c => (c ? { cards: c } : {})),
  })), []) // eslint-disable-line react-hooks/exhaustive-deps
  // (closed when the screen really goes: StrictMode's dev double run unmounts and mounts again at once)
  const closing = useRef(0)
  useEffect(() => { clearTimeout(closing.current); return () => { if (!given) closing.current = setTimeout(() => source.close?.(), 0) } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [room, setRoom] = useState(null)        // { seats, you, practice, code }
  const [s, setS] = useState(null)              // the room's latest state
  const [win, setWin] = useState(null)          // the open turn: callWindow + { pn, until, role }
  const [locks, setLocks] = useState({})        // { pit, bat } for the open pn
  const [sent, setSent] = useState(null)        // the pick this device last sent for the open pn (its key)
  const [pick, setPick] = useState({ id: null, cell: null, boost: false, runner: false })
  const [lifted, setLifted] = useState(null)    // a card tapped, waiting for its spot
  const [reveal, setReveal] = useState(null)    // the last result, on the board until the next turn opens
  const [banner, setBanner] = useState(null)    // the lower third over the board
  const [moment, setMoment] = useState(null)    // HOME RUN, a new half-inning, the final
  const [anim, setAnim] = useState(null)        // the diamond's play
  const [fin, setFin] = useState(null)
  const [net, setNet] = useState({})
  const [said, setSaid] = useState(null)
  const [sheet, setSheet] = useState(null)      // 'chat' | a seat (his cards)
  const [view, setView] = useState('ab')
  const [desk, setDesk] = useState(isDesk)
  const [drag, setDrag] = useState(null)        // { id, x, y, over }
  const [, setTick] = useState(0)
  const book = useRef(newBook())
  const [, setBookN] = useState(0)
  const meRef = useRef(null), sRef = useRef(null), winRef = useRef(null), pickRef = useRef(pick)
  sRef.current = s; winRef.current = win; pickRef.current = pick
  const ratedRef = useRef(null), streaksRef = useRef(null)
  const onMsg = useRef(onMessage); onMsg.current = onMessage
  const timers = useRef(new Set())
  const later = (ms, fn) => { const id = setTimeout(() => { timers.current.delete(id); fn() }, ms); timers.current.add(id); return id }
  useEffect(() => () => { for (const id of timers.current) clearTimeout(id) }, [])
  const geo = useRef(null), boardEl = useRef(null)
  // (the checks read this: how long each pick took, the game's length)
  const pace = useRef({ opens: {}, picks: [], start: null })

  // ── the room's messages ──
  useEffect(() => {
    const off = source.on(m => {
      onMsg.current?.(m)
      if (m.t === 'rated') ratedRef.current = m
      if (m.t === 'streaks') streaksRef.current = m
      switch (m.t) {
        case 'room': {
          meRef.current = m.you === 'watch' ? 'watch' : (m.you ?? 0)
          setRoom({ seats: m.seats, you: meRef.current, practice: !!m.practice, code: m.code })
          if (m.state) { sRef.current = m.state; setS(m.state) }
          if (m.open && m.open.pn !== winRef.current?.pn) {
            onOpen({ ...m.open, state: m.state })
            if (m.open.locked) setLocks({ ...m.open.locked })
            // (back after a drop: what this device had locked in, on the board again)
            if (m.open.mine) {
              const c = m.open.mine
              const p = m.open.role === 'pit' ? (c.ibb ? { id: 'ibb', cell: null, boost: false, runner: false } : { id: c.pitch, cell: c.cell, boost: !!c.max, runner: !!c.hold }) : { id: c.swing === 'guess' ? c.sit : c.swing === 'take' ? 'take' : 'away', cell: c.swing === 'guess' ? c.look : null, boost: !!c.power, runner: !!c.steal }
              setPick(p); setSent(keyOf(p))
            }
          }
          break
        }
        case 'open': onOpen(m); break
        case 'locked': {
          if (winRef.current?.pn !== m.pn) break
          setLocks(l => ({ ...l, [m.side]: true }))
          if (meRef.current !== 'watch' && m.side !== myRole()) { sfx('tick'); haptic('light') }
          break
        }
        case 'result': onResult(m); break
        case 'half': {
          setWin(null); setReveal(null); setBanner(null)
          const me = meRef.current, st = sRef.current
          const pitNow = st ? pitSeat({ ...st, half: m.half }) : null
          const sub = me === 'watch' || !st ? null : pitNow === me ? 'PITCHING' : 'AT BAT'
          setMoment({ kind: 'half', title: halfLabel(m.half, m.inning), sub: sub ? `${namesRef.current[me]?.toUpperCase()} ${sub}` : null, score: m.score })
          sfx('swap'); later(2400, () => setMoment(x => (x?.kind === 'half' ? null : x)))
          break
        }
        case 'final': {
          setWin(null); setFin(m)
          try { localStorage.setItem('bap_sx_games', String(Number(localStorage.getItem('bap_sx_games') || 0) + 1)) } catch {}
          const me = meRef.current, won = Number.isInteger(me) && m.winner === me
          setMoment({ kind: 'final', title: m.winner == null ? 'ALL SQUARE' : `${namesRef.current[m.winner]?.toUpperCase()} WINS`, sub: m.ended === 'walkoff' ? 'WALK-OFF' : m.ended === 'forfeit' ? 'BY FORFEIT' : m.ended === 'cap' ? 'ON THE CLOCK' : 'FINAL', score: sRef.current ? [...sRef.current.score].sort((a, b) => b - a).join('-') : null })
          sfx(won ? 'sx-crowd' : 'tap')
          break
        }
        case 'net': setNet(n => (n[m.seat] === 'away' ? n : { ...n, [m.seat]: m.q })); break
        case 'away': setNet(n => ({ ...n, [m.seat]: 'away' })); break
        case 'back': setNet(n => ({ ...n, [m.seat]: null })); break
        case 'emote': if (Number.isInteger(m.seat) && EMOTES.includes(m.e)) { setSaid({ seat: m.seat, e: m.e, at: Date.now() }); if (m.seat !== meRef.current) sfx('pop') } break
        case 'chat': if (Number.isInteger(m.seat) && QUICK_SX[m.q]) { setSaid({ seat: m.seat, q: m.q, at: Date.now() }); if (m.seat !== meRef.current) sfx('pop') } break
        default: break
      }
    })
    source.start?.()
    return () => { off() }
  }, [source]) // eslint-disable-line react-hooks/exhaustive-deps

  const namesRef = useRef(['Guest', 'CPU'])
  const [qcTick, setQcTick] = useState(null)   // the quick count ticking on: { seq, i }
  const coachPa = useRef({})                    // plate appearances seen in each role this game (the coaching lines)
  const firstGame = useMemo(() => { try { return Number(localStorage.getItem('bap_sx_games') || 0) < 1 } catch { return false } }, [])
  useEffect(() => {
    if (!qcTick || qcTick.i >= qcTick.seq.length) return
    const id = setTimeout(() => { setQcTick(q => (q === qcTick ? { ...q, i: q.i + 1 } : q)); sfx('tick') }, qcTick.i ? 300 : 380)
    return () => clearTimeout(id)
  }, [qcTick])
  const myRole = () => { const st = sRef.current, me = meRef.current; if (!st || me === 'watch' || !Number.isInteger(me)) return 'watch'; return batSeat(st) === me ? 'bat' : 'pit' }
  function onOpen(m) {
    const w = m.win ?? m
    const st = m.state ?? sRef.current
    if (m.state) { sRef.current = m.state; setS(m.state) }
    const newPa = winRef.current?.pa !== w.pa
    setWin({ ...w, pn: m.pn ?? w.pn, until: source.toLocal(m.until), role: m.role })
    setLocks({}); setSent(null); setReveal(null); setAnim(null); setLifted(null)
    setMoment(x => (x?.kind === 'half' ? null : x))
    setPick(p => ({ id: null, cell: null, boost: false, runner: false, _pa: w.pa, _last: newPa ? null : p }))
    pace.current.opens[m.pn ?? w.pn] = performance.now()
    if (pace.current.start == null) pace.current.start = performance.now()
    if (newPa && st) {
      // a new plate appearance: who's up, and how the count he's already worked got there, ticking on (the quick count)
      const B = batSeat(st), qc = w.qc, at = Date.now(), seq = qcSeq(qc)
      const me = meRef.current
      if (Number.isInteger(me)) { const r = B === me ? 'bat' : 'pit'; coachPa.current[r] = (coachPa.current[r] ?? 0) + 1 }
      // (the prompt keeps the next step; the ticker runs on its own line under it)
      setBanner(null)
      setQcTick({ seq, i: 0, at, qc, done: false })
      later(900 + seq.length * 300 + 1400, () => setQcTick(q => (q?.at === at ? null : q)))
    } else setBanner(null)
  }
  function onResult(m) {
    const before = sRef.current, after = m.state, res = m.res, call = m.call ?? {}
    setWin(null)
    if (!before || !res) { if (after) { sRef.current = after; setS(after) } return }
    bookResult(book.current, m, before); setBookN(n => n + 1)
    const P = pitSeat(before), B = batSeat(before)
    const A = arsenalFor(before)
    const pt = call.pit?.pitch ?? res.path?.type ?? 'FB'
    const pitNode = <PitchCard t={pt} mph={res.path?.mph ?? A[pt]?.mph} grade={A[pt]?.grade} who={whoOf(before.cards && sideChip(P, pt))} />
    const bc = call.bat ?? {}
    const batNode = bc.swing === 'guess' && bc.sit ? <PitchCard t={bc.sit} mph={A[bc.sit]?.mph} grade={A[bc.sit]?.grade} who={whoOf(sideChip(P, bc.sit))} /> : <ActionCard kind={bc.swing === 'take' ? 'take' : 'away'} />
    const names = namesRef.current
    if (res.kind !== 'ibb') setReveal({ pit: { cell: call.pit?.cell ?? 'c4', node: pitNode, who: `${names[P]?.toUpperCase()} THREW` }, bat: { cell: bc.swing === 'guess' ? bc.look : null, node: batNode, who: bc.swing === 'guess' ? `${names[B]?.toUpperCase()} SAT ON` : names[B]?.toUpperCase() }, read: res.read, readWho: `${names[B]?.toUpperCase()} READ IT`, trail: res.path ? { type: pt, to: res.to ?? res.path.to, M: res.path.M, rel: res.path.rel } : null })
    const why = whyOf(res.note, res.verdict, res)
    setBanner({ outcome: outcomeLine(res, before, after), verdict: res.verdict ?? null, why, tone: toneFor(res, B, meRef.current), at: Date.now() })
    // the diamond: the ball in play and the runners; a walk or a steal moves them too
    const moved = JSON.stringify(before.bases) !== JSON.stringify(after.bases) || (after.score[0] + after.score[1]) !== (before.score[0] + before.score[1])
    if (res.kind === 'play' || moved) setAnim({ key: res.pn, before: before.bases, after: after.bases, play: res.kind === 'play' ? res.play : null, runs: (after.score[B] - before.score[B]), walk: res.kind === 'ball' || res.kind === 'ibb' })
    if (res.play?.kind === 'HR') {
      // the home run on the diamond: the arc out of the park drawn big, the runners round, the score ticking, then the word
      const anim = { key: `hr${res.pn}`, before: before.bases, after: after.bases, play: res.play, runs: after.score[B] - before.score[B] }
      setMoment({ kind: 'hr', title: (res.play.runs ?? 1) >= 4 ? 'GRAND SLAM' : 'HOME RUN', name: namesRef.current[B]?.toUpperCase(), from: before.score[B], to: after.score[B], anim, at: Date.now() })
      later(1400, () => { setMoment(x => (x?.kind === 'hr' ? { ...x, scored: true } : x)); sfx('sx-crowd') })
      later(3000, () => setMoment(x => (x?.kind === 'hr' ? null : x)))
    }
    // the sounds, as the moment comes
    const k = res.kind, hard = (res.contact?.ev ?? 0) >= 98
    if (k === 'ball' || k === 'strike') sfx('sx-mitt')
    else if (k === 'whiff') { sfx('sx-swing'); later(90, () => sfx('sx-mitt')) }
    else if (k === 'foul') sfx(res.contact?.tip ? 'sx-tip' : 'sx-foul')
    else if (k === 'play') { sfx(hard ? 'sx-crack' : 'sx-crack-s'); haptic(hard ? 'heavy' : 'medium'); if (res.play?.kind === 'HR' || (!res.play?.out && (before.bases[1] || before.bases[2]))) later(450, () => sfx('sx-crowd')) }
    if (after.pa > before.pa && (k === 'strike' || k === 'whiff')) {
      later(250, () => { sfx('stamp'); haptic('success') })
      if (after.phase !== 'over') { const at = Date.now(); later(450, () => setMoment(x => x ?? { kind: 'k', title: 'STRIKE THREE', tone: toneFor(res, B, meRef.current), at })); later(1350, () => setMoment(x => (x?.kind === 'k' && x.at === at ? null : x))) }
    }
    sRef.current = after; setS(after)
    // the at-bat log: this plate appearance, pitch by pitch
    logRef.current = { pa: before.pa, items: [...(logRef.current.pa === before.pa ? logRef.current.items : []), { n: book.current.pitches.filter(p => p.pa === before.pa).length || 1, type: pt, mph: res.path?.mph, word: logWord(res, before, after)[0], tone: logWord(res, before, after)[1] }] }
  }
  const logRef = useRef({ pa: -1, items: [] })
  // the real card a pitch came from: that seat's pitch chip (the clean build the room handed over)
  const roomRef = useRef(null); roomRef.current = room
  const sideChip = (seat, t) => roomRef.current?.seats?.[seat]?.cards?.pit?.[t === 'FB' ? 'fastball' : PITCH_TRAIT[t]] ?? null

  // ── picking ──
  const role = win ? (win.role ?? myRole()) : myRole()
  const lockedIn = sent && sent === keyOf(pick)
  const bothLocked = !!(locks.pit && locks.bat)
  const canPick = !!win && !fin && role !== 'watch' && !bothLocked
  function update(p) {
    if (!canPick) return
    setPick(x => { const n = { ...x, ...p }; return n })
    haptic('light')
  }
  function chooseCard(id) {
    if (!canPick) return
    sfx('tick')
    if (id === 'take' || id === 'away') { update({ id, cell: null, boost: id === 'take' ? false : pickRef.current.boost }); setLifted(null); return }
    // a pitch card: lifted until a spot is picked (a spot already picked keeps it)
    update({ id }); setLifted(id)
  }
  function chooseSpot(spot) {
    if (!canPick || !spot) return
    const w = winRef.current
    const cell = role === 'bat' ? lookCell(spot, w?.hand ?? 1) : spot
    const cur = pickRef.current
    // (a hitter tapping the zone after TAKE / SWING AWAY: back to a guess, the card still to pick)
    update({ cell, id: role === 'bat' && (cur.id === 'take' || cur.id === 'away') ? null : cur.id })
    setLifted(null); sfx('tick')
  }
  function lockIn(given = null) {
    const w = winRef.current, p0 = given ?? pickRef.current
    // (nothing picked, the pitcher locks the catcher's sign)
    const p = role === 'pit' && !p0.id && signRef.current ? { id: signRef.current.pitch, cell: signRef.current.cell, boost: false, runner: false } : p0
    if (p !== pickRef.current) { pickRef.current = p; setPick(p) }
    if (!w || !canPick || !ready(p)) return
    const msg = role === 'pit'
      ? { t: 'call', pn: w.pn, pit: p.id === 'ibb' ? { pitch: 'FB', cell: 'c4', max: false, hold: false, ibb: true } : { pitch: p.id, cell: p.cell, max: !!p.boost, hold: !!p.runner } }
      : { t: 'call', pn: w.pn, bat: p.id === 'take' ? { swing: 'take', power: false, steal: !!p.runner } : p.id === 'away' ? { swing: 'away', power: !!p.boost, steal: !!p.runner } : { swing: 'guess', sit: p.id, look: p.cell, power: !!p.boost, steal: !!p.runner } }
    source.send(msg)
    setSent(keyOf(p)); setLifted(null)
    haptic('medium'); sfx('send')
    const o = pace.current.opens[w.pn]; if (o) pace.current.picks.push(performance.now() - o)
  }
  const ready = p => !!p.id && (p.id === 'take' || p.id === 'away' || p.id === 'ibb' || !!p.cell)

  // dragging a card from the hand: the card under the finger, the spot it'd land on lit; a tap without a move picks it
  const dragRef = useRef(null)
  function onDragStart(i, e) {
    if (!canPick || e.button > 0) return
    const it = handItems[i]
    if (!it || it.disabled) return
    dragRef.current = { id: it.id, x0: e.clientX, y0: e.clientY, moved: false, pid: e.pointerId }
    const move = ev => {
      const d = dragRef.current
      if (!d || ev.pointerId !== d.pid) return
      if (!d.moved && Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 8) return
      d.moved = true
      const over = overSpot(ev.clientX, ev.clientY)
      setDrag({ id: d.id, x: ev.clientX, y: ev.clientY, over })
    }
    const up = ev => {
      const d = dragRef.current
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
      dragRef.current = null
      setDrag(null)
      if (!d || ev.type === 'pointercancel') return
      if (!d.moved) { chooseCard(d.id); return }
      const spot = overSpot(ev.clientX, ev.clientY)
      if (d.id === 'take' || d.id === 'away') { if (spot || overBoard(ev.clientX, ev.clientY)) chooseCard(d.id); return }
      if (spot) { const cell = role === 'bat' ? lookCell(spot, winRef.current?.hand ?? 1) : spot; update({ id: d.id, cell }); setLifted(null); sfx('tick') }
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  }
  const overBoard = (x, y) => { const r = boardEl.current?.getBoundingClientRect(); return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom }
  const overSpot = (x, y) => { const r = boardEl.current?.getBoundingClientRect(); return r ? spotAt(geo.current, x - r.left, y - r.top) : null }

  // the clock: a quiet tick of the screen while a turn is open
  useEffect(() => {
    if (!win) return
    const id = setInterval(() => setTick(x => x + 1), 250)
    return () => clearInterval(id)
  }, [win?.pn]) // eslint-disable-line react-hooks/exhaustive-deps
  const secsLeft = win ? Math.max(0, Math.ceil((win.until - performance.now()) / 1000)) : null
  // the catcher's sign: the pitcher's suggestion (the card marked SIGN, its spot), the same on every look this pitch
  const signRef = useRef(null)
  const sign = useMemo(() => { const st = sRef.current; if (!win || role !== 'pit' || !st) return null; return catcherSign(st, seeded(`${room?.code ?? 'sx'}:${win.pn}:sign`)) }, [win?.pn, role]) // eslint-disable-line react-hooks/exhaustive-deps
  signRef.current = sign
  const lastSec = useRef(null)
  useEffect(() => { if (secsLeft != null && secsLeft <= 3 && secsLeft > 0 && !lockedIn && lastSec.current !== secsLeft && role !== 'watch') { lastSec.current = secsLeft; sfx('tick') } })

  // the pitcher who lets the clock run down throws the catcher's sign shown on his screen (sent just before the room's)
  useEffect(() => {
    if (!win || role !== 'pit' || lockedIn || secsLeft == null || secsLeft > 1 || !sign) return
    const p = pickRef.current
    if (ready(p)) lockIn(); else lockIn({ id: sign.pitch, cell: sign.cell, boost: false, runner: false })
  })
  // the end: the moment holds, then the results (the lobby's screen) take over
  useEffect(() => {
    if (!fin) return
    const id = setTimeout(() => {
      const state = sRef.current
      if (import.meta.env.DEV) console.info('[sixty] pace', JSON.stringify(paceReport()))
      onFinal?.({ final: fin, state, seats: room?.seats ?? [] })
      if (state) onEnd?.({ state, box: boxScore(state), rated: ratedRef.current, streaks: streaksRef.current })
    }, 3200)
    return () => clearTimeout(id)
  }, [fin]) // eslint-disable-line react-hooks/exhaustive-deps
  const paceReport = () => { const p = pace.current.picks, avg = p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0; return { picks: p.length, avgPickMs: Math.round(avg), gameMs: pace.current.start ? Math.round(performance.now() - pace.current.start) : 0 } }
  useEffect(() => { const on = () => setDesk(isDesk()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on) }, [])
  useEffect(() => { loadSfx(['sx-crack', 'sx-crack-s', 'sx-mitt', 'sx-crowd', 'sx-foul', 'sx-tip', 'sx-swing']); document.documentElement.classList.add('sx-live'); return () => document.documentElement.classList.remove('sx-live') }, [])
  useEffect(() => { if (!said) return; const id = setTimeout(() => setSaid(null), 2800); return () => clearTimeout(id) }, [said])
  // (a reveal holds its banner only so long; the next turn clears it)
  useEffect(() => { if (!banner?.at) return; const id = setTimeout(() => setBanner(b => (b?.at === banner.at && !winRef.current ? null : b)), 4800); return () => clearTimeout(id) }, [banner?.at])

  // ── what the screen shows ──
  const me = room?.you ?? 0
  const names = namesOf(room?.seats); namesRef.current = names
  const colors = useMemo(() => { const m = Number.isInteger(me) ? me : 0; return colorsFor('baseball', teamOf(room?.seats?.[m]), teamOf(room?.seats?.[1 - m])) }, [room?.seats, me])
  const colorOf = seat => (seat === (Number.isInteger(me) ? me : 0) ? colors.us : colors.them)
  if (import.meta.env.DEV && typeof window !== 'undefined') window.__sixty = { source, win, pick, locks, sent, role, s, fin, moment, banner, reveal: !!reveal, lockedIn, pace: paceReport(), book: book.current, geo: () => geo.current, boardRect: () => boardEl.current?.getBoundingClientRect(), chooseCard, chooseSpot, lockIn, toggleBoost: () => update({ boost: !pick.boost }),
    // (dev: a two-run homer on the screen as it stands, for the moment's shots)
    fakeHr: () => { const st = sRef.current; if (!st) return; const B = batSeat(st), after = JSON.parse(JSON.stringify(st)); after.score[B] += 2; after.bases = [false, false, false]; after.pa++; onResult({ t: 'result', pn: st.pn + 1, call: { pit: { pitch: 'FB', cell: 'c1' }, bat: { swing: 'guess', sit: 'FB', look: 'c1' } }, res: { pn: st.pn + 1, kind: 'play', swung: true, contact: { ev: 108, la: 28 }, play: { kind: 'HR', runs: 2, outs: 0, out: false, word: 'HOME RUN', at: { x: 28, z: 118 }, hang: 4 }, verdict: 'SAT ON IT', note: { side: 'bat', trait: 'power', grade: 9 }, read: { type: true, spot: true }, to: { x: 0, y: 0.98 }, path: { type: 'FB', mph: 96 } }, state: after }) } }
  if (!s || !room) return createPortal(<div className="sxg" data-sport="baseball" />, document.body)
  const B = batSeat(s), P = pitSeat(s), A = arsenalFor(s)
  const oppSeat = me === 'watch' ? P : 1 - me
  const used = win?.used ?? s.used?.[P] ?? {}
  const by = book.current.by[P] ?? {}
  const card = t => <PitchCard t={t} mph={A[t]?.mph} grade={A[t]?.grade} who={whoOf(sideChip(P, t))} thrown={used[t] ?? 0} stat={statWord(by[t])} worn={wornOf(used[t])} />
  const handItems = role === 'watch' ? [] : [
    ...A.keys.map(t => ({ id: t, label: `${t}`, node: card(t) })),
    ...(role === 'bat' ? [{ id: 'take', label: 'Take', node: <ActionCard kind="take" /> }, { id: 'away', label: 'Swing away', node: <ActionCard kind="away" /> }] : []),
  ]
  // where he is in his pick: a card to choose (the hand lit, the zone quiet), a spot (the zone lit), or ready to lock
  const step = !canPick ? 'wait' : !pick.id ? 'card' : (pick.id !== 'take' && pick.id !== 'away' && pick.id !== 'ibb' && !pick.cell) ? 'spot' : 'lock'
  const qcSub = !qcTick ? null : !qcTick.seq.length ? 'NEW AT-BAT, 0-0' : `NEW AT-BAT: ${qcTick.seq.slice(0, qcTick.i).join(', ')}${qcTick.i >= qcTick.seq.length ? `, ${qcLine(qcTick.qc).replace(/^STEPS IN, /, '')}` : ''}`
  const hand1 = win?.hand ?? 1
  const words = p => {
    if (!p?.id) return ''
    if (p.id === 'ibb') return 'INTENTIONAL WALK'
    if (role === 'pit') return `${PITCH_LOOK[p.id]?.name ?? p.id}, ${spotWords(p.cell, hand1)}${p.boost ? ', MAX EFFORT' : ''}${p.runner ? ', HOLDING HIM' : ''}`
    const extra = `${p.boost ? ', POWER' : ''}${p.runner ? ', RUNNER GOING' : ''}`
    if (p.id === 'take') return `TAKING${p.runner ? ', RUNNER GOING' : ''}`
    if (p.id === 'away') return `SWINGING AWAY${extra}`
    return `SITTING ${PITCH_LOOK[p.id]?.name ?? p.id}, ${spotWords(p.cell, hand1)}${extra}`
  }
  // the prompt: the next step, in two or three words
  let say, tone = 'go'
  if (fin) { say = 'FINAL'; tone = 'wait' } else if (role === 'watch') { say = `${names[P]} TO ${names[B]}`; tone = 'watch' } else if (!win) { say = 'NEXT PITCH'; tone = 'wait' } else if (lockedIn) { say = 'LOCKED IN'; tone = 'wait' } else if (role === 'pit') {
    say = pick.id === 'ibb' ? 'LOCK IN THE WALK' : !pick.id ? 'PICK A PITCH' : !pick.cell ? 'PICK A SPOT' : 'LOCK IN'
  } else say = !pick.id ? (pick.cell ? 'WHICH PITCH?' : "WHAT'S COMING?") : step === 'spot' ? 'WHERE?' : 'LOCK IN'
  if (say.startsWith('LOCK IN')) tone = 'lock'
  // (a first game on this device: one coaching line a step, for his first two plate appearances in each role)
  const coaching = firstGame && win && !lockedIn && role !== 'watch' && (coachPa.current[role] ?? 0) <= 2
  const coach = !coaching ? null : role === 'pit'
    ? (step === 'card' ? 'MISS HIS GUESS: WEAK CONTACT' : step === 'spot' ? 'CORNERS PAINT, OFF THE PLATE IS A BALL' : 'OR TAKE THE SIGN AND LOCK IN')
    : (step === 'card' ? 'RIGHT PITCH, RIGHT SPOT: BARREL IT' : step === 'spot' ? 'WHERE WILL HE PUT IT?' : 'WRONG GUESS: EASY OUT')
  const oppRole = role === 'watch' ? null : role === 'pit' ? 'bat' : 'pit'
  const oppState = net[oppSeat] === 'away' ? 'away' : oppRole && locks[oppRole] ? 'locked' : 'picking'
  const clock = win && !lockedIn && role !== 'watch' ? { frac: Math.max(0, Math.min(1, (win.until - performance.now()) / 12000)), secs: secsLeft, low: secsLeft <= 4 } : null
  const prompt = { text: say, tone, coach, ticker: qcSub, clock, opp: role === 'watch' || !win ? null : { state: oppState, text: `${names[oppSeat]?.toUpperCase()} ${oppState === 'away' ? 'AWAY' : oppState === 'locked' ? 'LOCKED IN' : 'PICKING'}` } }

  // the zone: this at-bat's pitches (numbered), or the game's; for the pitcher the hitter's looks too
  const paNow = s.pa
  const abPa = reveal && !win ? logRef.current.pa : paNow
  const abPitches = book.current.pitches.filter(p => p.pa === abPa)
  const gamePitches = book.current.pitches.filter(p => p.pit === P)
  const dots = view === 'ab' ? abPitches.map(p => ({ n: p.n, type: p.type, to: p.to })) : gamePitches.map((p, i) => ({ n: `g${i}`, type: p.type, to: p.to, small: true }))
  const looks = book.current.looks.filter(l => l.bat === B && (view === 'ab' ? l.pa === abPa : true))
  const rings = role === 'pit' || role === 'watch' ? looks.map(l => ({ cell: l.cell, sit: l.sit })) : []
  const legend = role === 'bat' ? (view === 'game' ? `WHERE ${names[P]?.toUpperCase()} HAS THROWN` : null) : looks.length ? `RINGS: WHERE ${names[B]?.toUpperCase()} LOOKED` : null
  const isAct = id => id === 'take' || id === 'away'
  const staged = pick.id && pick.id !== 'ibb' && (pick.cell || isAct(pick.id)) ? { cell: isAct(pick.id) ? null : pick.cell, node: isAct(pick.id) ? <ActionCard kind={pick.id} /> : card(pick.id) } : null
  const board = {
    hand: hand1, bats: hand1 > 0 ? `${names[B]?.toUpperCase()} BATS RIGHT` : `${names[B]?.toUpperCase()} BATS LEFT`, dots, rings, over: drag?.over ?? null,
    staged: canPick || lockedIn ? staged : null, hint: role === 'pit' && canPick && !pick.id ? sign?.cell : null,
    choosing: step === 'spot' || (!!drag && !isAct(drag.id)), reveal: !win ? reveal : null, disabled: !canPick, onSpot: chooseSpot, onGeom: g => { geo.current = g },
  }
  // the keys: chat, the stock (MAX EFFORT / POWER, its pips; armed, what it does), LOCK IN saying what it locks
  const stockLeft = role === 'pit' ? (s.stock?.max?.[P] ?? 0) : (s.stock?.power?.[B] ?? 0)
  const runnerFrom = s.bases[1] && !s.bases[2] ? 1 : s.bases[0] && !s.bases[1] ? 0 : -1
  const runnerOk = win && (role === 'pit' ? win.canHold : win.canSteal) && runnerFrom >= 0
  // (the intentional walk: the first pick of a plate appearance, the way a manager signals it before the first pitch)
  const ibbOk = role === 'pit' && win?.canIBB && !book.current.pitches.some(p => p.pa === s.pa)
  const options = role === 'watch' || !win || (!runnerOk && !ibbOk) ? null : (
    <>
      {runnerOk && (
        <button type="button" className="sxk-opt" aria-pressed={!!pick.runner} disabled={!canPick || pick.id === 'ibb'} onClick={() => update({ runner: !pick.runner })}>
          {role === 'pit' ? `HOLD THE RUNNER AT ${runnerFrom === 0 ? '1ST' : '2ND'}` : `SEND HIM, STEAL ${runnerFrom === 0 ? '2ND' : '3RD'}`}
        </button>
      )}
      {ibbOk && (
        <button type="button" className="sxk-opt" aria-pressed={pick.id === 'ibb'} disabled={!canPick} onClick={() => { update(pick.id === 'ibb' ? { id: null } : { id: 'ibb', cell: null, boost: false, runner: false }); setLifted(null) }}>
          WALK HIM
        </button>
      )}
    </>
  )
  const signPick = role === 'pit' && sign && !pick.id ? { id: sign.pitch, cell: sign.cell } : null
  const lockLine = lockedIn || ready(pick) ? words(pick) : signPick ? `SIGN: ${words(signPick)}` : step === 'spot' ? 'PICK A SPOT FIRST' : ''
  const canLock = canPick && !lockedIn && (ready(pick) || !!signPick)
  const spent = !stockLeft && !pick.boost
  const keys = role === 'watch' ? <div className="sxk-note">WATCHING</div> : (
    <>
      <button type="button" className="ag-icon-btn" onClick={() => { sfx('tap'); setSheet('chat') }} aria-label="Reactions and quick chat"><IconChat size={20} /></button>
      <button type="button" className={`sxk-tog is-stock${spent ? ' is-spent' : ''}`} aria-pressed={!!pick.boost} disabled={!canPick || spent || pick.id === 'take' || pick.id === 'ibb'} onClick={() => update({ boost: !pick.boost })}>
        <span>{role === 'pit' ? 'MAX EFFORT' : 'POWER SWING'}</span>
        {pick.boost ? <small>{role === 'pit' ? '+STUFF, TIRES HIM' : '+POWER, MORE WHIFFS'}</small> : spent ? <small>0 LEFT</small> : <Pips kind={role === 'pit' ? 'max' : 'power'} left={stockLeft} word={false} />}
      </button>
      <button type="button" className={`ag-btn sxk-lock${lockedIn && win ? ' is-done' : ''}`} disabled={!canLock} onClick={() => lockIn()}>
        <span>{lockedIn && win ? 'LOCKED IN' : 'LOCK IN'}</span>
        {lockLine && win && <small>{lockLine}</small>}
      </button>
    </>
  )
  // the role: whose job it is (this player's own side marked), the diamond, the matchup in one line
  const fat = fatigueOf(s, P)
  const ovr = (seat, side) => { const c = room.seats?.[seat]?.cards; return c ? ovrOf(c, side) : null }
  const mineSeat = Number.isInteger(me) ? me : B
  const jobOf = seat => (seat === B ? 'AT BAT' : 'PITCHING')
  const other = mineSeat === B ? P : B
  const roleStrip = {
    title: `${names[mineSeat]?.toUpperCase()} ${jobOf(mineSeat)}`, mine: Number.isInteger(me),
    avatar: <span className="sxring" style={{ '--seat': colorOf(mineSeat) }}><AvatarBadge name={names[mineSeat]} cos={room.seats?.[mineSeat]?.cos ?? null} uid={room.seats?.[mineSeat]?.uid ?? null} self={mineSeat === me} size={26} className="cp-avb" /></span>,
    line: `${mineSeat === B ? 'BATTER' : 'PITCHER'} ${ovr(mineSeat, mineSeat === B ? 'bat' : 'pit') ?? ''} VS ${names[other]?.toUpperCase()}'S ${other === B ? 'BATTER' : 'PITCHER'} ${ovr(other, other === B ? 'bat' : 'pit') ?? ''}${fat.over > 0 ? ', TIRING' : ''}`,
    status: net[mineSeat] === 'away' ? 'AWAY' : null, bases: s.bases, color: colorOf(B), anim, onSeat: () => { sfx('tap'); setSheet(other) },
  }
  // the score bug: the players' avatars and names, the score, and the count and outs big in the middle (the quick count
  // ticks on as its pitches are called)
  const shownCount = qcTick && qcTick.i < qcTick.seq.length ? qcCount(qcTick.seq.slice(0, qcTick.i)) : s.count
  const side = seat => ({ short: <BugName name={names[seat]} cos={room.seats?.[seat]?.cos ?? null} uid={room.seats?.[seat]?.uid ?? null} self={seat === me} seat={colorOf(seat)} />, logo: null, score: moment?.kind === 'hr' && seat === B && !moment.scored ? moment.from : s.score[seat], color: colorOf(seat), me: seat === me })
  const bug = { label: <span className="sxbug-l"><span>{halfLabel(s.half, s.inning)}</span><CountBig b={shownCount.b} s={shownCount.s} o={s.outs} /></span>, phase: fin ? 'post' : 'live', away: side(1 - s.home), home: side(s.home), sym: '', progress: 0 }
  const bannerEl = banner ? <Banner outcome={banner.outcome} verdict={banner.verdict} why={banner.why} tone={banner.tone} /> : null
  const skip = () => { if (moment && moment.kind !== 'final') { setMoment(null); sfx('tick') } }
  const plate = seat => {
    const bat = seat === B
    return (
      <span className="sxmo-plate" style={{ '--seat': colorOf(seat) }}>
        <small>{bat ? 'AT BAT' : 'PITCHING'}</small>
        <span className="sxring" style={{ '--seat': colorOf(seat) }}><AvatarBadge name={names[seat]} cos={room.seats?.[seat]?.cos ?? null} uid={room.seats?.[seat]?.uid ?? null} self={seat === me} size={34} className="cp-avb" /></span>
        <strong>{names[seat]?.toUpperCase()}</strong>
        <i>{ovr(seat, bat ? 'bat' : 'pit') ?? ''}</i>
      </span>
    )
  }
  const momentEl = !moment ? null : moment.kind === 'hr' ? (
    <div className="sxmo is-hr" onClick={skip}>
      <Diamond bases={s.bases} color={colorOf(B)} anim={moment.anim} className="sxmo-field" />
      <span className="sxmo-score"><em>{moment.name}</em><i key={moment.scored ? 'b' : 'a'}>{moment.scored ? moment.to : moment.from}</i></span>
      <b>{moment.title}</b>
    </div>
  ) : moment.kind === 'half' ? (
    // a new half: the two sides facing each other, and whose job it is now
    <div className="sxmo is-half" onClick={skip}>
      <em>{moment.title}</em>
      <span className="sxmo-vs">{plate(B)}<span>VS</span>{plate(P)}</span>
      <b>{moment.sub ?? ''}</b>
    </div>
  ) : moment.kind === 'k' ? (
    <div className={`sxmo is-k is-${moment.tone}`} onClick={skip}><b>{moment.title}</b></div>
  ) : (
    <div className={`sxmo is-${moment.kind}`}>
      <em>{moment.sub}</em>
      <b>{moment.title}</b>
      {moment.score && <span className="sxmo-final">{moment.score}</span>}
    </div>
  )
  const viewEl = role === 'watch' || !moment ? <ViewToggle mode={view} onMode={v => { setView(v); sfx('tick') }} legend={legend} /> : null
  const ghostCard = drag ? handItems.find(h => h.id === drag.id) : null
  const ghost = ghostCard ? <div className="sxg-ghost" style={{ left: drag.x, top: drag.y, '--cw': '66px' }}>{ghostCard.node}</div> : null
  const hand = role === 'watch' ? null : { items: handItems, staged: pick.id, lifted, sign: role === 'pit' && !pick.id ? sign?.pitch : null, dragging: drag?.id ?? null, onDragStart, onPick: () => {} }
  const log = desk ? <AtBatLog items={logRef.current.pa === abPa ? logRef.current.items : []} title={`${names[B]?.toUpperCase()} VS ${names[P]?.toUpperCase()}`} /> : null

  const overlay = (
    <>
      {said && (
        <div className="sxsaid" style={{ top: desk ? 120 : 132 }}><b>{names[said.seat]?.toUpperCase()}</b>{said.e ? <span className="is-e">{said.e}</span> : <span>{QUICK_SX[said.q]?.toUpperCase()}</span>}</div>
      )}
      {sheet != null && (
        <div className="sxsheet" onClick={e => e.target === e.currentTarget && setSheet(null)}>
          <div className="sxsheet-in" role="dialog" aria-label={sheet === 'chat' ? 'Reactions and quick chat' : `${names[sheet]}'s cards`}>
            <button type="button" className="ag-icon-btn sxsheet-x" onClick={() => setSheet(null)} aria-label="Close"><IconClose size={16} /></button>
            {sheet === 'chat' ? (
              <>
                <h3>Say something</h3>
                <div className="sxchat-emotes">{EMOTES.map(e => <button key={e} type="button" onClick={() => { source.send({ t: 'emote', e }); setSheet(null); haptic('light') }} aria-label={`React ${e}`}>{e}</button>)}</div>
                <div className="sxchat-lines">{QUICK_SX.map((l, q) => <button key={q} type="button" onClick={() => { source.send({ t: 'chat', q }); setSheet(null); sfx('send') }}>{l.toUpperCase()}</button>)}</div>
              </>
            ) : <CardsSheet seat={sheet} s={s} name={names[sheet]} chips={room.seats?.[sheet]?.cards} log={!desk ? logRef.current : null} />}
          </div>
        </div>
      )}
      {fin && !onFinal && !onEnd && <div className="sxfin"><button type="button" className="ag-btn sxk-lock" style={{ flex: 'none', width: 220 }} onClick={() => onLeave?.()}>DONE</button></div>}
    </>
  )
  return createPortal(
    <TurnScreen
      desk={desk} step={step} bug={bug} role={roleStrip} prompt={prompt} board={board} boardRef={boardEl} view={viewEl} banner={bannerEl} moment={momentEl}
      hand={hand} keys={keys} options={options} log={log} onLeave={() => { sfx('back'); onLeave?.() }} overlay={overlay} ghost={ghost}
    />,
    document.body,
  )
}
// the quick count's pitches, in an order that gets there (rules.js openPA: a ball past three is a strike, a strike past
// two a foul): balls and strikes alternating from the side with more, the fouls last
function qcSeq(qc) {
  if (!qc || !qc.n) return []
  const out = [], n = qc.n
  let b = qc.b, k = qc.s
  const fouls = Math.max(0, n - b - k)
  while (b > 0 || k > 0) { if (b >= k && b > 0) { out.push('BALL'); b-- } else { out.push('STRIKE'); k-- } }
  for (let i = 0; i < fouls; i++) out.push('FOUL')
  return out
}
function qcCount(seq) { let b = 0, s = 0; for (const x of seq) { if (x === 'BALL') b++; else if (s < 2) s++ } return { b, s } }
// who won the pitch, from this player's side: good for him, bad for him, or neither (a foul, a spectator)
function toneFor(res, B, me) {
  if (!Number.isInteger(me)) return 'even'
  const forBat = res.kind === 'ball' || res.kind === 'ibb' || (res.kind === 'play' && !res.play?.out) ? 1 : res.kind === 'foul' ? 0 : -1
  if (!forBat) return 'even'
  return (me === B ? forBat : -forBat) > 0 ? 'good' : 'bad'
}
// the count the plate appearance opened at, the booth's way (the quick count: rules.js openPA)
function qcLine(qc) {
  if (!qc || !qc.n) return 'STEPS IN, 0-0'
  const { b, s } = qc
  if (b === 3 && s === 2) return 'FULL COUNT'
  if (b > s) return `WORKS IT TO ${b}-${s}`
  if (s > b) return `FALLS BEHIND ${b}-${s}`
  return `EVEN AT ${b}-${s}`
}
// a pick's identity: what LOCK IN last sent (a change after it means LOCK IN again)
function keyOf(p) { return `${p.id}|${p.cell}|${p.boost ? 1 : 0}|${p.runner ? 1 : 0}` }

// a player's two cards, grade by grade, with the real player each trait came from
function CardsSheet({ seat, s, name, chips }) {
  const c = s.cards[seat]
  const row = (t, v, chip) => (
    <li key={t}>
      <span>{MLB_ATTR[t]?.label ?? t}</span>
      <b>{chip?.qbFull ?? ''}</b>
      <i style={v != null ? { background: spectrumColor(v) } : null}>{v == null ? '–' : valToGrade(v)}</i>
    </li>
  )
  return (
    <>
      <h3>{name}</h3>
      <h4>AT THE PLATE, BATS {c.bats === 'S' ? 'BOTH' : c.bats === 'L' ? 'LEFT' : 'RIGHT'}</h4>
      <ul>{BAT_TYPES.map(t => row(t, c.bat[t], chips?.bat?.[t]))}</ul>
      <h4>ON THE MOUND, THROWS {c.throws === 'L' ? 'LEFT' : 'RIGHT'}</h4>
      <ul>{PIT_TYPES.map(t => row(t, c.pit[t], chips?.pit?.[t]))}</ul>
    </>
  )
}
