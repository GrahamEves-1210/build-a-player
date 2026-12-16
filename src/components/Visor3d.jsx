import { warmSkin } from '../utils/footballSkin'
// The lit football figures' visors. The model has a real face behind the cage, but no paint reached the eye opening,
// so it read as a black box. Two pieces fix that:
//   Visor3d (default)  the face's skin colour painted into the opening, inside the paint overlay, so the model's
//                      own light shapes it like the rest of the face
//   VisorLens          the visor itself, over the top of the light (Fig3DLayers): a flat see-through smoke sheet with
//                      the sky on its top edge and a streak of reflection, not shaped to the face behind it
// `d` is the opening's outline in the figure's own units (`vb`); `keys` are the trait slots that colour the helmet.
export const VISORS = {
  rb: { vb: [574, 865], keys: ['vision'], d: 'M187 86L302 86L298 118L274 123L211 123L189 118Z' },
  wr: { vb: [568, 975], keys: ['awareness'], d: 'M224 186L270 190L274 200L270 221L232 218L220 204Z' },
  te: { vb: [568, 975], keys: ['awareness'], d: 'M224 186L270 190L274 200L270 221L232 218L220 204Z' },
  ol: { vb: [888, 1289], keys: ['discipline'], more: 'M406 180L430 181L428 208L410 206Z', d: 'M527.0 134.9L525.3 132.4L520.2 132.4L505.7 140.0L492.1 142.6L395.1 141.7L390.0 142.6L387.5 146.0L398.5 177.5L456.4 181.7L505.7 181.7L517.6 178.3L523.6 170.7L527.0 156.2Z' },
  dl: { vb: [912, 1496], keys: ['playRecognition'], d: 'M454 181L654 181L643 229Q640 242 626 242L482 242Q468 242 465 229Z',
    // (frame: the facemask's bars round the lens, drawn clean over the model's soft relief: [path, width])
    frame: [['M454 181L654 181L643 229Q640 242 626 242L482 242Q468 242 465 229Z', 13], ['M551 176L557 176', 2.2]] },
  lb: { vb: [1005, 1267], keys: ['playRecognition'], d: 'M483.1 118.2L483.1 136.5L488.0 155.7L505.3 169.2L522.6 175.0L581.4 174.0L602.6 164.4L618.0 162.5L630.5 141.3L630.5 129.7L612.2 123.0L543.8 123.0L521.7 117.2L503.4 116.2L495.7 112.4L486.0 113.3Z' },
  db: { vb: [479, 1028], keys: ['zoneIQ', 'playRecognition'], d: 'M266.5 132.0L278.0 147.1L284.9 153.6L293.6 154.5L312.9 160.5L350.0 163.2L363.3 154.0L372.5 134.8L376.7 129.7L377.1 119.1L347.7 115.5L326.6 115.5L312.4 111.3L269.3 112.3Z' },
  k: { vb: [1199, 1312], keys: ['clutch'], d: 'M666.3 160.9L664.0 156.3L657.1 155.2L627.2 156.3L612.3 164.4L534.2 160.9L530.7 183.9L534.2 189.6L551.4 189.6L575.5 201.1L618.0 201.1L630.7 196.5L657.1 194.2L665.1 180.4Z' },
}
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
  return (
    <svg className="qb3d-l" viewBox={`0 0 ${v.vb[0]} ${v.vb[1]}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-lens`}><path d={v.d} /></clipPath>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c4d8f2" stopOpacity="0.5" />
          <stop offset="0.38" stopColor="#9db4d4" stopOpacity="0.06" />
          <stop offset="1" stopColor="#9db4d4" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <path d={v.d} fill="#0a0d12" opacity="0.5" {...(v.frame ? {} : { stroke: '#0a0d12', strokeWidth: 2, strokeLinejoin: 'round' })} />
      <g clipPath={`url(#${id}-lens)`}>
        <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-sky)`} />
        <polygon points={`${x + w * 0.58},${y} ${x + w * 0.74},${y} ${x + w * 0.56},${y + h} ${x + w * 0.4},${y + h}`} fill="#fff" opacity="0.2" />
        <polygon points={`${x + w * 0.79},${y} ${x + w * 0.83},${y} ${x + w * 0.65},${y + h} ${x + w * 0.61},${y + h}`} fill="#fff" opacity="0.14" />
      </g>
      {v.frame?.map(([d, w], i) => (
        <g key={i} fill="none" strokeLinejoin="round" strokeLinecap="round">
          <path d={d} stroke="#0b0c0f" strokeWidth={w} />
          <path d={d} stroke="#fff" strokeOpacity="0.26" strokeWidth={Math.max(0.9, w * 0.16)} transform={`translate(0 ${-w * 0.2})`} />
        </g>
      ))}
    </svg>
  )
}
