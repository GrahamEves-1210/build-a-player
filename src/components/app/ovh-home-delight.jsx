import { useEffect, useRef, useState } from 'react'
import { useProgress, claimFreeCoins, msToReset, walletOpen, adsLeft, claimAdCoins, AD_COINS, AD_MAX, COINS, dayKey, missionDef } from '../../lib/progress'
import { TIER_XP, TIERS } from '../../lib/pass'
import { showRewarded, rewardedOn, rewardedReady } from '../../lib/rewardedAd'
import { sfx, haptic, claimFx } from '../../lib/juice'
import OvhSheet from './ovh/Sheet'
import { IconGift, IconCrown, IconPlay, IconCoin, IconCalendar } from './icons'

// Home's reward loops (app overhaul, owner 12-02): the bonus ball that crosses Home now and then (tap it: a short
// video for coins), the Daily drop claimed right from Home, the Builder Pass ring, a NEW tag that goes once a mode
// is opened, and Home's own bottom sheet. Styles: ovh-home.css.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
const reduced = () => document.documentElement.classList.contains('bap-reduce-motion') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const fmtLeft = ms => { const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000); return h ? `${h}H ${m}M` : `${Math.max(1, m)}M` }

// dev server only: ?rewarded-test shows the ball and plays a stand-in "video" (the real one is the app's AdMob unit)
const devTest = () => {
  if (!import.meta.env.DEV) return false
  try {
    if (new URLSearchParams(window.location.search).has('rewarded-test')) sessionStorage.setItem('bap_rw_test', '1')
    return sessionStorage.getItem('bap_rw_test') === '1'
  } catch { return false }
}
const videoReady = () => (rewardedOn() && rewardedReady()) || devTest()
const playVideo = () => (rewardedOn() && rewardedReady() ? showRewarded() : new Promise(r => setTimeout(() => r('rewarded'), 1200)))

// ── NEW tags that go once the mode's been opened ────────────────────────────
const SEEN_KEY = 'bap_modes_seen'
const seenSet = () => { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')) } catch { return new Set() } }
export const modeSeen = id => seenSet().has(id)
export function markSeen(id) {
  const s = seenSet()
  if (s.has(id)) return
  s.add(id)
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...s])) } catch {}
}

// ── Home's bottom sheet: the app's one sheet (ovh/Sheet.jsx) ────────────────
export function HomeSheet({ open, onClose, eyebrow, title, children, className = '' }) {
  return <OvhSheet open={open} onClose={onClose} eyebrow={eyebrow} title={title} className={className}>{children}</OvhSheet>
}

// ── Side buttons on the stage (a game hub's corner icons) ─────────────────────
function Side({ cls = '', label, onClick, pip = null, children, aria }) {
  return (
    <button className={`ovh-side ${cls}`} onClick={onClick} aria-label={aria ?? label}>
      <span className="ovh-side-ico">{children}{pip != null && <i className="ovh-side-pip">{pip}</i>}</span>
      <span className="ovh-side-lbl">{label}</span>
    </button>
  )
}

// The Daily drop (the Shop's free coins, once a day): claimed right here, then the time to the next one
export function DropButton() {
  const p = useProgress()
  const [, tick] = useState(0)
  useEffect(() => {
    if (p.freeReady && p.signedIn) return
    const id = setInterval(() => tick(t => t + 1), 60000)
    return () => clearInterval(id)
  }, [p.freeReady, p.signedIn])
  const ready = p.freeReady
  const n = p.pro ? COINS.freePro : COINS.free
  const tap = e => {
    if (!walletOpen()) { sfx('tap'); signIn(); return }
    if (!ready) { sfx('tap'); nav('shop'); return }
    const el = e.currentTarget.querySelector('.ovh-side-ico')
    const got = claimFreeCoins()
    if (got) { sfx('coins'); haptic('success'); claimFx(el, `+${got}`) }
  }
  return (
    <Side cls={`ovh-side--drop${ready ? ' is-ready' : ''}`} label={ready ? `FREE ${n}` : fmtLeft(msToReset())} onClick={tap}
      aria={ready ? `Daily drop: claim ${n} free coins` : `Daily drop claimed. Next one in ${fmtLeft(msToReset())}`} pip={ready && p.signedIn ? '!' : null}>
      <IconGift size={26} />
    </Side>
  )
}

