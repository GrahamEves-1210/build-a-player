import { useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { EASE_DRAWER } from '../../../lib/motion'
import { useSheetDrag } from '../Sheet'
import { IconClose } from '../icons'
import { haptic } from '../../../lib/juice'
import '../ovh-modes.css'

// The modes' bottom sheet (Career, Franchise, College, Squad, Blacktop, Auction): a solid panel off the bottom edge
// that goes back down on the X, a tap outside, or a drag down on the grabber or its title. Secondary info and
// settings live in these so the hubs fit one screen. Themed by the screen's own --bap-* tokens.
export default function ModeSheet({ eyebrow = null, title, onClose, className = '', children, foot = null }) {
  const [closing, setClosing] = useState(false)
  const close = () => { if (closing) return; setClosing(true); haptic('light'); setTimeout(onClose, 230) }
  const { startDrag, dragProps, tap } = useSheetDrag('bottom', close)
  return createPortal(
    <motion.div className="ovh-sheet-overlay" initial={{ opacity: 0 }} animate={{ opacity: closing ? 0 : 1 }} transition={{ duration: closing ? 0.22 : 0.2 }}
      onClick={e => e.target === e.currentTarget && close()}>
      <motion.div className={`ovh-sheet${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : eyebrow ?? 'Details'}
        initial={{ y: '100%' }} animate={{ y: closing ? '105%' : 0 }} transition={{ duration: closing ? 0.23 : 0.36, ease: EASE_DRAWER }} {...dragProps}>
        <div className="ovh-sheet-grab" onPointerDown={startDrag} onClick={tap(close)} />
        <div className="ovh-sheet-head" onPointerDown={startDrag}>
          <div className="ovh-sheet-titles">{eyebrow && <span className="ovh-sheet-eyebrow">{eyebrow}</span>}<h2 className="ovh-sheet-title">{title}</h2></div>
          <button type="button" className="ag-round-btn ovh-sheet-x" onClick={close} aria-label="Close"><IconClose size={15} /></button>
        </div>
        <div className="ovh-sheet-body">{children}</div>
        {foot && <div className="ovh-sheet-foot">{foot}</div>}
      </motion.div>
    </motion.div>,
    document.body,
  )
}
