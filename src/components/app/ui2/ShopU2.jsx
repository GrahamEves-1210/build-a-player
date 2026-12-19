import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useProgress, buy, equip, owns, priceOf, lockReason, dealsFor, claimFreeCoins, msToReset, isPro, COINS, achStats, walletOpen, DISCORD_COINS, AD_COINS, BOOSTS, buyBoost, buyFreeze, startBoost, boostLeftMs, TIMED, FREEZE_PRICE, FREEZE_MAX, dayKey } from '../../../lib/progress'
import { openCheckout } from '../../../lib/webCheckout'
import { rewardedReady, rewardedOn } from '../../../lib/rewardedAd'
import { PLAY_BILLING } from '../../../lib/platform'
import { useStorePrices } from '../../../lib/iap'
import { COIN_PACKS } from '../../../lib/coins'
import { SLOTS, RARITY, ITEMS, itemById, DEFAULTS, SLOT_GROUPS, isFresh } from '../../../lib/cosmetics'
import { achById } from '../../../lib/achievements'
import { getUsername } from '../../../lib/discord'
import { sfx, haptic, previewVictory, warmVictory, flyCoins } from '../../../lib/juice'
import { motionReduced } from '../../../lib/settings'
import { useReferral, REFERRAL_COINS } from '../../../lib/referral'
import { TIERS, TIER_XP, daysLeft, daysLeftText } from '../../../lib/pass'
import { NameTag, AvatarBadge, ItemPreview } from '../NameTag'
import { IconLock, IconGift, IconCrown, IconPlay, IconDiscord, IconBolt, IconFlame, IconShield, IconSend, IconBag } from '../icons'
import { APP_CLEAN } from '../../../lib/appClean'
import { SceneArt } from './AppArt'
import InviteCoins from '../InviteCoins'
import { useVideoCoins, useDiscordCoins, useSells, PACK_ART, GROUPS, LABEL, shown, slotOrder, fmtLeft } from '../AppShop'
import { SkewButton, MetalTitle, DrawerSheet, Tag, Chev } from './kit'
import { SlantTabs, SlantChips } from './SlantTabs'
import './shop.css'

// The app's Shop on UI2 (phase 2, owner 12-17): a game store. The metal title and the Locker key, the sections on
// slanted tabs (Featured, Coins, Profile, In Game, Pro) with each section's slots as chips under them. Featured: the
// day's deals as a swiped banner (the screen's one primary key is the deal's price), the free coins as one ruled
// panel, the Builder Pass row, then shelves. Coins: the packs (Stripe, or Google Play on Android: openCheckout, as
// before) and Boosts. A slot: its looks as an inventory grid by rarity, owned and equipped marked. A look opens in
// the notched drawer (DrawerSheet) to preview, buy or equip. App only: AppShop renders this behind IS_APP.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
const rar = i => RARITY[i.rarity] ?? RARITY[0]
// the clean look (owner 12-18): small words in sentence case, not caps (APP_CLEAN; the old look keeps its caps)
const sc = s => (APP_CLEAN && typeof s === 'string' ? s.charAt(0) + s.slice(1).toLowerCase() : s)
// a guest's name looks show the look's own name on them, not "GUEST" (the drawer still shows the player's label)
const SELF_NAMED = ['nameColor', 'nameFx', 'plate']
const slotShort = i => SLOTS.find(s => s.id === i.slot)?.short ?? ''
// where a look shows (the drawer's one line; the player is never "you")
const WHERE = {
  avatar: 'On the player card, in chat and on the Blacktop.',
  nameColor: 'The username, everywhere it shows.',
  nameFx: 'On the username. Stacks with any color.',
  plate: 'Behind the username on the card, in chat and in lobbies.',
  winFx: 'Plays on wins: titles, awards and Blacktop games.',
  winSound: 'The sound of a win, with the victory effect.',
  court: 'The court Blacktop games are played on.',
  reel: 'The spin reels on the build screen.',
  entrance: 'Plays on the seat on joining a Trait Auction or Blacktop lobby. The whole lobby sees it.',
  stage: 'The backdrop behind the player on the build screen, in every sport.',
}

// ── pieces ────────────────────────────────────────────────────────────────────────────────────────────────────
const Coin = ({ big = false }) => <span className={`coin-ico${big ? '' : ' coin-ico--sm'} u2s-coin`} aria-hidden="true" />
const Price = ({ n, was = null }) => <span className="u2s-price"><Coin />{n.toLocaleString()}{was != null && <s>{was.toLocaleString()}</s>}</span>

function Head({ title, end = null, children }) {
  return (
    <header className="u2s-head">
      <h2>{title}</h2>
      <i className="u2s-head-rule" aria-hidden="true" />
      {end != null && <span className="u2s-head-end">{sc(end)}</span>}
      {children}
    </header>
  )
}

