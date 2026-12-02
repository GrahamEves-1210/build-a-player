// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
// OvhSheet: the native bottom sheet (app overhaul, owner 12-02). Styles: ../ovh-kit.css (ovh-sheet*).
// Slides up over a dimmed backdrop, a grabber on top; drag it down (from the grabber or the header) or flick it to
// close, tap the backdrop to close. The body scrolls by itself when it's taller than the room (the one inner scroller).
// Built on the app's existing sheet motion (../Sheet.jsx: useSheetDrag, sheetMotion), so it feels like the More sheet.
//
//   const [open, setOpen] = useState(false)
//   <OvhSheet open={open} onClose={() => setOpen(false)} title="The build" eyebrow="Quarterback"
//             footer={<button className="ovh-primary">Simulate</button>}>
//     ...rows...
//   </OvhSheet>
//
// Props
//   open       bool          shown or not (it animates out when it turns false)
//   onClose    fn            the backdrop, the drag and the close key all call it
//   title      string|node   the sheet's heading (Bebas); omit for a bare sheet
//   eyebrow    string|null   a caps line over the title
//   footer     node|null     pinned under the body (the sheet's primary action)
//   height     'auto'|'tall'|'full'   auto hugs the content (max 88% of the screen); tall 72%; full 92%
//   closeKey   bool          an X at the top right (default true)
//   className  string        extra class on the sheet
// The app's ONE sheet (polish 12-02): Home's sheets (HomeSheet), the dock's (HubSheet), the modes' (ModeSheet) and
// the build's OPTIONS all render this panel, so they look, drag and close the same way (a light haptic on close).
// SheetPanel is the panel alone, for a parent that keeps it inside its own <AnimatePresence>.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useSheetDrag, sheetMotion, overlayMotion } from '../Sheet'
import { haptic } from '../../../lib/juice'
import '../ovh-kit.css'

const cx = (...a) => a.filter(Boolean).join(' ')
const X = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>

function Inner({ onClose: close, title, eyebrow, footer, height, closeKey, className, children }) {
  const onClose = () => { haptic('light'); close() }
  const { startDrag, dragProps, tap } = useSheetDrag('bottom', onClose)
  // Escape closes it; the page under it doesn't scroll while it's up
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    document.documentElement.classList.add('ovh-sheet-open')
    return () => { window.removeEventListener('keydown', k); document.documentElement.classList.remove('ovh-sheet-open') }
  }, [close])   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ovh-sheet-wrap" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
      <motion.div className="ovh-sheet-dim" {...overlayMotion} onClick={tap(onClose)} />
      <motion.div className={cx('ovh-sheet', `is-${height}`, className)} {...sheetMotion('bottom')} {...dragProps}>
        <div className="ovh-sheet-grab" onPointerDown={startDrag} onClick={tap(onClose)}><i /></div>
        {(title || closeKey) && (
          <div className="ovh-sheet-head" onPointerDown={startDrag}>
            <span className="ovh-sheet-title">{eyebrow && <small>{eyebrow}</small>}{title && <b>{title}</b>}</span>
            {closeKey && <button type="button" className="ovh-sheet-x" onClick={onClose} onPointerDown={e => e.stopPropagation()} aria-label="Close">{X}</button>}
          </div>
        )}
        <div className="ovh-sheet-body ovh-scroll">{children}</div>
        {footer && <div className="ovh-sheet-foot">{footer}</div>}
      </motion.div>
    </div>
  )
}

// the panel alone (portalled), for a parent that keeps it inside its own <AnimatePresence> (HubSheet)
export function SheetPanel({ onClose, title = null, eyebrow = null, footer = null, height = 'auto', closeKey = true, className = '', children }) {
  if (typeof document === 'undefined') return null
  return createPortal(<Inner onClose={onClose} title={title} eyebrow={eyebrow} footer={footer} height={height} closeKey={closeKey} className={className}>{children}</Inner>, document.body)
}

export default function OvhSheet({ open, onClose, title = null, eyebrow = null, footer = null, height = 'auto', closeKey = true, className = '', children }) {
  if (typeof document === 'undefined') return null
  return createPortal(
    <AnimatePresence>
      {open && <Inner key="s" onClose={onClose} title={title} eyebrow={eyebrow} footer={footer} height={height} closeKey={closeKey} className={className}>{children}</Inner>}
    </AnimatePresence>,
    document.body,
  )
}
