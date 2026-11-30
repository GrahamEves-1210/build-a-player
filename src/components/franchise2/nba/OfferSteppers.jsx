import './nbaoff.css'

// the offer's two steppers, free agency's and the extension's: the money a season (a half-million at a time, a million
// from $20M up), between his minimum and his max, and the years
const money = v => (v == null ? '-' : `$${(Math.round(v * 10) / 10).toFixed(1)}M`)
export const stepOf = amt => (amt >= 20 ? 1 : 0.5)
export default function OfferSteppers({ amt, setAmt, y, setY, mn, mx, ymin = 1, ymax = 4 }) {
  const step = stepOf(amt)
  const $ = Math.round(amt * 10) / 10
  return (
    <div className="nbo-steppers">
      <span className="nbo-stp"><small>A season</small><button type="button" aria-label="Less" disabled={amt - step < mn - 0.01} onClick={() => setAmt(v => Math.max(mn, Math.round((v - stepOf(v)) * 10) / 10))}>−</button><b>{money($)}</b><button type="button" aria-label="More" disabled={amt + step > mx + 0.01} onClick={() => setAmt(v => Math.min(mx, Math.round((v + stepOf(v)) * 10) / 10))}>+</button></span>
      <span className="nbo-stp"><small>Years</small><button type="button" aria-label="Fewer years" disabled={y <= ymin} onClick={() => setY(v => v - 1)}>−</button><b>{y}</b><button type="button" aria-label="More years" disabled={y >= ymax} onClick={() => setY(v => v + 1)}>+</button></span>
    </div>
  )
}