// The Builder Pass: the level in a ring that fills toward the next one; rewards waiting show on it
export function PassRing() {
  const p = useProgress()
  const bp = p.bp
  if (!bp) return null
  const pct = bp.tier >= TIERS ? 1 : Math.min(1, Math.max(0, bp.into / TIER_XP))
  const R = 19, C = 2 * Math.PI * R
  return (
    <Side cls={`ovh-side--pass${bp.owned ? ' is-premium' : ''}`} label="PASS" onClick={() => { sfx('tap'); haptic('light'); nav('pass') }}
      aria={`Builder Pass, level ${bp.tier} of ${TIERS}${bp.ready ? `, ${bp.ready} to claim` : ''}`} pip={bp.ready > 0 ? bp.ready : null}>
      <svg className="ovh-ring" viewBox="0 0 46 46" aria-hidden="true">
        <circle cx="23" cy="23" r={R} className="ovh-ring-track" />
        <circle cx="23" cy="23" r={R} className="ovh-ring-fill" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
      </svg>
      <b className="ovh-ring-lvl">{bp.tier}</b>
    </Side>
  )
}

// ── The app's top bar's second row (owner 12-15, app only): two slanted panels, the Builder Pass and the Daily ──
// The Builder Pass: its level on a hex plate, the bar to the next one, a red count when rewards wait
export function PassPanel() {
  const p = useProgress()
  const bp = p.bp
  if (!bp) return null
  const pct = bp.tier >= TIERS ? 1 : Math.min(1, Math.max(0, bp.into / TIER_XP))
  return (
    <button className={`apt-panel apt-panel--pass${bp.owned ? ' is-premium' : ''}`} onClick={() => { sfx('tap'); haptic('light'); nav('pass') }}
      aria-label={`Builder Pass, level ${bp.tier} of ${TIERS}${bp.ready ? `, ${bp.ready} to claim` : ''}`}>
      <span className="apt-hex"><b>{bp.tier}</b></span>
      <span className="apt-panel-txt"><b>BUILDER PASS</b><span className="apt-bar"><i style={{ width: `${Math.max(4, pct * 100)}%` }} /></span></span>
      {bp.ready > 0 && <i className="apt-pip">{bp.ready}</i>}
    </button>
  )
}
// The Daily: the free coins when they're ready (claimed right here), else the day's missions done
export function DailyPanel() {
  const p = useProgress()
  const ready = p.freeReady
  const n = p.pro ? COINS.freePro : COINS.free
  const ms = p.day?.missions ?? []
  const done = ms.filter(m => m.n >= (missionDef(m.id)?.goal ?? Infinity)).length
  const waiting = ms.filter(m => !m.claimed && m.n >= (missionDef(m.id)?.goal ?? Infinity)).length
  const tap = e => {
    if (ready && walletOpen()) {
      const el = e.currentTarget.querySelector('.apt-daily-ico')
      const got = claimFreeCoins()
      if (got) { sfx('coins'); haptic('success'); claimFx(el, `+${got}`); return }
    }
    sfx('tap'); haptic('light'); nav('daily')
  }
  return (
    <button className={`apt-panel apt-panel--daily${ready ? ' is-ready' : ''}`} onClick={tap}
      aria-label={ready ? `Daily drop: ${n} free coins` : `Daily missions, ${done} of ${ms.length} done`}>
      <span className="apt-daily-ico">{ready ? <IconGift size={22} /> : <IconCalendar size={22} />}</span>
      <span className="apt-panel-txt"><b>{ready ? `FREE ${n}` : 'MISSIONS'}</b><small>{ready ? 'Daily drop' : `${done}/${ms.length || 3} done`}</small></span>
      {(ready || waiting > 0) && <i className="apt-pip">{ready ? '!' : waiting}</i>}
    </button>
  )
}

// Players of the Day: the crown, the board in a sheet
export function PotdButton({ onClick }) {
  return <Side cls="ovh-side--potd" label="TOP 5" aria="Players of the Day" onClick={() => { sfx('tap'); haptic('light'); onClick() }}><IconCrown size={26} /></Side>
}

