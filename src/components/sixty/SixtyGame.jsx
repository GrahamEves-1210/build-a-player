// SIXTY FEET: the game screen. The field is the interface, as in the established baseball games: one full-screen
// ballpark (stage.js) with the strike zone, the hitter's reticle and the pitcher's target drawn on it (hud.js), moved by
// dragging anywhere on the field, and round buttons at the two thumbs (calls.jsx). It runs on a source that speaks the
// room's wire (lib/sixty/net.js: the lobby's room socket, or practice on the device); the screen never decides anything.
//
//   <SixtyGame match net onEnd onLeave />   (SixtyLobby)  ·  <SixtyGame source onLeave />   (the dev screen)
//
// The hitter's call goes the moment the window opens (his last choices carried over) and again whenever he changes
// it: he's always ready and the pitcher sets the pace. The pitcher's delivery is his lock.
// Computer: the mouse moves the reticle or the target; left click a CONTACT swing, right click (or Shift+click) a
// POWER swing; 1-6 the pitches; hold Space for the meter; Tab the cards.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { sfx, haptic, loadSfx } from '../../lib/juice'
import { colorsFor } from '../app/MgStage.jsx'
import { MLB_TEAMS } from '../../data/mlb-teams.js'
import { MLB_ATTR, BAT_TYPES, PIT_TYPES } from '../../data/mlb-attrs.js'
import { valToGrade } from '../../utils/simulation.js'
import { spectrumColor } from '../../lib/gradeColors.js'
import { T } from '../../lib/sixty/tune.js'
import { batSeat, pitSeat, arsenalFor } from '../../lib/sixty/rules.js'
import { EMOTES } from '../../lib/blacktopCore.js'
import { signFor, wrapNet, practiceRoom } from '../../lib/sixty/net.js'
import { boxScore } from '../../lib/sixty/rules.js'
import { makeStage, drawStage, aimAt, bookAdd, PITCH_LOOK, CELEB_MS } from './stage.js'
import { IconCards, IconChat, IconClose } from '../app/icons'
import { CELLS, CELL_X, CELL_Y, CHASE_AT } from '../../lib/sixty/tune.js'
import { PLATE_Z, ZONE, REL_Z, P } from '../../lib/mg/baseball.js'
import { drawHud } from './hud.js'
import { PitchFan, SwingPair, PitchButton, MorePill, QUICK_SX, TRAIT_OF } from './calls.jsx'
import './sixty-game.css'

const PIXEL_PT = 1.125   // the mini games' pixel look: a game pixel every 1.125 screen points, the HUD sharp over it
const DEFAULT_TEAM = [{ color: '#1d6b48', color2: '#f4efe6' }, { color: '#14213d', color2: '#c8102e' }]
const teamOf = seat => (seat?.team && MLB_TEAMS.find(t => t.short === seat.team)) || (seat?.cards?.bat?.contact?.team && MLB_TEAMS.find(t => t.short === seat.cards.bat.contact.team)) || null
const isDesk = () => typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerWidth > window.innerHeight
// the meter (the pitcher's delivery): empty to the line in FILL_MS; the green band is a clean release, past the line
// (up to TOP) is MAX effort; then the ring closes on the target in RING_MS: a tap inside RING_GREEN of the close is
// perfect, inside RING_OK good
const FILL_MS = 900, TOP = 1.2, BAND = [0.7, 0.9], RING_MS = 460, RING_GREEN = 55, RING_OK = 130

