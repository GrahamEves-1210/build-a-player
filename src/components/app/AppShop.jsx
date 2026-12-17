import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useProgress, buy, equip, owns, priceOf, lockReason, dealsFor, claimFreeCoins, msToReset, isPro, COINS, achStats, walletOpen, hasDiscord, claimDiscordCoins, DISCORD_COINS, AD_COINS, AD_MAX, adsLeft, claimAdCoins, BOOSTS, buyBoost, buyFreeze, startBoost, boostLeftMs, TIMED, FREEZE_PRICE, FREEZE_MAX } from '../../lib/progress'
import { openCheckout } from '../../lib/webCheckout'
import { sellsHere, onStorefront } from '../../lib/storefront'
import { showRewarded, rewardedReady, rewardedOn } from '../../lib/rewardedAd'
import { IS_APP, PLAY_BILLING } from '../../lib/platform'
import { useStorePrices } from '../../lib/iap'
import { COIN_PACKS } from '../../lib/coins'
import { connectDiscord, discordError } from '../../lib/discord'
import { SLOTS, RARITY, ITEMS, itemById, itemsFor, BLURB, DEFAULTS, SLOT_GROUPS, isFresh } from '../../lib/cosmetics'
import { achById } from '../../lib/achievements'
import { getUsername } from '../../lib/discord'
import { sfx, haptic, previewVictory, warmVictory, flyCoins } from '../../lib/juice'
import { NameTag, AvatarBadge, ItemPreview } from './NameTag'
import { IconClose, IconLock, IconGift, IconCrown, IconPlay, IconArrow, IconStar, IconDiscord, IconBolt, IconFlame, IconShield, IconSend } from './icons'
import { useReferral, REFERRAL_COINS } from '../../lib/referral'
import { TIERS, TIER_XP, daysLeft, daysLeftText } from '../../lib/pass'
import { dayKey } from '../../lib/progress'
import HubSheet from './HubSheet'
import './ovh-hub.css'
import { ProCard } from './Promos'
import PassStrip from './PassStrip'
import { RollingNumber } from './MotionText'
import { AnimatePresence, motion } from 'motion/react'
import { SPRING_LAYOUT } from '../../lib/motion'
import { motionReduced } from '../../lib/settings'
import InviteCoins from './InviteCoins'
import { useSheetDrag, sheetMotion, overlayMotion } from './Sheet'
import './shop-v2.css'
import { ScreenFooter } from '../SiteFooter'

// The shop (app): coins buy avatars, name colors and effects, nameplates and
// victory effects/sounds. BAP Pro includes the Pro Vault. Opened from Home (the
// coin pill) and Profile; lives over everything like Daily and Cards.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
// Four sections, each with its own few chips (a tab is still one of these ids: deep links like
// shop:court land on the chip, inside its section)
const LABEL = { featured: 'Featured', coins: 'Get Coins', boosts: 'Boosts', ...Object.fromEntries(SLOTS.map(s => [s.id, s.label])) }
const GROUPS = [
  { id: 'featured', label: 'Featured', tabs: ['featured'] },
  { id: 'coins', label: 'Coins', tabs: ['coins', 'boosts'] },
  ...SLOT_GROUPS.map(g => ({ id: g.id, label: g.label, tabs: g.slots })),
]
const fmtLeft = ms => { const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000); return h ? `${h}h ${m}m` : `${m}m` }

const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))

export function CoinPill({ onClick, className = '' }) {
  const p = useProgress()
  // every hook before the sign-in branch: signing in flips it mid-session
  const [bump, setBump] = useState(false)
  const [spent, setSpent] = useState(null)   // { n, at }: a spend, shown as "−n" dropping off the pill
  const prev = useRef(p.coins)
  useEffect(() => {
    const was = prev.current ?? 0, now = p.coins ?? 0
    if (now > was) { setBump(true); setTimeout(() => setBump(false), 520) }
    else if (now < was && prev.current != null) { const s = { n: was - now, at: Date.now() }; setSpent(s); setTimeout(() => setSpent(x => (x === s ? null : x)), 1000) }
    prev.current = p.coins
  }, [p.coins])
  // website: coins need an account
  if (!walletOpen()) {
    return (
      <button className={`coin-pill coin-pill--signin${className ? ` ${className}` : ''}`} onClick={signIn} aria-label="Sign in to earn coins">
        <span className="coin-ico" aria-hidden="true" />SIGN IN
      </button>
    )
  }
  return (
    <button className={`coin-pill${bump ? ' is-bump' : ''}${className ? ` ${className}` : ''}`} onClick={onClick ?? (() => nav('shop:coins'))} aria-label={`${p.coins ?? 0} coins, get more`}>
      <span className="coin-ico" aria-hidden="true" /><RollingNumber value={p.coins ?? 0} />
      {spent && <span key={spent.at} className="coin-pill-spend" aria-hidden="true">−{spent.n.toLocaleString()}</span>}
    </button>
  )
}


