import { useEffect, useLayoutEffect, useRef, useState, lazy, Suspense } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { track } from '../../lib/track'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabase'
import FeedbackModal from '../FeedbackModal'
import { isMuted, setMuted, hapticsOff, setHapticsOff, haptic } from '../../lib/juice'
import { reduceMotion, setReduceMotion, cbSafe, setCbSafe } from '../../lib/settings'
import { IS_APP, PLAY_BILLING } from '../../lib/platform'
import { proSale } from '../../lib/pass'
import { dayKey } from '../../lib/progress'
import { useStorePrices, PRO_PLAN_ID } from '../../lib/iap'
import { openCheckout, openBillingPortal, billingDue, restorePro, PRO_PRICE, perMonth } from '../../lib/webCheckout'
import { sellsHere } from '../../lib/storefront'
import { isPro } from '../../lib/progress'
import { IconClose, IconCrown } from './icons'
import './menu-v2.css'
import { SectionHead } from '../ui/Bap'
import { WHATS_NEW } from '../../lib/whatsNew'
import { useProgress } from '../../lib/progress'
import { Toggle, Line, ResetEmail, AlertsView, HelpView, notifsOn } from './AppSettings'
import DeleteAccount from '../DeleteAccount'
import { SIMPLE_JERSEYS_KEY } from '../../lib/jerseyArt'
import { CLASSIC_HOME_SWITCH, classicHome, setClassicHome } from '../../lib/homeLook'
import { getUsername } from '../../lib/discord'
import { guardLeave } from '../../lib/liveLock'
import './pass.css'
import { useSheetDrag, sheetMotion, overlayMotion } from './Sheet'
import { EASE_OUT, SPRING_PANEL, useReducedMotionApp } from '../../lib/motion'

// The More sheet (the gear on Home and on the build and sim bar): one list, the player first, then the settings, the
// game's other screens and support, with Privacy, Terms and About quiet at the foot (owner 12-17: "so busy and
// repetetive"). Pro, Help and Notifications open in place.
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
  ['No ads', 'On the website'],
  ['+50% coins', 'Seasons, the Trait Auction and Blacktop, on top of Coin Rush'],
  ['The Pro Vault', 'Diamond, Pro Aura, Pro Holo and Supernova'],
  ['Double the daily drop', null],
  ['Pro badge and Discord role', 'Link Discord on the profile'],
]

