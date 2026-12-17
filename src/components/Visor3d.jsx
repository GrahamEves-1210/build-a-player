import { warmSkin } from '../utils/footballSkin'
// The lit football figures' visors. The model has a real face behind the cage, but no paint reached the eye opening,
// so it read as a black box. Two pieces fix that:
//   Visor3d (default)  the face's skin colour painted into the opening, inside the paint overlay, so the model's
//                      own light shapes it like the rest of the face
//   VisorLens          the visor itself, over the top of the light (Fig3DLayers): a flat see-through smoke sheet with
//                      the sky on its top edge and a streak of reflection, not shaped to the face behind it
// `d` is the opening's outline in the figure's own units (`vb`); `keys` are the trait slots that colour the helmet.
export const VISORS = {
  // (rb: the model has no visor, only the face it moulded in the eye opening (owner 12-17 "the face is missing the visor,
  //  and Blender tried to mold a face there"): a dark lens like the defence's, fitted inside the opening's bars)
  // (owner 12-17, drawn on a screenshot: the lower corners cut away, a straight diagonal up to the left edge and a
  //  curve up into the right one, so the lens follows the cage's opening)
  rb: { dark: true, vb: [1148, 1730], keys: ['vision'], d: 'M373 171L584 171L582 211.5L579 216L575.8 220.6L571.5 225.3L567.7 229.3L563.7 232.7L559.5 234.4L555.6 235.4Q490 246 426 244L379 236L375 212Z' },
  // (ol more: the face opening as the owner drew it, all skin, painted under the light so the figure's own face shows on it)
  ol: { vb: [888, 1289], keys: ['discipline'], skin: 'blitzPickup', more: 'M393.5 188.8L505.6 188.8L505.0 207.8L500.7 224.1L489.8 233.3L465.9 236.0L435.5 230.6L413.8 226.2L401.6 220.8L394.8 210.0Z', d: 'M530.5 131.0L508.0 136.7L506.1 139.4L488.5 141.6L462.9 142.6L431.2 142.6L395.1 141.3L394.8 166.3L404.9 177.9L449.1 180.9L479.0 181.2L503.4 180.4L516.7 178.2L521.8 172.5L522.9 169.0L524.0 168.4L524.0 166.5L525.4 165.7L525.4 163.5L527.3 158.1L529.5 145.5Z',
    art: { href: '/fig3d/ol/front.webp', x: 314.76, y: 83.75, w: 245.90, h: 180.76, face: 'M530.5 131.0L508.0 136.7L506.1 139.4L488.5 141.6L462.9 142.6L431.2 142.6L395.1 141.3L394.8 166.3L404.9 177.9L449.1 180.9L479.0 181.2L503.4 180.4L516.7 178.2L521.8 172.5L522.9 169.0L524.0 168.4L524.0 166.5L525.4 165.7L525.4 163.5L527.3 158.1L529.5 145.5Z' } },
  // (art: the helmet's whole front, cut from the owner's reference redraw (scripts/fig3d/helmet-front.py): the facemask,
  //  jaw guards, brow and strap as drawn, the face's shading as black-with-alpha over `face` painted in the skin tone)
  dl: { dark: true, vb: [912, 1496], keys: ['playRecognition'], d: 'M636.1 182.4L596.5 185.7L548.3 186.8L494.2 185.7L458.3 182.6L458.3 186.0L459.9 201.0L461.0 203.3L461.0 208.6L463.0 216.9L471.1 226.1L476.1 230.3L480.0 232.5L490.6 236.4L508.4 239.8L531.8 241.4L561.1 241.7L577.8 241.2L599.0 238.9L608.2 236.7L618.0 232.5L628.6 222.2L631.1 219.1L633.3 214.7Z',
    art: { href: '/fig3d/dl/front.webp', x: 406.4, y: 112.7, w: 260.07, h: 208.5, face: 'M450.7 179.6L643.1 179.6L640.3 233.9L627.7 256.2L622.2 284.1L598.5 309.2L580.3 314.8L530.2 314.8L507.9 307.8L477.2 284.1L468.8 256.2L454.9 233.9Z' } },
  lb: { dark: true, vb: [1005, 1267], keys: ['playRecognition'], skin: 'leadership', d: 'M482.7 119.4L483.0 125.0L485.4 139.1L490.4 152.9L490.4 157.5L487.0 157.8L487.0 160.6L491.3 161.2L491.6 162.4L501.4 165.8L504.8 165.8L505.1 164.3L510.6 164.3L523.8 167.3L544.1 169.2L580.4 169.2L595.1 168.0L612.3 164.9L627.0 160.6L631.7 156.0L637.5 142.2L639.6 133.2L640.9 130.8L639.3 121.0L636.9 119.1L629.2 119.1L624.3 120.3L501.4 119.4L494.7 116.3L485.7 116.0Z',
    art: { href: '/fig3d/lb/front.webp', shade: true, x: 463.32, y: 88.09, w: 203.65, h: 167.10, face: 'M479.9 115.7L644.2 115.7L645.8 163.3L633.5 191.0L615.1 215.6L590.5 238.6L533.7 238.6L510.6 221.7L492.2 197.1L478.4 166.4Z' } },
  // (db: the helmet's front is the live figure's own cage (scripts/fig3d/db-live-cage.py); d: the lens, drawn clean, under its bars)
  // (dark: a darker smoke lens, owner 12-16)
  // (db: flat skin under the lens, so no face shows through it; below it the skin, a shadow and DL's mouth)
  db: { dark: true, vb: [479, 1028], keys: ['zoneIQ', 'playRecognition'], 
    d: 'M269.5 117.2L376.4 117.2Q378.4 117.2 378.4 119.2L378.5 132C378.6 142 376 150 371 155C368 158.5 361 162.6 351.5 164.8Q350.5 165.2 349.5 165.1L286.5 156.3C281.5 155 278.3 150.2 276.5 147.5L266.6 133.2C265.5 131.4 265.6 129 266 127L267.4 119Q267.7 117.2 269.5 117.2Z',
    art: { href: '/fig3d/db/front.webp', x: 226, y: 81, w: 168, h: 143, face: 'M278 153L356 162.5L354 175L342 191L318 192.5L311 191.5L281 171ZM281.6 202.2L287.4 203.6L295.4 208L298.6 211.6L298.4 216L292.8 216L286.6 210.8L282.2 206.4Z' } },
  k: { dark: true, vb: [1199, 1312], keys: ['clutch'], d: 'M528.7 161.2L528.7 181.8L530.2 184.3L533.5 189.5L577.1 201.9L584.4 202.7L608.6 202.7L619.6 201.6L642.3 197.2L650.8 194.6L659.9 190.2L664.0 186.5L666.5 181.0L667.3 162.3L614.9 162.3L614.5 163.4L541.6 160.9Z',
    art: { href: '/fig3d/k/front.webp', x: 480.00, y: 113.97, w: 216.58, h: 153.18, face: 'M528.7 161.2L528.7 181.8L530.2 184.3L533.5 189.5L577.1 201.9L584.4 202.7L608.6 202.7L619.6 201.6L642.3 197.2L650.8 194.6L659.9 190.2L664.0 186.5L666.5 181.0L667.3 162.3L614.9 162.3L614.5 163.4L541.6 160.9Z' } },
}
// The drawn face sits over the model's light, the neck under it: the same skin colour came out redder and darker on
// the face. The light's own lift, added by hand, so mouth and neck read as one skin.
const neckTone = hex => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ''); return m ? `rgb(${[0, 2, 4].map(i => Math.min(255, parseInt(m[1].slice(i, i + 2), 16) + 20)).join(',')})` : hex }
const OFF = typeof location !== 'undefined' && /[?&]novisor/.test(location.search)   // (dev: the bare model, for measuring the opening)
const boxOf = d => {
  const n = d.match(/-?[\d.]+/g).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2)
  const x = Math.min(...xs), y = Math.min(...ys)
  return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]
}

