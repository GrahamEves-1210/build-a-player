import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { supabase } from '../../../lib/supabase'
import FeedbackModal from '../../FeedbackModal'
import { isMuted, setMuted, hapticsOff, setHapticsOff, haptic, sfx } from '../../../lib/juice'
import { reduceMotion, setReduceMotion, cbSafe, setCbSafe } from '../../../lib/settings'
import { sellsHere } from '../../../lib/storefront'
import { isPro, useProgress } from '../../../lib/progress'
import { WHATS_NEW } from '../../../lib/whatsNew'
import { SIMPLE_JERSEYS_KEY } from '../../../lib/jerseyArt'
import { CLASSIC_HOME_SWITCH, classicHome, setClassicHome } from '../../../lib/homeLook'
import { getUsername } from '../../../lib/discord'
import { guardLeave } from '../../../lib/liveLock'
import { EASE_OUT } from '../../../lib/motion'
import { Toggle, Line, ResetEmail, AlertsView, HelpView, notifsOn } from '../AppSettings'
import { ProView } from '../AppMenu'
import DeleteAccount from '../../DeleteAccount'
import { AvatarBadge, NameTag } from '../NameTag'
import { IconCrown, IconProfile } from '../icons'
import { DrawerSheet, SkewButton, Chev } from './kit'
import '../menu-v2.css'
import '../pass.css'
import './more.css'

// The app's More sheet on UI2 (phase 2, owner 12-17): the HUD's menu key opens it, in the notched drawer. The same
// contents as before (AppMenu.jsx, cleaned up 12-17): the player first (a Guest signs in here, the screen's one
// primary key), BAP Pro, the reset email; the settings; the game's other screens; support; Privacy, Terms, About and
// Sign out quiet at the foot, Delete account under them. Pro, Help and Notifications open in place, with a back key.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const TITLE = { pro: 'BAP PRO', help: 'HELP', alerts: 'NOTIFICATIONS' }
const VIEW = {
  enter: d => ({ opacity: 0, x: d * 18 }),
  show: { opacity: 1, x: 0, transition: { duration: 0.22, ease: EASE_OUT } },
  leave: d => ({ opacity: 0, x: d * -18, transition: { duration: 0.14 } }),
}

function Head({ children }) {
  return <h3 className="u2m-head"><span>{children}</span><i aria-hidden="true" /></h3>
}

