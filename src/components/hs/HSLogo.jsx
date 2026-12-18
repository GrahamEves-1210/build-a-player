// A high school's logo: one of ten generic emblems (school.logo 0-9) in the school's colours with its letters
// (owner 12-18: "10 generic HS logos that can be reused"). Flat athletic-department marks, the kind on a gym wall or a
// letter jacket: the varsity letter, the shield, the seal, the monogram, the crest, the pennant, the star, the diamond,
// the tile and the striped roundel. Drawn on a 64 box; read at 28px, sharp at 96. No pictures, no gradients.
import { useId } from 'react'

const ANTON = "'BAP Anton', Anton, Impact, 'Arial Narrow Bold', sans-serif"
const SLAB = "'BAP HS Slab', 'BAP Era Slab', Rockwell, Georgia, serif"
// each face's letter widths and cap height, in ems (measured in Chrome from public/fonts), so the letters fill their
// space whatever the school's initials are
const EM = {
  [ANTON]: { cap: 0.86, A: 0.49, B: 0.48, C: 0.47, D: 0.49, E: 0.41, F: 0.4, G: 0.48, H: 0.5, I: 0.23, J: 0.47, K: 0.47, L: 0.4, M: 0.75, N: 0.5, O: 0.49, P: 0.47, Q: 0.49, R: 0.48, S: 0.46, T: 0.4, U: 0.47, V: 0.47, W: 0.71, X: 0.48, Y: 0.45, Z: 0.41 },
  [SLAB]: { cap: 0.65, A: 0.69, B: 0.62, C: 0.64, D: 0.7, E: 0.59, F: 0.57, G: 0.68, H: 0.76, I: 0.35, J: 0.49, K: 0.67, L: 0.56, M: 0.9, N: 0.76, O: 0.71, P: 0.6, Q: 0.72, R: 0.64, S: 0.56, T: 0.65, U: 0.72, V: 0.69, W: 0.99, X: 0.67, Y: 0.65, Z: 0.59 },
}
// the letters, as large as fits maxW by maxH, centred on (cx, cy)
function Letters({ t, cx, cy, maxW, maxH, font = ANTON, ls = 0, fill, stroke, sw = 0, outer, osw = 0 }) {
  const m = EM[font], n = t.length
  const em = [...t].reduce((s, ch) => s + (m[ch] ?? 0.5), 0)
  const fs = Math.min(maxH / m.cap, (maxW - ls * (n - 1)) / em)
  const p = { x: cx + ls / 2, y: cy + (m.cap * fs) / 2, textAnchor: 'middle', fontFamily: font, fontSize: fs.toFixed(2), letterSpacing: ls || undefined, strokeLinejoin: 'round', paintOrder: 'stroke' }
  return (
    <>
      {outer && <text {...p} fill={outer} stroke={outer} strokeWidth={osw}>{t}</text>}
      <text {...p} fill={fill} stroke={stroke} strokeWidth={sw || undefined}>{t}</text>
    </>
  )
}
const starPath = (cx, cy, R, r) => Array.from({ length: 10 }, (_, i) => {
  const a = (-90 + i * 36) * Math.PI / 180, d = i % 2 ? r : R
  return `${i ? 'L' : 'M'}${(cx + d * Math.cos(a)).toFixed(2)} ${(cy + d * Math.sin(a)).toFixed(2)}`
}).join(' ') + ' Z'

