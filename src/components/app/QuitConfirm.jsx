import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AppMotion } from '../../lib/motion'
import { sfx, haptic } from '../../lib/juice'
import { sheetMotion, overlayMotion, useSheetDrag } from './Sheet'
import { IconClose } from './icons'
import './tutorial.css'

// "Quit the tutorial?": the small sheet that asks before the intro's SKIP or any way out of the guided game
// (the dock, More, Back, the close key). The live-game leave sheet's layout (LiveLeave.jsx's ll-* pieces) in the
// game's accent instead of its forfeit red: leaving a tutorial costs nothing. It slides up, drags down to keep going.
//   open, eyebrow, title, body, stay ('KEEP GOING'), leave ('QUIT'), onStay, onLeave, z (stacking, over its screen)
export default function QuitConfirm({ open, eyebrow = 'TUTORIAL', title, body, stay = 'KEEP GOING', leave = 'QUIT', onStay, onLeave, z }) {
  const { startDrag, dragProps, tap } = useSheetDrag('bottom', () => { sfx('tap'); onStay() })
  useEffect(() => {
    if (!open) return
    haptic('medium')
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); sfx('tap'); onStay() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const keep = () => { sfx('tap'); haptic('light'); onStay() }
  const quit = () => { sfx('back'); haptic('heavy'); onLeave() }
  return createPortal(
    <AppMotion>
      <AnimatePresence>
        {open && (
          <motion.div key="qc" className="ll-overlay qc-overlay" style={z ? { zIndex: z } : undefined} {...overlayMotion}
            onPointerDown={e => e.stopPropagation()} onClick={tap(e => { if (e.target === e.currentTarget) keep() })}>
            <motion.div className="ll-sheet qc-sheet" role="alertdialog" aria-modal="true" aria-labelledby="qc-title" aria-describedby="qc-body"
              {...sheetMotion('bottom')} {...dragProps}>
              <span className="qc-grab" aria-hidden="true" onPointerDown={startDrag} />
              <div className="ll-head" onPointerDown={startDrag}>
                <span className="ag-eyebrow">{eyebrow}</span>
                <button type="button" className="ag-round-btn" onClick={keep} aria-label="Keep going"><IconClose size={15} /></button>
              </div>
              <h2 className="ll-title" id="qc-title">{title}</h2>
              <p className="ll-body" id="qc-body">{body}</p>
              <div className="ll-actions">
                <button type="button" className="ag-btn ag-cta" onClick={keep} autoFocus>{stay}</button>
                <button type="button" className="ll-leave qc-leave" onClick={quit}>{leave}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppMotion>,
    document.body,
  )
}
