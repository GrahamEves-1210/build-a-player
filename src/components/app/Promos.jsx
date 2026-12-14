import { useEffect, useState } from 'react'
import { useProgress, dayKey } from '../../lib/progress'
import { proSale } from '../../lib/pass'
import { sellsHere, onStorefront } from '../../lib/storefront'
import { PRO_PRICE, perMonth } from '../../lib/webCheckout'
import { IS_APP, PLAY_BILLING } from '../../lib/platform'
import { IconArrow, IconCrown } from './icons'
import { useStorePrices, PRO_PLAN_ID } from '../../lib/iap'
import './pass.css'

// BAP Pro, where players look: Home and the Shop (the Builder Pass is the strip, PassStrip.jsx).
// The app outside the US App Store doesn't sell (lib/storefront.js): no prices there,
// and no Pro card for someone who can't buy it.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const PERKS = ['+50% coins', 'No ads', 'Pro Vault', 'Discord role']

function useSells() {
  const [sells, setSells] = useState(sellsHere)
  useEffect(() => onStorefront(() => setSells(sellsHere())), [])
  return sells
}

// Two parts, one card (the whole card is the button): what it is and what you get on the
// left; the price and the call on the right, past a thin gold rule.
export function ProCard({ delay, home = false }) {
  const p = useProgress()
  const sells = useSells()
  const store = useStorePrices()
  if (p.pro || !sells) return null
  // website: the yearly plan's monthly figure, with what's billed; apps: the monthly plan as billed
  const yearly = !IS_APP && perMonth(PRO_PRICE.year)
  const amount = yearly || (store[PRO_PLAN_ID.month] ?? PRO_PRICE.month)
  const sale = !PLAY_BILLING && proSale(dayKey()) && <i className="pc-sale">BLACK FRIDAY · 1ST MONTH 50% OFF</i>
  // Home: a store item beside the Builder Pass, in its language: the name big, what it is under it, the perks as
  // ruled lines, the price and the one key; a gold edge and the gold name mark it as the premium item.
  if (home) return (
    <div className="pro-card-wrap">
      <button className="pro-item ag-pop" onClick={() => nav('pro')}>
        {sale}
        <span className="pi-head">
          <b className="pi-name">BAP PRO</b>
          <span className="pi-sub">MEMBERSHIP<em>{yearly ? `BILLED ${PRO_PRICE.year} YEARLY` : 'BILLED MONTHLY'}</em></span>
        </span>
        <span className="pi-perks">{PERKS.map(t => <span key={t}>{t.toUpperCase()}</span>)}</span>
        <span className="pi-buy">
          <span className="pi-price"><b>{amount}</b><small>/ MO</small></span>
          <span className="pi-go bap-btn bap-btn--gold">GO PRO <IconArrow size={16} /></span>
        </span>
      </button>
    </div>
  )
  return (
    <div className="pro-card-wrap">
      <button className="pro-card ag-pop" style={delay ? { '--d': delay } : undefined} onClick={() => nav('pro')}>
        {/* Black Friday (lib/pass.js PRO_SALE's days): monthly Pro's first month half off on Stripe; Google Play has no sale */}
        {sale}
        <span className="pc-main">
          <span className="pc-title"><IconCrown size={20} />BAP PRO</span>
          <ul className="pc-perks">{PERKS.map(t => <li key={t}>{t}</li>)}</ul>
        </span>
        <span className="pc-side">
          <span className="pc-price"><b>{amount}</b><small>/mo</small></span>
          <span className="pc-bill">{yearly ? `billed ${PRO_PRICE.year} yearly` : 'billed monthly'}</span>
          <span className="pc-go">GO PRO <IconArrow size={14} /></span>
        </span>
      </button>
    </div>
  )
}