const nameOf = p => p?.name || (p?.cpu || p?.bot ? 'CPU' : 'Guest')
// the two names as the screen shows them: two guests (or two of the same name) read GUEST and GUEST 2
const namesOf = seats => { const n = [0, 1].map(i => nameOf(seats?.[i])); if (n[0].toUpperCase() === n[1].toUpperCase()) n[1] = `${n[1]} 2`; return n }
export default function SixtyGame({ match, net: line, onEnd, source: given, onFinal, onLeave, onMessage, title = 'SIXTY FEET' }) {
  // the line: the one the lobby holds (online), practice on the device, or one handed in (the dev screen)
  const source = useMemo(() => given ?? (line ? wrapNet(line) : practiceRoom({
    seed: match.code, secret: match.secret, cards: match.cards, names: (match.players ?? []).map(nameOf), me: match.seat ?? 0,
    home: match.home, seats: (match.clean ?? []).map(c => (c ? { cards: c } : {})),
  })), []) // eslint-disable-line react-hooks/exhaustive-deps
  // (closed when the screen really goes: StrictMode's dev double run unmounts and mounts again at once)
  const closing = useRef(0)
  useEffect(() => { clearTimeout(closing.current); return () => { if (!given) closing.current = setTimeout(() => source.close?.(), 0) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ratedRef = useRef(null), streaksRef = useRef(null)
  const [room, setRoom] = useState(null)        // { seats, you, practice }
  const [s, setS] = useState(null)              // the room's latest state
  const [win, setWin] = useState(null)          // the open call window
  const [locks, setLocks] = useState({})        // { pit, bat } for the open pn
  const [draft, setDraft] = useState(null)      // this device's call in progress
  const [mine, setMine] = useState(false)       // this device has locked for the open pn
  const [live, setLive] = useState(false)       // a pitch is in the air (the swing window)
  const [fin, setFin] = useState(null)
  const [net, setNet] = useState({})
  const [scout, setScout] = useState([])        // every reveal so far: THIS GAME
  const [said, setSaid] = useState({})          // seat → { e?, q?, at }: the last emote or quick-chat line, for a moment
  const [chatOpen, setChatOpen] = useState(false)
  const [watchCam, setWatchCam] = useState('pit')
  const [donePn, setDonePn] = useState(0)        // the pitch whose result is in: the thumbs step away until the next one
  const [desk, setDesk] = useState(isDesk)
  const [, setTick] = useState(0)
  const stRef = useRef(null)
  const canvas = useRef(null), hudCanvas = useRef(null), box = useRef(null)
  const lastBat = useRef(null)
  const meRef = useRef(null)
  const winRef = useRef(null); winRef.current = win
  const mineRef = useRef(false); mineRef.current = mine
  const draftRef = useRef(null); draftRef.current = draft
  const swungRef = useRef(null)
  const onMsg = useRef(onMessage); onMsg.current = onMessage
  const keys = useMemo(() => typeof window !== 'undefined' && !document.documentElement.classList.contains('is-app') && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches, [])

  // ── the room's messages ──
  useEffect(() => {
    const st = stRef.current ?? (stRef.current = makeStage({ me: 0, code: 'sixty' }))
    const off = source.on(m => {
      const now = performance.now()
      onMsg.current?.(m)   // (the caller's: rated, streaks, emotes, chat, watchers for its own screens)
      if (m.t === 'rated') ratedRef.current = m
      if (m.t === 'streaks') streaksRef.current = m
      switch (m.t) {
        case 'room': {
          const me = m.you === 'watch' ? 'watch' : (m.you ?? 0)
          meRef.current = me
          if (st.me !== me || st.code !== m.code) Object.assign(st, makeStage({ me, code: m.code }), { names: st.names })
          st.names = namesOf(m.seats)
          setRoom({ seats: m.seats, you: me, practice: !!m.practice, code: m.code })
          // (a reconnect: the room's state as it stands, the open window with what's locked, a pitch in the air)
          if (m.state && (!st.r || st.r.applied)) { st.s = m.state; setS(m.state) }
          if (m.open && m.open.pn !== winRef.current?.pn) {
            onOpen(m.open, now)
            if (m.open.locked) setLocks({ ...m.open.locked })
            if (m.open.mine) setMine(true)
          }
          if (m.pitch && m.pitch.pn !== st.p?.pn) { st.pitch(m.pitch.path, source.toLocal(m.pitch.go), st.s); setLive(true) }
          break
        }
        case 'open': onOpen(m, now); break
        case 'locked': setLocks(l => (winRef.current?.pn === m.pn ? { ...l, [m.side]: true } : l)); if (meRef.current !== 'watch' && m.side !== myRole()) sfx('tick'); break
        case 'pitch': {
          st.pitch(m.path, source.toLocal(m.go), st.s)
          setLive(true)
          swungRef.current = null
          break
        }
        case 'result': {
          st.result(m, now)
          setDonePn(m.pn)
          setS(m.state)
          setLive(false)
          setScout(x => [...x, { pn: m.pn, call: m.call, res: m.res, before: st.r?.before, type: st.r?.pitchType, mph: st.r?.mph }])
          const before = st.r?.before
          if (before) { const b = batSeat(before); bookAdd(st.book[b], m.res, 0) ; st.bookFor = b }
          break
        }
        case 'half': st.half(m, now); setWin(null); break
        case 'final': {
          st.final(m, now); setWin(null); setFin(m)
          break
        }
        case 'net': setNet(n => (n[m.seat] === 'away' ? n : { ...n, [m.seat]: m.q })); break
        case 'away': setNet(n => ({ ...n, [m.seat]: 'away' })); break
        case 'back': setNet(n => ({ ...n, [m.seat]: null })); break
        case 'emote': if (Number.isInteger(m.seat) && EMOTES.includes(m.e)) { setSaid(x => ({ ...x, [m.seat]: { e: m.e, at: Date.now() } })); if (m.seat !== meRef.current) sfx('pop') } break
        case 'chat': if (Number.isInteger(m.seat) && QUICK_SX[m.q]) { setSaid(x => ({ ...x, [m.seat]: { q: m.q, at: Date.now() } })); if (m.seat !== meRef.current) sfx('pop') } break
        default: break
      }
    })
    source.start?.()
    // (the source is the caller's: it closes it. StrictMode runs this twice on the dev server)
    return () => { off() }
  }, [source]) // eslint-disable-line react-hooks/exhaustive-deps

  const myRole = () => { const st = stRef.current, me = meRef.current; if (!st?.s || me === 'watch') return 'watch'; return batSeat(st.s) === me ? 'bat' : 'pit' }
  // ── what this device is calling: the reticle or the target (metres at the plate), the sit, the pitch, the meter ──
  const ui = useRef({ aim: { x: 0, y: 0.78 }, sit: 'ANY', type: 'FB', target: 'c4', meter: { phase: 'idle' }, ready: {} })
  const [, redraw] = useState(0)
  const bump = () => redraw(x => x + 1)
  const sentKey = useRef('')
  const snapCell = a => { let best = 'c4', d = Infinity; CELLS.forEach((c, i) => { const q = Math.hypot(CELL_X[i % 3] - a.x, CELL_Y[Math.floor(i / 3)] - a.y); if (q < d) { d = q; best = c } }); return best }
  const targets = hand => [...CELLS, 'up', 'down', 'in', 'away'].map(t => ({ t, ...aimAt(t, hand) }))
  const snapTarget = (a, hand) => targets(hand).reduce((b, q) => (Math.hypot(q.x - a.x, q.y - a.y) < Math.hypot(b.x - a.x, b.y - a.y) ? q : b))
  function sendBat(force = false) {
    const w = winRef.current, u = ui.current, st = stRef.current
    if (!w || myRole() !== 'bat' || (st?.p && st.p.pn === w.pn)) return
    const bat = { sit: u.sit ?? 'ANY', look: snapCell(u.aim), swing: lastSw.current, send: !!u.send }
    const key = `${w.pn}|${bat.sit}|${bat.look}|${bat.send}`
    if (!force && key === sentKey.current) return
    sentKey.current = key
    source.send({ t: 'call', pn: w.pn, bat })
  }
  const lastSw = useRef('contact')
  function onOpen(m, now) {
    const st = stRef.current, u = ui.current
    const w = m.win ?? m
    const until = source.toLocal(m.until)
    st.open(w, until, null)
    if (w.count.b === 0 && w.count.s === 0) { st.walkUpAt = now; u.send = false }
    setWin({ ...w, pn: m.pn, until, role: m.role })
    setLocks({}); setMine(false); u.ready = {}
    const role = m.role ?? myRole()
    u.meter = { phase: 'idle' }
    if (role === 'pit') {
      // the catcher puts his sign down first: the pitch and the spot, ready to throw (or shake him off)
      const sg = st.s ? signFor(st.s, st.code) : { type: 'FB', target: 'c4' }
      u.type = w.arsenal.includes(sg.type) ? sg.type : 'FB'; u.sign = u.type; u.target = sg.target; u.aim = aimAt(sg.target, w.hand)
      u.slide = false; u.pitchout = false
      st.aim = { ...u.aim }
    } else if (role === 'bat') {
      if (u.sit !== 'ANY' && !w.arsenal.includes(u.sit)) u.sit = 'ANY'
      st.aim = null
      sentKey.current = ''
      setTimeout(() => sendBat(true), 0)
    } else st.aim = null
    bump()
  }
  // the other side has called (a small light on the score bug)
  useEffect(() => { const u = ui.current, st = stRef.current; if (!st?.s) return; const r = { [batSeat(st.s)]: !!locks.bat, [pitSeat(st.s)]: !!locks.pit }; if (Number.isInteger(meRef.current)) delete r[meRef.current]; u.ready = r }, [locks])

  // ── the pitcher's delivery: hold, let go (the effort), tap as the ring closes (the release) ──
  function meterDown(t) {
    const m = ui.current.meter, w = winRef.current
    if (!w || myRole() !== 'pit' || mineRef.current) return
    if (m.phase === 'idle') { ui.current.meter = { phase: 'hold', at: t, fillMs: FILL_MS, max: TOP, band: BAND }; stRef.current.hold = { at: t }; haptic('light'); bump() }
    else if (m.phase === 'ring') ringTap(t)
  }
  function meterUp(t) {
    const m = ui.current.meter
    if (m.phase !== 'hold') return
    const fill = Math.min(TOP, (t - m.at) / FILL_MS)
    const max = fill >= 1
    const band = fill >= BAND[0] && fill <= BAND[1] ? 1 : max ? (fill <= 1.12 ? 0.6 : 0) : Math.abs(fill - (BAND[0] + BAND[1]) / 2) < 0.2 ? 0.5 : 0
    ui.current.meter = { ...m, phase: 'ring', fill, effort: max ? 'max' : 'normal', bandScore: band, closeAt: t + RING_MS, ringMs: RING_MS }
    haptic('light'); bump()
  }
  function ringTap(t) {
    const m = ui.current.meter
    if (m.phase !== 'ring') return
    const e = Math.abs(t - m.closeAt), ring = e <= RING_GREEN ? 1 : e <= RING_OK ? 0.5 : 0
    finishMeter(m, ring)
  }
  function finishMeter(m, ring) {
    const pts = m.bandScore + ring
    const release = pts >= 1.75 ? 'perfect' : pts >= 0.75 ? 'good' : 'poor'
    ui.current.meter = { ...m, phase: 'done', doneAt: performance.now(), word: release === 'perfect' ? 'PERFECT' : release === 'good' ? 'GOOD' : 'POOR' }
    deliver(release, m.effort)
    bump()
  }
  // (held too long: it goes at the top; the ring missed: late)
  useEffect(() => {
    const id = setInterval(() => {
      const m = ui.current.meter, now = performance.now()
      if (m.phase === 'hold' && now - m.at > FILL_MS * TOP + 60) meterUp(m.at + FILL_MS * TOP)
      else if (m.phase === 'ring' && now > m.closeAt + RING_OK + 40) finishMeter(m, 0)
    }, 50)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  function deliver(release, effort) {
    const w = winRef.current, u = ui.current
    if (!w || mineRef.current) return
    source.send({ t: 'call', pn: w.pn, pit: { type: u.type, target: u.target, effort, release, slide: !!u.slide, pitchout: !!u.pitchout } })
    setMine(true); haptic('medium'); sfx(release === 'perfect' ? 'chime' : 'tap')
  }
  function ibb() {
    const w = winRef.current
    if (!w || mineRef.current) return
    source.send({ t: 'call', pn: w.pn, pit: { ibb: true } })
    setMine(true); sfx('tap')
  }
  function pickPitch(t) {
    const u = ui.current
    if (myRole() === 'pit') { if (mineRef.current || u.meter.phase !== 'idle') return; u.type = t; haptic('light'); sfx('tick'); bump(); return }
    if (myRole() === 'bat') { if (stRef.current?.p) return; u.sit = u.sit === t ? 'ANY' : t; haptic('light'); sfx('tick'); bump(); sendBat() }
  }
  // the swing: CONTACT or POWER, pressed while the pitch is on its way, timed by the press's own stamp
  function swingAt(type, t) {
    const st = stRef.current, p = st?.p
    if (!p || myRole() !== 'bat' || swungRef.current === p.pn) return
    if (t < p.go || t > p.plate + T.FROZEN_AFTER) return
    swungRef.current = p.pn
    lastSw.current = type
    st.swing(t, type)
    source.send({ t: 'swing', pn: p.pn, el: Math.round(t - p.go), sw: type })
    haptic('medium')
  }

  // ── dragging on the field: the reticle (the hitter's) or the target (the pitcher's), 1:1 with the finger ──
  const drag = useRef(null)
  const pxPerM = () => { const st = stRef.current, C = st?.C, v = st?.view; if (!C || !v) return 300; const a = P(C, 0, 0.78, PLATE_Z), b = P(C, 0.25, 0.78, PLATE_Z); return Math.abs(b.x - a.x) * 4 * v.scale }
  const canAim = () => { const st = stRef.current, r = myRole(); return winRef.current && !fin && ((r === 'bat' && !(st?.p && st.p.pn === winRef.current.pn)) || (r === 'pit' && !mineRef.current && ui.current.meter.phase === 'idle')) }
  const clampAim = (a, role) => (role === 'bat' ? { x: Math.max(ZONE.x0 - 0.06, Math.min(ZONE.x1 + 0.06, a.x)), y: Math.max(ZONE.y0 - 0.06, Math.min(ZONE.y1 + 0.06, a.y)) } : { x: Math.max(-0.5, Math.min(0.5, a.x)), y: Math.max(0.25, Math.min(1.32, a.y)) })
  function setAim(a, role) {
    const u = ui.current, st = stRef.current
    u.aim = clampAim(a, role)
    if (role === 'pit') { st.aim = { ...u.aim } }
  }
  function settle(role) {
    const u = ui.current, st = stRef.current, w = winRef.current
    if (role === 'bat') { const c = snapCell(u.aim), i = CELLS.indexOf(c); u.aim = { x: CELL_X[i % 3], y: CELL_Y[Math.floor(i / 3)] }; sendBat() }
    if (role === 'pit' && w) { const q = snapTarget(u.aim, w.hand); u.target = q.t; u.aim = { x: q.x, y: q.y }; st.aim = { ...u.aim } }
    haptic('light')
  }
  // (a computer: the pointer is the reticle, where it points on the plate)
  function aimAtScreen(cx, cy) {
    const st = stRef.current, C = st?.C, v = st?.view, el = canvas.current
    if (!C || !v || !el) return null
    const rc = el.getBoundingClientRect(), lx = (cx - rc.left) / v.scale, ly = (cy - rc.top) / v.scale
    const a = P(C, ZONE.x0, ZONE.y1, PLATE_Z), b = P(C, ZONE.x1, ZONE.y0, PLATE_Z)
    return { x: ZONE.x0 + (lx - a.x) / (b.x - a.x) * (ZONE.x1 - ZONE.x0), y: ZONE.y1 + (ly - a.y) / (b.y - a.y) * (ZONE.y0 - ZONE.y1) }
  }
  const pad = {
    onPointerDown: e => {
      const role = myRole()
      if (e.pointerType === 'mouse' && keys) {
        // a computer: left click a CONTACT swing, right click (or Shift) POWER; the pointer already is the reticle
        if (role === 'bat' && live) { e.preventDefault(); swingAt(e.button === 2 || e.shiftKey ? 'power' : 'contact', e.timeStamp || performance.now()); return }
        if (canAim()) { const a = aimAtScreen(e.clientX, e.clientY); if (a) { setAim(a, role); settle(role) } }
        return
      }
      if (!canAim()) return
      e.preventDefault()
      e.currentTarget.setPointerCapture?.(e.pointerId)
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, aim: { ...ui.current.aim }, k: pxPerM(), role }
    },
    onPointerMove: e => {
      const role = myRole()
      if (e.pointerType === 'mouse' && keys) { if (canAim()) { const a = aimAtScreen(e.clientX, e.clientY); if (a) setAim(a, role) } return }
      const d = drag.current
      if (!d || d.id !== e.pointerId || !canAim()) return
      setAim({ x: d.aim.x + (e.clientX - d.x) / d.k, y: d.aim.y - (e.clientY - d.y) / d.k }, d.role)
    },
    onPointerUp: e => {
      if (e.pointerType === 'mouse' && keys) { if (canAim() && e.button === 0) settle(myRole()); return }
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      drag.current = null
      if (canAim()) settle(d.role)
    },
    onPointerCancel: () => { const d = drag.current; drag.current = null; if (d && canAim()) settle(d.role) },
    onContextMenu: e => e.preventDefault(),
  }
  // (a computer's mouse settles the reticle when it stops)
  useEffect(() => {
    if (!keys) return
    const id = setInterval(() => { const r = myRole(); if (r === 'bat' && canAim()) sendBat() }, 250)
    return () => clearInterval(id)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  // keys: 1-6 the pitches, Space the meter (pitcher), Tab the cards
  const [cardsOpen, setCardsOpen] = useState(false)
  useEffect(() => {
    const kd = e => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return
      if (e.key === 'Tab') { e.preventDefault(); setCardsOpen(o => !o); return }
      const w = winRef.current
      const n = Number(e.key)
      if (w && n >= 1 && n <= w.arsenal.length && !e.repeat) { pickPitch(w.arsenal[n - 1]); return }
      if (e.key === ' ' && myRole() === 'pit') { e.preventDefault(); if (!e.repeat) meterDown(e.timeStamp || performance.now()) }
    }
    const ku = e => { if (e.key === ' ' && myRole() === 'pit') { e.preventDefault(); meterUp(e.timeStamp || performance.now()) } }
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku) }
  }) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (live) setCardsOpen(false) }, [live])

  // the end: the celebration holds, then the results (the lobby's screen) take over
  useEffect(() => {
    if (!fin) return
    const id = setTimeout(() => {
      const state = stRef.current?.s
      onFinal?.({ final: fin, state, seats: room?.seats ?? [] })
      if (state) onEnd?.({ state, box: boxScore(state), rated: ratedRef.current, streaks: streaksRef.current })
    }, CELEB_MS() + (fin.ended === 'walkoff' ? 3400 : 2400))
    return () => clearTimeout(id)
  }, [fin]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { const on = () => setDesk(isDesk()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on) }, [])
  useEffect(() => { loadSfx(['sx-crack', 'sx-crack2', 'sx-mitt', 'sx-crowd', 'sx-crowd-bed']); document.documentElement.classList.add('sx-live'); return () => document.documentElement.classList.remove('sx-live') }, [])

  // ── the canvas: the whole screen; one loop while it's up (the browser stops it when the tab is hidden) ──
  useEffect(() => {
    const el = canvas.current, ov = hudCanvas.current
    if (!el || !ov) return
    const ctx = el.getContext('2d', { alpha: false }), octx = ov.getContext('2d')
    const view = { w: 360, h: 640, px: 1, scale: 1, sport: 'baseball', accent: '#f1e9d8', colors: { us: '#1d6b48', trim: '#f4efe6', them: '#14213d', themTrim: '#c8102e' }, keys, empty: false }
    let hudPx = 1, raf = 0
    const fit = () => {
      const r = box.current?.getBoundingClientRect()
      if (!r || r.width < 10 || r.height < 10) return
      // a phone: 360 game units across; a wide screen: 640 down (the field fills it, the cameras keep their framing)
      const scale = r.width / r.height < 0.75 ? r.width / 360 : r.height / 640
      const lw = Math.round(r.width / scale), lh = Math.round(r.height / scale)
      const W = Math.round(r.width / PIXEL_PT), px = W / lw, H = Math.round(lh * px)
      view.scale = scale; view.w = lw; view.h = lh; view.px = px
      el.style.width = `${r.width}px`; el.style.height = `${r.height}px`
      if (el.width !== W || el.height !== H) { el.width = W; el.height = H }
      ctx.imageSmoothingEnabled = false
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      hudPx = scale * dpr
      ov.style.width = `${r.width}px`; ov.style.height = `${r.height}px`
      ov.width = Math.round(r.width * dpr); ov.height = Math.round(r.height * dpr)
    }
    fit()
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null
    ro?.observe(box.current)
    window.addEventListener('resize', fit)
    const frame = () => {
      const st = stRef.current
      const now = performance.now()
      if (st) {
        const seats = st.seats ?? []
        if (st.colorKey !== seats.length + String(st.me)) {
          const me = st.me === 'watch' ? 0 : st.me, them = 1 - me
          const tm = teamOf(seats[me]) ?? DEFAULT_TEAM[0], to = teamOf(seats[them]) ?? DEFAULT_TEAM[1]
          view.colors = colorsFor('baseball', tm, to)
          st.colorOf = seat => (seat === me ? view.colors.us : view.colors.them)
          st.colorKey = seats.length + String(st.me)
        }
        if (st.s) {
          const b = batSeat(st.s), cells = new Array(9).fill(0)
          for (const x of st.book[b] ?? []) cells[x.cell] += x.v
          st.bookCells = cells
        }
        // what the HUD draws for this device: the reticle or the target, the pitch's shape for its break, the meter
        const u = ui.current, role = myRole()
        st.ui = { ...u, locked: !!(st.p && winRef.current && st.p.pn === winRef.current.pn), aim: role === 'watch' ? null : u.aim, shape: role === 'pit' && st.s ? shapeOf(st.s, u.type) : null }
        ctx.setTransform(view.px, 0, 0, view.px, 0, 0)
        try { drawStage(ctx, st, view, now) } catch (e) { if (import.meta.env.DEV) setTimeout(() => { throw e }) }
        octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height); octx.setTransform(hudPx, 0, 0, hudPx, 0, 0)
        try { drawHud(octx, st, view, now, { net: room?.practice ? null : (source.state?.() === 'live' || !Number.isInteger(st.me) ? netRef.current : { ...netRef.current, [st.me]: 'reconnecting' }) }) } catch (e) { if (import.meta.env.DEV) setTimeout(() => { throw e }) }
        for (const f of st.fx) { if (f.startsWith('h:')) haptic(f.slice(2)); else sfx(f) }
        st.fx.length = 0
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); window.removeEventListener('resize', fit) }
  }, [desk]) // eslint-disable-line react-hooks/exhaustive-deps
  const netRef = useRef({}); netRef.current = net
  useEffect(() => { if (stRef.current && room) stRef.current.seats = room.seats }, [room])
  if (import.meta.env.DEV && typeof window !== 'undefined') window.__sixty = { get st() { return stRef.current }, get ui() { return ui.current }, source, win, mine, live, role: myRole() }

  const me = room?.you ?? 0
  const role = win ? (win.role ?? myRole()) : myRole()
  const shown = namesOf(room?.seats)
  const B = s ? batSeat(s) : 0, Pt = s ? pitSeat(s) : 1
  const oppSeat = me === 'watch' ? 1 : 1 - me
  const u = ui.current
  const ars = s ? arsenalFor(s) : null
  const pitchItems = win && ars ? win.arsenal.map(t => ({ t, mph: ars[t]?.mph, grade: s.cards[Pt].pit[TRAIT_OF[t]] ?? (ars[t]?.showMe ? 2 : null) })) : []
  // (the controls are up while there's a pitch to call or to swing at; they step away for the result)
  const myTurn = !!win && !fin && me !== 'watch' && donePn !== win.pn
  // the hitter's sit buttons go up the edge away from him (he stands on the left for a right-handed hitter)
  const sitSide = (win?.hand ?? 1) > 0 ? 'col-right' : 'col-left'
  const pitchLive = !!stRef.current?.p && stRef.current.p.pn === win?.pn

  // ── reactions and quick chat (between plate appearances), over the top right, never over the zone ──
  const chatOk = !!s && (s.phase !== 'play' || (!live && !s.count.b && !s.count.s))
  const emote = e => { source.send({ t: 'emote', e }); haptic('light'); setChatOpen(false) }
  const say = q => { source.send({ t: 'chat', q }); setChatOpen(false); sfx('send') }
  useEffect(() => {
    const ts = Object.values(said).map(x => x.at)
    if (!ts.length) return
    const left = Math.max(...ts) + 2800 - Date.now()
    if (left <= 0) return
    const id = setTimeout(() => setSaid(x => Object.fromEntries(Object.entries(x).filter(([, v]) => Date.now() - v.at < 2800))), left + 20)
    return () => clearTimeout(id)
  }, [said])
  useEffect(() => { if (stRef.current) stRef.current.watchCam = watchCam }, [watchCam])
  const [hints, setHints] = useState(() => { try { return keys && localStorage.getItem('bap_sx_hints') !== '1' } catch { return keys } })
  useEffect(() => { if (!hints) return; const id = setTimeout(() => { setHints(false); try { localStorage.setItem('bap_sx_hints', '1') } catch {} }, 12000); return () => clearTimeout(id) }, [hints])

  const corner = (
    <div className="sx-corner">
      <button type="button" className="sx-ico" onClick={() => { sfx('tap'); setCardsOpen(o => !o) }} aria-label="Both players' cards"><IconCards size={18} /></button>
      {me !== 'watch' && <button type="button" className={`sx-ico${chatOpen ? ' is-on' : ''}`} onClick={() => { sfx('tap'); setChatOpen(o => !o) }} aria-label="Reactions and quick chat" aria-expanded={chatOpen}><IconChat size={18} /></button>}
      <button type="button" className="sx-ico" onClick={() => { sfx('tap'); onLeave?.() }} aria-label="Leave the game"><IconClose size={16} /></button>
      {chatOpen && (
        <div className="sx-tray" role="dialog" aria-label="Reactions and quick chat">
          <div className="sx-tray-emotes">{EMOTES.map(e => <button key={e} type="button" onClick={() => emote(e)} aria-label={`React ${e}`}>{e}</button>)}</div>
          {chatOk ? <div className="sx-tray-lines">{QUICK_SX.map((line, q) => <button key={q} type="button" onClick={() => say(q)}>{line.toUpperCase()}</button>)}</div>
            : <p className="sx-tray-note">QUICK CHAT OPENS BETWEEN AT-BATS</p>}
        </div>
      )}
      <div className="sx-said" aria-live="polite">
        {Object.entries(said).filter(([, v]) => Date.now() - v.at < 2800).map(([seat, v]) => (
          <div key={seat} className="sx-bubble" style={{ '--sc': stRef.current?.colorOf?.(+seat) ?? '#fff' }}>
            <b>{shown[+seat]?.toUpperCase()}</b>{v.e ? <span className="sx-bubble-e">{v.e}</span> : <span>{QUICK_SX[v.q]?.toUpperCase()}</span>}
          </div>
        ))}
      </div>
    </div>
  )
  const controls = !s || fin ? null : me === 'watch' ? (
    <div className="sx-camtoggle">
      <button type="button" className={watchCam === 'pit' ? 'is-on' : ''} onClick={() => setWatchCam('pit')}>MOUND CAM</button>
      <button type="button" className={watchCam === 'bat' ? 'is-on' : ''} onClick={() => setWatchCam('bat')}>PLATE CAM</button>
    </div>
  ) : role === 'bat' ? (
    <>
      {myTurn && <PitchFan items={pitchItems} selected={u.sit === 'ANY' ? null : u.sit} onPick={pickPitch} keys={keys} mode="sit" disabled={pitchLive} layout={sitSide} />}
      {myTurn && <SwingPair onSwing={swingAt} live={live} keys={keys} />}
      {myTurn && win.canSend && !pitchLive && <button type="button" className={`sx-send is-${sitSide === 'col-right' ? 'left' : 'right'}${u.send ? ' is-on' : ''}`} onPointerDown={e => { e.stopPropagation(); u.send = !u.send; haptic('light'); bump(); sendBat() }}>{u.send ? 'RUNNER GOING' : 'SEND THE RUNNER'}</button>}
    </>
  ) : (
    <>
      {myTurn && !mine && <PitchFan items={pitchItems} selected={u.type} sign={u.sign} onPick={pickPitch} keys={keys} />}
      {myTurn && !mine && <PitchButton phase={u.meter.phase} keys={keys} onDown={meterDown} onUp={meterUp} />}
      {myTurn && !mine && u.meter.phase === 'idle' && (s.bases.some(Boolean) || (s.count.b === 0 && s.count.s === 0)) && <MorePill win={win} draft={u} setDraft={f => { const n = f(u); u.slide = n.slide; u.pitchout = n.pitchout; bump() }} onIbb={ibb} />}
    </>
  )
  return createPortal(
    <div className={`sx-game${desk ? ' is-desk' : ' is-phone'}${live ? ' is-live' : ''}`}>
      <div className="sx-canvasbox" ref={box}>
        <canvas ref={canvas} className="sx-canvas" aria-label={`${title}: the ballpark`} />
        <div className="sx-scan" aria-hidden="true" />
        <canvas ref={hudCanvas} className="sx-canvas sx-hud" aria-hidden="true" />
      </div>
      <div className="sx-pad" {...pad} />
      <div className="sx-play">{controls}</div>
      {corner}
      {hints && myTurn && (
        <div className="sx-hints" aria-hidden="true">
          {role === 'bat' ? 'MOUSE: AIM  ·  CLICK: CONTACT  ·  RIGHT CLICK: POWER  ·  1-6: SIT ON A PITCH  ·  TAB: CARDS' : 'MOUSE: TARGET  ·  1-6: PITCH  ·  HOLD SPACE, LET GO, TAP AS THE RING CLOSES  ·  TAB: CARDS'}
        </div>
      )}
      {cardsOpen && s && room && (
        <div className="sx-cards" role="dialog" aria-label="Both players' cards" onClick={e => e.target === e.currentTarget && setCardsOpen(false)}>
          <div className="sx-cards-in">
            <CardPlate seat={0} s={s} name={shown[0]} seats={room.seats} />
            <CardPlate seat={1} s={s} name={shown[1]} seats={room.seats} />
            <ThisGame scout={scout} s={s} names={shown} />
            <button type="button" className="sx-cards-x" onClick={() => setCardsOpen(false)} aria-label="Close"><IconClose size={16} /></button>
          </div>
        </div>
      )}
      {fin && !onFinal && !onEnd && <div className="sx-finbar"><button type="button" className="sx-done" onClick={() => onLeave?.()}>DONE</button></div>}
    </div>,
    document.body,
  )
}
// the chosen pitch's flight for the break preview: its release, speed, movement and arc (arsenal.js), the target its end
function shapeOf(s, type) {
  const A = arsenalFor(s), p = A[type] ?? A.FB
  return { type, mph: p.mph, rel: { x: -0.42 * A.hand, y: 1.8, z: REL_Z }, M: p.M, A: p.A }
}

