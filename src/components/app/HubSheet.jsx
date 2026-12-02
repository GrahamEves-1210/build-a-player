import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { useSheetDrag, sheetMotion, overlayMotion } from './Sheet'
import { IconClose } from './icons'
import '../../app-shop.css'
import './ovh-hub.css'

// A bottom sheet for the dock's screens (app overhaul 12-02): what used to sit down a long page (the invite link,
// the pass's premium offer, the Weekly Cup's prizes) opens over the screen instead. Slides up, drags down to close,
// the scrim closes it, X too. Keep it inside <AnimatePresence> so it slides back out.
export default function HubSheet({ title, eyebrow, onClose, children, className = '' }) {
  const { startDrag, dragProps, tap } = useSheetDrag('bottom', onClose)
  return createPortal(
    <motion.div className="sh-sheet-overlay hs-overlay" {...overlayMotion} onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div className={`sh-sheet hs ${className}`} role="dialog" aria-label={title} {...sheetMotion('bottom')} {...dragProps}>
        <div className="sh-grab" onClick={tap(onClose)} onPointerDown={startDrag} />
        <header className="hs-head" onPointerDown={startDrag}>
          <span>
            {eyebrow && <small>{eyebrow}</small>}
            <b>{title}</b>
          </span>
          <button className="hs-x" onClick={onClose} aria-label="Close"><IconClose size={14} /></button>
        </header>
        <div className="hs-body">{children}</div>
      </motion.div>
    </motion.div>,
    document.body,
  )
}
