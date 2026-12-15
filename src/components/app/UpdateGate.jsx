import { useSyncExternalStore } from 'react'
import { IS_APP } from '../../lib/platform'
import { getUpdateState, subscribeUpdate, dismissUpdate, openStore } from '../../lib/versionCheck'
import { IconClose } from './icons'

// App only. Below app_config.min_version: a full-screen "Update required" that
// can't be closed. Below latest_version: a small card, dismissible, once per
// version. The check itself runs from lib/appInfra.js (lib/versionCheck.js).
export default function UpdateGate() {
  const s = useSyncExternalStore(subscribeUpdate, getUpdateState)
  if (!IS_APP || s.status === 'ok') return null

  if (s.status === 'hard') return (
    <div className="inf-update-wall" role="alertdialog" aria-modal="true" aria-labelledby="inf-update-title">
      <div className="inf-crash-card">
        <div className="inf-crash-title" id="inf-update-title">Update required</div>
        <p className="inf-crash-sub">Update Build-A-Player to keep playing. Progress carries over.</p>
        <button className="inf-btn" onClick={openStore}>UPDATE</button>
      </div>
    </div>
  )

  return (
    <div className="inf-update-card" role="status">
      <div className="inf-update-text">
        <b>Update available</b>
        <span>An update is ready in the store.</span>
      </div>
      <button className="inf-btn inf-btn--sm" onClick={openStore}>UPDATE</button>
      <button className="inf-x" aria-label="Dismiss" onClick={dismissUpdate}>
        <IconClose size={14} />
      </button>
    </div>
  )
}
