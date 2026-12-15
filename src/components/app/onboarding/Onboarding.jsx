import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from 'motion/react'
import { AppMotion, EASE_OUT, useReducedMotionApp } from '../../../lib/motion'
import { useCountUp } from '../../../lib/useCountUp'
import { sfx, haptic } from '../../../lib/juice'
import { track } from '../../../lib/track'
import { playerArt, teamArt } from '../../../lib/appArt'
import { currentSport } from '../../../lib/sportSwitch'
import { supabase } from '../../../lib/supabase'
import { getUsername } from '../../../lib/discord'
import { SPORTS, switchSport } from '../AppHome'
import { BallFootball, BallBasketball, BallSoccer } from '../balls'
import QuitConfirm from '../QuitConfirm'
import { ONBOARD_STEP_KEY, markOnboarded } from './gate'
import './onboarding.css'

// The app's first-launch onboarding (owner 11-30: "full-screen onboarding for the first time visiting"; gate.jsx
// decides who sees it). Five beats, one screen each, NEXT or a swipe between them, SKIP at any point:
//   1. Cold open: the BAP mark's two halves meet on the split A behind a broadcast wipe, the wordmark wipes on, and
//      a hand of stars is dealt in, the middle one in front.
//   2. Spin: a team reel and a QB reel land on a real player (his jersey, as the app shows every player); his name
//      comes up on a lower third.
//   3. Draft: three of his traits fly onto the build figure's slot cards; the OVR ring fills and counts up; the
//      build's plate carries the player's name (username, or Guest).
//   4. Play: the ways to play come in as a deck, the season record counts up, the trophy, one burst of paper.
//   5. Sport: football / basketball / soccer; START YOUR FIRST BUILD wipes the screen in the sport's colour with the
//      player's name ON THE CLOCK, switches to that sport and starts the guided game underneath.
// SKIP, Escape, and Back on the first beat ask first (QuitConfirm); Back on a later beat goes back a beat. A closed
// app comes back on the beat it was on (ONBOARD_STEP_KEY).
// Motion: transforms, opacity and clip only, one-shot (everything settles; no loops), no full-screen spin, zoom or
// shake. Reduce Motion: the beats fade, every number and reel shows where it lands, no wipes.

const SAFE_MARK = '/bap-mark.webp'
const WORDMARK = '/wordmark/nfl-m.webp'
const FIGURE = '/qb-silhouette.webp'
const SUITED = '/modes/clean/fig-qb.webp'   // the same figure in a uniform with no team marks (Home's clean-build art)
const TROPHY = '/trophy.webp'               // (the clean build draws its own cup in its place: lib/appArt.js)

// each beat says one new thing: what the game is, the spin, the draft, the season, the sport
// (the cold open's eyebrow is the live sports, filled in by the screen)
const BEATS = [
  { id: 'open', bg: 'BUILD', eyebrow: null, lines: [['REAL', 'STARS.'], [{ t: 'ONE', a: 1 }, { t: 'PLAYER.', a: 1 }]],
    body: "Today's rosters and the all-time greats, rated trait by trait." },
  { id: 'spin', bg: 'SPIN', eyebrow: 'STEP 1 · THE SPIN', lines: [['SPIN', 'FOR'], [{ t: 'A', a: 1 }, { t: 'STAR', a: 1 }]],
    body: 'First a team, then a player off its roster. Some spins land Mahomes. Some land the backup.' },
  { id: 'draft', bg: 'DRAFT', eyebrow: 'STEP 2 · THE DRAFT', lines: [['TAKE', 'THE'], [{ t: 'BEST', a: 1 }, { t: 'TRAIT', a: 1 }]],
    body: "One trait per player: Mahomes' arm, Lamar's legs, Allen's frame. Fill all nine and the overall is set." },
  { id: 'play', bg: 'PLAY', eyebrow: 'STEP 3 · THE SEASON', lines: [['PLAY', 'IT'], [{ t: 'OUT', a: 1 }]],
    body: 'Sim a full season with your build. Win the title, or go back and build a better one.' },
  { id: 'sport', bg: 'SPORT', eyebrow: 'LAST STEP', lines: [['PICK', 'A'], [{ t: 'SPORT', a: 1 }]],
    body: 'Each sport has its own rosters, modes and leaderboards. Switch any time from Home.' },
]

// ── players (ids are the game's own headshot keys; the app draws each as his jersey: lib/appArt.js) ──────────────
const QBS = [
  { key: '4046', name: 'Patrick Mahomes', team: 'KC', city: 'Kansas City', no: 15 },
  { key: '4984', name: 'Josh Allen', team: 'BUF', city: 'Buffalo', no: 17 },
  { key: '4881', name: 'Lamar Jackson', team: 'BAL', city: 'Baltimore', no: 8 },
  { key: '6770', name: 'Joe Burrow', team: 'CIN', city: 'Cincinnati', no: 9 },
  { key: '11566', name: 'Jayden Daniels', team: 'WAS', city: 'Washington', no: 5 },
]
const FILLER_QB = ['9228', '11560', '3294', '3163', '6804', '9758', '7523', '6797', '421', '11564', '8183', '12508']
const FILLER_TEAM = ['DAL', 'GB', 'SF', 'PHI', 'DET', 'MIA', 'NYJ', 'LAR', 'HOU', 'SEA', 'PIT', 'MIN', 'DEN', 'CHI', 'ATL', 'TB']
const SPORT_STARS = {
  nfl: ['4046', 'espn_4262921', '4866'],
  bucket: ['nba/3975', 'nba/5104157', 'nba/4594268'],
  soccer: ['soccer/fmr-737066', 'soccer/fmr-701154', 'soccer/fmr-194165'],
}
const SPORT_LINE = { nfl: 'QB · RB · WR · TE · OL · DEF', bucket: 'GUARDS · BIGS', soccer: 'STRIKERS · THE NO. 9' }
const SPORT_BALL = { nfl: BallFootball, bucket: BallBasketball, soccer: BallSoccer }
// the finish card's line: the draft's for football and basketball, the whistle's for soccer
// (owner 11-30: the finish speaks to the player: YOU'RE ON THE CLOCK)
const FINISH_LINE = { nfl: 'UP.', bucket: 'UP.', soccer: 'UP.' }   // (YOU'RE UP. owner 11-30: ON THE CLOCK made no sense before a spin)