// A shelf: a row of product tiles that swipes on touch, scrolls with a trackpad, drags with a mouse, and has
// back/next keys on a computer. rows=2 stacks two tiles a column (a long slot).
function Shelf({ title, count, end, rows = 1, slot, children, className = '' }) {
  const ref = useRef(null)
  const drag = useRef(null)
  const [edge, setEdge] = useState({ l: false, r: false })
  const upd = () => { const el = ref.current; if (el) setEdge({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 }) }
  useEffect(() => {
    upd()
    if (typeof ResizeObserver === 'undefined' || !ref.current) return
    const ro = new ResizeObserver(upd); ro.observe(ref.current); return () => ro.disconnect()
  }, [])
  const step = d => { const el = ref.current; if (el) el.scrollBy({ left: d * Math.max(160, el.clientWidth * 0.8), behavior: motionReduced() ? 'auto' : 'smooth' }) }
  // a mouse drags the row (touch and trackpads scroll it natively); a drag doesn't open the tile under it
  const down = e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false } }
  const move = e => {
    const d = drag.current; if (!d) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 5) { d.moved = true; ref.current.classList.add('is-dragging') }
    if (d.moved) ref.current.scrollLeft = d.left - dx
  }
  const up = () => { const d = drag.current; drag.current = null; ref.current?.classList.remove('is-dragging'); if (d?.moved) { const kill = ev => { ev.stopPropagation(); ev.preventDefault() }; window.addEventListener('click', kill, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', kill, { capture: true }), 0) } }
  return (
    <section className={`s2-shelf ${className}`} data-slot={slot}>
      <header className="s2-shelf-head">
        <h2>{title}</h2>
        {count != null && <b>{count}</b>}
        {end}
        <span className="s2-shelf-keys">
          <button type="button" aria-label="Scroll back" disabled={!edge.l} onClick={() => step(-1)}><IconArrow size={14} style={{ transform: 'scaleX(-1)' }} /></button>
          <button type="button" aria-label="Scroll on" disabled={!edge.r} onClick={() => step(1)}><IconArrow size={14} /></button>
        </span>
      </header>
      <div className={`s2-shelf-row${rows === 2 ? ' is-2' : ''}`} ref={ref} onScroll={upd} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}>
        {children}
      </div>
    </section>
  )
}

// One row of the FREE COINS list: art, name, the line under it, and its key
function EarnRow({ art, title, sub, go, onClick, disabled, done, tone = '', busy }) {
  return (
    <button className={`s2-earn${done ? ' is-done' : ''}${tone ? ` s2-earn--${tone}` : ''}`} onClick={onClick} disabled={disabled}>
      <span className="s2-earn-art">{art}</span>
      <span className="s2-earn-txt"><b>{title}</b><small>{sub}</small></span>
      <span className="s2-earn-go">{busy ? <span className="bt-dots bt-dots--btn" aria-label="Working"><i /><i /><i /></span> : go}</span>
    </button>
  )
}

// Watch a short ad: 50 coins (AD_COINS), 3 times a day. The app only (AdMob, lib/rewardedAd.js): the website's
// videos were dropped for invites (owner 11-30)
function useVideoCoins() {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const left = adsLeft()
  const can = walletOpen() && left > 0
  const watch = async () => {
    if (!walletOpen()) { signIn(); return }
    if (busy || !can) return
    setBusy(true); setNote('')
    const r = await showRewarded()
    setBusy(false)
    if (r === 'rewarded') { if (walletOpen() && adsLeft() > 0 && claimAdCoins()) haptic('success') }
    else if (r === 'closed') setNote('Watch to the end to get the coins.')
    else setNote('No video right now. Try again in a bit.')
  }
  return { busy, note, left, can, watch }
}
function VideoCoins() {
  const { busy, note, left, can, watch } = useVideoCoins()
  return (
    <>
      <EarnRow art={<IconPlay size={20} />} title="WATCH A SHORT AD" tone="accent"
        sub={left > 0 ? `${AD_COINS} coins, ${left} of ${AD_MAX} left today` : `That's all ${AD_MAX} for today. More tomorrow.`}
        go={!walletOpen() ? 'SIGN IN' : can ? `+${AD_COINS}` : 'DONE'} done={!can && walletOpen()} busy={busy} disabled={busy} onClick={watch} />
      {note && <p className="s2-note">{note}</p>}
    </>
  )
}

// Coin packs for real money: Stripe Checkout on the web (the app opens it in the
// phone's browser and collects the coins when it closes)
// the app outside the US App Store: no buying and no Pro Vault (lib/storefront.js)
function useSells() {
  const [sells, setSells] = useState(sellsHere)
  useEffect(() => onStorefront(() => setSells(sellsHere())), [])
  return sells
}

// coin pack art, smallest pack to largest (public/shop, cut from the BAP coin stacks)
const PACK_ART = ['/shop/coins-1.webp', '/shop/coins-2.webp', '/shop/coins-3.webp', '/shop/coins-4.webp']

function CoinPacks({ p }) {
  const [busy, setBusy] = useState(null)
  const store = useStorePrices()   // Android: Google Play's prices, in the player's currency
  const [note, setNote] = useState('')
  const buyIt = async pack => {
    if (busy) return
    if (!p.signedIn) { signIn(); return }
    setBusy(pack.id); setNote(''); sfx('tap')
    try {
      const r = await openCheckout('coins', { pack: pack.id })
      if (r === 'error') setNote("Couldn't open checkout. Try again.")
    } finally { setBusy(null) }
  }
  return (
    <section className="s2-block">
      <header className="s2-head"><h2>COIN PACKS</h2><span className="s2-head-end">{PLAY_BILLING ? 'GOOGLE PLAY' : 'SECURE CHECKOUT'}</span></header>
      <div className="s2-packs">
        {COIN_PACKS.map((pack, i) => (
          <button key={pack.id} className={`s2-pack${pack.tag ? ' is-tagged' : ''}`} style={{ '--i': i }} onClick={() => buyIt(pack)} disabled={!!busy}>
            <span className="s2-pack-art" aria-hidden="true"><img src={PACK_ART[i] ?? PACK_ART.at(-1)} alt="" draggable={false} /></span>
            <span className="s2-pack-n"><span><b>{pack.coins.toLocaleString()}</b><small>COINS</small></span>{pack.tag && <span className="s2-pack-tag">{pack.tag}</span>}</span>
            <span className="s2-pack-price">{busy === pack.id ? <span className="bt-dots bt-dots--btn" aria-label="Working"><i /><i /><i /></span> : store[pack.id] ?? `$${pack.usd.toFixed(2)}`}</span>
          </button>
        ))}
      </div>
      {note && <p className="s2-note">{note}</p>}
      <p className="s2-fine">{p.signedIn ? 'Paid through Stripe.' : 'Sign in to buy coins.'}</p>
    </section>
  )
}

// Join the Discord: one-time coins (linking Discord also joins the server)
function useDiscordCoins(p) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const linked = hasDiscord(p.user)
  const act = async () => {
    if (!p.signedIn) { signIn(); return }
    if (!linked) { setBusy(true); setErr(''); const { error } = await connectDiscord(); if (error) { setBusy(false); setErr(discordError(error)) } return }
    if (claimDiscordCoins()) { sfx('coins'); haptic('success') }   // the payout is quiet: the coin drop here
  }
  return { busy, err, linked, act }
}
function DiscordCoins({ p }) {
  const { busy, err, linked, act } = useDiscordCoins(p)
  if (p.discordPaid) return null
  return (
    <>
      <EarnRow art={<IconDiscord size={22} />} tone="discord" title="JOIN THE DISCORD"
        sub={linked ? `Linked. Claim ${DISCORD_COINS} coins` : `Link Discord and join the server. ${DISCORD_COINS} coins`}
        go={!p.signedIn ? 'SIGN IN' : linked ? 'CLAIM' : 'JOIN'} busy={busy && !linked} disabled={busy} onClick={act} />
      {err && <p className="s2-note">{err}</p>}
    </>
  )
}

// Boosts: consumables for coins (Coin Rush comes from the Builder Pass and is used here), and streak freezes
const BOOST_ART = {
  xp: <span className="bp-art bp-art--boost"><IconBolt size={20} /></span>,
  rush: <span className="bp-art bp-art--rush"><span className="coin-ico" /><i>2x</i></span>,
  hot: <span className="bp-art bp-art--hot"><IconFlame size={20} /></span>,
  heal: <span className="bp-art bp-art--heal"><b>+</b></span>,
  freeze: <span className="bp-art bp-art--freeze"><IconShield size={20} /></span>,
}
// a slot's items in the shop: vaulted ones (kept for future rewards) only once owned
const shown = slot => itemsFor(slot).filter(i => !i.vault || owns(i.id))
const slotOrder = (a, b) => (a.pro - b.pro) || (!!a.pass - !!b.pass) || (!!(a.ach || a.streak || a.cup || a.tourney) - !!(b.ach || b.streak || b.cup || b.tourney)) || (a.rarity - b.rarity) || (a.price - b.price)

