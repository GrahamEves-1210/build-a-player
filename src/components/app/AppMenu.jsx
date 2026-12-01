import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { track } from '../../lib/track'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabase'
import FeedbackModal from '../FeedbackModal'
import { isMuted, setMuted } from '../../lib/juice'
import { reduceMotion, setReduceMotion, cbSafe, setCbSafe } from '../../lib/settings'
import { IS_APP, PLAY_BILLING } from '../../lib/platform'
import { passSale } from '../../lib/pass'
import { dayKey } from '../../lib/progress'
import { useStorePrices, PRO_PLAN_ID } from '../../lib/iap'
import { openCheckout, openBillingPortal, billingDue, restorePro, PRO_PRICE, perMonth } from '../../lib/webCheckout'
import { sellsHere } from '../../lib/storefront'
import { isPro } from '../../lib/progress'
import { IconQuestion, IconInfo, IconChat, IconDiscord, IconX, IconClose, IconShield, IconDoc, IconPodium, IconPlay, IconCrown, IconHome, IconGear, IconStar, IconFlame, IconTarget, IconClipboard } from './icons'
import { SectionHead } from '../ui/Bap'
import { WHATS_NEW } from '../../lib/whatsNew'
import { useProgress } from '../../lib/progress'
import AppSettings from './AppSettings'
import { guardLeave } from '../../lib/liveLock'
import './pass.css'
import { useSheetDrag, sheetMotion, overlayMotion } from './Sheet'
import { EASE_OUT, SPRING_PANEL, useReducedMotionApp } from '../../lib/motion'

// App "More" sheet (gear on the home screen): tiles + a How to Play view.
// It slides in from its edge (the app: the bottom; the website: the top), drags back
// to close, and its height follows the view (menu, Pro, Settings) instead of snapping.

// a view slides in from the side it's opened toward (back: from the left)
const VIEW = {
  enter: d => ({ opacity: 0, x: d * 18 }),
  show: { opacity: 1, x: 0, transition: { duration: 0.22, ease: EASE_OUT } },
  leave: d => ({ opacity: 0, x: d * -18, transition: { duration: 0.14 } }),
}

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

// BAP Pro: Stripe on the web (the app opens the checkout in the phone's browser),
// monthly or yearly. The Builder Pass is its own thing (lib/pass.js)
const PRO_PERKS = [
  ['No ads', 'Every page on the website'],
  ['+50% coins from every game', 'Seasons, the Trait Auction and Blacktop. It stacks with Coin Rush'],
  ['The Pro Vault, included', 'Four members-only looks, yours while you\'re Pro: Diamond, Pro Aura, Pro Holo and Supernova'],
  ['Double the daily drop', 'The shop\'s free daily coins, doubled'],
  ['Pro badge and Discord role', 'Next to your name on the leaderboards, and a Pro role in the Discord (link Discord on your profile)'],
]