// ── Desktop: a player's two cards, grade by grade ─────────────────────────────
function CardPlate({ seat, s, seats, name: name0, label }) {
  const c = s.cards[seat], chips = seats?.[seat]?.cards
  const name = (name0 || seats?.[seat]?.name || 'Guest').toUpperCase()
  const row = (t, v, chip) => (
    <li key={t} className="sx-tr">
      <span className="sx-tr-k">{MLB_ATTR[t]?.shortLabel ?? t}</span>
      <span className="sx-tr-who">{chip?.qbFull && chip.qbFull !== 'Free agent' ? chip.qbFull : chip?.qbFull ?? ''}</span>
      {v == null ? <span className="sx-grade is-none">-</span> : <span className="sx-grade" style={{ background: spectrumColor(v) }}>{valToGrade(v)}</span>}
    </li>
  )
  return (
    <section className="sx-plate">
      <header className="sx-plate-h"><b>{name}</b>{label && <span>{label}</span>}</header>
      <div className="sx-plate-cols">
        <div><h4>BATTER · {c.bats === 'S' ? 'SWITCH' : c.bats === 'L' ? 'LEFTY' : 'RIGHTY'}</h4><ul>{BAT_TYPES.map(t => row(t, c.bat[t], chips?.bat?.[t]))}</ul></div>
        <div><h4>PITCHER · {c.throws === 'L' ? 'LEFTY' : 'RIGHTY'}</h4><ul>{PIT_TYPES.map(t => row(t, c.pit[t], chips?.pit?.[t]))}</ul></div>
      </div>
    </section>
  )
}
// THIS GAME: a real scouting report, the same for both players (every call is public once it's thrown)
function ThisGame({ scout, s, names }) {
  const bySeat = [0, 1].map(seat => {
    const thrown = scout.filter(x => x.before && pitSeat(x.before) === seat && x.res?.kind !== 'ibb')
    const mix = {}
    for (const x of thrown) mix[x.type ?? x.call?.pit?.type] = (mix[x.type ?? x.call?.pit?.type] ?? 0) + 1
    const first = thrown.filter(x => x.before.count.b === 0 && x.before.count.s === 0)
    const fbFirst = first.length ? Math.round(first.filter(x => (x.type ?? x.call?.pit?.type) === 'FB').length / first.length * 100) : null
    const two = thrown.filter(x => x.before.count.s === 2)
    const twoTop = two.length ? Object.entries(two.reduce((o, x) => { const t = x.type ?? x.call?.pit?.type; o[t] = (o[t] ?? 0) + 1; return o }, {})).sort((a, b) => b[1] - a[1])[0] : null
    const swings = scout.filter(x => x.before && batSeat(x.before) === seat && x.call?.bat)
    const sat = swings.length ? Math.round(swings.filter(x => x.call.bat.sit !== 'ANY').length / swings.length * 100) : null
    const pow = swings.length ? Math.round(swings.filter(x => x.call.bat.swing === 'power').length / swings.length * 100) : null
    return { n: thrown.length, mix, fbFirst, twoTop: twoTop ? [twoTop[0], Math.round(twoTop[1] / two.length * 100)] : null, sat, pow, pa: swings.length }
  })
  return (
    <section className="sx-plate sx-scout">
      <header className="sx-plate-h"><b>THIS GAME</b><span>BOTH DUGOUTS SEE THIS</span></header>
      {[0, 1].map(seat => {
        const x = bySeat[seat]
        return (
          <div key={seat} className="sx-scout-row">
            <h4>{(names[seat] || 'Guest').toUpperCase()} ON THE MOUND · {s.pitches[seat]} {s.pitches[seat] === 1 ? 'PITCH' : 'PITCHES'}</h4>
            {x.n ? (
              <>
                <div className="sx-mix">{Object.entries(x.mix).sort((a, b) => b[1] - a[1]).map(([t, n]) => <span key={t} style={{ '--pc': PITCH_LOOK[t]?.col }}><b>{t}</b> {Math.round(n / x.n * 100)}%</span>)}</div>
                <p>{x.fbFirst != null ? `FIRST PITCH: FASTBALL ${x.fbFirst}%` : ''}{x.twoTop ? `  ·  TWO STRIKES: ${PITCH_LOOK[x.twoTop[0]]?.name ?? x.twoTop[0]} ${x.twoTop[1]}%` : ''}</p>
              </>
            ) : <p>NO PITCHES YET</p>}
            <h4>{(names[seat] || 'Guest').toUpperCase()} AT THE PLATE</h4>
            <p>{x.pa ? `SITS ON A PITCH ${x.sat}%  ·  POWER SWING ${x.pow}%` : 'NOTHING YET'}</p>
          </div>
        )
      })}
    </section>
  )
}