function Boosts({ p, onNeedCoins }) {
  const [msg, setMsg] = useState('')
  const [got, setGot] = useState(null)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(t) }, [])
  const leftMs = k => (TIMED[k] ? boostLeftMs(k) : 0)
  const useIt = k => { if (startBoost(k)) { sfx('coins'); haptic('success'); setGot(k); setTimeout(() => setGot(g => (g === k ? null : g)), 900) } }
  const holding = r => (r.k === 'rush' ? `${r.have} Coin Rush${r.have === 1 ? '' : 'es'}` : r.k === 'xp' ? `${r.have} hour${r.have === 1 ? '' : 's'} of 2x XP` : r.have === 1 ? r.unit : `${r.unit}s`)
  const rows = [
    ...Object.entries(BOOSTS).map(([k, b]) => ({ k, name: b.per > 1 ? `${b.name}, ${b.per} ${b.unit}s` : b.name, desc: b.desc, price: b.price, passOnly: b.passOnly, have: p.boosts?.[k] ?? 0, unit: b.unit })),
    { k: 'freeze', name: 'Streak Freeze', desc: `Covers one missed day of the login streak. Hold up to ${FREEZE_MAX}.`, price: FREEZE_PRICE, have: p.streak?.freezes ?? 0, unit: 'freeze', full: (p.streak?.freezes ?? 0) >= FREEZE_MAX },
  ]
  const buyIt = k => {
    if (!walletOpen()) { signIn(); return }
    const r = k === 'freeze' ? buyFreeze() : buyBoost(k)
    if (r.ok) { sfx('equip'); haptic('success'); setMsg(''); setGot(k); setTimeout(() => setGot(g => (g === k ? null : g)), 900) }
    else if (r.short || /more coins/.test(r.reason || '')) { haptic('light'); onNeedCoins() }
    else { sfx('deny'); setMsg(r.reason) }
  }
  return (
    <section className="s2-block">
      <header className="s2-head"><h2>BOOSTS</h2></header>
      <div className="s2-list">
        {rows.map(r => (
          <div key={r.k} className={`s2-boost${got === r.k ? ' is-got' : ''}`}>
            {BOOST_ART[r.k]}
            <span className="s2-boost-txt">
              <b>{r.name}</b>
              <small>{r.desc}</small>
              {leftMs(r.k) > 0 && <em className="is-on">ON, {fmtLeft(leftMs(r.k))} left</em>}
              {IS_APP ? (p.signedIn && r.have > 0 && <em>Holding {holding(r)}</em>) : (p.signedIn && !(leftMs(r.k) > 0 && !r.have) && <em>{r.have > 0 ? `Holding ${holding(r)}` : 'None yet'}</em>)}
            </span>
            {TIMED[r.k] && r.have > 0
              ? <button className="s2-key s2-key--accent" onClick={() => useIt(r.k)}>{leftMs(r.k) > 0 ? (r.k === 'rush' ? '+3 HRS' : '+1 HR') : 'USE'}</button>
              : r.passOnly
              ? <button className="s2-key s2-key--accent" onClick={() => nav('pass')}>PASS</button>
              : <button className="s2-key" onClick={() => buyIt(r.k)} disabled={r.full}>{r.full ? 'FULL' : <><span className="coin-ico coin-ico--sm" />{r.price.toLocaleString()}</>}</button>}
          </div>
        ))}
      </div>
      {msg && <p className="s2-note">{msg}</p>}
    </section>
  )
}

// What a tile says under the name: owned, how it's earned, or its price
function TileState({ item, deal, equipped }) {
  const mine = owns(item.id)
  if (mine) return <span className={`s2-own${equipped ? ' is-on' : ''}`}>{equipped ? 'EQUIPPED' : 'OWNED'}</span>
  if (item.ach) return <span className="s2-earnby">EARN IT</span>
  if (item.pass) return <span className="s2-earnby">TIER {item.pass.tier}</span>
  if (item.streak) return <span className="s2-earnby">DAY {item.streak}</span>
  if (item.cup) return <span className="s2-earnby">TOP 10</span>
  if (item.tourney) return <span className="s2-earnby is-gold">CHAMPION</span>
  if (item.pro) return <span className="s2-earnby is-gold">WITH PRO</span>
  return <span className="s2-price"><span className="coin-ico coin-ico--sm" />{(deal ?? item.price).toLocaleString()}{deal != null && <s>{item.price.toLocaleString()}</s>}</span>
}
function Flags({ item, deal }) {
  const mine = owns(item.id)
  return (
    <>
      {item.pro && <span className="s2-flag s2-flag--pro"><IconCrown size={11} /> PRO</span>}
      {!item.pro && isFresh(item) && <span className="s2-flag s2-flag--new">NEW</span>}
      {item.pass && !mine && <span className="s2-flag"><IconStar size={10} /> PASS</span>}
      {item.streak && !mine && <span className="s2-flag"><IconFlame size={10} /> STREAK</span>}
      {item.cup && !mine && <span className="s2-flag"><IconStar size={10} /> CUP</span>}
      {!item.pro && item.ach && !mine && <span className="s2-flag"><IconStar size={10} /> REWARD</span>}
      {deal != null && !mine && <span className="s2-flag s2-flag--deal">-30%</span>}
    </>
  )
}

// A product tile on a shelf
function ItemCard({ item, deal, equipped, onOpen, name }) {
  const mine = owns(item.id)
  const lock = mine ? null : lockReason(item.id)
  return (
    <button className={`s2-tile s2-tile--${item.slot}${mine ? ' is-owned' : ''}${equipped ? ' is-equipped' : ''}${lock ? ' is-locked' : ''}`} style={{ '--rar': RARITY[item.rarity].color }} onClick={() => onOpen(item.id)}>
      <span className="s2-tile-stage">
        <Flags item={item} deal={deal} />
        <ItemPreview item={item} name={name} />
      </span>
      <span className="s2-tile-name">{item.name}</span>
      <span className="s2-tile-foot"><span className="s2-rar">{RARITY[item.rarity].name}</span><TileState item={item} deal={deal} equipped={equipped} /></span>
    </button>
  )
}

function DefaultCard({ slot, equipped, onPick, name }) {
  const label = slot === 'avatar' ? 'Initial' : 'None'
  return (
    <button className={`s2-tile s2-tile--${slot} is-owned${equipped ? ' is-equipped' : ''}`} style={{ '--rar': '#9fb3a8' }} onClick={onPick}>
      <span className="s2-tile-stage">
        {slot === 'reel' || slot === 'entrance' ? <ItemPreview item={{ slot, id: null }} name={name} /> : slot === 'avatar' ? <AvatarBadge name={name} size={58} cos={{}} /> : slot === 'plate' ? <NameTag name={name} cos={{}} className="ip-name" /> : <span className="ip-name"><NameTag name={name} cos={{}} /></span>}
      </span>
      <span className="s2-tile-name">{label}</span>
      <span className="s2-tile-foot"><span className="s2-rar">Default</span><span className={`s2-own${equipped ? ' is-on' : ''}`}>{equipped ? 'EQUIPPED' : 'FREE'}</span></span>
    </button>
  )
}