// ── The bonus ball ────────────────────────────────────────────────────────────
// Now and then a ball (the sport's) spirals across Home, once, and is gone. Tap it: a short video for coins (the
// Shop's: AD_COINS, AD_MAX a day between them). Only when a video can actually play, the player can take coins, and
// there are videos left today; a few a day at most. Never over a sheet, a game or a hidden tab. Reduce Motion: it
// doesn't fly, it shows in one spot for a few seconds.
const BALL_KEY = 'bap_bonus_ball'
const BALL_DAY_MAX = 4          // times it crosses in a day
const FLIGHT_MS = 9500
const readBall = () => { try { const b = JSON.parse(localStorage.getItem(BALL_KEY) || 'null'); return b?.d === dayKey() ? b : { d: dayKey(), n: 0 } } catch { return { d: dayKey(), n: 0 } } }
const countBall = () => { const b = readBall(); try { localStorage.setItem(BALL_KEY, JSON.stringify({ d: b.d, n: b.n + 1 })) } catch {} }
const canFly = () => videoReady() && (walletOpen() || devTest()) && adsLeft() > 0 && readBall().n < BALL_DAY_MAX
const quiet = () => document.visibilityState !== 'visible' || document.documentElement.classList.contains('mg-live') || document.documentElement.classList.contains('ag-sport-leaving') ||
  !!document.querySelector('.ag-menu-overlay, .auth-overlay, .tut-bubble, [role="dialog"]')

