import { useEffect, useRef, useState } from 'react'
import { IS_APP } from '../../lib/platform'

// A slim strip under the status bar while the device is offline; "Back online"
// for a moment when the connection returns. navigator.onLine + its events on
// the website; @capacitor/network in the app (more reliable inside a WebView).
export default function OfflineBanner() {
  const [online, setOnline] = useState(true)
  const [back, setBack] = useState(false)
  const wasOffline = useRef(false)
  const timer = useRef(null)

  useEffect(() => {
    const apply = on => {
      setOnline(on)
      clearTimeout(timer.current)
      if (on && wasOffline.current) { setBack(true); timer.current = setTimeout(() => setBack(false), 2200) }
      if (!on) setBack(false)
      wasOffline.current = !on
    }
    // (owner 12-18, "why does it keep saying offline": the browser fires offline on a Wi-Fi blip, and some report it
    // falsely; the strip shows only when the connection is still down 4 s later and a real request can't get out)
    let probe = null
    const reallyDown = () => fetch(`/favicon.ico?ping=${Date.now()}`, { method: 'HEAD', cache: 'no-store' }).then(() => false, () => true)
    const onUp = () => { clearTimeout(probe); if (wasOffline.current) apply(true) }
    const onDown = () => {
      clearTimeout(probe)
      probe = setTimeout(async () => { if (navigator.onLine === false && await reallyDown()) apply(false) }, 4000)
    }
    window.addEventListener('online', onUp)
    window.addEventListener('offline', onDown)
    if (typeof navigator !== 'undefined' && navigator.onLine === false) onDown()
    let handle = null, dead = false
    if (IS_APP) {
      import('@capacitor/network').then(async ({ Network }) => {
        if (dead) return
        try { apply((await Network.getStatus()).connected) } catch {}
        handle = await Network.addListener('networkStatusChange', st => apply(!!st.connected))
        if (dead) handle?.remove()
      }).catch(() => {})
    }
    return () => {
      dead = true
      window.removeEventListener('online', onUp)
      window.removeEventListener('offline', onDown)
      handle?.remove()
      clearTimeout(timer.current)
      clearTimeout(probe)
    }
  }, [])

  if (online && !back) return null
  return (
    <div className={`inf-offline${online ? ' inf-offline--back' : ''}`} role="status" aria-live="polite">
      <span className="inf-offline-dot" />
      {online ? 'Back online' : 'Offline. Games still save.'}
    </div>
  )
}
