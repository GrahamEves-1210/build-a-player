import { useState, useRef, useEffect } from 'react'
import { setGradesHidden, gradesHiddenNow } from './SpinScreen'
import { NameTag } from './app/NameTag'
import { CAN_SELL_PLUS, IS_APP, APP_LOOK, setClassicLook } from '../lib/platform'
// The website with the app look: the menu button opens the app's More sheet
const MORE_SHEET = !IS_APP && APP_LOOK
import FeedbackModal from './FeedbackModal'
import { getUsername } from '../lib/discord'
import { PROFILE_ICON_EMOJI, initialsOf } from '../data/profile-icons'
import { LB_LIVE } from '../lib/lbLive'
import { OL_LIVE } from '../lib/olLive'
import { K_LIVE } from '../lib/kLive'
import Wordmark from './Wordmark'
import { guardLeave } from '../lib/liveLock'
import { NavMe, NavKeys } from './NavHud'
import { useClassicSpinUp } from '../lib/classicSpin'   // Classic Home's spin screen: the classic bar (lib/classicSpin.js)

const STEPS_DESKTOP = (isRB, isWR, isTE, isDB, isOL, isDL, isLB, isK) => [
  { title: 'Spin',      body: `Pull a random NFL team, then a${isK ? ' K' : isOL ? 'n OL' : isWR ? ' WR' : isRB ? 'n RB' : isTE ? ' TE' : isDL ? ' DL' : isLB ? 'n LB' : isDB ? ' DB' : 'n QB'} from their roster.` },
  { title: 'Select',    body: 'Click a stat chip to add it to the build, or drag it onto the matching spot.' },
  { title: isK ? 'Repeat ×3' : 'Repeat ×9', body: isK ? 'Fill all three attribute slots, one per spin.' : 'Fill all nine attribute slots, one per spin.' },
  { title: 'Simulate',  body: `Hit Simulate to play a season with the ${isK ? 'K' : isOL ? 'OL' : isWR ? 'WR' : isRB ? 'RB' : isTE ? 'TE' : isDL ? 'DL' : isLB ? 'LB' : isDB ? 'DB' : 'QB'}.` },
]
const STEPS_MOBILE = (isRB, isWR, isTE, isDB, isOL, isDL, isLB, isK) => [
  { title: 'Spin',      body: `Pull a random NFL team, then a${isK ? ' K' : isOL ? 'n OL' : isWR ? ' WR' : isRB ? 'n RB' : isTE ? ' TE' : isDL ? ' DL' : isLB ? 'n LB' : isDB ? ' DB' : 'n QB'} from their roster.` },
  { title: 'Tap',       body: 'Tap a stat chip to add it to the build.' },
  { title: isK ? 'Repeat ×3' : 'Repeat ×9', body: isK ? 'Fill all three attribute slots, one per spin.' : 'Fill all nine attribute slots, one per spin.' },
  { title: 'Simulate',  body: `Hit Simulate to play a season with the ${isK ? 'K' : isOL ? 'OL' : isWR ? 'WR' : isRB ? 'RB' : isTE ? 'TE' : isDL ? 'DL' : isLB ? 'LB' : isDB ? 'DB' : 'QB'}.` },
]

const BUCKET_STEPS_DESKTOP = [
  { title: 'Spin',       body: 'Pull a random NBA player from any roster.' },
  { title: 'Select',     body: 'Click a stat chip to add it to the build, or drag it onto the matching spot.' },
  { title: 'Repeat ×10', body: 'Fill all ten attribute slots, one per spin.' },
  { title: 'Simulate',   body: 'Spin or pick an NBA team, then run a full 82-game season.' },
]
const BUCKET_STEPS_MOBILE = [
  { title: 'Spin',       body: 'Pull a random NBA player from any roster.' },
  { title: 'Tap',        body: 'Tap a stat chip to add it to the build.' },
  { title: 'Repeat ×10', body: 'Fill all ten attribute slots, one per spin.' },
  { title: 'Simulate',   body: 'Spin or pick an NBA team, then run a full 82-game season.' },
]

