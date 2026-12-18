import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useProgress, ownsXmasBundle, walletOpen } from '../../lib/progress'
import { openCheckout } from '../../lib/webCheckout'
import { xmasBundleOn, XMAS_PACK, XMAS_COINS, XMAS_USD } from '../../lib/xmasBundle'
import { IS_APP } from '../../lib/platform'
import { getUsername } from '../../lib/discord'
import { sfx, haptic } from '../../lib/juice'   // (the coin-pack sound plays on its own: progress.js bap:coinpack)
import { AvatarBadge, NameTag } from './NameTag'
import StageBackdrop from './StageBackdrop'
import { useSheetDrag, sheetMotion, overlayMotion } from './Sheet'
import './xmas-bundle.css'

// The Exclusive Christmas Bundle's pieces on the website (rules, dates and the purchase: lib/xmasBundle.js): the small
// banner over Home's MORE WAYS TO PLAY, the Shop's featured row, the sheet both open (a look at the two exclusives and
// BUY), and the moment the two looks unlock after the checkout. Nothing of it shows in the app.

const PRICE = `$${XMAS_USD.toFixed(2)}`
const COINS = XMAS_COINS.toLocaleString('en-US')
const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

// the bundle's state, re-read on every wallet change (the looks are owned once the coins are collected)
function useBundle() {
  useProgress()
  return { on: !IS_APP && xmasBundleOn(), owned: ownsXmasBundle() }
}

// the strip: the Holiday Goat, the name, what's in it, a window onto Christmas Night, the price
function Strip({ owned = false, onClick }) {
  return (
    <button type="button" className={`xb-strip${owned ? ' is-owned' : ''}`} onClick={onClick}
      aria-label={`Exclusive Christmas Bundle: ${COINS} coins, the Holiday Goat avatar and the Christmas Night stage, ${owned ? 'owned' : PRICE}`}>
      <span className="xb-strip-av" aria-hidden="true"><AvatarBadge cos={{ avatar: 'av-xmas-goat' }} name="G" size={42} /></span>
      <span className="xb-strip-txt">
        <b>EXCLUSIVE CHRISTMAS BUNDLE</b>
        <small>{COINS} COINS + 2 EXCLUSIVES</small>
      </span>
      <span className="xb-strip-view" aria-hidden="true" />
      <span className="xb-strip-price">{owned ? 'OWNED' : PRICE}</span>
    </button>
  )
}

