// The grade's colour, one shade a step (the owner, 2026-11-13: the minus, the plain letter and the plus are each their own
// shade, a spectrum from red to orange to yellow to green to blue to purple). Index = the 0-11 value rounded like the
// letter (valToGrade): F D C- C C+ B- B B+ A- A A+ S. The plain C, B and A keep the colours they always had, and each
// letter's minus and plus stay close to it (the owner: B's close to the base green, an A+ blue, not purple; then a hair further apart).
export const GRADE_SPECTRUM = [
  '#ef4444', // F   red
  '#f97316', // D   orange
  '#eab308', // C-  (the letter's colour: no shade for a minus or a plus, owner 11-14)
  '#eab308', // C   yellow
  '#eab308', // C+
  '#22c55e', // B-
  '#22c55e', // B   green
  '#22c55e', // B+
  '#3584f2', // A-
  '#3584f2', // A   blue
  '#3584f2', // A+
  '#a855f7', // S   purple
]
export const spectrumColor = v0 => GRADE_SPECTRUM[Math.max(0, Math.min(11, Math.round(v0 ?? 0)))]
// a letter's colour, read off the letter (a coach's grades step D-, D, C-...: the letter, not the number, picks it)
const LETTER_AT = { F: 0, D: 1, C: 3, B: 6, A: 9, S: 11 }
export const letterColor = l => (typeof l === 'string' && l[0] in LETTER_AT ? GRADE_SPECTRUM[LETTER_AT[l[0]]] : undefined)

// The OVR's tier colours (the build screen's ring, BuildFooter; the design system's --bap-tier-* in styles/bap-ui.css):
// [floor, colour], highest first. Flat, one colour a tier.
export const OVR_TIERS = [
  [96, '#fbbf24'],
  [90, '#ef4444'],
  [85, '#60a5fa'],
  [75, '#95D5B2'],
  [65, '#fb923c'],
  [0, '#f87171'],
]
export const ovrTierColor = ovr => OVR_TIERS.find(([min]) => ovr >= min)?.[1] ?? OVR_TIERS[OVR_TIERS.length - 1][1]

// COLORBLIND MODE (Settings / More: lib/settings.js CB_KEY 'bap_cb'; owner 12-01: "color blind mode does nothing"):
// the grades and the OVR tiers on a palette that holds apart for red-green colour blindness (Okabe-Ito: no green
// against red, every step a different lightness too), and win/loss blue/orange (styles/bap-ui.css html.cb). Swapped
// in place, so every screen that reads these tables follows.
const NORMAL = { spectrum: [...GRADE_SPECTRUM], tiers: OVR_TIERS.map(t => [...t]) }
const CB_SPECTRUM = ['#d55e00', '#e69f00', '#f0e442', '#f0e442', '#f0e442', '#56b4e9', '#56b4e9', '#56b4e9', '#0072b2', '#0072b2', '#0072b2', '#cc79a7']
const CB_TIERS = [[96, '#f0e442'], [90, '#cc79a7'], [85, '#0072b2'], [75, '#56b4e9'], [65, '#e69f00'], [0, '#d55e00']]
export function applyColorblind(on) {
  const sp = on ? CB_SPECTRUM : NORMAL.spectrum, tiers = on ? CB_TIERS : NORMAL.tiers
  sp.forEach((c, i) => { GRADE_SPECTRUM[i] = c })
  tiers.forEach((t, i) => { OVR_TIERS[i] = [...t] })
  try { document.documentElement.classList.toggle('cb', !!on) } catch { /* */ }
}
try { if (localStorage.getItem('bap_cb') === '1') applyColorblind(true) } catch { /* */ }
