import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AppMotion, EASE_OUT, useReducedMotionApp } from '../../../lib/motion'
import { haptic } from '../../../lib/juice'
import { track } from '../../../lib/track'
import { playerArt } from '../../../lib/appArt'
import { currentSport } from '../../../lib/sportSwitch'
import { supabase } from '../../../lib/supabase'
import { getUsername } from '../../../lib/discord'
import { SPORTS } from '../AppHome'
import { markOnboarded } from './gate'
import './onboarding.css'

// The app's first-launch intro (owner 11-30, remade 12-18: "remake the app intro with the new stuff, we need a similar
// animation maybe shorter, then continue with the goat intro from the website just tweaked for the app"; gate.jsx
// decides who sees it). One reel that plays by itself in about five seconds, in the UI2 look (the slant, Anton, the
// cobalt, the icon's blue hexagons and the gold goat-head trophy), then hands over to the goat: his welcome and the tour
// of Home (Tutorial.jsx GoatTour, the website's goat intro), which ends in the guided first build. Four shots, the same
// story the old five tapped beats told:
//   1. REAL STARS.     a hand of real stars dealt in (each as the app draws a player: his jersey)
//   2. SPIN.           one reel spins and lands on a quarterback; his name goes up on a lower third
//   3. TAKE A TRAIT.   three of the icon's hexagons slam onto the build as its traits (arm, legs, vision) and the OVR
//                      plate counts up
//   4. WIN IT ALL.     the gold goat head drops, the record, CHAMPIONS
// Then a cobalt slab wipes across, the goat's tour opens under it and the reel lifts away.
// A tap anywhere (or SKIP, Back, Escape) goes straight to the goat. Motion: transforms, opacity and clip only, every
// piece a one-shot that settles (no loops). Reduce Motion: the shots cut in place, numbers show where they land, no wipe.

const TROPHY = '/brand/goat/goat-trophy-420.webp?v=3'
const HEX = {
  arm: { src: '/brand/goat/hex-arm-blue.svg', w: 299, h: 308 },
  bolt: { src: '/brand/goat/hex-bolt-blue.svg', w: 184, h: 223 },
  brain: { src: '/brand/goat/hex-brain-blue.svg', w: 299, h: 309 },
}

// the hand (game headshot keys; the app draws each as his jersey: lib/appArt.js), the middle one in front
const STARS = [
  { key: 'nba/3975', n: 'CURRY' },
  { key: 'espn_4262921', n: 'JEFFERSON' },
  { key: '4046', n: 'MAHOMES' },
  { key: 'nba/3945274', n: 'DONCIC' },
  { key: 'soccer/fmr-737066', n: 'HAALAND', soccer: 1 },
]
const STAR_NO_SOCCER = { key: 'nba/4594268', n: 'EDWARDS' }
// the reel: quarterbacks going by, landing on the last but one
const REEL = ['9228', '11560', '3294', '3163', '6804', '9758', '7523', '6797', '4046', '421']
const LAND = REEL.indexOf('4046')
const ITEM = 132   // one reel stop, px
// the traits: the icon's three hexagons, each a real QB trait with the star it came from
const TRAITS = [
  { hex: 'arm', slot: 'ARM', who: 'MAHOMES', g: 'A+' },
  { hex: 'bolt', slot: 'LEGS', who: 'L. JACKSON', g: 'A+' },
  { hex: 'brain', slot: 'VISION', who: 'BURROW', g: 'A' },
]
const OVR = 96
const SHOTS = [
  { id: 'stars', words: [['REAL'], ['STARS.']] },
  { id: 'spin', words: [['SPIN.']] },
  { id: 'build', words: [['TAKE'], ['A TRAIT.']] },
  { id: 'win', words: [['WIN'], ['IT ALL.']] },
]
// when each shot comes on (ms), the wipe, the hand-over to the goat
// (owner 12-18 on the TestFlight build: the 5.6 s reel was far too fast; about twice as long, every beat slowed with it)
const AT = { stars: 0, spin: 2300, build: 4900, win: 7500, wipe: 9600, goat: 10000 }
const AT_CALM = { stars: 0, spin: 1600, build: 3200, win: 4800, wipe: 6200, goat: 6200 }