const art = (key, variant = 'bare') => { try { return playerArt(key, key.split('/')[0], variant) } catch { return '' } }
const badge = team => { try { return teamArt('', team) } catch { return '' } }
// the cold open's hand of stars (soccer's only while soccer is live; Edwards keeps the hand at five without him)
const STARS = [
  { key: 'nba/3975', n: 'CURRY' },
  { key: 'espn_4262921', n: 'JEFFERSON' },
  { key: '4046', n: 'MAHOMES', mid: 1 },
  { key: 'nba/3945274', n: 'DONCIC' },
  { key: 'soccer/fmr-737066', n: 'HAALAND', soccer: 1 },
]
const STAR_NO_SOCCER = { key: 'nba/4594268', n: 'EDWARDS' }

const readStep = () => { try { const n = +localStorage.getItem(ONBOARD_STEP_KEY); return n > 0 && n < BEATS.length ? n : 0 } catch { return 0 } }
const saveStep = i => { try { localStorage.setItem(ONBOARD_STEP_KEY, String(i)) } catch {} }

// runs a beat's timeline: [ms, fn] pairs, from when the beat is on screen; cleared when it goes
function useTimeline(run, steps, deps = []) {
  useEffect(() => {
    if (!run) return
    const ts = steps().map(([ms, fn]) => setTimeout(fn, ms))
    return () => ts.forEach(clearTimeout)
  }, [run, ...deps]) // eslint-disable-line react-hooks/exhaustive-deps
}

// the size of a box, kept up to date
function useBox() {
  const ref = useRef(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setBox({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  return [ref, box]
}

// ── Kinetic headline: each word rises out of its own mask ────────────────────────────────────────────────────────
function Headline({ lines, delay = 0, reduce }) {
  let n = 0
  return (
    <h1 className="ob-h1">
      {lines.map((ln, li) => (
        <span key={li} className="ob-h1-line">
          {ln.map((w, wi) => {
            const t = typeof w === 'string' ? w : w.t
            const i = n++
            return (
              <span key={wi} className={`ob-w${w.a ? ' is-accent' : ''}`}>
                <motion.span className="ob-w-in" initial={reduce ? { opacity: 0 } : { y: '105%' }} animate={reduce ? { opacity: 1 } : { y: '0%' }}
                  transition={{ duration: reduce ? 0.3 : 0.62, delay: delay + i * 0.06, ease: EASE_OUT }}>{t}</motion.span>
              </span>
            )
          })}
        </span>
      ))}
    </h1>
  )
}

function Copy({ beat, eyebrow, delay, reduce }) {
  return (
    <div className="ob-copy">
      <motion.div className="ob-eyebrow" initial={{ opacity: 0, x: reduce ? 0 : -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, delay, ease: EASE_OUT }}>
        <i aria-hidden="true" />{eyebrow ?? beat.eyebrow}
      </motion.div>
      <Headline lines={beat.lines} delay={delay + 0.05} reduce={reduce} />
      <motion.p className="ob-body" initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: delay + 0.32, ease: EASE_OUT }}>
        {beat.body}
      </motion.p>
    </div>
  )
}

// ── 1. Cold open ─────────────────────────────────────────────────────────────────────────────────────────────────
function ColdOpen({ ready, reduce, stars }) {
  const [locked, setLocked] = useState(reduce)
  useTimeline(ready && !reduce, () => [
    [760, () => { setLocked(true); sfx('lock'); haptic('heavy') }],
    [1150, () => sfx('flip')],
  ])
  const half = (side) => (
    <motion.img src={SAFE_MARK} alt="" draggable={false} className={`ob-mark-half ob-mark-half--${side}`}
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: side === 'l' ? -110 : 110 }}
      animate={ready ? { opacity: 1, x: 0 } : undefined}
      transition={{ duration: reduce ? 0.4 : 0.62, delay: 0.14, ease: [0.7, 0, 0.2, 1], opacity: { duration: 0.25, delay: 0.14 } }} />
  )
  return (
    <div className="ob-open">
      <div className="ob-mark" role="img" aria-label="Build-A-Player">
        {/* the broadcast wipe: one skewed slab crosses behind the mark as its halves lock */}
        {!reduce && (
          <span className="ob-wipe-clip" aria-hidden="true">
            <motion.i className="ob-wipe" initial={{ x: '-120%' }} animate={locked ? { x: '260%' } : undefined} transition={{ duration: 0.62, ease: [0.65, 0, 0.35, 1] }} />
          </span>
        )}
        <motion.span className="ob-mark-in" initial={false} animate={locked && !reduce ? { scale: [1.08, 1] } : undefined} transition={{ duration: 0.42, ease: EASE_OUT }}>
          {half('l')}{half('r')}
        </motion.span>
        <motion.i className="ob-mark-rule" aria-hidden="true" initial={{ scaleX: 0, opacity: reduce ? 0 : 1 }} animate={ready ? { scaleX: 1, opacity: 1 } : undefined}
          transition={{ duration: reduce ? 0.3 : 0.5, delay: reduce ? 0.2 : 0.78, ease: EASE_OUT }} />
      </div>
      <motion.img src={WORDMARK} alt="" draggable={false} className="ob-wordmark"
        initial={reduce ? { opacity: 0 } : { clipPath: 'inset(0 100% 0 0)' }} animate={ready ? (reduce ? { opacity: 1 } : { clipPath: 'inset(0 0% 0 0)' }) : undefined}
        transition={{ duration: reduce ? 0.4 : 0.55, delay: reduce ? 0.25 : 0.9, ease: [0.65, 0, 0.35, 1] }} />
      {/* the hand: dealt in from below, the middle star in front and the rest stepping back */}
      <div className="ob-hand" aria-hidden="true">
        {stars.map((p, k) => {
          const mid = (stars.length - 1) / 2, off = k - mid, d = Math.round(Math.abs(off))
          const at = 1.1 + (2 - d) * 0.08
          return (
            <motion.span key={p.key} className={`ob-hand-card ob-hand-card--d${Math.min(2, d)}`} style={{ zIndex: 5 - d }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 160, x: -off * 30, rotate: 0 }}
              animate={ready ? { opacity: 1, y: d * d * 7, x: 0, rotate: off * 7 } : undefined}
              transition={reduce ? { duration: 0.4, delay: 0.3 } : { type: 'spring', stiffness: 240, damping: 21, mass: 0.9, delay: at, opacity: { duration: 0.18, delay: at } }}>
              <img src={art(p.key)} alt="" draggable={false} />
              <b>{p.n}</b>
            </motion.span>
          )
        })}
      </div>
    </div>
  )
}

