import { useState } from 'react'
import { valToGrade } from '../../utils/simulation'
import { spectrumColor } from '../../lib/gradeColors'
import { sfx, haptic } from '../../lib/juice'
import './gradepick.css'

// SANDBOX (owner 12-02): every man's ratings can be edited from his page, football and NBA. A tap on a grade opens a
// row of the twelve grades under the ratings; a pick is written to the man (lib/franchise2 setRating, NBA
// setManRating) and his OVR worked out again.
// The pages are opened from a dozen screens and most aren't handed the save's act: Franchise registers it here.
let frAct = null
export const setSandboxAct = fn => { frAct = fn }
export const sandboxAct = () => frAct

const ALL = Array.from({ length: 12 }, (_, v) => v)

// pick: { key, label, val } the rating being edited, or null; onPick(key, v); onClose()
export function GradePick({ pick, onPick, onClose }) {
  if (!pick) return null
  return (
    <div className="gpk" role="group" aria-label={`Edit ${pick.label}`}>
      <div className="gpk-top">
        <b>{pick.label}</b>
        <button type="button" className="gpk-done" onClick={onClose}>DONE</button>
      </div>
      <div className="gpk-row">
        {ALL.map(v => (
          <button key={v} type="button" className={`gpk-g${Math.round(pick.val ?? 5) === v ? ' is-on' : ''}`} style={{ '--g': spectrumColor(v) }}
            onClick={() => { onPick(pick.key, v); sfx('tap'); haptic('light') }}>{valToGrade(v)}</button>
        ))}
      </div>
    </div>
  )
}

// the page's editing state: which rating is open, and the save's act (the page's own, else Franchise's)
export function useGradeEdit(F, act) {
  const [open, setOpen] = useState(null)
  const [, bump] = useState(0)
  const on = !!F?.sandbox && !!(act ?? frAct)
  const run = fn => { const a = act ?? frAct; if (!a) return; a(fn); bump(n => n + 1) }
  return { on, open: on ? open : null, setOpen, run }
}