function BallArt({ sport }) {
  if (sport === 'bucket') return (
    <svg viewBox="0 0 48 48" className="ovh-ball-svg" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#e8742a" stroke="#1a0d04" strokeWidth="2" />
      <path d="M24 3v42M3 24h42M10 9.5c5 4.2 7.6 9 7.6 14.5S15 34.3 10 38.5M38 9.5c-5 4.2-7.6 9-7.6 14.5S33 34.3 38 38.5" fill="none" stroke="#1a0d04" strokeWidth="2" />
    </svg>
  )
  if (sport === 'soccer') return (
    <svg viewBox="0 0 48 48" className="ovh-ball-svg" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#f4f6f5" stroke="#111" strokeWidth="2" />
      <polygon points="24,15.5 32,21.3 29,30.7 19,30.7 16,21.3" fill="#111" />
      <path d="M24 15.5V7M32 21.3l8-2.6M29 30.7l5 6.8M19 30.7l-5 6.8M16 21.3l-8-2.6" stroke="#111" strokeWidth="2" />
      <path d="M17 4.5l7 2.5 7-2.5M42.5 16l-2.5 2.7 1 8M37 40l-3 -2.5-7 2M11 40l3-2.5 7 2M5.5 16l2.5 2.7-1 8" fill="none" stroke="#111" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
  // football: laces up, on its side (the spiral turns it about its long axis)
  return (
    <svg viewBox="0 0 64 40" className="ovh-ball-svg ovh-ball-svg--fb" aria-hidden="true">
      <path d="M3 20C10 6 22 2 32 2s22 4 29 18c-7 14-19 18-29 18S10 34 3 20z" fill="#7a3f1d" stroke="#2b1207" strokeWidth="2" />
      <path d="M13 9.5c1.6 3.3 1.6 17.7 0 21M51 9.5c-1.6 3.3-1.6 17.7 0 21" fill="none" stroke="#f3ede4" strokeWidth="2.6" />
      <g className="ovh-ball-laces">
        <path d="M22 15h20" stroke="#f3ede4" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M25 12.5v5M29 12.5v5M33 12.5v5M37 12.5v5" stroke="#f3ede4" strokeWidth="1.8" strokeLinecap="round" />
      </g>
      <path d="M8 20c8 9 40 9 48 0" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="3" />
    </svg>
  )
}

export function BonusBall({ sport = 'nfl' }) {
  const [flight, setFlight] = useState(null)   // { id, dir, y, still }
  const [offer, setOffer] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const caught = useRef(false)
  const t = useRef(0)
  useEffect(() => {
    let live = true
    const plan = first => {
      clearTimeout(t.current)
      const wait = devTest() ? (first ? 4000 : 20000) : first ? 22000 + Math.random() * 20000 : 150000 + Math.random() * 90000
      const fly = () => {
        if (!live) return
        if (!canFly()) return plan(false)
        if (quiet()) { t.current = setTimeout(fly, 15000); return }   // (a sheet's up, or a game: try again shortly)
        countBall()
        caught.current = false
        setFlight({ id: Date.now(), dir: Math.random() < 0.5 ? 1 : -1, y: 0.05 + Math.random() * 0.12, still: reduced() })
      }
      t.current = setTimeout(fly, wait)
    }
    plan(true)
    const again = () => plan(false)
    window.addEventListener('ovh:ball-done', again)
    return () => { live = false; clearTimeout(t.current); window.removeEventListener('ovh:ball-done', again) }
  }, [])
  const gone = () => { setFlight(null); window.dispatchEvent(new Event('ovh:ball-done')) }
  // (the still ball, for Reduce Motion: a few seconds, then it goes)
  useEffect(() => {
    if (!flight?.still) return
    const id = setTimeout(() => { if (!caught.current) gone() }, 6000)
    return () => clearTimeout(id)
  }, [flight])
  const tap = e => {
    if (caught.current) return
    caught.current = true
    e.currentTarget.classList.add('is-caught')
    e.currentTarget.closest('.ovh-ball')?.classList.add('is-caught-in')   // (the ball holds still while its hit pops: ovh-home.css)
    sfx('tap'); haptic('medium')
    setNote('')
    setTimeout(() => { setFlight(null); setOffer(true) }, reduced() ? 0 : 260)
  }
  const close = () => { setOffer(false); setBusy(false); window.dispatchEvent(new Event('ovh:ball-done')) }
  const watch = async e => {
    const btn = e.currentTarget
    if (busy) return
    if (!walletOpen()) { close(); signIn(); return }
    if (adsLeft() <= 0) { close(); return }
    setBusy(true); setNote('')
    const r = await playVideo()
    setBusy(false)
    if (r === 'rewarded') {
      if (walletOpen() && adsLeft() > 0 && claimAdCoins()) { sfx('coins'); haptic('success'); claimFx(btn, `+${AD_COINS}`) }
      setTimeout(close, 650)
    } else setNote(r === 'closed' ? 'Watch to the end to get the coins.' : 'No video right now. Try again in a bit.')
  }
  const left = adsLeft()
  return (
    <>
      {flight && (
        <div key={flight.id} className={`ovh-ball ovh-ball--${sport}${flight.dir < 0 ? ' is-rtl' : ''}${flight.still ? ' is-still' : ''}`} style={{ '--y': `${flight.y * 100}dvh`, '--t': `${FLIGHT_MS}ms` }}
          onAnimationEnd={e => { if (e.animationName === 'ovh-ball-x' && !caught.current) gone() }}>
          <div className="ovh-ball-arc">
            <button className="ovh-ball-hit" onClick={tap} aria-label="Bonus ball: tap it for free coins">
              <span className="ovh-ball-spin"><BallArt sport={sport} /></span>
            </button>
          </div>
        </div>
      )}
      <HomeSheet open={offer} onClose={close} title="Bonus Ball" className="ovh-sheet--ball">
        <div className="ovh-bonus">
          <span className="ovh-bonus-art" aria-hidden="true"><BallArt sport={sport} /></span>
          <p className="ovh-bonus-line">Watch a short video for coins.</p>
          <span className="ovh-bonus-pay"><IconCoin size={20} /><b>+{AD_COINS}</b></span>
          <small className="ovh-bonus-left">{left} of {AD_MAX} videos left today</small>
        </div>
        {note && <p className="ovh-bonus-note">{note}</p>}
        <button className="ovh-bonus-go" onClick={watch} disabled={busy || left <= 0}>
          {busy ? <span className="bt-dots bt-dots--btn" aria-label="Loading"><i /><i /><i /></span> : <><IconPlay size={18} /> WATCH FOR {AD_COINS}</>}
        </button>
        <button className="ovh-bonus-skip" onClick={close}>NOT NOW</button>
      </HomeSheet>
    </>
  )
}