const art = key => { try { return playerArt(key, key.split('/')[0], 'bare') } catch { return '' } }

// a number counting up once (the build's OVR, from where nine slots put it to where these traits take it)
function useCount(from, to, run, ms, reduce) {
  const [v, setV] = useState(reduce ? to : from)
  useEffect(() => {
    if (!run) return
    if (reduce) { setV(to); return }
    let raf, t0
    const step = now => {
      t0 ??= now
      const t = Math.min(1, (now - t0) / ms)
      setV(Math.round(from + (to - from) * (1 - Math.pow(2, -10 * t))))
      if (t < 1) raf = requestAnimationFrame(step); else setV(to)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [run, from, to, ms, reduce])
  return v
}

// the shot's words, each rising out of its own mask, on the slant
function Words({ lines, reduce }) {
  let n = 0
  return (
    <h1 className="ob2-h1">
      {lines.map((ln, li) => (
        <span key={li} className={`ob2-line${li === lines.length - 1 ? ' is-accent' : ''}`}>
          {ln.map(w => {
            const i = n++
            return (
              <span key={w} className="ob2-w">
                <motion.span className="ob2-w-in" initial={reduce ? { opacity: 0 } : { y: '108%' }} animate={reduce ? { opacity: 1 } : { y: '0%' }}
                  transition={{ duration: reduce ? 0.2 : 0.55, delay: reduce ? 0 : 0.08 + i * 0.14, ease: EASE_OUT }}>{w}</motion.span>
              </span>
            )
          })}
        </span>
      ))}
    </h1>
  )
}

// 1. the hand
function Stars({ stars, reduce }) {
  return (
    <div className="ob2-hand" aria-hidden="true">
      {stars.map((p, k) => {
        const mid = (stars.length - 1) / 2, off = k - mid, d = Math.round(Math.abs(off))
        const at = 0.15 + (2 - d) * 0.14
        return (
          <motion.span key={p.key} className={`ob2-card ob2-card--d${Math.min(2, d)}`} style={{ zIndex: 5 - d }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 180, x: -off * 30, rotate: 0 }}
            animate={{ opacity: 1, y: d * d * 8, x: 0, rotate: off * 7 }}
            transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 300, damping: 22, mass: 0.8, delay: at, opacity: { duration: 0.15, delay: at } }}>
            <img src={art(p.key)} alt="" draggable={false} />
            <b>{p.n}</b>
          </motion.span>
        )
      })}
    </div>
  )
}

// 2. the reel
function Spin({ reduce }) {
  const win = 236
  const off = (win - ITEM) / 2, end = off - LAND * ITEM
  const [landed, setLanded] = useState(reduce)
  return (
    <div className="ob2-spin">
      <div className={`ob2-reel${landed ? ' is-landed' : ''}`} style={{ height: win }}>
        <motion.div className="ob2-strip" initial={{ y: reduce ? end : off }} animate={{ y: reduce ? end : [off, end - 16, end] }}
          transition={reduce ? { duration: 0 } : { duration: 1.7, times: [0, 0.88, 1], ease: [[0.3, 0.05, 0.25, 1], [0.4, 0, 0.6, 1]], delay: 0.05 }}
          onAnimationComplete={() => { if (!reduce) { setLanded(true); haptic('heavy') } }}>
          {REEL.map((k, i) => (
            <div key={i} className="ob2-stop" style={{ height: ITEM }}><img src={art(k)} alt="" draggable={false} /></div>
          ))}
        </motion.div>
        <i className="ob2-pay" aria-hidden="true" />
      </div>
      {/* his name on a lower third, as a broadcast puts it up */}
      <div className="ob2-third" aria-live="polite">
        {landed && (
          <>
            <motion.span className="ob2-third-name" initial={reduce ? { opacity: 0 } : { clipPath: 'inset(0 100% 0 0)' }} animate={reduce ? { opacity: 1 } : { clipPath: 'inset(0 0% 0 0)' }}
              transition={{ duration: 0.45, ease: [0.65, 0, 0.35, 1] }}><b>PATRICK MAHOMES</b></motion.span>
            <motion.span className="ob2-third-tag" initial={reduce ? { opacity: 0 } : { x: -18, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.4, delay: reduce ? 0 : 0.25, ease: EASE_OUT }}><b>KANSAS CITY · QB · #15</b></motion.span>
          </>
        )}
      </div>
    </div>
  )
}

