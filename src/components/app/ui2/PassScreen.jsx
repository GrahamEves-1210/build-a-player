import { useEffect, useRef, useState } from 'react'
import { useProgress, claimPass, buyPassCoins, dayKey, walletOpen, startRush, rushLeftMs, startBoost, boostLeftMs } from '../../../lib/progress'
import { TIERS, TIER_XP, PASS_PRICE, PASS_COINS, passValue, nextSeason, daysLeft as daysLeftOf, daysLeftText, passSale, saleEnds } from '../../../lib/pass'
import { itemById, RARITY } from '../../../lib/cosmetics'
import { openCheckout } from '../../../lib/webCheckout'
import { track } from '../../../lib/track'
import { IS_APP, PLAY_BILLING } from '../../../lib/platform'
import { useStorePrices, passProductId } from '../../../lib/iap'
import { getUsername } from '../../../lib/discord'
import { sfx, haptic, claimFx } from '../../../lib/juice'
import { AvatarBadge, ItemPreview } from '../NameTag'
import { IconClose, IconLock, IconCheck, IconBolt, IconCrown } from '../icons'
import { RewardArt, rewardLabel, rewardKind, gotLabel, useSells, fmtLeft } from '../AppPass'
import { SkewButton, MetalTitle, DrawerSheet } from './kit'
import './pass2.css'

// The app's Builder Pass (UI2, owner 12-17): the season's title in metal, the level on a slanted plate with its bar and
// the clock, the screen's one key (SIGN IN, CLAIM ALL, or the premium track when there's nothing else to do), then the
// road: the levels along a rail, the free track over the premium one, swiped sideways and opened on the level the player
// is on. The premium offer opens in the drawer; how it works in another. App only (AppPass routes the app here).

const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
const COIN_ERR = {
  closed: 'The pass is no longer on sale.',
  price: 'The price has changed. Update the game and try again.',
  offline: "Couldn't connect. Try again.",
  unavailable: "Paying with coins isn't open yet. Try again later.",
}

function Cell({ r, tier, track: tr, reached, claimed, locked, name, onClaim, flash }) {
  if (!r) return <span className={`u2bp-cell u2bp-cell--${tr} is-empty`} aria-hidden="true" />
  const item = r.item ? itemById(r.item) : null
  const ready = reached && !claimed && !locked
  const state = claimed ? 'is-claimed' : ready ? 'is-ready' : locked ? 'is-locked' : 'is-ahead'
  return (
    <button type="button" className={`u2bp-cell u2bp-cell--${tr} ${state}${flash ? ' is-flash' : ''}`} style={item ? { '--rar': RARITY[item.rarity].color } : undefined}
      onPointerDown={ready ? () => haptic('light') : undefined} onClick={ready ? e => onClaim(tr, tier, e.currentTarget) : undefined} aria-disabled={!ready} tabIndex={ready ? undefined : -1}
      aria-label={`Level ${tier} ${tr === 'p' ? 'premium' : 'free'}: ${rewardLabel(r)}${claimed ? ', claimed' : ready ? ', claim' : locked ? ', premium' : ''}`}>
      <span className="u2bp-cell-art"><RewardArt r={r} name={name} /></span>
      <span className="u2bp-cell-name">{rewardLabel(r)}</span>
      {rewardKind(r) && <span className="u2bp-cell-kind">{rewardKind(r)}</span>}
      {claimed ? <span className="u2bp-cell-mark is-check"><IconCheck size={14} /></span>
        : locked ? <span className="u2bp-cell-mark"><IconLock size={13} /></span> : null}
      {ready && <span className="u2bp-cell-claim"><span>CLAIM</span></span>}
    </button>
  )
}

