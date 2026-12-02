// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Toasts (app overhaul, owner 12-02): one call from anywhere puts a toast on the app's existing toast layer
// (AppToasts: it drops in at the top, glides, fades out). No component to mount.
//
//   import { showToast } from './ovh/Toast'
//   showToast('Build saved')                                   // a plain line
//   showToast('+150 coins', { sub: 'Daily mission', kind: 'coins', ms: 3000 })
//
// showToast(title, { sub?, kind? ('xp' default | 'coins' | 'mission' | 'streak' | 'ach' | 'online' | 'card'), ms? })
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { toastNow } from '../../../lib/progress'

export function showToast(title, { sub = null, kind = 'xp', ms = 2400 } = {}) {
  toastNow({ kind, title, sub, ms })
}
export default showToast
