// usePhoneApp(maxWidth = 768): true in the iOS/Android app at phone width (app overhaul, owner 12-02). Re-renders when
// the width crosses the line. The website (even on a phone) is false: its pages keep their own layout and SEO footer.
import { useSyncExternalStore } from 'react'
import { IS_APP } from '../../../lib/platform'

const subs = new Map()
const sub = q => fn => { const m = window.matchMedia(q); m.addEventListener('change', fn); return () => m.removeEventListener('change', fn) }
export function usePhoneApp(maxWidth = 768) {
  const q = `(max-width: ${maxWidth}px)`
  if (!subs.has(q)) subs.set(q, sub(q))
  return useSyncExternalStore(subs.get(q), () => IS_APP && window.matchMedia(q).matches, () => false)
}
export default usePhoneApp