export default function Visor3d({ fig, skin = null }) {
  const v = VISORS[fig]
  if (OFF || !v || !skin || skin === 'transparent') return null
  return <path d={v.more ? `${v.d}${v.more}` : v.d} fill={warmSkin(skin)} stroke={warmSkin(skin)} strokeWidth="2" strokeLinejoin="round" style={{ pointerEvents: 'none' }} />
}

export function VisorLens({ fig, build }) {
  const key = fig?.dir?.split('/').pop(), v = VISORS[key]
  if (OFF || !v || !v.keys.some(k => build?.[k])) return null
  const [x, y, w, h] = boxOf(v.d), id = `visor-${key}`
  // (the face under the drawn front takes the skin of the slot that colours the figure's face and neck: `skin`, else the helmet's)
  const faceSkin = (v.skin ? [v.skin] : v.keys).map(k => build?.[k]?.skinColor).find(Boolean)
  return (
    <svg className="qb3d-l" viewBox={`0 0 ${v.vb[0]} ${v.vb[1]}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-lens`}><path d={v.d} /></clipPath>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c4d8f2" stopOpacity="0.5" />
          <stop offset="0.38" stopColor="#9db4d4" stopOpacity="0.06" />
          <stop offset="1" stopColor="#9db4d4" stopOpacity="0.14" />
        </linearGradient>
        {/* the helmet's shadow on a face that has no drawn shading of its own: dark under the lens, gone by the mouth */}
        <linearGradient id={`${id}-brim`} gradientUnits="userSpaceOnUse" x1="0" y1={y + h} x2="0" y2={y + h * 2.1}>
          <stop offset="0" stopColor="#1a0d06" stopOpacity="0.5" /><stop offset="1" stopColor="#1a0d06" stopOpacity="0" />
        </linearGradient>
      </defs>
      {v.hole && <path d={v.hole} fill="#0b0c0f" stroke="#0b0c0f" strokeWidth="1.5" strokeLinejoin="round" />}
      {v.art && faceSkin && <path d={v.d} fill={neckTone(warmSkin(faceSkin))} />}
      {v.art && faceSkin && <path d={v.art.face} fill={neckTone(warmSkin(faceSkin))} />}
      {v.art?.shade && faceSkin && <path d={v.art.face} fill={`url(#${id}-brim)`} />}
      <path d={v.d} fill={v.solid ? '#15171c' : '#0a0d12'} opacity={v.solid ? 1 : v.dark ? 0.9 : 0.5} stroke="#0a0d12" strokeWidth={v.hole ? 0 : 2} strokeLinejoin="round" />
      {v.dark && <path d={v.d} fill="none" stroke="#0b0c0f" strokeWidth="1.3" strokeLinejoin="round" />}
      <g clipPath={`url(#${id}-lens)`}>
        <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-sky)`} />
        <polygon points={`${x + w * 0.58},${y} ${x + w * 0.74},${y} ${x + w * 0.56},${y + h} ${x + w * 0.4},${y + h}`} fill="#fff" opacity="0.2" />
        <polygon points={`${x + w * 0.79},${y} ${x + w * 0.83},${y} ${x + w * 0.65},${y + h} ${x + w * 0.61},${y + h}`} fill="#fff" opacity="0.14" />
      </g>
      {v.art && <image href={v.art.href} x={v.art.x} y={v.art.y} width={v.art.w} height={v.art.h} preserveAspectRatio="none" />}
      {v.frame?.map(([d, w], i) => (
        <g key={i} fill="none" strokeLinejoin="round" strokeLinecap="round">
          <path d={d} stroke="#0b0c0f" strokeWidth={w} />
          <path d={d} stroke="#fff" strokeOpacity="0.26" strokeWidth={Math.max(0.9, w * 0.16)} transform={`translate(0 ${-w * 0.2})`} />
        </g>
      ))}
    </svg>
  )
}