const SOCCER_STEPS_DESKTOP = [
  { title: 'Spin',       body: 'Spin a club (or a nation in World Cup) and land on one of its players.' },
  { title: 'Select',     body: 'Click a trait chip to put it in your build, or drag it onto its spot on the player.' },
  { title: 'Repeat ×10', body: 'Fill all ten trait slots, one per spin.' },
  { title: 'Simulate',   body: 'Spin or pick a club, then play the season: the league, the cup and Europe.' },
]
const SOCCER_STEPS_MOBILE = [
  { title: 'Spin',       body: 'Spin a club (or a nation in World Cup) and land on one of its players.' },
  { title: 'Tap',        body: 'Tap a trait chip to put it straight into your build.' },
  { title: 'Repeat ×10', body: 'Fill all ten trait slots, one per spin.' },
  { title: 'Simulate',   body: 'Spin or pick a club, then play the season: the league, the cup and Europe.' },
]

const BASEBALL_STEPS_DESKTOP = [
  { title: 'Spin',       body: 'Spin an MLB team and land on one of its hitters or pitchers.' },
  { title: 'Select',     body: 'Click a trait chip to put it in your build, or drag it onto its spot on the player.' },
  { title: 'Repeat ×10', body: 'Fill all ten trait slots, one per spin.' },
  { title: 'Simulate',   body: 'Spin or pick a team, then play 162 games, the postseason and the awards.' },
]
const BASEBALL_STEPS_MOBILE = [
  { title: 'Spin',       body: 'Spin an MLB team and land on one of its hitters or pitchers.' },
  { title: 'Tap',        body: 'Tap a trait chip to put it straight into your build.' },
  { title: 'Repeat ×10', body: 'Fill all ten trait slots, one per spin.' },
  { title: 'Simulate',   body: 'Spin or pick a team, then play 162 games, the postseason and the awards.' },
]
const BASEBALL_POS_NAV = { bat: { short: 'BAT', name: 'Batter', sub: 'C / IF / OF / DH' }, pit: { short: 'PIT', name: 'Pitcher', sub: 'SP / RP / CL' } }

const POS_COLORS = { qb: 'var(--fb-soft)', rb: '#fb923c', wr: '#60a5fa', te: '#c084fc', db: '#f87171', dl: '#a3e635', lb: '#2dd4bf', ol: '#fbbf24', k: '#e879f9' }
const POS_NAMES  = { qb: 'Quarterback', rb: 'Running Back', wr: 'Wide Receiver', te: 'Tight End', db: 'Defensive Back', dl: 'Defensive Line', lb: 'Linebacker', ol: 'Offensive Line', k: 'Kicker' }
const BUCKET_POS_SUB    = { guard: 'PG / SG / SF', big: 'PF / C' }

const HoopU = () => (
  <svg className="hoop-u-svg" viewBox="0 0 68 90" fill="none" aria-hidden="true">
    <circle cx="34" cy="14" r="14.4" fill="#f97316"/>
    <path d="M8 24 L18 88 L50 88 L60 24" stroke="white" strokeWidth="6" strokeLinejoin="round" fill="none"/>
    <line x1="17" y1="25" x2="38" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="27" y1="25" x2="48" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="41" y1="25" x2="20" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="51" y1="25" x2="30" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="5" y1="26" x2="63" y2="26" stroke="white" strokeWidth="5" strokeLinecap="round"/>
  </svg>
)

function IconGrid() {
  return (
    <svg width="22" height="22" viewBox="0 0 15 15" fill="currentColor" aria-hidden="true">
      <rect x="0"  y="0"  width="4" height="4" rx="1"/>
      <rect x="5.5" y="0"  width="4" height="4" rx="1"/>
      <rect x="11" y="0"  width="4" height="4" rx="1"/>
      <rect x="0"  y="5.5" width="4" height="4" rx="1"/>
      <rect x="5.5" y="5.5" width="4" height="4" rx="1"/>
      <rect x="11" y="5.5" width="4" height="4" rx="1"/>
      <rect x="0"  y="11" width="4" height="4" rx="1"/>
      <rect x="5.5" y="11" width="4" height="4" rx="1"/>
      <rect x="11" y="11" width="4" height="4" rx="1"/>
    </svg>
  )
}

