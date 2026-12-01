import { Capacitor } from '@capacitor/core'

// True inside the iOS/Android app (Capacitor), false on the website.
export const IS_APP = Capacitor.isNativePlatform()
// 'ios' | 'android' | 'web'
export const APP_PLATFORM = Capacitor.getPlatform()

// The app shows jerseys and team tags where the website shows photos and logos (lib/appArt.js). The dev server
// can show the app's art on the website with ?appsim=1 (it sticks for the tab; ?appsim=0 ends it). Dev only.
const appSim = () => {
  if (!import.meta.env.DEV) return false
  try {
    const q = new URLSearchParams(window.location.search).get('appsim')
    if (q != null) sessionStorage.setItem('bap_appsim', q === '0' ? '' : '1')
    return sessionStorage.getItem('bap_appsim') === '1'
  } catch { return false }
}
// The clean build (App Store IP-safe), set when it's built (scripts/clean-flag.mjs: the app-clean branch on Cloudflare
// Pages or Codemagic, or VITE_CLEAN=1): the website shows the app's art and words too (jerseys and team tags for
// photos, logos and crests, lib/appArt.js; no league marks in the copy, lib/appTerms.js; drawn heads on the figures).
// Off on main and app, where nothing changes. To look at it locally: ?clean=1 on the dev server or a localhost
// preview (it sticks for the tab; ?clean=0 ends it).
const BUILT_CLEAN = typeof __CLEAN__ !== 'undefined' && __CLEAN__ === true
const cleanSim = () => {
  try {
    if (!import.meta.env.DEV && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) return false
    const q = new URLSearchParams(window.location.search).get('clean')
    if (q != null) sessionStorage.setItem('bap_clean', q === '0' ? '' : '1')
    return sessionStorage.getItem('bap_clean') === '1'
  } catch { return false }
}
export const CLEAN = BUILT_CLEAN || cleanSim()
// (owner 11-30: the website too draws every player as his jersey and every team as our badge, like the app)
export const APP_ART = true

// The website uses the app's look for its home and profile screens: the app's
// home menu, profile card, shop, achievements, locker and the More sheet.
// Game screens keep the website's own layout. IS_APP still decides anything
// that needs the phone itself (in-app browser, haptics, no ads, share sheet).
// Settings → Classic look turns it off on this browser, for the original home (the
// position dropdown, no new modes). The app is always the app.
const CLASSIC_LOOK = 'bap_classic_look'
const classicLook = () => { try { return localStorage.getItem(CLASSIC_LOOK) === '1' } catch { return false } }
export const APP_LOOK = IS_APP || !classicLook()
export function setClassicLook(on) {
  try { if (on) localStorage.setItem(CLASSIC_LOOK, '1'); else localStorage.removeItem(CLASSIC_LOOK) } catch {}
  const p = window.location.pathname
  window.location.href = p.startsWith('/bucket') ? '/bucket' : p.startsWith('/soccer') ? '/soccer' : p.startsWith('/baseball') ? '/baseball' : '/'
}

// Plus is sold through Stripe on the website. The App Store and Google Play
// require their own in-app purchase for digital subscriptions, so the app
// doesn't sell Plus (or link to Stripe) until in-app purchase is wired up.
export const CAN_SELL_PLUS = !IS_APP

// Android sells through Google Play Billing (lib/iap.js), once RevenueCat's Android key is set
export const PLAY_BILLING = APP_PLATFORM === 'android' && !!import.meta.env.VITE_RC_ANDROID_KEY

const blobToBase64 = blob => new Promise((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result).split(',')[1])
  r.onerror = reject
  r.readAsDataURL(blob)
})

// Open the phone's share sheet (text, link and/or an image). The app's WebView
// can't download files and its web share API is unreliable with files, so the
// image is written to the app's cache folder and shared as a file.
// Resolves 'shared' or 'aborted' (user closed the sheet).
export async function shareNative({ title, text, url, blob, filename }) {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ])
  const files = []
  if (blob) {
    const { uri } = await Filesystem.writeFile({ path: filename, data: await blobToBase64(blob), directory: Directory.Cache })
    files.push(uri)
  }
  try {
    // (the clean build: the share sheet's words without the leagues' marks, lib/appTerms.js)
    const safe = s => (CLEAN && typeof s === 'string' && globalThis.__appSafe ? globalThis.__appSafe(s) : s)
    await Share.share({ title: safe(title), text: safe(text), url, ...(files.length ? { files } : {}) })
    return 'shared'
  } catch {
    return 'aborted'
  }
}
