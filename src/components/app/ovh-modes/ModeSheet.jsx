import { useState } from 'react'
import OvhSheet from '../ovh/Sheet'
import '../ovh-modes.css'

// The modes' bottom sheet (Career, Franchise, College, Squad, Blacktop, Auction): the app's one sheet
// (ovh/Sheet.jsx), mounted while it's wanted: it slides back down before onClose unmounts it. Secondary info and
// settings live in these so the hubs fit one screen.
export default function ModeSheet({ eyebrow = null, title, onClose, className = '', children, foot = null }) {
  const [open, setOpen] = useState(true)
  const close = () => { if (!open) return; setOpen(false); setTimeout(onClose, 260) }
  return <OvhSheet open={open} onClose={close} eyebrow={eyebrow} title={title} footer={foot} className={className}>{children}</OvhSheet>
}