// ── 2. Spin: a TEAM reel and a QB reel, like the build screen's ──────────────────────────────────────────────────
const ITEM = 128   // one reel stop
function Reel({ kind, items, spin, ms, reduce, onLand, win }) {
  const last = items.length - 2   // (the landing stop; one more under it keeps the reel full)
  const off = (win - ITEM) / 2
  const end = off - last * ITEM
  const [landed, setLanded] = useState(reduce)
  useEffect(() => { setLanded(reduce) }, [spin, reduce])
  return (
    <div className={`ob-reel ob-reel--${kind}${landed ? ' is-landed' : ''}`} style={{ height: win }}>
      <motion.div key={spin} className="ob-reel-strip"
        initial={{ y: reduce ? end : off }}
        animate={{ y: reduce ? end : [off, end - 14, end] }}
        transition={reduce ? { duration: 0 } : { duration: ms / 1000, times: [0, 0.88, 1], ease: [[0.3, 0.05, 0.2, 1], [0.4, 0, 0.6, 1]], delay: 0.05 }}
        onAnimationComplete={() => { if (!reduce) { setLanded(true); onLand?.() } }}>
        {items.map((it, i) => (
          <div key={i} className="ob-reel-item" style={{ height: ITEM }}>
            {kind === 'team'
              ? <img src={badge(it)} alt="" draggable={false} className="ob-reel-badge" />
              : <img src={art(it)} alt="" draggable={false} className="ob-reel-jersey" />}
          </div>
        ))}
      </motion.div>
      <i key={`p${spin}${landed}`} className="ob-reel-pay" aria-hidden="true" />
    </div>
  )
}