export function ProView({ onVault }) {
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
    else if (r === 'none') setErr('No Pro membership on this account. If you paid on another account, sign in to that one.')
    else if (r === 'error') setErr('That didn\'t work. Try again in a minute.')
  }
  return (
    <div className="ag-pro-view">
      <div className={`ag-pro-hero ag-pop${pro ? ' is-on' : ''}`}>
        <span className="ag-pro-crown"><IconCrown size={30} /></span>
        {!IS_APP && <b>BAP PRO</b>}   {/* (the app's sheet is already titled BAP PRO right above this card) */}
        <span>{pro ? 'Active' : due ? 'Paused — the last payment didn\'t go through.' : 'Cancel anytime'}</span>
      </div>
      {!pro && !due && sellsHere() && (
        <div className="ag-pro-plans" role="radiogroup" aria-label="Plan">
          <button role="radio" aria-checked={plan === 'month'} className={`ag-pro-plan${plan === 'month' ? ' is-on' : ''}`} onClick={() => setPlan('month')}>
            {/* Black Friday (lib/pass.js PRO_SALE's days): the first month half off on Stripe; Google Play has no sale */}
            {!PLAY_BILLING && proSale(dayKey()) && <i className="is-sale">FIRST MONTH 50% OFF</i>}
            <small>MONTHLY</small><b>{price.month}</b><span>{!PLAY_BILLING && proSale(dayKey()) ? 'a month after your first' : 'a month'}</span>
          </button>
          <button role="radio" aria-checked={plan === 'year'} className={`ag-pro-plan${plan === 'year' ? ' is-on' : ''}`} onClick={() => setPlan('year')}>
            <i>MOST POPULAR</i><small>YEARLY</small>
            {leadMo
              ? <><b>{yearMo}</b><span>a month, billed {price.year} yearly, save {PRO_PRICE.save}</span></>
              : <><b>{price.year}</b><span>a year{yearMo ? ` (${yearMo}/mo)` : ''}, save {PRO_PRICE.save}</span></>}
          </button>
        </div>
      )}
      <ul className="ag-pro-perks">
        {PRO_PERKS.map(([t, d]) => (
          <li key={t} className="ag-pro-perk"><b>{t}</b>{d && <> <small>{d}</small></>}</li>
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


function AppMenuWeb({ sport, onClose, initialView = 'menu' }) {
  const [view, setViewNow] = useState(initialView)       // 'menu' | 'pro' | 'help' | 'alerts'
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
  const [haptics, setHaptics] = useState(() => !hapticsOff())
  const [calm, setCalm] = useState(reduceMotion)
  // colorblind-friendly colors: grades, wins and losses, and the mini games' two teams one light, one dark (MgStage.jsx cbFix)
  const [cb, setCb] = useState(cbSafe)
  // Retro mini games (the default): the pixel look with scanlines; off is the clean look. MgStage.jsx reads it per game
  const [retro, setRetro] = useState(() => { try { return localStorage.getItem('bap_mg_pixel') !== '0' } catch { return true } })
  const flipRetro = v => { try { if (v) { localStorage.removeItem('bap_mg_pixel'); localStorage.removeItem('bap_mg_pixel_pt'); localStorage.removeItem('bap_mg_tex') } else { localStorage.setItem('bap_mg_pixel', '0'); localStorage.setItem('bap_mg_tex', '') } } catch {}; setRetro(v) }
  // Simple jerseys: the flat 2D drawing (lib/jerseyArt.js); every picture is drawn again, so it reloads
  const [simple, setSimple] = useState(() => { try { return localStorage.getItem(SIMPLE_JERSEYS_KEY) === '1' } catch { return false } })
  const flipSimple = v => { try { localStorage.setItem(SIMPLE_JERSEYS_KEY, v ? '1' : '0') } catch { /* */ } setSimple(v); setTimeout(() => window.location.reload(), 250) }
  const [oldHome, setOldHome] = useState(classicHome)
  const [alertsOn, setAlertsOn] = useState(notifsOn)
  useEffect(() => { if (view === 'menu') setAlertsOn(notifsOn()) }, [view])
  const replay = () => { onClose(); setTimeout(() => window.dispatchEvent(new CustomEvent('bap:tutorial')), 250) }
  const { signedIn, user } = useProgress()
  const name = signedIn ? getUsername(user) : null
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
      <motion.div ref={sheetRef} className={`ag-menu ag-menu--${sport}`} role="dialog" aria-label={{ pro: 'BAP Pro', help: 'Help', alerts: 'Notifications' }[view] ?? 'More'}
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
            <h2 className="bap-title ag-menu-title">{{ pro: 'BAP Pro', help: 'Help', alerts: 'Notifications' }[view] ?? 'More'}</h2>
          </div>
          <button className="bap-iconbtn" onClick={onClose} aria-label="Close"><IconClose size={18} /></button>
        </div>

        <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div key={view} custom={dir} variants={VIEW} initial="enter" animate="show" exit="leave">
        {view === 'alerts' ? (
          <AlertsView />
        ) : view === 'help' ? (
          <HelpView />
        ) : view === 'pro' ? (
          <ProView onVault={go(() => nav('shop:vault'))} />
        ) : (
          <div className="mm-cols"><div className="mm-col">
            {/* the player first: who's signed in (a guest signs in here), the Pro membership, the reset email */}
            <div className="bap-list mm-list">
              {signedIn
                ? <Line label={name || 'Profile'} value="PROFILE" onClick={go(() => nav('profile'))} />
                : <Line label="Guest" value="SIGN IN" valueTone="accent" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('bap:auth')) }} />}
              {(isPro() || sellsHere()) && <Line label="BAP Pro" tone="gold" value={isPro() ? 'ACTIVE' : null} onClick={() => setView('pro')} />}
              {signedIn && <ResetEmail />}
            </div>
            <SectionHead small>Settings</SectionHead>
            <div className="bap-list mm-list">
              <Toggle label="Sound" on={!muted} onFlip={v => { setMuted(!v); setMutedState(!v); window.dispatchEvent(new CustomEvent('bap:sound')) }} />
              {IS_APP && <Toggle label="Haptics" on={haptics} onFlip={v => { setHapticsOff(!v); setHaptics(v); if (v) haptic('medium') }} />}
              <Toggle label="Reduce motion" on={calm} onFlip={v => { setReduceMotion(v); setCalm(v) }} />
              <Toggle label="Colorblind mode" on={cb} onFlip={v => { setCbSafe(v); setCb(v) }} />
              <Toggle label="Retro mini games" on={retro} onFlip={flipRetro} />
              <Toggle label="Simple jerseys" on={simple} onFlip={flipSimple} />
              {CLASSIC_HOME_SWITCH && <Toggle label="Classic Home" on={oldHome} onFlip={v => { setClassicHome(v); setOldHome(v) }} />}
              {IS_APP && <Line label="Notifications" value={`${alertsOn} ON`} onClick={() => setView('alerts')} />}
              <Line label="Replay the tutorial" onClick={replay} />
              {/* testing tool: only in a local dev build, never for players */}
              {import.meta.env.DEV && IS_APP && <Line label="Sound lab" onClick={go(() => nav('soundlab'))} />}
            </div>
          </div><div className="mm-col">
            <SectionHead small>Game</SectionHead>
            <div className="bap-list mm-list">
              <Line label="Practice" onClick={go(() => nav('mglab'))} />
              {/* Depth Chart left Home for Final Drive (owner 11-30): the app has no website footer, so it's here */}
              {sport === 'nfl' && <Line label="Depth Chart" onClick={go(() => nav('depth-chart'))} />}
              <Line label="Patch notes" value={WHATS_NEW.date} onClick={go(() => nav('whatsnew'))} />
              {!IS_APP && <Line label="Player wiki" onClick={go(() => nav('wiki'))} />}
            </div>
            <SectionHead small>Support</SectionHead>
            <div className="bap-list mm-list">
              <Line label="Help" onClick={() => setView('help')} />
              <Line label="Contact us" onClick={openFeedback} />
              <Line label="Discord" onClick={goOut(() => window.open('https://discord.gg/zdZBu2VjUD', '_blank'))} />
              <Line label="Follow on X" onClick={goOut(() => window.open('https://x.com/Build_A_Player', '_blank'))} />
            </div>
            <div className="mm-quiet">
              <button onClick={go(() => { window.location.href = '/privacy' })}>Privacy</button>
              <button onClick={go(() => { window.location.href = '/terms' })}>Terms</button>
              <button onClick={go(() => nav('about'))}>About</button>
              {signedIn && <button onClick={async () => { await supabase?.auth.signOut().catch(() => {}); onClose() }}>Sign out</button>}
            </div>
            {signedIn && <div className="mm-delete"><DeleteAccount onDeleted={onClose} /></div>}
          </div></div>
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

// the app: UI2's More sheet (ui2/MoreSheet.jsx, owner 12-17), the same contents in the notched drawer
const MoreSheet = IS_APP ? lazy(() => import('./ui2/MoreSheet')) : null
export default function AppMenu(props) {
  return IS_APP ? <Suspense fallback={null}><MoreSheet {...props} /></Suspense> : <AppMenuWeb {...props} />
}