// what a tile says under its name: equipped, owned, how it's earned, or its price
function TileFoot({ item, deal, equipped }) {
  if (owns(item.id)) return <span className={`u2s-own${equipped ? ' is-on' : ''}`}>{sc(equipped ? 'EQUIPPED' : 'OWNED')}</span>
  if (item.ach) return <span className="u2s-earnby">{sc('EARN IT')}</span>
  if (item.pass) return <span className="u2s-earnby"><IconLock size={12} /> {sc('TIER')} {item.pass.tier}</span>
  if (item.streak) return <span className="u2s-earnby"><IconFlame size={12} /> {sc('DAY')} {item.streak}</span>
  if (item.cup) return <span className="u2s-earnby">{sc('TOP 10')}</span>
  if (item.tourney) return <span className="u2s-earnby is-gold">{sc('CHAMPION')}</span>
  if (item.pro) return <span className="u2s-earnby is-gold"><IconCrown size={12} /> {APP_CLEAN ? 'Pro' : 'PRO'}</span>
  return <Price n={deal ?? item.price} />
}
function Flag({ item, deal }) {
  const mine = owns(item.id)
  if (deal != null && !mine) return <Tag className="u2s-flag">-30%</Tag>
  if (APP_CLEAN) return null   // NEW has its own shelf, PASS its tier line
  if (!item.pro && isFresh(item)) return <Tag className="u2s-flag">NEW</Tag>
  if (item.pass && !mine) return <Tag gold className="u2s-flag">PASS</Tag>
  return null
}

// a look on a shelf or in a slot's grid: its preview on a floor lit in its rarity, the name, the rarity, the state
function ItemTile({ item, deal, equipped, onOpen, name, guest = false }) {
  const mine = owns(item.id)
  const lock = mine ? null : lockReason(item.id)
  const selfNamed = APP_CLEAN && guest && SELF_NAMED.includes(item.slot)
  return (
    <button type="button" className={`u2s-tile u2s-tile--${item.slot} r${item.rarity}${mine ? ' is-owned' : ''}${equipped ? ' is-equipped' : ''}${lock ? ' is-locked' : ''}${selfNamed ? ' is-named' : ''} u2-press`}
      style={{ '--rar': rar(item).color }} onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); onOpen(item.id) }} aria-label={`${item.name}, ${rar(item).name}`}>
      <span className="u2s-tile-stage">
        <ItemPreview item={item} name={selfNamed ? item.name : name} />
        {lock && <span className="u2s-tile-lock" aria-hidden="true"><IconLock size={13} /></span>}
      </span>
      <b className="u2s-tile-name">{item.name}</b>
      <span className="u2s-tile-rar">{rar(item).name}</span>
      <span className="u2s-tile-foot"><TileFoot item={item} deal={deal} equipped={equipped} /></span>
      <Flag item={item} deal={deal} />
    </button>
  )
}
// a slot's default (no avatar, no plate...): always owned, free
function DefaultTile({ slot, equipped, onPick, name, guest = false }) {
  const named = APP_CLEAN && guest && SELF_NAMED.includes(slot)
  if (named) name = 'None'
  return (
    <button type="button" className={`u2s-tile u2s-tile--${slot} r0 is-owned${equipped ? ' is-equipped' : ''}${named ? ' is-named' : ''} u2-press`} style={{ '--rar': '#9fb3a8' }} onClick={onPick}>
      <span className="u2s-tile-stage">
        {slot === 'reel' || slot === 'entrance' ? <ItemPreview item={{ slot, id: null }} name={name} /> : slot === 'avatar' ? <AvatarBadge name={name} size={58} cos={{}} /> : slot === 'plate' ? <NameTag name={name} cos={{}} className="ip-name" /> : <span className="ip-name"><NameTag name={name} cos={{}} /></span>}
      </span>
      <b className="u2s-tile-name">{slot === 'avatar' ? 'Initial' : 'None'}</b>
      <span className="u2s-tile-rar">Default</span>
      <span className="u2s-tile-foot"><span className={`u2s-own${equipped ? ' is-on' : ''}`}>{sc(equipped ? 'EQUIPPED' : 'FREE')}</span></span>
    </button>
  )
}

// a shelf: a row of tiles the thumb swipes
function Shelf({ title, end, children }) {
  return (
    <section className="u2s-shelf">
      <Head title={title} end={end} />
      <div className="u2s-shelf-row">{children}</div>
    </section>
  )
}

