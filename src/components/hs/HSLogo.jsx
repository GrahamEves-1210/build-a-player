// A high school's logo (owner 12-18): his own art (public/hs-logos, made by scripts/brand/hs-logos.mjs), recoloured
// for each school. The files are masks: red is the main colour's share, green the white's, alpha the shape; black is
// what's left. The school's main colour fills the art, its second the highlights when it's a light one (gold, silver,
// Columbia blue), white otherwise. A school with a black main wears its second as the main.
// A school whose player uploaded his own logo (school.img) shows that picture instead.
import { useId } from 'react'
import { LOGO_ART } from '../../lib/hsSchool'

const rgb = h => { const n = parseInt(String(h).replace('#', ''), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255) }
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b

export default function HSLogo({ school, size = 48, className = '' }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  if (school?.img) return <img className={`hs-logo hs-logo--img ${className}`} src={school.img} width={size} height={size} alt="" draggable={false} />
  const [c1, c2] = school?.colors ?? ['#13294b', '#f2b632']
  let main = rgb(c1), hi = rgb(c2)
  if (lum(main) < 0.09) main = hi, hi = [1, 1, 1]
  else if (lum(hi) < 0.45) hi = [1, 1, 1]
  const n = LOGO_ART.length, art = LOGO_ART[((school?.logo ?? 0) % n + n) % n].art
  const m = [0, 1, 2].map(k => `${main[k].toFixed(3)} ${hi[k].toFixed(3)} 0 0 0`).join(' ') + ' 0 0 0 1 0'
  return (
    <svg className={`hs-logo ${className}`} width={size} height={size} viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      <filter id={`hs${uid}`} colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values={m} /></filter>
      <image href={`/hs-logos/${art}.png`} width="256" height="256" filter={`url(#hs${uid})`} />
    </svg>
  )
}