// (website) // Today's deals: the first one big, the other two beside it
function DealsHero({ items, dealPrice, equipOf, onOpen, name, resetIn }) {
  if (!items.length) return null
  const [hero, ...rest] = items
  const mine = owns(hero.id)
  return (
    <section className="s2-block s2-deals">
      <header className="s2-head"><h2>TODAY'S DEALS</h2><span className="s2-head-end">NEW IN {resetIn}</span></header>
      <div className="s2-deals-grid">
        <button className={`s2-feature s2-tile--${hero.slot}${mine ? ' is-owned' : ''}`} style={{ '--rar': RARITY[hero.rarity].color }} onClick={() => onOpen(hero.id)}>
          <span className="s2-feature-stage">
            <Flags item={hero} deal={dealPrice(hero.id)} />
            {hero.slot === 'avatar' ? <AvatarBadge cos={{ avatar: hero.id }} name={name} size={92} /> : <ItemPreview item={hero} name={name} big={hero.slot !== 'court' && hero.slot !== 'stage'} />}
          </span>
          <span className="s2-feature-info">
            <span className="s2-feature-rar">{RARITY[hero.rarity].name.toUpperCase()}, {SLOTS.find(s => s.id === hero.slot)?.short}</span>
            <span className="s2-feature-name">{hero.name}</span>
            <span className="s2-feature-buy">{mine ? <span className={`s2-own${equipOf(hero) ? ' is-on' : ''}`}>{equipOf(hero) ? 'EQUIPPED' : 'OWNED'}</span> : <><span className="coin-ico" />{(dealPrice(hero.id) ?? hero.price).toLocaleString()}<s>{hero.price.toLocaleString()}</s></>}</span>
          </span>
        </button>
        <div className="s2-deals-side">
          {rest.map(i => <ItemCard key={i.id} item={i} deal={dealPrice(i.id)} equipped={equipOf(i)} onOpen={onOpen} name={name} />)}
        </div>
      </div>
    </section>
  )
}