export default function MoreSheet({ sport, onClose, initialView = 'menu' }) {
  // the drawer animates out on its own, then the dock forgets it (AppTabBar unmounts it on onClose)
  const [shown, setShown] = useState(true)
  const closing = useRef(false)
  const close = () => { if (closing.current) return; closing.current = true; setShown(false); setTimeout(onClose, 300) }
  const [view, setViewNow] = useState(initialView)   // 'menu' | 'pro' | 'help' | 'alerts'
  const [dir, setDir] = useState(1)
  const bodyRef = useRef(null)
  const setView = v => { setDir(v === 'menu' ? -1 : 1); setViewNow(v); bodyRef.current?.scrollTo({ top: 0 }) }
  const [feedbackUser, setFeedbackUser] = useState(null)   // null = closed
  const [muted, setMutedState] = useState(isMuted)
  const [haptics, setHaptics] = useState(() => !hapticsOff())
  const [calm, setCalm] = useState(reduceMotion)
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
  const p = useProgress()
  const { signedIn, user } = p
  const name = signedIn ? getUsername(user) : null
  const lvl = p.lvl?.level ?? 1

  const replay = () => { close(); setTimeout(() => window.dispatchEvent(new CustomEvent('bap:tutorial')), 250) }
  const openFeedback = async () => {
    const { data } = supabase ? await supabase.auth.getSession() : { data: null }
    setFeedbackUser(data?.session?.user ?? false)
  }
  // leaving the page asks first in a live game; links that open a new tab don't leave
  const go = fn => () => { close(); guardLeave(fn) }
  const goOut = fn => () => { close(); fn() }
  const signIn = () => { onClose(); window.dispatchEvent(new CustomEvent('bap:auth')) }

  if (feedbackUser !== null) {
    // closing it closes the whole sheet (only onClose: see AppMenu.jsx)
    return <FeedbackModal user={feedbackUser || null} isBucket={sport === 'bucket'} onClose={onClose} />
  }

  return (
    <DrawerSheet open={shown} onClose={close} title={TITLE[view] ?? 'MORE'} className="u2m" bodyRef={bodyRef}>
      <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div key={view} className="u2m-view" custom={dir} variants={VIEW} initial="enter" animate="show" exit="leave">
          {view !== 'menu' && !(view === 'pro' && initialView === 'pro') && (
            <button type="button" className="u2m-back" onClick={() => { sfx('tap'); setView('menu') }}>
              <Chev dir="left" /><span>MORE</span>
            </button>
          )}
          {view === 'alerts' ? (
            <AlertsView />
          ) : view === 'help' ? (
            <div className="u2m-help"><HelpView /></div>
          ) : view === 'pro' ? (
            <ProView onVault={go(() => nav('shop:vault'))} />
          ) : (
            <>
              {/* the player: the card row opens the profile; a Guest's signs in */}
              {signedIn ? (
                <button type="button" className="u2m-me u2-press" onPointerDown={() => haptic('light')} onClick={go(() => nav('profile'))} aria-label={`${name || 'Profile'}, level ${lvl}. Profile`}>
                  <span className="u2m-ring"><AvatarBadge self name={name} size={50} /></span>
                  <span className="u2m-who">
                    <b className="u2m-name"><NameTag self name={name} plate={false} link={false} /></b>
                    <span className="u2m-lvl">LV. {lvl}<em>{(p.lvl?.title || '').toUpperCase()}</em></span>
                  </span>
                  <span className="u2m-go">PROFILE <Chev dir="right" /></span>
                </button>
              ) : (
                <div className="u2m-me is-guest">
                  <span className="u2m-ring"><IconProfile size={28} /></span>
                  <span className="u2m-who"><b className="u2m-name">Guest</b><span className="u2m-lvl">LV. {lvl}</span></span>
                  <SkewButton variant="primary" size="sm" className="u2m-signin" onClick={signIn}>SIGN IN</SkewButton>
                </div>
              )}
              <div className="u2m-panel">
                {(isPro() || sellsHere()) && (
                  <button type="button" className="bap-row mm-row u2m-pro" onClick={() => { sfx('tap'); setView('pro') }}>
                    <span className="bap-row-title"><IconCrown size={18} /> BAP Pro</span>
                    <span className="mm-end">{isPro() && <small className="is-accent">ACTIVE</small>}<Chev dir="right" className="mm-chev" /></span>
                  </button>
                )}
                {signedIn && <ResetEmail />}
              </div>

              <Head>Settings</Head>
              <div className="u2m-panel">
                <Toggle label="Sound" on={!muted} onFlip={v => { setMuted(!v); setMutedState(!v); window.dispatchEvent(new CustomEvent('bap:sound')) }} />
                <Toggle label="Haptics" on={haptics} onFlip={v => { setHapticsOff(!v); setHaptics(v); if (v) haptic('medium') }} />
                <Toggle label="Reduce motion" on={calm} onFlip={v => { setReduceMotion(v); setCalm(v) }} />
                <Toggle label="Colorblind mode" on={cb} onFlip={v => { setCbSafe(v); setCb(v) }} />
                <Toggle label="Retro mini games" on={retro} onFlip={flipRetro} />
                <Toggle label="Simple jerseys" on={simple} onFlip={flipSimple} />
                {CLASSIC_HOME_SWITCH && <Toggle label="Classic Home" on={oldHome} onFlip={v => { setClassicHome(v); setOldHome(v) }} />}
                <Line label="Notifications" value={`${alertsOn} ON`} onClick={() => setView('alerts')} />
                <Line label="Replay the tutorial" onClick={replay} />
                {/* testing tool: only in a local dev build, never for players */}
                {import.meta.env.DEV && <Line label="Sound lab" onClick={go(() => nav('soundlab'))} />}
              </div>

              <Head>Game</Head>
              <div className="u2m-panel">
                <Line label="Practice" onClick={go(() => nav('mglab'))} />
                {sport === 'nfl' && <Line label="Depth Chart" onClick={go(() => nav('depth-chart'))} />}
                <Line label="Patch notes" value={WHATS_NEW.date} onClick={go(() => nav('whatsnew'))} />
              </div>

              <Head>Support</Head>
              <div className="u2m-panel">
                <Line label="Help" onClick={() => setView('help')} />
                <Line label="Contact us" onClick={openFeedback} />
                <Line label="Discord" onClick={goOut(() => window.open('https://discord.gg/zdZBu2VjUD', '_blank'))} />
                <Line label="Follow on X" onClick={goOut(() => window.open('https://x.com/Build_A_Player', '_blank'))} />
              </div>

              <div className="mm-quiet u2m-quiet">
                <button type="button" onClick={go(() => { window.location.href = '/privacy' })}>Privacy</button>
                <button type="button" onClick={go(() => { window.location.href = '/terms' })}>Terms</button>
                <button type="button" onClick={go(() => nav('about'))}>About</button>
                {signedIn && <button type="button" onClick={async () => { await supabase?.auth.signOut().catch(() => {}); onClose() }}>Sign out</button>}
              </div>
              {signedIn && <div className="mm-delete u2m-delete"><DeleteAccount onDeleted={onClose} /></div>}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </DrawerSheet>
  )
}
