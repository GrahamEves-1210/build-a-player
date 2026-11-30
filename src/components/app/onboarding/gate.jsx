// The app's first-launch onboarding (Onboarding.jsx): who sees it and how it opens.
//
// App only: IS_APP (the phone). The website never shows it (its Home has HOW TO PLAY instead). Once: a finish or a
// SKIP sets ONBOARD_KEY, and the old spotlight tour's key with it, so neither opens by itself again. Someone who
// already went through the tour before this shipped (bap_tutorial_done) doesn't get it either.
// Dev server only: ?onboarding=1 opens it on any load (the website too, to look at it; ?appsim=1 for the jerseys).
//
// Tutorial.jsx (mounted by Home) asks wantsOnboarding() before it opens the tour, and hands openOnboarding() the way
// to start the guided game after it. The screen itself is its own chunk, loaded only when it opens; a dark cover goes
// up at once so Home doesn't show for a frame while it loads.
import { IS_APP } from '../../../lib/platform'

export const ONBOARD_KEY = 'bap_onboard_done'
export const ONBOARD_STEP_KEY = 'bap_onboard_step'   // the beat it was on, if the app was closed half way
const TUTORIAL_KEY = 'bap_tutorial_done'               // (Tutorial.jsx's; written here so it doesn't open after this)

const devForce = () => {
  if (!import.meta.env.DEV) return false
  try { return new URLSearchParams(window.location.search).get('onboarding') === '1' } catch { return false }
}

export function wantsOnboarding() {
  if (devForce()) return true
  if (!IS_APP) return false
  try { return localStorage.getItem(ONBOARD_KEY) !== '1' } catch { return false }   // (once for everyone, the old tour's players included: owner 11-30)
}

export function markOnboarded() {
  try {
    localStorage.setItem(ONBOARD_KEY, '1')
    localStorage.setItem(TUTORIAL_KEY, '1')
    localStorage.removeItem(ONBOARD_STEP_KEY)
  } catch {}
}

let opened = false
export function openOnboarding({ onStart } = {}) {
  if (opened || typeof document === 'undefined') return
  opened = true
  const el = document.createElement('div')
  el.id = 'bap-onboard'
  // the cover, until the chunk is in (the same colour as the screen's own background)
  el.style.cssText = 'position:fixed;inset:0;z-index:2147481000;background:#070b0a'
  document.body.appendChild(el)
  const close = () => { opened = false; setTimeout(() => el.remove(), 0) }
  Promise.all([import('react-dom/client'), import('./Onboarding.jsx')])
    .then(([{ createRoot }, m]) => {
      const root = createRoot(el)
      root.render(<m.default onStart={onStart} onClose={() => { root.unmount(); close() }} />)
    })
    .catch(() => { close() })   // (no chunk, no onboarding: Home as it is)
}
