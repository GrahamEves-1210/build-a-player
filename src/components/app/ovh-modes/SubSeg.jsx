import { sfx, haptic } from '../../../lib/juice'
import '../ovh-modes.css'

// A tab's own sections (app overhaul): a short row of text keys under the hub's tabs, the lit one underlined.
// items: [[id, label, badge?]]. Picking one plays the tap and a light haptic, and resets the inner scroll.
export default function SubSeg({ items, on, onPick, className = '' }) {
  return (
    <div className={`ovh-subseg${className ? ` ${className}` : ''}`} role="tablist">
      {items.map(([id, label, badge]) => (
        <button key={id} type="button" role="tab" aria-selected={on === id} className={on === id ? 'is-on' : ''}
          onClick={() => { if (on === id) return; onPick(id); sfx('tap'); haptic('light'); document.querySelectorAll('.ovh-scroll, .ovh-fit > .ag-screen-body').forEach(el => { el.scrollTop = 0 }) }}>
          {label}{badge != null && badge !== false && <i className="ovh-subseg-n">{badge}</i>}
        </button>
      ))}
    </div>
  )
}
