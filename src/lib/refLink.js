// An invite link's ?ref=CODE (lib/referral.js): kept on the device until the visitor makes an account.
// No imports: lib/deepLinks.js reads it as the page starts, before the game loads.
const REF_KEY = 'bap_ref'                 // { code, at }
const REF_DAYS = 14

export const cleanRef = s => { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-Z0-9]{4,12}$/.test(c) ? c : null }

// The first code wins; the website's address loses the ?ref= (the app's links aren't the page's address)
export function captureRef(url = typeof window !== 'undefined' ? window.location.href : '') {
  let u
  try { u = new URL(url) } catch { return null }
  if (!u.searchParams.has('ref')) return null
  const code = cleanRef(u.searchParams.get('ref'))
  try { if (code && !localStorage.getItem(REF_KEY)) localStorage.setItem(REF_KEY, JSON.stringify({ code, at: Date.now() })) } catch { /* private mode */ }
  if (typeof window !== 'undefined' && url === window.location.href) {
    u.searchParams.delete('ref')
    try { window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash) } catch { /* */ }
  }
  return code
}

export function heldRef() {
  try {
    const r = JSON.parse(localStorage.getItem(REF_KEY) || 'null')
    if (!r?.code || Date.now() - (r.at ?? 0) > REF_DAYS * 864e5) { localStorage.removeItem(REF_KEY); return null }
    return r.code
  } catch { return null }
}
export const dropRef = () => { try { localStorage.removeItem(REF_KEY) } catch { /* */ } }