function SpinBeat({ active, reduce }) {
  const [spin, setSpin] = useState(0)
  const [go, setGo] = useState(false)
  const [lit, setLit] = useState(reduce)
  const qb = QBS[spin % QBS.length]
  const strips = useMemo(() => {
    const rot = (arr, k) => arr.slice(k % arr.length).concat(arr.slice(0, k % arr.length))
    const ft = rot(FILLER_TEAM, spin * 5).filter(t => t !== qb.team)
    const teams = ft.slice(0, 9).concat(qb.team, ft[9])
    const qbs = rot(FILLER_QB, spin * 4).concat(rot(FILLER_QB, spin * 4 + 6).slice(0, 4)).concat(qb.key, FILLER_QB[(spin * 3 + 1) % FILLER_QB.length])
    return { teams, qbs }
  }, [spin, qb])
  useTimeline(active, () => [[reduce ? 0 : 260, () => { setGo(true); sfx('spin') }]], [])
  const again = () => {
    if (!go || !lit) return
    setLit(false); setSpin(s => s + 1); sfx('spin'); haptic('medium')
  }
  const win = 250
  return (
    <div className="ob-spin">
      <button type="button" className="ob-reels" onClick={again} aria-label="Spin again">
        <div className="ob-reel-col ob-reel-col--team">
          <span className="ob-reel-lbl">TEAM</span>
          {go ? <Reel kind="team" items={strips.teams} spin={spin} ms={1250} reduce={reduce} win={win} onLand={() => { sfx('lock'); haptic('medium') }} />
            : <div className="ob-reel ob-reel--team" style={{ height: win }}><i className="ob-reel-pay" /></div>}
        </div>
        <div className="ob-reel-col ob-reel-col--qb">
          <span className="ob-reel-lbl">QB</span>
          {go ? <Reel kind="qb" items={strips.qbs} spin={spin} ms={1850} reduce={reduce} win={win} onLand={() => { sfx('lock'); haptic('heavy'); setLit(true) }} />
            : <div className="ob-reel ob-reel--qb" style={{ height: win }}><i className="ob-reel-pay" /></div>}
        </div>
      </button>
      {/* his name on a lower third, as a broadcast puts it up */}
      <div className="ob-landed" aria-live="polite">
        <AnimatePresence mode="wait">
          {lit && (
            <motion.div key={qb.key} className="ob-third" exit={{ opacity: 0, transition: { duration: 0.12 } }}>
              <motion.span className="ob-third-tag" initial={reduce ? { opacity: 0 } : { x: -24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.32, ease: EASE_OUT }}>
                {qb.city.toUpperCase()} · QB · #{qb.no}
              </motion.span>
              <motion.span className="ob-third-name" initial={reduce ? { opacity: 0 } : { clipPath: 'inset(0 100% 0 0)' }} animate={reduce ? { opacity: 1 } : { clipPath: 'inset(0 0% 0 0)' }}
                transition={{ duration: 0.42, delay: reduce ? 0 : 0.08, ease: [0.65, 0, 0.35, 1] }}>
                {qb.name.toUpperCase()}
              </motion.span>
            </motion.div>
          )}
        </AnimatePresence>
        {lit && <motion.span className="ob-landed-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.4 }}>TAP THE REELS TO SPIN AGAIN</motion.span>}
      </div>
    </div>
  )
}

// ── 3. Draft: traits onto the figure, the ring fills ─────────────────────────────────────────────────────────────
// (the figure's own anchors, in its 622 x 844 picture: components/Silhouette.jsx's QB arm, legs and size)
const TRAITS = [
  { slot: 'ARM', who: 'Patrick Mahomes', key: '4046', g: 'A+', ax: 171 / 622, ay: 175 / 844, side: 'l', cy: 0.43 },
  { slot: 'LEGS', who: 'Lamar Jackson', key: '4881', g: 'A+', ax: 207 / 622, ay: 525 / 844, side: 'l', cy: 0.7 },
  { slot: 'SIZE', who: 'Josh Allen', key: '4984', g: 'A', ax: 380 / 622, ay: 250 / 844, side: 'r', cy: 0.58 },
]
const SLOTS = 9
const OVR = 96
const GOLD = '#fbbf24'   // the 96+ tier (BuildFooter.jsx ovrTierColor)
const CARD_W = 108, CARD_H = 50

function Ring({ lit, full, reduce }) {
  const R = 44, SW = 6, BOX = 2 * R + SW, C = 2 * Math.PI * R
  const step = C / SLOTS, gap = Math.min(5, step * 0.22)
  return (
    <svg className="ob-ring" viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true">
      <g transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}>
        <circle cx={BOX / 2} cy={BOX / 2} r={R} className="ob-ring-track" />
        {!full && Array.from({ length: SLOTS }, (_, i) => (
          <circle key={i} cx={BOX / 2} cy={BOX / 2} r={R} className={`ob-ring-seg${i < lit ? ' on' : ''}`}
            strokeDasharray={`${step - gap} ${C}`} strokeDashoffset={-(i * step + gap / 2)} />
        ))}
        {full && (
          <motion.circle cx={BOX / 2} cy={BOX / 2} r={R} className="ob-ring-fill" stroke={GOLD} strokeDasharray={C}
            initial={{ strokeDashoffset: reduce ? C * (1 - OVR / 99) : C }} animate={{ strokeDashoffset: C * (1 - OVR / 99) }}
            transition={{ duration: reduce ? 0 : 0.95, ease: EASE_OUT }} />
        )}
      </g>
    </svg>
  )
}