// the ten marks: (A main colour, B second, t letters, id a unique prefix, s the school)
const MARKS = [
  // 0 the varsity letter: the letters in the main colour, trimmed in the second, edged in the main again
  ({ A, B, t }) => <Letters t={t} cx={32} cy={33} maxW={52} maxH={t.length > 2 ? 26 : 40} font={SLAB} fill={A} stroke={B} sw={5} outer={A} osw={10} />,
  // 1 the athletic shield
  ({ A, B, t }) => <>
    <path d="M8 6H56V28C56 44 46 53 32 59C18 53 8 44 8 28Z" fill={A} stroke={B} strokeWidth="2.6" strokeLinejoin="round" />
    <path d="M12.5 10.5H51.5V28C51.5 41 43 48.6 32 54C21 48.6 12.5 41 12.5 28Z" fill="none" stroke={B} strokeWidth="1.2" strokeLinejoin="round" />
    <Letters t={t} cx={32} cy={30} maxW={32} maxH={t.length > 2 ? 15 : 21} fill={B} />
  </>,
  // 2 the round seal: the mascot round the top of the band, a star at the foot
  ({ A, B, t, id, s }) => <>
    <circle cx="32" cy="32" r="30.5" fill={B} />
    <circle cx="32" cy="32" r="28.6" fill={A} />
    <circle cx="32" cy="32" r="19" fill="none" stroke={B} strokeWidth="1.3" />
    <path id={`${id}a`} d="M10.6 32A21.4 21.4 0 0 1 53.4 32" fill="none" />
    <text fontFamily={ANTON} fontSize="6.6" letterSpacing="0.7" fill={B} textAnchor="middle"><textPath href={`#${id}a`} startOffset="50%">{String(s?.mascot ?? 'HIGH SCHOOL').toUpperCase().slice(0, 14)}</textPath></text>
    <path d={starPath(32, 55.6, 3.3, 1.35)} fill={B} />
    <circle cx="11.2" cy="38" r="1.2" fill={B} /><circle cx="52.8" cy="38" r="1.2" fill={B} />
    <Letters t={t} cx={32} cy={32} maxW={26} maxH={t.length > 2 ? 10.5 : 14} font={SLAB} fill={B} />
  </>,
  // 3 the interlocking monogram: the letters laid over one another, each cut out of the one under it
  ({ A, B, t }) => {
    if (t.length === 1) return <Letters t={t} cx={32} cy={32} maxW={46} maxH={46} fill={B} stroke={A} sw={5} outer={B} osw={8} />
    const xs = t.length === 2 ? [24, 40] : [18, 32, 46], ys = t.length === 2 ? [28, 37] : [34, 30, 34], h = t.length === 2 ? 34 : 29
    return [...t].map((ch, i) => <Letters key={i} t={ch} cx={xs[i]} cy={ys[i]} maxW={t.length === 2 ? 26 : 19} maxH={h} fill={B} stroke={A} sw={4.5} />)
  },
  // 4 the chevron crest
  ({ A, B, t, id }) => <>
    <clipPath id={`${id}c`}><path d="M8 5H56V38L32 59L8 38Z" /></clipPath>
    <path d="M8 5H56V38L32 59L8 38Z" fill={A} />
    <path d="M4 29L32 44L60 29V36.5L32 51.5L4 36.5Z" fill={B} clipPath={`url(#${id}c)`} />
    <path d="M8 5H56V38L32 59L8 38Z" fill="none" stroke={B} strokeWidth="2.6" strokeLinejoin="round" />
    <Letters t={t} cx={32} cy={19} maxW={38} maxH={t.length > 2 ? 13 : 17} fill={B} />
  </>,
  // 5 the pennant
  ({ A, B, t }) => <>
    <rect x="3.5" y="10" width="8.5" height="44" rx="1" fill={B} />
    <path d="M12 10L61 32L12 54Z" fill={A} stroke={B} strokeWidth="2.2" strokeLinejoin="round" />
    <Letters t={t} cx={28.5} cy={32} maxW={t.length > 2 ? 27 : 24} maxH={t.length > 2 ? 12 : 16} font={SLAB} fill={B} />
  </>,
  // 6 the star
  ({ A, B, t }) => <>
    <path d={starPath(32, 34, 30.5, 15.5)} fill={A} stroke={B} strokeWidth="2.4" strokeLinejoin="round" />
    <Letters t={t} cx={32} cy={36.5} maxW={21} maxH={t.length > 2 ? 10 : 13} fill={B} />
  </>,
  // 7 the diamond
  ({ A, B, t }) => <>
    <path d="M32 2.5L61.5 32L32 61.5L2.5 32Z" fill={A} stroke={B} strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M32 9L55 32L32 55L9 32Z" fill="none" stroke={B} strokeWidth="1.2" strokeLinejoin="round" />
    <Letters t={t} cx={32} cy={32} maxW={t.length > 2 ? 30 : 27} maxH={t.length > 2 ? 11 : 15} font={SLAB} fill={B} />
  </>,
  // 8 the tile: the letters over two jersey stripes
  ({ A, B, t }) => <>
    <rect x="5" y="5" width="54" height="54" rx="11" fill={A} stroke={B} strokeWidth="2.6" />
    <rect x="5" y="44" width="54" height="2.6" fill={B} /><rect x="5" y="49.2" width="54" height="2.6" fill={B} />
    <Letters t={t} cx={32} cy={26} maxW={42} maxH={t.length > 2 ? 18 : 24} fill={B} />
  </>,
  // 9 the striped roundel: the letters on a band across a ball of the main colour
  ({ A, B, t, id }) => <>
    <clipPath id={`${id}r`}><circle cx="32" cy="32" r="29.5" /></clipPath>
    <circle cx="32" cy="32" r="29.5" fill={A} />
    <g clipPath={`url(#${id}r)`} fill={B}>
      <rect x="0" y="21" width="64" height="22" /><rect x="0" y="15.4" width="64" height="2.4" /><rect x="0" y="46.2" width="64" height="2.4" />
    </g>
    <circle cx="32" cy="32" r="29.5" fill="none" stroke={B} strokeWidth="2.4" />
    <Letters t={t} cx={32} cy={32} maxW={40} maxH={t.length > 2 ? 12 : 15} fill={A} />
  </>,
]

export default function HSLogo({ school, size = 48, className = '' }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const [A, B] = school?.colors ?? ['#13294b', '#f2b632']
  const t = String(school?.abbr || 'HS').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'HS'
  const Mark = MARKS[((school?.logo ?? 0) % MARKS.length + MARKS.length) % MARKS.length]
  // (his own logo, uploaded on the new-career screen: a square picture in place of the drawn mark)
  if (school?.img) return <img className={`hs-logo hs-logo--img ${className}`} src={school.img} width={size} height={size} alt="" draggable={false} />
  return (
    <svg className={`hs-logo ${className}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <Mark A={A} B={B} t={t} id={`hs${uid}`} s={school} />
    </svg>
  )
}
