import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useProgress, ownsXmasBundle, walletOpen } from '../../lib/progress'
import { openCheckout } from '../../lib/webCheckout'
import { xmasBundleOn, XMAS_PACK, XMAS_COINS, XMAS_USD } from '../../lib/xmasBundle'
import { IS_APP } from '../../lib/platform'
import { getUsername } from '../../lib/discord'
import { sfx, haptic } from '../../lib/juice'   // (the coin-pack sound plays on its own: progress.js bap:coinpack)
import { AvatarBadge } from './NameTag'
import StageBackdrop from './StageBackdrop'
import { useSheetDrag, sheetMotion, overlayMotion } from './Sheet'
import './xmas-bundle.css'

// The Christmas Bundle Exclusive's pieces on the website (rules, dates and the purchase: lib/xmasBundle.js): the banner
// over Home's MORE WAYS TO PLAY, the Shop's featured card, the sheet both open (Christmas Night full width, what's in
// it, BUY on the site's primary key), and the moment the two looks unlock after the checkout. Nothing shows in the app.

const PRICE = `$${XMAS_USD.toFixed(2)}`
const COINS = XMAS_COINS.toLocaleString('en-US')
const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

// the bundle's state, re-read on every wallet change (the looks are owned once the coins are collected)
function useBundle() {
  useProgress()
  return { on: !IS_APP && xmasBundleOn(), owned: ownsXmasBundle() }
}

const DATES = 'THROUGH JAN 1'   // (on sale from the push, owner 12-18)
const ART = "url('/stages/xmas.webp')"

// Home's banner: Christmas Night itself behind it (the tree and the lit decks on the right), the Holiday Goat, the
// name, what's in it and the price on the site's primary key. A computer: one row; a phone: the art over a bar.
function Banner({ onClick }) {
  return (
    <button type="button" className="xb-ban" onClick={onClick}
      aria-label={`Christmas Bundle Exclusive, ${DATES}: the Holiday Goat avatar, the Christmas Night stage and ${COINS} coins, ${PRICE}`}>
      <span className="xb-ban-art" aria-hidden="true" style={{ backgroundImage: ART }} />
      <span className="xb-ban-av" aria-hidden="true"><AvatarBadge cos={{ avatar: 'av-xmas-goat' }} name="G" size={84} /></span>
      <span className="xb-ban-txt">
        <small className="xb-ban-when">LIMITED TIME · {DATES}</small>
        <b>CHRISTMAS BUNDLE EXCLUSIVE</b>
        <span className="xb-ban-in"><span className="xb-ban-long">HOLIDAY GOAT AVATAR · CHRISTMAS NIGHT STAGE · </span><span className="xb-ban-short">2 EXCLUSIVES + </span><i>{COINS} COINS</i></span>
      </span>
      <span className="xb-price">{PRICE}</span>
    </button>
  )
}

// the Shop's Featured: a deal card like TODAY'S DEALS' big one (the look on top, the name and price under it)
function ShopCard({ owned, onClick }) {
  return (
    <button type="button" className={`s2-feature xb-card${owned ? ' is-owned' : ''}`} onClick={onClick}
      aria-label={`Christmas Bundle Exclusive: the Holiday Goat avatar, the Christmas Night stage and ${COINS} coins, ${owned ? 'owned' : PRICE}`}>
      <span className="xb-card-stage" aria-hidden="true" style={{ backgroundImage: ART }}>
        <span className="xb-card-av"><AvatarBadge cos={{ avatar: 'av-xmas-goat' }} name="G" size={76} /></span>
        <span className="xb-coins"><span className="coin-ico" />{COINS}</span>
      </span>
      <span className="xb-card-info">
        <span className="xb-card-txt">
          <span className="s2-feature-rar">BUNDLE, ONE PER ACCOUNT</span>
          <span className="s2-feature-name">Christmas Bundle Exclusive</span>
          <span className="xb-card-in">Holiday Goat avatar · Christmas Night stage · {COINS} coins</span>
        </span>
        {owned ? <span className="s2-own is-on">OWNED</span> : <span className="xb-price">{PRICE}</span>}
      </span>
    </button>
  )
}

// a look at it: Christmas Night full width with the Holiday Goat and the coins on it, what comes in it, BUY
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
          <motion.div className="sh-sheet s2-sheet xb-sheet" role="dialog" aria-label="Christmas Bundle Exclusive" {...sheetMotion('bottom')} {...dragProps}>
            <div className="sh-grab" onClick={tap(onClose)} onPointerDown={startDrag} />
            <div className="xb-hero">
              <StageBackdrop id="stg-xmas" />
              <span className="xb-hero-av" aria-hidden="true"><AvatarBadge cos={{ avatar: 'av-xmas-goat' }} name="G" size={88} /></span>
              <span className="xb-coins xb-coins--hero"><span className="coin-ico" />{COINS} COINS</span>
            </div>
            <span className="sh-sheet-rar xb-when">LIMITED TIME · {DATES}</span>
            <h2 className="sh-sheet-name xb-title">Christmas Bundle Exclusive</h2>
            <ul className="xb-list" aria-label="In the bundle">
              <li><span className="xb-ico"><AvatarBadge cos={{ avatar: 'av-xmas-goat' }} name="G" size={42} /></span><b>HOLIDAY GOAT</b><small>AVATAR</small></li>
              <li><span className="xb-ico xb-ico--stage" aria-hidden="true" style={{ backgroundImage: ART }} /><b>CHRISTMAS NIGHT</b><small>BUILD STAGE</small></li>
              <li><span className="xb-ico"><span className="coin-ico" aria-hidden="true" /></span><b>{COINS} COINS</b><small /></li>
            </ul>
            <p className="sh-sheet-blurb xb-blurb">The Holiday Goat and Christmas Night are sold only in this bundle and stay on the account for good. One bundle per account.</p>
            {owned ? (
              <div className="sh-sheet-row">
                <button className="sh-equip is-on" onClick={() => { sfx('tap'); onClose(); nav('locker') }}>OWNED · OPEN THE LOCKER</button>
              </div>
            ) : (
              <div className="sh-sheet-row">
                <button className="xb-buy" onClick={buy} disabled={busy}>
                  {busy ? <span className="bt-dots bt-dots--btn" aria-label="Working"><i /><i /><i /></span> : <>BUY<b>{PRICE}</b></>}
                </button>
              </div>
            )}
            <p className="sh-hint xb-hint">{note || (owned ? `${name} owns the bundle.` : walletOpen() ? 'Paid through Stripe. On sale through Jan 1.' : 'Sign in to buy. On sale through Jan 1.')}</p>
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
      {on && !owned && <div className="xb-home"><Banner onClick={() => { sfx('tap'); setOpen(true) }} /></div>}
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
      <header className="s2-head"><h2>LIMITED TIME</h2><span className="s2-head-end">{DATES}</span></header>
      <ShopCard owned={owned} onClick={() => { sfx('tap'); setOpen(true) }} />
      <XmasSheet open={open} onClose={() => setOpen(false)} />
    </section>
  )
}
