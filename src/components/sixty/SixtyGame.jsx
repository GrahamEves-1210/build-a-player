// SIXTY FEET: the game screen. The ballpark canvas (stage.js, hud.js) and the call panel (calls.jsx), on a source that
// speaks the room's wire (lib/sixty/net.js: the worker's room, or practice on the device). The screen never decides
// anything: it shows the room's state, sends the calls and the press, and plays what each result asks for.
//
//   <SixtyGame source={onlineRoom(...) | practiceRoom(...)} onFinal={({ final, state, seats }) => ...} onLeave={...} />
//
// Phone: the canvas over the top 58 %, the call panel under it; during the pitch the panel dims and the whole screen
// is the swing button. Desktop: the canvas in the middle at its logical width, the cards and THIS GAME on the left,
// the call panel and the other side on the right, clear of the ad rail.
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
import { makeStage, drawStage, batCam, aimAt, bookAdd, PITCH_LOOK, CELEB_MS } from './stage.js'
import { drawHud } from './hud.js'
import { PitcherPanel, BatterPanel, QUICK_SX } from './calls.jsx'
import './sixty-game.css'

const PIXEL_PT = 1.125   // the mini games' pixel look: a game pixel every 1.125 screen points, the HUD sharp over it
const DEFAULT_TEAM = [{ color: '#1d6b48', color2: '#f4efe6' }, { color: '#14213d', color2: '#c8102e' }]
const teamOf = seat => (seat?.team && MLB_TEAMS.find(t => t.short === seat.team)) || (seat?.cards?.bat?.contact?.team && MLB_TEAMS.find(t => t.short === seat.cards.bat.contact.team)) || null
const isDesk = () => typeof window !== 'undefined' && window.innerWidth >= 960 && window.innerHeight >= 620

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
  function onOpen(m, now) {
    const st = stRef.current
    const w = m.win ?? m
    const until = source.toLocal(m.until)
    st.open(w, until, null)
    const newPa = w.count.b === 0 && w.count.s === 0
    if (newPa) st.walkUpAt = now
    setWin({ ...w, pn: m.pn, until, role: m.role })
    setLocks({}); setMine(false)
    const role = m.role ?? myRole()
    if (role === 'pit') {
      // the catcher puts his sign down first: the pitch and the spot, ready to throw (or shake him off)
      const sg = st.s ? signFor(st.s, st.code) : { type: 'FB', target: 'c4' }
      setDraft({ type: w.arsenal.includes(sg.type) ? sg.type : 'FB', target: sg.target, effort: 'normal', slide: false, pitchout: false, sign: sg.type })
      st.aim = aimAt(sg.target, w.hand); st.look = null
    } else if (role === 'bat') {
      const lb = lastBat.current
      setDraft({ sit: lb && w.arsenal.includes(lb.sit) ? lb.sit : 'ANY', look: lb?.look ?? 'ANY', swing: lb?.swing ?? 'contact', send: false })
      st.aim = null
    } else { setDraft(null); st.aim = null; st.look = null }
    sfx('tap')
  }
  // the stage follows this device's call: the catcher sets up on the pitcher's spot; the hitter's LOOK is outlined
  useEffect(() => {
    const st = stRef.current
    if (!st || !draft || !win) return
    if (win.role === 'pit' || myRole() === 'pit') st.aim = aimAt(draft.target, win.hand)
    else { st.look = draft.look; st.sat = draft.sit }
  }, [draft, win]) // eslint-disable-line react-hooks/exhaustive-deps

  // the batter's clock: when it runs out, the call he has on the panel is the one that goes
  useEffect(() => {
    if (!win || mine) return
    const role = win.role ?? myRole()
    if (role !== 'bat') return
    const id = setTimeout(() => { if (!mineRef.current && winRef.current?.pn === win.pn && draftRef.current) lockBat() }, Math.max(0, win.until - performance.now() - 220))
    return () => clearTimeout(id)
  }, [win, mine]) // eslint-disable-line react-hooks/exhaustive-deps
  // the seconds on the panel
  useEffect(() => { if (!win || mine) return; const id = setInterval(() => setTick(t => t + 1), 250); return () => clearInterval(id) }, [win, mine])

  function lockBat() {
    const w = winRef.current, d = draftRef.current
    if (!w || !d || mineRef.current) return
    const bat = { sit: d.sit, look: d.look, swing: d.swing, send: !!d.send }
    lastBat.current = bat
    source.send({ t: 'call', pn: w.pn, bat })
    setMine(true); sfx('lock'); haptic('light')
  }
  function deliver(release) {
    const w = winRef.current, d = draftRef.current
    if (!w || !d || mineRef.current) return
    source.send({ t: 'call', pn: w.pn, pit: { type: d.type, target: d.target, effort: d.effort, release, slide: !!d.slide, pitchout: !!d.pitchout } })
    setMine(true); haptic('light'); sfx(release === 'perfect' ? 'chime' : 'tap')
  }
  function ibb() {
    const w = winRef.current
    if (!w || mineRef.current) return
    source.send({ t: 'call', pn: w.pn, pit: { ibb: true } })
    setMine(true); sfx('tap')
  }
  // the swing: a press anywhere on the screen while the pitch is live (Space on a computer), timed by its own stamp
  function swingAt(t) {
    const st = stRef.current, p = st?.p
    if (!p || myRole() !== 'bat' || swungRef.current === p.pn) return
    if (t < p.go || t > p.plate + T.FROZEN_AFTER) return
    swungRef.current = p.pn
    const type = lastBat.current?.swing ?? 'contact'
    st.swing(t, type)
    source.send({ t: 'swing', pn: p.pn, el: Math.round(t - p.go) })
    haptic('light')
  }
  useEffect(() => {
    const kd = e => { if (e.key === ' ' && live && myRole() === 'bat') { e.preventDefault(); if (!e.repeat) swingAt(e.timeStamp || performance.now()) } }
    window.addEventListener('keydown', kd)
    return () => window.removeEventListener('keydown', kd)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  // the end: the celebration holds, then the results (WS3's screen) take over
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
  useEffect(() => { loadSfx(['sx-crack', 'sx-crack2', 'sx-tip', 'sx-mitt', 'sx-glove', 'sx-bag', 'sx-crowd', 'sx-applause']); document.documentElement.classList.add('sx-live'); return () => document.documentElement.classList.remove('sx-live') }, [])

  // ── the canvas: one loop while the screen is up (the browser stops it when the tab is hidden) ──
  useEffect(() => {
    const el = canvas.current, ov = hudCanvas.current
    if (!el || !ov) return
    const ctx = el.getContext('2d', { alpha: false }), octx = ov.getContext('2d')
    const view = { w: 360, h: 520, px: 1, scale: 1, sport: 'baseball', accent: '#f1e9d8', colors: { us: '#1d6b48', trim: '#f4efe6', them: '#14213d', themTrim: '#c8102e' }, keys, empty: false }
    let hudPx = 1, raf = 0
    const fit = () => {
      const r = box.current?.getBoundingClientRect()
      if (!r || r.width < 10 || r.height < 10) return
      const cssW = Math.min(r.width, r.height * 360 / 380)
      // (never taller than 500 game units: the cameras are framed for a phone's picture, and a taller one only adds stands)
      const scale = cssW / 360, logicalH = Math.max(380, Math.min(500, Math.round(r.height / scale)))
      const W = Math.round(cssW / PIXEL_PT), px = W / 360, H = Math.round(logicalH * px)
      view.scale = scale; view.h = logicalH; view.px = px
      el.style.width = `${cssW}px`; el.style.height = `${logicalH * scale}px`
      if (el.width !== W || el.height !== H) { el.width = W; el.height = H }
      ctx.imageSmoothingEnabled = false
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      hudPx = (cssW * dpr) / 360
      ov.style.width = `${cssW}px`; ov.style.height = `${logicalH * scale}px`
      ov.width = Math.round(cssW * dpr); ov.height = Math.round(logicalH * scale * dpr)
    }
    fit()
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null
    ro?.observe(box.current)
    window.addEventListener('resize', fit)
    const frame = () => {
      const st = stRef.current
      const now = performance.now()
      if (st) {
        // the two sides' kits: this device's side "us"
        const seats = st.seats ?? []
        if (st.colorKey !== seats.length + String(st.me)) {
          const me = st.me === 'watch' ? 0 : st.me, them = 1 - me
          const tm = teamOf(seats[me]) ?? DEFAULT_TEAM[0], to = teamOf(seats[them]) ?? DEFAULT_TEAM[1]
          view.colors = colorsFor('baseball', tm, to)
          st.colorOf = seat => (seat === me ? view.colors.us : view.colors.them)
          st.colorKey = seats.length + String(st.me)
        }
        // the book on the hitter (the pitcher's tracker): this game's swings, cell by cell
        if (st.s) {
          const b = batSeat(st.s), cells = new Array(9).fill(0)
          for (const x of st.book[b] ?? []) cells[x.cell] += x.v
          st.bookCells = cells
        }
        ctx.setTransform(view.px, 0, 0, view.px, 0, 0)
        try { drawStage(ctx, st, view, now) } catch (e) { if (import.meta.env.DEV) setTimeout(() => { throw e }) }
        octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height); octx.setTransform(hudPx, 0, 0, hudPx, 0, 0)
        try { drawHud(octx, st, view, now, { batCam, net: room?.practice ? null : (source.state?.() === 'live' || !Number.isInteger(st.me) ? netRef.current : { ...netRef.current, [st.me]: 'reconnecting' }) }) } catch (e) { if (import.meta.env.DEV) setTimeout(() => { throw e }) }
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
  if (import.meta.env.DEV && typeof window !== 'undefined') window.__sixty = { get st() { return stRef.current }, source, win, mine, live, role: myRole() }

  const me = room?.you ?? 0
  const role = win ? (win.role ?? myRole()) : myRole()
  const B = s ? batSeat(s) : 0, Pt = s ? pitSeat(s) : 1
  const oppSeat = me === 'watch' ? 1 : 1 - me
  const shown = namesOf(room?.seats)
  const oppName = shown[oppSeat].toUpperCase()
  const secs = win ? Math.max(0, Math.ceil((win.until - performance.now()) / 1000)) : 0
  const oppLocked = win ? !!locks[role === 'pit' ? 'bat' : 'pit'] : false
  const panel = !s || !win || !draft || me === 'watch' || fin ? null
    : role === 'pit'
      ? <PitcherPanel win={win} card={s.cards[Pt].pit} ars={arsenalFor(s)} onHold={h => { if (stRef.current && h !== undefined) stRef.current.hold = h }} draft={draft} setDraft={setDraft} sign={draft.sign} locked={mine} onDeliver={deliver} onIbb={ibb} keys={keys} oppName={oppName} oppLocked={oppLocked} secs={secs} />
      : <BatterPanel win={win} pitCard={s.cards[Pt].pit} ars={arsenalFor(s)} draft={draft} setDraft={setDraft} locked={mine} onLock={lockBat} keys={keys} oppName={oppName} oppLocked={oppLocked} secs={secs} />
  const myName = shown[me === 'watch' ? 0 : me].toUpperCase()
  const waiting = me === 'watch' && s && !fin ? (live ? 'THE PITCH' : `${shown[B].toUpperCase()} AT BAT, ${shown[Pt].toUpperCase()} ON THE MOUND`) : !panel && s && !fin ? (live ? (role === 'bat' ? (keys ? 'SWING: SPACE' : 'TAP ANYWHERE TO SWING') : 'THE PITCH') : s.phase === 'play' ? `${myName} ${role === 'bat' ? 'TO BAT' : 'ON THE MOUND'}` : '') : ''
  const swingCover = live && role === 'bat'
  // The dugout strip, under the ballpark on a phone and over the call panel on a computer: the reactions, the quick
  // chat (between plate appearances), a spectator's camera, and LEAVE (the lobby asks first and sends the quit: a
  // forfeit online, nothing in practice). Never over the call panel's controls.
  const chatOk = !!s && (s.phase !== 'play' || (!live && !s.count.b && !s.count.s))
  const emote = e => { source.send({ t: 'emote', e }); haptic('light') }
  const say = q => { source.send({ t: 'chat', q }); setChatOpen(false); sfx('send') }
  useEffect(() => { if (!chatOk) setChatOpen(false) }, [chatOk])
  useEffect(() => {
    const ts = Object.values(said).map(x => x.at)
    if (!ts.length) return
    const left = Math.max(...ts) + 2800 - Date.now()
    if (left <= 0) return
    const id = setTimeout(() => setSaid(x => Object.fromEntries(Object.entries(x).filter(([, v]) => Date.now() - v.at < 2800))), left + 20)
    return () => clearTimeout(id)
  }, [said])
  useEffect(() => { if (stRef.current) stRef.current.watchCam = watchCam }, [watchCam])
  const leave = <button type="button" className="sx-leave" onClick={() => { sfx('tap'); onLeave?.() }}>LEAVE</button>
  const strip = (
    <div className="sx-strip">
      {me !== 'watch' ? (
        <>
          <div className="sx-emotes" role="group" aria-label="Reactions">
            {EMOTES.map(e => <button key={e} type="button" className="sx-emote" onClick={() => emote(e)} aria-label={`React ${e}`}>{e}</button>)}
          </div>
          <button type="button" className={`sx-chatbtn${chatOpen ? ' is-on' : ''}`} disabled={!chatOk} onClick={() => { sfx('tap'); setChatOpen(o => !o) }} aria-expanded={chatOpen}>CHAT</button>
        </>
      ) : (
        <div className="sx-seg sx-camseg" role="group" aria-label="Camera">
          <button type="button" className={watchCam === 'pit' ? 'is-on' : ''} onClick={() => setWatchCam('pit')}>MOUND CAM</button>
          <button type="button" className={watchCam === 'bat' ? 'is-on' : ''} onClick={() => setWatchCam('bat')}>PLATE CAM</button>
        </div>
      )}
      {leave}
      {chatOpen && chatOk && (
        <div className="sx-chatlist" role="menu" aria-label="Quick chat">
          {QUICK_SX.map((line, q) => <button key={q} type="button" role="menuitem" onClick={() => say(q)}>{line.toUpperCase()}</button>)}
        </div>
      )}
    </div>
  )
  // what each player said, for a moment, over the top of the ballpark (never over the zone)
  const bubbles = (
    <div className="sx-said" aria-live="polite">
      {Object.entries(said).filter(([, v]) => Date.now() - v.at < 2800).map(([seat, v]) => (
        <div key={seat} className="sx-bubble" style={{ '--sc': stRef.current?.colorOf?.(+seat) ?? '#fff' }}>
          <b>{shown[+seat]?.toUpperCase()}</b>{v.e ? <span className="sx-bubble-e">{v.e}</span> : <span>{QUICK_SX[v.q]?.toUpperCase()}</span>}
        </div>
      ))}
    </div>
  )
  const canvasBlock = (
    <div className="sx-canvasbox" ref={box} onPointerDown={e => { if (swingCover) { e.preventDefault(); swingAt(e.timeStamp || performance.now()) } }}>
      <div className="sx-frame">
        <canvas ref={canvas} className="sx-canvas" aria-label={`${title}: the ballpark`} />
        <div className="sx-scan" aria-hidden="true" />
        <canvas ref={hudCanvas} className="sx-canvas sx-hud" aria-hidden="true" />
        {bubbles}
      </div>
    </div>
  )
  const panelBlock = (
    <div className={`sx-panelbox${live ? ' is-pitch' : ''}`}>
      {panel ?? <div className={`sx-panel is-wait${swingCover ? ' is-swing' : ''}`}><span className="sx-wait-word">{waiting || (fin ? 'FINAL' : s ? 'BETWEEN PITCHES' : 'LOADING THE PARK')}</span></div>}
    </div>
  )
  const body = desk ? (
    <div className="sx-desk">
      <aside className="sx-col">
        {s && room && <CardPlate seat={me === 'watch' ? 0 : me} s={s} name={shown[me === 'watch' ? 0 : me]} seats={room.seats} />}
        {s && <ThisGame scout={scout} s={s} names={shown} />}
      </aside>
      <main className="sx-mid">{canvasBlock}</main>
      <aside className="sx-col is-right">
        {strip}
        {panelBlock}
        {s && room && <CardPlate seat={oppSeat} s={s} name={shown[oppSeat]} seats={room.seats} />}
      </aside>
    </div>
  ) : (
    <div className="sx-phone">
      {canvasBlock}
      {strip}
      {panelBlock}
    </div>
  )
  return createPortal(
    <div className={`sx-game${desk ? ' is-desk' : ' is-phone'}${swingCover ? ' is-swinging' : ''}`} onPointerDown={e => { if (swingCover && !desk) { e.preventDefault(); swingAt(e.timeStamp || performance.now()) } }}>
      {body}
      {fin && !onFinal && !onEnd && <div className="sx-finbar"><button type="button" className="sx-go" onClick={() => onLeave?.()}><span className="sx-go-word">DONE</span></button></div>}
    </div>,
    document.body,
  )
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