// a look at it: the stage with the avatar and the player's name in front, what comes in it, BUY
export function XmasSheet({ open, onClose }) {
  const p = useProgress()
  const { owned } = useBundle()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const { startDrag, dragProps, tap } = useSheetDrag('bottom', onClose)
  const name = getUsername(p.user) || 'Guest'
  useEffect(() => { if (open) setNote('') }, [open])
  useEffect(() => {
    if (!open) return undefined
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  const buy = async () => {
    if (busy || owned) return
    if (!walletOpen()) { sfx('tap'); signIn(); return }
    setBusy(true); setNote(''); sfx('tap'); haptic('light')
    try {
      const r = await openCheckout('coins', { pack: XMAS_PACK })
      if (r === 'error') setNote("Couldn't open checkout. Try again.")
    } finally { setBusy(false) }
  }
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div key="xb" className="sh-sheet-overlay xb-overlay" {...overlayMotion} onClick={e => e.target === e.currentTarget && onClose()}>
          <motion.div className="sh-sheet xb-sheet" role="dialog" aria-label="Exclusive Christmas Bundle" {...sheetMotion('bottom')} {...dragProps}>
            <div className="sh-grab" onClick={tap(onClose)} onPointerDown={startDrag} />
            <div className="xb-stage">
              <StageBackdrop id="stg-xmas" />
              <span className="xb-stage-who"><AvatarBadge cos={{ avatar: 'av-xmas-goat' }} name={name} size={60} /><NameTag self name={name} className="xb-stage-name" /></span>
            </div>
            <span className="xb-kicker">EXCLUSIVE, ON SALE THROUGH JAN 1</span>
            <h2 className="xb-title">Exclusive Christmas Bundle</h2>
            <ul className="xb-list">
              <li><span className="xb-ico"><AvatarBadge cos={{ avatar: 'av-xmas-goat' }} name="G" size={38} /></span><b>HOLIDAY GOAT</b><small>AVATAR</small></li>
              <li><span className="xb-ico xb-ico--stage" aria-hidden="true" /><b>CHRISTMAS NIGHT</b><small>BUILD STAGE</small></li>
              <li><span className="xb-ico"><span className="coin-ico" aria-hidden="true" /></span><b>{COINS} COINS</b><small>TO SPEND IN THE SHOP</small></li>
            </ul>
            <p className="xb-blurb">The two looks are not sold anywhere else and stay on the account for good. One bundle per account.</p>
            {owned ? (
              <div className="sh-sheet-row">
                <button className="sh-equip is-on" onClick={() => { sfx('tap'); onClose(); nav('locker') }}>OWNED, OPEN THE LOCKER</button>
              </div>
            ) : (
              <div className="sh-sheet-row">
                <button className="sh-equip xb-buy" onClick={buy} disabled={busy}>
                  {busy ? <span className="bt-dots bt-dots--btn" aria-label="Working"><i /><i /><i /></span> : <>BUY {PRICE}</>}
                </button>
              </div>
            )}
            <p className="sh-hint">{note || (owned ? `${name} owns the bundle.` : walletOpen() ? 'Paid through Stripe.' : 'Sign in to buy.')}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

// Back from the checkout: the coins are collected and the two looks unlock (lib/progress.js, 'bap:xmasbundle')
function Unlocked() {
  const [show, setShow] = useState(false)
  const t = useRef(0)
  useEffect(() => {
    const fn = () => { setShow(true); clearTimeout(t.current); t.current = setTimeout(() => setShow(false), 2600) }
    window.addEventListener('bap:xmasbundle', fn)
    return () => { window.removeEventListener('bap:xmasbundle', fn); clearTimeout(t.current) }
  }, [])
  if (!show) return null
  return createPortal(
    <div className="sh-bought" style={{ '--rar': '#f2c94c' }} onClick={() => setShow(false)}>
      <div className="sh-bought-card xb-bought">
        <span className="ag-eyebrow sh-bought-in">UNLOCKED</span>
        <span className="sh-bought-in"><AvatarBadge cos={{ avatar: 'av-xmas-goat' }} name="G" size={72} /></span>
        <span className="sh-bought-name sh-bought-in">Holiday Goat</span>
        <span className="xb-bought-sub sh-bought-in">CHRISTMAS NIGHT STAGE, {COINS} COINS</span>
      </div>
    </div>,
    document.body,
  )
}

// Home (website): the banner over MORE WAYS TO PLAY, Dec 24 to Jan 1, until the account owns it
export function XmasHomeBanner() {
  const { on, owned } = useBundle()
  const [open, setOpen] = useState(false)
  if (IS_APP) return null
  return (
    <>
      {on && !owned && <div className="xb-home"><Strip onClick={() => { sfx('tap'); setOpen(true) }} /></div>}
      <XmasSheet open={open} onClose={() => setOpen(false)} />
      <Unlocked />
    </>
  )
}

// the Shop's Featured (website): the bundle first while it's on sale (OWNED once bought)
export function XmasShopFeature() {
  const { on, owned } = useBundle()
  const [open, setOpen] = useState(false)
  if (!on) return null
  return (
    <section className="s2-block xb-shop">
      <header className="s2-head"><h2>LIMITED TIME</h2><span className="s2-head-end">THROUGH JAN 1</span></header>
      <Strip owned={owned} onClick={() => { sfx('tap'); setOpen(true) }} />
      <XmasSheet open={open} onClose={() => setOpen(false)} />
    </section>
  )
}