// a number counting from one value to another (the build's OVR, already showing, climbing to its final)
function useCountFrom(from, to, run, ms) {
  const [v, setV] = useState(from)
  useEffect(() => {
    if (!run) return
    if (document.documentElement.classList.contains('bap-reduce-motion')) { setV(to); return }
    let raf, t0
    const step = now => {
      t0 ??= now
      const t = Math.min(1, (now - t0) / ms)
      setV(Math.round(from + (to - from) * (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))))
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [run, from, to, ms])
  return v
}

function DraftBeat({ active, reduce, name }) {
  const [figRef, box] = useBox()
  const [landed, setLanded] = useState(reduce ? 3 : 0)
  const [lit, setLit] = useState(reduce ? SLOTS : 0)
  const [full, setFull] = useState(reduce)
  const [done, setDone] = useState(reduce)
  const ovr = useCountFrom(70 + SLOTS, OVR, full, 950)
  useTimeline(active && !reduce, () => [
    ...TRAITS.map((_, i) => [380 + i * 420 + 470, () => { setLanded(i + 1); setLit(i + 1); sfx('slot'); haptic('medium') }]),
    ...Array.from({ length: SLOTS - 3 }, (_, k) => [2200 + k * 70, () => { setLit(4 + k); if (k % 2 === 0) haptic('light') }]),
    [2200 + 6 * 70 + 120, () => { setFull(true); haptic('light') }],
    [2200 + 6 * 70 + 120 + 820, () => { setDone(true); sfx('complete'); haptic('success') }],
  ])
  const { w, h } = box
  // a card's centre on the figure, in px
  const place = t => ({ x: t.side === 'l' ? CARD_W / 2 - 22 : w - CARD_W / 2 + 22, y: t.cy * h })
  return (
    <div className="ob-draft">
      <div className="ob-fig-wrap">
        <div className="ob-fig" ref={figRef}>
          <motion.img src={FIGURE} alt="" draggable={false} className="ob-fig-img" initial={{ opacity: 0, y: reduce ? 0 : 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE_OUT }} />
          {/* the build complete: he suits up, the uniform wiping on from his cleats up as the ring fills */}
          <motion.img src={SUITED} alt="" draggable={false} className="ob-fig-img ob-fig-suit"
            initial={reduce ? { opacity: 0 } : { clipPath: 'inset(100% 0 0 0)' }}
            animate={full ? (reduce ? { opacity: 1 } : { clipPath: 'inset(0% 0 0 0)' }) : undefined}
            transition={{ duration: reduce ? 0.3 : 0.95, ease: EASE_OUT }} />
          {w > 0 && (
            <svg className="ob-fig-lines" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
              {TRAITS.map((t, i) => {
                const p = place(t)
                const x1 = t.side === 'l' ? p.x + CARD_W / 2 : p.x - CARD_W / 2
                return (
                  <g key={t.slot} className={i < landed ? 'on' : ''}>
                    <motion.path d={`M${x1} ${p.y}L${t.ax * w} ${t.ay * h}`} className="ob-fig-line"
                      initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: i < landed ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.28, ease: EASE_OUT }} />
                    <motion.circle cx={t.ax * w} cy={t.ay * h} r="3.5" className="ob-fig-dot" initial={{ opacity: reduce ? 1 : 0 }} animate={{ opacity: i < landed ? 1 : 0 }} transition={{ delay: reduce ? 0 : 0.2, duration: 0.2 }} />
                  </g>
                )
              })}
            </svg>
          )}
          {w > 0 && TRAITS.map((t, i) => {
            const p = place(t)
            // each card is drafted in from below the stage, centre, and swings out to its slot, snapping in
            const from = { x: w / 2 - p.x, y: h * 0.95 - p.y + 40, rotate: t.side === 'l' ? -10 : 10, scale: 0.8, opacity: 0 }
            return (
              <motion.div key={t.slot} className={`ob-slot ob-slot--${t.side}${i < landed ? ' is-in' : ''}`}
                style={{ left: p.x - CARD_W / 2, top: p.y - CARD_H / 2, width: CARD_W }}
                initial={reduce ? { opacity: 0 } : from}
                animate={reduce ? { opacity: 1 } : { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
                transition={reduce ? { duration: 0.3 } : { delay: 0.38 + i * 0.42, type: 'spring', stiffness: 330, damping: 24, mass: 0.8, opacity: { delay: 0.38 + i * 0.42, duration: 0.15 } }}>
                <span className="ob-slot-tag">{t.slot}<em className="ob-slot-grade">{t.g}</em></span>
                <span className="ob-slot-body">
                  <img src={art(t.key)} alt="" draggable={false} />
                  <b>{t.who.split(' ').map((s, k) => <span key={k}>{s.toUpperCase()}</span>)}</b>
                </span>
              </motion.div>
            )
          })}
        </div>
      </div>
      <motion.div className={`ob-plate${done ? ' is-done' : ''}`} animate={done && !reduce ? { scale: [1.045, 1] } : undefined} transition={{ duration: 0.38, ease: EASE_OUT }}>
        <div className="ob-plate-ovr">
          <Ring lit={lit} full={full} reduce={reduce} />
          <div className="ob-plate-num">
            <span>{full ? ovr : lit ? 70 + lit : '--'}</span>
            <small>OVR</small>
          </div>
        </div>
        <div className="ob-plate-id">
          {/* the build is labelled by its player: the username, or Guest */}
          <span className="ob-plate-eyebrow">{name.toUpperCase()} · QB</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={done ? 'a' : 'b'} className="ob-plate-title" initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
              {done ? 'ELITE DUAL THREAT' : 'DRAFT IN PROGRESS'}
            </motion.span>
          </AnimatePresence>
          <span className="ob-plate-stats"><b>6'5"</b><small>HT</small><b>237</b><small>WT</small><b>{Math.min(lit, SLOTS)}/{SLOTS}</b><small>TRAITS</small></span>
        </div>
      </motion.div>
    </div>
  )
}

// ── 4. Play it out: the modes as a deck, then the season and the title ──────────────────────────────────────────
const MODES = [
  { id: 'season', t: 'SIMULATE SEASON', s: '17 GAMES AND THE PLAYOFFS' },
  { id: 'career', t: 'CAREER', s: 'DRAFT DAY TO THE HALL OF FAME' },
  { id: 'blacktop', t: 'BLACKTOP', s: '1V1 · 2V2 · KING OF THE HILL', live: true },
  { id: 'auction', t: 'TRAIT AUCTION', s: 'BID LIVE · DAILY TOURNAMENT', live: true },   // (Franchise is off in the app since 12-01)
]

// one burst of paper from a point, in the game's colours; about two seconds, then gone
function burst(canvas, x0, y0, accent) {
  if (!canvas) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const W = canvas.clientWidth, H = canvas.clientHeight
  canvas.width = W * dpr; canvas.height = H * dpr
  const g = canvas.getContext('2d')
  const cols = [accent, '#f7cf55', '#ffffff', accent, '#f7cf55']
  const parts = Array.from({ length: 110 }, (_, i) => ({
    x: x0 + (Math.random() - 0.5) * 30, y: y0, vx: (Math.random() - 0.5) * 12, vy: -Math.random() * 12 - 4,
    w: 5 + Math.random() * 5, h: 8 + Math.random() * 6, r: Math.random() * 3, vr: (Math.random() - 0.5) * 0.3, c: cols[i % cols.length],
  }))
  const t0 = performance.now(), T = 2200
  const frame = now => {
    const t = now - t0
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height)
    g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1300) / (T - 1300))
    for (const p of parts) {
      p.vy += 0.32; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr
      if (p.y > H + 20) continue
      const c = Math.cos(p.r), s = Math.sin(p.r)
      g.setTransform(c * dpr, s * dpr, -s * dpr, c * dpr, p.x * dpr, p.y * dpr)
      g.fillStyle = p.c
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1.5)
    }
    if (t < T) requestAnimationFrame(frame); else g.clearRect(0, 0, canvas.width, canvas.height)
  }
  requestAnimationFrame(frame)
}

