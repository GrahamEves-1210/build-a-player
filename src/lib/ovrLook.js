// The build screen's OVR panel (ReportCard): two new looks on trial, dev server only.
// ?ovr=a or ?ovr=b picks one and it sticks on this browser; ?ovr=0 goes back to the current panel.
// A production build always gets the current panel until the owner picks a look.
//   a  NAMEPLATE: the OVR big and bare on the left, a rule, the archetype as the title with HT / WT
//      under it; SIMULATE with a square SHARE beside it
//   b  RATING CARD: the OVR on a flat tier badge (gold, silver, bronze), the archetype beside it,
//      a HEIGHT / WEIGHT / TRAITS strip under them, SIMULATE full width, SHARE in the card's corner
export const OVR_LOOK = (() => {
  if (typeof location === 'undefined' || !import.meta.env?.DEV) return null
  try {
    const m = location.search.match(/[?&]ovr=([ab0])\b/)
    if (m) { if (m[1] === '0') localStorage.removeItem('bap_ovr_look'); else localStorage.setItem('bap_ovr_look', m[1]) }
    const v = localStorage.getItem('bap_ovr_look')
    return v === 'a' || v === 'b' ? v : null
  } catch { return null }
})()