// ── the day's deals: one a slide, swiped like a store's banner; it turns by itself once through and stops for good
// the moment the player touches it ──────────────────────────────────────────────────────────────────────────────
function Deals({ items, dealPrice, equipOf, onOpen, name, resetIn }) {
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
    }, 4600)
    return () => clearInterval(t)
  }, [items.length])
  if (!items.length) return null
  const onScroll = () => { const el = ref.current; if (!el) return; const w = (el.children[0]?.offsetWidth ?? 0) + 10 || 1; setAt(Math.min(items.length - 1, Math.round(el.scrollLeft / w))) }
  const go = i => { const el = ref.current; held.current = true; el?.scrollTo({ left: el.children[i].offsetLeft - el.children[0].offsetLeft, behavior: motionReduced() ? 'auto' : 'smooth' }) }
  return (
    <section className="u2s-deals" aria-label="Today's deals">
      <Head title="TODAY'S DEALS" end={`NEW IN ${resetIn}`} />
      <div className="u2s-deals-row" ref={ref} onScroll={onScroll} onPointerDown={() => { held.current = true }} onTouchStart={() => { held.current = true }}>
        {items.map(it => {
          const mine = owns(it.id), deal = dealPrice(it.id), eq = equipOf(it)
          return (
            <button key={it.id} type="button" className={`u2s-deal u2s-tile--${it.slot}${mine ? ' is-owned' : ''} u2-press`} style={{ '--rar': rar(it).color }}
              onClick={() => { sfx('tap'); onOpen(it.id) }} aria-label={`${it.name}, ${rar(it).name} ${slotShort(it).toLowerCase()}`}>
              <span className="u2s-deal-frame" aria-hidden="true" />
              <span className="u2s-deal-stage">
                {it.slot === 'avatar' ? <AvatarBadge cos={{ avatar: it.id }} name={name} size={92} /> : <ItemPreview item={it} name={name} big={it.slot !== 'court' && it.slot !== 'stage'} />}
              </span>
              <span className="u2s-deal-info">
                <b className={`u2s-deal-name${it.name.length > 13 ? ' is-long' : ''}`}>{it.name}</b>
                <span className="u2s-deal-rar">{rar(it).name} {slotShort(it).toLowerCase()}</span>
                {mine
                  ? <span className={`u2s-own u2s-deal-own${eq ? ' is-on' : ''}`}>{sc(eq ? 'EQUIPPED' : 'OWNED')}</span>
                  : (
                    <span className="u2s-deal-buy">
                      <span className="u2-btn u2-btn--primary u2-btn--sm u2s-deal-key"><span className="u2-btn-face" aria-hidden="true" /><span className="u2-btn-label"><Coin />{(deal ?? it.price).toLocaleString()}</span></span>
                      {deal != null && <s>{it.price.toLocaleString()}</s>}
                    </span>
                  )}
              </span>
              {deal != null && !mine && <Tag className="u2s-deal-off">-30%</Tag>}
            </button>
          )
        })}
      </div>
      {items.length > 1 && (
        <div className="u2s-dots" role="tablist" aria-label="Deals">
          {items.map((it, i) => <button key={it.id} type="button" role="tab" aria-selected={i === at} aria-label={it.name} className={i === at ? 'is-on' : ''} onClick={() => go(i)} />)}
        </div>
      )}
    </section>
  )
}

// ── free coins: one ruled panel, a row an offer (the whole row is the key) ─────────────────────────────────────
const EARN_NAME = { 'DAILY DROP': 'Daily drop', 'WATCH AN AD': 'Watch an ad', 'JOIN DISCORD': 'Join Discord', 'INVITE A FRIEND': 'Invite a friend' }
function EarnRow({ art, title, amount, go, hot = false, done = false, busy = false, disabled = false, onClick, tone = '' }) {
  return (
    <button type="button" className={`u2s-earn${hot ? ' is-hot' : ''}${done ? ' is-done' : ''}${tone ? ` u2s-earn--${tone}` : ''}`} onClick={onClick} disabled={disabled}
      onPointerDown={() => haptic('light')}>
      <span className="u2s-earn-art" aria-hidden="true">{art}</span>
      <b className="u2s-earn-name">{APP_CLEAN ? (EARN_NAME[title] ?? title) : title}</b>
      <span className="u2s-earn-amt">{amount}</span>
      <span className={`u2s-earn-go${go === 'SIGN IN' ? ' is-lock' : ''}`}>{busy ? <span className="bt-dots bt-dots--btn" aria-label="Working"><i /><i /><i /></span> : go === 'SIGN IN' ? <IconLock size={16} aria-label="Sign in" /> : sc(go)}</span>
    </button>
  )
}
function FreeCoins({ p, pro, onInvite }) {
  const video = useVideoCoins()
  const discord = useDiscordCoins(p)
  const ref = useReferral(p.signedIn ? (p.user?.id ?? null) : null)
  const open = walletOpen()
  const claim = () => {
    if (!open) { signIn(); return }
    if (!p.freeReady) return
    if (claimFreeCoins()) { sfx('coins'); haptic('success') }
  }
  const showVideo = rewardedOn() && rewardedReady()
  const ready = (open && p.freeReady ? 1 : 0) + (showVideo && video.can ? 1 : 0)
  const next = fmtLeft(msToReset()).toUpperCase()
  const note = video.note || discord.err
  return (
    <section className="u2s-free" aria-label="Free coins">
      <Head title="FREE COINS" end={open ? (ready ? `${ready} READY` : `NEXT IN ${next}`) : 'SIGN IN TO CLAIM'} />
      <div className="u2s-panel u2s-earns">
        <EarnRow art={<Coin big />} title="DAILY DROP" amount={`+${pro ? COINS.freePro : COINS.free}`} hot={open && p.freeReady} done={open && !p.freeReady}
          go={!open ? 'SIGN IN' : p.freeReady ? 'CLAIM' : next} onClick={claim} />
        {showVideo && <EarnRow art={<IconPlay size={24} />} tone="video" title="WATCH AN AD" amount={`+${AD_COINS}`} hot={open && video.can} done={open && !video.can}
          go={!open ? 'SIGN IN' : video.can ? `${video.left} LEFT` : 'DONE'} busy={video.busy} disabled={video.busy} onClick={video.watch} />}
        {!p.discordPaid && <EarnRow art={<IconDiscord size={28} />} tone="discord" title="JOIN DISCORD" amount={`+${DISCORD_COINS}`} hot={p.signedIn && discord.linked}
          go={!p.signedIn ? 'SIGN IN' : discord.linked ? 'CLAIM' : 'JOIN'} busy={discord.busy && !discord.linked} disabled={discord.busy} onClick={discord.act} />}
        {ref && (ref.guest || !p.signedIn || ref.code) && <EarnRow art={<IconSend size={24} />} tone="invite" title="INVITE A FRIEND" amount={`+${ref.coins ?? REFERRAL_COINS}`}
          go={!p.signedIn ? 'SIGN IN' : 'INVITE'} onClick={() => { sfx('tap'); if (!p.signedIn) signIn(); else onInvite() }} />}
      </div>
      {note && <p className="u2s-note">{note}</p>}
    </section>
  )
}