function ProView({ onVault }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [plan, setPlan] = useState('year')
  const pro = isPro()
  const [due, setDue] = useState(false)   // a renewal that didn't go through: manage it, don't buy a second one
  useEffect(() => { if (!pro) billingDue().then(setDue).catch(() => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const store = useStorePrices()   // Android: Google Play's prices, in the player's currency
  const price = { month: store[PRO_PLAN_ID.month] ?? PRO_PRICE.month, year: store[PRO_PLAN_ID.year] ?? PRO_PRICE.year }
  // the yearly plan's monthly figure: the headline on the website, small print in the apps
  // (store prices can be in other currencies: no figure then)
  const yearMo = store[PRO_PLAN_ID.year] ? null : perMonth(price.year)
  const leadMo = !IS_APP && !!yearMo
  useEffect(() => { if (!pro) track('pro_view') }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const subscribe = async () => {
    setErr(null); setBusy(true)
    const r = await openCheckout('pro', { plan })
    setBusy(false)
    if (r === 'error') setErr('Checkout didn\'t open. Try again.')
  }
  // members: Stripe's billing page (plan, card, cancel)
  const manage = async () => {
    setErr(null); setBusy(true)
    const r = await openBillingPortal()
    setBusy(false)
    if (r === 'error') setErr('The billing page didn\'t open. Try again.')
  }
  // paid but Pro isn't on (the payment never reached the account): look it up in Stripe
  const restore = async () => {
    setErr(null); setBusy(true)
    const r = await restorePro()
    setBusy(false)
    if (r === 'due') setDue(true)
    else if (r === 'none') setErr('No Pro payment found for this account. If you paid while signed in to another account, sign in to that one.')
    else if (r === 'error') setErr('That didn\'t work. Try again in a minute.')
  }
  return (
    <div className="ag-pro-view">
      <div className={`ag-pro-hero ag-pop${pro ? ' is-on' : ''}`}>
        <span className="ag-pro-crown"><IconCrown size={30} /></span>
        <b>BAP PRO</b>
        <span>{pro ? 'Active — thanks for backing the game.' : due ? 'Paused — your last payment didn\'t go through.' : 'Cancel anytime'}</span>
      </div>
      {!pro && !due && sellsHere() && (
        <div className="ag-pro-plans" role="radiogroup" aria-label="Plan">
          <button role="radio" aria-checked={plan === 'month'} className={`ag-pro-plan${plan === 'month' ? ' is-on' : ''}`} onClick={() => setPlan('month')}>
            {/* Black Friday (the pass sale's days): the first month half off on Stripe; Google Play has no sale */}
            {!PLAY_BILLING && passSale(dayKey()) && <i className="is-sale">FIRST MONTH 50% OFF</i>}
            <small>MONTHLY</small><b>{price.month}</b><span>{!PLAY_BILLING && passSale(dayKey()) ? 'a month after your first' : 'a month'}</span>
          </button>
          <button role="radio" aria-checked={plan === 'year'} className={`ag-pro-plan${plan === 'year' ? ' is-on' : ''}`} onClick={() => setPlan('year')}>
            <i>MOST POPULAR</i><small>YEARLY</small>
            {leadMo
              ? <><b>{yearMo}</b><span>a month, billed {price.year} yearly · save {PRO_PRICE.save}</span></>
              : <><b>{price.year}</b><span>a year{yearMo ? ` (${yearMo}/mo)` : ''} · save {PRO_PRICE.save}</span></>}
          </button>
        </div>
      )}
      <ul className="ag-pro-perks">
        {PRO_PERKS.map(([t, d]) => (
          <li key={t} className="ag-pro-perk"><b>{t}</b> <small>{d}</small></li>
        ))}
      </ul>
      {pro ? (
        <>
          <button className="ag-btn ag-pro-cta" onClick={onVault}>OPEN THE PRO VAULT</button>
          <button className="ag-btn ag-btn--ghost ag-pro-manage" onClick={manage} disabled={busy}>{busy ? 'OPENING…' : 'MANAGE SUBSCRIPTION'}</button>
          <p className="ag-pro-note">{PLAY_BILLING ? "Change your plan or cancel in Google Play, or on Stripe's secure page if you joined on the website." : "Change your plan or card, or cancel, on Stripe's secure page (or in Google Play, if you joined on Android)."} Pro stays on until the end of the period you've paid for.</p>
        </>
      ) : due ? (
        <>
          <button className="ag-btn ag-pro-cta" onClick={manage} disabled={busy}>{busy ? 'OPENING…' : 'MANAGE SUBSCRIPTION'}</button>
          <p className="ag-pro-note">Update your card on Stripe's secure page to turn Pro back on, or cancel there so you aren't charged again.</p>
        </>
      ) : sellsHere() ? (
        <>
          <button className="ag-btn ag-pro-cta" onClick={subscribe} disabled={busy}>{busy ? 'OPENING CHECKOUT…' : `GO PRO — ${plan === 'year' ? (leadMo ? `${yearMo}/MO, BILLED YEARLY` : `${price.year}/YR`) : `${price.month}/MO`}`}</button>
          <p className="ag-pro-note">{PLAY_BILLING ? 'Paid through Google Play. Pro carries over to the website on this account. ' : IS_APP ? 'Opens a secure Stripe checkout on build-a-player.com. Pro carries over to the app on this account. ' : ''}Renews automatically at {plan === 'year' ? `${price.year} a year` : `${price.month} a month`} until you cancel. Cancel anytime; Pro stays on until the end of the period you've paid for.</p>
          {!PLAY_BILLING && <p className="ag-pro-note">Already paid and Pro isn't on? <button className="ag-chip" style={{ marginLeft: 4 }} onClick={restore} disabled={busy}>{busy ? 'CHECKING…' : 'RESTORE PRO'}</button></p>}
        </>
      ) : null}
      {err && <p className="ag-pro-note ag-pro-note--err">{err}</p>}
    </div>
  )
}

const STEPS = [
  { title: 'SPIN',     body: 'Spin for a random team, then a random player from it.' },
  { title: 'PICK',     body: 'Take one trait from that player — their arm, speed, hands…' },
  { title: 'BUILD',    body: 'Keep spinning until every slot on your player is filled.' },
  { title: 'SIMULATE', body: 'Play the season. Make the playoffs, win the award, chase the ring.' },
]

// a line on the More sheet: the glyph, the name, what's there at the right (a date, a handle), the chevron.
// One list (the Ranks row), no tinted tiles, no sentence under the name (design wave 1)
function Row({ Icon, title, end, onClick, tone = '' }) {
  return (
    <button className={`bap-row ag-mrow${tone ? ` ag-mrow--${tone}` : ''}`} onClick={onClick}>
      <span className="ag-mrow-ico" aria-hidden="true"><Icon size={20} /></span>
      <span className="bap-row-title">{title}</span>
      <span className="ag-mrow-end">{end && <small>{end}</small>}<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 5 16 12 9 19" /></svg></span>
    </button>
  )
}

export default function AppMenu({ sport, onClose, initialView = 'menu' }) {
  const [view, setViewNow] = useState(initialView)       // 'menu' | 'howto' | 'pro' | 'settings'
  const [dir, setDir] = useState(1)
  const setView = v => { setDir(v === 'menu' ? -1 : 1); setViewNow(v) }
  const from = IS_APP ? 'bottom' : 'top'   // the website's sheet drops from the top (app-game.css)
  const { startDrag, dragProps } = useSheetDrag(from, onClose)
  const reduce = useReducedMotionApp()
  // the sheet's height: its content's, measured, so a new view grows or shrinks it smoothly
  const sheetRef = useRef(null)
  const innerRef = useRef(null)
  const [height, setHeight] = useState(null)
  useLayoutEffect(() => {
    const el = innerRef.current, sheet = sheetRef.current
    if (!el || !sheet || typeof ResizeObserver === 'undefined') return
    const cs = getComputedStyle(sheet)
    const extra = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((a, k) => a + (parseFloat(cs[k]) || 0), 0)
    const ro = new ResizeObserver(() => setHeight(Math.ceil(el.offsetHeight + extra)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const [feedbackUser, setFeedbackUser] = useState(null) // null = closed
  const [muted, setMutedState] = useState(isMuted)
  const [calm, setCalm] = useState(reduceMotion)
  // colorblind-friendly colors (MgStage.jsx cbFix), beside Reduce Motion (owner 11-23: in the More tab) and in Settings
  const [cb, setCb] = useState(cbSafe)
  const flipCb = () => { setCbSafe(!cb); setCb(!cb) }
  const signedIn = useProgress().signedIn
  const isBucket = sport === 'bucket'

  const openFeedback = async () => {
    const { data } = supabase ? await supabase.auth.getSession() : { data: null }
    setFeedbackUser(data?.session?.user ?? false)
  }
  // leaving the page asks first in a live game; links that open a new tab don't leave
  const go = fn => () => { onClose(); guardLeave(fn) }
  const goOut = fn => () => { onClose(); fn() }

  if (feedbackUser !== null) {
    // closing it closes the whole menu: only onClose. Resetting feedbackUser here too re-mounted the menu sheet
    // while AnimatePresence was already exiting it, so its exit never finished and the More menu stayed stuck open
    return <FeedbackModal user={feedbackUser || null} isBucket={isBucket} onClose={onClose} />
  }

  const grab = <div className="ag-menu-grab" onPointerDown={startDrag} aria-hidden="true" />
  return createPortal(
    <motion.div className="ag-menu-overlay" {...overlayMotion} onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div ref={sheetRef} className={`ag-menu ag-menu--${sport}`} role="dialog" aria-label={view === 'howto' ? 'How to play' : view === 'pro' ? 'BAP Pro' : view === 'settings' ? 'Settings' : 'More'}
        {...sheetMotion(from)} {...dragProps}
        animate={{ y: 0, ...(height != null ? { height } : null), transition: { y: sheetMotion(from).animate.transition, height: reduce ? { duration: 0 } : SPRING_PANEL } }}>
        <div ref={innerRef}>
        {from === 'bottom' && grab}
        <div className="ag-menu-head bap-titlebar" onPointerDown={startDrag}>
          {view !== 'menu' && !(view === 'pro' && initialView === 'pro') && (
            <button className="bap-iconbtn" onClick={() => setView('menu')} aria-label="Back">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 5 8 12 15 19" /></svg>
            </button>
          )}
          <div className="bap-titlebar-txt">
            <span className="bap-eyebrow">{view === 'menu' ? 'BUILD-A-PLAYER' : 'MORE'}</span>
            <h2 className="bap-title ag-menu-title">{view === 'howto' ? 'How to play' : view === 'pro' ? 'BAP Pro' : view === 'settings' ? 'Settings' : 'More'}</h2>
          </div>
          <button className="bap-iconbtn" onClick={onClose} aria-label="Close"><IconClose size={18} /></button>
        </div>

        <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div key={view} custom={dir} variants={VIEW} initial="enter" animate="show" exit="leave">
        {view === 'settings' ? (
          <AppSettings signedIn={signedIn} onFeedback={openFeedback} onClose={onClose} />
        ) : view === 'pro' ? (
          <ProView onVault={go(() => nav('shop:vault'))} />
        ) : view === 'howto' ? (
          <div className="ag-steps">
            {STEPS.map((s, i) => (
              <div key={s.title} className="ag-step ag-pop" style={{ '--d': `${i * 60}ms` }}>
                <span className="ag-step-num">{i + 1}</span>
                <span className="ag-step-txt">
                  <span className="ag-step-title">{s.title}</span>
                  <span className="ag-step-body">{s.body}</span>
                </span>
              </div>
            ))}
            <button className="ag-btn ag-cta ag-pop" style={{ '--d': '260ms' }} onClick={go(() => nav('play'))}>START DRAFTING</button>
          </div>
        ) : (
          <>
            <SectionHead small>Play</SectionHead>
            <div className="bap-list ag-mlist">
              {/* website: the dock isn't on the game pages, so Home lives here too (Sign in and
                  BAP Pro are on Home's player card and the profile, not here: too many buttons) */}
              {!IS_APP && <Row tone="mint" Icon={IconHome} title="Home" onClick={go(() => nav('home'))} />}
              <Row tone="mint" Icon={IconTarget} title="Practice" end="MINI GAMES" onClick={go(() => nav('mglab'))} />
              {/* Depth Chart left Home for Final Drive (owner 11-30): the app has no website footer, so it's here */}
              {sport === 'nfl' && <Row tone="mint" Icon={IconClipboard} title="Depth Chart" end="MINI GAME" onClick={go(() => nav('depth-chart'))} />}
              <Row tone="mint" Icon={IconStar} title="Builder Pass" onClick={go(() => nav('pass'))} />
              {(isPro() || sellsHere()) && <Row tone="gold" Icon={IconCrown} title="BAP Pro" end={isPro() ? 'ACTIVE' : '+50% COINS'} onClick={() => setView('pro')} />}
            </div>
            <SectionHead small>Community</SectionHead>
            <div className="bap-list ag-mlist">
              <Row tone="purple" Icon={IconFlame} title="Patch notes" end={WHATS_NEW.date} onClick={go(() => nav('whatsnew'))} />
              <Row tone="purple" Icon={IconChat} title="Feedback" end="IDEAS & BUGS" onClick={openFeedback} />
              <Row tone="ink" Icon={IconX} title="Follow" end="@BUILD_A_PLAYER" onClick={goOut(() => window.open('https://x.com/Build_A_Player', '_blank'))} />
              <Row tone="discord" Icon={IconDiscord} title="Discord" onClick={goOut(() => window.open('https://discord.gg/zdZBu2VjUD', '_blank'))} />
            </div>
            <SectionHead small>Settings</SectionHead>
            <div className="bap-list ag-mlist">
            <button className={`ag-row-btn${muted ? ' ag-sound--off' : ''}`} onClick={() => { setMuted(!muted); setMutedState(!muted) }}>
              <span className="ag-sound-lbl">SOUND</span>
              <span className="ag-sound-switch"><span className="ag-sound-knob" /></span>
              <span className="ag-sound-state">{muted ? 'OFF' : 'ON'}</span>
            </button>
            <button className={`ag-row-btn${calm ? '' : ' ag-sound--off'}`} role="switch" aria-checked={calm} onClick={() => { setReduceMotion(!calm); setCalm(!calm) }}>
              <span className="ag-sound-lbl">REDUCE MOTION</span>
              <span className="ag-sound-switch"><span className="ag-sound-knob" /></span>
              <span className="ag-sound-state">{calm ? 'ON' : 'OFF'}</span>
            </button>
            <button className={`ag-row-btn${cb ? '' : ' ag-sound--off'}`} role="switch" aria-checked={cb} onClick={flipCb}>
              <span className="ag-sound-lbl">COLORBLIND MODE</span>
              <span className="ag-sound-switch"><span className="ag-sound-knob" /></span>
              <span className="ag-sound-state">{cb ? 'ON' : 'OFF'}</span>
            </button>
            <button className="ag-row-btn" onClick={() => setView('settings')}>
              <IconGear size={18} /><span className="ag-sound-lbl">SETTINGS · HELP · ACCOUNT</span>
            </button>
            {/* testing tool: only in a local dev build, never for players */}
            {import.meta.env.DEV && IS_APP && (
              <button className="ag-row-btn" onClick={go(() => nav('soundlab'))}>
                <IconPlay size={18} /><span className="ag-sound-lbl">SOUND LAB · PICK THE SOUNDS</span>
              </button>
            )}
            {!IS_APP && (
              <button className="ag-row-btn" onClick={go(() => nav('wiki'))}>
                <IconDoc size={19} /><span className="ag-sound-lbl">PLAYER WIKI</span>
              </button>
            )}
            </div>
            <div className="ag-menu-links">
              <button onClick={go(() => { window.location.href = '/privacy' })}><IconShield size={15} /> Privacy</button>
              <button onClick={go(() => { window.location.href = '/terms' })}><IconDoc size={15} /> Terms</button>
              <button onClick={go(() => nav('about'))}><IconInfo size={15} /> About</button>
            </div>
          </>
        )}
        </motion.div>
        </AnimatePresence>
        {from === 'top' && grab}
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  )
}