function PlayBeat({ active, reduce }) {
  const [phase, setPhase] = useState(reduce ? 3 : 0)   // 0 deck coming in · 1 deck in · 2 the season · 3 the title
  const wins = useCountUp(14, { run: phase >= 2, ms: 1000 })
  const losses = useCountUp(3, { run: phase >= 2, ms: 1000 })
  const paper = useRef(null)
  const trophy = useRef(null)
  useTimeline(active && !reduce, () => [
    ...MODES.map((_, i) => [180 + i * 230 + 250, () => { sfx('flip'); if (i === MODES.length - 1) setPhase(1) }]),
    [1500, () => { setPhase(2); haptic('light') }],
    [2750, () => {
      setPhase(3); sfx('champion'); haptic('success')
    }],
    // (the paper once the trophy has landed, from where it stands)
    [2750 + 260, () => {
      const c = paper.current, tr = trophy.current
      if (c && tr) { const a = tr.getBoundingClientRect(), b = c.getBoundingClientRect(); burst(c, a.left - b.left + a.width / 2, a.top - b.top + a.height * 0.3, getComputedStyle(c).getPropertyValue('--ob-accent').trim() || '#00C28A') }
    }],
  ])
  return (
    <div className={`ob-play ob-play--p${phase}`}>
      <div className="ob-deck">
        {MODES.map((m, i) => (
          <motion.div key={m.id} className={`ob-mode ob-mode--${m.id}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 140 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, x: 0 }}
            transition={{ delay: reduce ? 0 : 0.18 + i * 0.23, duration: reduce ? 0.3 : 0.5, ease: [0.2, 0.9, 0.25, 1] }}>
            <span className="ob-mode-t">{m.t}</span>
            <span className="ob-mode-s">{m.live && <i className="ob-live" aria-hidden="true" />}{m.s}</span>
          </motion.div>
        ))}
      </div>
      <motion.div className="ob-result" initial={{ opacity: 0, y: reduce ? 0 : 60 }} animate={phase >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: reduce ? 0 : 60 }}
        transition={{ duration: reduce ? 0.3 : 0.55, ease: EASE_OUT }}>
        <motion.img ref={trophy} src={TROPHY} alt="" draggable={false} className="ob-trophy"
          initial={{ opacity: 0, y: reduce ? 0 : -70, scale: reduce ? 1 : 1.25, rotate: reduce ? 0 : -6 }} animate={phase >= 3 ? { opacity: 1, y: 0, scale: 1, rotate: 0 } : undefined}
          transition={reduce ? { duration: 0.3 } : { type: 'spring', stiffness: 300, damping: 17, mass: 0.9, opacity: { duration: 0.15 } }} />
        <div className="ob-result-copy">
          <span className="ob-result-lbl">REGULAR SEASON</span>
          <span className="ob-record"><b>{wins}</b><i>-</i><b>{losses}</b></span>
          <motion.span className="ob-result-meta" initial={{ opacity: 0 }} animate={phase >= 3 ? { opacity: 1 } : undefined} transition={{ duration: 0.3, delay: reduce ? 0 : 0.15 }}>NO. 1 SEED · PLAYOFFS 3-0</motion.span>
          <motion.span className="ob-champ" initial={{ opacity: 0, scale: reduce ? 1 : 1.6 }} animate={phase >= 3 ? { opacity: 1, scale: 1 } : undefined}
            transition={{ duration: reduce ? 0.3 : 0.3, delay: reduce ? 0 : 0.12, ease: [0.3, 0, 0.2, 1] }}>CHAMPIONS</motion.span>
        </div>
      </motion.div>
      <canvas ref={paper} className="ob-paper" aria-hidden="true" />
    </div>
  )
}

// ── 5. Pick a sport ──────────────────────────────────────────────────────────────────────────────────────────────
function SportBeat({ sports, pick, setPick, reduce }) {
  return (
    <div className="ob-sports" role="radiogroup" aria-label="Sport">
      {sports.map((s, i) => {
        const Ball = SPORT_BALL[s.id] ?? BallFootball
        const on = pick === s.id
        return (
          <motion.button key={s.id} type="button" role="radio" aria-checked={on} className={`ob-sport ob-sport--${s.id}${on ? ' is-on' : ''}`}
            onClick={() => { if (!on) { setPick(s.id); sfx('swap'); haptic('light') } }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 90 }} animate={{ opacity: 1, x: 0 }}
            transition={{ delay: reduce ? 0 : 0.12 + i * 0.09, duration: reduce ? 0.3 : 0.5, ease: [0.2, 0.9, 0.25, 1] }}>
            <span className="ob-sport-ball"><Ball size={34} /></span>
            <span className="ob-sport-txt"><b>{s.label}</b><small>{SPORT_LINE[s.id] ?? ''}</small></span>
            <span className="ob-sport-fan" aria-hidden="true">
              {(SPORT_STARS[s.id] ?? []).map((k, j) => (
                <motion.img key={k} src={art(k)} alt="" draggable={false} initial={false}
                  animate={on && !reduce ? { y: [14, 0], scale: [0.9, 1] } : { y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 18, delay: j * 0.05 }} />
              ))}
            </span>
          </motion.button>
        )
      })}
    </div>
  )
}

// ── the finish: a wipe in the sport's colour, the player's name ON THE CLOCK, then the build ─────────────────────
function Finish({ name, sport, reduce }) {
  const Ball = SPORT_BALL[sport] ?? BallFootball
  return (
    <motion.div className="ob-finish" aria-hidden="true"
      initial={reduce ? { opacity: 0 } : { y: '112%' }} animate={reduce ? { opacity: 1 } : { y: '0%' }}
      transition={{ duration: reduce ? 0.2 : 0.46, ease: [0.7, 0, 0.2, 1] }}>
      <div className="ob-finish-in">
        <motion.span className="ob-finish-ball" initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4, rotate: -40 }} animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 320, damping: 16, delay: 0.34 }}><Ball size={46} /></motion.span>
        <span className="ob-finish-mask">
          <motion.b className="ob-finish-name" initial={reduce ? { opacity: 0 } : { y: '105%' }} animate={reduce ? { opacity: 1 } : { y: '0%' }} transition={{ duration: 0.5, delay: reduce ? 0 : 0.3, ease: EASE_OUT }}>YOU'RE</motion.b>
        </span>
        <span className="ob-finish-mask">
          <motion.b className="ob-finish-line" initial={reduce ? { opacity: 0 } : { y: '105%' }} animate={reduce ? { opacity: 1 } : { y: '0%' }} transition={{ duration: 0.5, delay: reduce ? 0 : 0.38, ease: EASE_OUT }}>{FINISH_LINE[sport] ?? FINISH_LINE.nfl}</motion.b>
        </span>
      </div>
    </motion.div>
  )
}

// ── The screen ───────────────────────────────────────────────────────────────────────────────────────────────────
function Onboarding({ onStart, onClose }) {
  const reduce = useReducedMotionApp()
  const sports = useMemo(() => SPORTS.filter(s => !s.soon && SPORT_BALL[s.id]), [])
  const soccer = sports.some(s => s.id === 'soccer')
  const stars = useMemo(() => STARS.map(p => (p.soccer && !soccer ? STAR_NO_SOCCER : p)), [soccer])
  const sportsLine = sports.map(s => s.label).join(' · ')
  const [i, setI] = useState(readStep)
  const [dir, setDir] = useState(1)
  const [ready, setReady] = useState(false)       // the loading screen is gone: the beat can play
  const [leaving, setLeaving] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [asking, setAsking] = useState(false)     // "Skip the tutorial?" is up
  const [name, setName] = useState('Guest')       // the player's username, or Guest
  const [pick, setPick] = useState(() => { const s = currentSport(); return sports.some(x => x.id === s) ? s : 'nfl' })
  const beat = BEATS[i]
  const last = i === BEATS.length - 1
  const dragX = useMotionValue(0)
  const bgX = useTransform(dragX, v => v * 0.25)
  const fgX = useTransform(dragX, v => v * 0.6)

  // the loading screen (index.html) first: the open (or the beat a closed app comes back to) plays once it has gone
  useEffect(() => {
    let n = 0
    const t = setInterval(() => {
      const l = document.getElementById('bap-loader')
      if (!l || l.classList.contains('is-out') || ++n > 100) { clearInterval(t); setTimeout(() => setReady(true), l ? 200 : 0) }
    }, 80)
    return () => clearInterval(t)
  }, [])
  // its few pictures, ahead of the beats that use them
  useEffect(() => {
    for (const src of [FIGURE, SUITED, TROPHY]) { const im = new Image(); im.src = src }
  }, [])
  // who's playing (a signed-in player's username; Guest otherwise)
  useEffect(() => {
    let live = true
    supabase?.auth?.getSession?.()?.then(({ data }) => { const n = getUsername(data?.session?.user); if (live && n) setName(n) }).catch(() => {})
    return () => { live = false }
  }, [])
  // the step it's on (a closed app comes back to it), and the count
  useEffect(() => {
    saveStep(i)
    track('onboarding_step', { app: pick, meta: { step: i + 1, id: beat.id } })
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

  // (one beat at a time: a double tap on NEXT doesn't skip a beat or catch the change half way)
  const turning = useRef(0)
  const go = d => {
    const n = Math.max(0, Math.min(BEATS.length - 1, i + d))
    if (n === i || leaving || performance.now() < turning.current) return
    turning.current = performance.now() + (reduce ? 240 : 420)
    sfx(d > 0 ? 'flip' : 'back'); haptic('light')
    setDir(d); setI(n)
  }

  const leave = (then, ms) => {
    if (leaving) return
    setLeaving(true)
    markOnboarded()
    then?.()
    setTimeout(onClose, ms ?? (reduce ? 200 : 420))
  }
  const skip = () => {
    setAsking(false)
    track('onboarding_skip', { app: pick, meta: { step: i + 1, id: beat.id } })
    leave()
  }
  const askSkip = () => { if (!leaving) setAsking(true) }
  const start = () => {
    if (leaving || finishing) return
    track('onboarding_done', { app: pick, meta: { sport: pick } })
    haptic('heavy'); sfx('swap')
    setFinishing(true)
    // the wipe covers the screen, then the sport switches and the guided game starts underneath it; then it lifts
    setTimeout(() => { sfx('stamp'); haptic('medium') }, reduce ? 0 : 420)
    setTimeout(() => leave(() => {
      const switching = pick !== currentSport()
      if (switching) switchSport(pick)
      onStart?.(switching)
    }, reduce ? 260 : 560), reduce ? 250 : 1250)
  }
  const next = () => (last ? start() : go(1))

  // keys (a keyboard on a tablet; the dev server)
  useEffect(() => {
    const onKey = e => {
      if (asking || finishing) return
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); next() }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
      else if (e.key === 'Escape') { e.preventDefault(); askSkip() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  // Back (Android's back gesture and key, a browser's back): a beat back, or on the first beat the skip question;
  // with the question up, Back puts it away
  const back = useRef(null)
  back.current = () => {
    if (leaving || finishing) return
    if (asking) setAsking(false)
    else if (i > 0) go(-1)
    else setAsking(true)
  }
  useEffect(() => {
    window.history.pushState({ onboarding: true }, '', window.location.href)
    const onPop = () => { window.history.pushState({ onboarding: true }, '', window.location.href); back.current?.() }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // swipes: the beat follows the finger a little (the background less: depth), then goes or springs back
  const drag = useRef(null)
  const onDown = e => { if (finishing) return; drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), on: false, id: e.pointerId } }
  const onMove = e => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (!d.on) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return
      d.on = true
    }
    // (rubber-banded at the ends)
    const edge = (dx > 0 && i === 0) || (dx < 0 && last)
    dragX.set(edge ? dx * 0.25 : dx)
  }
  const onUp = e => {
    const d = drag.current
    drag.current = null
    if (!d || !d.on) return
    const dx = e.clientX - d.x, v = dx / Math.max(1, performance.now() - d.t)
    const passed = Math.abs(dx) > 70 || Math.abs(v) > 0.5
    if (passed && dx < 0 && !last) go(1)
    else if (passed && dx > 0 && i > 0) go(-1)
    animate(dragX, 0, { type: 'spring', stiffness: 420, damping: 40 })
    // a drag isn't a tap on what it started on
    const stop = ev => { ev.stopPropagation(); ev.preventDefault() }
    window.addEventListener('click', stop, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 350)
  }

  const first = useRef(true)
  useEffect(() => { first.current = false }, [])
  const enter = reduce || first.current ? { opacity: 0 } : { opacity: 0, x: dir * 70 }
  const exit = reduce ? { opacity: 0 } : { opacity: 0, x: dir * -50 }
  const stageFor = () => {
    if (beat.id === 'open') return <ColdOpen ready={ready} reduce={reduce} stars={stars} />
    if (beat.id === 'spin') return <SpinBeat active={ready} reduce={reduce} />
    if (beat.id === 'draft') return <DraftBeat active={ready} reduce={reduce} name={name} />
    if (beat.id === 'play') return <PlayBeat active={ready} reduce={reduce} />
    return <SportBeat sports={sports} pick={pick} setPick={setPick} reduce={reduce} />
  }
  // (the copy waits for the loading screen too: a closed app coming back mid-way lands on a beat that plays)
  const copyDelay = !ready ? 99 : beat.id === 'open' ? 1.05 : 0.12

  return (
    <motion.div className={`ob ob--${last ? pick : 'nfl'}`} role="dialog" aria-modal="true" aria-label="Welcome to Build-A-Player"
      initial={{ opacity: 1 }} animate={{ opacity: leaving ? 0 : 1 }} transition={{ duration: reduce ? 0.18 : 0.4, ease: 'easeOut' }}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      {/* the depth: the beat's word in outline, behind everything, moving less than the beat does */}
      <motion.div className="ob-bg" aria-hidden="true" style={{ x: bgX }}>
        <AnimatePresence initial={false} custom={dir}>
          <motion.span key={beat.bg} className="ob-bg-word"
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 60 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -40 }}
            transition={{ duration: reduce ? 0.3 : 0.9, ease: EASE_OUT }}>{beat.bg}</motion.span>
        </AnimatePresence>
      </motion.div>

      <header className="ob-top">
        <div className="ob-progress" role="progressbar" aria-valuemin={1} aria-valuemax={BEATS.length} aria-valuenow={i + 1} aria-label={`Step ${i + 1} of ${BEATS.length}`}>
          {BEATS.map((b, k) => <i key={b.id} className={k < i ? 'is-done' : k === i ? 'is-on' : ''} />)}
        </div>
        <span className="ob-count">{String(i + 1).padStart(2, '0')}<small>/{String(BEATS.length).padStart(2, '0')}</small></span>
        <button type="button" className="ob-skip" onClick={askSkip}>SKIP</button>
      </header>

      <motion.main className="ob-main" style={{ x: fgX }}>
        <AnimatePresence mode="wait" custom={dir}>
          <motion.section key={beat.id} className={`ob-beat ob-beat--${beat.id}`} initial={enter} animate={{ opacity: 1, x: 0 }} exit={exit}
            transition={{ duration: reduce ? 0.2 : 0.3, ease: EASE_OUT }}>
            <div className="ob-stage">{stageFor()}</div>
            <Copy key={ready ? 'r' : 'w'} beat={beat} eyebrow={beat.id === 'open' ? sportsLine : null} delay={copyDelay} reduce={reduce} />
          </motion.section>
        </AnimatePresence>
      </motion.main>

      <footer className="ob-foot">
        <motion.button type="button" className={`ob-next${last ? ' is-start' : ''}`} onClick={next}
          initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={ready ? { opacity: 1, y: 0 } : undefined} transition={{ duration: 0.45, delay: i === 0 && !reduce ? 1.5 : 0, ease: EASE_OUT }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={last ? 'start' : i === 0 ? 'first' : 'next'} initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : -8 }} transition={{ duration: 0.18 }}>
              {last ? 'START YOUR FIRST BUILD' : i === 0 ? 'GET STARTED' : 'NEXT'}
            </motion.span>
          </AnimatePresence>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </motion.button>
      </footer>

      {finishing && <Finish name={name} sport={pick} reduce={reduce} />}

      <QuitConfirm open={asking} title="Skip the tutorial?"
        body={<>It's always in <b>Settings → Replay the tutorial</b>.</>}
        stay="KEEP GOING" leave="SKIP" onStay={() => setAsking(false)} onLeave={skip} />
    </motion.div>
  )
}

export default function OnboardingRoot(props) {
  return <AppMotion><Onboarding {...props} /></AppMotion>
}