// 3. the traits and the OVR
function Build({ reduce, name }) {
  const [full, setFull] = useState(reduce)
  useEffect(() => {
    if (reduce) return
    const ts = TRAITS.map((_, i) => setTimeout(() => { haptic('medium') }, 300 + i * 320))
    ts.push(setTimeout(() => setFull(true), 1250))
    ts.push(setTimeout(() => { haptic('success') }, 2150))
    return () => ts.forEach(clearTimeout)
  }, [reduce])
  const ovr = useCount(72, OVR, full, 1000, reduce)
  return (
    <div className="ob2-build">
      <div className="ob2-traits">
        {TRAITS.map((t, i) => {
          const h = HEX[t.hex]
          return (
            <motion.div key={t.slot} className="ob2-trait"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 90, scale: 1.25 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 520, damping: 26, mass: 0.7, delay: 0.15 + i * 0.32, opacity: { duration: 0.15, delay: 0.15 + i * 0.32 } }}>
              <span className="ob2-hex"><img src={h.src} alt="" draggable={false} style={{ height: 70, width: Math.round(70 * h.w / h.h) }} /></span>
              <span className="ob2-trait-plate">
                <span className="ob2-trait-slot">{t.slot}</span>
                <span className="ob2-trait-who">{t.who}</span>
                <span className="ob2-trait-g">{t.g}</span>
              </span>
            </motion.div>
          )
        })}
      </div>
      <motion.div className={`ob2-ovr${full ? ' is-full' : ''}`} initial={reduce ? { opacity: 0 } : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduce ? 0.2 : 0.4, delay: reduce ? 0 : 1.0, ease: EASE_OUT }}>
        <span className="ob2-ovr-num"><b>{full ? ovr : '--'}</b><small>OVR</small></span>
        <span className="ob2-ovr-who">{name.toUpperCase()} · QB</span>
      </motion.div>
    </div>
  )
}

// 4. the title
function Win({ reduce }) {
  useEffect(() => {
    if (reduce) return
    const t = setTimeout(() => { haptic('success') }, 450)
    return () => clearTimeout(t)
  }, [reduce])
  return (
    <div className="ob2-win">
      <motion.img src={TROPHY} alt="" draggable={false} className="ob2-trophy"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: -120, scale: 1.3, rotate: -8 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
        transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 340, damping: 17, mass: 0.9, delay: 0.15, opacity: { duration: 0.2, delay: 0.15 } }} />
      <motion.div className="ob2-record" initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: reduce ? 0 : 0.7, ease: EASE_OUT }}>
        <span className="ob2-record-wl"><b>14-3</b></span>
        <span className="ob2-champ"><b>CHAMPIONS</b></span>
      </motion.div>
    </div>
  )
}

