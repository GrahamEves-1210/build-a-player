import { SheetPanel } from './ovh/Sheet'
import '../../app-shop.css'
import './ovh-hub.css'

// A bottom sheet for the dock's screens (app overhaul 12-02): what used to sit down a long page (the invite link,
// the pass's premium offer, the Weekly Cup's prizes) opens over the screen instead. The app's one sheet
// (ovh/Sheet.jsx): slides up, drags down to close, the scrim closes it, X too. Keep it inside <AnimatePresence> so
// it slides back out.
export default function HubSheet({ title, eyebrow, onClose, children, className = '' }) {
  return <SheetPanel title={title} eyebrow={eyebrow} onClose={onClose} className={`hs ${className}`}>{children}</SheetPanel>
}