// ── the Builder Pass in one row: the level, its bar, what's waiting (the pass opens on a tap) ─────────────────
function PassRow() {
  const p = useProgress()
  const bp = p.bp
  if (!bp) return null
  const s = bp.season
  const pct = bp.tier >= TIERS ? 100 : Math.min(100, (bp.into / TIER_XP) * 100)
  return (
    <button type="button" className={`u2s-pass u2s-panel${bp.owned ? ' is-premium' : ''}${APP_CLEAN ? ' u3s-pass' : ''} u2-press`} onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); nav('pass') }}>
      {/* the clean look (owner 12-19): the pass on its scene, the goat with the trophy standing in the light */}
      {APP_CLEAN && <><SceneArt name="pass" bg="/footballbackground-soft.webp" pos="50% 50%" />
        <img className="u3s-goat" src="/brand/goat/goat-trophy-420.webp" alt="" aria-hidden="true" decoding="async" draggable={false} /></>}
      <span className="u2s-pass-lv"><small>LV</small><b>{bp.tier}</b></span>
      <span className="u2s-pass-mid">
        <b className="u2s-pass-name">BUILDER PASS</b>
        <span className="u2s-meter" aria-hidden="true"><span style={{ width: `${Math.max(3, pct)}%` }} /></span>
        <small>{APP_CLEAN ? `${s.title || s.name}, ${bp.over ? 'season over' : daysLeftText(daysLeft(s, dayKey())).toLowerCase()}` : `${(s.title || s.name).toUpperCase()}, ${bp.over ? 'SEASON OVER' : daysLeftText(daysLeft(s, dayKey())).toUpperCase()}`}</small>
      </span>
      {bp.ready > 0 ? <span className="u2s-pass-claim">{sc('CLAIM')} <b>{bp.ready}</b></span> : <Chev dir="right" className="u2s-go" />}
    </button>
  )
}

// ── coins for money: Stripe Checkout (the app opens it in the phone's browser), Google Play on Android ─────────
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
    <section className="u2s-packs-wrap">
      <Head title="COIN PACKS" end={PLAY_BILLING ? (APP_CLEAN ? null : 'GOOGLE PLAY') : 'SECURE CHECKOUT'} />
      <div className="u2s-packs">
        {COIN_PACKS.map((pack, i) => (
          <button key={pack.id} type="button" className={`u2s-pack u2-press${pack.tag ? ' is-tagged' : ''}`} style={{ '--i': i }} onPointerDown={() => haptic('light')} onClick={() => buyIt(pack)} disabled={!!busy}
            aria-label={`${pack.coins.toLocaleString()} coins, ${store[pack.id] ?? `$${pack.usd.toFixed(2)}`}`}>
            <span className="u2s-pack-frame" aria-hidden="true" />
            <span className="u2s-pack-art" aria-hidden="true"><img src={PACK_ART[i] ?? PACK_ART.at(-1)} alt="" draggable={false} /></span>
            <span className="u2s-pack-n"><b>{pack.coins.toLocaleString()}</b><small>COINS</small></span>
            <span className="u2-btn u2-btn--secondary u2-btn--sm u2s-pack-price"><span className="u2-btn-face" aria-hidden="true" /><span className="u2-btn-label">{busy === pack.id ? <span className="bt-dots bt-dots--btn" aria-label="Working"><i /><i /><i /></span> : store[pack.id] ?? `$${pack.usd.toFixed(2)}`}</span></span>
            {pack.tag && <Tag gold className="u2s-pack-tag">{pack.tag}</Tag>}
          </button>
        ))}
      </div>
      {note && <p className="u2s-note">{note}</p>}
      <p className="u2s-fine">{p.signedIn ? 'Paid through Stripe.' : 'Sign in to buy coins.'}</p>
    </section>
  )
}

