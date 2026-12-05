import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useProgress, tierFor, nextTier, tierIndex, ONLINE_TIERS } from '../../lib/progress'
import { getUsername } from '../../lib/discord'
import { sfx, haptic } from '../../lib/juice'
import { easeOut } from '../../lib/useCountUp'
import { EASE_OUT, useReducedMotionApp } from '../../lib/motion'
import { NameTag } from './NameTag'
import './rating-change.css'

// RatingChange: the post-game online rating screen (Trait Auction, Blacktop; any mode that moves the rating can
// call it). The old rating counts to the new one, the bar slides through the tier, the +/− lands, and crossing a
// tier line stops on it: the badge turns over to the new tier (PROMOTED / DOWN TO ...). Tap to skip to the end,
// CONTINUE (or Esc, or the backdrop once it's done) to close.
//
//   <RatingChange from={812} to={824} label="TRAIT AUCTION" onClose={fn} />   the screen itself
//   <RatingChangeAfter mode="compete" label="TRAIT AUCTION" />              drop it on a result screen: it reads the
//        change this game just made (lib/progress.js lastOnline, the same amounts the live server books into
//        online_ratings, the table the Ranks board reads; syncRating brings the booked number in after) and shows
//        it once. A guest gets a sign-in line instead (a guest has no online rating on the board; nudge={false}: nothing).
//   <TierBadge rating={r} />  the small tier chip for headers (the same chip the lobbies and the board's tiers use)

const slug = name => name.toLowerCase().replace('-', '')
const tierColor = { rookie: '#9aa7a0', starter: '#86ECBA', pro: '#60a5fa', allstar: '#a78bfa', mvp: '#fb923c', legend: '#f5dc8a' }

// the rank badge: a shield in the tier's colour with one chevron a rung (Rookie one, Legend six)
export function TierEmblem({ rating, size = 76 }) {
  const i = Math.max(0, tierIndex(rating))
  const n = i + 1
  const top = 22, room = 46, step = Math.min(10, room / n)
  return (
    <svg className="rc-emblem" width={size} height={size * 1.12} viewBox="0 0 100 112" aria-hidden="true">
      <path d="M50 4 L92 18 V58 C92 82 74 99 50 108 C26 99 8 82 8 58 V18 Z" fill="var(--rc-ink)" stroke="var(--tc)" strokeWidth="6" strokeLinejoin="round" />
      <path d="M50 15 L82 26 V58 C82 77 68 90 50 97 C32 90 18 77 18 58 V26 Z" fill="none" stroke="var(--tc)" strokeOpacity=".35" strokeWidth="2" />
      {Array.from({ length: n }, (_, k) => {
        const y = top + (room - step * n) / 2 + k * step + step * 0.15
        return <path key={k} d={`M30 ${y} L50 ${y + step * 0.55} L70 ${y}`} fill="none" stroke="var(--tc)" strokeWidth={Math.max(3.5, step * 0.42)} strokeLinecap="square" strokeLinejoin="miter" />
      })}
    </svg>
  )
}

export function TierBadge({ rating, className = '' }) {
  const [, name] = tierFor(rating)
  return <span className={`ol-tier ol-tier--${slug(name)} ol-tier--sm${className ? ` ${className}` : ''}`} title={`${name} · ${rating} online rating`}>{name.toUpperCase()}</span>
}

// where the bar sits inside a tier (0..1); the top tier is always full
const into = r => {
  const [floor] = tierFor(r), next = nextTier(r)
  return next ? Math.max(0, Math.min(1, (r - floor) / (next[0] - floor))) : 1
}

