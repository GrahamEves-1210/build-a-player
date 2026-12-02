import { createContext, useContext, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePhoneFit } from './fit'
import { haptic } from '../../../lib/juice'

// The hub's action bar (app overhaul, owner 12-02). A hub that fits one phone screen gives its bottom bar's element
// through FootSlot; any primary action deep in a tab (ADVANCE, START THE SEASON, NEXT ROUND, ON TO 2027…) wrapped in
// <Foot> is drawn there, held above the dock while the tab's content scrolls. Without a slot (a wider screen) it
// stays where it is in the page.
export const FootSlot = createContext(null)

export function Foot({ children }) {
  const el = useContext(FootSlot)
  return el ? createPortal(children, el) : children
}

// a screen's own slot: { fit, el, slot, cls }. The screen wraps itself in <FootSlot.Provider value={f.el}>, adds
// f.cls to its .ag-screen and puts f.slot last inside it
export function useFootSlot(extra = '') {
  const fit = usePhoneFit()
  const [el, setEl] = useState(null)
  // (a press on the bar's key answers with a light tap of the phone, as a native key does)
  const press = e => { const b = e.target.closest?.('button'); if (b && !b.disabled) haptic('light') }
  return { fit, el: fit ? el : null, slot: fit ? <div className={`ovh-foot${extra ? ` ${extra}` : ''}`} ref={setEl} onPointerDown={press} /> : null, cls: fit ? ' ovh-fit' : '' }
}
