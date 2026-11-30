import { useEffect, useState } from 'react'

// Dev-only (the dev server, or ?bd=1 on a localhost preview): a small switch on Home to try page backdrops
// (owner 11-30: "simple and subtle but creative"). Each is a class on <html> (styles/bap-ui.css "BACKDROP TRIALS");
// the pick is remembered on this browser. Players never see the switch; the live site keeps the default (grain).
export const BACKDROPS = [
  ['grain', 'Grain'],          // charcoal + fine film grain (the live default)
  ['black', 'Black'],          // the old near-black, flat
  ['carbon', 'Carbon'],        // faint diagonal carbon-fibre weave
  ['blueprint', 'Blueprint'],  // a builder's drafting grid, barely there
  ['halftone', 'Halftone'],    // print-style dots fading down the page
  ['hardwood', 'Hardwood'],    // the court's floor boards, ghosted
  ['turf', 'Turf'],            // mowed-stripe field bands, very soft
  ['concrete', 'Concrete'],    // blacktop concrete: coarse grain + soft speckle
]
const KEY = 'bap_backdrop'
const on = () => {
  if (import.meta.env.DEV) return true
  try { return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname) && new URLSearchParams(window.location.search).has('bd') } catch { return false }
}
export function applyBackdrop(v) {
  const el = document.documentElement
  for (const [k] of BACKDROPS) el.classList.remove(`bd-${k}`)
  if (v && v !== 'grain') el.classList.add(`bd-${v}`)
}
export function initBackdrop() { if (!on()) return; try { applyBackdrop(localStorage.getItem(KEY)) } catch {} }

export default function BackdropToggle() {
  const [v, setV] = useState(() => { try { return localStorage.getItem(KEY) || 'grain' } catch { return 'grain' } })
  useEffect(() => { applyBackdrop(v); try { localStorage.setItem(KEY, v) } catch {} }, [v])
  if (!on()) return null
  return (
    <div className="bd-toggle" role="radiogroup" aria-label="Backdrop (dev)">
      <span>BACKDROP</span>
      {BACKDROPS.map(([k, label]) => (
        <button key={k} role="radio" aria-checked={v === k} className={v === k ? 'is-on' : ''} onClick={() => setV(k)}>{label}</button>
      ))}
    </div>
  )
}