export default function RatingChange({ from, to, label = 'ONLINE', onClose }) {
  const p = useProgress()
  const reduced = useReducedMotionApp()
  const name = getUsername(p.user) || 'Guest'
  const delta = to - from
  const up = delta >= 0
  const crossed = tierIndex(to) !== tierIndex(from)
  const promoted = tierIndex(to) > tierIndex(from)
  // the tier line it crosses (a promotion stops on the new tier's floor, a drop just under the old one's)
  const line = crossed ? (promoted ? tierFor(to)[0] : tierFor(from)[0]) : null
  const [shown, setShown] = useState(reduced ? to : from)
  const [tierR, setTierR] = useState(reduced ? to : from)   // the rating the badge shows (turns over at the line)
  const [stage, setStage] = useState(reduced ? 'done' : 'in')   // in → count → (cross) → done
  const [turned, setTurned] = useState(reduced && crossed)
  const raf = useRef(0), timers = useRef([])
  const lastTick = useRef(0)
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))

  const finish = () => {
    cancelAnimationFrame(raf.current); timers.current.forEach(clearTimeout); timers.current = []
    setShown(to); setTierR(to); setTurned(crossed); setStage('done')
  }
  const count = (a, b, ms, then) => {
    let t0
    const step = now => {
      t0 ??= now
      const t = Math.min(1, (now - t0) / ms)
      const v = Math.round(a + (b - a) * easeOut(t))
      setShown(v)
      if (v !== a && now - lastTick.current > 70) { lastTick.current = now; sfx('tick') }
      if (t < 1) raf.current = requestAnimationFrame(step)
      else then?.()
    }
    raf.current = requestAnimationFrame(step)
  }

  useEffect(() => {
    if (reduced) { sfx(promoted ? 'levelup' : 'lock'); haptic(promoted ? 'success' : 'light'); return }
    sfx('pop')
    later(() => { sfx('slot'); haptic('light'); setStage('count') }, 380)
    later(() => {
      const end = () => {
        setStage('done')
        later(() => { sfx(up ? 'lock' : 'back'); haptic(up ? 'medium' : 'light') }, 0)
      }
      if (!crossed) { count(from, to, 900, end); return }
      // to the line, the turn, then the rest in the new tier
      const edge = promoted ? line : line - 1
      count(from, edge, 800, () => {
        setStage('cross')
        later(() => {
          setTierR(to); setTurned(true)
          if (promoted) { sfx('levelup'); haptic('success') } else { sfx('deny'); haptic('heavy') }
        }, 260)
        later(() => count(edge, to, 520, end), 1050)
      })
    }, 640)
    return () => { cancelAnimationFrame(raf.current); timers.current.forEach(clearTimeout) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const k = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); stage === 'done' ? onClose?.() : finish() } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }) // (re-binds each render: it reads the stage)

  const [, tierName] = tierFor(tierR)
  const tc = tierColor[slug(tierName)]
  // the next rung up from the tier the badge shows (at the line: 0 to it, then the badge turns)
  const next = ONLINE_TIERS[tierIndex(tierR) + 1] ?? null
  // the bar: inside the badge's tier (at the line it's full going up, empty going down)
  const fill = stage === 'cross' && !turned ? (promoted ? 1 : 0) : tierIndex(shown) === tierIndex(tierR) ? into(shown) : (promoted ? 1 : 0)
  const tap = () => { if (stage !== 'done') finish() }

  return createPortal(
    <motion.div className="rc-veil" role="dialog" aria-modal="true" aria-label={`Online rating ${from} to ${to}`}
      initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.18 } }} exit={{ opacity: 0, transition: { duration: 0.2 } }}
      onClick={() => (stage === 'done' ? onClose?.() : finish())}>
      <motion.div className={`rc-card${up ? ' is-up' : ' is-down'}${crossed && turned ? (promoted ? ' is-promo' : ' is-demo') : ''}`} style={{ '--tc': tc }}
        initial={reduced ? false : { y: 26, scale: 0.97, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1, transition: { duration: 0.34, ease: EASE_OUT } }}
        exit={{ y: 16, opacity: 0, transition: { duration: 0.18 } }}
        onClick={e => { e.stopPropagation(); tap() }}>
        <div className="rc-head">
          <span className="rc-eyebrow">ONLINE RATING · {label}</span>
          <span className="rc-who"><NameTag self name={name} link={false} /></span>
        </div>

        <div className="rc-rank">
          <div className={`rc-badge${stage === 'cross' && !turned ? ' is-strain' : ''}`}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={tierName} className="rc-badge-in"
                initial={{ rotateY: 90, scale: 1.15, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1, transition: { duration: 0.42, ease: EASE_OUT } }}
                exit={{ rotateY: -90, opacity: 0, transition: { duration: 0.2 } }}>
                <TierEmblem rating={tierR} />
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="rc-tier">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.b key={tierName} className="rc-tier-name"
                initial={{ y: '60%', opacity: 0 }} animate={{ y: 0, opacity: 1, transition: { duration: 0.3, ease: EASE_OUT } }} exit={{ y: '-60%', opacity: 0, transition: { duration: 0.16 } }}>
                {tierName.toUpperCase()}
              </motion.b>
            </AnimatePresence>
            <span className="rc-num">
              <b className="rc-rating">{shown.toLocaleString()}</b>
              <AnimatePresence>
                {stage !== 'in' && (
                  <motion.span className={`rc-delta ${up ? 'is-up' : 'is-down'}`}
                    initial={reduced ? false : { scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1, transition: { duration: 0.24, ease: EASE_OUT } }}>
                    {up ? '+' : '−'}{Math.abs(delta)}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </div>
        </div>

        <AnimatePresence>
          {crossed && turned && (
            <motion.div className={`rc-band ${promoted ? 'is-promo' : 'is-demo'}`}
              initial={reduced ? false : { scaleX: 0 }} animate={{ scaleX: 1, transition: { duration: 0.3, ease: EASE_OUT } }}>
              <span>{promoted ? `PROMOTED · ${tierName.toUpperCase()}` : `DOWN TO ${tierName.toUpperCase()}`}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="rc-meter">
          <div className="rc-bar"><span style={{ transform: `scaleX(${Math.max(0.02, fill)})` }} /></div>
          <div className="rc-meter-foot">
            <span>{from.toLocaleString()} → {to.toLocaleString()}</span>
            <span>{next ? <><b>{Math.max(0, next[0] - shown)}</b> TO {next[1].toUpperCase()}</> : 'TOP OF THE LADDER'}</span>
          </div>
        </div>

        <div className="rc-ladder" aria-hidden="true">
          {ONLINE_TIERS.map(([f, n]) => <i key={n} className={`${tierFor(tierR)[1] === n ? 'is-on' : ''}${tierR >= f ? ' is-done' : ''}`} style={{ '--rc': tierColor[slug(n)] }} />)}
        </div>

        <button className="ag-btn rc-go" onClick={e => { e.stopPropagation(); stage === 'done' ? onClose?.() : finish() }}>
          {stage === 'done' ? 'CONTINUE' : 'SKIP'}
        </button>
      </motion.div>
    </motion.div>,
    document.body,
  )
}

// One per game: the change lastOnline holds, if it came in after this screen opened
const seen = new Set()
export function RatingChangeAfter({ mode, label, delay = 1300, nudge = true, since = null }) {
  const p = useProgress()
  // (since: when the result screen opened, for one that mounts this later, after its own reveal)
  const opened = useRef(since ?? Date.now())
  const lo = p.lastOnline
  const fresh = !!lo && lo.mode === mode && lo.at >= opened.current - 4000 && !!lo.delta
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!fresh || !p.signedIn || seen.has(lo.at)) return
    const t = setTimeout(() => { seen.add(lo.at); setOpen(true) }, delay)
    return () => clearTimeout(t)
  }, [fresh, lo?.at, p.signedIn]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!fresh) return null
  if (!p.signedIn) return nudge ? <RatingNudge /> : null
  return (
    <AnimatePresence>
      {open && <RatingChange key={lo.at} from={lo.rating - lo.delta} to={lo.rating} label={label} onClose={() => { sfx('tap'); setOpen(false) }} />}
    </AnimatePresence>
  )
}

// a guest: no online rating on the board until he signs in
export function RatingNudge() {
  return (
    <div className="rc-nudge">
      <span><b>ONLINE RATING</b><small>Sign in to get rated and on the Ranks board.</small></span>
      <button className="ag-btn ag-btn--ghost" onClick={() => { sfx('tap'); window.dispatchEvent(new CustomEvent('bap:auth')) }}>SIGN IN</button>
    </div>
  )
}
