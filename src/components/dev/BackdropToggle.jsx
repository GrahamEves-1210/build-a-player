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
// the page's dark shade, on its own row (owner 11-30: "what about different dark shades"): html.sh-<name>
export const SHADES = [
  ['sport', 'Sport'],          // each sport's own tint (football green-grey, basketball warm, soccer neutral)
  ['charcoal', 'Charcoal'],    // neutral mid-dark grey
  ['graphite', 'Graphite'],    // cooler, a touch of blue
  ['slate', 'Slate'],          // blue-grey
  ['gunmetal', 'Gunmetal'],    // lighter steel
  ['espresso', 'Espresso'],    // warm brown-black
  ['midnight', 'Midnight'],    // deep navy
  ['pitch', 'Pitch'],          // almost black, neutral
]
const KEY = 'bap_backdrop', SKEY = 'bap_backdrop_shade'
const on = () => {
  if (import.meta.env.DEV) return true
  try { return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname) && new URLSearchParams(window.location.search).has('bd') } catch { return false }
}
export function applyBackdrop(v) {
  const el = document.documentElement
  for (const [k] of BACKDROPS) el.classList.remove(`bd-${k}`)
  if (v && v !== 'grain') el.classList.add(`bd-${v}`)
}
export function applyShade(v) {
  const el = document.documentElement
  for (const [k] of SHADES) el.classList.remove(`sh-${k}`)
  if (v && v !== 'sport') el.classList.add(`sh-${v}`)
}
export function initBackdrop() { if (!on()) return; try { applyBackdrop(localStorage.getItem(KEY)); applyShade(localStorage.getItem(SKEY)) } catch {} }

export default function BackdropToggle() {
  const [v, setV] = useState(() => { try { return localStorage.getItem(KEY) || 'grain' } catch { return 'grain' } })
  useEffect(() => { applyBackdrop(v); try { localStorage.setItem(KEY, v) } catch {} }, [v])
  const [sh, setSh] = useState(() => { try { return localStorage.getItem(SKEY) || 'sport' } catch { return 'sport' } })
  useEffect(() => { applyShade(sh); try { localStorage.setItem(SKEY, sh) } catch {} }, [sh])
  if (!on()) return null
  return (
    <div className="bd-toggle">
      <div className="bd-row" role="radiogroup" aria-label="Texture (dev)">
        <span>TEXTURE</span>
        {BACKDROPS.map(([k, label]) => (
          <button key={k} role="radio" aria-checked={v === k} className={v === k ? 'is-on' : ''} onClick={() => setV(k)}>{label}</button>
        ))}
      </div>
      <div className="bd-row" role="radiogroup" aria-label="Shade (dev)">
        <span>SHADE</span>
        {SHADES.map(([k, label]) => (
          <button key={k} role="radio" aria-checked={sh === k} className={sh === k ? 'is-on' : ''} onClick={() => setSh(k)}>{label}</button>
        ))}
      </div>
    </div>
  )
}