function Onboarding({ onStart, onClose }) {
  const reduce = useReducedMotionApp()
  const soccer = useMemo(() => SPORTS.some(s => s.id === 'soccer' && !s.soon), [])
  const stars = useMemo(() => STARS.map(p => (p.soccer && !soccer ? STAR_NO_SOCCER : p)), [soccer])
  const [ready, setReady] = useState(false)     // the launch screen (index.html) is gone: the reel can play
  const [shot, setShot] = useState(0)
  const [wipe, setWipe] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [name, setName] = useState('Guest')     // the player's username, or Guest
  const handed = useRef(false)
  // the loading screen first: the reel plays once it has gone
  useEffect(() => {
    let n = 0
    const t = setInterval(() => {
      const l = document.getElementById('bap-loader')
      if (!l || l.classList.contains('is-out') || ++n > 100) { clearInterval(t); setTimeout(() => setReady(true), l ? 150 : 0) }
    }, 80)
    return () => clearInterval(t)
  }, [])
  // the pictures, ahead of their shots
  useEffect(() => {
    for (const src of [TROPHY, ...Object.values(HEX).map(h => h.src), ...REEL.map(art)]) { if (src) { const im = new Image(); im.src = src } }
  }, [])
  useEffect(() => {
    let live = true
    supabase?.auth?.getSession?.()?.then(({ data }) => { const n = getUsername(data?.session?.user); if (live && n) setName(n) }).catch(() => {})
    return () => { live = false }
  }, [])
  // to the goat: his tour opens under the reel (the wipe covers the change), then the reel lifts away
  const toGoat = (skipped = false) => {
    if (handed.current) return
    handed.current = true
    track(skipped ? 'onboarding_skip' : 'onboarding_done', { app: currentSport(), meta: { shot: shot + 1 } })
    markOnboarded()
    onStart?.()
    setLeaving(true)
    setTimeout(onClose, reduce ? 200 : 380)
  }
  // the timeline
  useEffect(() => {
    if (!ready) return
    const at = reduce ? AT_CALM : AT
    const ts = [
      setTimeout(() => setShot(1), at.spin),
      setTimeout(() => setShot(2), at.build),
      setTimeout(() => setShot(3), at.win),
      setTimeout(() => { if (!reduce) { setWipe(true) } }, at.wipe),
      setTimeout(() => toGoat(false), at.goat),
    ]
    return () => ts.forEach(clearTimeout)
  }, [ready, reduce]) // eslint-disable-line react-hooks/exhaustive-deps
  // a tap, SKIP, Back or Escape: straight to the goat (the wipe first, quickly)
  const skip = () => {
    if (handed.current || wipe) return
    haptic('light')
    if (reduce) { toGoat(true); return }
    setWipe(true)
    setTimeout(() => toGoat(true), 300)
  }
  const skipRef = useRef(skip); skipRef.current = skip
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); skipRef.current() } }
    window.history.pushState({ onboarding: true }, '', window.location.href)
    const onPop = () => { window.history.pushState({ onboarding: true }, '', window.location.href); skipRef.current() }
    window.addEventListener('keydown', onKey); window.addEventListener('popstate', onPop)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onPop) }
  }, [])
  const s = SHOTS[shot]
  const stage = () => {
    if (s.id === 'stars') return <Stars stars={stars} reduce={reduce} />
    if (s.id === 'spin') return <Spin reduce={reduce} />
    if (s.id === 'build') return <Build reduce={reduce} name={name} />
    return <Win reduce={reduce} />
  }
  return (
    <motion.div className="ob2" role="dialog" aria-modal="true" aria-label="Welcome to Build-A-Player" onClick={skip}
      initial={{ opacity: 1 }} animate={{ opacity: leaving ? 0 : 1 }} transition={{ duration: reduce ? 0.18 : 0.34, ease: 'easeOut' }}>
      <i className="ob2-floor" aria-hidden="true" />
      <header className="ob2-top">
        <div className="ob2-progress" aria-hidden="true">
          {SHOTS.map((x, k) => <i key={x.id} className={!ready ? '' : k < shot ? 'is-done' : k === shot ? 'is-on' : ''} style={{ '--ob2-ms': `${((reduce ? AT_CALM : AT)[SHOTS[k + 1]?.id ?? 'wipe'] - (reduce ? AT_CALM : AT)[x.id])}ms` }} />)}
        </div>
        <button type="button" className="ob2-skip" onClick={e => { e.stopPropagation(); skip() }}><b>SKIP</b></button>
      </header>
      {ready && (
        <main className="ob2-main">
          {/* (a hard cut out: the shot going never shows under the one coming in) */}
          <AnimatePresence initial={false}>
            <motion.section key={s.id} className={`ob2-shot ob2-shot--${s.id}`}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, transition: { duration: 0 } }}
              transition={{ duration: reduce ? 0.18 : 0.26, ease: EASE_OUT }}>
              <div className="ob2-stage">{stage()}</div>
              <Words key={s.id} lines={s.words} reduce={reduce} />
            </motion.section>
          </AnimatePresence>
        </main>
      )}
      {/* the hand-over: one cobalt slab across, on the slant */}
      {wipe && !reduce && (
        <motion.i className="ob2-wipe" aria-hidden="true" initial={{ x: '-135%' }} animate={{ x: '0%' }} transition={{ duration: 0.4, ease: [0.7, 0, 0.25, 1] }} />
      )}
    </motion.div>
  )
}

export default function OnboardingRoot(props) {
  return <AppMotion><Onboarding {...props} /></AppMotion>
}
