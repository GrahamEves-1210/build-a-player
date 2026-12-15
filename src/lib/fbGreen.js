// Football's green for code that draws (canvas) or needs a plain colour: reads the CSS tokens in styles/bap-ui.css
// (--fb-green and the shades mixed from it), resolved to rgb() so canvas gets a colour it can parse. Read it when
// drawing, so the dev-only swatch row on Home (components/app/GreenSwatches.jsx) shows up everywhere.
export const FB_GREEN = '#4CBB17'

let probe = null
export function cssColor(name, fallback = FB_GREEN) {
  if (typeof document === 'undefined') return fallback
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    if (!raw) return fallback
    if (/^#[0-9a-f]{3,8}$/i.test(raw) || /^rgba?\(/i.test(raw)) return raw
    if (!probe) { probe = document.createElement('i'); probe.style.display = 'none'; document.documentElement.appendChild(probe) }
    probe.style.color = ''; probe.style.color = raw
    return getComputedStyle(probe).color || fallback
  } catch { return fallback }
}
export const fbGreen = () => cssColor('--fb-green')