function VideoRow() {
  const { busy, note, left, can, watch } = useVideoCoins()
  return (
    <section className="u2s-free">
      <Head title="FREE COINS" />
      <div className="u2s-panel u2s-earns">
        <EarnRow art={<IconPlay size={24} />} tone="video" title="WATCH AN AD" amount={`+${AD_COINS}`} hot={walletOpen() && can} done={walletOpen() && !can}
          go={!walletOpen() ? 'SIGN IN' : can ? `${left} LEFT` : 'DONE'} busy={busy} disabled={busy} onClick={watch} />
      </div>
      {note && <p className="u2s-note">{note}</p>}
    </section>
  )
}

function Earning() {
  return (
    <section>
      <Head title="EARNING COINS"><button type="button" className="u2s-link" onClick={() => nav('achievements')}>{APP_CLEAN ? 'Achievements' : 'ACHIEVEMENTS'} <Chev dir="right" /></button></Head>
      <div className="u2s-pay">
        <span><b>+{COINS.season}</b><small>A SEASON</small></span>
        <span><b>+{COINS.playoffs}</b><small>PLAYOFFS</small></span>
        <span><b>+{COINS.ring}</b><small>TITLE</small></span>
        <span><b>+{COINS.award}</b><small>AWARD</small></span>
      </div>
    </section>
  )
}

// ── boosts: consumables for coins (Coin Rush comes from the Builder Pass and is used here), and streak freezes ─
const BOOST_ART = { xp: <IconBolt size={26} />, rush: <span className="coin-ico" />, hot: <IconFlame size={26} />, heal: <b>+</b>, freeze: <IconShield size={26} /> }
function Boosts({ p, onNeedCoins }) {
  const [msg, setMsg] = useState('')
  const [got, setGot] = useState(null)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(t) }, [])
  const leftMs = k => (TIMED[k] ? boostLeftMs(k) : 0)
  const flash = k => { setGot(k); setTimeout(() => setGot(g => (g === k ? null : g)), 900) }
  const useIt = k => { if (startBoost(k)) { sfx('coins'); haptic('success'); flash(k) } }
  const holding = r => (r.k === 'rush' ? `${r.have} Coin Rush${r.have === 1 ? '' : 'es'}` : r.k === 'xp' ? `${r.have} hour${r.have === 1 ? '' : 's'} of 2x XP` : r.have === 1 ? r.unit : `${r.unit}s`)
  const rows = [
    ...Object.entries(BOOSTS).map(([k, b]) => ({ k, name: b.per > 1 ? `${b.name}, ${b.per} ${b.unit}s` : b.name, desc: b.desc, price: b.price, passOnly: b.passOnly, have: p.boosts?.[k] ?? 0, unit: b.unit })),
    { k: 'freeze', name: 'Streak Freeze', desc: `Covers one missed day of the login streak. Hold up to ${FREEZE_MAX}.`, price: FREEZE_PRICE, have: p.streak?.freezes ?? 0, unit: 'freeze', full: (p.streak?.freezes ?? 0) >= FREEZE_MAX },
  ]
  const buyIt = k => {
    if (!walletOpen()) { signIn(); return }
    const r = k === 'freeze' ? buyFreeze() : buyBoost(k)
    if (r.ok) { sfx('equip'); haptic('success'); setMsg(''); flash(k) }
    else if (r.short || /more coins/.test(r.reason || '')) { haptic('light'); onNeedCoins() }
    else { sfx('deny'); setMsg(r.reason) }
  }
  return (
    <section>
      <Head title="BOOSTS" />
      <div className="u2s-panel u2s-boosts">
        {rows.map(r => {
          const on = leftMs(r.k) > 0
          return (
            <div key={r.k} className={`u2s-boost u2s-boost--${r.k}${got === r.k ? ' is-got' : ''}`}>
              <span className="u2s-boost-art" aria-hidden="true">{BOOST_ART[r.k]}</span>
              <span className="u2s-boost-txt">
                <b>{r.name}</b>
                <small>{r.desc}</small>
                {on && <em className="is-on">ON, {fmtLeft(leftMs(r.k))} left</em>}
                {p.signedIn && r.have > 0 && <em>Holding {holding(r)}</em>}
              </span>
              {TIMED[r.k] && r.have > 0
                ? <SkewButton variant="ghost" size="sm" className="u2s-boost-key" onClick={() => useIt(r.k)}>{on ? (r.k === 'rush' ? '+3 HRS' : '+1 HR') : 'USE'}</SkewButton>
                : r.passOnly
                  ? <SkewButton variant="ghost" size="sm" className="u2s-boost-key" onClick={() => nav('pass')}>PASS</SkewButton>
                  : <SkewButton variant="secondary" size="sm" className="u2s-boost-key" onClick={() => buyIt(r.k)} disabled={r.full}>{r.full ? 'FULL' : <><Coin />{r.price.toLocaleString()}</>}</SkewButton>}
            </div>
          )
        })}
      </div>
      {msg && <p className="u2s-note">{msg}</p>}
    </section>
  )
}