function IconReset() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 6.5a4.5 4.5 0 1 0 1-2.8"/>
      <path d="M2 2.5v2.2h2.2"/>
    </svg>
  )
}

function IconUser() {
  return (
    <svg width="15" height="15" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="6.5" cy="4.5" r="2.5"/>
      <path d="M1.5 11.5c0-2.76 2.24-5 5-5s5 2.24 5 5"/>
    </svg>
  )
}

function IconLeaderboard() {
  return (
    <svg width="15" height="15" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="1" y="7" width="3" height="5" rx="0.5"/>
      <rect x="5" y="4" width="3" height="8" rx="0.5"/>
      <rect x="9" y="1" width="3" height="11" rx="0.5"/>
    </svg>
  )
}

function IconHelp() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="6.5" cy="6.5" r="5.5"/>
      <path d="M5 5a1.6 1.6 0 0 1 3.1.5c0 1.1-1.5 1.5-1.5 2.5"/>
      <circle cx="6.6" cy="9.5" r="0.4" fill="currentColor"/>
    </svg>
  )
}

function IconInfo() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="6.5" cy="6.5" r="5.5"/>
      <line x1="6.5" y1="6" x2="6.5" y2="9.5"/>
      <circle cx="6.5" cy="3.8" r="0.4" fill="currentColor" stroke="none"/>
    </svg>
  )
}

function IconX() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.742l7.737-8.835L1.254 2.25H8.08l4.265 5.638L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
    </svg>
  )
}

export function IconDiscord() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
    </svg>
  )
}

function IconMail() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="1" y="3" width="11" height="8" rx="1"/>
      <path d="M1 3.5l5.5 4 5.5-4"/>
    </svg>
  )
}

function IconCoffee() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8h1a4 4 0 0 1 0 8h-1"/>
      <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>
      <line x1="6" y1="1" x2="6" y2="4"/>
      <line x1="10" y1="1" x2="10" y2="4"/>
      <line x1="14" y1="1" x2="14" y2="4"/>
    </svg>
  )
}

function IconArrowRight() {
  return (
    <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 5.5h7M6 2.5l3 3-3 3"/>
    </svg>
  )
}

export function IconChevron({ up }) {
  return (
    <svg
      width="11" height="11" viewBox="0 0 11 11"
      fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      style={{ transform: up ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }}
      aria-hidden="true"
    >
      <path d="M2 4l3.5 3.5L9 4"/>
    </svg>
  )
}

const PERKS = 'No ads, custom color themes, custom profile icons, Pro badge on leaderboards'

