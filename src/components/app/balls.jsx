import { useId } from 'react'

// The sport bar's balls (owner 11-25), drawn from the ball's own construction, in the text's colour.
// Football: the ball on its diagonal, its laces along the seam. Basketball: the ball with its four seams. Soccer: the
// centre pentagon with the five seams running off it.
// solid silhouettes (owner: no hollow shapes): each ball is one filled shape in the text's colour with its seams
// cut out of it (an SVG mask; useId keeps each mask's id its own)
const pent = (cx, cy, r, rot = -90) => Array.from({ length: 5 }, (_, i) => { const a = (rot + i * 72) * Math.PI / 180; return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}` }).join(' ')
const SOC_C = pent(12, 12, 3.9)
const SOC_RIM = [0, 1, 2, 3, 4].map(i => { const a = (-90 + i * 72) * Math.PI / 180; return pent(12 + 10.6 * Math.cos(a), 12 + 10.6 * Math.sin(a), 3.3, -90 + i * 72 + 180) })
const SOC_SPOKES = [0, 1, 2, 3, 4].map(i => { const a = (-90 + i * 72) * Math.PI / 180; return `M${(12 + 3.9 * Math.cos(a)).toFixed(2)} ${(12 + 3.9 * Math.sin(a)).toFixed(2)}L${(12 + 7.4 * Math.cos(a)).toFixed(2)} ${(12 + 7.4 * Math.sin(a)).toFixed(2)}` }).join('')
const CUT = { fill: 'none', stroke: '#000', strokeLinecap: 'round', strokeLinejoin: 'round' }
const Solid = ({ size, shape, cuts }) => {
  const id = 'ball' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs><mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">{shape('#fff')}{cuts}</mask></defs>
      <rect width="24" height="24" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  )
}
const FB = 'M3.6 20.4C2.4 14.3 5.1 8.3 9.6 5.7 12.9 3.9 16.7 3.2 20.4 3.6c1.2 6.1-1.5 12.1-6 14.7-3.3 1.8-7.1 2.5-10.8 2.1z'
export const BallFootball = ({ size = 20 }) => (
  <Solid size={size} shape={f => <path d={FB} fill={f} />}
    cuts={<g {...CUT}><path d="M8.4 15.6l7.2-7.2" strokeWidth="1.5" /><path d="M9.7 11.8l2.5 2.5M11.7 9.8l2.5 2.5" strokeWidth="1.4" /><path d="M4.6 16.3l3.1 3.1M16.3 4.6l3.1 3.1" strokeWidth="1.3" /></g>} />
)
export const BallBasketball = ({ size = 20 }) => (
  <Solid size={size} shape={f => <circle cx="12" cy="12" r="9.4" fill={f} />}
    cuts={<path {...CUT} strokeWidth="1.4" d="M12 2.6v18.8M2.6 12h18.8M5.7 5.2c2.4 2 3.8 4.5 3.8 6.8s-1.4 4.8-3.8 6.8M18.3 5.2c-2.4 2-3.8 4.5-3.8 6.8s1.4 4.8 3.8 6.8" />} />
)
export const BallSoccer = ({ size = 20 }) => (
  <Solid size={size} shape={f => <circle cx="12" cy="12" r="9.4" fill={f} />}
    cuts={<g {...CUT} strokeWidth="1.3"><polygon points={SOC_C} />{SOC_RIM.map((pts, i) => <polygon key={i} points={pts} />)}<path d={SOC_SPOKES} /></g>} />
)
// Baseball: the ball with its two seams and their stitches (the wipe's ball: SportWipe.jsx; the bar uses icons.jsx's)
export const BallBaseball = ({ size = 20 }) => (
  <Solid size={size} shape={f => <circle cx="12" cy="12" r="9.4" fill={f} />}
    cuts={<g {...CUT}><path strokeWidth="1.3" d="M6.1 5.5c2 1.9 3 4.1 3 6.5s-1 4.6-3 6.5M17.9 5.5c-2 1.9-3 4.1-3 6.5s1 4.6 3 6.5" /><path strokeWidth="1" d="M7.3 8.3l1.4-.9M8.2 10.7l1.6-.2M8.2 13.3l1.6.2M7.3 15.7l1.4.9M16.7 8.3l-1.4-.9M15.8 10.7l-1.6-.2M15.8 13.3l-1.6.2M16.7 15.7l-1.4.9" /></g>} />
)
