import { warmSkin } from '../utils/footballSkin'
// The lit football figures' visors. The model has a real face behind the cage, but no paint reached the eye opening,
// so it read as a black box. Two pieces fix that:
//   Visor3d (default)  the face's skin colour painted into the opening, inside the paint overlay, so the model's
//                      own light shapes it like the rest of the face
//   VisorLens          the visor itself, over the top of the light (Fig3DLayers): a flat see-through smoke sheet with
//                      the sky on its top edge and a streak of reflection, not shaped to the face behind it
// `d` is the opening's outline in the figure's own units (`vb`); `keys` are the trait slots that colour the helmet.
export const VISORS = {
  rb: { vb: [574, 865], keys: ['vision'], d: 'M205 90L283 90L281 114L268 120L222 120L207 114Z' },
  wr: { vb: [568, 975], keys: ['awareness'], d: 'M228 188L252 180L288 186L292 198L272 204L236 205Z' },
  te: { vb: [568, 975], keys: ['awareness'], d: 'M228 188L252 180L288 186L292 198L272 204L236 205Z' },
  ol: { vb: [888, 1289], keys: ['discipline'], d: 'M392 132L470 128L472 170L460 178L398 178Z' },
  dl: { vb: [912, 1496], keys: ['playRecognition'], d: 'M499 176L620 176L618 222L600 234L520 234L501 222Z' },
  lb: { vb: [1005, 1267], keys: ['playRecognition'], d: 'M512 120L612 120L610 156L598 165L526 165L514 156Z' },
  db: { vb: [479, 1028], keys: ['zoneIQ', 'playRecognition'], d: 'M262 104L364 102L366 138L352 148L276 150L264 140Z' },
  k: { vb: [1199, 1312], keys: ['clutch'], d: 'M541 156L661 156L659 188L645 197L556 197L543 188Z' },
}
const boxOf = d => {
  const n = d.match(/-?[\d.]+/g).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2)
  const x = Math.min(...xs), y = Math.min(...ys)
  return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]
}

export default function Visor3d({ fig, skin = null }) {
  const v = VISORS[fig]
  if (!v || !skin || skin === 'transparent') return null
  return <path d={v.d} fill={warmSkin(skin)} stroke={warmSkin(skin)} strokeWidth="2" strokeLinejoin="round" style={{ pointerEvents: 'none' }} />
}

export function VisorLens({ fig, build }) {
  const key = fig?.dir?.split('/').pop(), v = VISORS[key]
  if (!v || !v.keys.some(k => build?.[k])) return null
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
      <path d={v.d} fill="#0a0d12" opacity="0.5" stroke="#0a0d12" strokeWidth="2" strokeLinejoin="round" />
      <g clipPath={`url(#${id}-lens)`}>
        <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-sky)`} />
        <polygon points={`${x + w * 0.58},${y} ${x + w * 0.74},${y} ${x + w * 0.56},${y + h} ${x + w * 0.4},${y + h}`} fill="#fff" opacity="0.2" />
        <polygon points={`${x + w * 0.79},${y} ${x + w * 0.83},${y} ${x + w * 0.65},${y + h} ${x + w * 0.61},${y + h}`} fill="#fff" opacity="0.14" />
      </g>
    </svg>
  )
}