export default function PassScreen({ onClose }) {
  const p = useProgress()
  const bp = p.bp
  const sells = useSells()
  const name = getUsername(p.user) || 'Guest'
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [coinBusy, setCoinBusy] = useState(false)
  const [coinErr, setCoinErr] = useState('')
  const store = useStorePrices()
  const [flash, setFlash] = useState(null)
  const [got, setGot] = useState(null)
  const [offer, setOffer] = useState(false)
  const [info, setInfo] = useState(false)
  const [, tick] = useState(0)
  const trackRef = useRef(null)
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(t) }, [])
  useEffect(() => { track('pass_view', { meta: { owned: !!bp?.owned, tier: bp?.tier ?? null } }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!got) return; const t = setTimeout(() => setGot(null), 1800); return () => clearTimeout(t) }, [got])
  // the road opens on the level the player is on (one before it, so what's just behind shows too)
  useEffect(() => {
    const row = trackRef.current, el = row?.querySelector(`[data-tier="${Math.max(1, (bp?.tier ?? 1) - 1)}"]`)
    if (row && el) row.scrollLeft = el.offsetLeft - 6
  }, [!!bp]) // eslint-disable-line react-hooks/exhaustive-deps

  const top = (
    <header className="u2bp-top">
      <button type="button" className="u2bp-key" onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); setInfo(true) }} aria-label="How the pass works">?</button>
      <button type="button" className="u2bp-key" onPointerDown={() => haptic('light')} onClick={onClose} aria-label="Close"><IconClose size={18} /></button>
    </header>
  )

  if (!bp) {
    const next = nextSeason(dayKey())
    return (
      <div className="ag-screen u2bp">
        {top}
        <div className="u2bp-hero"><MetalTitle className="u2bp-title">BUILDER PASS</MetalTitle>
          <span className="u2bp-season">{next ? `${next.name.toUpperCase()} STARTS ${new Date(`${next.start}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }).toUpperCase()}` : 'THE NEXT SEASON IS ON ITS WAY'}</span>
        </div>
      </div>
    )
  }

  const s = bp.season
  const value = passValue(s)
  const daysLeft = daysLeftOf(s, dayKey())
  const sale = passSale(dayKey())
  const maxed = bp.tier >= TIERS
  const signedIn = walletOpen()
  const rushMs = rushLeftMs(), xpMs = boostLeftMs('xp')
  const ends = new Date(`${s.end}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const lastDay = new Date(new Date(`${s.end}T12:00:00Z`).getTime() - 86400000).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
  const useXp = () => { if (startBoost('xp')) { sfx('coins'); haptic('success') } }
  const useRush = () => { if (startRush()) { sfx('coins'); haptic('success') } }

  const claim = (tr, tier, el) => {
    const r = claimPass(tr, tier)
    if (!r) { sfx('deny'); return }
    claimFx(el, gotLabel(r))
    setFlash(`${tr}${tier}`); setTimeout(() => setFlash(null), 700)
    sfx(r.coins ? 'coins' : 'equip'); haptic('success')
    if (r.item && !r.dup) setGot(r.item)
  }
  const claimAll = () => {
    let n = 0
    for (let t = 1; t <= bp.tier; t++) {
      for (const tr of bp.owned ? ['f', 'p'] : ['f']) {
        const reward = (tr === 'p' ? s.premium : s.free)[t]
        if (reward && !bp.claimed[tr][t] && claimPass(tr, t)) n++
      }
    }
    if (n) { sfx('coins'); haptic('success') }
  }
  const buy = async () => {
    if (!signedIn) { signIn(); return }
    setErr(''); setBusy(true)
    const r = await openCheckout('pass', { season: s.id })
    setBusy(false)
    if (r === 'error') setErr("Checkout didn't open. Try again.")
  }
  const short = Math.max(0, PASS_COINS - p.coins)
  const buyCoins = async () => {
    if (!signedIn) { signIn(); return }
    setCoinErr(''); setCoinBusy(true)
    const r = await buyPassCoins()
    setCoinBusy(false)
    if (r.ok) { sfx('purchase'); haptic('success'); setOffer(false); return }
    if (r.reason === 'signin') { signIn(); return }
    sfx('deny')
    setCoinErr(r.reason === 'short' ? `The account has ${r.coins.toLocaleString()} coins saved: ${(PASS_COINS - r.coins).toLocaleString()} short.` : COIN_ERR[r.reason] ?? COIN_ERR.offline)
  }
  const coinNote = coinErr && !(short > 0 && coinErr.startsWith('The account has')) ? coinErr : ''
  const premiumOffer = !bp.owned && sells && !bp.over
  // the screen's one primary key: sign in, claim what's waiting, or (nothing else to do) the premium track
  const primary = !signedIn ? 'signin' : bp.ready > 0 ? 'claim' : premiumOffer ? 'offer' : null
  const pct = maxed ? 100 : signedIn ? Math.min(100, (bp.into / TIER_XP) * 100) : 0
  const boosts = bp.owned || p.boosts?.xp > 0 || p.boosts?.rush > 0 || rushMs > 0 || xpMs > 0

  // the premium offer: up under the level when it is the screen's one key (nothing to sign in to or claim), so it shows
  // without scrolling; under the road otherwise (12-18)
  const offerRow = premiumOffer && (
    <section className="u2bp-offer">
      <span className="u2bp-offer-txt">
        <b><IconCrown size={18} /> PREMIUM TRACK</b>
        <span>{value.items} ITEMS AND {value.coins.toLocaleString()} COINS TO EARN</span>
      </span>
      <SkewButton variant={primary === 'offer' ? 'primary' : 'secondary'} size="sm" breathe={primary === 'offer'} tag={sale && !PLAY_BILLING ? `${sale.off}% OFF` : null}
        onClick={() => { sfx('tap'); setOffer(true) }}>UNLOCK</SkewButton>
    </section>
  )

  return (
    <div className="ag-screen u2bp">
      {top}
      <div className="u2bp-scroll">
        <div className="u2bp-hero">
          <MetalTitle className={`u2bp-title${s.title.length > 14 ? ' is-long' : ''}`}>{s.title}</MetalTitle>
          <span className="u2bp-season">BUILDER PASS · {s.name.toUpperCase()}</span>
        </div>

        <section className={`u2bp-level${bp.owned ? ' is-premium' : ''}`} aria-label="Level">
          <span className="u2bp-lv"><small>LV</small><b>{bp.tier}</b></span>
          <span className="u2bp-xp">
            <span className="u2bp-xp-row">
              <b>{maxed ? 'MAX LEVEL' : `${(signedIn ? bp.into : 0).toLocaleString()} / ${TIER_XP.toLocaleString()} XP`}</b>
              <small>{maxed ? `${bp.xp.toLocaleString()} XP` : `OF ${TIERS}`}</small>
            </span>
            <span className="u2bp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={TIER_XP} aria-valuenow={maxed ? TIER_XP : signedIn ? bp.into : 0} aria-label="XP to the next level"><span style={{ width: `${pct}%` }} /></span>
          </span>
          <span className={`u2bp-ends${!bp.over && daysLeft <= 7 ? ' is-soon' : ''}`}>
            {bp.over ? <><b>OVER</b><small>CLAIM BY {ends.toUpperCase()}</small></> : <><b>{daysLeftText(daysLeft)}</b><small>ENDS {lastDay.toUpperCase()}</small></>}
          </span>
        </section>

        {boosts && (
          <div className="u2bp-boosts">
            {bp.owned && <span className="u2bp-chip is-gold"><IconCrown size={14} /> PREMIUM</span>}
            {xpMs > 0 && <span className="u2bp-chip is-on"><IconBolt size={14} /> 2X XP, {fmtLeft(xpMs)}</span>}
            {p.boosts?.xp > 0 && <button type="button" className="u2bp-chip is-use" onClick={useXp}><IconBolt size={14} /> USE 2X XP{p.boosts.xp > 1 ? ` (${p.boosts.xp})` : ''}</button>}
            {rushMs > 0 && <span className="u2bp-chip is-on"><span className="coin-ico coin-ico--sm" /> 2X COINS, {fmtLeft(rushMs)}</span>}
            {p.boosts?.rush > 0 && <button type="button" className="u2bp-chip is-use" onClick={useRush}><span className="coin-ico coin-ico--sm" /> USE COIN RUSH{p.boosts.rush > 1 ? ` (${p.boosts.rush})` : ''}</button>}
          </div>
        )}

        {(primary === 'signin' || primary === 'claim') && (
          <div className="u2bp-cta">
            {primary === 'signin'
              ? <SkewButton breathe onClick={() => { sfx('tap'); signIn() }}>SIGN IN</SkewButton>
              : <SkewButton breathe onClick={claimAll}>CLAIM ALL ({bp.ready})</SkewButton>}
          </div>
        )}

        {primary === 'offer' && offerRow}

        <section className="u2bp-road" aria-label="Rewards by level">
          <div className="u2bp-lanes" aria-hidden="true">
            <span className="u2bp-lane u2bp-lane--f"><b>FREE</b></span>
            <span className="u2bp-lane u2bp-lane--p"><b><IconCrown size={13} /> PREMIUM</b>{!bp.owned && <IconLock size={12} />}</span>
          </div>
          <div className="u2bp-track" ref={trackRef}>
            {Array.from({ length: TIERS }, (_, k) => k + 1).map(t => {
              const reached = signedIn && bp.started && t <= bp.tier
              return (
                <div key={t} data-tier={t} className={`u2bp-col${reached ? ' is-reached' : ''}${t === bp.tier ? ' is-now' : ''}`}>
                  <span className="u2bp-num"><span>{t}</span></span>
                  <Cell r={s.free[t]} tier={t} track="f" reached={reached} claimed={!!bp.claimed.f[t]} locked={false} name={name} onClaim={claim} flash={flash === `f${t}`} />
                  <Cell r={s.premium[t]} tier={t} track="p" reached={reached} claimed={!!bp.claimed.p[t]} locked={!bp.owned} name={name} onClaim={claim} flash={flash === `p${t}`} />
                </div>
              )
            })}
          </div>
        </section>

        {primary !== 'offer' && offerRow}
      </div>

      <DrawerSheet open={offer && premiumOffer} onClose={() => setOffer(false)} title="PREMIUM TRACK" accent={s.name.toUpperCase()} className="u2bp-drawer">
        <div className="u2bp-buy">
          <b className="u2bp-buy-value">{value.items} ITEMS, {value.coins.toLocaleString()} COINS</b>
          <p className="u2bp-buy-line">Plus coins, Coin Rushes and boosts. Every level already reached unlocks at once.</p>
          {sale && !PLAY_BILLING && (
            <span className="u2bp-sale">
              <b>{sale.label}, {sale.off}% OFF</b>
              <span><s>{PASS_PRICE}</s><em>{sale.price}</em></span>
              <small>THROUGH {new Date(saleEnds(sale)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}</small>
            </span>
          )}
          <SkewButton className="u2bp-buy-key" onClick={buy} disabled={busy || coinBusy}>{busy ? 'OPENING…' : `UNLOCK FOR ${store[passProductId(s.id)] ?? (sale && !PLAY_BILLING ? sale.price : PASS_PRICE)}`}</SkewButton>
          <span className="u2bp-fine">{PLAY_BILLING ? 'Paid through Google Play. ' : IS_APP ? 'Secure Stripe checkout on build-a-player.com. ' : ''}One payment for {s.name}, no subscription.</span>
          {err && <span className="u2bp-fine is-err">{err}</span>}
          <SkewButton variant="secondary" className="u2bp-buy-key u2bp-buy-coins" onClick={buyCoins} disabled={busy || coinBusy || (signedIn && short > 0)}>
            <span className="u2bp-price"><span className="coin-ico coin-ico--sm" />{coinBusy ? 'UNLOCKING…' : `UNLOCK FOR ${PASS_COINS.toLocaleString()}`}</span>
          </SkewButton>
          <span className="u2bp-fine">{!signedIn ? 'Sign in to pay with coins.' : short > 0 ? `${p.coins.toLocaleString()} coins in the wallet: ${short.toLocaleString()} short.` : `${p.coins.toLocaleString()} coins in the wallet, ${(p.coins - PASS_COINS).toLocaleString()} left after.`}</span>
          {coinNote && <span className="u2bp-fine is-err">{coinNote}</span>}
        </div>
      </DrawerSheet>

      <DrawerSheet open={info} onClose={() => setInfo(false)} title="HOW IT WORKS" className="u2bp-drawer u2bp-drawer--info">
        <div className="u2bp-info">
          <p>Every {TIER_XP.toLocaleString()} XP earned this season is a level: seasons, missions, live games and the daily login all count. The level starts over next season.</p>
          <p>Pass items are only on the pass; one already owned pays coins instead. A Coin Rush is 3 hours of double coins from every game, and 2x XP an hour of double XP, from when they're used. Hot Hand and Quick Heal are for Career.</p>
        </div>
      </DrawerSheet>

      {got && (
        <div className="sh-bought" style={{ '--rar': RARITY[itemById(got)?.rarity ?? 0].color }} onClick={() => setGot(null)}>
          <div className="sh-bought-card">
            <span className="ag-eyebrow">UNLOCKED</span>
            {itemById(got)?.slot === 'avatar' ? <AvatarBadge cos={{ avatar: got }} name={name} size={72} /> : <ItemPreview item={itemById(got)} name={name} />}
            <span className="sh-bought-name">{itemById(got)?.name}</span>
          </div>
        </div>
      )}
    </div>
  )
}