// Today's deals as a featured rotation (app overhaul 12-02): one deal a card, swiped like a real store's banner;
// it turns to the next deal by itself once through, and stops for good the moment the player touches it
function DealsCarousel({ items, dealPrice, equipOf, onOpen, name, resetIn }) {
  const ref = useRef(null)
  const [at, setAt] = useState(0)
  const held = useRef(false)
  useEffect(() => {
    if (items.length < 2 || motionReduced()) return undefined
    let i = 0
    const t = setInterval(() => {
      const el = ref.current
      if (!el || held.current || document.hidden) return
      i += 1
      if (i >= items.length) { clearInterval(t); return }
      el.scrollTo({ left: el.children[i].offsetLeft - el.children[0].offsetLeft, behavior: 'smooth' })
    }, 4200)
    return () => clearInterval(t)
  }, [items.length])
  if (!items.length) return null
  const onScroll = () => { const el = ref.current; if (!el) return; const w = el.children[0]?.offsetWidth + 8 || 1; setAt(Math.min(items.length - 1, Math.round(el.scrollLeft / w))) }
  const go = i => { const el = ref.current; held.current = true; el?.scrollTo({ left: el.children[i].offsetLeft - el.children[0].offsetLeft, behavior: motionReduced() ? 'auto' : 'smooth' }) }
  return (
    <section className="s3-deals" aria-label="Today's deals">
      <header className="hub-head s3-pad"><h2>TODAY'S DEALS</h2><span className="hub-head-end s3-timer">NEW IN {resetIn}</span></header>
      <div className="s3-deals-row" ref={ref} onScroll={onScroll} onPointerDown={() => { held.current = true }} onTouchStart={() => { held.current = true }}>
        {items.map(it => {
          const mine = owns(it.id), deal = dealPrice(it.id)
          return (
            <button key={it.id} className={`s3-deal s2-tile--${it.slot}${mine ? ' is-owned' : ''}`} style={{ '--rar': RARITY[it.rarity].color }} onClick={() => { sfx('tap'); onOpen(it.id) }}>
              <span className="s3-deal-stage">
                {it.slot === 'avatar' ? <AvatarBadge cos={{ avatar: it.id }} name={name} size={84} /> : <ItemPreview item={it} name={name} big={it.slot !== 'court' && it.slot !== 'stage'} />}
              </span>
              <span className="s3-deal-info">
                {deal != null && !mine && <span className="s3-deal-off">-30%</span>}
                <span className="s3-deal-rar">{RARITY[it.rarity].name.toUpperCase()}, {SLOTS.find(x => x.id === it.slot)?.short}</span>
                <span className="s3-deal-name">{it.name}</span>
                <span className="s3-deal-buy">
                  {mine ? <span className={`s2-own${equipOf(it) ? ' is-on' : ''}`}>{equipOf(it) ? 'EQUIPPED' : 'OWNED'}</span>
                    : <><span className="coin-ico" />{(deal ?? it.price).toLocaleString()}{deal != null && <s>{it.price.toLocaleString()}</s>}</>}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      {items.length > 1 && <div className="hub-dots" role="tablist" aria-label="Deals">{items.map((it, i) => <button key={it.id} role="tab" aria-selected={i === at} aria-label={it.name} className={i === at ? 'is-on' : ''} onClick={() => go(i)} />)}</div>}
    </section>
  )
}

// The free coins as a row of offers (the daily drop first), each with its own key: a real store's "free" strip.
// The invite link opens in a sheet.
function FreeTile({ art, title, amount, go, onClick, done, tone = '', busy, disabled }) {
  return (
    <button className={`s3-free s3-free--${tone}${done ? ' is-done' : ''} hub-press`} onClick={onClick} disabled={disabled}>
      <span className="s3-free-art">{art}</span>
      <span className="s3-free-title">{title}</span>
      <span className="s3-free-amt">{amount}</span>
      <span className="s3-free-go">{busy ? <span className="bt-dots bt-dots--btn" aria-label="Working"><i /><i /><i /></span> : go}</span>
    </button>
  )
}
function FreeRow({ p, pro, name, onInvite }) {
  const video = useVideoCoins()
  const discord = useDiscordCoins(p)
  const ref = useReferral(p.signedIn ? (p.user?.id ?? null) : null)
  const open = walletOpen()
  const claim = () => {
    if (!open) { signIn(); return }
    if (!p.freeReady) return
    const n = claimFreeCoins()
    if (n) { sfx('coins'); haptic('success') }
  }
  const showVideo = rewardedOn() && rewardedReady()
  const ready = (open && p.freeReady ? 1 : 0) + (showVideo && video.can ? 1 : 0)
  const note = video.note || discord.err
  return (
    <section className="s3-freewrap" aria-label="Free coins">
      <header className="hub-head s3-pad"><h2>FREE COINS</h2>{open && <span className="hub-head-end">{ready ? `${ready} READY` : `NEXT DROP IN ${fmtLeft(msToReset()).toUpperCase()}`}</span>}</header>
      <div className="s3-free-row">
        <FreeTile art={<IconGift size={22} />} tone="gold" title="DAILY DROP" amount={`+${pro ? COINS.freePro : COINS.free}`} done={open && !p.freeReady}
          go={!open ? 'SIGN IN' : p.freeReady ? 'CLAIM' : fmtLeft(msToReset()).toUpperCase()} onClick={claim} />
        {showVideo && <FreeTile art={<IconPlay size={20} />} tone="accent" title="WATCH AN AD" amount={`+${AD_COINS}`} done={open && !video.can}
          go={!open ? 'SIGN IN' : video.can ? `${video.left} LEFT` : 'DONE'} busy={video.busy} disabled={video.busy} onClick={video.watch} />}
        {!p.discordPaid && <FreeTile art={<IconDiscord size={22} />} tone="discord" title="JOIN DISCORD" amount={`+${DISCORD_COINS}`}
          go={!p.signedIn ? 'SIGN IN' : discord.linked ? 'CLAIM' : 'JOIN'} busy={discord.busy && !discord.linked} disabled={discord.busy} onClick={discord.act} />}
        {ref && (ref.guest || !p.signedIn || ref.code) && <FreeTile art={<IconSend size={20} />} tone="invite" title="INVITE A FRIEND" amount={`+${ref.coins ?? REFERRAL_COINS}`}
          go={!p.signedIn ? 'SIGN IN' : 'INVITE'} onClick={() => { sfx('tap'); if (!p.signedIn) signIn(); else onInvite() }} />}
      </div>
      {note && <p className="s2-note s3-pad">{note}</p>}
    </section>
  )
}

// The Builder Pass in one row: the level, its bar, what's waiting (the pass opens on a tap)
function PassRow() {
  const p = useProgress()
  const bp = p.bp
  if (!bp) return null
  const s = bp.season
  const pct = bp.tier >= TIERS ? 100 : Math.min(100, (bp.into / TIER_XP) * 100)
  return (
    <button className={`s3-pass hub-press${bp.owned ? ' is-premium' : ''}`} onClick={() => { sfx('tap'); nav('pass') }}>
      <span className="s3-pass-lvl"><small>LVL</small><b>{bp.tier}</b></span>
      <span className="s3-pass-mid">
        <span className="s3-pass-name">BUILDER PASS<em>{(s.title || s.name).toUpperCase()}</em></span>
        <span className="s3-pass-bar"><span style={{ width: `${pct}%` }} /></span>
        <span className="s3-pass-sub">{bp.over ? 'SEASON OVER' : daysLeftText(daysLeft(s, dayKey()))}{bp.owned ? ', PREMIUM' : `, ${TIERS} LEVELS`}</span>
      </span>
      <span className={`s3-pass-go${bp.ready > 0 ? ' is-ready' : ''}`}>{bp.ready > 0 ? <>CLAIM <b>{bp.ready}</b></> : <>OPEN <IconArrow size={12} /></>}</span>
    </button>
  )
}

function ItemSheet({ id, onClose, name, onNeedCoins }) {
  const p = useProgress()
  const item = itemById(id)
  const [short, setShort] = useState(false)
  const [msg, setMsg] = useState('')
  const [bought, setBought] = useState(false)
  const [justEquipped, setJustEquipped] = useState(false)
  const buyRef = useRef(null)
  const { startDrag, dragProps, tap } = useSheetDrag('bottom', onClose)   // drag the grabber down to close
  if (!item) return null
  const mine = owns(item.id)
  const lock = mine ? null : lockReason(item.id)
  const price = priceOf(item.id)
  const equipped = p.equip?.[item.slot] === item.id
  const isFx = item.slot === 'winFx' || item.slot === 'winSound'
  // a slot's own default (the Blacktop court) can't be taken off: there is nothing under it to go back to
  const stays = isFx || DEFAULTS[item.slot] === item.id
  const doBuy = () => {
    if (!walletOpen()) { signIn(); return }   // a guest: the sign-in sheet, as a boost's price does (it used to stop at a line of text)
    const target = buyRef.current
    const r = buy(item.id)
    // the coins leave the counter for the button, then the item unlocks
    if (r.ok) { setMsg(''); flyCoins(target).then(() => { setBought(true); setTimeout(() => setBought(false), 1700) }) }
    else if (r.short) { haptic('light'); onClose(); onNeedCoins() }   // not enough coins: off to Get Coins
    else { setShort(true); setMsg(r.reason); sfx('deny'); haptic('light'); setTimeout(() => setShort(false), 450) }
  }
  const doEquip = () => {
    if (equipped && stays) return
    if (equipped) { equip(item.slot, null); sfx('tap'); return }
    if (equip(item.slot, item.id)) { sfx('equip'); haptic('medium'); setJustEquipped(true); setTimeout(() => setJustEquipped(false), 900) }
  }
  const preview = () => (item.slot === 'winFx' ? previewVictory(item.id, null) : item.slot === 'winSound' ? sfx(item.id) : null)
  const ach = item.ach ? achById(item.ach) : null
  const achNow = ach ? Math.min(ach.goal, achStats()[ach.metric] ?? 0) : 0
  return createPortal(
    <motion.div className="sh-sheet-overlay" {...overlayMotion} onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div className="sh-sheet s2-sheet" style={{ '--rar': RARITY[item.rarity].color }} role="dialog" aria-label={item.name} {...sheetMotion('bottom')} {...dragProps}>
        <div className="sh-grab" onClick={tap(onClose)} onPointerDown={startDrag} />
        <div className={`sh-sheet-stage${justEquipped ? ' is-flash' : ''}`} onClick={isFx ? preview : undefined}>
          {isFx
            ? <span style={{ display: 'grid', placeItems: 'center', gap: 10 }}><ItemPreview item={item} big /><span className="ag-chip"><IconPlay size={12} /> TAP TO {item.slot === 'winSound' ? 'PLAY' : 'PREVIEW'}</span></span>
            : item.slot === 'avatar'
              ? <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}><AvatarBadge cos={{ avatar: item.id }} name={name} size={96} /><NameTag self name={name} className="sh-hero-name" /></span>
              : <ItemPreview item={item} name={name} big />}
        </div>
        <span className="sh-sheet-rar">{RARITY[item.rarity].name.toUpperCase()}{item.pro ? ', PRO VAULT' : ''}{item.pass ? ', BUILDER PASS' : ''}{item.ach ? ', ACHIEVEMENT REWARD' : ''}</span>
        <h2 className="sh-sheet-name">{item.name}</h2>
        <p className="sh-sheet-blurb">{BLURB[item.slot]}</p>
        {mine ? (
          <div className="sh-sheet-row">
            {isFx && <button className="sh-ghost" onClick={preview}>{item.slot === 'winSound' ? 'PLAY' : 'PREVIEW'}</button>}
            <button className={`sh-equip${equipped ? ' is-on' : ''}${justEquipped ? ' is-just' : ''}`} onClick={doEquip}>
              {justEquipped && <svg className="sh-equip-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.6l4.3 4.3L19 7.2" /></svg>}
              {justEquipped ? 'EQUIPPED' : equipped ? (stays ? 'EQUIPPED' : 'TAKE IT OFF') : 'EQUIP'}
            </button>
          </div>
        ) : lock ? (
          <>
            <div className="sh-lock"><IconLock size={14} /> {lock.toUpperCase()}</div>
            {ach && <div className="sh-hint">{ach.desc}: {achNow.toLocaleString()}/{ach.goal.toLocaleString()} <button className="ag-chip" style={{ marginLeft: 6 }} onClick={() => { onClose(); nav('achievements') }}>VIEW</button></div>}
            {item.pro && <div className="sh-hint">Included with <b>BAP Pro</b>. <button className="ag-chip" style={{ marginLeft: 6 }} onClick={() => { onClose(); nav('pro') }}>SEE PRO</button></div>}
            {item.cup && <div className="sh-hint">Finish a week of Daily Challenges in the Weekly Cup's top 10. <button className="ag-chip" style={{ marginLeft: 6 }} onClick={() => { onClose(); nav('daily') }}>DAILY</button></div>}
            {item.streak && <div className="sh-hint">Log in {item.streak} days in a row, then claim it on the Daily tab. <button className="ag-chip" style={{ marginLeft: 6 }} onClick={() => { onClose(); nav('daily') }}>DAILY</button></div>}
            {item.pass && <div className="sh-hint">On the Builder Pass {item.pass.track === 'premium' ? 'premium track' : 'free track'}, tier {item.pass.tier}. Not sold for coins. <button className="ag-chip" style={{ marginLeft: 6 }} onClick={() => { onClose(); nav('pass') }}>OPEN THE PASS</button></div>}
          </>
        ) : (
          <>
            <div className="sh-sheet-row">
              {isFx && <button className="sh-ghost" onClick={preview}>{item.slot === 'winSound' ? 'PLAY' : 'PREVIEW'}</button>}
              <button ref={buyRef} className={`sh-buy${short ? ' is-short' : ''}`} onClick={doBuy}>BUY <span className="coin-ico" />{price.toLocaleString()}</button>
            </div>
            {msg ? <div className="sh-hint">{msg}.</div>
              : <div className="sh-hint">{name} has <b>{(p.coins ?? 0).toLocaleString()}</b> coins.</div>}
          </>
        )}
      </motion.div>
      {bought && (
        <div className="sh-bought" style={{ '--rar': RARITY[item.rarity].color }}>
          <div className="sh-bought-card">
            <span className="ag-eyebrow sh-bought-in">UNLOCKED</span>
            <span className="sh-bought-in">{item.slot === 'avatar' ? <AvatarBadge cos={{ avatar: item.id }} name={name} size={72} /> : <ItemPreview item={item} name={name} />}</span>
            <span className="sh-bought-name sh-bought-in">{item.name}</span>
          </div>
        </div>
      )}
    </motion.div>,
    document.body,
  )
}

// the app overhaul (12-02): the phone app only; the website keeps its own shop (AppShopWeb, below)
function AppShopApp({ onClose, tab: initialTab = 'featured' }) {
  useEffect(() => { warmVictory() }, [])   // victory sounds ready for previews
  const p = useProgress()
  // (shop:vault opens the PRO tab)
  const [tab, setTab] = useState(initialTab)
  const rootRef = useRef(null)
  const bodyRef = useRef(null)
  const lastIn = useRef({})   // each section reopens on the chip it was left on
  const [open, setOpen] = useState(null)
  const [invite, setInvite] = useState(false)
  const name = getUsername(p.user) || 'Guest'
  const deals = useMemo(() => dealsFor(), [])
  const dealPrice = id => deals.find(d => d.id === id)?.price ?? null
  const pro = isPro()
  const sells = useSells()
  // five sections (app overhaul 12-02): the Pro Vault is its own tab, as a real store's premium aisle
  const groups = [...GROUPS, ...(sells || pro ? [{ id: 'pro', label: 'Pro', tabs: ['vault'] }] : [])].map(g => ({ ...g, tabs: g.tabs.filter(t => sells || t !== 'coins') }))
  const group = groups.find(g => g.tabs.includes(tab)) ?? groups[0]
  const isShelves = SLOT_GROUPS.some(g => g.id === group.id)
  const slotTab = isShelves ? (group.tabs.includes(tab) ? tab : group.tabs[0]) : null
  lastIn.current[group.id] = tab
  const top = () => bodyRef.current?.scrollTo({ top: 0 })
  const openGroup = g => { if (g.id === group.id) return; setTab(lastIn.current[g.id] ?? g.tabs[0]); sfx('tap'); haptic('light'); top() }
  const ownedCount = ITEMS.filter(i => owns(i.id) && !i.free).length
  const reach = useMemo(() => ITEMS.filter(i => !i.unlock && !owns(i.id) && !lockReason(i.id) && i.price && !i.ach && !i.vault && priceOf(i.id) <= Math.max(300, (p.coins ?? 0))).sort((a, b) => b.price - a.price).slice(0, 8), [p.coins, p.owned]) // eslint-disable-line react-hooks/exhaustive-deps
  const pickDefault = slot => { equip(slot, null); sfx('tap') }
  const equipOf = i => p.equip?.[i.slot] === i.id
  const sellable = list => list.filter(i => sells || !i.pro || owns(i.id))
  const tiles = list => sellable(list).map(i => <ItemCard key={i.id} item={i} deal={dealPrice(i.id)} equipped={equipOf(i)} onOpen={setOpen} name={name} />)
  const fresh = ITEMS.filter(i => isFresh(i) && (!i.vault || owns(i.id)))   // the NEW shelf (cosmetics.js fresh)
  // the lit chip stays in view in its row (a deep link to a slot far along it)
  useEffect(() => {
    const row = rootRef.current?.querySelector('.s2-sub'), on = row?.querySelector('.is-on')
    if (row && on && (on.offsetLeft < row.scrollLeft || on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = on.offsetLeft - 16
  }, [tab])
  const [resetMs, setResetMs] = useState(msToReset)
  useEffect(() => { const t = setInterval(() => setResetMs(msToReset()), 30000); return () => clearInterval(t) }, [])
  const resetIn = fmtLeft(resetMs).toUpperCase()
  const needCoins = () => { setTab(sells ? 'coins' : 'featured'); top() }

  return (
    <div className="ag-screen sh s2 hub-fit" ref={rootRef}>
      <header className="s2-top hub-top">
        <div className="hub-bar">
          <h1 className="hub-title">Shop</h1>
          <div className="hub-bar-end">
            <button className="s2-locker hub-press" onClick={() => { sfx('tap'); nav('locker') }} aria-label={`Locker, ${ownedCount} owned`}>LOCKER<b>{ownedCount}</b></button>
            <CoinPill onClick={() => { if (sells) { setTab('coins'); sfx('tap'); top() } else setTab('featured') }} />
            <button className="ag-round-btn ovh-root-x" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
          </div>
        </div>
        <nav className="hub-tabs s3-tabs" role="tablist" aria-label="Shop sections">
          {groups.map(g => (
            <button key={g.id} role="tab" aria-selected={g.id === group.id} className={`${g.id === group.id ? 'is-on' : ''}${g.id === 'pro' ? ' s3-tab-pro' : ''}`} onClick={() => openGroup(g)}>
              {g.id === 'pro' && <IconCrown size={13} />}{g.label}
              {g.id === group.id && <motion.span layoutId="s2-tab-line" className="hub-tab-line" transition={SPRING_LAYOUT} />}
            </button>
          ))}
        </nav>
        {group.tabs.length > 1 && (
          <div className="s2-sub" role="tablist" aria-label={group.label}>
            {group.tabs.map(id => (
              <button key={id} role="tab" aria-selected={(slotTab ?? tab) === id} className={(slotTab ?? tab) === id ? 'is-on' : ''}
                onClick={() => { if (tab === id) return; setTab(id); sfx('tap'); haptic('light'); top() }}>
                {LABEL[id]}{SLOTS.some(s => s.id === id) && <b>{shown(id).filter(i => owns(i.id)).length}/{shown(id).length}</b>}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className={`s2-body s3-body hub-scroll s3-body--${isShelves ? 'grid' : tab}`} ref={bodyRef}>
        {tab === 'boosts' ? (
          <Boosts p={p} onNeedCoins={needCoins} />
        ) : tab === 'coins' ? (
          <>
            {/* videos: AdMob in the app, the app's AdMob only (the website's were dropped 11-30) */}
            {rewardedOn() && rewardedReady() && <section className="s2-block"><div className="s2-list"><VideoCoins /></div></section>}
            {sells && <CoinPacks p={p} />}
            <section className="s2-block">
              <header className="s2-head"><h2>EARNING COINS</h2><button className="s2-link" onClick={() => nav('achievements')}>ACHIEVEMENTS <IconArrow size={12} /></button></header>
              <div className="s2-pay">
                <span><b>+{COINS.season}</b><small>A SEASON</small></span>
                <span><b>+{COINS.playoffs}</b><small>PLAYOFFS</small></span>
                <span><b>+{COINS.ring}</b><small>TITLE</small></span>
                <span><b>+{COINS.award}</b><small>AWARD</small></span>
              </div>
            </section>
          </>
        ) : tab === 'vault' ? (
          <section className="s3-vault">
            <header className="s3-vault-head"><h2><IconCrown size={18} /> PRO VAULT</h2><span>{pro ? 'INCLUDED WITH PRO' : `${ITEMS.filter(i => i.pro).length} LOOKS, INCLUDED WITH PRO`}</span></header>
            {!pro && <ProCard />}
            <div className="s3-grid">{tiles(ITEMS.filter(i => i.pro))}</div>
          </section>
        ) : tab === 'featured' ? (
          <>
            {/* (owner 12-02: today's deals kept compact) the rotation, then the free coins, the pass, a shelf */}
            <DealsCarousel items={sellable(deals.map(d => itemById(d.id)).filter(Boolean))} dealPrice={dealPrice} equipOf={equipOf} onOpen={setOpen} name={name} resetIn={resetIn} />
            <FreeRow p={p} pro={pro} name={name} onInvite={() => setInvite(true)} />
            <div className="s3-pad"><PassRow /></div>
            {fresh.length > 0 && <Shelf title="NEW" count={`${fresh.length} ${fresh.length === 1 ? 'LOOK' : 'LOOKS'}`}>{tiles(fresh)}</Shelf>}
            {reach.length > 0 && <Shelf title="WITHIN REACH" count={`${(p.coins ?? 0).toLocaleString()} COINS`}>{tiles(reach)}</Shelf>}
          </>
        ) : (() => {
          // one slot at a time, as a grid: the slot's chips above pick it
          const slot = slotTab
          const list = sellable(shown(slot).sort(slotOrder))
          return (
            <div className={`s3-grid s3-grid--${slot}`} key={slot}>
              {DEFAULTS[slot] === null && <DefaultCard slot={slot} equipped={!p.equip?.[slot]} onPick={() => pickDefault(slot)} name={name} />}
              {list.map(i => <ItemCard key={i.id} item={i} deal={dealPrice(i.id)} equipped={equipOf(i)} onOpen={setOpen} name={name} />)}
            </div>
          )
        })()}
        <ScreenFooter />
      </div>
      <AnimatePresence>{open && <ItemSheet key={open} id={open} name={name} onClose={() => setOpen(null)} onNeedCoins={needCoins} />}</AnimatePresence>
      <AnimatePresence>{invite && (
        <HubSheet key="invite" title="Invite a friend" onClose={() => setInvite(false)}>
          <p className="hs-line">A friend who joins on {name}'s link and plays a first season pays coins to both accounts.</p>
          <div className="s2-list"><InviteCoins name={name} /></div>
        </HubSheet>
      )}</AnimatePresence>
    </div>
  )
}

// The website's shop, as it was before the app overhaul (the overhaul is the phone app's only)
function AppShopWeb({ onClose, tab: initialTab = 'featured' }) {
  useEffect(() => { warmVictory() }, [])   // victory sounds ready for previews
  const p = useProgress()
  // shop:vault opens Featured scrolled down to the Pro Vault (once the screen has slid in)
  const [tab, setTab] = useState(initialTab === 'vault' ? 'featured' : initialTab)
  const rootRef = useRef(null)
  const vaultRef = useRef(null)
  // clear the sticky top bar when jumping to a block
  const jumpTo = (el, smooth = true) => {
    if (!el) return
    const top = rootRef.current?.querySelector('.s2-top')
    el.style.scrollMarginTop = `${(top ? top.offsetHeight : 0) + 8}px`
    el.scrollIntoView({ behavior: smooth && !motionReduced() ? 'smooth' : 'auto', block: 'start' })
  }
  useEffect(() => {
    if (initialTab !== 'vault') return
    const t = setTimeout(() => jumpTo(vaultRef.current), 350)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const lastIn = useRef({})   // each section reopens on the chip it was left on
  const [open, setOpen] = useState(null)
  const name = getUsername(p.user) || 'Guest'
  const deals = useMemo(() => dealsFor(), [])
  const dealPrice = id => deals.find(d => d.id === id)?.price ?? null
  const pro = isPro()
  const sells = useSells()
  const groups = GROUPS.map(g => ({ ...g, tabs: g.tabs.filter(t => sells || t !== 'coins') }))
  const group = groups.find(g => g.tabs.includes(tab)) ?? groups[0]
  const isShelves = SLOT_GROUPS.some(g => g.id === group.id)
  lastIn.current[group.id] = tab
  const openGroup = g => { if (g.id === group.id) return; setTab(lastIn.current[g.id] ?? g.tabs[0]); sfx('tap'); rootRef.current?.scrollTo({ top: 0 }) }
  const ownedCount = ITEMS.filter(i => owns(i.id) && !i.free).length
  const reach = useMemo(() => ITEMS.filter(i => !i.unlock && !owns(i.id) && !lockReason(i.id) && i.price && !i.ach && !i.vault && priceOf(i.id) <= Math.max(300, (p.coins ?? 0))).sort((a, b) => b.price - a.price).slice(0, 8), [p.coins, p.owned]) // eslint-disable-line react-hooks/exhaustive-deps
  const claim = () => {
    if (!p.freeReady) return
    const n = claimFreeCoins()
    if (n) { sfx('coins'); haptic('success') }
  }
  const pickDefault = slot => { equip(slot, null); sfx('tap') }
  const equipOf = i => p.equip?.[i.slot] === i.id
  const sellable = list => list.filter(i => sells || !i.pro || owns(i.id))
  const tiles = list => sellable(list).map(i => <ItemCard key={i.id} item={i} deal={dealPrice(i.id)} equipped={equipOf(i)} onOpen={setOpen} name={name} />)
  const fresh = ITEMS.filter(i => isFresh(i) && (!i.vault || owns(i.id)))   // the NEW shelf (cosmetics.js fresh)
  // a deep link to a slot (shop:court) lands on its shelf
  useEffect(() => {
    if (!isShelves || !SLOTS.some(s => s.id === tab) || tab === group.tabs[0]) return
    const t = setTimeout(() => jumpTo(rootRef.current?.querySelector(`.s2-shelf[data-slot="${tab}"]`), false), 60)
    return () => clearTimeout(t)
  }, [group.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // the lit chip stays in view in its row (a deep link to a slot far along it)
  useEffect(() => {
    const row = rootRef.current?.querySelector('.s2-sub'), on = row?.querySelector('.is-on')
    if (row && on && (on.offsetLeft < row.scrollLeft || on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = on.offsetLeft - 16
  }, [tab])
  const [resetMs, setResetMs] = useState(msToReset)
  useEffect(() => { const t = setInterval(() => setResetMs(msToReset()), 30000); return () => clearInterval(t) }, [])
  const resetIn = fmtLeft(resetMs).toUpperCase()

  return (
    <div className="ag-screen sh s2" ref={rootRef}>
      <header className="s2-top">
        <div className="s2-bar">
          <h1 className="s2-title">Shop</h1>
          <div className="s2-bar-end">
            <button className="s2-locker" onClick={() => nav('locker')}>LOCKER<b>{ownedCount}</b></button>
            <CoinPill onClick={() => { if (sells) { setTab('coins'); sfx('tap') } else setTab('featured') }} />
            <button className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
          </div>
        </div>
        <nav className="s2-tabs" role="tablist" aria-label="Shop sections">
          {groups.map(g => (
            <button key={g.id} role="tab" aria-selected={g.id === group.id} className={g.id === group.id ? 'is-on' : ''} onClick={() => openGroup(g)}>
              {g.label}
              {g.id === group.id && <motion.span layoutId="s2-tab-line" className="s2-tab-line" transition={SPRING_LAYOUT} />}
            </button>
          ))}
        </nav>
        {group.tabs.length > 1 && (
          <div className="s2-sub" role="tablist" aria-label={group.label}>
            {group.tabs.map(id => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''}
                onClick={() => { setTab(id); sfx('tap'); if (isShelves) jumpTo(rootRef.current?.querySelector(`.s2-shelf[data-slot="${id}"]`)) }}>
                {LABEL[id]}{SLOTS.some(s => s.id === id) && <b>{shown(id).filter(i => owns(i.id)).length}/{shown(id).length}</b>}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className="s2-body">
        {tab === 'boosts' ? (
          <Boosts p={p} onNeedCoins={() => setTab(sells ? 'coins' : 'featured')} />
        ) : tab === 'coins' ? (
          <>
            {/* videos: AdMob in the app, the app's AdMob only (the website's were dropped 11-30) */}
            {rewardedOn() && rewardedReady() && <section className="s2-block"><header className="s2-head"><h2>FREE COINS</h2></header><div className="s2-list"><VideoCoins /></div></section>}
            {sells && <CoinPacks p={p} />}
          </>
        ) : tab === 'featured' ? (
          <>
            {!walletOpen() && (
              <button className="s2-signin" onClick={signIn}>
                <span><b>SIGN IN TO EARN COINS</b><small>Coins and cards are saved to the account</small></span>
                <span className="s2-key s2-key--accent">SIGN IN</span>
              </button>
            )}
            <section className="s2-block">
              <header className="s2-head"><h2>FREE COINS</h2></header>
              <div className="s2-list">
                <EarnRow art={<IconGift size={22} />} tone="gold" title="DAILY DROP" done={!p.freeReady}
                  sub={p.freeReady ? `${pro ? COINS.freePro : COINS.free} free coins today${pro ? ' (Pro doubles it)' : ''}` : `Next drop in ${fmtLeft(msToReset())}`}
                  go={!walletOpen() ? 'SIGN IN' : p.freeReady ? 'CLAIM' : 'CLAIMED'} onClick={walletOpen() ? claim : signIn} />
                {/* the video offer under the daily drop too (owner 11-28), the same one the Coins tab has */}
                {rewardedOn() && rewardedReady() && <VideoCoins />}
                <DiscordCoins p={p} />
                <InviteCoins name={name} />
              </div>
            </section>
            {/* (owner 12-02: free coins at the top, today's deals under them) */}
            <DealsHero items={sellable(deals.map(d => itemById(d.id)).filter(Boolean))} dealPrice={dealPrice} equipOf={equipOf} onOpen={setOpen} name={name} resetIn={resetIn} />
            <div className="s2-block s2-pass ag-promos"><PassStrip /></div>
            {fresh.length > 0 && <Shelf title="NEW" count={`${fresh.length} ${fresh.length === 1 ? 'LOOK' : 'LOOKS'}`}>{tiles(fresh)}</Shelf>}
            {reach.length > 0 && <Shelf title="WITHIN REACH" count={`${(p.coins ?? 0).toLocaleString()} COINS`}>{tiles(reach)}</Shelf>}
            {(sells || pro) && (
              <section className="s2-vault" ref={vaultRef}>
                <header className="s2-vault-head"><h2><IconCrown size={18} /> PRO VAULT</h2><span>{pro ? 'INCLUDED WITH PRO' : 'INCLUDED WITH BAP PRO'}</span></header>
                {!pro && <ProCard />}
                <Shelf title="THE VAULT" count={`${ITEMS.filter(i => i.pro).length} LOOKS`} className="s2-shelf--vault">{tiles(ITEMS.filter(i => i.pro))}</Shelf>
              </section>
            )}
            <section className="s2-block">
              <header className="s2-head"><h2>EARNING COINS</h2><button className="s2-link" onClick={() => nav('achievements')}>ACHIEVEMENTS <IconArrow size={12} /></button></header>
              <div className="s2-pay">
                <span><b>+{COINS.season}</b><small>A SEASON</small></span>
                <span><b>+{COINS.playoffs}</b><small>PLAYOFFS</small></span>
                <span><b>+{COINS.ring}</b><small>TITLE</small></span>
                <span><b>+{COINS.award}</b><small>AWARD</small></span>
              </div>

            </section>
          </>
        ) : (
          group.tabs.map(slot => {
            const list = sellable(shown(slot).sort(slotOrder))
            const n = list.length + (DEFAULTS[slot] === null ? 1 : 0)
            return (
              <Shelf key={slot} slot={slot} title={SLOTS.find(s => s.id === slot)?.label.toUpperCase()} count={`${shown(slot).filter(i => owns(i.id)).length}/${shown(slot).length}`} rows={n > 8 ? 2 : 1}>
                {DEFAULTS[slot] === null && <DefaultCard slot={slot} equipped={!p.equip?.[slot]} onPick={() => pickDefault(slot)} name={name} />}
                {list.map(i => <ItemCard key={i.id} item={i} deal={dealPrice(i.id)} equipped={equipOf(i)} onOpen={setOpen} name={name} />)}
              </Shelf>
            )
          })
        )}
      </div>
      <AnimatePresence>{open && <ItemSheet key={open} id={open} name={name} onClose={() => setOpen(null)} onNeedCoins={() => setTab(sells ? 'coins' : 'featured')} />}</AnimatePresence>
      <ScreenFooter />
    </div>
  )
}

export default function AppShop(props) {
  return IS_APP ? <AppShopApp {...props} /> : <AppShopWeb {...props} />
}
