import { IconClose } from './icons'

// The team picker when it comes up over the builder (Squad Builder, after the last build): the same wrap the squad
// screen puts on it (components/app/AppSquad.jsx), so it sits above the tab bar and has a way out. Without it the
// dim layer was under the tab bar, a tap on a tab left the mode, and nothing closed the picker (audit 12-15). Closing
// leaves the builder as it was: its key (PICK A TEAM) brings the picker back.
export default function PickerClose({ onClose, children }) {
  return (
    <div className="sq-picker">
      {children}
      <button className="ag-round-btn sq-picker-x" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
    </div>
  )
}