// The grades switch in the navbar (phones, where the spin is a drop-down)
function GradesSwitch() {
  const [hidden, setHidden] = useState(gradesHiddenNow)
  useEffect(() => { const on = e => setHidden(!!e.detail); window.addEventListener('bap:grades', on); return () => window.removeEventListener('bap:grades', on) }, [])
  return (
    <button className={`nav-grades${hidden ? ' is-off' : ''}`} onClick={() => setGradesHidden(!hidden)} aria-pressed={!hidden} aria-label={hidden ? 'Turn grades on' : 'Turn grades off'}>
      GRADES <b>{hidden ? 'OFF' : 'ON'}</b>
    </button>
  )
}
export default function Navbar({ onReset, onAbout, onHome, onSignIn, onProfile, onLeaderboard, onSwitchPosition, onSwitchBucketPosition, onSubscribe, onOpenCustomRatings, user, gameMode, isRB, isWR, isTE, isDB, isDL, isLB, isOL, isK, position, isPlus, isBucket, isSoccer = false, isBaseball = false, baseballPosition = 'bat', onSwitchBaseballPosition = null, bucketPosition, versusState, gradesToggle = false, soccerSpot = null }) {
  const [open,         setOpen]        = useState(false)
  const [htpOpen,      setHtpOpen]     = useState(false)
  const [plusWmOpen,   setPlusWmOpen]  = useState(false)
  const [posDropOpen,  setPosDropOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [hintDismissed, setHintDismissed] = useState(() => { try { return sessionStorage.getItem('bap_signin_hint_off') === '1' } catch { return false } })
  // Opening the menu counts as seeing the hint (Sign In is right there) — hide it for this visit
  const dismissHint = () => {
    setHintDismissed(true)
    try { sessionStorage.setItem('bap_signin_hint_off', '1') } catch {}
  }
  const ref = useRef(null)
  const posDropRef = useRef(null)
  // the avatar the profile page shows: the PLUS icon if one is set, else initials — read when the menu opens
  const [profileIcon, setProfileIcon] = useState(null)
  useEffect(() => { if (open) { try { setProfileIcon(localStorage.getItem('bap_profile_icon')) } catch {} } }, [open])
  const avatarEmoji = isPlus && profileIcon ? PROFILE_ICON_EMOJI[profileIcon] ?? null : null
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768
  const STEPS = isBaseball
    ? (isMobile ? BASEBALL_STEPS_MOBILE : BASEBALL_STEPS_DESKTOP)
    : isSoccer
    ? (isMobile ? SOCCER_STEPS_MOBILE : SOCCER_STEPS_DESKTOP)
    : isBucket
    ? (isMobile ? BUCKET_STEPS_MOBILE : BUCKET_STEPS_DESKTOP)
    : (isMobile ? STEPS_MOBILE(isRB, isWR, isTE, isDB, isOL, isDL, isLB, isK) : STEPS_DESKTOP(isRB, isWR, isTE, isDB, isOL, isDL, isLB, isK))

  useEffect(() => {
    if (!open) return
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  useEffect(() => {
    if (!posDropOpen) return
    const close = (e) => { if (posDropRef.current && !posDropRef.current.contains(e.target)) setPosDropOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [posDropOpen])

  // the website's bar (not the app's, not the classic look's, not a head-to-head's): Home's top with the wordmark in the
  // middle (owner 12-17). No position menu: the position is picked on Home
  const classicUp = useClassicSpinUp()   // (Classic Home's spin screen: the bar as it was in early November, the wordmark on the left, the position in the middle; the menu grid, as the More sheet needs the app look)
  const hud = MORE_SHEET && !versusState && !classicUp

  const handleReset       = () => { onReset?.();       setOpen(false) }
  const handleAbout       = () => { onAbout?.();       setOpen(false) }
  const handleSignIn      = () => { onSignIn?.();      setOpen(false) }
  const handleProfile     = () => { onProfile?.();     setOpen(false) }
  const handleLeaderboard = () => { onLeaderboard?.(); setOpen(false) }

  // the app's build screen (UI2 phase 3A): the bar in the HUD's language, back key, the position and its players as the
  // title, the grades switch (ui2/build.css .u2b-bar). Only on the build pages (gradesToggle), never on the website
  const u2b = IS_APP && gradesToggle && !versusState
  const u2bPos = !u2b ? null : isBaseball ? (BASEBALL_POS_NAV[baseballPosition]?.name ?? 'Batter') : isSoccer ? (soccerSpot?.name ?? 'Striker')
    : isBucket ? (bucketPosition === 'big' ? 'Big' : 'Guard') : POS_NAMES[isK ? 'k' : isOL ? 'ol' : isWR ? 'wr' : isRB ? 'rb' : isTE ? 'te' : isDL ? 'dl' : isLB ? 'lb' : isDB ? 'db' : 'qb']
  const u2bMode = !u2b || isSoccer ? null : gameMode === 'all-time' ? 'All-Time' : gameMode === 'classic' ? 'Current' : gameMode === 'lite' ? 'Lite' : null

  return (
    <header className={`navbar${gameMode === 'all-time' ? ' alltime-mode' : ''}${hud ? ' navbar--hud' : ''}${u2b ? ' u2b-bar' : ''}`}>
      {hud && <NavMe user={user} />}
      {/* the app on a phone: a back key to Home on the pushed game screens (the HOME tab does the same; polish 12-02) */}
      {IS_APP && !versusState && (
        <button type="button" className="nav-back" aria-label="Back to Home"
          onClick={() => guardLeave(() => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'home' })))}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 5 8 12 15 19" /></svg>
        </button>
      )}
      {u2b && <div className={`u2b-title${String(u2bPos).length > 12 ? ' is-long' : ''}`}><b>{u2bPos}</b>{u2bMode && <small>{u2bMode}</small>}</div>}
      {versusState ? (
        <div className="logo nav-h2h-logo" onClick={onHome} style={onHome ? { cursor: 'pointer' } : undefined}>
          {(IS_APP || APP_LOOK) ? 'BLACKTOP 1V1' : <>HEAD<span className="h2h-to bvr-h2h-to">-TO-</span>HEAD</>}
        </div>
      ) : (
        <div className="logo" onClick={onHome} style={onHome ? { cursor: 'pointer' } : undefined}>
          {classicUp ? (
            <div className="logo-classic">BUILD<em>-A-</em>{isBucket ? <>B<HoopU />CKET</> : 'PLAYER'}</div>
          ) : <div className="logo-text-stack">
            <img src="/bap-mark.webp" alt="Build-A-Player" className="logo-img-full" draggable={false} />
            <div className="logo-text-row">
              <div className="logo-text logo-text--small">
                <Wordmark tail={isBucket ? <>B<HoopU />CKET</> : null} />
              </div>
            </div>
          </div>}
        </div>
      )}

      {hud ? null : versusState ? (
        <div className="nav-versus-counter">
          {versusState.countdownSec != null && (
            <div className={`nvc-countdown${versusState.countdownSec <= 30 ? ' nvc-countdown--urgent' : ''}`}>
              {String(Math.floor(versusState.countdownSec / 60))}:{String(versusState.countdownSec % 60).padStart(2, '0')}
            </div>
          )}
          <div className="nvc-positions">
            <span>{versusState.myPosition === 'big' ? 'Big' : versusState.myPosition === 'guard' ? 'Guard' : ''}</span>
            <span>{versusState.oppPosition === 'big' ? 'Big' : versusState.oppPosition === 'guard' ? 'Guard' : '—'}</span>
          </div>
          <div className="nvc-row">
            <span className="nvc-side"><NameTag name={getUsername(user) || 'Guest'} self /> {versusState.myFilled}/{versusState.myTotal}</span>
            <span className="nvc-vs">VS</span>
            <span className="nvc-side">{versusState.oppName || 'Opponent'} {versusState.oppFilled}/{versusState.oppTotal}</span>
            {versusState.bothReady && !isBucket && (
              <button className="nvc-faceoff" onClick={versusState.onFaceOff}>FACE OFF →</button>
            )}
            {versusState.bothReady && isBucket && (
              <span className="nvc-waiting" style={{ color: '#f97316', opacity: 1 }}>Starting…</span>
            )}
            {versusState.myFilled === versusState.total && !versusState.bothReady && (
              <span className="nvc-waiting">Waiting…</span>
            )}
          </div>
        </div>
      ) : isBaseball ? (
        // baseball: a batter or a pitcher (the switch starts a new build at the other one; off mid-season)
        gameMode === 'salarycap' ? (
          <button className="tab-pill tab-pill-qb tab-pill-salary active">Salary Cap</button>
        ) : (
          <div className="nav-pos-dropdown" ref={posDropRef}>
            {onSwitchBaseballPosition ? (
              <button className="tab-pill tab-pill-qb active nav-pos-trigger" onClick={() => setPosDropOpen(o => !o)}>
                <span className="nav-pos-sub">{BASEBALL_POS_NAV[baseballPosition]?.sub}</span>
                <span className="nav-pos-name">{BASEBALL_POS_NAV[baseballPosition]?.name ?? 'Batter'}</span>
                <IconChevron up={posDropOpen} />
              </button>
            ) : (
              <span className="tab-pill tab-pill-qb active nav-pos-trigger nav-pos-trigger--static">
                <span className="nav-pos-sub">{BASEBALL_POS_NAV[baseballPosition]?.sub}</span>
                <span className="nav-pos-name">{BASEBALL_POS_NAV[baseballPosition]?.name ?? 'Batter'}</span>
              </span>
            )}
            {posDropOpen && onSwitchBaseballPosition && (
              <div className="nav-pos-menu">
                {['bat', 'pit'].filter(p => p !== baseballPosition).map(p => (
                  <button key={p} className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchBaseballPosition(p) }}>
                    <span className="nav-pos-sub">{BASEBALL_POS_NAV[p].sub}</span>
                    {BASEBALL_POS_NAV[p].name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      ) : isSoccer ? (
        // soccer: the striker is the one position (the goalkeeper's still to come)
        gameMode === 'salarycap' ? (
          <button className="tab-pill tab-pill-qb tab-pill-salary active">Salary Cap</button>
        ) : (
          <div className="nav-pos-dropdown">
            <span className="tab-pill tab-pill-qb active nav-pos-trigger nav-pos-trigger--static">
              <span className="nav-pos-badge" style={{ '--pos-col': '#f4f4f5' }}>{soccerSpot?.label ?? 'ST'}</span>
              <span className="nav-pos-name">{soccerSpot?.name ?? 'Striker'}</span>
            </span>
          </div>
        )
      ) : isBucket ? (
        gameMode === 'salarycap' ? (
          <button className="tab-pill tab-pill-qb tab-pill-salary active">Salary Cap</button>
        ) : gameMode === 'versus' ? null : (
          <div className="nav-pos-dropdown" ref={posDropRef}>
            <button
              className="tab-pill tab-pill-qb active nav-pos-trigger"
              onClick={() => setPosDropOpen(o => !o)}
            >
              <span className="nav-pos-sub">{BUCKET_POS_SUB[bucketPosition]}</span>
              <span className="nav-pos-name">{bucketPosition.charAt(0).toUpperCase() + bucketPosition.slice(1)}</span>
              <IconChevron up={posDropOpen} />
            </button>
            {posDropOpen && (
              <div className="nav-pos-menu">
                {['guard', 'big'].filter(pos => pos !== bucketPosition).map(pos => (
                  <button
                    key={pos}
                    className="nav-pos-item"
                    onClick={() => { setPosDropOpen(false); onSwitchBucketPosition?.(pos) }}
                  >
                    <span className="nav-pos-sub">{BUCKET_POS_SUB[pos]}</span>
                    {pos.charAt(0).toUpperCase() + pos.slice(1)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      ) : gameMode === 'salarycap' ? (
        <button className="tab-pill tab-pill-qb tab-pill-salary active">Salary Cap</button>
      ) : (
        <div className="nav-pos-dropdown" ref={posDropRef}>
          <button
            className="tab-pill tab-pill-qb active nav-pos-trigger"
            onClick={() => setPosDropOpen(o => !o)}
          >
            <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS[isK ? 'k' : isOL ? 'ol' : isWR ? 'wr' : isRB ? 'rb' : isTE ? 'te' : isDL ? 'dl' : isLB ? 'lb' : isDB ? 'db' : 'qb'] }}>
              {isK ? 'K' : isOL ? 'OL' : isWR ? 'WR' : isRB ? 'RB' : isTE ? 'TE' : isDL ? 'DL' : isLB ? 'LB' : isDB ? 'DB' : 'QB'}
            </span>
            <span className="nav-pos-name">{POS_NAMES[isK ? 'k' : isOL ? 'ol' : isWR ? 'wr' : isRB ? 'rb' : isTE ? 'te' : isDL ? 'dl' : isLB ? 'lb' : isDB ? 'db' : 'qb']}</span>
            <IconChevron up={posDropOpen} />
          </button>
          {posDropOpen && (
            <div className="nav-pos-menu">
              {!isWR && (
                <button className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchPosition?.('wr') }}>
                  <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS.wr }}>WR</span>
                  {POS_NAMES.wr}
                </button>
              )}
              {!isRB && (
                <button className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchPosition?.('rb') }}>
                  <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS.rb }}>RB</span>
                  {POS_NAMES.rb}
                </button>
              )}
              {!isTE && (
                <button className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchPosition?.('te') }}>
                  <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS.te }}>TE</span>
                  {POS_NAMES.te}
                </button>
              )}
              {!isDB && (
                <button className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchPosition?.('db') }}>
                  <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS.db }}>DB</span>
                  {POS_NAMES.db}
                </button>
              )}
              {!isDL && (
                <button className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchPosition?.('dl') }}>
                  <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS.dl }}>DL</span>
                  {POS_NAMES.dl}
                </button>
              )}
              {LB_LIVE && !isLB && (
                <button className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchPosition?.('lb') }}>
                  <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS.lb }}>LB</span>
                  {POS_NAMES.lb}
                </button>
              )}
              {OL_LIVE && !isOL && (
                <button className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchPosition?.('ol') }}>
                  <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS.ol }}>OL</span>
                  {POS_NAMES.ol}
                </button>
              )}
              {K_LIVE && !isK && (
                <button className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchPosition?.('k') }}>
                  <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS.k }}>K</span>
                  {POS_NAMES.k}
                </button>
              )}
              {(isRB || isWR || isTE || isDB || isDL || isLB || isOL || isK) && (
                <button className="nav-pos-item" onClick={() => { setPosDropOpen(false); onSwitchPosition?.('qb') }}>
                  <span className="nav-pos-badge" style={{ '--pos-col': POS_COLORS.qb }}>QB</span>
                  {POS_NAMES.qb}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* the app has no right-hand group: the switch stands on its own; the website keeps it with the others */}
      {gradesToggle && IS_APP && <GradesSwitch />}
      <div className="nav-right" ref={ref}>
        {MORE_SHEET && !classicUp ? (
          // the grades switch (phones), Home's coins, then sound (desktop; the phone has it in More) and settings as one key
          <NavKeys coins={hud} grades={gradesToggle && !IS_APP ? <GradesSwitch /> : null} onMenu={dismissHint} />
        ) : (
          <button
            className={`waffle-btn${open ? ' waffle-open' : ''}`}
            onClick={() => { dismissHint(); setOpen(o => !o) }}
            aria-label="Menu"
          >
            <IconGrid />
          </button>
        )}

        {/* Signed-out nudge: points at the menu, where Sign In lives */}
        {!user && !open && !versusState && !hintDismissed && (
          <div className="nav-signin-hint" role="note">
            <button className="nav-signin-hint-text" onClick={handleSignIn}>Sign in to save your stats</button>
            <button className="nav-signin-hint-x" aria-label="Dismiss" onClick={dismissHint}>×</button>
          </div>
        )}

        {open && (
          <div className="waffle-dropdown">
            {/* How to Play — accordion */}
            <button
              className="wm-row wm-row-accordion"
              onClick={() => { setHtpOpen(o => !o); setPlusWmOpen(false) }}
            >
              <span className="wm-icon"><IconHelp /></span>
              <span className="wm-label">How to Play</span>
              <span className="wm-chevron"><IconChevron up={htpOpen} /></span>
            </button>

            {htpOpen && (
              <div className="wm-htp-body">
                {STEPS.map(s => (
                  <div key={s.title} className="wm-htp-step">
                    <div>
                      <div className="wm-htp-title">{s.title}</div>
                      <div className="wm-htp-desc">{s.body}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* the classic look's way back (Settings → Classic look brought them here) */}
            {!IS_APP && !APP_LOOK && (
              <button className="wm-row" onClick={() => setClassicLook(false)}>
                <span className="wm-label">Switch to the new look</span>
              </button>
            )}

            {/* About */}
            <button className="wm-row" onClick={handleAbout}>
              <span className="wm-icon"><IconInfo /></span>
              <span className="wm-label">About</span>
            </button>

            {/* Feedback */}
            <button className="wm-row" onClick={() => { setOpen(false); setFeedbackOpen(true) }}>
              <span className="wm-icon"><IconMail /></span>
              <span className="wm-label">Send Feedback</span>
            </button>

            <div className="wm-legal-links">
              <a className="wm-legal-link" href="/privacy">Privacy Policy</a>
              <a className="wm-legal-link" href="/terms">Terms</a>
            </div>

            <div className="wm-divider" />

            {/* Social / contact */}
            <div className="wm-social-row">
              <a className="wm-social-btn wm-social-sep" href="mailto:buildaplayer@outlook.com" title="Email us" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', padding: '4px 4px', color: '#fff' }}>
                <span style={{ fontSize: '8px', fontWeight: 700, letterSpacing: '0.4px', textTransform: 'uppercase', opacity: 1, lineHeight: 1, color: '#fff' }}>Email us</span>
                <IconMail />
              </a>
              <a
                className="wm-social-btn wm-social-btn-x wm-social-sep"
                href="https://x.com/Build_A_Player"
                title="Follow on X"
                onClick={e => {
                  e.preventDefault()
                  const isMobile = /iPhone|iPad|Android/i.test(navigator.userAgent)
                  if (!isMobile) { window.open('https://x.com/Build_A_Player', '_blank'); return }
                  window.location.href = 'twitter://user?screen_name=Build_A_Player'
                  const t = setTimeout(() => { window.location.href = 'https://x.com/Build_A_Player' }, 1500)
                  document.addEventListener('visibilitychange', function onVis() {
                    if (document.hidden) clearTimeout(t)
                    document.removeEventListener('visibilitychange', onVis)
                  })
                }}
              >
                <IconX />
              </a>
              <a className="wm-social-btn wm-social-btn-discord wm-social-sep" href="https://discord.gg/zdZBu2VjUD" target="_blank" rel="noopener noreferrer" title="Join our Discord">
                <IconDiscord />
              </a>
              <button className="wm-social-btn wm-social-btn-32 wm-social-sep" title="32-0game.com" tabIndex={-1} style={{ borderRadius: '8px', cursor: 'pointer', border: 'none' }}
                onClick={(e) => { e.stopPropagation(); window.open('https://32-0game.com', '_blank', 'noopener,noreferrer') }}
              >
                <img src="/32-0logocutout.png" alt="32-0" style={{ height: '26px', width: 'auto', transform: 'scale(1.5)' }} />
              </button>
            </div>

            <div className="wm-divider" />

            {/* Leaderboard */}
            <button className="wm-row wm-row-leaderboard" onClick={handleLeaderboard}>
              <span className="wm-icon"><IconLeaderboard /></span>
              <span className="wm-label">Leaderboard</span>
            </button>

            {!isPlus && CAN_SELL_PLUS && (
              <>
                <div className="wm-divider" />
                <button
                  className="wm-row wm-row-accordion"
                  onClick={() => { setPlusWmOpen(o => !o); setHtpOpen(false) }}
                >
                  <span className="wm-label wm-plus-label">BAP Pro</span>
                  <span className="wm-chevron"><IconChevron up={plusWmOpen} /></span>
                </button>
                {plusWmOpen && (
                  <div className="wm-plus-body">
                    <div className="wm-plus-perks">{PERKS}</div>
                    <button
                      className="plus-subscribe-btn wm-plus-subscribe"
                      onClick={() => { setOpen(false); onSubscribe?.() }}
                    >
                      Subscribe — $4.99/mo
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Sign In / Account */}
            {user ? (
              <button className="wm-row wm-row-user" onClick={handleProfile}>
                <span className={`wm-icon wm-avatar${avatarEmoji ? ' wm-avatar--emoji' : ''}`} aria-hidden="true">{avatarEmoji ?? initialsOf(getUsername(user))}</span>
                <span className="wm-label wm-label-user">{getUsername(user)}</span>
                <span className="wm-chevron"><IconArrowRight /></span>
              </button>
            ) : (
              <button className="wm-row wm-row-auth" onClick={handleSignIn}>
                <span className="wm-icon"><IconUser /></span>
                <span className="wm-label">Sign In / Create Account</span>
              </button>
            )}

          </div>
        )}
      </div>
      {feedbackOpen && (
        <FeedbackModal user={user} isBucket={isBucket} position={isBucket ? bucketPosition : position} onClose={() => setFeedbackOpen(false)} />
      )}
    </header>
  )
}