// ── a look, in the notched drawer: its preview on the lit floor, where it shows, BUY / EQUIP ───────────────────
function ItemDrawer({ id, open, onClose, name, onNeedCoins }) {
  const p = useProgress()
  const item = id ? itemById(id) : null
  const [short, setShort] = useState(false)
  const [msg, setMsg] = useState('')
  const [bought, setBought] = useState(false)
  const [justEquipped, setJustEquipped] = useState(false)
  const buyRef = useRef(null)
  useEffect(() => { setMsg(''); setShort(false) }, [id])
  if (!item) return <><DrawerSheet open={false} onClose={onClose} title="" /></>
  const mine = owns(item.id)
  const lock = mine ? null : lockReason(item.id)
  const price = priceOf(item.id)
  const equipped = p.equip?.[item.slot] === item.id
  const isFx = item.slot === 'winFx' || item.slot === 'winSound'
  // a slot's own default (the Blacktop court) can't be taken off: there is nothing under it to go back to
  const stays = isFx || DEFAULTS[item.slot] === item.id
  const doBuy = () => {
    if (!walletOpen()) { signIn(); return }
    const r = buy(item.id)
    // the coins leave the counter for the key, then the look unlocks
    if (r.ok) { setMsg(''); flyCoins(buyRef.current).then(() => { setBought(true); setTimeout(() => setBought(false), 1700) }) }
    else if (r.short) { haptic('light'); onClose(); onNeedCoins() }   // not enough coins: off to the coins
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
  const go = to => () => { onClose(); nav(to) }
  const tags = [item.pro && 'PRO VAULT', item.pass && 'BUILDER PASS', item.ach && 'ACHIEVEMENT REWARD'].filter(Boolean)
  return (
    <>
      <DrawerSheet open={open} onClose={onClose} title={item.name} className="u2s-drawer">
        <div className="u2s-sheet" style={{ '--rar': rar(item).color }}>
          <div className={`u2s-sheet-stage u2s-tile--${item.slot}${justEquipped ? ' is-flash' : ''}`} onClick={isFx ? preview : undefined}>
            {item.slot === 'avatar'
              ? <span className="u2s-sheet-av"><AvatarBadge cos={{ avatar: item.id }} name={name} size={104} /><NameTag self name={name} className="u2s-sheet-nt" /></span>
              : <ItemPreview item={item} name={name} big />}
            {isFx && <span className="u2s-sheet-tap"><IconPlay size={13} /> TAP TO {item.slot === 'winSound' ? 'PLAY' : 'PREVIEW'}</span>}
          </div>
          <p className="u2s-sheet-rar"><b>{rar(item).name}</b> {slotShort(item).toLowerCase()}{tags.length ? <em>{tags.join(', ')}</em> : null}</p>
          <p className="u2s-sheet-where">{WHERE[item.slot]}</p>
          {mine ? (
            <div className="u2s-sheet-keys">
              {isFx && <SkewButton variant="secondary" size="sm" onClick={preview}>{item.slot === 'winSound' ? 'PLAY' : 'PREVIEW'}</SkewButton>}
              {equipped && stays
                ? <span className="u2s-own is-on u2s-sheet-state">EQUIPPED</span>
                : equipped
                  ? <SkewButton variant="secondary" onClick={doEquip}>TAKE IT OFF</SkewButton>
                  : <SkewButton variant="primary" onClick={doEquip} className="u2s-sheet-main">{justEquipped ? 'EQUIPPED' : 'EQUIP'}</SkewButton>}
            </div>
          ) : lock ? (
            <>
              <p className="u2s-sheet-lock"><IconLock size={15} /> {lock.toUpperCase()}</p>
              {ach && <p className="u2s-sheet-hint">{ach.desc}: <b>{achNow.toLocaleString()}/{ach.goal.toLocaleString()}</b></p>}
              {item.cup && <p className="u2s-sheet-hint">Finish a week of Daily Challenges in the Weekly Cup's top 10.</p>}
              {item.streak && <p className="u2s-sheet-hint">Log in {item.streak} days in a row, then claim it on the Daily tab.</p>}
              {item.pass && <p className="u2s-sheet-hint">On the Builder Pass {item.pass.track === 'premium' ? 'premium track' : 'free track'}, tier {item.pass.tier}. Not sold for coins.</p>}
              {item.pro && <p className="u2s-sheet-hint">Included with BAP Pro.</p>}
              <div className="u2s-sheet-keys">
                {ach && <SkewButton variant="secondary" size="sm" onClick={go('achievements')}>ACHIEVEMENTS</SkewButton>}
                {item.pro && <SkewButton variant="secondary" size="sm" onClick={go('pro')}>SEE PRO</SkewButton>}
                {(item.cup || item.streak) && <SkewButton variant="secondary" size="sm" onClick={go('daily')}>DAILY</SkewButton>}
                {item.pass && <SkewButton variant="secondary" size="sm" onClick={go('pass')}>OPEN THE PASS</SkewButton>}
              </div>
            </>
          ) : (
            <>
              <div className="u2s-sheet-keys">
                {isFx && <SkewButton variant="secondary" size="sm" onClick={preview}>{item.slot === 'winSound' ? 'PLAY' : 'PREVIEW'}</SkewButton>}
                <span ref={buyRef} className={`u2s-sheet-buy${short ? ' is-short' : ''}`}>
                  <SkewButton variant="primary" className="u2s-sheet-main" onClick={doBuy}>BUY <Coin big />{price.toLocaleString()}</SkewButton>
                </span>
                {price < item.price && <s className="u2s-sheet-was" aria-label={`Was ${item.price.toLocaleString()}`}>{item.price.toLocaleString()}</s>}
              </div>
              <p className="u2s-sheet-hint">{msg ? `${msg}.` : <>{name} has <b>{(p.coins ?? 0).toLocaleString()}</b> coins.</>}</p>
            </>
          )}
        </div>
      </DrawerSheet>
      {bought && createPortal(
        <div className="sh-bought" style={{ '--rar': rar(item).color }}>
          <div className="sh-bought-card u2s-bought">
            <span className="sh-bought-in u2s-bought-word">UNLOCKED</span>
            <span className="sh-bought-in">{item.slot === 'avatar' ? <AvatarBadge cos={{ avatar: item.id }} name={name} size={72} /> : <ItemPreview item={item} name={name} />}</span>
            <span className="sh-bought-name sh-bought-in">{item.name}</span>
          </div>
        </div>, document.body)}
    </>
  )
}

// ── the screen ────────────────────────────────────────────────────────────────────────────────────────────────
export default function ShopU2({ tab: initialTab = 'featured' }) {
  useEffect(() => { warmVictory() }, [])   // victory sounds ready for previews
  const p = useProgress()
  const [tab, setTab] = useState(initialTab)
  const bodyRef = useRef(null)
  const lastIn = useRef({})   // each section reopens on the chip it was left on
  const [sheet, setSheet] = useState({ id: null, open: false })
  const openItem = id => setSheet({ id, open: true })
  const closeItem = () => setSheet(s => ({ ...s, open: false }))
  const [invite, setInvite] = useState(false)
  const name = getUsername(p.user) || 'Guest'
  const guest = !getUsername(p.user)
  const deals = useMemo(() => dealsFor(), [])
  const dealPrice = id => deals.find(d => d.id === id)?.price ?? null
  const pro = isPro()
  const sells = useSells()
  // five sections: the Pro Vault is its own, as a real store's premium aisle
  const groups = [...GROUPS, ...(sells || pro ? [{ id: 'pro', label: 'Pro', tabs: ['vault'] }] : [])].map(g => ({ ...g, tabs: g.tabs.filter(t => sells || t !== 'coins') }))
  const group = groups.find(g => g.tabs.includes(tab)) ?? groups[0]
  const isSlots = SLOT_GROUPS.some(g => g.id === group.id)
  const slotTab = isSlots ? (group.tabs.includes(tab) ? tab : group.tabs[0]) : null
  lastIn.current[group.id] = tab
  const top = () => bodyRef.current?.scrollTo({ top: 0 })
  const openGroup = id => { const g = groups.find(x => x.id === id); if (!g || g.id === group.id) return; setTab(lastIn.current[g.id] ?? g.tabs[0]); top() }
  const ownedCount = ITEMS.filter(i => owns(i.id) && !i.free).length
  const reach = useMemo(() => ITEMS.filter(i => !i.unlock && !owns(i.id) && !lockReason(i.id) && i.price && !i.ach && !i.vault && priceOf(i.id) <= Math.max(300, (p.coins ?? 0))).sort((a, b) => b.price - a.price).slice(0, 8), [p.coins, p.owned]) // eslint-disable-line react-hooks/exhaustive-deps
  const equipOf = i => p.equip?.[i.slot] === i.id
  const sellable = list => list.filter(i => sells || !i.pro || owns(i.id))
  const tiles = list => sellable(list).map(i => <ItemTile key={i.id} item={i} deal={dealPrice(i.id)} equipped={equipOf(i)} onOpen={openItem} name={name} guest={guest} />)
  const fresh = ITEMS.filter(i => isFresh(i) && (!i.vault || owns(i.id)))
  const [resetMs, setResetMs] = useState(msToReset)
  useEffect(() => { const t = setInterval(() => setResetMs(msToReset()), 30000); return () => clearInterval(t) }, [])
  const resetIn = fmtLeft(resetMs).toUpperCase()
  const needCoins = () => { setTab(sells ? 'coins' : 'featured'); top() }
  const vault = ITEMS.filter(i => i.pro)

  return (
    <div className="ag-screen sh hub-fit u2s">
      <header className="hub-top u2s-top">
        <div className="u2s-bar">
          <MetalTitle as="h1" className="u2s-title">Shop</MetalTitle>
          {APP_CLEAN ? (
            <button type="button" className="u2s-lockr" onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); nav('locker') }} aria-label={`Locker, ${ownedCount} owned`}>
              <IconBag size={18} /> Locker <b>{ownedCount}</b>
            </button>
          ) : (
            <SkewButton variant="secondary" size="sm" className="u2s-locker" onClick={() => { sfx('tap'); nav('locker') }} aria-label={`Locker, ${ownedCount} owned`}>
              LOCKER <b>{ownedCount}</b>
            </SkewButton>
          )}
        </div>
        <SlantTabs tabs={groups.map(g => ({ id: g.id, label: g.id === 'pro' ? <><IconCrown size={15} className="u2-upright" /> {APP_CLEAN ? 'Pro' : 'PRO'}</> : g.label, gold: g.id === 'pro' }))}
          value={group.id} onChange={openGroup} label="Shop sections" layout="u2s-tab" />
        {group.tabs.length > 1 && (
          <SlantChips label={group.label} value={slotTab ?? tab} onChange={id => { setTab(id); top() }}
            tabs={group.tabs.map(id => ({ id, label: LABEL[id], count: SLOTS.some(s => s.id === id) ? `${shown(id).filter(i => owns(i.id)).length}/${shown(id).length}` : null }))} />
        )}
      </header>

      <div className={`hub-scroll u2s-body u2s-body--${isSlots ? 'grid' : tab}`} ref={bodyRef}>
        {tab === 'boosts' ? (
          <Boosts p={p} onNeedCoins={needCoins} />
        ) : tab === 'coins' ? (
          <>
            {/* videos: AdMob in the app */}
            {rewardedOn() && rewardedReady() && <VideoRow />}
            {sells && <CoinPacks p={p} />}
            <Earning />
          </>
        ) : tab === 'vault' ? (
          <section>
            <button type="button" className="u2s-panel u2s-pro u2-press" onClick={() => { sfx('tap'); nav('pro') }}>
              <span className="u2s-pro-crown" aria-hidden="true"><IconCrown size={30} /></span>
              <span className="u2s-pro-txt"><b>BAP PRO</b><small>{sc(pro ? 'ACTIVE, THE VAULT IS OPEN' : `${vault.length} LOOKS IN THE VAULT`)}</small></span>
              {pro ? <Chev dir="right" className="u2s-go" /> : <span className="u2-btn u2-btn--secondary u2-btn--sm u2s-pro-key"><span className="u2-btn-face" aria-hidden="true" /><span className="u2-btn-label">SEE PRO</span></span>}
            </button>
            <Head title="PRO VAULT" end={`${vault.filter(i => owns(i.id)).length}/${vault.length}`} />
            <div className="u2s-grid">{tiles(vault)}</div>
          </section>
        ) : tab === 'featured' ? (
          <>
            {/* (owner 12-18: the Builder Pass at the top, above the deals, as on the website) */}
            <PassRow />
            <Deals items={sellable(deals.map(d => itemById(d.id)).filter(Boolean))} dealPrice={dealPrice} equipOf={equipOf} onOpen={openItem} name={name} resetIn={resetIn} />
            <FreeCoins p={p} pro={pro} onInvite={() => setInvite(true)} />
            {fresh.length > 0 && <Shelf title="NEW" end={`${fresh.length} ${fresh.length === 1 ? 'LOOK' : 'LOOKS'}`}>{tiles(fresh)}</Shelf>}
            {reach.length > 0 && <Shelf title="WITHIN REACH" end={<><Coin />{(p.coins ?? 0).toLocaleString()}</>}>{tiles(reach)}</Shelf>}
          </>
        ) : (() => {
          // one slot at a time, as an inventory: the chips above pick it
          const slot = slotTab
          const list = sellable(shown(slot).sort(slotOrder))
          return (
            <div className={`u2s-grid u2s-grid--${slot}`} key={slot}>
              {DEFAULTS[slot] === null && <DefaultTile slot={slot} equipped={!p.equip?.[slot]} onPick={() => { equip(slot, null); sfx('tap') }} name={name} guest={guest} />}
              {list.map(i => <ItemTile key={i.id} item={i} deal={dealPrice(i.id)} equipped={equipOf(i)} onOpen={openItem} name={name} guest={guest} />)}
            </div>
          )
        })()}
      </div>

      <ItemDrawer id={sheet.id} open={sheet.open} onClose={closeItem} name={name} onNeedCoins={needCoins} />
      <DrawerSheet open={invite} onClose={() => setInvite(false)} title="INVITE A FRIEND" className="u2s-drawer">
        <p className="u2s-sheet-where">A friend who joins on {name}'s link and plays a first season pays coins to both accounts.</p>
        <div className="u2s-invite"><InviteCoins name={name} /></div>
      </DrawerSheet>
    </div>
  )
}
