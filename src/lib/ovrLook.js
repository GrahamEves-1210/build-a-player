// The build screen's OVR panel (ReportCard). The nameplate (BuildFooter.jsx) is the panel for everyone
// (the owner picked look A, 11-30). On the dev server only, ?ovr=0 shows the old ring panel for comparison
// (it sticks on this browser until ?ovr=1).
export const OLD_OVR_PANEL = (() => {
  if (typeof location === 'undefined' || !import.meta.env?.DEV) return false
  try {
    const m = location.search.match(/[?&]ovr=([01ab])\b/)
    if (m) { if (m[1] === '0') localStorage.setItem('bap_ovr_old', '1'); else localStorage.removeItem('bap_ovr_old') }
    return localStorage.getItem('bap_ovr_old') === '1'
  } catch { return false }
})()
